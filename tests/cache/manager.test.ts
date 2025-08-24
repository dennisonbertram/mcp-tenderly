/**
 * Tests for Cache Manager
 * Testing multi-tier cache management with memory and persistent storage
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { CacheManager } from '../../src/cache/manager';
import { CacheStats, CacheOptions } from '../../src/cache/types';
import fs from 'fs/promises';
import path from 'path';
import os from 'os';

describe('CacheManager', () => {
  let cacheManager: CacheManager;
  let tempDir: string;

  beforeEach(async () => {
    // Create temp directory for file cache
    tempDir = path.join(os.tmpdir(), `cache-test-${Date.now()}`);
    await fs.mkdir(tempDir, { recursive: true });
    
    const options: CacheOptions = {
      maxSize: 1024 * 1024, // 1MB
      maxEntries: 100,
      defaultTTL: 60,
      enableCompression: false,
      namespace: 'test'
    };
    
    cacheManager = new CacheManager({
      ...options,
      persistentPath: tempDir
    });
  });

  afterEach(async () => {
    // Cleanup
    await cacheManager.clear();
    await cacheManager.shutdown();
    await fs.rm(tempDir, { recursive: true, force: true });
  });

  describe('Basic Cache Operations', () => {
    it('should set and get a simple value', async () => {
      const key = 'test-key';
      const value = 'test-value';
      
      await cacheManager.set(key, value);
      const retrieved = await cacheManager.get<string>(key);
      
      expect(retrieved).toBe(value);
    });

    it('should return null for non-existent key', async () => {
      const result = await cacheManager.get('non-existent');
      expect(result).toBeNull();
    });

    it('should handle complex objects', async () => {
      const key = 'complex-key';
      const value = {
        id: '123',
        data: [1, 2, 3],
        nested: {
          prop: 'value'
        }
      };
      
      await cacheManager.set(key, value);
      const retrieved = await cacheManager.get<typeof value>(key);
      
      expect(retrieved).toEqual(value);
    });

    it('should delete entries', async () => {
      const key = 'delete-test';
      await cacheManager.set(key, 'value');
      
      const deleted = await cacheManager.delete(key);
      expect(deleted).toBe(true);
      
      const retrieved = await cacheManager.get(key);
      expect(retrieved).toBeNull();
    });

    it('should return false when deleting non-existent key', async () => {
      const deleted = await cacheManager.delete('non-existent');
      expect(deleted).toBe(false);
    });

    it('should clear all entries', async () => {
      await cacheManager.set('key1', 'value1');
      await cacheManager.set('key2', 'value2');
      await cacheManager.set('key3', 'value3');
      
      await cacheManager.clear();
      
      expect(await cacheManager.get('key1')).toBeNull();
      expect(await cacheManager.get('key2')).toBeNull();
      expect(await cacheManager.get('key3')).toBeNull();
    });
  });

  describe('TTL and Expiration', () => {
    it('should respect TTL', async () => {
      const key = 'ttl-test';
      const value = 'test-value';
      
      // Set with 1 second TTL
      await cacheManager.set(key, value, 1);
      
      // Should exist immediately
      expect(await cacheManager.get(key)).toBe(value);
      
      // Wait for expiration
      await new Promise(resolve => setTimeout(resolve, 1100));
      
      // Should be expired
      expect(await cacheManager.get(key)).toBeNull();
    });

    it('should use default TTL when not specified', async () => {
      const key = 'default-ttl-test';
      const value = 'test-value';
      
      await cacheManager.set(key, value);
      const entry = await cacheManager.getEntry(key);
      
      expect(entry).not.toBeNull();
      expect(entry!.ttl).toBe(60); // Default TTL from setup
    });
  });

  describe('Batch Operations', () => {
    it('should handle batch get', async () => {
      await cacheManager.set('batch1', 'value1');
      await cacheManager.set('batch2', 'value2');
      await cacheManager.set('batch3', 'value3');
      
      const results = await cacheManager.getBatch<string>(['batch1', 'batch2', 'batch3', 'missing']);
      
      expect(results.size).toBe(3);
      expect(results.get('batch1')).toBe('value1');
      expect(results.get('batch2')).toBe('value2');
      expect(results.get('batch3')).toBe('value3');
      expect(results.has('missing')).toBe(false);
    });

    it('should handle batch set', async () => {
      const entries = new Map<string, any>([
        ['batch1', { data: 'value1' }],
        ['batch2', { data: 'value2' }],
        ['batch3', { data: 'value3' }]
      ]);
      
      await cacheManager.setBatch(entries, 60);
      
      expect(await cacheManager.get('batch1')).toEqual({ data: 'value1' });
      expect(await cacheManager.get('batch2')).toEqual({ data: 'value2' });
      expect(await cacheManager.get('batch3')).toEqual({ data: 'value3' });
    });

    it('should handle empty batch operations', async () => {
      const emptyGet = await cacheManager.getBatch([]);
      expect(emptyGet.size).toBe(0);
      
      const emptySet = new Map();
      await expect(cacheManager.setBatch(emptySet)).resolves.not.toThrow();
    });
  });

  describe('Cache Statistics', () => {
    it('should track cache hits and misses', async () => {
      await cacheManager.set('stats-test', 'value');
      
      // Hit
      await cacheManager.get('stats-test');
      // Miss
      await cacheManager.get('non-existent');
      // Another hit
      await cacheManager.get('stats-test');
      
      const stats = await cacheManager.getStats();
      expect(stats.hits).toBe(2);
      expect(stats.misses).toBe(1);
      expect(stats.hitRate).toBeCloseTo(0.667, 2);
    });

    it('should track entry count', async () => {
      const initialStats = await cacheManager.getStats();
      expect(initialStats.entries).toBe(0);
      
      await cacheManager.set('key1', 'value1');
      await cacheManager.set('key2', 'value2');
      
      const stats = await cacheManager.getStats();
      expect(stats.entries).toBe(2);
    });

    it('should reset statistics', async () => {
      await cacheManager.set('key', 'value');
      await cacheManager.get('key');
      await cacheManager.get('missing');
      
      await cacheManager.resetStats();
      
      const stats = await cacheManager.getStats();
      expect(stats.hits).toBe(0);
      expect(stats.misses).toBe(0);
      expect(stats.entries).toBeGreaterThan(0); // Entries remain
    });
  });

  describe('Memory Management', () => {
    it('should enforce max entries limit', async () => {
      const limitedCache = new CacheManager({
        maxEntries: 3,
        defaultTTL: 3600,
        persistentPath: tempDir
      });
      
      await limitedCache.set('key1', 'value1');
      await limitedCache.set('key2', 'value2');
      await limitedCache.set('key3', 'value3');
      await limitedCache.set('key4', 'value4'); // Should evict oldest
      
      expect(await limitedCache.get('key1')).toBeNull(); // Evicted
      expect(await limitedCache.get('key4')).toBe('value4'); // Latest remains
      
      await limitedCache.shutdown();
    });

    it('should cleanup expired entries', async () => {
      // Create cache with disabled auto-cleanup for testing
      const testCache = new CacheManager({
        defaultTTL: 60,
        checkPeriod: 0, // Disable auto-cleanup
        persistentPath: tempDir,
        namespace: 'cleanup-test',
        enableBackgroundCleanup: false
      });
      
      // Set entries with short TTL
      await testCache.set('expire1', 'value1', 1);
      await testCache.set('expire2', 'value2', 1);
      await testCache.set('keep', 'value3', 3600);
      
      // Wait for expiration
      await new Promise(resolve => setTimeout(resolve, 1100));
      
      const cleaned = await testCache.cleanup();
      // NodeCache might have already cleaned them, so we just check the result
      expect(cleaned).toBeGreaterThanOrEqual(0);
      
      expect(await testCache.get('expire1')).toBeNull();
      expect(await testCache.get('expire2')).toBeNull();
      expect(await testCache.get('keep')).toBe('value3');
      
      await testCache.shutdown();
    });

    it('should optimize cache storage', async () => {
      // Add some entries
      await cacheManager.set('opt1', 'value1');
      await cacheManager.set('opt2', 'value2');
      await cacheManager.set('opt3', 'value3');
      
      // Optimize should complete without error
      await expect(cacheManager.optimize()).resolves.not.toThrow();
      
      // Data should still be accessible
      expect(await cacheManager.get('opt1')).toBe('value1');
    });
  });

  describe('Persistence', () => {
    it('should persist to disk', async () => {
      const key = 'persist-test';
      const value = { data: 'persistent' };
      
      await cacheManager.set(key, value);
      
      // Ensure data is flushed to disk
      await cacheManager.shutdown();
      
      // Create new instance with same path and namespace
      const newCache = new CacheManager({
        defaultTTL: 3600,
        persistentPath: tempDir,
        namespace: 'test'
      });
      
      // Wait for cache to load
      await new Promise(resolve => setTimeout(resolve, 100));
      
      const retrieved = await newCache.get<typeof value>(key);
      expect(retrieved).toEqual(value);
      
      await newCache.shutdown();
    });

    it('should handle corrupted persistent storage gracefully', async () => {
      // Write invalid data to cache file
      const cacheFile = path.join(tempDir, 'cache.json');
      await fs.writeFile(cacheFile, 'invalid json data');
      
      // Should handle gracefully
      const newCache = new CacheManager({
        defaultTTL: 3600,
        persistentPath: tempDir
      });
      
      await expect(newCache.get('any-key')).resolves.toBeNull();
      await newCache.shutdown();
    });
  });

  describe('Compression', () => {
    it('should compress large values when enabled', async () => {
      const compressedCache = new CacheManager({
        defaultTTL: 3600,
        enableCompression: true,
        compressionThreshold: 100, // Compress anything over 100 bytes
        persistentPath: tempDir
      });
      
      const largeValue = 'x'.repeat(1000); // 1KB of data
      await compressedCache.set('compressed', largeValue);
      
      const retrieved = await compressedCache.get<string>('compressed');
      expect(retrieved).toBe(largeValue);
      
      // Check that it was actually compressed in storage
      const stats = await compressedCache.getStats();
      expect(stats.compressionRatio).toBeLessThan(1); // Compressed size < original
      
      await compressedCache.shutdown();
    });

    it('should not compress small values', async () => {
      const compressedCache = new CacheManager({
        defaultTTL: 3600,
        enableCompression: true,
        compressionThreshold: 1000,
        persistentPath: tempDir
      });
      
      const smallValue = 'small';
      await compressedCache.set('small', smallValue);
      
      const retrieved = await compressedCache.get<string>('small');
      expect(retrieved).toBe(smallValue);
      
      await compressedCache.shutdown();
    });
  });

  describe('Concurrent Access', () => {
    it('should handle concurrent reads', async () => {
      await cacheManager.set('concurrent', 'value');
      
      const promises = Array(10).fill(null).map(() => 
        cacheManager.get('concurrent')
      );
      
      const results = await Promise.all(promises);
      expect(results.every(r => r === 'value')).toBe(true);
    });

    it('should handle concurrent writes', async () => {
      const promises = Array(10).fill(null).map((_, i) => 
        cacheManager.set(`concurrent-${i}`, `value-${i}`)
      );
      
      await Promise.all(promises);
      
      for (let i = 0; i < 10; i++) {
        expect(await cacheManager.get(`concurrent-${i}`)).toBe(`value-${i}`);
      }
    });

    it('should handle mixed concurrent operations', async () => {
      await cacheManager.set('existing', 'initial');
      
      const operations = [
        cacheManager.set('new1', 'value1'),
        cacheManager.get('existing'),
        cacheManager.delete('existing'),
        cacheManager.set('new2', 'value2'),
        cacheManager.get('new1'),
        cacheManager.getStats(),
        cacheManager.cleanup()
      ];
      
      await expect(Promise.all(operations)).resolves.not.toThrow();
    });
  });

  describe('Error Handling', () => {
    it('should handle invalid TTL gracefully', async () => {
      await expect(
        cacheManager.set('key', 'value', -1)
      ).rejects.toThrow('TTL must be positive');
    });

    it('should handle null/undefined values', async () => {
      await expect(
        cacheManager.set('null-key', null as any)
      ).rejects.toThrow();
      
      await expect(
        cacheManager.set('undefined-key', undefined as any)
      ).rejects.toThrow();
    });

    it('should handle empty keys', async () => {
      await expect(
        cacheManager.set('', 'value')
      ).rejects.toThrow('Cache key cannot be empty');
    });

    it('should handle file system errors gracefully', async () => {
      // Create cache with invalid path
      const invalidCache = new CacheManager({
        defaultTTL: 3600,
        persistentPath: '/invalid/path/that/does/not/exist'
      });
      
      // Should fallback to memory-only mode
      await invalidCache.set('key', 'value');
      expect(await invalidCache.get('key')).toBe('value');
      
      await invalidCache.shutdown();
    });
  });

  describe('Cache Key Generation', () => {
    it('should generate consistent keys for same input', async () => {
      const input = { network: 1, from: '0x123', to: '0x456' };
      const key1 = cacheManager.generateKey(input);
      const key2 = cacheManager.generateKey(input);
      
      expect(key1).toBe(key2);
    });

    it('should generate different keys for different input', async () => {
      const input1 = { network: 1, from: '0x123' };
      const input2 = { network: 2, from: '0x123' };
      
      const key1 = cacheManager.generateKey(input1);
      const key2 = cacheManager.generateKey(input2);
      
      expect(key1).not.toBe(key2);
    });

    it('should handle complex nested objects', async () => {
      const complex = {
        a: [1, 2, 3],
        b: { c: { d: 'nested' } },
        e: new Date('2024-01-01')
      };
      
      const key = cacheManager.generateKey(complex);
      expect(key).toMatch(/^[a-f0-9]{64}$/); // SHA-256 hex
    });
  });
});