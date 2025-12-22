import { Server } from 'socket.io';
import { AuthenticatedSocket } from '../../middleware/socketAuth';
import { CommunityService, CommunityMemberService } from '../../services';
import { canViewCommunity } from '../../guards/communityGuards';
import { log } from '../../utils/logger';

export const setupCommunityHandlers = (io: Server, socket: AuthenticatedSocket): void => {
  const { userId, role } = socket.user;

  // Join community room
  socket.on('community:join', async ({ communityId }) => {
    try {
      // Check if user can view community
      const permission = await canViewCommunity(userId, communityId, role);
      if (!permission.valid) {
        socket.emit('error', { code: permission.code, message: permission.error });
        return;
      }

      socket.join(`community:${communityId}`);

      socket.emit('community:joined', { communityId });

      log.info('User joined community room', {
        communityId,
        userId,
        socketId: socket.id,
      });
    } catch (error) {
      log.error('Failed to join community room', error, { userId, communityId });
      socket.emit('error', { code: 'JOIN_ERROR', message: 'Failed to join community room' });
    }
  });

  // Leave community room
  socket.on('community:leave', async ({ communityId }) => {
    try {
      socket.leave(`community:${communityId}`);

      socket.emit('community:left', { communityId });

      log.info('User left community room', {
        communityId,
        userId,
        socketId: socket.id,
      });
    } catch (error) {
      log.error('Failed to leave community room', error, { userId, communityId });
    }
  });
};

