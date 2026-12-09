import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { z } from 'zod';
import { createServer as createViteServer } from 'vite';
import {
  DEFAULT_WEBSITE_SETTINGS,
  getDefaultDistributionShares,
  initializeDatabase,
  recalculateOrderDistribution,
  sqlite,
  writeAuditLog,
} from './server/db.ts';
import {
  createSessionToken,
  getAdminUserCount,
  hasEnvAdminPasscode,
  hashPassword,
  requireAuth,
  requireRoles,
  verifyPassword,
  type AuthenticatedRequest,
} from './server/auth.ts';
import {
  calculateCompanyFinancials,
  calculateProjectDistribution,
  getExpensesForOrder,
  getPaidIncomeForOrder,
  validateDistributionPercentages,
} from './src/lib/finance.ts';
import type {
  DistributionShare,
  OrderRecord,
  UserRole,
  WebsiteSettings,
} from './src/types/studio.ts';

initializeDatabase();

const app = express();
app.use(express.json({ limit: '5mb' }));

// Simple in-memory rate limiter for public inquiry/auth endpoints
const rateBuckets = new Map<string, { count: number; resetAt: number }>();
function checkRateLimit(key: string, maxRequests: number, windowMs: number): boolean {
  const now = Date.now();
  const entry = rateBuckets.get(key);
  if (!entry || entry.resetAt < now) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= maxRequests) return false;
  entry.count += 1;
  return true;
}

function getSafeSiteSettings(): WebsiteSettings {
  const row = sqlite
    .prepare("SELECT value_json FROM website_settings WHERE key = 'site'")
    .get() as { value_json: string } | undefined;
  if (!row) return DEFAULT_WEBSITE_SETTINGS;
  try {
    return { ...DEFAULT_WEBSITE_SETTINGS, ...JSON.parse(row.value_json) };
  } catch {
    return DEFAULT_WEBSITE_SETTINGS;
  }
}

function generateCode(prefix: string): string {
  const rand = crypto.randomBytes(2).toString('hex').toUpperCase();
  const yr = new Date().getFullYear();
  return `${prefix}-${yr}-${rand}${Math.floor(10 + Math.random() * 89)}`;
}

const UPLOADS_DIR = path.resolve(process.cwd(), 'data', 'uploads');
fs.mkdirSync(UPLOADS_DIR, { recursive: true });
app.use('/uploads', express.static(UPLOADS_DIR));

function sanitizeSafeUrl(url: string | undefined): string {
  if (!url) return '';
  let trimmed = url.trim();
  if (!trimmed) return '';
  if (/^(www\.)?(youtube\.com|youtu\.be|vimeo\.com|drive\.google\.com)\//i.test(trimmed)) {
    trimmed = `https://${trimmed}`;
  }
  if (/^(https?:\/\/|\/src\/assets\/|\/assets\/|\/uploads\/)/i.test(trimmed)) {
    return trimmed;
  }
  return '';
}

// ============================================================================
// PUBLIC ROUTES (Strict isolation: NEVER return internal orders, finances, etc.)
// ============================================================================
app.get('/api/public/site', (_req, res) => {
  try {
    const settings = getSafeSiteSettings();
    const services = sqlite
      .prepare('SELECT id, slug, title, tagline, description, features_json, accent_color, image_url, display_order FROM services ORDER BY display_order ASC')
      .all()
      .map((r: any) => ({
        id: r.id,
        slug: r.slug,
        title: r.title,
        tagline: r.tagline,
        description: r.description,
        features: JSON.parse(r.features_json || '[]'),
        accentColor: r.accent_color,
        imageUrl: r.image_url,
        displayOrder: r.display_order,
      }));

    const portfolio = sqlite
      .prepare('SELECT id, title, category, thumbnail, media_json, video_url, description, completion_date, tools_json, live_url, is_published, is_featured, created_at FROM portfolio_projects WHERE is_published = 1 ORDER BY is_featured DESC, id DESC')
      .all()
      .map((r: any) => ({
        id: r.id,
        title: r.title,
        category: r.category,
        thumbnail: r.thumbnail,
        media: JSON.parse(r.media_json || '[]'),
        videoUrl: r.video_url,
        description: r.description,
        completionDate: r.completion_date,
        tools: JSON.parse(r.tools_json || '[]'),
        liveUrl: r.live_url,
        isPublished: Boolean(r.is_published),
        isFeatured: Boolean(r.is_featured),
        createdAt: r.created_at,
      }));

    const team = sqlite
      .prepare('SELECT id, name, designation, bio, profile_image, skills_json, social_links_json, display_order, is_active FROM team_members WHERE is_active = 1 ORDER BY display_order ASC')
      .all()
      .map((r: any) => ({
        id: r.id,
        name: r.name,
        designation: r.designation,
        bio: r.bio,
        profileImage: r.profile_image,
        skills: JSON.parse(r.skills_json || '[]'),
        socialLinks: JSON.parse(r.social_links_json || '{}'),
        displayOrder: r.display_order,
        isActive: Boolean(r.is_active),
      }));

    const testimonials = sqlite
      .prepare('SELECT id, client_name, company, role, feedback, project_category, profile_image, is_approved, created_at FROM testimonials WHERE is_approved = 1 ORDER BY id DESC')
      .all()
      .map((r: any) => ({
        id: r.id,
        clientName: r.client_name,
        company: r.company,
        role: r.role,
        feedback: r.feedback,
        projectCategory: r.project_category,
        profileImage: r.profile_image,
        isApproved: Boolean(r.is_approved),
        createdAt: r.created_at,
      }));

    res.json({ settings, services, portfolio, team, testimonials });
  } catch (err) {
    console.error('Public site load failed:', err);
    res.status(500).json({ error: 'Unable to load website content.' });
  }
});

const inquirySchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(160),
  whatsapp: z.string().trim().min(5).max(40),
  companyName: z.string().trim().max(120).optional().default(''),
  requiredService: z.string().trim().min(2).max(100),
  projectDescription: z.string().trim().min(10).max(3000),
  preferredDate: z.string().trim().max(40).optional().default(''),
  preferredTime: z.string().trim().max(40).optional().default(''),
  contactMethod: z.enum(['WhatsApp', 'Email', 'Google Meet', 'Facebook Messenger']),
  additionalNotes: z.string().trim().max(1500).optional().default(''),
});

app.post('/api/public/inquiries', (req, res) => {
  const ip = req.ip || 'unknown';
  if (!checkRateLimit(`inq:${ip}`, 20, 60_000)) {
    res.status(429).json({ error: 'Too many requests. Please wait a moment.' });
    return;
  }

  const parsed = inquirySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please complete all required fields accurately.', details: parsed.error.flatten() });
    return;
  }

  const data = parsed.data;
  const inquiryCode = generateCode('INQ');

  try {
    sqlite.exec('BEGIN');
    const inqResult = sqlite
      .prepare(`
        INSERT INTO client_inquiries (
          inquiry_code, full_name, email, whatsapp, company_name,
          required_service, project_description, preferred_date, preferred_time,
          contact_method, additional_notes, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'New')
      `)
      .run(
        inquiryCode,
        data.fullName,
        data.email,
        data.whatsapp,
        data.companyName,
        data.requiredService,
        data.projectDescription,
        data.preferredDate,
        data.preferredTime,
        data.contactMethod,
        data.additionalNotes
      );

    const inquiryId = Number(inqResult.lastInsertRowid);

    // A meeting request does NOT automatically become a confirmed meeting.
    if (data.preferredDate || data.contactMethod === 'Google Meet') {
      sqlite
        .prepare(`
          INSERT INTO meetings (
            inquiry_id, client_name, client_email, requested_date, requested_time, status, notes
          ) VALUES (?, ?, ?, ?, ?, 'Requested', ?)
        `)
        .run(
          inquiryId,
          data.fullName,
          data.email,
          data.preferredDate,
          data.preferredTime,
          `Requested via ${data.contactMethod}. Pending admin review.`
        );
    }

    sqlite.exec('COMMIT');
    res.status(201).json({
      success: true,
      inquiryCode,
      message:
        'আপনার প্রজেক্ট ইনকোয়ারি এবং মিটিং অনুরোধ সফলভাবে গৃহীত হয়েছে। আমাদের টিম পর্যালোচনা করে শীঘ্রই নিশ্চিত করবে।',
    });
  } catch (err) {
    sqlite.exec('ROLLBACK');
    console.error('Failed to submit inquiry:', err);
    res.status(500).json({ error: 'এই মুহূর্তে অনুরোধ পাঠানো সম্ভব হচ্ছে না। পরে আবার চেষ্টা করুন।' });
  }
});

const publicTestimonialSchema = z.object({
  clientName: z.string().trim().min(2).max(100),
  company: z.string().trim().max(120).optional().default(''),
  role: z.string().trim().max(100).optional().default(''),
  feedback: z.string().trim().min(15).max(1200),
  projectCategory: z.string().trim().min(2).max(80),
});

app.post('/api/public/testimonials', (req, res) => {
  const ip = req.ip || 'unknown';
  if (!checkRateLimit(`test:${ip}`, 10, 60_000)) {
    res.status(429).json({ error: 'অতিরিক্ত অনুরোধ পাঠানো হয়েছে। অনুগ্রহ করে কিছুক্ষণ অপেক্ষা করুন।' });
    return;
  }
  const parsed = publicTestimonialSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'অনুগ্রহ করে আপনার নাম, প্রজেক্টের ধরন এবং মতামত সঠিকভাবে লিখুন।' });
    return;
  }
  const d = parsed.data;
  sqlite
    .prepare(`
      INSERT INTO testimonials (client_name, company, role, feedback, project_category, profile_image, is_approved)
      VALUES (?, ?, ?, ?, ?, '', 0)
    `)
    .run(d.clientName, d.company, d.role, d.feedback, d.projectCategory);

  res.status(201).json({
    success: true,
    message: 'ধন্যবাদ! আপনার মতামতটি অ্যাডমিন অনুমোদনের জন্য জমা দেওয়া হয়েছে।',
  });
});

// ============================================================================
// AUTHENTICATION ROUTES
// ============================================================================
app.get('/api/auth/status', (_req, res) => {
  const userCount = getAdminUserCount();
  res.json({
    setupRequired: userCount === 0 && !hasEnvAdminPasscode(),
    hasEnvPasscode: hasEnvAdminPasscode(),
  });
});

const setupAdminSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(160),
  password: z.string().min(8).max(128),
});

app.post('/api/auth/setup-admin', (req, res) => {
  if (getAdminUserCount() > 0 || hasEnvAdminPasscode()) {
    res.status(403).json({ error: 'Admin workspace has already been claimed.' });
    return;
  }

  const parsed = setupAdminSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Provide a valid name, email, and password (at least 8 characters).' });
    return;
  }

  const { name, email, password } = parsed.data;
  const passwordHash = hashPassword(password);

  try {
    const result = sqlite
      .prepare(`
        INSERT INTO users (name, email, password_hash, role, team_member_id, is_active)
        VALUES (?, ?, ?, 'Super Admin', 1, 1)
      `)
      .run(name, email.toLowerCase(), passwordHash);

    const userId = Number(result.lastInsertRowid);
    const user = {
      id: userId,
      name,
      email: email.toLowerCase(),
      role: 'Super Admin' as UserRole,
      teamMemberId: 1,
      isActive: true,
      createdAt: new Date().toISOString(),
    };
    writeAuditLog({
      actorUserId: userId,
      actorEmail: user.email,
      actorRole: user.role,
      action: 'CLAIM_SUPER_ADMIN',
      entityType: 'user',
      entityId: userId,
    });
    const token = createSessionToken(user);
    res.status(201).json({ token, user });
  } catch (err) {
    console.error('Setup admin failed:', err);
    res.status(500).json({ error: 'Could not claim admin account.' });
  }
});

const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
});

app.post('/api/auth/login', (req, res) => {
  const ip = req.ip || 'unknown';
  if (!checkRateLimit(`login:${ip}`, 30, 60_000)) {
    res.status(429).json({ error: 'Too many login attempts. Please wait a minute.' });
    return;
  }

  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Email and password are required.' });
    return;
  }

  const email = parsed.data.email.toLowerCase();
  const password = parsed.data.password;

  // Check ADMIN_PASSCODE env override if set
  const envPass = process.env.ADMIN_PASSCODE?.trim();
  if (envPass && envPass.length > 0 && password === envPass) {
    let existing = sqlite
      .prepare('SELECT id, name, email, role, team_member_id as teamMemberId, is_active as isActive, created_at as createdAt FROM users WHERE email = ?')
      .get(email) as any;

    if (!existing && getAdminUserCount() === 0) {
      const inserted = sqlite
        .prepare("INSERT INTO users (name, email, password_hash, role, team_member_id, is_active) VALUES (?, ?, ?, 'Super Admin', 1, 1)")
        .run('Studio Administrator', email, hashPassword(envPass));
      existing = {
        id: Number(inserted.lastInsertRowid),
        name: 'Studio Administrator',
        email,
        role: 'Super Admin',
        teamMemberId: 1,
        isActive: 1,
        createdAt: new Date().toISOString(),
      };
    }
    if (existing && existing.isActive && existing.role === 'Super Admin') {
      const user = {
        id: existing.id,
        name: existing.name,
        email: existing.email,
        role: existing.role as UserRole,
        teamMemberId: existing.teamMemberId,
        isActive: true,
        createdAt: existing.createdAt,
      };
      writeAuditLog({
        actorUserId: user.id,
        actorEmail: user.email,
        actorRole: user.role,
        action: 'LOGIN',
        entityType: 'session',
        entityId: user.id,
      });
      res.json({ token: createSessionToken(user), user });
      return;
    }
  }

  const row = sqlite
    .prepare('SELECT id, name, email, password_hash, role, team_member_id as teamMemberId, is_active as isActive, created_at as createdAt FROM users WHERE email = ?')
    .get(email) as any;

  if (!row || !row.isActive || !verifyPassword(password, row.password_hash)) {
    res.status(401).json({ error: 'Invalid credentials or inactive account.' });
    return;
  }

  const user = {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role as UserRole,
    teamMemberId: row.teamMemberId,
    isActive: Boolean(row.isActive),
    createdAt: row.createdAt,
  };

  writeAuditLog({
    actorUserId: user.id,
    actorEmail: user.email,
    actorRole: user.role,
    action: 'LOGIN',
    entityType: 'session',
    entityId: user.id,
  });

  res.json({ token: createSessionToken(user), user });
});

app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
  res.json({ user: req.authUser });
});

// ============================================================================
// PROTECTED ADMIN BOOTSTRAP & ROLE-SCOPED WORKSPACE DATA
// ============================================================================
app.get('/api/admin/bootstrap', requireAuth, (req: AuthenticatedRequest, res) => {
  const user = req.authUser!;
  const isSuperAdmin = user.role === 'Super Admin';
  const canViewFinance = user.role === 'Super Admin' || user.role === 'Finance Manager';
  const canViewOperations =
    user.role === 'Super Admin' || user.role === 'Admin / Manager';

  try {
    const settings = getSafeSiteSettings();
    const teamMembers = sqlite
      .prepare('SELECT id, name, designation, bio, profile_image, skills_json, social_links_json, display_order, is_active FROM team_members ORDER BY display_order ASC')
      .all()
      .map((r: any) => ({
        id: r.id,
        name: r.name,
        designation: r.designation,
        bio: r.bio,
        profileImage: r.profile_image,
        skills: JSON.parse(r.skills_json || '[]'),
        socialLinks: JSON.parse(r.social_links_json || '{}'),
        displayOrder: r.display_order,
        isActive: Boolean(r.is_active),
      }));

    const services = sqlite
      .prepare('SELECT id, slug, title, tagline, description, features_json, accent_color, image_url, display_order FROM services ORDER BY display_order ASC')
      .all()
      .map((r: any) => ({
        id: r.id,
        slug: r.slug,
        title: r.title,
        tagline: r.tagline,
        description: r.description,
        features: JSON.parse(r.features_json || '[]'),
        accentColor: r.accent_color,
        imageUrl: r.image_url,
        displayOrder: r.display_order,
      }));

    const rawOrders = sqlite
      .prepare(`
        SELECT o.*, c.name as clientName, c.email as clientEmail, c.company_name as clientCompany
        FROM orders o
        JOIN clients c ON c.id = o.client_id
        ORDER BY o.id DESC
      `)
      .all() as any[];

    const allIncome = sqlite
      .prepare(`
        SELECT i.*, o.order_number as orderNumber, c.name as clientName
        FROM income_transactions i
        JOIN orders o ON o.id = i.order_id
        JOIN clients c ON c.id = i.client_id
        ORDER BY i.transaction_date DESC, i.id DESC
      `)
      .all() as any[];

    const allExpenses = sqlite
      .prepare(`
        SELECT e.*, o.order_number as orderNumber
        FROM expenses e
        LEFT JOIN orders o ON o.id = e.order_id
        ORDER BY e.expense_date DESC, e.id DESC
      `)
      .all() as any[];

    const mappedOrders: OrderRecord[] = rawOrders
      .filter((o) => {
        if (user.role === 'Team Member' && user.teamMemberId) {
          const members: number[] = JSON.parse(o.assigned_members_json || '[]');
          return members.includes(user.teamMemberId);
        }
        return true;
      })
      .map((o) => {
        const received = getPaidIncomeForOrder(
          o.id,
          allIncome.map((tx) => ({
            orderId: tx.order_id,
            amount: tx.amount,
            paymentStatus: tx.payment_status,
          }))
        );
        const exp = getExpensesForOrder(
          o.id,
          allExpenses.map((e) => ({ orderId: e.order_id, amount: e.amount }))
        );
        return {
          id: o.id,
          orderNumber: o.order_number,
          clientId: o.client_id,
          clientName: o.clientName,
          clientEmail: o.clientEmail,
          clientCompany: o.clientCompany,
          inquiryId: o.inquiry_id,
          serviceCategory: o.service_category,
          projectName: o.project_name,
          projectDescription: o.project_description,
          orderDate: o.order_date,
          deliveryDate: o.delivery_date,
          agreedAmount: canViewFinance || canViewOperations ? Number(o.agreed_amount) : 0,
          assignedMemberIds: JSON.parse(o.assigned_members_json || '[]'),
          status: o.status,
          internalNotes: o.internal_notes,
          createdAt: o.created_at,
          updatedAt: o.updated_at,
          amountReceived: canViewFinance || canViewOperations ? received : 0,
          remainingBalance:
            canViewFinance || canViewOperations
              ? Math.max(0, Number(o.agreed_amount) - received)
              : 0,
          applicableExpenses: canViewFinance ? exp : 0,
        };
      });

    const tasks = sqlite
      .prepare(`
        SELECT t.*, o.order_number as orderNumber, o.project_name as projectName, m.name as assignedMemberName
        FROM tasks t
        JOIN orders o ON o.id = t.order_id
        LEFT JOIN team_members m ON m.id = t.assigned_member_id
        ORDER BY t.id DESC
      `)
      .all()
      .filter((t: any) =>
        user.role === 'Team Member' && user.teamMemberId
          ? t.assigned_member_id === user.teamMemberId
          : true
      )
      .map((t: any) => ({
        id: t.id,
        orderId: t.order_id,
        orderNumber: t.orderNumber,
        projectName: t.projectName,
        title: t.title,
        description: t.description,
        assignedMemberId: t.assigned_member_id,
        assignedMemberName: t.assignedMemberName || 'Unassigned',
        deadline: t.deadline,
        priority: t.priority,
        status: t.status,
        internalNotes: t.internal_notes,
        attachments: JSON.parse(t.attachments_json || '[]'),
        createdAt: t.created_at,
      }));

    const clients =
      canViewOperations || canViewFinance
        ? sqlite
            .prepare('SELECT * FROM clients ORDER BY id DESC')
            .all()
            .map((c: any) => {
              const clientOrders = rawOrders.filter((o) => o.client_id === c.id && o.status !== 'Cancelled');
              const totalProjectValue = clientOrders.reduce((s, o) => s + Number(o.agreed_amount || 0), 0);
              const totalReceivedPayments = allIncome
                .filter((tx) => tx.client_id === c.id && tx.payment_status === 'Paid')
                .reduce((s, tx) => s + Number(tx.amount || 0), 0);
              return {
                id: c.id,
                name: c.name,
                email: c.email,
                phone: c.phone,
                whatsapp: c.whatsapp,
                companyName: c.company_name,
                notes: c.notes,
                createdAt: c.created_at,
                orderCount: clientOrders.length,
                totalProjectValue,
                totalReceivedPayments,
                outstandingBalance: Math.max(0, totalProjectValue - totalReceivedPayments),
              };
            })
        : [];

    const inquiries = canViewOperations
      ? sqlite
          .prepare('SELECT * FROM client_inquiries ORDER BY id DESC')
          .all()
          .map((r: any) => ({
            id: r.id,
            inquiryCode: r.inquiry_code,
            fullName: r.full_name,
            email: r.email,
            whatsapp: r.whatsapp,
            companyName: r.company_name,
            requiredService: r.required_service,
            projectDescription: r.project_description,
            preferredDate: r.preferred_date,
            preferredTime: r.preferred_time,
            contactMethod: r.contact_method,
            additionalNotes: r.additional_notes,
            status: r.status,
            createdAt: r.created_at,
          }))
      : [];

    const meetings = canViewOperations
      ? sqlite
          .prepare('SELECT * FROM meetings ORDER BY id DESC')
          .all()
          .map((m: any) => ({
            id: m.id,
            inquiryId: m.inquiry_id,
            clientName: m.client_name,
            clientEmail: m.client_email,
            requestedDate: m.requested_date,
            requestedTime: m.requested_time,
            confirmedDate: m.confirmed_date,
            confirmedTime: m.confirmed_time,
            suggestedDate: m.suggested_date,
            suggestedTime: m.suggested_time,
            meetLink: m.meet_link,
            status: m.status,
            notes: m.notes,
            createdAt: m.created_at,
          }))
      : [];

    const portfolio = canViewOperations
      ? sqlite
          .prepare('SELECT * FROM portfolio_projects ORDER BY id DESC')
          .all()
          .map((r: any) => ({
            id: r.id,
            title: r.title,
            category: r.category,
            thumbnail: r.thumbnail,
            media: JSON.parse(r.media_json || '[]'),
            videoUrl: r.video_url,
            description: r.description,
            completionDate: r.completion_date,
            tools: JSON.parse(r.tools_json || '[]'),
            liveUrl: r.live_url,
            isPublished: Boolean(r.is_published),
            isFeatured: Boolean(r.is_featured),
            createdAt: r.created_at,
          }))
      : [];

    const testimonials = canViewOperations
      ? sqlite
          .prepare('SELECT * FROM testimonials ORDER BY id DESC')
          .all()
          .map((r: any) => ({
            id: r.id,
            clientName: r.client_name,
            company: r.company,
            role: r.role,
            feedback: r.feedback,
            projectCategory: r.project_category,
            profileImage: r.profile_image,
            isApproved: Boolean(r.is_approved),
            createdAt: r.created_at,
          }))
      : [];

    const incomeTransactions = canViewFinance
      ? allIncome.map((i) => ({
          id: i.id,
          transactionCode: i.transaction_code,
          orderId: i.order_id,
          orderNumber: i.orderNumber,
          clientId: i.client_id,
          clientName: i.clientName,
          amount: Number(i.amount),
          paymentMethod: i.payment_method,
          transactionDate: i.transaction_date,
          paymentStatus: i.payment_status,
          notes: i.notes,
          createdAt: i.created_at,
        }))
      : [];

    const expenses = canViewFinance
      ? allExpenses.map((e) => ({
          id: e.id,
          expenseCode: e.expense_code,
          title: e.title,
          category: e.category,
          amount: Number(e.amount),
          expenseDate: e.expense_date,
          paymentMethod: e.payment_method,
          orderId: e.order_id,
          orderNumber: e.orderNumber || '',
          description: e.description,
          receiptName: e.receipt_name,
          receiptDataUrl: e.receipt_data_url,
          createdAt: e.created_at,
        }))
      : [];

    const defaultDistribution = canViewFinance ? getDefaultDistributionShares() : [];

    const projectDistributions = canViewFinance
      ? sqlite
          .prepare('SELECT * FROM project_distribution_rules ORDER BY id DESC')
          .all()
          .map((r: any) => ({
            id: r.id,
            orderId: r.order_id,
            mode: r.mode,
            shares: JSON.parse(r.shares_json || '[]'),
            needsReview: Boolean(r.needs_review),
            finalizedAt: r.finalized_at,
            updatedAt: r.updated_at,
          }))
      : [];

    const teamEarnings = sqlite
      .prepare(`
        SELECT te.*, o.order_number as orderNumber, o.project_name as projectName, m.name as memberName
        FROM team_earnings te
        JOIN orders o ON o.id = te.order_id
        JOIN team_members m ON m.id = te.member_id
        ORDER BY te.order_id DESC, m.display_order ASC
      `)
      .all()
      .filter((r: any) => {
        if (canViewFinance) return true;
        if (user.role === 'Team Member' && user.teamMemberId) {
          return r.member_id === user.teamMemberId;
        }
        return false;
      })
      .map((r: any) => ({
        id: r.id,
        orderId: r.order_id,
        orderNumber: r.orderNumber,
        projectName: r.projectName,
        memberId: r.member_id,
        memberName: r.memberName,
        percentage: Number(r.percentage),
        earnedAmount: Number(r.earned_amount),
        netProfitBasis: Number(r.net_profit_basis),
        status: r.status,
        calculatedAt: r.calculated_at,
      }));

    const teamPayouts = sqlite
      .prepare(`
        SELECT tp.*, m.name as memberName, o.order_number as orderNumber
        FROM team_payouts tp
        JOIN team_members m ON m.id = tp.member_id
        LEFT JOIN orders o ON o.id = tp.order_id
        ORDER BY tp.payout_date DESC, tp.id DESC
      `)
      .all()
      .filter((r: any) => {
        if (canViewFinance) return true;
        if (user.role === 'Team Member' && user.teamMemberId) {
          return r.member_id === user.teamMemberId;
        }
        return false;
      })
      .map((r: any) => ({
        id: r.id,
        payoutCode: r.payout_code,
        memberId: r.member_id,
        memberName: r.memberName,
        orderId: r.order_id,
        orderNumber: r.orderNumber || '',
        amount: Number(r.amount),
        paymentMethod: r.payment_method,
        payoutDate: r.payout_date,
        notes: r.notes,
        createdAt: r.created_at,
      }));

    const financialSummary = canViewFinance
      ? calculateCompanyFinancials(
          rawOrders.map((o) => ({
            id: o.id,
            agreedAmount: Number(o.agreed_amount),
            status: o.status,
          })),
          allIncome.map((tx) => ({
            orderId: tx.order_id,
            amount: Number(tx.amount),
            paymentStatus: tx.payment_status,
          })),
          allExpenses.map((e) => ({
            category: e.category,
            amount: Number(e.amount),
          }))
        )
      : null;

    const users = isSuperAdmin
      ? sqlite
          .prepare('SELECT id, name, email, role, team_member_id as teamMemberId, is_active as isActive, created_at as createdAt FROM users ORDER BY id ASC')
          .all()
          .map((u: any) => ({
            ...u,
            isActive: Boolean(u.isActive),
          }))
      : [];

    const auditLogs = isSuperAdmin
      ? sqlite
          .prepare('SELECT * FROM audit_logs ORDER BY id DESC LIMIT 120')
          .all()
          .map((l: any) => ({
            id: l.id,
            actorUserId: l.actor_user_id,
            actorEmail: l.actor_email,
            actorRole: l.actor_role,
            action: l.action,
            entityType: l.entity_type,
            entityId: l.entity_id,
            details: JSON.parse(l.details_json || '{}'),
            createdAt: l.created_at,
          }))
      : [];

    res.json({
      user,
      settings,
      teamMembers,
      services,
      orders: mappedOrders,
      tasks,
      clients,
      inquiries,
      meetings,
      portfolio,
      testimonials,
      incomeTransactions,
      expenses,
      defaultDistribution,
      projectDistributions,
      teamEarnings,
      teamPayouts,
      financialSummary,
      users,
      auditLogs,
    });
  } catch (err) {
    console.error('Admin bootstrap failed:', err);
    res.status(500).json({ error: 'Failed to load workspace data.' });
  }
});

// ============================================================================
// ORDERS & TASKS ROUTES
// ============================================================================
const orderSchema = z.object({
  clientId: z.number().int().positive(),
  inquiryId: z.number().int().positive().nullable().optional(),
  serviceCategory: z.string().trim().min(2).max(100),
  projectName: z.string().trim().min(2).max(160),
  projectDescription: z.string().trim().max(3000).optional().default(''),
  orderDate: z.string().trim().min(4).max(30),
  deliveryDate: z.string().trim().max(30).optional().default(''),
  agreedAmount: z.number().min(0),
  assignedMemberIds: z.array(z.number().int().positive()).max(4).optional().default([]),
  status: z.enum(['New', 'Pending', 'In Progress', 'Under Review', 'Completed', 'Cancelled']),
  internalNotes: z.string().trim().max(2000).optional().default(''),
});

app.post(
  '/api/admin/orders',
  requireAuth,
  requireRoles('Super Admin', 'Admin / Manager'),
  (req: AuthenticatedRequest, res) => {
    const parsed = orderSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid order details.', details: parsed.error.flatten() });
      return;
    }
    const d = parsed.data;
    const orderNumber = generateCode('RSA');
    try {
      sqlite.exec('BEGIN');
      const result = sqlite
        .prepare(`
          INSERT INTO orders (
            order_number, client_id, inquiry_id, service_category, project_name,
            project_description, order_date, delivery_date, agreed_amount,
            assigned_members_json, status, internal_notes
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `)
        .run(
          orderNumber,
          d.clientId,
          d.inquiryId ?? null,
          d.serviceCategory,
          d.projectName,
          d.projectDescription,
          d.orderDate,
          d.deliveryDate,
          d.agreedAmount,
          JSON.stringify(d.assignedMemberIds),
          d.status,
          d.internalNotes
        );
      const orderId = Number(result.lastInsertRowid);

      // Snapshot current default percentages onto the new project so future default edits never alter it
      const defaults = getDefaultDistributionShares().map((s) => ({
        memberId: s.memberId,
        percentage: s.percentage,
      }));
      sqlite
        .prepare(`
          INSERT INTO project_distribution_rules (order_id, mode, shares_json, needs_review)
          VALUES (?, 'default', ?, 0)
        `)
        .run(orderId, JSON.stringify(defaults));

      recalculateOrderDistribution(orderId, false);
      writeAuditLog({
        actorUserId: req.authUser!.id,
        actorEmail: req.authUser!.email,
        actorRole: req.authUser!.role,
        action: 'CREATE_ORDER',
        entityType: 'order',
        entityId: orderNumber,
        details: { agreedAmount: d.agreedAmount, projectName: d.projectName },
      });
      sqlite.exec('COMMIT');
      res.status(201).json({ id: orderId, orderNumber });
    } catch (err) {
      sqlite.exec('ROLLBACK');
      console.error('Create order failed:', err);
      res.status(500).json({ error: 'Failed to create order.' });
    }
  }
);

app.patch(
  '/api/admin/orders/:id',
  requireAuth,
  requireRoles('Super Admin', 'Admin / Manager'),
  (req: AuthenticatedRequest, res) => {
    const orderId = Number(req.params.id);
    const parsed = orderSchema.partial().safeParse(req.body);
    if (!parsed.success || !Number.isInteger(orderId)) {
      res.status(400).json({ error: 'Invalid order update payload.' });
      return;
    }

    const existing = sqlite.prepare('SELECT * FROM orders WHERE id = ?').get(orderId) as any;
    if (!existing) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }

    const d = parsed.data;
    try {
      sqlite.exec('BEGIN');
      sqlite
        .prepare(`
          UPDATE orders SET
            client_id = ?, service_category = ?, project_name = ?, project_description = ?,
            order_date = ?, delivery_date = ?, agreed_amount = ?, assigned_members_json = ?,
            status = ?, internal_notes = ?, updated_at = datetime('now')
          WHERE id = ?
        `)
        .run(
          d.clientId ?? existing.client_id,
          d.serviceCategory ?? existing.service_category,
          d.projectName ?? existing.project_name,
          d.projectDescription ?? existing.project_description,
          d.orderDate ?? existing.order_date,
          d.deliveryDate ?? existing.delivery_date,
          d.agreedAmount ?? existing.agreed_amount,
          d.assignedMemberIds ? JSON.stringify(d.assignedMemberIds) : existing.assigned_members_json,
          d.status ?? existing.status,
          d.internalNotes ?? existing.internal_notes,
          orderId
        );

      const amountChanged =
        d.agreedAmount !== undefined && Number(d.agreedAmount) !== Number(existing.agreed_amount);
      recalculateOrderDistribution(orderId, amountChanged);
      if (amountChanged) {
        sqlite
          .prepare("UPDATE project_distribution_rules SET needs_review = 1, updated_at = datetime('now') WHERE order_id = ?")
          .run(orderId);
      }

      writeAuditLog({
        actorUserId: req.authUser!.id,
        actorEmail: req.authUser!.email,
        actorRole: req.authUser!.role,
        action: 'UPDATE_ORDER',
        entityType: 'order',
        entityId: existing.order_number,
        details: d as Record<string, unknown>,
      });
      sqlite.exec('COMMIT');
      res.json({ success: true });
    } catch (err) {
      sqlite.exec('ROLLBACK');
      console.error('Update order failed:', err);
      res.status(500).json({ error: 'Failed to update order.' });
    }
  }
);

app.delete(
  '/api/admin/orders/:id',
  requireAuth,
  requireRoles('Super Admin'),
  (req: AuthenticatedRequest, res) => {
    const orderId = Number(req.params.id);
    const existing = sqlite.prepare('SELECT order_number FROM orders WHERE id = ?').get(orderId) as any;
    if (!existing) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    sqlite.prepare('DELETE FROM orders WHERE id = ?').run(orderId);
    writeAuditLog({
      actorUserId: req.authUser!.id,
      actorEmail: req.authUser!.email,
      actorRole: req.authUser!.role,
      action: 'DELETE_ORDER',
      entityType: 'order',
      entityId: existing.order_number,
    });
    res.json({ success: true });
  }
);

const taskSchema = z.object({
  orderId: z.number().int().positive(),
  title: z.string().trim().min(2).max(160),
  description: z.string().trim().max(2000).optional().default(''),
  assignedMemberId: z.number().int().positive().nullable().optional().default(null),
  deadline: z.string().trim().max(30).optional().default(''),
  priority: z.enum(['Low', 'Medium', 'High', 'Urgent']).optional().default('Medium'),
  status: z.enum(['To Do', 'In Progress', 'Review', 'Completed']).optional().default('To Do'),
  internalNotes: z.string().trim().max(1500).optional().default(''),
  attachments: z
    .array(z.object({ name: z.string().max(160), url: z.string().max(500), size: z.string().optional() }))
    .optional()
    .default([]),
});

app.post(
  '/api/admin/tasks',
  requireAuth,
  requireRoles('Super Admin', 'Admin / Manager'),
  (req: AuthenticatedRequest, res) => {
    const parsed = taskSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid task payload.' });
      return;
    }
    const d = parsed.data;
    const result = sqlite
      .prepare(`
        INSERT INTO tasks (order_id, title, description, assigned_member_id, deadline, priority, status, internal_notes, attachments_json)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        d.orderId,
        d.title,
        d.description,
        d.assignedMemberId,
        d.deadline,
        d.priority,
        d.status,
        d.internalNotes,
        JSON.stringify(d.attachments)
      );
    writeAuditLog({
      actorUserId: req.authUser!.id,
      actorEmail: req.authUser!.email,
      actorRole: req.authUser!.role,
      action: 'CREATE_TASK',
      entityType: 'task',
      entityId: Number(result.lastInsertRowid),
      details: { title: d.title, orderId: d.orderId },
    });
    res.status(201).json({ id: Number(result.lastInsertRowid) });
  }
);

app.patch('/api/admin/tasks/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const taskId = Number(req.params.id);
  const existing = sqlite.prepare('SELECT * FROM tasks WHERE id = ?').get(taskId) as any;
  if (!existing) {
    res.status(404).json({ error: 'Task not found.' });
    return;
  }

  // Team members may only update status/notes on tasks assigned to them
  if (req.authUser!.role === 'Team Member') {
    if (existing.assigned_member_id !== req.authUser!.teamMemberId) {
      res.status(403).json({ error: 'You can only update tasks assigned to you.' });
      return;
    }
  } else if (req.authUser!.role === 'Finance Manager') {
    res.status(403).json({ error: 'Finance role cannot modify project tasks.' });
    return;
  }

  const parsed = taskSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid task update.' });
    return;
  }
  const d = parsed.data;
  sqlite
    .prepare(`
      UPDATE tasks SET
        title = ?, description = ?, assigned_member_id = ?, deadline = ?,
        priority = ?, status = ?, internal_notes = ?, attachments_json = ?
      WHERE id = ?
    `)
    .run(
      d.title ?? existing.title,
      d.description ?? existing.description,
      d.assignedMemberId !== undefined ? d.assignedMemberId : existing.assigned_member_id,
      d.deadline ?? existing.deadline,
      d.priority ?? existing.priority,
      d.status ?? existing.status,
      d.internalNotes ?? existing.internal_notes,
      d.attachments ? JSON.stringify(d.attachments) : existing.attachments_json,
      taskId
    );
  res.json({ success: true });
});

app.delete(
  '/api/admin/tasks/:id',
  requireAuth,
  requireRoles('Super Admin', 'Admin / Manager'),
  (req, res) => {
    sqlite.prepare('DELETE FROM tasks WHERE id = ?').run(Number(req.params.id));
    res.json({ success: true });
  }
);

// ============================================================================
// CLIENTS
// ============================================================================
const clientSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(160),
  phone: z.string().trim().max(40).optional().default(''),
  whatsapp: z.string().trim().max(40).optional().default(''),
  companyName: z.string().trim().max(120).optional().default(''),
  notes: z.string().trim().max(2000).optional().default(''),
});

app.post(
  '/api/admin/clients',
  requireAuth,
  requireRoles('Super Admin', 'Admin / Manager'),
  (req: AuthenticatedRequest, res) => {
    const parsed = clientSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid client fields.' });
      return;
    }
    const d = parsed.data;
    const result = sqlite
      .prepare('INSERT INTO clients (name, email, phone, whatsapp, company_name, notes) VALUES (?, ?, ?, ?, ?, ?)')
      .run(d.name, d.email, d.phone, d.whatsapp, d.companyName, d.notes);
    writeAuditLog({
      actorUserId: req.authUser!.id,
      actorEmail: req.authUser!.email,
      actorRole: req.authUser!.role,
      action: 'CREATE_CLIENT',
      entityType: 'client',
      entityId: Number(result.lastInsertRowid),
      details: { name: d.name },
    });
    res.status(201).json({ id: Number(result.lastInsertRowid) });
  }
);

app.patch(
  '/api/admin/clients/:id',
  requireAuth,
  requireRoles('Super Admin', 'Admin / Manager'),
  (req: AuthenticatedRequest, res) => {
    const id = Number(req.params.id);
    const existing = sqlite.prepare('SELECT * FROM clients WHERE id = ?').get(id) as any;
    if (!existing) {
      res.status(404).json({ error: 'Client not found.' });
      return;
    }
    const parsed = clientSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid client update.' });
      return;
    }
    const d = parsed.data;
    sqlite
      .prepare('UPDATE clients SET name = ?, email = ?, phone = ?, whatsapp = ?, company_name = ?, notes = ? WHERE id = ?')
      .run(
        d.name ?? existing.name,
        d.email ?? existing.email,
        d.phone ?? existing.phone,
        d.whatsapp ?? existing.whatsapp,
        d.companyName ?? existing.company_name,
        d.notes ?? existing.notes,
        id
      );
    res.json({ success: true });
  }
);

// ============================================================================
// INCOME & EXPENSES (Transactional + Recalculates Order Distribution)
// ============================================================================
const incomeSchema = z.object({
  orderId: z.number().int().positive(),
  amount: z.number().positive(),
  paymentMethod: z.enum(['Bank Transfer', 'Cash', 'Online Payment', 'Other']),
  transactionDate: z.string().trim().min(4).max(30),
  paymentStatus: z.enum(['Paid', 'Pending', 'Failed', 'Refunded']),
  notes: z.string().trim().max(1000).optional().default(''),
});

app.post(
  '/api/admin/income',
  requireAuth,
  requireRoles('Super Admin', 'Finance Manager'),
  (req: AuthenticatedRequest, res) => {
    const parsed = incomeSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid income transaction fields.' });
      return;
    }
    const d = parsed.data;
    const order = sqlite.prepare('SELECT id, client_id, order_number FROM orders WHERE id = ?').get(d.orderId) as any;
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }

    const txCode = generateCode('TXN');
    try {
      sqlite.exec('BEGIN');
      const result = sqlite
        .prepare(`
          INSERT INTO income_transactions (transaction_code, order_id, client_id, amount, payment_method, transaction_date, payment_status, notes)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `)
        .run(txCode, d.orderId, order.client_id, d.amount, d.paymentMethod, d.transactionDate, d.paymentStatus, d.notes);

      recalculateOrderDistribution(d.orderId, true);
      writeAuditLog({
        actorUserId: req.authUser!.id,
        actorEmail: req.authUser!.email,
        actorRole: req.authUser!.role,
        action: 'RECORD_INCOME',
        entityType: 'income_transaction',
        entityId: txCode,
        details: { orderNumber: order.order_number, amount: d.amount, status: d.paymentStatus },
      });
      sqlite.exec('COMMIT');
      res.status(201).json({ id: Number(result.lastInsertRowid), transactionCode: txCode });
    } catch (err) {
      sqlite.exec('ROLLBACK');
      console.error('Record income failed:', err);
      res.status(500).json({ error: 'Failed to record income transaction.' });
    }
  }
);

app.patch(
  '/api/admin/income/:id',
  requireAuth,
  requireRoles('Super Admin', 'Finance Manager'),
  (req: AuthenticatedRequest, res) => {
    const id = Number(req.params.id);
    const existing = sqlite.prepare('SELECT * FROM income_transactions WHERE id = ?').get(id) as any;
    if (!existing) {
      res.status(404).json({ error: 'Transaction not found.' });
      return;
    }
    const parsed = incomeSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid transaction update.' });
      return;
    }
    const d = parsed.data;
    try {
      sqlite.exec('BEGIN');
      sqlite
        .prepare(`
          UPDATE income_transactions SET amount = ?, payment_method = ?, transaction_date = ?, payment_status = ?, notes = ?
          WHERE id = ?
        `)
        .run(
          d.amount ?? existing.amount,
          d.paymentMethod ?? existing.payment_method,
          d.transactionDate ?? existing.transaction_date,
          d.paymentStatus ?? existing.payment_status,
          d.notes ?? existing.notes,
          id
        );
      recalculateOrderDistribution(existing.order_id, true);
      writeAuditLog({
        actorUserId: req.authUser!.id,
        actorEmail: req.authUser!.email,
        actorRole: req.authUser!.role,
        action: 'UPDATE_INCOME',
        entityType: 'income_transaction',
        entityId: existing.transaction_code,
        details: d as Record<string, unknown>,
      });
      sqlite.exec('COMMIT');
      res.json({ success: true });
    } catch (err) {
      sqlite.exec('ROLLBACK');
      res.status(500).json({ error: 'Failed to update transaction.' });
    }
  }
);

app.delete(
  '/api/admin/income/:id',
  requireAuth,
  requireRoles('Super Admin', 'Finance Manager'),
  (req: AuthenticatedRequest, res) => {
    const id = Number(req.params.id);
    const existing = sqlite.prepare('SELECT * FROM income_transactions WHERE id = ?').get(id) as any;
    if (!existing) {
      res.status(404).json({ error: 'Transaction not found.' });
      return;
    }
    try {
      sqlite.exec('BEGIN');
      sqlite.prepare('DELETE FROM income_transactions WHERE id = ?').run(id);
      recalculateOrderDistribution(existing.order_id, true);
      writeAuditLog({
        actorUserId: req.authUser!.id,
        actorEmail: req.authUser!.email,
        actorRole: req.authUser!.role,
        action: 'DELETE_INCOME',
        entityType: 'income_transaction',
        entityId: existing.transaction_code,
      });
      sqlite.exec('COMMIT');
      res.json({ success: true });
    } catch (err) {
      sqlite.exec('ROLLBACK');
      res.status(500).json({ error: 'Failed to delete transaction.' });
    }
  }
);

const expenseSchema = z.object({
  title: z.string().trim().min(2).max(160),
  category: z.enum([
    'Marketing Expenses',
    'Advertising Expenses',
    'Software & Subscriptions',
    'Domain & Hosting',
    'Equipment',
    'Internet & Utilities',
    'Office Expenses',
    'Project-related Expenses',
    'Transportation',
    'Other Expenses',
  ]),
  amount: z.number().min(0),
  expenseDate: z.string().trim().min(4).max(30),
  paymentMethod: z.enum(['Bank Transfer', 'Cash', 'Online Payment', 'Other']),
  orderId: z.number().int().positive().nullable().optional().default(null),
  description: z.string().trim().max(1500).optional().default(''),
  receiptName: z.string().trim().max(200).optional().default(''),
  receiptDataUrl: z.string().max(1_500_000).optional().default(''),
});

app.post(
  '/api/admin/expenses',
  requireAuth,
  requireRoles('Super Admin', 'Finance Manager'),
  (req: AuthenticatedRequest, res) => {
    const parsed = expenseSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid expense payload.' });
      return;
    }
    const d = parsed.data;
    const expCode = generateCode('EXP');
    try {
      sqlite.exec('BEGIN');
      const result = sqlite
        .prepare(`
          INSERT INTO expenses (expense_code, title, category, amount, expense_date, payment_method, order_id, description, receipt_name, receipt_data_url)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `)
        .run(
          expCode,
          d.title,
          d.category,
          d.amount,
          d.expenseDate,
          d.paymentMethod,
          d.orderId,
          d.description,
          d.receiptName,
          d.receiptDataUrl
        );
      if (d.orderId) {
        recalculateOrderDistribution(d.orderId, true);
      }
      writeAuditLog({
        actorUserId: req.authUser!.id,
        actorEmail: req.authUser!.email,
        actorRole: req.authUser!.role,
        action: 'CREATE_EXPENSE',
        entityType: 'expense',
        entityId: expCode,
        details: { title: d.title, category: d.category, amount: d.amount, orderId: d.orderId },
      });
      sqlite.exec('COMMIT');
      res.status(201).json({ id: Number(result.lastInsertRowid), expenseCode: expCode });
    } catch (err) {
      sqlite.exec('ROLLBACK');
      console.error('Create expense failed:', err);
      res.status(500).json({ error: 'Failed to record expense.' });
    }
  }
);

app.patch(
  '/api/admin/expenses/:id',
  requireAuth,
  requireRoles('Super Admin', 'Finance Manager'),
  (req: AuthenticatedRequest, res) => {
    const id = Number(req.params.id);
    const existing = sqlite.prepare('SELECT * FROM expenses WHERE id = ?').get(id) as any;
    if (!existing) {
      res.status(404).json({ error: 'Expense not found.' });
      return;
    }
    const parsed = expenseSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid expense update.' });
      return;
    }
    const d = parsed.data;
    const nextOrderId = d.orderId !== undefined ? d.orderId : existing.order_id;
    try {
      sqlite.exec('BEGIN');
      sqlite
        .prepare(`
          UPDATE expenses SET title = ?, category = ?, amount = ?, expense_date = ?, payment_method = ?, order_id = ?, description = ?, receipt_name = ?, receipt_data_url = ?
          WHERE id = ?
        `)
        .run(
          d.title ?? existing.title,
          d.category ?? existing.category,
          d.amount ?? existing.amount,
          d.expenseDate ?? existing.expense_date,
          d.paymentMethod ?? existing.payment_method,
          nextOrderId,
          d.description ?? existing.description,
          d.receiptName ?? existing.receipt_name,
          d.receiptDataUrl ?? existing.receipt_data_url,
          id
        );
      if (existing.order_id) recalculateOrderDistribution(existing.order_id, true);
      if (nextOrderId && nextOrderId !== existing.order_id) recalculateOrderDistribution(nextOrderId, true);
      writeAuditLog({
        actorUserId: req.authUser!.id,
        actorEmail: req.authUser!.email,
        actorRole: req.authUser!.role,
        action: 'UPDATE_EXPENSE',
        entityType: 'expense',
        entityId: existing.expense_code,
        details: d as Record<string, unknown>,
      });
      sqlite.exec('COMMIT');
      res.json({ success: true });
    } catch (err) {
      sqlite.exec('ROLLBACK');
      res.status(500).json({ error: 'Failed to update expense.' });
    }
  }
);

app.delete(
  '/api/admin/expenses/:id',
  requireAuth,
  requireRoles('Super Admin', 'Finance Manager'),
  (req: AuthenticatedRequest, res) => {
    const id = Number(req.params.id);
    const existing = sqlite.prepare('SELECT * FROM expenses WHERE id = ?').get(id) as any;
    if (!existing) {
      res.status(404).json({ error: 'Expense not found.' });
      return;
    }
    try {
      sqlite.exec('BEGIN');
      sqlite.prepare('DELETE FROM expenses WHERE id = ?').run(id);
      if (existing.order_id) {
        recalculateOrderDistribution(existing.order_id, true);
      }
      writeAuditLog({
        actorUserId: req.authUser!.id,
        actorEmail: req.authUser!.email,
        actorRole: req.authUser!.role,
        action: 'DELETE_EXPENSE',
        entityType: 'expense',
        entityId: existing.expense_code,
      });
      sqlite.exec('COMMIT');
      res.json({ success: true });
    } catch (err) {
      sqlite.exec('ROLLBACK');
      res.status(500).json({ error: 'Failed to delete expense.' });
    }
  }
);

// ============================================================================
// 4-MEMBER REVENUE DISTRIBUTION & PAYOUTS
// ============================================================================
const distributionSharesSchema = z.object({
  shares: z.array(
    z.object({
      memberId: z.number().int().positive(),
      percentage: z.number().min(0).max(100),
    })
  ),
});

app.put(
  '/api/admin/distribution/defaults',
  requireAuth,
  requireRoles('Super Admin', 'Finance Manager'),
  (req: AuthenticatedRequest, res) => {
    const parsed = distributionSharesSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid default percentage format.' });
      return;
    }
    const validation = validateDistributionPercentages(parsed.data.shares);
    if (!validation.valid) {
      res.status(400).json({ error: validation.error });
      return;
    }

    // Changing default percentages MUST NOT modify historical project distributions!
    try {
      sqlite.exec('BEGIN');
      const stmt = sqlite.prepare(`
        INSERT INTO default_distribution_rules (member_id, percentage, updated_at)
        VALUES (?, ?, datetime('now'))
        ON CONFLICT(member_id) DO UPDATE SET percentage = excluded.percentage, updated_at = datetime('now')
      `);
      for (const s of parsed.data.shares) {
        stmt.run(s.memberId, s.percentage);
      }
      writeAuditLog({
        actorUserId: req.authUser!.id,
        actorEmail: req.authUser!.email,
        actorRole: req.authUser!.role,
        action: 'UPDATE_DEFAULT_DISTRIBUTION',
        entityType: 'default_distribution_rules',
        entityId: 'global',
        details: { shares: parsed.data.shares },
      });
      sqlite.exec('COMMIT');
      res.json({ success: true, validation });
    } catch (err) {
      sqlite.exec('ROLLBACK');
      res.status(500).json({ error: 'Failed to save default distribution rules.' });
    }
  }
);

const projectDistSchema = z.object({
  mode: z.enum(['default', 'custom']),
  shares: z
    .array(
      z.object({
        memberId: z.number().int().positive(),
        percentage: z.number().min(0).max(100),
      })
    )
    .optional(),
});

app.put(
  '/api/admin/distribution/order/:orderId',
  requireAuth,
  requireRoles('Super Admin', 'Finance Manager'),
  (req: AuthenticatedRequest, res) => {
    const orderId = Number(req.params.orderId);
    const parsed = projectDistSchema.safeParse(req.body);
    if (!parsed.success || !Number.isInteger(orderId)) {
      res.status(400).json({ error: 'Invalid project distribution payload.' });
      return;
    }

    const order = sqlite.prepare('SELECT id, order_number, agreed_amount FROM orders WHERE id = ?').get(orderId) as any;
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }

    const shares: DistributionShare[] =
      parsed.data.mode === 'default'
        ? getDefaultDistributionShares().map((s) => ({
            memberId: s.memberId,
            percentage: s.percentage,
          }))
        : parsed.data.shares || [];

    const validation = validateDistributionPercentages(shares);
    if (!validation.valid) {
      res.status(400).json({ error: validation.error });
      return;
    }

    try {
      sqlite.exec('BEGIN');
      sqlite
        .prepare(`
          INSERT INTO project_distribution_rules (order_id, mode, shares_json, needs_review, updated_at)
          VALUES (?, ?, ?, 0, datetime('now'))
          ON CONFLICT(order_id) DO UPDATE SET
            mode = excluded.mode,
            shares_json = excluded.shares_json,
            needs_review = 0,
            updated_at = datetime('now')
        `)
        .run(orderId, parsed.data.mode, JSON.stringify(shares));

      recalculateOrderDistribution(orderId, false);
      writeAuditLog({
        actorUserId: req.authUser!.id,
        actorEmail: req.authUser!.email,
        actorRole: req.authUser!.role,
        action: 'UPDATE_PROJECT_DISTRIBUTION',
        entityType: 'order_distribution',
        entityId: order.order_number,
        details: { mode: parsed.data.mode, shares },
      });
      sqlite.exec('COMMIT');
      res.json({ success: true });
    } catch (err) {
      sqlite.exec('ROLLBACK');
      res.status(500).json({ error: 'Failed to update project distribution.' });
    }
  }
);

app.post(
  '/api/admin/distribution/order/:orderId/approve-review',
  requireAuth,
  requireRoles('Super Admin', 'Finance Manager'),
  (req: AuthenticatedRequest, res) => {
    const orderId = Number(req.params.orderId);
    const order = sqlite.prepare('SELECT order_number FROM orders WHERE id = ?').get(orderId) as any;
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    sqlite
      .prepare("UPDATE project_distribution_rules SET needs_review = 0, updated_at = datetime('now') WHERE order_id = ?")
      .run(orderId);
    writeAuditLog({
      actorUserId: req.authUser!.id,
      actorEmail: req.authUser!.email,
      actorRole: req.authUser!.role,
      action: 'APPROVE_DISTRIBUTION_REVIEW',
      entityType: 'order_distribution',
      entityId: order.order_number,
    });
    res.json({ success: true });
  }
);

const payoutSchema = z.object({
  memberId: z.number().int().positive(),
  orderId: z.number().int().positive().nullable().optional().default(null),
  amount: z.number().positive(),
  paymentMethod: z.enum(['Bank Transfer', 'Cash', 'Online Payment', 'Other']),
  payoutDate: z.string().trim().min(4).max(30),
  notes: z.string().trim().max(1000).optional().default(''),
});

app.post(
  '/api/admin/payouts',
  requireAuth,
  requireRoles('Super Admin', 'Finance Manager'),
  (req: AuthenticatedRequest, res) => {
    const parsed = payoutSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid payout fields.' });
      return;
    }
    const d = parsed.data;
    const payoutCode = generateCode('PAY');
    const result = sqlite
      .prepare(`
        INSERT INTO team_payouts (payout_code, member_id, order_id, amount, payment_method, payout_date, notes)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `)
      .run(payoutCode, d.memberId, d.orderId, d.amount, d.paymentMethod, d.payoutDate, d.notes);

    writeAuditLog({
      actorUserId: req.authUser!.id,
      actorEmail: req.authUser!.email,
      actorRole: req.authUser!.role,
      action: 'RECORD_MEMBER_PAYOUT',
      entityType: 'team_payout',
      entityId: payoutCode,
      details: { memberId: d.memberId, orderId: d.orderId, amount: d.amount },
    });
    res.status(201).json({ id: Number(result.lastInsertRowid), payoutCode });
  }
);

// ============================================================================
// BOOKINGS, INQUIRIES & MEETINGS
// ============================================================================
app.patch(
  '/api/admin/inquiries/:id',
  requireAuth,
  requireRoles('Super Admin', 'Admin / Manager'),
  (req: AuthenticatedRequest, res) => {
    const id = Number(req.params.id);
    const existing = sqlite.prepare('SELECT * FROM client_inquiries WHERE id = ?').get(id) as any;
    if (!existing) {
      res.status(404).json({ error: 'Inquiry not found.' });
      return;
    }
    const status = String(req.body.status || existing.status);
    sqlite.prepare('UPDATE client_inquiries SET status = ? WHERE id = ?').run(status, id);
    writeAuditLog({
      actorUserId: req.authUser!.id,
      actorEmail: req.authUser!.email,
      actorRole: req.authUser!.role,
      action: 'UPDATE_INQUIRY_STATUS',
      entityType: 'client_inquiry',
      entityId: existing.inquiry_code,
      details: { status },
    });
    res.json({ success: true });
  }
);

app.post(
  '/api/admin/inquiries/:id/convert',
  requireAuth,
  requireRoles('Super Admin', 'Admin / Manager'),
  (req: AuthenticatedRequest, res) => {
    const id = Number(req.params.id);
    const inq = sqlite.prepare('SELECT * FROM client_inquiries WHERE id = ?').get(id) as any;
    if (!inq) {
      res.status(404).json({ error: 'Inquiry not found.' });
      return;
    }
    const agreedAmount = Number(req.body.agreedAmount || 0);
    const deliveryDate = String(req.body.deliveryDate || '');
    const projectName = String(req.body.projectName || `${inq.required_service} — ${inq.full_name}`);

    try {
      sqlite.exec('BEGIN');
      // Find or create client by email
      let client = sqlite.prepare('SELECT id FROM clients WHERE email = ?').get(inq.email) as { id: number } | undefined;
      if (!client) {
        const clientRes = sqlite
          .prepare('INSERT INTO clients (name, email, phone, whatsapp, company_name, notes) VALUES (?, ?, ?, ?, ?, ?)')
          .run(inq.full_name, inq.email, inq.whatsapp, inq.whatsapp, inq.company_name, `Converted from ${inq.inquiry_code}`);
        client = { id: Number(clientRes.lastInsertRowid) };
      }

      const orderNumber = generateCode('RSA');
      const today = new Date().toISOString().slice(0, 10);
      const orderRes = sqlite
        .prepare(`
          INSERT INTO orders (
            order_number, client_id, inquiry_id, service_category, project_name,
            project_description, order_date, delivery_date, agreed_amount,
            assigned_members_json, status, internal_notes
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, '[]', 'New', ?)
        `)
        .run(
          orderNumber,
          client.id,
          id,
          inq.required_service,
          projectName,
          inq.project_description,
          today,
          deliveryDate,
          Math.max(0, agreedAmount),
          `Converted from inquiry ${inq.inquiry_code}`
        );
      const orderId = Number(orderRes.lastInsertRowid);

      const defaults = getDefaultDistributionShares().map((s) => ({
        memberId: s.memberId,
        percentage: s.percentage,
      }));
      sqlite
        .prepare("INSERT INTO project_distribution_rules (order_id, mode, shares_json, needs_review) VALUES (?, 'default', ?, 0)")
        .run(orderId, JSON.stringify(defaults));
      recalculateOrderDistribution(orderId, false);

      sqlite.prepare("UPDATE client_inquiries SET status = 'Converted to Order' WHERE id = ?").run(id);
      writeAuditLog({
        actorUserId: req.authUser!.id,
        actorEmail: req.authUser!.email,
        actorRole: req.authUser!.role,
        action: 'CONVERT_INQUIRY_TO_ORDER',
        entityType: 'order',
        entityId: orderNumber,
        details: { inquiryCode: inq.inquiry_code, agreedAmount },
      });
      sqlite.exec('COMMIT');
      res.status(201).json({ orderId, orderNumber, clientId: client.id });
    } catch (err) {
      sqlite.exec('ROLLBACK');
      console.error('Convert inquiry failed:', err);
      res.status(500).json({ error: 'Failed to convert inquiry to order.' });
    }
  }
);

const meetingUpdateSchema = z.object({
  status: z.enum(['Requested', 'Suggested Alternative', 'Confirmed', 'Completed', 'Cancelled']),
  confirmedDate: z.string().trim().max(40).optional(),
  confirmedTime: z.string().trim().max(40).optional(),
  suggestedDate: z.string().trim().max(40).optional(),
  suggestedTime: z.string().trim().max(40).optional(),
  meetLink: z.string().trim().max(300).optional(),
  notes: z.string().trim().max(1500).optional(),
});

app.patch(
  '/api/admin/meetings/:id',
  requireAuth,
  requireRoles('Super Admin', 'Admin / Manager'),
  (req: AuthenticatedRequest, res) => {
    const id = Number(req.params.id);
    const existing = sqlite.prepare('SELECT * FROM meetings WHERE id = ?').get(id) as any;
    if (!existing) {
      res.status(404).json({ error: 'Meeting request not found.' });
      return;
    }
    const parsed = meetingUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid meeting update.' });
      return;
    }
    const d = parsed.data;
    const safeMeetLink = d.meetLink ? sanitizeSafeUrl(d.meetLink) : existing.meet_link;
    sqlite
      .prepare(`
        UPDATE meetings SET
          status = ?, confirmed_date = ?, confirmed_time = ?,
          suggested_date = ?, suggested_time = ?, meet_link = ?, notes = ?
        WHERE id = ?
      `)
      .run(
        d.status,
        d.confirmedDate ?? existing.confirmed_date,
        d.confirmedTime ?? existing.confirmed_time,
        d.suggestedDate ?? existing.suggested_date,
        d.suggestedTime ?? existing.suggested_time,
        safeMeetLink,
        d.notes ?? existing.notes,
        id
      );

    if (existing.inquiry_id && d.status === 'Confirmed') {
      sqlite
        .prepare("UPDATE client_inquiries SET status = 'Meeting Scheduled' WHERE id = ?")
        .run(existing.inquiry_id);
    }

    writeAuditLog({
      actorUserId: req.authUser!.id,
      actorEmail: req.authUser!.email,
      actorRole: req.authUser!.role,
      action: 'UPDATE_MEETING',
      entityType: 'meeting',
      entityId: id,
      details: { status: d.status, confirmedDate: d.confirmedDate, meetLink: safeMeetLink },
    });
    res.json({ success: true });
  }
);

// ============================================================================
// PORTFOLIO, TEAM, SERVICES, TESTIMONIALS & WEBSITE CMS
// ============================================================================
const portfolioSchema = z.object({
  title: z.string().trim().min(2).max(160),
  category: z.enum([
    'Digital Marketing',
    'Graphics Design',
    'Video Editing',
    'Motion Graphics',
    'Web Development',
    'Branding',
  ]),
  thumbnail: z.string().trim().max(500).optional().default(''),
  media: z.array(z.string().trim().max(500)).optional().default([]),
  videoUrl: z.string().trim().max(500).optional().default(''),
  description: z.string().trim().min(10).max(3000),
  completionDate: z.string().trim().max(30).optional().default(''),
  tools: z.array(z.string().trim().max(60)).optional().default([]),
  liveUrl: z.string().trim().max(500).optional().default(''),
  isPublished: z.boolean().optional().default(true),
  isFeatured: z.boolean().optional().default(false),
});

const ALLOWED_UPLOAD_MIME: Record<string, { ext: string; kind: 'video' | 'image' }> = {
  'video/mp4': { ext: '.mp4', kind: 'video' },
  'video/webm': { ext: '.webm', kind: 'video' },
  'video/quicktime': { ext: '.mov', kind: 'video' },
  'video/ogg': { ext: '.ogv', kind: 'video' },
  'image/jpeg': { ext: '.jpg', kind: 'image' },
  'image/png': { ext: '.png', kind: 'image' },
  'image/webp': { ext: '.webp', kind: 'image' },
};

app.post(
  '/api/admin/media-upload',
  requireAuth,
  requireRoles('Super Admin', 'Admin / Manager'),
  express.raw({
    type: Object.keys(ALLOWED_UPLOAD_MIME),
    limit: '80mb',
  }),
  (req: AuthenticatedRequest, res) => {
    const contentType = String(req.headers['content-type'] || '')
      .split(';')[0]
      .trim()
      .toLowerCase();
    const spec = ALLOWED_UPLOAD_MIME[contentType];
    if (!spec) {
      res.status(400).json({
        error: 'Unsupported media format. Upload MP4, WebM, MOV, JPG, PNG, or WebP.',
      });
      return;
    }
    if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
      res.status(400).json({ error: 'Uploaded file is empty.' });
      return;
    }

    const fileName = `media-${Date.now()}-${crypto.randomBytes(6).toString('hex')}${spec.ext}`;
    const destPath = path.join(UPLOADS_DIR, fileName);
    fs.writeFileSync(destPath, req.body);

    const url = `/uploads/${fileName}`;
    writeAuditLog({
      actorUserId: req.authUser!.id,
      actorEmail: req.authUser!.email,
      actorRole: req.authUser!.role,
      action: 'UPLOAD_PORTFOLIO_MEDIA',
      entityType: 'media',
      entityId: fileName,
      details: { kind: spec.kind, bytes: req.body.length, url },
    });

    res.status(201).json({ url, kind: spec.kind, size: req.body.length });
  }
);

app.post(
  '/api/admin/portfolio',
  requireAuth,
  requireRoles('Super Admin', 'Admin / Manager'),
  (req: AuthenticatedRequest, res) => {
    const parsed = portfolioSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid portfolio project payload.' });
      return;
    }
    const d = parsed.data;
    const result = sqlite
      .prepare(`
        INSERT INTO portfolio_projects (title, category, thumbnail, media_json, video_url, description, completion_date, tools_json, live_url, is_published, is_featured)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        d.title,
        d.category,
        sanitizeSafeUrl(d.thumbnail),
        JSON.stringify(d.media.map((m) => sanitizeSafeUrl(m)).filter(Boolean)),
        sanitizeSafeUrl(d.videoUrl),
        d.description,
        d.completionDate,
        JSON.stringify(d.tools),
        sanitizeSafeUrl(d.liveUrl),
        d.isPublished ? 1 : 0,
        d.isFeatured ? 1 : 0
      );
    writeAuditLog({
      actorUserId: req.authUser!.id,
      actorEmail: req.authUser!.email,
      actorRole: req.authUser!.role,
      action: 'CREATE_PORTFOLIO_PROJECT',
      entityType: 'portfolio_project',
      entityId: Number(result.lastInsertRowid),
      details: { title: d.title },
    });
    res.status(201).json({ id: Number(result.lastInsertRowid) });
  }
);

app.patch(
  '/api/admin/portfolio/:id',
  requireAuth,
  requireRoles('Super Admin', 'Admin / Manager'),
  (req: AuthenticatedRequest, res) => {
    const id = Number(req.params.id);
    const existing = sqlite.prepare('SELECT * FROM portfolio_projects WHERE id = ?').get(id) as any;
    if (!existing) {
      res.status(404).json({ error: 'Portfolio project not found.' });
      return;
    }
    const parsed = portfolioSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid portfolio update.' });
      return;
    }
    const d = parsed.data;
    sqlite
      .prepare(`
        UPDATE portfolio_projects SET
          title = ?, category = ?, thumbnail = ?, media_json = ?, video_url = ?,
          description = ?, completion_date = ?, tools_json = ?, live_url = ?,
          is_published = ?, is_featured = ?
        WHERE id = ?
      `)
      .run(
        d.title ?? existing.title,
        d.category ?? existing.category,
        d.thumbnail !== undefined ? sanitizeSafeUrl(d.thumbnail) : existing.thumbnail,
        d.media ? JSON.stringify(d.media.map((m) => sanitizeSafeUrl(m)).filter(Boolean)) : existing.media_json,
        d.videoUrl !== undefined ? sanitizeSafeUrl(d.videoUrl) : existing.video_url,
        d.description ?? existing.description,
        d.completionDate ?? existing.completion_date,
        d.tools ? JSON.stringify(d.tools) : existing.tools_json,
        d.liveUrl !== undefined ? sanitizeSafeUrl(d.liveUrl) : existing.live_url,
        d.isPublished !== undefined ? (d.isPublished ? 1 : 0) : existing.is_published,
        d.isFeatured !== undefined ? (d.isFeatured ? 1 : 0) : existing.is_featured,
        id
      );
    writeAuditLog({
      actorUserId: req.authUser!.id,
      actorEmail: req.authUser!.email,
      actorRole: req.authUser!.role,
      action: 'UPDATE_PORTFOLIO_PROJECT',
      entityType: 'portfolio_project',
      entityId: id,
    });
    res.json({ success: true });
  }
);

app.delete(
  '/api/admin/portfolio/:id',
  requireAuth,
  requireRoles('Super Admin', 'Admin / Manager'),
  (req: AuthenticatedRequest, res) => {
    const id = Number(req.params.id);
    sqlite.prepare('DELETE FROM portfolio_projects WHERE id = ?').run(id);
    writeAuditLog({
      actorUserId: req.authUser!.id,
      actorEmail: req.authUser!.email,
      actorRole: req.authUser!.role,
      action: 'DELETE_PORTFOLIO_PROJECT',
      entityType: 'portfolio_project',
      entityId: id,
    });
    res.json({ success: true });
  }
);

app.put(
  '/api/admin/team/:id',
  requireAuth,
  requireRoles('Super Admin', 'Admin / Manager'),
  (req: AuthenticatedRequest, res) => {
    const id = Number(req.params.id);
    const existing = sqlite.prepare('SELECT * FROM team_members WHERE id = ?').get(id) as any;
    if (!existing) {
      res.status(404).json({ error: 'Team member not found.' });
      return;
    }
    const b = req.body;
    sqlite
      .prepare(`
        UPDATE team_members SET name = ?, designation = ?, bio = ?, profile_image = ?, skills_json = ?, social_links_json = ?
        WHERE id = ?
      `)
      .run(
        String(b.name ?? existing.name),
        String(b.designation ?? existing.designation),
        String(b.bio ?? existing.bio),
        b.profileImage !== undefined ? sanitizeSafeUrl(b.profileImage) : existing.profile_image,
        Array.isArray(b.skills) ? JSON.stringify(b.skills) : existing.skills_json,
        b.socialLinks ? JSON.stringify(b.socialLinks) : existing.social_links_json,
        id
      );
    writeAuditLog({
      actorUserId: req.authUser!.id,
      actorEmail: req.authUser!.email,
      actorRole: req.authUser!.role,
      action: 'UPDATE_TEAM_MEMBER',
      entityType: 'team_member',
      entityId: id,
    });
    res.json({ success: true });
  }
);

app.put(
  '/api/admin/services/:id',
  requireAuth,
  requireRoles('Super Admin', 'Admin / Manager'),
  (req: AuthenticatedRequest, res) => {
    const id = Number(req.params.id);
    const existing = sqlite.prepare('SELECT * FROM services WHERE id = ?').get(id) as any;
    if (!existing) {
      res.status(404).json({ error: 'Service not found.' });
      return;
    }
    const b = req.body;
    sqlite
      .prepare('UPDATE services SET title = ?, tagline = ?, description = ?, features_json = ?, image_url = ? WHERE id = ?')
      .run(
        String(b.title ?? existing.title),
        String(b.tagline ?? existing.tagline),
        String(b.description ?? existing.description),
        Array.isArray(b.features) ? JSON.stringify(b.features) : existing.features_json,
        b.imageUrl !== undefined ? sanitizeSafeUrl(b.imageUrl) : existing.image_url,
        id
      );
    res.json({ success: true });
  }
);

app.put(
  '/api/admin/settings',
  requireAuth,
  requireRoles('Super Admin', 'Admin / Manager'),
  (req: AuthenticatedRequest, res) => {
    const current = getSafeSiteSettings();
    const updated: WebsiteSettings = {
      ...current,
      ...req.body,
      heroImageUrl:
        req.body.heroImageUrl !== undefined
          ? sanitizeSafeUrl(req.body.heroImageUrl) || current.heroImageUrl
          : current.heroImageUrl,
      aboutImageUrl:
        req.body.aboutImageUrl !== undefined
          ? sanitizeSafeUrl(req.body.aboutImageUrl) || current.aboutImageUrl
          : current.aboutImageUrl,
    };
    sqlite
      .prepare(`
        INSERT INTO website_settings (key, value_json, updated_at)
        VALUES ('site', ?, datetime('now'))
        ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = datetime('now')
      `)
      .run(JSON.stringify(updated));

    writeAuditLog({
      actorUserId: req.authUser!.id,
      actorEmail: req.authUser!.email,
      actorRole: req.authUser!.role,
      action: 'UPDATE_WEBSITE_SETTINGS',
      entityType: 'website_settings',
      entityId: 'site',
    });
    res.json({ success: true, settings: updated });
  }
);

app.patch(
  '/api/admin/testimonials/:id',
  requireAuth,
  requireRoles('Super Admin', 'Admin / Manager'),
  (req: AuthenticatedRequest, res) => {
    const id = Number(req.params.id);
    const isApproved = req.body.isApproved ? 1 : 0;
    sqlite.prepare('UPDATE testimonials SET is_approved = ? WHERE id = ?').run(isApproved, id);
    writeAuditLog({
      actorUserId: req.authUser!.id,
      actorEmail: req.authUser!.email,
      actorRole: req.authUser!.role,
      action: isApproved ? 'APPROVE_TESTIMONIAL' : 'UNAPPROVE_TESTIMONIAL',
      entityType: 'testimonial',
      entityId: id,
    });
    res.json({ success: true });
  }
);

app.delete(
  '/api/admin/testimonials/:id',
  requireAuth,
  requireRoles('Super Admin', 'Admin / Manager'),
  (req, res) => {
    sqlite.prepare('DELETE FROM testimonials WHERE id = ?').run(Number(req.params.id));
    res.json({ success: true });
  }
);

// ============================================================================
// USER ROLES & PERMISSIONS (Super Admin Only)
// ============================================================================
const createUserSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(160),
  password: z.string().min(8).max(128),
  role: z.enum(['Super Admin', 'Admin / Manager', 'Finance Manager', 'Team Member']),
  teamMemberId: z.number().int().positive().nullable().optional().default(null),
});

app.post(
  '/api/admin/users',
  requireAuth,
  requireRoles('Super Admin'),
  (req: AuthenticatedRequest, res) => {
    const parsed = createUserSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid user details (password must be at least 8 characters).' });
      return;
    }
    const d = parsed.data;
    try {
      const result = sqlite
        .prepare(`
          INSERT INTO users (name, email, password_hash, role, team_member_id, is_active)
          VALUES (?, ?, ?, ?, ?, 1)
        `)
        .run(d.name, d.email.toLowerCase(), hashPassword(d.password), d.role, d.teamMemberId);
      writeAuditLog({
        actorUserId: req.authUser!.id,
        actorEmail: req.authUser!.email,
        actorRole: req.authUser!.role,
        action: 'CREATE_USER',
        entityType: 'user',
        entityId: Number(result.lastInsertRowid),
        details: { email: d.email, role: d.role },
      });
      res.status(201).json({ id: Number(result.lastInsertRowid) });
    } catch {
      res.status(409).json({ error: 'A user with this email already exists.' });
    }
  }
);

app.patch(
  '/api/admin/users/:id',
  requireAuth,
  requireRoles('Super Admin'),
  (req: AuthenticatedRequest, res) => {
    const id = Number(req.params.id);
    const existing = sqlite.prepare('SELECT * FROM users WHERE id = ?').get(id) as any;
    if (!existing) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    const b = req.body;
    const nextRole = b.role ?? existing.role;
    const nextActive = b.isActive !== undefined ? (b.isActive ? 1 : 0) : existing.is_active;
    const nextMember = b.teamMemberId !== undefined ? b.teamMemberId : existing.team_member_id;

    sqlite
      .prepare('UPDATE users SET role = ?, is_active = ?, team_member_id = ? WHERE id = ?')
      .run(nextRole, nextActive, nextMember, id);

    writeAuditLog({
      actorUserId: req.authUser!.id,
      actorEmail: req.authUser!.email,
      actorRole: req.authUser!.role,
      action: 'UPDATE_USER_ROLE',
      entityType: 'user',
      entityId: id,
      details: { role: nextRole, isActive: Boolean(nextActive) },
    });
    res.json({ success: true });
  }
);

// ============================================================================
// VITE DEV MIDDLEWARE / PRODUCTION STATIC HOSTING (PORT 3000)
// ============================================================================
async function startServer() {
  const PORT = 3000;
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`RSA Digital Studio server listening on http://localhost:${PORT}`);
  });
}

startServer();
