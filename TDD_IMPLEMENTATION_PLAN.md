# TDD Implementation Plan: Fix MCP Tools Integration Tests

## Current State Analysis

### ✅ What We Discovered from Testing
- **1 out of 7 expected tools implemented**: Only `simulate_transaction` exists
- **12 additional tools available**: Many useful tools already implemented but with different names
- **Input validation working**: Zod schemas are properly validating inputs
- **Real API responses**: Our mock data from actual API testing works perfectly

### 🎯 Success Criteria (SPECIFIC & MEASURABLE)

**Objective**: Make all 47 integration tests pass with real functionality

**Success Definition**:
1. **All 47 tests pass** (0 failures, 0 skips)
2. **No fake implementations** - All tools must have real API calls or proper error handling
3. **No fake mocks** - Only use actual API responses from `api-test-results-corrected.json`
4. **Real validation** - All input/output validation must work with actual data formats
5. **Full coverage** - Each of the 7 expected tools must be fully functional

### 🔍 Root Cause Analysis

#### Issue 1: Tool Name Mismatches
**Expected Tools → Actual Tools Mapping:**
- `analyze_transaction` → `analyze_trace` (exists, different name)
- `trace_transaction` → `debug_transaction` (exists, different name)  
- `get_contract_verification` → **Missing** (needs implementation)
- `search_contracts` → **Missing** (needs implementation)
- `get_wallet_portfolio` → **Missing** (needs implementation)
- `analyze_address_activity` → **Missing** (needs implementation)

#### Issue 2: Missing Real Tool Implementations
4 tools need to be created with real API integration:
- Contract verification using Tenderly/Etherscan APIs
- Contract search using Tenderly project APIs
- Wallet portfolio using external APIs (Alchemy/Moralis)
- Address activity analysis using blockchain APIs

#### Issue 3: Test Data Issues
- Invalid Ethereum addresses in test cases
- Wrong parameter names and formats
- Missing environment configuration

## 🚀 Implementation Strategy

### Phase 1: Map Existing Tools (GREEN - Quick Wins)
**Goal**: Fix 2 failing tools immediately by mapping existing functionality

**Tasks:**
1. Create tool name aliases/mappings in MCP server
2. Map `analyze_transaction` → `analyze_trace` 
3. Map `trace_transaction` → `debug_transaction`
4. Update tool registration to include expected names

**Expected Result**: 2/7 tools working (simulate_transaction + 2 mapped)

### Phase 2: Implement Missing Tools (RED → GREEN)
**Goal**: Build 4 missing tools with real API integration

**Tasks for each missing tool:**
1. **Write failing test** (RED) - Test expects real functionality
2. **Implement minimal version** (GREEN) - Real API calls, basic error handling
3. **Refactor** - Clean code, comprehensive error handling

#### Tool 1: `get_contract_verification`
**Real Implementation Requirements:**
- Call Tenderly contracts API: `/api/v1/account/{account}/project/{project}/contracts`
- Call Etherscan API as fallback: `https://api.etherscan.io/api?module=contract&action=getsourcecode`
- Return real verification status, source code, compiler info
- Handle API errors with real error messages

#### Tool 2: `search_contracts`
**Real Implementation Requirements:**
- Call Tenderly search API with query parameters
- Return real contract matches with names, addresses, verification status
- Handle empty results gracefully
- Support network filtering

#### Tool 3: `get_wallet_portfolio`
**Real Implementation Requirements:**
- Use Alchemy/Moralis API for real portfolio data
- Return actual token balances, USD values, transaction counts
- Handle rate limits and API failures
- Support multiple networks

#### Tool 4: `analyze_address_activity`
**Real Implementation Requirements:**
- Use blockchain APIs to get real transaction history
- Analyze patterns: transaction frequency, gas usage, contract interactions
- Return real risk scores based on actual activity
- Handle large address datasets efficiently

### Phase 3: Fix Test Data & Validation (GREEN → REFACTOR)
**Goal**: Ensure all tests use realistic data

**Tasks:**
1. Fix invalid Ethereum addresses in tests
2. Use real addresses from our API testing
3. Ensure all parameter formats match API requirements
4. Add environment variable configuration for external APIs

## 📋 Detailed Implementation Tasks

### Task 1: Tool Name Mapping (IMMEDIATE - 30 minutes)
```typescript
// In src/mcp/tools.ts - Add tool aliases
export function registerTools(server: MCPServer): void {
  // Existing tools
  registerSimulationTools(server);
  registerAnalysisTools(server);
  
  // Add aliases for expected names
  server.registerToolAlias('analyze_transaction', 'analyze_trace');
  server.registerToolAlias('trace_transaction', 'debug_transaction');
}
```

### Task 2: Contract Verification Tool (TDD - 2 hours)
**RED Phase:**
```typescript
// Should fail initially
it('should get contract verification status', async () => {
  const result = await server.executeTool('get_contract_verification', {
    contractAddress: '0xA0b86a33E6417b1c9D1e50c8E8f7B8Cd1D5E8C3d',
    network: 'mainnet'
  });
  
  expect(result.success).toBe(true);
  expect(result.data.verified).toBeDefined();
  expect(result.data.sourceCode).toBeDefined();
});
```

**GREEN Phase:**
```typescript
// Implement with real API calls
async function getContractVerification(params: ContractVerificationRequest) {
  // Try Tenderly first
  const tenderlyResult = await tenderlyClient.getContractInfo(params.contractAddress);
  
  // Fallback to Etherscan
  if (!tenderlyResult) {
    const etherscanResult = await etherscanClient.getSourceCode(params.contractAddress);
    return transformEtherscanResponse(etherscanResult);
  }
  
  return transformTenderlyResponse(tenderlyResult);
}
```

### Task 3: Search Contracts Tool (TDD - 1.5 hours)
**Implementation Requirements:**
- Real Tenderly API integration
- Query parameter encoding
- Result pagination
- Error handling for API failures

### Task 4: Portfolio & Activity Tools (TDD - 3 hours each)
**Implementation Requirements:**
- External API integration (Alchemy/Moralis)
- Real-time data fetching
- Rate limiting handling
- Data caching for performance

### Task 5: Test Data Fixes (REFACTOR - 1 hour)
**Fix all invalid test data:**
```typescript
// Replace invalid addresses
const VALID_TEST_ADDRESS = '0x742dFA5CcCa98b912d2f4e1E4F715c9eE8B38CC7'; // From our API testing
const VALID_TX_HASH = '0xa3f20717a250c2b0b729b7e5becbff67fdaef7e0699da4de7ca5895b02a170a9'; // From our API testing

// Use real parameter formats that match API requirements
const validParams = {
  network: 'mainnet', // Not 'ethereum'
  from: VALID_TEST_ADDRESS,
  to: VALID_TEST_ADDRESS,
  value: '1000000000000000', // String, not BigInt
  data: '0x' // Proper hex format
};
```

## 🏗️ Implementation Order & Timeline

### Immediate (Day 1)
1. **Tool name mapping** - 30 minutes
2. **Fix test data** - 1 hour  
3. **Run tests** - Should see 3/7 tools working

### Day 1 Continued  
4. **Contract verification tool** - 2 hours TDD
5. **Contract search tool** - 1.5 hours TDD
6. **Run tests** - Should see 5/7 tools working

### Day 2
7. **Wallet portfolio tool** - 3 hours TDD (external API integration)
8. **Address activity tool** - 3 hours TDD (blockchain data analysis)
9. **Final testing & refinement** - 1 hour
10. **All 47 tests passing** ✅

## 🎯 Quality Assurance Criteria

### Code Quality Requirements
1. **No shortcuts**: Each tool must have real API integration
2. **Error handling**: All API failures must be handled gracefully
3. **Input validation**: All parameters validated with Zod schemas
4. **Response transformation**: API responses transformed to consistent formats
5. **Documentation**: Each tool documented with examples

### Testing Requirements  
1. **Real data only**: All mocks use actual API responses from our testing
2. **Edge cases covered**: Error scenarios, rate limits, network issues
3. **Integration validation**: Tools work within MCP framework
4. **Performance testing**: No significant slowdowns from API calls

### Success Validation
- Run `npm test tests/integration/mcp-tools-integration.test.ts`
- **Expected output**: `✅ 47 passed`
- **No failures, no skips, no fake implementations**

## 📝 Notes for TDD Implementer

### Key Files to Work With
- `src/mcp/tools.ts` - Tool registration and aliases
- `src/mcp/server.ts` - Server tool execution
- `tests/integration/mcp-tools-integration.test.ts` - Test suite
- `api-test-results-corrected.json` - Real API responses for mocking

### API Keys Needed
- Tenderly API key (already have)
- Etherscan API key (for contract verification fallback)
- Alchemy/Moralis API key (for portfolio/activity tools)

### Implementation Philosophy
- **Real over fake**: Always prefer real API calls over stubs
- **Fail fast**: Let tests fail initially to prove they test real functionality  
- **Incremental**: Build one tool at a time, verify it works, move to next
- **User-focused**: Each tool should provide real value to blockchain developers

This plan ensures we deliver real, working MCP tools that pass comprehensive tests with actual API integration - no fake implementations, no fake tests, no fake mocks.