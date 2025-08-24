/**
 * Tests for TenderlyClient
 * Validates the main client class for Tenderly API integration
 */

import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { TenderlyClient } from '../../src/tenderly/client';
import { TenderlyHTTPClient } from '../../src/tenderly/http';
import { createTenderlyConfig } from '../../src/core/config';
import type { TenderlyConfig } from '../../src/core/config';
import type { 
  SimulationRequest, 
  SimulationResponse,
  TraceResponse,
  RPCRequest,
  RPCResponse 
} from '../../src/tenderly/api-types';
import type { TransactionSimulation, TransactionTrace } from '../../src/simulation/types';

// Mock the HTTP client
vi.mock('../../src/tenderly/http');

describe('TenderlyClient', () => {
  let config: TenderlyConfig;
  let client: TenderlyClient;
  let mockHttpClient: any;

  beforeEach(() => {
    vi.clearAllMocks();
    
    // Create test configuration
    config = createTenderlyConfig({
      accessKey: 'test-api-key',
      accountId: 'test-account',
      projectId: 'test-project',
      apiBaseUrl: 'https://api.tenderly.co',
      nodeBaseUrl: 'https://rpc.tenderly.co'
    });

    // Setup mock HTTP client
    mockHttpClient = {
      post: vi.fn(),
      get: vi.fn(),
      getAccountProjectPath: vi.fn().mockReturnValue('/api/v1/account/test-account/project/test-project')
    };

    // Mock the constructor
    (TenderlyHTTPClient as any).mockImplementation(() => mockHttpClient);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('constructor', () => {
    it('should create client with valid config', () => {
      client = new TenderlyClient(config);
      expect(client).toBeInstanceOf(TenderlyClient);
      expect(TenderlyHTTPClient).toHaveBeenCalledWith(config);
    });

    it('should initialize rate limiter', () => {
      client = new TenderlyClient(config);
      // Rate limiter should be initialized internally
      expect(client).toHaveProperty('rateLimiter');
    });

    it('should store config internally', () => {
      client = new TenderlyClient(config);
      expect(client).toHaveProperty('config', config);
    });
  });

  describe('simulateTransaction', () => {
    beforeEach(() => {
      client = new TenderlyClient(config);
    });

    it('should successfully simulate a transaction', async () => {
      const simulationRequest: SimulationRequest = {
        network_id: '1',
        from: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb1',
        to: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb2',
        input: '0x',
        gas: 21000,
        gas_price: '1000000000',
        value: '1000000000000000000'
      };

      const mockResponse: SimulationResponse = {
        transaction: {
          hash: '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
          block_number: 18000000,
          network_id: '1',
          from: simulationRequest.from,
          to: simulationRequest.to,
          input: simulationRequest.input,
          gas: simulationRequest.gas!,
          gas_price: simulationRequest.gas_price!,
          value: simulationRequest.value!,
          status: true
        },
        simulation: {
          status: true,
          gas_used: 21000,
          logs: [],
          asset_changes: [{
            asset_info: {
              type: 'ETH',
              symbol: 'ETH'
            },
            from: simulationRequest.from,
            to: simulationRequest.to,
            amount: simulationRequest.value!
          }],
          error_message: undefined,
          error_reason: undefined
        }
      };

      mockHttpClient.post.mockResolvedValue({ data: mockResponse });

      const result = await client.simulateTransaction(simulationRequest);

      expect(result).toBeDefined();
      expect(result.transactionHash).toBe(mockResponse.transaction.hash);
      expect(result.success).toBe(true);
      expect(result.gasUsed).toBe(21000n);
      expect(result.assetTransfers).toHaveLength(1);
      expect(mockHttpClient.post).toHaveBeenCalledWith(
        '/api/v1/account/test-account/project/test-project/simulate',
        simulationRequest
      );
    });

    it('should handle simulation failure', async () => {
      const simulationRequest: SimulationRequest = {
        network_id: '1',
        from: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb1',
        to: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb2',
        input: '0x',
        gas: 21000
      };

      const mockResponse: SimulationResponse = {
        transaction: {
          hash: '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
          block_number: 18000000,
          network_id: '1',
          from: simulationRequest.from,
          to: simulationRequest.to,
          input: simulationRequest.input,
          gas: simulationRequest.gas!,
          gas_price: '0',
          value: '0',
          status: false
        },
        simulation: {
          status: false,
          gas_used: 21000,
          logs: [],
          asset_changes: [],
          error_message: 'Execution reverted',
          error_reason: 'Insufficient balance'
        }
      };

      mockHttpClient.post.mockResolvedValue({ data: mockResponse });

      const result = await client.simulateTransaction(simulationRequest);

      expect(result.success).toBe(false);
      expect(result.revertReason).toBe('Insufficient balance');
    });

    it('should handle network errors', async () => {
      const simulationRequest: SimulationRequest = {
        network_id: '1',
        from: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb1',
        to: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb2',
        input: '0x'
      };

      mockHttpClient.post.mockRejectedValue(new Error('Network error'));

      await expect(client.simulateTransaction(simulationRequest))
        .rejects.toThrow('Network error');
    });

    it('should respect rate limiting', async () => {
      const simulationRequest: SimulationRequest = {
        network_id: '1',
        from: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb1',
        to: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb2',
        input: '0x'
      };

      const mockResponse: SimulationResponse = {
        transaction: {
          hash: '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
          block_number: 18000000,
          network_id: '1',
          from: simulationRequest.from,
          to: simulationRequest.to,
          input: simulationRequest.input,
          gas: 21000,
          gas_price: '0',
          value: '0',
          status: true
        },
        simulation: {
          status: true,
          gas_used: 21000,
          logs: [],
          asset_changes: []
        }
      };

      mockHttpClient.post.mockResolvedValue({ data: mockResponse });

      // Make multiple requests to trigger rate limiting
      const promises = [];
      for (let i = 0; i < 65; i++) {
        promises.push(client.simulateTransaction(simulationRequest));
      }

      // Some requests should be rate limited
      await expect(Promise.all(promises)).rejects.toThrow();
    });
  });

  describe('traceTransaction', () => {
    beforeEach(() => {
      client = new TenderlyClient(config);
    });

    it('should successfully trace a transaction', async () => {
      const txHash = '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef';
      const network = 'mainnet';

      const mockResponse: TraceResponse = {
        transaction_hash: txHash,
        network_id: '1',
        block_number: 18000000,
        trace: {
          type: 'CALL',
          from: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb1',
          to: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb2',
          value: '1000000000000000000',
          gas: 21000,
          gas_used: 21000,
          input: '0x',
          output: '0x',
          calls: [],
          error: null
        },
        gas_used: 21000,
        gas_price: '1000000000'
      };

      mockHttpClient.get.mockResolvedValue({ data: mockResponse });

      const result = await client.traceTransaction(txHash, network);

      expect(result).toBeDefined();
      expect(result.transactionHash).toBe(txHash);
      expect(result.network).toBe(network);
      expect(result.callTree).toHaveLength(1);
      expect(result.gasAnalysis.totalGasUsed).toBe(21000n);
      expect(mockHttpClient.get).toHaveBeenCalledWith(
        `/api/v1/account/test-account/project/test-project/transactions/${txHash}/trace`
      );
    });

    it('should handle trace not found', async () => {
      const txHash = '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef';
      const network = 'mainnet';

      mockHttpClient.get.mockRejectedValue({
        response: {
          status: 404,
          data: {
            error: {
              message: 'Transaction not found',
              code: 'TRANSACTION_NOT_FOUND',
              status: 404
            }
          }
        }
      });

      await expect(client.traceTransaction(txHash, network))
        .rejects.toThrow('Transaction not found');
    });

    it('should handle invalid transaction hash', async () => {
      const invalidHash = 'invalid-hash';
      const network = 'mainnet';

      await expect(client.traceTransaction(invalidHash, network))
        .rejects.toThrow();
    });
  });

  describe('rpcCall', () => {
    beforeEach(() => {
      client = new TenderlyClient(config);
    });

    it('should successfully make an RPC call', async () => {
      const method = 'eth_getBalance';
      const params = ['0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb1', 'latest'];
      const network = 'mainnet';

      const mockResponse: RPCResponse = {
        result: '0x1234567890abcdef',
        id: 1,
        jsonrpc: '2.0'
      };

      mockHttpClient.post.mockResolvedValue({ data: mockResponse });

      const result = await client.rpcCall(method, params, network);

      expect(result).toBe('0x1234567890abcdef');
      expect(mockHttpClient.post).toHaveBeenCalledWith(
        '/api/v1/account/test-account/project/test-project/rpc',
        {
          method,
          params,
          id: expect.any(Number),
          jsonrpc: '2.0'
        }
      );
    });

    it('should handle RPC errors', async () => {
      const method = 'eth_sendTransaction';
      const params = [{}];
      const network = 'mainnet';

      const mockResponse: RPCResponse = {
        error: {
          code: -32000,
          message: 'Invalid transaction'
        },
        id: 1,
        jsonrpc: '2.0'
      };

      mockHttpClient.post.mockResolvedValue({ data: mockResponse });

      await expect(client.rpcCall(method, params, network))
        .rejects.toThrow('Invalid transaction');
    });

    it('should generate unique request IDs', async () => {
      const method = 'eth_blockNumber';
      const params: unknown[] = [];
      const network = 'mainnet';

      const mockResponse: RPCResponse = {
        result: '0x1234567',
        id: 1,
        jsonrpc: '2.0'
      };

      mockHttpClient.post.mockResolvedValue({ data: mockResponse });

      // Make multiple calls
      await client.rpcCall(method, params, network);
      await client.rpcCall(method, params, network);

      // Check that different IDs were used
      const calls = mockHttpClient.post.mock.calls;
      expect(calls[0][1].id).not.toBe(calls[1][1].id);
    });
  });

  describe('checkHealth', () => {
    beforeEach(() => {
      client = new TenderlyClient(config);
    });

    it('should return true when API is healthy', async () => {
      mockHttpClient.get.mockResolvedValue({ 
        data: { status: 'ok' },
        status: 200 
      });

      const result = await client.checkHealth();
      
      expect(result).toBe(true);
      expect(mockHttpClient.get).toHaveBeenCalledWith('/health');
    });

    it('should return false when API is unhealthy', async () => {
      mockHttpClient.get.mockRejectedValue(new Error('Connection refused'));

      const result = await client.checkHealth();
      
      expect(result).toBe(false);
    });

    it('should return false on non-200 status', async () => {
      mockHttpClient.get.mockResolvedValue({ 
        data: { status: 'error' },
        status: 503 
      });

      const result = await client.checkHealth();
      
      expect(result).toBe(false);
    });

    it('should handle timeout gracefully', async () => {
      mockHttpClient.get.mockImplementation(() => 
        new Promise((_, reject) => 
          setTimeout(() => reject(new Error('Timeout')), 100)
        )
      );

      const result = await client.checkHealth();
      
      expect(result).toBe(false);
    });
  });

  describe('rate limiting', () => {
    beforeEach(() => {
      client = new TenderlyClient(config);
    });

    it('should enforce rate limit of 60 requests per minute', async () => {
      const method = 'eth_blockNumber';
      const params: unknown[] = [];
      const network = 'mainnet';

      const mockResponse: RPCResponse = {
        result: '0x1234567',
        id: 1,
        jsonrpc: '2.0'
      };

      mockHttpClient.post.mockResolvedValue({ data: mockResponse });

      // Try to make 61 requests rapidly
      const promises = [];
      for (let i = 0; i < 61; i++) {
        promises.push(client.rpcCall(method, params, network));
      }

      // The 61st request should be rate limited
      const results = await Promise.allSettled(promises);
      const rejected = results.filter(r => r.status === 'rejected');
      
      expect(rejected.length).toBeGreaterThan(0);
      expect(rejected[0].status).toBe('rejected');
      if (rejected[0].status === 'rejected') {
        expect(rejected[0].reason.message).toContain('Rate limit');
      }
    });

    it('should reset rate limit after time window', async () => {
      vi.useFakeTimers();
      
      const method = 'eth_blockNumber';
      const params: unknown[] = [];
      const network = 'mainnet';

      const mockResponse: RPCResponse = {
        result: '0x1234567',
        id: 1,
        jsonrpc: '2.0'
      };

      mockHttpClient.post.mockResolvedValue({ data: mockResponse });

      // Make 60 requests (should succeed)
      for (let i = 0; i < 60; i++) {
        await client.rpcCall(method, params, network);
      }

      // 61st request should fail
      await expect(client.rpcCall(method, params, network))
        .rejects.toThrow('Rate limit');

      // Advance time by 1 minute
      vi.advanceTimersByTime(60000);

      // Should be able to make requests again
      await expect(client.rpcCall(method, params, network))
        .resolves.toBe('0x1234567');

      vi.useRealTimers();
    });
  });
});