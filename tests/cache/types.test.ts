/**
 * Tests for Cache Management Types
 * Testing cache interfaces, validation, and factory functions
 */

import { describe, it, expect } from 'vitest';
import { z } from 'zod';
import {
  CacheEntry,
  CacheStats,
  CacheOptions,
  CacheEntrySchema,
  CacheStatsSchema,
  CacheOptionsSchema,
  createCacheEntry,
  createCacheStats,
  createCacheOptions,
  validateCacheEntry,
  isCacheExpired,
  calculateExpiryTime
} from '../../src/cache/types';

describe('Cache Management Types', () => {
  describe('CacheEntry Interface', () => {
    it('should accept valid cache entry with string value', () => {
      const entry: CacheEntry<string> = {
        key: 'test-key',
        value: 'test-value',
        ttl: 3600,
        createdAt: new Date('2024-01-01T00:00:00Z'),
        expiresAt: new Date('2024-01-01T01:00:00Z'),
        hits: 0
      };

      expect(entry).toBeDefined();
      expect(entry.key).toBe('test-key');
      expect(entry.value).toBe('test-value');
      expect(entry.ttl).toBe(3600);
    });

    it('should accept cache entry with complex object value', () => {
      interface ComplexData {
        id: string;
        data: number[];
      }

      const entry: CacheEntry<ComplexData> = {
        key: 'complex-key',
        value: {
          id: 'abc123',
          data: [1, 2, 3, 4, 5]
        },
        ttl: 7200,
        createdAt: new Date(),
        expiresAt: new Date(Date.now() + 7200000),
        hits: 5
      };

      expect(entry.value.id).toBe('abc123');
      expect(entry.value.data).toHaveLength(5);
      expect(entry.hits).toBe(5);
    });

    it('should validate cache entry with Zod', () => {
      const entry = {
        key: 'test-key',
        value: { test: 'data' },
        ttl: 3600,
        createdAt: '2024-01-01T00:00:00Z',
        expiresAt: '2024-01-01T01:00:00Z',
        hits: 0
      };

      const result = CacheEntrySchema.safeParse(entry);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.createdAt).toBeInstanceOf(Date);
        expect(result.data.expiresAt).toBeInstanceOf(Date);
      }
    });

    it('should reject invalid TTL', () => {
      const invalidEntry = {
        key: 'test-key',
        value: 'test-value',
        ttl: -100, // Invalid negative TTL
        createdAt: new Date(),
        expiresAt: new Date(),
        hits: 0
      };

      const result = CacheEntrySchema.safeParse(invalidEntry);
      expect(result.success).toBe(false);
    });

    it('should reject empty key', () => {
      const invalidEntry = {
        key: '',
        value: 'test-value',
        ttl: 3600,
        createdAt: new Date(),
        expiresAt: new Date(),
        hits: 0
      };

      const result = CacheEntrySchema.safeParse(invalidEntry);
      expect(result.success).toBe(false);
    });
  });

  describe('CacheStats Interface', () => {
    it('should accept valid cache statistics', () => {
      const stats: CacheStats = {
        hits: 100,
        misses: 20,
        entries: 50,
        size: 1024000, // 1MB
        hitRate: 0.833,
        lastReset: new Date('2024-01-01T00:00:00Z')
      };

      expect(stats).toBeDefined();
      expect(stats.hits).toBe(100);
      expect(stats.misses).toBe(20);
      expect(stats.hitRate).toBeCloseTo(0.833, 3);
    });

    it('should validate cache stats with Zod', () => {
      const stats = {
        hits: 100,
        misses: 20,
        entries: 50,
        size: 1024000,
        hitRate: 0.833,
        lastReset: '2024-01-01T00:00:00Z'
      };

      const result = CacheStatsSchema.safeParse(stats);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.lastReset).toBeInstanceOf(Date);
      }
    });

    it('should reject invalid hit rate', () => {
      const invalidStats = {
        hits: 100,
        misses: 20,
        entries: 50,
        size: 1024000,
        hitRate: 1.5, // Invalid > 1
        lastReset: new Date()
      };

      const result = CacheStatsSchema.safeParse(invalidStats);
      expect(result.success).toBe(false);
    });
  });

  describe('CacheOptions Interface', () => {
    it('should accept valid cache options', () => {
      const options: CacheOptions = {
        maxSize: 10485760, // 10MB
        maxEntries: 1000,
        defaultTTL: 3600,
        checkPeriod: 600,
        enableCompression: true,
        namespace: 'tenderly'
      };

      expect(options).toBeDefined();
      expect(options.maxSize).toBe(10485760);
      expect(options.enableCompression).toBe(true);
      expect(options.namespace).toBe('tenderly');
    });

    it('should validate cache options with Zod', () => {
      const options = {
        maxSize: 10485760,
        maxEntries: 1000,
        defaultTTL: 3600,
        checkPeriod: 600,
        enableCompression: false
      };

      const result = CacheOptionsSchema.safeParse(options);
      expect(result.success).toBe(true);
    });

    it('should accept minimal cache options', () => {
      const options = {};
      const result = CacheOptionsSchema.safeParse(options);
      expect(result.success).toBe(true);
    });
  });

  describe('Factory Functions', () => {
    describe('createCacheEntry', () => {
      it('should create cache entry with calculated expiry', () => {
        const now = new Date('2024-01-01T00:00:00Z');
        const entry = createCacheEntry({
          key: 'test-key',
          value: 'test-value',
          ttl: 3600
        }, now);

        expect(entry.key).toBe('test-key');
        expect(entry.value).toBe('test-value');
        expect(entry.ttl).toBe(3600);
        expect(entry.createdAt).toEqual(now);
        expect(entry.expiresAt).toEqual(new Date('2024-01-01T01:00:00Z'));
        expect(entry.hits).toBe(0);
      });

      it('should use current time if not provided', () => {
        const beforeCreate = Date.now();
        const entry = createCacheEntry({
          key: 'test-key',
          value: { data: 'complex' },
          ttl: 7200
        });
        const afterCreate = Date.now();

        expect(entry.createdAt.getTime()).toBeGreaterThanOrEqual(beforeCreate);
        expect(entry.createdAt.getTime()).toBeLessThanOrEqual(afterCreate);
        expect(entry.expiresAt.getTime()).toBeGreaterThanOrEqual(beforeCreate + 7200000);
      });

      it('should allow custom hits value', () => {
        const entry = createCacheEntry({
          key: 'test-key',
          value: 'test-value',
          ttl: 3600,
          hits: 10
        });

        expect(entry.hits).toBe(10);
      });
    });

    describe('createCacheStats', () => {
      it('should create stats with calculated hit rate', () => {
        const stats = createCacheStats({
          hits: 80,
          misses: 20,
          entries: 50,
          size: 1024000
        });

        expect(stats.hits).toBe(80);
        expect(stats.misses).toBe(20);
        expect(stats.hitRate).toBe(0.8);
        expect(stats.entries).toBe(50);
        expect(stats.lastReset).toBeInstanceOf(Date);
      });

      it('should handle zero total requests', () => {
        const stats = createCacheStats({
          hits: 0,
          misses: 0,
          entries: 0,
          size: 0
        });

        expect(stats.hitRate).toBe(0);
      });

      it('should allow custom hit rate override', () => {
        const stats = createCacheStats({
          hits: 100,
          misses: 20,
          entries: 50,
          size: 1024000,
          hitRate: 0.9 // Override calculated value
        });

        expect(stats.hitRate).toBe(0.9);
      });
    });

    describe('createCacheOptions', () => {
      it('should create options with defaults', () => {
        const options = createCacheOptions();

        expect(options.maxSize).toBe(104857600); // 100MB
        expect(options.maxEntries).toBe(10000);
        expect(options.defaultTTL).toBe(3600);
        expect(options.checkPeriod).toBe(600);
        expect(options.enableCompression).toBe(false);
      });

      it('should override defaults with provided values', () => {
        const options = createCacheOptions({
          maxSize: 50000000,
          defaultTTL: 1800,
          enableCompression: true,
          namespace: 'custom'
        });

        expect(options.maxSize).toBe(50000000);
        expect(options.defaultTTL).toBe(1800);
        expect(options.enableCompression).toBe(true);
        expect(options.namespace).toBe('custom');
        expect(options.maxEntries).toBe(10000); // Default retained
      });
    });
  });

  describe('Utility Functions', () => {
    describe('isCacheExpired', () => {
      it('should identify expired entries', () => {
        const expiredEntry: CacheEntry = {
          key: 'test',
          value: 'value',
          ttl: 3600,
          createdAt: new Date('2024-01-01T00:00:00Z'),
          expiresAt: new Date('2024-01-01T01:00:00Z'),
          hits: 0
        };

        const now = new Date('2024-01-01T02:00:00Z');
        expect(isCacheExpired(expiredEntry, now)).toBe(true);
      });

      it('should identify valid entries', () => {
        const validEntry: CacheEntry = {
          key: 'test',
          value: 'value',
          ttl: 3600,
          createdAt: new Date('2024-01-01T00:00:00Z'),
          expiresAt: new Date('2024-01-01T01:00:00Z'),
          hits: 0
        };

        const now = new Date('2024-01-01T00:30:00Z');
        expect(isCacheExpired(validEntry, now)).toBe(false);
      });

      it('should use current time if not provided', () => {
        const futureEntry: CacheEntry = {
          key: 'test',
          value: 'value',
          ttl: 3600,
          createdAt: new Date(),
          expiresAt: new Date(Date.now() + 3600000),
          hits: 0
        };

        expect(isCacheExpired(futureEntry)).toBe(false);
      });
    });

    describe('calculateExpiryTime', () => {
      it('should calculate expiry time correctly', () => {
        const createdAt = new Date('2024-01-01T00:00:00Z');
        const ttl = 3600; // 1 hour in seconds
        
        const expiresAt = calculateExpiryTime(createdAt, ttl);
        expect(expiresAt).toEqual(new Date('2024-01-01T01:00:00Z'));
      });

      it('should handle zero TTL', () => {
        const createdAt = new Date('2024-01-01T00:00:00Z');
        const ttl = 0;
        
        const expiresAt = calculateExpiryTime(createdAt, ttl);
        expect(expiresAt).toEqual(createdAt);
      });
    });
  });

  describe('Validation Helper', () => {
    it('should validate and return valid cache entry', () => {
      const input = {
        key: 'test-key',
        value: { data: 'test' },
        ttl: 3600,
        createdAt: new Date(),
        expiresAt: new Date(Date.now() + 3600000),
        hits: 5
      };

      const entry = validateCacheEntry(input);
      expect(entry.key).toBe('test-key');
      expect(entry.hits).toBe(5);
    });

    it('should throw ZodError for invalid cache entry', () => {
      const invalidInput = {
        key: '',
        value: null,
        ttl: -100
      };

      expect(() => {
        validateCacheEntry(invalidInput);
      }).toThrow(z.ZodError);
    });
  });
});