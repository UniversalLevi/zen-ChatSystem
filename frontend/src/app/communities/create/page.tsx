'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/stores/authStore';
import { api } from '@/lib/api';
import { Loader2, ArrowLeft } from 'lucide-react';
import Link from 'next/link';

export default function CreateCommunityPage() {
  const router = useRouter();
  const { user, isAuthenticated, isLoading, checkAuth } = useAuthStore();
  const [mounted, setMounted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    visibility: 'public' as 'public' | 'private',
    rules: '',
  });

  useEffect(() => {
    setMounted(true);
    checkAuth();
  }, [checkAuth]);

  useEffect(() => {
    if (mounted && !isLoading && !isAuthenticated) {
      router.push('/auth/login');
    } else if (mounted && !isLoading && isAuthenticated && user?.role !== 'ADMIN') {
      // Only admins can create communities
      router.push('/communities');
    }
  }, [mounted, isLoading, isAuthenticated, user, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setLoading(true);
      const response = await api.createCommunity(formData);
      if (response.success && response.data) {
        router.push(`/communities/${response.data.slug}`);
      }
    } catch (error: any) {
      console.error('Failed to create community:', error);
      alert(error?.message || 'Failed to create community');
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
      <div className="max-w-2xl mx-auto px-4 py-8">
        <Link
          href="/communities"
          className="inline-flex items-center gap-2 text-charcoal-400 hover:text-white mb-6"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Communities
        </Link>

        <h1 className="text-3xl font-bold text-white mb-6">Create Community</h1>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label htmlFor="name" className="block text-sm font-medium text-white mb-2">
              Community Name *
            </label>
            <input
              type="text"
              id="name"
              required
              minLength={3}
              maxLength={100}
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className="w-full px-4 py-2 bg-charcoal-900 border border-charcoal-700 rounded-xl text-white placeholder-charcoal-400 focus:outline-none focus:ring-2 focus:ring-copper-500"
              placeholder="Enter community name"
            />
          </div>

          <div>
            <label htmlFor="description" className="block text-sm font-medium text-white mb-2">
              Description
            </label>
            <textarea
              id="description"
              maxLength={2000}
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              className="w-full px-4 py-2 bg-charcoal-900 border border-charcoal-700 rounded-xl text-white placeholder-charcoal-400 focus:outline-none focus:ring-2 focus:ring-copper-500"
              placeholder="Describe your community..."
              rows={4}
            />
          </div>

          <div>
            <label htmlFor="visibility" className="block text-sm font-medium text-white mb-2">
              Visibility
            </label>
            <select
              id="visibility"
              value={formData.visibility}
              onChange={(e) => setFormData({ ...formData, visibility: e.target.value as any })}
              className="w-full px-4 py-2 bg-charcoal-900 border border-charcoal-700 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-copper-500"
            >
              <option value="public">Public - Anyone can view and join</option>
              <option value="private">Private - Only members can view</option>
            </select>
          </div>

          <div>
            <label htmlFor="rules" className="block text-sm font-medium text-white mb-2">
              Rules (Optional)
            </label>
            <textarea
              id="rules"
              maxLength={5000}
              value={formData.rules}
              onChange={(e) => setFormData({ ...formData, rules: e.target.value })}
              className="w-full px-4 py-2 bg-charcoal-900 border border-charcoal-700 rounded-xl text-white placeholder-charcoal-400 focus:outline-none focus:ring-2 focus:ring-copper-500"
              placeholder="Community rules..."
              rows={6}
            />
          </div>

          <div className="flex gap-4">
            <Link
              href="/communities"
              className="px-6 py-2 rounded-xl font-medium bg-charcoal-800 text-white hover:bg-charcoal-700 transition-colors"
            >
              Cancel
            </Link>
            <button
              type="submit"
              disabled={loading || !formData.name.trim()}
              className="px-6 py-2 rounded-xl font-medium transition-all duration-300 bg-gradient-to-r from-copper-500 to-copper-600 text-charcoal-950 hover:from-copper-400 hover:to-copper-500 shadow-lg shadow-copper-500/20 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Creating...
                </>
              ) : (
                'Create Community'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}


