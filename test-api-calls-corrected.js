#!/usr/bin/env node

/**
 * Corrected test script to validate Tenderly API calls and document responses
 * This script tests both public and private Tenderly endpoints used by our MCP tools
 */

import https from 'https';
import fs from 'fs';

// Configuration - using environment variables from .env
const TENDERLY_API_KEY = process.env.TENDERLY_API_KEY;
const TENDERLY_ACCOUNT_SLUG = process.env.TENDERLY_ACCOUNT_SLUG;
const TENDERLY_PROJECT_SLUG = process.env.TENDERLY_PROJECT_SLUG;

if (!TENDERLY_API_KEY || !TENDERLY_ACCOUNT_SLUG || !TENDERLY_PROJECT_SLUG) {
    console.error('Missing required environment variables:');
    console.error('TENDERLY_API_KEY, TENDERLY_ACCOUNT_SLUG, TENDERLY_PROJECT_SLUG');
    process.exit(1);
}

const BASE_URL = 'api.tenderly.co';

// Test results storage
const testResults = {
    timestamp: new Date().toISOString(),
    config: {
        account: TENDERLY_ACCOUNT_SLUG,
        project: TENDERLY_PROJECT_SLUG,
        baseUrl: BASE_URL
    },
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

// Test 1: Transaction Simulation (Account-specific endpoint)
async function testTransactionSimulation() {
    console.log('\n=== Testing Transaction Simulation ===');
    
    const simulationData = {
        network_id: '1', // Ethereum mainnet
        from: '0x742dFA5CcCa98b912d2f4e1E4F715c9eE8B38CC7',
        to: '0xA0b86a33E6417b1c9D1e50c8E8f7B8Cd1D5E8C3d',
        input: '0x',
        gas: 21000,
        gas_price: '20000000000',
        value: '1000000000000000' // Smaller amount to avoid insufficient funds
    };

    const options = {
        hostname: BASE_URL,
        port: 443,
        path: `/api/v1/account/${TENDERLY_ACCOUNT_SLUG}/project/${TENDERLY_PROJECT_SLUG}/simulate`,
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

// Test 2: Public Transaction API (for analyze_transaction)
async function testPublicTransactionAPI() {
    console.log('\n=== Testing Public Transaction API ===');
    
    // Using a well-known transaction hash from mainnet
    const txHash = '0xa3f20717a250c2b0b729b7e5becbff67fdaef7e0699da4de7ca5895b02a170a9';
    
    const options = {
        hostname: BASE_URL,
        port: 443,
        path: `/api/v1/public-contract/1/transaction/${txHash}`,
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

// Test 3: Account-specific Transaction API (for analyze_transaction)
async function testAccountTransactionAPI() {
    console.log('\n=== Testing Account Transaction API ===');
    
    const txHash = '0xa3f20717a250c2b0b729b7e5becbff67fdaef7e0699da4de7ca5895b02a170a9';
    
    const options = {
        hostname: BASE_URL,
        port: 443,
        path: `/api/v1/account/${TENDERLY_ACCOUNT_SLUG}/project/${TENDERLY_PROJECT_SLUG}/transaction/${txHash}`,
        method: 'GET',
        headers: {
            'X-Access-Key': TENDERLY_API_KEY
        }
    };

    try {
        const response = await makeRequest(options);
        testResults.tests.push({
            tool: 'analyze_transaction_account',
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
            tool: 'analyze_transaction_account',
            endpoint: options.path,
            method: 'GET',
            requestData: { txHash },
            error: error.message,
            success: false
        });
        console.error('Error:', error.message);
    }
}

// Test 4: Transaction Trace API
async function testTransactionTrace() {
    console.log('\n=== Testing Transaction Trace API ===');
    
    const txHash = '0xa3f20717a250c2b0b729b7e5becbff67fdaef7e0699da4de7ca5895b02a170a9';
    
    const options = {
        hostname: BASE_URL,
        port: 443,
        path: `/api/v1/account/${TENDERLY_ACCOUNT_SLUG}/project/${TENDERLY_PROJECT_SLUG}/transaction/${txHash}/trace`,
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

// Test 5: List Contracts in Project (for get_contract_verification)
async function testContractsList() {
    console.log('\n=== Testing Contracts List ===');
    
    const options = {
        hostname: BASE_URL,
        port: 443,
        path: `/api/v1/account/${TENDERLY_ACCOUNT_SLUG}/project/${TENDERLY_PROJECT_SLUG}/contracts`,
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
            requestData: {},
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
            requestData: {},
            error: error.message,
            success: false
        });
        console.error('Error:', error.message);
    }
}

// Test 6: Public Contract Verification
async function testPublicContractVerification() {
    console.log('\n=== Testing Public Contract Verification ===');
    
    // Using USDC contract address
    const contractAddress = '0xA0b86a33E6417b1c9D1e50c8E8f7B8Cd1D5E8C3d';
    const networkId = '1';
    
    const options = {
        hostname: BASE_URL,
        port: 443,
        path: `/api/v1/public-contract/${networkId}/${contractAddress}`,
        method: 'GET',
        headers: {
            'X-Access-Key': TENDERLY_API_KEY
        }
    };

    try {
        const response = await makeRequest(options);
        testResults.tests.push({
            tool: 'get_contract_verification_public',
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
            tool: 'get_contract_verification_public',
            endpoint: options.path,
            method: 'GET',
            requestData: { contractAddress, networkId },
            error: error.message,
            success: false
        });
        console.error('Error:', error.message);
    }
}

// Test 7: Search Contracts in Project
async function testSearchContracts() {
    console.log('\n=== Testing Search Contracts ===');
    
    const searchQuery = 'token';
    
    const options = {
        hostname: BASE_URL,
        port: 443,
        path: `/api/v1/account/${TENDERLY_ACCOUNT_SLUG}/project/${TENDERLY_PROJECT_SLUG}/contracts?query=${encodeURIComponent(searchQuery)}`,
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

// Test 8: Account Info (basic connectivity test)
async function testAccountInfo() {
    console.log('\n=== Testing Account Info ===');
    
    const options = {
        hostname: BASE_URL,
        port: 443,
        path: `/api/v1/account/${TENDERLY_ACCOUNT_SLUG}`,
        method: 'GET',
        headers: {
            'X-Access-Key': TENDERLY_API_KEY
        }
    };

    try {
        const response = await makeRequest(options);
        testResults.tests.push({
            tool: 'account_info',
            endpoint: options.path,
            method: 'GET',
            requestData: {},
            response: response,
            success: response.statusCode < 400
        });
        console.log(`Status: ${response.statusCode}`);
        console.log('Response:', JSON.stringify(response.body, null, 2));
    } catch (error) {
        testResults.tests.push({
            tool: 'account_info',
            endpoint: options.path,
            method: 'GET',
            requestData: {},
            error: error.message,
            success: false
        });
        console.error('Error:', error.message);
    }
}

// Test 9: Project Info
async function testProjectInfo() {
    console.log('\n=== Testing Project Info ===');
    
    const options = {
        hostname: BASE_URL,
        port: 443,
        path: `/api/v1/account/${TENDERLY_ACCOUNT_SLUG}/project/${TENDERLY_PROJECT_SLUG}`,
        method: 'GET',
        headers: {
            'X-Access-Key': TENDERLY_API_KEY
        }
    };

    try {
        const response = await makeRequest(options);
        testResults.tests.push({
            tool: 'project_info',
            endpoint: options.path,
            method: 'GET',
            requestData: {},
            response: response,
            success: response.statusCode < 400
        });
        console.log(`Status: ${response.statusCode}`);
        console.log('Response:', JSON.stringify(response.body, null, 2));
    } catch (error) {
        testResults.tests.push({
            tool: 'project_info',
            endpoint: options.path,
            method: 'GET',
            requestData: {},
            error: error.message,
            success: false
        });
        console.error('Error:', error.message);
    }
}

// Main execution
async function runAllTests() {
    console.log('Starting Corrected API Tests...');
    console.log(`Account Slug: ${TENDERLY_ACCOUNT_SLUG}`);
    console.log(`Project Slug: ${TENDERLY_PROJECT_SLUG}`);
    
    // Basic connectivity tests
    await testAccountInfo();
    await testProjectInfo();
    
    // Core functionality tests
    await testTransactionSimulation();
    await testPublicTransactionAPI();
    await testAccountTransactionAPI();
    await testTransactionTrace();
    
    // Contract verification tests  
    await testContractsList();
    await testPublicContractVerification();
    await testSearchContracts();
    
    // Save results to file
    const resultsFile = 'api-test-results-corrected.json';
    fs.writeFileSync(resultsFile, JSON.stringify(testResults, null, 2));
    
    console.log('\n=== Test Summary ===');
    const successfulTests = testResults.tests.filter(t => t.success).length;
    const totalTests = testResults.tests.length;
    console.log(`Successful tests: ${successfulTests}/${totalTests}`);
    console.log(`Results saved to: ${resultsFile}`);
    
    if (successfulTests < totalTests) {
        console.log('\nFailed tests:');
        testResults.tests.filter(t => !t.success).forEach(test => {
            console.log(`- ${test.tool}: ${test.error || `HTTP ${test.response?.statusCode}`}`);
        });
    }
    
    // Rate limit info from headers
    console.log('\n=== Rate Limit Information ===');
    const lastTest = testResults.tests[testResults.tests.length - 1];
    if (lastTest?.response?.headers) {
        const headers = lastTest.response.headers;
        if (headers['x-ratelimit-limit']) {
            console.log(`Rate Limit: ${headers['x-ratelimit-remaining']}/${headers['x-ratelimit-limit']}`);
            console.log(`Reset in: ${headers['x-ratelimit-reset']} seconds`);
        }
        if (headers['x-tdly-limit']) {
            console.log(`Tenderly Limit: ${headers['x-tdly-remaining']}/${headers['x-tdly-limit']}`);
        }
    }
}

// Run the tests
runAllTests().catch(console.error);