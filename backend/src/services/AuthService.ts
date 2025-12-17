import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { Types } from 'mongoose';
import { User, IUser } from '../models';
import { config } from '../config';
import { TokenPayload, UserRole } from '../types';
import { UnauthorizedError, ConflictError, BadRequestError } from '../utils/errors';

export class AuthService {
  private static readonly SALT_ROUNDS = 12;

  static async register(
    email: string,
    password: string,
    displayName: string,
    phone: string,
    username: string
  ): Promise<{ user: IUser; tokens: { accessToken: string; refreshToken: string } }> {
    // Check if user exists
    const existingUser = await User.findOne({ email: email.toLowerCase() });
    if (existingUser) {
      throw new ConflictError('Email already registered', 'EMAIL_EXISTS');
    }

    // Validate username
    if (!username || username.trim().length < 3) {
      throw new BadRequestError('Username is required (minimum 3 characters)', 'USERNAME_REQUIRED');
    }

    // Validate username format
    if (!/^[a-z0-9_]+$/.test(username.toLowerCase())) {
      throw new BadRequestError('Username can only contain lowercase letters, numbers, and underscores', 'INVALID_USERNAME_FORMAT');
    }

    // Check if username is already taken
    const existingUsername = await User.findOne({ username: username.toLowerCase().trim() });
    if (existingUsername) {
      throw new ConflictError('Username already taken', 'USERNAME_EXISTS');
    }

    // Validate password
    if (password.length < 8) {
      throw new BadRequestError('Password must be at least 8 characters', 'WEAK_PASSWORD');
    }

    // Validate phone for new registrations (required for new users)
    if (!phone || phone.trim() === '') {
      throw new BadRequestError('Phone number is required', 'PHONE_REQUIRED');
    }

    // Hash password
    const passwordHash = await bcrypt.hash(password, this.SALT_ROUNDS);

    // Create user
    const user = await User.create({
      email: email.toLowerCase(),
      displayName,
      username: username.toLowerCase().trim(),
      phone: phone.trim(),
      passwordHash,
      role: 'USER',
      status: 'active',
      permissions: {
        canUserChatUser: true,
        chatRestrictedToAdmin: false,
        mentorshipEnabled: false,
        monitorable: true,
      },
    });

    // Generate tokens
    const tokens = await this.generateTokens(user._id.toString(), user.role);

    // Save refresh token
    user.refreshToken = tokens.refreshToken;
    await user.save();

    return { user, tokens };
  }

  static async login(
    email: string,
    password: string
  ): Promise<{ user: IUser; tokens: { accessToken: string; refreshToken: string } }> {
    // Find user
    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) {
      throw new UnauthorizedError('Invalid credentials', 'INVALID_CREDENTIALS');
    }

    // Check if user is hard banned
    if (user.status === 'banned' && user.banType === 'hard') {
      throw new UnauthorizedError('Account is permanently banned', 'ACCOUNT_BANNED');
    }

    // Verify password
    const isValid = await bcrypt.compare(password, user.passwordHash);
    if (!isValid) {
      throw new UnauthorizedError('Invalid credentials', 'INVALID_CREDENTIALS');
    }

    // Generate tokens
    const tokens = await this.generateTokens(user._id.toString(), user.role);

    // Save refresh token
    user.refreshToken = tokens.refreshToken;
    await user.save();

    return { user, tokens };
  }

  static async refreshTokens(
    refreshToken: string
  ): Promise<{ accessToken: string; refreshToken: string }> {
    try {
      // Verify refresh token
      const payload = jwt.verify(refreshToken, config.jwt.refreshSecret) as TokenPayload;

      // Find user with this refresh token
      const user = await User.findById(payload.userId);
      if (!user || user.refreshToken !== refreshToken) {
        throw new UnauthorizedError('Invalid refresh token', 'INVALID_REFRESH_TOKEN');
      }

      // Generate new tokens
      const tokens = await this.generateTokens(user._id.toString(), user.role);

      // Save new refresh token
      user.refreshToken = tokens.refreshToken;
      await user.save();

      return tokens;
    } catch (error) {
      if (error instanceof UnauthorizedError) {
        throw error;
      }
      throw new UnauthorizedError('Invalid refresh token', 'INVALID_REFRESH_TOKEN');
    }
  }

  static async logout(userId: string): Promise<void> {
    await User.findByIdAndUpdate(userId, { refreshToken: null });
  }

  static async verifyAccessToken(token: string): Promise<TokenPayload> {
    try {
      const payload = jwt.verify(token, config.jwt.accessSecret) as TokenPayload;
      return payload;
    } catch {
      throw new UnauthorizedError('Invalid access token', 'INVALID_ACCESS_TOKEN');
    }
  }

  static async getUserById(userId: string): Promise<IUser | null> {
    return User.findById(userId);
  }

  private static async generateTokens(
    userId: string,
    role: UserRole
  ): Promise<{ accessToken: string; refreshToken: string }> {
    const payload: TokenPayload = { userId, role };

    const accessToken = jwt.sign(
      payload,
      config.jwt.accessSecret,
      { expiresIn: config.jwt.accessExpiresIn } as jwt.SignOptions
    );

    const refreshToken = jwt.sign(
      payload,
      config.jwt.refreshSecret,
      { expiresIn: config.jwt.refreshExpiresIn } as jwt.SignOptions
    );

    return { accessToken, refreshToken };
  }

  static async createAdmin(
    email: string,
    password: string,
    displayName: string,
    phone: string
  ): Promise<IUser> {
    const existingUser = await User.findOne({ email: email.toLowerCase() });
    if (existingUser) {
      throw new ConflictError('Email already registered', 'EMAIL_EXISTS');
    }

    if (!phone || phone.trim() === '') {
      throw new BadRequestError('Phone number is required', 'PHONE_REQUIRED');
    }

    const passwordHash = await bcrypt.hash(password, this.SALT_ROUNDS);

    const admin = await User.create({
      email: email.toLowerCase(),
      displayName,
      phone: phone.trim(),
      passwordHash,
      role: 'ADMIN',
      status: 'active',
      permissions: {
        canUserChatUser: true,
        chatRestrictedToAdmin: false,
        mentorshipEnabled: true,
        monitorable: false,
      },
    });

    return admin;
  }
}

