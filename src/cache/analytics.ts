/**
 * Cache Analytics Implementation
 * Performance monitoring and reporting for cache operations
 */

/**
 * Cache metrics interface
 */
export interface CacheMetrics {
  totalHits: number;
  totalMisses: number;
  hitRate: number;
  totalOperations: number;
  averageGetTime: number;
  averageSetTime: number;
  averageDeleteTime: number;
  entriesCount: number;
  memoryUsage: number;
  diskUsage: number;
  compressionRatio: number;
  evictionCount: number;
}

/**
 * Performance report interface
 */
export interface PerformanceReport {
  summary: {
    hitRate: number;
    totalRequests: number;
    averageLatency: number;
  };
  storage: {
    entriesCount: number;
    memoryUsage: number;
    diskUsage: number;
    compressionRatio: number;
  };
  hotKeys: Array<{
    key: string;
    accessCount: number;
    hitRate: number;
  }>;
  recommendations: string[];
}

/**
 * Key statistics
 */
interface KeyStats {
  hits: number;
  misses: number;
  lastAccess: Date;
}

/**
 * Operation timing
 */
interface OperationTiming {
  startTime: number;
  operation: string;
  key: string;
}

/**
 * Storage metrics update
 */
interface StorageUpdate {
  entriesCount: number;
  memoryUsage: number;
  diskUsage: number;
  compressionRatio: number;
}

/**
 * Cache analytics engine
 */
export class CacheAnalytics {
  private metrics: CacheMetrics;
  private keyStats: Map<string, KeyStats> = new Map();
  private operationTimings: Map<string, OperationTiming> = new Map();
  private evictionReasons: Map<string, number> = new Map();
  private operationLatencies: {
    get: number[];
    set: number[];
    delete: number[];
  };
  private timeSeriesData: Array<{
    timestamp: Date;
    hits: number;
    misses: number;
  }> = [];

  constructor() {
    this.metrics = this.createEmptyMetrics();
    this.operationLatencies = {
      get: [],
      set: [],
      delete: []
    };
  }

  /**
   * Record a cache hit
   */
  recordHit(key: string, timestamp?: Date): void {
    this.metrics.totalHits++;
    this.updateHitRate();

    const stats = this.keyStats.get(key) || { hits: 0, misses: 0, lastAccess: new Date() };
    stats.hits++;
    stats.lastAccess = timestamp || new Date();
    this.keyStats.set(key, stats);

    // Record time series data
    this.recordTimeSeriesPoint('hit', timestamp);
  }

  /**
   * Record a cache miss
   */
  recordMiss(key: string, timestamp?: Date): void {
    this.metrics.totalMisses++;
    this.updateHitRate();

    const stats = this.keyStats.get(key) || { hits: 0, misses: 0, lastAccess: new Date() };
    stats.misses++;
    stats.lastAccess = timestamp || new Date();
    this.keyStats.set(key, stats);

    // Record time series data
    this.recordTimeSeriesPoint('miss', timestamp);
  }

  /**
   * Start tracking an operation
   */
  startOperation(operation: string, key: string): void {
    const id = `${operation}:${key}:${Date.now()}`;
    this.operationTimings.set(id, {
      startTime: Date.now(),
      operation,
      key
    });
  }

  /**
   * End tracking an operation
   */
  endOperation(operation: string, key: string): void {
    const now = Date.now();
    
    // Find the matching operation
    let timingKey: string | undefined;
    let timing: OperationTiming | undefined;
    
    for (const [k, v] of this.operationTimings.entries()) {
      if (v.operation === operation && v.key === key) {
        timingKey = k;
        timing = v;
        break;
      }
    }

    if (timing && timingKey) {
      const latency = now - timing.startTime;
      
      // Record latency
      if (operation === 'get' || operation === 'set' || operation === 'delete') {
        this.operationLatencies[operation].push(latency);
      }

      // Update metrics
      this.metrics.totalOperations++;
      this.updateAverageLatencies();

      // Clean up
      this.operationTimings.delete(timingKey);
    }
  }

  /**
   * Update storage metrics
   */
  updateStorageMetrics(update: StorageUpdate): void {
    this.metrics.entriesCount = update.entriesCount;
    this.metrics.memoryUsage = update.memoryUsage;
    this.metrics.diskUsage = update.diskUsage;
    this.metrics.compressionRatio = update.compressionRatio;
  }

  /**
   * Record an eviction event
   */
  recordEviction(key: string, reason: string): void {
    this.metrics.evictionCount++;
    this.evictionReasons.set(reason, (this.evictionReasons.get(reason) || 0) + 1);
  }

  /**
   * Get current metrics
   */
  getMetrics(): CacheMetrics {
    return { ...this.metrics };
  }

  /**
   * Get key statistics
   */
  getKeyStatistics(): Map<string, KeyStats> {
    return new Map(this.keyStats);
  }

  /**
   * Get eviction reasons
   */
  getEvictionReasons(): Map<string, number> {
    return new Map(this.evictionReasons);
  }

  /**
   * Get hot keys
   */
  getHotKeys(topN: number): Array<{ key: string; accessCount: number; hitRate: number }> {
    const keyAccess: Array<{ key: string; accessCount: number; hitRate: number }> = [];

    for (const [key, stats] of this.keyStats.entries()) {
      const totalAccess = stats.hits + stats.misses;
      const hitRate = totalAccess > 0 ? stats.hits / totalAccess : 0;
      
      keyAccess.push({
        key,
        accessCount: totalAccess,
        hitRate
      });
    }

    // Sort by access count and return top N
    return keyAccess
      .sort((a, b) => b.accessCount - a.accessCount)
      .slice(0, topN);
  }

  /**
   * Get metrics by time window
   */
  getMetricsByTimeWindow(window: 'hour' | 'day' | 'week'): Array<{ timestamp: Date; hits: number; misses: number }> {
    const now = Date.now();
    const windowMs = window === 'hour' ? 3600000 : window === 'day' ? 86400000 : 604800000;
    const buckets = new Map<number, { hits: number; misses: number }>();

    for (const point of this.timeSeriesData) {
      const bucketIndex = Math.floor(point.timestamp.getTime() / windowMs);
      const bucket = buckets.get(bucketIndex) || { hits: 0, misses: 0 };
      bucket.hits += point.hits;
      bucket.misses += point.misses;
      buckets.set(bucketIndex, bucket);
    }

    return Array.from(buckets.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([index, data]) => ({
        timestamp: new Date(index * windowMs),
        hits: data.hits,
        misses: data.misses
      }));
  }

  /**
   * Get usage trend
   */
  getTrend(): 'increasing' | 'decreasing' | 'stable' {
    const windows = this.getMetricsByTimeWindow('hour');
    
    if (windows.length < 2) {
      return 'stable';
    }

    const recent = windows.slice(-3);
    let increasingCount = 0;
    let decreasingCount = 0;

    for (let i = 1; i < recent.length; i++) {
      const prevTotal = recent[i - 1].hits + recent[i - 1].misses;
      const currTotal = recent[i].hits + recent[i].misses;
      
      if (currTotal > prevTotal) {
        increasingCount++;
      } else if (currTotal < prevTotal) {
        decreasingCount++;
      }
    }

    if (increasingCount > decreasingCount) {
      return 'increasing';
    } else if (decreasingCount > increasingCount) {
      return 'decreasing';
    }

    return 'stable';
  }

  /**
   * Generate performance report
   */
  generateReport(): PerformanceReport {
    const totalRequests = this.metrics.totalHits + this.metrics.totalMisses;
    const avgLatency = this.calculateOverallAverageLatency();

    const report: PerformanceReport = {
      summary: {
        hitRate: this.metrics.hitRate,
        totalRequests,
        averageLatency: avgLatency
      },
      storage: {
        entriesCount: this.metrics.entriesCount,
        memoryUsage: this.metrics.memoryUsage,
        diskUsage: this.metrics.diskUsage,
        compressionRatio: this.metrics.compressionRatio
      },
      hotKeys: this.getHotKeys(10),
      recommendations: this.generateRecommendations()
    };

    return report;
  }

  /**
   * Export metrics as JSON
   */
  exportMetrics(): string {
    return JSON.stringify({
      metrics: this.metrics,
      keyStats: Array.from(this.keyStats.entries()),
      evictionReasons: Array.from(this.evictionReasons.entries()),
      timestamp: new Date().toISOString()
    }, null, 2);
  }

  /**
   * Import metrics from JSON
   */
  importMetrics(json: string): void {
    try {
      const data = JSON.parse(json);
      
      if (data.metrics) {
        this.metrics = { ...this.createEmptyMetrics(), ...data.metrics };
      }

      if (data.keyStats) {
        this.keyStats = new Map(data.keyStats);
      }

      if (data.evictionReasons) {
        this.evictionReasons = new Map(data.evictionReasons);
      }
    } catch (error) {
      console.error('Failed to import metrics:', error);
    }
  }

  /**
   * Reset all metrics
   */
  reset(): void {
    this.metrics = this.createEmptyMetrics();
    this.keyStats.clear();
    this.operationTimings.clear();
    this.evictionReasons.clear();
    this.operationLatencies = {
      get: [],
      set: [],
      delete: []
    };
    this.timeSeriesData = [];
  }

  /**
   * Cleanup old statistics
   */
  cleanup(maxAge: number): void {
    const cutoff = Date.now() - maxAge;

    // Clean up key stats
    for (const [key, stats] of this.keyStats.entries()) {
      if (stats.lastAccess.getTime() <= cutoff) {
        this.keyStats.delete(key);
      }
    }

    // Clean up time series data
    this.timeSeriesData = this.timeSeriesData.filter(
      point => point.timestamp.getTime() > cutoff
    );
  }

  /**
   * Private: Create empty metrics
   */
  private createEmptyMetrics(): CacheMetrics {
    return {
      totalHits: 0,
      totalMisses: 0,
      hitRate: 0,
      totalOperations: 0,
      averageGetTime: 0,
      averageSetTime: 0,
      averageDeleteTime: 0,
      entriesCount: 0,
      memoryUsage: 0,
      diskUsage: 0,
      compressionRatio: 0,
      evictionCount: 0
    };
  }

  /**
   * Private: Update hit rate
   */
  private updateHitRate(): void {
    const total = this.metrics.totalHits + this.metrics.totalMisses;
    this.metrics.hitRate = total > 0 ? this.metrics.totalHits / total : 0;
  }

  /**
   * Private: Update average latencies
   */
  private updateAverageLatencies(): void {
    this.metrics.averageGetTime = this.calculateAverage(this.operationLatencies.get);
    this.metrics.averageSetTime = this.calculateAverage(this.operationLatencies.set);
    this.metrics.averageDeleteTime = this.calculateAverage(this.operationLatencies.delete);
  }

  /**
   * Private: Calculate average
   */
  private calculateAverage(values: number[]): number {
    if (values.length === 0) {
      return 0;
    }
    const sum = values.reduce((a, b) => a + b, 0);
    return sum / values.length;
  }

  /**
   * Private: Calculate overall average latency
   */
  private calculateOverallAverageLatency(): number {
    const allLatencies = [
      ...this.operationLatencies.get,
      ...this.operationLatencies.set,
      ...this.operationLatencies.delete
    ];
    return this.calculateAverage(allLatencies);
  }

  /**
   * Private: Generate recommendations
   */
  private generateRecommendations(): string[] {
    const recommendations: string[] = [];

    // Check hit rate
    if (this.metrics.hitRate < 0.5) {
      recommendations.push(`Consider increasing cache size or TTL - hit rate is low (${Math.round(this.metrics.hitRate * 100)}%)`);
    }

    // Check eviction rate
    if (this.metrics.evictionCount > this.metrics.totalHits * 0.1) {
      const topReason = this.getTopEvictionReason();
      if (topReason === 'maxEntries') {
        recommendations.push('High eviction rate detected - consider increasing max entries');
      } else if (topReason === 'maxSize') {
        recommendations.push('High eviction rate due to size limits - consider increasing max size');
      }
    }

    // Check compression efficiency
    if (this.metrics.compressionRatio > 0 && this.metrics.compressionRatio < 0.5) {
      recommendations.push('Compression is very effective - consider enabling for more data types');
    }

    // Check operation latency
    if (this.metrics.averageGetTime > 10) {
      recommendations.push('High average GET latency detected - consider optimizing storage backend');
    }

    // Check memory usage
    const memoryUsageMB = this.metrics.memoryUsage / (1024 * 1024);
    if (memoryUsageMB > 100) {
      recommendations.push(`High memory usage (${Math.round(memoryUsageMB)}MB) - consider enabling compression or reducing cache size`);
    }

    if (recommendations.length === 0) {
      recommendations.push('Cache is performing well - no optimizations needed');
    }

    return recommendations;
  }

  /**
   * Private: Get top eviction reason
   */
  private getTopEvictionReason(): string | undefined {
    let topReason: string | undefined;
    let maxCount = 0;

    for (const [reason, count] of this.evictionReasons.entries()) {
      if (count > maxCount) {
        maxCount = count;
        topReason = reason;
      }
    }

    return topReason;
  }

  /**
   * Private: Record time series point
   */
  private recordTimeSeriesPoint(type: 'hit' | 'miss', timestamp?: Date): void {
    const point = {
      timestamp: timestamp || new Date(),
      hits: type === 'hit' ? 1 : 0,
      misses: type === 'miss' ? 1 : 0
    };

    this.timeSeriesData.push(point);

    // Keep only last 24 hours of data
    const cutoff = Date.now() - 24 * 60 * 60 * 1000;
    this.timeSeriesData = this.timeSeriesData.filter(
      p => p.timestamp.getTime() >= cutoff
    );
  }
}