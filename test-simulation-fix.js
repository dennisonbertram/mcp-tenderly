#!/usr/bin/env node

/**
 * Test simulation with funded address and proper parameters
 */

import https from 'https';

const TENDERLY_API_KEY = 'wq5807UeDFbHWksqa5jKUaUZG4BLEnvm';
const TENDERLY_ACCOUNT = 'crazyRabbitLTC';
const TENDERLY_PROJECT = 'proposalsimulation';

function makeRequest(options, postData = null) {
    return new Promise((resolve, reject) => {
        const req = https.request(options, (res) => {
            let data = '';
            res.on('data', (chunk) => data += chunk);
            res.on('end', () => {
                try {
                    const parsed = JSON.parse(data);
                    resolve({ statusCode: res.statusCode, body: parsed });
                } catch (e) {
                    resolve({ statusCode: res.statusCode, body: data });
                }
            });
        });

        req.on('error', reject);
        if (postData) req.write(JSON.stringify(postData));
        req.end();
    });
}

// Test with funded address and minimal transfer
async function testSimulationFixed() {
    console.log('🧪 Testing Simulation with Proper Parameters');
    
    const simulationData = {
        network_id: '1',
        from: '0xb5b069370ef24bc67f114e185d185063ce3479f8', // From our working transaction
        to: '0x742dFA5CcCa98b912d2f4e1E4F715c9eE8B38CC7',
        input: '0x',
        gas: 21000,
        gas_price: '20000000000',
        value: '0' // No value transfer to avoid insufficient funds
    };

    const options = {
        hostname: 'api.tenderly.co',
        port: 443,
        path: `/api/v1/account/${TENDERLY_ACCOUNT}/project/${TENDERLY_PROJECT}/simulate`,
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'X-Access-Key': TENDERLY_API_KEY
        }
    };

    try {
        console.log('📡 Testing simulation with zero value...');
        const response = await makeRequest(options, simulationData);
        
        if (response.statusCode === 200) {
            console.log('✅ SUCCESS: Simulation works with proper parameters!');
            console.log('Simulation ID:', response.body.simulation?.id);
        } else {
            console.log('❌ Still failing:', response.statusCode);
            console.log('Error:', JSON.stringify(response.body, null, 2));
        }
        
        return response;
    } catch (error) {
        console.log('❌ Network error:', error.message);
        return null;
    }
}

testSimulationFixed();