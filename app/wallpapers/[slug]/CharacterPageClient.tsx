"use client";

import { getAllCharacters, slugify } from '@/lib/utils';
import Navbar from '@/app/components/Navbar';
import Footer from '@/app/components/Footer';
import Image from 'next/image';
import Link from 'next/link';
import { Download, Heart, Maximize2, BookOpen } from 'lucide-react';
import { useState, useMemo, useCallback } from 'react';
import Script from 'next/script';
import Lightbox from '@/app/components/Lightbox';
import { getPostByCharacterName } from '@/lib/blog-metadata';
import { GlowCard } from '@/app/components/ui/spotlight-card';
import { getCharacterDescription } from '@/lib/character-descriptions';
import DownloadModal from '@/app/components/DownloadModal';
import { useFavorites } from '@/lib/hooks/useFavorites';
import {
  buildDownloadHref,
  getRelatedCharacters,
  isVideoAsset,
  resolveLightboxIndex,
  type WallpaperItem,
} from '@/lib/wallpapers';

interface Character {
  name: string;
  category: string;
  wallpapers: string[];
  tags?: string[];
}

interface Props {
  character: Character;
  slug: string;
}

export default function CharacterPageClient({ character, slug }: Props) {
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [isDownloadModalOpen, setIsDownloadModalOpen] = useState(false);
  const [pendingDownload, setPendingDownload] = useState<{url: string, title: string} | null>(null);

  const { toggleFavorite, isFavorite } = useFavorites<WallpaperItem>('wallpapers-favs');

  const name = useMemo(() => character.name.replace(' ♡', '') || '', [character.name]);
  const blogPost = useMemo(() => getPostByCharacterName(character.name), [character.name]);
  const description = useMemo(() => getCharacterDescription(name), [name]);

  const triggerDownload = useCallback((url: string, title: string) => {
    const { href, filename } = buildDownloadHref(url, title);
    const link = document.createElement('a');
    link.href = href;
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }, []);

  const handleDownloadClick = useCallback((url: string, title: string) => {
    setPendingDownload({ url, title });
    setIsDownloadModalOpen(true);
  }, []);

  const otherCharacters = useMemo(
    () => getRelatedCharacters(getAllCharacters(), slug, 6),
    [slug]
  );

  const wpTitles = useMemo(() => character.wallpapers.map((_, i) => `${name} - 4K Edit #${i + 1}`), [character.wallpapers, name]);

  const handlePrev = useCallback(() => {
    setSelectedIndex((prev) =>
      prev === null ? null : resolveLightboxIndex(prev, character.wallpapers.length, 'prev')
    );
  }, [character.wallpapers.length]);

  const handleNext = useCallback(() => {
    setSelectedIndex((prev) =>
      prev === null ? null : resolveLightboxIndex(prev, character.wallpapers.length, 'next')
    );
  }, [character.wallpapers.length]);

  const selectedWallpaperId =
    selectedIndex !== null ? `${character.name}-${selectedIndex}` : null;

  const handleToggleLightboxFavorite = useCallback(() => {
    if (selectedIndex === null) return;
    const url = character.wallpapers[selectedIndex];
    if (!url) return;
    toggleFavorite({
      id: `${character.name}-${selectedIndex}`,
      url,
      character: character.name,
      title: wpTitles[selectedIndex],
      category: character.category || 'Anime',
      tags: character.tags || [],
    });
  }, [selectedIndex, character, wpTitles, toggleFavorite]);

  const handleShareLightbox = useCallback(async () => {
    if (selectedIndex === null || typeof window === 'undefined') return false;
    if (!navigator.clipboard?.writeText) return false;
    try {
      await navigator.clipboard.writeText(
        `${window.location.origin}/wallpapers/${slug}#wp-${selectedIndex}`
      );
      return true;
    } catch {
      return false;
    }
  }, [selectedIndex, slug]);

  return (
    <div className="min-h-screen bg-dark-bg text-white">
      <Navbar />
      
      <main className="max-w-7xl mx-auto px-4 py-20">
        <header className="mb-12 text-center">
          <Link 
            href="/#gallery"
            className="inline-block mb-8 font-pixel text-neon-cyan hover:text-neon-pink transition-colors"
          >
            ← Back to Gallery
          </Link>
          
          <h1 className="font-pixel text-4xl md:text-6xl text-white mb-6 drop-shadow-[0_0_20px_rgba(5,217,232,0.5)] uppercase tracking-tighter">
            {character.name} <span className="text-neon-pink">Collection</span>
          </h1>
          
          <div className="flex justify-center flex-wrap gap-2 mb-8">
            {character.tags?.map(tag => (
              <span key={tag} className="font-pixel text-sm bg-gray-800 text-neon-cyan px-3 py-1 rounded-full border border-neon-cyan/30">
                #{tag}
              </span>
            ))}
          </div>

          {blogPost && (
            <Link 
              href={`/blog/${blogPost.slug}`}
              className="inline-flex items-center gap-3 px-6 py-3 bg-neon-cyan/10 hover:bg-neon-cyan/20 border border-neon-cyan/30 hover:border-neon-cyan rounded-xl transition-all duration-300 mb-8 group"
            >
              <BookOpen className="text-neon-cyan group-hover:scale-110 transition-transform" size={24} />
              <div className="text-left">
                <p className="text-[10px] font-pixel text-neon-cyan/60 uppercase tracking-widest leading-none mb-1">Deep Dive Article</p>
                <p className="font-pixel text-sm text-white group-hover:text-neon-cyan transition-colors line-clamp-1">{blogPost.title}</p>
              </div>
            </Link>
          )}

          <p className="text-gray-400 max-w-2xl mx-auto font-body text-lg leading-relaxed">
            Premium 4K upscaled wallpapers of <span className="text-white font-bold">{name}</span>. Optimized for all screen sizes with custom color grading.
          </p>
        </header>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {character.wallpapers.map((url, index) => {
            const glowColor = character.category === 'Special' ? 'purple' : 'blue';
            const wallpaperId = `${character.name}-${index}`;
            const favorited = isFavorite(wallpaperId);

            return (
              <GlowCard 
                key={index}
                glowColor={glowColor}
                customSize={true}
                onClick={() => setSelectedIndex(index)}
                className="group relative bg-card-bg/40 border-gray-800 hover:border-neon-cyan/50 transition-all duration-500 rounded-lg overflow-hidden cursor-pointer"
              >
                <div id={`wp-${index}`} className="aspect-[9/16] relative overflow-hidden rounded-t-lg">
                  {isVideoAsset(url) ? (
                    <video
                      src={url}
                      className="absolute inset-0 w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                      muted
                      loop
                      autoPlay
                      playsInline
                    />
                  ) : (
                    <Image 
                      src={url}
                      alt={`${name} 4K Wallpaper - ${index + 1}`}
                      fill
                      className="object-cover group-hover:scale-110 transition-transform duration-500"
                      sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                    />
                  )}
                  {/* Hover Overlay */}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-4 pointer-events-none">
                    <div className="p-4 bg-neon-cyan text-dark-bg rounded-full transform scale-0 group-hover:scale-100 transition-transform duration-300">
                      <Maximize2 size={32} />
                    </div>
                    <span className="font-pixel text-neon-cyan text-xl tracking-widest">VIEW FULLSCREEN</span>
                  </div>


                  <button 
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDownloadClick(url, wpTitles[index]);
                    }}
                    className="absolute top-4 right-4 p-3 bg-black/50 backdrop-blur-md rounded-full text-white opacity-0 group-hover:opacity-100 transition-all hover:bg-neon-pink z-10"
                    aria-label={`Download ${wpTitles[index]}`}
                  >
                    <Download size={20} />
                  </button>
                </div>
                <div className="p-4 bg-dark-bg/60 backdrop-blur-md border-t border-white/5 flex justify-between items-center rounded-b-lg">
                  <h3 className="font-pixel text-sm text-gray-300 tracking-wider">{wpTitles[index]}</h3>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleFavorite({
                        id: wallpaperId,
                        url,
                        character: character.name,
                        title: wpTitles[index],
                        category: character.category || 'Anime',
                        tags: character.tags || [],
                      });
                    }}
                    className="p-1.5 hover:scale-125 transition-transform"
                    aria-label={favorited ? `Remove ${wpTitles[index]} from favorites` : `Add ${wpTitles[index]} to favorites`}
                  >
                    <Heart
                      size={18}
                      className={
                        favorited
                          ? 'text-neon-pink fill-neon-pink drop-shadow-[0_0_8px_rgba(255,42,109,0.8)]'
                          : 'text-gray-600 hover:text-neon-pink transition-colors'
                      }
                    />
                  </button>
                </div>
              </GlowCard>
            );
          })}
        </div>

        <section className="mt-32 prose prose-invert max-w-none">
          <div className="bg-gray-900/40 border border-gray-800 p-8 rounded-2xl">
            <h2 className="font-pixel text-3xl text-neon-cyan mb-8 uppercase tracking-widest">
              About the <span className="text-neon-pink">{name}</span> Collection
            </h2>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-12 font-body text-gray-300 leading-relaxed text-lg">
              <div>
                <h3 className="text-white font-pixel text-xl mb-4">Character Overview</h3>
                <p className="mb-6">{description.overview}</p>
                
                <h3 className="text-white font-pixel text-xl mb-4">Personality & Role</h3>
                <p className="mb-6">{description.personality}</p>
                <p>{description.role}</p>
              </div>
              
              <div>
                <h3 className="text-white font-pixel text-xl mb-4">Collection Details</h3>
                <p className="mb-6">{description.collectionDetails}</p>
                
                <h3 className="text-white font-pixel text-xl mb-4">Technical Specifications</h3>
                <ul className="space-y-4 text-sm font-mono bg-black/30 p-4 rounded-lg border border-gray-800">
                  <li className="flex gap-3"><span className="text-neon-cyan">▶</span> <strong>Resolution:</strong> True 4K (3840x2160) for Desktop and Mobile.</li>
                  <li className="flex gap-3"><span className="text-neon-pink">▶</span> <strong>Enhancement:</strong> AI-Upscaled using Real-ESRGAN models.</li>
                  <li className="flex gap-3"><span className="text-neon-cyan">▶</span> <strong>Color Space:</strong> DCI-P3 optimized for modern smartphone displays.</li>
                  <li className="flex gap-3"><span className="text-neon-pink">▶</span> <strong>File Format:</strong> High-quality PNG/WebP for maximum detail retention.</li>
                </ul>
              </div>
            </div>

            <div className="mt-12 pt-12 border-t border-gray-800">
              <h2 className="font-pixel text-3xl text-white mb-8 uppercase tracking-widest text-center">
                Frequently Asked <span className="text-neon-cyan">Questions</span>
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8 text-gray-300 font-body">
                <div className="bg-black/20 p-6 rounded-xl border border-gray-800/50">
                  <h4 className="text-neon-cyan font-pixel text-lg mb-2">Are these {name} wallpapers free to download?</h4>
                  <p className="text-sm">Yes, all wallpapers in our {name} collection are completely free for personal use as backgrounds for your devices.</p>
                </div>
                <div className="bg-black/20 p-6 rounded-xl border border-gray-800/50">
                  <h4 className="text-neon-cyan font-pixel text-lg mb-2">What is the best way to apply these as backgrounds?</h4>
                  <p className="text-sm">For the best results, download the high-resolution file and use your device&apos;s system settings to apply it. Avoid using &quot;set as wallpaper&quot; directly from the browser to ensure full 4K quality.</p>
                </div>
                <div className="bg-black/20 p-6 rounded-xl border border-gray-800/50">
                  <h4 className="text-neon-cyan font-pixel text-lg mb-2">Do you have {name} live wallpapers?</h4>
                  <p className="text-sm">We frequently update our archive. Check the collection for video formats (.mp4) which can be used as live backgrounds on most Android and some iOS devices.</p>
                </div>
                <div className="bg-black/20 p-6 rounded-xl border border-gray-800/50">
                  <h4 className="text-neon-cyan font-pixel text-lg mb-2">How are these images enhanced?</h4>
                  <p className="text-sm">We use advanced AI upscaling and custom color grading to transform standard animation frames into high-fidelity 4K digital assets while preserving the original art style.</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Adsterra Native Banner (High Visibility) */}
        <section className="mt-20 max-w-5xl mx-auto p-6 bg-card-bg/40 border border-gray-800 rounded-2xl overflow-hidden text-center shadow-[0_0_30_px_rgba(0,0,0,0.5)]">
          <p className="font-pixel text-xs text-neon-cyan/60 uppercase tracking-[0.2em] mb-6">Discovery Network</p>
          <div id="container-771ab3dea3f70f996da234efbf13d803"></div>
          <Script 
            key={`ad-script-client`}
            src="https://pl29025162.profitablecpmratenetwork.com/771ab3dea3f70f996da234efbf13d803/invoke.js" 
            strategy="afterInteractive"
            data-cfasync="false"
          />
        </section>

        <section className="mt-32">
          <h2 className="font-pixel text-3xl text-white mb-12 text-center">
            Explore More <span className="text-neon-cyan">Characters</span>
          </h2>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
            {otherCharacters.map((char) => (
              <Link 
                key={char.name}
                href={`/wallpapers/${slugify(char.name)}`}
                className="group relative aspect-[9/16] rounded-xl overflow-hidden border border-gray-800 hover:border-neon-cyan transition-all"
              >
                <Image 
                  src={char.wallpapers[0]}
                  alt={char.name}
                  fill
                  className="object-cover group-hover:scale-110 transition-transform duration-500 opacity-60 group-hover:opacity-100"
                  sizes="(max-width: 768px) 50vw, 16vw"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent flex items-end p-3">
                  <span className="font-pixel text-[10px] text-white truncate">{char.name}</span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      </main>

      {selectedIndex !== null && (
        <Lightbox 
          images={character.wallpapers}
          titles={wpTitles}
          selectedIndex={selectedIndex}
          onClose={() => setSelectedIndex(null)}
          onPrev={handlePrev}
          onNext={handleNext}
          onDownload={handleDownloadClick}
          isFavorited={selectedWallpaperId ? isFavorite(selectedWallpaperId) : false}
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

      <Footer />
    </div>
  );
}
