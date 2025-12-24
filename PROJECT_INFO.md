# Apsox Chat System - Complete Project Information

## Project Overview

Apsox Chat System is a comprehensive real-time communication platform built with Node.js/Express/Socket.IO backend (TypeScript) and Next.js frontend. It features role-based access control, communities, mentorship sessions, social media-style posts, courses/lessons, payment integration, and full audit logging.

---

## Technology Stack

### Backend
- **Runtime**: Node.js 18+
- **Framework**: Express.js 4.18.2
- **Language**: TypeScript 5.3.3
- **Database**: MongoDB 6+ with Mongoose 8.0.3
- **Real-time**: Socket.IO 4.7.2
- **Authentication**: JWT (jsonwebtoken 9.0.2)
- **Password Hashing**: bcryptjs 2.4.3
- **File Upload**: multer 1.4.5-lts.1
- **Email**: nodemailer 6.10.1
- **Payment**: razorpay 2.9.6
- **Validation**: zod 3.22.4
- **Logging**: winston 3.19.0
- **Rate Limiting**: express-rate-limit 7.1.5
- **CORS**: cors 2.8.5
- **Cookies**: cookie-parser 1.4.6

### Frontend
- **Framework**: Next.js 14.0.4 (App Router)
- **Language**: TypeScript 5.3.3
- **UI Library**: React 18.2.0
- **Styling**: Tailwind CSS 3.4.0
- **State Management**: Zustand 4.4.7
- **Real-time**: socket.io-client 4.7.2
- **Icons**: lucide-react 0.303.0
- **Date Handling**: date-fns 3.6.0
- **Utilities**: clsx 2.1.1

### Infrastructure
- **Database**: MongoDB
- **File Storage**: Local filesystem (uploads directory)
- **Deployment**: Supports localhost, Cloudflare Tunnel, and VPS

---

## Project Structure

```
Apsox-ChatSystem/
├── backend/
│   ├── src/
│   │   ├── config/              # Configuration files
│   │   │   ├── database.ts      # MongoDB connection
│   │   │   └── index.ts         # App configuration
│   │   ├── models/              # Mongoose schemas (20 models)
│   │   ├── services/            # Business logic layer (24 services)
│   │   ├── controllers/         # Route handlers (17 controllers)
│   │   ├── routes/              # Express route definitions (17 route files)
│   │   ├── middleware/          # Auth, validation, rate limiting (6 files)
│   │   ├── guards/              # Permission check functions (3 files)
│   │   ├── socket/              # Socket.IO handlers (6 files)
│   │   ├── utils/               # Helper functions (3 files)
│   │   ├── types/               # TypeScript interfaces
│   │   └── index.ts             # Server entry point
│   ├── scripts/                 # Utility scripts
│   │   ├── seed-admin.ts        # Create admin user
│   │   ├── reset-database.ts    # Reset database
│   │   ├── migrate-phone-numbers.ts
│   │   └── test-email.ts
│   ├── uploads/                 # File uploads directory
│   │   ├── images/
│   │   ├── videos/
│   │   └── voice/
│   ├── logs/                    # Application logs
│   ├── dist/                    # Compiled JavaScript
│   ├── package.json
│   ├── tsconfig.json
│   └── env.example
│
├── frontend/
│   ├── src/
│   │   ├── app/                 # Next.js App Router pages
│   │   │   ├── admin/           # Admin dashboard pages
│   │   │   ├── auth/            # Authentication pages
│   │   │   ├── chat/            # Chat interface
│   │   │   ├── communities/     # Community pages
│   │   │   ├── dm/              # Direct messages
│   │   │   ├── posts/           # Social posts
│   │   │   ├── profile/         # User profile
│   │   │   └── page.tsx         # Home page
│   │   ├── components/         # React components
│   │   │   ├── admin/           # Admin components
│   │   │   ├── chat/            # Chat components
│   │   │   ├── posts/           # Post components
│   │   │   ├── providers/      # Context providers
│   │   │   └── ui/              # UI components
│   │   ├── lib/                 # Utilities
│   │   │   ├── api.ts           # API client
│   │   │   ├── socket.ts        # Socket client
│   │   │   └── utils.ts         # Helper functions
│   │   ├── stores/              # Zustand stores
│   │   │   ├── authStore.ts
│   │   │   ├── chatStore.ts
│   │   │   ├── dmStore.ts
│   │   │   └── toastStore.ts
│   │   └── types/               # TypeScript types
│   ├── package.json
│   ├── next.config.js
│   ├── tailwind.config.ts
│   └── tsconfig.json
│
├── shared/
│   └── types/
│       └── index.ts             # Shared TypeScript types
│
└── scripts/                      # Deployment scripts
    ├── auto-setup-cloudflared.js
    ├── start-cloudflared.bat
    ├── switch-to-localhost.js
    └── update-cloudflared-env.js
```

---

## Database Models (20 Models)

### Core Models
1. **User** - User accounts with roles, permissions, status
2. **Message** - Chat messages with visibility flags
3. **ChatRoom** - Chat rooms (public, DM, mentorship, admin)
4. **Conversation** - Direct message conversations
5. **DirectMessage** - Individual DM messages
6. **MentorshipSession** - Structured mentorship sessions
7. **AuditLog** - Complete audit trail of admin actions
8. **ModerationLog** - Moderation action logs

### Social Features
9. **Post** - Social media posts with media
10. **Comment** - Comments on posts
11. **Community** - User-created communities
12. **CommunityMember** - Community membership with roles
13. **CommunityPost** - Posts within communities
14. **CommunityComment** - Comments on community posts

### Learning Features
15. **Course** - Courses within communities
16. **Lesson** - Lessons within courses
17. **LessonProgress** - User progress tracking

### Payment & Uploads
18. **Payment** - Razorpay payment records
19. **Upload** - File upload metadata

### Indexes
- All models have appropriate indexes for performance
- Text search indexes on User (displayName, username)
- Compound indexes for common queries

---

## Core Features

### 1. Authentication & Authorization

#### User Roles
- **USER**: Standard user with basic permissions
- **ADMIN**: Full system access with monitoring capabilities

#### User Status
- **active**: Normal user
- **muted**: Cannot send messages
- **timed_out**: Temporary restriction with expiration
- **banned**: Permanent or temporary ban (soft/hard)

#### User Permissions
- `canUserChatUser`: Allow user-to-user DMs
- `chatRestrictedToAdmin`: Only admin chat allowed
- `mentorshipEnabled`: Can participate in mentorship
- `monitorable`: Can be monitored by admins

#### Authentication Flow
- JWT access tokens (15min expiry)
- JWT refresh tokens (7 days expiry)
- Token refresh on 401 errors
- Secure password hashing with bcryptjs
- Cookie-based refresh token storage

### 2. Real-time Chat System

#### Chat Room Types
- **public**: Global public chat room
- **user_dm**: User-to-user direct messages
- **admin_dm**: Admin-to-user messages
- **mentorship**: Time-bound mentorship sessions
- **admin_internal**: Admin-only rooms

#### Chat Features
- Real-time message delivery via Socket.IO
- Typing indicators
- Message editing
- Message deletion (soft delete with audit)
- Message pinning
- Reply to messages
- Message visibility flags (user/admin)
- Room locking/unlocking
- Room participant management
- Paginated message history
- System messages for events

#### Message Guards
- User status checks (banned, muted, timed out)
- Room access validation
- Permission checks
- Mentorship session state validation
- Spam detection
- Rate limiting

### 3. Direct Messages (DM)

#### Features
- Create conversations by username or user ID
- Real-time DM delivery
- Unread message tracking
- Mark as read functionality
- Edit/delete DM messages
- Conversation list with last message preview
- Paginated message history

### 4. Communities

#### Community Types
- **Public**: Anyone can view and join
- **Private**: Requires join request approval

#### Community Features
- Create communities with custom names, descriptions, cover images
- Unique slug-based URLs
- Community rules and guidelines
- Auto-approve join requests option
- Paid communities with Razorpay integration
- Community ownership and admin roles
- Moderator roles
- Member management (approve/reject requests)
- Member roles: owner, admin, moderator, member
- Member status: active, pending, banned

#### Community Pages
- **Feed**: Community posts with comments
- **About**: Description and rules
- **Members**: Member list with roles
- **Classroom**: Courses and lessons

### 5. Community Posts & Comments

#### Post Features
- Create posts with text and media (images/videos)
- Like posts
- Comment on posts
- Delete posts (admins/moderators/authors)
- Pin posts
- Media upload support
- Paginated feed with cursor-based pagination

#### Comment Features
- Nested comments on posts
- Like comments
- Delete comments
- Paginated comments

### 6. Courses & Lessons (Classroom)

#### Course Features
- Create courses within communities
- Course description
- Publish/unpublish courses
- Course ordering
- Delete courses (cascades to lessons)

#### Lesson Features
- Create lessons within courses
- Lesson title and content
- Video URL support
- Lesson ordering
- Edit/delete lessons
- Mark lessons as complete
- Track lesson progress per user

### 7. Social Posts (Global Feed)

#### Features
- Create posts with multiple images/videos
- Caption support
- Like posts
- Comment system
- Disable/enable comments
- Delete posts
- Paginated feed
- Real-time updates via Socket.IO

### 8. Mentorship Sessions

#### Features
- Admin-created mentorship sessions
- Scheduled start times
- Session status: scheduled, active, paused, ended
- Dedicated chat room per session
- Admin notes
- Message count tracking
- Export session transcripts
- Session management dashboard

### 9. Admin Dashboard

#### Admin Pages
- **Users**: User management, permissions, status updates
- **Mentorship**: Session management and monitoring
- **Audit**: Complete audit log viewing and export
- **Monitor**: Silent chat monitoring
- **Support**: Support ticket management

#### Admin Features
- View all users with filters
- Update user permissions
- Change user status (mute, timeout, ban)
- Create admin users
- Update user roles
- Monitor any chat room silently
- Forward messages from monitored rooms
- View complete audit trail
- Export audit logs
- Manage mentorship sessions
- Handle support tickets

### 10. Moderation System

#### Moderation Actions
- **Mute**: Prevent user from sending messages
- **Timeout**: Temporary restriction with duration
- **Ban**: Soft (reversible) or hard (permanent)
- **Message Deletion**: Soft delete with reason
- **Room Locking**: Prevent new messages in room

#### Moderation Logs
- All moderation actions logged
- Reason tracking
- Admin identification
- Timestamp recording

### 11. File Upload System

#### Upload Types
- **Images**: jpg, jpeg, png, gif, webp
- **Videos**: mp4, webm, mov
- **Voice**: webm, mp3, wav, ogg

#### Features
- Multer-based file upload
- Organized storage (images/, videos/, voice/)
- File metadata tracking
- File deletion
- Static file serving
- CORS support for uploads
- Content-type headers

### 12. Payment Integration

#### Features
- Razorpay payment gateway
- Support for paid communities
- Multiple currencies (INR, USD, EUR)
- Payment status tracking (pending, completed, failed)
- Payment verification with signatures
- Payment history

### 13. Search System

#### Search Features
- Search messages by text
- Search users by name/username
- Paginated search results
- Full-text search indexes

### 14. Support System

#### Features
- Create support tickets
- Link tickets to punishments
- Ticket status tracking
- Admin ticket management

### 15. Audit Logging

#### Logged Actions
- All admin actions
- User status changes
- Permission updates
- Message deletions
- Room operations
- Moderation actions
- Payment transactions

#### Audit Features
- Complete action trail
- User identification
- Timestamp recording
- Action details
- Export functionality

---

## API Endpoints

### Authentication (`/api/auth`)
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - Login
- `POST /api/auth/refresh` - Refresh access token
- `POST /api/auth/logout` - Logout
- `GET /api/auth/me` - Get current user

### Users (`/api/users`)
- `GET /api/users` - List users (admin, paginated, filters)
- `GET /api/users/:id` - Get user by ID
- `GET /api/users/:id/profile` - Get public profile
- `PATCH /api/users/:id/permissions` - Update permissions (admin)
- `PATCH /api/users/:id/status` - Update user status (admin)
- `PATCH /api/users/:id/role` - Update user role (admin)
- `POST /api/users/admin` - Create admin user (admin)
- `PATCH /api/users/profile` - Update own profile
- `POST /api/users/profile-picture` - Update profile picture

### Chat (`/api/chat`)
- `GET /api/chat/rooms` - Get user's rooms
- `GET /api/chat/rooms/public` - Get public room
- `GET /api/chat/rooms/:roomId/messages` - Get messages (paginated)
- `GET /api/chat/rooms/:roomId/pinned` - Get pinned messages
- `POST /api/chat/rooms/dm` - Create DM room
- `POST /api/chat/messages/:id/pin` - Pin message
- `POST /api/chat/messages/:id/unpin` - Unpin message
- `DELETE /api/chat/messages/:id` - Delete message (admin)
- `POST /api/chat/rooms` - Create room (admin)
- `DELETE /api/chat/rooms/:id` - Delete room (admin)
- `DELETE /api/chat/rooms/:id/user` - Leave room
- `PATCH /api/chat/rooms/:id/lock` - Lock room (admin)
- `PATCH /api/chat/rooms/:id/unlock` - Unlock room (admin)
- `POST /api/chat/rooms/:id/monitor` - Start monitoring (admin)
- `DELETE /api/chat/rooms/:id/monitor` - Stop monitoring (admin)
- `POST /api/chat/rooms/:id/participants` - Add participant (admin)
- `DELETE /api/chat/rooms/:id/participants/:userId` - Remove participant (admin)

### Direct Messages (`/api/dm`)
- `GET /api/dm/conversations` - Get all conversations
- `POST /api/dm/conversations` - Create conversation
- `GET /api/dm/conversations/:id/messages` - Get messages (paginated)
- `POST /api/dm/conversations/:id/messages` - Send message
- `POST /api/dm/conversations/:id/read` - Mark as read
- `PATCH /api/dm/messages/:id` - Edit message
- `DELETE /api/dm/messages/:id` - Delete message

### Posts (`/api/posts`)
- `POST /api/posts` - Create post (multipart/form-data)
- `GET /api/posts` - Get posts (cursor pagination)
- `GET /api/posts/:id` - Get post by ID
- `POST /api/posts/:id/like` - Like/unlike post
- `DELETE /api/posts/:id` - Delete post
- `POST /api/posts/:id/comments/disable` - Disable comments
- `POST /api/posts/:id/comments/enable` - Enable comments
- `GET /api/posts/:id/comments` - Get comments (paginated)
- `POST /api/posts/:id/comments` - Create comment
- `GET /api/posts/stats` - Get post statistics

### Comments (`/api/comments`)
- `DELETE /api/comments/:id` - Delete comment

### Communities (`/api/communities`)
- `POST /api/communities` - Create community
- `GET /api/communities` - List communities (paginated, filters)
- `GET /api/communities/:slug` - Get community by slug
- `GET /api/communities/id/:id` - Get community by ID
- `PATCH /api/communities/:id` - Update community
- `DELETE /api/communities/:id` - Delete community

### Community Members (`/api/communities/:id/members`)
- `POST /api/communities/:id/join` - Join community
- `POST /api/communities/:id/leave` - Leave community
- `GET /api/communities/:id/members` - Get members (paginated, filters)
- `GET /api/communities/:id/members/pending` - Get pending requests
- `POST /api/communities/:id/members/:userId/approve` - Approve request
- `POST /api/communities/:id/members/:userId/reject` - Reject request
- `PATCH /api/communities/:id/members/:userId/role` - Update member role

### Community Posts (`/api/communities/:id/posts`)
- `POST /api/communities/:id/posts` - Create post (multipart/form-data)
- `GET /api/communities/:id/posts` - Get posts (cursor pagination)
- `GET /api/communities/posts/:id` - Get post by ID
- `PATCH /api/communities/posts/:id` - Update post
- `DELETE /api/communities/posts/:id` - Delete post
- `POST /api/communities/posts/:id/pin` - Pin post
- `POST /api/communities/posts/:id/like` - Like/unlike post

### Community Comments (`/api/communities/posts/:id/comments`)
- `POST /api/communities/posts/:id/comments` - Create comment
- `GET /api/communities/posts/:id/comments` - Get comments (paginated)
- `DELETE /api/communities/comments/:id` - Delete comment

### Community Moderation (`/api/communities/:id/moderation`)
- `POST /api/communities/:id/moderation/ban` - Ban member
- `POST /api/communities/:id/moderation/unban` - Unban member
- `POST /api/communities/:id/moderation/mute` - Mute member
- `POST /api/communities/:id/moderation/unmute` - Unmute member

### Courses (`/api/communities/:id/courses`)
- `GET /api/communities/:id/courses` - Get courses
- `POST /api/communities/:id/courses` - Create course
- `DELETE /api/communities/courses/:id` - Delete course

### Lessons (`/api/communities/courses/:id/lessons`)
- `GET /api/communities/courses/:id/lessons` - Get lessons
- `POST /api/communities/courses/:id/lessons` - Create lesson
- `PATCH /api/communities/lessons/:id` - Update lesson
- `DELETE /api/communities/lessons/:id` - Delete lesson
- `POST /api/communities/lessons/:id/complete` - Mark lesson complete

### Mentorship (`/api/mentorship`)
- `GET /api/mentorship/sessions` - List sessions (admin, paginated, filters)
- `POST /api/mentorship/sessions` - Create session (admin)
- `PATCH /api/mentorship/sessions/:id` - Update session (admin)
- `PATCH /api/mentorship/sessions/:id/status` - Update status (admin)
- `GET /api/mentorship/sessions/:id/export` - Export transcript (admin)

### Audit (`/api/audit`)
- `GET /api/audit/logs` - Get audit logs (admin, paginated, filters)
- `GET /api/audit/logs/export` - Export logs (admin)

### Search (`/api/search`)
- `GET /api/search/messages` - Search messages (paginated)
- `GET /api/search/users` - Search users (paginated)

### Uploads (`/api/uploads`)
- `POST /api/uploads` - Upload file (multipart/form-data)
- `DELETE /api/uploads/:id` - Delete upload
- `GET /uploads/:type/:filename` - Serve uploaded file

### Support (`/api/support`)
- `POST /api/support/tickets` - Create support ticket
- `GET /api/support/tickets` - Get tickets (admin, paginated, filters)

### Health Check
- `GET /api/health` - Health check endpoint

---

## Socket.IO Events

### Client to Server Events

#### Chat Events
- `join_room` - Join a chat room
  - Payload: `{ roomId: string }`
- `leave_room` - Leave a chat room
  - Payload: `{ roomId: string }`
- `send_message` - Send a message
  - Payload: `{ roomId: string, content: string, replyTo?: string }`
- `typing_start` - Start typing indicator
  - Payload: `{ roomId: string }`
- `typing_stop` - Stop typing indicator
  - Payload: `{ roomId: string }`
- `edit_message` - Edit a message
  - Payload: `{ messageId: string, content: string }`

#### Admin Events
- `admin:monitor` - Start monitoring a room (admin)
  - Payload: `{ roomId: string, silent?: boolean }`
- `admin:forward` - Forward messages from monitored room (admin)
  - Payload: `{ roomId: string, targetRoomId: string }`

#### Community Events
- `community:join` - Join community room
  - Payload: `{ communityId: string }`
- `community:leave` - Leave community room
  - Payload: `{ communityId: string }`

### Server to Client Events

#### Message Events
- `new_message` - New message received
  - Payload: `{ message: Message, roomId: string }`
- `message_edited` - Message was edited
  - Payload: `{ messageId: string, content: string, roomId: string }`
- `message_deleted` - Message was deleted
  - Payload: `{ messageId: string, roomId: string }`
- `system_message` - System event message
  - Payload: `{ content: string, roomId: string, type: string }`

#### Room Events
- `room_locked` - Room was locked
  - Payload: `{ roomId: string, reason?: string }`
- `room_unlocked` - Room was unlocked
  - Payload: `{ roomId: string }`
- `room_joined` - Successfully joined room
  - Payload: `{ roomId: string }`
- `room_left` - Left room
  - Payload: `{ roomId: string }`

#### User Events
- `user_typing` - User is typing
  - Payload: `{ userId: string, displayName: string, roomId: string }`
- `user_stopped_typing` - User stopped typing
  - Payload: `{ userId: string, roomId: string }`

#### Post Events
- `post:created` - New post created
  - Payload: `{ post: Post }`
- `post:updated` - Post updated
  - Payload: `{ post: Post }`
- `post:deleted` - Post deleted
  - Payload: `{ postId: string }`
- `post:liked` - Post liked/unliked
  - Payload: `{ postId: string, likeCount: number }`

#### Community Events
- `community:joined` - Joined community room
  - Payload: `{ communityId: string }`
- `community:left` - Left community room
  - Payload: `{ communityId: string }`
- `community:post:created` - Community post created
  - Payload: `{ post: CommunityPost, communityId: string }`
- `community:post:updated` - Community post updated
  - Payload: `{ post: CommunityPost, communityId: string }`
- `community:post:deleted` - Community post deleted
  - Payload: `{ postId: string, communityId: string }`

#### Error Events
- `error` - Error occurred
  - Payload: `{ code: string, message: string }`

---

## Frontend Pages & Routes

### Public Pages
- `/` - Landing page with features overview
- `/auth/login` - User login
- `/auth/register` - User registration

### Authenticated Pages
- `/chat` - Main chat interface with sidebar
- `/dm` - Direct messages interface
- `/posts` - Global social posts feed
- `/posts/[id]` - Individual post view
- `/profile` - User profile page
- `/u/[username]` - Public user profile

### Community Pages
- `/communities` - Browse all communities
- `/communities/create` - Create new community (admin)
- `/communities/[slug]` - Community page with tabs:
  - Feed: Community posts
  - About: Description and rules
  - Members: Member list
  - Classroom: Courses and lessons

### Admin Pages
- `/admin` - Admin dashboard
- `/admin/users` - User management
- `/admin/mentorship` - Mentorship session management
- `/admin/audit` - Audit log viewer
- `/admin/monitor` - Chat monitoring interface
- `/admin/support` - Support ticket management

### Other Pages
- `/appeal` - Appeal moderation actions

---

## Frontend Components

### Chat Components
- `ChatHeader` - Room header with info
- `ChatSidebar` - Room list and navigation
- `ChatWindow` - Main chat interface
- `MessageList` - Message display with pagination
- `MessageInput` - Message input with typing indicators
- `SystemMessage` - System event messages
- `TypingIndicator` - Typing status display

### Post Components
- `PostFeed` - Infinite scroll post feed
- `PostCard` - Individual post display
- `CreatePostModal` - Post creation modal
- `CommentsDrawer` - Comments sidebar
- `MediaViewer` - Image/video viewer

### Admin Components
- `AdminLayout` - Admin dashboard layout

### UI Components
- `Toast` - Toast notification component
- `UserProfileModal` - User profile modal

---

## State Management (Zustand Stores)

### authStore
- User authentication state
- Token management
- Login/logout functions
- Auth checking

### chatStore
- Chat rooms list
- Current room
- Messages
- Typing indicators
- Socket event handlers

### dmStore
- DM conversations
- Current conversation
- Messages
- Unread counts
- Socket event handlers

### toastStore
- Toast notifications
- Show/hide toasts

---

## Environment Variables

### Backend (.env)
```env
# Server
PORT=5000
NODE_ENV=development

# MongoDB
MONGODB_URI=mongodb://localhost:27017/apsox

# JWT
JWT_ACCESS_SECRET=your-super-secret-access-key-change-in-production
JWT_REFRESH_SECRET=your-super-secret-refresh-key-change-in-production
JWT_ACCESS_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d

# CORS
CORS_ORIGIN=http://localhost:3000

# Rate Limiting
RATE_LIMIT_WINDOW_MS=60000
RATE_LIMIT_MAX_REQUESTS=100
MESSAGE_RATE_LIMIT_MAX=30

# Email (optional)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-app-password

# Razorpay (optional)
RAZORPAY_KEY_ID=your-key-id
RAZORPAY_KEY_SECRET=your-key-secret
```

### Frontend (.env.local)
```env
NEXT_PUBLIC_API_URL=http://localhost:5000
```

---

## Key Architecture Principles

### 1. Service Layer Architecture
- All business logic in services
- Controllers only handle HTTP requests/responses
- Services are reusable across controllers and socket handlers

### 2. Guard Functions
- Pre-validation before any action
- Centralized permission checks
- Consistent error responses

### 3. Audit Everything
- All admin actions logged
- Complete audit trail
- Exportable logs

### 4. Role-based Visibility
- Messages have user/admin visibility flags
- Content filtered by role
- Permission-based access control

### 5. System Messages
- Auto-generated for important events
- Consistent formatting
- Broadcast to relevant users

### 6. Soft Deletes
- Messages and posts soft-deleted
- Audit trail preserved
- Reversible actions

### 7. Pagination
- Cursor-based for feeds (posts)
- Page-based for lists (users, messages)
- Consistent pagination responses

### 8. Real-time Updates
- Socket.IO for instant updates
- Optimistic UI updates
- Event-driven architecture

---

## Security Features

### Authentication
- JWT-based authentication
- Refresh token rotation
- Secure password hashing (bcryptjs)
- Token expiration handling

### Authorization
- Role-based access control (RBAC)
- Permission flags
- Guard functions for validation
- Route-level protection

### Rate Limiting
- API rate limiting (100 requests/minute)
- Message rate limiting (30 messages/minute)
- Per-user rate limits

### Input Validation
- Zod schema validation
- Request validation middleware
- File upload validation
- XSS protection

### Audit Logging
- Complete action trail
- Admin action tracking
- Security event logging

---

## File Upload System

### Supported Types
- **Images**: jpg, jpeg, png, gif, webp
- **Videos**: mp4, webm, mov
- **Voice**: webm, mp3, wav, ogg

### Storage Structure
```
uploads/
├── images/
│   └── [timestamp]-[uuid].[ext]
├── videos/
│   └── [timestamp]-[uuid].[ext]
└── voice/
    └── [timestamp]-[uuid].[ext]
```

### Features
- Multer middleware for file handling
- File size limits
- MIME type validation
- Unique filename generation
- Metadata tracking in database
- Static file serving
- CORS support

---

## Payment Integration (Razorpay)

### Features
- Create payment orders
- Verify payment signatures
- Support multiple currencies (INR, USD, EUR)
- Payment status tracking
- Payment history

### Flow
1. User initiates payment for paid community
2. Backend creates Razorpay order
3. Frontend redirects to Razorpay checkout
4. Razorpay callback with payment details
5. Backend verifies signature
6. Payment record created
7. User granted access to community

---

## Deployment Considerations

### Backend
- Node.js 18+ required
- MongoDB connection string
- Environment variables setup
- File upload directory permissions
- Static file serving configuration
- CORS configuration for production
- Rate limiting tuning
- Log rotation setup

### Frontend
- Next.js build process
- Environment variable configuration
- API URL configuration
- Static asset optimization
- Server-side rendering considerations

### Infrastructure
- Reverse proxy (nginx) for production
- SSL/TLS certificates
- Database backups
- File storage (consider cloud storage for production)
- Monitoring and logging
- Error tracking

---

## Development Setup

### Backend Setup
```bash
cd backend
npm install
cp env.example .env
# Edit .env with your configuration
npm run dev
```

### Frontend Setup
```bash
cd frontend
npm install
# Create .env.local with NEXT_PUBLIC_API_URL
npm run dev
```

### Database Setup
1. Install MongoDB 6+
2. Start MongoDB service
3. Update MONGODB_URI in backend .env
4. Run seed script: `npm run seed-admin`

### Creating Admin User
```bash
cd backend
npm run seed-admin
# Or use MongoDB shell to create admin manually
```

---

## Testing & Scripts

### Backend Scripts
- `npm run dev` - Development server with hot reload
- `npm run build` - Build TypeScript
- `npm run start` - Production server
- `npm run lint` - Lint code
- `npm run lint:fix` - Fix linting issues
- `npm run reset-db` - Reset database
- `npm run seed-admin` - Create admin user
- `npm run migrate-phone` - Migrate phone numbers

### Frontend Scripts
- `npm run dev` - Development server
- `npm run build` - Production build
- `npm run start` - Production server
- `npm run lint` - Lint code

---

## Important Notes

### API Response Format
All API responses follow this format:
```typescript
{
  success: boolean;
  data?: any;
  error?: string;
  nextCursor?: string; // For cursor pagination
  page?: number; // For page pagination
  totalPages?: number; // For page pagination
}
```

### Error Handling
- Consistent error responses
- HTTP status codes
- Error messages for clients
- Server-side error logging

### Socket Authentication
- JWT token required for socket connection
- Token validated on connection
- User info attached to socket
- Automatic disconnection on auth failure

### File Upload Limits
- Configure in multer middleware
- Consider file size limits
- Validate file types
- Handle upload errors gracefully

### Database Indexes
- All models have appropriate indexes
- Text search indexes on searchable fields
- Compound indexes for common queries
- Regular index maintenance recommended

---

## Future Enhancements (Potential)

1. **Real-time Notifications**
   - Push notifications
   - Email notifications
   - In-app notification center

2. **Advanced Search**
   - Full-text search
   - Advanced filters
   - Search history

3. **Media Features**
   - Image editing
   - Video processing
   - Voice message playback

4. **Analytics**
   - User activity tracking
   - Community analytics
   - Engagement metrics

5. **Mobile App**
   - React Native app
   - Push notifications
   - Offline support

6. **Advanced Moderation**
   - AI-powered content filtering
   - Automated moderation
   - Content reporting system

7. **Social Features**
   - User following
   - Activity feed
   - Mentions and tags

8. **Cloud Storage**
   - AWS S3 integration
   - CDN for media
   - Backup system

---

## License

MIT License

---

## Contact & Support

For questions or issues, refer to the project repository or create an issue.

---

**Last Updated**: Generated from codebase analysis
**Version**: 1.0.0
**Project Name**: Apsox Chat System



