import { Request, Response, NextFunction } from 'express';
import { DMService } from '../services/DMService';
import { UserService } from '../services/UserService';
import { AuthenticatedRequest } from '../types';
import { log } from '../utils/logger';

export const getConversations = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const userId = req.user!.userId;
    const conversations = await DMService.getConversations(userId);
    const unreadCounts = await DMService.getUnreadCountsByConversation(userId);

    const conversationsWithUnread = conversations.map((conv) => {
      const convObj = conv.toObject();
      return {
        ...convObj,
        unreadCount: unreadCounts.get(conv._id.toString()) || 0,
      };
    });

    res.json({
      success: true,
      data: conversationsWithUnread,
    });
  } catch (error) {
    next(error);
  }
};

export const createConversation = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const userId = req.user!.userId;
    const { username, targetUserId } = req.body;

    let targetUser;

    // Accept either username or targetUserId
    if (targetUserId) {
      // Direct userId lookup (preferred for users without username)
      try {
        targetUser = await UserService.getById(targetUserId);
      } catch {
        res.status(404).json({
          success: false,
          error: 'User not found',
        });
        return;
      }
    } else if (username) {
      // Find user by username, displayName, or email (fallback)
      targetUser = await UserService.findByUsernameOrDisplayName(username);
      if (!targetUser) {
        res.status(404).json({
          success: false,
          error: 'User not found',
        });
        return;
      }
    } else {
      res.status(400).json({
        success: false,
        error: 'Either username or targetUserId is required',
      });
      return;
    }

    if (targetUser._id.toString() === userId) {
      res.status(400).json({
        success: false,
        error: 'Cannot create conversation with yourself',
      });
      return;
    }

    const conversation = await DMService.getOrCreateConversation(userId, targetUser._id.toString());

    const populated = await conversation.populate('participants', 'displayName username profilePicture');

    // Fetch user info for logging
    let userDisplayName = userId;
    let userUsername: string | undefined;
    let targetUserName: string | undefined;
    try {
      const user = await UserService.getById(userId);
      userDisplayName = user.displayName;
      userUsername = user.username;
      targetUserName = targetUser.username ? `@${targetUser.username}` : targetUser.displayName;
    } catch (error) {
      // Continue with IDs if fetch fails
    }

    log.dm('conversation_created', conversation._id.toString(), userId, {
      targetUserId: targetUser._id.toString(),
      targetUsername: username,
      userDisplayName,
      username: userUsername,
      targetUserName,
    });

    res.status(201).json({
      success: true,
      data: populated,
    });
  } catch (error) {
    next(error);
  }
};

export const getMessages = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { id } = req.params;
    const userId = req.user!.userId;
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 10000;  // Pagination limit (how many messages to load per page) - NOT a sending limit

    const { messages, total } = await DMService.getMessages(id, userId, page, limit);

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

export const sendMessage = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { id } = req.params;
    const userId = req.user!.userId;
    const { content, attachments } = req.body;

    const message = await DMService.sendMessage(id, userId, content || '', attachments);

    const populated = await message.populate('senderId', 'displayName username profilePicture role');

    // Fetch user info for logging
    let userDisplayName = userId;
    let username: string | undefined;
    try {
      const user = await UserService.getById(userId);
      userDisplayName = user.displayName;
      username = user.username;
    } catch (error) {
      // Continue with IDs if fetch fails
    }

    log.dm('message_sent_via_api', id, userId, {
      messageId: message._id.toString(),
      hasContent: !!content,
      hasAttachments: !!(attachments && attachments.length > 0),
      userDisplayName,
      username,
      contentPreview: content?.substring(0, 100),
    });

    res.status(201).json({
      success: true,
      data: populated,
    });
  } catch (error) {
    next(error);
  }
};

export const markAsRead = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { id } = req.params;
    const userId = req.user!.userId;

    await DMService.markAsRead(id, userId);

    // Fetch user info for logging
    let userDisplayName = userId;
    try {
      const user = await UserService.getById(userId);
      userDisplayName = user.displayName;
    } catch (error) {
      // Continue with ID if fetch fails
    }

    log.dm('marked_as_read', id, userId, {
      userDisplayName,
    });

    res.json({
      success: true,
      message: 'Messages marked as read',
    });
  } catch (error) {
    next(error);
  }
};

export const editMessage = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { id } = req.params;
    const userId = req.user!.userId;
    const { content } = req.body;

    if (!content || !content.trim()) {
      res.status(400).json({
        success: false,
        error: 'Content is required',
      });
      return;
    }

    const message = await DMService.editMessage(id, userId, content);

    // Fetch user info for logging
    let userDisplayName = userId;
    try {
      const user = await UserService.getById(userId);
      userDisplayName = user.displayName;
    } catch (error) {
      // Continue with ID if fetch fails
    }

    log.dm('message_edited', message.conversationId.toString(), userId, {
      messageId: id,
      userDisplayName,
    });

    res.json({
      success: true,
      data: message,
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

    // Get message before deleting to log conversationId
    const { DirectMessage } = await import('../models');
    const messageBeforeDelete = await DirectMessage.findById(id);
    
    await DMService.deleteMessage(id, userId);

    if (messageBeforeDelete) {
      // Fetch user info for logging
      let userDisplayName = userId;
      try {
        const user = await UserService.getById(userId);
        userDisplayName = user.displayName;
      } catch (error) {
        // Continue with ID if fetch fails
      }

      log.dm('message_deleted', messageBeforeDelete.conversationId.toString(), userId, {
        messageId: id,
        userDisplayName,
      });
    }

    res.json({
      success: true,
      message: 'Message deleted',
    });
  } catch (error) {
    next(error);
  }
};

// Admin methods
export const getAllConversations = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const conversations = await DMService.getAllConversations();
    res.json({
      success: true,
      data: conversations,
    });
  } catch (error) {
    next(error);
  }
};

export const getConversationMessagesForAdmin = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { conversationId } = req.params;
    const messages = await DMService.getConversationMessagesForAdmin(conversationId);

    res.json({
      success: true,
      data: messages,
    });
  } catch (error) {
    next(error);
  }
};

