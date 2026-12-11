export type UserRole =
  | 'Super Admin'
  | 'Admin / Manager'
  | 'Finance Manager'
  | 'Team Member';

export type OrderStatus =
  | 'New'
  | 'Pending'
  | 'In Progress'
  | 'Under Review'
  | 'Completed'
  | 'Cancelled';

export type InquiryStatus =
  | 'New'
  | 'Contacted'
  | 'Meeting Scheduled'
  | 'Negotiation'
  | 'Converted to Order'
  | 'Rejected';

export type MeetingStatus =
  | 'Requested'
  | 'Suggested Alternative'
  | 'Confirmed'
  | 'Completed'
  | 'Cancelled';

export type PaymentMethod = 'Bank Transfer' | 'Cash' | 'Online Payment' | 'Other';
export type PaymentStatus = 'Paid' | 'Pending' | 'Failed' | 'Refunded';

export type ExpenseCategory =
  | 'Marketing Expenses'
  | 'Advertising Expenses'
  | 'Software & Subscriptions'
  | 'Domain & Hosting'
  | 'Equipment'
  | 'Internet & Utilities'
  | 'Office Expenses'
  | 'Project-related Expenses'
  | 'Transportation'
  | 'Other Expenses';

export type TaskStatus = 'To Do' | 'In Progress' | 'Review' | 'Completed';
export type TaskPriority = 'Low' | 'Medium' | 'High' | 'Urgent';

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  phone?: string;
  role: UserRole;
  teamMemberId: number | null;
  isActive: boolean;
  createdAt: string;
}

export interface TeamMember {
  id: number;
  name: string;
  designation: string;
  bio: string;
  email?: string;
  phone?: string;
  whatsapp?: string;
  department?: string;
  joiningDate?: string;
  notes?: string;
  profileImage: string;
  skills: string[];
  socialLinks: {
    linkedin?: string;
    behance?: string;
    github?: string;
    dribbble?: string;
    website?: string;
  };
  displayOrder: number;
  isActive: boolean;
}

export interface ServiceItem {
  id: number;
  slug: string;
  title: string;
  tagline: string;
  description: string;
  features: string[];
  accentColor: string;
  imageUrl: string;
  displayOrder: number;
}

export interface PortfolioProject {
  id: number;
  title: string;
  category:
    | 'Digital Marketing'
    | 'Graphics Design'
    | 'Video Editing'
    | 'Motion Graphics'
    | 'Web Development'
    | 'Branding';
  thumbnail: string;
  media: string[];
  videoUrl: string;
  description: string;
  completionDate: string;
  tools: string[];
  liveUrl: string;
  isPublished: boolean;
  isFeatured: boolean;
  createdAt: string;
}

export interface Testimonial {
  id: number;
  clientName: string;
  clientEmail?: string;
  clientPhone?: string;
  company: string;
  role: string;
  feedback: string;
  projectCategory: string;
  profileImage: string;
  isApproved: boolean;
  createdAt: string;
}

export interface WebsiteSettings {
  brandName: string;
  tagline: string;
  logoText: string;
  logoImageUrl: string;
  heroHeadline: string;
  heroDescription: string;
  heroImageUrl: string;
  aboutIntro: string;
  aboutMission: string;
  aboutVision: string;
  aboutValues: string[];
  aboutPhilosophy: string;
  aboutImageUrl: string;
  contactEmail: string;
  whatsappNumber: string;
  messengerUrl: string;
  locationText: string;
  socialLinks: {
    facebook?: string;
    instagram?: string;
    linkedin?: string;
    youtube?: string;
    behance?: string;
  };
  footerDescription: string;
  copyrightText: string;
  currencySymbol: string;
}

export interface ClientRecord {
  id: number;
  name: string;
  email: string;
  phone: string;
  whatsapp: string;
  companyName: string;
  notes: string;
  createdAt: string;
  // Computed fields on API read
  orderCount?: number;
  totalProjectValue?: number;
  totalReceivedPayments?: number;
  outstandingBalance?: number;
}

export interface ClientInquiry {
  id: number;
  inquiryCode: string;
  fullName: string;
  email: string;
  whatsapp: string;
  companyName: string;
  requiredService: string;
  projectDescription: string;
  preferredDate: string;
  preferredTime: string;
  contactMethod: 'WhatsApp' | 'Email' | 'Google Meet' | 'Facebook Messenger';
  additionalNotes: string;
  status: InquiryStatus;
  createdAt: string;
}

export interface MeetingRecord {
  id: number;
  inquiryId: number | null;
  clientName: string;
  clientEmail: string;
  requestedDate: string;
  requestedTime: string;
  confirmedDate: string;
  confirmedTime: string;
  suggestedDate: string;
  suggestedTime: string;
  meetLink: string;
  status: MeetingStatus;
  notes: string;
  createdAt: string;
}

export interface OrderRecord {
  id: number;
  orderNumber: string;
  clientId: number;
  clientName?: string;
  clientEmail?: string;
  clientCompany?: string;
  inquiryId: number | null;
  serviceCategory: string;
  projectName: string;
  projectDescription: string;
  orderDate: string;
  deliveryDate: string;
  agreedAmount: number;
  assignedMemberIds: number[];
  status: OrderStatus;
  internalNotes: string;
  createdAt: string;
  updatedAt: string;
  // Computed
  amountReceived?: number;
  remainingBalance?: number;
  applicableExpenses?: number;
}

export interface TaskRecord {
  id: number;
  orderId: number;
  orderNumber?: string;
  projectName?: string;
  title: string;
  description: string;
  assignedMemberId: number | null;
  assignedMemberName?: string;
  deadline: string;
  priority: TaskPriority;
  status: TaskStatus;
  internalNotes: string;
  attachments: Array<{ name: string; url: string; size?: string }>;
  createdAt: string;
}

export interface IncomeTransaction {
  id: number;
  transactionCode: string;
  orderId: number;
  orderNumber?: string;
  clientId: number;
  clientName?: string;
  amount: number;
  paymentMethod: PaymentMethod;
  transactionDate: string;
  paymentStatus: PaymentStatus;
  notes: string;
  createdAt: string;
}

export interface ExpenseRecord {
  id: number;
  expenseCode: string;
  title: string;
  category: ExpenseCategory;
  amount: number;
  expenseDate: string;
  paymentMethod: PaymentMethod;
  orderId: number | null;
  orderNumber?: string;
  description: string;
  receiptName: string;
  receiptDataUrl: string;
  createdAt: string;
}

export interface DistributionShare {
  memberId: number;
  memberName?: string;
  percentage: number;
}

export interface ProjectDistributionConfig {
  id: number;
  orderId: number;
  mode: 'default' | 'custom';
  shares: DistributionShare[];
  needsReview: boolean;
  finalizedAt: string | null;
  updatedAt: string;
}

export interface TeamEarningRecord {
  id: number;
  orderId: number;
  orderNumber?: string;
  projectName?: string;
  memberId: number;
  memberName?: string;
  percentage: number;
  earnedAmount: number;
  netProfitBasis: number;
  status: 'Provisional' | 'Finalized';
  calculatedAt: string;
}

export interface TeamPayoutRecord {
  id: number;
  payoutCode: string;
  memberId: number;
  memberName?: string;
  orderId: number | null;
  orderNumber?: string;
  amount: number;
  paymentMethod: PaymentMethod;
  payoutDate: string;
  notes: string;
  createdAt: string;
}

export interface AuditLogRecord {
  id: number;
  actorUserId: number | null;
  actorEmail: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId: string;
  details: Record<string, unknown>;
  createdAt: string;
}

export type VisitorType =
  | 'Website Visitor'
  | 'Callback Request'
  | 'Inquiry Lead'
  | 'Feedback Submitter'
  | 'Manual Entry';

export interface VisitorLogRecord {
  id: number;
  sessionKey: string;
  fullName: string;
  email: string;
  phone: string;
  companyName: string;
  visitorType: VisitorType | string;
  sourcePage: string;
  referrer: string;
  ipAddress: string;
  deviceType: string;
  browserInfo: string;
  userAgent: string;
  visitCount: number;
  notes: string;
  firstVisitedAt: string;
  lastVisitedAt: string;
}

export interface EmployeeVisitLogRecord {
  id: number;
  userId: number | null;
  teamMemberId: number | null;
  employeeName: string;
  email: string;
  phone: string;
  role: string;
  visitSource: string;
  visitedSection: string;
  ipAddress: string;
  deviceInfo: string;
  notes: string;
  visitedAt: string;
}

export interface MediaAssetRecord {
  id: number;
  fileName: string;
  originalName: string;
  mediaKind: 'image' | 'video' | string;
  mimeType: string;
  fileSize: number;
  url: string;
  uploadedByUserId: number | null;
  uploadedByEmail: string;
  createdAt: string;
}
