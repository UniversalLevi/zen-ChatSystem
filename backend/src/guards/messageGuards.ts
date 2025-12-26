import { Types } from 'mongoose';
import { UserService } from '../services/UserService';
import { ChatRoomService } from '../services/ChatRoomService';
import { MentorshipService } from '../services/MentorshipService';
import { ValidationResult } from '../types';
import { messageRules } from '../config';
import { isAdminRole } from '../utils/roles';

// Rate limiting store (in production, use Redis)
const messageRateStore = new Map<string, { count: number; resetAt: number }>();
const lastMessageStore = new Map<string, { content: string; timestamp: number }>();

const reject = (code: string): ValidationResult => ({
  valid: false,
  error: code,
  code,
});

const allow = (): ValidationResult => ({
  valid: true,
});

export async function canSendMessage(
  userId: string,
  roomId: string,
  content: string,
  userRole: string
): Promise<ValidationResult> {
  // Admins and super admins bypass most checks
  const isAdmin = isAdminRole(userRole as any);

  // 1. User Status Check
  const user = await UserService.getById(userId);
  
  if (user.status === 'banned') {
    return reject('USER_BANNED');
  }
  if (user.status === 'muted' && !isAdmin) {
    return reject('USER_MUTED');
  }
  if (user.status === 'timed_out') {
    if (user.statusExpiresAt && user.statusExpiresAt > new Date()) {
      return reject('USER_TIMED_OUT');
    }
    // Timeout expired, update status
    await UserService.checkAndUpdateTimedOutStatus(userId);
  }

  // 2. Room Existence & Lock Check
  let room;
  try {
    room = await ChatRoomService.getById(roomId);
  } catch {
    return reject('ROOM_NOT_FOUND');
  }

  if (room.isLocked && !isAdmin) {
    return reject('ROOM_LOCKED');
  }

  // 3. Room Permission Check
  if (!room.isPublic && !isAdmin) {
    const isParticipant = room.participants.some(
      (p) => p.toString() === userId
    );
    if (!isParticipant) {
      return reject('NOT_IN_ROOM');
    }
  }

  // 4. Chat Type Permission Check
  if (!isAdmin) {
    if (room.type === 'user_dm' && !user.permissions.canUserChatUser) {
      return reject('DM_NOT_ALLOWED');
    }
    if (user.permissions.chatRestrictedToAdmin && room.type !== 'admin_dm') {
      return reject('ADMIN_CHAT_ONLY');
    }
    if (room.type === 'admin_internal') {
      return reject('ADMIN_ONLY_ROOM');
    }
  }

  // 5. Mentorship Session State Check
  // Only enforce session check if the room has a linked mentorship session
  if (room.type === 'mentorship' && room.mentorshipSessionId) {
    const session = await MentorshipService.getByRoomId(roomId);
    if (session && session.status !== 'active') {
      return reject('SESSION_NOT_ACTIVE');
    }
  }

  // 6. Rate Limit Check (skip for admins)
  if (!isAdmin) {
    const canSend = checkMessageRate(userId);
    if (!canSend) {
      return reject('RATE_LIMITED');
    }
  }

  // 7. Content Validation
  if (content.length < messageRules.minLength) {
    return reject('MESSAGE_TOO_SHORT');
  }
  if (content.length > messageRules.maxLength) {
    return reject('MESSAGE_TOO_LONG');
  }

  // 8. Spam Detection (skip for admins)
  if (!isAdmin) {
    const isSpam = checkSpam(userId, content);
    if (isSpam) {
      return reject('SPAM_DETECTED');
    }
  }

  return allow();
}

function checkMessageRate(userId: string): boolean {
  const now = Date.now();
  const windowMs = 60000; // 1 minute
  const maxMessages = 30;

  const record = messageRateStore.get(userId);

  if (!record || record.resetAt < now) {
    messageRateStore.set(userId, { count: 1, resetAt: now + windowMs });
    return true;
  }

  if (record.count >= maxMessages) {
    return false;
  }

  record.count++;
  return true;
}

function checkSpam(userId: string, content: string): boolean {
  const now = Date.now();
  const cooldown = messageRules.spamCooldown;

  const lastMessage = lastMessageStore.get(userId);

  if (lastMessage) {
    // Check for identical message within cooldown
    if (
      lastMessage.content === content &&
      now - lastMessage.timestamp < cooldown
    ) {
      return true;
    }
  }

  lastMessageStore.set(userId, { content, timestamp: now });
  return false;
}

export async function canJoinRoom(
  userId: string,
  roomId: string,
  userRole: string
): Promise<ValidationResult> {
  // Admins and super admins can join any room
  if (isAdminRole(userRole as any)) {
    return allow();
  }

  let room;
  try {
    room = await ChatRoomService.getById(roomId);
  } catch {
    return reject('ROOM_NOT_FOUND');
  }

  // Public rooms are open to all
  if (room.isPublic) {
    return allow();
  }

  // Check if user is a participant
  const isParticipant = room.participants.some(
    (p) => p.toString() === userId
  );

  if (!isParticipant) {
    return reject('NOT_IN_ROOM');
  }

  return allow();
}

export async function canEditMessage(
  userId: string,
  messageId: string
): Promise<ValidationResult> {
  const { Message } = await import('../models');
  const message = await Message.findById(messageId);

  if (!message) {
    return reject('MESSAGE_NOT_FOUND');
  }

  if (message.senderId?.toString() !== userId) {
    return reject('NOT_MESSAGE_OWNER');
  }

  if (message.messageType === 'system') {
    return reject('CANNOT_EDIT_SYSTEM');
  }

  if (message.deletedAt) {
    return reject('MESSAGE_DELETED');
  }

  return allow();
}

