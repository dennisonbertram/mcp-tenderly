/**
 * Cache Strategy Implementations
 * Different caching strategies for various data types
 */

import crypto from 'crypto';

/**
 * Cache strategy interface
 */
export interface CacheStrategy {
  /** Generate cache key from input */
  generateKey(input: any): string;
  
  /** Get TTL for cache entry */
  getTTL(input: any): number;
  
  /** Determine if input should be cached */
  shouldCache(input: any): boolean;
  
  /** Whether to compress cached data */
  compress?: boolean;
  
  /** Cache priority level */
  priority?: 'high' | 'medium' | 'low';
}

/**
 * Create a deterministic cache key from any object
 */
export function createCacheKey(obj: any): string {
  const normalized = normalizeForHashing(obj);
  const hash = crypto.createHash('sha256');
  hash.update(JSON.stringify(normalized));
  return hash.digest('hex');
}

/**
 * Normalize object for consistent hashing
 */
function normalizeForHashing(obj: any): any {
  if (obj === null) {
    return null;
  }

  if (obj === undefined) {
    return undefined;
  }

  if (obj instanceof Date) {
    return obj.toISOString();
  }

  if (Array.isArray(obj)) {
    return obj.map(item => normalizeForHashing(item));
  }

  if (typeof obj === 'object') {
    const sorted: any = {};
    const keys = Object.keys(obj).sort();
    for (const key of keys) {
      sorted[key] = normalizeForHashing(obj[key]);
    }
    return sorted;
  }

  return obj;
}

/**
 * Cache strategy for simulation results
 */
export class SimulationCacheStrategy implements CacheStrategy {
  readonly priority = 'high' as const;
  readonly compress = true;

  generateKey(input: any): string {
    // Create key from transaction parameters
    const keyData = {
      networkId: input.networkId || input.network,
      from: input.from,
      to: input.to,
      data: input.data,
      value: input.value,
      blockNumber: input.blockNumber
    };

    return `sim:${createCacheKey(keyData)}`;
  }

  getTTL(input: any): number {
    // 1 hour default - blockchain state changes
    if (input.ttl) {
      return input.ttl;
    }

    // Shorter TTL for pending transactions
    if (input.blockNumber === 'pending') {
      return 300; // 5 minutes
    }

    return 3600; // 1 hour
  }

  shouldCache(input: any): boolean {
    // Cache if we have essential transaction data
    if (!input || typeof input !== 'object') {
      return false;
    }

    // Must have network and at least from/to
    const hasNetwork = input.networkId || input.network;
    const hasAddress = input.from || input.to;

    return !!(hasNetwork && hasAddress);
  }
}

/**
 * Cache strategy for transaction traces
 */
export class TraceCacheStrategy implements CacheStrategy {
  readonly priority = 'medium' as const;
  readonly compress = true;

  generateKey(input: any): string {
    const network = input.network || input.networkId || 'unknown';
    const txHash = input.txHash || input.hash || '';

    return `trace:${network}:${txHash}`;
  }

  getTTL(input: any): number {
    // 24 hours - traces don't change once mined
    return input.ttl || 86400;
  }

  shouldCache(input: any): boolean {
    if (!input || typeof input !== 'object') {
      return false;
    }

    const txHash = input.txHash || input.hash;
    
    // Must have valid transaction hash
    if (!txHash || typeof txHash !== 'string') {
      return false;
    }

    // Basic validation of hash format (0x prefix)
    if (!txHash.startsWith('0x')) {
      return false;
    }

    return true;
  }
}

/**
 * Cache strategy for forensic analysis reports
 */
export class ForensicCacheStrategy implements CacheStrategy {
  readonly priority = 'low' as const;
  readonly compress = false; // Reports are already optimized

  generateKey(input: any): string {
    // Hash all analysis parameters
    return `forensic:${createCacheKey(input)}`;
  }

  getTTL(input: any): number {
    // 6 hours - analysis may improve over time
    return input.ttl || 21600;
  }

  shouldCache(input: any): boolean {
    // Cache all forensic analysis by default
    // They're expensive to regenerate
    return true;
  }
}

/**
 * Cache strategy for contract metadata
 */
export class ContractCacheStrategy implements CacheStrategy {
  readonly priority = 'medium' as const;
  readonly compress = false;

  generateKey(input: any): string {
    const network = input.network || input.networkId || 'unknown';
    const address = input.address || input.contract || '';

    return `contract:${network}:${address.toLowerCase()}`;
  }

  getTTL(input: any): number {
    // 1 week - contract metadata rarely changes
    return input.ttl || 604800;
  }

  shouldCache(input: any): boolean {
    if (!input || typeof input !== 'object') {
      return false;
    }

    const address = input.address || input.contract;
    
    // Must have valid address
    if (!address || typeof address !== 'string') {
      return false;
    }

    // Basic Ethereum address validation
    if (!address.startsWith('0x') || address.length !== 42) {
      return false;
    }

    return true;
  }
}

/**
 * Cache strategy for gas estimation
 */
export class GasEstimationCacheStrategy implements CacheStrategy {
  readonly priority = 'high' as const;
  readonly compress = false;

  generateKey(input: any): string {
    const keyData = {
      network: input.network || input.networkId,
      from: input.from,
      to: input.to,
      data: input.data,
      value: input.value
    };

    return `gas:${createCacheKey(keyData)}`;
  }

  getTTL(input: any): number {
    // 5 minutes - gas prices change frequently
    return input.ttl || 300;
  }

  shouldCache(input: any): boolean {
    if (!input || typeof input !== 'object') {
      return false;
    }

    // Must have essential transaction data
    return !!(input.from && input.to);
  }
}

/**
 * Cache strategy manager
 */
export class CacheStrategyManager {
  private strategies: Map<string, CacheStrategy> = new Map();

  constructor() {
    // Register default strategies
    this.register('simulation', new SimulationCacheStrategy());
    this.register('trace', new TraceCacheStrategy());
    this.register('forensic', new ForensicCacheStrategy());
    this.register('contract', new ContractCacheStrategy());
    this.register('gas', new GasEstimationCacheStrategy());
  }

  /**
   * Register a cache strategy
   */
  register(name: string, strategy: CacheStrategy): void {
    this.strategies.set(name, strategy);
  }

  /**
   * Get a cache strategy by name
   */
  get(name: string): CacheStrategy | undefined {
    return this.strategies.get(name);
  }

  /**
   * Get all registered strategies
   */
  getAll(): Map<string, CacheStrategy> {
    return new Map(this.strategies);
  }

  /**
   * Select best strategy for given data type
   */
  selectStrategy(dataType: string, input?: any): CacheStrategy | undefined {
    // Direct match
    const strategy = this.strategies.get(dataType);
    if (strategy) {
      return strategy;
    }

    // Try to infer from input
    if (input) {
      // Check for simulation data
      if (input.from && input.to && input.networkId) {
        return this.strategies.get('simulation');
      }

      // Check for trace data
      if (input.txHash || input.hash) {
        return this.strategies.get('trace');
      }

      // Check for contract data
      if (input.contract || (input.address && input.abi)) {
        return this.strategies.get('contract');
      }
    }

    return undefined;
  }
}