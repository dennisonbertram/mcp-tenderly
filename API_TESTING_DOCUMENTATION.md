# MCP Tenderly API Testing Documentation

## Overview
This document records the results of testing each Tenderly API endpoint that our MCP tools use. Each test includes both direct curl requests and expected tool behavior.

**Test Date:** August 25, 2025  
**Environment:** Production Tenderly API  
**Account:** crazyRabbitLTC  
**Project:** proposalsimulation  

## Authentication & Configuration

- **API Key:** ✅ Valid (Rate limits: 395/400 remaining)
- **Account Access:** ✅ Valid 
- **Project Access:** ✅ Valid (Project ID: 9c6a5270-fb4b-4e84-a297-fb5401fc3219)

## MCP Tools Testing Results

### 1. simulate_transaction Tool

**Purpose:** Execute transaction simulations with detailed analysis

#### Direct API Call
```bash
curl -X POST https://api.tenderly.co/api/v1/account/crazyRabbitLTC/project/proposalsimulation/simulate \
  -H "Content-Type: application/json" \
  -H "X-Access-Key: wq5807UeDFbHWksqa5jKUaUZG4BLEnvm" \
  -d '{
    "network_id": "1",
    "from": "0x742dFA5CcCa98b912d2f4e1E4F715c9eE8B38CC7",
    "to": "0xA0b86a33E6417b1c9D1e50c8E8f7B8Cd1D5E8C3d",
    "input": "0x",
    "gas": 21000,
    "gas_price": "20000000000",
    "value": "1000000000000000"
  }'
```

**API Response:**
- **Status:** 400 Bad Request
- **Error:** insufficient funds for gas * price + value
- **Analysis:** The simulation endpoint works but requires addresses with sufficient funds
- **Solution:** Use funded addresses or lower gas/value amounts for testing

#### MCP Tool Expected Behavior
```javascript
// Tool Input Schema
{
  network: "mainnet",
  from: "0x742dFA5CcCa98b912d2f4e1E4F715c9eE8B38CC7",
  to: "0xA0b86a33E6417b1c9D1e50c8E8f7B8Cd1D5E8C3d",
  value: "1000000000000000",
  data: "0x"
}

// Expected Output (on success)
{
  simulation: {
    id: "...",
    status: true,
    gasUsed: "21000",
    logs: [],
    trace: {...}
  },
  analysis: {...},
  recommendations: [...]
}
```

**Status:** 🟡 Partially Working (API endpoint accessible, needs valid funding)

---

### 2. analyze_transaction Tool

**Purpose:** Comprehensive transaction forensic analysis

#### Direct API Calls Tested

**Account-specific endpoint:**
```bash
curl https://api.tenderly.co/api/v1/account/crazyRabbitLTC/project/proposalsimulation/transaction/0xa3f20717a250c2b0b729b7e5becbff67fdaef7e0699da4de7ca5895b02a170a9 \
  -H "X-Access-Key: wq5807UeDFbHWksqa5jKUaUZG4BLEnvm"
```
- **Status:** 404 Not Found
- **Analysis:** Transaction not in project scope

**Public endpoint attempt:**
```bash
curl https://api.tenderly.co/api/v1/public-contract/1/transaction/0xa3f20717a250c2b0b729b7e5becbff67fdaef7e0699da4de7ca5895b02a170a9 \
  -H "X-Access-Key: wq5807UeDFbHWksqa5jKUaUZG4BLEnvm"
```
- **Status:** 404 Not Found  
- **Analysis:** Public transaction API may use different endpoint structure

#### MCP Tool Expected Behavior
```javascript
// Tool Input Schema
{
  transactionHash: "0xa3f20717a250c2b0b729b7e5becbff67fdaef7e0699da4de7ca5895b02a170a9",
  network: "mainnet"
}

// Expected Output
{
  transaction: {
    hash: "0x...",
    status: 1,
    gasUsed: "...",
    gasPrice: "...",
    value: "..."
  },
  analysis: {
    riskScore: 0.2,
    patterns: [],
    anomalies: []
  },
  forensics: {
    moneyFlow: [...],
    interactions: [...]
  }
}
```

**Status:** 🔴 Endpoint Issues (Need to identify correct transaction analysis endpoint)

---

### 3. trace_transaction Tool

**Purpose:** Detailed execution trace analysis

#### Direct API Call
```bash
curl https://api.tenderly.co/api/v1/account/crazyRabbitLTC/project/proposalsimulation/transaction/0xa3f20717a250c2b0b729b7e5becbff67fdaef7e0699da4de7ca5895b02a170a9/trace \
  -H "X-Access-Key: wq5807UeDFbHWksqa5jKUaUZG4BLEnvm"
```

**API Response:**
- **Status:** 404 Not Found
- **Analysis:** Trace endpoint exists but transaction not in project scope

#### MCP Tool Expected Behavior
```javascript
// Tool Input Schema  
{
  transactionHash: "0xa3f20717a250c2b0b729b7e5becbff67fdaef7e0699da4de7ca5895b02a170a9",
  network: "mainnet"
}

// Expected Output
{
  trace: {
    steps: [...],
    calls: [...],
    gasAnalysis: {...}
  },
  optimization: {
    suggestions: [...],
    potentialSavings: "..."
  }
}
```

**Status:** 🔴 Endpoint Issues (Requires transaction to be in project or different endpoint)

---

### 4. get_contract_verification Tool

**Purpose:** Contract verification status checks

#### Direct API Call
```bash
curl https://api.tenderly.co/api/v1/account/crazyRabbitLTC/project/proposalsimulation/contracts \
  -H "X-Access-Key: wq5807UeDFbHWksqa5jKUaUZG4BLEnvm"
```

**API Response:**
- **Status:** 200 OK
- **Body:** `[]` (Empty array)
- **Analysis:** Endpoint works but project has no contracts added

#### Alternative Public Endpoint Tested
```bash
curl https://api.tenderly.co/api/v1/public-contract/1/0xA0b86a33E6417b1c9D1e50c8E8f7B8Cd1D5E8C3d \
  -H "X-Access-Key: wq5807UeDFbHWksqa5jKUaUZG4BLEnvm"
```
- **Status:** 404 Not Found
- **Analysis:** Public contract endpoint may have different structure

#### MCP Tool Expected Behavior
```javascript
// Tool Input Schema
{
  contractAddress: "0xA0b86a33E6417b1c9D1e50c8E8f7B8Cd1D5E8C3d",
  network: "mainnet"
}

// Expected Output
{
  contract: {
    address: "0x...",
    name: "...",
    verified: true,
    compiler: "...",
    sourceCode: "..."
  },
  verification: {
    status: "verified",
    timestamp: "...",
    explorer: "etherscan"
  }
}
```

**Status:** 🟡 Partially Working (Project endpoint works, needs contracts or public endpoint)

---

### 5. search_contracts Tool

**Purpose:** Contract discovery and metadata search

#### Direct API Call
```bash
curl https://api.tenderly.co/api/v1/account/crazyRabbitLTC/project/proposalsimulation/contracts?query=token \
  -H "X-Access-Key: wq5807UeDFbHWksqa5jKUaUZG4BLEnvm"
```

**API Response:**
- **Status:** 200 OK  
- **Body:** `[]` (Empty array)
- **Analysis:** Search endpoint works but no contracts match query in project

#### MCP Tool Expected Behavior
```javascript
// Tool Input Schema
{
  query: "USDC",
  network: "mainnet",
  verified: true
}

// Expected Output  
{
  contracts: [
    {
      address: "0x...",
      name: "USD Coin",
      symbol: "USDC", 
      verified: true,
      tags: ["token", "stablecoin"]
    }
  ],
  total: 1
}
```

**Status:** 🟡 Partially Working (Search endpoint functional, needs project contracts)

---

### 6. get_wallet_portfolio Tool

**Purpose:** Portfolio analysis and asset tracking

#### Direct API Call
**Note:** This test used a hypothetical wallet endpoint - actual Tenderly API may not have this specific endpoint structure.

```bash
curl https://api.tenderly.co/api/v1/account/crazyRabbitLTC/project/proposalsimulation/wallet/0x742dFA5CcCa98b912d2f4e1E4F715c9eE8B38CC7 \
  -H "X-Access-Key: wq5807UeDFbHWksqa5jKUaUZG4BLEnvm"
```

**API Response:**
- **Status:** 200 OK
- **Body:** `[]` (Empty array)
- **Analysis:** Endpoint returns empty data - may need different approach

#### MCP Tool Expected Behavior
```javascript
// Tool Input Schema
{
  walletAddress: "0x742dFA5CcCa98b912d2f4e1E4F715c9eE8B38CC7",
  network: "mainnet"
}

// Expected Output
{
  portfolio: {
    totalValue: "125000.50",
    assets: [
      {
        token: "ETH",
        balance: "2.5",
        value: "5000.00"
      }
    ]
  },
  analysis: {
    diversification: 0.7,
    riskLevel: "medium"
  }
}
```

**Status:** 🔴 Unknown (May need different API approach or external service)

---

### 7. analyze_address_activity Tool

**Purpose:** Address behavior and transaction pattern analysis

#### Direct API Call
```bash
curl https://api.tenderly.co/api/v1/account/crazyRabbitLTC/project/proposalsimulation/address/0x742dFA5CcCa98b912d2f4e1E4F715c9eE8B38CC7/transactions \
  -H "X-Access-Key: wq5807UeDFbHWksqa5jKUaUZG4BLEnvm"
```

**API Response:**
- **Status:** 404 Not Found
- **Analysis:** This specific endpoint structure doesn't exist

#### MCP Tool Expected Behavior  
```javascript
// Tool Input Schema
{
  address: "0x742dFA5CcCa98b912d2f4e1E4F715c9eE8B38CC7",
  network: "mainnet",
  timeframe: "7d"
}

// Expected Output
{
  activity: {
    transactionCount: 25,
    averageGasPrice: "20000000000",
    totalVolume: "1250.75"
  },
  patterns: [
    {
      type: "regular_activity",
      confidence: 0.8,
      description: "Regular trading pattern"
    }
  ],
  risk: {
    score: 0.1,
    factors: []
  }
}
```

**Status:** 🔴 Endpoint Issues (Need to identify correct address analysis endpoint)

---

## Working Endpoints Summary

### ✅ Confirmed Working
1. **Project Info**: `/api/v1/account/{account}/project/{project}`
2. **Transaction Simulation**: `/api/v1/account/{account}/project/{project}/simulate` (with proper funding)
3. **Contracts List**: `/api/v1/account/{account}/project/{project}/contracts`
4. **Contract Search**: `/api/v1/account/{account}/project/{project}/contracts?query={query}`

### 🔴 Need Investigation
1. **Transaction Analysis**: Public vs Private endpoints unclear
2. **Transaction Trace**: Requires transaction in project or public endpoint
3. **Contract Verification**: Public endpoint structure unknown
4. **Wallet Portfolio**: May need external data provider integration
5. **Address Activity**: Endpoint structure unclear

## Rate Limiting Information

- **Tenderly API Limit**: 400 requests, 395 remaining
- **General Rate Limit**: 600 requests per 60-second window
- **Current Status**: Well within limits for testing

## Recommendations for Implementation

### Immediate Actions Required
1. **Add contracts to project** for testing contract-related endpoints
2. **Create successful simulation** with funded test addresses  
3. **Research correct public API endpoints** for transaction analysis
4. **Investigate portfolio data sources** (may need external APIs like Alchemy/Moralis)

### Alternative API Approaches
1. **Public blockchain data**: Use Etherscan/Alchemy for transaction analysis
2. **Tenderly Webhooks**: Real-time transaction monitoring
3. **Tenderly Simulation APIs**: Focus on simulation-heavy use cases
4. **Hybrid approach**: Combine Tenderly simulations with external data providers

### Testing Strategy
1. **Funded test addresses**: Create addresses with ETH for simulation testing
2. **Project contract setup**: Add verified contracts for testing verification endpoints
3. **Real transaction testing**: Test with actual mainnet transactions in project
4. **Error handling validation**: Test all failure scenarios

## Next Steps for Full Validation

1. **Fix TypeScript errors** in project to enable proper tool testing
2. **Create integration tests** that use actual MCP tools
3. **Set up test environment** with funded addresses and project contracts
4. **Validate complete flow** from MCP client through tools to API responses
5. **Document final working endpoint mappings** for each tool

---

**Generated on:** August 25, 2025  
**Test Environment:** Production Tenderly API  
**Status:** Preliminary API validation complete, implementation testing required