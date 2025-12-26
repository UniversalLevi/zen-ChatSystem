import { Request, Response, NextFunction } from 'express';
import { SearchService } from '../services';
import { AuthenticatedRequest, ChatType } from '../types';

export const searchMessages = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const userId = req.user!.userId;
    const userRole = req.user!.role;
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 10000;  // Pagination limit (how many messages to load per page) - NOT a sending limit

    const query = {
      text: req.query.text as string | undefined,
      email: req.query.email as string | undefined,
      phone: req.query.phone as string | undefined,
      userId: req.query.userId as string | undefined,
      chatType: req.query.chatType as ChatType | undefined,
      roomId: req.query.roomId as string | undefined,
      dateFrom: req.query.dateFrom ? new Date(req.query.dateFrom as string) : undefined,
      dateTo: req.query.dateTo ? new Date(req.query.dateTo as string) : undefined,
    };

    const { messages, total } = await SearchService.searchMessages(
      userId,
      userRole,
      query,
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

export const searchUsers = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const userRole = req.user!.role;
    const query = req.query.q as string;
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;

    if (!query) {
      res.status(400).json({ success: false, error: 'Search query required' });
      return;
    }

    const { users, total } = await SearchService.searchUsers(
      userRole,
      query,
      page,
      limit
    );

    res.json({
      success: true,
      data: users,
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

