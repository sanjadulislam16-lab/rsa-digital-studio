import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import {
  calculateProjectDistribution,
  getExpensesForOrder,
  getPaidIncomeForOrder,
  hasOrderFinancialBasisChanged,
} from '../src/lib/finance.ts';
import type {
  DistributionShare,
  WebsiteSettings,
} from '../src/types/studio.ts';

const dataDir = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = path.join(dataDir, 'rsa_studio.db');
export const sqlite = new DatabaseSync(dbPath);

sqlite.exec('PRAGMA foreign_keys = ON;');
sqlite.exec('PRAGMA journal_mode = WAL;');

export function initializeDatabase(): void {
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS team_members (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      designation TEXT NOT NULL,
      bio TEXT NOT NULL,
      profile_image TEXT NOT NULL DEFAULT '',
      skills_json TEXT NOT NULL DEFAULT '[]',
      social_links_json TEXT NOT NULL DEFAULT '{}',
      display_order INTEGER NOT NULL DEFAULT 1,
      is_active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL,
      team_member_id INTEGER REFERENCES team_members(id) ON DELETE SET NULL,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS services (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      tagline TEXT NOT NULL,
      description TEXT NOT NULL,
      features_json TEXT NOT NULL DEFAULT '[]',
      accent_color TEXT NOT NULL DEFAULT '#386BFF',
      image_url TEXT NOT NULL DEFAULT '',
      display_order INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS portfolio_projects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      thumbnail TEXT NOT NULL DEFAULT '',
      media_json TEXT NOT NULL DEFAULT '[]',
      video_url TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL,
      completion_date TEXT NOT NULL DEFAULT '',
      tools_json TEXT NOT NULL DEFAULT '[]',
      live_url TEXT NOT NULL DEFAULT '',
      is_published INTEGER NOT NULL DEFAULT 1,
      is_featured INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS testimonials (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      client_name TEXT NOT NULL,
      company TEXT NOT NULL DEFAULT '',
      role TEXT NOT NULL DEFAULT '',
      feedback TEXT NOT NULL,
      project_category TEXT NOT NULL DEFAULT '',
      profile_image TEXT NOT NULL DEFAULT '',
      is_approved INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS clients (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      phone TEXT NOT NULL DEFAULT '',
      whatsapp TEXT NOT NULL DEFAULT '',
      company_name TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS client_inquiries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      inquiry_code TEXT NOT NULL UNIQUE,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL,
      whatsapp TEXT NOT NULL,
      company_name TEXT NOT NULL DEFAULT '',
      required_service TEXT NOT NULL,
      project_description TEXT NOT NULL,
      preferred_date TEXT NOT NULL DEFAULT '',
      preferred_time TEXT NOT NULL DEFAULT '',
      contact_method TEXT NOT NULL,
      additional_notes TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'New',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS meetings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      inquiry_id INTEGER REFERENCES client_inquiries(id) ON DELETE SET NULL,
      client_name TEXT NOT NULL,
      client_email TEXT NOT NULL,
      requested_date TEXT NOT NULL DEFAULT '',
      requested_time TEXT NOT NULL DEFAULT '',
      confirmed_date TEXT NOT NULL DEFAULT '',
      confirmed_time TEXT NOT NULL DEFAULT '',
      suggested_date TEXT NOT NULL DEFAULT '',
      suggested_time TEXT NOT NULL DEFAULT '',
      meet_link TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Requested',
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_number TEXT NOT NULL UNIQUE,
      client_id INTEGER NOT NULL REFERENCES clients(id) ON DELETE RESTRICT,
      inquiry_id INTEGER REFERENCES client_inquiries(id) ON DELETE SET NULL,
      service_category TEXT NOT NULL,
      project_name TEXT NOT NULL,
      project_description TEXT NOT NULL DEFAULT '',
      order_date TEXT NOT NULL,
      delivery_date TEXT NOT NULL DEFAULT '',
      agreed_amount REAL NOT NULL DEFAULT 0,
      assigned_members_json TEXT NOT NULL DEFAULT '[]',
      status TEXT NOT NULL DEFAULT 'New',
      internal_notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      assigned_member_id INTEGER REFERENCES team_members(id) ON DELETE SET NULL,
      deadline TEXT NOT NULL DEFAULT '',
      priority TEXT NOT NULL DEFAULT 'Medium',
      status TEXT NOT NULL DEFAULT 'To Do',
      internal_notes TEXT NOT NULL DEFAULT '',
      attachments_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS income_transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      transaction_code TEXT NOT NULL UNIQUE,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      client_id INTEGER NOT NULL REFERENCES clients(id) ON DELETE RESTRICT,
      amount REAL NOT NULL,
      payment_method TEXT NOT NULL,
      transaction_date TEXT NOT NULL,
      payment_status TEXT NOT NULL DEFAULT 'Paid',
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS expenses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      expense_code TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      amount REAL NOT NULL,
      expense_date TEXT NOT NULL,
      payment_method TEXT NOT NULL,
      order_id INTEGER REFERENCES orders(id) ON DELETE SET NULL,
      description TEXT NOT NULL DEFAULT '',
      receipt_name TEXT NOT NULL DEFAULT '',
      receipt_data_url TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS default_distribution_rules (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      member_id INTEGER NOT NULL UNIQUE REFERENCES team_members(id) ON DELETE CASCADE,
      percentage REAL NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS project_distribution_rules (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL UNIQUE REFERENCES orders(id) ON DELETE CASCADE,
      mode TEXT NOT NULL DEFAULT 'default',
      shares_json TEXT NOT NULL DEFAULT '[]',
      needs_review INTEGER NOT NULL DEFAULT 0,
      finalized_at TEXT,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS team_earnings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      member_id INTEGER NOT NULL REFERENCES team_members(id) ON DELETE CASCADE,
      percentage REAL NOT NULL,
      earned_amount REAL NOT NULL DEFAULT 0,
      net_profit_basis REAL NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'Provisional',
      calculated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(order_id, member_id)
    );

    CREATE TABLE IF NOT EXISTS team_payouts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      payout_code TEXT NOT NULL UNIQUE,
      member_id INTEGER NOT NULL REFERENCES team_members(id) ON DELETE RESTRICT,
      order_id INTEGER REFERENCES orders(id) ON DELETE SET NULL,
      amount REAL NOT NULL,
      payment_method TEXT NOT NULL,
      payout_date TEXT NOT NULL,
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS website_settings (
      key TEXT PRIMARY KEY,
      value_json TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      actor_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      actor_email TEXT NOT NULL,
      actor_role TEXT NOT NULL,
      action TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT NOT NULL,
      details_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  seedInitialData();
  migrateExistingToBengaliPurple();
  migrateDigitalServiceVisualsV2();
}

export const DEFAULT_WEBSITE_SETTINGS: WebsiteSettings = {
  brandName: 'RSA Digital Studio',
  tagline: 'সৃজনশীল ভাবনা. ডিজিটাল সমাধান. বাস্তব প্রভাব.',
  logoText: 'RSA Digital Studio',
  logoImageUrl: '',
  heroHeadline: 'সৃজনশীল ধারণাকে বাস্তব ডিজিটাল অভিজ্ঞতায় রূপান্তর করি।',
  heroDescription:
    'আমরা সৃজনশীলতা, কৌশল এবং আধুনিক প্রযুক্তির সমন্বয়ে শক্তিশালী ডিজিটাল অভিজ্ঞতা তৈরি করি। ব্র্যান্ড আইডেন্টিটি থেকে শুরু করে উন্নত ওয়েব সলিউশন পর্যন্ত—ডিজিটাল বিশ্বে আপনার ব্যবসার প্রবৃদ্ধিতে আমরা বিশ্বস্ত অংশীদার।',
  heroImageUrl: '/src/assets/images/hero_digital_services_1796813524383.jpg',
  aboutIntro:
    'RSA Digital Studio একটি বহুমুখী ডিজিটাল ক্রিয়েটিভ ও সফটওয়্যার ইঞ্জিনিয়ারিং এজেন্সি। আমরা উচ্চাকাঙ্ক্ষী উদ্যোক্তা, উদীয়মান ব্র্যান্ড এবং প্রতিষ্ঠানের সাথে কাজ করে অনন্য ব্র্যান্ড আইডেন্টিটি, আধুনিক মোশন কনটেন্ট এবং স্কেলেবল ওয়েব অ্যাপ্লিকেশন নির্মাণ করি।',
  aboutMission:
    'ব্র্যান্ড স্টোরিটেলিং, পারফরম্যান্স মার্কেটিং এবং ফুল-স্ট্যাক সফটওয়্যার ইঞ্জিনিয়ারিংকে একত্রিত করে প্রতিটি পার্টনারের জন্য পরিমাপযোগ্য ডিজিটাল প্রবৃদ্ধি নিশ্চিত করা।',
  aboutVision:
    'এমন একটি বিশ্বস্ত ক্রিয়েটিভ টেকনোলজি স্টুডিও হিসেবে নিজেদের প্রতিষ্ঠা করা যেখানে সূক্ষ্ম ডিজাইন এবং টেকসই ব্যবসায়িক সাফল্যের মেলবন্ধন ঘটে।',
  aboutValues: [
    'নিখুঁত কারিগরি মান ও গুণগত উৎকর্ষ',
    'স্বচ্ছ আর্থিক ও কৌশলগত পরিকল্পনা',
    'ফলাফল-নির্ভর সৃজনশীল প্রয়োগ',
    'দীর্ঘমেয়াদী অংশীদারিত্ব ও সহায়তা',
  ],
  aboutPhilosophy:
    'আমাদের প্রতিটি পিক্সেল, ফ্রেম এবং কোডের লাইন একটি নির্দিষ্ট ব্যবসায়িক লক্ষ্য পূরণে কাজ করে। আমরা সৃজনশীল নির্দেশনার সাথে সুশৃঙ্খল ইঞ্জিনিয়ারিংয়ের সমন্বয় ঘটাই যাতে আপনার ব্র্যান্ড দ্রুত এগিয়ে যায়।',
  aboutImageUrl: '/src/assets/images/about_digital_team_1796813525884.jpg',
  contactEmail: 'hello@rsadigitalstudio.com',
  whatsappNumber: '+8801700000000',
  messengerUrl: 'https://m.me/rsadigitalstudio',
  locationText: 'ঢাকা · বিশ্বব্যাপী ক্লায়েন্ট সেবা',
  socialLinks: {
    facebook: 'https://facebook.com/rsadigitalstudio',
    instagram: 'https://instagram.com/rsadigitalstudio',
    linkedin: 'https://linkedin.com/company/rsadigitalstudio',
    youtube: 'https://youtube.com/@rsadigitalstudio',
    behance: 'https://behance.net/rsadigitalstudio',
  },
  footerDescription:
    'ব্র্যান্ড অথরিটি, হাই-কনভার্টিং ডিজিটাল ক্যাম্পেইন এবং কাস্টম ওয়েব সফটওয়্যার নির্মাণে নিবেদিত আধুনিক ক্রিয়েটিভ ও ফুল-স্ট্যাক ইঞ্জিনিয়ারিং স্টুডিও।',
  copyrightText: '© ২০২৬ RSA Digital Studio. সর্বস্বত্ব সংরক্ষিত।',
  currencySymbol: '৳',
};

const SEEDED_TEAM_BENGALI = [
  {
    order: 1,
    name: 'রফিকুল ইসলাম',
    designation: 'প্রতিষ্ঠাতা ও ক্রিয়েটিভ ডিরেক্টর',
    bio: 'এন্টারপ্রাইজ ওয়েব এবং ব্র্যান্ড আইডেন্টিটি প্রজেক্টগুলোতে ব্র্যান্ড আর্কিটেকচার, ভিজ্যুয়াল সিস্টেম এবং ক্রিয়েটিভ কৌশলের নেতৃত্ব দেন।',
    skills: ['ব্র্যান্ড স্ট্র্যাটেজি', 'আর্ট ডিরেকশন', 'UI সিস্টেম', 'ক্লায়েন্ট অ্যাডভাইজরি'],
    socialLinks: { linkedin: 'https://linkedin.com', behance: 'https://behance.net' },
  },
  {
    order: 2,
    name: 'সাদিয়া রহমান',
    designation: 'লিড ফুল-স্ট্যাক ইঞ্জিনিয়ার',
    bio: 'হাই-অ্যাভেইলেবিলিটি ওয়েব প্ল্যাটফর্ম, কাস্টম অ্যাডমিন পোর্টাল এবং ডাটাবেজ-নির্ভর বিজনেস সফটওয়্যার আর্কিটেকচার তৈরি করেন।',
    skills: ['TypeScript', 'React ও Next.js', 'PostgreSQL', 'API আর্কিটেকচার'],
    socialLinks: { linkedin: 'https://linkedin.com', github: 'https://github.com' },
  },
  {
    order: 3,
    name: 'আরিফ হাসান',
    designation: 'মোশন ও ভিডিও ডিরেক্টর',
    bio: 'ডিজিটাল ক্যাম্পেইনের জন্য কমার্শিয়াল ভিডিও এডিট, ২ডি/৩ডি মোশন গ্রাফিক্স এবং হাই-রিটেনশন লঞ্চ রিল পরিচালনা করেন।',
    skills: ['মোশন গ্রাফিক্স', 'কমার্শিয়াল এডিটিং', '২ডি অ্যানিমেশন', 'কালার গ্রেডিং'],
    socialLinks: { behance: 'https://behance.net', dribbble: 'https://dribbble.com' },
  },
  {
    order: 4,
    name: 'নুসরাত জাহান',
    designation: 'ডিজিটাল গ্রোথ ও পারফরম্যান্স লিড',
    bio: 'ফুল-ফানেল সোশ্যাল মিডিয়া কৌশল, মেটা অ্যাডভার্টাইজিং এবং কনভার্শন রিসার্চের মাধ্যমে ব্যবসায়িক প্রবৃদ্ধি নিশ্চিত করেন।',
    skills: ['মেটা অ্যাডস', 'কনটেন্ট স্ট্র্যাটেজি', 'অডিয়েন্স রিসার্চ', 'ক্যাম্পেইন অ্যানালিটিক্স'],
    socialLinks: { linkedin: 'https://linkedin.com', website: 'https://rsadigitalstudio.com' },
  },
];

const SEEDED_SERVICES_BENGALI = [
  {
    slug: 'digital-marketing',
    title: 'ডিজিটাল মার্কেটিং',
    tagline: 'অডিয়েন্স গ্রোথ ও পারফরম্যান্স ক্যাম্পেইন',
    description:
      'ডেটা-নির্ভর অ্যাকুইজিশন ফানেল, সোশ্যাল চ্যানেল গ্রোথ এবং টার্গেটেড পেইড মিডিয়া—যা দর্শকদের আগ্রহকে বাস্তব ব্যবসায়িক আয়ে রূপান্তর করে।',
    features: [
      'সোশ্যাল মিডিয়া মার্কেটিং',
      'ফেসবুক ও ইনস্টাগ্রাম মার্কেটিং',
      'কনটেন্ট স্ট্র্যাটেজি',
      'ডিজিটাল অ্যাডভার্টাইজিং',
      'ক্যাম্পেইন ম্যানেজমেন্ট',
      'অডিয়েন্স রিসার্চ',
      'ব্র্যান্ড প্রমোশন',
    ],
    accentColor: '#A855F7',
    imageUrl: '/src/assets/images/service_digital_marketing_clean_1796813583193.jpg',
    displayOrder: 1,
  },
  {
    slug: 'graphics-design',
    title: 'গ্রাফিক্স ডিজাইন',
    tagline: 'অনন্য ভিজ্যুয়াল আইডেন্টিটি ও ব্র্যান্ড অ্যাসেট',
    description:
      'সমন্বিত ভিজ্যুয়াল সিস্টেম, আধুনিক টাইপোগ্রাফি এবং প্রিন্ট ও ডিজিটাল মাধ্যমের জন্য আকর্ষণীয় প্রমোশনাল ক্রিয়েটিভ যা তাৎক্ষণিক ব্র্যান্ড পরিচিতি গড়ে তোলে।',
    features: [
      'লোগো ডিজাইন',
      'ব্র্যান্ড আইডেন্টিটি',
      'সোশ্যাল মিডিয়া গ্রাফিক্স',
      'প্রমোশনাল ব্যানার',
      'পোস্টার ও ফ্লায়ার',
      'মার্কেটিং ক্রিয়েটিভস',
    ],
    accentColor: '#C084FC',
    imageUrl: '/src/assets/images/service_graphic_design_1796813554398.jpg',
    displayOrder: 2,
  },
  {
    slug: 'video-editing-motion',
    title: 'ভিডিও এডিটিং ও মোশন গ্রাফিক্স',
    tagline: 'সিনেমাটিক স্টোরিটেলিং ও ডাইনামিক ভিজ্যুয়াল',
    description:
      'নিখুঁত পেসিংয়ের কমার্শিয়াল ভিডিও এডিট, হাই-রিটেনশন সোশ্যাল রিলস এবং কাস্টম ২ডি মোশন গ্রাফিক্স যা প্রোডাক্ট লঞ্চ ও ব্র্যান্ড গল্পকে প্রাণবন্ত করে তোলে।',
    features: [
      'প্রফেশনাল ভিডিও এডিটিং',
      'রিলস ও শর্টস',
      'প্রমোশনাল ভিডিও',
      'মোশন গ্রাফিক্স',
      '২ডি অ্যানিমেশন',
      'ব্র্যান্ড বিজ্ঞাপন',
      'ভিজ্যুয়াল স্টোরিটেলিং',
    ],
    accentColor: '#A855F7',
    imageUrl: '/src/assets/images/service_videography_motion_1796813555091.jpg',
    displayOrder: 3,
  },
  {
    slug: 'full-stack-web-development',
    title: 'ফুল-স্ট্যাক ওয়েব ডেভেলপমেন্ট',
    tagline: 'কাস্টম ওয়েব প্ল্যাটফর্ম ও অপারেশনাল সিস্টেম',
    description:
      'বিজনেস ওয়েবসাইট, ই-কমার্স প্ল্যাটফর্ম, কাস্টম অ্যাডমিন ড্যাশবোর্ড এবং নিরাপদ API ইন্টিগ্রেশনের এন্ড-টু-এন্ড ইঞ্জিনিয়ারিং—দ্রুতগতি ও স্কেলযোগ্যতার নিশ্চয়তাসহ।',
    features: [
      'বিজনেস ওয়েবসাইট',
      'ই-কমার্স ওয়েবসাইট',
      'কাস্টম ওয়েব অ্যাপ্লিকেশন',
      'ফ্রন্টএন্ড ডেভেলপমেন্ট',
      'ব্যাকএন্ড ডেভেলপমেন্ট',
      'ডাটাবেজ ইন্টিগ্রেশন',
      'অ্যাডমিন ড্যাশবোর্ড ডেভেলপমেন্ট',
      'API ইন্টিগ্রেশন',
    ],
    accentColor: '#C084FC',
    imageUrl: '/src/assets/images/service_web_development_1796813525506.jpg',
    displayOrder: 4,
  },
];

const SEEDED_PORTFOLIO_BENGALI = [
  {
    id: 1,
    title: 'কাইনেটিক্স ট্রেজারি অ্যানালিটিক্স ওয়েব পোর্টাল',
    category: 'Web Development',
    thumbnail: '/src/assets/images/service_web_development_1796813525506.jpg',
    media: [
      '/src/assets/images/service_web_development_1796813525506.jpg',
      '/src/assets/images/hero_digital_services_1796813524383.jpg',
    ],
    description:
      'প্রতিষ্ঠানের জন্য রিয়েল-টাইম মাল্টি-কারেন্সি লিকুইডিটি ড্যাশবোর্ড এবং রোল-বেসড অ্যাপ্রুভাল ওয়ার্কফ্লো ওয়েব অ্যাপ্লিকেশন তৈরি করা হয়েছে, যা সাপ্তাহিক রিপোর্টিং সময় ৬৮% কমিয়েছে।',
    completionDate: '2026-09-18',
    tools: ['TypeScript', 'React', 'PostgreSQL', 'Tailwind CSS'],
    liveUrl: 'https://rsadigitalstudio.com/work/kinetix',
    isPublished: 1,
    isFeatured: 1,
  },
  {
    id: 2,
    title: 'ইটারনা আর্কিটেকচারাল ব্র্যান্ড সিস্টেম',
    category: 'Branding',
    thumbnail: '/src/assets/images/service_graphic_design_1796813554398.jpg',
    media: ['/src/assets/images/service_graphic_design_1796813554398.jpg'],
    description:
      'একটি আন্তর্জাতিক আর্কিটেকচার ফার্মের জন্য সম্পূর্ণ ব্র্যান্ড আর্কিটেকচার, জ্যামিতিক মনোগ্রাম লোগো, ম্যাট ফয়েল প্রিন্ট প্যাকেজিং এবং ডিজিটাল ব্র্যান্ড গাইডলাইন নির্মাণ।',
    completionDate: '2026-08-05',
    tools: ['Illustrator', 'InDesign', 'Figma'],
    liveUrl: 'https://rsadigitalstudio.com/work/aeterna',
    isPublished: 1,
    isFeatured: 1,
  },
  {
    id: 3,
    title: 'ভ্যানগার্ড রিফ্র্যাক্টিভ মোশন শোরিল',
    category: 'Motion Graphics',
    thumbnail: '/src/assets/images/service_videography_motion_1796813555091.jpg',
    media: ['/src/assets/images/service_videography_motion_1796813555091.jpg'],
    description:
      'ক্রস-প্ল্যাটফর্ম ব্র্যান্ড পরিচিতি বাড়াতে তৈরি ২ডি/৩ডি প্রোডাক্ট লঞ্চ বাম্পার, কাইনেটিক টাইপোগ্রাফি ওপেনার এবং প্রিমিয়াম সোশ্যাল মোশন কিট।',
    completionDate: '2026-10-12',
    tools: ['After Effects', 'Premiere Pro', 'Blender'],
    liveUrl: 'https://rsadigitalstudio.com/work/vanguard-motion',
    isPublished: 1,
    isFeatured: 1,
  },
  {
    id: 4,
    title: 'অরা ওয়্যারেবল গ্লোবাল লঞ্চ ক্যাম্পেইন',
    category: 'Digital Marketing',
    thumbnail: '/src/assets/images/service_digital_marketing_clean_1796813583193.jpg',
    media: ['/src/assets/images/service_digital_marketing_clean_1796813583193.jpg'],
    description:
      'ফুল-ফানেল মেটা ও ইনস্টাগ্রাম বিজ্ঞাপন ক্যাম্পেইন, অডিয়েন্স টেস্টিং ম্যাট্রিক্স এবং হাই-কনভার্টিং ল্যান্ডিং পেজ আর্কিটেকচার—যা লঞ্চ মার্কেটে ৩.৪x ROAS এনে দিয়েছে।',
    completionDate: '2026-11-02',
    tools: ['Meta Ads Manager', 'GA4', 'Figma'],
    liveUrl: 'https://rsadigitalstudio.com/work/aura-campaign',
    isPublished: 1,
    isFeatured: 1,
  },
  {
    id: 5,
    title: 'মনোলিথ স্টুডিও গ্রাফিক্স ও প্রিন্ট প্যাকেজিং স্যুট',
    category: 'Graphics Design',
    thumbnail: '/src/assets/images/service_poster_packaging_1796813600939.jpg',
    media: ['/src/assets/images/service_poster_packaging_1796813600939.jpg'],
    description:
      'ফ্ল্যাগশিপ শোরুম উদ্বোধনের জন্য তৈরি উচ্চমানের প্রিন্ট ক্যাম্পেইন ক্রিয়েটিভ, ইভেন্ট পোস্টার, সোশ্যাল মিডিয়া ব্যানার এবং ব্র্যান্ড প্যাকেজিং ডিজাইন।',
    completionDate: '2026-07-22',
    tools: ['Photoshop', 'Illustrator', 'Figma'],
    liveUrl: '',
    isPublished: 1,
    isFeatured: 0,
  },
  {
    id: 6,
    title: 'হরাইজন প্রোডাক্ট ফিল্ম ও সোশ্যাল রিলস প্যাকেজ',
    category: 'Video Editing',
    thumbnail: '/src/assets/images/service_video_shoot_reels_1796813601787.jpg',
    media: ['/src/assets/images/service_video_shoot_reels_1796813601787.jpg'],
    description:
      'ক্লিন কালার গ্রেডিং, সাউন্ড ডিজাইন এবং আকর্ষণীয় হুকসহ ১৪টি ভার্টিক্যাল রিলস ও কমার্শিয়াল ব্র্যান্ড ভিডিও এডিটিং প্যাকেজ।',
    completionDate: '2026-06-14',
    tools: ['Premiere Pro', 'DaVinci Resolve', 'After Effects'],
    liveUrl: '',
    isPublished: 1,
    isFeatured: 0,
  },
];

function seedInitialData(): void {
  const settingsCount = (
    sqlite.prepare('SELECT COUNT(*) as cnt FROM website_settings').get() as { cnt: number }
  ).cnt;

  if (settingsCount === 0) {
    sqlite
      .prepare('INSERT INTO website_settings (key, value_json) VALUES (?, ?)')
      .run('site', JSON.stringify(DEFAULT_WEBSITE_SETTINGS));
  }

  const teamCount = (
    sqlite.prepare('SELECT COUNT(*) as cnt FROM team_members').get() as { cnt: number }
  ).cnt;

  if (teamCount === 0) {
    const insertMember = sqlite.prepare(`
      INSERT INTO team_members (name, designation, bio, profile_image, skills_json, social_links_json, display_order, is_active)
      VALUES (?, ?, ?, ?, ?, ?, ?, 1)
    `);

    for (const m of SEEDED_TEAM_BENGALI) {
      insertMember.run(
        m.name,
        m.designation,
        m.bio,
        '',
        JSON.stringify(m.skills),
        JSON.stringify(m.socialLinks),
        m.order
      );
    }

    // Seed default 4-member distribution: 40 / 30 / 20 / 10
    const members = sqlite
      .prepare('SELECT id FROM team_members ORDER BY display_order ASC')
      .all() as Array<{ id: number }>;
    const defaults = [40, 30, 20, 10];
    const insertRule = sqlite.prepare(
      'INSERT INTO default_distribution_rules (member_id, percentage) VALUES (?, ?)'
    );
    members.forEach((m, idx) => {
      insertRule.run(m.id, defaults[idx] ?? 0);
    });
  }

  const servicesCount = (
    sqlite.prepare('SELECT COUNT(*) as cnt FROM services').get() as { cnt: number }
  ).cnt;

  if (servicesCount === 0) {
    const insertService = sqlite.prepare(`
      INSERT INTO services (slug, title, tagline, description, features_json, accent_color, image_url, display_order)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const s of SEEDED_SERVICES_BENGALI) {
      insertService.run(
        s.slug,
        s.title,
        s.tagline,
        s.description,
        JSON.stringify(s.features),
        s.accentColor,
        s.imageUrl,
        s.displayOrder
      );
    }
  }

  const portfolioCount = (
    sqlite.prepare('SELECT COUNT(*) as cnt FROM portfolio_projects').get() as { cnt: number }
  ).cnt;

  if (portfolioCount === 0) {
    const insertProj = sqlite.prepare(`
      INSERT INTO portfolio_projects (title, category, thumbnail, media_json, video_url, description, completion_date, tools_json, live_url, is_published, is_featured)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const p of SEEDED_PORTFOLIO_BENGALI) {
      insertProj.run(
        p.title,
        p.category,
        p.thumbnail,
        JSON.stringify(p.media),
        '',
        p.description,
        p.completionDate,
        JSON.stringify(p.tools),
        p.liveUrl,
        p.isPublished,
        p.isFeatured
      );
    }
  }

  // Seed realistic agency operational data for immediate admin usability (only once)
  const clientCount = (
    sqlite.prepare('SELECT COUNT(*) as cnt FROM clients').get() as { cnt: number }
  ).cnt;

  if (clientCount === 0) {
    const insertClient = sqlite.prepare(`
      INSERT INTO clients (name, email, phone, whatsapp, company_name, notes)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    const c1 = Number(
      insertClient.run(
        'Tanvir Ahmed',
        'tanvir@northstarcommerce.com',
        '+8801711223344',
        '+8801711223344',
        'Northstar Commerce Ltd.',
        'Retainer partner for web engineering and campaign growth.'
      ).lastInsertRowid
    );
    const c2 = Number(
      insertClient.run(
        'Farhana Chowdhury',
        'farhana@aeterna-arch.com',
        '+8801811998877',
        '+8801811998877',
        'Aeterna Architects',
        'Brand identity & commercial showreel client.'
      ).lastInsertRowid
    );
    const c3 = Number(
      insertClient.run(
        'Mehedi Hasan',
        'mehedi@vervefoods.co',
        '+8801911445566',
        '+8801911445566',
        'Verve Artisan Foods',
        'Social media marketing and product reel retainer.'
      ).lastInsertRowid
    );

    const insertOrder = sqlite.prepare(`
      INSERT INTO orders (order_number, client_id, service_category, project_name, project_description, order_date, delivery_date, agreed_amount, assigned_members_json, status, internal_notes)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const o1 = Number(
      insertOrder.run(
        'RSA-2026-001',
        c1,
        'Full-Stack Web Development',
        'Northstar B2B Order Portal',
        'Custom wholesale commerce portal with dealer pricing and inventory analytics.',
        '2026-10-05',
        '2026-11-28',
        120000,
        JSON.stringify([1, 2, 4]),
        'Completed',
        'Delivered ahead of milestone; client approved final UAT.'
      ).lastInsertRowid
    );
    const o2 = Number(
      insertOrder.run(
        'RSA-2026-002',
        c2,
        'Graphics Design',
        'Aeterna Identity & Monograph',
        'Complete visual identity, foil packaging, and studio portfolio website.',
        '2026-11-02',
        '2026-12-20',
        50000,
        JSON.stringify([1, 3]),
        'In Progress',
        'Prompt benchmark verification order: 50,000 paid minus 10,000 expenses = 40,000 net profit.'
      ).lastInsertRowid
    );
    const o3 = Number(
      insertOrder.run(
        'RSA-2026-003',
        c3,
        'Digital Marketing',
        'Verve Q4 Launch Campaign',
        'Meta advertising funnel, 12 promotional reels, and landing creative kit.',
        '2026-11-18',
        '2026-12-30',
        75000,
        JSON.stringify([1, 3, 4]),
        'In Progress',
        'Partial advance collected; remaining balance due upon Q4 wrap-up.'
      ).lastInsertRowid
    );

    // Income transactions (Paid vs Pending)
    const insertIncome = sqlite.prepare(`
      INSERT INTO income_transactions (transaction_code, order_id, client_id, amount, payment_method, transaction_date, payment_status, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insertIncome.run('TXN-2026-101', o1, c1, 70000, 'Bank Transfer', '2026-10-06', 'Paid', 'Initial 58% milestone deposit');
    insertIncome.run('TXN-2026-102', o1, c1, 50000, 'Bank Transfer', '2026-11-29', 'Paid', 'Final deployment settlement');
    insertIncome.run('TXN-2026-103', o2, c2, 50000, 'Online Payment', '2026-11-04', 'Paid', 'Full project payment collected');
    insertIncome.run('TXN-2026-104', o3, c3, 40000, 'Bank Transfer', '2026-11-20', 'Paid', 'First tranche advance');
    insertIncome.run('TXN-2026-105', o3, c3, 35000, 'Bank Transfer', '2026-12-15', 'Pending', 'Final invoice awaiting clearance (not counted in received income)');

    // Expenses (including order-linked and studio overhead)
    const insertExpense = sqlite.prepare(`
      INSERT INTO expenses (expense_code, title, category, amount, expense_date, payment_method, order_id, description)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insertExpense.run('EXP-2026-201', 'Cloud Hosting & Staging Servers', 'Domain & Hosting', 8000, '2026-10-15', 'Online Payment', o1, 'Dedicated staging & production deployment nodes');
    insertExpense.run('EXP-2026-202', 'API Gateway & License', 'Software & Subscriptions', 4000, '2026-10-20', 'Online Payment', o1, 'Third-party inventory sync SDK');
    insertExpense.run('EXP-2026-203', 'Aeterna Domain & Staging Hosting', 'Domain & Hosting', 3000, '2026-11-06', 'Online Payment', o2, 'Staging domain and CDN setup');
    insertExpense.run('EXP-2026-204', 'Aeterna Launch Promotion', 'Marketing Expenses', 2000, '2026-11-10', 'Online Payment', o2, 'Promotional showcase boost');
    insertExpense.run('EXP-2026-205', 'Foil Print Proofing & Stock', 'Project-related Expenses', 5000, '2026-11-12', 'Cash', o2, 'Physical packaging proofing samples');
    insertExpense.run('EXP-2026-206', 'Verve Meta Ad Spend Tranche 1', 'Advertising Expenses', 12000, '2026-11-25', 'Online Payment', o3, 'Initial paid social media testing budget');
    insertExpense.run('EXP-2026-207', 'Creative Cloud & Figma Studio Licenses', 'Software & Subscriptions', 6500, '2026-11-01', 'Online Payment', null, 'Monthly studio-wide design and editing suite');
    insertExpense.run('EXP-2026-208', 'Studio Fiber Internet & Power', 'Internet & Utilities', 4500, '2026-12-01', 'Bank Transfer', null, 'Monthly studio connectivity and backup utilities');

    // Project distribution rules: o1 default (40/30/20/10), o2 default (40/30/20/10), o3 custom (50/20/20/10)
    const insertProjDist = sqlite.prepare(`
      INSERT INTO project_distribution_rules (order_id, mode, shares_json, needs_review)
      VALUES (?, ?, ?, 0)
    `);
    insertProjDist.run(
      o1,
      'default',
      JSON.stringify([
        { memberId: 1, percentage: 40 },
        { memberId: 2, percentage: 30 },
        { memberId: 3, percentage: 20 },
        { memberId: 4, percentage: 10 },
      ])
    );
    insertProjDist.run(
      o2,
      'default',
      JSON.stringify([
        { memberId: 1, percentage: 40 },
        { memberId: 2, percentage: 30 },
        { memberId: 3, percentage: 20 },
        { memberId: 4, percentage: 10 },
      ])
    );
    insertProjDist.run(
      o3,
      'custom',
      JSON.stringify([
        { memberId: 1, percentage: 50 },
        { memberId: 2, percentage: 20 },
        { memberId: 3, percentage: 20 },
        { memberId: 4, percentage: 10 },
      ])
    );

    recalculateOrderDistribution(o1, false);
    recalculateOrderDistribution(o2, false);
    recalculateOrderDistribution(o3, false);

    // Seed one payout record
    sqlite
      .prepare(`
        INSERT INTO team_payouts (payout_code, member_id, order_id, amount, payment_method, payout_date, notes)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `)
      .run('PAY-2026-001', 1, o1, 30000, 'Bank Transfer', '2026-12-01', 'Partial payout from Northstar B2B Order Portal net profit');

    // Seed tasks
    const insertTask = sqlite.prepare(`
      INSERT INTO tasks (order_id, title, description, assigned_member_id, deadline, priority, status, internal_notes)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insertTask.run(o2, 'Finalize Packaging Die-Lines', 'Prepare CMYK print-ready foil stamping vector sheets.', 1, '2026-12-14', 'High', 'In Progress', 'Client requested matte silver foil swatch.');
    insertTask.run(o2, 'Export Motion Brand Stinger', 'Render 4K ProRes and web-optimized MP4 loops.', 3, '2026-12-16', 'Medium', 'To Do', 'Align frame pacing to 60fps.');
    insertTask.run(o3, 'Optimize Retargeting Ad Set', 'Review CTR after 7 days and shift spend to top 2 reels.', 4, '2026-12-12', 'Urgent', 'Review', 'Reel #2 performing at 3.8% CTR.');

    // Seed sample inquiry & requested meeting
    const inq1 = Number(
      sqlite
        .prepare(`
          INSERT INTO client_inquiries (inquiry_code, full_name, email, whatsapp, company_name, required_service, project_description, preferred_date, preferred_time, contact_method, additional_notes, status)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `)
        .run(
          'INQ-2026-001',
          'Zarif Karim',
          'zarif@solarisenergy.bd',
          '+8801755667788',
          'Solaris Clean Energy',
          'Full-Stack Web Development',
          'Looking for a modern corporate platform with dealer inquiry routing and product showcase.',
          '2026-12-15',
          '15:00',
          'Google Meet',
          'Prefer afternoon Dhaka time.',
          'New'
        ).lastInsertRowid
    );

    sqlite
      .prepare(`
        INSERT INTO meetings (inquiry_id, client_name, client_email, requested_date, requested_time, status, notes)
        VALUES (?, ?, ?, ?, ?, 'Requested', ?)
      `)
      .run(
        inq1,
        'Zarif Karim',
        'zarif@solarisenergy.bd',
        '2026-12-15',
        '15:00',
        'Awaiting admin confirmation and Google Meet link.'
      );
  }
}

function migrateExistingToBengaliPurple(): void {
  const migrationKey = 'migration_bn_purple_v2';
  const alreadyMigrated = sqlite
    .prepare('SELECT value_json FROM website_settings WHERE key = ?')
    .get(migrationKey) as { value_json: string } | undefined;

  if (alreadyMigrated) {
    return;
  }

  sqlite.exec('BEGIN');
  try {
    const existingSite = sqlite
      .prepare("SELECT value_json FROM website_settings WHERE key = 'site'")
      .get() as { value_json: string } | undefined;

    if (existingSite) {
      let current: Partial<WebsiteSettings> = {};
      try {
        current = JSON.parse(existingSite.value_json);
      } catch {
        current = {};
      }
      const nextSite: WebsiteSettings = {
        ...DEFAULT_WEBSITE_SETTINGS,
        contactEmail: current.contactEmail || DEFAULT_WEBSITE_SETTINGS.contactEmail,
        whatsappNumber: current.whatsappNumber || DEFAULT_WEBSITE_SETTINGS.whatsappNumber,
        messengerUrl: current.messengerUrl || DEFAULT_WEBSITE_SETTINGS.messengerUrl,
        socialLinks: current.socialLinks || DEFAULT_WEBSITE_SETTINGS.socialLinks,
        currencySymbol: current.currencySymbol || DEFAULT_WEBSITE_SETTINGS.currencySymbol,
        logoImageUrl: current.logoImageUrl || '',
        aboutImageUrl: current.aboutImageUrl || DEFAULT_WEBSITE_SETTINGS.aboutImageUrl,
        heroImageUrl: DEFAULT_WEBSITE_SETTINGS.heroImageUrl,
      };
      sqlite
        .prepare("UPDATE website_settings SET value_json = ?, updated_at = datetime('now') WHERE key = 'site'")
        .run(JSON.stringify(nextSite));
    } else {
      sqlite
        .prepare('INSERT INTO website_settings (key, value_json) VALUES (?, ?)')
        .run('site', JSON.stringify(DEFAULT_WEBSITE_SETTINGS));
    }

    const updateServiceStmt = sqlite.prepare(`
      UPDATE services
      SET title = ?, tagline = ?, description = ?, features_json = ?, accent_color = ?, image_url = ?
      WHERE slug = ?
    `);
    for (const s of SEEDED_SERVICES_BENGALI) {
      updateServiceStmt.run(
        s.title,
        s.tagline,
        s.description,
        JSON.stringify(s.features),
        s.accentColor,
        s.imageUrl,
        s.slug
      );
    }

    const updatePortfolioStmt = sqlite.prepare(`
      UPDATE portfolio_projects
      SET title = ?, category = ?, thumbnail = ?, media_json = ?, description = ?, tools_json = ?
      WHERE id = ?
    `);
    for (const p of SEEDED_PORTFOLIO_BENGALI) {
      updatePortfolioStmt.run(
        p.title,
        p.category,
        p.thumbnail,
        JSON.stringify(p.media),
        p.description,
        JSON.stringify(p.tools),
        p.id
      );
    }

    const updateMemberStmt = sqlite.prepare(`
      UPDATE team_members
      SET name = ?, designation = ?, bio = ?, skills_json = ?
      WHERE display_order = ?
    `);
    for (const m of SEEDED_TEAM_BENGALI) {
      updateMemberStmt.run(m.name, m.designation, m.bio, JSON.stringify(m.skills), m.order);
    }

    sqlite
      .prepare('INSERT INTO website_settings (key, value_json) VALUES (?, ?)')
      .run(migrationKey, JSON.stringify({ migratedAt: new Date().toISOString() }));

    sqlite.exec('COMMIT');
  } catch (err) {
    sqlite.exec('ROLLBACK');
    console.error('Migration to Bengali/Purple failed:', err);
  }
}

function migrateDigitalServiceVisualsV2(): void {
  const migrationKey = 'migration_digital_service_visuals_v2';
  const alreadyMigrated = sqlite
    .prepare('SELECT key FROM website_settings WHERE key = ?')
    .get(migrationKey);
  if (alreadyMigrated) return;

  sqlite.exec('BEGIN');
  try {
    const existingSite = sqlite
      .prepare("SELECT value_json FROM website_settings WHERE key = 'site'")
      .get() as { value_json: string } | undefined;

    if (existingSite) {
      let current: Partial<WebsiteSettings> = {};
      try {
        current = JSON.parse(existingSite.value_json);
      } catch {
        current = {};
      }
      const nextSite: WebsiteSettings = {
        ...DEFAULT_WEBSITE_SETTINGS,
        ...current,
        heroImageUrl:
          !current.heroImageUrl || current.heroImageUrl.includes('hero_agency_showcase_1796799')
            ? DEFAULT_WEBSITE_SETTINGS.heroImageUrl
            : current.heroImageUrl,
        aboutImageUrl:
          !current.aboutImageUrl || current.aboutImageUrl.includes('about_studio_workspace_1796799')
            ? DEFAULT_WEBSITE_SETTINGS.aboutImageUrl
            : current.aboutImageUrl,
      };
      sqlite
        .prepare("UPDATE website_settings SET value_json = ?, updated_at = datetime('now') WHERE key = 'site'")
        .run(JSON.stringify(nextSite));
    }

    const updateServiceImg = sqlite.prepare('UPDATE services SET image_url = ? WHERE slug = ?');
    for (const s of SEEDED_SERVICES_BENGALI) {
      updateServiceImg.run(s.imageUrl, s.slug);
    }

    const updatePortfolioImg = sqlite.prepare(`
      UPDATE portfolio_projects
      SET thumbnail = ?, media_json = ?
      WHERE id = ? AND thumbnail LIKE '%1796799%'
    `);
    for (const p of SEEDED_PORTFOLIO_BENGALI) {
      updatePortfolioImg.run(p.thumbnail, JSON.stringify(p.media), p.id);
    }

    sqlite
      .prepare('INSERT INTO website_settings (key, value_json) VALUES (?, ?)')
      .run(migrationKey, JSON.stringify({ migratedAt: new Date().toISOString() }));

    sqlite.exec('COMMIT');
  } catch (err) {
    sqlite.exec('ROLLBACK');
    console.error('Migration of digital service visuals failed:', err);
  }
}

export function getDefaultDistributionShares(): DistributionShare[] {
  const rows = sqlite
    .prepare(`
      SELECT r.member_id as memberId, m.name as memberName, r.percentage as percentage
      FROM default_distribution_rules r
      JOIN team_members m ON m.id = r.member_id
      ORDER BY m.display_order ASC
    `)
    .all() as Array<{ memberId: number; memberName: string; percentage: number }>;
  return rows;
}

/**
 * Recomputes team_earnings for a specific order using actual Paid income minus linked expenses.
 * Respects historical immutability: if an order's financial numbers changed on an already-calculated
 * distribution, it flags needs_review = 1 until explicitly recalculated/approved.
 */
export function recalculateOrderDistribution(
  orderId: number,
  flagReviewIfBasisChanged = true
): void {
  const order = sqlite
    .prepare('SELECT id, agreed_amount FROM orders WHERE id = ?')
    .get(orderId) as { id: number; agreed_amount: number } | undefined;
  if (!order) return;

  const incomeRows = sqlite
    .prepare('SELECT order_id as orderId, amount, payment_status as paymentStatus FROM income_transactions WHERE order_id = ?')
    .all(orderId) as Array<{ orderId: number; amount: number; paymentStatus: 'Paid' | 'Pending' | 'Failed' | 'Refunded' }>;

  const expenseRows = sqlite
    .prepare('SELECT order_id as orderId, amount FROM expenses WHERE order_id = ?')
    .all(orderId) as Array<{ orderId: number | null; amount: number }>;

  const receivedRevenue = getPaidIncomeForOrder(orderId, incomeRows);
  const applicableExpenses = getExpensesForOrder(orderId, expenseRows);

  let ruleRow = sqlite
    .prepare('SELECT id, mode, shares_json, needs_review FROM project_distribution_rules WHERE order_id = ?')
    .get(orderId) as
    | { id: number; mode: string; shares_json: string; needs_review: number }
    | undefined;

  let shares: DistributionShare[];
  if (!ruleRow) {
    shares = getDefaultDistributionShares();
    sqlite
      .prepare(`
        INSERT INTO project_distribution_rules (order_id, mode, shares_json, needs_review)
        VALUES (?, 'default', ?, 0)
      `)
      .run(orderId, JSON.stringify(shares.map((s) => ({ memberId: s.memberId, percentage: s.percentage }))));
  } else {
    shares = JSON.parse(ruleRow.shares_json || '[]') as DistributionShare[];
    if (shares.length === 0) {
      shares = getDefaultDistributionShares();
    }
  }

  const existingEarnings = sqlite
    .prepare('SELECT net_profit_basis FROM team_earnings WHERE order_id = ? LIMIT 1')
    .get(orderId) as { net_profit_basis: number } | undefined;

  const calc = calculateProjectDistribution({
    orderId,
    agreedAmount: Number(order.agreed_amount || 0),
    receivedRevenue,
    applicableExpenses,
    shares,
  });

  const basisChanged =
    flagReviewIfBasisChanged &&
    existingEarnings !== undefined &&
    hasOrderFinancialBasisChanged(existingEarnings.net_profit_basis, calc.netProfit);

  if (basisChanged) {
    sqlite
      .prepare("UPDATE project_distribution_rules SET needs_review = 1, updated_at = datetime('now') WHERE order_id = ?")
      .run(orderId);
  }

  const upsertEarning = sqlite.prepare(`
    INSERT INTO team_earnings (order_id, member_id, percentage, earned_amount, net_profit_basis, status, calculated_at)
    VALUES (?, ?, ?, ?, ?, ?, datetime('now'))
    ON CONFLICT(order_id, member_id) DO UPDATE SET
      percentage = excluded.percentage,
      earned_amount = excluded.earned_amount,
      net_profit_basis = excluded.net_profit_basis,
      status = excluded.status,
      calculated_at = datetime('now')
  `);

  for (const alloc of calc.memberAllocations) {
    upsertEarning.run(
      orderId,
      alloc.memberId,
      alloc.percentage,
      alloc.earnedAmount,
      calc.netProfit,
      calc.status
    );
  }
}

export function writeAuditLog(params: {
  actorUserId: number | null;
  actorEmail: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId: string | number;
  details?: Record<string, unknown>;
}): void {
  sqlite
    .prepare(`
      INSERT INTO audit_logs (actor_user_id, actor_email, actor_role, action, entity_type, entity_id, details_json)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `)
    .run(
      params.actorUserId,
      params.actorEmail,
      params.actorRole,
      params.action,
      params.entityType,
      String(params.entityId),
      JSON.stringify(params.details ?? {})
    );
}
