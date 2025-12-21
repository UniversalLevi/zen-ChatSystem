'use client';

import { useState, useEffect, useRef } from 'react';
import { PostMedia } from '@/types';
import { ChevronLeft, ChevronRight, Play, Volume2, VolumeX } from 'lucide-react';
import { clsx } from 'clsx';
import { getAttachmentUrl } from '@/lib/utils';

interface MediaViewerProps {
  media: PostMedia[];
  className?: string;
}

export function MediaViewer({ media, className }: MediaViewerProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(true); // Start muted by default
  const videoRefs = useRef<Map<number, HTMLVideoElement>>(new Map());
  const containerRef = useRef<HTMLDivElement>(null);

  const currentMedia = media[currentIndex];
  const hasMultiple = media.length > 1;

  // Intersection Observer for video autoplay
  useEffect(() => {
    if (currentMedia?.type !== 'video') return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          const video = videoRefs.current.get(currentIndex);
          if (!video) return;

          if (entry.isIntersecting) {
            // Autoplay when visible
            video.play().catch(() => {
              // Autoplay failed, user interaction required
            });
            setIsPlaying(true);
          } else {
            // Pause when not visible
            video.pause();
            setIsPlaying(false);
          }
        });
      },
      { threshold: 0.5 }
    );

    if (containerRef.current) {
      observer.observe(containerRef.current);
    }

    return () => {
      observer.disconnect();
    };
  }, [currentIndex, currentMedia?.type]);

  // Handle video play/pause
  const handleVideoClick = () => {
    const video = videoRefs.current.get(currentIndex);
    if (!video) return;

    if (video.paused) {
      video.play();
      setIsPlaying(true);
    } else {
      video.pause();
      setIsPlaying(false);
    }
  };

  // Handle mute/unmute
  const handleMuteToggle = (e: React.MouseEvent) => {
    e.stopPropagation(); // Prevent triggering video play/pause
    const video = videoRefs.current.get(currentIndex);
    if (!video) return;

    video.muted = !video.muted;
    setIsMuted(video.muted);
  };

  // Pause all videos when changing media
  useEffect(() => {
    videoRefs.current.forEach((video, index) => {
      if (index !== currentIndex) {
        video.pause();
      } else {
        // Sync mute state for current video
        video.muted = isMuted;
      }
    });
    setIsPlaying(false);
  }, [currentIndex, isMuted]);

  const nextMedia = () => {
    setCurrentIndex((prev) => (prev + 1) % media.length);
  };

  const prevMedia = () => {
    setCurrentIndex((prev) => (prev - 1 + media.length) % media.length);
  };


  return (
    <div className={clsx('relative w-full bg-charcoal-900 rounded-lg overflow-hidden', className)} ref={containerRef}>
      {/* Media Container */}
      <div className="relative aspect-square w-full bg-charcoal-800">
        {currentMedia.type === 'image' ? (
          <img
            src={getAttachmentUrl(currentMedia.url)}
            alt={currentMedia.filename}
            className="w-full h-full object-contain"
            loading="lazy"
          />
        ) : (
          <div className="relative w-full h-full">
            <video
              ref={(el) => {
                if (el) {
                  videoRefs.current.set(currentIndex, el);
                  el.muted = isMuted; // Set initial mute state
                }
              }}
              src={getAttachmentUrl(currentMedia.url)}
              className="w-full h-full object-contain cursor-pointer"
              onClick={handleVideoClick}
              loop
              playsInline
              muted={isMuted}
            />
            {/* Video Play/Pause Overlay */}
            {!isPlaying && (
              <div
                className="absolute inset-0 flex items-center justify-center bg-black/30 cursor-pointer"
                onClick={handleVideoClick}
              >
                <div className="w-16 h-16 rounded-full bg-black/50 flex items-center justify-center">
                  <Play className="w-8 h-8 text-white ml-1" />
                </div>
              </div>
            )}
            {/* Mute/Unmute Button */}
            <button
              onClick={handleMuteToggle}
              className="absolute bottom-2 right-2 w-10 h-10 rounded-full bg-black/50 hover:bg-black/70 flex items-center justify-center text-white transition-colors z-20"
              aria-label={isMuted ? 'Unmute video' : 'Mute video'}
              title={isMuted ? 'Unmute video' : 'Mute video'}
            >
              {isMuted ? (
                <VolumeX className="w-5 h-5" />
              ) : (
                <Volume2 className="w-5 h-5" />
              )}
            </button>
          </div>
        )}

        {/* Navigation Arrows */}
        {hasMultiple && (
          <>
            <button
              onClick={prevMedia}
              className="absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/50 hover:bg-black/70 flex items-center justify-center text-white transition-colors z-10"
              aria-label="Previous media"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              onClick={nextMedia}
              className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/50 hover:bg-black/70 flex items-center justify-center text-white transition-colors z-10"
              aria-label="Next media"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </>
        )}

        {/* Media Indicators */}
        {hasMultiple && (
          <div className="absolute bottom-2 left-1/2 -translate-x-1/2 flex gap-1.5 z-10">
            {media.map((_, index) => (
              <button
                key={index}
                onClick={() => setCurrentIndex(index)}
                className={clsx(
                  'w-1.5 h-1.5 rounded-full transition-all',
                  index === currentIndex ? 'bg-white w-6' : 'bg-white/50'
                )}
                aria-label={`Go to media ${index + 1}`}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

