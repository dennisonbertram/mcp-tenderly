/**
 * Tests for Simulation Engine
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { SimulationEngine } from '../../src/simulation/engine';
import { TenderlyClient } from '../../src/tenderly/client';
import type { TenderlyConfig } from '../../src/core/config';
import type {
  SimulationRequest,
  EnrichedSimulationResult,
  BatchSimulationResult,
  StateOverrides
} from '../../src/simulation/engine-types';
import type { TransactionSimulation } from '../../src/simulation/types';

// Mock the TenderlyClient
vi.mock('../../src/tenderly/client');

describe('SimulationEngine', () => {
  let engine: SimulationEngine;
  let mockClient: TenderlyClient;
  let config: TenderlyConfig;

  beforeEach(() => {
    // Setup config
    config = {
      apiKey: 'test-api-key',
      apiUrl: 'https://api.tenderly.co',
      accountSlug: 'test-account',
      projectSlug: 'test-project'
    };

    // Create mock client
    mockClient = new TenderlyClient(config) as any;
    
    // Create engine instance
    engine = new SimulationEngine(mockClient);
    
    // Reset all mocks
    vi.clearAllMocks();
  });

  describe('simulate', () => {
    it('should simulate a single transaction', async () => {
      const request: SimulationRequest = {
        from: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb1',
        to: '0x5ACC84a3e955Bdd76467d3348077d003f00fFB97',
        value: 1000000000000000000n,
        gas: 21000n,
        gasPrice: 20000000000n,
        network: 'mainnet'
      };

      const mockSimulation: TransactionSimulation = {
        transactionHash: '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
        network: 'mainnet',
        success: true,
        gasUsed: 21000n,
        gasPrice: 20000000000n,
        stateChanges: [],
        assetTransfers: [{
          from: request.from,
          to: request.to,
          value: request.value!,
          asset: 'ETH',
          type: 'native'
        }],
        logs: [],
        timestamp: new Date()
      };

      vi.mocked(mockClient.simulateTransaction).mockResolvedValue(mockSimulation);

      const result = await engine.simulate(request);

      expect(result).toBeDefined();
      expect(result.transactionHash).toBe(mockSimulation.transactionHash);
      expect(result.analysis).toBeDefined();
      expect(result.analysis.gasEfficiency).toBeGreaterThanOrEqual(0);
      expect(result.analysis.gasEfficiency).toBeLessThanOrEqual(1);
      expect(result.analysis.riskLevel).toMatch(/^(low|medium|high)$/);
      expect(result.patterns).toBeInstanceOf(Array);
    });

    it('should handle simulation failures', async () => {
      const request: SimulationRequest = {
        from: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb1',
        to: '0x5ACC84a3e955Bdd76467d3348077d003f00fFB97',
        data: '0xdeadbeef',
        network: 'mainnet'
      };

      const mockSimulation: TransactionSimulation = {
        transactionHash: '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
        network: 'mainnet',
        success: false,
        gasUsed: 50000n,
        gasPrice: 20000000000n,
        stateChanges: [],
        assetTransfers: [],
        logs: [],
        revertReason: 'Execution reverted',
        timestamp: new Date()
      };

      vi.mocked(mockClient.simulateTransaction).mockResolvedValue(mockSimulation);

      const result = await engine.simulate(request);

      expect(result.success).toBe(false);
      expect(result.revertReason).toBe('Execution reverted');
      expect(result.analysis.riskLevel).toBe('high');
      expect(result.analysis.recommendations).toContain('Transaction failed - review the revert reason: Execution reverted');
    });

    it('should detect MEV opportunities', async () => {
      const request: SimulationRequest = {
        from: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb1',
        to: '0x5ACC84a3e955Bdd76467d3348077d003f00fFB97',
        data: '0x38ed1739', // Uniswap swapExactTokensForTokens
        value: 0n,
        gas: 200000n,
        gasPrice: 50000000000n,
        network: 'mainnet'
      };

      const mockSimulation: TransactionSimulation = {
        transactionHash: '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
        network: 'mainnet',
        success: true,
        gasUsed: 180000n,
        gasPrice: 50000000000n,
        stateChanges: [
          {
            address: '0x5ACC84a3e955Bdd76467d3348077d003f00fFB97',
            key: '0x01',
            oldValue: '0x1000',
            newValue: '0x2000'
          }
        ],
        assetTransfers: [
          {
            from: request.from,
            to: '0x7a250d5630B4cF539739dF2C5dAcb4c659F2488D', // Uniswap V2 Router
            value: 1000000000000000000n,
            asset: 'USDC',
            type: 'erc20',
            tokenAddress: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48'
          },
          {
            from: '0x7a250d5630B4cF539739dF2C5dAcb4c659F2488D', // Uniswap V2 Router
            to: request.from,
            value: 1100000000000000000n,
            asset: 'DAI',
            type: 'erc20',
            tokenAddress: '0x6B175474E89094C44Da98b954EedeAC495271d0F'
          }
        ],
        logs: [],
        timestamp: new Date()
      };

      vi.mocked(mockClient.simulateTransaction).mockResolvedValue(mockSimulation);

      const result = await engine.simulate(request);

      // Should detect potential MEV
      const mevPattern = result.patterns.find(p => p.type === 'mev_opportunity');
      expect(mevPattern).toBeDefined();
      expect(mevPattern?.severity).toBe('medium');
    });
  });

  describe('simulateBatch', () => {
    it('should simulate multiple transactions', async () => {
      const requests: SimulationRequest[] = [
        {
          from: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb1',
          to: '0x5ACC84a3e955Bdd76467d3348077d003f00fFB97',
          value: 1000000000000000000n,
          network: 'mainnet'
        },
        {
          from: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb1',
          to: '0x1234567890123456789012345678901234567890',
          value: 2000000000000000000n,
          network: 'mainnet'
        }
      ];

      const mockSimulations = requests.map((req, i) => ({
        transactionHash: `0x${i.toString().padStart(64, '0')}`,
        network: 'mainnet',
        success: true,
        gasUsed: 21000n,
        gasPrice: 20000000000n,
        stateChanges: [],
        assetTransfers: [{
          from: req.from,
          to: req.to,
          value: req.value!,
          asset: 'ETH',
          type: 'native' as const
        }],
        logs: [],
        timestamp: new Date()
      }));

      mockSimulations.forEach(sim => {
        vi.mocked(mockClient.simulateTransaction).mockResolvedValueOnce(sim);
      });

      const result = await engine.simulateBatch(requests);

      expect(result.results).toHaveLength(2);
      expect(result.summary.totalGasUsed).toBe(42000n);
      expect(result.summary.successRate).toBe(1.0);
      expect(result.optimization.recommendations).toBeDefined();
    });

    it('should handle partial batch failures', async () => {
      const requests: SimulationRequest[] = [
        {
          from: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb1',
          to: '0x5ACC84a3e955Bdd76467d3348077d003f00fFB97',
          value: 1000000000000000000n,
          network: 'mainnet'
        },
        {
          from: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb1',
          to: '0x1234567890123456789012345678901234567890',
          data: '0xdeadbeef',
          network: 'mainnet'
        }
      ];

      const successSim: TransactionSimulation = {
        transactionHash: '0x0000000000000000000000000000000000000000000000000000000000000000',
        network: 'mainnet',
        success: true,
        gasUsed: 21000n,
        gasPrice: 20000000000n,
        stateChanges: [],
        assetTransfers: [{
          from: requests[0].from,
          to: requests[0].to,
          value: requests[0].value!,
          asset: 'ETH',
          type: 'native'
        }],
        logs: [],
        timestamp: new Date()
      };

      const failSim: TransactionSimulation = {
        transactionHash: '0x1111111111111111111111111111111111111111111111111111111111111111',
        network: 'mainnet',
        success: false,
        gasUsed: 50000n,
        gasPrice: 20000000000n,
        stateChanges: [],
        assetTransfers: [],
        logs: [],
        revertReason: 'Invalid function',
        timestamp: new Date()
      };

      vi.mocked(mockClient.simulateTransaction)
        .mockResolvedValueOnce(successSim)
        .mockResolvedValueOnce(failSim);

      const result = await engine.simulateBatch(requests);

      expect(result.results).toHaveLength(2);
      expect(result.summary.successRate).toBe(0.5);
      expect(result.results[0].success).toBe(true);
      expect(result.results[1].success).toBe(false);
    });

    it('should optimize batch processing with concurrency control', async () => {
      const requests: SimulationRequest[] = Array.from({ length: 10 }, (_, i) => ({
        from: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb1',
        to: `0x${i.toString().padStart(40, '0')}`,
        value: BigInt(i) * 1000000000000000000n,
        network: 'mainnet'
      }));

      const mockSimulations = requests.map((req, i) => ({
        transactionHash: `0x${i.toString().padStart(64, '0')}`,
        network: 'mainnet',
        success: true,
        gasUsed: 21000n + BigInt(i * 1000),
        gasPrice: 20000000000n,
        stateChanges: [],
        assetTransfers: [],
        logs: [],
        timestamp: new Date()
      }));

      mockSimulations.forEach(sim => {
        vi.mocked(mockClient.simulateTransaction).mockResolvedValueOnce(sim);
      });

      const startTime = Date.now();
      const result = await engine.simulateBatch(requests);
      const duration = Date.now() - startTime;

      expect(result.results).toHaveLength(10);
      expect(result.summary.totalGasUsed).toBeGreaterThan(210000n);
      // Should process with reasonable concurrency (not all sequential)
      expect(duration).toBeLessThan(5000); // Assuming each takes ~100ms, should be faster than sequential
    });
  });

  describe('replayTransaction', () => {
    it('should replay a historical transaction', async () => {
      const hash = '0xabcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890';
      const network = 'mainnet';

      const mockSimulation: TransactionSimulation = {
        transactionHash: hash,
        network,
        success: true,
        gasUsed: 100000n,
        gasPrice: 30000000000n,
        stateChanges: [],
        assetTransfers: [],
        logs: [],
        timestamp: new Date()
      };

      vi.mocked(mockClient.simulateTransaction).mockResolvedValue(mockSimulation);

      const result = await engine.replayTransaction(hash, network);

      expect(result.transactionHash).toBe(hash);
      expect(result.analysis).toBeDefined();
      expect(mockClient.simulateTransaction).toHaveBeenCalledWith(
        expect.objectContaining({
          tx: hash,
          network_id: network
        })
      );
    });

    it('should handle non-existent transactions', async () => {
      const hash = '0xnonexistent234567890abcdef1234567890abcdef1234567890abcdef123456';
      const network = 'mainnet';

      vi.mocked(mockClient.simulateTransaction).mockRejectedValue(
        new Error(`Transaction not found: ${hash}`)
      );

      await expect(engine.replayTransaction(hash, network)).rejects.toThrow('Transaction not found');
    });
  });

  describe('simulateWithOverrides', () => {
    it('should simulate with state overrides', async () => {
      const request: SimulationRequest = {
        from: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb1',
        to: '0x5ACC84a3e955Bdd76467d3348077d003f00fFB97',
        value: 1000000000000000000n,
        network: 'mainnet'
      };

      const overrides: StateOverrides = {
        '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb1': {
          balance: 10000000000000000000n
        }
      };

      const mockSimulation: TransactionSimulation = {
        transactionHash: '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
        network: 'mainnet',
        success: true,
        gasUsed: 21000n,
        gasPrice: 20000000000n,
        stateChanges: [],
        assetTransfers: [],
        logs: [],
        timestamp: new Date()
      };

      vi.mocked(mockClient.simulateTransaction).mockResolvedValue(mockSimulation);

      const result = await engine.simulateWithOverrides(request, overrides);

      expect(result).toBeDefined();
      expect(result.success).toBe(true);
      // Verify overrides were passed to client
      expect(mockClient.simulateTransaction).toHaveBeenCalledWith(
        expect.objectContaining({
          state_overrides: overrides
        })
      );
    });

    it('should simulate with code overrides', async () => {
      const request: SimulationRequest = {
        from: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb1',
        to: '0x5ACC84a3e955Bdd76467d3348077d003f00fFB97',
        data: '0xa9059cbb',
        network: 'mainnet'
      };

      const overrides: StateOverrides = {
        '0x5ACC84a3e955Bdd76467d3348077d003f00fFB97': {
          code: '0x6080604052' // Minimal contract bytecode
        }
      };

      const mockSimulation: TransactionSimulation = {
        transactionHash: '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
        network: 'mainnet',
        success: true,
        gasUsed: 30000n,
        gasPrice: 20000000000n,
        stateChanges: [],
        assetTransfers: [],
        logs: [],
        timestamp: new Date()
      };

      vi.mocked(mockClient.simulateTransaction).mockResolvedValue(mockSimulation);

      const result = await engine.simulateWithOverrides(request, overrides);

      expect(result).toBeDefined();
      expect(mockClient.simulateTransaction).toHaveBeenCalledWith(
        expect.objectContaining({
          state_overrides: overrides
        })
      );
    });
  });

  describe('caching', () => {
    it('should cache simulation results', async () => {
      const request: SimulationRequest = {
        from: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb1',
        to: '0x5ACC84a3e955Bdd76467d3348077d003f00fFB97',
        value: 1000000000000000000n,
        network: 'mainnet',
        blockNumber: 15000000
      };

      const mockSimulation: TransactionSimulation = {
        transactionHash: '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
        network: 'mainnet',
        success: true,
        gasUsed: 21000n,
        gasPrice: 20000000000n,
        stateChanges: [],
        assetTransfers: [],
        logs: [],
        timestamp: new Date()
      };

      vi.mocked(mockClient.simulateTransaction).mockResolvedValue(mockSimulation);

      // First call
      const result1 = await engine.simulate(request);
      expect(mockClient.simulateTransaction).toHaveBeenCalledTimes(1);

      // Second call with same request should use cache
      const result2 = await engine.simulate(request);
      expect(mockClient.simulateTransaction).toHaveBeenCalledTimes(1); // Not called again
      expect(result2).toEqual(result1);
    });

    it('should not cache simulations without block number', async () => {
      const request: SimulationRequest = {
        from: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb1',
        to: '0x5ACC84a3e955Bdd76467d3348077d003f00fFB97',
        value: 1000000000000000000n,
        network: 'mainnet'
        // No blockNumber specified
      };

      const mockSimulation: TransactionSimulation = {
        transactionHash: '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
        network: 'mainnet',
        success: true,
        gasUsed: 21000n,
        gasPrice: 20000000000n,
        stateChanges: [],
        assetTransfers: [],
        logs: [],
        timestamp: new Date()
      };

      vi.mocked(mockClient.simulateTransaction).mockResolvedValue(mockSimulation);

      // First call
      await engine.simulate(request);
      expect(mockClient.simulateTransaction).toHaveBeenCalledTimes(1);

      // Second call should not use cache (no block number = latest block)
      await engine.simulate(request);
      expect(mockClient.simulateTransaction).toHaveBeenCalledTimes(2);
    });
  });

  describe('error handling', () => {
    it('should handle network errors gracefully', async () => {
      const request: SimulationRequest = {
        from: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb1',
        to: '0x5ACC84a3e955Bdd76467d3348077d003f00fFB97',
        network: 'mainnet'
      };

      vi.mocked(mockClient.simulateTransaction).mockRejectedValue(
        new Error('Network timeout')
      );

      await expect(engine.simulate(request)).rejects.toThrow('Network timeout');
    });

    it('should validate request parameters', async () => {
      const invalidRequest = {
        from: 'invalid-address',
        to: '0x5ACC84a3e955Bdd76467d3348077d003f00fFB97',
        network: 'mainnet'
      } as any;

      await expect(engine.simulate(invalidRequest)).rejects.toThrow('Invalid Ethereum address');
    });

    it('should handle rate limiting', async () => {
      const request: SimulationRequest = {
        from: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb1',
        to: '0x5ACC84a3e955Bdd76467d3348077d003f00fFB97',
        network: 'mainnet'
      };

      vi.mocked(mockClient.simulateTransaction).mockRejectedValue(
        new Error('Rate limit exceeded')
      );

      await expect(engine.simulate(request)).rejects.toThrow('Rate limit exceeded');
    });
  });
});