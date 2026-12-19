export type UserRole =
  | "member"
  | "mentor"
  | "recruiter"
  | "org_admin"
  | "moderator"
  | "admin";

export type ProfileVisibility = "public" | "network" | "private";

export interface UserSummaryDTO {
  userId: string;
  firstName: string;
  lastName: string;
  username?: string;
  profilePhoto: string;
}

export interface UserProfile extends UserSummaryDTO {
  email?: string;
  role: UserRole;
  headline?: string;
  bio?: string;
  skills?: string[];
  graduationYear?: number | null;
  degree?: string;
  company?: string;
  location?: string;
  visibility?: ProfileVisibility;
  profileCompleteness?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface AuthenticatedUser extends UserSummaryDTO {
  role: UserRole;
  email?: string;
}

export type ConnectionStatus =
  | "none"
  | "pending_sent"
  | "pending_received"
  | "accepted"
  | "rejected";

export interface DirectoryMemberDTO {
  userId: string;
  firstName: string;
  lastName: string;
  username?: string;
  profilePhoto: string;
  headline?: string;
  company?: string;
  location?: string;
  degree?: string;
  graduationYear?: number | null;
  skills: string[];
  connectionStatus: ConnectionStatus;
  isSelf: boolean;
}

export interface ConnectionRequestDTO {
  requesterId: string;
  firstName: string;
  lastName: string;
  profilePhoto: string;
  headline?: string;
  company?: string;
  createdAt: string;
}

export type ApplicationStatus =
  | "submitted"
  | "reviewing"
  | "interview"
  | "offered"
  | "rejected"
  | "withdrawn";

export interface JobDTO {
  id: string;
  title: string;
  company: string;
  location: string;
  employmentType: string;
  salaryRange?: string;
  description: string;
  requirements: string[];
  status: "open" | "closed" | "draft";
  postedById?: string;
  posterName?: string;
  applicantCount: number;
  hasApplied: boolean;
  isOwner: boolean;
  createdAt: string;
}

export interface JobApplicationDTO {
  id: string;
  jobId: string;
  applicantId: string;
  applicantName: string;
  applicantPhoto: string;
  applicantHeadline?: string;
  resumeUrl?: string;
  coverNote?: string;
  status: ApplicationStatus;
  createdAt: string;
  updatedAt: string;
}

export type BookingStatus = "requested" | "confirmed" | "completed" | "cancelled";

export interface MentorDTO {
  userId: string;
  name: string;
  profilePhoto: string;
  title: string;
  company: string;
  bio: string;
  skills: string[];
  sessionFeeCents: number;
  currency: string;
  isActive: boolean;
}

export interface MentorshipBookingDTO {
  id: string;
  mentorId: string;
  mentorName: string;
  mentorPhoto: string;
  menteeId: string;
  menteeName: string;
  menteePhoto: string;
  topic: string;
  scheduledDate: string;
  timeSlot: string;
  notes?: string;
  status: BookingStatus;
  roleInBooking: "mentor" | "mentee";
  createdAt: string;
}

export type EventType = "Virtual" | "In-Person" | "Hybrid";

export interface EventDTO {
  id: string;
  hostId?: string;
  hostName: string;
  title: string;
  description: string;
  eventType: EventType;
  displayDate: string;
  displayTime: string;
  location: string;
  meetingLink?: string;
  attendeesCount: number;
  isRegistered: boolean;
  createdAt: string;
}

export interface MessageDTO {
  id: string;
  senderId: string;
  recipientId: string;
  body: string;
  readAt?: string | null;
  createdAt: string;
}

export interface ConversationSummaryDTO {
  peerId: string;
  peerName: string;
  peerPhoto: string;
  lastMessage: string;
  lastMessageAt: string;
  unreadCount: number;
}

export interface NotificationDTO {
  id: string;
  kind: string;
  title: string;
  body?: string;
  link?: string;
  readAt?: string | null;
  createdAt: string;
}

export type OrgRole = "owner" | "admin" | "recruiter" | "member";

export interface OrganizationDTO {
  id: string;
  name: string;
  slug: string;
  industry?: string;
  website?: string;
  location?: string;
  sizeBand?: string;
  description?: string;
  productsServices: string[];
  isVerified: boolean;
  memberCount: number;
  openJobsCount: number;
  viewerRole: OrgRole | null;
  createdAt: string;
}

export interface OrganizationMemberDTO {
  organizationId: string;
  userId: string;
  name: string;
  profilePhoto: string;
  headline?: string;
  role: OrgRole;
  joinedAt: string;
}

export type PartnershipType = "partnership" | "vendor" | "referral" | "joint_venture";

export interface PartnershipDTO {
  id: string;
  requesterOrgId: string;
  requesterOrgName: string;
  targetOrgId: string;
  targetOrgName: string;
  proposalType: PartnershipType;
  message: string;
  status: "pending" | "accepted" | "rejected";
  direction: "incoming" | "outgoing";
  createdAt: string;
}

export interface OrganizationAnalyticsDTO {
  organizationId: string;
  organizationName: string;
  memberCount: number;
  openJobsCount: number;
  totalApplications: number;
  applicationsByStatus: Record<string, number>;
  partnershipsAccepted: number;
  partnershipsPending: number;
  generatedAt: string;
}

export interface StartupDTO {
  id: string;
  founderId?: string;
  founderName: string;
  name: string;
  category: string;
  stage: string;
  fundingSummary?: string;
  summary: string;
  createdAt: string;
}

export interface StartupPitchReviewDTO {
  id: string;
  title: string;
  elevatorPitch: string;
  targetMarket: string;
  businessModel?: string;
  aiReview: string;
  model: string;
  promptVersion: string;
  createdAt: string;
}

export interface CommentDTO {
  _id: string;
  postId: string;
  textMessage: string;
  user: UserSummaryDTO;
  createdAt: string;
  updatedAt: string;
}

export interface PostDTO {
  _id: string;
  description: string;
  imageUrl?: string;
  user: UserSummaryDTO;
  likes: string[];
  comments: CommentDTO[];
  createdAt: string;
  updatedAt: string;
}

export interface PaginatedResult<T> {
  items: T[];
  nextCursor: string | null;
  hasMore: boolean;
}

export interface DatabaseMetricsDTO {
  success: boolean;
  configured: boolean;
  userCount: number;
  postCount: number;
  commentCount: number;
  likeCount: number;
  dbLatencyMs: number;
  totalLatencyMs: number;
  timestamp: string;
  error?: string;
}

export interface ServiceReadinessDTO {
  auth: boolean;
  database: boolean;
  ai: boolean;
  media: boolean;
  billing: boolean;
}

export interface HealthStatusDTO {
  status: "healthy" | "degraded" | "unhealthy";
  version: string;
  timestamp: string;
  database: {
    configured: boolean;
    ok: boolean;
    latencyMs: number;
    error?: string;
  };
  services: ServiceReadinessDTO;
}

export interface AuditEventInput {
  actorId: string;
  action: string;
  resourceType: string;
  resourceId?: string;
  metadata?: Record<string, unknown>;
  ipAddress?: string;
}

export interface AIUsageLogInput {
  userId: string;
  feature: "career_coach" | "startup_review" | "resume_review";
  provider: string;
  model: string;
  promptVersion: string;
  inputTokens?: number;
  outputTokens?: number;
  totalTokens?: number;
  latencyMs: number;
  status: "success" | "error";
  errorCode?: string;
}

export type SubscriptionPlan = "free" | "professional" | "business" | "enterprise";

export interface PlanEntitlements {
  label: string;
  dailyAiRequests: number;
  maxOrganizations: number;
  csvAnalyticsExport: boolean;
}

export interface SubscriptionDTO {
  plan: SubscriptionPlan;
  status: "active" | "past_due" | "cancelled" | "trialing";
  currentPeriodEnd: string | null;
  entitlements: PlanEntitlements;
}

export interface JobMatchDTO {
  job: JobDTO;
  matchScore: number;
  matchedSkills: string[];
  locationMatch: boolean;
}

export interface GlobalSearchResultDTO {
  query: string;
  posts: PostDTO[];
  members: DirectoryMemberDTO[];
  jobs: JobDTO[];
  organizations: OrganizationDTO[];
  startups: StartupDTO[];
}

export interface AccountExportDTO {
  exportedAt: string;
  userId: string;
  profile: UserProfile | null;
  subscription: SubscriptionDTO;
  posts: unknown[];
  comments: unknown[];
  connections: unknown[];
  jobApplications: unknown[];
  mentorshipBookings: unknown[];
  eventRsvps: unknown[];
  messages: unknown[];
  startupPitchReviews: unknown[];
  aiUsageLogs: unknown[];
}

export interface ActionResult<T = void> {
  success: boolean;
  data?: T;
  error?: string;
  code?: string;
}
