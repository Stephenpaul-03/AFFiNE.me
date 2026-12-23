import { describe, expect, it, vi } from 'vitest';

import { bindNativeDBApis, type NativeDBApis } from '../db';
import { SqliteIndexerStorage } from './index';

describe('native sqlite indexer search window', () => {
  function setup(total = 0) {
    const indexSearch = vi.fn(async () => ({ total, hits: [] }));
    const indexAggregate = vi.fn(async () => ({
      total,
      buckets: [{ key: 'doc', score: 1, count: total, hits: [] }],
    }));
    bindNativeDBApis({
      indexSearch,
      indexAggregate,
    } as unknown as NativeDBApis);
    const storage = new SqliteIndexerStorage({
      flavour: 'local',
      type: 'workspace',
      id: 'window-test-' + Math.random(),
    });
    return { storage, indexSearch, indexAggregate };
  }

  it('bounds the unlimited startup search even for an empty index', async () => {
    const { storage, indexSearch } = setup();
    const result = await storage.search(
      'doc',
      { type: 'all' },
      {
        pagination: { limit: Infinity },
      }
    );
    expect(indexSearch).toHaveBeenCalledWith(
      expect.any(String),
      'doc',
      { kind: 'all' },
      expect.objectContaining({ limit: 10000, offset: 0 })
    );
    expect(result.pagination).toEqual({
      count: 0,
      limit: 10000,
      skip: 0,
      hasMore: false,
    });
  });

  it('reports remaining results rather than claiming an unlimited search was complete', async () => {
    const { storage, indexSearch } = setup(12000);
    const result = await storage.search(
      'doc',
      { type: 'all' },
      {
        pagination: { limit: Infinity, skip: 9000 },
      }
    );
    expect(indexSearch).toHaveBeenCalledWith(
      expect.any(String),
      'doc',
      { kind: 'all' },
      expect.objectContaining({ limit: 1000, offset: 9000 })
    );
    expect(result.pagination).toEqual({
      count: 12000,
      limit: 1000,
      skip: 9000,
      hasMore: true,
    });
  });

  it('preserves a normal page', async () => {
    const { storage, indexSearch } = setup();
    await storage.search(
      'doc',
      { type: 'all' },
      {
        pagination: { limit: 20, skip: 5 },
      }
    );
    expect(indexSearch).toHaveBeenCalledWith(
      expect.any(String),
      'doc',
      { kind: 'all' },
      expect.objectContaining({ limit: 20, offset: 5 })
    );
  });

  it('bounds aggregate buckets and per-bucket hits', async () => {
    const { storage, indexAggregate } = setup(11000);
    const result = await storage.aggregate('block', { type: 'all' }, 'docId', {
      pagination: { limit: Infinity },
      hits: { pagination: { limit: Infinity, skip: 5 } },
    });
    expect(indexAggregate).toHaveBeenCalledWith(
      expect.any(String),
      'block',
      { kind: 'all' },
      'docId',
      10000,
      0,
      expect.objectContaining({ limit: 9995, offset: 5 })
    );
    expect(result.pagination.hasMore).toBe(true);
    expect(result.buckets[0].hits.pagination.hasMore).toBe(true);
  });

  it('rejects an offset beyond the supported window before calling native code', async () => {
    const { storage, indexSearch } = setup();
    await expect(
      storage.search(
        'doc',
        { type: 'all' },
        {
          pagination: { skip: 10001 },
        }
      )
    ).rejects.toThrow('outside the native search window');
    expect(indexSearch).not.toHaveBeenCalled();
  });
});
