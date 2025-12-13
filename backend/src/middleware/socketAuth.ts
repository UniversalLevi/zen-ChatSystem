import { Socket } from 'socket.io';
import { AuthService } from '../services/AuthService';
import { TokenPayload } from '../types';

export interface AuthenticatedSocket extends Socket {
  user: TokenPayload;
}

export const socketAuthMiddleware = async (
  socket: Socket,
  next: (err?: Error) => void
): Promise<void> => {
  try {
    const token = socket.handshake.auth.token || socket.handshake.headers.authorization?.replace('Bearer ', '');

    if (!token) {
      return next(new Error('Authentication required'));
    }

    const payload = await AuthService.verifyAccessToken(token);

    // Attach user to socket
    (socket as AuthenticatedSocket).user = payload;

    next();
  } catch (error) {
    next(new Error('Invalid token'));
  }
};

