#!/usr/bin/env node

/**
 * Test script to validate Tenderly API calls and document responses
 * This script will test each API endpoint that our MCP tools use
 */

import https from 'https';
import fs from 'fs';

// Configuration - using environment variables
const TENDERLY_API_KEY = process.env.TENDERLY_API_KEY;
const TENDERLY_ACCOUNT = process.env.TENDERLY_ACCOUNT;
const TENDERLY_PROJECT = process.env.TENDERLY_PROJECT;

if (!TENDERLY_API_KEY || !TENDERLY_ACCOUNT || !TENDERLY_PROJECT) {
    console.error('Missing required environment variables:');
    console.error('TENDERLY_API_KEY, TENDERLY_ACCOUNT, TENDERLY_PROJECT');
    process.exit(1);
}

const BASE_URL = 'api.tenderly.co';

// Test results storage
const testResults = {
    timestamp: new Date().toISOString(),
    tests: []
};

// Helper function to make HTTP requests
function makeRequest(options, postData = null) {
    return new Promise((resolve, reject) => {
        const req = https.request(options, (res) => {
            let data = '';
            res.on('data', (chunk) => data += chunk);
            res.on('end', () => {
                try {
                    const parsed = JSON.parse(data);
                    resolve({
                        statusCode: res.statusCode,
                        headers: res.headers,
                        body: parsed
                    });
                } catch (e) {
                    resolve({
                        statusCode: res.statusCode,
                        headers: res.headers,
                        body: data
                    });
                }
            });
        });

        req.on('error', reject);
        
        if (postData) {
            req.write(JSON.stringify(postData));
        }
        
        req.end();
    });
}

// Test 1: Transaction Simulation
async function testTransactionSimulation() {
    console.log('\n=== Testing Transaction Simulation ===');
    
    const simulationData = {
        network_id: '1', // Ethereum mainnet
        from: '0x742dFA5CcCa98b912d2f4e1E4F715c9eE8B38CC7',
        to: '0xA0b86a33E6417b1c9D1e50c8E8f7B8Cd1D5E8C3d',
        input: '0x',
        gas: 21000,
        gas_price: '20000000000',
        value: '1000000000000000000'
    };

    const options = {
        hostname: BASE_URL,
        port: 443,
        path: `/api/v1/account/${TENDERLY_ACCOUNT}/project/${TENDERLY_PROJECT}/simulate`,
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'X-Access-Key': TENDERLY_API_KEY
        }
    };

    try {
        const response = await makeRequest(options, simulationData);
        testResults.tests.push({
            tool: 'simulate_transaction',
            endpoint: options.path,
            method: 'POST',
            requestData: simulationData,
            response: response,
            success: response.statusCode < 400
        });
        console.log(`Status: ${response.statusCode}`);
        console.log('Response:', JSON.stringify(response.body, null, 2));
    } catch (error) {
        testResults.tests.push({
            tool: 'simulate_transaction',
            endpoint: options.path,
            method: 'POST',
            requestData: simulationData,
            error: error.message,
            success: false
        });
        console.error('Error:', error.message);
    }
}

// Test 2: Get Transaction (for analyze_transaction)
async function testGetTransaction() {
    console.log('\n=== Testing Get Transaction ===');
    
    // Using a well-known transaction hash
    const txHash = '0x6fc5a2cec9e32482d577bd78d6c38fb60e4f6c1b8c9c9c5c7c8e8e8e8e8e8e8e';
    
    const options = {
        hostname: BASE_URL,
        port: 443,
        path: `/api/v1/account/${TENDERLY_ACCOUNT}/project/${TENDERLY_PROJECT}/transaction/${txHash}`,
        method: 'GET',
        headers: {
            'X-Access-Key': TENDERLY_API_KEY
        }
    };

    try {
        const response = await makeRequest(options);
        testResults.tests.push({
            tool: 'analyze_transaction',
            endpoint: options.path,
            method: 'GET',
            requestData: { txHash },
            response: response,
            success: response.statusCode < 400
        });
        console.log(`Status: ${response.statusCode}`);
        console.log('Response:', JSON.stringify(response.body, null, 2));
    } catch (error) {
        testResults.tests.push({
            tool: 'analyze_transaction',
            endpoint: options.path,
            method: 'GET',
            requestData: { txHash },
            error: error.message,
            success: false
        });
        console.error('Error:', error.message);
    }
}

// Test 3: Get Transaction Trace
async function testTransactionTrace() {
    console.log('\n=== Testing Transaction Trace ===');
    
    const txHash = '0x6fc5a2cec9e32482d577bd78d6c38fb60e4f6c1b8c9c9c5c7c8e8e8e8e8e8e8e';
    
    const options = {
        hostname: BASE_URL,
        port: 443,
        path: `/api/v1/account/${TENDERLY_ACCOUNT}/project/${TENDERLY_PROJECT}/transaction/${txHash}/trace`,
        method: 'GET',
        headers: {
            'X-Access-Key': TENDERLY_API_KEY
        }
    };

    try {
        const response = await makeRequest(options);
        testResults.tests.push({
            tool: 'trace_transaction',
            endpoint: options.path,
            method: 'GET',
            requestData: { txHash },
            response: response,
            success: response.statusCode < 400
        });
        console.log(`Status: ${response.statusCode}`);
        console.log('Response:', JSON.stringify(response.body, null, 2));
    } catch (error) {
        testResults.tests.push({
            tool: 'trace_transaction',
            endpoint: options.path,
            method: 'GET',
            requestData: { txHash },
            error: error.message,
            success: false
        });
        console.error('Error:', error.message);
    }
}

// Test 4: Get Contract Verification
async function testContractVerification() {
    console.log('\n=== Testing Contract Verification ===');
    
    // Using a well-known contract address (USDC)
    const contractAddress = '0xA0b86a33E6417b1c9D1e50c8E8f7B8Cd1D5E8C3d';
    const networkId = '1';
    
    const options = {
        hostname: BASE_URL,
        port: 443,
        path: `/api/v1/account/${TENDERLY_ACCOUNT}/project/${TENDERLY_PROJECT}/contracts`,
        method: 'GET',
        headers: {
            'X-Access-Key': TENDERLY_API_KEY
        }
    };

    try {
        const response = await makeRequest(options);
        testResults.tests.push({
            tool: 'get_contract_verification',
            endpoint: options.path,
            method: 'GET',
            requestData: { contractAddress, networkId },
            response: response,
            success: response.statusCode < 400
        });
        console.log(`Status: ${response.statusCode}`);
        console.log('Response:', JSON.stringify(response.body, null, 2));
    } catch (error) {
        testResults.tests.push({
            tool: 'get_contract_verification',
            endpoint: options.path,
            method: 'GET',
            requestData: { contractAddress, networkId },
            error: error.message,
            success: false
        });
        console.error('Error:', error.message);
    }
}

// Test 5: Search Contracts
async function testSearchContracts() {
    console.log('\n=== Testing Search Contracts ===');
    
    const searchQuery = 'USDC';
    
    const options = {
        hostname: BASE_URL,
        port: 443,
        path: `/api/v1/account/${TENDERLY_ACCOUNT}/project/${TENDERLY_PROJECT}/contracts?query=${encodeURIComponent(searchQuery)}`,
        method: 'GET',
        headers: {
            'X-Access-Key': TENDERLY_API_KEY
        }
    };

    try {
        const response = await makeRequest(options);
        testResults.tests.push({
            tool: 'search_contracts',
            endpoint: options.path,
            method: 'GET',
            requestData: { query: searchQuery },
            response: response,
            success: response.statusCode < 400
        });
        console.log(`Status: ${response.statusCode}`);
        console.log('Response:', JSON.stringify(response.body, null, 2));
    } catch (error) {
        testResults.tests.push({
            tool: 'search_contracts',
            endpoint: options.path,
            method: 'GET',
            requestData: { query: searchQuery },
            error: error.message,
            success: false
        });
        console.error('Error:', error.message);
    }
}

// Test 6: Get Wallet Portfolio
async function testWalletPortfolio() {
    console.log('\n=== Testing Wallet Portfolio ===');
    
    const walletAddress = '0x742dFA5CcCa98b912d2f4e1E4F715c9eE8B38CC7';
    
    const options = {
        hostname: BASE_URL,
        port: 443,
        path: `/api/v1/account/${TENDERLY_ACCOUNT}/project/${TENDERLY_PROJECT}/wallet/${walletAddress}`,
        method: 'GET',
        headers: {
            'X-Access-Key': TENDERLY_API_KEY
        }
    };

    try {
        const response = await makeRequest(options);
        testResults.tests.push({
            tool: 'get_wallet_portfolio',
            endpoint: options.path,
            method: 'GET',
            requestData: { walletAddress },
            response: response,
            success: response.statusCode < 400
        });
        console.log(`Status: ${response.statusCode}`);
        console.log('Response:', JSON.stringify(response.body, null, 2));
    } catch (error) {
        testResults.tests.push({
            tool: 'get_wallet_portfolio',
            endpoint: options.path,
            method: 'GET',
            requestData: { walletAddress },
            error: error.message,
            success: false
        });
        console.error('Error:', error.message);
    }
}

// Test 7: Analyze Address Activity
async function testAddressActivity() {
    console.log('\n=== Testing Address Activity ===');
    
    const address = '0x742dFA5CcCa98b912d2f4e1E4F715c9eE8B38CC7';
    
    const options = {
        hostname: BASE_URL,
        port: 443,
        path: `/api/v1/account/${TENDERLY_ACCOUNT}/project/${TENDERLY_PROJECT}/address/${address}/transactions`,
        method: 'GET',
        headers: {
            'X-Access-Key': TENDERLY_API_KEY
        }
    };

    try {
        const response = await makeRequest(options);
        testResults.tests.push({
            tool: 'analyze_address_activity',
            endpoint: options.path,
            method: 'GET',
            requestData: { address },
            response: response,
            success: response.statusCode < 400
        });
        console.log(`Status: ${response.statusCode}`);
        console.log('Response:', JSON.stringify(response.body, null, 2));
    } catch (error) {
        testResults.tests.push({
            tool: 'analyze_address_activity',
            endpoint: options.path,
            method: 'GET',
            requestData: { address },
            error: error.message,
            success: false
        });
        console.error('Error:', error.message);
    }
}

// Main execution
async function runAllTests() {
    console.log('Starting API Tests...');
    console.log(`Account: ${TENDERLY_ACCOUNT}`);
    console.log(`Project: ${TENDERLY_PROJECT}`);
    
    await testTransactionSimulation();
    await testGetTransaction();
    await testTransactionTrace();
    await testContractVerification();
    await testSearchContracts();
    await testWalletPortfolio();
    await testAddressActivity();
    
    // Save results to file
    const resultsFile = 'api-test-results.json';
    fs.writeFileSync(resultsFile, JSON.stringify(testResults, null, 2));
    
    console.log('\n=== Test Summary ===');
    const successfulTests = testResults.tests.filter(t => t.success).length;
    const totalTests = testResults.tests.length;
    console.log(`Successful tests: ${successfulTests}/${totalTests}`);
    console.log(`Results saved to: ${resultsFile}`);
    
    if (successfulTests < totalTests) {
        console.log('\nFailed tests:');
        testResults.tests.filter(t => !t.success).forEach(test => {
            console.log(`- ${test.tool}: ${test.error || 'API Error'}`);
        });
    }
}

// Run the tests
runAllTests().catch(console.error);