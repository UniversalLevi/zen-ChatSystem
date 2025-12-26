'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/stores/authStore';
import { api } from '@/lib/api';
import { SuperAdminLayout } from '@/components/admin/SuperAdminLayout';
import {
  Users,
  MessageSquare,
  GraduationCap,
  FileText,
  TrendingUp,
  Activity,
  ArrowUpRight,
  Clock,
  Crown,
  ShieldCheck,
  Settings,
  BarChart3,
  Zap,
} from 'lucide-react';

interface DashboardStats {
  totalUsers: number;
  totalAdmins: number;
  activeUsers: number;
  activeSessions: number;
  recentAuditLogs: number;
  totalPosts: number;
}

export default function SuperAdminDashboard() {
  const router = useRouter();
  const { user, isAuthenticated, isLoading, checkAuth } = useAuthStore();
  const [stats, setStats] = useState<DashboardStats>({
    totalUsers: 0,
    totalAdmins: 0,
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
      } else if (user?.role !== 'SUPER_ADMIN') {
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
          api.getPostStats().catch(() => ({ data: { totalPosts: 0 } })),
        ]);

        const allUsers = usersRes.data || [];
        const admins = allUsers.filter((u: any) => u.role === 'ADMIN' || u.role === 'SUPER_ADMIN');

        setStats({
          totalUsers: usersRes.pagination?.total || 0,
          totalAdmins: admins.length,
          activeUsers: allUsers.filter((u: any) => u.status === 'active').length || 0,
          activeSessions: sessionsRes.pagination?.total || 0,
          recentAuditLogs: auditRes.pagination?.total || 0,
          totalPosts: postsRes.data?.totalPosts || 0,
        });
      } catch (error) {
        console.error('Failed to load stats:', error);
      }
    };

    if (isAuthenticated && user?.role === 'SUPER_ADMIN') {
      loadStats();
    }
  }, [isAuthenticated, user]);

  const handleNavigation = (path: string) => {
    router.push(path);
  };

  if (!mounted || isLoading || !isAuthenticated || user?.role !== 'SUPER_ADMIN') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-zinc-950 via-zinc-900 to-zinc-950">
        <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-amber-500/20 to-purple-500/20 flex items-center justify-center border border-amber-500/30">
          <div className="w-6 h-6 border-2 border-amber-500/30 border-t-amber-500 rounded-full animate-spin" />
        </div>
      </div>
    );
  }

  return (
    <SuperAdminLayout>
      <div className="p-8 lg:p-12">
        {/* Header */}
        <div className="mb-12">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-amber-500 to-amber-600 flex items-center justify-center shadow-lg shadow-amber-500/30">
              <Crown className="w-6 h-6 text-zinc-900" />
            </div>
            <div>
              <div className="flex items-center gap-2 text-sm text-amber-400/70 mb-1">
                <Clock className="w-4 h-4" />
                <span>{new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</span>
              </div>
              <h1 className="text-4xl font-bold bg-gradient-to-r from-amber-400 to-amber-600 bg-clip-text text-transparent mb-2">
                Super Admin Control Center
              </h1>
              <p className="text-zinc-400">Complete system oversight and management</p>
            </div>
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-12">
          <StatCard
            icon={<Users className="w-6 h-6" />}
            label="Total Users"
            value={stats.totalUsers}
            trend="+12%"
            color="amber"
            gradient="from-amber-500/20 to-amber-600/10"
          />
          <StatCard
            icon={<ShieldCheck className="w-6 h-6" />}
            label="System Admins"
            value={stats.totalAdmins}
            color="purple"
            gradient="from-purple-500/20 to-purple-600/10"
          />
          <StatCard
            icon={<Activity className="w-6 h-6" />}
            label="Active Now"
            value={stats.activeUsers}
            color="emerald"
            gradient="from-emerald-500/20 to-emerald-600/10"
          />
          <StatCard
            icon={<GraduationCap className="w-6 h-6" />}
            label="Active Sessions"
            value={stats.activeSessions}
            color="indigo"
            gradient="from-indigo-500/20 to-indigo-600/10"
          />
          <StatCard
            icon={<FileText className="w-6 h-6" />}
            label="Audit Events"
            value={stats.recentAuditLogs}
            color="blue"
            gradient="from-blue-500/20 to-blue-600/10"
          />
          <StatCard
            icon={<MessageSquare className="w-6 h-6" />}
            label="Total Posts"
            value={stats.totalPosts}
            color="rose"
            gradient="from-rose-500/20 to-rose-600/10"
          />
        </div>

        {/* Quick Actions */}
        <div className="mb-12">
          <h2 className="text-2xl font-bold text-zinc-100 mb-6 flex items-center gap-2">
            <Zap className="w-6 h-6 text-amber-400" />
            Quick Actions
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <ActionCard
              icon={<Users className="w-6 h-6" />}
              title="Manage Users"
              description="View, edit, and manage all user accounts"
              onClick={() => handleNavigation('/super-admin/users')}
              color="amber"
            />
            <ActionCard
              icon={<ShieldCheck className="w-6 h-6" />}
              title="Admin Management"
              description="Promote, demote, and manage admin roles"
              onClick={() => handleNavigation('/super-admin/admins')}
              color="purple"
            />
            <ActionCard
              icon={<MessageSquare className="w-6 h-6" />}
              title="Monitor Chats"
              description="Real-time chat monitoring and oversight"
              onClick={() => handleNavigation('/super-admin/monitor')}
              color="indigo"
            />
            <ActionCard
              icon={<GraduationCap className="w-6 h-6" />}
              title="Mentorship"
              description="Manage mentorship sessions and notes"
              onClick={() => handleNavigation('/super-admin/mentorship')}
              color="emerald"
            />
            <ActionCard
              icon={<FileText className="w-6 h-6" />}
              title="Audit Logs"
              description="View complete system activity history"
              onClick={() => handleNavigation('/super-admin/audit')}
              color="blue"
            />
            <ActionCard
              icon={<Settings className="w-6 h-6" />}
              title="System Settings"
              description="Configure system-wide settings and preferences"
              onClick={() => handleNavigation('/super-admin/settings')}
              color="zinc"
            />
          </div>
        </div>
      </div>
    </SuperAdminLayout>
  );
}

function StatCard({
  icon,
  label,
  value,
  trend,
  color,
  gradient,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
  trend?: string;
  color: string;
  gradient: string;
}) {
  const colorClasses: Record<string, string> = {
    amber: 'text-amber-400 border-amber-500/30 bg-gradient-to-br from-amber-500/10 to-amber-600/5',
    purple: 'text-purple-400 border-purple-500/30 bg-gradient-to-br from-purple-500/10 to-purple-600/5',
    emerald: 'text-emerald-400 border-emerald-500/30 bg-gradient-to-br from-emerald-500/10 to-emerald-600/5',
    indigo: 'text-indigo-400 border-indigo-500/30 bg-gradient-to-br from-indigo-500/10 to-indigo-600/5',
    blue: 'text-blue-400 border-blue-500/30 bg-gradient-to-br from-blue-500/10 to-blue-600/5',
    rose: 'text-rose-400 border-rose-500/30 bg-gradient-to-br from-rose-500/10 to-rose-600/5',
  };

  return (
    <div className={`p-6 rounded-2xl border ${colorClasses[color]} backdrop-blur-sm shadow-lg`}>
      <div className="flex items-start justify-between mb-4">
        <div className={`p-3 rounded-xl bg-gradient-to-br ${gradient} border border-current/20`}>
          {icon}
        </div>
        {trend && (
          <div className="flex items-center gap-1 text-xs font-semibold text-emerald-400 bg-emerald-500/10 px-2 py-1 rounded-lg border border-emerald-500/20">
            <TrendingUp className="w-3 h-3" />
            {trend}
          </div>
        )}
      </div>
      <div className="text-3xl font-bold text-zinc-100 mb-1">{value.toLocaleString()}</div>
      <div className="text-sm text-zinc-400">{label}</div>
    </div>
  );
}

function ActionCard({
  icon,
  title,
  description,
  onClick,
  color,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  onClick: () => void;
  color: string;
}) {
  const colorClasses: Record<string, string> = {
    amber: 'hover:border-amber-500/50 hover:bg-amber-500/10 text-amber-400',
    purple: 'hover:border-purple-500/50 hover:bg-purple-500/10 text-purple-400',
    indigo: 'hover:border-indigo-500/50 hover:bg-indigo-500/10 text-indigo-400',
    emerald: 'hover:border-emerald-500/50 hover:bg-emerald-500/10 text-emerald-400',
    blue: 'hover:border-blue-500/50 hover:bg-blue-500/10 text-blue-400',
    zinc: 'hover:border-zinc-500/50 hover:bg-zinc-500/10 text-zinc-400',
  };

  return (
    <button
      type="button"
      onClick={onClick}
      className={`p-6 rounded-xl border border-zinc-800/50 bg-zinc-900/50 backdrop-blur-sm transition-all duration-200 text-left group ${colorClasses[color]}`}
    >
      <div className="flex items-start gap-4">
        <div className={`p-3 rounded-xl bg-gradient-to-br ${color === 'amber' ? 'from-amber-500/20 to-amber-600/10' : color === 'purple' ? 'from-purple-500/20 to-purple-600/10' : 'from-zinc-500/20 to-zinc-600/10'} border border-current/20 group-hover:scale-110 transition-transform`}>
          {icon}
        </div>
        <div className="flex-1">
          <h3 className="font-semibold text-zinc-100 mb-1 group-hover:text-current transition-colors">{title}</h3>
          <p className="text-sm text-zinc-500 group-hover:text-zinc-400 transition-colors">{description}</p>
        </div>
        <ArrowUpRight className="w-5 h-5 opacity-0 group-hover:opacity-100 transition-opacity" />
      </div>
    </button>
  );
}

