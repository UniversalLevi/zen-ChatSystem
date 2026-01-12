import { ValidationResult } from '../types';
import { CommunityService, CommunityMemberService } from '../services';
import { UserService } from '../services';

const allow = (): ValidationResult => ({
  valid: true,
});

const reject = (code: string, error: string): ValidationResult => ({
  valid: false,
  code,
  error,
});

export async function canCreateCommunity(
  userId: string,
  userRole: string
): Promise<ValidationResult> {
  // Only admins and super admins can create communities
  if (userRole !== 'ADMIN' && userRole !== 'SUPER_ADMIN') {
    return reject('FORBIDDEN', 'Only admins can create communities');
  }
  return allow();
}

export async function canEditCommunity(
  userId: string,
  communityId: string,
  userRole: string
): Promise<ValidationResult> {
  try {
    const community = await CommunityService.getById(communityId);

    // Check if user is owner
    if (community.ownerId.toString() === userId) {
      return allow();
    }

    // Check if user is admin
    const membership = await CommunityMemberService.getMembership(communityId, userId);
    if (membership && (membership.role === 'admin' || membership.role === 'owner')) {
      return allow();
    }

    // Check if user is in admin array (legacy support)
    const isAdmin = community.admins.some((id) => id.toString() === userId);
    if (isAdmin) {
      return allow();
    }

    return reject('FORBIDDEN', 'Only owners and admins can edit communities');
  } catch (error) {
    return reject('COMMUNITY_NOT_FOUND', 'Community not found');
  }
}

export async function canDeleteCommunity(
  userId: string,
  communityId: string,
  userRole: string
): Promise<ValidationResult> {
  try {
    const community = await CommunityService.getById(communityId);

    // Only owner can delete
    if (community.ownerId.toString() === userId) {
      return allow();
    }

    return reject('FORBIDDEN', 'Only owner can delete community');
  } catch (error) {
    return reject('COMMUNITY_NOT_FOUND', 'Community not found');
  }
}

export async function canViewCommunity(
  userId: string | undefined,
  communityId: string,
  userRole?: string
): Promise<ValidationResult> {
  try {
    const canView = await CommunityService.canViewCommunity(communityId, userId, userRole);
    if (canView) {
      return allow();
    }
    return reject('FORBIDDEN', 'You do not have access to this community');
  } catch (error) {
    return reject('COMMUNITY_NOT_FOUND', 'Community not found');
  }
}

export async function canPost(
  userId: string,
  communityId: string,
  userRole?: string
): Promise<ValidationResult> {
  try {
    // Check if user can view community first
    const viewCheck = await canViewCommunity(userId, communityId, userRole);
    if (!viewCheck.valid) {
      return viewCheck;
    }

    // Check if user is a member and can post
    const canPost = await CommunityMemberService.canPost(communityId, userId);
    if (!canPost) {
      // Check specific reason
      const membership = await CommunityMemberService.getMembership(communityId, userId);
      if (!membership) {
        return reject('NOT_MEMBER', 'You must be a member to post');
      }
      if (membership.status === 'softbanned') {
        return reject('SOFTBANNED', 'You are banned from this community');
      }
      if (membership.status === 'timeout') {
        if (membership.timeoutUntil && membership.timeoutUntil > new Date()) {
          return reject('TIMED_OUT', 'You are currently timed out');
        }
      }
    }

    return allow();
  } catch (error) {
    return reject('COMMUNITY_NOT_FOUND', 'Community not found');
  }
}

export async function canModerate(
  userId: string,
  communityId: string,
  action: string,
  userRole?: string
): Promise<ValidationResult> {
  try {
    const community = await CommunityService.getById(communityId);

    // System admins and super admins can always moderate
    if (userRole === 'ADMIN' || userRole === 'SUPER_ADMIN') {
      return allow();
    }

    // Check if user is owner
    if (community.ownerId.toString() === userId) {
      return allow();
    }

    // Check membership and role
    const membership = await CommunityMemberService.getMembership(communityId, userId);
    if (!membership) {
      return reject('NOT_MEMBER', 'You must be a member to moderate');
    }

    // Owner can do everything
    if (membership.role === 'owner') {
      return allow();
    }

    // Admin can do everything except change ownership
    if (membership.role === 'admin') {
      if (action === 'transfer_ownership') {
        return reject('FORBIDDEN', 'Only owner can transfer ownership');
      }
      return allow();
    }

    // Moderator can delete posts/comments and timeout users
    if (membership.role === 'moderator') {
      const moderatorActions = ['delete_post', 'delete_comment', 'timeout'];
      if (moderatorActions.includes(action)) {
        return allow();
      }
      return reject('FORBIDDEN', 'Moderators cannot perform this action');
    }

    return reject('FORBIDDEN', 'You do not have permission to moderate');
  } catch (error) {
    return reject('COMMUNITY_NOT_FOUND', 'Community not found');
  }
}

export async function canPinPost(
  userId: string,
  communityId: string,
  userRole?: string
): Promise<ValidationResult> {
  // Only owners and admins can pin posts
  return canModerate(userId, communityId, 'pin_post', userRole);
}

export async function canManageRoles(
  userId: string,
  communityId: string,
  userRole?: string
): Promise<ValidationResult> {
  // Only owners and admins can manage roles
  return canModerate(userId, communityId, 'manage_roles', userRole);
}

