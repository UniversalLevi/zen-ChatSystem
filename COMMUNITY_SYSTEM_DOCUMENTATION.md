# Community System Documentation

Complete documentation for implementing the Community System in the mobile app. This document covers all aspects of how communities work, including public/private communities, roles, permissions, posts, comments, payments, moderation, and more.

---

## Table of Contents

1. [Overview](#overview)
2. [Community Types](#community-types)
3. [Data Models](#data-models)
4. [Member Roles & Statuses](#member-roles--statuses)
5. [API Endpoints](#api-endpoints)
6. [Permissions & Access Control](#permissions--access-control)
7. [Features](#features)
8. [Business Logic](#business-logic)
9. [Implementation Guide](#implementation-guide)

---

## Overview

The Community System allows users to create, join, and participate in communities. Communities can be public or private, free or paid, and support features like posts, comments, moderation, courses, and more.

### Key Concepts

- **Community**: A group where users can share posts, comments, and access content
- **Membership**: A user's relationship with a community (role and status)
- **Visibility**: Determines who can see and join a community (public vs private)
- **Payment**: Optional payment requirement for joining paid communities
- **Moderation**: Role-based moderation system for managing content and members

---

## Community Types

### Public Communities

- **Visibility**: `public`
- **Who can view**: Only active members (membership required to view content)
- **Who can join**: Anyone can request to join
- **Join process**:
  - If `autoApprove` is `true`: User automatically becomes active member
  - If `autoApprove` is `false`: User becomes pending, requires admin/owner approval
- **Paid communities**: Cannot be public (only private communities can be paid)

### Private Communities

- **Visibility**: `private`
- **Who can view**: Anyone can view community info (to show "Request to Join" button), but content access requires active membership
- **Who can join**: Users must request to join
- **Join process**:
  - If paid: User must complete payment first, then automatically approved
  - If free and `autoApprove` is `true`: User automatically becomes active member
  - If free and `autoApprove` is `false`: User becomes pending, requires admin/owner approval
- **Paid communities**: Can be paid with price in INR, USD, or EUR

### Special Access

- **System Admins (`ADMIN` or `SUPER_ADMIN`)**: Can view any community regardless of membership
- **Community Owner**: Has full control over the community
- **Community Admins**: Can manage community settings, members, and content
- **Community Moderators**: Can moderate content and timeout users

---

## Data Models

### Community Model

```typescript
interface Community {
  _id: ObjectId;
  name: string;                    // 3-100 characters, required
  slug: string;                    // Unique URL-friendly identifier (auto-generated from name)
  description?: string;            // Optional, max 2000 characters
  coverImage?: string;             // URL to cover image
  ownerId: ObjectId;               // Reference to User (creator)
  admins: ObjectId[];              // Array of admin user IDs
  moderators: ObjectId[];          // Array of moderator user IDs
  visibility: 'public' | 'private'; // Required, default: 'public'
  rules?: string;                  // Optional community rules, max 5000 characters
  autoApprove: boolean;            // Auto-approve join requests, default: false
  isPaid: boolean;                 // Whether community requires payment, default: false
  price?: number;                  // Price (required if isPaid is true), min: 0
  currency: 'INR' | 'USD' | 'EUR'; // Currency for paid communities, default: 'INR'
  createdAt: Date;
  updatedAt: Date;
}
```

**Constraints:**
- Paid communities must be private (`isPaid: true` requires `visibility: 'private'`)
- Price is required and must be > 0 when `isPaid: true`
- Slug is auto-generated from name, made unique if duplicate exists

### CommunityMember Model

```typescript
interface CommunityMember {
  _id: ObjectId;
  communityId: ObjectId;           // Reference to Community
  userId: ObjectId;                // Reference to User
  role: 'owner' | 'admin' | 'moderator' | 'member'; // Default: 'member'
  status: 'active' | 'pending' | 'timeout' | 'softbanned'; // Default: 'active'
  timeoutUntil?: Date;             // For timeout status
  joinedAt: Date;                  // When user joined/requested to join
  createdAt: Date;
  updatedAt: Date;
}
```

**Unique Constraint:** `(communityId, userId)` - One membership per user per community

### CommunityPost Model

```typescript
interface CommunityPostMedia {
  uploadId: ObjectId;              // Reference to Upload
  type: 'image' | 'video';
  url: string;
  filename: string;
  size: number;
}

interface CommunityPost {
  _id: ObjectId;
  communityId: ObjectId;           // Reference to Community
  authorId: ObjectId;              // Reference to User
  content: string;                 // Required, max 2000 characters
  media: CommunityPostMedia[];     // Optional, max 5 items
  likes: ObjectId[];               // Array of user IDs who liked
  isPinned: boolean;               // Default: false
  isDeleted: boolean;              // Soft delete flag, default: false
  createdAt: Date;
  updatedAt: Date;
}
```

**Constraints:**
- Maximum 5 media items per post
- Content required, max 2000 characters
- Only image and video types allowed for media

### CommunityComment Model

```typescript
interface CommunityComment {
  _id: ObjectId;
  postId: ObjectId;                // Reference to CommunityPost
  authorId: ObjectId;              // Reference to User
  content: string;                 // Required, max 2000 characters
  isDeleted: boolean;              // Soft delete flag, default: false
  createdAt: Date;
  updatedAt: Date;
}
```

**Note:** Comments are simple text-based, no media support

---

## Member Roles & Statuses

### Roles

1. **Owner**
   - Full control over community
   - Can edit/delete community
   - Can change community visibility
   - Can manage all roles
   - Cannot leave (must delete community or transfer ownership)
   - Created automatically when community is created

2. **Admin**
   - Can edit community settings (except visibility)
   - Can manage member roles
   - Can approve/reject join requests
   - Can moderate content (delete posts/comments)
   - Can timeout/softban members
   - Can pin posts
   - Managed by owner

3. **Moderator**
   - Can delete posts and comments
   - Can timeout users
   - Can pin posts
   - Cannot manage roles
   - Cannot edit community settings
   - Managed by owner or admin

4. **Member**
   - Can post and comment (if active)
   - Can like posts
   - Cannot moderate
   - Default role for new members

### Statuses

1. **active**
   - Full access to community
   - Can post, comment, like
   - Default status after approval

2. **pending**
   - Waiting for approval to join
   - Cannot access content
   - Cannot post/comment
   - Applicable for private communities with `autoApprove: false`

3. **timeout**
   - Temporarily restricted
   - Set by moderators/admins
   - Has `timeoutUntil` date
   - Cannot post/comment until timeout expires
   - Auto-converts to `active` when timeout expires

4. **softbanned**
   - Permanently banned from community
   - Cannot access content
   - Cannot post/comment
   - Cannot rejoin (must be removed by admin/owner)
   - Different from leaving (banned users are blocked)

---

## API Endpoints

### Base URL
All community endpoints are under `/api/communities`

### Authentication
Most endpoints require authentication via Bearer token:
```
Authorization: Bearer <access_token>
```

---

### 1. Community Management

#### Create Community
```
POST /api/communities
Authorization: Required
Role: ADMIN only

Body:
{
  "name": "Community Name",          // Required, 3-100 chars
  "description": "Description",      // Optional
  "coverImage": "url",               // Optional
  "visibility": "public" | "private", // Optional, default: "public"
  "rules": "Community rules",        // Optional
  "autoApprove": true,               // Optional, default: false
  "isPaid": false,                   // Optional, default: false
  "price": 0,                        // Required if isPaid: true
  "currency": "INR"                  // Optional, default: "INR"
}

Response (201):
{
  "success": true,
  "data": {
    "_id": "...",
    "name": "Community Name",
    "slug": "community-name",
    "description": "...",
    "ownerId": { "_id": "...", "displayName": "...", ... },
    "visibility": "public",
    "autoApprove": false,
    "isPaid": false,
    "createdAt": "...",
    ...
  }
}
```

#### List Communities
```
GET /api/communities?page=1&limit=20&visibility=public&search=query&ownerId=userId
Authorization: Optional (public listing with optional auth for visibility checks)

Query Parameters:
- page: number (default: 1)
- limit: number (default: 20)
- visibility: "public" | "private" (optional filter)
- search: string (optional, searches name and description)
- ownerId: string (optional, filter by owner)

Response (200):
{
  "success": true,
  "data": [Community, ...],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 100,
    "totalPages": 5
  }
}
```

#### Get Community by Slug
```
GET /api/communities/:slug
Authorization: Optional

Response (200):
{
  "success": true,
  "data": Community
}

Response (403 - Access Denied):
{
  "success": false,
  "error": "You do not have access to this community",
  "code": "FORBIDDEN",
  "data": Community,  // Community data included for "Request to Join" UI
  "accessDenied": true
}
```

#### Get Community by ID
```
GET /api/communities/id/:id
Authorization: Required

Response (200):
{
  "success": true,
  "data": Community
}
```

#### Update Community
```
PATCH /api/communities/:id
Authorization: Required
Role: Owner or Admin

Body:
{
  "name": "...",           // Optional
  "description": "...",    // Optional
  "coverImage": "...",     // Optional
  "visibility": "...",     // Optional (owner only)
  "rules": "...",          // Optional
  "autoApprove": true,     // Optional
  "isPaid": false,         // Optional
  "price": 0,              // Optional
  "currency": "INR"        // Optional
}

Response (200):
{
  "success": true,
  "data": Community
}
```

#### Delete Community
```
DELETE /api/communities/:id
Authorization: Required
Role: Owner only

Response (200):
{
  "success": true,
  "message": "Community deleted successfully"
}
```

---

### 2. Membership Management

#### Join Community
```
POST /api/communities/:id/join
Authorization: Required

Response (200):
{
  "success": true,
  "data": {
    "_id": "...",
    "communityId": "...",
    "userId": "...",
    "role": "member",
    "status": "active" | "pending",
    "joinedAt": "...",
    ...
  }
}

Error Codes:
- 403 FORBIDDEN: "You are banned from this community" (softbanned)
- 402 PAYMENT_REQUIRED: "Payment required to join this community" (paid community, no payment)
```

**Join Logic:**
1. Check if already member (return existing if active)
2. If softbanned, reject
3. If paid community: Check for completed payment, reject if none
4. Determine initial status:
   - Paid community: Always `active` (payment = approval)
   - Private + autoApprove: `active`
   - Private + !autoApprove: `pending`
   - Public + autoApprove: `active`
   - Public + !autoApprove: `pending`

#### Leave Community
```
POST /api/communities/:id/leave
Authorization: Required
Role: Cannot be owner

Response (200):
{
  "success": true,
  "message": "Left community successfully"
}
```

#### Get Members
```
GET /api/communities/:id/members?page=1&limit=50&role=member&status=active&search=query
Authorization: Required

Query Parameters:
- page: number (default: 1)
- limit: number (default: 50)
- role: "owner" | "admin" | "moderator" | "member" (optional filter)
- status: "active" | "pending" | "timeout" | "softbanned" (optional filter)
- search: string (optional, searches user displayName and username)

Response (200):
{
  "success": true,
  "data": [
    {
      "_id": "...",
      "communityId": "...",
      "userId": { "_id": "...", "displayName": "...", "username": "...", ... },
      "role": "member",
      "status": "active",
      "joinedAt": "...",
      ...
    },
    ...
  ],
  "pagination": {
    "page": 1,
    "limit": 50,
    "total": 100,
    "totalPages": 2
  }
}
```

#### Update Member Role
```
PATCH /api/communities/:id/members/:userId/role
Authorization: Required
Role: Owner or Admin

Body:
{
  "role": "admin" | "moderator" | "member"
}

Response (200):
{
  "success": true,
  "data": CommunityMember
}

Constraints:
- Cannot change owner role
- Cannot set role to owner (use separate ownership transfer)
- Owner can change any role
- Admin can change roles (except owner)
```

#### Approve Join Request
```
POST /api/communities/:id/members/:userId/approve
Authorization: Required
Role: Owner or Admin

Response (200):
{
  "success": true,
  "data": CommunityMember
}
```

#### Reject Join Request
```
POST /api/communities/:id/members/:userId/reject
Authorization: Required
Role: Owner or Admin

Response (200):
{
  "success": true,
  "message": "Join request rejected"
}
```

#### Get Pending Requests
```
GET /api/communities/:id/pending-requests?page=1&limit=50
Authorization: Required
Role: Owner or Admin

Response (200):
{
  "success": true,
  "data": [CommunityMember, ...],
  "pagination": { ... }
}
```

---

### 3. Posts

#### Create Post
```
POST /api/communities/:id/posts
Authorization: Required
Content-Type: multipart/form-data (or application/json for Android)

Multipart Body:
- media: File[] (optional, max 5 files, images/videos only)
- content: string (required, max 2000 chars)

JSON Body (Android):
{
  "content": "Post content",
  "media": ["uploadId1", "uploadId2"]  // Array of upload IDs from /api/uploads
}

Response (201):
{
  "success": true,
  "data": {
    "_id": "...",
    "communityId": { "_id": "...", "name": "...", "slug": "..." },
    "authorId": { "_id": "...", "displayName": "...", ... },
    "content": "...",
    "media": [...],
    "likes": [],
    "isPinned": false,
    "createdAt": "...",
    ...
  }
}

Requirements:
- User must be active member of community
- Cannot post if softbanned or timed out
- Media must be uploaded via /api/uploads first (for Android)
```

#### Get Feed (Posts)
```
GET /api/communities/:id/posts?cursor=&limit=20
Authorization: Required

Query Parameters:
- cursor: string (encoded JSON cursor for pagination)
- limit: number (default: 20)

Cursor Format:
{
  "_id": "postId",
  "createdAt": "ISO date string"
}

Response (200):
{
  "success": true,
  "data": [CommunityPost, ...],
  "nextCursor": "encoded_cursor_string" | null
}

Feed Order:
1. Pinned posts (sorted by createdAt DESC)
2. Regular posts (sorted by createdAt DESC)
```

#### Get Post by ID
```
GET /api/communities/posts/:postId
Authorization: Required

Response (200):
{
  "success": true,
  "data": CommunityPost
}
```

#### Update Post
```
PATCH /api/communities/posts/:postId
Authorization: Required
Role: Post author only

Body:
{
  "content": "Updated content"  // Optional, max 2000 chars
}

Response (200):
{
  "success": true,
  "data": CommunityPost
}
```

#### Delete Post
```
DELETE /api/communities/posts/:postId
Authorization: Required
Role: Post author, Moderator, Admin, or Owner

Response (200):
{
  "success": true,
  "message": "Post deleted successfully"
}
```

#### Pin Post
```
POST /api/communities/posts/:postId/pin
Authorization: Required
Role: Moderator, Admin, or Owner

Response (200):
{
  "success": true,
  "data": CommunityPost
}

Note: Unpins all other posts in the community, then pins this one
```

#### Like Post
```
POST /api/communities/posts/:postId/like
Authorization: Required

Response (200):
{
  "success": true,
  "data": CommunityPost
}

Note: Toggles like (if already liked, removes like)
```

---

### 4. Comments

#### Create Comment
```
POST /api/communities/posts/:postId/comments
Authorization: Required

Body:
{
  "content": "Comment text"  // Required, max 2000 chars
}

Response (201):
{
  "success": true,
  "data": {
    "_id": "...",
    "postId": "...",
    "authorId": { "_id": "...", "displayName": "...", ... },
    "content": "...",
    "createdAt": "...",
    ...
  }
}

Requirements:
- User must be active member of community
- Cannot comment if softbanned or timed out
```

#### Get Comments
```
GET /api/communities/posts/:postId/comments?page=1&limit=50
Authorization: Required

Query Parameters:
- page: number (default: 1)
- limit: number (default: 50)

Response (200):
{
  "success": true,
  "data": [CommunityComment, ...],
  "pagination": {
    "page": 1,
    "limit": 50,
    "total": 100,
    "totalPages": 2
  }
}

Sort Order: Oldest first (createdAt ASC)
```

#### Delete Comment
```
DELETE /api/communities/comments/:id
Authorization: Required
Role: Comment author, Moderator, Admin, or Owner

Response (200):
{
  "success": true,
  "message": "Comment deleted successfully"
}
```

---

### 5. Payments (Paid Communities)

#### Create Payment Order
```
POST /api/communities/:id/payment/create-order
Authorization: Required

Response (200):
{
  "success": true,
  "data": {
    "orderId": "order_xxx",
    "amount": 1000,
    "currency": "INR",
    "key": "razorpay_key",
    // ... other Razorpay order details
  }
}
```

#### Verify Payment
```
POST /api/communities/:id/payment/verify
Authorization: Required

Body:
{
  "orderId": "order_xxx",
  "paymentId": "pay_xxx",
  "signature": "signature_hash"
}

Response (200):
{
  "success": true,
  "data": Payment,
  "message": "Payment verified and membership created"
}

Note: Automatically creates/updates membership to active status
```

#### Get Payment History
```
GET /api/communities/:id/payment/history
Authorization: Required

Response (200):
{
  "success": true,
  "data": [Payment, ...]
}
```

**Payment Flow for Paid Communities:**
1. User clicks "Join" on paid community
2. App calls `/payment/create-order` to create Razorpay order
3. User completes payment via Razorpay
4. App calls `/payment/verify` with payment details
5. Backend verifies payment and creates active membership
6. User can now access community

---

### 6. Moderation

#### Moderate Action
```
POST /api/communities/:id/moderate
Authorization: Required
Role: Moderator, Admin, or Owner

Body:
{
  "action": "delete_post" | "delete_comment" | "timeout" | "softban" | "remove" | "pin_post" | "unpin_post",
  "targetUserId": "...",      // Required for timeout, softban, remove
  "postId": "...",            // Required for delete_post, pin_post, unpin_post
  "commentId": "...",         // Required for delete_comment
  "reason": "...",            // Optional, max 1000 chars
  "duration": 3600000         // Optional, milliseconds (for timeout)
}

Actions:
- delete_post: Delete a post (requires postId)
- delete_comment: Delete a comment (requires commentId)
- timeout: Temporarily restrict user (requires targetUserId, duration)
- softban: Permanently ban user (requires targetUserId)
- remove: Remove member from community (requires targetUserId)
- pin_post: Pin a post (requires postId)
- unpin_post: Unpin a post (requires postId)

Response (200):
{
  "success": true,
  "message": "Action completed"
}
```

#### Get Moderation Logs
```
GET /api/communities/:id/moderation-logs?page=1&limit=50&action=timeout&targetUserId=...&moderatorId=...
Authorization: Required
Role: Moderator, Admin, or Owner

Response (200):
{
  "success": true,
  "data": [ModerationLog, ...],
  "pagination": { ... }
}
```

---

### 7. Courses (Classroom Feature)

#### Create Course
```
POST /api/communities/:id/courses
Authorization: Required
Role: Owner, Admin, or Moderator

Body:
{
  "title": "Course Title",          // Required, 3-200 chars
  "description": "...",             // Optional, max 5000 chars
  "isPublished": false              // Optional, default: false
}

Response (201):
{
  "success": true,
  "data": Course
}
```

#### Get Courses
```
GET /api/communities/:id/courses
Authorization: Required

Response (200):
{
  "success": true,
  "data": [Course, ...]
}
```

#### Create Lesson
```
POST /api/communities/courses/:courseId/lessons
Authorization: Required
Role: Owner, Admin, or Moderator

Body:
{
  "title": "Lesson Title",          // Required, 3-200 chars
  "content": "...",                 // Optional, max 50000 chars
  "videoUrl": "https://...",        // Optional, valid URL
  "order": 1                        // Optional, for ordering
}

Response (201):
{
  "success": true,
  "data": Lesson
}
```

#### Get Lessons
```
GET /api/communities/courses/:courseId/lessons
Authorization: Required

Response (200):
{
  "success": true,
  "data": [Lesson, ...]
}
```

#### Complete Lesson
```
POST /api/communities/lessons/:lessonId/complete
Authorization: Required

Response (200):
{
  "success": true,
  "message": "Lesson marked as complete"
}
```

---

## Permissions & Access Control

### View Access

| User Type | Public Community | Private Community |
|-----------|------------------|-------------------|
| Not authenticated | ❌ Cannot view | ✅ Can view info (not content) |
| Active member | ✅ Can view | ✅ Can view |
| Pending member | ❌ Cannot view | ✅ Can view info (not content) |
| System Admin | ✅ Can view | ✅ Can view |
| Not member | ❌ Cannot view | ✅ Can view info (not content) |

**Note:** Private communities can be viewed by anyone to show "Request to Join" UI, but content requires active membership.

### Post/Comment Access

| Status | Can Post | Can Comment |
|--------|----------|-------------|
| active | ✅ Yes | ✅ Yes |
| pending | ❌ No | ❌ No |
| timeout (active) | ❌ No | ❌ No |
| timeout (expired) | ✅ Yes | ✅ Yes (auto-converted to active) |
| softbanned | ❌ No | ❌ No |

### Moderation Permissions

| Role | Edit Community | Manage Roles | Approve Requests | Delete Content | Timeout/Softban | Pin Posts |
|------|----------------|--------------|------------------|----------------|-----------------|-----------|
| Owner | ✅ Yes | ✅ Yes | ✅ Yes | ✅ Yes | ✅ Yes | ✅ Yes |
| Admin | ✅ Yes* | ✅ Yes | ✅ Yes | ✅ Yes | ✅ Yes | ✅ Yes |
| Moderator | ❌ No | ❌ No | ❌ No | ✅ Yes | ✅ Yes (timeout only) | ✅ Yes |
| Member | ❌ No | ❌ No | ❌ No | ❌ No | ❌ No | ❌ No |

*Admin cannot change visibility (owner only)

---

## Features

### 1. Community Discovery

**List Communities:**
- Browse public and private communities
- Search by name/description
- Filter by visibility
- Filter by owner
- Paginated results

**View Community:**
- See community details (name, description, cover image, rules)
- Check membership status
- View member count
- See if paid community

### 2. Join Flow

**Public Community:**
1. User clicks "Join"
2. If `autoApprove: true`: Immediately becomes active member
3. If `autoApprove: false`: Becomes pending, waits for approval

**Private Community (Free):**
1. User clicks "Request to Join"
2. If `autoApprove: true`: Immediately becomes active member
3. If `autoApprove: false`: Becomes pending, waits for approval

**Private Community (Paid):**
1. User clicks "Join"
2. App shows payment screen with price
3. User completes payment via Razorpay
4. Payment verified, automatically becomes active member

### 3. Feed System

**Post Feed:**
- Cursor-based pagination for infinite scroll
- Pinned posts always shown first
- Regular posts sorted by newest first
- Supports images and videos (max 5 per post)
- Like/unlike functionality

**Comments:**
- Simple text comments (no media)
- Paginated (oldest first)
- Can delete own comments
- Moderators can delete any comment

### 4. Moderation System

**Actions Available:**
- **Delete Post/Comment**: Remove inappropriate content
- **Timeout User**: Temporarily restrict user (with duration)
- **Softban User**: Permanently ban user from community
- **Remove Member**: Remove user from community
- **Pin Post**: Highlight important posts
- **Approve/Reject Requests**: Manage join requests

**Moderation Logs:**
- Track all moderation actions
- Filter by action, user, moderator
- Audit trail for accountability

### 5. Payment Integration

**Razorpay Integration:**
- Create payment orders
- Verify payment signatures
- Track payment history
- Automatic membership activation after payment

**Supported Currencies:**
- INR (Indian Rupee)
- USD (US Dollar)
- EUR (Euro)

### 6. Course/Classroom

**Courses:**
- Create courses within communities
- Publish/unpublish courses
- Course ordering
- Delete courses (cascades to lessons)

**Lessons:**
- Create lessons within courses
- Support text content and video URLs
- Lesson ordering
- Mark lessons as complete
- Edit/delete lessons

---

## Business Logic

### Community Creation

1. Only users with `ADMIN` role can create communities
2. Slug is auto-generated from name:
   - Convert to lowercase
   - Remove special characters
   - Replace spaces with hyphens
   - Ensure uniqueness (append number if duplicate)
3. Owner membership is created automatically with `role: 'owner'`, `status: 'active'`
4. Paid communities must be private

### Join Logic

```javascript
function determineInitialStatus(community, userId) {
  // Check if already member
  if (existingMember) {
    if (existingMember.status === 'softbanned') throw 'SOFTBANNED';
    if (existingMember.status === 'active') return existingMember;
    if (existingMember.status === 'timeout' && timeoutExpired) {
      // Auto-reactivate
      existingMember.status = 'active';
      return existingMember;
    }
  }

  // Check payment for paid communities
  if (community.isPaid) {
    const payment = getPayment(communityId, userId);
    if (!payment || payment.status !== 'completed') {
      throw 'PAYMENT_REQUIRED';
    }
    // Payment = approval, always active
    return 'active';
  }

  // Determine status based on visibility and autoApprove
  if (community.visibility === 'private') {
    if (community.autoApprove) return 'active';
    else return 'pending';
  } else {
    // Public community
    if (community.autoApprove) return 'active';
    else return 'pending';
  }
}
```

### Post Permissions

```javascript
function canPost(communityId, userId) {
  // Check if user can view community
  if (!canViewCommunity(communityId, userId)) return false;

  const membership = getMembership(communityId, userId);
  if (!membership) return false;

  // Check status
  if (membership.status === 'softbanned') return false;
  if (membership.status === 'timeout') {
    if (membership.timeoutUntil > now()) return false;
    // Timeout expired, auto-reactivate
    membership.status = 'active';
    membership.save();
  }

  return membership.status === 'active';
}
```

### Pin Post Logic

1. Only one post can be pinned per community
2. When pinning a post:
   - Unpin all other posts in the community
   - Pin the requested post
3. Pinned posts appear first in feed
4. Pinning/unpinning is a toggle (call same endpoint)

### Timeout Management

1. Moderators/admins can timeout users with duration (milliseconds)
2. Timeout sets `status: 'timeout'` and `timeoutUntil: Date`
3. User cannot post/comment while timed out
4. System checks `timeoutUntil` and auto-reactivates when expired
5. Auto-reactivation happens on next post attempt or feed access

---

## Implementation Guide

### 1. Authentication Setup

All community endpoints require authentication except:
- `GET /api/communities` (list communities, optional auth)
- `GET /api/communities/:slug` (optional auth)

Use JWT Bearer token:
```http
Authorization: Bearer <access_token>
```

### 2. Error Handling

Common error codes:
- `400 BAD_REQUEST`: Invalid input
- `401 UNAUTHORIZED`: Not authenticated
- `403 FORBIDDEN`: Not authorized (permission denied)
- `402 PAYMENT_REQUIRED`: Payment needed for paid community
- `404 NOT_FOUND`: Resource not found
- `409 CONFLICT`: Duplicate entry (e.g., already member)

Error response format:
```json
{
  "success": false,
  "error": "Error message",
  "code": "ERROR_CODE"
}
```

### 3. Pagination

**Offset-based (Members, Comments, etc.):**
```
GET /endpoint?page=1&limit=50
```

**Cursor-based (Posts Feed):**
```
GET /endpoint?cursor=encoded_cursor&limit=20
```

### 4. File Uploads

**For Android App:**
1. Upload files via `POST /api/uploads` (multipart/form-data)
2. Receive upload IDs in response
3. Use upload IDs when creating posts: `{"media": ["id1", "id2"]}`

**For Web:**
1. Use multipart/form-data directly in post creation
2. Files are automatically uploaded and processed

### 5. Socket Events (Real-time Updates)

Community events are emitted via Socket.IO:
- `community:post_created` - New post created
- `community:post_updated` - Post updated
- `community:post_deleted` - Post deleted
- `community:post_pinned` - Post pinned/unpinned
- `community:post_liked` - Post liked/unliked
- `community:comment_added` - New comment added
- `community:comment_deleted` - Comment deleted

Subscribe to community room:
```javascript
socket.emit('join_community', { communityId: '...' });
```

### 6. Status Indicators

**Community Membership Status:**
- Show "Join" button if not member
- Show "Request to Join" for private communities
- Show "Pending" if status is pending
- Show "Active" if status is active
- Show "Banned" if status is softbanned
- Show "Timed Out" if status is timeout (with expiration)

**Permission Indicators:**
- Show "Post" button if user can post
- Show "Comment" button if user can comment
- Show moderation actions if user is moderator/admin
- Show settings/management if user is owner/admin

### 7. UI Flow Recommendations

**Community List Screen:**
1. Display communities in cards (name, cover image, member count)
2. Show badge for paid communities
3. Show lock icon for private communities
4. Implement search and filters
5. Implement infinite scroll pagination

**Community Detail Screen:**
1. Show cover image, name, description, rules
2. Display join/leave button based on membership
3. Show member count and list of admins/moderators
4. Tabs: Feed, About, Members, Classroom
5. Show payment screen for paid communities

**Post Feed Screen:**
1. Show pinned posts at top (with pin indicator)
2. Display posts with content, media, author, timestamp
3. Show like count and comment count
4. Implement pull-to-refresh
5. Implement infinite scroll with cursor pagination

**Post Detail Screen:**
1. Show full post content and media
2. Display all comments below
3. Comment input at bottom
4. Like/unlike button
5. Delete button (if author or moderator)

### 8. Payment Integration (Android)

```kotlin
// 1. Create order
val orderResponse = api.createPaymentOrder(communityId)

// 2. Open Razorpay checkout
val checkout = Checkout()
val options = JSONObject()
options.put("key", orderResponse.key)
options.put("amount", orderResponse.amount)
options.put("currency", orderResponse.currency)
options.put("order_id", orderResponse.orderId)
options.put("name", communityName)
checkout.open(activity, options)

// 3. On payment success, verify
val verifyResponse = api.verifyPayment(communityId, orderId, paymentId, signature)

// 4. Refresh membership status
val membership = api.getMembership(communityId)
```

### 9. Data Models (TypeScript for Reference)

```typescript
interface Community {
  _id: string;
  name: string;
  slug: string;
  description?: string;
  coverImage?: string;
  ownerId: {
    _id: string;
    displayName: string;
    username?: string;
    profilePicture?: string;
  };
  admins: string[];
  moderators: string[];
  visibility: 'public' | 'private';
  rules?: string;
  autoApprove: boolean;
  isPaid: boolean;
  price?: number;
  currency: 'INR' | 'USD' | 'EUR';
  createdAt: string;
  updatedAt?: string;
}

interface CommunityMember {
  _id: string;
  communityId: string;
  userId: {
    _id: string;
    displayName: string;
    username?: string;
    profilePicture?: string;
  };
  role: 'owner' | 'admin' | 'moderator' | 'member';
  status: 'active' | 'pending' | 'timeout' | 'softbanned';
  timeoutUntil?: string;
  joinedAt: string;
  createdAt: string;
}

interface CommunityPost {
  _id: string;
  communityId: {
    _id: string;
    name: string;
    slug: string;
  };
  authorId: {
    _id: string;
    displayName: string;
    username?: string;
    profilePicture?: string;
  };
  content: string;
  media: Array<{
    uploadId: string;
    type: 'image' | 'video';
    url: string;
    filename: string;
    size: number;
  }>;
  likes: string[];
  isPinned: boolean;
  createdAt: string;
  updatedAt?: string;
}

interface CommunityComment {
  _id: string;
  postId: string;
  authorId: {
    _id: string;
    displayName: string;
    username?: string;
    profilePicture?: string;
  };
  content: string;
  createdAt: string;
  updatedAt?: string;
}
```

---

## Summary

This community system provides:

✅ **Flexible Communities**: Public or private, free or paid  
✅ **Role-Based Access**: Owner, Admin, Moderator, Member roles  
✅ **Content Management**: Posts with media, comments, likes  
✅ **Moderation Tools**: Delete content, timeout users, ban members  
✅ **Payment Integration**: Razorpay support for paid communities  
✅ **Course System**: Create courses and lessons within communities  
✅ **Real-time Updates**: Socket.IO events for live updates  
✅ **Scalable Architecture**: Cursor-based pagination, efficient queries  

**Next Steps for Mobile App Implementation:**
1. Set up API client with authentication
2. Implement community discovery and listing
3. Build join/leave flow with payment integration
4. Create feed screen with post creation
5. Add comment system
6. Implement moderation UI for admins/moderators
7. Add course/classroom feature
8. Integrate real-time updates via Socket.IO

For any questions or clarifications, refer to the backend source code in:
- `backend/src/models/Community*.ts`
- `backend/src/services/Community*.ts`
- `backend/src/controllers/community*.ts`
- `backend/src/routes/community*.ts`
