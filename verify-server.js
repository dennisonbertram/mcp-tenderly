#!/usr/bin/env node

/**
 * Verify MCP server starts and registers correct number of tools
 */

import { MCPServer } from './dist/mcp/server.js';

async function verifyServer() {
    console.log('=== Verifying MCP Server ===\n');
    
    try {
        // Create server instance
        const server = new MCPServer({
            tenderly: {
                accessKey: 'test-key',
                accountId: 'test-account',
                projectId: 'test-project'
            }
        });
        
        // Start the server
        await server.start();
        console.log('✅ Server started successfully');
        
        // List tools
        const tools = await server.listTools();
        console.log(`\n📦 Registered Tools: ${tools.length}`);
        
        // List each tool
        console.log('\nTool List:');
        tools.forEach((tool, index) => {
            console.log(`  ${index + 1}. ${tool.name}`);
        });
        
        // Check for analyze_address_activity
        const hasRemovedTool = tools.some(t => t.name === 'analyze_address_activity');
        if (hasRemovedTool) {
            console.error('\n❌ ERROR: analyze_address_activity tool still exists!');
            process.exit(1);
        } else {
            console.log('\n✅ Confirmed: analyze_address_activity tool has been removed');
        }
        
        // Verify expected tools exist
        const expectedTools = [
            'simulate_transaction',
            'simulate_batch',
            'replay_transaction',
            'analyze_trace',
            'debug_transaction',
            'find_errors',
            'get_wallet_transactions',
            'get_transaction_details',
            'get_address_info',
            'generate_report',
            'export_report',
            'cache_clear',
            'cache_optimize'
        ];
        
        const missingTools = expectedTools.filter(
            expected => !tools.some(t => t.name === expected)
        );
        
        if (missingTools.length > 0) {
            console.error('\n❌ Missing expected tools:', missingTools);
        } else {
            console.log('✅ All expected tools are registered');
        }
        
        console.log('\n=== Server Verification Complete ===');
        console.log(`Total tools registered: ${tools.length}`);
        
        await server.stop();
        process.exit(0);
        
    } catch (error) {
        console.error('❌ Server verification failed:', error.message);
        process.exit(1);
    }
}

verifyServer();