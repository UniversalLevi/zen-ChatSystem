import { Request, Response, NextFunction } from 'express';
import { ChatRoomService, ChatService } from '../services';
import { AuthenticatedRequest } from '../types';
import { canAccessRoom, canCreateDM } from '../guards/roomGuards';

export const getRooms = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const userId = req.user!.userId;
    const rooms = await ChatRoomService.getUserRooms(userId);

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
    const limit = parseInt(req.query.limit as string) || 50;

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
    if (userRole === 'ADMIN') {
      room = await ChatRoomService.getOrCreateAdminDM(userId, targetUserId);
    } else {
      room = await ChatRoomService.getOrCreateUserDM(userId, targetUserId);
    }

    res.json({
      success: true,
      data: room,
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
    const adminId = req.user!.userId;
    const { reason } = req.body;

    const message = await ChatService.deleteMessage(id, adminId, reason || 'Removed by admin');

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

    const room = await ChatRoomService.lockRoom(roomId, reason, adminId);

    res.json({
      success: true,
      data: {
        _id: room._id,
        isLocked: room.isLocked,
        lockReason: room.lockReason,
      },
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

