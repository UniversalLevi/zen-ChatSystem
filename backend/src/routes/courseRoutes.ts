import { Router } from 'express';
import {
  createCourse,
  getCourses,
  getCourseById,
  updateCourse,
  deleteCourse,
} from '../controllers/courseController';
import {
  createLesson,
  getLessons,
  getLessonById,
  updateLesson,
  deleteLesson,
  completeLesson,
} from '../controllers/lessonController';
import { authenticate } from '../middleware/auth';
import { validate, objectIdSchema } from '../middleware/validate';
import { z } from 'zod';

const router = Router();

// All routes require authentication
router.use(authenticate);

// Validation schemas
const communityIdSchema = z.object({
  params: z.object({
    id: objectIdSchema,
  }),
});

const courseIdSchema = z.object({
  params: z.object({
    courseId: objectIdSchema,
  }),
});

const createCourseSchema = z.object({
  params: z.object({
    id: objectIdSchema,
  }),
  body: z.object({
    title: z.string().min(3).max(200),
    description: z.string().max(5000).optional(),
    isPublished: z.boolean().optional(),
  }),
});

const createLessonSchema = z.object({
  params: z.object({
    courseId: objectIdSchema,
  }),
  body: z.object({
    title: z.string().min(3).max(200),
    content: z.string().max(50000).optional(),
    videoUrl: z.string().url().optional(),
    order: z.number().optional(),
  }),
});

// Course routes
router.post('/:id/courses', validate(createCourseSchema), createCourse);
router.get('/:id/courses', validate(communityIdSchema), getCourses);
router.get('/courses/:courseId', validate(courseIdSchema), getCourseById);
router.patch('/courses/:courseId', validate(courseIdSchema), updateCourse);
router.delete('/courses/:courseId', validate(courseIdSchema), deleteCourse);

// Lesson routes
router.post('/courses/:courseId/lessons', validate(createLessonSchema), createLesson);
router.get('/courses/:courseId/lessons', validate(courseIdSchema), getLessons);
router.get('/lessons/:lessonId', validate(z.object({ params: z.object({ lessonId: objectIdSchema }) })), getLessonById);
router.patch('/lessons/:lessonId', validate(z.object({ params: z.object({ lessonId: objectIdSchema }) })), updateLesson);
router.delete('/lessons/:lessonId', validate(z.object({ params: z.object({ lessonId: objectIdSchema }) })), deleteLesson);
router.post('/lessons/:lessonId/complete', validate(z.object({ params: z.object({ lessonId: objectIdSchema }) })), completeLesson);

export default router;

