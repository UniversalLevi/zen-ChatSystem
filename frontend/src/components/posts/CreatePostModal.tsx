'use client';

import { useState, useRef } from 'react';
import { X, Upload, Image as ImageIcon, Video, Loader2 } from 'lucide-react';
import { clsx } from 'clsx';
import { api } from '@/lib/api';
import { toast } from '@/stores/toastStore';

interface CreatePostModalProps {
  isOpen: boolean;
  onClose: () => void;
  onPostCreated?: () => void;
}

const MAX_IMAGES = 5;
const MAX_IMAGE_SIZE = 10 * 1024 * 1024; // 10MB
const MAX_VIDEO_SIZE = 100 * 1024 * 1024; // 100MB

export function CreatePostModal({ isOpen, onClose, onPostCreated }: CreatePostModalProps) {
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [caption, setCaption] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    // Validate file count
    if (selectedFiles.length + files.length > MAX_IMAGES) {
      toast.error('Too many files', `Maximum ${MAX_IMAGES} files allowed`);
      return;
    }

    // Validate each file
    const validFiles: File[] = [];
    const validPreviews: string[] = [];

    files.forEach((file) => {
      // Check file type
      const isImage = file.type.startsWith('image/');
      const isVideo = file.type.startsWith('video/');

      if (!isImage && !isVideo) {
        toast.error('Invalid file type', `${file.name} is not an image or video`);
        return;
      }

      // Check file size
      if (isImage && file.size > MAX_IMAGE_SIZE) {
        toast.error('File too large', `${file.name} exceeds 10MB limit`);
        return;
      }

      if (isVideo && file.size > MAX_VIDEO_SIZE) {
        toast.error('File too large', `${file.name} exceeds 100MB limit`);
        return;
      }

      validFiles.push(file);

      // Create preview
      if (isImage) {
        const reader = new FileReader();
        reader.onloadend = () => {
          validPreviews.push(reader.result as string);
          setPreviews((prev) => [...prev, ...validPreviews]);
        };
        reader.readAsDataURL(file);
      } else {
        validPreviews.push(URL.createObjectURL(file));
      }
    });

    setSelectedFiles((prev) => [...prev, ...validFiles]);
  };

  const removeFile = (index: number) => {
    setSelectedFiles((prev) => prev.filter((_, i) => i !== index));
    setPreviews((prev) => {
      const url = prev[index];
      if (url.startsWith('blob:')) {
        URL.revokeObjectURL(url);
      }
      return prev.filter((_, i) => i !== index);
    });
  };

  const handleSubmit = async () => {
    if (selectedFiles.length === 0) {
      toast.error('No media', 'Please select at least one image or video');
      return;
    }

    setIsUploading(true);
    try {
      await api.createPost(selectedFiles, caption);
      toast.success('Posted', 'Your post has been created');
      
      // Reset form
      setSelectedFiles([]);
      setPreviews([]);
      setCaption('');
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }

      onPostCreated?.();
      onClose();
    } catch (error) {
      toast.error('Failed', error instanceof Error ? error.message : 'Could not create post');
    } finally {
      setIsUploading(false);
    }
  };

  const handleClose = () => {
    if (isUploading) return;
    
    // Clean up preview URLs
    previews.forEach((url) => {
      if (url.startsWith('blob:')) {
        URL.revokeObjectURL(url);
      }
    });

    setSelectedFiles([]);
    setPreviews([]);
    setCaption('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="surface rounded-xl w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-white/10">
          <h2 className="text-xl font-semibold text-white">Create Post</h2>
          <button
            onClick={handleClose}
            disabled={isUploading}
            className="p-2 rounded-lg hover:bg-white/5 text-zinc-400 hover:text-white transition-colors disabled:opacity-50"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4">
          {/* File Input */}
          {selectedFiles.length === 0 ? (
            <div
              onClick={() => fileInputRef.current?.click()}
              className="border-2 border-dashed border-zinc-700 rounded-xl p-12 text-center cursor-pointer hover:border-copper-500/50 transition-colors"
            >
              <Upload className="w-12 h-12 text-zinc-500 mx-auto mb-4" />
              <p className="text-zinc-400 mb-2">Click to upload images or videos</p>
              <p className="text-sm text-zinc-500">
                Up to {MAX_IMAGES} files, max 10MB per image, 100MB per video
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Preview Grid */}
              <div className={clsx(
                'grid gap-4',
                selectedFiles.length === 1 ? 'grid-cols-1' : 'grid-cols-2'
              )}>
                {selectedFiles.map((file, index) => (
                  <div key={index} className="relative group">
                    {file.type.startsWith('image/') ? (
                      <img
                        src={previews[index] || URL.createObjectURL(file)}
                        alt={file.name}
                        className="w-full h-64 object-cover rounded-lg"
                      />
                    ) : (
                      <div className="w-full h-64 bg-charcoal-800 rounded-lg flex items-center justify-center relative">
                        <video
                          src={previews[index] || URL.createObjectURL(file)}
                          className="w-full h-full object-contain rounded-lg"
                        />
                        <div className="absolute inset-0 flex items-center justify-center">
                          <Video className="w-16 h-16 text-zinc-400" />
                        </div>
                      </div>
                    )}
                    <button
                      onClick={() => removeFile(index)}
                      className="absolute top-2 right-2 w-8 h-8 rounded-full bg-black/70 hover:bg-black/90 flex items-center justify-center text-white opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>

              {/* Add More Button */}
              {selectedFiles.length < MAX_IMAGES && (
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full py-3 border border-dashed border-zinc-700 rounded-lg text-zinc-400 hover:border-copper-500/50 hover:text-copper-500 transition-colors flex items-center justify-center gap-2"
                >
                  <Upload className="w-5 h-5" />
                  Add More ({selectedFiles.length}/{MAX_IMAGES})
                </button>
              )}
            </div>
          )}

          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="image/*,video/*"
            onChange={handleFileSelect}
            className="hidden"
          />

          {/* Caption */}
          <div className="mt-4">
            <textarea
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="Write a caption..."
              className="w-full min-h-[100px] px-4 py-3 bg-charcoal-800 border border-white/10 rounded-lg text-white placeholder-zinc-500 focus:outline-none focus:border-copper-500/50 resize-none"
              maxLength={2000}
            />
            <div className="text-right text-sm text-zinc-500 mt-1">
              {caption.length}/2000
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-white/10 flex items-center justify-end gap-3">
          <button
            onClick={handleClose}
            disabled={isUploading}
            className="px-4 py-2 rounded-lg bg-white/5 hover:bg-white/10 text-white transition-colors disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={isUploading || selectedFiles.length === 0}
            className="px-6 py-2 rounded-lg bg-copper-500 hover:bg-copper-600 text-charcoal-950 font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
          >
            {isUploading && <Loader2 className="w-4 h-4 animate-spin" />}
            Post
          </button>
        </div>
      </div>
    </div>
  );
}

