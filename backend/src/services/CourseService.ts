import { Types } from 'mongoose';
import { Course, ICourse, Lesson } from '../models';
import { NotFoundError, BadRequestError, ForbiddenError } from '../utils/errors';
import { log } from '../utils/logger';
import { CommunityService } from './CommunityService';
import { CommunityMemberService } from './CommunityMemberService';

export interface CreateCoursePayload {
  title: string;
  description?: string;
  isPublished?: boolean;
}

export interface UpdateCoursePayload {
  title?: string;
  description?: string;
  isPublished?: boolean;
  order?: number;
}

export class CourseService {
  static async createCourse(
    communityId: string,
    userId: string,
    payload: CreateCoursePayload
  ): Promise<ICourse> {
    // Verify community exists
    await CommunityService.getById(communityId);

    // Check if user can create courses (must be owner or admin)
    const canCreate = await CommunityMemberService.isModeratorOrAbove(communityId, userId);
    if (!canCreate) {
      throw new ForbiddenError('Only owners and admins can create courses', 'FORBIDDEN');
    }

    // Validate title
    if (!payload.title || payload.title.trim().length < 3) {
      throw new BadRequestError('Course title must be at least 3 characters', 'INVALID_TITLE');
    }

    if (payload.title.length > 200) {
      throw new BadRequestError('Course title must be less than 200 characters', 'TITLE_TOO_LONG');
    }

    // Get max order for this community
    const maxOrderCourse = await Course.findOne({ communityId: new Types.ObjectId(communityId) })
      .sort({ order: -1 })
      .limit(1);

    const order = maxOrderCourse ? maxOrderCourse.order + 1 : 0;

    // Create course
    const course = await Course.create({
      communityId: new Types.ObjectId(communityId),
      title: payload.title.trim(),
      description: payload.description?.trim(),
      isPublished: payload.isPublished || false,
      order,
    });

    log.info('Course created', {
      courseId: course._id.toString(),
      communityId,
      createdBy: userId,
    });

    return course;
  }

  static async getCourseById(courseId: string | Types.ObjectId): Promise<ICourse> {
    const course = await Course.findById(courseId).populate('communityId', 'name slug');
    if (!course) {
      throw new NotFoundError('Course not found', 'COURSE_NOT_FOUND');
    }
    return course;
  }

  static async listCourses(
    communityId: string,
    includeUnpublished: boolean = false,
    userId?: string
  ): Promise<ICourse[]> {
    const query: Record<string, unknown> = {
      communityId: new Types.ObjectId(communityId),
    };

    // Only show published courses unless user is moderator
    if (!includeUnpublished) {
      query.isPublished = true;
    } else if (userId) {
      // Check if user can see unpublished
      const canSeeUnpublished = await CommunityMemberService.isModeratorOrAbove(communityId, userId);
      if (!canSeeUnpublished) {
        query.isPublished = true;
      }
    } else {
      query.isPublished = true;
    }

    const courses = await Course.find(query).sort({ order: 1, createdAt: 1 });

    return courses;
  }

  static async updateCourse(
    courseId: string,
    userId: string,
    payload: UpdateCoursePayload
  ): Promise<ICourse> {
    const course = await this.getCourseById(courseId);
    const communityId = (course.communityId as any)?._id?.toString() || course.communityId.toString();

    // Check permissions
    const canEdit = await CommunityMemberService.isModeratorOrAbove(communityId, userId);
    if (!canEdit) {
      throw new ForbiddenError('Only owners and admins can edit courses', 'FORBIDDEN');
    }

    // Update fields
    if (payload.title !== undefined) {
      if (payload.title.trim().length < 3) {
        throw new BadRequestError('Course title must be at least 3 characters', 'INVALID_TITLE');
      }
      if (payload.title.length > 200) {
        throw new BadRequestError('Course title must be less than 200 characters', 'TITLE_TOO_LONG');
      }
      course.title = payload.title.trim();
    }

    if (payload.description !== undefined) {
      course.description = payload.description?.trim();
    }

    if (payload.isPublished !== undefined) {
      course.isPublished = payload.isPublished;
    }

    if (payload.order !== undefined) {
      course.order = payload.order;
    }

    await course.save();

    log.info('Course updated', {
      courseId: course._id.toString(),
      updatedBy: userId,
    });

    return course;
  }

  static async deleteCourse(courseId: string, userId: string): Promise<void> {
    const course = await this.getCourseById(courseId);
    const communityId = (course.communityId as any)?._id?.toString() || course.communityId.toString();

    // Check permissions
    const canDelete = await CommunityMemberService.isModeratorOrAbove(communityId, userId);
    if (!canDelete) {
      throw new ForbiddenError('Only owners and admins can delete courses', 'FORBIDDEN');
    }

    // Delete all lessons
    await Lesson.deleteMany({ courseId: course._id });

    // Delete course
    await Course.deleteOne({ _id: course._id });

    log.info('Course deleted', {
      courseId: course._id.toString(),
      deletedBy: userId,
    });
  }
}

