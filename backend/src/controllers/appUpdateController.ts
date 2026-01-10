import { Request, Response, NextFunction } from 'express';
import multer from 'multer';
import { AppUpdateService } from '../services/AppUpdateService';
import { AuthenticatedRequest } from '../types';
import { BadRequestError } from '../utils/errors';
import { validate } from '../middleware/validate';
import { createAppUpdateSchema, getAppVersionSchema } from '../middleware/validate';
import { AppPlatform } from '../models';

// Configure multer for APK files - use memory storage to handle file manually
const apkStorage = multer.memoryStorage();

// File filter - only accept APK files
const apkFileFilter = (req: Request, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
  // Check MIME type or file extension
  if (
    file.mimetype === 'application/vnd.android.package-archive' ||
    file.originalname.toLowerCase().endsWith('.apk')
  ) {
    cb(null, true);
  } else {
    cb(new BadRequestError('Invalid file type. Only APK files are allowed', 'INVALID_FILE_TYPE'));
  }
};

// Multer middleware for APK uploads
export const apkUploadMiddleware = multer({
  storage: apkStorage,
  fileFilter: apkFileFilter,
  limits: {
    fileSize: 100 * 1024 * 1024, // 100MB
  },
});

/**
 * Upload a new app update (Admin only)
 * POST /api/app/updates
 */
export const uploadAppUpdate = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.file) {
      res.status(400).json({
        success: false,
        error: 'No APK file uploaded',
        code: 'NO_FILE',
      });
      return;
    }

    const userId = req.user!.userId;
    const { versionCode, versionName, releaseNotes, isForceUpdate, platform } = req.body;

    // Parse versionCode as number
    const parsedVersionCode = parseInt(versionCode, 10);
    if (isNaN(parsedVersionCode) || parsedVersionCode <= 0) {
      res.status(400).json({
        success: false,
        error: 'Invalid version code. Must be a positive integer',
        code: 'INVALID_VERSION_CODE',
      });
      return;
    }

    // Parse isForceUpdate as boolean
    const parsedIsForceUpdate = isForceUpdate === 'true' || isForceUpdate === true;

    // Store APK file
    const filename = await AppUpdateService.storeAPKFile(req.file, userId);

    // Generate public URL
    const apkUrl = AppUpdateService.generateAPKUrl(filename);

    // Create app update record
    const appUpdate = await AppUpdateService.createAppUpdate(
      'android',
      parsedVersionCode,
      versionName,
      apkUrl,
      releaseNotes || undefined,
      parsedIsForceUpdate,
      userId
    );

    res.status(201).json({
      success: true,
      data: {
        _id: appUpdate._id,
        platform: appUpdate.platform,
        versionCode: appUpdate.versionCode,
        versionName: appUpdate.versionName,
        apkUrl: appUpdate.apkUrl,
        releaseNotes: appUpdate.releaseNotes,
        isForceUpdate: appUpdate.isForceUpdate,
        createdAt: appUpdate.createdAt,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get latest app version (Public endpoint)
 * GET /api/app/version
 */
export const getLatestVersion = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const latest = await AppUpdateService.getLatestVersion('android');

    if (!latest) {
      res.status(404).json({
        success: false,
        error: 'No app version found',
        code: 'NO_VERSION_FOUND',
      });
      return;
    }

    // Return in the format specified in requirements
    res.json({
      latestVersionCode: latest.versionCode,
      latestVersionName: latest.versionName,
      apkUrl: latest.apkUrl,
      releaseNotes: latest.releaseNotes || '',
      isForceUpdate: latest.isForceUpdate,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Update an existing app update (Admin only)
 * PATCH /api/app/updates/:id
 */
export const updateAppUpdate = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { id } = req.params;
    const userId = req.user!.userId;
    const { versionCode, versionName, releaseNotes, isForceUpdate } = req.body;

    // Parse versionCode as number
    const parsedVersionCode = parseInt(versionCode, 10);
    if (isNaN(parsedVersionCode) || parsedVersionCode <= 0) {
      res.status(400).json({
        success: false,
        error: 'Invalid version code. Must be a positive integer',
        code: 'INVALID_VERSION_CODE',
      });
      return;
    }

    // Parse isForceUpdate as boolean
    const parsedIsForceUpdate = isForceUpdate === 'true' || isForceUpdate === true;

    let apkUrl: string | undefined;
    
    // If APK file is provided, store it
    if (req.file) {
      const filename = await AppUpdateService.storeAPKFile(req.file, userId);
      apkUrl = AppUpdateService.generateAPKUrl(filename);
    }

    // Update app update record
    const appUpdate = await AppUpdateService.updateAppUpdate(
      id,
      parsedVersionCode,
      versionName,
      apkUrl,
      releaseNotes || undefined,
      parsedIsForceUpdate,
      userId
    );

    res.json({
      success: true,
      data: {
        _id: appUpdate._id,
        platform: appUpdate.platform,
        versionCode: appUpdate.versionCode,
        versionName: appUpdate.versionName,
        apkUrl: appUpdate.apkUrl,
        releaseNotes: appUpdate.releaseNotes,
        isForceUpdate: appUpdate.isForceUpdate,
        createdAt: appUpdate.createdAt,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get all app updates (Admin only - for viewing history)
 * GET /api/app/updates?page=1&limit=20
 */
export const getAppUpdates = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const page = parseInt(req.query.page as string, 10) || 1;
    const limit = parseInt(req.query.limit as string, 10) || 20;

    const { updates, total } = await AppUpdateService.getAppUpdates('android', page, limit);

    res.json({
      success: true,
      data: updates,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    next(error);
  }
};
