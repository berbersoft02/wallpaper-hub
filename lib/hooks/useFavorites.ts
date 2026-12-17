"use client";

import { useCallback, useSyncExternalStore } from 'react';
import {
  isFavoriteItem,
  parseStoredFavorites,
  serializeFavorites,
  toggleFavoriteItem,
  type FavoriteRecord,
} from '@/lib/favorites';

const FAVORITES_SYNC_EVENT = 'wallpaper-hub:favorites-sync';
const EMPTY_FAVORITES: FavoriteRecord[] = [];
const snapshotCache = new Map<string, { raw: string | null; parsed: FavoriteRecord[] }>();

function readRawStorage(key: string): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function getClientSnapshot<T extends FavoriteRecord>(key: string): T[] {
  const raw = readRawStorage(key);
  const cached = snapshotCache.get(key);
  if (cached && cached.raw === raw) {
    return cached.parsed as T[];
  }
  const parsed = parseStoredFavorites<T>(raw);
  snapshotCache.set(key, { raw, parsed });
  return parsed;
}

function getServerSnapshot<T extends FavoriteRecord>(): T[] {
  return EMPTY_FAVORITES as T[];
}

function subscribeToFavoritesKey(key: string, onStoreChange: () => void): () => void {
  if (typeof window === 'undefined') {
    return () => {};
  }

  const handleStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === key) {
      snapshotCache.delete(key);
      onStoreChange();
    }
  };

  const handleCustomSync = (event: Event) => {
    const customEvent = event as CustomEvent<{ key?: string }>;
    if (!customEvent.detail?.key || customEvent.detail.key === key) {
      onStoreChange();
    }
  };

  window.addEventListener('storage', handleStorage);
  window.addEventListener(FAVORITES_SYNC_EVENT, handleCustomSync);

  return () => {
    window.removeEventListener('storage', handleStorage);
    window.removeEventListener(FAVORITES_SYNC_EVENT, handleCustomSync);
  };
}

export function useFavorites<T extends FavoriteRecord>(key: string) {
  const subscribe = useCallback(
    (onStoreChange: () => void) => subscribeToFavoritesKey(key, onStoreChange),
    [key]
  );
  const getSnapshot = useCallback(() => getClientSnapshot<T>(key), [key]);
  const getServer = useCallback(() => getServerSnapshot<T>(), []);

  const favorites = useSyncExternalStore(subscribe, getSnapshot, getServer);

  const toggleFavorite = useCallback(
    (item: T) => {
      const current = getClientSnapshot<T>(key);
      const next = toggleFavoriteItem(current, item);
      const serialized = serializeFavorites(next);
      snapshotCache.set(key, { raw: serialized, parsed: next });

      if (typeof window !== 'undefined') {
        try {
          window.localStorage.setItem(key, serialized);
        } catch (e) {
          console.error('Failed to persist favorites', e);
        }
        window.dispatchEvent(
          new CustomEvent(FAVORITES_SYNC_EVENT, { detail: { key } })
        );
      }
    },
    [key]
  );

  const isFavorite = useCallback(
    (id: string | number) => isFavoriteItem(favorites, id),
    [favorites]
  );

  return { favorites, toggleFavorite, isFavorite };
}
