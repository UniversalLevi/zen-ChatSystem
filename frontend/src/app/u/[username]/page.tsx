'use client';

import { useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { useAuthStore } from '@/stores/authStore';
import { api } from '@/lib/api';
import { getAttachmentUrl } from '@/lib/utils';
import { toast } from '@/stores/toastStore';
import {
  ArrowLeft,
  User,
  Mail,
  Calendar,
  Share2,
  Loader2,
  Shield,
  MessageSquare,
} from 'lucide-react';
import { clsx } from 'clsx';

interface PublicProfile {
  _id: string;
  username?: string;
  displayName: string;
  profilePicture?: string;
  bio?: string;
}

export default function PublicProfilePage() {
  const router = useRouter();
  const params = useParams();
  const username = params.username as string;
  const { user: currentUser, isAuthenticated, checkAuth } = useAuthStore();
  const [profile, setProfile] = useState<PublicProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    checkAuth();
  }, [checkAuth]);

  useEffect(() => {
    if (username) {
      loadProfile();
    }
  }, [username]);

  const loadProfile = async () => {
    setLoading(true);
    try {
      // First try to get user by username, then by ID
      const response = await api.getPublicProfile(username);
      if (response.data) {
        setProfile(response.data);
      }
    } catch (error) {
      console.error('Failed to load profile:', error);
      toast.error('Profile not found', 'This profile could not be found');
      router.push('/chat');
    } finally {
      setLoading(false);
    }
  };

  const handleShare = async () => {
    if (!profile) return;

    const url = `${window.location.origin}/u/${profile.username || profile._id}`;
    
    // Try Web Share API first (better UX on mobile)
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${profile.displayName}'s Profile`,
          text: profile.bio || `Check out ${profile.displayName}'s profile`,
          url: url,
        });
        toast.success('Shared', 'Profile shared successfully');
        return;
      } catch (error: any) {
        // User cancelled or share failed, fall back to clipboard
        if (error.name !== 'AbortError') {
          console.error('Share failed:', error);
        }
      }
    }
    
    // Fallback to clipboard
    try {
      await navigator.clipboard.writeText(url);
      toast.success('Copied', 'Profile link copied to clipboard');
    } catch (error) {
      toast.error('Failed', 'Could not copy link to clipboard');
    }
  };

  const handleStartDM = async () => {
    if (!profile || !isAuthenticated || !currentUser) {
      toast.error('Login required', 'You need to be logged in to send a message');
      router.push('/auth/login');
      return;
    }

    try {
      const response = await api.createDMConversation(profile._id, true);
      if (response.data) {
        router.push('/dm');
        // The DM page should handle opening the conversation
      }
    } catch (error) {
      toast.error('Failed', error instanceof Error ? error.message : 'Could not start conversation');
    }
  };

  if (!mounted || loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="w-8 h-8 animate-spin text-copper-500" />
          <p className="text-zinc-400">Loading profile...</p>
        </div>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-white mb-4">Profile not found</h1>
          <button
            onClick={() => router.push('/chat')}
            className="px-4 py-2 rounded-xl bg-copper-500 text-white hover:bg-copper-600 transition-colors"
          >
            Back to Chat
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-charcoal-950">
      {/* Decorative blurs */}
      <div className="gradient-blur gradient-blur-1 opacity-30" />
      <div className="gradient-blur gradient-blur-2 opacity-30" />

      {/* Container */}
      <div className="relative z-10 max-w-2xl mx-auto px-4 py-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <button
            onClick={() => router.back()}
            className="flex items-center gap-2 text-zinc-400 hover:text-white transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
            <span>Back</span>
          </button>
          <button
            onClick={handleShare}
            className="p-2 rounded-xl bg-zinc-800/50 hover:bg-zinc-800 text-zinc-400 hover:text-white transition-colors"
            title="Share profile"
          >
            <Share2 className="w-5 h-5" />
          </button>
        </div>

        {/* Profile Card */}
        <div className="surface rounded-2xl p-8">
          {/* Avatar and Basic Info */}
          <div className="flex flex-col items-center text-center mb-8">
            {profile.profilePicture ? (
              <img
                src={getAttachmentUrl(profile.profilePicture)}
                alt={profile.displayName}
                className="w-24 h-24 rounded-full object-cover border-2 border-copper-500/50 mb-4"
              />
            ) : (
              <div className="w-24 h-24 rounded-full bg-gradient-to-br from-copper-500 to-copper-600 flex items-center justify-center text-3xl font-bold text-charcoal-950 mb-4">
                {profile.displayName.charAt(0).toUpperCase()}
              </div>
            )}
            <h1 className="text-2xl font-bold text-white mb-1">{profile.displayName}</h1>
            {profile.username && (
              <p className="text-zinc-400 text-sm mb-4">@{profile.username}</p>
            )}
          </div>

          {/* Bio */}
          {profile.bio && (
            <div className="mb-8">
              <p className="text-zinc-300 whitespace-pre-wrap break-words">{profile.bio}</p>
            </div>
          )}

          {/* Actions */}
          {isAuthenticated && currentUser && currentUser._id !== profile._id && (
            <div className="flex gap-3">
              <button
                onClick={handleStartDM}
                className="flex-1 px-6 py-3 rounded-xl font-medium bg-gradient-to-r from-copper-500 to-copper-600 text-charcoal-950 hover:from-copper-400 hover:to-copper-500 transition-all flex items-center justify-center gap-2"
              >
                <MessageSquare className="w-5 h-5" />
                Send Message
              </button>
              <button
                onClick={handleShare}
                className="px-6 py-3 rounded-xl font-medium bg-zinc-800 text-zinc-300 hover:bg-zinc-700 transition-colors flex items-center justify-center gap-2"
              >
                <Share2 className="w-5 h-5" />
                Share
              </button>
            </div>
          )}

          {(!isAuthenticated || !currentUser || currentUser._id === profile._id) && (
            <button
              onClick={handleShare}
              className="w-full px-6 py-3 rounded-xl font-medium bg-gradient-to-r from-copper-500 to-copper-600 text-charcoal-950 hover:from-copper-400 hover:to-copper-500 transition-all flex items-center justify-center gap-2"
            >
              <Share2 className="w-5 h-5" />
              Share Profile
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

