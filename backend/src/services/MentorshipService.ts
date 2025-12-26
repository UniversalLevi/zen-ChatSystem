import { Types } from 'mongoose';
import { MentorshipSession, IMentorshipSession, User, ChatRoom } from '../models';
import { MentorshipStatus } from '../types';
import { NotFoundError, ForbiddenError, BadRequestError } from '../utils/errors';
import { ChatRoomService } from './ChatRoomService';
import { SystemMessageService } from './SystemMessageService';
import { AuditService } from './AuditService';

export interface CreateSessionPayload {
  adminId: string;
  userId: string;
  scheduledStartTime: Date;
  adminNotes?: string;
}

export class MentorshipService {
  static async createSession(payload: CreateSessionPayload): Promise<IMentorshipSession> {
    // Verify admin
    const admin = await User.findById(payload.adminId);
    if (!admin || (admin.role !== 'ADMIN' && admin.role !== 'SUPER_ADMIN')) {
      throw new ForbiddenError('Only admins can create mentorship sessions', 'FORBIDDEN');
    }

    // Verify user and check if mentorship is enabled
    const user = await User.findById(payload.userId);
    if (!user) {
      throw new NotFoundError('User not found', 'USER_NOT_FOUND');
    }
    if (!user.permissions.mentorshipEnabled) {
      throw new ForbiddenError('Mentorship not enabled for this user', 'MENTORSHIP_DISABLED');
    }

    // Create session first to get ID for room
    const session = new MentorshipSession({
      adminId: new Types.ObjectId(payload.adminId),
      userId: new Types.ObjectId(payload.userId),
      status: 'scheduled',
      scheduledStartTime: payload.scheduledStartTime,
      adminNotes: payload.adminNotes || '',
      messageCount: 0,
    });

    // Create mentorship room
    const room = await ChatRoomService.createMentorshipRoom(
      payload.adminId,
      payload.userId,
      session._id.toString()
    );

    session.chatRoomId = room._id;
    await session.save();

    return session;
  }

  static async getById(sessionId: string): Promise<IMentorshipSession> {
    const session = await MentorshipSession.findById(sessionId)
      .populate('adminId', 'displayName email')
      .populate('userId', 'displayName email');
    
    if (!session) {
      throw new NotFoundError('Mentorship session not found', 'SESSION_NOT_FOUND');
    }
    return session;
  }

  static async getByRoomId(roomId: string | Types.ObjectId): Promise<IMentorshipSession | null> {
    return MentorshipSession.findOne({ chatRoomId: new Types.ObjectId(roomId.toString()) });
  }

  static async getAllSessions(
    filters?: { adminId?: string; userId?: string; status?: MentorshipStatus },
    page: number = 1,
    limit: number = 20
  ): Promise<{ sessions: IMentorshipSession[]; total: number }> {
    const query: Record<string, unknown> = {};

    if (filters?.adminId) {
      query.adminId = new Types.ObjectId(filters.adminId);
    }
    if (filters?.userId) {
      query.userId = new Types.ObjectId(filters.userId);
    }
    if (filters?.status) {
      query.status = filters.status;
    }

    const total = await MentorshipSession.countDocuments(query);
    const sessions = await MentorshipSession.find(query)
      .populate('adminId', 'displayName email')
      .populate('userId', 'displayName email')
      .skip((page - 1) * limit)
      .limit(limit)
      .sort({ scheduledStartTime: -1 });

    return { sessions, total };
  }

  static async updateStatus(
    sessionId: string,
    newStatus: MentorshipStatus,
    adminId: string
  ): Promise<IMentorshipSession> {
    const session = await this.getById(sessionId);

    // Verify admin owns this session
    if (session.adminId.toString() !== adminId) {
      throw new ForbiddenError('Not authorized to modify this session', 'FORBIDDEN');
    }

    const room = await ChatRoomService.getById(session.chatRoomId.toString());

    // Handle status transitions
    switch (newStatus) {
      case 'active':
        if (session.status !== 'scheduled' && session.status !== 'paused') {
          throw new BadRequestError('Cannot start session in current state', 'INVALID_STATE');
        }
        session.actualStartTime = session.actualStartTime || new Date();
        await SystemMessageService.createSystemMessage(
          session.chatRoomId,
          'mentorship',
          'SESSION_STARTED'
        );
        break;

      case 'paused':
        if (session.status !== 'active') {
          throw new BadRequestError('Can only pause active sessions', 'INVALID_STATE');
        }
        await SystemMessageService.createSystemMessage(
          session.chatRoomId,
          'mentorship',
          'SESSION_PAUSED'
        );
        break;

      case 'ended':
        if (session.status === 'ended') {
          throw new BadRequestError('Session already ended', 'INVALID_STATE');
        }
        session.endTime = new Date();
        
        // Lock the room
        await ChatRoomService.lockRoom(
          session.chatRoomId.toString(),
          'Mentorship session ended',
          adminId
        );
        
        await SystemMessageService.createSystemMessage(
          session.chatRoomId,
          'mentorship',
          'SESSION_ENDED'
        );

        // Audit log
        await AuditService.log({
          adminId,
          targetUserId: session.userId.toString(),
          action: 'mentorship_ended',
          details: { sessionId, messageCount: session.messageCount },
          reason: 'Mentorship session ended',
          chatRoomId: session.chatRoomId.toString(),
        });
        break;
    }

    session.status = newStatus;
    await session.save();

    return session;
  }

  static async updateNotes(
    sessionId: string,
    notes: string,
    adminId: string
  ): Promise<IMentorshipSession> {
    const session = await this.getById(sessionId);

    if (session.adminId.toString() !== adminId) {
      throw new ForbiddenError('Not authorized to modify this session', 'FORBIDDEN');
    }

    session.adminNotes = notes;
    await session.save();

    return session;
  }

  static async incrementMessageCount(sessionId: string): Promise<void> {
    await MentorshipSession.findByIdAndUpdate(sessionId, {
      $inc: { messageCount: 1 },
    });
  }

  static async exportSession(sessionId: string, adminId: string): Promise<{
    session: IMentorshipSession;
    messages: unknown[];
  }> {
    const session = await this.getById(sessionId);

    if (session.adminId.toString() !== adminId) {
      throw new ForbiddenError('Not authorized to export this session', 'FORBIDDEN');
    }

    const { Message } = await import('../models');
    const messages = await Message.find({
      chatRoomId: session.chatRoomId,
      deletedAt: null,
    })
      .populate('senderId', 'displayName profilePicture')
      .sort({ createdAt: 1 });

    return { session, messages };
  }

  static async isSessionActive(roomId: string): Promise<boolean> {
    const session = await this.getByRoomId(roomId);
    return session?.status === 'active';
  }
}

