import { Request, Response, NextFunction } from 'express';
import { MentorshipService } from '../services';
import { AuthenticatedRequest, MentorshipStatus } from '../types';

export const getSessions = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;
    const status = req.query.status as MentorshipStatus | undefined;
    const userId = req.query.userId as string | undefined;

    const { sessions, total } = await MentorshipService.getAllSessions(
      {
        adminId: req.user!.userId,
        userId,
        status,
      },
      page,
      limit
    );

    res.json({
      success: true,
      data: sessions,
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

export const createSession = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const adminId = req.user!.userId;
    const { userId, scheduledStartTime, adminNotes } = req.body;

    const session = await MentorshipService.createSession({
      adminId,
      userId,
      scheduledStartTime: new Date(scheduledStartTime),
      adminNotes,
    });

    res.status(201).json({
      success: true,
      data: session,
    });
  } catch (error) {
    next(error);
  }
};

export const getSession = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { id } = req.params;
    const session = await MentorshipService.getById(id);

    res.json({
      success: true,
      data: session,
    });
  } catch (error) {
    next(error);
  }
};

export const updateSessionStatus = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    const adminId = req.user!.userId;

    const session = await MentorshipService.updateStatus(id, status, adminId);

    res.json({
      success: true,
      data: session,
    });
  } catch (error) {
    next(error);
  }
};

export const updateSessionNotes = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { id } = req.params;
    const { notes } = req.body;
    const adminId = req.user!.userId;

    const session = await MentorshipService.updateNotes(id, notes, adminId);

    res.json({
      success: true,
      data: session,
    });
  } catch (error) {
    next(error);
  }
};

export const exportSession = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { id } = req.params;
    const adminId = req.user!.userId;

    const { session, messages } = await MentorshipService.exportSession(id, adminId);

    res.json({
      success: true,
      data: {
        session,
        messages,
        exportedAt: new Date().toISOString(),
      },
    });
  } catch (error) {
    next(error);
  }
};

