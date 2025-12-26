export type UserRole = 'USER' | 'ADMIN' | 'SUPER_ADMIN';
export type UserStatus = 'active' | 'muted' | 'timed_out' | 'banned';
export type ChatType = 'public' | 'user_dm' | 'admin_dm' | 'mentorship' | 'admin_internal' | 'restricted' | 'group';
export type MessageType = 'user' | 'system';
export type MentorshipStatus = 'scheduled' | 'active' | 'paused' | 'ended';
export type PunishmentType = 'mute' | 'timeout' | 'soft_ban' | 'hard_ban';
export type TicketStatus = 'open' | 'in_progress' | 'resolved' | 'closed';

export interface User {
  _id: string;
  email: string;
  phone: string;
  username?: string;
  displayName: string;
  profilePicture?: string;
  bio?: string;
  role: UserRole;
  status: UserStatus;
  banType?: 'soft' | 'hard';
  statusExpiresAt?: string;
  statusReason?: string;
  permissions: UserPermissions;
  createdAt: string;
  updatedAt?: string;
}

export interface UserPermissions {
  canUserChatUser: boolean;
  chatRestrictedToAdmin: boolean;
  mentorshipEnabled: boolean;
  monitorable: boolean;
}

export interface Attachment {
  uploadId: string;
  type: 'image' | 'video' | 'voice';
  url: string;
  filename: string;
  size: number;
}

export interface PostMedia {
  uploadId: string;
  type: 'image' | 'video';
  url: string;
  filename: string;
  size: number;
}

export interface Post {
  _id: string;
  userId: { _id: string; displayName: string; username?: string; profilePicture?: string };
  media: PostMedia[];
  caption: string;
  likeCount: number;
  commentCount: number;
  isLiked?: boolean;
  commentsDisabled: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface Comment {
  _id: string;
  postId: string;
  userId: { _id: string; displayName: string; username?: string; profilePicture?: string };
  content: string;
  createdAt: string;
  updatedAt?: string;
}

export interface Message {
  _id: string;
  senderId: { _id: string; displayName: string; role: UserRole; profilePicture?: string } | null;
  senderRole: UserRole;
  senderDisplayOverride?: string;
  chatRoomId: string;
  chatType: ChatType;
  messageType: MessageType;
  content: string;
  attachments?: Attachment[];
  replyTo?: { _id: string; content: string; senderId?: { displayName: string } };
  forwardedFrom?: {
    originalSenderName: string;
    originalChatType: string;
    originalTimestamp: string;
    adminNote?: string;
  };
  visibility: {
    userVisible: boolean;
    adminVisible: boolean;
  };
  pinned: boolean;
  pinnedAt?: string;
  pinnedBy?: { _id: string; displayName: string };
  createdAt: string;
  editedAt?: string;
  deletedAt?: string;
}

export interface ChatRoom {
  _id: string;
  type: ChatType;
  roomKey: string;
  name?: string;
  description?: string;
  isPublic: boolean;
  participants: string[] | Array<{ _id: string; displayName: string; username?: string; profilePicture?: string }>;
  mentorshipSessionId?: string;
  groupOwner?: string | { _id: string; displayName: string; username?: string; profilePicture?: string };
  groupAdmins?: string[] | Array<{ _id: string; displayName: string; username?: string; profilePicture?: string }>;
  isLocked: boolean;
  lockReason?: string;
  isMonitored: boolean;
  createdAt: string;
  lastMessageAt: string;
}

export interface MentorshipSession {
  _id: string;
  adminId: string | { _id: string; displayName: string };
  userId: string | { _id: string; displayName: string };
  chatRoomId: string;
  status: MentorshipStatus;
  startTime: string;
  endTime?: string;
  adminNotes?: string;
  messageCount: number;
  createdAt: string;
}

export interface Punishment {
  _id: string;
  userId: string | { _id: string; displayName: string };
  adminId: string | { _id: string; displayName: string };
  type: PunishmentType;
  reason: string;
  adminNotes?: string;
  startedAt: string;
  expiresAt?: string;
  revokedAt?: string;
  revokedBy?: string | { _id: string; displayName: string };
  revokeReason?: string;
  isActive: boolean;
}

export interface SupportTicket {
  _id: string;
  userId: string | { _id: string; displayName: string };
  subject: string;
  message: string;
  punishmentId?: string | Punishment;
  status: TicketStatus;
  assignedTo?: string | { _id: string; displayName: string };
  resolution?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AuditLog {
  _id: string;
  adminId: { _id: string; displayName: string };
  targetUserId?: { _id: string; displayName: string };
  action: string;
  details: Record<string, unknown>;
  reason: string;
  createdAt: string;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

export interface PaginatedResponse<T> extends ApiResponse<T[]> {
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

// Community types
export type CommunityVisibility = 'public' | 'private';
export type CommunityMemberRole = 'owner' | 'admin' | 'moderator' | 'member';
export type CommunityMemberStatus = 'active' | 'pending' | 'timeout' | 'softbanned';

export interface Community {
  _id: string;
  name: string;
  slug: string;
  description?: string;
  coverImage?: string;
  ownerId: { _id: string; displayName: string; username?: string; profilePicture?: string };
  admins: string[];
  moderators: string[];
  visibility: CommunityVisibility;
  rules?: string;
  isPaid?: boolean;
  price?: number;
  currency?: 'INR' | 'USD' | 'EUR';
  autoApprove?: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface CommunityMember {
  _id: string;
  communityId: string | Community;
  userId: { _id: string; displayName: string; username?: string; profilePicture?: string };
  role: CommunityMemberRole;
  status: CommunityMemberStatus;
  timeoutUntil?: string;
  joinedAt: string;
  createdAt: string;
}

export interface CommunityPostMedia {
  uploadId: string;
  type: 'image' | 'video';
  url: string;
  filename: string;
  size: number;
}

export interface CommunityPost {
  likes?: string[] | Array<{ _id: string } | string>; // Array of user IDs who liked the post
  _id: string;
  communityId: string | Community;
  authorId: { _id: string; displayName: string; username?: string; profilePicture?: string };
  content: string;
  media: CommunityPostMedia[];
  isPinned: boolean;
  isDeleted: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface CommunityComment {
  _id: string;
  postId: string;
  authorId: { _id: string; displayName: string; username?: string; profilePicture?: string };
  content: string;
  isDeleted: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface Payment {
  _id: string;
  communityId: string | Community;
  userId: string | { _id: string; displayName: string; username?: string; profilePicture?: string };
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
  amount: number;
  currency: 'INR' | 'USD' | 'EUR';
  status: 'pending' | 'completed' | 'failed';
  paidAt?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface PaymentOrder {
  orderId: string;
  amount: number;
  currency: string;
  keyId: string;
}