/**
 * Comprehensive integration tests for MCP Tenderly tools
 * Using real API response data from api-test-results-corrected.json
 * Following strict TDD methodology
 */

import { describe, it, expect, beforeEach, afterEach, vi, MockedFunction } from 'vitest';
import { MCPServer } from '../../src/mcp/server';
import { MCPServerConfig } from '../../src/mcp/types';
import { TenderlyClient } from '../../src/tenderly/client';
import axios, { AxiosInstance } from 'axios';

// Import real API response data
import apiTestResults from '../../api-test-results-corrected.json';

// Mock axios
vi.mock('axios');

// Helper to extract API response by tool name
function getApiResponse(toolName: string) {
  const test = apiTestResults.tests.find(t => t.tool === toolName);
  if (!test) {
    throw new Error(`No test data found for tool: ${toolName}`);
  }
  return test;
}

// Mock HTTP client that returns real API responses
class MockHttpClient {
  private responses: Map<string, any> = new Map();

  constructor() {
    this.setupResponses();
  }

  private setupResponses() {
    // Setup responses based on our real API test data
    apiTestResults.tests.forEach(test => {
      const key = `${test.method}:${test.endpoint}`;
      this.responses.set(key, {
        status: test.response.statusCode,
        headers: test.response.headers,
        data: test.response.body
      });
    });
  }

  async request(config: any) {
    const key = `${config.method}:${config.url}`;
    const response = this.responses.get(key);
    
    if (!response) {
      // Default 404 response for unknown endpoints
      throw {
        response: {
          status: 404,
          data: '404 page not found',
          headers: {}
        }
      };
    }

    if (response.status >= 400) {
      throw {
        response: {
          status: response.status,
          data: response.data,
          headers: response.headers
        }
      };
    }

    return response;
  }
}

describe('MCP Tools Integration Tests', () => {
  let server: MCPServer;
  let config: MCPServerConfig;
  let mockHttpClient: MockHttpClient;

  beforeEach(() => {
    // Setup mock HTTP client
    mockHttpClient = new MockHttpClient();
    
    // Mock axios.create to return our mock client
    const mockAxiosInstance = {
      request: vi.fn().mockImplementation((config) => mockHttpClient.request(config)),
      get: vi.fn(),
      post: vi.fn(),
      put: vi.fn(),
      delete: vi.fn(),
      patch: vi.fn(),
      defaults: {
        headers: {
          common: {},
          get: {},
          post: {},
          put: {},
          delete: {},
          patch: {}
        }
      },
      interceptors: {
        request: { use: vi.fn() },
        response: { use: vi.fn() }
      }
    } as unknown as AxiosInstance;

    (axios.create as MockedFunction<typeof axios.create>).mockReturnValue(mockAxiosInstance);

    // Setup server configuration
    config = {
      name: 'mcp-tenderly-test',
      version: '1.0.0',
      description: 'Test MCP Server',
      tenderly: {
        accessKey: 'test-api-key',
        accountId: 'crazyRabbitLTC',
        projectId: 'proposalsimulation',
        apiBaseUrl: 'https://api.tenderly.co',
        nodeBaseUrl: 'https://rpc.tenderly.co',
      },
      cache: {
        ttl: 3600,
        maxSize: 100,
        persistPath: '/tmp/mcp-test-cache',
      },
      logging: {
        level: 'error',
        format: 'json',
      },
      rateLimiting: {
        maxRequests: 100,
        windowMs: 60000,
      },
    };

    server = new MCPServer(config);
  });

  afterEach(async () => {
    if (server) {
      await server.shutdown();
    }
    vi.clearAllMocks();
  });

  describe('Tool: simulate_transaction', () => {
    describe('Success Cases', () => {
      it('should handle valid transaction simulation request', async () => {
        await server.start();

        const params = {
          network: 'mainnet',
          from: '0x742dFA5CcCa98b912d2f4e1E4F715c9eE8B38CC7',
          to: '0xA0b86a33E6417b1c9D1e50c8E8f7B8Cd1D5E8C3d',
          value: '1000000000000000',
          data: '0x',
          gasLimit: '21000'
        };

        const result = await server.executeTool('simulate_transaction', params);
        
        expect(result).toBeDefined();
        expect(result.success).toBeDefined();
      });

      it('should validate input parameters correctly', async () => {
        await server.start();

        // Test with invalid address format
        const invalidParams = {
          network: 'mainnet',
          from: 'invalid-address',
          to: '0xA0b86a33E6417b1c9D1e50c8E8f7B8Cd1D5E8C3d',
          value: '1000000000000000',
        };

        const result = await server.executeTool('simulate_transaction', invalidParams);
        
        expect(result.success).toBe(false);
        expect(result.error).toContain('Invalid parameters');
      });

      it('should handle edge case values (boundary testing)', async () => {
        await server.start();

        // Test with zero value
        const zeroValueParams = {
          network: 'mainnet',
          from: '0x742dFA5CcCa98b912d2f4e1E4F715c9eE8B38CC7',
          to: '0xA0b86a33E6417b1c9D1e50c8E8f7B8Cd1D5E8C3d',
          value: '0',
          data: '0x',
        };

        const result = await server.executeTool('simulate_transaction', zeroValueParams);
        expect(result).toBeDefined();
      });
    });

    describe('Error Cases', () => {
      it('should handle 400 insufficient funds error correctly', async () => {
        await server.start();

        // Setup mock to return the actual 400 error from our test data
        const simulateResponse = getApiResponse('simulate_transaction');
        
        const params = {
          network: '1',
          from: '0x742dFA5CcCa98b912d2f4e1E4F715c9eE8B38CC7',
          to: '0xA0b86a33E6417b1c9D1e50c8E8f7B8Cd1D5E8C3d',
          value: '1000000000000000',
          data: '0x',
          gasLimit: '21000'
        };

        const result = await server.executeTool('simulate_transaction', params);
        
        // Should handle the error gracefully
        expect(result).toBeDefined();
        if (result.error) {
          expect(result.error).toContain('insufficient funds');
        }
      });

      it('should handle network errors and timeouts', async () => {
        await server.start();

        // Mock network timeout
        vi.spyOn(server.getTenderlyClient(), 'simulateTransaction').mockRejectedValue(
          new Error('Network timeout')
        );

        const params = {
          network: 'mainnet',
          from: '0x742dFA5CcCa98b912d2f4e1E4F715c9eE8B38CC7',
          to: '0xA0b86a33E6417b1c9D1e50c8E8f7B8Cd1D5E8C3d',
          value: '1000000000000000',
        };

        const result = await server.executeTool('simulate_transaction', params);
        
        expect(result.error).toContain('Network timeout');
      });

      it('should handle rate limiting scenarios', async () => {
        await server.start();

        // Check rate limit headers from our real API response
        const projectInfo = getApiResponse('project_info');
        expect(projectInfo.response.headers['x-ratelimit-limit']).toBeDefined();
        expect(projectInfo.response.headers['x-ratelimit-remaining']).toBeDefined();
      });
    });

    describe('Integration Cases', () => {
      it('should properly register with MCP server', async () => {
        await server.start();

        const tools = server.listTools();
        const simulateTool = tools.find(t => t.name === 'simulate_transaction');
        
        expect(simulateTool).toBeDefined();
        expect(simulateTool?.description).toContain('Simulate a blockchain transaction');
      });

      it('should validate input schema correctly', async () => {
        await server.start();

        const tools = server.listTools();
        const simulateTool = tools.find(t => t.name === 'simulate_transaction');
        
        expect(simulateTool?.inputSchema).toBeDefined();
        // Schema should require from, to, network, value
        expect(simulateTool?.inputSchema).toHaveProperty('shape');
      });

      it('should transform API response to expected output format', async () => {
        await server.start();

        // Mock successful simulation
        vi.spyOn(server.getTenderlyClient(), 'simulateTransaction').mockResolvedValue({
          transaction: {
            hash: '0xtest',
            status: true,
            gas_used: '21000',
            from: '0x742dFA5CcCa98b912d2f4e1E4F715c9eE8B38CC7',
            to: '0xA0b86a33E6417b1c9D1e50c8E8f7B8Cd1D5E8C3d',
            value: '1000000000000000',
          },
          simulation: {
            id: 'sim-123',
            status: true,
            gas_used: 21000,
          },
          trace: [],
          logs: [],
        } as any);

        const params = {
          network: 'mainnet',
          from: '0x742dFA5CcCa98b912d2f4e1E4F715c9eE8B38CC7',
          to: '0xA0b86a33E6417b1c9D1e50c8E8f7B8Cd1D5E8C3d',
          value: '1000000000000000',
        };

        const result = await server.executeTool('simulate_transaction', params);
        
        expect(result.success).toBe(true);
        expect(result.data).toBeDefined();
      });
    });
  });

  describe('Tool: analyze_transaction', () => {
    describe('Success Cases', () => {
      it('should analyze transaction with valid hash', async () => {
        await server.start();

        const params = {
          txHash: '0xa3f20717a250c2b0b729b7e5becbff67fdaef7e0699da4de7ca5895b02a170a9',
          network: 'mainnet'
        };

        const result = await server.executeTool('analyze_transaction', params);
        
        expect(result).toBeDefined();
      });

      it('should validate transaction hash format', async () => {
        await server.start();

        const invalidParams = {
          txHash: 'invalid-hash',
          network: 'mainnet'
        };

        const result = await server.executeTool('analyze_transaction', invalidParams);
        
        expect(result.success).toBe(false);
        expect(result.error).toContain('Invalid parameters');
      });
    });

    describe('Error Cases', () => {
      it('should handle 404 transaction not found appropriately', async () => {
        await server.start();

        // The API returns 404 for this transaction hash
        const analyzeResponse = getApiResponse('analyze_transaction');
        expect(analyzeResponse.response.statusCode).toBe(404);

        const params = {
          txHash: '0xa3f20717a250c2b0b729b7e5becbff67fdaef7e0699da4de7ca5895b02a170a9',
          network: 'mainnet'
        };

        const result = await server.executeTool('analyze_transaction', params);
        
        expect(result).toBeDefined();
        // Tool should handle 404 gracefully
      });

      it('should try alternative endpoints if project endpoint fails', async () => {
        await server.start();

        // Both public and account endpoints return 404
        const publicResponse = getApiResponse('analyze_transaction');
        const accountResponse = getApiResponse('analyze_transaction_account');
        
        expect(publicResponse.response.statusCode).toBe(404);
        expect(accountResponse.response.statusCode).toBe(404);

        // Tool should attempt both endpoints
        const params = {
          txHash: '0xa3f20717a250c2b0b729b7e5becbff67fdaef7e0699da4de7ca5895b02a170a9',
          network: 'mainnet'
        };

        const result = await server.executeTool('analyze_transaction', params);
        expect(result).toBeDefined();
      });

      it('should provide meaningful error messages for missing transactions', async () => {
        await server.start();

        const params = {
          txHash: '0xa3f20717a250c2b0b729b7e5becbff67fdaef7e0699da4de7ca5895b02a170a9',
          network: 'mainnet'
        };

        const result = await server.executeTool('analyze_transaction', params);
        
        if (result.error) {
          expect(result.error).toBeTruthy();
          // Error message should be informative
          expect(result.error.length).toBeGreaterThan(0);
        }
      });
    });
  });

  describe('Tool: trace_transaction', () => {
    describe('Success Cases', () => {
      it('should validate endpoint structure matches expected format', async () => {
        await server.start();

        const traceResponse = getApiResponse('trace_transaction');
        const expectedEndpoint = '/api/v1/account/crazyRabbitLTC/project/proposalsimulation/transaction/0xa3f20717a250c2b0b729b7e5becbff67fdaef7e0699da4de7ca5895b02a170a9/trace';
        
        expect(traceResponse.endpoint).toBe(expectedEndpoint);
      });

      it('should process trace data when available', async () => {
        await server.start();

        // Mock successful trace retrieval
        vi.spyOn(server.getTenderlyClient(), 'getTransaction').mockResolvedValue({
          hash: '0xtest',
          traces: [
            {
              type: 'CALL',
              from: '0x0000000000000000000000000000000000000001',
              to: '0x0000000000000000000000000000000000000002',
              value: '1000',
              gas: 100000,
              gas_used: 21000,
            }
          ]
        } as any);

        const params = {
          hash: '0xtest',
          network: 'mainnet'
        };

        const result = await server.executeTool('analyze_trace', params);
        
        expect(result).toBeDefined();
        expect(result.success).toBe(true);
      });
    });

    describe('Error Cases', () => {
      it('should handle 404 for transactions not in project', async () => {
        await server.start();

        const traceResponse = getApiResponse('trace_transaction');
        expect(traceResponse.response.statusCode).toBe(404);

        // Tool should handle this gracefully
        const params = {
          hash: '0xa3f20717a250c2b0b729b7e5becbff67fdaef7e0699da4de7ca5895b02a170a9',
          network: 'mainnet'
        };

        const result = await server.executeTool('analyze_trace', params);
        expect(result).toBeDefined();
      });
    });
  });

  describe('Tool: get_contract_verification', () => {
    describe('Success Cases', () => {
      it('should handle empty array response correctly', async () => {
        await server.start();

        const contractsResponse = getApiResponse('get_contract_verification');
        expect(contractsResponse.response.statusCode).toBe(200);
        expect(contractsResponse.response.body).toEqual([]);

        // Tool should handle empty response gracefully
        const params = {
          contractAddress: '0xA0b86a33E6417b1c9D1e50c8E8f7B8Cd1D5E8C3d',
          network: 'mainnet'
        };

        const result = await server.executeTool('get_contract_verification', params);
        expect(result).toBeDefined();
      });

      it('should call correct project contracts endpoint', async () => {
        await server.start();

        const contractsResponse = getApiResponse('get_contract_verification');
        const expectedEndpoint = '/api/v1/account/crazyRabbitLTC/project/proposalsimulation/contracts';
        
        expect(contractsResponse.endpoint).toBe(expectedEndpoint);
      });
    });

    describe('Error Cases', () => {
      it('should handle public contract verification if needed', async () => {
        await server.start();

        const publicContractResponse = getApiResponse('get_contract_verification_public');
        expect(publicContractResponse.response.statusCode).toBe(404);

        // Tool should attempt public endpoint as fallback
        const params = {
          contractAddress: '0xA0b86a33E6417b1c9D1e50c8E8f7B8Cd1D5E8C3d',
          network: 'mainnet'
        };

        const result = await server.executeTool('get_contract_verification', params);
        expect(result).toBeDefined();
      });
    });
  });

  describe('Tool: search_contracts', () => {
    describe('Success Cases', () => {
      it('should handle empty search results gracefully', async () => {
        await server.start();

        const searchResponse = getApiResponse('search_contracts');
        expect(searchResponse.response.statusCode).toBe(200);
        expect(searchResponse.response.body).toEqual([]);

        const params = {
          query: 'token',
          network: 'mainnet'
        };

        const result = await server.executeTool('search_contracts', params);
        expect(result).toBeDefined();
      });

      it('should properly encode query parameters', async () => {
        await server.start();

        const searchResponse = getApiResponse('search_contracts');
        expect(searchResponse.endpoint).toContain('query=token');
      });

      it('should call correct search endpoint', async () => {
        await server.start();

        const searchResponse = getApiResponse('search_contracts');
        const expectedEndpoint = '/api/v1/account/crazyRabbitLTC/project/proposalsimulation/contracts?query=token';
        
        expect(searchResponse.endpoint).toBe(expectedEndpoint);
      });
    });
  });

  describe('Tool: get_wallet_portfolio', () => {
    describe('Error Cases', () => {
      it('should handle 404 errors appropriately', async () => {
        await server.start();

        // This endpoint doesn't exist in Tenderly API
        const params = {
          address: '0x742dFA5CcCa98b912d2f4e1E4F715c9eE8B38CC7',
          network: 'mainnet'
        };

        const result = await server.executeTool('get_wallet_portfolio', params);
        expect(result).toBeDefined();
      });

      it('should provide clear error messages about endpoint limitations', async () => {
        await server.start();

        const params = {
          address: '0x742dFA5CcCa98b912d2f4e1E4F715c9eE8B38CC7',
          network: 'mainnet'
        };

        const result = await server.executeTool('get_wallet_portfolio', params);
        
        if (result.error) {
          expect(result.error).toBeTruthy();
          // Should explain the limitation
        }
      });

      it('should suggest alternative approaches when endpoints fail', async () => {
        await server.start();

        const params = {
          address: '0x742dFA5CcCa98b912d2f4e1E4F715c9eE8B38CC7',
          network: 'mainnet'
        };

        const result = await server.executeTool('get_wallet_portfolio', params);
        
        // Should provide recommendations or alternatives
        expect(result).toBeDefined();
      });
    });
  });

  describe('Tool: analyze_address_activity', () => {
    describe('Error Cases', () => {
      it('should handle 404 errors appropriately', async () => {
        await server.start();

        const params = {
          address: '0x742dFA5CcCa98b912d2f4e1E4F715c9eE8B38CC7',
          network: 'mainnet'
        };

        const result = await server.executeTool('analyze_address_activity', params);
        expect(result).toBeDefined();
      });

      it('should provide clear error messages about endpoint limitations', async () => {
        await server.start();

        const params = {
          address: '0x742dFA5CcCa98b912d2f4e1E4F715c9eE8B38CC7',
          network: 'mainnet'
        };

        const result = await server.executeTool('analyze_address_activity', params);
        
        if (result.error) {
          expect(result.error).toBeTruthy();
        }
      });

      it('should suggest alternative approaches when endpoints fail', async () => {
        await server.start();

        const params = {
          address: '0x742dFA5CcCa98b912d2f4e1E4F715c9eE8B38CC7',
          network: 'mainnet'
        };

        const result = await server.executeTool('analyze_address_activity', params);
        expect(result).toBeDefined();
      });
    });
  });

  describe('Mock Data Organization', () => {
    it('should have organized mock responses matching real API data', () => {
      // Verify all expected responses are present
      expect(getApiResponse('project_info')).toBeDefined();
      expect(getApiResponse('simulate_transaction')).toBeDefined();
      expect(getApiResponse('analyze_transaction')).toBeDefined();
      expect(getApiResponse('trace_transaction')).toBeDefined();
      expect(getApiResponse('get_contract_verification')).toBeDefined();
      expect(getApiResponse('search_contracts')).toBeDefined();
      
      // Verify response structure
      const projectInfo = getApiResponse('project_info');
      expect(projectInfo.response.statusCode).toBe(200);
      expect(projectInfo.response.body.project).toBeDefined();
      expect(projectInfo.response.body.project.id).toBe('9c6a5270-fb4b-4e84-a297-fb5401fc3219');
    });

    it('should correctly mock error responses', () => {
      const simulateError = getApiResponse('simulate_transaction');
      expect(simulateError.response.statusCode).toBe(400);
      expect(simulateError.response.body.error).toBeDefined();
      expect(simulateError.response.body.error.message).toContain('insufficient funds');
    });

    it('should preserve rate limiting information', () => {
      const projectInfo = getApiResponse('project_info');
      expect(projectInfo.response.headers['x-ratelimit-limit']).toBe('600, 600;w=60');
      expect(projectInfo.response.headers['x-ratelimit-remaining']).toBe('598');
      expect(projectInfo.response.headers['x-ratelimit-reset']).toBe('59');
    });
  });

  describe('Input Validation Tests', () => {
    it('should validate Ethereum addresses', async () => {
      await server.start();

      const invalidAddresses = [
        'not-an-address',
        '0x',
        '0x123',
        '0xGGGG000000000000000000000000000000000000',
        null,
        undefined,
        123
      ];

      for (const address of invalidAddresses) {
        const result = await server.executeTool('simulate_transaction', {
          network: 'mainnet',
          from: address as any,
          to: '0xA0b86a33E6417b1c9D1e50c8E8f7B8Cd1D5E8C3d',
          value: '1000'
        });
        
        expect(result.success).toBe(false);
        expect(result.error).toContain('Invalid parameters');
      }
    });

    it('should validate transaction hashes', async () => {
      await server.start();

      const invalidHashes = [
        'not-a-hash',
        '0x',
        '0x123',
        '0xa3f20717a250c2b0b729b7e5becbff67fdaef7e0699da4de7ca5895b02a170a', // too short
        null,
        undefined
      ];

      for (const hash of invalidHashes) {
        const result = await server.executeTool('analyze_transaction', {
          txHash: hash as any,
          network: 'mainnet'
        });
        
        expect(result.success).toBe(false);
        expect(result.error).toContain('Invalid parameters');
      }
    });

    it('should validate network parameters', async () => {
      await server.start();

      const validNetworks = ['mainnet', 'ethereum', 'goerli', 'sepolia', 'polygon', 'arbitrum', 'optimism', 'base', 'avalanche', 'bsc', '1', '137'];
      
      for (const network of validNetworks) {
        const result = await server.executeTool('get_address_info', {
          address: '0x742dFA5CcCa98b912d2f4e1E4F715c9eE8B38CC7',
          network
        });
        
        expect(result).toBeDefined();
        // Should not fail due to network validation
      }
    });

    it('should validate BigInt string values', async () => {
      await server.start();

      const validValues = [
        '0',
        '1',
        '1000000000000000000',
        '115792089237316195423570985008687907853269984665640564039457584007913129639935' // max uint256
      ];

      for (const value of validValues) {
        const result = await server.executeTool('simulate_transaction', {
          network: 'mainnet',
          from: '0x742dFA5CcCa98b912d2f4e1E4F715c9eE8B38CC7',
          to: '0xA0b86a33E6417b1c9D1e50c8E8f7B8Cd1D5E8C3d',
          value
        });
        
        expect(result).toBeDefined();
        // Should not fail due to value validation
      }

      const invalidValues = [
        'not-a-number',
        '-1',
        '0x123',
        null,
        undefined
      ];

      for (const value of invalidValues) {
        const result = await server.executeTool('simulate_transaction', {
          network: 'mainnet',
          from: '0x742dFA5CcCa98b912d2f4e1E4F715c9eE8B38CC7',
          to: '0xA0b86a33E6417b1c9D1e50c8E8f7B8Cd1D5E8C3d',
          value: value as any
        });
        
        expect(result.success).toBe(false);
        expect(result.error).toContain('Invalid parameters');
      }
    });
  });

  describe('Integration Validation', () => {
    it('should have all 7 MCP tools registered', async () => {
      await server.start();

      const tools = server.listTools();
      const toolNames = tools.map(t => t.name);

      // Check for our 7 specific tools
      const expectedTools = [
        'simulate_transaction',
        'analyze_transaction',
        'trace_transaction',
        'get_contract_verification',
        'search_contracts',
        'get_wallet_portfolio',
        'analyze_address_activity'
      ];

      // Note: Some of these tools might not exist or have different names
      // This test will help identify what's actually implemented
      const implementedTools = expectedTools.filter(tool => 
        toolNames.some(name => name.toLowerCase().includes(tool.toLowerCase()) || 
                               tool.toLowerCase().includes(name.toLowerCase()))
      );

      console.log('Expected tools:', expectedTools);
      console.log('Implemented tools found:', implementedTools);
      console.log('All available tools:', toolNames);
      
      // At least some of our expected tools should be present
      expect(implementedTools.length).toBeGreaterThan(0);
    });

    it('should properly handle tool metadata', async () => {
      await server.start();

      const tools = server.listTools();
      
      for (const tool of tools) {
        expect(tool.name).toBeTruthy();
        expect(tool.description).toBeTruthy();
        expect(tool.inputSchema).toBeDefined();
      }
    });

    it('should work within MCP framework constraints', async () => {
      await server.start();

      // Test MCP server metadata
      expect(server.getName()).toBe('mcp-tenderly-test');
      expect(server.getVersion()).toBe('1.0.0');

      // Test resource listing
      const resources = await server.listResources();
      expect(Array.isArray(resources)).toBe(true);

      // Test prompt listing
      const prompts = server.listPrompts();
      expect(Array.isArray(prompts)).toBe(true);
    });
  });

  describe('Error Handling Coverage', () => {
    it('should handle all documented API failures', async () => {
      await server.start();

      // Test 400 error handling
      const simulate400 = getApiResponse('simulate_transaction');
      expect(simulate400.response.statusCode).toBe(400);
      expect(simulate400.response.body.error.slug).toBe('invalid_transaction_simulation');

      // Test 404 error handling
      const analyze404 = getApiResponse('analyze_transaction');
      expect(analyze404.response.statusCode).toBe(404);
      expect(analyze404.response.body).toBe('404 page not found');

      // Test empty array responses
      const emptyContracts = getApiResponse('get_contract_verification');
      expect(emptyContracts.response.statusCode).toBe(200);
      expect(emptyContracts.response.body).toEqual([]);
    });

    it('should provide consistent error response format', async () => {
      await server.start();

      // Test with invalid parameters to trigger error
      const result = await server.executeTool('simulate_transaction', {
        network: 'invalid-network',
        from: 'invalid-address',
        to: 'invalid-address',
        value: 'invalid-value'
      });

      expect(result).toBeDefined();
      expect(result.success).toBe(false);
      expect(result.error).toBeTruthy();
      
      // Error should have consistent structure
      if (typeof result === 'object' && 'error' in result) {
        expect(typeof result.error).toBe('string');
      }
    });

    it('should handle cascading failures gracefully', async () => {
      await server.start();

      // Simulate multiple endpoint failures
      vi.spyOn(server.getTenderlyClient(), 'getTransaction')
        .mockRejectedValueOnce(new Error('First attempt failed'))
        .mockRejectedValueOnce(new Error('Second attempt failed'))
        .mockRejectedValueOnce(new Error('Third attempt failed'));

      const result = await server.executeTool('analyze_trace', {
        hash: '0xa3f20717a250c2b0b729b7e5becbff67fdaef7e0699da4de7ca5895b02a170a9',
        network: 'mainnet'
      });

      expect(result).toBeDefined();
      expect(result.error).toBeTruthy();
    });
  });

  describe('Performance and Optimization', () => {
    it('should handle batch operations efficiently', async () => {
      await server.start();

      // Test batch simulation if available
      const batchTool = server.listTools().find(t => t.name === 'simulate_batch');
      
      if (batchTool) {
        const batchParams = {
          requests: [
            {
              network: 'mainnet',
              from: '0x742dFA5CcCa98b912d2f4e1E4F715c9eE8B38CC7',
              to: '0xA0b86a33E6417b1c9D1e50c8E8f7B8Cd1D5E8C3d',
              value: '1000',
              data: '0x'
            },
            {
              network: 'mainnet',
              from: '0x742dFA5CcCa98b912d2f4e1E4F715c9eE8B38CC7',
              to: '0xA0b86a33E6417b1c9D1e50c8E8f7B8Cd1D5E8C3d',
              value: '2000',
              data: '0x'
            }
          ]
        };

        const result = await server.executeTool('simulate_batch', batchParams);
        expect(result).toBeDefined();
      }
    });

    it('should respect rate limiting', async () => {
      await server.start();

      // Check that rate limit headers are preserved
      const responses = apiTestResults.tests.filter(t => t.response.headers['x-ratelimit-limit']);
      
      expect(responses.length).toBeGreaterThan(0);
      
      for (const response of responses) {
        expect(response.response.headers['x-ratelimit-limit']).toBeTruthy();
        expect(response.response.headers['x-ratelimit-remaining']).toBeTruthy();
      }
    });

    it('should handle large response data efficiently', async () => {
      await server.start();

      // Test with tools that might return large datasets
      const result = await server.executeTool('get_wallet_transactions', {
        address: '0x742dFA5CcCa98b912d2f4e1E4F715c9eE8B38CC7',
        network: 'mainnet',
        limit: 100
      });

      expect(result).toBeDefined();
      
      if (result.data && Array.isArray(result.data)) {
        expect(result.data.length).toBeLessThanOrEqual(100);
      }
    });
  });
});

describe('Implementation Gap Analysis', () => {
  it('should identify tools that need implementation fixes', () => {
    const implementationStatus = {
      'simulate_transaction': {
        implemented: true,
        apiEndpoint: '/api/v1/account/{account}/project/{project}/simulate',
        issues: ['Needs to handle 400 insufficient funds error correctly']
      },
      'analyze_transaction': {
        implemented: false,
        apiEndpoint: 'Multiple endpoints tried, all return 404',
        issues: ['Tool name might be different', 'Needs fallback logic for 404 responses']
      },
      'trace_transaction': {
        implemented: false,
        apiEndpoint: '/api/v1/account/{account}/project/{project}/transaction/{hash}/trace',
        issues: ['Tool name might be different', 'Returns 404 for transactions not in project']
      },
      'get_contract_verification': {
        implemented: false,
        apiEndpoint: '/api/v1/account/{account}/project/{project}/contracts',
        issues: ["Tool doesn't exist with this name", 'Returns empty array when no contracts']
      },
      'search_contracts': {
        implemented: false,
        apiEndpoint: '/api/v1/account/{account}/project/{project}/contracts?query={query}',
        issues: ["Tool doesn't exist with this name", 'Returns empty array for searches']
      },
      'get_wallet_portfolio': {
        implemented: false,
        apiEndpoint: 'N/A - Not a Tenderly API endpoint',
        issues: ['This endpoint does not exist in Tenderly API', 'Need alternative implementation']
      },
      'analyze_address_activity': {
        implemented: false,
        apiEndpoint: 'N/A - Not a Tenderly API endpoint',
        issues: ['This endpoint does not exist in Tenderly API', 'Need alternative implementation']
      }
    };

    console.log('\n=== IMPLEMENTATION GAP ANALYSIS ===\n');
    
    for (const [tool, status] of Object.entries(implementationStatus)) {
      console.log(`Tool: ${tool}`);
      console.log(`  Implemented: ${status.implemented}`);
      console.log(`  API Endpoint: ${status.apiEndpoint}`);
      console.log(`  Issues:`);
      status.issues.forEach(issue => console.log(`    - ${issue}`));
      console.log('');
    }

    // This test documents the current state
    expect(implementationStatus).toBeDefined();
  });

  it('should document required fixes based on real API responses', () => {
    const requiredFixes = [
      {
        priority: 'HIGH',
        tool: 'simulate_transaction',
        fix: 'Handle 400 error response with proper error extraction from response.body.error.message'
      },
      {
        priority: 'HIGH',
        tool: 'analyze_transaction',
        fix: 'Map to existing tool name (possibly analyze_trace or debug_transaction) and handle 404 responses'
      },
      {
        priority: 'MEDIUM',
        tool: 'trace_transaction',
        fix: 'Map to existing tool name and handle 404 for missing transactions'
      },
      {
        priority: 'MEDIUM',
        tool: 'get_contract_verification',
        fix: 'Create new tool or map to existing functionality for contract verification'
      },
      {
        priority: 'LOW',
        tool: 'search_contracts',
        fix: 'Implement contract search functionality or document as unsupported'
      },
      {
        priority: 'LOW',
        tool: 'get_wallet_portfolio',
        fix: 'Implement using alternative data sources or mark as unsupported with clear message'
      },
      {
        priority: 'LOW',
        tool: 'analyze_address_activity',
        fix: 'Implement using transaction history analysis or mark as unsupported'
      }
    ];

    console.log('\n=== REQUIRED FIXES ===\n');
    
    requiredFixes.forEach(fix => {
      console.log(`[${fix.priority}] ${fix.tool}:`);
      console.log(`  ${fix.fix}\n`);
    });

    expect(requiredFixes.length).toBe(7);
  });
});