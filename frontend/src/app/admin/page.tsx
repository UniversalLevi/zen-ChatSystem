'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/stores/authStore';
import { api } from '@/lib/api';
import { AdminLayout } from '@/components/admin/AdminLayout';
import {
  Users,
  MessageSquare,
  GraduationCap,
  FileText,
  TrendingUp,
  Activity,
  ArrowUpRight,
  Clock,
  Image,
} from 'lucide-react';

interface DashboardStats {
  totalUsers: number;
  activeUsers: number;
  activeSessions: number;
  recentAuditLogs: number;
  totalPosts: number;
}

export default function AdminDashboard() {
  const router = useRouter();
  const { user, isAuthenticated, isLoading, checkAuth } = useAuthStore();
  const [stats, setStats] = useState<DashboardStats>({
    totalUsers: 0,
    activeUsers: 0,
    activeSessions: 0,
    recentAuditLogs: 0,
    totalPosts: 0,
  });
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    checkAuth();
  }, [checkAuth]);

  useEffect(() => {
    if (mounted && !isLoading) {
      if (!isAuthenticated) {
        router.push('/auth/login');
      } else if (user?.role === 'SUPER_ADMIN') {
        router.push('/super-admin');
      } else if (user?.role !== 'ADMIN') {
        router.push('/chat');
      }
    }
  }, [mounted, isLoading, isAuthenticated, user, router]);

  useEffect(() => {
    const loadStats = async () => {
      try {
        const [usersRes, sessionsRes, auditRes, postsRes] = await Promise.all([
          api.getUsers(1, 1),
          api.getMentorshipSessions(1, { status: 'active' }),
          api.getAuditLogs(1),
          api.getPostStats().catch(() => ({ data: { totalPosts: 0 } })), // Gracefully handle if endpoint doesn't exist
        ]);

        setStats({
          totalUsers: usersRes.pagination?.total || 0,
          activeUsers: usersRes.data?.filter((u) => u.status === 'active').length || 0,
          activeSessions: sessionsRes.pagination?.total || 0,
          recentAuditLogs: auditRes.pagination?.total || 0,
          totalPosts: postsRes.data?.totalPosts || 0,
        });
      } catch (error) {
        console.error('Failed to load stats:', error);
      }
    };

    if (isAuthenticated && user?.role === 'ADMIN') {
      loadStats();
    }
  }, [isAuthenticated, user]);

  const handleNavigation = (path: string) => {
    router.push(path);
  };

  if (!mounted || isLoading || !isAuthenticated || user?.role !== 'ADMIN') {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-10 h-10 rounded-xl bg-indigo-500/20 flex items-center justify-center">
          <div className="w-5 h-5 border-2 border-indigo-500/30 border-t-indigo-500 rounded-full animate-spin" />
        </div>
      </div>
    );
  }

  return (
    <AdminLayout>
      <div className="p-8">
        {/* Header */}
        <div className="mb-10">
          <div className="flex items-center gap-2 text-sm text-zinc-500 mb-2">
            <Clock className="w-4 h-4" />
            <span>{new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</span>
          </div>
          <h1 className="text-3xl font-bold text-zinc-100 mb-2">Welcome back, {user.displayName}</h1>
          <p className="text-zinc-500">Here&apos;s what&apos;s happening with your platform today.</p>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 mb-10">
          <StatCard
            icon={<Users className="w-5 h-5" />}
            label="Total Users"
            value={stats.totalUsers}
            trend="+12%"
            color="copper"
          />
          <StatCard
            icon={<Activity className="w-5 h-5" />}
            label="Active Now"
            value={stats.activeUsers}
            color="green"
          />
          <StatCard
            icon={<GraduationCap className="w-5 h-5" />}
            label="Active Sessions"
            value={stats.activeSessions}
            color="indigo"
          />
          <StatCard
            icon={<FileText className="w-5 h-5" />}
            label="Audit Events"
            value={stats.recentAuditLogs}
            color="amber"
          />
          <StatCard
            icon={<MessageSquare className="w-5 h-5" />}
            label="Total Posts"
            value={stats.totalPosts}
            color="copper"
          />
        </div>

        {/* Quick Actions */}
        <div className="mb-8">
          <h2 className="text-lg font-semibold text-zinc-100 mb-4">Quick Actions</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <QuickAction
              icon={<Users className="w-5 h-5" />}
              title="Manage Users"
              description="Permissions & status"
              onClick={() => handleNavigation('/admin/users')}
            />
            <QuickAction
              icon={<MessageSquare className="w-5 h-5" />}
              title="Monitor Chats"
              description="Real-time oversight"
              onClick={() => handleNavigation('/admin/monitor')}
            />
            <QuickAction
              icon={<GraduationCap className="w-5 h-5" />}
              title="Mentorship"
              description="Sessions & notes"
              onClick={() => handleNavigation('/admin/mentorship')}
            />
            <QuickAction
              icon={<FileText className="w-5 h-5" />}
              title="Audit Logs"
              description="Activity history"
              onClick={() => handleNavigation('/admin/audit')}
            />
            <QuickAction
              icon={<Image className="w-5 h-5" />}
              title="Posts Feed"
              description="View all posts"
              onClick={() => handleNavigation('/posts')}
            />
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}

function StatCard({
  icon,
  label,
  value,
  trend,
  color,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
  trend?: string;
  color: 'copper' | 'green' | 'indigo' | 'amber';
}) {
  const colorClasses = {
    copper: 'bg-copper-500/10 text-copper-500 border-copper-500/20',
    green: 'bg-green-500/10 text-green-400 border-green-500/20',
    indigo: 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20',
    amber: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
  };

  return (
    <div className="surface rounded-2xl p-5 hover:bg-zinc-800/30 transition-all duration-300 border border-transparent hover:border-zinc-700/50">
      <div className="flex items-start justify-between mb-4">
        <div className={`w-10 h-10 rounded-xl border ${colorClasses[color]} flex items-center justify-center`}>
          {icon}
        </div>
        {trend && (
          <span className="flex items-center gap-1 text-xs text-green-400 bg-green-500/10 px-2 py-1 rounded-full">
            <TrendingUp className="w-3 h-3" />
            {trend}
          </span>
        )}
      </div>
      <div className="text-2xl font-bold text-zinc-100 mb-1">{value.toLocaleString()}</div>
      <div className="text-sm text-zinc-500">{label}</div>
    </div>
  );
}

function QuickAction({
  icon,
  title,
  description,
  onClick,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="surface rounded-xl p-4 text-left hover:bg-zinc-800/30 transition-all duration-300 group flex items-center gap-4 border border-transparent hover:border-zinc-700/50 w-full"
    >
      <div className="w-10 h-10 rounded-lg bg-zinc-800/50 flex items-center justify-center text-zinc-400 group-hover:text-copper-500 group-hover:bg-copper-500/10 transition-colors">
        {icon}
      </div>
      <div className="flex-1">
        <div className="font-medium text-zinc-200 mb-0.5">{title}</div>
        <div className="text-xs text-zinc-500">{description}</div>
      </div>
      <ArrowUpRight className="w-4 h-4 text-zinc-600 group-hover:text-zinc-400 transition-colors" />
    </button>
  );
}
