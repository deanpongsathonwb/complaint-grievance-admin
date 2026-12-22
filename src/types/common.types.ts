export type UserRole = 'complaint_officer' | 'assigned_officer' | 'admin';

export type UserStatus = 'active' | 'inactive' | 'suspended';

export type ComplaintStatus =
  | 'pending_intake'
  | 'accepted'
  | 'investigating'
  | 'awaiting_info'
  | 'in_progress'
  | 'proposed_closure'
  | 'completed'
  | 'rejected'
  | 'closed';

export type ComplaintPriority = 'low' | 'medium' | 'high' | 'urgent';

export type ContactChannel = 'phone' | 'email' | 'sms' | 'line';

export interface AttachmentItem {
  id: string;
  name: string;
  sizeBytes: number;
  mimeType: string;
  url: string;
  uploadedAt: string;
  uploadedBy?: string;
}

export interface UserRecord {
  id: string;
  username: string;
  email: string;
  password: string;
  mustChangePassword: boolean;
  isPrimaryAccount?: boolean;
  fullName: string;
  phone: string;
  role: UserRole;
  departmentId: string | null;
  position: string;
  status: UserStatus;
  avatarId: string;
  createdAt: string;
  updatedAt: string;
  lastLoginAt: string | null;
}

export interface DepartmentRecord {
  id: string;
  code: string;
  name: string;
  description: string;
  phone: string;
  email: string;
  headName: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CategoryRecord {
  id: string;
  typeCode: string;
  typeName: string;
  name: string;
  description: string;
  defaultDepartmentId: string;
  slaDays: number;
  iconKey: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ComplaintRecord {
  id: string;
  trackingNumber: string;
  title: string;
  description: string;
  typeCode: string;
  categoryId: string;
  priority: ComplaintPriority;
  status: ComplaintStatus;
  isAnonymous: boolean;
  reporterName: string;
  reporterPhone: string;
  reporterEmail: string;
  reporterAddress: string;
  preferredContact: ContactChannel;
  incidentDate: string;
  incidentLocation: string;
  province: string;
  district: string;
  subdistrict: string;
  departmentId: string | null;
  assignedOfficerId: string | null;
  intakeOfficerId: string | null;
  dueDate: string | null;
  attachments: AttachmentItem[];
  internalNotes: string;
  resolutionSummary: string;
  rejectionOrCloseReason: string;
  isPublicResolution: boolean;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
}

export interface ComplaintHistoryRecord {
  id: string;
  complaintId: string;
  actionType: 'status_change' | 'assignment' | 'progress_update' | 'info_request' | 'closure';
  fromStatus: ComplaintStatus | null;
  toStatus: ComplaintStatus | null;
  actorId: string | null;
  actorName: string;
  departmentId: string | null;
  assignedToId: string | null;
  detail: string;
  stepCompleted: string;
  inspectionResult: string;
  obstacles: string;
  nextStep: string;
  nextScheduleDate: string | null;
  attachments: AttachmentItem[];
  isVisibleToCitizen: boolean;
  createdAt: string;
}

export interface SatisfactionRatingRecord {
  id: string;
  complaintId: string;
  trackingNumber: string;
  serviceScore: number;
  speedScore: number;
  communicationScore: number;
  resolutionScore: number;
  comment: string;
  createdAt: string;
}

export interface NotificationRecord {
  id: string;
  recipientType: 'officer' | 'citizen';
  recipientUserId: string | null;
  complaintId: string;
  trackingNumber: string;
  channel: 'system' | 'email' | 'sms';
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export interface AuditLogRecord {
  id: string;
  actorId: string;
  actorName: string;
  actorRole: UserRole;
  action: string;
  targetType: 'complaint' | 'user' | 'department' | 'category' | 'settings' | 'auth' | 'news' | 'faq';
  targetId: string;
  summary: string;
  createdAt: string;
}

export interface NewsRecord {
  id: string;
  title: string;
  summary: string;
  content: string;
  category: string;
  imageId: string;
  publishedAt: string;
  isPublished: boolean;
  authorId: string;
}

export interface FaqRecord {
  id: string;
  question: string;
  answer: string;
  order: number;
  isActive: boolean;
}

export interface SystemSettings {
  systemOwner: string;
  organizationShortName: string;
  organizationAddress: string;
  contactPhone: string;
  contactHotline: string;
  contactEmail: string;
  officeHours: string;
  slaDefaultDays: number;
  allowAnonymous: boolean;
  maxAttachments: number;
  maxFileSizeMb: number;
  allowedFileTypes: string[];
  enableEmailNotification: boolean;
  enableSmsNotification: boolean;
  enableLineNotification?: boolean;
  privacyPolicyText: string;
  submissionGuidelines: string;
}

export interface ImageSeedCatalog {
  banners: Array<{ id: string; url: string; alt: string }>;
  news: Array<{ id: string; url: string; alt: string }>;
  avatars: Array<{ id: string; url: string; alt: string }>;
  evidence: Array<{ id: string; url: string; alt: string }>;
}
