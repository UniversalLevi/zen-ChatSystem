import { Response, NextFunction } from 'express';
import { CommunityService } from '../services';
import { AuthenticatedRequest } from '../types';
import {
  canCreateCommunity,
  canEditCommunity,
  canDeleteCommunity,
  canViewCommunity,
} from '../guards/communityGuards';

export const createCommunity = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const userId = req.user!.userId;
    const userRole = req.user!.role;

    // Check permissions
    const permission = await canCreateCommunity(userId, userRole);
    if (!permission.valid) {
      res.status(403).json({
        success: false,
        error: permission.error || 'Forbidden',
        code: permission.code,
      });
      return;
    }

    const community = await CommunityService.createCommunity(userId, req.body);
    const populated = await community.populate('ownerId', 'displayName username profilePicture');

    res.status(201).json({
      success: true,
      data: populated,
    });
  } catch (error) {
    next(error);
  }
};

export const getCommunities = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;
    const visibility = req.query.visibility as string | undefined;
    const search = req.query.search as string | undefined;
    const ownerId = req.query.ownerId as string | undefined;

    const { communities, total } = await CommunityService.listCommunities(
      { visibility: visibility as any, search, ownerId },
      page,
      limit
    );

    res.json({
      success: true,
      data: communities,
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

export const getCommunityBySlug = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { slug } = req.params;
    const userId = req.user?.userId;
    const userRole = req.user?.role;

    // Get community first
    const community = await CommunityService.getBySlug(slug);
    const permission = await canViewCommunity(userId, community._id.toString(), userRole);
    
    const populated = await community.populate('ownerId', 'displayName username profilePicture');
    
    // If user can't view, still return community info but with accessDenied flag
    // This allows frontend to show "Request to Join" button
    if (!permission.valid) {
      res.status(403).json({
        success: false,
        error: permission.error || 'Forbidden',
        code: permission.code,
        data: populated, // Include community data so frontend can show it
        accessDenied: true,
      });
      return;
    }

    res.json({
      success: true,
      data: populated,
    });
  } catch (error) {
    next(error);
  }
};

export const getCommunityById = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { id } = req.params;
    const userId = req.user?.userId;
    const userRole = req.user?.role;

    // Check if user can view
    const permission = await canViewCommunity(userId, id, userRole);
    if (!permission.valid) {
      res.status(403).json({
        success: false,
        error: permission.error || 'Forbidden',
        code: permission.code,
      });
      return;
    }

    const community = await CommunityService.getById(id);
    const populated = await community.populate('ownerId', 'displayName username profilePicture');

    res.json({
      success: true,
      data: populated,
    });
  } catch (error) {
    next(error);
  }
};

export const updateCommunity = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { id } = req.params;
    const userId = req.user!.userId;
    const userRole = req.user!.role;

    // Check permissions
    const permission = await canEditCommunity(userId, id, userRole);
    if (!permission.valid) {
      res.status(403).json({
        success: false,
        error: permission.error || 'Forbidden',
        code: permission.code,
      });
      return;
    }

    const community = await CommunityService.updateCommunity(id, userId, req.body);
    const populated = await community.populate('ownerId', 'displayName username profilePicture');

    res.json({
      success: true,
      data: populated,
    });
  } catch (error) {
    next(error);
  }
};

export const deleteCommunity = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { id } = req.params;
    const userId = req.user!.userId;
    const userRole = req.user!.role;

    // Check permissions
    const permission = await canDeleteCommunity(userId, id, userRole);
    if (!permission.valid) {
      res.status(403).json({
        success: false,
        error: permission.error || 'Forbidden',
        code: permission.code,
      });
      return;
    }

    await CommunityService.deleteCommunity(id, userId);

    res.json({
      success: true,
      message: 'Community deleted successfully',
    });
  } catch (error) {
    next(error);
  }
};

