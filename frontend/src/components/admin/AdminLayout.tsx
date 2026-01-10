'use client';

import { useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useAuthStore } from '@/stores/authStore';
import {
  LayoutDashboard,
  Users,
  MessageSquare,
  GraduationCap,
  FileText,
  ArrowLeft,
  LogOut,
  Shield,
  Menu,
  X,
  Ticket,
  Smartphone,
} from 'lucide-react';
import { clsx } from 'clsx';

const getNavItems = (userRole?: string) => {
  const baseItems = [
    { href: '/admin', icon: LayoutDashboard, label: 'Overview' },
    { href: '/admin/users', icon: Users, label: 'Users' },
    { href: '/admin/monitor', icon: MessageSquare, label: 'Chat Monitor' },
    { href: '/admin/mentorship', icon: GraduationCap, label: 'Mentorship' },
    { href: '/admin/support', icon: Ticket, label: 'Support Tickets' },
    { href: '/admin/audit', icon: FileText, label: 'Audit Logs' },
    { href: '/admin/app-updates', icon: Smartphone, label: 'App Updates' },
  ];
  
  // Super admins should be redirected to super admin dashboard
  if (userRole === 'SUPER_ADMIN') {
    return [
      { href: '/super-admin', icon: LayoutDashboard, label: 'Super Admin Dashboard', external: true },
      ...baseItems,
    ];
  }
  
  return baseItems;
};

export function AdminLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, logout } = useAuthStore();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    router.push('/');
  };

  const handleNavigation = (path: string) => {
    router.push(path);
    setSidebarOpen(false);
  };

  return (
    <div className="min-h-screen flex">
      {/* Decorative blurs */}
      <div className="gradient-blur gradient-blur-1 opacity-50" />
      <div className="gradient-blur gradient-blur-2 opacity-50" />

      {/* Mobile Header */}
      <div className="lg:hidden fixed top-0 left-0 right-0 z-50 h-14 surface border-b border-zinc-800/50 flex items-center px-4 gap-3">
        <button
          type="button"
          onClick={() => setSidebarOpen(!sidebarOpen)}
          className="p-2 rounded-xl hover:bg-zinc-800/50 text-zinc-400"
        >
          {sidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-indigo-600 flex items-center justify-center">
            <Shield className="w-4 h-4 text-white" />
          </div>
          <span className="font-semibold text-zinc-100">Admin</span>
        </div>
      </div>

      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div
          className="lg:hidden fixed inset-0 z-40 bg-black/60 backdrop-blur-sm"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <div
        className={clsx(
          'fixed lg:relative z-50 lg:z-10 h-full w-64 transition-transform duration-300 ease-in-out',
          'lg:translate-x-0',
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        <div className="h-full surface border-r border-zinc-800/50 flex flex-col pt-14 lg:pt-0">
          {/* Header - Desktop */}
          <div className="hidden lg:block p-6 border-b border-zinc-800/50">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-indigo-600 flex items-center justify-center">
                <Shield className="w-5 h-5 text-white" />
              </div>
              <div>
                <h1 className="font-semibold text-zinc-100">Admin</h1>
                <p className="text-xs text-zinc-500">{user?.displayName}</p>
              </div>
            </div>
          </div>

          {/* Navigation */}
          <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
            {getNavItems(user?.role).map((item) => {
              const isActive = pathname === item.href;
              return (
                <button
                  type="button"
                  key={item.href}
                  onClick={() => handleNavigation(item.href)}
                  className={clsx(
                    'w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200',
                    isActive
                      ? 'bg-indigo-500/15 text-indigo-400 border border-indigo-500/20'
                      : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/50'
                  )}
                >
                  <item.icon className="w-5 h-5" />
                  <span className="text-sm font-medium">{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Footer */}
          <div className="p-4 border-t border-zinc-800/50 space-y-1">
            <button
              type="button"
              onClick={() => handleNavigation('/chat')}
              className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/50 transition-all"
            >
              <ArrowLeft className="w-5 h-5" />
              <span className="text-sm">Back to Chat</span>
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-zinc-400 hover:text-red-400 hover:bg-red-500/10 transition-all"
            >
              <LogOut className="w-5 h-5" />
              <span className="text-sm">Sign Out</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-auto relative z-10 pt-14 lg:pt-0">
        {children}
      </div>
    </div>
  );
}
