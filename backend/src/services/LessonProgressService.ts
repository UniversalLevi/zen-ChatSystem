import { Types } from 'mongoose';
import { LessonProgress, ILessonProgress, Lesson, Course } from '../models';
import { NotFoundError } from '../utils/errors';
import { log } from '../utils/logger';
import { CommunityMemberService } from './CommunityMemberService';

export class LessonProgressService {
  static async markComplete(lessonId: string, userId: string): Promise<ILessonProgress> {
    // Verify lesson exists and get course/community
    const lesson = await Lesson.findById(lessonId).populate('courseId');
    if (!lesson) {
      throw new NotFoundError('Lesson not found', 'LESSON_NOT_FOUND');
    }

    const course = lesson.courseId as any;
    const communityId = course.communityId?.toString() || course._id?.toString();

    // Check if user is a member of the community
    const membership = await CommunityMemberService.getMembership(communityId, userId);
    if (!membership || membership.status !== 'active') {
      throw new NotFoundError('You must be an active member to track progress', 'NOT_MEMBER');
    }

    // Check if already completed
    let progress = await LessonProgress.findOne({
      userId: new Types.ObjectId(userId),
      lessonId: new Types.ObjectId(lessonId),
    });

    if (progress) {
      // Already completed, return existing
      return progress;
    }

    // Create progress
    progress = await LessonProgress.create({
      userId: new Types.ObjectId(userId),
      lessonId: new Types.ObjectId(lessonId),
      completedAt: new Date(),
    });

    log.info('Lesson marked complete', {
      lessonId,
      userId,
    });

    return progress;
  }

  static async getProgress(userId: string, courseId: string): Promise<{
    lessons: Array<{
      lessonId: string;
      completed: boolean;
      completedAt?: Date;
    }>;
    totalLessons: number;
    completedLessons: number;
  }> {
    // Get all lessons for course
    const lessons = await Lesson.find({ courseId: new Types.ObjectId(courseId) }).sort({
      order: 1,
    });

    // Get all progress for user in this course
    const lessonIds = lessons.map((l) => l._id);
    const progress = await LessonProgress.find({
      userId: new Types.ObjectId(userId),
      lessonId: { $in: lessonIds },
    });

    const progressMap = new Map(
      progress.map((p) => [p.lessonId.toString(), p.completedAt])
    );

    const lessonProgress = lessons.map((lesson) => ({
      lessonId: lesson._id.toString(),
      completed: progressMap.has(lesson._id.toString()),
      completedAt: progressMap.get(lesson._id.toString()),
    }));

    return {
      lessons: lessonProgress,
      totalLessons: lessons.length,
      completedLessons: progress.length,
    };
  }
}

