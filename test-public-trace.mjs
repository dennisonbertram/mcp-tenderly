#!/usr/bin/env node

/**
 * Test the working public trace endpoint to understand response structure
 */

import https from 'https';
import { config } from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import fs from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

config({ path: join(__dirname, '.env') });

const TEST_HASH = '0x5cda7774d39b38f1e9545b8d737287a0231838a653986029d8fd53ba21ef6f27';
const API_KEY = process.env.TENDERLY_API_KEY;

if (!API_KEY) {
  console.error('❌ TENDERLY_API_KEY not found in environment');
  process.exit(1);
}

async function fetchPublicTrace(hash) {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: 'api.tenderly.co',
      path: `/api/v1/public-contract/1/tx/${hash}`,
      method: 'GET',
      headers: {
        'X-Access-Key': API_KEY,
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      }
    };

    const req = https.request(options, (res) => {
      let data = '';
      
      res.on('data', (chunk) => {
        data += chunk;
      });
      
      res.on('end', () => {
        if (res.statusCode === 200) {
          try {
            const json = JSON.parse(data);
            resolve(json);
          } catch (e) {
            reject(new Error(`Parse error: ${e.message}`));
          }
        } else {
          reject(new Error(`HTTP ${res.statusCode}: ${data.slice(0, 200)}`));
        }
      });
    });
    
    req.on('error', reject);
    req.end();
  });
}

async function main() {
  console.log('🔍 Fetching trace from public endpoint...');
  console.log(`Transaction: ${TEST_HASH}`);
  console.log('');
  
  try {
    const response = await fetchPublicTrace(TEST_HASH);
    
    // Save full response for analysis
    fs.writeFileSync('trace-response.json', JSON.stringify(response, null, 2));
    console.log('✅ Full response saved to trace-response.json');
    
    // Analyze response structure
    console.log('\n📊 Response Structure Analysis:');
    console.log('================================');
    
    const topLevelKeys = Object.keys(response);
    console.log('\nTop-level keys:', topLevelKeys.join(', '));
    
    // Check for trace data
    if (response.trace) {
      console.log('\n✅ Found trace field!');
      console.log('Trace type:', typeof response.trace);
      if (typeof response.trace === 'object') {
        const traceKeys = Object.keys(response.trace);
        console.log('Trace keys:', traceKeys.join(', '));
        
        // Check for call tree
        if (response.trace.callTree || response.trace.call_tree) {
          console.log('🌳 Has call tree!');
        }
        
        // Check for steps
        if (response.trace.steps) {
          console.log(`📝 Has ${response.trace.steps.length} execution steps`);
        }
      }
    }
    
    // Check for other trace-related fields
    if (response.call_trace) {
      console.log('\n✅ Found call_trace field!');
      console.log('Call trace type:', typeof response.call_trace);
    }
    
    if (response.logs) {
      console.log(`\n📜 Has ${response.logs.length} event logs`);
    }
    
    if (response.state_diff) {
      console.log('\n🔄 Has state diff information');
    }
    
    // Transaction info
    console.log('\n📦 Transaction Info:');
    console.log(`  From: ${response.from}`);
    console.log(`  To: ${response.to || 'Contract Creation'}`);
    console.log(`  Block: ${response.block_number}`);
    console.log(`  Gas Used: ${response.gas_used}`);
    console.log(`  Status: ${response.status === 1 ? 'Success' : 'Failed'}`);
    
  } catch (error) {
    console.error('❌ Error:', error.message);
    process.exit(1);
  }
}

main().catch(console.error);