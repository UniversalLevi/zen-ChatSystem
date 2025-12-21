'use client';

import { useState, useRef, useEffect } from 'react';
import { useChatStore } from '@/stores/chatStore';
import { useAuthStore } from '@/stores/authStore';
import { socketClient } from '@/lib/socket';
import { Send, Lock, VolumeX, Clock, Ban, X, Reply, Paperclip, Mic, Loader2, Image, Video, FileAudio } from 'lucide-react';
import { clsx } from 'clsx';
import { Message, Attachment } from '@/types';
import { api } from '@/lib/api';
import { toast } from '@/stores/toastStore';
import { getAttachmentUrl } from '@/lib/utils';

interface MessageInputProps {
  roomId: string;
  isLocked: boolean;
  lockReason?: string;
  isRestricted?: boolean;
  restrictionType?: string;
  replyToMessage?: Message | null;
  onCancelReply?: () => void;
  onInsertText?: (text: string) => void;
  insertTextRef?: React.MutableRefObject<((text: string) => void) | null>;
}

export function MessageInput({ roomId, isLocked, lockReason, isRestricted: propRestricted, restrictionType, replyToMessage, onCancelReply, insertTextRef }: MessageInputProps) {
  const { sendMessage } = useChatStore();
  const { user } = useAuthStore();
  const [content, setContent] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [uploading, setUploading] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const typingTimeoutRef = useRef<NodeJS.Timeout>();

  // Expose insertText function via ref
  useEffect(() => {
    if (insertTextRef) {
      insertTextRef.current = (text: string) => {
        if (textareaRef.current) {
          const textarea = textareaRef.current;
          const start = textarea.selectionStart || 0;
          const end = textarea.selectionEnd || 0;
          // Read current content from textarea to avoid stale closure issues
          const currentContent = textarea.value;
          const newContent = currentContent.slice(0, start) + text + currentContent.slice(end);
          setContent(newContent);
          // Focus and set cursor position after inserted text
          setTimeout(() => {
            if (textareaRef.current) {
              textareaRef.current.focus();
              const newPosition = start + text.length;
              textareaRef.current.setSelectionRange(newPosition, newPosition);
            }
          }, 0);
        }
      };
    }
  }, [insertTextRef]);

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 150)}px`;
    }
  }, [content]);

  // Auto-focus input when room changes or component mounts
  useEffect(() => {
    if (textareaRef.current && !isLocked && !propRestricted) {
      // Small delay to ensure the component is fully rendered
      const timer = setTimeout(() => {
        textareaRef.current?.focus();
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [roomId, isLocked, propRestricted]);

  // Focus input when reply is set
  useEffect(() => {
    if (replyToMessage && textareaRef.current) {
      textareaRef.current.focus();
    }
  }, [replyToMessage]);

  const handleTyping = () => {
    if (!isTyping) {
      setIsTyping(true);
      socketClient.startTyping(roomId);
    }

    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }

    typingTimeoutRef.current = setTimeout(() => {
      setIsTyping(false);
      socketClient.stopTyping(roomId);
    }, 2000);
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setUploading(true);
    try {
      const newAttachments: Attachment[] = [];
      
      for (const file of Array.from(files)) {
        // Check file type - allow images, videos, and audio (for voice notes)
        if (!file.type.startsWith('image/') && !file.type.startsWith('video/') && !file.type.startsWith('audio/')) {
          toast.error('Invalid file type', `${file.name} is not an image, video, or audio file`);
          continue;
        }
        
        // Check file size - 100MB limit
        if (file.size > 100 * 1024 * 1024) {
          toast.error('File too large', `${file.name} exceeds 100MB limit`);
          continue;
        }

        const response = await api.uploadFile(file);
        if (response.data) {
          newAttachments.push({
            uploadId: response.data._id,
            type: response.data.type,
            url: response.data.url,
            filename: response.data.filename,
            size: response.data.size,
          });
        }
      }

      setAttachments((prev) => [...prev, ...newAttachments]);
    } catch (error) {
      toast.error('Upload failed', error instanceof Error ? error.message : 'Could not upload file');
    } finally {
      setUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const removeAttachment = (index: number) => {
    setAttachments((prev) => prev.filter((_, i) => i !== index));
  };

  const startVoiceRecording = async () => {
    try {
      // Stop any existing recording first
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream, {
        mimeType: MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : 'audio/mp4'
      });
      
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onerror = (event) => {
        console.error('MediaRecorder error:', event);
        toast.error('Recording error', 'An error occurred while recording');
        setIsRecording(false);
        stream.getTracks().forEach((track) => track.stop());
      };

      mediaRecorder.onstop = async () => {
        try {
          if (audioChunksRef.current.length === 0) {
            stream.getTracks().forEach((track) => track.stop());
            return;
          }

          const audioBlob = new Blob(audioChunksRef.current, { 
            type: mediaRecorder.mimeType || 'audio/webm' 
          });
          
          // Only upload if blob has content
          if (audioBlob.size > 0) {
            const audioFile = new File([audioBlob], `voice-note-${Date.now()}.webm`, { 
              type: audioBlob.type 
            });
            
            setUploading(true);
            try {
              const response = await api.uploadFile(audioFile);
              if (response.data) {
                setAttachments((prev) => [...prev, {
                  uploadId: response.data._id,
                  type: 'voice' as const,
                  url: response.data.url,
                  filename: 'Voice Note',
                  size: response.data.size,
                }]);
                toast.success('Voice note recorded', 'Voice note added successfully');
              }
            } catch (error) {
              toast.error('Upload failed', 'Could not upload voice note');
            } finally {
              setUploading(false);
            }
          }
        } finally {
          // Always stop the stream tracks
          stream.getTracks().forEach((track) => track.stop());
          setIsRecording(false);
        }
      };

      mediaRecorder.start(1000); // Collect data every second
      setIsRecording(true);
    } catch (error) {
      console.error('Recording failed:', error);
      toast.error('Recording failed', 'Could not access microphone. Please check permissions.');
      setIsRecording(false);
    }
  };

  const stopVoiceRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      if (mediaRecorderRef.current.state === 'recording') {
        mediaRecorderRef.current.stop();
      }
    }
  };

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
      // Clean up any active streams
      if (mediaRecorderRef.current) {
        const stream = (mediaRecorderRef.current as any).stream;
        if (stream) {
          stream.getTracks().forEach((track: MediaStreamTrack) => track.stop());
        }
      }
    };
  }, []);

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    
    const trimmedContent = content.trim();
    if ((!trimmedContent && attachments.length === 0) || isLocked || isRestricted) return;

    // Send message with attachments
    if (replyToMessage) {
      socketClient.sendMessage(roomId, trimmedContent, replyToMessage._id, attachments);
    } else {
      // Update sendMessage to support attachments
      const { currentRoom } = useChatStore.getState();
      if (currentRoom) {
        socketClient.sendMessage(currentRoom._id, trimmedContent, undefined, attachments);
      }
    }
    
    setContent('');
    setAttachments([]);
    setIsTyping(false);
    onCancelReply?.();
    
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }
    socketClient.stopTyping(roomId);

    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    } else if (e.key === 'Escape' && replyToMessage) {
      onCancelReply?.();
    }
  };

  // Check if user is restricted - use prop or compute from user
  const isRestricted = propRestricted ?? user?.status !== 'active';
  const restrictionInfo = getRestrictionInfo(user?.status, user?.statusExpiresAt, user?.statusReason);

  // Show room lock message
  if (isLocked) {
    return (
      <div className="p-4 sm:p-5 border-t border-zinc-800/50">
        <div className="flex items-center justify-center gap-3 py-4 surface rounded-2xl">
          <Lock className="w-5 h-5 text-amber-500" />
          <span className="text-sm font-medium text-amber-500">
            This conversation is locked{lockReason ? `: ${lockReason}` : ''}
          </span>
        </div>
      </div>
    );
  }

  // Show user restriction message
  if (isRestricted && restrictionInfo) {
    return (
      <div className="p-4 sm:p-5 border-t border-zinc-800/50">
        <div className={clsx(
          'rounded-2xl p-4',
          restrictionInfo.color === 'red' 
            ? 'bg-red-500/10 border border-red-500/20'
            : 'bg-amber-500/10 border border-amber-500/20'
        )}>
          <div className="flex items-start gap-3">
            <div className={clsx(
              'w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0',
              restrictionInfo.color === 'red' 
                ? 'bg-red-500/20 text-red-400'
                : 'bg-amber-500/20 text-amber-400'
            )}>
              {restrictionInfo.icon}
            </div>
            <div className="flex-1">
              <h4 className={clsx(
                'font-semibold mb-1',
                restrictionInfo.color === 'red' ? 'text-red-400' : 'text-amber-400'
              )}>
                {restrictionInfo.title}
              </h4>
              <p className={clsx(
                'text-sm',
                restrictionInfo.color === 'red' ? 'text-red-400/80' : 'text-amber-400/80'
              )}>
                {restrictionInfo.message}
              </p>
              {restrictionInfo.expiresAt && (
                <p className="text-xs text-zinc-500 mt-2">
                  Expires: {new Date(restrictionInfo.expiresAt).toLocaleString()}
                </p>
              )}
              {restrictionInfo.reason && (
                <p className="text-xs text-zinc-500 mt-1">
                  Reason: {restrictionInfo.reason}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-5 border-t border-zinc-800/50">
      {/* Reply Preview */}
      {replyToMessage && (
        <div className="mb-3 flex items-center gap-2 px-3 py-2 surface rounded-xl border-l-2 border-copper-500">
          <Reply className="w-4 h-4 text-copper-500 flex-shrink-0" />
          <div className="flex-1 min-w-0">
            <span className="text-xs text-copper-500 font-medium">
              Replying to {replyToMessage.senderId?.displayName || 'Unknown'}
            </span>
            <p className="text-xs text-zinc-400 truncate">
              {replyToMessage.content}
            </p>
          </div>
          <button
            type="button"
            onClick={onCancelReply}
            className="p-1 rounded hover:bg-zinc-700/50 text-zinc-500 flex-shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Attachment Preview */}
      {attachments.length > 0 && (
        <div className="mb-3 flex flex-wrap gap-2">
          {attachments.map((attachment, index) => (
            <div key={index} className="relative group">
              {attachment.type === 'image' ? (
                <div className="relative w-20 h-20 rounded-lg overflow-hidden border border-zinc-700">
                  <img src={getAttachmentUrl(attachment.url)} alt={attachment.filename} className="w-full h-full object-cover" />
                  <button
                    type="button"
                    onClick={() => removeAttachment(index)}
                    className="absolute top-1 right-1 p-1 bg-red-500/80 hover:bg-red-500 rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
                  >
                    <X className="w-3 h-3 text-white" />
                  </button>
                </div>
              ) : attachment.type === 'video' ? (
                <div className="relative w-20 h-20 rounded-lg overflow-hidden border border-zinc-700 bg-zinc-800 flex items-center justify-center">
                  <Video className="w-8 h-8 text-zinc-400" />
                  <button
                    type="button"
                    onClick={() => removeAttachment(index)}
                    className="absolute top-1 right-1 p-1 bg-red-500/80 hover:bg-red-500 rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
                  >
                    <X className="w-3 h-3 text-white" />
                  </button>
                </div>
              ) : (
                <div className="relative px-3 py-2 rounded-lg border border-zinc-700 bg-zinc-800 flex items-center gap-2">
                  <FileAudio className="w-4 h-4 text-zinc-400" />
                  <span className="text-xs text-zinc-300">{attachment.filename}</span>
                  <button
                    type="button"
                    onClick={() => removeAttachment(index)}
                    className="p-0.5 hover:bg-red-500/20 rounded opacity-0 group-hover:opacity-100 transition-opacity"
                  >
                    <X className="w-3 h-3 text-zinc-400" />
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <form onSubmit={handleSubmit} className="flex items-end gap-3">
        {/* Attachment buttons */}
        <div className="flex gap-2">
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="image/*,video/*"
            onChange={handleFileSelect}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading || isRecording}
            className="p-3 rounded-xl surface text-zinc-400 hover:text-zinc-300 transition-colors disabled:opacity-50"
            title="Attach file"
          >
            {uploading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Paperclip className="w-5 h-5" />}
          </button>
          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              if (!isRecording) {
                startVoiceRecording();
              }
            }}
            onMouseUp={(e) => {
              e.preventDefault();
              if (isRecording) {
                stopVoiceRecording();
              }
            }}
            onMouseLeave={(e) => {
              // Stop recording if mouse leaves button while recording
              if (isRecording) {
                stopVoiceRecording();
              }
            }}
            onTouchStart={(e) => {
              e.preventDefault();
              if (!isRecording) {
                startVoiceRecording();
              }
            }}
            onTouchEnd={(e) => {
              e.preventDefault();
              if (isRecording) {
                stopVoiceRecording();
              }
            }}
            disabled={uploading}
            className={clsx(
              'p-3 rounded-xl transition-colors select-none',
              isRecording
                ? 'bg-red-500/20 text-red-400 animate-pulse'
                : 'surface text-zinc-400 hover:text-zinc-300'
            )}
            title={isRecording ? "Recording... Release to stop" : "Hold to record voice note"}
          >
            <Mic className="w-5 h-5" />
          </button>
        </div>

        {/* Input */}
        <div className="flex-1 relative">
          <textarea
            ref={textareaRef}
            value={content}
            onChange={(e) => {
              setContent(e.target.value);
              handleTyping();
            }}
            onKeyDown={handleKeyDown}
            placeholder={replyToMessage ? "Type your reply..." : "Type your message..."}
            rows={1}
            className={clsx(
              'w-full px-4 sm:px-5 py-3 sm:py-3.5 rounded-2xl resize-none',
              'surface text-zinc-100 placeholder-zinc-600',
              'focus:outline-none focus:ring-2 focus:ring-copper-500/30',
              'transition-all text-sm sm:text-base'
            )}
            style={{ minHeight: '48px', maxHeight: '150px' }}
          />
        </div>

        {/* Send button */}
        <button
          type="submit"
          disabled={(!content.trim() && attachments.length === 0) || uploading}
          className={clsx(
            'p-3 sm:p-3.5 rounded-xl transition-all',
            (content.trim() || attachments.length > 0) && !uploading
              ? 'bg-gradient-to-r from-copper-500 to-copper-600 text-charcoal-950 shadow-lg shadow-copper-500/20'
              : 'surface text-zinc-600 cursor-not-allowed'
          )}
        >
          {uploading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}
        </button>
      </form>
    </div>
  );
}

interface RestrictionInfo {
  title: string;
  message: string;
  icon: React.ReactNode;
  color: 'red' | 'amber';
  expiresAt?: string;
  reason?: string;
}

function getRestrictionInfo(
  status?: string, 
  expiresAt?: string, 
  reason?: string
): RestrictionInfo | null {
  switch (status) {
    case 'muted':
      return {
        title: 'You are muted',
        message: 'You cannot send messages. Please contact an administrator if you believe this is an error.',
        icon: <VolumeX className="w-5 h-5" />,
        color: 'amber',
        reason,
      };
    case 'timed_out':
      return {
        title: 'You are timed out',
        message: 'You have been temporarily restricted from sending messages.',
        icon: <Clock className="w-5 h-5" />,
        color: 'amber',
        expiresAt,
        reason,
      };
    case 'banned':
      return {
        title: 'You are banned',
        message: 'Your account has been suspended. You cannot send messages.',
        icon: <Ban className="w-5 h-5" />,
        color: 'red',
        reason,
      };
    default:
      return null;
  }
}
