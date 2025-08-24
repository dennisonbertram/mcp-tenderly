/**
 * Cache Manager Implementation
 * Multi-tier caching system with memory and persistent storage
 */

import NodeCache from 'node-cache';
import fs from 'fs/promises';
import path from 'path';
import zlib from 'zlib';
import { promisify } from 'util';
import crypto from 'crypto';
import {
  CacheEntry,
  CacheStats,
  CacheOptions,
  createCacheEntry,
  createCacheStats,
  isCacheExpired
} from './types';

const gzip = promisify(zlib.gzip);
const gunzip = promisify(zlib.gunzip);

/**
 * Extended cache options for manager
 */
export interface CacheManagerOptions extends CacheOptions {
  /** Path for persistent cache storage */
  persistentPath?: string;
  /** Threshold in bytes for compression */
  compressionThreshold?: number;
  /** Enable background cleanup */
  enableBackgroundCleanup?: boolean;
}

/**
 * Extended cache stats with compression info
 */
export interface ExtendedCacheStats extends CacheStats {
  /** Compression ratio if compression is enabled */
  compressionRatio?: number;
  /** Number of compressed entries */
  compressedEntries?: number;
}

/**
 * Multi-tier cache manager with memory and persistent storage
 */
export class CacheManager {
  private memoryCache: NodeCache;
  private options: Required<CacheManagerOptions>;
  private stats: {
    hits: number;
    misses: number;
    compressionSaved: number;
    lastReset: Date;
  };
  private persistentPath?: string;
  private cleanupInterval?: NodeJS.Timeout;
  private isShuttingDown: boolean = false;
  private persistQueue: Map<string, any> = new Map();
  private persistTimer?: NodeJS.Timeout;

  constructor(options: CacheManagerOptions = {}) {
    // Set defaults
    this.options = {
      maxSize: options.maxSize ?? 104857600, // 100MB
      maxEntries: options.maxEntries ?? 10000,
      defaultTTL: options.defaultTTL ?? 3600,
      checkPeriod: options.checkPeriod ?? 600,
      enableCompression: options.enableCompression ?? false,
      namespace: options.namespace ?? 'default',
      persistentPath: options.persistentPath,
      compressionThreshold: options.compressionThreshold ?? 1024, // 1KB
      enableBackgroundCleanup: options.enableBackgroundCleanup ?? true
    };

    // Initialize memory cache
    this.memoryCache = new NodeCache({
      stdTTL: this.options.defaultTTL,
      checkperiod: this.options.checkPeriod,
      useClones: false, // For performance
      maxKeys: -1 // We'll handle max entries manually
    });

    // Initialize stats
    this.stats = {
      hits: 0,
      misses: 0,
      compressionSaved: 0,
      lastReset: new Date()
    };

    // Setup persistent storage
    if (this.options.persistentPath) {
      this.persistentPath = path.join(this.options.persistentPath, `${this.options.namespace}-cache.json`);
      this.loadFromDisk().catch(() => {
        // Ignore errors on initial load
      });
    }

    // Setup background cleanup
    if (this.options.enableBackgroundCleanup) {
      this.cleanupInterval = setInterval(() => {
        this.cleanup().catch(() => {
          // Ignore cleanup errors
        });
      }, this.options.checkPeriod * 1000);
    }

    // Handle memory cache events
    this.memoryCache.on('expired', (key, value) => {
      this.removeFromDisk(key).catch(() => {
        // Ignore disk removal errors
      });
    });

    this.memoryCache.on('set', (key, value) => {
      this.queuePersist(key, value);
    });

    this.memoryCache.on('del', (key) => {
      this.removeFromDisk(key).catch(() => {
        // Ignore disk removal errors
      });
    });
  }

  /**
   * Get a value from cache
   */
  async get<T>(key: string): Promise<T | null> {
    if (!key) {
      this.stats.misses++;
      return null;
    }

    // Check memory cache first
    let value = this.memoryCache.get<any>(key);
    
    if (value !== undefined) {
      this.stats.hits++;
      // Decompress if needed
      if (this.isCompressed(value)) {
        return await this.decompress(value);
      }
      return value as T;
    }

    // Check persistent storage
    if (this.persistentPath) {
      const diskValue = await this.getFromDisk<T>(key);
      if (diskValue !== null) {
        // Restore to memory cache
        this.memoryCache.set(key, diskValue);
        this.stats.hits++;
        return diskValue;
      }
    }

    this.stats.misses++;
    return null;
  }

  /**
   * Set a value in cache
   */
  async set<T>(key: string, value: T, ttl?: number): Promise<void> {
    if (!key) {
      throw new Error('Cache key cannot be empty');
    }

    if (value === null || value === undefined) {
      throw new Error('Cannot cache null or undefined values');
    }

    if (ttl !== undefined && ttl < 0) {
      throw new Error('TTL must be positive');
    }

    const actualTTL = ttl ?? this.options.defaultTTL;

    // Check if we're at max entries and need to evict
    const keys = this.memoryCache.keys();
    if (this.options.maxEntries && keys.length >= this.options.maxEntries && !this.memoryCache.has(key)) {
      // Evict oldest entry (first in the list)
      if (keys.length > 0) {
        this.memoryCache.del(keys[0]);
      }
    }

    // Check if we need to compress
    let storedValue: any = value;
    if (this.options.enableCompression) {
      const size = this.getObjectSize(value);
      if (size > this.options.compressionThreshold) {
        storedValue = await this.compress(value);
      }
    }

    // Set in memory cache
    this.memoryCache.set(key, storedValue, actualTTL);
  }

  /**
   * Delete a value from cache
   */
  async delete(key: string): Promise<boolean> {
    const existed = this.memoryCache.has(key);
    const deleted = this.memoryCache.del(key);
    
    if (this.persistentPath) {
      await this.removeFromDisk(key);
    }

    return existed && deleted > 0;
  }

  /**
   * Clear all cache entries
   */
  async clear(): Promise<void> {
    this.memoryCache.flushAll();
    
    if (this.persistentPath) {
      await this.clearDisk();
    }
  }

  /**
   * Get multiple values at once
   */
  async getBatch<T>(keys: string[]): Promise<Map<string, T>> {
    const results = new Map<string, T>();
    
    for (const key of keys) {
      const value = await this.get<T>(key);
      if (value !== null) {
        results.set(key, value);
      }
    }

    return results;
  }

  /**
   * Set multiple values at once
   */
  async setBatch<T>(entries: Map<string, T>, ttl?: number): Promise<void> {
    const promises: Promise<void>[] = [];
    
    for (const [key, value] of entries) {
      promises.push(this.set(key, value, ttl));
    }

    await Promise.all(promises);
  }

  /**
   * Get cache statistics
   */
  async getStats(): Promise<ExtendedCacheStats> {
    const keys = this.memoryCache.keys();
    let totalSize = 0;
    let compressedCount = 0;

    for (const key of keys) {
      const value = this.memoryCache.get(key);
      if (value !== undefined) {
        const size = this.getObjectSize(value);
        totalSize += size;
        
        if (this.isCompressed(value)) {
          compressedCount++;
        }
      }
    }

    const stats = createCacheStats({
      hits: this.stats.hits,
      misses: this.stats.misses,
      entries: keys.length,
      size: totalSize,
      lastReset: this.stats.lastReset
    });

    // Add compression stats
    const extendedStats: ExtendedCacheStats = {
      ...stats,
      compressedEntries: compressedCount
    };

    if (compressedCount > 0 && this.stats.compressionSaved > 0) {
      extendedStats.compressionRatio = 
        (totalSize - this.stats.compressionSaved) / totalSize;
    }

    return extendedStats;
  }

  /**
   * Reset statistics
   */
  async resetStats(): Promise<void> {
    this.stats = {
      hits: 0,
      misses: 0,
      compressionSaved: 0,
      lastReset: new Date()
    };
  }

  /**
   * Clean up expired entries
   */
  async cleanup(): Promise<number> {
    // NodeCache automatically handles TTL expiration
    // We need to manually check and clean
    const keys = this.memoryCache.keys();
    let cleaned = 0;
    const now = Date.now();

    for (const key of keys) {
      const ttl = this.memoryCache.getTtl(key);
      if (ttl && ttl <= now) {
        this.memoryCache.del(key);
        cleaned++;
      }
    }

    return cleaned;
  }

  /**
   * Optimize cache storage
   */
  async optimize(): Promise<void> {
    // Trigger cleanup
    await this.cleanup();

    // Persist current state to disk
    if (this.persistentPath) {
      await this.saveToDisk();
    }

    // Compact memory if needed
    if (global.gc) {
      global.gc();
    }
  }

  /**
   * Get a cache entry with metadata
   */
  async getEntry<T>(key: string): Promise<CacheEntry<T> | null> {
    const value = await this.get<T>(key);
    if (value === null) {
      return null;
    }

    const ttl = this.memoryCache.getTtl(key);
    if (!ttl) {
      return null;
    }

    const now = Date.now();
    const remainingTTL = Math.max(0, Math.floor((ttl - now) / 1000));
    
    return createCacheEntry({
      key,
      value,
      ttl: remainingTTL
    });
  }

  /**
   * Generate a consistent cache key from input
   */
  generateKey(input: any): string {
    const normalized = this.normalizeForHashing(input);
    const hash = crypto.createHash('sha256');
    hash.update(JSON.stringify(normalized));
    return hash.digest('hex');
  }

  /**
   * Shutdown the cache manager
   */
  async shutdown(): Promise<void> {
    this.isShuttingDown = true;

    // Clear intervals
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
    }

    if (this.persistTimer) {
      clearTimeout(this.persistTimer);
    }

    // Save to disk
    if (this.persistentPath) {
      await this.saveToDisk();
    }

    // Clear memory cache
    this.memoryCache.close();
  }

  /**
   * Private: Normalize object for consistent hashing
   */
  private normalizeForHashing(obj: any): any {
    if (obj === null || obj === undefined) {
      return obj;
    }

    if (obj instanceof Date) {
      return obj.toISOString();
    }

    if (Array.isArray(obj)) {
      return obj.map(item => this.normalizeForHashing(item));
    }

    if (typeof obj === 'object') {
      const sorted: any = {};
      const keys = Object.keys(obj).sort();
      for (const key of keys) {
        sorted[key] = this.normalizeForHashing(obj[key]);
      }
      return sorted;
    }

    return obj;
  }

  /**
   * Private: Get object size in bytes
   */
  private getObjectSize(obj: any): number {
    const str = JSON.stringify(obj);
    return Buffer.byteLength(str, 'utf8');
  }

  /**
   * Private: Check if value is compressed
   */
  private isCompressed(value: any): boolean {
    return value && typeof value === 'object' && 
           value._compressed === true && 
           value.data instanceof Buffer;
  }

  /**
   * Private: Compress value
   */
  private async compress(value: any): Promise<any> {
    const json = JSON.stringify(value);
    const compressed = await gzip(json);
    const originalSize = Buffer.byteLength(json);
    const compressedSize = compressed.length;
    
    this.stats.compressionSaved += (originalSize - compressedSize);

    return {
      _compressed: true,
      data: compressed,
      originalSize,
      compressedSize
    };
  }

  /**
   * Private: Decompress value
   */
  private async decompress(value: any): Promise<any> {
    if (!this.isCompressed(value)) {
      return value;
    }

    const json = await gunzip(value.data);
    return JSON.parse(json.toString());
  }

  /**
   * Private: Queue persist operation
   */
  private queuePersist(key: string, value: any): void {
    if (!this.persistentPath || this.isShuttingDown) {
      return;
    }

    this.persistQueue.set(key, value);

    // Debounce disk writes
    if (this.persistTimer) {
      clearTimeout(this.persistTimer);
    }

    this.persistTimer = setTimeout(() => {
      this.flushPersistQueue().catch(() => {
        // Ignore persist errors
      });
    }, 1000); // 1 second debounce
  }

  /**
   * Private: Flush persist queue to disk
   */
  private async flushPersistQueue(): Promise<void> {
    if (this.persistQueue.size === 0 || !this.persistentPath) {
      return;
    }

    const entries = Array.from(this.persistQueue.entries());
    this.persistQueue.clear();

    for (const [key, value] of entries) {
      await this.saveToDiskSingle(key, value);
    }
  }

  /**
   * Private: Save all cache to disk
   */
  private async saveToDisk(): Promise<void> {
    if (!this.persistentPath) {
      return;
    }

    try {
      const data: Record<string, any> = {};
      const keys = this.memoryCache.keys();

      for (const key of keys) {
        const value = this.memoryCache.get(key);
        const ttl = this.memoryCache.getTtl(key);
        
        if (value !== undefined && ttl) {
          data[key] = {
            value,
            ttl,
            expires: ttl
          };
        }
      }

      const dir = path.dirname(this.persistentPath);
      await fs.mkdir(dir, { recursive: true });
      
      const tempFile = `${this.persistentPath}.tmp`;
      await fs.writeFile(tempFile, JSON.stringify(data, null, 2));
      await fs.rename(tempFile, this.persistentPath);
    } catch (error) {
      // Fallback to memory-only mode
      console.error('Failed to save cache to disk:', error);
    }
  }

  /**
   * Private: Save single entry to disk
   */
  private async saveToDiskSingle(key: string, value: any): Promise<void> {
    if (!this.persistentPath) {
      return;
    }

    try {
      const existing = await this.loadFromDiskRaw();
      const ttl = this.memoryCache.getTtl(key);
      
      if (ttl) {
        existing[key] = {
          value,
          ttl,
          expires: ttl
        };

        const dir = path.dirname(this.persistentPath);
        await fs.mkdir(dir, { recursive: true });
        
        const tempFile = `${this.persistentPath}.tmp`;
        await fs.writeFile(tempFile, JSON.stringify(existing, null, 2));
        await fs.rename(tempFile, this.persistentPath);
      }
    } catch (error) {
      // Ignore single entry save errors
    }
  }

  /**
   * Private: Load cache from disk
   */
  private async loadFromDisk(): Promise<void> {
    if (!this.persistentPath) {
      return;
    }

    try {
      const content = await fs.readFile(this.persistentPath, 'utf-8');
      const data = JSON.parse(content);
      const now = Date.now();

      for (const [key, entry] of Object.entries(data)) {
        const { value, expires } = entry as any;
        
        if (expires > now) {
          const remainingTTL = Math.floor((expires - now) / 1000);
          this.memoryCache.set(key, value, remainingTTL);
        }
      }
    } catch (error) {
      // Start with empty cache
    }
  }

  /**
   * Private: Load raw data from disk
   */
  private async loadFromDiskRaw(): Promise<Record<string, any>> {
    if (!this.persistentPath) {
      return {};
    }

    try {
      const content = await fs.readFile(this.persistentPath, 'utf-8');
      return JSON.parse(content);
    } catch (error) {
      return {};
    }
  }

  /**
   * Private: Get single value from disk
   */
  private async getFromDisk<T>(key: string): Promise<T | null> {
    if (!this.persistentPath) {
      return null;
    }

    try {
      const data = await this.loadFromDiskRaw();
      const entry = data[key];
      
      if (entry && entry.expires > Date.now()) {
        const value = entry.value;
        
        // Decompress if needed
        if (this.isCompressed(value)) {
          return await this.decompress(value);
        }
        
        return value;
      }
    } catch (error) {
      // Ignore disk read errors
    }

    return null;
  }

  /**
   * Private: Remove single entry from disk
   */
  private async removeFromDisk(key: string): Promise<void> {
    if (!this.persistentPath) {
      return;
    }

    try {
      const data = await this.loadFromDiskRaw();
      delete data[key];
      
      const tempFile = `${this.persistentPath}.tmp`;
      await fs.writeFile(tempFile, JSON.stringify(data, null, 2));
      await fs.rename(tempFile, this.persistentPath);
    } catch (error) {
      // Ignore disk removal errors
    }
  }

  /**
   * Private: Clear all disk cache
   */
  private async clearDisk(): Promise<void> {
    if (!this.persistentPath) {
      return;
    }

    try {
      await fs.unlink(this.persistentPath);
    } catch (error) {
      // File might not exist
    }
  }
}