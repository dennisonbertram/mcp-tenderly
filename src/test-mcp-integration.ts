#!/usr/bin/env node
/**
 * Test script to verify MCP protocol integration
 * This tests that tools are properly registered with the MCP SDK
 */

import { MCPServer } from './mcp/server.js';
import { MCPServerConfig } from './mcp/types.js';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';

// Mock config for testing
const testConfig: MCPServerConfig = {
  name: 'test-mcp-tenderly',
  version: '1.0.0',
  description: 'Test MCP server',
  tenderly: {
    accessKey: 'test-key',
    accountId: 'test-account',
    projectId: 'test-project',
    apiBaseUrl: 'https://api.tenderly.co',
    nodeBaseUrl: 'https://rpc.tenderly.co',
  },
  cache: {
    ttl: 3600,
    maxSize: 100,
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

async function testMCPIntegration() {
  console.log('Testing MCP Protocol Integration...\n');

  try {
    // Create the MCP server
    const server = new MCPServer(testConfig);
    
    // Start the server (but don't connect to transport)
    await server.start();
    
    console.log('✅ Server started successfully');
    
    // Access the underlying SDK server to simulate protocol requests
    const sdkServer = (server as any).server as Server;
    
    // Test 1: List tools
    console.log('\n📋 Testing tools/list...');
    try {
      // Simulate a tools/list request
      const toolsListHandler = (sdkServer as any)._requestHandlers.get('tools/list');
      if (!toolsListHandler) {
        throw new Error('tools/list handler not registered!');
      }
      
      const toolsResponse = await toolsListHandler({ 
        jsonrpc: '2.0', 
        id: 1, 
        method: 'tools/list',
        params: {} 
      });
      
      console.log(`Found ${toolsResponse.tools.length} tools:`);
      toolsResponse.tools.forEach((tool: any) => {
        console.log(`  - ${tool.name}: ${tool.description}`);
      });
      
      if (toolsResponse.tools.length === 0) {
        console.log('⚠️  Warning: No tools found. Tools may not be properly registered.');
      } else {
        console.log('✅ Tools are properly registered with MCP SDK');
      }
    } catch (error) {
      console.error('❌ Failed to list tools:', error);
    }
    
    // Test 2: Call a tool
    console.log('\n🔧 Testing tools/call...');
    try {
      const callToolHandler = (sdkServer as any)._requestHandlers.get('tools/call');
      if (!callToolHandler) {
        throw new Error('tools/call handler not registered!');
      }
      
      // Try to call the cache_clear tool (simple tool with no required params)
      const toolResponse = await callToolHandler({
        jsonrpc: '2.0',
        id: 2,
        method: 'tools/call',
        params: {
          name: 'cache_clear',
          arguments: {}
        }
      });
      
      console.log('Tool response:', toolResponse);
      console.log('✅ Tool execution works through MCP protocol');
    } catch (error) {
      console.error('❌ Failed to call tool:', error);
    }
    
    // Test 3: List prompts
    console.log('\n📝 Testing prompts/list...');
    try {
      const promptsListHandler = (sdkServer as any)._requestHandlers.get('prompts/list');
      if (!promptsListHandler) {
        throw new Error('prompts/list handler not registered!');
      }
      
      const promptsResponse = await promptsListHandler({
        jsonrpc: '2.0',
        id: 3,
        method: 'prompts/list',
        params: {}
      });
      
      console.log(`Found ${promptsResponse.prompts.length} prompts`);
      if (promptsResponse.prompts.length > 0) {
        console.log('✅ Prompts are properly registered');
      }
    } catch (error) {
      console.error('❌ Failed to list prompts:', error);
    }
    
    // Test 4: List resources
    console.log('\n📚 Testing resources/list...');
    try {
      const resourcesListHandler = (sdkServer as any)._requestHandlers.get('resources/list');
      if (!resourcesListHandler) {
        throw new Error('resources/list handler not registered!');
      }
      
      const resourcesResponse = await resourcesListHandler({
        jsonrpc: '2.0',
        id: 4,
        method: 'resources/list',
        params: {}
      });
      
      console.log(`Found ${resourcesResponse.resources.length} resources`);
      if (resourcesResponse.resources.length > 0) {
        console.log('✅ Resources are properly registered');
      }
    } catch (error) {
      console.error('❌ Failed to list resources:', error);
    }
    
    // Shutdown
    await server.shutdown();
    console.log('\n✅ All tests completed. Server shut down.');
    
  } catch (error) {
    console.error('❌ Test failed:', error);
    process.exit(1);
  }
}

// Run the test
testMCPIntegration().catch(console.error);