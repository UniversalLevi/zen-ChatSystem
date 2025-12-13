export type UserRole = 'USER' | 'ADMIN';
export type UserStatus = 'active' | 'muted' | 'timed_out' | 'banned';
export type ChatType = 'public' | 'user_dm' | 'admin_dm' | 'mentorship' | 'admin_internal';
export type MessageType = 'user' | 'system';
export type MentorshipStatus = 'scheduled' | 'active' | 'paused' | 'ended';

export interface User {
  _id: string;
  email: string;
  phone?: string;
  displayName: string;
  role: UserRole;
  status: UserStatus;
  permissions: UserPermissions;
  createdAt: string;
}

export interface UserPermissions {
  canUserChatUser: boolean;
  chatRestrictedToAdmin: boolean;
  mentorshipEnabled: boolean;
  monitorable: boolean;
}

export interface Message {
  _id: string;
  senderId: { _id: string; displayName: string; role: UserRole } | null;
  senderRole: UserRole;
  senderDisplayOverride?: string;
  chatRoomId: string;
  chatType: ChatType;
  messageType: MessageType;
  content: string;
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
  createdAt: string;
  editedAt?: string;
  deletedAt?: string;
}

export interface ChatRoom {
  _id: string;
  type: ChatType;
  roomKey: string;
  isPublic: boolean;
  participants: string[];
  mentorshipSessionId?: string;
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

