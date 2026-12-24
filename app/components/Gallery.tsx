"use client";

import { Heart, X, Terminal, Star, Film, Image as ImageIcon, ArrowUpDown, Smartphone, Shuffle, ExternalLink } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useState, useEffect, useCallback, Suspense, useMemo } from "react";
import { GlowCard } from "./ui/spotlight-card";
import { useSearchParams, useRouter, usePathname } from "next/navigation";
import Lightbox from "./Lightbox";
import { useFavorites } from "@/lib/hooks/useFavorites";
import { useCyberSound } from "@/lib/hooks/useCyberSound";
import RecommendationButton from "./RecommendationButton";
import DownloadModal from "./DownloadModal";
import { useHome } from "./HomeClient";
import { getAllCharacters } from "@/lib/utils";
import {
  buildCharacterCounts,
  buildDownloadHref,
  buildGallerySearchParams,
  buildWallpaperShareUrl,
  filterAndSearchWallpapers,
  getCollectionHrefForFilter,
  hasActiveGalleryFilters,
  isDesktopWallpaper,
  isVideoAsset,
  parseGalleryQueryState,
  pickRandomWallpaper,
  resolveLightboxIndex,
  transformCharacterCatalog,
  type GalleryQueryPatch,
  type WallpaperItem,
  type WallpaperMediaType,
  type WallpaperSortOrder,
} from "@/lib/wallpapers";

interface CloudinaryLoaderProps {
  src: string;
  width: number;
  quality?: number;
}

const cloudinaryLoader = ({ src, width, quality }: CloudinaryLoaderProps) => {
  if (src.includes('res.cloudinary.com') && src.includes('/upload/')) {
    const parts = src.split('/upload/');
    return `${parts[0]}/upload/w_${width},q_${quality || 75},f_auto/${parts[1]}`;
  }
  return src;
};

interface PixelImageProps {
  src: string;
  alt: string;
  className?: string;
  fill?: boolean;
  width?: number;
  height?: number;
  [key: string]: any;
}

function PixelImage({ src, alt, className, fill, width, height, ...props }: PixelImageProps) {

  const [isLoaded, setIsLoaded] = useState(false);
  const isVideo = isVideoAsset(src);

  if (isVideo) {
    return (
      <video
        src={src}
        className={`${className} ${isLoaded ? 'pixel-loaded' : 'pixel-loading'}`}
        muted
        loop
        autoPlay
        playsInline
        onLoadedData={() => setIsLoaded(true)}
        crossOrigin="anonymous"
        {...props}
      />
    );
  }

  return (
    <div className="relative w-full h-full bg-gray-900 overflow-hidden">
      {!isLoaded && <div className="absolute inset-0 pixel-placeholder z-0" />}
      <Image
        loader={cloudinaryLoader}
        src={src}
        alt={alt}
        fill={fill}
        width={width}
        height={height}
        className={`${className} ${isLoaded ? 'pixel-loaded' : 'pixel-loading'}`}
        onLoad={() => setIsLoaded(true)}
        crossOrigin="anonymous"
        {...props}
      />
    </div>
  );
}

function GalleryContent() {
  const { onRecommendClick } = useHome();
  const { playSound } = useCyberSound();
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const queryState = useMemo(
    () => parseGalleryQueryState(searchParams),
    [searchParams]
  );
  const {
    filter,
    searchQuery: urlSearchQuery,
    mediaType,
    sortBy,
    imageId: selectedImageId,
  } = queryState;
  const [searchInput, setSearchInput] = useState(urlSearchQuery);
  const [prevUrlSearchQuery, setPrevUrlSearchQuery] = useState(urlSearchQuery);
  if (urlSearchQuery !== prevUrlSearchQuery) {
    setPrevUrlSearchQuery(urlSearchQuery);
    setSearchInput(urlSearchQuery);
  }
  const [wallpapers, setWallpapers] = useState<WallpaperItem[]>([]);
  const [characters, setCharacters] = useState<string[]>([]);
  const [specialCollections, setSpecialCollections] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [displayCount, setDisplayCount] = useState(12);
  const [isDownloadModalOpen, setIsDownloadModalOpen] = useState(false);
  const [pendingDownload, setPendingDownload] = useState<{url: string, title: string} | null>(null);

  const { favorites, toggleFavorite, isFavorite } = useFavorites<WallpaperItem>("wallpapers-favs");

  const updateGalleryUrl = useCallback(
    (patch: GalleryQueryPatch, mode: 'push' | 'replace' = 'replace') => {
      const nextParams = buildGallerySearchParams(searchParams, patch);
      const query = nextParams.toString();
      const target = query ? `${pathname}?${query}` : pathname;
      if (mode === 'push') {
        router.push(target, { scroll: false });
      } else {
        router.replace(target, { scroll: false });
      }
    },
    [searchParams, router, pathname]
  );

  useEffect(() => {
    if (searchInput === urlSearchQuery) return;
    const timer = setTimeout(() => {
      updateGalleryUrl({ q: searchInput }, 'replace');
    }, 250);
    return () => clearTimeout(timer);
  }, [searchInput, urlSearchQuery, updateGalleryUrl]);

  const loadWallpapers = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      const response = await fetch('/api/wallpapers');
      if (!response.ok) throw new Error(`API returned ${response.status}`);
      const data = await response.json();

      if (data.characters && data.characters.length > 0) {
        const transformed = transformCharacterCatalog(data.characters);
        setWallpapers(transformed.wallpapers);
        setSpecialCollections(transformed.specialCollections);
        setCharacters(transformed.characters);
      }
    } catch (err) {
      console.error(err);
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadWallpapers();
  }, [loadWallpapers]);

  const characterCounts = useMemo(
    () => buildCharacterCounts(wallpapers),
    [wallpapers]
  );

  const mobileCount = useMemo(
    () => wallpapers.filter((w) => !isDesktopWallpaper(w)).length,
    [wallpapers]
  );

  const filteredItems = useMemo(
    () =>
      filterAndSearchWallpapers(wallpapers, favorites, filter, searchInput, {
        mediaType,
        sortBy,
      }),
    [wallpapers, favorites, filter, searchInput, mediaType, sortBy]
  );

  const filtersActive = useMemo(
    () =>
      hasActiveGalleryFilters({
        filter,
        searchQuery: searchInput,
        mediaType,
        sortBy,
      }),
    [filter, searchInput, mediaType, sortBy]
  );

  const finalDisplay = useMemo(
    () => filteredItems.slice(0, displayCount),
    [filteredItems, displayCount]
  );

  const getCount = useCallback(
    (name: string) => characterCounts.get(name) ?? 0,
    [characterCounts]
  );

  const selectedImageIndex = useMemo(() => {
    if (!selectedImageId) return null;
    const index = filteredItems.findIndex((w) => w.id === selectedImageId);
    return index !== -1 ? index : null;
  }, [selectedImageId, filteredItems]);

  const selectedWallpaper =
    selectedImageIndex !== null ? filteredItems[selectedImageIndex] ?? null : null;

  const knownCollectionNames = useMemo(() => {
    const staticNames = getAllCharacters().map((c) => c.name);
    return Array.from(new Set([...staticNames, ...characters, ...specialCollections]));
  }, [characters, specialCollections]);

  const collectionHref = useMemo(
    () => getCollectionHrefForFilter(filter, knownCollectionNames),
    [filter, knownCollectionNames]
  );

  const handleFilterChange = useCallback(
    (newFilter: string) => {
      setDisplayCount(12);
      playSound('click');
      updateGalleryUrl({ filter: newFilter, image: null });
    },
    [playSound, updateGalleryUrl]
  );

  const handleResetAllFilters = useCallback(() => {
    setSearchInput("");
    setDisplayCount(12);
    playSound('click');
    updateGalleryUrl({
      filter: 'All',
      q: '',
      media: 'all',
      sort: 'latest',
      image: null,
    });
  }, [playSound, updateGalleryUrl]);

  const handleLoadMore = useCallback(() => {
    setDisplayCount(prev => prev + 24);
    playSound('click');
  }, [playSound]);

  const handleSurpriseMe = useCallback(() => {
    const picked = pickRandomWallpaper(filteredItems, selectedImageId ?? undefined);
    if (!picked) return;
    playSound('click');
    updateGalleryUrl({ image: picked.id }, 'push');
  }, [filteredItems, selectedImageId, playSound, updateGalleryUrl]);

  const handleDownloadClick = useCallback((url: string, title: string) => {
    setPendingDownload({ url, title });
    setIsDownloadModalOpen(true);
    playSound('click');
  }, [playSound]);

  const handleCloseLightbox = useCallback(() => {
    updateGalleryUrl({ image: null }, 'replace');
  }, [updateGalleryUrl]);

  const handlePrevLightbox = useCallback(() => {
    if (selectedImageIndex === null || filteredItems.length === 0) return;
    const prevIndex = resolveLightboxIndex(
      selectedImageIndex,
      filteredItems.length,
      'prev'
    );
    const prevItem = filteredItems[prevIndex];
    if (prevItem) {
      updateGalleryUrl({ image: prevItem.id }, 'replace');
      playSound('click');
    }
  }, [selectedImageIndex, filteredItems, updateGalleryUrl, playSound]);

  const handleNextLightbox = useCallback(() => {
    if (selectedImageIndex === null || filteredItems.length === 0) return;
    const nextIndex = resolveLightboxIndex(
      selectedImageIndex,
      filteredItems.length,
      'next'
    );
    const nextItem = filteredItems[nextIndex];
    if (nextItem) {
      updateGalleryUrl({ image: nextItem.id }, 'replace');
      playSound('click');
    }
  }, [selectedImageIndex, filteredItems, updateGalleryUrl, playSound]);

  const handleToggleLightboxFavorite = useCallback(() => {
    if (!selectedWallpaper) return;
    toggleFavorite(selectedWallpaper);
    playSound('click');
  }, [selectedWallpaper, toggleFavorite, playSound]);

  const handleShareLightbox = useCallback(async () => {
    if (!selectedWallpaper || typeof window === 'undefined') return false;
    const shareUrl = buildWallpaperShareUrl(
      window.location.origin,
      pathname,
      searchParams.toString(),
      selectedWallpaper.id
    );
    if (!navigator.clipboard?.writeText) return false;
    try {
      await navigator.clipboard.writeText(shareUrl);
      playSound('click');
      return true;
    } catch {
      return false;
    }
  }, [selectedWallpaper, pathname, searchParams, playSound]);

  const triggerDownload = (url: string, title: string) => {
    const { href, filename } = buildDownloadHref(url, title);
    const link = document.createElement('a');
    link.href = href;
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const renderCharacterName = (charName: string) => {
    const formattedName = charName.replace(/-/g, ' ');
    const stickerSlug = charName.toLowerCase().replace(/[^a-z0-9\s]/g, '').trim().replace(/\s+/g, '-');
    return (
      <span className="inline-flex items-center gap-2">
        {formattedName}
        <img src={`/stickers/${stickerSlug}.png`} alt="" className="w-6 h-6 object-contain" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
      </span>
    );
  };

  return (
    <>
      <section id="gallery" className="py-20 px-4 md:px-12 bg-dark-bg/50 relative overflow-hidden">
        <div className="max-w-7xl mx-auto relative z-10">
          <h2 className="font-pixel text-4xl md:text-5xl text-center mb-12 text-neon-cyan animate-glow-cyan">
            <span className="text-white">LATEST</span> DROPS
          </h2>
          <div className="flex flex-col items-center gap-8 mb-12">
            <div className="w-full max-w-2xl relative group">
              <div className="absolute -inset-1 bg-gradient-to-r from-neon-pink via-neon-cyan to-neon-purple rounded-xl blur opacity-25 group-hover:opacity-50 transition duration-1000"></div>
              <div className="relative flex items-center bg-black/80 border border-gray-700 rounded-xl px-4 py-3 focus-within:ring-neon-cyan ring-1 ring-white/10 transition-all">
                <Terminal className="text-neon-cyan mr-3 animate-pulse" size={24} />
                <input
                  type="text"
                  aria-label="Search wallpapers by character, tag, or category"
                  placeholder="search: character, tag..."
                  value={searchInput}
                  onChange={(e) => { setSearchInput(e.target.value); setDisplayCount(12); }}
                  className="w-full bg-transparent text-white font-mono focus:outline-none"
                />
                {searchInput && (
                  <button
                    onClick={() => {
                      setSearchInput("");
                      setDisplayCount(12);
                      playSound('click');
                      updateGalleryUrl({ q: '' }, 'replace');
                    }}
                    aria-label="Clear search query"
                  >
                    <X size={20} className="text-gray-400 hover:text-neon-pink" />
                  </button>
                )}
              </div>
            </div>
            <RecommendationButton onClick={onRecommendClick} />
          </div>

          {specialCollections.length > 0 && (
            <div className="w-full max-w-6xl mx-auto mt-4 mb-4">
              <h3 className="text-neon-cyan font-pixel text-xl mb-6 text-center tracking-widest">FEATURED COLLECTIONS</h3>
              <div className="flex flex-wrap justify-center gap-4">
                  {specialCollections.map((char) => (
                    <button 
                      key={char} 
                      onMouseEnter={() => playSound('hover')} 
                      onClick={() => handleFilterChange(char)} 
                      aria-pressed={filter === char}
                      className={`px-6 py-3 rounded-xl transition-all border backdrop-blur-md ${filter === char ? "bg-neon-cyan/20 border-neon-cyan text-white scale-105" : "bg-white/5 border-white/10 text-gray-300 hover:border-neon-cyan/50 hover:bg-white/10"}`}
                    >
                      <div className="flex items-center gap-3">{renderCharacterName(char)} <span className="text-xs opacity-50">{getCount(char)}</span></div>
                    </button>
                  ))}
              </div>
            </div>
          )}

          <div className="w-full max-w-6xl mx-auto mb-10">
            <h3 className="text-neon-pink font-pixel text-lg mb-6 text-center tracking-widest opacity-70 uppercase">Anime ARCHIVE</h3>
            <div className="flex flex-wrap justify-center gap-3">
              <button 
                onMouseEnter={() => playSound('hover')} 
                onClick={() => handleFilterChange("All")} 
                aria-pressed={filter === "All"}
                className={`px-6 py-2 rounded-full font-pixel text-sm transition-all border ${filter === "All" ? "bg-neon-pink border-neon-pink text-white" : "bg-dark-bg/50 border-gray-700 text-gray-400"}`}
              >
                ALL <span className="ml-2 opacity-50">{wallpapers.length}</span>
              </button>
              <button
                onMouseEnter={() => playSound('hover')}
                onClick={() => handleFilterChange("Mobile Wallpapers")}
                aria-pressed={filter === "Mobile Wallpapers"}
                className={`px-5 py-2 rounded-full font-pixel text-sm transition-all border flex items-center gap-2 ${filter === "Mobile Wallpapers" ? "bg-neon-cyan border-neon-cyan text-dark-bg" : "bg-dark-bg/50 border-gray-700 text-gray-300 hover:border-neon-cyan/50"}`}
              >
                <Smartphone size={15} /> MOBILE <span className="opacity-60">{mobileCount}</span>
              </button>
              {favorites.length > 0 && (
                <button 
                  onMouseEnter={() => playSound('hover')} 
                  onClick={() => handleFilterChange("Favorites")} 
                  aria-pressed={filter === "Favorites"}
                  className={`px-6 py-2 rounded-full font-pixel text-sm transition-all border flex items-center gap-2 ${filter === "Favorites" ? "bg-white text-dark-bg" : "bg-dark-bg/50 border-gray-700 text-neon-pink"}`}
                >
                  <Star size={16} fill={filter === "Favorites" ? "black" : "none"} /> FAVS ({favorites.length})
                </button>
              )}
              {characters.map(char => (
                <button 
                  key={char} 
                  onMouseEnter={() => playSound('hover')} 
                  onClick={() => handleFilterChange(char)} 
                  aria-pressed={filter === char}
                  className={`px-5 py-2 rounded-full transition-all border text-sm flex items-center gap-2 ${filter === char ? "bg-neon-purple/20 border-neon-purple text-white shadow-[0_0_15px_rgba(211,0,197,0.4)] scale-105" : "bg-dark-bg/30 border-gray-800 text-gray-400 hover:border-neon-cyan/50"}`}
                >
                  {renderCharacterName(char)} <span className="text-[10px] opacity-40">{getCount(char)}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mb-10 pb-4 border-b border-white/10">
            <div className="flex flex-wrap items-center justify-center gap-2" role="group" aria-label="Filter by media format">
              {(
                [
                  { value: 'all', label: 'All Formats', icon: null },
                  { value: 'image', label: 'Static 4K', icon: ImageIcon },
                  { value: 'video', label: 'Live Video', icon: Film },
                ] as const
              ).map(({ value, label, icon: Icon }) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => {
                    setDisplayCount(12);
                    playSound('click');
                    updateGalleryUrl({ media: value, image: null }, 'replace');
                  }}
                  aria-pressed={mediaType === value}
                  className={`px-4 py-1.5 rounded-lg font-pixel text-xs transition-all border flex items-center gap-1.5 ${
                    mediaType === value
                      ? "bg-neon-cyan/20 border-neon-cyan text-neon-cyan"
                      : "bg-black/40 border-gray-800 text-gray-400 hover:text-white hover:border-gray-600"
                  }`}
                >
                  {Icon && <Icon size={14} />}
                  {label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3">
              {collectionHref && (
                <Link
                  href={collectionHref}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-neon-purple/15 border border-neon-purple/40 text-neon-purple hover:bg-neon-purple hover:text-white font-pixel text-xs transition-all"
                >
                  <span>COLLECTION PAGE</span>
                  <ExternalLink size={12} />
                </Link>
              )}
              <button
                type="button"
                onClick={handleSurpriseMe}
                disabled={filteredItems.length === 0}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-neon-cyan/10 border border-neon-cyan/40 text-neon-cyan hover:bg-neon-cyan hover:text-dark-bg disabled:opacity-40 disabled:pointer-events-none font-pixel text-xs transition-all"
                title="Open a random wallpaper from the current selection"
              >
                <Shuffle size={13} />
                <span>SURPRISE ME</span>
              </button>
              {filtersActive && (
                <button
                  type="button"
                  onClick={handleResetAllFilters}
                  className="text-xs font-pixel text-neon-pink hover:text-white transition-colors"
                >
                  RESET
                </button>
              )}
              <span className="text-xs font-mono text-gray-400">
                {filteredItems.length} {filteredItems.length === 1 ? 'result' : 'results'}
              </span>
              <div className="relative flex items-center">
                <ArrowUpDown size={14} className="text-neon-pink absolute left-3 pointer-events-none" />
                <label htmlFor="gallery-sort" className="sr-only">Sort wallpapers</label>
                <select
                  id="gallery-sort"
                  value={sortBy}
                  onChange={(e) => {
                    setDisplayCount(12);
                    playSound('click');
                    updateGalleryUrl(
                      { sort: e.target.value as WallpaperSortOrder, image: null },
                      'replace'
                    );
                  }}
                  className="bg-black/60 border border-gray-700 rounded-lg pl-8 pr-4 py-1.5 text-xs font-pixel text-white focus:border-neon-cyan focus:outline-none cursor-pointer"
                >
                  <option value="latest">Latest Drops</option>
                  <option value="oldest">Oldest First</option>
                  <option value="title-asc">Title (A–Z)</option>
                  <option value="title-desc">Title (Z–A)</option>
                </select>
              </div>
            </div>
          </div>
          
          {loading ? (
            <div className="text-center py-20 font-pixel text-neon-cyan animate-pulse">Loading Archive...</div>
          ) : error ? (
            <div className="text-center py-20 space-y-6">
              <p className="font-pixel text-neon-pink text-2xl">SIGNAL LOST</p>
              <p className="font-body text-gray-400">Failed to load the wallpaper archive. Please try again.</p>
              <button
                onClick={loadWallpapers}
                className="font-pixel px-10 py-3 border-2 border-neon-pink text-neon-pink hover:bg-neon-pink hover:text-black transition-all rounded-lg"
              >
                RETRY CONNECTION
              </button>
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="text-center py-20 space-y-6 border border-gray-800/80 rounded-2xl bg-black/30">
              <p className="font-pixel text-neon-cyan text-2xl">NO MATCHES FOUND</p>
              <p className="font-body text-gray-400 max-w-md mx-auto">
                No wallpapers match the current filter, format, or search query.
              </p>
              <button
                onClick={handleResetAllFilters}
                className="font-pixel px-8 py-3 border-2 border-neon-cyan text-neon-cyan hover:bg-neon-cyan hover:text-black transition-all rounded-lg"
              >
                RESET FILTERS
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {finalDisplay.map((wp, index) => {
                const isFirst = index === 0;
                const getGlowColor = (category: string) => {
                  if (category === 'Special') return 'purple';
                  return 'blue';
                };

                const isDesktop = isDesktopWallpaper(wp);

                return (
                  <GlowCard 
                    key={wp.id} 
                    glowColor={getGlowColor(wp.category)}
                    customSize={true}
                    className="group relative bg-card-bg/40 border-gray-800 rounded-lg overflow-hidden transition-all duration-500 hover:border-neon-pink/50 cursor-pointer" 
                    onClick={() => {
                      updateGalleryUrl({ image: wp.id }, 'push');
                    }}
                  >
                    <div className={`${isDesktop ? "aspect-video" : "aspect-[9/16]"} relative overflow-hidden rounded-t-lg`}>
                       <PixelImage
                          src={wp.url}
                          alt={wp.title}
                          fill
                          sizes={isDesktop ? "(max-width: 768px) 100vw, 50vw" : "(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"}
                          className="object-cover group-hover:scale-110 transition-transform duration-500"
                          priority={isFirst}
                       />
                    </div>
                    <div className="p-4 flex justify-between items-center bg-dark-bg/60 backdrop-blur-md rounded-b-lg border-t border-white/5">
                      <div className="truncate flex-1 mr-2">
                        <h3 className="font-pixel text-lg text-white truncate">{wp.title}</h3>
                        <p className="text-[10px] text-gray-500 font-mono uppercase tracking-widest">{wp.character}</p>
                      </div>
                      <button 
                        onClick={(e) => { e.stopPropagation(); toggleFavorite(wp); playSound('click'); }} 
                        className="p-2 hover:scale-125 transition-transform"
                        aria-label={isFavorite(wp.id) ? `Remove ${wp.title} from favorites` : `Add ${wp.title} to favorites`}
                      >
                        <Heart size={20} className={isFavorite(wp.id) ? "text-neon-pink fill-neon-pink drop-shadow-[0_0_8px_rgba(255,42,109,0.8)]" : "text-gray-500"} />
                      </button>
                    </div>
                  </GlowCard>
                );
              })}
            </div>
          )}
          {!loading && displayCount < filteredItems.length && (
            <div className="flex justify-center mt-12">
              <button onMouseEnter={() => playSound('hover')} onClick={handleLoadMore} className="font-pixel px-12 py-4 border-2 border-neon-cyan text-neon-cyan hover:bg-neon-cyan hover:text-black transition-all rounded-lg shadow-[0_0_20px_rgba(5,217,232,0.3)]">SHOW MORE WALLPAPERS</button>
            </div>
          )}
        </div>
      </section>

      {selectedImageIndex !== null && (
        <Lightbox 
          images={filteredItems.map(w => w.url)} 
          titles={filteredItems.map(w => w.title)} 
          selectedIndex={selectedImageIndex} 
          onClose={handleCloseLightbox} 
          onPrev={handlePrevLightbox} 
          onNext={handleNextLightbox} 
          onDownload={handleDownloadClick}
          isFavorited={selectedWallpaper ? isFavorite(selectedWallpaper.id) : false}
          onToggleFavorite={handleToggleLightboxFavorite}
          onShare={handleShareLightbox}
        />
      )}

      <DownloadModal 
        isOpen={isDownloadModalOpen}
        onClose={() => setIsDownloadModalOpen(false)}
        onConfirm={() => pendingDownload && triggerDownload(pendingDownload.url, pendingDownload.title)}
        fileName={pendingDownload?.title || ""}
      />
    </>
  );
}

export default function Gallery() {
  return (
    <Suspense fallback={<div className="py-20 text-center font-pixel text-neon-cyan">Loading Archive...</div>}>
      <GalleryContent />
    </Suspense>
  );
}
