/**
 * Tests for Cache Storage Backends
 * Testing memory and file-based storage implementations
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { MemoryStorage, FileStorage, StorageBackend } from '../../src/cache/storage';
import fs from 'fs/promises';
import path from 'path';
import os from 'os';

describe('Cache Storage Backends', () => {
  describe('MemoryStorage', () => {
    let storage: MemoryStorage;

    beforeEach(() => {
      storage = new MemoryStorage({
        maxEntries: 100,
        maxSize: 1024 * 1024 // 1MB
      });
    });

    afterEach(async () => {
      await storage.clear();
    });

    it('should store and retrieve values', async () => {
      await storage.set('key1', { data: 'value1' }, 3600);
      const result = await storage.get('key1');
      
      expect(result).toEqual({ data: 'value1' });
    });

    it('should return null for missing keys', async () => {
      const result = await storage.get('missing');
      expect(result).toBeNull();
    });

    it('should delete values', async () => {
      await storage.set('key1', 'value1', 3600);
      const deleted = await storage.delete('key1');
      
      expect(deleted).toBe(true);
      expect(await storage.get('key1')).toBeNull();
    });

    it('should list all keys', async () => {
      await storage.set('key1', 'value1', 3600);
      await storage.set('key2', 'value2', 3600);
      await storage.set('key3', 'value3', 3600);
      
      const keys = await storage.keys();
      expect(keys).toContain('key1');
      expect(keys).toContain('key2');
      expect(keys).toContain('key3');
      expect(keys).toHaveLength(3);
    });

    it('should clear all entries', async () => {
      await storage.set('key1', 'value1', 3600);
      await storage.set('key2', 'value2', 3600);
      
      await storage.clear();
      
      const keys = await storage.keys();
      expect(keys).toHaveLength(0);
    });

    it('should handle TTL expiration', async () => {
      await storage.set('expire', 'value', 1);
      
      // Should exist immediately
      expect(await storage.get('expire')).toBe('value');
      
      // Wait for expiration
      await new Promise(resolve => setTimeout(resolve, 1100));
      
      // Should be expired
      expect(await storage.get('expire')).toBeNull();
    });

    it('should enforce max entries', async () => {
      const limitedStorage = new MemoryStorage({
        maxEntries: 3
      });
      
      await limitedStorage.set('key1', 'value1', 3600);
      await limitedStorage.set('key2', 'value2', 3600);
      await limitedStorage.set('key3', 'value3', 3600);
      await limitedStorage.set('key4', 'value4', 3600);
      
      const keys = await limitedStorage.keys();
      expect(keys).toHaveLength(3);
      expect(keys).not.toContain('key1'); // Oldest evicted
      expect(keys).toContain('key4'); // Newest kept
    });

    it('should report size correctly', async () => {
      await storage.set('key1', { data: 'test' }, 3600);
      const size = await storage.size();
      expect(size).toBeGreaterThan(0);
    });
  });

  describe('FileStorage', () => {
    let storage: FileStorage;
    let tempDir: string;

    beforeEach(async () => {
      tempDir = path.join(os.tmpdir(), `storage-test-${Date.now()}`);
      await fs.mkdir(tempDir, { recursive: true });
      
      storage = new FileStorage({
        basePath: tempDir,
        namespace: 'test'
      });
    });

    afterEach(async () => {
      await storage.clear();
      await fs.rm(tempDir, { recursive: true, force: true });
    });

    it('should persist and retrieve values', async () => {
      const value = { data: 'persistent', nested: { prop: 'value' } };
      await storage.set('persist-key', value, 3600);
      
      const retrieved = await storage.get('persist-key');
      expect(retrieved).toEqual(value);
    });

    it('should survive instance recreation', async () => {
      await storage.set('persist', { data: 'value' }, 3600);
      
      // Create new instance
      const newStorage = new FileStorage({
        basePath: tempDir,
        namespace: 'test'
      });
      
      const retrieved = await newStorage.get('persist');
      expect(retrieved).toEqual({ data: 'value' });
    });

    it('should handle concurrent writes', async () => {
      const promises = [];
      for (let i = 0; i < 10; i++) {
        promises.push(storage.set(`key${i}`, `value${i}`, 3600));
      }
      
      await Promise.all(promises);
      
      for (let i = 0; i < 10; i++) {
        expect(await storage.get(`key${i}`)).toBe(`value${i}`);
      }
    });

    it('should handle corrupted files gracefully', async () => {
      const cacheFile = path.join(tempDir, 'test-cache.json');
      await fs.writeFile(cacheFile, 'invalid json');
      
      // Should handle gracefully
      expect(await storage.get('any-key')).toBeNull();
      
      // Should be able to write new data
      await storage.set('new-key', 'new-value', 3600);
      expect(await storage.get('new-key')).toBe('new-value');
    });

    it('should compress large values', async () => {
      const largeValue = 'x'.repeat(10000);
      await storage.set('large', largeValue, 3600);
      
      const retrieved = await storage.get('large');
      expect(retrieved).toBe(largeValue);
      
      // Check file size is smaller than original
      const files = await fs.readdir(tempDir);
      const cacheFile = files.find(f => f.endsWith('.json'));
      if (cacheFile) {
        const stats = await fs.stat(path.join(tempDir, cacheFile));
        expect(stats.size).toBeLessThan(10000);
      }
    });

    it('should handle special characters in keys', async () => {
      const specialKey = 'key/with\\special:chars*?<>|';
      await storage.set(specialKey, 'value', 3600);
      
      const retrieved = await storage.get(specialKey);
      expect(retrieved).toBe('value');
    });

    it('should cleanup expired entries', async () => {
      await storage.set('expire1', 'value1', 1);
      await storage.set('expire2', 'value2', 1);
      await storage.set('keep', 'value3', 3600);
      
      // Wait for expiration
      await new Promise(resolve => setTimeout(resolve, 1100));
      
      const cleaned = await storage.cleanup();
      expect(cleaned).toBe(2);
      
      expect(await storage.get('expire1')).toBeNull();
      expect(await storage.get('expire2')).toBeNull();
      expect(await storage.get('keep')).toBe('value3');
    });
  });

  describe('StorageBackend Interface', () => {
    const testBackend = (createStorage: () => StorageBackend) => {
      let storage: StorageBackend;

      beforeEach(() => {
        storage = createStorage();
      });

      afterEach(async () => {
        await storage.clear();
      });

      it('should implement all required methods', () => {
        expect(storage.get).toBeDefined();
        expect(storage.set).toBeDefined();
        expect(storage.delete).toBeDefined();
        expect(storage.clear).toBeDefined();
        expect(storage.keys).toBeDefined();
        expect(storage.size).toBeDefined();
        expect(storage.cleanup).toBeDefined();
      });

      it('should handle basic CRUD operations', async () => {
        // Create
        await storage.set('test', 'value', 3600);
        
        // Read
        expect(await storage.get('test')).toBe('value');
        
        // Update
        await storage.set('test', 'updated', 3600);
        expect(await storage.get('test')).toBe('updated');
        
        // Delete
        await storage.delete('test');
        expect(await storage.get('test')).toBeNull();
      });
    };

    describe('MemoryStorage as StorageBackend', () => {
      testBackend(() => new MemoryStorage());
    });

    describe('FileStorage as StorageBackend', () => {
      const tempDir = path.join(os.tmpdir(), `backend-test-${Date.now()}`);
      
      beforeEach(async () => {
        await fs.mkdir(tempDir, { recursive: true });
      });

      afterEach(async () => {
        await fs.rm(tempDir, { recursive: true, force: true });
      });

      testBackend(() => new FileStorage({ basePath: tempDir }));
    });
  });
});