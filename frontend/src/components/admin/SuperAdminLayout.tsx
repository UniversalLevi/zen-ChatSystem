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
  Crown,
  Menu,
  X,
  Ticket,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import { clsx } from 'clsx';

const navItems = [
  { href: '/super-admin', icon: LayoutDashboard, label: 'Dashboard' },
  { href: '/super-admin/users', icon: Users, label: 'User Management' },
  { href: '/super-admin/admins', icon: ShieldCheck, label: 'Admin Management' },
  { href: '/super-admin/monitor', icon: MessageSquare, label: 'Chat Monitor' },
  { href: '/super-admin/mentorship', icon: GraduationCap, label: 'Mentorship' },
  { href: '/super-admin/support', icon: Ticket, label: 'Support Tickets' },
  { href: '/super-admin/audit', icon: FileText, label: 'Audit Logs' },
  { href: '/admin/app-updates', icon: Smartphone, label: 'App Updates' },
];

export function SuperAdminLayout({ children }: { children: React.ReactNode }) {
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
    <div className="min-h-screen flex bg-gradient-to-br from-zinc-950 via-zinc-900 to-zinc-950">
      {/* Decorative blurs with gold/purple theme */}
      <div className="absolute top-0 left-0 w-96 h-96 bg-gradient-to-br from-amber-500/20 to-purple-500/20 rounded-full blur-3xl opacity-30" />
      <div className="absolute bottom-0 right-0 w-96 h-96 bg-gradient-to-br from-purple-500/20 to-amber-500/20 rounded-full blur-3xl opacity-30" />

      {/* Mobile Header */}
      <div className="lg:hidden fixed top-0 left-0 right-0 z-50 h-16 bg-zinc-900/95 backdrop-blur-xl border-b border-amber-500/20 flex items-center px-4 gap-3 shadow-lg shadow-amber-500/5">
        <button
          type="button"
          onClick={() => setSidebarOpen(!sidebarOpen)}
          className="p-2 rounded-xl hover:bg-amber-500/10 text-amber-400 border border-amber-500/20"
        >
          {sidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
        <div className="flex items-center gap-2">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-500 to-amber-600 flex items-center justify-center shadow-lg shadow-amber-500/30">
            <Crown className="w-5 h-5 text-zinc-900" />
          </div>
          <span className="font-bold text-amber-400">Super Admin</span>
        </div>
      </div>

      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div
          className="lg:hidden fixed inset-0 z-40 bg-black/80 backdrop-blur-sm"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <div
        className={clsx(
          'fixed lg:relative z-50 lg:z-10 h-full w-72 transition-transform duration-300 ease-in-out',
          'lg:translate-x-0',
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        <div className="h-full bg-zinc-900/95 backdrop-blur-xl border-r border-amber-500/20 flex flex-col pt-16 lg:pt-0 shadow-xl shadow-amber-500/5">
          {/* Header - Desktop */}
          <div className="hidden lg:block p-6 border-b border-amber-500/20 bg-gradient-to-br from-amber-500/10 to-purple-500/10">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-amber-500 to-amber-600 flex items-center justify-center shadow-lg shadow-amber-500/30">
                <Crown className="w-6 h-6 text-zinc-900" />
              </div>
              <div>
                <h1 className="font-bold text-amber-400 text-lg">Super Admin</h1>
                <p className="text-xs text-amber-300/70">{user?.displayName}</p>
              </div>
            </div>
          </div>

          {/* Navigation */}
          <nav className="flex-1 p-4 space-y-2 overflow-y-auto">
            {navItems.map((item) => {
              const isActive = pathname === item.href;
              return (
                <button
                  type="button"
                  key={item.href}
                  onClick={() => handleNavigation(item.href)}
                  className={clsx(
                    'w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 font-medium',
                    isActive
                      ? 'bg-gradient-to-r from-amber-500/20 to-amber-500/10 text-amber-400 border border-amber-500/30 shadow-lg shadow-amber-500/10'
                      : 'text-zinc-400 hover:text-amber-400 hover:bg-amber-500/10 border border-transparent hover:border-amber-500/20'
                  )}
                >
                  <item.icon className="w-5 h-5" />
                  <span className="text-sm">{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Footer */}
          <div className="p-4 border-t border-amber-500/20 space-y-2">
            <button
              type="button"
              onClick={() => handleNavigation('/chat')}
              className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-zinc-400 hover:text-amber-400 hover:bg-amber-500/10 border border-transparent hover:border-amber-500/20 transition-all"
            >
              <ArrowLeft className="w-5 h-5" />
              <span className="text-sm font-medium">Back to Chat</span>
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-zinc-400 hover:text-red-400 hover:bg-red-500/10 border border-transparent hover:border-red-500/20 transition-all"
            >
              <LogOut className="w-5 h-5" />
              <span className="text-sm font-medium">Sign Out</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-auto relative z-10 pt-16 lg:pt-0">
        {children}
      </div>
    </div>
  );
}

