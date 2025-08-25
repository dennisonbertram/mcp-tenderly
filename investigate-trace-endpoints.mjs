#!/usr/bin/env node

/**
 * Investigation script to find the correct Tenderly trace endpoint
 * Tests various endpoint patterns to identify working API paths
 */

import https from 'https';
import { config } from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

config({ path: join(__dirname, '.env') });

// Test transaction details
const TEST_HASH = '0x5cda7774d39b38f1e9545b8d737287a0231838a653986029d8fd53ba21ef6f27';
const ACCOUNT = process.env.TENDERLY_ACCOUNT_ID || 'crazyRabbitLTC';
const PROJECT = process.env.TENDERLY_PROJECT_ID || 'proposalsimulation';
const API_KEY = process.env.TENDERLY_API_KEY;

if (!API_KEY) {
  console.error('❌ TENDERLY_API_KEY not found in environment');
  process.exit(1);
}

// Endpoint patterns to test
const endpoints = [
  // Current implementation (failing)
  `/api/v1/account/${ACCOUNT}/project/${PROJECT}/transactions/${TEST_HASH}/trace`,
  `/api/v1/account/${ACCOUNT}/project/${PROJECT}/transaction/${TEST_HASH}/trace`,
  
  // Public API variations
  `/api/v1/public-contract/1/tx/${TEST_HASH}/trace`,
  `/api/v1/public-contract/1/transaction/${TEST_HASH}/trace`,
  `/api/v1/public-contract/1/transactions/${TEST_HASH}/trace`,
  
  // Direct transaction endpoints
  `/api/v1/transaction/${TEST_HASH}/trace`,
  `/api/v1/transactions/${TEST_HASH}/trace`,
  `/api/v1/tx/${TEST_HASH}/trace`,
  
  // Account/project variations
  `/api/v1/account/${ACCOUNT}/project/${PROJECT}/tx/${TEST_HASH}/trace`,
  `/api/v1/account/${ACCOUNT}/project/${PROJECT}/trace/${TEST_HASH}`,
  `/api/v1/account/${ACCOUNT}/project/${PROJECT}/traces/${TEST_HASH}`,
  
  // Simulation-based endpoints
  `/api/v1/account/${ACCOUNT}/project/${PROJECT}/simulate/${TEST_HASH}/trace`,
  `/api/v1/account/${ACCOUNT}/project/${PROJECT}/simulation/${TEST_HASH}/trace`,
  
  // Without trace suffix (maybe returns trace in transaction details)
  `/api/v1/account/${ACCOUNT}/project/${PROJECT}/transactions/${TEST_HASH}`,
  `/api/v1/account/${ACCOUNT}/project/${PROJECT}/transaction/${TEST_HASH}`,
  `/api/v1/account/${ACCOUNT}/project/${PROJECT}/tx/${TEST_HASH}`,
  
  // Public endpoints without trace
  `/api/v1/public-contract/1/tx/${TEST_HASH}`,
  `/api/v1/public-contract/1/transaction/${TEST_HASH}`,
];

/**
 * Test a single endpoint
 */
async function testEndpoint(endpoint) {
  return new Promise((resolve) => {
    const options = {
      hostname: 'api.tenderly.co',
      path: endpoint,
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
        const result = {
          endpoint,
          status: res.statusCode,
          statusText: res.statusMessage,
          hasData: false,
          hasTrace: false,
          hasCallTree: false,
          error: null
        };
        
        if (res.statusCode === 200) {
          try {
            const json = JSON.parse(data);
            result.hasData = true;
            
            // Check for trace-related fields
            if (json.trace || json.traces || json.call_trace || json.callTrace) {
              result.hasTrace = true;
            }
            if (json.callTree || json.call_tree || json.trace?.callTree) {
              result.hasCallTree = true;
            }
            
            // Log a sample of the response structure
            const keys = Object.keys(json).slice(0, 10);
            console.log(`  📦 Response keys: ${keys.join(', ')}`);
            
          } catch (e) {
            result.error = `Parse error: ${e.message}`;
          }
        } else if (res.statusCode === 404) {
          result.error = 'Not found';
        } else {
          result.error = data.slice(0, 100);
        }
        
        resolve(result);
      });
    });
    
    req.on('error', (e) => {
      resolve({
        endpoint,
        status: 0,
        error: e.message
      });
    });
    
    req.end();
  });
}

/**
 * Main investigation function
 */
async function investigate() {
  console.log('🔍 Investigating Tenderly Trace Endpoints');
  console.log('=========================================');
  console.log(`Account: ${ACCOUNT}`);
  console.log(`Project: ${PROJECT}`);
  console.log(`Transaction: ${TEST_HASH}`);
  console.log('');
  
  const results = [];
  
  for (const endpoint of endpoints) {
    process.stdout.write(`\n📡 Testing: ${endpoint}\n`);
    const result = await testEndpoint(endpoint);
    results.push(result);
    
    if (result.status === 200) {
      console.log(`  ✅ SUCCESS: ${result.status} ${result.statusText}`);
      if (result.hasTrace) {
        console.log(`  🎯 HAS TRACE DATA!`);
      }
      if (result.hasCallTree) {
        console.log(`  🌳 HAS CALL TREE!`);
      }
    } else if (result.status === 404) {
      console.log(`  ❌ NOT FOUND`);
    } else {
      console.log(`  ⚠️ ${result.status}: ${result.error?.slice(0, 50)}`);
    }
  }
  
  // Summary
  console.log('\n\n📊 SUMMARY');
  console.log('==========');
  
  const working = results.filter(r => r.status === 200);
  const withTrace = results.filter(r => r.hasTrace);
  
  if (withTrace.length > 0) {
    console.log('\n✅ Endpoints with trace data:');
    withTrace.forEach(r => {
      console.log(`  - ${r.endpoint}`);
    });
  } else if (working.length > 0) {
    console.log('\n⚠️ Working endpoints (but no trace field detected):');
    working.forEach(r => {
      console.log(`  - ${r.endpoint}`);
    });
    console.log('\nNote: These endpoints work but may not contain trace data.');
    console.log('Manual inspection of response needed.');
  } else {
    console.log('\n❌ No working endpoints found!');
    console.log('The transaction may need to be added to the project first.');
  }
}

// Run investigation
investigate().catch(console.error);