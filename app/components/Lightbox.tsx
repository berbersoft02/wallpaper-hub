"use client";

import {
  X,
  Download,
  ChevronLeft,
  ChevronRight,
  Smartphone,
  Image as ImageIcon,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Heart,
  Share2,
  Check,
} from "lucide-react";
import { useEffect, useState, useRef, useCallback } from "react";
import { motion } from "framer-motion";
import Image from "next/image";
import { isVideoAsset } from "@/lib/wallpapers";

interface LightboxProps {
  images: string[];
  titles: string[];
  selectedIndex: number;
  onClose: () => void;
  onPrev: () => void;
  onNext: () => void;
  onDownload: (url: string, title: string) => void;
  isFavorited?: boolean;
  onToggleFavorite?: () => void;
  onShare?: () => Promise<boolean | void> | boolean | void;
}

function formatPreviewClock(now: Date = new Date()): { time: string; date: string } {
  return {
    time: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    date: now.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' }),
  };
}

export default function Lightbox({
  images,
  titles,
  selectedIndex,
  onClose,
  onPrev,
  onNext,
  onDownload,
  isFavorited = false,
  onToggleFavorite,
  onShare,
}: LightboxProps) {
  const [isPreviewMode, setIsPreviewMode] = useState(false);
  const [scale, setScale] = useState(1);
  const [copied, setCopied] = useState(false);
  const [clock, setClock] = useState(() => formatPreviewClock());
  const constraintsRef = useRef(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const touchStartY = useRef<number | null>(null);
  const isDragging = useRef(false);

  const currentUrl = images[selectedIndex];
  const currentTitle = titles[selectedIndex];
  const isVideo = currentUrl ? isVideoAsset(currentUrl) : false;

  const [prevUrl, setPrevUrl] = useState(currentUrl);
  if (currentUrl !== prevUrl) {
    setPrevUrl(currentUrl);
    setScale(1);
    setCopied(false);
  }

  const handleZoomIn = useCallback(() => setScale(prev => Math.min(prev + 0.5, 4)), []);
  const handleZoomOut = useCallback(() => setScale(prev => Math.max(prev - 0.5, 1)), []);
  const resetZoom = useCallback(() => setScale(1), []);

  const handleShareClick = useCallback(async () => {
    let success = false;
    if (onShare) {
      const result = await onShare();
      success = result !== false;
    } else if (typeof window !== 'undefined' && navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(window.location.href);
        success = true;
      } catch {
        success = false;
      }
    }

    if (success) {
      setCopied(true);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopied(false), 2000);
    }
  }, [onShare]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowLeft') {
        onPrev();
      } else if (e.key === 'ArrowRight') {
        onNext();
      } else if (e.key === 'f' || e.key === 'F') {
        onToggleFavorite?.();
      } else if (e.key === 's' || e.key === 'S') {
        handleShareClick();
      } else if (e.key === 'p' || e.key === 'P') {
        setIsPreviewMode(prev => !prev);
        setScale(1);
      } else if ((e.key === 'd' || e.key === 'D') && currentUrl) {
        onDownload(currentUrl, currentTitle);
      } else if (!isVideo && !isPreviewMode) {
        if (e.key === '+' || e.key === '=') handleZoomIn();
        else if (e.key === '-' || e.key === '_') handleZoomOut();
        else if (e.key === '0') resetZoom();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    document.body.style.overflow = 'hidden';

    // Focus trap: focus close button on open
    closeButtonRef.current?.focus();

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'unset';
    };
  }, [
    onClose,
    onPrev,
    onNext,
    onToggleFavorite,
    handleShareClick,
    onDownload,
    currentUrl,
    currentTitle,
    isVideo,
    isPreviewMode,
    handleZoomIn,
    handleZoomOut,
    resetZoom,
  ]);

  useEffect(() => {
    const interval = setInterval(() => {
      setClock(formatPreviewClock());
    }, 15_000);
    return () => {
      clearInterval(interval);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const handleOverlayClick = (e: React.MouseEvent | React.TouchEvent) => {
    if (e.target === e.currentTarget && !isDragging.current) {
      onClose();
    }
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartY.current = e.touches[0].clientY;
    isDragging.current = false;
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (touchStartY.current !== null) {
      const deltaY = Math.abs(e.touches[0].clientY - touchStartY.current);
      if (deltaY > 10) {
        isDragging.current = true;
      }
    }
  };

  const handleTouchEnd = () => {
    touchStartY.current = null;
    setTimeout(() => {
      isDragging.current = false;
    }, 100);
  };

  if (!currentUrl) return null;

  return (
    <div
      className="fixed inset-0 z-[10000] flex flex-col items-center justify-center bg-black/95 backdrop-blur-xl touch-pan-y overflow-y-auto"
      onClick={handleOverlayClick}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      role="dialog"
      aria-modal="true"
      aria-label={`Lightbox for ${currentTitle}`}
    >
      <div className="absolute top-4 left-4 z-[10001] px-3 py-1.5 rounded-full bg-black/60 backdrop-blur-md border border-white/10 font-mono text-xs text-gray-300">
        {selectedIndex + 1} / {images.length}
      </div>

      <div className="absolute top-4 right-4 flex items-center gap-2 z-[10001]">
        {!isVideo && !isPreviewMode && (
          <div className="flex items-center gap-1 bg-black/50 backdrop-blur-md rounded-full p-1 border border-white/10 mr-2 md:mr-4">
            <button onClick={(e) => { e.stopPropagation(); handleZoomOut(); }} className="p-2 text-white/70 hover:text-white hover:bg-white/10 rounded-full transition-all" aria-label="Zoom out"><ZoomOut size={20} /></button>
            <span className="text-[10px] font-pixel text-white/50 w-8 text-center" aria-live="polite">{Math.round(scale * 100)}%</span>
            <button onClick={(e) => { e.stopPropagation(); handleZoomIn(); }} className="p-2 text-white/70 hover:text-white hover:bg-white/10 rounded-full transition-all" aria-label="Zoom in"><ZoomIn size={20} /></button>
            <button onClick={(e) => { e.stopPropagation(); resetZoom(); }} className="p-2 text-white/70 hover:text-white hover:bg-white/10 rounded-full transition-all" aria-label="Reset zoom"><RotateCcw size={20} /></button>
          </div>
        )}
        <button 
          ref={closeButtonRef}
          onClick={onClose} 
          className="p-3 bg-black/50 backdrop-blur-md rounded-full text-white/70 hover:text-white hover:bg-neon-pink transition-all group"
          aria-label="Close lightbox"
        >
          <X size={28} className="group-hover:rotate-90 transition-transform" />
        </button>
      </div>

      <button onClick={(e) => { e.stopPropagation(); onPrev(); }} className="absolute left-4 md:left-8 top-1/2 -translate-y-1/2 p-3 md:p-4 bg-black/70 backdrop-blur-md rounded-full text-white hover:bg-neon-cyan hover:scale-110 transition-all z-30" aria-label="Previous image"><ChevronLeft size={32} /></button>
      <button onClick={(e) => { e.stopPropagation(); onNext(); }} className="absolute right-4 md:right-8 top-1/2 -translate-y-1/2 p-3 md:p-4 bg-black/70 backdrop-blur-md rounded-full text-white hover:bg-neon-cyan hover:scale-110 transition-all z-30" aria-label="Next image"><ChevronRight size={32} /></button>
      
      <div className="relative flex flex-col items-center justify-center w-full h-full p-4 md:p-12" onClick={(e) => e.stopPropagation()} ref={constraintsRef}>
        <div className="flex-1 w-full min-h-0 flex items-center justify-center overflow-hidden">
          {isPreviewMode ? (
            <motion.div layoutId="device-preview" initial={{ opacity: 0, y: 50 }} animate={{ opacity: 1, y: 0 }} className="relative h-[80vh] aspect-[9/19.5] border-[10px] md:border-[14px] border-black rounded-[2.5rem] md:rounded-[3rem] overflow-hidden shadow-[0_0_50px_rgba(255,42,109,0.2)] bg-black ring-1 ring-gray-800">
              <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[35%] h-[4%] bg-black rounded-b-3xl z-20"></div>
              <div className="absolute top-[12%] left-0 w-full text-center z-20 text-white font-body drop-shadow-lg pointer-events-none select-none">
                <div className="text-5xl md:text-7xl font-light tracking-tight text-shadow-neon">{clock.time}</div>
                <div className="text-sm md:text-base mt-2 font-medium opacity-90 drop-shadow-md">{clock.date}</div>
              </div>
              {isVideo ? (
                <video key={currentUrl} src={currentUrl} className="w-full h-full object-cover scale-105" autoPlay loop muted playsInline />
              ) : (
                <Image 
                  key={currentUrl} 
                  src={currentUrl} 
                  fill 
                  className="object-cover scale-105" 
                  alt={currentTitle} 
                  sizes="(max-width: 768px) 100vw, 50vw"
                  priority
                />
              )}
            </motion.div>
          ) : (
            <div className="relative w-full h-full flex items-center justify-center">
              {isVideo ? (
                <video key={currentUrl} src={currentUrl} className="w-auto h-auto max-w-full max-h-full object-contain rounded-lg shadow-2xl" controls autoPlay loop />
              ) : (
                <motion.div drag={scale > 1} dragConstraints={constraintsRef} animate={{ scale }} transition={{ type: 'spring', damping: 25, stiffness: 200 }} className="relative w-full h-full flex items-center justify-center cursor-grab active:cursor-grabbing">
                  <Image 
                    key={currentUrl} 
                    src={currentUrl} 
                    alt={currentTitle} 
                    fill
                    className="object-contain rounded-lg shadow-2xl select-none pointer-events-none" 
                    draggable={false} 
                    sizes="100vw"
                    priority
                  />
                </motion.div>
              )}
            </div>
          )}
        </div>
        
        <div className="mt-4 shrink-0 bg-black/70 backdrop-blur-md px-5 md:px-7 py-3 rounded-full flex items-center gap-3 md:gap-5 border border-white/10 z-20 shadow-[0_0_30px_rgba(0,0,0,0.8)]">
          <h3 className="hidden md:block font-pixel text-lg text-white tracking-widest max-w-[180px] lg:max-w-[340px] truncate">{currentTitle}</h3>
          <div className="h-7 w-px bg-white/20 hidden md:block"></div>
          {onToggleFavorite && (
            <button
              type="button"
              onClick={onToggleFavorite}
              aria-label={isFavorited ? `Remove ${currentTitle} from favorites` : `Add ${currentTitle} to favorites`}
              aria-pressed={isFavorited}
              title="Toggle Favorite (F)"
              className={`p-2.5 rounded-full transition-all border ${
                isFavorited
                  ? "bg-neon-pink/20 border-neon-pink text-neon-pink shadow-[0_0_15px_rgba(255,42,109,0.4)]"
                  : "bg-white/10 border-transparent text-gray-300 hover:text-neon-pink hover:bg-white/20"
              }`}
            >
              <Heart size={20} className={isFavorited ? "fill-neon-pink" : ""} />
            </button>
          )}
          <button
            type="button"
            onClick={handleShareClick}
            aria-label={copied ? "Link copied" : `Copy link to ${currentTitle}`}
            title="Copy Share Link (S)"
            className={`flex items-center gap-1.5 px-3 py-2 rounded-full font-pixel text-xs transition-all border ${
              copied
                ? "bg-emerald-500/20 border-emerald-400 text-emerald-300"
                : "bg-white/10 border-transparent text-gray-300 hover:bg-white/20 hover:text-white"
            }`}
          >
            {copied ? <Check size={16} /> : <Share2 size={16} />}
            <span className="hidden sm:inline">{copied ? "COPIED" : "SHARE"}</span>
          </button>
          <button
            type="button"
            onClick={() => { setIsPreviewMode(!isPreviewMode); setScale(1); }}
            title="Toggle Device Preview (P)"
            className={`flex items-center gap-2 px-4 py-2 rounded-full font-pixel text-sm transition-all ${isPreviewMode ? "bg-neon-pink text-white shadow-[0_0_15px_rgba(255,42,109,0.5)]" : "bg-white/10 text-gray-300 hover:bg-white/20 hover:text-white"}`}
          >
            {isPreviewMode ? <ImageIcon size={18} /> : <Smartphone size={18} />} <span className="hidden sm:inline">{isPreviewMode ? "RAW IMAGE" : "DEVICE PREVIEW"}</span>
          </button>
          <button
            type="button"
            onClick={() => onDownload(currentUrl, currentTitle)}
            className="p-2.5 bg-neon-cyan/20 hover:bg-neon-cyan text-neon-cyan hover:text-dark-bg rounded-full transition-all shadow-[0_0_15px_rgba(5,217,232,0.3)]"
            title="Download Wallpaper (D)"
            aria-label="Download wallpaper"
          >
            <Download size={22} />
          </button>
        </div>
        <p className="hidden md:block mt-2 text-[11px] font-mono text-gray-500 tracking-wide">
          ←/→ Navigate • F Favorite • S Share • P Preview • D Download • Esc Close
        </p>
      </div>
    </div>
  );
}
