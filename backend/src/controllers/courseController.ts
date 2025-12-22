import { Response, NextFunction } from 'express';
import { CourseService, CommunityService } from '../services';
import { AuthenticatedRequest } from '../types';

export const createCourse = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { id: communityId } = req.params;
    const userId = req.user!.userId;

    const course = await CourseService.createCourse(communityId, userId, req.body);
    const populated = await course.populate('communityId', 'name slug');

    res.status(201).json({
      success: true,
      data: populated,
    });
  } catch (error) {
    next(error);
  }
};

export const getCourses = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { id: communityId } = req.params;
    const userId = req.user?.userId;
    const userRole = req.user?.role;

    if (!userId) {
      res.status(401).json({
        success: false,
        error: 'Authentication required',
      });
      return;
    }

    // Verify user can view community (must be a member, or admin)
    const canView = await CommunityService.canViewCommunity(communityId, userId, userRole);
    if (!canView) {
      res.status(403).json({
        success: false,
        error: 'You must be a member to view courses',
      });
      return;
    }

    // Pass true for includeUnpublished so moderators can see unpublished courses
    // Regular members will only see published courses due to CourseService logic
    const courses = await CourseService.listCourses(communityId, true, userId);

    res.json({
      success: true,
      data: courses,
    });
  } catch (error) {
    next(error);
  }
};

export const getCourseById = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { courseId } = req.params;

    const course = await CourseService.getCourseById(courseId);

    res.json({
      success: true,
      data: course,
    });
  } catch (error) {
    next(error);
  }
};

export const updateCourse = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { courseId } = req.params;
    const userId = req.user!.userId;

    const course = await CourseService.updateCourse(courseId, userId, req.body);

    res.json({
      success: true,
      data: course,
    });
  } catch (error) {
    next(error);
  }
};

export const deleteCourse = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { courseId } = req.params;
    const userId = req.user!.userId;

    await CourseService.deleteCourse(courseId, userId);

    res.json({
      success: true,
      message: 'Course deleted successfully',
    });
  } catch (error) {
    next(error);
  }
};

