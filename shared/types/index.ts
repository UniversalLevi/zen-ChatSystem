// Shared types between frontend and backend

export type UserRole = 'USER' | 'ADMIN';
export type UserStatus = 'active' | 'muted' | 'timed_out' | 'banned';
export type BanType = 'soft' | 'hard';
export type ChatType = 'public' | 'user_dm' | 'admin_dm' | 'mentorship' | 'admin_internal';
export type MessageType = 'user' | 'system';
export type MentorshipStatus = 'scheduled' | 'active' | 'paused' | 'ended';

export interface UserPermissions {
  canUserChatUser: boolean;
  chatRestrictedToAdmin: boolean;
  mentorshipEnabled: boolean;
  monitorable: boolean;
}

export interface PublicUser {
  _id: string;
  displayName: string;
  role: UserRole;
  status: UserStatus;
}

export interface Message {
  _id: string;
  senderId: string | null;
  senderRole: UserRole;
  senderDisplayOverride?: string;
  chatRoomId: string;
  chatType: ChatType;
  messageType: MessageType;
  content: string;
  replyTo?: string;
  forwardedFrom?: {
    originalMessageId: string;
    originalSenderId: string;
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
  adminId: string;
  userId: string;
  chatRoomId: string;
  status: MentorshipStatus;
  scheduledStartTime: string;
  actualStartTime?: string;
  endTime?: string;
  messageCount: number;
  createdAt: string;
  updatedAt: string;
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

// Socket Events
export interface ClientToServerEvents {
  join_room: (data: { roomId: string }) => void;
  leave_room: (data: { roomId: string }) => void;
  send_message: (data: { roomId: string; content: string; replyTo?: string }) => void;
  typing_start: (data: { roomId: string }) => void;
  typing_stop: (data: { roomId: string }) => void;
  edit_message: (data: { messageId: string; content: string }) => void;
  'admin:monitor': (data: { roomId: string; silent: boolean }) => void;
  'admin:forward': (data: { messageIds: string[]; targetRoomId: string; note?: string }) => void;
}

export interface ServerToClientEvents {
  new_message: (message: Message) => void;
  system_message: (message: Message) => void;
  message_edited: (data: { messageId: string; content: string; editedAt: string }) => void;
  message_deleted: (data: { messageId: string }) => void;
  user_typing: (data: { roomId: string; userId: string; displayName: string }) => void;
  user_joined: (data: { roomId: string; userId: string }) => void;
  user_left: (data: { roomId: string; userId: string }) => void;
  user_status_changed: (data: { userId: string; status: UserStatus }) => void;
  room_locked: (data: { roomId: string; reason: string }) => void;
  mentorship_status: (data: { sessionId: string; status: MentorshipStatus }) => void;
  'post:new': (post: Post) => void;
  'post:like:update': (data: { postId: string; likeCount: number; liked: boolean }) => void;
  'post:comment': (data: { postId: string; comment: Comment }) => void;
  'post:delete': (data: { postId: string }) => void;
  'post:comment:deleted': (data: { postId: string; commentId: string }) => void;
  error: (data: { code: string; message: string }) => void;
}

// API Response types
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

// Auth types
export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  email: string;
  password: string;
  displayName: string;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export interface TokenPayload {
  userId: string;
  role: UserRole;
  iat?: number;
  exp?: number;
}

