import { ApiResponse, AuthTokens, User, ChatRoom, Message, MentorshipSession, AuditLog, PaginatedResponse } from '@/types';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';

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
    const url = `${API_URL}/api${endpoint}`;
    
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
          throw new Error(data.error || 'Authentication failed');
        }
      }
      throw new Error(data.error || 'Request failed');
    }

    return data;
  }

  private async refreshAccessToken(): Promise<void> {
    const response = await fetch(`${API_URL}/api/auth/refresh`, {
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
  async register(email: string, password: string, displayName: string) {
    const response = await this.request<ApiResponse<{ user: User; tokens: AuthTokens }>>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ email, password, displayName }),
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
    } finally {
      this.clearTokens();
    }
  }

  async getMe() {
    return this.request<ApiResponse<User>>('/auth/me');
  }

  // Chat
  async getRooms() {
    return this.request<ApiResponse<ChatRoom[]>>('/chat/rooms');
  }

  async getPublicRoom() {
    return this.request<ApiResponse<ChatRoom>>('/chat/rooms/public');
  }

  async getRoomMessages(roomId: string, page = 1, limit = 50) {
    return this.request<PaginatedResponse<Message>>(`/chat/rooms/${roomId}/messages?page=${page}&limit=${limit}`);
  }

  async createDM(targetUserId: string) {
    return this.request<ApiResponse<ChatRoom>>('/chat/rooms/dm', {
      method: 'POST',
      body: JSON.stringify({ targetUserId }),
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

  // Chat Rooms (Admin)
  async getChatRooms() {
    return this.request<ApiResponse<ChatRoom[]>>('/chat/rooms');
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
}

export const api = new ApiClient();

