import { Types } from 'mongoose';
import { ChatRoom, IChatRoom, User } from '../models';
import { NotFoundError, ForbiddenError, BadRequestError } from '../utils/errors';
import { generateRoomKey } from '../utils/helpers';
import { ChatRoomService } from './ChatRoomService';
import { AuditService } from './AuditService';
import { log } from '../utils/logger';

export interface CreateGroupPayload {
  name: string;
  description?: string;
  participantIds?: string[]; // Initial members to add
}

export interface UpdateGroupPayload {
  name?: string;
  description?: string;
}

export class GroupService {
  /**
   * Create a new group chat
   * Only admins can create groups
   */
  static async createGroup(
    creatorId: string,
    payload: CreateGroupPayload
  ): Promise<IChatRoom> {
    const creator = await User.findById(creatorId);
    if (!creator) {
      throw new NotFoundError('Creator not found', 'USER_NOT_FOUND');
    }

    // Only admins and super admins can create groups
    if (creator.role !== 'ADMIN' && creator.role !== 'SUPER_ADMIN') {
      throw new ForbiddenError('Only admins can create groups', 'FORBIDDEN');
    }

    // Validate name
    if (!payload.name || payload.name.trim().length < 3) {
      throw new BadRequestError('Group name must be at least 3 characters', 'INVALID_NAME');
    }

    if (payload.name.length > 100) {
      throw new BadRequestError('Group name must be less than 100 characters', 'NAME_TOO_LONG');
    }

    // Generate unique room key
    const baseRoomKey = payload.name.toLowerCase().replace(/[^a-z0-9-]/g, '-').replace(/-+/g, '-');
    const roomKey = `group:${baseRoomKey}-${Date.now()}`;

    // Start with creator as participant
    const participants = [new Types.ObjectId(creatorId)];

    // Add initial participants if provided
    if (payload.participantIds && payload.participantIds.length > 0) {
      // Verify all users exist
      const users = await User.find({
        _id: { $in: payload.participantIds.map(id => new Types.ObjectId(id)) }
      });

      if (users.length !== payload.participantIds.length) {
        throw new BadRequestError('One or more users not found', 'USERS_NOT_FOUND');
      }

      // Add users to participants (avoid duplicates)
      const userIds = new Set(participants.map(p => p.toString()));
      for (const user of users) {
        if (!userIds.has(user._id.toString())) {
          participants.push(user._id);
        }
      }
    }

    // Create group chat room
    const group = await ChatRoom.create({
      type: 'group',
      roomKey,
      name: payload.name.trim(),
      description: payload.description?.trim(),
      isPublic: false,
      participants,
      groupOwner: new Types.ObjectId(creatorId),
      groupAdmins: [new Types.ObjectId(creatorId)], // Creator is admin by default
      isLocked: false,
      isMonitored: false,
      monitoringAdmins: [],
      lastMessageAt: new Date(),
    });

    // Audit log
    await AuditService.log({
      adminId: creatorId,
      action: 'create_room',
      details: { roomId: group._id.toString(), type: 'group', name: group.name },
      reason: 'Group created',
      chatRoomId: group._id.toString(),
    });

    log.info('Group created', {
      groupId: group._id.toString(),
      name: group.name,
      creatorId,
      participantCount: participants.length,
    });

    return group;
  }

  /**
   * Get group by ID
   */
  static async getGroupById(groupId: string): Promise<IChatRoom> {
    const group = await ChatRoom.findById(groupId).populate('participants', 'displayName username profilePicture');
    
    if (!group) {
      throw new NotFoundError('Group not found', 'GROUP_NOT_FOUND');
    }

    if (group.type !== 'group') {
      throw new BadRequestError('Room is not a group', 'NOT_A_GROUP');
    }

    return group;
  }

  /**
   * List all groups (for admins) or groups user is part of
   */
  static async listGroups(
    userId: string,
    userRole: string
  ): Promise<IChatRoom[]> {
    if (userRole === 'ADMIN' || userRole === 'SUPER_ADMIN') {
      // Admins and super admins can see all groups
      return ChatRoom.find({ type: 'group' })
        .populate('participants', 'displayName username profilePicture')
        .populate('groupOwner', 'displayName username profilePicture')
        .populate('groupAdmins', 'displayName username profilePicture')
        .sort({ lastMessageAt: -1, createdAt: -1 })
        .exec();
    } else {
      // Regular users can only see groups they're part of
      return ChatRoom.find({
        type: 'group',
        participants: new Types.ObjectId(userId),
      })
        .populate('participants', 'displayName username profilePicture')
        .populate('groupOwner', 'displayName username profilePicture')
        .populate('groupAdmins', 'displayName username profilePicture')
        .sort({ lastMessageAt: -1, createdAt: -1 })
        .exec();
    }
  }

  /**
   * Update group details (name, description)
   * Only group owner or admins can update
   */
  static async updateGroup(
    groupId: string,
    userId: string,
    payload: UpdateGroupPayload
  ): Promise<IChatRoom> {
    const group = await this.getGroupById(groupId);

    // Check if user is owner or admin
    const isOwner = group.groupOwner?.toString() === userId;
    const isAdmin = group.groupAdmins?.some(adminId => adminId.toString() === userId) || false;
    const user = await User.findById(userId);

    if (!isOwner && !isAdmin && user?.role !== 'ADMIN' && user?.role !== 'SUPER_ADMIN') {
      throw new ForbiddenError('Only group owner or admins can update group', 'FORBIDDEN');
    }

    if (payload.name !== undefined) {
      if (payload.name.trim().length < 3) {
        throw new BadRequestError('Group name must be at least 3 characters', 'INVALID_NAME');
      }
      if (payload.name.length > 100) {
        throw new BadRequestError('Group name must be less than 100 characters', 'NAME_TOO_LONG');
      }
      group.name = payload.name.trim();
    }

    if (payload.description !== undefined) {
      group.description = payload.description?.trim();
    }

    await group.save();

    log.info('Group updated', {
      groupId: group._id.toString(),
      updatedBy: userId,
    });

    return group;
  }

  /**
   * Add members to group
   * Only group owner or admins can add members
   */
  static async addMembers(
    groupId: string,
    userId: string,
    memberIds: string[]
  ): Promise<IChatRoom> {
    const group = await this.getGroupById(groupId);

    // Check if user is owner or admin
    const isOwner = group.groupOwner?.toString() === userId;
    const isAdmin = group.groupAdmins?.some(adminId => adminId.toString() === userId) || false;
    const user = await User.findById(userId);

    if (!isOwner && !isAdmin && user?.role !== 'ADMIN' && user?.role !== 'SUPER_ADMIN') {
      throw new ForbiddenError('Only group owner or admins can add members', 'FORBIDDEN');
    }

    if (!memberIds || memberIds.length === 0) {
      throw new BadRequestError('No members provided', 'NO_MEMBERS');
    }

    // Verify all users exist
    const users = await User.find({
      _id: { $in: memberIds.map(id => new Types.ObjectId(id)) }
    });

    if (users.length !== memberIds.length) {
      throw new BadRequestError('One or more users not found', 'USERS_NOT_FOUND');
    }

    // Add users to participants (avoid duplicates)
    const existingParticipantIds = new Set(
      group.participants.map(p => p.toString())
    );

    let addedCount = 0;
    for (const user of users) {
      if (!existingParticipantIds.has(user._id.toString())) {
        group.participants.push(user._id);
        addedCount++;
      }
    }

    if (addedCount === 0) {
      throw new BadRequestError('All users are already members', 'ALREADY_MEMBERS');
    }

    await group.save();

    // Audit log
    await AuditService.log({
      adminId: userId,
      action: 'participant_added',
      details: { 
        roomId: group._id.toString(), 
        addedUserIds: memberIds,
        addedCount 
      },
      reason: 'Members added to group',
      chatRoomId: group._id.toString(),
    });

    log.info('Members added to group', {
      groupId: group._id.toString(),
      addedBy: userId,
      addedCount,
    });

    return group.populate('participants', 'displayName username profilePicture');
  }

  /**
   * Remove members from group
   * Only group owner or admins can remove members
   * Group owner cannot be removed
   */
  static async removeMembers(
    groupId: string,
    userId: string,
    memberIds: string[]
  ): Promise<IChatRoom> {
    const group = await this.getGroupById(groupId);

    // Check if user is owner or admin
    const isOwner = group.groupOwner?.toString() === userId;
    const isAdmin = group.groupAdmins?.some(adminId => adminId.toString() === userId) || false;
    const user = await User.findById(userId);

    if (!isOwner && !isAdmin && user?.role !== 'ADMIN' && user?.role !== 'SUPER_ADMIN') {
      throw new ForbiddenError('Only group owner or admins can remove members', 'FORBIDDEN');
    }

    if (!memberIds || memberIds.length === 0) {
      throw new BadRequestError('No members provided', 'NO_MEMBERS');
    }

    // Prevent removing the group owner
    if (memberIds.includes(group.groupOwner?.toString() || '')) {
      throw new BadRequestError('Cannot remove group owner', 'CANNOT_REMOVE_OWNER');
    }

    // Remove users from participants
    const memberObjectIds = memberIds.map(id => new Types.ObjectId(id));
    group.participants = group.participants.filter(
      participantId => !memberObjectIds.some(id => id.equals(participantId))
    );

    // Also remove from admins if they were admins
    if (group.groupAdmins) {
      group.groupAdmins = group.groupAdmins.filter(
        adminId => !memberObjectIds.some(id => id.equals(adminId))
      );
    }

    await group.save();

    // Audit log
    await AuditService.log({
      adminId: userId,
      action: 'participant_removed',
      details: { 
        roomId: group._id.toString(), 
        removedUserIds: memberIds 
      },
      reason: 'Members removed from group',
      chatRoomId: group._id.toString(),
    });

    log.info('Members removed from group', {
      groupId: group._id.toString(),
      removedBy: userId,
      removedCount: memberIds.length,
    });

    return group.populate('participants', 'displayName username profilePicture');
  }

  /**
   * Add group admin
   * Only group owner can add admins
   */
  static async addGroupAdmin(
    groupId: string,
    userId: string,
    adminId: string
  ): Promise<IChatRoom> {
    const group = await this.getGroupById(groupId);

    // Only owner can add admins
    if (group.groupOwner?.toString() !== userId) {
      throw new ForbiddenError('Only group owner can add admins', 'FORBIDDEN');
    }

    // Verify user exists and is a member
    const user = await User.findById(adminId);
    if (!user) {
      throw new NotFoundError('User not found', 'USER_NOT_FOUND');
    }

    const isMember = group.participants.some(
      p => p.toString() === adminId
    );

    if (!isMember) {
      throw new BadRequestError('User must be a group member before becoming admin', 'NOT_A_MEMBER');
    }

    // Add to admins if not already an admin
    if (!group.groupAdmins) {
      group.groupAdmins = [];
    }

    const isAlreadyAdmin = group.groupAdmins.some(
      a => a.toString() === adminId
    );

    if (isAlreadyAdmin) {
      throw new BadRequestError('User is already a group admin', 'ALREADY_ADMIN');
    }

    group.groupAdmins.push(new Types.ObjectId(adminId));
    await group.save();

    log.info('Group admin added', {
      groupId: group._id.toString(),
      addedBy: userId,
      newAdminId: adminId,
    });

    return group.populate('groupAdmins', 'displayName username profilePicture');
  }

  /**
   * Remove group admin
   * Only group owner can remove admins
   */
  static async removeGroupAdmin(
    groupId: string,
    userId: string,
    adminId: string
  ): Promise<IChatRoom> {
    const group = await this.getGroupById(groupId);

    // Only owner can remove admins
    if (group.groupOwner?.toString() !== userId) {
      throw new ForbiddenError('Only group owner can remove admins', 'FORBIDDEN');
    }

    if (!group.groupAdmins) {
      group.groupAdmins = [];
    }

    group.groupAdmins = group.groupAdmins.filter(
      a => a.toString() !== adminId
    );

    await group.save();

    log.info('Group admin removed', {
      groupId: group._id.toString(),
      removedBy: userId,
      removedAdminId: adminId,
    });

    return group.populate('groupAdmins', 'displayName username profilePicture');
  }

  /**
   * Delete group
   * Only group owner or system admin can delete
   */
  static async deleteGroup(
    groupId: string,
    userId: string
  ): Promise<void> {
    const group = await this.getGroupById(groupId);

    const isOwner = group.groupOwner?.toString() === userId;
    const user = await User.findById(userId);

    if (!isOwner && user?.role !== 'ADMIN' && user?.role !== 'SUPER_ADMIN') {
      throw new ForbiddenError('Only group owner or system admin can delete group', 'FORBIDDEN');
    }

    // Use ChatRoomService to delete (handles messages cleanup)
    await ChatRoomService.deleteRoom(groupId, userId);

    log.info('Group deleted', {
      groupId,
      deletedBy: userId,
    });
  }

  /**
   * Leave group
   * Members can leave, but owner cannot leave (must delete group)
   */
  static async leaveGroup(
    groupId: string,
    userId: string
  ): Promise<void> {
    const group = await this.getGroupById(groupId);

    // Prevent owner from leaving
    if (group.groupOwner?.toString() === userId) {
      throw new BadRequestError('Group owner cannot leave. Please delete the group instead.', 'OWNER_CANNOT_LEAVE');
    }

    // Remove from participants
    group.participants = group.participants.filter(
      p => p.toString() !== userId
    );

    // Remove from admins if they were an admin
    if (group.groupAdmins) {
      group.groupAdmins = group.groupAdmins.filter(
        a => a.toString() !== userId
      );
    }

    await group.save();

    log.info('User left group', {
      groupId: group._id.toString(),
      userId,
    });
  }
}

