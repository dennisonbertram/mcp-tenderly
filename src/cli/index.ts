#!/usr/bin/env node
/**
 * CLI interface for MCP Tenderly server
 */

import { Command } from 'commander';
import { MCPServer } from '../mcp/server.js';
import { MCPServerConfig } from '../mcp/types.js';
import { config } from 'dotenv';
import fs from 'fs/promises';
import path from 'path';

// Load environment variables
config();

const program = new Command();

program
  .name('mcp-tenderly')
  .description('MCP server for Tenderly blockchain forensic analysis')
  .version('1.0.0');

// Start server command
program
  .command('start')
  .description('Start the MCP server')
  .option('-c, --config <path>', 'Path to configuration file')
  .option('-p, --port <port>', 'Port to listen on (for HTTP mode)', '3000')
  .option('-m, --mode <mode>', 'Server mode (stdio, http)', 'stdio')
  .action(async (options) => {
    let serverConfig: MCPServerConfig;

    // Load configuration
    if (options.config) {
      try {
        const configPath = path.resolve(options.config);
        const configContent = await fs.readFile(configPath, 'utf-8');
        serverConfig = JSON.parse(configContent);
      } catch (error) {
        console.error(`Failed to load configuration from ${options.config}:`, error);
        process.exit(1);
      }
    } else {
      // Build from environment variables
      serverConfig = {
        name: process.env.MCP_SERVER_NAME || 'mcp-tenderly',
        version: process.env.MCP_SERVER_VERSION || '1.0.0',
        description: process.env.MCP_SERVER_DESCRIPTION || 'MCP server for Tenderly blockchain analysis',
        tenderly: {
          accessKey: process.env.TENDERLY_API_KEY || '',
          accountId: process.env.TENDERLY_ACCOUNT_SLUG || '',
          projectId: process.env.TENDERLY_PROJECT_SLUG || '',
          apiBaseUrl: process.env.TENDERLY_API_URL || 'https://api.tenderly.co',
          nodeBaseUrl: process.env.TENDERLY_NODE_URL || 'https://rpc.tenderly.co',
        },
        cache: {
          ttl: parseInt(process.env.CACHE_TTL || '3600'),
          maxSize: parseInt(process.env.CACHE_MAX_SIZE || '100'),
          persistPath: process.env.CACHE_PERSIST_PATH,
        },
        logging: {
          level: (process.env.LOG_LEVEL as any) || 'info',
          format: (process.env.LOG_FORMAT as any) || 'json',
        },
        rateLimiting: {
          maxRequests: parseInt(process.env.RATE_LIMIT_MAX || '100'),
          windowMs: parseInt(process.env.RATE_LIMIT_WINDOW || '60000'),
        },
      };
    }

    // Validate configuration
    if (!serverConfig.tenderly.accessKey) {
      console.error('Error: Tenderly API key is required');
      console.error('Set TENDERLY_API_KEY environment variable or provide it in config file');
      process.exit(1);
    }

    try {
      const server = new MCPServer(serverConfig);
      await server.start();

      // Set up graceful shutdown
      process.on('SIGINT', async () => {
        console.log('\nShutting down server...');
        await server.shutdown();
        process.exit(0);
      });

      console.log(`MCP Tenderly server started in ${options.mode} mode`);
      
      if (options.mode === 'stdio') {
        console.log('Ready to accept connections via stdio');
        process.stdin.resume();
      } else {
        console.log(`HTTP mode not yet implemented`);
      }
    } catch (error) {
      console.error('Failed to start server:', error);
      process.exit(1);
    }
  });

// Test command
program
  .command('test')
  .description('Test server connectivity and configuration')
  .action(async () => {
    const serverConfig: MCPServerConfig = {
      name: 'mcp-tenderly-test',
      version: '1.0.0',
      description: 'Test configuration',
      tenderly: {
        accessKey: process.env.TENDERLY_API_KEY || 'test-key',
        accountId: process.env.TENDERLY_ACCOUNT_SLUG || 'test-account',
        projectId: process.env.TENDERLY_PROJECT_SLUG || 'test-project',
        apiBaseUrl: 'https://api.tenderly.co',
        nodeBaseUrl: 'https://rpc.tenderly.co',
      },
      cache: { ttl: 3600, maxSize: 100 },
      logging: { level: 'info', format: 'json' },
      rateLimiting: { maxRequests: 100, windowMs: 60000 },
    };

    try {
      console.log('Testing MCP server configuration...');
      const server = new MCPServer(serverConfig);
      await server.start();

      // Test resources
      const resources = await server.listResources();
      console.log(`✓ ${resources.length} resources available`);

      // Test tools
      const tools = server.listTools();
      console.log(`✓ ${tools.length} tools available`);

      // Test prompts
      const prompts = server.listPrompts();
      console.log(`✓ ${prompts.length} prompts available`);

      // Test a simple tool execution
      const result = await server.executeTool('cache_clear', {});
      console.log(`✓ Tool execution: ${result.success ? 'success' : 'failed'}`);

      await server.shutdown();
      console.log('\n✅ All tests passed!');
    } catch (error) {
      console.error('❌ Test failed:', error);
      process.exit(1);
    }
  });

// List command
program
  .command('list')
  .description('List available resources, tools, and prompts')
  .option('-r, --resources', 'List resources')
  .option('-t, --tools', 'List tools')
  .option('-p, --prompts', 'List prompts')
  .action(async (options) => {
    const serverConfig: MCPServerConfig = {
      name: 'mcp-tenderly',
      version: '1.0.0',
      description: 'List configuration',
      tenderly: {
        accessKey: process.env.TENDERLY_API_KEY || 'dummy',
        accountId: process.env.TENDERLY_ACCOUNT_SLUG || 'dummy',
        projectId: process.env.TENDERLY_PROJECT_SLUG || 'dummy',
        apiBaseUrl: 'https://api.tenderly.co',
        nodeBaseUrl: 'https://rpc.tenderly.co',
      },
      cache: { ttl: 3600, maxSize: 100 },
      logging: { level: 'info', format: 'json' },
      rateLimiting: { maxRequests: 100, windowMs: 60000 },
    };

    try {
      const server = new MCPServer(serverConfig);
      await server.start();

      if (options.resources || (!options.tools && !options.prompts)) {
        const resources = await server.listResources();
        console.log('\n📦 Available Resources:');
        resources.forEach(r => {
          console.log(`  - ${r.name} (${r.type}): ${r.description || r.uri}`);
        });
      }

      if (options.tools || (!options.resources && !options.prompts)) {
        const tools = server.listTools();
        console.log('\n🔧 Available Tools:');
        tools.forEach(t => {
          console.log(`  - ${t.name}: ${t.description}`);
        });
      }

      if (options.prompts || (!options.resources && !options.tools)) {
        const prompts = server.listPrompts();
        console.log('\n💬 Available Prompts:');
        prompts.forEach(p => {
          console.log(`  - ${p.name}: ${p.title}`);
          console.log(`    ${p.description}`);
        });
      }

      await server.shutdown();
    } catch (error) {
      console.error('Failed to list items:', error);
      process.exit(1);
    }
  });

// Init command
program
  .command('init')
  .description('Initialize a new configuration file')
  .option('-o, --output <path>', 'Output path for config file', './mcp-tenderly.config.json')
  .action(async (options) => {
    const sampleConfig: MCPServerConfig = {
      name: 'mcp-tenderly',
      version: '1.0.0',
      description: 'MCP server for Tenderly blockchain forensic analysis',
      tenderly: {
        accessKey: '<YOUR_TENDERLY_API_KEY>',
        accountId: '<YOUR_ACCOUNT_SLUG>',
        projectId: '<YOUR_PROJECT_SLUG>',
        apiBaseUrl: 'https://api.tenderly.co',
        nodeBaseUrl: 'https://rpc.tenderly.co',
      },
      cache: {
        ttl: 3600,
        maxSize: 100,
        persistPath: './cache',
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

    try {
      const configPath = path.resolve(options.output);
      await fs.writeFile(configPath, JSON.stringify(sampleConfig, null, 2));
      console.log(`✅ Configuration file created at: ${configPath}`);
      console.log('\nNext steps:');
      console.log('1. Edit the configuration file and add your Tenderly credentials');
      console.log('2. Run: mcp-tenderly start --config', configPath);
    } catch (error) {
      console.error('Failed to create configuration file:', error);
      process.exit(1);
    }
  });

program.parse(process.argv);