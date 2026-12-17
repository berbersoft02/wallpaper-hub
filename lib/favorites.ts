export interface FavoriteRecord {
  id: string | number;
}

function isValidFavoriteRecord(value: unknown): value is FavoriteRecord {
  if (typeof value !== 'object' || value === null || !('id' in value)) {
    return false;
  }
  const id = (value as { id: unknown }).id;
  return (
    (typeof id === 'string' && id.trim().length > 0) ||
    (typeof id === 'number' && Number.isFinite(id))
  );
}

/**
 * Safely parses stored favorites JSON into a deduplicated array of valid items.
 */
export function parseStoredFavorites<T extends FavoriteRecord>(
  raw: string | null
): T[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    const seen = new Set<string>();
    const result: T[] = [];
    for (const item of parsed) {
      if (!isValidFavoriteRecord(item)) continue;
      const key = `${typeof item.id}:${String(item.id)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      result.push(item as T);
    }
    return result;
  } catch {
    return [];
  }
}

/**
 * Serializes favorites list to JSON for localStorage persistence.
 */
export function serializeFavorites<T extends FavoriteRecord>(
  items: readonly T[]
): string {
  return JSON.stringify(items);
}

/**
 * Returns a new favorites array with [item] added if absent or removed if present.
 */
export function toggleFavoriteItem<T extends FavoriteRecord>(
  current: readonly T[],
  item: T
): T[] {
  const exists = current.some((f) => f.id === item.id);
  if (exists) {
    return current.filter((f) => f.id !== item.id);
  }
  return [...current, item];
}

/**
 * Checks whether an item with [id] exists in [items].
 */
export function isFavoriteItem<T extends FavoriteRecord>(
  items: readonly T[],
  id: string | number
): boolean {
  return items.some((f) => f.id === id);
}
