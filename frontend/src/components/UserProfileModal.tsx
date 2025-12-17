'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { X, User, Mail, Phone, MessageSquare } from 'lucide-react';
import { clsx } from 'clsx';
import { Loader2 } from 'lucide-react';
import { useAuthStore } from '@/stores/authStore';
import { getAttachmentUrl } from '@/lib/utils';

interface UserProfileModalProps {
  userId: string;
  isOpen: boolean;
  onClose: () => void;
  onStartDM?: (userId: string) => void;
}

export function UserProfileModal({ userId, isOpen, onClose, onStartDM }: UserProfileModalProps) {
  const { user } = useAuthStore();
  const [profile, setProfile] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(false);
  const canDM = onStartDM && userId !== user?._id;

  useEffect(() => {
    if (isOpen && userId) {
      loadProfile();
    }
  }, [isOpen, userId]);

  const loadProfile = async () => {
    setIsLoading(true);
    try {
      const response = await api.getPublicProfile(userId);
      if (response.data) {
        setProfile(response.data);
      }
    } catch (error) {
      console.error('Failed to load profile:', error);
    } finally {
      setIsLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div
        className="bg-zinc-900 rounded-2xl p-6 w-full max-w-md relative"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-2 rounded-lg hover:bg-zinc-800 text-zinc-400"
        >
          <X className="w-5 h-5" />
        </button>

        {isLoading ? (
          <div className="flex justify-center py-8">
            <Loader2 className="w-6 h-6 animate-spin text-copper-500" />
          </div>
        ) : profile ? (
          <>
            <div className="flex flex-col items-center mb-6">
              {profile.profilePicture ? (
                <img
                  src={getAttachmentUrl(profile.profilePicture)}
                  alt={profile.displayName}
                  className="w-20 h-20 rounded-full object-cover border-2 border-copper-500/50 mb-4"
                />
              ) : (
                <div className="w-20 h-20 rounded-full bg-copper-500/20 flex items-center justify-center text-2xl text-copper-400 mb-4">
                  {profile.displayName.charAt(0).toUpperCase()}
                </div>
              )}
              <h2 className="text-xl font-bold text-zinc-100">{profile.displayName}</h2>
              {profile.username && (
                <p className="text-zinc-400 text-sm">@{profile.username}</p>
              )}
            </div>

            {profile.bio && (
              <div className="mb-6">
                <p className="text-zinc-300 text-sm leading-relaxed">{profile.bio}</p>
              </div>
            )}

            <div className="space-y-3">
              <div className="flex items-center gap-3 text-zinc-400">
                <User className="w-5 h-5" />
                <span className="text-sm">{profile.displayName}</span>
              </div>
              {profile.username && (
                <div className="flex items-center gap-3 text-zinc-400">
                  <MessageSquare className="w-5 h-5" />
                  <span className="text-sm">@{profile.username}</span>
                </div>
              )}
            </div>

            {canDM && (
              <button
                onClick={() => {
                  if (onStartDM) {
                    onStartDM(userId);
                  }
                  onClose();
                }}
                className="w-full mt-6 px-4 py-3 rounded-xl bg-copper-500 hover:bg-copper-600 text-charcoal-950 font-medium transition-colors flex items-center justify-center gap-2"
              >
                <MessageSquare className="w-5 h-5" />
                Send Message
              </button>
            )}
          </>
        ) : (
          <div className="text-center text-zinc-500 py-8">
            <p>Failed to load profile</p>
          </div>
        )}
      </div>
    </div>
  );
}

