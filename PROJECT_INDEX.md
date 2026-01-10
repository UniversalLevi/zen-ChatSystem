# ZEN-ChatSystem - Complete Project Index

## Project Overview

**ZEN-ChatSystem** is a comprehensive real-time chat platform built with a modern tech stack. It features role-based access control, communities, groups, direct messaging, mentorship sessions, posts, courses, and payment integration.

**Repository:** https://github.com/UniversalLevi/zen-ChatSystem

---

## Tech Stack

### Backend
- **Runtime:** Node.js 18+
- **Framework:** Express.js 4.18.2
- **Language:** TypeScript 5.3.3
- **Database:** MongoDB 6+ with Mongoose 8.0.3
- **Real-time:** Socket.IO 4.7.2
- **Authentication:** JWT (jsonwebtoken 9.0.2)
- **Validation:** Zod 3.22.4
- **File Upload:** Multer 1.4.5
- **Email:** Nodemailer 7.0.12
- **Payments:** Razorpay 2.9.6
- **Logging:** Winston 3.19.0
- **Password Hashing:** bcryptjs 2.4.3

### Frontend
- **Framework:** Next.js 14.0.4 (App Router)
- **Language:** TypeScript 5.3.3
- **UI Library:** React 18.2.0
- **Styling:** Tailwind CSS 3.4.0
- **State Management:** Zustand 4.4.7
- **Real-time:** Socket.IO Client 4.7.2
- **Icons:** Lucide React 0.303.0
- **Date Handling:** date-fns 3.6.0

---

## Project Structure

```
ZEN-ChatSystem/
├── backend/                    # Express + Socket.IO Backend
│   ├── src/
│   │   ├── config/            # Configuration (database, env vars)
│   │   ├── controllers/       # Route handlers (18 files)
│   │   ├── guards/            # Permission checks (3 files)
│   │   ├── middleware/        # Auth, validation, rate limiting (6 files)
│   │   ├── models/           # Mongoose schemas (20 files)
│   │   ├── routes/           # Express routes (19 files)
│   │   ├── services/         # Business logic (25 files)
│   │   ├── socket/          # Socket.IO handlers (6 files)
│   │   ├── types/           # TypeScript types
│   │   ├── utils/           # Helpers, errors, logger
│   │   └── index.ts         # Server entry point
│   ├── scripts/             # Utility scripts
│   │   ├── seed-admin.ts
│   │   ├── recover-messages.ts
│   │   ├── diagnose-messages.ts
│   │   └── ...
│   └── package.json
│
├── frontend/                  # Next.js Frontend
│   ├── src/
│   │   ├── app/             # Next.js App Router pages (34 files)
│   │   ├── components/      # React components (19 files)
│   │   ├── lib/            # API client, Socket client, utils
│   │   ├── stores/         # Zustand stores (4 files)
│   │   ├── types/          # TypeScript types
│   │   └── utils/          # Helper functions
│   └── package.json
│
└── shared/                   # Shared types
    └── types/
```

---

## Key Features

### 1. Authentication & Authorization
- JWT-based authentication (access + refresh tokens)
- Role-based access: USER, ADMIN, SUPER_ADMIN
- Permission flags for granular control
- Cookie-based token storage

### 2. Chat System
- **Public Chat:** Global room for all users
- **Direct Messages:** User-to-user and admin-to-user DMs
- **Group Chats:** Admin-created groups with members
- **Mentorship Sessions:** Time-bound structured sessions
- **Admin Internal:** Admin-only rooms
- Real-time messaging via Socket.IO
- Message editing, deletion, pinning
- Typing indicators
- Message replies and forwarding

### 3. Communities
- Public/Private communities
- Community posts with media
- Comments and likes
- Community courses and lessons
- Payment integration for premium communities
- Member management (approve/reject requests)
- Moderation tools

### 4. Posts & Social Feed
- User posts with images/videos
- Comments and likes
- Infinite scroll feed
- Media viewer

### 5. Moderation
- User muting (chat-specific or global)
- Timeouts (duration-based)
- Bans (soft or hard)
- Message deletion (soft delete with audit)
- Room locking
- Auto-mute for spam detection

### 6. Admin Features
- User management
- Chat monitoring (silent)
- Audit logging
- Mentorship session management
- Support ticket system
- Message forwarding
- Room management

### 7. File Uploads
- Image, video, and voice uploads
- Multer for file handling
- Static file serving
- Upload management

---

## Database Models

### Core Models
1. **User** - User accounts with roles, permissions, status
2. **ChatRoom** - Chat rooms (public, DM, group, mentorship, admin_internal)
3. **Message** - Chat messages with visibility flags
4. **DirectMessage** - Direct message conversations
5. **AuditLog** - Admin action audit trail

### Community Models
6. **Community** - Community groups
7. **CommunityMember** - Community membership
8. **CommunityPost** - Posts in communities
9. **CommunityComment** - Comments on community posts
10. **ModerationLog** - Community moderation actions

### Content Models
11. **Post** - User posts
12. **Comment** - Post comments
13. **Upload** - File uploads

### Learning Models
14. **Course** - Community courses
15. **Lesson** - Course lessons
16. **LessonProgress** - User lesson progress

### Other Models
17. **MentorshipSession** - Mentorship sessions
18. **Conversation** - DM conversations
19. **Payment** - Payment records
20. **ModerationLog** - Moderation actions

---

## API Endpoints

### Authentication (`/api/auth`)
- `POST /register` - Register new user
- `POST /login` - Login
- `POST /refresh` - Refresh tokens
- `POST /logout` - Logout
- `GET /me` - Get current user

### Chat (`/api/chat`)
- `GET /rooms` - Get user's rooms
- `GET /rooms/public` - Get public room
- `GET /rooms/:roomId/messages` - Get messages (pagination: 10000 limit)
- `POST /rooms/dm` - Create DM room
- `POST /messages/:id/pin` - Pin message
- `DELETE /messages/:id` - Delete message
- `POST /rooms/:roomId/lock` - Lock room (admin)
- `POST /rooms/:roomId/monitor` - Start monitoring (admin)

### Direct Messages (`/api/dm`)
- `GET /conversations` - Get DM conversations
- `POST /conversations` - Create conversation
- `GET /conversations/:id/messages` - Get messages
- `POST /conversations/:id/messages` - Send message
- `POST /conversations/:id/read` - Mark as read

### Groups (`/api/groups`)
- `POST /` - Create group (admin)
- `GET /` - List groups
- `GET /:id` - Get group
- `PATCH /:id` - Update group
- `POST /:id/members` - Add members
- `DELETE /:id/members` - Remove members
- `POST /:id/admins` - Add admin
- `DELETE /:id` - Delete group
- `POST /:id/leave` - Leave group

### Communities (`/api/communities`)
- `POST /` - Create community
- `GET /` - List communities
- `GET /:slug` - Get community by slug
- `PATCH /:id` - Update community
- `DELETE /:id` - Delete community
- `POST /:id/join` - Join community
- `POST /:id/leave` - Leave community
- `GET /:id/members` - Get members
- `POST /:id/members/:userId/approve` - Approve request
- `POST /:id/posts` - Create post
- `GET /:id/posts` - Get posts
- `POST /:id/payment/create-order` - Create payment order
- `POST /:id/payment/verify` - Verify payment

### Posts (`/api/posts`)
- `POST /` - Create post
- `GET /` - Get feed
- `GET /:id` - Get post
- `POST /:id/like` - Like post
- `DELETE /:id` - Delete post
- `GET /:id/comments` - Get comments
- `POST /:id/comments` - Create comment

### Users (`/api/users`)
- `GET /` - List users (admin)
- `GET /:id` - Get user
- `PATCH /:id/permissions` - Update permissions (admin)
- `PATCH /:id/status` - Update status (admin)
- `PATCH /profile` - Update own profile
- `POST /profile-picture` - Update picture

### Uploads (`/api/uploads`)
- `POST /` - Upload file
- `DELETE /:id` - Delete upload
- `GET /uploads/:type/:filename` - Serve file

### Search (`/api/search`)
- `GET /messages` - Search messages
- `GET /users` - Search users

### Audit (`/api/audit`)
- `GET /logs` - Get audit logs (admin)

### Mentorship (`/api/mentorship`)
- `GET /sessions` - List sessions (admin)
- `POST /sessions` - Create session (admin)
- `PATCH /sessions/:id` - Update session
- `GET /sessions/:id/export` - Export transcript

---

## Socket.IO Events

### Client → Server
- `join_room` - Join chat room
- `leave_room` - Leave room
- `send_message` - Send message
- `typing_start` - Start typing
- `typing_stop` - Stop typing
- `edit_message` - Edit message
- `admin:monitor` - Start monitoring (admin)
- `admin:stop_monitor` - Stop monitoring (admin)
- `admin:forward` - Forward messages (admin)
- `admin:delete_message` - Delete message (admin)

### Server → Client
- `new_message` - New message received
- `system_message` - System event
- `message_edited` - Message edited
- `message_deleted` - Message deleted
- `user_typing` - User typing indicator
- `room_locked` - Room locked
- `room_unlocked` - Room unlocked
- `error` - Error occurred

---

## Architecture Patterns

### 1. Service Layer Architecture
- All business logic in `services/` directory
- Controllers only handle HTTP requests/responses
- Services are reusable and testable

### 2. Guard Functions
- Pre-validation before actions
- Located in `guards/` directory
- Check permissions, status, room access

### 3. Middleware Chain
- Authentication (`auth.ts`)
- Validation (`validate.ts` with Zod)
- Rate limiting (`rateLimit.ts`)
- Error handling (`errorHandler.ts`)
- Request logging (`requestLogger.ts`)

### 4. Soft Deletion
- Messages use `deletedAt` field
- Can be recovered via scripts
- Hard deletion only when rooms are deleted

### 5. Visibility Flags
- Messages have `visibility.userVisible` and `visibility.adminVisible`
- Allows hiding messages from specific roles
- Used for moderation

### 6. Audit Logging
- All admin actions logged
- Stored in `AuditLog` model
- Includes user, action, details, timestamp

---

## Key Configuration

### Environment Variables (Backend)
```env
PORT=5000
NODE_ENV=production
MONGODB_URI=mongodb://...
JWT_ACCESS_SECRET=...
JWT_REFRESH_SECRET=...
CORS_ORIGIN=https://zhq.money
RATE_LIMIT_WINDOW_MS=60000
RATE_LIMIT_MAX_REQUESTS=100
MESSAGE_RATE_LIMIT_MAX=30
RAZORPAY_KEY_ID=...
RAZORPAY_KEY_SECRET=...
```

### Environment Variables (Frontend)
```env
NEXT_PUBLIC_API_URL=https://zhq.money
NEXT_PUBLIC_SOCKET_URL=https://zhq.money
NEXT_PUBLIC_RAZORPAY_KEY_ID=...
```

---

## Important Notes

### Message Limits
- **NO rate limiting** on sending messages (unlimited)
- **Pagination limit:** 10,000 messages per page (for loading, not sending)
- **Content limit:** 2000 characters per message
- **All messages kept permanently** (no auto-deletion)

### Message Recovery
- Soft-deleted messages can be recovered
- Hard-deleted messages (when rooms deleted) cannot be recovered
- Scripts available: `recover-messages`, `recover-group-messages`, `diagnose-messages`

### Deployment
- Backend runs on port 5010 (PM2: `zhq-backend-5010`)
- Frontend runs on port 5011 (PM2: `zhq-frontend-5011`)
- Apache reverse proxy routes `/api` to backend
- SSL via Let's Encrypt

### Database
- MongoDB with Mongoose ODM
- Collections: users, chatrooms, messages, directmessages, communities, etc.
- Indexes on frequently queried fields

---

## Scripts

### Backend Scripts
- `npm run dev` - Development server
- `npm run build` - Build TypeScript
- `npm run start` - Production server
- `npm run seed-admin` - Create admin user
- `npm run recover-messages` - Recover deleted messages
- `npm run recover-group-messages` - Recover group messages
- `npm run diagnose-messages` - Diagnose message status

### Frontend Scripts
- `npm run dev` - Development server
- `npm run build` - Production build
- `npm run start` - Production server

---

## File Naming Conventions

- **Controllers:** `*Controller.ts` (e.g., `chatController.ts`)
- **Services:** `*Service.ts` (e.g., `ChatService.ts`)
- **Models:** PascalCase (e.g., `Message.ts`, `ChatRoom.ts`)
- **Routes:** `*Routes.ts` (e.g., `chatRoutes.ts`)
- **Guards:** `*Guards.ts` (e.g., `messageGuards.ts`)
- **Middleware:** camelCase (e.g., `auth.ts`, `validate.ts`)

---

## Type Definitions

### User Roles
- `USER` - Regular user
- `ADMIN` - Admin user
- `SUPER_ADMIN` - Super admin

### Chat Types
- `public` - Public chat room
- `user_dm` - User direct message
- `admin_dm` - Admin direct message
- `mentorship` - Mentorship session
- `admin_internal` - Admin-only room
- `group` - Group chat

### User Status
- `active` - Normal user
- `muted` - Muted user
- `timed_out` - Temporarily restricted
- `banned` - Banned user

---

## Security Features

1. **JWT Authentication** - Secure token-based auth
2. **Password Hashing** - bcrypt with 12 rounds
3. **Rate Limiting** - API and auth endpoints
4. **CORS** - Configured origins
5. **Input Validation** - Zod schemas
6. **Permission Guards** - Pre-action checks
7. **Audit Logging** - Complete action trail
8. **Soft Deletion** - Recoverable deletions

---

## Real-time Features

- Socket.IO for bidirectional communication
- JWT authentication on socket connections
- Room-based message broadcasting
- Typing indicators
- Online/offline status
- Real-time message updates
- Admin monitoring capabilities

---

## Payment Integration

- Razorpay integration for community payments
- Payment orders and verification
- Payment history tracking
- Webhook support (configured)

---

## Email Integration

- Nodemailer for email sending
- SMTP configuration
- Email templates for notifications
- Support ticket notifications

---

This index provides a comprehensive overview of the ZEN-ChatSystem project structure, features, and architecture.
