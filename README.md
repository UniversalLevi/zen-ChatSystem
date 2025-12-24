# Apsox Chat System

A comprehensive real-time chat system with Node.js/Express/Socket.IO backend (TypeScript), MongoDB database, and Next.js frontend featuring role-based access (USER/ADMIN), mentorship sessions, monitoring capabilities, and full audit logging.

## Features

### Core Features
- **Real-time Messaging** - Instant message delivery via WebSocket
- **Role-based Access** - Two roles: USER and ADMIN
- **Permission Flags** - Granular control via capability flags
- **Public Chat** - Global room accessible to all users
- **Direct Messages** - User-to-user and admin-to-user DMs
- **Admin Monitoring** - Silent chat monitoring capability
- **Mentorship Sessions** - Time-bound structured sessions

### Moderation
- **Mute** - Chat-specific or global muting
- **Timeout** - Duration-based restrictions
- **Ban** - Soft (reversible) or hard (permanent)
- **Message Deletion** - Soft delete with audit trail
- **Room Locking** - Prevent new messages

### Security
- **JWT Authentication** - Access + refresh tokens
- **Rate Limiting** - API and message rate limits
- **Spam Detection** - Auto-detection of spam
- **Audit Logging** - Complete admin action trail
- **Permission Guards** - Pre-message validation

## Tech Stack

| Layer | Technology |
|-------|------------|
| Backend | Node.js + Express + Socket.IO (TypeScript) |
| Database | MongoDB with Mongoose ODM |
| Frontend | Next.js 14 + TypeScript + Tailwind CSS |
| Authentication | Custom JWT (access + refresh tokens) |
| Real-time | Socket.IO with JWT middleware |
| Validation | Zod (shared schemas) |
| State | Zustand |

## Project Structure

```
Apsox-ChatSystem/
├── backend/                 # Express + Socket.IO server
│   ├── src/
│   │   ├── config/         # Configuration files
│   │   ├── models/         # Mongoose schemas
│   │   ├── services/       # Business logic (ALL logic here)
│   │   ├── guards/         # Permission check functions
│   │   ├── middleware/     # Auth, rate-limit, validation
│   │   ├── controllers/    # Route handlers
│   │   ├── routes/         # Express routes
│   │   ├── socket/         # Socket.IO handlers
│   │   ├── utils/          # Helper functions
│   │   └── types/          # TypeScript interfaces
│   └── package.json
├── frontend/                # Next.js application
│   ├── src/
│   │   ├── app/            # Next.js App Router
│   │   ├── components/     # React components
│   │   ├── hooks/          # Custom React hooks
│   │   ├── lib/            # API & Socket clients
│   │   ├── stores/         # Zustand stores
│   │   └── types/          # TypeScript types
│   └── package.json
└── shared/                  # Shared types
    └── types/
```

## Getting Started

### Prerequisites

- Node.js 18+
- MongoDB 6+
- npm or yarn

### Backend Setup

```bash
cd backend

# Install dependencies
npm install

# Copy environment file
cp env.example .env

# Edit .env with your settings
# - MONGODB_URI
# - JWT_ACCESS_SECRET
# - JWT_REFRESH_SECRET

# Start development server
npm run dev
```

The backend will start on `http://localhost:5000`

### Frontend Setup

```bash
cd frontend

# Install dependencies
npm install

# Start development server
npm run dev
```

The frontend will start on `http://localhost:3000`

## Environment Variables

### Backend (.env)

```env
PORT=5000
NODE_ENV=development

# MongoDB
MONGODB_URI=mongodb://localhost:27017/apsox

# JWT Secrets (change in production!)
JWT_ACCESS_SECRET=your-access-secret
JWT_REFRESH_SECRET=your-refresh-secret
JWT_ACCESS_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d

# CORS
CORS_ORIGIN=http://localhost:3000

# Rate Limiting
RATE_LIMIT_WINDOW_MS=60000
RATE_LIMIT_MAX_REQUESTS=100
MESSAGE_RATE_LIMIT_MAX=30
```

## API Endpoints

### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - Login
- `POST /api/auth/refresh` - Refresh tokens
- `POST /api/auth/logout` - Logout
- `GET /api/auth/me` - Get current user

### Chat
- `GET /api/chat/rooms` - Get user's rooms
- `GET /api/chat/rooms/:roomId/messages` - Get messages
- `POST /api/chat/rooms/dm` - Create DM room
- `DELETE /api/chat/messages/:id` - Delete message (admin)
- `POST /api/chat/rooms/:roomId/lock` - Lock room (admin)

### Users (Admin only)
- `GET /api/users` - List users
- `GET /api/users/:id` - Get user
- `PATCH /api/users/:id/permissions` - Update permissions
- `PATCH /api/users/:id/status` - Update status

### Mentorship (Admin only)
- `GET /api/mentorship/sessions` - List sessions
- `POST /api/mentorship/sessions` - Create session
- `PATCH /api/mentorship/sessions/:id/status` - Update status
- `GET /api/mentorship/sessions/:id/export` - Export transcript

### Audit (Admin only)
- `GET /api/audit/logs` - Get audit logs
- `GET /api/audit/logs/export` - Export logs

### Search
- `GET /api/search/messages` - Search messages
- `GET /api/search/users` - Search users

## Socket.IO Events

### Client to Server
- `join_room` - Join a chat room
- `leave_room` - Leave a chat room
- `send_message` - Send a message
- `typing_start` - Start typing indicator
- `typing_stop` - Stop typing indicator
- `edit_message` - Edit a message
- `admin:monitor` - Start monitoring (admin)
- `admin:forward` - Forward messages (admin)

### Server to Client
- `new_message` - New message received
- `system_message` - System event message
- `message_edited` - Message was edited
- `message_deleted` - Message was deleted
- `user_typing` - User is typing
- `room_locked` - Room was locked
- `error` - Error occurred

## Architecture Principles

1. **Service Layer Architecture** - All business logic in services, not in handlers
2. **Guard Functions** - Pre-validation before any action
3. **Audit Everything** - All admin actions are logged
4. **Role-based Visibility** - Messages have user/admin visibility flags
5. **System Messages** - Auto-generated for important events

## Creating an Admin User

Use the MongoDB shell or a script to create the first admin:

```javascript
// In MongoDB shell
db.users.insertOne({
  email: "admin@example.com",
  displayName: "Admin",
  passwordHash: "$2a$12$...", // bcrypt hash of password
  role: "ADMIN",
  status: "active",
  permissions: {
    canUserChatUser: true,
    chatRestrictedToAdmin: false,
    mentorshipEnabled: true,
    monitorable: false
  },
  createdAt: new Date(),
  updatedAt: new Date()
});
```

## License

MIT

