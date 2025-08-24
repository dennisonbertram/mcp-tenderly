/**
 * Cache Management Types
 * Interfaces and validation for cache operations and management
 */

import { z } from 'zod';

/**
 * Generic cache entry interface with metadata
 */
export interface CacheEntry<T = unknown> {
  /** Unique cache key */
  key: string;
  /** Cached value */
  value: T;
  /** Time to live in seconds */
  ttl: number;
  /** Creation timestamp */
  createdAt: Date;
  /** Expiration timestamp */
  expiresAt: Date;
  /** Number of times accessed */
  hits: number;
}

/**
 * Cache statistics interface
 */
export interface CacheStats {
  /** Total cache hits */
  hits: number;
  /** Total cache misses */
  misses: number;
  /** Current number of entries */
  entries: number;
  /** Current cache size in bytes */
  size: number;
  /** Cache hit rate (0-1) */
  hitRate: number;
  /** Last reset timestamp */
  lastReset: Date;
}

/**
 * Cache configuration options
 */
export interface CacheOptions {
  /** Maximum cache size in bytes */
  maxSize?: number;
  /** Maximum number of entries */
  maxEntries?: number;
  /** Default TTL in seconds */
  defaultTTL?: number;
  /** Check period for cleanup in seconds */
  checkPeriod?: number;
  /** Enable compression for values */
  enableCompression?: boolean;
  /** Cache namespace for isolation */
  namespace?: string;
}

/**
 * Zod schema for CacheEntry
 */
export const CacheEntrySchema = z.object({
  key: z.string().min(1, 'Cache key cannot be empty'),
  value: z.unknown(),
  ttl: z.number().int().nonnegative('TTL must be non-negative'),
  createdAt: z.union([z.date(), z.string()]).transform(val =>
    typeof val === 'string' ? new Date(val) : val
  ),
  expiresAt: z.union([z.date(), z.string()]).transform(val =>
    typeof val === 'string' ? new Date(val) : val
  ),
  hits: z.number().int().nonnegative()
});

/**
 * Zod schema for CacheStats
 */
export const CacheStatsSchema = z.object({
  hits: z.number().int().nonnegative(),
  misses: z.number().int().nonnegative(),
  entries: z.number().int().nonnegative(),
  size: z.number().nonnegative(),
  hitRate: z.number().min(0).max(1, 'Hit rate must be between 0 and 1'),
  lastReset: z.union([z.date(), z.string()]).transform(val =>
    typeof val === 'string' ? new Date(val) : val
  )
});

/**
 * Zod schema for CacheOptions
 */
export const CacheOptionsSchema = z.object({
  maxSize: z.number().positive().optional(),
  maxEntries: z.number().int().positive().optional(),
  defaultTTL: z.number().int().positive().optional(),
  checkPeriod: z.number().int().positive().optional(),
  enableCompression: z.boolean().optional(),
  namespace: z.string().min(1).optional()
});

/**
 * Default cache options
 */
const DEFAULT_CACHE_OPTIONS: Required<CacheOptions> = {
  maxSize: 104857600, // 100MB
  maxEntries: 10000,
  defaultTTL: 3600, // 1 hour
  checkPeriod: 600, // 10 minutes
  enableCompression: false,
  namespace: 'default'
};

/**
 * Calculates expiry time based on creation time and TTL
 */
export function calculateExpiryTime(createdAt: Date, ttl: number): Date {
  return new Date(createdAt.getTime() + ttl * 1000);
}

/**
 * Checks if a cache entry is expired
 */
export function isCacheExpired(entry: CacheEntry, now?: Date): boolean {
  const currentTime = now || new Date();
  return currentTime >= entry.expiresAt;
}

/**
 * Factory function to create a CacheEntry with defaults
 */
export function createCacheEntry<T = unknown>(
  params: Pick<CacheEntry<T>, 'key' | 'value' | 'ttl'> & 
          Partial<Pick<CacheEntry<T>, 'hits'>>,
  createdAt?: Date
): CacheEntry<T> {
  const created = createdAt || new Date();
  const entry: CacheEntry<T> = {
    key: params.key,
    value: params.value,
    ttl: params.ttl,
    createdAt: created,
    expiresAt: calculateExpiryTime(created, params.ttl),
    hits: params.hits ?? 0
  };

  return CacheEntrySchema.parse(entry) as CacheEntry<T>;
}

/**
 * Factory function to create CacheStats with calculated hit rate
 */
export function createCacheStats(
  params: Pick<CacheStats, 'hits' | 'misses' | 'entries' | 'size'> & 
          Partial<Pick<CacheStats, 'hitRate' | 'lastReset'>>
): CacheStats {
  const totalRequests = params.hits + params.misses;
  const calculatedHitRate = totalRequests > 0 ? params.hits / totalRequests : 0;
  
  const stats: CacheStats = {
    hits: params.hits,
    misses: params.misses,
    entries: params.entries,
    size: params.size,
    hitRate: params.hitRate ?? calculatedHitRate,
    lastReset: params.lastReset || new Date()
  };

  return CacheStatsSchema.parse(stats);
}

/**
 * Factory function to create CacheOptions with defaults
 */
export function createCacheOptions(
  params?: Partial<CacheOptions>
): Required<CacheOptions> {
  const options = {
    ...DEFAULT_CACHE_OPTIONS,
    ...params
  };

  // Validate partial options if provided
  if (params) {
    CacheOptionsSchema.parse(params);
  }

  return options;
}

/**
 * Validates and returns a CacheEntry object
 */
export function validateCacheEntry<T = unknown>(data: unknown): CacheEntry<T> {
  return CacheEntrySchema.parse(data) as CacheEntry<T>;
}

/**
 * Type guard for CacheEntry
 */
export function isCacheEntry(data: unknown): data is CacheEntry {
  const result = CacheEntrySchema.safeParse(data);
  return result.success;
}

/**
 * Type guard for CacheStats
 */
export function isCacheStats(data: unknown): data is CacheStats {
  const result = CacheStatsSchema.safeParse(data);
  return result.success;
}

/**
 * Type guard for CacheOptions
 */
export function isCacheOptions(data: unknown): data is CacheOptions {
  const result = CacheOptionsSchema.safeParse(data);
  return result.success;
}