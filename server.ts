import 'dotenv/config';
process.env.VITE_CONFIG_NATIVE_IGNORE_WARNING ??= 'true';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { z } from 'zod';
import {
  DEFAULT_WEBSITE_SETTINGS,
  db,
  ensureAllTablesExist,
  getDatabaseStatusSummary,
  getDefaultDistributionShares,
  initializeDatabase,
  recalculateOrderDistribution,
  resetAllStudioData,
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

async function getSafeSiteSettings(): Promise<WebsiteSettings> {
  const row = await db.get<{ value_json: string }>(
    "SELECT value_json FROM website_settings WHERE key = 'site'"
  );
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

const UPLOADS_DIR = process.env.VERCEL
  ? path.join('/tmp', 'rsa-digital-studio-uploads')
  : path.resolve(process.cwd(), 'data', 'uploads');
fs.mkdirSync(UPLOADS_DIR, { recursive: true });
app.use('/uploads', express.static(UPLOADS_DIR));

let dbReadyPromise: Promise<void> | null = null;
export function ensureDatabaseReady(): Promise<void> {
  if (!dbReadyPromise) {
    dbReadyPromise = initializeDatabase().catch((err) => {
      dbReadyPromise = null;
      throw err;
    });
  }
  return dbReadyPromise;
}

app.use('/api', async (_req, res, next) => {
  try {
    await ensureDatabaseReady();
    next();
  } catch (err) {
    console.error('Database initialization failed:', err);
    res.status(500).json({ error: 'Database connection is currently unavailable.' });
  }
});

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
app.get('/api/public/site', async (_req, res) => {
  try {
    const settings = await getSafeSiteSettings();
    const serviceRows = await db.all<any>(
      'SELECT id, slug, title, tagline, description, features_json, accent_color, image_url, display_order FROM services ORDER BY display_order ASC'
    );
    const services = serviceRows.map((r) => ({
      id: Number(r.id),
      slug: r.slug,
      title: r.title,
      tagline: r.tagline,
      description: r.description,
      features: JSON.parse(r.features_json || '[]'),
      accentColor: r.accent_color,
      imageUrl: r.image_url,
      displayOrder: Number(r.display_order),
    }));

    const portfolioRows = await db.all<any>(
      'SELECT id, title, category, thumbnail, media_json, video_url, description, completion_date, tools_json, live_url, is_published, is_featured, created_at FROM portfolio_projects WHERE is_published = 1 ORDER BY is_featured DESC, id DESC'
    );
    const portfolio = portfolioRows.map((r) => ({
      id: Number(r.id),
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

    const teamRows = await db.all<any>(
      'SELECT id, name, designation, bio, profile_image, skills_json, social_links_json, display_order, is_active FROM team_members WHERE is_active = 1 ORDER BY display_order ASC'
    );
    const team = teamRows.map((r) => ({
      id: Number(r.id),
      name: r.name,
      designation: r.designation,
      bio: r.bio,
      profileImage: r.profile_image,
      skills: JSON.parse(r.skills_json || '[]'),
      socialLinks: JSON.parse(r.social_links_json || '{}'),
      displayOrder: Number(r.display_order),
      isActive: Boolean(r.is_active),
    }));

    const testimonialRows = await db.all<any>(
      'SELECT id, client_name, company, role, feedback, project_category, profile_image, is_approved, created_at FROM testimonials WHERE is_approved = 1 ORDER BY id DESC'
    );
    const testimonials = testimonialRows.map((r) => ({
      id: Number(r.id),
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
  projectDescription: z.string().trim().min(3).max(3000),
  preferredDate: z.string().trim().max(40).optional().default(''),
  preferredTime: z.string().trim().max(40).optional().default(''),
  contactMethod: z.enum(['WhatsApp', 'Email', 'Google Meet', 'Facebook Messenger']),
  additionalNotes: z.string().trim().max(1500).optional().default(''),
});

app.post('/api/public/inquiries', async (req, res) => {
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
    await db.transaction(async (tx) => {
      const inquiryId = await tx.insert(
        `INSERT INTO client_inquiries (
          inquiry_code, full_name, email, whatsapp, company_name,
          required_service, project_description, preferred_date, preferred_time,
          contact_method, additional_notes, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'New')`,
        [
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
          data.additionalNotes,
        ]
      );

      // A meeting request does NOT automatically become a confirmed meeting.
      if (data.preferredDate || data.contactMethod === 'Google Meet') {
        await tx.insert(
          `INSERT INTO meetings (
            inquiry_id, client_name, client_email, requested_date, requested_time, status, notes
          ) VALUES (?, ?, ?, ?, ?, 'Requested', ?)`,
          [
            inquiryId,
            data.fullName,
            data.email,
            data.preferredDate,
            data.preferredTime,
            `Requested via ${data.contactMethod}. Pending admin review.`,
          ]
        );
      }
    });

    res.status(201).json({
      success: true,
      inquiryCode,
      message:
        'আপনার প্রজেক্ট ইনকোয়ারি এবং মিটিং অনুরোধ সফলভাবে গৃহীত হয়েছে। আমাদের টিম পর্যালোচনা করে শীঘ্রই নিশ্চিত করবে।',
    });
  } catch (err) {
    console.error('Failed to submit inquiry:', err);
    res.status(500).json({ error: 'এই মুহূর্তে অনুরোধ পাঠানো সম্ভব হচ্ছে না। পরে আবার চেষ্টা করুন।' });
  }
});

const publicTestimonialSchema = z.object({
  clientName: z.string().trim().min(2).max(100),
  company: z.string().trim().max(120).optional().default(''),
  role: z.string().trim().max(100).optional().default(''),
  feedback: z.string().trim().min(5).max(1200),
  projectCategory: z.string().trim().min(2).max(80),
});

app.post('/api/public/testimonials', async (req, res) => {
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
  try {
    await db.insert(
      `INSERT INTO testimonials (client_name, company, role, feedback, project_category, profile_image, is_approved)
       VALUES (?, ?, ?, ?, ?, '', 0)`,
      [d.clientName, d.company, d.role, d.feedback, d.projectCategory]
    );

    res.status(201).json({
      success: true,
      message: 'ধন্যবাদ! আপনার মতামতটি অ্যাডমিন অনুমোদনের জন্য জমা দেওয়া হয়েছে।',
    });
  } catch (err) {
    console.error('Failed to submit testimonial:', err);
    res.status(500).json({ error: 'মতামত সংরক্ষণ করতে সমস্যা হয়েছে। পরে আবার চেষ্টা করুন।' });
  }
});

// ============================================================================
// AUTHENTICATION ROUTES
// ============================================================================
app.get('/api/auth/status', async (_req, res) => {
  try {
    const userCount = await getAdminUserCount();
    res.json({
      setupRequired: userCount === 0 && !hasEnvAdminPasscode(),
      hasEnvPasscode: hasEnvAdminPasscode(),
    });
  } catch (err) {
    console.error('Auth status check failed:', err);
    res.status(500).json({ error: 'Unable to check authentication status.' });
  }
});

const setupAdminSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(160),
  password: z.string().min(8).max(128),
});

app.post('/api/auth/setup-admin', async (req, res) => {
  try {
    if ((await getAdminUserCount()) > 0 || hasEnvAdminPasscode()) {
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

    const userId = await db.insert(
      `INSERT INTO users (name, email, password_hash, role, team_member_id, is_active)
       VALUES (?, ?, ?, 'Super Admin', NULL, 1)`,
      [name, email.toLowerCase(), passwordHash]
    );

    const user = {
      id: userId,
      name,
      email: email.toLowerCase(),
      role: 'Super Admin' as UserRole,
      teamMemberId: null,
      isActive: true,
      createdAt: new Date().toISOString(),
    };
    await writeAuditLog({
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

app.post('/api/auth/login', async (req, res) => {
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

  try {
    // Check ADMIN_PASSCODE env override if set
    const envPass = process.env.ADMIN_PASSCODE?.trim();
    if (envPass && envPass.length > 0 && password === envPass) {
      let existing = await db.get<any>(
        'SELECT id, name, email, role, team_member_id as "teamMemberId", is_active as "isActive", created_at as "createdAt" FROM users WHERE email = ?',
        [email]
      );

      if (!existing && (await getAdminUserCount()) === 0) {
        const insertedId = await db.insert(
          "INSERT INTO users (name, email, password_hash, role, team_member_id, is_active) VALUES (?, ?, ?, 'Super Admin', NULL, 1)",
          ['Studio Administrator', email, hashPassword(envPass)]
        );
        existing = {
          id: insertedId,
          name: 'Studio Administrator',
          email,
          role: 'Super Admin',
          teamMemberId: null,
          isActive: 1,
          createdAt: new Date().toISOString(),
        };
      }
      if (existing && existing.isActive && existing.role === 'Super Admin') {
        const user = {
          id: Number(existing.id),
          name: existing.name,
          email: existing.email,
          role: existing.role as UserRole,
          teamMemberId: existing.teamMemberId === null ? null : Number(existing.teamMemberId),
          isActive: true,
          createdAt: existing.createdAt,
        };
        await writeAuditLog({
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

    const row = await db.get<any>(
      'SELECT id, name, email, password_hash, role, team_member_id as "teamMemberId", is_active as "isActive", created_at as "createdAt" FROM users WHERE email = ?',
      [email]
    );

    if (!row || !row.isActive || !verifyPassword(password, row.password_hash)) {
      res.status(401).json({ error: 'Invalid credentials or inactive account.' });
      return;
    }

    const user = {
      id: Number(row.id),
      name: row.name,
      email: row.email,
      role: row.role as UserRole,
      teamMemberId: row.teamMemberId === null ? null : Number(row.teamMemberId),
      isActive: Boolean(row.isActive),
      createdAt: row.createdAt,
    };

    await writeAuditLog({
      actorUserId: user.id,
      actorEmail: user.email,
      actorRole: user.role,
      action: 'LOGIN',
      entityType: 'session',
      entityId: user.id,
    });

    res.json({ token: createSessionToken(user), user });
  } catch (err) {
    console.error('Login failed:', err);
    res.status(500).json({ error: 'Authentication service failed.' });
  }
});

app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
  res.json({ user: req.authUser });
});

// ============================================================================
// PROTECTED ADMIN BOOTSTRAP & ROLE-SCOPED WORKSPACE DATA
// ============================================================================
app.get('/api/admin/bootstrap', requireAuth, async (req: AuthenticatedRequest, res) => {
  const user = req.authUser!;
  const isSuperAdmin = user.role === 'Super Admin';
  const canViewFinance = user.role === 'Super Admin' || user.role === 'Finance Manager';
  const canViewOperations =
    user.role === 'Super Admin' || user.role === 'Admin / Manager';

  try {
    const settings = await getSafeSiteSettings();
    const teamMembers = (
      await db.all<any>(
        'SELECT id, name, designation, bio, profile_image, skills_json, social_links_json, display_order, is_active FROM team_members ORDER BY display_order ASC'
      )
    ).map((r) => ({
      id: Number(r.id),
      name: r.name,
      designation: r.designation,
      bio: r.bio,
      profileImage: r.profile_image,
      skills: JSON.parse(r.skills_json || '[]'),
      socialLinks: JSON.parse(r.social_links_json || '{}'),
      displayOrder: Number(r.display_order),
      isActive: Boolean(r.is_active),
    }));

    const services = (
      await db.all<any>(
        'SELECT id, slug, title, tagline, description, features_json, accent_color, image_url, display_order FROM services ORDER BY display_order ASC'
      )
    ).map((r) => ({
      id: Number(r.id),
      slug: r.slug,
      title: r.title,
      tagline: r.tagline,
      description: r.description,
      features: JSON.parse(r.features_json || '[]'),
      accentColor: r.accent_color,
      imageUrl: r.image_url,
      displayOrder: Number(r.display_order),
    }));

    const rawOrders = await db.all<any>(`
      SELECT o.*, c.name as "clientName", c.email as "clientEmail", c.company_name as "clientCompany"
      FROM orders o
      JOIN clients c ON c.id = o.client_id
      ORDER BY o.id DESC
    `);

    const allIncome = await db.all<any>(`
      SELECT i.*, o.order_number as "orderNumber", c.name as "clientName"
      FROM income_transactions i
      JOIN orders o ON o.id = i.order_id
      JOIN clients c ON c.id = i.client_id
      ORDER BY i.transaction_date DESC, i.id DESC
    `);

    const allExpenses = await db.all<any>(`
      SELECT e.*, o.order_number as "orderNumber"
      FROM expenses e
      LEFT JOIN orders o ON o.id = e.order_id
      ORDER BY e.expense_date DESC, e.id DESC
    `);

    const mappedOrders: OrderRecord[] = rawOrders
      .filter((o) => {
        if (user.role === 'Team Member' && user.teamMemberId) {
          const members: number[] = JSON.parse(o.assigned_members_json || '[]');
          return members.includes(user.teamMemberId);
        }
        return true;
      })
      .map((o) => {
        const orderIdNum = Number(o.id);
        const received = getPaidIncomeForOrder(
          orderIdNum,
          allIncome.map((tx) => ({
            orderId: Number(tx.order_id),
            amount: Number(tx.amount),
            paymentStatus: tx.payment_status,
          }))
        );
        const exp = getExpensesForOrder(
          orderIdNum,
          allExpenses.map((e) => ({
            orderId: e.order_id === null ? null : Number(e.order_id),
            amount: Number(e.amount),
          }))
        );
        return {
          id: orderIdNum,
          orderNumber: o.order_number,
          clientId: Number(o.client_id),
          clientName: o.clientName,
          clientEmail: o.clientEmail,
          clientCompany: o.clientCompany,
          inquiryId: o.inquiry_id === null ? null : Number(o.inquiry_id),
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

    const tasks = (
      await db.all<any>(`
        SELECT t.*, o.order_number as "orderNumber", o.project_name as "projectName", m.name as "assignedMemberName"
        FROM tasks t
        JOIN orders o ON o.id = t.order_id
        LEFT JOIN team_members m ON m.id = t.assigned_member_id
        ORDER BY t.id DESC
      `)
    )
      .filter((t) =>
        user.role === 'Team Member' && user.teamMemberId
          ? Number(t.assigned_member_id) === user.teamMemberId
          : true
      )
      .map((t) => ({
        id: Number(t.id),
        orderId: Number(t.order_id),
        orderNumber: t.orderNumber,
        projectName: t.projectName,
        title: t.title,
        description: t.description,
        assignedMemberId: t.assigned_member_id === null ? null : Number(t.assigned_member_id),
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
        ? (await db.all<any>('SELECT * FROM clients ORDER BY id DESC')).map((c) => {
            const clientIdNum = Number(c.id);
            const clientOrders = rawOrders.filter(
              (o) => Number(o.client_id) === clientIdNum && o.status !== 'Cancelled'
            );
            const totalProjectValue = clientOrders.reduce(
              (s, o) => s + Number(o.agreed_amount || 0),
              0
            );
            const totalReceivedPayments = allIncome
              .filter(
                (tx) => Number(tx.client_id) === clientIdNum && tx.payment_status === 'Paid'
              )
              .reduce((s, tx) => s + Number(tx.amount || 0), 0);
            return {
              id: clientIdNum,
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
      ? (await db.all<any>('SELECT * FROM client_inquiries ORDER BY id DESC')).map((r) => ({
          id: Number(r.id),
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
      ? (await db.all<any>('SELECT * FROM meetings ORDER BY id DESC')).map((m) => ({
          id: Number(m.id),
          inquiryId: m.inquiry_id === null ? null : Number(m.inquiry_id),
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
      ? (await db.all<any>('SELECT * FROM portfolio_projects ORDER BY id DESC')).map((r) => ({
          id: Number(r.id),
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
      ? (await db.all<any>('SELECT * FROM testimonials ORDER BY id DESC')).map((r) => ({
          id: Number(r.id),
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
          id: Number(i.id),
          transactionCode: i.transaction_code,
          orderId: Number(i.order_id),
          orderNumber: i.orderNumber,
          clientId: Number(i.client_id),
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
          id: Number(e.id),
          expenseCode: e.expense_code,
          title: e.title,
          category: e.category,
          amount: Number(e.amount),
          expenseDate: e.expense_date,
          paymentMethod: e.payment_method,
          orderId: e.order_id === null ? null : Number(e.order_id),
          orderNumber: e.orderNumber || '',
          description: e.description,
          receiptName: e.receipt_name,
          receiptDataUrl: e.receipt_data_url,
          createdAt: e.created_at,
        }))
      : [];

    const defaultDistribution = canViewFinance ? await getDefaultDistributionShares() : [];

    const projectDistributions = canViewFinance
      ? (await db.all<any>('SELECT * FROM project_distribution_rules ORDER BY id DESC')).map(
          (r) => ({
            id: Number(r.id),
            orderId: Number(r.order_id),
            mode: r.mode,
            shares: JSON.parse(r.shares_json || '[]'),
            needsReview: Boolean(r.needs_review),
            finalizedAt: r.finalized_at,
            updatedAt: r.updated_at,
          })
        )
      : [];

    const teamEarnings = (
      await db.all<any>(`
        SELECT te.*, o.order_number as "orderNumber", o.project_name as "projectName", m.name as "memberName"
        FROM team_earnings te
        JOIN orders o ON o.id = te.order_id
        JOIN team_members m ON m.id = te.member_id
        ORDER BY te.order_id DESC, m.display_order ASC
      `)
    )
      .filter((r) => {
        if (canViewFinance) return true;
        if (user.role === 'Team Member' && user.teamMemberId) {
          return Number(r.member_id) === user.teamMemberId;
        }
        return false;
      })
      .map((r) => ({
        id: Number(r.id),
        orderId: Number(r.order_id),
        orderNumber: r.orderNumber,
        projectName: r.projectName,
        memberId: Number(r.member_id),
        memberName: r.memberName,
        percentage: Number(r.percentage),
        earnedAmount: Number(r.earned_amount),
        netProfitBasis: Number(r.net_profit_basis),
        status: r.status,
        calculatedAt: r.calculated_at,
      }));

    const teamPayouts = (
      await db.all<any>(`
        SELECT tp.*, m.name as "memberName", o.order_number as "orderNumber"
        FROM team_payouts tp
        JOIN team_members m ON m.id = tp.member_id
        LEFT JOIN orders o ON o.id = tp.order_id
        ORDER BY tp.payout_date DESC, tp.id DESC
      `)
    )
      .filter((r) => {
        if (canViewFinance) return true;
        if (user.role === 'Team Member' && user.teamMemberId) {
          return Number(r.member_id) === user.teamMemberId;
        }
        return false;
      })
      .map((r) => ({
        id: Number(r.id),
        payoutCode: r.payout_code,
        memberId: Number(r.member_id),
        memberName: r.memberName,
        orderId: r.order_id === null ? null : Number(r.order_id),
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
            id: Number(o.id),
            agreedAmount: Number(o.agreed_amount),
            status: o.status,
          })),
          allIncome.map((tx) => ({
            orderId: Number(tx.order_id),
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
      ? (
          await db.all<any>(
            'SELECT id, name, email, role, team_member_id as "teamMemberId", is_active as "isActive", created_at as "createdAt" FROM users ORDER BY id ASC'
          )
        ).map((u) => ({
          ...u,
          id: Number(u.id),
          teamMemberId: u.teamMemberId === null ? null : Number(u.teamMemberId),
          isActive: Boolean(u.isActive),
        }))
      : [];

    const auditLogs = isSuperAdmin
      ? (await db.all<any>('SELECT * FROM audit_logs ORDER BY id DESC LIMIT 120')).map((l) => ({
          id: Number(l.id),
          actorUserId: l.actor_user_id === null ? null : Number(l.actor_user_id),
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
  assignedMemberIds: z.array(z.number().int().positive()).max(50).optional().default([]),
  status: z.enum(['New', 'Pending', 'In Progress', 'Under Review', 'Completed', 'Cancelled']),
  internalNotes: z.string().trim().max(2000).optional().default(''),
});

app.post(
  '/api/admin/orders',
  requireAuth,
  requireRoles('Super Admin', 'Admin / Manager'),
  async (req: AuthenticatedRequest, res) => {
    const parsed = orderSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid order details.', details: parsed.error.flatten() });
      return;
    }
    const d = parsed.data;
    const orderNumber = generateCode('RSA');
    try {
      const orderId = await db.transaction(async (tx) => {
        const createdOrderId = await tx.insert(
          `INSERT INTO orders (
            order_number, client_id, inquiry_id, service_category, project_name,
            project_description, order_date, delivery_date, agreed_amount,
            assigned_members_json, status, internal_notes
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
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
            d.internalNotes,
          ]
        );

        // Snapshot current default percentages onto the new project so future default edits never alter it
        const defaults = (await getDefaultDistributionShares(tx)).map((s) => ({
          memberId: s.memberId,
          percentage: s.percentage,
        }));
        await tx.run(
          `INSERT INTO project_distribution_rules (order_id, mode, shares_json, needs_review)
           VALUES (?, 'default', ?, 0)`,
          [createdOrderId, JSON.stringify(defaults)]
        );

        await recalculateOrderDistribution(createdOrderId, false, tx);
        await writeAuditLog(
          {
            actorUserId: req.authUser!.id,
            actorEmail: req.authUser!.email,
            actorRole: req.authUser!.role,
            action: 'CREATE_ORDER',
            entityType: 'order',
            entityId: orderNumber,
            details: { agreedAmount: d.agreedAmount, projectName: d.projectName },
          },
          tx
        );
        return createdOrderId;
      });
      res.status(201).json({ id: orderId, orderNumber });
    } catch (err) {
      console.error('Create order failed:', err);
      res.status(500).json({ error: 'Failed to create order.' });
    }
  }
);

app.patch(
  '/api/admin/orders/:id',
  requireAuth,
  requireRoles('Super Admin', 'Admin / Manager'),
  async (req: AuthenticatedRequest, res) => {
    const orderId = Number(req.params.id);
    const parsed = orderSchema.partial().safeParse(req.body);
    if (!parsed.success || !Number.isInteger(orderId)) {
      res.status(400).json({ error: 'Invalid order update payload.' });
      return;
    }

    try {
      const existing = await db.get<any>('SELECT * FROM orders WHERE id = ?', [orderId]);
      if (!existing) {
        res.status(404).json({ error: 'Order not found.' });
        return;
      }

      const d = parsed.data;
      const now = new Date().toISOString();
      await db.transaction(async (tx) => {
        await tx.run(
          `UPDATE orders SET
            client_id = ?, service_category = ?, project_name = ?, project_description = ?,
            order_date = ?, delivery_date = ?, agreed_amount = ?, assigned_members_json = ?,
            status = ?, internal_notes = ?, updated_at = ?
          WHERE id = ?`,
          [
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
            now,
            orderId,
          ]
        );

        const amountChanged =
          d.agreedAmount !== undefined && Number(d.agreedAmount) !== Number(existing.agreed_amount);
        await recalculateOrderDistribution(orderId, amountChanged, tx);
        if (amountChanged) {
          await tx.run(
            'UPDATE project_distribution_rules SET needs_review = 1, updated_at = ? WHERE order_id = ?',
            [now, orderId]
          );
        }

        await writeAuditLog(
          {
            actorUserId: req.authUser!.id,
            actorEmail: req.authUser!.email,
            actorRole: req.authUser!.role,
            action: 'UPDATE_ORDER',
            entityType: 'order',
            entityId: existing.order_number,
            details: d as Record<string, unknown>,
          },
          tx
        );
      });
      res.json({ success: true });
    } catch (err) {
      console.error('Update order failed:', err);
      res.status(500).json({ error: 'Failed to update order.' });
    }
  }
);

app.delete(
  '/api/admin/orders/:id',
  requireAuth,
  requireRoles('Super Admin'),
  async (req: AuthenticatedRequest, res) => {
    const orderId = Number(req.params.id);
    try {
      const existing = await db.get<any>('SELECT order_number FROM orders WHERE id = ?', [orderId]);
      if (!existing) {
        res.status(404).json({ error: 'Order not found.' });
        return;
      }
      await db.run('DELETE FROM orders WHERE id = ?', [orderId]);
      await writeAuditLog({
        actorUserId: req.authUser!.id,
        actorEmail: req.authUser!.email,
        actorRole: req.authUser!.role,
        action: 'DELETE_ORDER',
        entityType: 'order',
        entityId: existing.order_number,
      });
      res.json({ success: true });
    } catch (err) {
      console.error('Delete order failed:', err);
      res.status(500).json({ error: 'Failed to delete order.' });
    }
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
  async (req: AuthenticatedRequest, res) => {
    const parsed = taskSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid task payload.' });
      return;
    }
    const d = parsed.data;
    try {
      const taskId = await db.insert(
        `INSERT INTO tasks (order_id, title, description, assigned_member_id, deadline, priority, status, internal_notes, attachments_json)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          d.orderId,
          d.title,
          d.description,
          d.assignedMemberId,
          d.deadline,
          d.priority,
          d.status,
          d.internalNotes,
          JSON.stringify(d.attachments),
        ]
      );
      await writeAuditLog({
        actorUserId: req.authUser!.id,
        actorEmail: req.authUser!.email,
        actorRole: req.authUser!.role,
        action: 'CREATE_TASK',
        entityType: 'task',
        entityId: taskId,
        details: { title: d.title, orderId: d.orderId },
      });
      res.status(201).json({ id: taskId });
    } catch (err) {
      console.error('Create task failed:', err);
      res.status(500).json({ error: 'Failed to create task.' });
    }
  }
);

app.patch('/api/admin/tasks/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
  const taskId = Number(req.params.id);
  try {
    const existing = await db.get<any>('SELECT * FROM tasks WHERE id = ?', [taskId]);
    if (!existing) {
      res.status(404).json({ error: 'Task not found.' });
      return;
    }

    // Team members may only update status/notes on tasks assigned to them
    if (req.authUser!.role === 'Team Member') {
      if (Number(existing.assigned_member_id) !== req.authUser!.teamMemberId) {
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
    await db.run(
      `UPDATE tasks SET
        title = ?, description = ?, assigned_member_id = ?, deadline = ?,
        priority = ?, status = ?, internal_notes = ?, attachments_json = ?
       WHERE id = ?`,
      [
        d.title ?? existing.title,
        d.description ?? existing.description,
        d.assignedMemberId !== undefined ? d.assignedMemberId : existing.assigned_member_id,
        d.deadline ?? existing.deadline,
        d.priority ?? existing.priority,
        d.status ?? existing.status,
        d.internalNotes ?? existing.internal_notes,
        d.attachments ? JSON.stringify(d.attachments) : existing.attachments_json,
        taskId,
      ]
    );
    res.json({ success: true });
  } catch (err) {
    console.error('Update task failed:', err);
    res.status(500).json({ error: 'Failed to update task.' });
  }
});

app.delete(
  '/api/admin/tasks/:id',
  requireAuth,
  requireRoles('Super Admin', 'Admin / Manager'),
  async (req, res) => {
    try {
      await db.run('DELETE FROM tasks WHERE id = ?', [Number(req.params.id)]);
      res.json({ success: true });
    } catch (err) {
      console.error('Delete task failed:', err);
      res.status(500).json({ error: 'Failed to delete task.' });
    }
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
  async (req: AuthenticatedRequest, res) => {
    const parsed = clientSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid client fields.' });
      return;
    }
    const d = parsed.data;
    try {
      const clientId = await db.insert(
        'INSERT INTO clients (name, email, phone, whatsapp, company_name, notes) VALUES (?, ?, ?, ?, ?, ?)',
        [d.name, d.email, d.phone, d.whatsapp, d.companyName, d.notes]
      );
      await writeAuditLog({
        actorUserId: req.authUser!.id,
        actorEmail: req.authUser!.email,
        actorRole: req.authUser!.role,
        action: 'CREATE_CLIENT',
        entityType: 'client',
        entityId: clientId,
        details: { name: d.name },
      });
      res.status(201).json({ id: clientId });
    } catch (err) {
      console.error('Create client failed:', err);
      res.status(500).json({ error: 'Failed to create client.' });
    }
  }
);

app.patch(
  '/api/admin/clients/:id',
  requireAuth,
  requireRoles('Super Admin', 'Admin / Manager'),
  async (req: AuthenticatedRequest, res) => {
    const id = Number(req.params.id);
    try {
      const existing = await db.get<any>('SELECT * FROM clients WHERE id = ?', [id]);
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
      await db.run(
        'UPDATE clients SET name = ?, email = ?, phone = ?, whatsapp = ?, company_name = ?, notes = ? WHERE id = ?',
        [
          d.name ?? existing.name,
          d.email ?? existing.email,
          d.phone ?? existing.phone,
          d.whatsapp ?? existing.whatsapp,
          d.companyName ?? existing.company_name,
          d.notes ?? existing.notes,
          id,
        ]
      );
      res.json({ success: true });
    } catch (err) {
      console.error('Update client failed:', err);
      res.status(500).json({ error: 'Failed to update client.' });
    }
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
  async (req: AuthenticatedRequest, res) => {
    const parsed = incomeSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid income transaction fields.' });
      return;
    }
    const d = parsed.data;
    try {
      const order = await db.get<any>(
        'SELECT id, client_id, order_number FROM orders WHERE id = ?',
        [d.orderId]
      );
      if (!order) {
        res.status(404).json({ error: 'Order not found.' });
        return;
      }

      const txCode = generateCode('TXN');
      const incomeId = await db.transaction(async (tx) => {
        const insertedId = await tx.insert(
          `INSERT INTO income_transactions (transaction_code, order_id, client_id, amount, payment_method, transaction_date, payment_status, notes)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            txCode,
            d.orderId,
            order.client_id,
            d.amount,
            d.paymentMethod,
            d.transactionDate,
            d.paymentStatus,
            d.notes,
          ]
        );

        await recalculateOrderDistribution(d.orderId, true, tx);
        await writeAuditLog(
          {
            actorUserId: req.authUser!.id,
            actorEmail: req.authUser!.email,
            actorRole: req.authUser!.role,
            action: 'RECORD_INCOME',
            entityType: 'income_transaction',
            entityId: txCode,
            details: { orderNumber: order.order_number, amount: d.amount, status: d.paymentStatus },
          },
          tx
        );
        return insertedId;
      });
      res.status(201).json({ id: incomeId, transactionCode: txCode });
    } catch (err) {
      console.error('Record income failed:', err);
      res.status(500).json({ error: 'Failed to record income transaction.' });
    }
  }
);

app.patch(
  '/api/admin/income/:id',
  requireAuth,
  requireRoles('Super Admin', 'Finance Manager'),
  async (req: AuthenticatedRequest, res) => {
    const id = Number(req.params.id);
    try {
      const existing = await db.get<any>('SELECT * FROM income_transactions WHERE id = ?', [id]);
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
      await db.transaction(async (tx) => {
        await tx.run(
          `UPDATE income_transactions SET amount = ?, payment_method = ?, transaction_date = ?, payment_status = ?, notes = ?
           WHERE id = ?`,
          [
            d.amount ?? existing.amount,
            d.paymentMethod ?? existing.payment_method,
            d.transactionDate ?? existing.transaction_date,
            d.paymentStatus ?? existing.payment_status,
            d.notes ?? existing.notes,
            id,
          ]
        );
        await recalculateOrderDistribution(Number(existing.order_id), true, tx);
        await writeAuditLog(
          {
            actorUserId: req.authUser!.id,
            actorEmail: req.authUser!.email,
            actorRole: req.authUser!.role,
            action: 'UPDATE_INCOME',
            entityType: 'income_transaction',
            entityId: existing.transaction_code,
            details: d as Record<string, unknown>,
          },
          tx
        );
      });
      res.json({ success: true });
    } catch (err) {
      console.error('Update income failed:', err);
      res.status(500).json({ error: 'Failed to update transaction.' });
    }
  }
);

app.delete(
  '/api/admin/income/:id',
  requireAuth,
  requireRoles('Super Admin', 'Finance Manager'),
  async (req: AuthenticatedRequest, res) => {
    const id = Number(req.params.id);
    try {
      const existing = await db.get<any>('SELECT * FROM income_transactions WHERE id = ?', [id]);
      if (!existing) {
        res.status(404).json({ error: 'Transaction not found.' });
        return;
      }
      await db.transaction(async (tx) => {
        await tx.run('DELETE FROM income_transactions WHERE id = ?', [id]);
        await recalculateOrderDistribution(Number(existing.order_id), true, tx);
        await writeAuditLog(
          {
            actorUserId: req.authUser!.id,
            actorEmail: req.authUser!.email,
            actorRole: req.authUser!.role,
            action: 'DELETE_INCOME',
            entityType: 'income_transaction',
            entityId: existing.transaction_code,
          },
          tx
        );
      });
      res.json({ success: true });
    } catch (err) {
      console.error('Delete income failed:', err);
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
  async (req: AuthenticatedRequest, res) => {
    const parsed = expenseSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid expense payload.' });
      return;
    }
    const d = parsed.data;
    const expCode = generateCode('EXP');
    try {
      const expenseId = await db.transaction(async (tx) => {
        const insertedId = await tx.insert(
          `INSERT INTO expenses (expense_code, title, category, amount, expense_date, payment_method, order_id, description, receipt_name, receipt_data_url)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            expCode,
            d.title,
            d.category,
            d.amount,
            d.expenseDate,
            d.paymentMethod,
            d.orderId,
            d.description,
            d.receiptName,
            d.receiptDataUrl,
          ]
        );
        if (d.orderId) {
          await recalculateOrderDistribution(d.orderId, true, tx);
        }
        await writeAuditLog(
          {
            actorUserId: req.authUser!.id,
            actorEmail: req.authUser!.email,
            actorRole: req.authUser!.role,
            action: 'CREATE_EXPENSE',
            entityType: 'expense',
            entityId: expCode,
            details: { title: d.title, category: d.category, amount: d.amount, orderId: d.orderId },
          },
          tx
        );
        return insertedId;
      });
      res.status(201).json({ id: expenseId, expenseCode: expCode });
    } catch (err) {
      console.error('Create expense failed:', err);
      res.status(500).json({ error: 'Failed to record expense.' });
    }
  }
);

app.patch(
  '/api/admin/expenses/:id',
  requireAuth,
  requireRoles('Super Admin', 'Finance Manager'),
  async (req: AuthenticatedRequest, res) => {
    const id = Number(req.params.id);
    try {
      const existing = await db.get<any>('SELECT * FROM expenses WHERE id = ?', [id]);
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
      await db.transaction(async (tx) => {
        await tx.run(
          `UPDATE expenses SET title = ?, category = ?, amount = ?, expense_date = ?, payment_method = ?, order_id = ?, description = ?, receipt_name = ?, receipt_data_url = ?
           WHERE id = ?`,
          [
            d.title ?? existing.title,
            d.category ?? existing.category,
            d.amount ?? existing.amount,
            d.expenseDate ?? existing.expense_date,
            d.paymentMethod ?? existing.payment_method,
            nextOrderId,
            d.description ?? existing.description,
            d.receiptName ?? existing.receipt_name,
            d.receiptDataUrl ?? existing.receipt_data_url,
            id,
          ]
        );
        if (existing.order_id) {
          await recalculateOrderDistribution(Number(existing.order_id), true, tx);
        }
        if (nextOrderId && Number(nextOrderId) !== Number(existing.order_id)) {
          await recalculateOrderDistribution(Number(nextOrderId), true, tx);
        }
        await writeAuditLog(
          {
            actorUserId: req.authUser!.id,
            actorEmail: req.authUser!.email,
            actorRole: req.authUser!.role,
            action: 'UPDATE_EXPENSE',
            entityType: 'expense',
            entityId: existing.expense_code,
            details: d as Record<string, unknown>,
          },
          tx
        );
      });
      res.json({ success: true });
    } catch (err) {
      console.error('Update expense failed:', err);
      res.status(500).json({ error: 'Failed to update expense.' });
    }
  }
);

app.delete(
  '/api/admin/expenses/:id',
  requireAuth,
  requireRoles('Super Admin', 'Finance Manager'),
  async (req: AuthenticatedRequest, res) => {
    const id = Number(req.params.id);
    try {
      const existing = await db.get<any>('SELECT * FROM expenses WHERE id = ?', [id]);
      if (!existing) {
        res.status(404).json({ error: 'Expense not found.' });
        return;
      }
      await db.transaction(async (tx) => {
        await tx.run('DELETE FROM expenses WHERE id = ?', [id]);
        if (existing.order_id) {
          await recalculateOrderDistribution(Number(existing.order_id), true, tx);
        }
        await writeAuditLog(
          {
            actorUserId: req.authUser!.id,
            actorEmail: req.authUser!.email,
            actorRole: req.authUser!.role,
            action: 'DELETE_EXPENSE',
            entityType: 'expense',
            entityId: existing.expense_code,
          },
          tx
        );
      });
      res.json({ success: true });
    } catch (err) {
      console.error('Delete expense failed:', err);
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
  async (req: AuthenticatedRequest, res) => {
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
      const now = new Date().toISOString();
      await db.transaction(async (tx) => {
        const upsertSql = `
          INSERT INTO default_distribution_rules (member_id, percentage, updated_at)
          VALUES (?, ?, ?)
          ON CONFLICT(member_id) DO UPDATE SET percentage = excluded.percentage, updated_at = excluded.updated_at
        `;
        for (const s of parsed.data.shares) {
          await tx.run(upsertSql, [s.memberId, s.percentage, now]);
        }
        await writeAuditLog(
          {
            actorUserId: req.authUser!.id,
            actorEmail: req.authUser!.email,
            actorRole: req.authUser!.role,
            action: 'UPDATE_DEFAULT_DISTRIBUTION',
            entityType: 'default_distribution_rules',
            entityId: 'global',
            details: { shares: parsed.data.shares },
          },
          tx
        );
      });
      res.json({ success: true, validation });
    } catch (err) {
      console.error('Failed to save default distribution rules:', err);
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
  async (req: AuthenticatedRequest, res) => {
    const orderId = Number(req.params.orderId);
    const parsed = projectDistSchema.safeParse(req.body);
    if (!parsed.success || !Number.isInteger(orderId)) {
      res.status(400).json({ error: 'Invalid project distribution payload.' });
      return;
    }

    try {
      const order = await db.get<any>(
        'SELECT id, order_number, agreed_amount FROM orders WHERE id = ?',
        [orderId]
      );
      if (!order) {
        res.status(404).json({ error: 'Order not found.' });
        return;
      }

      const shares: DistributionShare[] =
        parsed.data.mode === 'default'
          ? (await getDefaultDistributionShares()).map((s) => ({
              memberId: s.memberId,
              percentage: s.percentage,
            }))
          : parsed.data.shares || [];

      const validation = validateDistributionPercentages(shares);
      if (!validation.valid) {
        res.status(400).json({ error: validation.error });
        return;
      }

      const now = new Date().toISOString();
      await db.transaction(async (tx) => {
        await tx.run(
          `INSERT INTO project_distribution_rules (order_id, mode, shares_json, needs_review, updated_at)
           VALUES (?, ?, ?, 0, ?)
           ON CONFLICT(order_id) DO UPDATE SET
             mode = excluded.mode,
             shares_json = excluded.shares_json,
             needs_review = 0,
             updated_at = excluded.updated_at`,
          [orderId, parsed.data.mode, JSON.stringify(shares), now]
        );

        await recalculateOrderDistribution(orderId, false, tx);
        await writeAuditLog(
          {
            actorUserId: req.authUser!.id,
            actorEmail: req.authUser!.email,
            actorRole: req.authUser!.role,
            action: 'UPDATE_PROJECT_DISTRIBUTION',
            entityType: 'order_distribution',
            entityId: order.order_number,
            details: { mode: parsed.data.mode, shares },
          },
          tx
        );
      });
      res.json({ success: true });
    } catch (err) {
      console.error('Update project distribution failed:', err);
      res.status(500).json({ error: 'Failed to update project distribution.' });
    }
  }
);

app.post(
  '/api/admin/distribution/order/:orderId/approve-review',
  requireAuth,
  requireRoles('Super Admin', 'Finance Manager'),
  async (req: AuthenticatedRequest, res) => {
    const orderId = Number(req.params.orderId);
    try {
      const order = await db.get<any>('SELECT order_number FROM orders WHERE id = ?', [orderId]);
      if (!order) {
        res.status(404).json({ error: 'Order not found.' });
        return;
      }
      await db.run(
        'UPDATE project_distribution_rules SET needs_review = 0, updated_at = ? WHERE order_id = ?',
        [new Date().toISOString(), orderId]
      );
      await writeAuditLog({
        actorUserId: req.authUser!.id,
        actorEmail: req.authUser!.email,
        actorRole: req.authUser!.role,
        action: 'APPROVE_DISTRIBUTION_REVIEW',
        entityType: 'order_distribution',
        entityId: order.order_number,
      });
      res.json({ success: true });
    } catch (err) {
      console.error('Approve review failed:', err);
      res.status(500).json({ error: 'Failed to approve distribution review.' });
    }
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
  async (req: AuthenticatedRequest, res) => {
    const parsed = payoutSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid payout fields.' });
      return;
    }
    const d = parsed.data;
    const payoutCode = generateCode('PAY');
    try {
      const payoutId = await db.insert(
        `INSERT INTO team_payouts (payout_code, member_id, order_id, amount, payment_method, payout_date, notes)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [payoutCode, d.memberId, d.orderId, d.amount, d.paymentMethod, d.payoutDate, d.notes]
      );

      await writeAuditLog({
        actorUserId: req.authUser!.id,
        actorEmail: req.authUser!.email,
        actorRole: req.authUser!.role,
        action: 'RECORD_MEMBER_PAYOUT',
        entityType: 'team_payout',
        entityId: payoutCode,
        details: { memberId: d.memberId, orderId: d.orderId, amount: d.amount },
      });
      res.status(201).json({ id: payoutId, payoutCode });
    } catch (err) {
      console.error('Record payout failed:', err);
      res.status(500).json({ error: 'Failed to record payout.' });
    }
  }
);

// ============================================================================
// BOOKINGS, INQUIRIES & MEETINGS
// ============================================================================
app.patch(
  '/api/admin/inquiries/:id',
  requireAuth,
  requireRoles('Super Admin', 'Admin / Manager'),
  async (req: AuthenticatedRequest, res) => {
    const id = Number(req.params.id);
    try {
      const existing = await db.get<any>('SELECT * FROM client_inquiries WHERE id = ?', [id]);
      if (!existing) {
        res.status(404).json({ error: 'Inquiry not found.' });
        return;
      }
      const status = String(req.body.status || existing.status);
      await db.run('UPDATE client_inquiries SET status = ? WHERE id = ?', [status, id]);
      await writeAuditLog({
        actorUserId: req.authUser!.id,
        actorEmail: req.authUser!.email,
        actorRole: req.authUser!.role,
        action: 'UPDATE_INQUIRY_STATUS',
        entityType: 'client_inquiry',
        entityId: existing.inquiry_code,
        details: { status },
      });
      res.json({ success: true });
    } catch (err) {
      console.error('Update inquiry failed:', err);
      res.status(500).json({ error: 'Failed to update inquiry.' });
    }
  }
);

app.post(
  '/api/admin/inquiries/:id/convert',
  requireAuth,
  requireRoles('Super Admin', 'Admin / Manager'),
  async (req: AuthenticatedRequest, res) => {
    const id = Number(req.params.id);
    try {
      const inq = await db.get<any>('SELECT * FROM client_inquiries WHERE id = ?', [id]);
      if (!inq) {
        res.status(404).json({ error: 'Inquiry not found.' });
        return;
      }
      const agreedAmount = Number(req.body.agreedAmount || 0);
      const deliveryDate = String(req.body.deliveryDate || '');
      const projectName = String(
        req.body.projectName || `${inq.required_service} — ${inq.full_name}`
      );

      const converted = await db.transaction(async (tx) => {
        // Find or create client by email
        let client = await tx.get<{ id: number }>('SELECT id FROM clients WHERE email = ?', [
          inq.email,
        ]);
        if (!client) {
          const clientId = await tx.insert(
            'INSERT INTO clients (name, email, phone, whatsapp, company_name, notes) VALUES (?, ?, ?, ?, ?, ?)',
            [
              inq.full_name,
              inq.email,
              inq.whatsapp,
              inq.whatsapp,
              inq.company_name,
              `Converted from ${inq.inquiry_code}`,
            ]
          );
          client = { id: clientId };
        }

        const orderNumber = generateCode('RSA');
        const today = new Date().toISOString().slice(0, 10);
        const orderId = await tx.insert(
          `INSERT INTO orders (
            order_number, client_id, inquiry_id, service_category, project_name,
            project_description, order_date, delivery_date, agreed_amount,
            assigned_members_json, status, internal_notes
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, '[]', 'New', ?)`,
          [
            orderNumber,
            client.id,
            id,
            inq.required_service,
            projectName,
            inq.project_description,
            today,
            deliveryDate,
            Math.max(0, agreedAmount),
            `Converted from inquiry ${inq.inquiry_code}`,
          ]
        );

        const defaults = (await getDefaultDistributionShares(tx)).map((s) => ({
          memberId: s.memberId,
          percentage: s.percentage,
        }));
        await tx.run(
          "INSERT INTO project_distribution_rules (order_id, mode, shares_json, needs_review) VALUES (?, 'default', ?, 0)",
          [orderId, JSON.stringify(defaults)]
        );
        await recalculateOrderDistribution(orderId, false, tx);

        await tx.run("UPDATE client_inquiries SET status = 'Converted to Order' WHERE id = ?", [id]);
        await writeAuditLog(
          {
            actorUserId: req.authUser!.id,
            actorEmail: req.authUser!.email,
            actorRole: req.authUser!.role,
            action: 'CONVERT_INQUIRY_TO_ORDER',
            entityType: 'order',
            entityId: orderNumber,
            details: { inquiryCode: inq.inquiry_code, agreedAmount },
          },
          tx
        );
        return { orderId, orderNumber, clientId: Number(client.id) };
      });
      res.status(201).json(converted);
    } catch (err) {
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
  meetLink: z.string().trim().max(1000).optional(),
  notes: z.string().trim().max(1500).optional(),
});

app.patch(
  '/api/admin/meetings/:id',
  requireAuth,
  requireRoles('Super Admin', 'Admin / Manager'),
  async (req: AuthenticatedRequest, res) => {
    const id = Number(req.params.id);
    try {
      const existing = await db.get<any>('SELECT * FROM meetings WHERE id = ?', [id]);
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
      await db.run(
        `UPDATE meetings SET
          status = ?, confirmed_date = ?, confirmed_time = ?,
          suggested_date = ?, suggested_time = ?, meet_link = ?, notes = ?
         WHERE id = ?`,
        [
          d.status,
          d.confirmedDate ?? existing.confirmed_date,
          d.confirmedTime ?? existing.confirmed_time,
          d.suggestedDate ?? existing.suggested_date,
          d.suggestedTime ?? existing.suggested_time,
          safeMeetLink,
          d.notes ?? existing.notes,
          id,
        ]
      );

      if (existing.inquiry_id && d.status === 'Confirmed') {
        await db.run("UPDATE client_inquiries SET status = 'Meeting Scheduled' WHERE id = ?", [
          existing.inquiry_id,
        ]);
      }

      await writeAuditLog({
        actorUserId: req.authUser!.id,
        actorEmail: req.authUser!.email,
        actorRole: req.authUser!.role,
        action: 'UPDATE_MEETING',
        entityType: 'meeting',
        entityId: id,
        details: { status: d.status, confirmedDate: d.confirmedDate, meetLink: safeMeetLink },
      });
      res.json({ success: true });
    } catch (err) {
      console.error('Update meeting failed:', err);
      res.status(500).json({ error: 'Failed to update meeting.' });
    }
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
  thumbnail: z.string().trim().max(2000).optional().default(''),
  media: z.array(z.string().trim().max(2000)).optional().default([]),
  videoUrl: z.string().trim().max(2000).optional().default(''),
  description: z.string().trim().min(3).max(3000),
  completionDate: z.string().trim().max(30).optional().default(''),
  tools: z.array(z.string().trim().max(60)).optional().default([]),
  liveUrl: z.string().trim().max(2000).optional().default(''),
  isPublished: z.boolean().optional().default(true),
  isFeatured: z.boolean().optional().default(false),
});

const ALLOWED_UPLOAD_MIME: Record<string, { ext: string; kind: 'video' | 'image' }> = {
  'video/mp4': { ext: '.mp4', kind: 'video' },
  'video/webm': { ext: '.webm', kind: 'video' },
  'video/quicktime': { ext: '.mov', kind: 'video' },
  'video/ogg': { ext: '.ogv', kind: 'video' },
  'video/x-m4v': { ext: '.m4v', kind: 'video' },
  'video/mpeg': { ext: '.mp4', kind: 'video' },
  'video/x-msvideo': { ext: '.avi', kind: 'video' },
  'video/x-matroska': { ext: '.mkv', kind: 'video' },
  'image/jpeg': { ext: '.jpg', kind: 'image' },
  'image/jpg': { ext: '.jpg', kind: 'image' },
  'image/png': { ext: '.png', kind: 'image' },
  'image/webp': { ext: '.webp', kind: 'image' },
  'image/gif': { ext: '.gif', kind: 'image' },
  'image/avif': { ext: '.avif', kind: 'image' },
};

const ALLOWED_UPLOAD_EXT: Record<string, { ext: string; kind: 'video' | 'image' }> = {
  '.mp4': { ext: '.mp4', kind: 'video' },
  '.webm': { ext: '.webm', kind: 'video' },
  '.mov': { ext: '.mov', kind: 'video' },
  '.ogv': { ext: '.ogv', kind: 'video' },
  '.m4v': { ext: '.m4v', kind: 'video' },
  '.avi': { ext: '.avi', kind: 'video' },
  '.mkv': { ext: '.mkv', kind: 'video' },
  '.jpg': { ext: '.jpg', kind: 'image' },
  '.jpeg': { ext: '.jpg', kind: 'image' },
  '.png': { ext: '.png', kind: 'image' },
  '.webp': { ext: '.webp', kind: 'image' },
  '.gif': { ext: '.gif', kind: 'image' },
  '.avif': { ext: '.avif', kind: 'image' },
};

app.post(
  '/api/admin/media-upload',
  requireAuth,
  requireRoles('Super Admin', 'Admin / Manager'),
  express.raw({
    type: ['video/*', 'image/*', 'application/octet-stream'],
    limit: '80mb',
  }),
  async (req: AuthenticatedRequest, res) => {
    const contentType = String(req.headers['content-type'] || '')
      .split(';')[0]
      .trim()
      .toLowerCase();
    let spec = ALLOWED_UPLOAD_MIME[contentType];
    if (!spec) {
      let rawName = String(req.headers['x-file-name'] || '');
      try {
        rawName = decodeURIComponent(rawName);
      } catch {
        // Keep rawName as-is if already unencoded
      }
      const ext = path.extname(rawName).toLowerCase();
      spec = ALLOWED_UPLOAD_EXT[ext];
    }
    if (!spec) {
      res.status(400).json({
        error: 'Unsupported media format. Upload MP4, WebM, MOV, JPG, PNG, WebP, GIF, or AVIF.',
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
    try {
      await writeAuditLog({
        actorUserId: req.authUser!.id,
        actorEmail: req.authUser!.email,
        actorRole: req.authUser!.role,
        action: 'UPLOAD_PORTFOLIO_MEDIA',
        entityType: 'media',
        entityId: fileName,
        details: { kind: spec.kind, bytes: req.body.length, url },
      });
    } catch (err) {
      console.error('Audit log write failed for upload:', err);
    }

    res.status(201).json({ url, kind: spec.kind, size: req.body.length });
  }
);

app.post(
  '/api/admin/portfolio',
  requireAuth,
  requireRoles('Super Admin', 'Admin / Manager'),
  async (req: AuthenticatedRequest, res) => {
    const parsed = portfolioSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid portfolio project payload.' });
      return;
    }
    const d = parsed.data;
    try {
      const projId = await db.insert(
        `INSERT INTO portfolio_projects (title, category, thumbnail, media_json, video_url, description, completion_date, tools_json, live_url, is_published, is_featured)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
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
          d.isFeatured ? 1 : 0,
        ]
      );
      await writeAuditLog({
        actorUserId: req.authUser!.id,
        actorEmail: req.authUser!.email,
        actorRole: req.authUser!.role,
        action: 'CREATE_PORTFOLIO_PROJECT',
        entityType: 'portfolio_project',
        entityId: projId,
        details: { title: d.title },
      });
      res.status(201).json({ id: projId });
    } catch (err) {
      console.error('Create portfolio failed:', err);
      res.status(500).json({ error: 'Failed to create portfolio project.' });
    }
  }
);

app.patch(
  '/api/admin/portfolio/:id',
  requireAuth,
  requireRoles('Super Admin', 'Admin / Manager'),
  async (req: AuthenticatedRequest, res) => {
    const id = Number(req.params.id);
    try {
      const existing = await db.get<any>('SELECT * FROM portfolio_projects WHERE id = ?', [id]);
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
      await db.run(
        `UPDATE portfolio_projects SET
          title = ?, category = ?, thumbnail = ?, media_json = ?, video_url = ?,
          description = ?, completion_date = ?, tools_json = ?, live_url = ?,
          is_published = ?, is_featured = ?
         WHERE id = ?`,
        [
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
          id,
        ]
      );
      await writeAuditLog({
        actorUserId: req.authUser!.id,
        actorEmail: req.authUser!.email,
        actorRole: req.authUser!.role,
        action: 'UPDATE_PORTFOLIO_PROJECT',
        entityType: 'portfolio_project',
        entityId: id,
      });
      res.json({ success: true });
    } catch (err) {
      console.error('Update portfolio failed:', err);
      res.status(500).json({ error: 'Failed to update portfolio project.' });
    }
  }
);

app.delete(
  '/api/admin/portfolio/:id',
  requireAuth,
  requireRoles('Super Admin', 'Admin / Manager'),
  async (req: AuthenticatedRequest, res) => {
    const id = Number(req.params.id);
    try {
      await db.run('DELETE FROM portfolio_projects WHERE id = ?', [id]);
      await writeAuditLog({
        actorUserId: req.authUser!.id,
        actorEmail: req.authUser!.email,
        actorRole: req.authUser!.role,
        action: 'DELETE_PORTFOLIO_PROJECT',
        entityType: 'portfolio_project',
        entityId: id,
      });
      res.json({ success: true });
    } catch (err) {
      console.error('Delete portfolio failed:', err);
      res.status(500).json({ error: 'Failed to delete portfolio project.' });
    }
  }
);

const teamMemberSchema = z.object({
  name: z.string().trim().min(2).max(120),
  designation: z.string().trim().min(2).max(120),
  bio: z.string().trim().max(2000).optional().default(''),
  profileImage: z.string().trim().max(2000).optional().default(''),
  skills: z.array(z.string().trim().max(80)).optional().default([]),
  socialLinks: z.record(z.string(), z.string()).optional().default({}),
});

app.post(
  '/api/admin/team',
  requireAuth,
  requireRoles('Super Admin', 'Admin / Manager'),
  async (req: AuthenticatedRequest, res) => {
    const parsed = teamMemberSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Provide a valid name and designation (min 2 characters).' });
      return;
    }
    const d = parsed.data;
    try {
      const memberId = await db.transaction(async (tx) => {
        const orderRow = await tx.get<{ maxOrder: number | string | null }>(
          'SELECT MAX(display_order) as "maxOrder" FROM team_members'
        );
        const nextOrder = Number(orderRow?.maxOrder ?? 0) + 1;
        const createdId = await tx.insert(
          `INSERT INTO team_members (name, designation, bio, profile_image, skills_json, social_links_json, display_order, is_active)
           VALUES (?, ?, ?, ?, ?, ?, ?, 1)`,
          [
            d.name,
            d.designation,
            d.bio,
            sanitizeSafeUrl(d.profileImage),
            JSON.stringify(d.skills),
            JSON.stringify(d.socialLinks),
            nextOrder,
          ]
        );
        await tx.run(
          `INSERT INTO default_distribution_rules (member_id, percentage)
           VALUES (?, 0)
           ON CONFLICT(member_id) DO NOTHING`,
          [createdId]
        );
        await writeAuditLog(
          {
            actorUserId: req.authUser!.id,
            actorEmail: req.authUser!.email,
            actorRole: req.authUser!.role,
            action: 'CREATE_TEAM_MEMBER',
            entityType: 'team_member',
            entityId: createdId,
            details: { name: d.name, designation: d.designation },
          },
          tx
        );
        return createdId;
      });
      res.status(201).json({ id: memberId });
    } catch (err) {
      console.error('Create team member failed:', err);
      res.status(500).json({ error: 'Failed to create team member.' });
    }
  }
);

app.put(
  '/api/admin/team/:id',
  requireAuth,
  requireRoles('Super Admin', 'Admin / Manager'),
  async (req: AuthenticatedRequest, res) => {
    const id = Number(req.params.id);
    try {
      const existing = await db.get<any>('SELECT * FROM team_members WHERE id = ?', [id]);
      if (!existing) {
        res.status(404).json({ error: 'Team member not found.' });
        return;
      }
      const b = req.body;
      await db.run(
        `UPDATE team_members SET name = ?, designation = ?, bio = ?, profile_image = ?, skills_json = ?, social_links_json = ?
         WHERE id = ?`,
        [
          String(b.name ?? existing.name),
          String(b.designation ?? existing.designation),
          String(b.bio ?? existing.bio),
          b.profileImage !== undefined ? sanitizeSafeUrl(b.profileImage) : existing.profile_image,
          Array.isArray(b.skills) ? JSON.stringify(b.skills) : existing.skills_json,
          b.socialLinks ? JSON.stringify(b.socialLinks) : existing.social_links_json,
          id,
        ]
      );
      await writeAuditLog({
        actorUserId: req.authUser!.id,
        actorEmail: req.authUser!.email,
        actorRole: req.authUser!.role,
        action: 'UPDATE_TEAM_MEMBER',
        entityType: 'team_member',
        entityId: id,
      });
      res.json({ success: true });
    } catch (err) {
      console.error('Update team member failed:', err);
      res.status(500).json({ error: 'Failed to update team member.' });
    }
  }
);

app.delete(
  '/api/admin/team/:id',
  requireAuth,
  requireRoles('Super Admin', 'Admin / Manager'),
  async (req: AuthenticatedRequest, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid team member ID.' });
      return;
    }
    try {
      const existing = await db.get<any>('SELECT id, name FROM team_members WHERE id = ?', [id]);
      if (!existing) {
        res.status(404).json({ error: 'Team member not found.' });
        return;
      }
      const payoutRow = await db.get<{ cnt: number | string }>(
        'SELECT COUNT(*) as cnt FROM team_payouts WHERE member_id = ?',
        [id]
      );
      if (Number(payoutRow?.cnt ?? 0) > 0) {
        res.status(400).json({
          error: 'Cannot delete a team member who already has recorded payouts.',
        });
        return;
      }
      await db.transaction(async (tx) => {
        await tx.run('UPDATE users SET team_member_id = NULL WHERE team_member_id = ?', [id]);
        await tx.run('UPDATE tasks SET assigned_member_id = NULL WHERE assigned_member_id = ?', [id]);
        await tx.run('DELETE FROM team_members WHERE id = ?', [id]);
        await writeAuditLog(
          {
            actorUserId: req.authUser!.id,
            actorEmail: req.authUser!.email,
            actorRole: req.authUser!.role,
            action: 'DELETE_TEAM_MEMBER',
            entityType: 'team_member',
            entityId: id,
            details: { name: existing.name },
          },
          tx
        );
      });
      res.json({ success: true });
    } catch (err) {
      console.error('Delete team member failed:', err);
      res.status(500).json({ error: 'Failed to delete team member.' });
    }
  }
);

app.post(
  '/api/admin/system/reset-data',
  requireAuth,
  requireRoles('Super Admin'),
  async (req: AuthenticatedRequest, res) => {
    try {
      const resetWebsiteSettings = Boolean(req.body?.resetWebsiteSettings);
      await resetAllStudioData({ resetWebsiteSettings });
      if (fs.existsSync(UPLOADS_DIR)) {
        for (const entry of fs.readdirSync(UPLOADS_DIR)) {
          fs.rmSync(path.join(UPLOADS_DIR, entry), { recursive: true, force: true });
        }
      }
      await writeAuditLog({
        actorUserId: req.authUser!.id,
        actorEmail: req.authUser!.email,
        actorRole: req.authUser!.role,
        action: 'RESET_ALL_STUDIO_DATA',
        entityType: 'system',
        entityId: 'workspace',
        details: { resetWebsiteSettings },
      });
      res.json({ success: true });
    } catch (err) {
      console.error('Reset all studio data failed:', err);
      res.status(500).json({ error: 'Failed to reset studio data.' });
    }
  }
);

app.get(
  '/api/admin/system/database-status',
  requireAuth,
  requireRoles('Super Admin'),
  async (_req, res) => {
    try {
      const status = await getDatabaseStatusSummary();
      res.json(status);
    } catch (err) {
      console.error('Failed to load database status:', err);
      res.status(500).json({ error: 'Failed to inspect database tables.' });
    }
  }
);

app.post(
  '/api/admin/system/ensure-tables',
  requireAuth,
  requireRoles('Super Admin'),
  async (req: AuthenticatedRequest, res) => {
    try {
      const result = await ensureAllTablesExist();
      const status = await getDatabaseStatusSummary();
      await writeAuditLog({
        actorUserId: req.authUser!.id,
        actorEmail: req.authUser!.email,
        actorRole: req.authUser!.role,
        action: 'ENSURE_DATABASE_TABLES',
        entityType: 'system',
        entityId: result.engine,
        details: { tablesCreatedOrVerified: result.tablesCreatedOrVerified },
      });
      res.json({ success: true, ...result, status });
    } catch (err) {
      console.error('Failed to verify/create database tables:', err);
      res.status(500).json({ error: 'Failed to create or verify database tables.' });
    }
  }
);

app.put(
  '/api/admin/services/:id',
  requireAuth,
  requireRoles('Super Admin', 'Admin / Manager'),
  async (req: AuthenticatedRequest, res) => {
    const id = Number(req.params.id);
    try {
      const existing = await db.get<any>('SELECT * FROM services WHERE id = ?', [id]);
      if (!existing) {
        res.status(404).json({ error: 'Service not found.' });
        return;
      }
      const b = req.body;
      await db.run(
        'UPDATE services SET title = ?, tagline = ?, description = ?, features_json = ?, image_url = ? WHERE id = ?',
        [
          String(b.title ?? existing.title),
          String(b.tagline ?? existing.tagline),
          String(b.description ?? existing.description),
          Array.isArray(b.features) ? JSON.stringify(b.features) : existing.features_json,
          b.imageUrl !== undefined ? sanitizeSafeUrl(b.imageUrl) : existing.image_url,
          id,
        ]
      );
      res.json({ success: true });
    } catch (err) {
      console.error('Update service failed:', err);
      res.status(500).json({ error: 'Failed to update service.' });
    }
  }
);

app.put(
  '/api/admin/settings',
  requireAuth,
  requireRoles('Super Admin', 'Admin / Manager'),
  async (req: AuthenticatedRequest, res) => {
    try {
      const current = await getSafeSiteSettings();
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
      const now = new Date().toISOString();
      await db.run(
        `INSERT INTO website_settings (key, value_json, updated_at)
         VALUES ('site', ?, ?)
         ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at`,
        [JSON.stringify(updated), now]
      );

      await writeAuditLog({
        actorUserId: req.authUser!.id,
        actorEmail: req.authUser!.email,
        actorRole: req.authUser!.role,
        action: 'UPDATE_WEBSITE_SETTINGS',
        entityType: 'website_settings',
        entityId: 'site',
      });
      res.json({ success: true, settings: updated });
    } catch (err) {
      console.error('Update settings failed:', err);
      res.status(500).json({ error: 'Failed to update website settings.' });
    }
  }
);

app.patch(
  '/api/admin/testimonials/:id',
  requireAuth,
  requireRoles('Super Admin', 'Admin / Manager'),
  async (req: AuthenticatedRequest, res) => {
    const id = Number(req.params.id);
    const isApproved = req.body.isApproved ? 1 : 0;
    try {
      await db.run('UPDATE testimonials SET is_approved = ? WHERE id = ?', [isApproved, id]);
      await writeAuditLog({
        actorUserId: req.authUser!.id,
        actorEmail: req.authUser!.email,
        actorRole: req.authUser!.role,
        action: isApproved ? 'APPROVE_TESTIMONIAL' : 'UNAPPROVE_TESTIMONIAL',
        entityType: 'testimonial',
        entityId: id,
      });
      res.json({ success: true });
    } catch (err) {
      console.error('Update testimonial failed:', err);
      res.status(500).json({ error: 'Failed to update testimonial.' });
    }
  }
);

app.delete(
  '/api/admin/testimonials/:id',
  requireAuth,
  requireRoles('Super Admin', 'Admin / Manager'),
  async (req, res) => {
    try {
      await db.run('DELETE FROM testimonials WHERE id = ?', [Number(req.params.id)]);
      res.json({ success: true });
    } catch (err) {
      console.error('Delete testimonial failed:', err);
      res.status(500).json({ error: 'Failed to delete testimonial.' });
    }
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
  async (req: AuthenticatedRequest, res) => {
    const parsed = createUserSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid user details (password must be at least 8 characters).' });
      return;
    }
    const d = parsed.data;
    try {
      const userId = await db.insert(
        `INSERT INTO users (name, email, password_hash, role, team_member_id, is_active)
         VALUES (?, ?, ?, ?, ?, 1)`,
        [d.name, d.email.toLowerCase(), hashPassword(d.password), d.role, d.teamMemberId]
      );
      await writeAuditLog({
        actorUserId: req.authUser!.id,
        actorEmail: req.authUser!.email,
        actorRole: req.authUser!.role,
        action: 'CREATE_USER',
        entityType: 'user',
        entityId: userId,
        details: { email: d.email, role: d.role },
      });
      res.status(201).json({ id: userId });
    } catch (err: any) {
      const isDuplicate =
        err?.code === '23505' ||
        err?.code === 'SQLITE_CONSTRAINT_UNIQUE' ||
        String(err?.message || '').toLowerCase().includes('unique');
      if (isDuplicate) {
        res.status(409).json({ error: 'A user with this email already exists.' });
        return;
      }
      console.error('Create user failed:', err);
      res.status(500).json({ error: 'Failed to create user.' });
    }
  }
);

app.patch(
  '/api/admin/users/:id',
  requireAuth,
  requireRoles('Super Admin'),
  async (req: AuthenticatedRequest, res) => {
    const id = Number(req.params.id);
    try {
      const existing = await db.get<any>('SELECT * FROM users WHERE id = ?', [id]);
      if (!existing) {
        res.status(404).json({ error: 'User not found.' });
        return;
      }
      const b = req.body;
      const nextRole = b.role ?? existing.role;
      const nextActive = b.isActive !== undefined ? (b.isActive ? 1 : 0) : existing.is_active;
      const nextMember = b.teamMemberId !== undefined ? b.teamMemberId : existing.team_member_id;

      await db.run('UPDATE users SET role = ?, is_active = ?, team_member_id = ? WHERE id = ?', [
        nextRole,
        nextActive,
        nextMember,
        id,
      ]);

      await writeAuditLog({
        actorUserId: req.authUser!.id,
        actorEmail: req.authUser!.email,
        actorRole: req.authUser!.role,
        action: 'UPDATE_USER_ROLE',
        entityType: 'user',
        entityId: id,
        details: { role: nextRole, isActive: Boolean(nextActive) },
      });
      res.json({ success: true });
    } catch (err) {
      console.error('Update user failed:', err);
      res.status(500).json({ error: 'Failed to update user.' });
    }
  }
);

// ============================================================================
// VITE DEV MIDDLEWARE / PRODUCTION STATIC HOSTING (PORT 3000)
// ============================================================================
async function startServer() {
  await ensureDatabaseReady();

  const PORT = 3000;
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd && !process.env.VERCEL) {
    const { createServer: createViteServer } = await import('vite');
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

export default app;

if (!process.env.VERCEL) {
  startServer().catch((err) => {
    console.error('Failed to start RSA Digital Studio server:', err);
    process.exit(1);
  });
}
