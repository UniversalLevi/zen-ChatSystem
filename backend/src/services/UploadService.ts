import { Types } from 'mongoose';
import { Upload, IUpload, UploadType } from '../models';

// Re-export UploadType for convenience
export type { UploadType };
import { NotFoundError, BadRequestError, ForbiddenError } from '../utils/errors';
import path from 'path';
import fs from 'fs';
import { log } from '../utils/logger';

export class UploadService {
  private static readonly MAX_FILE_SIZE = 100 * 1024 * 1024; // 100MB
  private static readonly UPLOAD_DIR = path.join(process.cwd(), 'uploads');

  static getUploadType(mimetype: string): UploadType | null {
    if (mimetype.startsWith('image/')) return 'image';
    if (mimetype.startsWith('video/')) return 'video';
    if (mimetype.startsWith('audio/')) return 'voice';
    return null;
  }

  static getUploadPath(type: UploadType): string {
    return path.join(this.UPLOAD_DIR, type === 'image' ? 'images' : type === 'video' ? 'videos' : 'voice');
  }

  static ensureUploadDirectories(): void {
    [path.join(this.UPLOAD_DIR, 'images'), path.join(this.UPLOAD_DIR, 'videos'), path.join(this.UPLOAD_DIR, 'voice')].forEach(
      (dir) => {
        if (!fs.existsSync(dir)) {
          fs.mkdirSync(dir, { recursive: true });
        }
      }
    );
  }

  static async createUpload(
    userId: string,
    filename: string,
    originalName: string,
    mimetype: string,
    size: number,
    type: UploadType
  ): Promise<IUpload> {
    if (size > this.MAX_FILE_SIZE) {
      throw new BadRequestError('File size exceeds 100MB limit', 'FILE_TOO_LARGE');
    }

    const url = `/uploads/${type === 'image' ? 'images' : type === 'video' ? 'videos' : 'voice'}/${filename}`;

    const upload = await Upload.create({
      userId: new Types.ObjectId(userId),
      filename,
      originalName,
      mimetype,
      size,
      type,
      url,
    });

    // Fetch user info for logging
    let userDisplayName = userId;
    let username: string | undefined;
    try {
      const { UserService } = await import('./UserService');
      const user = await UserService.getById(userId);
      userDisplayName = user.displayName;
      username = user.username;
    } catch (error) {
      // Continue with ID if fetch fails
    }

    log.upload('created', userId, {
      uploadId: upload._id.toString(),
      filename,
      originalName,
      type,
      size,
      mimetype,
      userDisplayName,
      username,
    });

    return upload;
  }

  static async getUploadById(uploadId: string): Promise<IUpload> {
    const upload = await Upload.findById(uploadId);
    if (!upload) {
      throw new NotFoundError('Upload not found', 'UPLOAD_NOT_FOUND');
    }
    return upload;
  }

  static async deleteUpload(uploadId: string, userId: string, isAdmin: boolean): Promise<void> {
    const upload = await this.getUploadById(uploadId);

    // Check ownership or admin
    if (upload.userId.toString() !== userId && !isAdmin) {
      throw new ForbiddenError('Not authorized to delete this upload', 'UNAUTHORIZED');
    }

    // Delete file from filesystem
    const filePath = path.join(this.UPLOAD_DIR, upload.type === 'image' ? 'images' : upload.type === 'video' ? 'videos' : 'voice', upload.filename);
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }

    // Delete from database
    await Upload.findByIdAndDelete(uploadId);
    
    log.upload('deleted', userId, {
      uploadId,
      filename: upload.filename,
      type: upload.type,
      deletedByAdmin: isAdmin,
    });
  }

  static async getUserUploads(userId: string, page: number = 1, limit: number = 20): Promise<{ uploads: IUpload[]; total: number }> {
    const total = await Upload.countDocuments({ userId: new Types.ObjectId(userId) });
    const uploads = await Upload.find({ userId: new Types.ObjectId(userId) })
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit);

    return { uploads, total };
  }
}

