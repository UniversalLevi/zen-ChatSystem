import { ApiResponse, AuthTokens, User, ChatRoom, Message, MentorshipSession, AuditLog, PaginatedResponse, Post, Comment } from '@/types';

/**
 * Get API URL dynamically based on environment
 * Supports: localhost, Cloudflare Tunnel, and production VPS deployment
 */
function getApiUrl(): string {
  // Get env variable
  const envUrl = process.env.NEXT_PUBLIC_API_URL;
  
  // Server-side (SSR): use env or default
  if (typeof window === 'undefined') {
    return envUrl || 'http://localhost:5000';
  }
  
  // Client-side: detect environment dynamically
  const currentOrigin = window.location.origin;
  const isLocalhost = currentOrigin.includes('localhost') || currentOrigin.includes('127.0.0.1');
  
  // Priority 1: If env variable is set (production or custom setup), use it
  if (envUrl && envUrl !== 'http://localhost:5000' && !isLocalhost) {
    return envUrl;
  }
  
  // Priority 2: Localhost development
  if (isLocalhost) {
    return 'http://localhost:5000';
  }
  
  // Priority 3: Production - derive API URL from current origin
  // Assumes backend is on same domain with /api prefix OR on port 5000
  if (envUrl) {
    return envUrl;
  }
  
  // Fallback: try same origin (for reverse proxy setups)
  return currentOrigin;
}

// Get API URL dynamically - called per request to handle runtime environment changes
function getApiUrlDynamic(): string {
  return getApiUrl();
}

class ApiClient {
  private accessToken: string | null = null;
  private refreshToken: string | null = null;

  constructor() {
    if (typeof window !== 'undefined') {
      this.accessToken = localStorage.getItem('accessToken');
      this.refreshToken = localStorage.getItem('refreshToken');
    }
  }

  setTokens(tokens: AuthTokens) {
    this.accessToken = tokens.accessToken;
    this.refreshToken = tokens.refreshToken;
    if (typeof window !== 'undefined') {
      localStorage.setItem('accessToken', tokens.accessToken);
      localStorage.setItem('refreshToken', tokens.refreshToken);
    }
  }

  clearTokens() {
    this.accessToken = null;
    this.refreshToken = null;
    if (typeof window !== 'undefined') {
      localStorage.removeItem('accessToken');
      localStorage.removeItem('refreshToken');
    }
  }

  getAccessToken(): string | null {
    return this.accessToken;
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<T> {
    const apiUrl = getApiUrlDynamic();
    const url = `${apiUrl}/api${endpoint}`;
    
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(options.headers as Record<string, string>),
    };

    if (this.accessToken) {
      headers['Authorization'] = `Bearer ${this.accessToken}`;
    }

    const response = await fetch(url, {
      ...options,
      headers,
    });

    const data = await response.json();

    if (!response.ok) {
      // Try to refresh token if unauthorized
      if (response.status === 401 && this.refreshToken) {
        try {
          await this.refreshAccessToken();
          // Retry the request
          return this.request(endpoint, options);
        } catch {
          this.clearTokens();
          // Suppress console error for expected 401s (auth check endpoints)
          if (!endpoint.includes('/auth/me')) {
            const error: any = new Error(data.error || 'Authentication failed');
            error.response = { status: response.status, data };
            throw error;
          }
          // For /auth/me, return a response indicating not authenticated
          return { success: false, error: 'Not authenticated' } as T;
        }
      }
      
      // For /auth/me 401 errors, return gracefully without throwing
      if (response.status === 401 && endpoint.includes('/auth/me')) {
        return { success: false, error: 'Not authenticated' } as T;
      }
      
      // For 403 errors on community endpoints, these are expected (private/public communities requiring membership)
      // The error will be handled by the component, so we don't need to log it
      if (response.status === 403 && endpoint.includes('/communities/')) {
        const error: any = new Error(data.error || 'Forbidden');
        error.response = { status: response.status, data };
        // Don't log to console - it's expected behavior
        throw error;
      }
      
      // For 404 errors on pending requests, suppress console logging
      if (response.status === 404 && (endpoint.includes('/pending-requests') || endpoint.includes('/members/pending'))) {
        const error: any = new Error(data.error || 'Not found');
        error.response = { status: response.status, data };
        throw error;
      }
      
      // Preserve status code in error
      const error: any = new Error(data.error || 'Request failed');
      error.response = { status: response.status, data };
      throw error;
    }

    return data;
  }

  private async refreshAccessToken(): Promise<void> {
    const apiUrl = getApiUrlDynamic();
    const response = await fetch(`${apiUrl}/api/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken: this.refreshToken }),
    });

    if (!response.ok) {
      throw new Error('Token refresh failed');
    }

    const data = await response.json();
    this.setTokens(data.data.tokens);
  }

  // Auth
  async register(email: string, password: string, displayName: string, phone: string, username: string) {
    const response = await this.request<ApiResponse<{ user: User; tokens: AuthTokens }>>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ email, password, displayName, phone, username }),
    });
    if (response.data) {
      this.setTokens(response.data.tokens);
    }
    return response;
  }

  async login(email: string, password: string) {
    const response = await this.request<ApiResponse<{ user: User; tokens: AuthTokens }>>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    if (response.data) {
      this.setTokens(response.data.tokens);
    }
    return response;
  }

  async logout() {
    try {
      await this.request('/auth/logout', { method: 'POST' });
    } catch (error: any) {
      // Even if logout fails (e.g., rate limit), clear tokens locally
      // This ensures users can always log out from the frontend
      if (error.response?.status === 429 || error.message?.includes('Too many requests')) {
        console.warn('Logout request rate limited, clearing tokens locally');
      } else {
        // For other errors, still log but clear tokens
        console.error('Logout error:', error);
      }
    } finally {
      // Always clear tokens regardless of API response
      this.clearTokens();
    }
  }

  async getMe() {
    try {
      return await this.request<ApiResponse<User>>('/auth/me');
    } catch (error: any) {
      // For /auth/me, 401 is expected when not logged in - return a response indicating not authenticated
      if (error.response?.status === 401) {
        return { success: false, error: 'Not authenticated' } as ApiResponse<User>;
      }
      throw error;
    }
  }

  // Chat
  async getRooms() {
    return this.request<ApiResponse<ChatRoom[]>>('/chat/rooms');
  }

  async getPublicRoom() {
    return this.request<ApiResponse<ChatRoom>>('/chat/rooms/public');
  }

  async getRoomMessages(roomId: string, page = 1, limit = 10000) {  // Pagination limit (how many messages to load per page) - NOT a sending limit
    return this.request<PaginatedResponse<Message>>(`/chat/rooms/${roomId}/messages?page=${page}&limit=${limit}`);
  }

  async createDM(targetUserId: string) {
    return this.request<ApiResponse<ChatRoom>>('/chat/rooms/dm', {
      method: 'POST',
      body: JSON.stringify({ targetUserId }),
    });
  }

  async pinMessage(messageId: string) {
    return this.request<ApiResponse<Message>>(`/chat/messages/${messageId}/pin`, {
      method: 'POST',
    });
  }

  async unpinMessage(messageId: string) {
    return this.request<ApiResponse<Message>>(`/chat/messages/${messageId}/unpin`, {
      method: 'POST',
    });
  }

  async getPinnedMessages(roomId: string) {
    return this.request<ApiResponse<Message[]>>(`/chat/rooms/${roomId}/pinned`, {
      method: 'GET',
    });
  }

  async deleteMessage(messageId: string, reason: string) {
    return this.request<ApiResponse<{ messageId: string }>>(`/chat/messages/${messageId}`, {
      method: 'DELETE',
      body: JSON.stringify({ reason }),
    });
  }

  // Users (Admin)
  async getUsers(page = 1, limit = 20, filters?: { role?: string; status?: string; search?: string }) {
    const params = new URLSearchParams({ page: String(page), limit: String(limit) });
    if (filters?.role) params.set('role', filters.role);
    if (filters?.status) params.set('status', filters.status);
    if (filters?.search) params.set('search', filters.search);
    return this.request<PaginatedResponse<User>>(`/users?${params}`);
  }

  async getUserById(userId: string) {
    return this.request<ApiResponse<User>>(`/users/${userId}`);
  }

  async updateUserPermissions(userId: string, permissions: Partial<User['permissions']>) {
    return this.request<ApiResponse<User>>(`/users/${userId}/permissions`, {
      method: 'PATCH',
      body: JSON.stringify(permissions),
    });
  }

  async updateUserStatus(userId: string, status: string, data: { reason?: string; duration?: number; banType?: string }) {
    return this.request<ApiResponse<User>>(`/users/${userId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status, ...data }),
    });
  }

  async createAdmin(email: string, password: string, displayName: string) {
    return this.request<ApiResponse<User>>('/users/admin', {
      method: 'POST',
      body: JSON.stringify({ email, password, displayName }),
    });
  }

  async updateUserRole(userId: string, role: 'USER' | 'ADMIN' | 'SUPER_ADMIN') {
    return this.request<ApiResponse<User>>(`/users/${userId}/role`, {
      method: 'PATCH',
      body: JSON.stringify({ role }),
    });
  }

  // Profile (User)
  async updateProfile(data: { displayName?: string; username?: string; bio?: string; phone?: string }) {
    return this.request<ApiResponse<User>>('/users/profile', {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  }

  async updateProfilePicture(profilePicture: string) {
    return this.request<ApiResponse<{ profilePicture: string }>>('/users/profile-picture', {
      method: 'POST',
      body: JSON.stringify({ profilePicture }),
    });
  }

  async getPublicProfile(userId: string) {
    return this.request<ApiResponse<{ _id: string; username?: string; displayName: string; profilePicture?: string; bio?: string }>>(`/users/${userId}/profile`);
  }

  // Uploads
  async uploadFile(file: File) {
    const formData = new FormData();
    formData.append('file', file);

    const apiUrl = getApiUrlDynamic();
    const url = `${apiUrl}/api/uploads`;
    
    const headers: Record<string, string> = {};
    if (this.accessToken) {
      headers['Authorization'] = `Bearer ${this.accessToken}`;
    }

    const response = await fetch(url, {
      method: 'POST',
      headers,
      body: formData,
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || 'Upload failed');
    }

    return data;
  }

  async deleteUpload(uploadId: string) {
    return this.request<ApiResponse<{ message: string }>>(`/uploads/${uploadId}`, {
      method: 'DELETE',
    });
  }

  // Direct Messages
  async getDMConversations() {
    return this.request<ApiResponse<any[]>>('/dm/conversations');
  }

  async createDMConversation(usernameOrUserId: string, useUserId = false) {
    const body = useUserId 
      ? { targetUserId: usernameOrUserId }
      : { username: usernameOrUserId };
    
    return this.request<ApiResponse<any>>('/dm/conversations', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  async getDMMessages(conversationId: string, page = 1, limit = 10000) {  // Pagination limit (how many messages to load per page) - NOT a sending limit
    return this.request<PaginatedResponse<any>>(`/dm/conversations/${conversationId}/messages?page=${page}&limit=${limit}`);
  }

  async sendDMMessage(conversationId: string, content: string, attachments?: any[]) {
    return this.request<ApiResponse<any>>(`/dm/conversations/${conversationId}/messages`, {
      method: 'POST',
      body: JSON.stringify({ content, attachments }),
    });
  }

  async markDMAsRead(conversationId: string) {
    return this.request<ApiResponse<{ message: string }>>(`/dm/conversations/${conversationId}/read`, {
      method: 'POST',
    });
  }

  async editDMMessage(messageId: string, content: string) {
    return this.request<ApiResponse<any>>(`/dm/messages/${messageId}`, {
      method: 'PATCH',
      body: JSON.stringify({ content }),
    });
  }

  async deleteDMMessage(messageId: string) {
    return this.request<ApiResponse<{ message: string }>>(`/dm/messages/${messageId}`, {
      method: 'DELETE',
    });
  }

  // Chat Rooms (Admin)
  async getChatRooms() {
    return this.request<ApiResponse<ChatRoom[]>>('/chat/rooms');
  }

  async getAllChatRoomsForAdmin() {
    return this.request<ApiResponse<ChatRoom[]>>('/chat/rooms?all=true');
  }

  async getMessages(roomId: string, page = 1) {
    return this.request<PaginatedResponse<Message>>(`/chat/rooms/${roomId}/messages?page=${page}`);
  }

  async updateMentorshipSession(sessionId: string, data: { status?: string; adminNotes?: string }) {
    return this.request<ApiResponse<MentorshipSession>>(`/mentorship/sessions/${sessionId}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  }

  // Mentorship (Admin)
  async getMentorshipSessions(page = 1, filters?: { status?: string; userId?: string }) {
    const params = new URLSearchParams({ page: String(page) });
    if (filters?.status) params.set('status', filters.status);
    if (filters?.userId) params.set('userId', filters.userId);
    return this.request<PaginatedResponse<MentorshipSession>>(`/mentorship/sessions?${params}`);
  }

  async createMentorshipSession(userId: string, scheduledStartTime: string, adminNotes?: string) {
    return this.request<ApiResponse<MentorshipSession>>('/mentorship/sessions', {
      method: 'POST',
      body: JSON.stringify({ userId, scheduledStartTime, adminNotes }),
    });
  }

  async updateMentorshipStatus(sessionId: string, status: string) {
    return this.request<ApiResponse<MentorshipSession>>(`/mentorship/sessions/${sessionId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
  }

  async exportMentorshipSession(sessionId: string) {
    return this.request<ApiResponse<{ session: MentorshipSession; messages: Message[] }>>(`/mentorship/sessions/${sessionId}/export`);
  }

  // Audit (Admin)
  async getAuditLogs(page = 1, filters?: { action?: string; targetUserId?: string; dateFrom?: string; dateTo?: string }) {
    const params = new URLSearchParams({ page: String(page) });
    if (filters?.action) params.set('action', filters.action);
    if (filters?.targetUserId) params.set('targetUserId', filters.targetUserId);
    if (filters?.dateFrom) params.set('dateFrom', filters.dateFrom);
    if (filters?.dateTo) params.set('dateTo', filters.dateTo);
    return this.request<PaginatedResponse<AuditLog>>(`/audit/logs?${params}`);
  }

  // Search
  async searchMessages(query: string, page = 1) {
    return this.request<PaginatedResponse<Message>>(`/search/messages?text=${encodeURIComponent(query)}&page=${page}`);
  }

  async searchUsers(query: string, page = 1) {
    return this.request<PaginatedResponse<User>>(`/search/users?q=${encodeURIComponent(query)}&page=${page}`);
  }

  // Room Management (Admin)
  async createRoom(name: string, type: string, description?: string) {
    return this.request<ApiResponse<ChatRoom>>('/chat/rooms', {
      method: 'POST',
      body: JSON.stringify({ name, type, description }),
    });
  }

  async deleteRoom(roomId: string) {
    return this.request<ApiResponse<{ success: boolean }>>(`/chat/rooms/${roomId}`, {
      method: 'DELETE',
    });
  }

  async deleteRoomForUser(roomId: string) {
    return this.request<ApiResponse<{ success: boolean }>>(`/chat/rooms/${roomId}/user`, {
      method: 'DELETE',
    });
  }

  async lockRoom(roomId: string, reason: string) {
    return this.request<ApiResponse<ChatRoom>>(`/chat/rooms/${roomId}/lock`, {
      method: 'PATCH',
      body: JSON.stringify({ reason }),
    });
  }

  async unlockRoom(roomId: string) {
    return this.request<ApiResponse<ChatRoom>>(`/chat/rooms/${roomId}/unlock`, {
      method: 'PATCH',
    });
  }

  async startMonitoring(roomId: string, silent = true) {
    return this.request<ApiResponse<ChatRoom>>(`/chat/rooms/${roomId}/monitor`, {
      method: 'POST',
      body: JSON.stringify({ silent }),
    });
  }

  async stopMonitoring(roomId: string) {
    return this.request<ApiResponse<ChatRoom>>(`/chat/rooms/${roomId}/monitor`, {
      method: 'DELETE',
    });
  }

  async addParticipant(roomId: string, userId: string) {
    return this.request<ApiResponse<ChatRoom>>(`/chat/rooms/${roomId}/participants`, {
      method: 'POST',
      body: JSON.stringify({ userId }),
    });
  }

  async removeParticipant(roomId: string, userId: string) {
    return this.request<ApiResponse<ChatRoom>>(`/chat/rooms/${roomId}/participants/${userId}`, {
      method: 'DELETE',
    });
  }

  // Support Tickets
  async createSupportTicket(subject: string, message: string, punishmentId?: string) {
    return this.request<ApiResponse<{ ticketId: string }>>('/support/tickets', {
      method: 'POST',
      body: JSON.stringify({ subject, message, punishmentId }),
    });
  }

  async getSupportTickets(page = 1, status?: string) {
    const params = new URLSearchParams({ page: String(page) });
    if (status) params.set('status', status);
    return this.request<PaginatedResponse<{
      _id: string;
      userId: { _id: string; displayName: string };
      subject: string;
      status: string;
      createdAt: string;
    }>>(`/support/tickets?${params}`);
  }

  // Posts
  async createPost(media: File[], caption: string) {
    const formData = new FormData();
    media.forEach((file) => {
      formData.append('media', file);
    });
    formData.append('caption', caption);

    const apiUrl = getApiUrlDynamic();
    const url = `${apiUrl}/api/posts`;
    
    const headers: Record<string, string> = {};
    if (this.accessToken) {
      headers['Authorization'] = `Bearer ${this.accessToken}`;
    }

    const response = await fetch(url, {
      method: 'POST',
      headers,
      body: formData,
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || 'Failed to create post');
    }

    return data;
  }

  async getPosts(cursor?: string, limit = 20) {
    const params = new URLSearchParams({ limit: String(limit) });
    if (cursor) params.set('cursor', cursor);
    return this.request<ApiResponse<Post[]> & { nextCursor: string | null }>(`/posts?${params}`);
  }

  async getPostById(postId: string) {
    return this.request<ApiResponse<Post>>(`/posts/${postId}`);
  }

  async likePost(postId: string) {
    return this.request<ApiResponse<{ liked: boolean; likeCount: number }>>(`/posts/${postId}/like`, {
      method: 'POST',
    });
  }

  async deletePost(postId: string) {
    return this.request<ApiResponse<{ message: string }>>(`/posts/${postId}`, {
      method: 'DELETE',
    });
  }

  async disablePostComments(postId: string) {
    return this.request<ApiResponse<{ message: string }>>(`/posts/${postId}/comments/disable`, {
      method: 'POST',
    });
  }

  async enablePostComments(postId: string) {
    return this.request<ApiResponse<{ message: string }>>(`/posts/${postId}/comments/enable`, {
      method: 'POST',
    });
  }

  async getPostComments(postId: string, page = 1, limit = 50) {
    const params = new URLSearchParams({ page: String(page), limit: String(limit) });
    return this.request<PaginatedResponse<Comment>>(`/posts/${postId}/comments?${params}`);
  }

  async createComment(postId: string, content: string) {
    return this.request<ApiResponse<Comment>>(`/posts/${postId}/comments`, {
      method: 'POST',
      body: JSON.stringify({ content }),
    });
  }

  async deleteComment(commentId: string) {
    return this.request<ApiResponse<{ message: string }>>(`/comments/${commentId}`, {
      method: 'DELETE',
    });
  }

  async getPostStats() {
    return this.request<ApiResponse<{ totalPosts: number }>>('/posts/stats');
  }

  // Communities
  async createCommunity(data: { name: string; description?: string; coverImage?: string; visibility?: string; rules?: string }) {
    return this.request<ApiResponse<import('@/types').Community>>('/communities', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async getCommunities(page = 1, limit = 20, filters?: { visibility?: string; search?: string; ownerId?: string }) {
    const params = new URLSearchParams({ page: String(page), limit: String(limit) });
    if (filters?.visibility) params.set('visibility', filters.visibility);
    if (filters?.search) params.set('search', filters.search);
    if (filters?.ownerId) params.set('ownerId', filters.ownerId);
    return this.request<PaginatedResponse<import('@/types').Community>>(`/communities?${params}`);
  }

  async getCommunityBySlug(slug: string) {
    try {
      return await this.request<ApiResponse<import('@/types').Community>>(`/communities/${slug}`);
    } catch (error: any) {
      // For 403 errors, the backend returns community data with accessDenied flag
      // Return the response with community data so frontend can show it
      if (error.response?.status === 403 && error.response?.data?.data) {
        return {
          success: false,
          data: error.response.data.data,
          error: error.response.data.error,
          accessDenied: true,
        } as ApiResponse<import('@/types').Community> & { accessDenied?: boolean };
      }
      // For 404 errors, suppress console logging as it's expected when slug doesn't match
      if (error.response?.status === 404) {
        // Create a clean error without logging
        const notFoundError: any = new Error('Community not found');
        notFoundError.response = error.response;
        throw notFoundError;
      }
      throw error;
    }
  }

  async getCommunityById(id: string) {
    return this.request<ApiResponse<import('@/types').Community>>(`/communities/id/${id}`);
  }

  async updateCommunity(id: string, data: { name?: string; description?: string; coverImage?: string; visibility?: string; rules?: string; autoApprove?: boolean }) {
    // Convert coverImage URL if it's a relative path
    const processedData = { ...data };
    if (processedData.coverImage && processedData.coverImage.startsWith('/') && !processedData.coverImage.startsWith('http')) {
      // Convert relative URL to absolute
      const apiUrl = getApiUrlDynamic();
      processedData.coverImage = `${apiUrl}${processedData.coverImage}`;
    }
    
    return this.request<ApiResponse<import('@/types').Community>>(`/communities/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(processedData),
    });
  }

  async deleteCommunity(id: string) {
    return this.request<ApiResponse<{ message: string }>>(`/communities/${id}`, {
      method: 'DELETE',
    });
  }

  // Community Members
  async joinCommunity(id: string) {
    return this.request<ApiResponse<import('@/types').CommunityMember>>(`/communities/${id}/join`, {
      method: 'POST',
    });
  }

  async leaveCommunity(id: string) {
    return this.request<ApiResponse<{ message: string }>>(`/communities/${id}/leave`, {
      method: 'POST',
    });
  }

  async getCommunityMembers(id: string, page = 1, limit = 50, filters?: { role?: string; status?: string; search?: string }) {
    const params = new URLSearchParams({ page: String(page), limit: String(limit) });
    if (filters?.role) params.set('role', filters.role);
    if (filters?.status) params.set('status', filters.status);
    if (filters?.search) params.set('search', filters.search);
    return this.request<PaginatedResponse<import('@/types').CommunityMember>>(`/communities/${id}/members?${params}`);
  }

  async approveJoinRequest(communityId: string, userId: string) {
    return this.request<ApiResponse<import('@/types').CommunityMember>>(`/communities/${communityId}/members/${userId}/approve`, {
      method: 'POST',
    });
  }

  async rejectJoinRequest(communityId: string, userId: string) {
    return this.request<ApiResponse<{ message: string }>>(`/communities/${communityId}/members/${userId}/reject`, {
      method: 'POST',
    });
  }

  async getPendingJoinRequests(communityId: string) {
    return this.request<ApiResponse<import('@/types').CommunityMember[]>>(`/communities/${communityId}/pending-requests`);
  }

  async updateMemberRole(id: string, userId: string, role: string) {
    return this.request<ApiResponse<import('@/types').CommunityMember>>(`/communities/${id}/members/${userId}/role`, {
      method: 'PATCH',
      body: JSON.stringify({ role }),
    });
  }

  // Community Posts
  async createCommunityPost(communityId: string, content: string, files?: File[]) {
    const formData = new FormData();
    formData.append('content', content);
    if (files) {
      files.forEach((file) => formData.append('media', file));
    }

    const apiUrl = getApiUrlDynamic();
    const url = `${apiUrl}/api/communities/${communityId}/posts`;
    
    const headers: Record<string, string> = {};
    if (this.accessToken) {
      headers['Authorization'] = `Bearer ${this.accessToken}`;
    }

    const response = await fetch(url, {
      method: 'POST',
      headers,
      body: formData,
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || 'Failed to create post');
    }

    return data;
  }

  async getCommunityPosts(communityId: string, cursor?: string, limit = 20) {
    const params = new URLSearchParams({ limit: String(limit) });
    if (cursor) params.set('cursor', cursor);
    return this.request<ApiResponse<{ data: import('@/types').CommunityPost[]; nextCursor: string | null }>>(`/communities/${communityId}/posts?${params}`);
  }

  async getCommunityPost(postId: string) {
    return this.request<ApiResponse<import('@/types').CommunityPost>>(`/communities/posts/${postId}`);
  }

  async updateCommunityPost(postId: string, content: string) {
    return this.request<ApiResponse<import('@/types').CommunityPost>>(`/communities/posts/${postId}`, {
      method: 'PATCH',
      body: JSON.stringify({ content }),
    });
  }

  async deleteCommunityPost(postId: string) {
    return this.request<ApiResponse<{ message: string }>>(`/communities/posts/${postId}`, {
      method: 'DELETE',
    });
  }

  async pinCommunityPost(postId: string) {
    return this.request<ApiResponse<import('@/types').CommunityPost>>(`/communities/posts/${postId}/pin`, {
      method: 'POST',
    });
  }

  async likeCommunityPost(postId: string) {
    return this.request<ApiResponse<import('@/types').CommunityPost>>(`/communities/posts/${postId}/like`, {
      method: 'POST',
    });
  }

  // Community Comments
  async createCommunityComment(postId: string, content: string) {
    return this.request<ApiResponse<import('@/types').CommunityComment>>(`/communities/posts/${postId}/comments`, {
      method: 'POST',
      body: JSON.stringify({ content }),
    });
  }

  async getCommunityComments(postId: string, page = 1, limit = 50) {
    const params = new URLSearchParams({ page: String(page), limit: String(limit) });
    return this.request<PaginatedResponse<import('@/types').CommunityComment>>(`/communities/posts/${postId}/comments?${params}`);
  }

  async deleteCommunityComment(commentId: string) {
    return this.request<ApiResponse<{ message: string }>>(`/communities/comments/${commentId}`, {
      method: 'DELETE',
    });
  }

  async uploadImage(formData: FormData) {
    const apiUrl = getApiUrlDynamic();
    const url = `${apiUrl}/api/uploads`;
    
    const headers: Record<string, string> = {};
    if (this.accessToken) {
      headers['Authorization'] = `Bearer ${this.accessToken}`;
    }

    const response = await fetch(url, {
      method: 'POST',
      headers,
      body: formData,
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ message: 'Upload failed' }));
      throw new Error(error.message || 'Upload failed');
    }

    return response.json();
  }

  // Community Courses
  async getCommunityCourses(communityId: string) {
    return this.request<ApiResponse<any[]>>(`/communities/${communityId}/courses`);
  }

  async createCommunityCourse(communityId: string, data: { title: string; description?: string; isPublished?: boolean }) {
    return this.request<ApiResponse<any>>(`/communities/${communityId}/courses`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async deleteCommunityCourse(courseId: string) {
    return this.request<ApiResponse<{ message: string }>>(`/communities/courses/${courseId}`, {
      method: 'DELETE',
    });
  }

  async getCourseLessons(courseId: string) {
    return this.request<ApiResponse<any[]>>(`/communities/courses/${courseId}/lessons`);
  }

  async createCourseLesson(courseId: string, data: { title: string; content?: string; videoUrl?: string; order?: number }) {
    return this.request<ApiResponse<any>>(`/communities/courses/${courseId}/lessons`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateCourseLesson(lessonId: string, data: { title?: string; content?: string; videoUrl?: string; order?: number }) {
    return this.request<ApiResponse<any>>(`/communities/lessons/${lessonId}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  }

  async deleteCourseLesson(lessonId: string) {
    return this.request<ApiResponse<{ message: string }>>(`/communities/lessons/${lessonId}`, {
      method: 'DELETE',
    });
  }

  async completeLesson(lessonId: string) {
    return this.request<ApiResponse<{ message: string }>>(`/communities/lessons/${lessonId}/complete`, {
      method: 'POST',
    });
  }

  // Payment methods
  async createPaymentOrder(communityId: string) {
    return this.request<ApiResponse<import('@/types').PaymentOrder>>(`/communities/${communityId}/payment/create-order`, {
      method: 'POST',
    });
  }

  async verifyPayment(communityId: string, orderId: string, paymentId: string, signature: string) {
    return this.request<ApiResponse<import('@/types').Payment>>(`/communities/${communityId}/payment/verify`, {
      method: 'POST',
      body: JSON.stringify({ orderId, paymentId, signature }),
    });
  }

  async getPaymentHistory(communityId: string) {
    return this.request<ApiResponse<import('@/types').Payment[]>>(`/communities/${communityId}/payment/history`);
  }

  // Group methods
  async createGroup(data: { name: string; description?: string; participantIds?: string[] }) {
    return this.request<ApiResponse<import('@/types').ChatRoom>>('/groups', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async getGroups() {
    return this.request<ApiResponse<import('@/types').ChatRoom[]>>('/groups');
  }

  async getGroupById(groupId: string) {
    return this.request<ApiResponse<import('@/types').ChatRoom>>(`/groups/${groupId}`);
  }

  async updateGroup(groupId: string, data: { name?: string; description?: string }) {
    return this.request<ApiResponse<import('@/types').ChatRoom>>(`/groups/${groupId}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  }

  async addGroupMembers(groupId: string, memberIds: string[]) {
    return this.request<ApiResponse<import('@/types').ChatRoom>>(`/groups/${groupId}/members`, {
      method: 'POST',
      body: JSON.stringify({ memberIds }),
    });
  }

  async removeGroupMembers(groupId: string, memberIds: string[]) {
    return this.request<ApiResponse<import('@/types').ChatRoom>>(`/groups/${groupId}/members`, {
      method: 'DELETE',
      body: JSON.stringify({ memberIds }),
    });
  }

  async addGroupAdmin(groupId: string, adminId: string) {
    return this.request<ApiResponse<import('@/types').ChatRoom>>(`/groups/${groupId}/admins`, {
      method: 'POST',
      body: JSON.stringify({ adminId }),
    });
  }

  async removeGroupAdmin(groupId: string, adminId: string) {
    return this.request<ApiResponse<import('@/types').ChatRoom>>(`/groups/${groupId}/admins`, {
      method: 'DELETE',
      body: JSON.stringify({ adminId }),
    });
  }

  async deleteGroup(groupId: string) {
    return this.request<ApiResponse<{ message: string }>>(`/groups/${groupId}`, {
      method: 'DELETE',
    });
  }

  async leaveGroup(groupId: string) {
    return this.request<ApiResponse<{ message: string }>>(`/groups/${groupId}/leave`, {
      method: 'POST',
    });
  }

  // App Updates
  async uploadAppUpdate(
    file: File,
    versionCode: number,
    versionName: string,
    releaseNotes?: string,
    isForceUpdate: boolean = false
  ) {
    // Get fresh token from localStorage in case it was updated
    if (typeof window !== 'undefined') {
      const freshToken = localStorage.getItem('accessToken');
      if (freshToken) {
        this.accessToken = freshToken;
      }
    }

    // Ensure we have a token
    if (!this.accessToken) {
      const error: any = new Error('No access token available. Please log in again.');
      error.response = { status: 401, data: { error: 'No access token' } };
      throw error;
    }

    const formData = new FormData();
    formData.append('apk', file);
    formData.append('versionCode', versionCode.toString());
    formData.append('versionName', versionName);
    if (releaseNotes) {
      formData.append('releaseNotes', releaseNotes);
    }
    formData.append('isForceUpdate', isForceUpdate.toString());

    const apiUrl = getApiUrlDynamic();
    const url = `${apiUrl}/api/app/updates`;
    
    const headers: Record<string, string> = {};
    headers['Authorization'] = `Bearer ${this.accessToken}`;
    // Don't set Content-Type for FormData - browser will set it with boundary

    const response = await fetch(url, {
      method: 'POST',
      headers,
      body: formData,
    });

    const data = await response.json();
    if (!response.ok) {
      // Try to refresh token if unauthorized
      if (response.status === 401 && this.refreshToken) {
        try {
          await this.refreshAccessToken();
          // Get fresh token after refresh
          if (typeof window !== 'undefined') {
            const freshToken = localStorage.getItem('accessToken');
            if (freshToken) {
              this.accessToken = freshToken;
            }
          }
          // Retry the request with new token
          const retryHeaders: Record<string, string> = {};
          retryHeaders['Authorization'] = `Bearer ${this.accessToken}`;
          
          const retryResponse = await fetch(url, {
            method: 'POST',
            headers: retryHeaders,
            body: formData,
          });

          const retryData = await retryResponse.json();
          if (!retryResponse.ok) {
            this.clearTokens();
            const error: any = new Error(retryData.error || 'Authentication failed after token refresh');
            error.response = { status: retryResponse.status, data: retryData };
            throw error;
          }
          return retryData;
        } catch (refreshError) {
          this.clearTokens();
          const error: any = new Error(data.error || 'Authentication failed');
          error.response = { status: response.status, data };
          throw error;
        }
      }
      const error: any = new Error(data.error || 'Failed to upload app update');
      error.response = { status: response.status, data };
      throw error;
    }

    return data;
  }

  async getAppVersion() {
    // Public endpoint - don't require auth
    const apiUrl = getApiUrlDynamic();
    const url = `${apiUrl}/api/app/version`;
    
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      if (response.status === 404) {
        // No version found yet - return null or throw a specific error
        const error: any = new Error('No app version found');
        error.response = { status: 404, data: { error: 'No app version found' } };
        throw error;
      }
      const data = await response.json().catch(() => ({ error: 'Request failed' }));
      const error: any = new Error(data.error || 'Failed to get app version');
      error.response = { status: response.status, data };
      throw error;
    }

    return response.json();
  }

  async updateAppUpdate(
    updateId: string,
    versionCode: number,
    versionName: string,
    releaseNotes?: string,
    isForceUpdate: boolean = false,
    file?: File
  ) {
    // Get fresh token from localStorage in case it was updated
    if (typeof window !== 'undefined') {
      const freshToken = localStorage.getItem('accessToken');
      if (freshToken) {
        this.accessToken = freshToken;
      }
    }

    // Ensure we have a token
    if (!this.accessToken) {
      const error: any = new Error('No access token available. Please log in again.');
      error.response = { status: 401, data: { error: 'No access token' } };
      throw error;
    }

    const formData = new FormData();
    if (file) {
      formData.append('apk', file);
    }
    formData.append('versionCode', versionCode.toString());
    formData.append('versionName', versionName);
    if (releaseNotes) {
      formData.append('releaseNotes', releaseNotes);
    }
    formData.append('isForceUpdate', isForceUpdate.toString());

    const apiUrl = getApiUrlDynamic();
    const url = `${apiUrl}/api/app/updates/${updateId}`;
    
    const headers: Record<string, string> = {};
    headers['Authorization'] = `Bearer ${this.accessToken}`;

    const response = await fetch(url, {
      method: 'PATCH',
      headers,
      body: formData,
    });

    const data = await response.json();
    if (!response.ok) {
      // Try to refresh token if unauthorized
      if (response.status === 401 && this.refreshToken) {
        try {
          await this.refreshAccessToken();
          if (typeof window !== 'undefined') {
            const freshToken = localStorage.getItem('accessToken');
            if (freshToken) {
              this.accessToken = freshToken;
            }
          }
          const retryHeaders: Record<string, string> = {};
          retryHeaders['Authorization'] = `Bearer ${this.accessToken}`;
          
          const retryResponse = await fetch(url, {
            method: 'PATCH',
            headers: retryHeaders,
            body: formData,
          });

          const retryData = await retryResponse.json();
          if (!retryResponse.ok) {
            this.clearTokens();
            const error: any = new Error(retryData.error || 'Authentication failed after token refresh');
            error.response = { status: retryResponse.status, data: retryData };
            throw error;
          }
          return retryData;
        } catch (refreshError) {
          this.clearTokens();
          const error: any = new Error(data.error || 'Authentication failed');
          error.response = { status: response.status, data };
          throw error;
        }
      }
      const error: any = new Error(data.error || 'Failed to update app update');
      error.response = { status: response.status, data };
      throw error;
    }

    return data;
  }

  async getAppUpdates(page = 1, limit = 20) {
    const params = new URLSearchParams({
      page: String(page),
      limit: String(limit),
    });
    return this.request<PaginatedResponse<{
      _id: string;
      platform: string;
      versionCode: number;
      versionName: string;
      apkUrl: string;
      releaseNotes?: string;
      isForceUpdate: boolean;
      createdAt: string;
    }>>(`/app/updates?${params}`);
  }
}

export const api = new ApiClient();

