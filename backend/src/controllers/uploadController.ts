import { Request, Response, NextFunction } from 'express';
import multer from 'multer';
import { v4 as uuidv4 } from 'uuid';
import path from 'path';
import { UploadService, UploadType } from '../services/UploadService';
import { AuthenticatedRequest } from '../types';
import { BadRequestError } from '../utils/errors';
import { log } from '../utils/logger';

// Configure multer storage
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadType = UploadService.getUploadType(file.mimetype);
    if (!uploadType) {
      return cb(new BadRequestError('Invalid file type', 'INVALID_FILE_TYPE'), '');
    }
    const uploadPath = UploadService.getUploadPath(uploadType);
    UploadService.ensureUploadDirectories();
    cb(null, uploadPath);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    const filename = `${uuidv4()}${ext}`;
    cb(null, filename);
  },
});

// File filter - allow images, videos, and audio (for voice notes)
const fileFilter = (req: Request, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
  const uploadType = UploadService.getUploadType(file.mimetype);
  if (!uploadType) {
    return cb(new BadRequestError('Invalid file type. Only images, videos, and audio files are allowed', 'INVALID_FILE_TYPE'));
  }
  cb(null, true);
};

// Multer middleware
export const uploadMiddleware = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 100 * 1024 * 1024, // 100MB
  },
});

export const uploadFile = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.file) {
      res.status(400).json({
        success: false,
        error: 'No file uploaded',
      });
      return;
    }

    const userId = req.user!.userId;
    const uploadType = UploadService.getUploadType(req.file.mimetype) as UploadType;

    const upload = await UploadService.createUpload(
      userId,
      req.file.filename,
      req.file.originalname,
      req.file.mimetype,
      req.file.size,
      uploadType
    );

    res.status(201).json({
      success: true,
      data: {
        _id: upload._id,
        url: upload.url,
        type: upload.type,
        filename: upload.originalName,
        size: upload.size,
        mimetype: upload.mimetype,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getUpload = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { id } = req.params;
    const upload = await UploadService.getUploadById(id);

    res.json({
      success: true,
      data: {
        _id: upload._id,
        url: upload.url,
        type: upload.type,
        filename: upload.originalName,
        size: upload.size,
        mimetype: upload.mimetype,
        createdAt: upload.createdAt,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const deleteUpload = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { id } = req.params;
    const userId = req.user!.userId;
    const isAdmin = req.user!.role === 'ADMIN' || req.user!.role === 'SUPER_ADMIN';

    await UploadService.deleteUpload(id, userId, isAdmin);

    res.json({
      success: true,
      message: 'Upload deleted successfully',
    });
  } catch (error) {
    next(error);
  }
};

