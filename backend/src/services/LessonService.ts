import { Types } from 'mongoose';
import { Lesson, ILesson, Course } from '../models';
import { NotFoundError, BadRequestError, ForbiddenError } from '../utils/errors';
import { log } from '../utils/logger';
import { CourseService } from './CourseService';
import { CommunityMemberService } from './CommunityMemberService';

export interface CreateLessonPayload {
  title: string;
  content?: string;
  videoUrl?: string;
  order?: number;
}

export interface UpdateLessonPayload {
  title?: string;
  content?: string;
  videoUrl?: string;
  order?: number;
}

export class LessonService {
  static async createLesson(
    courseId: string,
    userId: string,
    payload: CreateLessonPayload
  ): Promise<ILesson> {
    // Get course and check permissions
    const course = await CourseService.getCourseById(courseId);
    const communityId = (course.communityId as any)?._id?.toString() || course.communityId.toString();

    // Check if user can create lessons
    const canCreate = await CommunityMemberService.isModeratorOrAbove(communityId, userId);
    if (!canCreate) {
      throw new ForbiddenError('Only owners and admins can create lessons', 'FORBIDDEN');
    }

    // Validate title
    if (!payload.title || payload.title.trim().length < 3) {
      throw new BadRequestError('Lesson title must be at least 3 characters', 'INVALID_TITLE');
    }

    if (payload.title.length > 200) {
      throw new BadRequestError('Lesson title must be less than 200 characters', 'TITLE_TOO_LONG');
    }

    // Get max order for this course
    const maxOrderLesson = await Lesson.findOne({ courseId: new Types.ObjectId(courseId) })
      .sort({ order: -1 })
      .limit(1);

    const order = payload.order !== undefined ? payload.order : (maxOrderLesson ? maxOrderLesson.order + 1 : 0);

    // Create lesson
    const lesson = await Lesson.create({
      courseId: new Types.ObjectId(courseId),
      title: payload.title.trim(),
      content: payload.content?.trim(),
      videoUrl: payload.videoUrl?.trim(),
      order,
    });

    log.info('Lesson created', {
      lessonId: lesson._id.toString(),
      courseId,
      createdBy: userId,
    });

    return lesson;
  }

  static async getLessonById(lessonId: string | Types.ObjectId): Promise<ILesson> {
    const lesson = await Lesson.findById(lessonId).populate('courseId');
    if (!lesson) {
      throw new NotFoundError('Lesson not found', 'LESSON_NOT_FOUND');
    }
    return lesson;
  }

  static async listLessons(courseId: string): Promise<ILesson[]> {
    const lessons = await Lesson.find({ courseId: new Types.ObjectId(courseId) }).sort({
      order: 1,
      createdAt: 1,
    });

    return lessons;
  }

  static async updateLesson(
    lessonId: string,
    userId: string,
    payload: UpdateLessonPayload
  ): Promise<ILesson> {
    const lesson = await this.getLessonById(lessonId);
    const course = lesson.courseId as any;
    const communityId = course.communityId?.toString() || course._id?.toString();

    // Check permissions
    const canEdit = await CommunityMemberService.isModeratorOrAbove(communityId, userId);
    if (!canEdit) {
      throw new ForbiddenError('Only owners and admins can edit lessons', 'FORBIDDEN');
    }

    // Update fields
    if (payload.title !== undefined) {
      if (payload.title.trim().length < 3) {
        throw new BadRequestError('Lesson title must be at least 3 characters', 'INVALID_TITLE');
      }
      if (payload.title.length > 200) {
        throw new BadRequestError('Lesson title must be less than 200 characters', 'TITLE_TOO_LONG');
      }
      lesson.title = payload.title.trim();
    }

    if (payload.content !== undefined) {
      lesson.content = payload.content?.trim();
    }

    if (payload.videoUrl !== undefined) {
      lesson.videoUrl = payload.videoUrl?.trim();
    }

    if (payload.order !== undefined) {
      lesson.order = payload.order;
    }

    await lesson.save();

    log.info('Lesson updated', {
      lessonId: lesson._id.toString(),
      updatedBy: userId,
    });

    return lesson;
  }

  static async deleteLesson(lessonId: string, userId: string): Promise<void> {
    const lesson = await this.getLessonById(lessonId);
    const course = lesson.courseId as any;
    const communityId = course.communityId?.toString() || course._id?.toString();

    // Check permissions
    const canDelete = await CommunityMemberService.isModeratorOrAbove(communityId, userId);
    if (!canDelete) {
      throw new ForbiddenError('Only owners and admins can delete lessons', 'FORBIDDEN');
    }

    // Delete lesson progress
    const { LessonProgress } = await import('../models');
    await LessonProgress.deleteMany({ lessonId: lesson._id });

    // Delete lesson
    await Lesson.deleteOne({ _id: lesson._id });

    log.info('Lesson deleted', {
      lessonId: lesson._id.toString(),
      deletedBy: userId,
    });
  }
}

