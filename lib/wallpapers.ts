import { slugify } from './utils';

export interface WallpaperItem {
  id: string;
  url: string;
  character: string;
  title: string;
  category: string;
  tags?: string[];
}

export interface CharacterData {
  name: string;
  category: string;
  wallpapers: string[];
  tags?: string[];
}

export interface CatalogTransformResult {
  wallpapers: WallpaperItem[];
  characters: string[];
  specialCollections: string[];
}

export type WallpaperMediaType = 'all' | 'image' | 'video';
export type WallpaperSortOrder = 'latest' | 'oldest' | 'title-asc' | 'title-desc';

export interface WallpaperFilterOptions {
  mediaType?: WallpaperMediaType;
  sortBy?: WallpaperSortOrder;
}

export interface GalleryQueryState {
  filter: string;
  searchQuery: string;
  mediaType: WallpaperMediaType;
  sortBy: WallpaperSortOrder;
  imageId: string | null;
}

export interface GalleryQueryPatch {
  filter?: string;
  q?: string;
  media?: WallpaperMediaType;
  sort?: WallpaperSortOrder;
  image?: string | null;
}

const VALID_MEDIA_TYPES = new Set<WallpaperMediaType>(['all', 'image', 'video']);
const VALID_SORT_ORDERS = new Set<WallpaperSortOrder>([
  'latest',
  'oldest',
  'title-asc',
  'title-desc',
]);

export interface CloudinaryAssetResource {
  public_id: string;
  secure_url: string;
  resource_type?: string;
  asset_folder?: string;
}

export interface PfpCollection {
  name: string;
  icons: string[];
}

export interface CatalogApiResponse {
  characters: CharacterData[];
  pfps: PfpCollection[];
  source: 'cloudinary-live-full' | 'static-fallback';
  total: number;
  debug: {
    imagesFound: number;
    pfpsFound: number;
  };
}

export const PRIORITY_CHARACTER_NAMES = [
  'Frieren',
  'Violet Evergarden',
  'Shiina Mahiru',
  'Alya Kujou ♡',
  'Shikimori Micchon',
  'Mixed',
] as const;

const VIDEO_EXT_REGEX = /\.(mp4|webm|mov)(\?.*)?$/i;

/**
 * Returns true when the given asset URL points to a supported video format.
 */
export function isVideoAsset(url: string): boolean {
  return VIDEO_EXT_REGEX.test(url);
}

/**
 * Returns true when a wallpaper item belongs to a desktop / horizontal collection.
 */
export function isDesktopWallpaper(
  item: Pick<WallpaperItem, 'character' | 'title'>
): boolean {
  return (
    item.character.toLowerCase().includes('desktop') ||
    item.title.toLowerCase().includes('desktop')
  );
}

/**
 * Builds an O(1) lookup map of wallpaper counts keyed by character/collection name.
 */
export function buildCharacterCounts(
  wallpapers: WallpaperItem[]
): Map<string, number> {
  const counts = new Map<string, number>();
  for (const wp of wallpapers) {
    counts.set(wp.character, (counts.get(wp.character) ?? 0) + 1);
  }
  return counts;
}

/**
 * Extracts a collection/character folder name from a Cloudinary resource's
 * public_id or asset_folder under the given root folder.
 */
export function extractFolderCharacterName(
  resource: CloudinaryAssetResource,
  rootFolder: 'wallpapers' | 'pfps',
  rootFallbackName?: string
): string {
  const pathParts = resource.public_id.split('/');
  if (pathParts.length >= 2) {
    return pathParts[1];
  }

  if (resource.asset_folder) {
    const folderParts = resource.asset_folder.split('/');
    if (folderParts.length >= 2 && folderParts[0] === rootFolder) {
      return folderParts[1];
    }
    if (
      rootFallbackName &&
      folderParts.length === 1 &&
      folderParts[0] === rootFolder
    ) {
      return rootFallbackName;
    }
  }

  return '';
}

/**
 * Builds the /api/wallpapers response payload from live Cloudinary resources
 * merged with static metadata (categories and tags).
 */
export function buildCatalogApiResponse(
  allResources: CloudinaryAssetResource[],
  pfpsResources: CloudinaryAssetResource[],
  fallbackCharacters: CharacterData[]
): CatalogApiResponse {
  const charactersMap = new Map<string, string[]>();
  const characterMeta = new Map<string, CharacterData>();

  for (const char of fallbackCharacters) {
    characterMeta.set(char.name, char);
  }

  for (const resource of allResources) {
    const charName = extractFolderCharacterName(resource, 'wallpapers');
    if (!charName) continue;
    const existing = charactersMap.get(charName);
    if (existing) {
      existing.push(resource.secure_url);
    } else {
      charactersMap.set(charName, [resource.secure_url]);
    }
  }

  const characters: CharacterData[] = Array.from(charactersMap.entries()).map(
    ([name, wallpapers]) => {
      const meta = characterMeta.get(name);
      return {
        name,
        category: meta?.category || 'Anime',
        tags: meta?.tags || [],
        wallpapers,
      };
    }
  );

  const pfpsMap = new Map<string, string[]>();
  for (const resource of pfpsResources) {
    const charName = extractFolderCharacterName(resource, 'pfps', 'General');
    if (!charName) continue;
    const existing = pfpsMap.get(charName);
    if (existing) {
      existing.push(resource.secure_url);
    } else {
      pfpsMap.set(charName, [resource.secure_url]);
    }
  }

  const pfps: PfpCollection[] = Array.from(pfpsMap.entries()).map(
    ([name, icons]) => ({
      name,
      icons,
    })
  );

  return {
    characters,
    pfps,
    source: 'cloudinary-live-full',
    total: allResources.length + pfpsResources.length,
    debug: {
      imagesFound: allResources.length,
      pfpsFound: pfpsResources.length,
    },
  };
}

/**
 * Builds a resilient static fallback response from bundled wallpapers.json
 * when Cloudinary credentials are missing or the upstream API fails.
 */
export function buildStaticFallbackCatalog(
  fallbackCharacters: CharacterData[]
): CatalogApiResponse {
  const characters = fallbackCharacters.map((c) => ({
    name: c.name,
    category: c.category || 'Anime',
    tags: c.tags || [],
    wallpapers: [...c.wallpapers],
  }));
  const imagesFound = characters.reduce(
    (sum, c) => sum + c.wallpapers.length,
    0
  );

  return {
    characters,
    pfps: [],
    source: 'static-fallback',
    total: imagesFound,
    debug: {
      imagesFound,
      pfpsFound: 0,
    },
  };
}

/**
 * Transforms raw character catalog entries into a flattened wallpaper list
 * with unified Desktop Wallpapers, sorted category collections, and reverse-interleaved
 * priority character drops.
 */
export function transformCharacterCatalog(
  charactersData: CharacterData[]
): CatalogTransformResult {
  const allWallpapers: WallpaperItem[] = [];
  const animeNames: string[] = [];
  const specialNames: string[] = [];

  const prioritySet = new Set<string>(PRIORITY_CHARACTER_NAMES);
  const priorityChars = charactersData.filter((c) => prioritySet.has(c.name));
  const otherChars = charactersData.filter((c) => !prioritySet.has(c.name));

  const desktopWallpapers: string[] = [];
  const desktopSeen = new Set<string>();
  charactersData.forEach((char) => {
    if (char.name.toLowerCase().includes('desktop') || char.name === 'Desktop') {
      char.wallpapers.forEach((url) => {
        if (!desktopSeen.has(url)) {
          desktopSeen.add(url);
          desktopWallpapers.push(url);
        }
      });
    }
  });

  if (desktopWallpapers.length > 0) {
    specialNames.push('Desktop Wallpapers');
    desktopWallpapers.forEach((url, i) => {
      allWallpapers.push({
        id: `desktop-unified-${i}`,
        url,
        character: 'Desktop Wallpapers',
        title: `PC Wallpaper - ${i + 1}`,
        category: 'Special',
        tags: ['4K', 'Desktop', 'PC', 'Horizontal'],
      });
    });
  }

  otherChars.forEach((char) => {
    if (!char.name.toLowerCase().includes('desktop')) {
      if (char.category === 'Special') {
        specialNames.push(char.name);
      } else {
        animeNames.push(char.name);
      }

      char.wallpapers.forEach((url, i) => {
        allWallpapers.push({
          id: `${char.name}-${i}`,
          url,
          character: char.name,
          title: `${char.name} - ${i + 1}`,
          category: char.category || 'Anime',
          tags: char.tags || [],
        });
      });
    }
  });

  const priorityDataList = PRIORITY_CHARACTER_NAMES.map((name) =>
    priorityChars.find((c) => c.name === name)
  ).filter((c): c is CharacterData => Boolean(c));

  const maxLength = Math.max(...priorityDataList.map((c) => c.wallpapers.length), 0);

  for (let i = maxLength - 1; i >= 0; i--) {
    for (let j = priorityDataList.length - 1; j >= 0; j--) {
      const char = priorityDataList[j];
      if (char.wallpapers[i]) {
        allWallpapers.push({
          id: `${char.name}-${i}`,
          url: char.wallpapers[i],
          character: char.name,
          title: `${char.name} - ${i + 1}`,
          category: char.category || 'Anime',
          tags: char.tags || [],
        });
      }
    }
  }

  return {
    wallpapers: allWallpapers,
    characters: Array.from(new Set(animeNames)).sort(),
    specialCollections: Array.from(new Set(specialNames)).sort(),
  };
}

/**
 * Filters, searches, and sorts wallpapers by collection tab, favorites,
 * mobile/desktop orientation, media format, and sort order.
 */
export function filterAndSearchWallpapers(
  wallpapers: WallpaperItem[],
  favorites: WallpaperItem[],
  filter: string,
  searchQuery: string,
  options: WallpaperFilterOptions = {}
): WallpaperItem[] {
  const { mediaType = 'all', sortBy = 'latest' } = options;
  let filtered: WallpaperItem[];

  if (filter === 'All') {
    filtered = [...wallpapers].reverse();
  } else if (filter === 'Favorites') {
    filtered = [...favorites];
  } else if (filter === 'Mobile Wallpapers') {
    filtered = wallpapers.filter((w) => !isDesktopWallpaper(w)).reverse();
  } else {
    filtered = wallpapers.filter((w) => w.character === filter).reverse();
  }

  if (mediaType === 'image') {
    filtered = filtered.filter((w) => !isVideoAsset(w.url));
  } else if (mediaType === 'video') {
    filtered = filtered.filter((w) => isVideoAsset(w.url));
  }

  const trimmedQuery = searchQuery.trim().toLowerCase();
  if (trimmedQuery !== '') {
    filtered = filtered.filter(
      (w) =>
        w.character.toLowerCase().includes(trimmedQuery) ||
        w.title.toLowerCase().includes(trimmedQuery) ||
        w.category.toLowerCase().includes(trimmedQuery) ||
        w.tags?.some((t) => t.toLowerCase().includes(trimmedQuery))
    );
  }

  if (sortBy === 'oldest') {
    filtered = [...filtered].reverse();
  } else if (sortBy === 'title-asc') {
    filtered = [...filtered].sort((a, b) => a.title.localeCompare(b.title));
  } else if (sortBy === 'title-desc') {
    filtered = [...filtered].sort((a, b) => b.title.localeCompare(a.title));
  }

  return filtered;
}

function deterministicHash(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/**
 * Deterministically selects related characters with image previews,
 * avoiding impure Math.random() calls during React rendering.
 */
export function getRelatedCharacters(
  characters: CharacterData[],
  currentSlug: string,
  limit = 6
): CharacterData[] {
  if (limit <= 0) return [];

  return characters
    .filter((c) => slugify(c.name) !== currentSlug)
    .filter((c) => c.wallpapers.length > 0 && !isVideoAsset(c.wallpapers[0]))
    .map((c) => ({
      char: c,
      score: deterministicHash(`${currentSlug}:${c.name}`),
    }))
    .sort((a, b) => a.score - b.score || a.char.name.localeCompare(b.char.name))
    .slice(0, limit)
    .map((entry) => entry.char);
}

/**
 * Builds a sanitized /api/download URL and normalized download filename.
 */
export function buildDownloadHref(
  url: string,
  title: string,
  fallbackExt = 'jpg'
): { href: string; filename: string } {
  const ext = isVideoAsset(url) ? 'mp4' : fallbackExt;
  const safeBase =
    title
      .replace(/[^a-z0-9]/gi, '_')
      .replace(/_+/g, '_')
      .replace(/^_|_$/g, '')
      .toLowerCase() || 'wallpaper';
  const filename = `${safeBase}.${ext}`;

  return {
    filename,
    href: `/api/download?url=${encodeURIComponent(url)}&filename=${encodeURIComponent(filename)}`,
  };
}

/**
 * Parses and validates gallery filter/search/sort/lightbox parameters from URLSearchParams.
 */
export function parseGalleryQueryState(
  params: Pick<URLSearchParams, 'get'>
): GalleryQueryState {
  const rawFilter = params.get('filter')?.trim();
  const rawMedia = params.get('media')?.trim() as WallpaperMediaType | undefined;
  const rawSort = params.get('sort')?.trim() as WallpaperSortOrder | undefined;
  const rawImage = params.get('image')?.trim();

  return {
    filter: rawFilter || 'All',
    searchQuery: params.get('q') ?? '',
    mediaType: rawMedia && VALID_MEDIA_TYPES.has(rawMedia) ? rawMedia : 'all',
    sortBy: rawSort && VALID_SORT_ORDERS.has(rawSort) ? rawSort : 'latest',
    imageId: rawImage || null,
  };
}

/**
 * Builds updated URLSearchParams for gallery state, omitting default values to keep URLs clean.
 */
export function buildGallerySearchParams(
  currentParams: Pick<URLSearchParams, 'toString'>,
  patch: GalleryQueryPatch
): URLSearchParams {
  const next = new URLSearchParams(currentParams.toString());

  if ('filter' in patch) {
    const cleanFilter = patch.filter?.trim();
    if (!cleanFilter || cleanFilter === 'All') {
      next.delete('filter');
    } else {
      next.set('filter', cleanFilter);
    }
  }

  if ('q' in patch) {
    const rawQuery = patch.q ?? '';
    if (rawQuery.trim() === '') {
      next.delete('q');
    } else {
      next.set('q', rawQuery);
    }
  }

  if ('media' in patch) {
    if (!patch.media || patch.media === 'all' || !VALID_MEDIA_TYPES.has(patch.media)) {
      next.delete('media');
    } else {
      next.set('media', patch.media);
    }
  }

  if ('sort' in patch) {
    if (!patch.sort || patch.sort === 'latest' || !VALID_SORT_ORDERS.has(patch.sort)) {
      next.delete('sort');
    } else {
      next.set('sort', patch.sort);
    }
  }

  if ('image' in patch) {
    const cleanImage = patch.image?.trim();
    if (!cleanImage) {
      next.delete('image');
    } else {
      next.set('image', cleanImage);
    }
  }

  return next;
}

/**
 * Returns true when any non-default gallery filter, search query, media type, or sort order is active.
 */
export function hasActiveGalleryFilters(
  state: Pick<GalleryQueryState, 'filter' | 'searchQuery' | 'mediaType' | 'sortBy'>
): boolean {
  return (
    state.filter !== 'All' ||
    state.searchQuery.trim() !== '' ||
    state.mediaType !== 'all' ||
    state.sortBy !== 'latest'
  );
}

/**
 * Picks a random wallpaper from the candidate list, avoiding `excludeId` when
 * more than one item is available.
 */
export function pickRandomWallpaper(
  items: WallpaperItem[],
  excludeId?: string,
  randomFn: () => number = Math.random
): WallpaperItem | null {
  if (items.length === 0) return null;
  if (items.length === 1) return items[0];

  const pool =
    excludeId !== undefined
      ? items.filter((item) => item.id !== excludeId)
      : items;
  const candidates = pool.length > 0 ? pool : items;
  const clamped = Math.max(0, Math.min(0.999999, randomFn()));
  const index = Math.min(
    candidates.length - 1,
    Math.floor(clamped * candidates.length)
  );
  return candidates[index] ?? null;
}

/**
 * Computes the next or previous circular index for Lightbox navigation.
 */
export function resolveLightboxIndex(
  currentIndex: number,
  total: number,
  direction: 'prev' | 'next'
): number {
  if (total <= 0) return -1;
  if (direction === 'prev') {
    return currentIndex > 0 ? currentIndex - 1 : total - 1;
  }
  return currentIndex < total - 1 ? currentIndex + 1 : 0;
}

const AGGREGATE_GALLERY_FILTERS = new Set([
  'All',
  'Favorites',
  'Mobile Wallpapers',
]);

/**
 * Resolves a dedicated `/wallpapers/<slug>` collection route for an active
 * Gallery character or special collection filter, or returns `null` for
 * aggregate filters and unknown collections.
 */
export function getCollectionHrefForFilter(
  filter: string,
  knownCharacterNames: readonly string[]
): string | null {
  const trimmed = filter.trim();
  if (!trimmed || AGGREGATE_GALLERY_FILTERS.has(trimmed)) {
    return null;
  }

  const targetSlug = slugify(trimmed);
  if (!targetSlug) return null;

  const matched = knownCharacterNames.find(
    (name) => name === trimmed || slugify(name) === targetSlug
  );
  if (!matched) return null;

  return `/wallpapers/${slugify(matched)}`;
}

/**
 * Builds a shareable absolute or relative URL pointing to a specific wallpaper
 * in the Lightbox while preserving active filter/search query parameters.
 */
export function buildWallpaperShareUrl(
  origin: string,
  pathname: string,
  search: string,
  imageId: string
): string {
  const params = buildGallerySearchParams(new URLSearchParams(search), {
    image: imageId,
  });
  const query = params.toString();
  const base = `${origin.replace(/\/$/, '')}${pathname}`;
  return query ? `${base}?${query}` : base;
}
