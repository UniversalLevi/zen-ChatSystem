import { Request, Response, NextFunction } from 'express';
import { AuthService } from '../services/AuthService';
import { AuthenticatedRequest } from '../types';
import { log } from '../utils/logger';

export const register = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { email, password, displayName, phone, username } = req.body;

    if (!email || !password || !displayName || !phone || !username) {
      res.status(400).json({
        success: false,
        error: 'Email, password, display name, phone number, and username are required',
      });
      return;
    }

    const { user, tokens } = await AuthService.register(email, password, displayName, phone, username);

    log.auth('register', user._id.toString(), {
      email,
      displayName,
      username: user.username,
      hasPhone: !!phone,
      userDisplayName: displayName,
    });

    res.status(201).json({
      success: true,
      data: {
        user: {
          _id: user._id,
          email: user.email,
          phone: user.phone,
          username: user.username,
          displayName: user.displayName,
          profilePicture: user.profilePicture,
          bio: user.bio,
          role: user.role,
          status: user.status,
          permissions: user.permissions,
        },
        tokens,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const login = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      res.status(400).json({
        success: false,
        error: 'Email and password are required',
      });
      return;
    }

    const { user, tokens } = await AuthService.login(email, password);

    log.auth('login', user._id.toString(), {
      email,
      role: user.role,
      ip: req.ip,
      userDisplayName: user.displayName,
      username: user.username,
    });

    res.json({
      success: true,
      data: {
        user: {
          _id: user._id,
          email: user.email,
          phone: user.phone,
          username: user.username,
          displayName: user.displayName,
          profilePicture: user.profilePicture,
          bio: user.bio,
          role: user.role,
          status: user.status,
          permissions: user.permissions,
        },
        tokens,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const refresh = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { refreshToken } = req.body;

    const tokens = await AuthService.refreshTokens(refreshToken);

    res.json({
      success: true,
      data: { tokens },
    });
  } catch (error) {
    next(error);
  }
};

export const logout = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (req.user) {
      await AuthService.logout(req.user.userId);
      
      // Fetch user info for logging
      let userDisplayName = req.user.userId;
      try {
        const { UserService } = await import('../services/UserService');
        const user = await UserService.getById(req.user.userId);
        userDisplayName = user.displayName;
      } catch (error) {
        // Continue with ID if fetch fails
      }
      
      log.auth('logout', req.user.userId, {
        userDisplayName,
      });
    }

    res.json({
      success: true,
      message: 'Logged out successfully',
    });
  } catch (error) {
    next(error);
  }
};

export const getMe = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, error: 'Not authenticated' });
      return;
    }

    const user = await AuthService.getUserById(req.user.userId);

    if (!user) {
      res.status(404).json({ success: false, error: 'User not found' });
      return;
    }

    res.json({
      success: true,
      data: {
        _id: user._id,
        email: user.email,
        phone: user.phone,
        username: user.username,
        displayName: user.displayName,
        profilePicture: user.profilePicture,
        bio: user.bio,
        role: user.role,
        status: user.status,
        permissions: user.permissions,
        createdAt: user.createdAt,
      },
    });
  } catch (error) {
    next(error);
  }
};

