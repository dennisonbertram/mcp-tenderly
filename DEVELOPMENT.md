# Fix trace_transaction Tool - Development Document

## Task Description
Fix the `trace_transaction` tool that's returning 404 errors when called. Need to investigate the correct API endpoint and implement a working solution.

## Success Criteria
Must achieve ONE of the following:
1. **Working API Integration**: `trace_transaction` returns real trace data from Tenderly API
2. **Working Tool Mapping**: `trace_transaction` successfully maps to existing working tool
3. **Clear Limitation Documentation**: If no endpoint exists, clear error with helpful alternatives

## Implementation Plan

### Phase 1: Investigation (RED)
- [ ] Analyze existing tool implementations
- [ ] Test all possible API endpoints
- [ ] Compare with working tools (analyze_trace, debug_transaction)
- [ ] Research Tenderly documentation

### Phase 2: Implementation (GREEN)
- [ ] Write failing tests for expected behavior
- [ ] Implement solution based on investigation findings
- [ ] Ensure tests pass

### Phase 3: Optimization (REFACTOR)
- [ ] Add proper error handling
- [ ] Ensure consistent response format
- [ ] Update documentation

## Progress Log

### Investigation Phase - COMPLETED

#### Step 1: Analyze Existing Implementation - COMPLETED
- ✅ Found that trace_transaction tool didn't exist in the codebase
- ✅ Discovered TraceAnalyzer was calling non-existent method `getTransactionTrace`
- ✅ Found existing `traceTransaction` method was using wrong endpoint

#### Step 2: API Endpoint Discovery - COMPLETED
- ✅ Created comprehensive endpoint investigation script
- ✅ Tested 18 different endpoint patterns
- ✅ Found working endpoint: `/api/v1/public-contract/1/tx/{hash}`
- ✅ Confirmed endpoint returns `call_trace` array with trace data

#### Step 3: Compare with Working Tools - COMPLETED
- ✅ Examined analyze_trace implementation
- ✅ Found it depends on client.getTransactionTrace which didn't exist
- ✅ Confirmed public API is the correct approach

## Test Transaction Details
- Hash: `0x5cda7774d39b38f1e9545b8d737287a0231838a653986029d8fd53ba21ef6f27`
- Account: `crazyRabbitLTC`
- Project: `proposalsimulation`

## Findings - COMPLETED

### API Endpoint Discovery
1. **Project-specific endpoints don't work**: All `/api/v1/account/{account}/project/{project}/transactions/{hash}/trace` variants return 404
2. **Public API works**: `/api/v1/public-contract/{networkId}/tx/{hash}` returns transaction data with `call_trace`
3. **Response format**: Public API returns `call_trace` array, not `trace` object
4. **Network ID mapping needed**: Must convert network names (mainnet) to IDs (1)

## Implementation Details - COMPLETED

### Solution Implemented
1. **Added `getTransactionTrace` method to TenderlyClient**:
   - Uses public API endpoint `/api/v1/public-contract/{networkId}/tx/{hash}`
   - Converts network names to IDs (mainnet→1, polygon→137, etc.)
   - Transforms `call_trace` array to TransactionTrace format
   - Handles gas analysis and call tree structure

2. **Updated existing `traceTransaction` method**:
   - Made it an alias to `getTransactionTrace` for backward compatibility
   - Marked as deprecated to encourage use of new method

3. **Added `trace_transaction` MCP tool**:
   - Registered in tools.ts after analyze_trace
   - Transforms BigInt values to strings for JSON serialization
   - Provides comprehensive trace data including call tree and gas analysis

4. **Test Coverage**:
   - ✅ Unit test for TenderlyClient.getTransactionTrace
   - ✅ Integration test for trace_transaction MCP tool
   - ✅ Error handling for non-existent transactions
   - ✅ All new tests passing

### Key Changes
- `src/tenderly/client.ts`: Added getTransactionTrace method, network ID mapping
- `src/mcp/tools.ts`: Added trace_transaction tool registration
- `tests/integration/trace-transaction.test.ts`: Tests for client method
- `tests/integration/trace-transaction-tool.test.ts`: Tests for MCP tool

## Review Feedback
(To be documented after reviews)