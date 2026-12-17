import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  isFavoriteItem,
  parseStoredFavorites,
  serializeFavorites,
  toggleFavoriteItem,
} from '../lib/favorites';

interface SampleFav {
  id: string | number;
  title: string;
}

describe('lib/favorites', () => {
  describe('parseStoredFavorites', () => {
    test('returns empty array for null, empty, malformed, or non-array JSON', () => {
      assert.deepEqual(parseStoredFavorites(null), []);
      assert.deepEqual(parseStoredFavorites(''), []);
      assert.deepEqual(parseStoredFavorites('{not-json'), []);
      assert.deepEqual(parseStoredFavorites('{"id":"1"}'), []);
      assert.deepEqual(parseStoredFavorites('"hello"'), []);
    });

    test('filters invalid entries and deduplicates by id type and value', () => {
      const raw = JSON.stringify([
        null,
        42,
        { title: 'missing id' },
        { id: '   ', title: 'blank string id' },
        { id: Number.NaN, title: 'nan id' },
        { id: 'frieren-1', title: 'Frieren 1' },
        { id: 'frieren-1', title: 'Duplicate Frieren 1' },
        { id: 7, title: 'Numeric ID' },
      ]);

      const parsed = parseStoredFavorites<SampleFav>(raw);
      assert.deepEqual(parsed, [
        { id: 'frieren-1', title: 'Frieren 1' },
        { id: 7, title: 'Numeric ID' },
      ]);
    });
  });

  describe('toggleFavoriteItem & isFavoriteItem', () => {
    test('adds absent items, removes existing items immutably, and checks membership', () => {
      const first: SampleFav = { id: 'w1', title: 'First' };
      const second: SampleFav = { id: 2, title: 'Second' };

      const afterAddOne = toggleFavoriteItem([], first);
      assert.deepEqual(afterAddOne, [first]);
      assert.equal(isFavoriteItem(afterAddOne, 'w1'), true);
      assert.equal(isFavoriteItem(afterAddOne, 2), false);

      const afterAddTwo = toggleFavoriteItem(afterAddOne, second);
      assert.deepEqual(afterAddTwo, [first, second]);
      assert.equal(isFavoriteItem(afterAddTwo, 2), true);

      const afterRemoveOne = toggleFavoriteItem(afterAddTwo, first);
      assert.deepEqual(afterRemoveOne, [second]);
      assert.equal(isFavoriteItem(afterRemoveOne, 'w1'), false);
    });
  });

  describe('serializeFavorites', () => {
    test('round-trips valid favorites list cleanly', () => {
      const items: SampleFav[] = [
        { id: 'a1', title: 'Alpha' },
        { id: 99, title: 'Ninety Nine' },
      ];
      const serialized = serializeFavorites(items);
      assert.deepEqual(parseStoredFavorites<SampleFav>(serialized), items);
    });
  });
});
