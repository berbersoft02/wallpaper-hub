"use client";

import { Menu, X, ChevronDown } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useState, useRef, useEffect, useCallback } from "react";
import { usePathname, useRouter } from "next/navigation";
import Magnetic from "./Magnetic";
import { GlowCard } from "./ui/spotlight-card"; 

export default function Navbar() {
  const [showSoonModal, setShowSoonModal] = useState(false);
  const [soonTitle, setSoonTitle] = useState("");
  const [showMobileMenu, setShowMobileMenu] = useState(false);
  const [showWallpapersDropdown, setShowWallpapersDropdown] = useState(false);
  const [showIconsDropdown, setShowIconsDropdown] = useState(false);
  const pathname = usePathname();
  const router = useRouter();

  const wallpapersRef = useRef<HTMLLIElement>(null);
  const iconsRef = useRef<HTMLLIElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (wallpapersRef.current && !wallpapersRef.current.contains(event.target as Node)) {
        setShowWallpapersDropdown(false);
      }
      if (iconsRef.current && !iconsRef.current.contains(event.target as Node)) {
        setShowIconsDropdown(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);


  const handleSoonClick = useCallback((title: string) => {
    setSoonTitle(title);
    setShowSoonModal(true);
    setShowMobileMenu(false); 
  }, []);

  const handleWallpapersClick = useCallback((e: React.MouseEvent, targetId: string) => {
    e.preventDefault();
    if (pathname === '/') {
      document.getElementById(targetId)?.scrollIntoView({ behavior: 'smooth' });
    } else {
      router.push(`/#${targetId}`);
    }
    setShowMobileMenu(false);
    setShowWallpapersDropdown(false);
  }, [pathname, router]);

  const handleIconsClick = useCallback((e: React.MouseEvent, targetId: string) => {
    e.preventDefault();
    if (pathname === '/') {
      document.getElementById(targetId)?.scrollIntoView({ behavior: 'smooth' });
    } else {
      router.push(`/#${targetId}`);
    }
    setShowMobileMenu(false);
    setShowIconsDropdown(false);
  }, [pathname, router]);


  return (
    <>
      <nav className="w-full py-6 px-4 md:px-12 flex justify-between items-center sticky top-0 z-50 bg-dark-bg/60 backdrop-blur-lg border-b-2 border-neon-pink/20 shadow-lg shadow-neon-cyan/10">
        <div className="flex items-center gap-2">
          <Magnetic>
            <Link href="/" className="rotate-3 hover:rotate-12 transition-transform duration-300 rounded-full bg-black/10 p-1 flex items-center justify-center">
              <Image src="/4.png" alt="Profile" width={48} height={48} className="rounded-full object-cover w-12 h-12 shadow-[0_0_16px_4px_rgba(5,217,232,0.6)] ring-4 ring-neon-cyan bg-black/30" />
            </Link>
          </Magnetic>
          <a href="https://www.tiktok.com/@noxzx_kb" target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 group">
            <div className="bg-white p-1 rounded-sm group-hover:bg-neon-pink transition-colors duration-300">
               <svg width="20" height="20" viewBox="0 0 24 24" fill="black"><path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.9-.32-1.98-.23-2.81.33-.85.51-1.44 1.43-1.58 2.41-.14.96.13 1.98.74 2.73.61.77 1.55 1.24 2.52 1.33 1.05.08 2.14-.26 2.89-1.01.76-.73 1.21-1.77 1.25-2.83.03-4.13.01-8.26.02-12.39Z"/></svg>
            </div>
            <span className="font-pixel text-3xl text-white tracking-widest group-hover:text-neon-cyan animate-glow-nav transition-all">ONLY<span className="text-neon-pink">_GOHAN</span></span>
          </a>
        </div>

        <ul className="hidden md:flex items-center gap-8 font-pixel text-xl tracking-wide">
          {/* WALLPAPERS Dropdown */}
          <li 
            className="relative"
            ref={wallpapersRef}
            onMouseEnter={() => setShowWallpapersDropdown(true)}
            onMouseLeave={() => setShowWallpapersDropdown(false)}
          >
            <Magnetic>
              <button 
                className="hover:text-neon-cyan hover:underline decoration-wavy underline-offset-4 transition-all cursor-pointer p-2 flex items-center gap-2"
                aria-expanded={showWallpapersDropdown}
                aria-haspopup="true"
              >
                WALLPAPERS <ChevronDown size={16} />
              </button>
            </Magnetic>
            {showWallpapersDropdown && (
              <div className="absolute left-1/2 -translate-x-1/2 mt-2 w-56 rounded-xl shadow-lg bg-card-bg/90 ring-1 ring-white ring-opacity-5 focus:outline-none p-2 z-50 border border-neon-cyan/50 backdrop-blur-md">
                <GlowCard glowColor="blue" customSize={true} className="p-1 rounded-lg">
                  <Link
                    href="/#gallery"
                    onClick={(e) => {
                      e.preventDefault();
                      setShowWallpapersDropdown(false);
                      router.push('/#gallery');
                      if (pathname === '/') {
                        document.getElementById('gallery')?.scrollIntoView({ behavior: 'smooth' });
                      }
                    }}
                    className="block px-4 py-2 text-md text-white hover:text-neon-cyan hover:bg-black/20 rounded-lg transition-colors"
                  >
                    All Wallpapers
                  </Link>
                </GlowCard>
                <GlowCard glowColor="blue" customSize={true} className="p-1 rounded-lg mt-1">
                  <Link
                    href="/wallpapers/desktop-wallpapers"
                    onClick={() => setShowWallpapersDropdown(false)}
                    className="block px-4 py-2 text-md text-white hover:text-neon-cyan hover:bg-black/20 rounded-lg transition-colors"
                  >
                    Desktop Wallpapers
                  </Link>
                </GlowCard>
                <GlowCard glowColor="blue" customSize={true} className="p-1 rounded-lg mt-1">
                  <Link
                    href="/?filter=Mobile+Wallpapers#gallery"
                    onClick={(e) => {
                      e.preventDefault();
                      setShowWallpapersDropdown(false);
                      router.push('/?filter=Mobile+Wallpapers#gallery');
                      if (pathname === '/') {
                        document.getElementById('gallery')?.scrollIntoView({ behavior: 'smooth' });
                      }
                    }}
                    className="block px-4 py-2 text-md text-white hover:text-neon-cyan hover:bg-black/20 rounded-lg transition-colors"
                  >
                    Mobile Wallpapers
                  </Link>
                </GlowCard>
              </div>
            )}
          </li>

          {/* ICONS PFPS Dropdown */}
          <li 
            className="relative"
            ref={iconsRef}
            onMouseEnter={() => setShowIconsDropdown(true)}
            onMouseLeave={() => setShowIconsDropdown(false)}
          >
            <Magnetic>
              <button 
                className="hover:text-neon-cyan hover:underline decoration-wavy underline-offset-4 transition-all cursor-pointer p-2 flex items-center gap-2"
                aria-expanded={showIconsDropdown}
                aria-haspopup="true"
              >
                ICONS PFPS <ChevronDown size={16} />
              </button>
            </Magnetic>
            {showIconsDropdown && (
              <div className="absolute left-1/2 -translate-x-1/2 mt-2 w-56 rounded-xl shadow-lg bg-card-bg/90 ring-1 ring-white ring-opacity-5 focus:outline-none p-2 z-50 border border-neon-purple/50 backdrop-blur-md">
                <GlowCard glowColor="purple" customSize={true} className="p-1 rounded-lg">
                  <Link
                    href="/#icons"
                    onClick={(e) => handleIconsClick(e, 'icons')}
                    className="block px-4 py-2 text-md text-white hover:text-neon-purple hover:bg-black/20 rounded-lg transition-colors"
                  >
                    All Icons
                  </Link>
                </GlowCard>
                <GlowCard glowColor="purple" customSize={true} className="p-1 rounded-lg mt-1">
                  <Link
                    href="/icons"
                    onClick={() => setShowIconsDropdown(false)}
                    className="block px-4 py-2 text-md text-white hover:text-neon-purple hover:bg-black/20 rounded-lg transition-colors"
                  >
                    Profile Pictures
                  </Link>
                </GlowCard>
                <GlowCard glowColor="purple" customSize={true} className="p-1 rounded-lg mt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setShowIconsDropdown(false);
                      handleSoonClick('Pack Icons');
                    }}
                    className="w-full text-left block px-4 py-2 text-md text-white hover:text-neon-purple hover:bg-black/20 rounded-lg transition-colors"
                  >
                    Pack Icons
                  </button>
                </GlowCard>
              </div>
            )}
          </li>

          <li>
            <Magnetic>
              <Link
                href="/blog"
                className="hover:text-neon-pink hover:underline decoration-wavy underline-offset-4 transition-all p-2"
              >
                BLOG
              </Link>
            </Magnetic>
          </li>
          <li>
            <Magnetic>
              <Link
                href="/about"
                className="hover:text-white hover:underline decoration-wavy underline-offset-4 transition-all p-2"
              >
                ABOUT
              </Link>
            </Magnetic>
          </li>
          <li>
            <Magnetic>
              <Link
                href="/guide"
                className="hover:text-neon-cyan hover:underline decoration-wavy underline-offset-4 transition-all p-2"
              >
                GUIDE
              </Link>
            </Magnetic>
          </li>
          <li>
            <Magnetic>
              <Link 
                href="/contact" 
                className="hover:text-orange-400 hover:underline decoration-wavy underline-offset-4 transition-all p-2"
              >
                CONTACT
              </Link>
            </Magnetic>
          </li>
        </ul>

        <button 
          onClick={() => setShowMobileMenu(!showMobileMenu)}
          className="md:hidden text-white hover:text-neon-pink transition-colors"
          aria-label={showMobileMenu ? "Close menu" : "Open menu"}
          aria-expanded={showMobileMenu}
        >
          {showMobileMenu ? <X className="w-8 h-8" /> : <Menu className="w-8 h-8" />}
        </button>

        <Magnetic>
          <a 
            href="https://www.tiktok.com/@noxzx_kb" 
            target="_blank" 
            rel="noopener noreferrer"
            className="hidden md:block font-pixel text-lg bg-neon-cyan text-dark-bg px-6 py-2 hover:bg-white hover:scale-105 transition-all pixel-border-pink"
          >
            TIKTOK
          </a>
        </Magnetic>
      </nav>

      {/* Mobile Menu */}
      {showMobileMenu && (
        <div className="md:hidden fixed inset-0 z-[90] bg-black/90 backdrop-blur-lg">
          <div className="flex flex-col items-center justify-center h-full gap-8 px-4">
            <Link 
              href="/#gallery" 
              onClick={(e) => handleWallpapersClick(e, 'gallery')}
              className="font-pixel text-2xl text-white hover:text-neon-cyan transition-all hover:underline decoration-wavy underline-offset-4"
            >
              WALLPAPERS
            </Link>
            <Link
              href="/#icons"
              onClick={(e) => handleIconsClick(e, 'icons')}
              className="font-pixel text-2xl text-white hover:text-neon-cyan transition-all hover:underline decoration-wavy underline-offset-4"
            >
              ICONS PFPS
            </Link>
            <Link
              href="/wallpapers/desktop-wallpapers"
              onClick={() => setShowMobileMenu(false)}
              className="font-pixel text-2xl text-white hover:text-neon-pink transition-all hover:underline decoration-wavy underline-offset-4"
            >
              Desktop Wallpapers
            </Link>
            <Link
              href="/?filter=Mobile+Wallpapers#gallery"
              onClick={(e) => {
                e.preventDefault();
                setShowMobileMenu(false);
                router.push('/?filter=Mobile+Wallpapers#gallery');
                if (pathname === '/') {
                  document.getElementById('gallery')?.scrollIntoView({ behavior: 'smooth' });
                }
              }}
              className="font-pixel text-2xl text-white hover:text-neon-pink transition-all hover:underline decoration-wavy underline-offset-4"
            >
              Mobile Wallpapers
            </Link>
            <Link
              href="/blog"
              onClick={() => setShowMobileMenu(false)}
              className="font-pixel text-2xl text-white hover:text-neon-pink transition-all hover:underline decoration-wavy underline-offset-4"
            >
              BLOG
            </Link>
            <Link
              href="/about"
              onClick={() => setShowMobileMenu(false)}
              className="font-pixel text-2xl text-white hover:text-white transition-all hover:underline decoration-wavy underline-offset-4"
            >
              ABOUT
            </Link>
            <Link
              href="/guide"
              onClick={() => setShowMobileMenu(false)}
              className="font-pixel text-2xl text-white hover:text-neon-cyan transition-all hover:underline decoration-wavy underline-offset-4"
            >
              GUIDE
            </Link>
            <Link
              href="/contact"
              onClick={() => setShowMobileMenu(false)}
              className="font-pixel text-2xl text-white hover:text-orange-400 transition-all hover:underline decoration-wavy underline-offset-4"
            >
              CONTACT
            </Link>
            <a 
              href="https://www.tiktok.com/@noxzx_kb" 
              target="_blank" 
              rel="noopener noreferrer"
              onClick={() => setShowMobileMenu(false)}
              className="font-pixel text-xl bg-neon-cyan text-dark-bg px-8 py-3 hover:bg-white hover:scale-105 transition-all pixel-border-pink mt-4"
            >
              TIKTOK
            </a>
          </div>
        </div>
      )}

      {/* Soon Modal */}
      {showSoonModal && (
        <div 
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm"
          onClick={() => setShowSoonModal(false)}
          role="dialog"
          aria-modal="true"
        >
          <div 
            className="relative bg-card-bg border-4 border-neon-pink p-12 max-w-md mx-4 transform animate-pulse"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setShowSoonModal(false)}
              className="absolute top-4 right-4 text-white hover:text-neon-pink transition-colors"
              aria-label="Close modal"
            >
              <X size={24} />
            </button>
            <div className="text-center space-y-4">
              <h3 className="font-pixel text-4xl text-neon-cyan mb-4">{soonTitle}</h3>
              <div className="font-pixel text-6xl text-neon-pink tracking-widest">
                SOON
              </div>
              <p className="font-body text-gray-400 text-sm mt-4">
                This section is coming soon!
              </p>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
