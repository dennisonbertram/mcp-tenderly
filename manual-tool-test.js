#!/usr/bin/env node

/**
 * Manual testing script for MCP Tenderly tools
 * Tests each tool with real API calls to verify functionality
 */

import { config } from 'dotenv';
import https from 'https';
import fs from 'fs';

// Load environment variables
config();

const TENDERLY_API_KEY = process.env.TENDERLY_API_KEY || 'wq5807UeDFbHWksqa5jKUaUZG4BLEnvm';
const TENDERLY_ACCOUNT = process.env.TENDERLY_ACCOUNT_SLUG || 'crazyRabbitLTC';
const TENDERLY_PROJECT = process.env.TENDERLY_PROJECT_SLUG || 'proposalsimulation';

const BASE_URL = 'api.tenderly.co';

// Test data provided by user
const TEST_TX_HASH = '0x5cda7774d39b38f1e9545b8d737287a0231838a653986029d8fd53ba21ef6f27';

console.log('🔧 Manual MCP Tool Testing');
console.log('==========================');
console.log(`Transaction Hash: ${TEST_TX_HASH}`);
console.log(`Account: ${TENDERLY_ACCOUNT}`);
console.log(`Project: ${TENDERLY_PROJECT}`);
console.log('');

// Test results storage
const testResults = {
  timestamp: new Date().toISOString(),
  testTransaction: TEST_TX_HASH,
  config: { account: TENDERLY_ACCOUNT, project: TENDERLY_PROJECT },
  results: []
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

// Tool Test 1: simulate_transaction
async function testSimulateTransaction() {
    console.log('🧪 Testing: simulate_transaction');
    console.log('Purpose: Execute transaction simulations with detailed analysis');
    
    const simulationData = {
        network_id: '1',
        from: '0x742dFA5CcCa98b912d2f4e1E4F715c9eE8B38CC7',
        to: '0x5cda7774d39b38f1e9545b8d737287a0231838a653986029d8fd53ba21ef6f27',
        input: '0x',
        gas: 21000,
        gas_price: '20000000000',
        value: '1000000000000000'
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
        console.log('📡 Making API call to:', options.path);
        const response = await makeRequest(options, simulationData);
        
        const result = {
            tool: 'simulate_transaction',
            success: response.statusCode < 400,
            statusCode: response.statusCode,
            response: response.body,
            apiPath: options.path,
            testData: simulationData
        };
        
        testResults.results.push(result);
        
        if (result.success) {
            console.log('✅ SUCCESS: Simulation API working');
            console.log('Response preview:', JSON.stringify(response.body, null, 2).substring(0, 200) + '...');
        } else {
            console.log('❌ FAILED: API returned error');
            console.log('Error:', JSON.stringify(response.body, null, 2));
        }
        
    } catch (error) {
        console.log('❌ NETWORK ERROR:', error.message);
        testResults.results.push({
            tool: 'simulate_transaction',
            success: false,
            error: error.message
        });
    }
    console.log('');
}

// Tool Test 2: analyze_transaction (should map to existing tools)
async function testAnalyzeTransaction() {
    console.log('🧪 Testing: analyze_transaction');
    console.log('Purpose: Comprehensive transaction forensic analysis');
    console.log(`Testing with transaction: ${TEST_TX_HASH}`);
    
    // Test 1: Try account-specific endpoint
    console.log('📡 Testing account-specific transaction endpoint...');
    const accountOptions = {
        hostname: BASE_URL,
        port: 443,
        path: `/api/v1/account/${TENDERLY_ACCOUNT}/project/${TENDERLY_PROJECT}/transaction/${TEST_TX_HASH}`,
        method: 'GET',
        headers: { 'X-Access-Key': TENDERLY_API_KEY }
    };

    try {
        const accountResponse = await makeRequest(accountOptions);
        if (accountResponse.statusCode === 200) {
            console.log('✅ SUCCESS: Transaction found in account/project');
            console.log('Response preview:', JSON.stringify(accountResponse.body, null, 2).substring(0, 200) + '...');
            
            testResults.results.push({
                tool: 'analyze_transaction',
                method: 'account_specific',
                success: true,
                statusCode: accountResponse.statusCode,
                response: accountResponse.body,
                apiPath: accountOptions.path
            });
            return;
        } else {
            console.log('⚠️ Account endpoint returned:', accountResponse.statusCode);
        }
    } catch (error) {
        console.log('⚠️ Account endpoint error:', error.message);
    }
    
    // Test 2: Try public endpoint
    console.log('📡 Testing public transaction endpoint...');
    const publicOptions = {
        hostname: BASE_URL,
        port: 443,
        path: `/api/v1/public-contract/1/tx/${TEST_TX_HASH}`,
        method: 'GET',
        headers: { 'X-Access-Key': TENDERLY_API_KEY }
    };

    try {
        const publicResponse = await makeRequest(publicOptions);
        if (publicResponse.statusCode === 200) {
            console.log('✅ SUCCESS: Transaction found via public endpoint');
            console.log('Response preview:', JSON.stringify(publicResponse.body, null, 2).substring(0, 200) + '...');
            
            testResults.results.push({
                tool: 'analyze_transaction',
                method: 'public_api',
                success: true,
                statusCode: publicResponse.statusCode,
                response: publicResponse.body,
                apiPath: publicOptions.path
            });
            return;
        } else {
            console.log('⚠️ Public endpoint returned:', publicResponse.statusCode);
        }
    } catch (error) {
        console.log('⚠️ Public endpoint error:', error.message);
    }

    // Test 3: Try transaction details endpoint
    console.log('📡 Testing transaction details endpoint...');
    const detailsOptions = {
        hostname: BASE_URL,
        port: 443,
        path: `/api/v1/account/${TENDERLY_ACCOUNT}/project/${TENDERLY_PROJECT}/transactions/${TEST_TX_HASH}`,
        method: 'GET',
        headers: { 'X-Access-Key': TENDERLY_API_KEY }
    };

    try {
        const detailsResponse = await makeRequest(detailsOptions);
        if (detailsResponse.statusCode === 200) {
            console.log('✅ SUCCESS: Transaction found via details endpoint');
            console.log('Response preview:', JSON.stringify(detailsResponse.body, null, 2).substring(0, 200) + '...');
            
            testResults.results.push({
                tool: 'analyze_transaction',
                method: 'transaction_details',
                success: true,
                statusCode: detailsResponse.statusCode,
                response: detailsResponse.body,
                apiPath: detailsOptions.path
            });
            return;
        } else {
            console.log('⚠️ Details endpoint returned:', detailsResponse.statusCode, detailsResponse.body);
        }
    } catch (error) {
        console.log('⚠️ Details endpoint error:', error.message);
    }
    
    console.log('❌ FAILED: No working endpoint found for transaction analysis');
    testResults.results.push({
        tool: 'analyze_transaction',
        success: false,
        error: 'No working endpoint found for transaction analysis',
        attemptedEndpoints: [accountOptions.path, publicOptions.path, detailsOptions.path]
    });
    console.log('');
}

// Tool Test 3: trace_transaction
async function testTraceTransaction() {
    console.log('🧪 Testing: trace_transaction');
    console.log('Purpose: Detailed execution trace analysis');
    console.log(`Testing with transaction: ${TEST_TX_HASH}`);
    
    const options = {
        hostname: BASE_URL,
        port: 443,
        path: `/api/v1/account/${TENDERLY_ACCOUNT}/project/${TENDERLY_PROJECT}/transaction/${TEST_TX_HASH}/trace`,
        method: 'GET',
        headers: { 'X-Access-Key': TENDERLY_API_KEY }
    };

    try {
        console.log('📡 Making API call to:', options.path);
        const response = await makeRequest(options);
        
        const result = {
            tool: 'trace_transaction',
            success: response.statusCode === 200,
            statusCode: response.statusCode,
            response: response.body,
            apiPath: options.path
        };
        
        testResults.results.push(result);
        
        if (result.success) {
            console.log('✅ SUCCESS: Trace API working');
            console.log('Response preview:', JSON.stringify(response.body, null, 2).substring(0, 200) + '...');
        } else {
            console.log('❌ FAILED: API returned error');
            console.log('Status:', response.statusCode);
            console.log('Response:', JSON.stringify(response.body, null, 2));
        }
        
    } catch (error) {
        console.log('❌ NETWORK ERROR:', error.message);
        testResults.results.push({
            tool: 'trace_transaction',
            success: false,
            error: error.message
        });
    }
    console.log('');
}

// Tool Test 4: get_contract_verification
async function testContractVerification() {
    console.log('🧪 Testing: get_contract_verification');
    console.log('Purpose: Contract verification status checks');
    
    // Test with a known contract address (USDC)
    const contractAddress = '0xA0b86a33E6417b1c9D1e50c8E8f7B8Cd1D5E8C3d';
    console.log(`Testing with contract: ${contractAddress}`);
    
    // Test 1: Project contracts list
    console.log('📡 Testing project contracts endpoint...');
    const listOptions = {
        hostname: BASE_URL,
        port: 443,
        path: `/api/v1/account/${TENDERLY_ACCOUNT}/project/${TENDERLY_PROJECT}/contracts`,
        method: 'GET',
        headers: { 'X-Access-Key': TENDERLY_API_KEY }
    };

    try {
        const listResponse = await makeRequest(listOptions);
        console.log('Project contracts status:', listResponse.statusCode);
        console.log('Project contracts response:', JSON.stringify(listResponse.body, null, 2));
        
        testResults.results.push({
            tool: 'get_contract_verification',
            method: 'project_contracts',
            success: listResponse.statusCode === 200,
            statusCode: listResponse.statusCode,
            response: listResponse.body,
            apiPath: listOptions.path
        });
        
    } catch (error) {
        console.log('❌ Project contracts error:', error.message);
    }
    
    // Test 2: Public contract verification endpoint
    console.log('📡 Testing public contract endpoint...');
    const publicOptions = {
        hostname: BASE_URL,
        port: 443,
        path: `/api/v1/public-contract/1/${contractAddress}`,
        method: 'GET',
        headers: { 'X-Access-Key': TENDERLY_API_KEY }
    };

    try {
        const publicResponse = await makeRequest(publicOptions);
        console.log('Public contract status:', publicResponse.statusCode);
        if (publicResponse.statusCode === 200) {
            console.log('✅ SUCCESS: Contract verification API working');
            console.log('Response preview:', JSON.stringify(publicResponse.body, null, 2).substring(0, 200) + '...');
        } else {
            console.log('Public contract response:', JSON.stringify(publicResponse.body, null, 2));
        }
        
        testResults.results.push({
            tool: 'get_contract_verification',
            method: 'public_contract',
            success: publicResponse.statusCode === 200,
            statusCode: publicResponse.statusCode,
            response: publicResponse.body,
            apiPath: publicOptions.path,
            testContract: contractAddress
        });
        
    } catch (error) {
        console.log('❌ Public contract error:', error.message);
        testResults.results.push({
            tool: 'get_contract_verification',
            method: 'public_contract',
            success: false,
            error: error.message
        });
    }
    console.log('');
}

// Tool Test 5: search_contracts
async function testSearchContracts() {
    console.log('🧪 Testing: search_contracts');
    console.log('Purpose: Contract discovery and metadata search');
    
    const searchQuery = 'USDC';
    console.log(`Testing with query: ${searchQuery}`);
    
    const options = {
        hostname: BASE_URL,
        port: 443,
        path: `/api/v1/account/${TENDERLY_ACCOUNT}/project/${TENDERLY_PROJECT}/contracts?query=${encodeURIComponent(searchQuery)}`,
        method: 'GET',
        headers: { 'X-Access-Key': TENDERLY_API_KEY }
    };

    try {
        console.log('📡 Making API call to:', options.path);
        const response = await makeRequest(options);
        
        const result = {
            tool: 'search_contracts',
            success: response.statusCode === 200,
            statusCode: response.statusCode,
            response: response.body,
            apiPath: options.path,
            searchQuery: searchQuery
        };
        
        testResults.results.push(result);
        
        if (result.success) {
            console.log('✅ SUCCESS: Contract search API working');
            console.log('Results found:', Array.isArray(response.body) ? response.body.length : 'Unknown');
            console.log('Response:', JSON.stringify(response.body, null, 2));
        } else {
            console.log('❌ FAILED: API returned error');
            console.log('Status:', response.statusCode);
            console.log('Response:', JSON.stringify(response.body, null, 2));
        }
        
    } catch (error) {
        console.log('❌ NETWORK ERROR:', error.message);
        testResults.results.push({
            tool: 'search_contracts',
            success: false,
            error: error.message
        });
    }
    console.log('');
}

// Tool Test 6: get_wallet_portfolio
async function testWalletPortfolio() {
    console.log('🧪 Testing: get_wallet_portfolio');
    console.log('Purpose: Portfolio analysis and asset tracking');
    console.log('NOTE: This may not be a direct Tenderly API endpoint');
    
    const walletAddress = '0x742dFA5CcCa98b912d2f4e1E4F715c9eE8B38CC7';
    console.log(`Testing with wallet: ${walletAddress}`);
    
    // Test various possible endpoints
    const endpoints = [
        `/api/v1/account/${TENDERLY_ACCOUNT}/project/${TENDERLY_PROJECT}/wallet/${walletAddress}`,
        `/api/v1/account/${TENDERLY_ACCOUNT}/project/${TENDERLY_PROJECT}/address/${walletAddress}`,
        `/api/v1/public-contract/1/address/${walletAddress}`,
        `/api/v1/account/${TENDERLY_ACCOUNT}/project/${TENDERLY_PROJECT}/wallets/${walletAddress}`
    ];
    
    let success = false;
    
    for (const endpoint of endpoints) {
        console.log(`📡 Testing endpoint: ${endpoint}`);
        
        const options = {
            hostname: BASE_URL,
            port: 443,
            path: endpoint,
            method: 'GET',
            headers: { 'X-Access-Key': TENDERLY_API_KEY }
        };

        try {
            const response = await makeRequest(options);
            console.log(`Status: ${response.statusCode}`);
            
            if (response.statusCode === 200) {
                console.log('✅ SUCCESS: Found working wallet endpoint');
                console.log('Response preview:', JSON.stringify(response.body, null, 2).substring(0, 200) + '...');
                
                testResults.results.push({
                    tool: 'get_wallet_portfolio',
                    success: true,
                    statusCode: response.statusCode,
                    response: response.body,
                    apiPath: endpoint,
                    walletAddress: walletAddress
                });
                success = true;
                break;
            } else {
                console.log(`Response: ${JSON.stringify(response.body, null, 2)}`);
            }
            
        } catch (error) {
            console.log(`Error: ${error.message}`);
        }
        console.log('');
    }
    
    if (!success) {
        console.log('❌ FAILED: No working wallet endpoint found');
        console.log('💡 CONCLUSION: Wallet portfolio may require external APIs (Alchemy/Moralis)');
        testResults.results.push({
            tool: 'get_wallet_portfolio',
            success: false,
            error: 'No working Tenderly endpoint found for wallet portfolio',
            recommendation: 'Requires external API integration (Alchemy/Moralis)',
            attemptedEndpoints: endpoints
        });
    }
    console.log('');
}

// Tool Test 7: analyze_address_activity
async function testAddressActivity() {
    console.log('🧪 Testing: analyze_address_activity');
    console.log('Purpose: Address behavior and transaction pattern analysis');
    console.log('NOTE: This may not be a direct Tenderly API endpoint');
    
    const address = '0x742dFA5CcCa98b912d2f4e1E4F715c9eE8B38CC7';
    console.log(`Testing with address: ${address}`);
    
    // Test various possible endpoints
    const endpoints = [
        `/api/v1/account/${TENDERLY_ACCOUNT}/project/${TENDERLY_PROJECT}/address/${address}/transactions`,
        `/api/v1/account/${TENDERLY_ACCOUNT}/project/${TENDERLY_PROJECT}/address/${address}/activity`,
        `/api/v1/account/${TENDERLY_ACCOUNT}/project/${TENDERLY_PROJECT}/addresses/${address}`,
        `/api/v1/public-contract/1/address/${address}/transactions`
    ];
    
    let success = false;
    
    for (const endpoint of endpoints) {
        console.log(`📡 Testing endpoint: ${endpoint}`);
        
        const options = {
            hostname: BASE_URL,
            port: 443,
            path: endpoint,
            method: 'GET',
            headers: { 'X-Access-Key': TENDERLY_API_KEY }
        };

        try {
            const response = await makeRequest(options);
            console.log(`Status: ${response.statusCode}`);
            
            if (response.statusCode === 200) {
                console.log('✅ SUCCESS: Found working address activity endpoint');
                console.log('Response preview:', JSON.stringify(response.body, null, 2).substring(0, 200) + '...');
                
                testResults.results.push({
                    tool: 'analyze_address_activity',
                    success: true,
                    statusCode: response.statusCode,
                    response: response.body,
                    apiPath: endpoint,
                    address: address
                });
                success = true;
                break;
            } else {
                console.log(`Response: ${JSON.stringify(response.body, null, 2)}`);
            }
            
        } catch (error) {
            console.log(`Error: ${error.message}`);
        }
        console.log('');
    }
    
    if (!success) {
        console.log('❌ FAILED: No working address activity endpoint found');
        console.log('💡 CONCLUSION: Address activity may require external APIs (blockchain indexers)');
        testResults.results.push({
            tool: 'analyze_address_activity',
            success: false,
            error: 'No working Tenderly endpoint found for address activity',
            recommendation: 'Requires external API integration (Etherscan/Alchemy)',
            attemptedEndpoints: endpoints
        });
    }
    console.log('');
}

// Main test execution
async function runManualTests() {
    console.log('🚀 Starting Manual Tool Testing...\n');
    
    await testSimulateTransaction();
    await testAnalyzeTransaction();
    await testTraceTransaction();
    await testContractVerification();
    await testSearchContracts();
    await testWalletPortfolio();
    await testAddressActivity();
    
    // Save results
    const resultsFile = 'manual-testing-results.json';
    fs.writeFileSync(resultsFile, JSON.stringify(testResults, null, 2));
    
    // Generate summary
    console.log('📊 MANUAL TESTING SUMMARY');
    console.log('========================');
    
    const successCount = testResults.results.filter(r => r.success).length;
    const totalCount = testResults.results.length;
    
    console.log(`✅ Successful tests: ${successCount}/${totalCount}`);
    console.log(`📁 Detailed results saved to: ${resultsFile}`);
    
    console.log('\n🔍 TOOL-BY-TOOL ANALYSIS:');
    testResults.results.forEach(result => {
        const status = result.success ? '✅' : '❌';
        console.log(`${status} ${result.tool}: ${result.success ? 'WORKING' : 'FAILED'}`);
        if (!result.success && result.error) {
            console.log(`   Error: ${result.error}`);
        }
        if (result.recommendation) {
            console.log(`   💡 ${result.recommendation}`);
        }
    });
    
    console.log('\n🎯 CONCLUSIONS:');
    if (successCount === totalCount) {
        console.log('🎉 All tools are working correctly with real API integration!');
    } else {
        console.log(`⚠️ ${totalCount - successCount} tools need attention or external API integration.`);
        console.log('📋 Review the detailed results for specific recommendations.');
    }
    
    return testResults;
}

// Execute tests
runManualTests().catch(console.error);