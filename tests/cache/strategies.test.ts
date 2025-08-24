/**
 * Tests for Cache Strategies
 * Testing different caching strategies for various data types
 */

import { describe, it, expect, beforeEach } from 'vitest';
import {
  CacheStrategy,
  SimulationCacheStrategy,
  TraceCacheStrategy,
  ForensicCacheStrategy,
  createCacheKey
} from '../../src/cache/strategies';

describe('Cache Strategies', () => {
  describe('SimulationCacheStrategy', () => {
    let strategy: SimulationCacheStrategy;

    beforeEach(() => {
      strategy = new SimulationCacheStrategy();
    });

    it('should generate consistent keys for same input', () => {
      const input = {
        networkId: 1,
        from: '0x123',
        to: '0x456',
        data: '0xabcdef',
        value: '1000000000000000000',
        blockNumber: 12345678
      };

      const key1 = strategy.generateKey(input);
      const key2 = strategy.generateKey(input);

      expect(key1).toBe(key2);
      expect(key1).toMatch(/^sim:[a-f0-9]{64}$/);
    });

    it('should generate different keys for different inputs', () => {
      const input1 = { networkId: 1, from: '0x123' };
      const input2 = { networkId: 2, from: '0x123' };

      const key1 = strategy.generateKey(input1);
      const key2 = strategy.generateKey(input2);

      expect(key1).not.toBe(key2);
    });

    it('should provide appropriate TTL', () => {
      const input = { networkId: 1, from: '0x123' };
      const ttl = strategy.getTTL(input);
      
      expect(ttl).toBe(3600); // 1 hour default
    });

    it('should determine if caching is appropriate', () => {
      const validInput = { networkId: 1, from: '0x123', to: '0x456' };
      expect(strategy.shouldCache(validInput)).toBe(true);

      const invalidInput = null;
      expect(strategy.shouldCache(invalidInput)).toBe(false);
    });

    it('should handle complex transaction data', () => {
      const complexInput = {
        networkId: 1,
        from: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb0',
        to: '0x5ACC84a3e955Bdd76467d3348077d003f00fFB97',
        data: '0xa9059cbb000000000000000000000000',
        value: '0',
        gas: 21000,
        gasPrice: '20000000000',
        nonce: 42,
        blockNumber: 15000000,
        timestamp: 1650000000
      };

      const key = strategy.generateKey(complexInput);
      expect(key).toMatch(/^sim:[a-f0-9]{64}$/);
      expect(strategy.shouldCache(complexInput)).toBe(true);
    });

    it('should recommend compression for large results', () => {
      expect(strategy.compress).toBe(true);
    });

    it('should have high priority', () => {
      expect(strategy.priority).toBe('high');
    });
  });

  describe('TraceCacheStrategy', () => {
    let strategy: TraceCacheStrategy;

    beforeEach(() => {
      strategy = new TraceCacheStrategy();
    });

    it('should generate keys with network and hash', () => {
      const input = {
        network: 'mainnet',
        txHash: '0xabc123def456'
      };

      const key = strategy.generateKey(input);
      expect(key).toBe('trace:mainnet:0xabc123def456');
    });

    it('should handle numeric network IDs', () => {
      const input = {
        networkId: 1,
        txHash: '0xabc123'
      };

      const key = strategy.generateKey(input);
      expect(key).toBe('trace:1:0xabc123');
    });

    it('should provide longer TTL for traces', () => {
      const input = { network: 'mainnet', txHash: '0xabc' };
      const ttl = strategy.getTTL(input);
      
      expect(ttl).toBe(86400); // 24 hours
    });

    it('should validate transaction hash format', () => {
      const validInput = { network: 'mainnet', txHash: '0xabc123' };
      expect(strategy.shouldCache(validInput)).toBe(true);

      const invalidInput = { network: 'mainnet', txHash: 'invalid' };
      expect(strategy.shouldCache(invalidInput)).toBe(false);

      const missingHash = { network: 'mainnet' };
      expect(strategy.shouldCache(missingHash)).toBe(false);
    });

    it('should recommend compression', () => {
      expect(strategy.compress).toBe(true);
    });

    it('should have medium priority', () => {
      expect(strategy.priority).toBe('medium');
    });
  });

  describe('ForensicCacheStrategy', () => {
    let strategy: ForensicCacheStrategy;

    beforeEach(() => {
      strategy = new ForensicCacheStrategy();
    });

    it('should generate hash-based keys for analysis params', () => {
      const input = {
        analysisType: 'security',
        contractAddress: '0x123',
        methodSignature: 'transfer(address,uint256)',
        parameters: {
          depth: 3,
          includeStorage: true
        }
      };

      const key = strategy.generateKey(input);
      expect(key).toMatch(/^forensic:[a-f0-9]{64}$/);
    });

    it('should generate consistent keys for same analysis', () => {
      const params = {
        type: 'reentrancy',
        contract: '0xabc',
        depth: 5
      };

      const key1 = strategy.generateKey(params);
      const key2 = strategy.generateKey(params);

      expect(key1).toBe(key2);
    });

    it('should provide moderate TTL', () => {
      const input = { type: 'analysis' };
      const ttl = strategy.getTTL(input);
      
      expect(ttl).toBe(21600); // 6 hours
    });

    it('should cache most analysis requests', () => {
      const validInput = { analysisType: 'security', data: {} };
      expect(strategy.shouldCache(validInput)).toBe(true);

      const emptyInput = {};
      expect(strategy.shouldCache(emptyInput)).toBe(true);
    });

    it('should not compress forensic reports', () => {
      expect(strategy.compress).toBe(false);
    });

    it('should have low priority', () => {
      expect(strategy.priority).toBe('low');
    });
  });

  describe('Cache Key Generation', () => {
    it('should create deterministic keys from objects', () => {
      const obj = {
        z: 'last',
        a: 'first',
        m: 'middle',
        nested: {
          prop1: 'value1',
          prop2: 'value2'
        }
      };

      const key1 = createCacheKey(obj);
      const key2 = createCacheKey(obj);

      expect(key1).toBe(key2);
      expect(key1).toMatch(/^[a-f0-9]{64}$/);
    });

    it('should handle arrays consistently', () => {
      const arr = [3, 1, 4, 1, 5, 9, 2, 6];
      const key = createCacheKey(arr);
      
      expect(key).toMatch(/^[a-f0-9]{64}$/);
      
      // Same array should produce same key
      const key2 = createCacheKey([3, 1, 4, 1, 5, 9, 2, 6]);
      expect(key2).toBe(key);
    });

    it('should handle dates consistently', () => {
      const date = new Date('2024-01-01T00:00:00Z');
      const key1 = createCacheKey({ date });
      const key2 = createCacheKey({ date: new Date('2024-01-01T00:00:00Z') });
      
      expect(key1).toBe(key2);
    });

    it('should handle null and undefined', () => {
      const key1 = createCacheKey({ value: null });
      const key2 = createCacheKey({ value: undefined });
      
      expect(key1).not.toBe(key2);
      expect(key1).toMatch(/^[a-f0-9]{64}$/);
      expect(key2).toMatch(/^[a-f0-9]{64}$/);
    });

    it('should create different keys for different objects', () => {
      const key1 = createCacheKey({ a: 1 });
      const key2 = createCacheKey({ a: 2 });
      const key3 = createCacheKey({ b: 1 });
      
      expect(key1).not.toBe(key2);
      expect(key1).not.toBe(key3);
      expect(key2).not.toBe(key3);
    });
  });

  describe('Custom Strategy Creation', () => {
    it('should allow creation of custom strategies', () => {
      class CustomStrategy implements CacheStrategy {
        priority = 'high' as const;
        compress = false;
        
        generateKey(input: any): string {
          return `custom:${input.id}`;
        }
        
        getTTL(input: any): number {
          return input.ttl || 7200;
        }
        
        shouldCache(input: any): boolean {
          return input.id !== undefined;
        }
      }

      const strategy = new CustomStrategy();
      
      expect(strategy.generateKey({ id: '123' })).toBe('custom:123');
      expect(strategy.getTTL({ id: '123' })).toBe(7200);
      expect(strategy.getTTL({ id: '123', ttl: 3600 })).toBe(3600);
      expect(strategy.shouldCache({ id: '123' })).toBe(true);
      expect(strategy.shouldCache({})).toBe(false);
    });
  });
});