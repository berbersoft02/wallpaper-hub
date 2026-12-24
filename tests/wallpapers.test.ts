import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCatalogApiResponse,
  buildCharacterCounts,
  buildDownloadHref,
  buildGallerySearchParams,
  buildStaticFallbackCatalog,
  buildWallpaperShareUrl,
  extractFolderCharacterName,
  filterAndSearchWallpapers,
  getCollectionHrefForFilter,
  getRelatedCharacters,
  hasActiveGalleryFilters,
  isDesktopWallpaper,
  isVideoAsset,
  parseGalleryQueryState,
  pickRandomWallpaper,
  resolveLightboxIndex,
  transformCharacterCatalog,
  type CharacterData,
} from '../lib/wallpapers';

describe('lib/wallpapers', () => {
  describe('isVideoAsset', () => {
    test('detects mp4, webm, and mov URLs including query params', () => {
      assert.equal(isVideoAsset('https://res.cloudinary.com/demo/video/upload/clip.mp4'), true);
      assert.equal(isVideoAsset('https://res.cloudinary.com/demo/video/upload/clip.WEBM?v=1'), true);
      assert.equal(isVideoAsset('https://res.cloudinary.com/demo/video/upload/clip.mov'), true);
    });

    test('returns false for image URLs', () => {
      assert.equal(isVideoAsset('https://res.cloudinary.com/demo/image/upload/art.jpg'), false);
      assert.equal(isVideoAsset('https://res.cloudinary.com/demo/image/upload/art.webp'), false);
    });
  });

  describe('transformCharacterCatalog', () => {
    const sampleCatalog: CharacterData[] = [
      {
        name: 'Desktop',
        category: 'Special',
        wallpapers: [
          'https://res.cloudinary.com/demo/image/upload/d1.jpg',
          'https://res.cloudinary.com/demo/image/upload/d2.jpg',
        ],
      },
      {
        name: 'Anime Desktop',
        category: 'Special',
        wallpapers: [
          'https://res.cloudinary.com/demo/image/upload/d2.jpg',
          'https://res.cloudinary.com/demo/image/upload/d3.jpg',
        ],
      },
      {
        name: 'Zelda',
        category: 'Anime',
        tags: ['Fantasy'],
        wallpapers: ['https://res.cloudinary.com/demo/image/upload/z1.jpg'],
      },
      {
        name: 'Cyberpunk',
        category: 'Special',
        tags: ['Neon'],
        wallpapers: ['https://res.cloudinary.com/demo/image/upload/c1.jpg'],
      },
      {
        name: 'Frieren',
        category: 'Anime',
        tags: ['Mage'],
        wallpapers: [
          'https://res.cloudinary.com/demo/image/upload/f1.jpg',
          'https://res.cloudinary.com/demo/image/upload/f2.jpg',
        ],
      },
      {
        name: 'Violet Evergarden',
        category: 'Anime',
        tags: ['Drama'],
        wallpapers: ['https://res.cloudinary.com/demo/image/upload/v1.jpg'],
      },
    ];

    test('unifies and deduplicates desktop collections under Desktop Wallpapers', () => {
      const result = transformCharacterCatalog(sampleCatalog);
      const desktopItems = result.wallpapers.filter(
        (w) => w.character === 'Desktop Wallpapers'
      );

      assert.equal(desktopItems.length, 3);
      assert.deepEqual(
        desktopItems.map((w) => w.url),
        [
          'https://res.cloudinary.com/demo/image/upload/d1.jpg',
          'https://res.cloudinary.com/demo/image/upload/d2.jpg',
          'https://res.cloudinary.com/demo/image/upload/d3.jpg',
        ]
      );
      assert.ok(result.specialCollections.includes('Desktop Wallpapers'));
      assert.ok(result.specialCollections.includes('Cyberpunk'));
      assert.deepEqual(result.characters, ['Zelda']);
    });

    test('interleaves priority characters at the end so reversed latest drops surface them first', () => {
      const result = transformCharacterCatalog(sampleCatalog);
      const latest = [...result.wallpapers].reverse();

      // Priority index 0 items appear first after reversing
      assert.equal(latest[0].character, 'Frieren');
      assert.equal(latest[0].url, 'https://res.cloudinary.com/demo/image/upload/f1.jpg');
      assert.equal(latest[1].character, 'Violet Evergarden');
    });
  });

  describe('filterAndSearchWallpapers', () => {
    const sampleCatalog: CharacterData[] = [
      {
        name: 'Frieren',
        category: 'Anime',
        tags: ['Mage', 'Elf'],
        wallpapers: ['https://res.cloudinary.com/demo/image/upload/f1.jpg'],
      },
      {
        name: 'Cyberpunk',
        category: 'Special',
        tags: ['Neon', 'City'],
        wallpapers: ['https://res.cloudinary.com/demo/image/upload/c1.jpg'],
      },
    ];
    const { wallpapers } = transformCharacterCatalog(sampleCatalog);
    const favs = [wallpapers[0]];

    test('returns reversed catalog for All and exact favorites for Favorites', () => {
      const all = filterAndSearchWallpapers(wallpapers, favs, 'All', '');
      assert.equal(all.length, 2);
      assert.equal(all[0].id, wallpapers[1].id);

      const onlyFavs = filterAndSearchWallpapers(wallpapers, favs, 'Favorites', '');
      assert.equal(onlyFavs.length, 1);
      assert.equal(onlyFavs[0].id, favs[0].id);
    });

    test('filters by character name and matches search queries across tags and category', () => {
      const byChar = filterAndSearchWallpapers(wallpapers, favs, 'Cyberpunk', '');
      assert.equal(byChar.length, 1);
      assert.equal(byChar[0].character, 'Cyberpunk');

      const byTag = filterAndSearchWallpapers(wallpapers, favs, 'All', '  elf ');
      assert.equal(byTag.length, 1);
      assert.equal(byTag[0].character, 'Frieren');

      const byCategory = filterAndSearchWallpapers(wallpapers, favs, 'All', 'special');
      assert.equal(byCategory.length, 1);
      assert.equal(byCategory[0].character, 'Cyberpunk');
    });

    test('supports Mobile Wallpapers filter, mediaType filtering, and sortBy options', () => {
      const mixedCatalog: CharacterData[] = [
        {
          name: 'Desktop',
          category: 'Special',
          wallpapers: ['https://res.cloudinary.com/demo/image/upload/desk.jpg'],
        },
        {
          name: 'Frieren',
          category: 'Anime',
          wallpapers: [
            'https://res.cloudinary.com/demo/image/upload/f1.jpg',
            'https://res.cloudinary.com/demo/video/upload/f-live.mp4',
          ],
        },
        {
          name: 'Akane Kurokawa',
          category: 'Anime',
          wallpapers: ['https://res.cloudinary.com/demo/image/upload/a1.jpg'],
        },
      ];
      const { wallpapers: items } = transformCharacterCatalog(mixedCatalog);

      const mobileOnly = filterAndSearchWallpapers(items, [], 'Mobile Wallpapers', '');
      assert.equal(mobileOnly.length, 3);
      assert.ok(mobileOnly.every((w) => !isDesktopWallpaper(w)));

      const videosOnly = filterAndSearchWallpapers(items, [], 'All', '', {
        mediaType: 'video',
      });
      assert.equal(videosOnly.length, 1);
      assert.equal(videosOnly[0].url, 'https://res.cloudinary.com/demo/video/upload/f-live.mp4');

      const imagesOnly = filterAndSearchWallpapers(items, [], 'All', '', {
        mediaType: 'image',
      });
      assert.equal(imagesOnly.length, 3);

      const titleAsc = filterAndSearchWallpapers(items, [], 'All', '', {
        sortBy: 'title-asc',
      });
      assert.deepEqual(
        titleAsc.map((w) => w.title),
        [...titleAsc.map((w) => w.title)].sort((a, b) => a.localeCompare(b))
      );

      const oldestFirst = filterAndSearchWallpapers(items, [], 'All', '', {
        sortBy: 'oldest',
      });
      assert.equal(oldestFirst[0].id, items[0].id);
    });
  });

  describe('buildCharacterCounts & catalog API builders', () => {
    test('buildCharacterCounts computes per-character totals in one pass', () => {
      const { wallpapers } = transformCharacterCatalog([
        {
          name: 'Frieren',
          category: 'Anime',
          wallpapers: [
            'https://res.cloudinary.com/demo/image/upload/f1.jpg',
            'https://res.cloudinary.com/demo/image/upload/f2.jpg',
          ],
        },
        {
          name: 'Elaina',
          category: 'Anime',
          wallpapers: ['https://res.cloudinary.com/demo/image/upload/e1.jpg'],
        },
      ]);

      const counts = buildCharacterCounts(wallpapers);
      assert.equal(counts.get('Frieren'), 2);
      assert.equal(counts.get('Elaina'), 1);
      assert.equal(counts.get('Unknown'), undefined);
    });

    test('extractFolderCharacterName resolves public_id and asset_folder variants', () => {
      assert.equal(
        extractFolderCharacterName(
          { public_id: 'wallpapers/Frieren/1', secure_url: 'https://res.cloudinary.com/demo/image/upload/1.jpg' },
          'wallpapers'
        ),
        'Frieren'
      );
      assert.equal(
        extractFolderCharacterName(
          {
            public_id: 'moved_asset_1',
            asset_folder: 'wallpapers/Shiina Mahiru',
            secure_url: 'https://res.cloudinary.com/demo/image/upload/2.jpg',
          },
          'wallpapers'
        ),
        'Shiina Mahiru'
      );
      assert.equal(
        extractFolderCharacterName(
          {
            public_id: 'pfp_root',
            asset_folder: 'pfps',
            secure_url: 'https://res.cloudinary.com/demo/image/upload/p1.png',
          },
          'pfps',
          'General'
        ),
        'General'
      );
    });

    test('buildCatalogApiResponse merges metadata and buildStaticFallbackCatalog wraps JSON safely', () => {
      const fallbackMeta: CharacterData[] = [
        {
          name: 'Frieren',
          category: 'Anime',
          tags: ['Mage', '4K'],
          wallpapers: ['https://res.cloudinary.com/demo/image/upload/static-f1.jpg'],
        },
      ];

      const live = buildCatalogApiResponse(
        [
          {
            public_id: 'wallpapers/Frieren/live1',
            secure_url: 'https://res.cloudinary.com/demo/image/upload/live-f1.jpg',
          },
        ],
        [
          {
            public_id: 'pfps/Alya/1',
            secure_url: 'https://res.cloudinary.com/demo/image/upload/alya-pfp.png',
          },
        ],
        fallbackMeta
      );

      assert.equal(live.source, 'cloudinary-live-full');
      assert.equal(live.total, 2);
      assert.deepEqual(live.characters[0].tags, ['Mage', '4K']);
      assert.equal(live.pfps[0].name, 'Alya');

      const fallback = buildStaticFallbackCatalog(fallbackMeta);
      assert.equal(fallback.source, 'static-fallback');
      assert.equal(fallback.total, 1);
      assert.equal(fallback.pfps.length, 0);
      assert.equal(fallback.characters[0].name, 'Frieren');
    });
  });

  describe('getRelatedCharacters', () => {
    const characters: CharacterData[] = [
      { name: 'Frieren', category: 'Anime', wallpapers: ['https://res.cloudinary.com/demo/image/upload/f1.jpg'] },
      { name: 'Video Only', category: 'Anime', wallpapers: ['https://res.cloudinary.com/demo/video/upload/v1.mp4'] },
      { name: 'Empty', category: 'Anime', wallpapers: [] },
      { name: 'Akane Kurokawa', category: 'Anime', wallpapers: ['https://res.cloudinary.com/demo/image/upload/a1.jpg'] },
      { name: 'Shiina Mahiru', category: 'Anime', wallpapers: ['https://res.cloudinary.com/demo/image/upload/s1.jpg'] },
      { name: 'Alya Kujou ♡', category: 'Anime', wallpapers: ['https://res.cloudinary.com/demo/image/upload/ak1.jpg'] },
    ];

    test('excludes current slug, empty collections, and video-first collections deterministically', () => {
      const firstRun = getRelatedCharacters(characters, 'frieren', 6);
      const secondRun = getRelatedCharacters(characters, 'frieren', 6);

      assert.deepEqual(firstRun, secondRun);
      assert.equal(firstRun.length, 3);
      assert.ok(firstRun.every((c) => c.name !== 'Frieren' && c.name !== 'Video Only' && c.name !== 'Empty'));
    });

    test('respects limit parameter', () => {
      const limited = getRelatedCharacters(characters, 'frieren', 2);
      assert.equal(limited.length, 2);
      assert.deepEqual(getRelatedCharacters(characters, 'frieren', 0), []);
    });
  });

  describe('buildDownloadHref', () => {
    test('builds safe encoded download URL for images and videos', () => {
      const img = buildDownloadHref(
        'https://res.cloudinary.com/dg8hzm1fp/image/upload/frieren.jpg',
        'Frieren - 4K Edit #1'
      );
      assert.equal(img.filename, 'frieren_4k_edit_1.jpg');
      assert.ok(img.href.startsWith('/api/download?url='));
      assert.ok(img.href.includes('filename=frieren_4k_edit_1.jpg'));

      const vid = buildDownloadHref(
        'https://res.cloudinary.com/dg8hzm1fp/video/upload/loop.mp4',
        'Live Loop'
      );
      assert.equal(vid.filename, 'live_loop.mp4');
    });

    test('supports custom fallback extension for PFPs', () => {
      const pfp = buildDownloadHref(
        'https://res.cloudinary.com/dg8hzm1fp/image/upload/avatar.png',
        'Alya PFP #2',
        'png'
      );
      assert.equal(pfp.filename, 'alya_pfp_2.png');
    });
  });

  describe('gallery URL state helpers', () => {
    test('parseGalleryQueryState parses valid params and falls back safely on invalid values', () => {
      const valid = parseGalleryQueryState(
        new URLSearchParams('filter=Frieren&q=4k&media=video&sort=title-asc&image=Frieren-0')
      );
      assert.deepEqual(valid, {
        filter: 'Frieren',
        searchQuery: '4k',
        mediaType: 'video',
        sortBy: 'title-asc',
        imageId: 'Frieren-0',
      });

      const invalid = parseGalleryQueryState(
        new URLSearchParams('filter=%20%20&media=audio&sort=random&image=')
      );
      assert.deepEqual(invalid, {
        filter: 'All',
        searchQuery: '',
        mediaType: 'all',
        sortBy: 'latest',
        imageId: null,
      });
    });

    test('buildGallerySearchParams omits defaults and preserves unrelated params', () => {
      const initial = new URLSearchParams('utm_source=x&filter=Frieren&q=4k&media=video&sort=oldest&image=Frieren-1');
      const cleared = buildGallerySearchParams(initial, {
        filter: 'All',
        q: '   ',
        media: 'all',
        sort: 'latest',
        image: null,
      });
      assert.equal(cleared.toString(), 'utm_source=x');

      const updated = buildGallerySearchParams(new URLSearchParams('utm_source=x'), {
        filter: 'Mobile Wallpapers',
        q: 'cyber',
        media: 'image',
        sort: 'title-desc',
      });
      assert.equal(
        updated.toString(),
        'utm_source=x&filter=Mobile+Wallpapers&q=cyber&media=image&sort=title-desc'
      );
    });

    test('hasActiveGalleryFilters detects non-default states', () => {
      assert.equal(
        hasActiveGalleryFilters({
          filter: 'All',
          searchQuery: '  ',
          mediaType: 'all',
          sortBy: 'latest',
        }),
        false
      );
      assert.equal(
        hasActiveGalleryFilters({
          filter: 'All',
          searchQuery: 'frieren',
          mediaType: 'all',
          sortBy: 'latest',
        }),
        true
      );
      assert.equal(
        hasActiveGalleryFilters({
          filter: 'All',
          searchQuery: '',
          mediaType: 'video',
          sortBy: 'latest',
        }),
        true
      );
      assert.equal(
        hasActiveGalleryFilters({
          filter: 'All',
          searchQuery: '',
          mediaType: 'all',
          sortBy: 'title-asc',
        }),
        true
      );
    });
  });

  describe('lightbox & discovery helpers', () => {
    test('pickRandomWallpaper handles empty, single, and excluded items deterministically', () => {
      assert.equal(pickRandomWallpaper([]), null);

      const { wallpapers } = transformCharacterCatalog([
        {
          name: 'Frieren',
          category: 'Anime',
          wallpapers: [
            'https://res.cloudinary.com/demo/image/upload/f1.jpg',
            'https://res.cloudinary.com/demo/image/upload/f2.jpg',
          ],
        },
      ]);

      assert.equal(pickRandomWallpaper([wallpapers[0]], wallpapers[0].id)?.id, wallpapers[0].id);
      assert.equal(
        pickRandomWallpaper(wallpapers, wallpapers[0].id, () => 0)?.id,
        wallpapers[1].id
      );
      assert.equal(
        pickRandomWallpaper(wallpapers, undefined, () => 0.99)?.id,
        wallpapers[1].id
      );
    });

    test('resolveLightboxIndex wraps prev and next circularly', () => {
      assert.equal(resolveLightboxIndex(0, 0, 'next'), -1);
      assert.equal(resolveLightboxIndex(0, 5, 'prev'), 4);
      assert.equal(resolveLightboxIndex(2, 5, 'prev'), 1);
      assert.equal(resolveLightboxIndex(4, 5, 'next'), 0);
      assert.equal(resolveLightboxIndex(1, 5, 'next'), 2);
    });

    test('getCollectionHrefForFilter resolves known character routes and ignores aggregates', () => {
      const known = ['Frieren', 'Alya Kujou ♡', 'Desktop Wallpapers'];
      assert.equal(getCollectionHrefForFilter('All', known), null);
      assert.equal(getCollectionHrefForFilter('Favorites', known), null);
      assert.equal(getCollectionHrefForFilter('Mobile Wallpapers', known), null);
      assert.equal(getCollectionHrefForFilter('Unknown', known), null);
      assert.equal(getCollectionHrefForFilter('Frieren', known), '/wallpapers/frieren');
      assert.equal(
        getCollectionHrefForFilter('Desktop Wallpapers', known),
        '/wallpapers/desktop-wallpapers'
      );
      assert.equal(
        getCollectionHrefForFilter('Alya Kujou ♡', known),
        '/wallpapers/alya-kujou-'
      );
    });

    test('buildWallpaperShareUrl preserves active filters while setting image param', () => {
      const url = buildWallpaperShareUrl(
        'https://saidahriken.site/',
        '/',
        'filter=Frieren&sort=title-asc',
        'Frieren-0'
      );
      assert.equal(
        url,
        'https://saidahriken.site/?filter=Frieren&sort=title-asc&image=Frieren-0'
      );
    });
  });
});
