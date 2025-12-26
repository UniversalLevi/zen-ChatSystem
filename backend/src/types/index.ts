import { Request } from 'express';
import { Types } from 'mongoose';

export type UserRole = 'USER' | 'ADMIN' | 'SUPER_ADMIN';
export type UserStatus = 'active' | 'muted' | 'timed_out' | 'banned';
export type BanType = 'soft' | 'hard';
export type ChatType = 'public' | 'user_dm' | 'admin_dm' | 'mentorship' | 'admin_internal' | 'group';
export type MessageType = 'user' | 'system';
export type MentorshipStatus = 'scheduled' | 'active' | 'paused' | 'ended';
export type CommunityVisibility = 'public' | 'private';
export type CommunityMemberRole = 'owner' | 'admin' | 'moderator' | 'member';
export type CommunityMemberStatus = 'active' | 'timeout' | 'softbanned';

export type AuditAction = 
  | 'message_deleted' 
  | 'message_forwarded'
  | 'message_pinned'
  | 'message_unpinned' 
  | 'user_muted' 
  | 'user_banned' 
  | 'user_timed_out' 
  | 'user_unbanned'
  | 'chat_monitored' 
  | 'monitoring_stopped'
  | 'mentorship_started' 
  | 'mentorship_ended'
  | 'permission_changed' 
  | 'room_locked'
  | 'room_unlocked'
  | 'room_deleted'
  | 'create_room'
  | 'participant_added'
  | 'participant_removed'
  | 'display_override_used'
  | 'post_deleted'
  | 'post_comments_disabled'
  | 'post_comments_enabled';

export interface UserPermissions {
  canUserChatUser: boolean;
  chatRestrictedToAdmin: boolean;
  mentorshipEnabled: boolean;
  monitorable: boolean;
}

export interface TokenPayload {
  userId: string;
  role: UserRole;
}

export interface AuthenticatedRequest extends Request {
  user?: {
    userId: string;
    role: UserRole;
  };
}

export interface ValidationResult {
  valid: boolean;
  error?: string;
  code?: string;
}

export interface MonitoringMeta {
  enabledBy: Types.ObjectId;
  startedAt: Date;
  silent: boolean;
}

export interface ForwardedFrom {
  originalMessageId: Types.ObjectId;
  originalSenderId: Types.ObjectId;
  originalSenderName: string;
  originalChatType: string;
  originalTimestamp: Date;
  adminNote?: string;
}

export interface MessageVisibility {
  userVisible: boolean;
  adminVisible: boolean;
}

export interface Attachment {
  uploadId: string;
  type: 'image' | 'video' | 'voice';
  url: string;
  filename: string;
  size: number;
}

export interface SendMessagePayload {
  content: string;
  replyTo?: string;
  displayOverride?: string;
  attachments?: Attachment[];
}

export interface SearchQuery {
  text?: string;
  email?: string;
  phone?: string;
  userId?: string;
  chatType?: ChatType;
  dateFrom?: Date;
  dateTo?: Date;
  roomId?: string;
}

