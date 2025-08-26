# MCP Tenderly Server Manual Testing Guide

## Background Context

**What is MCP (Model Context Protocol)?**
MCP is a protocol that enables AI assistants to securely connect to external resources and tools. It uses JSON-RPC over stdio (standard input/output) for communication.

**What is the MCP Tenderly Server?**
This is an MCP server that provides blockchain forensic analysis tools through the Tenderly platform. It exposes 19 different tools for:
- Transaction simulation and analysis
- Blockchain forensics
- Contract verification
- Wallet analysis
- Gas optimization
- Security analysis
- Report generation

**Server Architecture:**
- Entry Point: `src/index.ts` (stdio mode) or `src/cli/index.ts` (CLI mode)
- Tools: 19 MCP tools defined in `src/mcp/tools.ts`
- Transport: stdio (JSON-RPC over stdin/stdout)
- Authentication: Tenderly API key required

## Manual Testing Methodology

### Phase 1: Server Startup and Tool Discovery

1. **Start the MCP server in stdio mode:**
   ```bash
   cd /Users/dennisonbertram/Develop/ModelContextProtocol/mcp-tenderly
   TENDERLY_API_KEY="wq5807UeDFbHWksqa5jKUaUZG4BLEnvm" \
   TENDERLY_ACCOUNT_SLUG="crazyRabbitLTC" \
   TENDERLY_PROJECT_SLUG="proposalsimulation" \
   npm run dev
   ```

2. **Test MCP protocol initialization:**
   ```bash
   # In separate terminal, pipe JSON-RPC messages to the server
   echo '{"jsonrpc": "2.0", "id": 1, "method": "initialize", "params": {"protocolVersion": "2024-11-05", "capabilities": {}, "clientInfo": {"name": "test-client", "version": "1.0.0"}}}' | npm run dev
   ```

3. **List all available tools:**
   ```bash
   echo '{"jsonrpc": "2.0", "id": 2, "method": "tools/list", "params": {}}' | npm run dev
   ```

### Phase 2: Tool-by-Tool Testing Process

For each of the 19 tools, follow this systematic process:

#### Step 1: Raw API Call (Understanding the baseline)
```bash
# Example for trace_transaction tool
curl -X GET \
  "https://api.tenderly.co/api/v1/public-contract/1/tx/0x5cda7774d39b38f1e9545b8d737287a0231838a653986029d8fd53ba21ef6f27" \
  -H "Content-Type: application/json"
```

#### Step 2: MCP Tool Call
```bash
# Create JSON-RPC request for the tool
echo '{
  "jsonrpc": "2.0", 
  "id": 3, 
  "method": "tools/call", 
  "params": {
    "name": "trace_transaction",
    "arguments": {
      "hash": "0x5cda7774d39b38f1e9545b8d737287a0231838a653986029d8fd53ba21ef6f27",
      "network": "mainnet"
    }
  }
}' | npm run dev
```

#### Step 3: Compare and Log Results
Document:
- Raw API response structure and data
- MCP tool response structure and data  
- Any transformations or mappings applied
- Success/failure status comparison
- Performance differences

## Test Data

**Test Transaction Hash:** `0x5cda7774d39b38f1e9545b8d737287a0231838a653986029d8fd53ba21ef6f27`
**Test Contract:** `0xA0b86a33E6417b1c9D1e50c8E8f7B8Cd1D5E8C3d`
**Test Wallet:** `0x742dFA5CcCa98b912d2f4e1E4F715c9eE8B38CC7`
**Network:** `mainnet` (ID: 1)

## Tools to Test (19 Total)

### Core Analysis Tools
1. `simulate_transaction` - Transaction simulation
2. `simulate_batch` - Batch simulations  
3. `replay_transaction` - Transaction replay
4. `analyze_trace` - Trace analysis
5. `trace_transaction` - Raw trace data (FIXED - now working)
6. `debug_transaction` - Comprehensive debugging
7. `find_errors` - Error detection

### Data Retrieval Tools
8. `get_wallet_transactions` - Transaction history
9. `get_transaction_details` - Detailed transaction info
10. `get_address_info` - Address information

### Contract Tools (RESTORED)
11. `get_contract_verification` - Contract verification status
12. `search_contracts` - Contract search in project

### Wallet Tools (RESTORED)
13. `get_wallet_portfolio` - Portfolio analysis (external API message)

### Reporting Tools
14. `generate_report` - Forensic reports
15. `export_report` - Export in multiple formats

### Cache Management
16. `cache_clear` - Clear cache
17. `cache_optimize` - Cache optimization

### Tool Aliases (RESTORED)
18. `analyze_transaction` - Alias for analyze_trace
19. `analyze_address_activity` - Address activity patterns (external API message)

## Expected API Endpoints

### Working Endpoints (Verified)
- `GET /api/v1/public-contract/1/tx/{hash}` - Transaction trace (PUBLIC)
- `POST /api/v1/account/{account}/project/{project}/simulate` - Simulation
- `GET /api/v1/account/{account}/project/{project}/contracts` - Project contracts
- `GET /api/v1/account/{account}/project/{project}/contracts?query={query}` - Contract search

### Network Mapping
- mainnet/ethereum → 1
- polygon → 137  
- goerli → 5
- sepolia → 11155111
- arbitrum → 42161
- optimism → 10
- base → 8453

## Common Issues and Troubleshooting

1. **"Tool not found"** - Verify tool name matches exactly
2. **"Invalid parameters"** - Check input validation with Zod schemas  
3. **"Insufficient funds"** - Use funded addresses for simulations
4. **"Transaction not found"** - Try public API endpoints
5. **"Rate limit exceeded"** - Wait or reduce request frequency

## Success Criteria

- All 19 tools respond without "Tool not found" errors
- Raw API calls and MCP tool calls return equivalent data
- Error handling works properly for invalid inputs
- Real API integration confirmed (no fake mock responses)
- Proper data transformation and serialization (especially BigInt)

## Test Log Template

```
=== TOOL: {tool_name} ===
Date: {timestamp}
Test Transaction: 0x5cda7774d39b38f1e9545b8d737287a0231838a653986029d8fd53ba21ef6f27

RAW API CALL:
Endpoint: {api_endpoint}
Method: {http_method}
Response Status: {status_code}
Response Data: {api_response}

MCP TOOL CALL:
Request: {mcp_request_json}
Response: {mcp_response_json}

COMPARISON:
✅/❌ Status Match: {comparison}
✅/❌ Data Match: {comparison} 
✅/❌ Structure Match: {comparison}
Notes: {observations}
```