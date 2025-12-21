import { Server } from 'socket.io';
import { AuthenticatedSocket } from '../../middleware/socketAuth';

// Post-related socket handlers
// Currently, post events are server-to-client only (emitted from controllers)
// This file is reserved for future client-to-server post events if needed

export const setupPostHandlers = (io: Server, socket: AuthenticatedSocket): void => {
  // Future: Add client-to-server event handlers here if needed
  // Example: post:view, post:share, etc.
};

