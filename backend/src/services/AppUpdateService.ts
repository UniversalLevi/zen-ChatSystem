import { AppUpdate, IAppUpdate, AppPlatform } from '../models';
import { BadRequestError, NotFoundError } from '../utils/errors';
import path from 'path';
import fs from 'fs';
import { v4 as uuidv4 } from 'uuid';
import { log } from '../utils/logger';

export class AppUpdateService {
  private static readonly MAX_APK_SIZE = 100 * 1024 * 1024; // 100MB
  private static readonly APK_DIR = path.join(process.cwd(), 'uploads', 'apks');

  /**
   * Ensure APK upload directory exists
   */
  static ensureAPKDirectory(): void {
    if (!fs.existsSync(this.APK_DIR)) {
      fs.mkdirSync(this.APK_DIR, { recursive: true });
    }
  }

  /**
   * Get the latest version for a platform
   */
  static async getLatestVersion(platform: AppPlatform = 'android'): Promise<IAppUpdate | null> {
    const latest = await AppUpdate.findOne({ platform })
      .sort({ versionCode: -1 })
      .lean()
      .exec();

    return latest as IAppUpdate | null;
  }

  /**
   * Validate that versionCode is greater than the latest stored version (for new versions)
   * If excludeVersionId is provided, allows updating that version with same or lower versionCode
   */
  static async validateVersionCode(
    platform: AppPlatform,
    versionCode: number,
    excludeVersionId?: string
  ): Promise<void> {
    // If updating existing version, check if versionCode already exists
    if (excludeVersionId) {
      const existingVersion = await AppUpdate.findOne({ platform, versionCode });
      if (existingVersion && existingVersion._id.toString() !== excludeVersionId) {
        throw new BadRequestError(
          `Version code ${versionCode} already exists for another version`,
          'VERSION_CODE_EXISTS'
        );
      }
      // Allow updating existing version with same versionCode
      return;
    }

    // For new versions, must be greater than latest
    const latest = await this.getLatestVersion(platform);
    if (latest && versionCode <= latest.versionCode) {
      throw new BadRequestError(
        `Version code must be greater than the latest version (${latest.versionCode}). Current latest: ${latest.versionName}`,
        'VERSION_CODE_TOO_LOW'
      );
    }
  }

  /**
   * Get app update by ID
   */
  static async getAppUpdateById(updateId: string): Promise<IAppUpdate> {
    const update = await AppUpdate.findById(updateId);
    if (!update) {
      throw new NotFoundError('App update not found', 'UPDATE_NOT_FOUND');
    }
    return update;
  }

  /**
   * Update an existing app update
   */
  static async updateAppUpdate(
    updateId: string,
    versionCode: number,
    versionName: string,
    userId: string,
    apkUrl?: string,
    releaseNotes?: string,
    isForceUpdate?: boolean
  ): Promise<IAppUpdate> {
    const update = await this.getAppUpdateById(updateId);

    // Validate version code (allow same versionCode for this update)
    await this.validateVersionCode('android', versionCode, updateId);

    // Update fields
    update.versionCode = versionCode;
    update.versionName = versionName;
    if (apkUrl) {
      update.apkUrl = apkUrl;
    }
    if (releaseNotes !== undefined) {
      update.releaseNotes = releaseNotes;
    }
    if (isForceUpdate !== undefined) {
      update.isForceUpdate = isForceUpdate;
    }

    await update.save();

    log.info('App update updated', {
      updateId: update._id.toString(),
      versionCode,
      versionName,
      userId,
    });

    return update;
  }

  /**
   * Store APK file and return filename
   */
  static async storeAPKFile(
    file: Express.Multer.File,
    userId: string
  ): Promise<string> {
    // Ensure directory exists
    this.ensureAPKDirectory();

    // Validate file size
    if (file.size > this.MAX_APK_SIZE) {
      throw new BadRequestError(
        `APK file size exceeds ${this.MAX_APK_SIZE / (1024 * 1024)}MB limit`,
        'FILE_TOO_LARGE'
      );
    }

    // Generate unique filename
    const ext = path.extname(file.originalname);
    const filename = `${uuidv4()}${ext}`;
    const filePath = path.join(this.APK_DIR, filename);

    // Move file to APK directory
    fs.writeFileSync(filePath, file.buffer);

    log.info('APK file stored', {
      filename,
      originalName: file.originalname,
      size: file.size,
      userId,
    });

    return filename;
  }

  /**
   * Generate public download URL for APK
   */
  static generateAPKUrl(filename: string): string {
    return `/uploads/apks/${filename}`;
  }

  /**
   * Create a new app update
   */
  static async createAppUpdate(
    platform: AppPlatform,
    versionCode: number,
    versionName: string,
    apkUrl: string,
    releaseNotes: string | undefined,
    isForceUpdate: boolean,
    userId: string
  ): Promise<IAppUpdate> {
    // Validate version code (no excludeVersionId for new versions)
    await this.validateVersionCode(platform, versionCode);

    // Create app update record
    const appUpdate = await AppUpdate.create({
      platform,
      versionCode,
      versionName,
      apkUrl,
      releaseNotes,
      isForceUpdate,
    });

    log.info('App update created', {
      updateId: appUpdate._id.toString(),
      platform,
      versionCode,
      versionName,
      userId,
    });

    return appUpdate;
  }

  /**
   * Get all app updates for a platform (for admin viewing)
   */
  static async getAppUpdates(
    platform: AppPlatform = 'android',
    page: number = 1,
    limit: number = 20
  ): Promise<{ updates: IAppUpdate[]; total: number }> {
    const total = await AppUpdate.countDocuments({ platform });
    const updates = await AppUpdate.find({ platform })
      .sort({ versionCode: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean()
      .exec();

    return { updates: updates as unknown as IAppUpdate[], total };
  }
}
