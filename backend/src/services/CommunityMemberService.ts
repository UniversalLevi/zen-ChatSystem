import { Types } from 'mongoose';
import { CommunityMember, ICommunityMember, Community, User } from '../models';
import { CommunityMemberRole, CommunityMemberStatus } from '../types';
import { NotFoundError, BadRequestError, ForbiddenError, PaymentRequiredError } from '../utils/errors';
import { log } from '../utils/logger';
import { CommunityService } from './CommunityService';
import { PaymentService } from './PaymentService';

export class CommunityMemberService {
  static async getMembership(
    communityId: string | Types.ObjectId,
    userId: string | Types.ObjectId
  ): Promise<ICommunityMember | null> {
    return CommunityMember.findOne({
      communityId: new Types.ObjectId(communityId),
      userId: new Types.ObjectId(userId),
    });
  }

  static async getMembershipOrThrow(
    communityId: string | Types.ObjectId,
    userId: string | Types.ObjectId
  ): Promise<ICommunityMember> {
    const membership = await this.getMembership(communityId, userId);
    if (!membership) {
      throw new NotFoundError('Membership not found', 'MEMBERSHIP_NOT_FOUND');
    }
    return membership;
  }

  static async joinCommunity(communityId: string, userId: string): Promise<ICommunityMember> {
    const community = await CommunityService.getById(communityId);

    // Check if already a member
    const existing = await this.getMembership(communityId, userId);
    if (existing) {
      // If softbanned, don't allow rejoin
      if (existing.status === 'softbanned') {
        throw new ForbiddenError('You are banned from this community', 'SOFTBANNED');
      }
      // If already active, return existing
      if (existing.status === 'active') {
        return existing;
      }
      // Reactivate if timeout expired
      if (existing.status === 'timeout') {
        if (existing.timeoutUntil && existing.timeoutUntil > new Date()) {
          throw new ForbiddenError('You are currently timed out', 'TIMED_OUT');
        }
        existing.status = 'active';
        existing.timeoutUntil = undefined;
        await existing.save();
        return existing;
      }
    }

    // Check if community is paid and verify payment
    if (community.isPaid) {
      const payment = await PaymentService.getUserPaymentsForCommunity(communityId, userId);
      if (!payment || payment.status !== 'completed') {
        throw new PaymentRequiredError(
          'Payment required to join this community',
          'PAYMENT_REQUIRED'
        );
      }
    }

    // Check visibility for private communities
    // For paid communities, always auto-approve (payment = approval)
    // For non-paid private communities, check autoApprove setting
    const isPrivate = community.visibility === 'private';
    const initialStatus = (isPrivate && !community.isPaid && !community.autoApprove) ? 'pending' : 'active';

    // Create membership - handle duplicate key error gracefully
    let membership: ICommunityMember;
    try {
      membership = await CommunityMember.create({
        communityId: community._id,
        userId: new Types.ObjectId(userId),
        role: 'member',
        status: initialStatus,
        joinedAt: new Date(),
      });
    } catch (error: any) {
      // If duplicate key error (membership already exists), fetch existing membership
      if (error.code === 11000 || error.code === 'E11000') {
        const existingMembership = await this.getMembership(communityId, userId);
        if (existingMembership) {
          // Update status if it was pending and should be active
          if (existingMembership.status === 'pending' && initialStatus === 'active') {
            existingMembership.status = 'active';
            await existingMembership.save();
          }
          return existingMembership;
        }
      }
      throw error;
    }

    log.info(isPrivate && !community.autoApprove ? 'User requested to join community' : 'User joined community', {
      communityId: community._id.toString(),
      userId,
      status: initialStatus,
    });

    return membership;
  }

  static async leaveCommunity(communityId: string, userId: string): Promise<void> {
    const community = await CommunityService.getById(communityId);

    // Owner cannot leave (must delete community or transfer ownership)
    if (community.ownerId.toString() === userId) {
      throw new BadRequestError('Owner cannot leave community', 'OWNER_CANNOT_LEAVE');
    }

    const membership = await this.getMembershipOrThrow(communityId, userId);

    // Remove from admin/moderator lists if applicable
    if (membership.role === 'admin') {
      community.admins = community.admins.filter(
        (id) => id.toString() !== userId
      ) as Types.ObjectId[];
      await community.save();
    }

    if (membership.role === 'moderator') {
      community.moderators = community.moderators.filter(
        (id) => id.toString() !== userId
      ) as Types.ObjectId[];
      await community.save();
    }

    // Delete membership
    await CommunityMember.deleteOne({ _id: membership._id });

    log.info('User left community', {
      communityId: community._id.toString(),
      userId,
    });
  }

  static async updateMemberRole(
    communityId: string,
    targetUserId: string,
    newRole: CommunityMemberRole,
    moderatorId: string
  ): Promise<ICommunityMember> {
    const community = await CommunityService.getById(communityId);
    const membership = await this.getMembershipOrThrow(communityId, targetUserId);

    // Get moderator membership
    const moderatorMembership = await this.getMembershipOrThrow(communityId, moderatorId);

    // Check permissions
    const isOwner = community.ownerId.toString() === moderatorId;
    const isAdmin = moderatorMembership.role === 'admin' || moderatorMembership.role === 'owner';

    // Only owner and admins can change roles
    if (!isOwner && !isAdmin) {
      throw new ForbiddenError('Only owners and admins can change roles', 'FORBIDDEN');
    }

    // Cannot change owner role
    if (membership.role === 'owner') {
      throw new BadRequestError('Cannot change owner role', 'CANNOT_CHANGE_OWNER');
    }

    // Cannot set someone as owner (ownership transfer would be separate)
    if (newRole === 'owner') {
      throw new BadRequestError('Cannot set role to owner', 'CANNOT_SET_OWNER');
    }

    // Update role
    const oldRole = membership.role;
    membership.role = newRole;
    await membership.save();

    // Update community admin/moderator arrays
    if (oldRole === 'admin' && newRole !== 'admin') {
      community.admins = community.admins.filter(
        (id) => id.toString() !== targetUserId
      ) as Types.ObjectId[];
    } else if (oldRole !== 'admin' && newRole === 'admin') {
      if (!community.admins.some((id) => id.toString() === targetUserId)) {
        community.admins.push(new Types.ObjectId(targetUserId));
      }
    }

    if (oldRole === 'moderator' && newRole !== 'moderator') {
      community.moderators = community.moderators.filter(
        (id) => id.toString() !== targetUserId
      ) as Types.ObjectId[];
    } else if (oldRole !== 'moderator' && newRole === 'moderator') {
      if (!community.moderators.some((id) => id.toString() === targetUserId)) {
        community.moderators.push(new Types.ObjectId(targetUserId));
      }
    }

    await community.save();

    log.info('Member role updated', {
      communityId: community._id.toString(),
      targetUserId,
      oldRole,
      newRole,
      updatedBy: moderatorId,
    });

    return membership;
  }

  static async listMembers(
    communityId: string,
    filters: {
      role?: CommunityMemberRole;
      status?: CommunityMemberStatus;
      search?: string;
    } = {},
    page: number = 1,
    limit: number = 50
  ): Promise<{ members: ICommunityMember[]; total: number }> {
    await CommunityService.getById(communityId);

    const query: Record<string, unknown> = {
      communityId: new Types.ObjectId(communityId),
    };

    if (filters.role) {
      query.role = filters.role;
    }

    if (filters.status) {
      query.status = filters.status;
    }

    const total = await CommunityMember.countDocuments(query);

    let membersQuery = CommunityMember.find(query)
      .populate('userId', 'displayName username profilePicture')
      .sort({ joinedAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit);

    const members = await membersQuery;

    // Filter by search if provided (client-side filtering on populated user data)
    let filteredMembers = members;
    if (filters.search) {
      filteredMembers = members.filter((member) => {
        const user = member.userId as any;
        if (!user) return false;
        const searchLower = filters.search!.toLowerCase();
        return (
          user.displayName?.toLowerCase().includes(searchLower) ||
          user.username?.toLowerCase().includes(searchLower)
        );
      });
    }

    return { members: filteredMembers, total };
  }

  static async canPost(communityId: string, userId: string): Promise<boolean> {
    const membership = await this.getMembership(communityId, userId);

    if (!membership) {
      return false;
    }

    // Check if softbanned
    if (membership.status === 'softbanned') {
      return false;
    }

    // Check if timed out
    if (membership.status === 'timeout') {
      if (membership.timeoutUntil && membership.timeoutUntil > new Date()) {
        return false;
      }
      // Timeout expired, update status
      membership.status = 'active';
      membership.timeoutUntil = undefined;
      await membership.save();
    }

    return membership.status === 'active';
  }

  static async getMemberRole(
    communityId: string | Types.ObjectId,
    userId: string | Types.ObjectId
  ): Promise<CommunityMemberRole | null> {
    const membership = await this.getMembership(communityId, userId);
    if (!membership) {
      return null;
    }
    return membership.role;
  }

  static async isModeratorOrAbove(
    communityId: string | Types.ObjectId,
    userId: string | Types.ObjectId
  ): Promise<boolean> {
    const community = await CommunityService.getById(communityId);

    // Check if owner
    if (community.ownerId.toString() === userId.toString()) {
      return true;
    }

    const membership = await this.getMembership(communityId, userId);
    if (!membership) {
      return false;
    }

    return membership.role === 'admin' || membership.role === 'moderator' || membership.role === 'owner';
  }

  static async approveJoinRequest(
    communityId: string,
    targetUserId: string,
    moderatorId: string
  ): Promise<ICommunityMember> {
    const community = await CommunityService.getById(communityId);
    const membership = await this.getMembershipOrThrow(communityId, targetUserId);

    // Check permissions
    const moderatorMembership = await this.getMembershipOrThrow(communityId, moderatorId);
    const isOwner = community.ownerId.toString() === moderatorId;
    const isAdmin = moderatorMembership.role === 'admin' || moderatorMembership.role === 'owner';

    if (!isOwner && !isAdmin) {
      throw new ForbiddenError('Only owners and admins can approve requests', 'FORBIDDEN');
    }

    if (membership.status !== 'pending') {
      throw new BadRequestError('Membership is not pending', 'NOT_PENDING');
    }

    membership.status = 'active';
    await membership.save();

    log.info('Join request approved', {
      communityId: community._id.toString(),
      targetUserId,
      approvedBy: moderatorId,
    });

    return membership;
  }

  static async rejectJoinRequest(
    communityId: string,
    targetUserId: string,
    moderatorId: string
  ): Promise<void> {
    const community = await CommunityService.getById(communityId);
    const membership = await this.getMembershipOrThrow(communityId, targetUserId);

    // Check permissions
    const moderatorMembership = await this.getMembershipOrThrow(communityId, moderatorId);
    const isOwner = community.ownerId.toString() === moderatorId;
    const isAdmin = moderatorMembership.role === 'admin' || moderatorMembership.role === 'owner';

    if (!isOwner && !isAdmin) {
      throw new ForbiddenError('Only owners and admins can reject requests', 'FORBIDDEN');
    }

    if (membership.status !== 'pending') {
      throw new BadRequestError('Membership is not pending', 'NOT_PENDING');
    }

    await CommunityMember.deleteOne({ _id: membership._id });

    log.info('Join request rejected', {
      communityId: community._id.toString(),
      targetUserId,
      rejectedBy: moderatorId,
    });
  }

  static async getPendingRequests(
    communityId: string,
    page: number = 1,
    limit: number = 50
  ): Promise<{ members: ICommunityMember[]; total: number }> {
    await CommunityService.getById(communityId);

    const query = {
      communityId: new Types.ObjectId(communityId),
      status: 'pending',
    };

    const total = await CommunityMember.countDocuments(query);

    const members = await CommunityMember.find(query)
      .populate('userId', 'displayName username profilePicture')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit);

    return { members, total };
  }
}

