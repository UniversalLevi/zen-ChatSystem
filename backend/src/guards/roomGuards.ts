import { ChatRoomService } from '../services/ChatRoomService';
import { UserService } from '../services/UserService';
import { ValidationResult } from '../types';
import { isAdminRole } from '../utils/roles';

const reject = (code: string): ValidationResult => ({
  valid: false,
  error: code,
  code,
});

const allow = (): ValidationResult => ({
  valid: true,
});

export async function canAccessRoom(
  userId: string,
  roomId: string,
  userRole: string
): Promise<ValidationResult> {
  // Admins and super admins can access any room
  if (isAdminRole(userRole as any)) {
    return allow();
  }

  try {
    const room = await ChatRoomService.getById(roomId);

    // Public rooms are accessible to all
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
  } catch {
    return reject('ROOM_NOT_FOUND');
  }
}

export async function canCreateDM(
  userId: string,
  targetUserId: string,
  userRole: string
): Promise<ValidationResult> {
  // Admins and super admins can DM anyone
  if (isAdminRole(userRole as any)) {
    return allow();
  }

  try {
    const user = await UserService.getById(userId);
    const targetUser = await UserService.getById(targetUserId);

    // Check if user can DM other users
    if (!user.permissions.canUserChatUser) {
      return reject('DM_NOT_ALLOWED');
    }

    // Check if user is restricted to admin chat only
    if (user.permissions.chatRestrictedToAdmin && !isAdminRole(targetUser.role)) {
      return reject('ADMIN_CHAT_ONLY');
    }

    // Check if target user can receive DMs
    if (!targetUser.permissions.canUserChatUser && !isAdminRole(targetUser.role)) {
      return reject('TARGET_CANNOT_DM');
    }

    return allow();
  } catch {
    return reject('USER_NOT_FOUND');
  }
}

export async function canMonitorRoom(
  adminId: string,
  roomId: string
): Promise<ValidationResult> {
  try {
    const admin = await UserService.getById(adminId);
    
    if (!isAdminRole(admin.role)) {
      return reject('ADMIN_ONLY');
    }

    const room = await ChatRoomService.getById(roomId);

    // Admins can monitor all room types including DMs
    // Only restriction: cannot monitor admin_internal chat (privacy)
    if (room.type === 'admin_internal') {
      return reject('CANNOT_MONITOR_ADMIN_CHAT');
    }

    return allow();
  } catch {
    return reject('ROOM_NOT_FOUND');
  }
}

