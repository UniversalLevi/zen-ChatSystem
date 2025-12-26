import { Request, Response, NextFunction } from 'express';
import { ChatRoomService, ChatService, AuditService, UserService } from '../services';
import { AuthenticatedRequest } from '../types';
import { canAccessRoom, canCreateDM } from '../guards/roomGuards';
import { emitToRoom } from '../socket';
import { log } from '../utils/logger';

export const getRooms = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const userId = req.user!.userId;
    const userRole = req.user!.role;
    
    // Admins and super admins can get all rooms for monitoring, regular users get their rooms
    const rooms = (userRole === 'ADMIN' || userRole === 'SUPER_ADMIN') && req.query.all === 'true'
      ? await ChatRoomService.getAllRoomsForAdmin()
      : await ChatRoomService.getUserRooms(userId);

    res.json({
      success: true,
      data: rooms,
    });
  } catch (error) {
    next(error);
  }
};

export const getRoomMessages = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { roomId } = req.params;
    const userId = req.user!.userId;
    const userRole = req.user!.role;
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 10000;  // Pagination limit (how many messages to load per page) - NOT a sending limit

    // Check access
    const validation = await canAccessRoom(userId, roomId, userRole);
    if (!validation.valid) {
      res.status(403).json({ success: false, error: validation.error, code: validation.code });
      return;
    }

    const { messages, total } = await ChatService.getMessages(
      roomId,
      userId,
      userRole,
      page,
      limit
    );

    res.json({
      success: true,
      data: messages,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    next(error);
  }
};

export const createOrGetDM = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const userId = req.user!.userId;
    const userRole = req.user!.role;
    const { targetUserId } = req.body;

    // Validate DM creation
    const validation = await canCreateDM(userId, targetUserId, userRole);
    if (!validation.valid) {
      res.status(403).json({ success: false, error: validation.error, code: validation.code });
      return;
    }

    let room;
    if (userRole === 'ADMIN' || userRole === 'SUPER_ADMIN') {
      room = await ChatRoomService.getOrCreateAdminDM(userId, targetUserId);
    } else {
      room = await ChatRoomService.getOrCreateUserDM(userId, targetUserId);
    }

    // Fetch user info for logging
    let userDisplayName = userId;
    let username: string | undefined;
    let targetUserName: string | undefined;
    try {
      const user = await UserService.getById(userId);
      userDisplayName = user.displayName;
      username = user.username;
      const targetUser = await UserService.getById(targetUserId);
      targetUserName = targetUser.username ? `@${targetUser.username}` : targetUser.displayName;
    } catch (error) {
      // Continue with IDs if fetch fails
    }

    log.room('dm_created', room._id.toString(), userId, {
      targetUserId,
      roomType: room.type,
      roomName: room.name || 'Direct Message',
      userDisplayName,
      username,
      targetUserName,
    });

    res.json({
      success: true,
      data: room,
    });
  } catch (error) {
    next(error);
  }
};

export const createRoom = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const adminId = req.user!.userId;
    const { name, type, description } = req.body;

    // Allow public, admin_internal, and mentorship rooms to be created
    if (!['public', 'admin_internal', 'mentorship'].includes(type)) {
      res.status(400).json({ success: false, error: 'Invalid room type' });
      return;
    }

    const room = await ChatRoomService.createRoom(type, name, description, adminId);

    // Emit socket event to notify clients of new room
    const { getIO } = await import('../socket');
    const io = getIO();
    if (io) {
      // Populate room data before emitting
      const populatedRoom = await ChatRoomService.getById(room._id.toString());
      io.emit('room_created', { room: populatedRoom });
    }

    await AuditService.log({
      adminId,
      action: 'create_room',
      details: {
        roomId: room._id,
        roomType: type,
        roomName: name,
      },
      reason: 'Created new chat room',
    });

    // Fetch admin info for logging
    let userDisplayName = adminId;
    try {
      const admin = await UserService.getById(adminId);
      userDisplayName = admin.displayName;
    } catch (error) {
      // Continue with ID if fetch fails
    }

    log.adminAction('create_room', adminId, room._id.toString(), {
      type,
      name,
      hasDescription: !!description,
      userDisplayName,
      roomName: name,
    });

    res.json({
      success: true,
      data: room,
    });
  } catch (error) {
    next(error);
  }
};

export const deleteRoom = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { roomId } = req.params;
    const adminId = req.user!.userId;

    await ChatRoomService.deleteRoom(roomId, adminId);

    // Fetch admin and room info for logging
    let userDisplayName = adminId;
    let roomName = roomId;
    try {
      const admin = await UserService.getById(adminId);
      userDisplayName = admin.displayName;
      const room = await ChatRoomService.getById(roomId);
      roomName = room.name || (room.type === 'public' ? 'Public Chat' : room.type === 'admin_internal' ? 'Admin Internal' : room.type);
    } catch (error) {
      // Continue with IDs if fetch fails
    }

    log.adminAction('delete_room', adminId, roomId, {
      userDisplayName,
      roomName,
    });

    res.json({
      success: true,
      data: { success: true },
    });
  } catch (error) {
    next(error);
  }
};

export const deleteRoomForUser = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { roomId } = req.params;
    const userId = req.user!.userId;

    await ChatRoomService.deleteRoomForUser(roomId, userId);

    // Fetch user and room info for logging
    let userDisplayName = userId;
    let roomName = roomId;
    try {
      const user = await UserService.getById(userId);
      userDisplayName = user.displayName;
      const room = await ChatRoomService.getById(roomId);
      roomName = room.name || (room.type === 'public' ? 'Public Chat' : room.type === 'admin_internal' ? 'Admin Internal' : room.type);
    } catch (error) {
      // Continue with IDs if fetch fails
    }

    log.userAction('delete_room_for_user', userId, { 
      roomId,
      userDisplayName,
      roomName,
    });

    res.json({
      success: true,
      data: { success: true },
    });
  } catch (error) {
    next(error);
  }
};

export const deleteMessage = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { id } = req.params;
    const userId = req.user!.userId;
    const userRole = req.user!.role;
    const { reason } = req.body;

    // Users can delete their own messages, admins can delete any
    const message = await ChatService.deleteMessage(id, userId, reason || 'Deleted', userRole);

    // Emit real-time update to all users in the room
    emitToRoom(message.chatRoomId.toString(), 'message_deleted', { messageId: id });

    // Fetch user and room info for logging
    let userDisplayName = userId;
    let username: string | undefined;
    let roomName = message.chatRoomId.toString();
    try {
      const user = await UserService.getById(userId);
      userDisplayName = user.displayName;
      username = user.username;
      const room = await ChatRoomService.getById(message.chatRoomId.toString());
      roomName = room.name || (room.type === 'public' ? 'Public Chat' : room.type === 'admin_internal' ? 'Admin Internal' : room.type);
    } catch (error) {
      // Continue with IDs if fetch fails
    }

    log.message('deleted', id, userId, message.chatRoomId.toString(), {
      reason: reason || 'Deleted',
      deletedByAdmin: userRole === 'ADMIN' || userRole === 'SUPER_ADMIN',
      userDisplayName,
      username,
      roomName,
    });

    res.json({
      success: true,
      data: { messageId: message._id },
    });
  } catch (error) {
    next(error);
  }
};

export const lockRoom = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { roomId } = req.params;
    const adminId = req.user!.userId;
    const { reason } = req.body;

    const room = await ChatRoomService.lockRoom(roomId, reason || 'Locked by admin', adminId);

    // Fetch admin and room info for logging
    let userDisplayName = adminId;
    let roomName = roomId;
    try {
      const admin = await UserService.getById(adminId);
      userDisplayName = admin.displayName;
      const room = await ChatRoomService.getById(roomId);
      roomName = room.name || (room.type === 'public' ? 'Public Chat' : room.type === 'admin_internal' ? 'Admin Internal' : room.type);
    } catch (error) {
      // Continue with IDs if fetch fails
    }

    log.adminAction('lock_room', adminId, roomId, { 
      reason: reason || 'Locked by admin',
      userDisplayName,
      roomName,
    });

    res.json({
      success: true,
      data: room,
    });
  } catch (error) {
    next(error);
  }
};

export const unlockRoom = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { roomId } = req.params;
    const adminId = req.user!.userId;

    const room = await ChatRoomService.unlockRoom(roomId, adminId);

    // Fetch admin and room info for logging
    let userDisplayName = adminId;
    let roomName = roomId;
    try {
      const admin = await UserService.getById(adminId);
      userDisplayName = admin.displayName;
      const room = await ChatRoomService.getById(roomId);
      roomName = room.name || (room.type === 'public' ? 'Public Chat' : room.type === 'admin_internal' ? 'Admin Internal' : room.type);
    } catch (error) {
      // Continue with IDs if fetch fails
    }

    log.adminAction('unlock_room', adminId, roomId, {
      userDisplayName,
      roomName,
    });

    res.json({
      success: true,
      data: room,
    });
  } catch (error) {
    next(error);
  }
};

export const startMonitoring = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { roomId } = req.params;
    const adminId = req.user!.userId;
    const { silent = true } = req.body;

    const room = await ChatRoomService.enableMonitoring(roomId, adminId, silent);

    res.json({
      success: true,
      data: room,
    });
  } catch (error) {
    next(error);
  }
};

export const stopMonitoring = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { roomId } = req.params;
    const adminId = req.user!.userId;

    const room = await ChatRoomService.disableMonitoring(roomId, adminId);

    res.json({
      success: true,
      data: room,
    });
  } catch (error) {
    next(error);
  }
};

export const getPublicRoom = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const room = await ChatRoomService.getOrCreatePublicRoom();

    res.json({
      success: true,
      data: room,
    });
  } catch (error) {
    next(error);
  }
};

export const addParticipant = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { roomId } = req.params;
    const { userId } = req.body;
    const adminId = req.user!.userId;

    const room = await ChatRoomService.addParticipant(roomId, userId, adminId);

    res.json({
      success: true,
      data: room,
    });
  } catch (error) {
    next(error);
  }
};

export const removeParticipant = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { roomId, userId } = req.params;
    const adminId = req.user!.userId;

    const room = await ChatRoomService.removeParticipant(roomId, userId, adminId);

    res.json({
      success: true,
      data: room,
    });
  } catch (error) {
    next(error);
  }
};

export const getPinnedMessages = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { roomId } = req.params;
    const userId = req.user!.userId;
    const userRole = req.user!.role;

    // Check access
    const validation = await canAccessRoom(userId, roomId, userRole);
    if (!validation.valid) {
      res.status(403).json({ success: false, error: validation.error, code: validation.code });
      return;
    }

    const pinnedMessages = await ChatService.getPinnedMessages(roomId);

    res.json({
      success: true,
      data: pinnedMessages,
    });
  } catch (error) {
    next(error);
  }
};

export const pinMessage = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { messageId } = req.params;
    const userId = req.user!.userId;
    const userRole = req.user!.role;

    const message = await ChatService.pinMessage(messageId, userId, userRole);

    log.message('pinned', messageId, userId, message.chatRoomId.toString());

    // Emit socket event
    emitToRoom(message.chatRoomId.toString(), 'message_pinned', {
      messageId: message._id,
      message: await message.populate([
        { path: 'senderId', select: 'displayName role profilePicture' },
        { path: 'pinnedBy', select: 'displayName' },
      ]),
    });

    res.json({
      success: true,
      data: message,
    });
  } catch (error) {
    next(error);
  }
};

export const unpinMessage = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { messageId } = req.params;
    const userId = req.user!.userId;
    const userRole = req.user!.role;

    const message = await ChatService.unpinMessage(messageId, userId, userRole);

    // Fetch user and room info for logging
    let userDisplayName = userId;
    let roomName = message.chatRoomId.toString();
    try {
      const user = await UserService.getById(userId);
      userDisplayName = user.displayName;
      const room = await ChatRoomService.getById(message.chatRoomId.toString());
      roomName = room.name || (room.type === 'public' ? 'Public Chat' : room.type === 'admin_internal' ? 'Admin Internal' : room.type);
    } catch (error) {
      // Continue with IDs if fetch fails
    }

    log.message('unpinned', messageId, userId, message.chatRoomId.toString(), {
      userDisplayName,
      roomName,
    });

    // Emit socket event
    emitToRoom(message.chatRoomId.toString(), 'message_unpinned', {
      messageId: message._id,
    });

    res.json({
      success: true,
      data: message,
    });
  } catch (error) {
    next(error);
  }
};
