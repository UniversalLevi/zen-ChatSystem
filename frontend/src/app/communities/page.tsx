'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/stores/authStore';
import { api } from '@/lib/api';
import { Community } from '@/types';
import { Loader2, Plus, Search } from 'lucide-react';
import Link from 'next/link';

export default function CommunitiesPage() {
  const router = useRouter();
  const { user, isAuthenticated, isLoading, checkAuth } = useAuthStore();
  const [mounted, setMounted] = useState(false);
  const [communities, setCommunities] = useState<Community[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  useEffect(() => {
    setMounted(true);
    checkAuth();
  }, [checkAuth]);

  useEffect(() => {
    if (mounted && !isLoading && !isAuthenticated) {
      router.push('/auth/login');
    }
  }, [mounted, isLoading, isAuthenticated, router]);

  useEffect(() => {
    if (mounted && isAuthenticated) {
      loadCommunities();
    }
  }, [mounted, isAuthenticated]);

  const loadCommunities = async () => {
    try {
      setLoading(true);
      const response = await api.getCommunities(1, 50, { search: search || undefined });
      if (response.success && response.data) {
        setCommunities(response.data);
      }
    } catch (error: any) {
      console.error('Failed to load communities:', error);
      // Handle 404 or other errors gracefully
      if (error?.message?.includes('404') || error?.message?.includes('Not Found')) {
        setCommunities([]);
      }
    } finally {
      setLoading(false);
    }
  };

  if (!mounted || isLoading || !isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-charcoal-950">
        <Loader2 className="w-8 h-8 text-copper-500 animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-charcoal-950">
      <div className="max-w-6xl mx-auto px-4 py-8">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-3xl font-bold text-white">Communities</h1>
          {user?.role === 'ADMIN' && (
            <Link
              href="/communities/create"
              className="px-4 py-2 rounded-xl font-medium transition-all duration-300 bg-gradient-to-r from-copper-500 to-copper-600 text-charcoal-950 hover:from-copper-400 hover:to-copper-500 shadow-lg shadow-copper-500/20 flex items-center gap-2"
            >
              <Plus className="w-5 h-5" />
              Create Community
            </Link>
          )}
        </div>

        <div className="mb-6">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-charcoal-400" />
            <input
              type="text"
              placeholder="Search communities..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  loadCommunities();
                }
              }}
              className="w-full pl-10 pr-4 py-2 bg-charcoal-900 border border-charcoal-700 rounded-xl text-white placeholder-charcoal-400 focus:outline-none focus:ring-2 focus:ring-copper-500"
            />
          </div>
        </div>

        {loading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="w-8 h-8 text-copper-500 animate-spin" />
          </div>
        ) : communities.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-charcoal-400">No communities found</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {communities.map((community) => (
              <Link
                key={community._id}
                href={`/communities/${community.slug}`}
                className="bg-charcoal-900 border border-charcoal-700 rounded-xl p-6 hover:border-copper-500 transition-colors"
              >
                {community.coverImage && (
                  <img
                    src={community.coverImage}
                    alt={community.name}
                    className="w-full h-32 object-cover rounded-lg mb-4"
                  />
                )}
                <h3 className="text-xl font-semibold text-white mb-2">{community.name}</h3>
                {community.description && (
                  <p className="text-charcoal-400 text-sm line-clamp-2 mb-4">{community.description}</p>
                )}
                <div className="flex items-center gap-2 text-sm text-charcoal-400">
                  <span className="capitalize">{community.visibility}</span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

