'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/stores/authStore';
import { api } from '@/lib/api';
import { toast } from '@/stores/toastStore';
import { AdminLayout } from '@/components/admin/AdminLayout';
import { SuperAdminLayout } from '@/components/admin/SuperAdminLayout';
import {
  Upload,
  Package,
  AlertCircle,
  Loader2,
  Edit2,
  X,
  ToggleLeft,
  ToggleRight,
  Trash2,
} from 'lucide-react';

interface LatestVersion {
  latestVersionCode: number;
  latestVersionName: string;
  apkUrl: string;
  releaseNotes: string;
  isForceUpdate: boolean;
}

interface AppUpdate {
  _id: string;
  versionCode: number;
  versionName: string;
  apkUrl: string;
  releaseNotes?: string;
  isForceUpdate: boolean;
  createdAt: string;
}

export default function AppUpdatesPage() {
  const router = useRouter();
  const { user, isAuthenticated, isLoading, checkAuth } = useAuthStore();
  const [mounted, setMounted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [latestVersion, setLatestVersion] = useState<LatestVersion | null>(null);
  const [loadingVersion, setLoadingVersion] = useState(true);
  const [allUpdates, setAllUpdates] = useState<AppUpdate[]>([]);
  const [loadingUpdates, setLoadingUpdates] = useState(false);

  // Form state for new upload
  const [apkFile, setApkFile] = useState<File | null>(null);
  const [versionCode, setVersionCode] = useState('');
  const [versionName, setVersionName] = useState('');
  const [releaseNotes, setReleaseNotes] = useState('');
  const [isForceUpdate, setIsForceUpdate] = useState(false);

  // Edit state
  const [editingUpdate, setEditingUpdate] = useState<AppUpdate | null>(null);
  const [editApkFile, setEditApkFile] = useState<File | null>(null);
  const [editVersionCode, setEditVersionCode] = useState('');
  const [editVersionName, setEditVersionName] = useState('');
  const [editReleaseNotes, setEditReleaseNotes] = useState('');
  const [editIsForceUpdate, setEditIsForceUpdate] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);

  useEffect(() => {
    setMounted(true);
    checkAuth();
  }, [checkAuth]);

  useEffect(() => {
    if (mounted && !isLoading) {
      if (!isAuthenticated) {
        router.push('/auth/login');
      } else if (user?.role !== 'ADMIN' && user?.role !== 'SUPER_ADMIN') {
        router.push('/chat');
      }
    }
  }, [mounted, isLoading, isAuthenticated, user, router]);

  const loadLatestVersion = async () => {
    try {
      setLoadingVersion(true);
      const response = await api.getAppVersion();
      setLatestVersion(response);
    } catch (error: any) {
      if (error.response?.status === 404) {
        setLatestVersion(null);
      } else {
        console.error('Failed to load latest version:', error);
        setLatestVersion(null);
      }
    } finally {
      setLoadingVersion(false);
    }
  };

  const loadAllUpdates = async () => {
    try {
      setLoadingUpdates(true);
      const response = await api.getAppUpdates(1, 100);
      setAllUpdates(response.data || []);
    } catch (error) {
      console.error('Failed to load updates:', error);
    } finally {
      setLoadingUpdates(false);
    }
  };

  useEffect(() => {
    if (isAuthenticated && (user?.role === 'ADMIN' || user?.role === 'SUPER_ADMIN')) {
      loadLatestVersion();
      loadAllUpdates();
    }
  }, [isAuthenticated, user]);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (!file.name.toLowerCase().endsWith('.apk')) {
        toast.error('Please select an APK file');
        return;
      }
      setApkFile(file);
    }
  };

  const handleEditFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (!file.name.toLowerCase().endsWith('.apk')) {
        toast.error('Please select an APK file');
        return;
      }
      setEditApkFile(file);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!apkFile) {
      toast.error('Please select an APK file');
      return;
    }

    if (!versionCode || !versionName) {
      toast.error('Please fill in all required fields');
      return;
    }

    const parsedVersionCode = parseInt(versionCode, 10);
    if (isNaN(parsedVersionCode) || parsedVersionCode <= 0) {
      toast.error('Version code must be a positive integer');
      return;
    }

    try {
      setLoading(true);
      await api.uploadAppUpdate(
        apkFile,
        parsedVersionCode,
        versionName,
        releaseNotes || undefined,
        isForceUpdate
      );

      toast.success('App update uploaded successfully!');
      
      // Reset form
      setApkFile(null);
      setVersionCode('');
      setVersionName('');
      setReleaseNotes('');
      setIsForceUpdate(false);
      
      // Reload data
      await loadLatestVersion();
      await loadAllUpdates();
    } catch (error: any) {
      const errorMessage = error.response?.data?.error || error.message || 'Failed to upload app update';
      if (error.response?.status === 401) {
        toast.error('Authentication failed. Please log in again.');
        setTimeout(() => {
          router.push('/auth/login');
        }, 2000);
      } else {
        toast.error(errorMessage);
      }
      console.error('Upload error:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (update: AppUpdate) => {
    setEditingUpdate(update);
    setEditVersionCode(update.versionCode.toString());
    setEditVersionName(update.versionName);
    setEditReleaseNotes(update.releaseNotes || '');
    setEditIsForceUpdate(update.isForceUpdate);
    setEditApkFile(null);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUpdate) return;

    if (!editVersionCode || !editVersionName) {
      toast.error('Please fill in all required fields');
      return;
    }

    const parsedVersionCode = parseInt(editVersionCode, 10);
    if (isNaN(parsedVersionCode) || parsedVersionCode <= 0) {
      toast.error('Version code must be a positive integer');
      return;
    }

    try {
      setSavingEdit(true);
      await api.updateAppUpdate(
        editingUpdate._id,
        parsedVersionCode,
        editVersionName,
        editReleaseNotes || undefined,
        editIsForceUpdate,
        editApkFile || undefined
      );

      toast.success('App update updated successfully!');
      setEditingUpdate(null);
      await loadLatestVersion();
      await loadAllUpdates();
    } catch (error: any) {
      const errorMessage = error.response?.data?.error || error.message || 'Failed to update app update';
      toast.error(errorMessage);
      console.error('Update error:', error);
    } finally {
      setSavingEdit(false);
    }
  };

  const handleCancelEdit = () => {
    setEditingUpdate(null);
    setEditVersionCode('');
    setEditVersionName('');
    setEditReleaseNotes('');
    setEditIsForceUpdate(false);
    setEditApkFile(null);
  };

  if (!mounted || isLoading || !isAuthenticated || (user?.role !== 'ADMIN' && user?.role !== 'SUPER_ADMIN')) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-10 h-10 rounded-xl bg-indigo-500/20 flex items-center justify-center">
          <div className="w-5 h-5 border-2 border-indigo-500/30 border-t-indigo-500 rounded-full animate-spin" />
        </div>
      </div>
    );
  }

  const content = (
    <div className="p-8">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-zinc-100 mb-2">App Update Manager</h1>
        <p className="text-zinc-500">Upload and manage Android app updates</p>
      </div>

      {/* Current Latest Version Info */}
      <div className="mb-8 surface rounded-2xl p-6 border border-zinc-800/50">
        <div className="flex items-center gap-3 mb-4">
          <Package className="w-5 h-5 text-indigo-400" />
          <h2 className="text-lg font-semibold text-zinc-100">Current Latest Version</h2>
        </div>
        {loadingVersion ? (
          <div className="flex items-center gap-2 text-zinc-500">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Loading...</span>
          </div>
        ) : latestVersion ? (
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <span className="text-zinc-400">Version:</span>
              <span className="text-zinc-100 font-medium">
                {latestVersion.latestVersionName} ({latestVersion.latestVersionCode})
              </span>
            </div>
            {latestVersion.isForceUpdate && (
              <div className="flex items-center gap-2 text-amber-400">
                <AlertCircle className="w-4 h-4" />
                <span className="text-sm">Force Update Required</span>
              </div>
            )}
            {latestVersion.releaseNotes && (
              <div className="mt-3">
                <span className="text-zinc-400 text-sm">Release Notes:</span>
                <p className="text-zinc-300 text-sm mt-1 whitespace-pre-wrap">
                  {latestVersion.releaseNotes}
                </p>
              </div>
            )}
          </div>
        ) : (
          <p className="text-zinc-500">No app updates published yet</p>
        )}
      </div>

      {/* All Versions List */}
      <div className="mb-8 surface rounded-2xl p-6 border border-zinc-800/50">
        <h2 className="text-lg font-semibold text-zinc-100 mb-4">All Versions</h2>
        {loadingUpdates ? (
          <div className="flex items-center justify-center gap-2 text-zinc-500 py-8">
            <Loader2 className="w-5 h-5 animate-spin" />
            <span>Loading versions...</span>
          </div>
        ) : allUpdates.length === 0 ? (
          <p className="text-zinc-500 text-center py-8">No versions found</p>
        ) : (
          <div className="space-y-3">
            {allUpdates.map((update) => (
              <div
                key={update._id}
                className="flex items-center justify-between p-4 bg-zinc-900/50 rounded-xl border border-zinc-700/50 hover:border-zinc-600 transition-colors"
              >
                <div className="flex-1">
                  <div className="flex items-center gap-3">
                    <span className="text-zinc-100 font-medium">
                      {update.versionName} ({update.versionCode})
                    </span>
                    {update.isForceUpdate && (
                      <span className="px-2 py-1 text-xs bg-amber-500/20 text-amber-400 rounded-full">
                        Force Update
                      </span>
                    )}
                    {latestVersion && update.versionCode === latestVersion.latestVersionCode && (
                      <span className="px-2 py-1 text-xs bg-green-500/20 text-green-400 rounded-full">
                        Latest
                      </span>
                    )}
                  </div>
                  {update.releaseNotes && (
                    <p className="text-zinc-400 text-sm mt-1 line-clamp-1">
                      {update.releaseNotes}
                    </p>
                  )}
                  <p className="text-zinc-500 text-xs mt-1">
                    {new Date(update.createdAt).toLocaleDateString()}
                  </p>
                </div>
                <button
                  onClick={() => handleEdit(update)}
                  className="px-4 py-2 bg-indigo-500/20 text-indigo-400 hover:bg-indigo-500/30 rounded-xl transition-colors flex items-center gap-2"
                >
                  <Edit2 className="w-4 h-4" />
                  <span>Edit</span>
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Upload Form */}
      <div className="surface rounded-2xl p-6 border border-zinc-800/50">
        <h2 className="text-lg font-semibold text-zinc-100 mb-6">Upload New Update</h2>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* APK File Upload */}
          <div>
            <label className="block text-sm font-medium text-zinc-300 mb-2">
              APK File <span className="text-red-400">*</span>
            </label>
            <div className="relative">
              <input
                type="file"
                accept=".apk"
                onChange={handleFileSelect}
                className="hidden"
                id="apk-upload"
              />
              <label
                htmlFor="apk-upload"
                className="flex items-center justify-center gap-3 p-6 border-2 border-dashed border-zinc-700 rounded-xl cursor-pointer hover:border-indigo-500/50 transition-colors"
              >
                <Upload className="w-5 h-5 text-zinc-400" />
                <span className="text-zinc-400">
                  {apkFile ? apkFile.name : 'Click to select APK file'}
                </span>
              </label>
            </div>
            {apkFile && (
              <div className="mt-2 flex items-center gap-2 text-sm text-zinc-500">
                <span>{(apkFile.size / (1024 * 1024)).toFixed(2)} MB</span>
                <button
                  type="button"
                  onClick={() => setApkFile(null)}
                  className="text-red-400 hover:text-red-300"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>

          {/* Version Code */}
          <div>
            <label className="block text-sm font-medium text-zinc-300 mb-2">
              Version Code <span className="text-red-400">*</span>
            </label>
            <input
              type="number"
              value={versionCode}
              onChange={(e) => setVersionCode(e.target.value)}
              placeholder="e.g., 3"
              required
              min="1"
              className="w-full px-4 py-3 bg-zinc-900 border border-zinc-700 rounded-xl text-zinc-100 placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500/50"
            />
            <p className="mt-1 text-xs text-zinc-500">
              Must be greater than current latest version ({latestVersion?.latestVersionCode || 0})
            </p>
          </div>

          {/* Version Name */}
          <div>
            <label className="block text-sm font-medium text-zinc-300 mb-2">
              Version Name <span className="text-red-400">*</span>
            </label>
            <input
              type="text"
              value={versionName}
              onChange={(e) => setVersionName(e.target.value)}
              placeholder="e.g., 1.0.3"
              required
              className="w-full px-4 py-3 bg-zinc-900 border border-zinc-700 rounded-xl text-zinc-100 placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500/50"
            />
          </div>

          {/* Release Notes */}
          <div>
            <label className="block text-sm font-medium text-zinc-300 mb-2">
              Release Notes
            </label>
            <textarea
              value={releaseNotes}
              onChange={(e) => setReleaseNotes(e.target.value)}
              placeholder="• Fixes&#10;• Improvements"
              rows={5}
              className="w-full px-4 py-3 bg-zinc-900 border border-zinc-700 rounded-xl text-zinc-100 placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500/50 resize-none"
            />
          </div>

          {/* Force Update Toggle */}
          <div className="flex items-center justify-between p-4 bg-zinc-900/50 rounded-xl border border-zinc-700/50">
            <div>
              <label className="block text-sm font-medium text-zinc-300 mb-1">
                Force Update
              </label>
              <p className="text-xs text-zinc-500">
                Users will be required to update before using the app
              </p>
            </div>
            <button
              type="button"
              onClick={() => setIsForceUpdate(!isForceUpdate)}
              className="flex items-center gap-2"
            >
              {isForceUpdate ? (
                <ToggleRight className="w-10 h-10 text-indigo-400" />
              ) : (
                <ToggleLeft className="w-10 h-10 text-zinc-600" />
              )}
            </button>
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            disabled={loading || !apkFile || !versionCode || !versionName}
            className="w-full px-6 py-3 bg-indigo-500 hover:bg-indigo-600 disabled:bg-zinc-800 disabled:text-zinc-500 disabled:cursor-not-allowed text-white font-medium rounded-xl transition-colors flex items-center justify-center gap-2"
          >
            {loading ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                <span>Uploading...</span>
              </>
            ) : (
              <>
                <Upload className="w-5 h-5" />
                <span>Publish Update</span>
              </>
            )}
          </button>
        </form>
      </div>

      {/* Edit Modal */}
      {editingUpdate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="surface rounded-2xl p-6 border border-zinc-800/50 w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-semibold text-zinc-100">Edit Version</h2>
              <button
                onClick={handleCancelEdit}
                className="p-2 hover:bg-zinc-800 rounded-xl text-zinc-400 hover:text-zinc-200 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-6">
              {/* APK File Upload (Optional) */}
              <div>
                <label className="block text-sm font-medium text-zinc-300 mb-2">
                  APK File (Optional - leave empty to keep existing)
                </label>
                <div className="relative">
                  <input
                    type="file"
                    accept=".apk"
                    onChange={handleEditFileSelect}
                    className="hidden"
                    id="edit-apk-upload"
                  />
                  <label
                    htmlFor="edit-apk-upload"
                    className="flex items-center justify-center gap-3 p-6 border-2 border-dashed border-zinc-700 rounded-xl cursor-pointer hover:border-indigo-500/50 transition-colors"
                  >
                    <Upload className="w-5 h-5 text-zinc-400" />
                    <span className="text-zinc-400">
                      {editApkFile ? editApkFile.name : 'Click to select new APK file (optional)'}
                    </span>
                  </label>
                </div>
                {editApkFile && (
                  <div className="mt-2 flex items-center gap-2 text-sm text-zinc-500">
                    <span>{(editApkFile.size / (1024 * 1024)).toFixed(2)} MB</span>
                    <button
                      type="button"
                      onClick={() => setEditApkFile(null)}
                      className="text-red-400 hover:text-red-300"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>

              {/* Version Code */}
              <div>
                <label className="block text-sm font-medium text-zinc-300 mb-2">
                  Version Code <span className="text-red-400">*</span>
                </label>
                <input
                  type="number"
                  value={editVersionCode}
                  onChange={(e) => setEditVersionCode(e.target.value)}
                  required
                  min="1"
                  className="w-full px-4 py-3 bg-zinc-900 border border-zinc-700 rounded-xl text-zinc-100 placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500/50"
                />
                <p className="mt-1 text-xs text-zinc-500">
                  Can be same as current version or changed to any unique value
                </p>
              </div>

              {/* Version Name */}
              <div>
                <label className="block text-sm font-medium text-zinc-300 mb-2">
                  Version Name <span className="text-red-400">*</span>
                </label>
                <input
                  type="text"
                  value={editVersionName}
                  onChange={(e) => setEditVersionName(e.target.value)}
                  required
                  className="w-full px-4 py-3 bg-zinc-900 border border-zinc-700 rounded-xl text-zinc-100 placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500/50"
                />
              </div>

              {/* Release Notes */}
              <div>
                <label className="block text-sm font-medium text-zinc-300 mb-2">
                  Release Notes
                </label>
                <textarea
                  value={editReleaseNotes}
                  onChange={(e) => setEditReleaseNotes(e.target.value)}
                  rows={5}
                  className="w-full px-4 py-3 bg-zinc-900 border border-zinc-700 rounded-xl text-zinc-100 placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500/50 resize-none"
                />
              </div>

              {/* Force Update Toggle */}
              <div className="flex items-center justify-between p-4 bg-zinc-900/50 rounded-xl border border-zinc-700/50">
                <div>
                  <label className="block text-sm font-medium text-zinc-300 mb-1">
                    Force Update
                  </label>
                  <p className="text-xs text-zinc-500">
                    Users will be required to update before using the app
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setEditIsForceUpdate(!editIsForceUpdate)}
                  className="flex items-center gap-2"
                >
                  {editIsForceUpdate ? (
                    <ToggleRight className="w-10 h-10 text-indigo-400" />
                  ) : (
                    <ToggleLeft className="w-10 h-10 text-zinc-600" />
                  )}
                </button>
              </div>

              {/* Action Buttons */}
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={handleCancelEdit}
                  className="flex-1 px-6 py-3 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-medium rounded-xl transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEdit || !editVersionCode || !editVersionName}
                  className="flex-1 px-6 py-3 bg-indigo-500 hover:bg-indigo-600 disabled:bg-zinc-800 disabled:text-zinc-500 disabled:cursor-not-allowed text-white font-medium rounded-xl transition-colors flex items-center justify-center gap-2"
                >
                  {savingEdit ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" />
                      <span>Saving...</span>
                    </>
                  ) : (
                    <>
                      <Edit2 className="w-5 h-5" />
                      <span>Save Changes</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );

  if (user?.role === 'SUPER_ADMIN') {
    return <SuperAdminLayout>{content}</SuperAdminLayout>;
  }

  return <AdminLayout>{content}</AdminLayout>;
}
