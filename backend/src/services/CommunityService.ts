import { Types } from 'mongoose';
import { Community, ICommunity, CommunityMember } from '../models';
import { CommunityVisibility } from '../types';
import { NotFoundError, BadRequestError, ForbiddenError } from '../utils/errors';
import { log } from '../utils/logger';

export interface CreateCommunityPayload {
  name: string;
  description?: string;
  coverImage?: string;
  visibility?: CommunityVisibility;
  rules?: string;
  autoApprove?: boolean;
  isPaid?: boolean;
  price?: number;
  currency?: string;
}

export interface UpdateCommunityPayload {
  name?: string;
  description?: string;
  coverImage?: string;
  visibility?: CommunityVisibility;
  rules?: string;
  autoApprove?: boolean;
  isPaid?: boolean;
  price?: number;
  currency?: string;
}

export class CommunityService {
  /**
   * Generate a unique slug from community name
   */
  private static generateSlug(name: string): string {
    let slug = name
      .toLowerCase()
      .trim()
      .replace(/[^\w\s-]/g, '') // Remove special characters
      .replace(/\s+/g, '-') // Replace spaces with hyphens
      .replace(/-+/g, '-'); // Replace multiple hyphens with single

    return slug;
  }

  /**
   * Ensure slug is unique by appending number if needed
   */
  private static async ensureUniqueSlug(baseSlug: string): Promise<string> {
    let slug = baseSlug;
    let counter = 1;

    while (await Community.findOne({ slug })) {
      slug = `${baseSlug}-${counter}`;
      counter++;
    }

    return slug;
  }

  static async createCommunity(
    ownerId: string,
    payload: CreateCommunityPayload
  ): Promise<ICommunity> {
    // Validate name
    if (!payload.name || payload.name.trim().length < 3) {
      throw new BadRequestError('Community name must be at least 3 characters', 'INVALID_NAME');
    }

    if (payload.name.length > 100) {
      throw new BadRequestError('Community name must be less than 100 characters', 'NAME_TOO_LONG');
    }

    // Generate unique slug
    const baseSlug = this.generateSlug(payload.name);
    const slug = await this.ensureUniqueSlug(baseSlug);

    // Validate payment fields if isPaid is true
    if (payload.isPaid && (!payload.price || payload.price <= 0)) {
      throw new BadRequestError('Price is required for paid communities', 'PRICE_REQUIRED');
    }

    // Create community
    const community = await Community.create({
      name: payload.name.trim(),
      slug,
      description: payload.description?.trim(),
      autoApprove: payload.autoApprove ?? false,
      coverImage: payload.coverImage,
      ownerId: new Types.ObjectId(ownerId),
      admins: [],
      moderators: [],
      visibility: payload.visibility || 'public',
      rules: payload.rules?.trim(),
      isPaid: payload.isPaid ?? false,
      price: payload.isPaid ? payload.price : undefined,
      currency: payload.currency || 'INR',
    });

    // Create owner membership
    await CommunityMember.create({
      communityId: community._id,
      userId: new Types.ObjectId(ownerId),
      role: 'owner',
      status: 'active',
      joinedAt: new Date(),
    });

    log.info('Community created', {
      communityId: community._id.toString(),
      slug: community.slug,
      ownerId,
    });

    return community;
  }

  static async getById(communityId: string | Types.ObjectId): Promise<ICommunity> {
    const community = await Community.findById(communityId);
    if (!community) {
      throw new NotFoundError('Community not found', 'COMMUNITY_NOT_FOUND');
    }
    return community;
  }

  static async getBySlug(slug: string): Promise<ICommunity> {
    const community = await Community.findOne({ slug: slug.toLowerCase() });
    if (!community) {
      throw new NotFoundError('Community not found', 'COMMUNITY_NOT_FOUND');
    }
    return community;
  }

  static async listCommunities(
    filters: {
      visibility?: CommunityVisibility;
      search?: string;
      ownerId?: string;
    } = {},
    page: number = 1,
    limit: number = 20
  ): Promise<{ communities: ICommunity[]; total: number }> {
    const query: Record<string, unknown> = {};

    if (filters.visibility) {
      query.visibility = filters.visibility;
    }

    if (filters.ownerId) {
      query.ownerId = new Types.ObjectId(filters.ownerId);
    }

    if (filters.search) {
      query.$or = [
        { name: { $regex: filters.search, $options: 'i' } },
        { description: { $regex: filters.search, $options: 'i' } },
      ];
    }

    const total = await Community.countDocuments(query);
    const communities = await Community.find(query)
      .populate('ownerId', 'displayName username profilePicture')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit);

    return { communities, total };
  }

  static async updateCommunity(
    communityId: string,
    userId: string,
    payload: UpdateCommunityPayload
  ): Promise<ICommunity> {
    const community = await this.getById(communityId);

    // Check if user can edit (owner or admin)
    const isOwner = community.ownerId.toString() === userId;
    const isAdmin = community.admins.some((id) => id.toString() === userId);

    if (!isOwner && !isAdmin) {
      throw new ForbiddenError('Only owners and admins can edit communities', 'FORBIDDEN');
    }

    // Update fields
    if (payload.name !== undefined) {
      if (payload.name.trim().length < 3) {
        throw new BadRequestError('Community name must be at least 3 characters', 'INVALID_NAME');
      }
      if (payload.name.length > 100) {
        throw new BadRequestError('Community name must be less than 100 characters', 'NAME_TOO_LONG');
      }
      community.name = payload.name.trim();

      // Regenerate slug if name changed
      const baseSlug = this.generateSlug(payload.name);
      community.slug = await this.ensureUniqueSlug(baseSlug);
    }

    if (payload.description !== undefined) {
      community.description = payload.description?.trim();
    }

    if (payload.coverImage !== undefined) {
      community.coverImage = payload.coverImage;
    }

    if (payload.visibility !== undefined) {
      // Only owner can change visibility
      if (!isOwner) {
        throw new ForbiddenError('Only owner can change community visibility', 'FORBIDDEN');
      }
      community.visibility = payload.visibility;
    }
    if (payload.autoApprove !== undefined) {
      community.autoApprove = payload.autoApprove;
    }

    if (payload.rules !== undefined) {
      community.rules = payload.rules?.trim();
    }

    // Handle payment fields
    if (payload.isPaid !== undefined) {
      // Only allow paid communities for private communities
      if (payload.isPaid && community.visibility !== 'private') {
        throw new BadRequestError('Paid communities can only be private', 'PAID_MUST_BE_PRIVATE');
      }
      community.isPaid = payload.isPaid;
      
      // If disabling paid, clear price
      if (!payload.isPaid) {
        community.price = undefined;
      }
    }

    if (payload.price !== undefined) {
      if (payload.isPaid !== undefined && payload.isPaid && payload.price <= 0) {
        throw new BadRequestError('Price must be greater than 0 for paid communities', 'INVALID_PRICE');
      }
      if (community.isPaid && payload.price <= 0) {
        throw new BadRequestError('Price must be greater than 0 for paid communities', 'INVALID_PRICE');
      }
      community.price = payload.isPaid || community.isPaid ? payload.price : undefined;
    }

    if (payload.currency !== undefined) {
      community.currency = payload.currency;
    }

    await community.save();

    log.info('Community updated', {
      communityId: community._id.toString(),
      updatedBy: userId,
    });

    return community;
  }

  static async deleteCommunity(communityId: string, userId: string): Promise<void> {
    const community = await this.getById(communityId);

    // Only owner can delete
    if (community.ownerId.toString() !== userId) {
      throw new ForbiddenError('Only owner can delete community', 'FORBIDDEN');
    }

    // Delete all memberships
    await CommunityMember.deleteMany({ communityId: community._id });

    // Delete community
    await Community.deleteOne({ _id: community._id });

    log.info('Community deleted', {
      communityId: community._id.toString(),
      deletedBy: userId,
    });
  }

  static async canViewCommunity(
    communityId: string,
    userId?: string,
    userRole?: string
  ): Promise<boolean> {
    const community = await this.getById(communityId);

    // Admins and super admins can view any community
    if (userRole === 'ADMIN' || userRole === 'SUPER_ADMIN') {
      return true;
    }

    // Private communities can be viewed by anyone (to show "Request to Join" button)
    // But content access requires membership
    if (community.visibility === 'private') {
      return true;
    }

    // Public communities require active membership to view
    if (!userId) {
      return false;
    }

    // Check membership for public communities
    const member = await CommunityMember.findOne({
      communityId: community._id,
      userId: new Types.ObjectId(userId),
      status: 'active',
    });

    return !!member;
  }
}

