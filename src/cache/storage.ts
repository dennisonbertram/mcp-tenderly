/**
 * Cache Storage Backend Implementations
 * Memory and file-based storage for cache data
 */

import fs from 'fs/promises';
import path from 'path';
import crypto from 'crypto';
import zlib from 'zlib';
import { promisify } from 'util';

const gzip = promisify(zlib.gzip);
const gunzip = promisify(zlib.gunzip);

/**
 * Storage backend interface
 */
export interface StorageBackend {
  get(key: string): Promise<any | null>;
  set(key: string, value: any, ttl: number): Promise<void>;
  delete(key: string): Promise<boolean>;
  clear(): Promise<void>;
  keys(): Promise<string[]>;
  size(): Promise<number>;
  cleanup(): Promise<number>;
}

/**
 * Storage entry with metadata
 */
interface StorageEntry {
  value: any;
  expires: number;
  compressed?: boolean;
}

/**
 * Memory storage options
 */
export interface MemoryStorageOptions {
  maxEntries?: number;
  maxSize?: number;
}

/**
 * In-memory storage implementation
 */
export class MemoryStorage implements StorageBackend {
  private store: Map<string, StorageEntry> = new Map();
  private accessOrder: string[] = [];
  private options: Required<MemoryStorageOptions>;

  constructor(options: MemoryStorageOptions = {}) {
    this.options = {
      maxEntries: options.maxEntries ?? 10000,
      maxSize: options.maxSize ?? 104857600 // 100MB
    };
  }

  async get(key: string): Promise<any | null> {
    const entry = this.store.get(key);
    
    if (!entry) {
      return null;
    }

    // Check expiration
    if (entry.expires <= Date.now()) {
      this.store.delete(key);
      this.removeFromAccessOrder(key);
      return null;
    }

    // Update access order
    this.updateAccessOrder(key);

    return entry.value;
  }

  async set(key: string, value: any, ttl: number): Promise<void> {
    // Check if we need to evict
    if (this.options.maxEntries > 0 && 
        this.store.size >= this.options.maxEntries && 
        !this.store.has(key)) {
      // Evict least recently used
      const lru = this.accessOrder[0];
      if (lru) {
        this.store.delete(lru);
        this.removeFromAccessOrder(lru);
      }
    }

    const entry: StorageEntry = {
      value,
      expires: Date.now() + (ttl * 1000)
    };

    this.store.set(key, entry);
    this.updateAccessOrder(key);
  }

  async delete(key: string): Promise<boolean> {
    const existed = this.store.has(key);
    this.store.delete(key);
    this.removeFromAccessOrder(key);
    return existed;
  }

  async clear(): Promise<void> {
    this.store.clear();
    this.accessOrder = [];
  }

  async keys(): Promise<string[]> {
    // Clean expired entries first
    const now = Date.now();
    for (const [key, entry] of this.store.entries()) {
      if (entry.expires <= now) {
        this.store.delete(key);
        this.removeFromAccessOrder(key);
      }
    }

    return Array.from(this.store.keys());
  }

  async size(): Promise<number> {
    let totalSize = 0;
    for (const entry of this.store.values()) {
      totalSize += this.getEntrySize(entry);
    }
    return totalSize;
  }

  async cleanup(): Promise<number> {
    const now = Date.now();
    let cleaned = 0;

    for (const [key, entry] of this.store.entries()) {
      if (entry.expires <= now) {
        this.store.delete(key);
        this.removeFromAccessOrder(key);
        cleaned++;
      }
    }

    return cleaned;
  }

  private updateAccessOrder(key: string): void {
    this.removeFromAccessOrder(key);
    this.accessOrder.push(key);
  }

  private removeFromAccessOrder(key: string): void {
    const index = this.accessOrder.indexOf(key);
    if (index > -1) {
      this.accessOrder.splice(index, 1);
    }
  }

  private getEntrySize(entry: StorageEntry): number {
    const json = JSON.stringify(entry);
    return Buffer.byteLength(json, 'utf8');
  }
}

/**
 * File storage options
 */
export interface FileStorageOptions {
  basePath: string;
  namespace?: string;
  compressionThreshold?: number;
}

/**
 * File-based storage implementation
 */
export class FileStorage implements StorageBackend {
  private options: Required<FileStorageOptions>;
  private cacheFile: string;
  private lockFile: string;
  private writeQueue: Map<string, { value: any; ttl: number }> = new Map();
  private writeTimer?: NodeJS.Timeout;
  private isWriting: boolean = false;

  constructor(options: FileStorageOptions) {
    this.options = {
      basePath: options.basePath,
      namespace: options.namespace ?? 'default',
      compressionThreshold: options.compressionThreshold ?? 1024 // 1KB
    };

    this.cacheFile = path.join(this.options.basePath, `${this.options.namespace}-cache.json`);
    this.lockFile = `${this.cacheFile}.lock`;

    // Load existing cache
    this.loadCache().catch(() => {
      // Ignore load errors
    });
  }

  async get(key: string): Promise<any | null> {
    const cache = await this.readCache();
    const entry = cache[this.sanitizeKey(key)];

    if (!entry) {
      return null;
    }

    // Check expiration
    if (entry.expires <= Date.now()) {
      delete cache[this.sanitizeKey(key)];
      this.queueWrite();
      return null;
    }

    // Decompress if needed
    if (entry.compressed && entry.value) {
      try {
        const buffer = Buffer.from(entry.value, 'base64');
        const decompressed = await gunzip(buffer);
        return JSON.parse(decompressed.toString());
      } catch (error) {
        return null;
      }
    }

    return entry.value;
  }

  async set(key: string, value: any, ttl: number): Promise<void> {
    const sanitizedKey = this.sanitizeKey(key);
    
    // Check if we should compress
    let storedValue = value;
    let compressed = false;

    const size = this.getValueSize(value);
    if (size > this.options.compressionThreshold) {
      try {
        const json = JSON.stringify(value);
        const compressedBuffer = await gzip(json);
        storedValue = compressedBuffer.toString('base64');
        compressed = true;
      } catch (error) {
        // Fall back to uncompressed
      }
    }

    const entry: StorageEntry = {
      value: storedValue,
      expires: Date.now() + (ttl * 1000),
      compressed
    };

    // Add to write queue for batching
    this.writeQueue.set(sanitizedKey, { value: entry, ttl });
    
    // Force immediate flush for testing
    await this.flushWriteQueue();
  }

  async delete(key: string): Promise<boolean> {
    const cache = await this.readCache();
    const sanitizedKey = this.sanitizeKey(key);
    const existed = sanitizedKey in cache;

    if (existed) {
      delete cache[sanitizedKey];
      await this.writeCache(cache);
    }

    return existed;
  }

  async clear(): Promise<void> {
    try {
      await fs.unlink(this.cacheFile);
    } catch (error) {
      // File might not exist
    }
    this.writeQueue.clear();
  }

  async keys(): Promise<string[]> {
    const cache = await this.readCache();
    const now = Date.now();
    const validKeys: string[] = [];

    for (const [key, entry] of Object.entries(cache)) {
      if (entry.expires > now) {
        validKeys.push(this.unsanitizeKey(key));
      }
    }

    return validKeys;
  }

  async size(): Promise<number> {
    try {
      const stats = await fs.stat(this.cacheFile);
      return stats.size;
    } catch (error) {
      return 0;
    }
  }

  async cleanup(): Promise<number> {
    const cache = await this.readCache();
    const now = Date.now();
    let cleaned = 0;

    for (const [key, entry] of Object.entries(cache)) {
      if (entry.expires <= now) {
        delete cache[key];
        cleaned++;
      }
    }

    if (cleaned > 0) {
      await this.writeCache(cache);
    }

    return cleaned;
  }

  private sanitizeKey(key: string): string {
    // Replace special characters that might cause file system issues
    return key.replace(/[\/\\:*?"<>|]/g, '_');
  }

  private unsanitizeKey(key: string): string {
    // This is lossy, but acceptable for our use case
    return key;
  }

  private getValueSize(value: any): number {
    const json = JSON.stringify(value);
    return Buffer.byteLength(json, 'utf8');
  }

  private async loadCache(): Promise<void> {
    try {
      await this.readCache();
    } catch (error) {
      // Cache doesn't exist yet
    }
  }

  private async readCache(): Promise<Record<string, StorageEntry>> {
    try {
      const content = await fs.readFile(this.cacheFile, 'utf-8');
      return JSON.parse(content);
    } catch (error) {
      return {};
    }
  }

  private async writeCache(cache: Record<string, StorageEntry>): Promise<void> {
    try {
      // Ensure directory exists
      await fs.mkdir(this.options.basePath, { recursive: true });

      // Write atomically
      const tempFile = `${this.cacheFile}.tmp`;
      await fs.writeFile(tempFile, JSON.stringify(cache, null, 2));
      await fs.rename(tempFile, this.cacheFile);
    } catch (error) {
      // Ignore write errors
      console.error('Failed to write cache:', error);
    }
  }

  private queueWrite(): void {
    // Clear existing timer
    if (this.writeTimer) {
      clearTimeout(this.writeTimer);
    }

    // Debounce writes
    this.writeTimer = setTimeout(() => {
      this.flushWriteQueue().catch(() => {
        // Ignore flush errors
      });
    }, 100); // 100ms debounce
  }

  private async flushWriteQueue(): Promise<void> {
    // Wait if another write is in progress
    while (this.isWriting) {
      await new Promise(resolve => setTimeout(resolve, 10));
    }

    if (this.writeQueue.size === 0) {
      return;
    }

    this.isWriting = true;
    try {
      const cache = await this.readCache();

      // Apply queued writes
      for (const [key, { value }] of this.writeQueue.entries()) {
        cache[key] = value;
      }

      this.writeQueue.clear();
      await this.writeCache(cache);
    } finally {
      this.isWriting = false;
    }
  }
}

/**
 * Hybrid storage that uses memory as L1 and file as L2
 */
export class HybridStorage implements StorageBackend {
  private memory: MemoryStorage;
  private file: FileStorage;

  constructor(options: {
    memoryOptions?: MemoryStorageOptions;
    fileOptions: FileStorageOptions;
  }) {
    this.memory = new MemoryStorage(options.memoryOptions);
    this.file = new FileStorage(options.fileOptions);
  }

  async get(key: string): Promise<any | null> {
    // Check memory first
    let value = await this.memory.get(key);
    if (value !== null) {
      return value;
    }

    // Check file storage
    value = await this.file.get(key);
    if (value !== null) {
      // Promote to memory
      await this.memory.set(key, value, 3600); // Default 1 hour in memory
    }

    return value;
  }

  async set(key: string, value: any, ttl: number): Promise<void> {
    // Write to both
    await Promise.all([
      this.memory.set(key, value, ttl),
      this.file.set(key, value, ttl)
    ]);
  }

  async delete(key: string): Promise<boolean> {
    const [memDeleted, fileDeleted] = await Promise.all([
      this.memory.delete(key),
      this.file.delete(key)
    ]);

    return memDeleted || fileDeleted;
  }

  async clear(): Promise<void> {
    await Promise.all([
      this.memory.clear(),
      this.file.clear()
    ]);
  }

  async keys(): Promise<string[]> {
    const [memKeys, fileKeys] = await Promise.all([
      this.memory.keys(),
      this.file.keys()
    ]);

    // Merge and deduplicate
    const allKeys = new Set([...memKeys, ...fileKeys]);
    return Array.from(allKeys);
  }

  async size(): Promise<number> {
    const [memSize, fileSize] = await Promise.all([
      this.memory.size(),
      this.file.size()
    ]);

    return memSize + fileSize;
  }

  async cleanup(): Promise<number> {
    const [memCleaned, fileCleaned] = await Promise.all([
      this.memory.cleanup(),
      this.file.cleanup()
    ]);

    return memCleaned + fileCleaned;
  }
}