import { Request, Response, NextFunction } from 'express';
import { z, ZodSchema } from 'zod';

export const validate = (schema: ZodSchema) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    try {
      schema.parse({
        body: req.body,
        query: req.query,
        params: req.params,
      });
      next();
    } catch (error) {
      if (error instanceof z.ZodError) {
        res.status(400).json({
          success: false,
          error: 'Validation error',
          code: 'VALIDATION_ERROR',
          details: error.errors.map((e) => ({
            path: e.path.join('.'),
            message: e.message,
          })),
        });
        return;
      }
      next(error);
    }
  };
};

// Common validation schemas
export const paginationSchema = z.object({
  query: z.object({
    page: z.string().optional().transform((v) => parseInt(v || '1', 10)),
    limit: z.string().optional().transform((v) => parseInt(v || '20', 10)),
  }),
});

export const objectIdSchema = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid ID format');

// Community validation schemas
export const createCommunitySchema = z.object({
  body: z.object({
    name: z.string().min(3).max(100),
    description: z.preprocess(
      (val) => (val === '' ? undefined : val),
      z.string().max(2000).optional()
    ),
    coverImage: z.preprocess(
      (val) => (val === '' ? undefined : val),
      z.string().url().optional()
    ),
    visibility: z.enum(['public', 'private']).optional(),
    rules: z.preprocess(
      (val) => (val === '' ? undefined : val),
      z.string().max(5000).optional()
    ),
    autoApprove: z.boolean().optional(),
    isPaid: z.boolean().optional(),
    price: z.number().min(0).optional(),
    currency: z.enum(['INR', 'USD', 'EUR']).optional(),
  }),
});

export const updateCommunitySchema = z.object({
  params: z.object({
    id: objectIdSchema,
  }),
  body: z.object({
    name: z.string().min(3).max(100).optional(),
    description: z.preprocess(
      (val) => (val === '' ? undefined : val),
      z.string().max(2000).optional()
    ),
    coverImage: z.preprocess(
      (val) => (val === '' ? undefined : val),
      z.string().url().optional()
    ),
    visibility: z.enum(['public', 'private']).optional(),
    rules: z.preprocess(
      (val) => (val === '' ? undefined : val),
      z.string().max(5000).optional()
    ),
    autoApprove: z.boolean().optional(),
    isPaid: z.boolean().optional(),
    price: z.number().min(0).optional(),
    currency: z.enum(['INR', 'USD', 'EUR']).optional(),
  }),
});

export const communitySlugSchema = z.object({
  params: z.object({
    slug: z.string().min(1),
  }),
});

export const communityIdSchema = z.object({
  params: z.object({
    id: objectIdSchema,
  }),
});

export const joinCommunitySchema = z.object({
  params: z.object({
    id: objectIdSchema,
  }),
});

export const leaveCommunitySchema = z.object({
  params: z.object({
    id: objectIdSchema,
  }),
});

export const updateMemberRoleSchema = z.object({
  params: z.object({
    id: objectIdSchema,
    userId: objectIdSchema,
  }),
  body: z.object({
    role: z.enum(['admin', 'moderator', 'member']),
  }),
});

export const listMembersSchema = z.object({
  params: z.object({
    id: objectIdSchema,
  }),
  query: z.object({
    page: z.string().optional().transform((v) => parseInt(v || '1', 10)),
    limit: z.string().optional().transform((v) => parseInt(v || '10000', 10)),  // Pagination limit (how many messages to load per page) - NOT a sending limit
    role: z.enum(['owner', 'admin', 'moderator', 'member']).optional(),
    status: z.enum(['active', 'timeout', 'softbanned']).optional(),
    search: z.string().optional(),
  }),
});

export const listCommunitiesSchema = z.object({
  query: z.object({
    page: z.string().optional().transform((v) => parseInt(v || '1', 10)),
    limit: z.string().optional().transform((v) => parseInt(v || '20', 10)),
    visibility: z.enum(['public', 'private']).optional(),
    search: z.string().optional(),
    ownerId: objectIdSchema.optional(),
  }),
});

// Group validation schemas
export const createGroupSchema = z.object({
  body: z.object({
    name: z.string().min(3).max(100),
    description: z.preprocess(
      (val) => (val === '' ? undefined : val),
      z.string().max(500).optional()
    ),
    participantIds: z.array(objectIdSchema).optional(),
  }),
});

export const updateGroupSchema = z.object({
  params: z.object({
    id: objectIdSchema,
  }),
  body: z.object({
    name: z.string().min(3).max(100).optional(),
    description: z.preprocess(
      (val) => (val === '' ? undefined : val),
      z.string().max(500).optional()
    ),
  }),
});

export const groupIdSchema = z.object({
  params: z.object({
    id: objectIdSchema,
  }),
});

export const addMembersSchema = z.object({
  params: z.object({
    id: objectIdSchema,
  }),
  body: z.object({
    memberIds: z.array(objectIdSchema).min(1),
  }),
});

export const removeMembersSchema = z.object({
  params: z.object({
    id: objectIdSchema,
  }),
  body: z.object({
    memberIds: z.array(objectIdSchema).min(1),
  }),
});

export const groupAdminSchema = z.object({
  params: z.object({
    id: objectIdSchema,
  }),
  body: z.object({
    adminId: objectIdSchema,
  }),
});

// App Update validation schemas
export const createAppUpdateSchema = z.object({
  body: z.object({
    versionCode: z.number().int().positive(),
    versionName: z.string().min(1).max(50),
    releaseNotes: z.string().max(5000).optional(),
    isForceUpdate: z.boolean().optional().default(false),
  }),
});

export const updateAppUpdateSchema = z.object({
  params: z.object({
    id: objectIdSchema,
  }),
  body: z.object({
    versionCode: z.number().int().positive(),
    versionName: z.string().min(1).max(50),
    releaseNotes: z.string().max(5000).optional(),
    isForceUpdate: z.boolean().optional(),
  }),
});
