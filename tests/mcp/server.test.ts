/**
 * Tests for MCP server implementation
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { MCPServer } from '../../src/mcp/server';
import { MCPServerConfig } from '../../src/mcp/types';
import { TenderlyClient } from '../../src/tenderly/client';
import { CacheManager } from '../../src/cache/manager';

describe('MCPServer', () => {
  let server: MCPServer;
  let mockConfig: MCPServerConfig;

  beforeEach(() => {
    mockConfig = {
      name: 'test-server',
      version: '1.0.0',
      description: 'Test MCP Server',
      tenderly: {
        apiKey: 'test-key',
        projectSlug: 'test-project',
        accountSlug: 'test-account',
        apiUrl: 'https://api.tenderly.co',
      },
      cache: {
        ttl: 3600,
        maxSize: 100,
        persistPath: '/tmp/test-cache',
      },
      logging: {
        level: 'info',
        format: 'json',
      },
      rateLimiting: {
        maxRequests: 100,
        windowMs: 60000,
      },
    };
  });

  afterEach(async () => {
    if (server) {
      await server.shutdown();
    }
  });

  describe('Server Lifecycle', () => {
    it('should initialize server with config', async () => {
      server = new MCPServer(mockConfig);
      expect(server).toBeDefined();
      expect(server.getName()).toBe('test-server');
      expect(server.getVersion()).toBe('1.0.0');
    });

    it('should start server successfully', async () => {
      server = new MCPServer(mockConfig);
      await server.start();
      expect(server.isRunning()).toBe(true);
    });

    it('should stop server successfully', async () => {
      server = new MCPServer(mockConfig);
      await server.start();
      await server.stop();
      expect(server.isRunning()).toBe(false);
    });

    it('should handle restart', async () => {
      server = new MCPServer(mockConfig);
      await server.start();
      await server.restart();
      expect(server.isRunning()).toBe(true);
    });

    it('should shutdown cleanly', async () => {
      server = new MCPServer(mockConfig);
      await server.start();
      await server.shutdown();
      expect(server.isRunning()).toBe(false);
    });
  });

  describe('Component Integration', () => {
    it('should initialize Tenderly client', async () => {
      server = new MCPServer(mockConfig);
      await server.start();
      const client = server.getTenderlyClient();
      expect(client).toBeInstanceOf(TenderlyClient);
    });

    it('should initialize cache manager', async () => {
      server = new MCPServer(mockConfig);
      await server.start();
      const cache = server.getCacheManager();
      expect(cache).toBeInstanceOf(CacheManager);
    });

    it('should handle component initialization errors', async () => {
      const invalidConfig = {
        ...mockConfig,
        tenderly: {
          ...mockConfig.tenderly,
          apiKey: '', // Invalid API key
        },
      };
      
      server = new MCPServer(invalidConfig);
      await expect(server.start()).rejects.toThrow();
    });
  });

  describe('Resource Registration', () => {
    it('should register network resources', async () => {
      server = new MCPServer(mockConfig);
      await server.start();
      
      const resources = await server.listResources();
      const networkResources = resources.filter(r => r.type === 'network');
      expect(networkResources.length).toBeGreaterThan(0);
    });

    it('should register dynamic resource templates', async () => {
      server = new MCPServer(mockConfig);
      await server.start();
      
      const templates = server.getResourceTemplates();
      expect(templates).toContainEqual(
        expect.objectContaining({
          uriTemplate: expect.stringContaining('transaction/{network}/{hash}'),
        })
      );
    });

    it('should retrieve resource by URI', async () => {
      server = new MCPServer(mockConfig);
      await server.start();
      
      const resource = await server.getResource('resource://networks/mainnet');
      expect(resource).toBeDefined();
      expect(resource?.type).toBe('network');
      expect(resource?.id).toBe('mainnet');
    });

    it('should handle resource not found', async () => {
      server = new MCPServer(mockConfig);
      await server.start();
      
      const resource = await server.getResource('resource://invalid/path');
      expect(resource).toBeNull();
    });
  });

  describe('Tool Registration', () => {
    it('should register simulation tools', async () => {
      server = new MCPServer(mockConfig);
      await server.start();
      
      const tools = server.listTools();
      expect(tools).toContainEqual(
        expect.objectContaining({
          name: 'simulate_transaction',
        })
      );
    });

    it('should register analysis tools', async () => {
      server = new MCPServer(mockConfig);
      await server.start();
      
      const tools = server.listTools();
      expect(tools).toContainEqual(
        expect.objectContaining({
          name: 'analyze_trace',
        })
      );
    });

    it('should register forensic tools', async () => {
      server = new MCPServer(mockConfig);
      await server.start();
      
      const tools = server.listTools();
      expect(tools).toContainEqual(
        expect.objectContaining({
          name: 'investigate_wallet',
        })
      );
    });

    it('should execute tool successfully', async () => {
      server = new MCPServer(mockConfig);
      await server.start();
      
      // Mock the underlying service
      const mockResult = { cleared: true };
      vi.spyOn(server.getCacheManager(), 'clear').mockResolvedValue(undefined);
      
      const result = await server.executeTool('cache_clear', {});
      expect(result.success).toBe(true);
    });

    it('should handle tool execution error', async () => {
      server = new MCPServer(mockConfig);
      await server.start();
      
      const result = await server.executeTool('invalid_tool', {});
      expect(result.success).toBe(false);
      expect(result.error).toBeDefined();
    });
  });

  describe('Prompt Registration', () => {
    it('should register forensic investigation prompt', async () => {
      server = new MCPServer(mockConfig);
      await server.start();
      
      const prompts = server.listPrompts();
      expect(prompts).toContainEqual(
        expect.objectContaining({
          name: 'forensic_investigation',
          title: 'Blockchain Forensic Investigation',
        })
      );
    });

    it('should register debug prompt', async () => {
      server = new MCPServer(mockConfig);
      await server.start();
      
      const prompts = server.listPrompts();
      expect(prompts).toContainEqual(
        expect.objectContaining({
          name: 'debug_failed_transaction',
        })
      );
    });

    it('should get prompt by name', async () => {
      server = new MCPServer(mockConfig);
      await server.start();
      
      const prompt = server.getPrompt('forensic_investigation');
      expect(prompt).toBeDefined();
      expect(prompt?.arguments).toBeDefined();
      expect(prompt?.arguments.length).toBeGreaterThan(0);
    });

    it('should render prompt template', async () => {
      server = new MCPServer(mockConfig);
      await server.start();
      
      const rendered = await server.renderPrompt('forensic_investigation', {
        address: '0x123',
        network: 'mainnet',
      });
      
      expect(rendered).toContain('0x123');
      expect(rendered).toContain('mainnet');
    });
  });

  describe('Error Handling', () => {
    it('should handle rate limiting', async () => {
      server = new MCPServer(mockConfig);
      await server.start();
      
      // Mock cache clear to avoid side effects
      vi.spyOn(server.getCacheManager(), 'clear').mockResolvedValue(undefined);
      
      // Execute requests sequentially to trigger rate limiting
      const results = [];
      for (let i = 0; i < 105; i++) {
        const result = await server.executeTool('cache_clear', {});
        results.push(result);
      }
      
      const rateLimited = results.filter(r => !r.success && r.error?.toLowerCase().includes('rate'));
      expect(rateLimited.length).toBe(5); // Should have exactly 5 rate-limited requests
    });

    it('should handle network errors gracefully', async () => {
      server = new MCPServer(mockConfig);
      await server.start();
      
      // Mock network error
      vi.spyOn(server.getTenderlyClient(), 'simulateTransaction').mockRejectedValue(
        new Error('Network error')
      );
      
      const result = await server.executeTool('simulate_transaction', {
        network: 'mainnet',
        from: '0x0000000000000000000000000000000000000001',
        to: '0x0000000000000000000000000000000000000002',
        value: '0',
      });
      
      expect(result.success).toBe(false);
      expect(result.error).toContain('Network');
    });

    it('should validate tool parameters', async () => {
      server = new MCPServer(mockConfig);
      await server.start();
      
      const result = await server.executeTool('simulate_transaction', {
        // Missing required parameters
        network: 'mainnet',
      });
      
      expect(result.success).toBe(false);
      expect(result.error).toContain('Invalid parameters');
    });
  });

  describe('Progress Reporting', () => {
    it('should report progress for long operations', async () => {
      server = new MCPServer(mockConfig);
      await server.start();
      
      const progressReports: any[] = [];
      server.onProgress((report) => {
        progressReports.push(report);
      });
      
      // Execute a long operation
      await server.executeTool('analyze_pattern', {
        transactions: ['0x1', '0x2', '0x3'],
        network: 'mainnet',
      });
      
      expect(progressReports.length).toBeGreaterThan(0);
      expect(progressReports[0]).toHaveProperty('percentage');
    });
  });

  describe('Batch Operations', () => {
    it('should handle batch tool execution', async () => {
      server = new MCPServer(mockConfig);
      await server.start();
      
      const batch = {
        requests: [
          { tool: 'cache_clear', params: {} },
          { tool: 'cache_optimize', params: {} },
        ],
        parallel: true,
      };
      
      const result = await server.executeBatch(batch);
      expect(result.results).toHaveLength(2);
      expect(result.successCount).toBeGreaterThanOrEqual(0);
    });

    it('should continue on error if specified', async () => {
      server = new MCPServer(mockConfig);
      await server.start();
      
      const batch = {
        requests: [
          { tool: 'invalid_tool', params: {} },
          { tool: 'cache_clear', params: {} },
        ],
        continueOnError: true,
      };
      
      const result = await server.executeBatch(batch);
      expect(result.failureCount).toBe(1);
      expect(result.successCount).toBeGreaterThanOrEqual(1);
    });
  });

  describe('Configuration Validation', () => {
    it('should validate server configuration', () => {
      const invalidConfig = {
        name: 'test',
        // Missing version
      } as any;
      
      expect(() => new MCPServer(invalidConfig)).toThrow();
    });

    it('should apply default configuration values', () => {
      const minimalConfig = {
        name: 'test',
        version: '1.0.0',
        tenderly: {
          apiKey: 'key',
          projectSlug: 'project',
          accountSlug: 'account',
        },
      } as MCPServerConfig;
      
      server = new MCPServer(minimalConfig);
      const config = server.getConfig();
      expect(config.cache.ttl).toBe(3600);
      expect(config.logging.level).toBe('info');
    });
  });
});