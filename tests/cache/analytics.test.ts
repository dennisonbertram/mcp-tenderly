/**
 * Tests for Cache Analytics
 * Testing cache performance monitoring and reporting
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { CacheAnalytics, CacheMetrics, PerformanceReport } from '../../src/cache/analytics';

describe('Cache Analytics', () => {
  let analytics: CacheAnalytics;

  beforeEach(() => {
    analytics = new CacheAnalytics();
  });

  afterEach(() => {
    analytics.reset();
  });

  describe('Hit/Miss Tracking', () => {
    it('should track cache hits', () => {
      analytics.recordHit('test-key');
      analytics.recordHit('test-key');
      analytics.recordHit('other-key');

      const metrics = analytics.getMetrics();
      expect(metrics.totalHits).toBe(3);
      expect(metrics.hitRate).toBe(1.0);
    });

    it('should track cache misses', () => {
      analytics.recordMiss('missing-key');
      analytics.recordMiss('another-missing');

      const metrics = analytics.getMetrics();
      expect(metrics.totalMisses).toBe(2);
      expect(metrics.hitRate).toBe(0);
    });

    it('should calculate hit rate correctly', () => {
      analytics.recordHit('key1');
      analytics.recordHit('key2');
      analytics.recordHit('key3');
      analytics.recordMiss('key4');
      analytics.recordMiss('key5');

      const metrics = analytics.getMetrics();
      expect(metrics.hitRate).toBeCloseTo(0.6, 2); // 3/5 = 0.6
    });

    it('should track per-key statistics', () => {
      analytics.recordHit('popular-key');
      analytics.recordHit('popular-key');
      analytics.recordHit('popular-key');
      analytics.recordHit('normal-key');
      analytics.recordMiss('missing-key');

      const keyStats = analytics.getKeyStatistics();
      expect(keyStats.get('popular-key')).toEqual({
        hits: 3,
        misses: 0,
        lastAccess: expect.any(Date)
      });
      expect(keyStats.get('normal-key')).toEqual({
        hits: 1,
        misses: 0,
        lastAccess: expect.any(Date)
      });
      expect(keyStats.get('missing-key')).toEqual({
        hits: 0,
        misses: 1,
        lastAccess: expect.any(Date)
      });
    });
  });

  describe('Performance Tracking', () => {
    it('should track operation latency', () => {
      analytics.startOperation('get', 'key1');
      // Simulate some work
      const endTime = Date.now() + 10;
      while (Date.now() < endTime) {
        // Wait
      }
      analytics.endOperation('get', 'key1');

      const metrics = analytics.getMetrics();
      expect(metrics.averageGetTime).toBeGreaterThan(0);
      expect(metrics.averageGetTime).toBeLessThan(100);
    });

    it('should track different operation types', () => {
      analytics.startOperation('get', 'key1');
      analytics.endOperation('get', 'key1');

      analytics.startOperation('set', 'key2');
      analytics.endOperation('set', 'key2');

      analytics.startOperation('delete', 'key3');
      analytics.endOperation('delete', 'key3');

      const metrics = analytics.getMetrics();
      expect(metrics.averageGetTime).toBeGreaterThanOrEqual(0);
      expect(metrics.averageSetTime).toBeGreaterThanOrEqual(0);
      expect(metrics.averageDeleteTime).toBeGreaterThanOrEqual(0);
    });

    it('should handle nested operations', () => {
      analytics.startOperation('get', 'key1');
      analytics.startOperation('get', 'key2');
      analytics.endOperation('get', 'key2');
      analytics.endOperation('get', 'key1');

      const metrics = analytics.getMetrics();
      expect(metrics.totalOperations).toBe(2);
    });
  });

  describe('Storage Metrics', () => {
    it('should track storage usage', () => {
      analytics.updateStorageMetrics({
        entriesCount: 100,
        memoryUsage: 1024 * 1024, // 1MB
        diskUsage: 10 * 1024 * 1024, // 10MB
        compressionRatio: 0.7
      });

      const metrics = analytics.getMetrics();
      expect(metrics.entriesCount).toBe(100);
      expect(metrics.memoryUsage).toBe(1024 * 1024);
      expect(metrics.diskUsage).toBe(10 * 1024 * 1024);
      expect(metrics.compressionRatio).toBe(0.7);
    });

    it('should track eviction events', () => {
      analytics.recordEviction('old-key', 'maxEntries');
      analytics.recordEviction('large-key', 'maxSize');
      analytics.recordEviction('expired-key', 'ttl');

      const metrics = analytics.getMetrics();
      expect(metrics.evictionCount).toBe(3);
      
      const evictionReasons = analytics.getEvictionReasons();
      expect(evictionReasons.get('maxEntries')).toBe(1);
      expect(evictionReasons.get('maxSize')).toBe(1);
      expect(evictionReasons.get('ttl')).toBe(1);
    });
  });

  describe('Hot Key Detection', () => {
    it('should identify hot keys', () => {
      // Create a hot key with many accesses
      for (let i = 0; i < 10; i++) {
        analytics.recordHit('hot-key');
      }

      // Create normal keys
      analytics.recordHit('normal-key1');
      analytics.recordHit('normal-key2');

      const hotKeys = analytics.getHotKeys(1);
      expect(hotKeys).toHaveLength(1);
      expect(hotKeys[0]).toEqual({
        key: 'hot-key',
        accessCount: 10,
        hitRate: 1.0
      });
    });

    it('should return top N hot keys', () => {
      analytics.recordHit('key1');
      analytics.recordHit('key1');
      
      analytics.recordHit('key2');
      analytics.recordHit('key2');
      analytics.recordHit('key2');
      
      analytics.recordHit('key3');
      analytics.recordHit('key3');
      analytics.recordHit('key3');
      analytics.recordHit('key3');

      const hotKeys = analytics.getHotKeys(2);
      expect(hotKeys).toHaveLength(2);
      expect(hotKeys[0].key).toBe('key3');
      expect(hotKeys[0].accessCount).toBe(4);
      expect(hotKeys[1].key).toBe('key2');
      expect(hotKeys[1].accessCount).toBe(3);
    });
  });

  describe('Performance Reporting', () => {
    it('should generate performance report', () => {
      // Simulate cache activity
      analytics.recordHit('key1');
      analytics.recordHit('key2');
      analytics.recordMiss('key3');
      
      analytics.startOperation('get', 'key1');
      analytics.endOperation('get', 'key1');
      
      analytics.updateStorageMetrics({
        entriesCount: 50,
        memoryUsage: 512 * 1024,
        diskUsage: 5 * 1024 * 1024,
        compressionRatio: 0.8
      });

      const report = analytics.generateReport();
      
      expect(report.summary.hitRate).toBeCloseTo(0.667, 2);
      expect(report.summary.totalRequests).toBe(3);
      expect(report.storage.entriesCount).toBe(50);
      expect(report.hotKeys).toBeDefined();
      expect(report.recommendations).toBeInstanceOf(Array);
    });

    it('should provide optimization recommendations', () => {
      // Low hit rate scenario
      analytics.recordMiss('key1');
      analytics.recordMiss('key2');
      analytics.recordMiss('key3');
      analytics.recordHit('key4');

      const report = analytics.generateReport();
      const recommendations = report.recommendations;

      expect(recommendations).toContain('Consider increasing cache size or TTL - hit rate is low (25%)');
    });

    it('should recommend cleanup for high eviction rate', () => {
      for (let i = 0; i < 10; i++) {
        analytics.recordEviction(`key${i}`, 'maxEntries');
      }

      const report = analytics.generateReport();
      expect(report.recommendations).toContain('High eviction rate detected - consider increasing max entries');
    });
  });

  describe('Time-based Analytics', () => {
    it('should track metrics over time windows', () => {
      const now = Date.now();
      
      // Record activity at different times
      analytics.recordHit('key1', new Date(now - 3600000)); // 1 hour ago
      analytics.recordHit('key2', new Date(now - 1800000)); // 30 min ago
      analytics.recordHit('key3', new Date(now)); // Now

      const hourlyMetrics = analytics.getMetricsByTimeWindow('hour');
      expect(hourlyMetrics).toHaveLength(2); // Current and previous hour
    });

    it('should calculate trend', () => {
      // Simulate increasing cache usage
      const now = Date.now();
      
      for (let i = 0; i < 5; i++) {
        analytics.recordHit(`key${i}`, new Date(now - 7200000)); // 2 hours ago
      }
      
      for (let i = 0; i < 10; i++) {
        analytics.recordHit(`key${i}`, new Date(now - 3600000)); // 1 hour ago
      }
      
      for (let i = 0; i < 20; i++) {
        analytics.recordHit(`key${i}`, new Date(now)); // Now
      }

      const trend = analytics.getTrend();
      expect(trend).toBe('increasing');
    });
  });

  describe('Export and Import', () => {
    it('should export metrics to JSON', () => {
      analytics.recordHit('key1');
      analytics.recordMiss('key2');
      
      const exported = analytics.exportMetrics();
      const parsed = JSON.parse(exported);
      
      expect(parsed.metrics.totalHits).toBe(1);
      expect(parsed.metrics.totalMisses).toBe(1);
      expect(parsed.timestamp).toBeDefined();
    });

    it('should import metrics from JSON', () => {
      const data = {
        metrics: {
          totalHits: 100,
          totalMisses: 20,
          hitRate: 0.833
        },
        timestamp: new Date().toISOString()
      };

      analytics.importMetrics(JSON.stringify(data));
      
      const metrics = analytics.getMetrics();
      expect(metrics.totalHits).toBe(100);
      expect(metrics.totalMisses).toBe(20);
    });
  });

  describe('Reset and Cleanup', () => {
    it('should reset all metrics', () => {
      analytics.recordHit('key1');
      analytics.recordMiss('key2');
      analytics.updateStorageMetrics({
        entriesCount: 100,
        memoryUsage: 1024,
        diskUsage: 2048,
        compressionRatio: 0.5
      });

      analytics.reset();

      const metrics = analytics.getMetrics();
      expect(metrics.totalHits).toBe(0);
      expect(metrics.totalMisses).toBe(0);
      expect(metrics.entriesCount).toBe(0);
    });

    it('should cleanup old statistics', () => {
      const oldDate = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000); // 7 days ago
      
      analytics.recordHit('old-key', oldDate);
      analytics.recordHit('new-key', new Date());

      analytics.cleanup(7 * 24 * 60 * 60 * 1000); // Cleanup older than 7 days

      const keyStats = analytics.getKeyStatistics();
      expect(keyStats.has('old-key')).toBe(false);
      expect(keyStats.has('new-key')).toBe(true);
    });
  });
});