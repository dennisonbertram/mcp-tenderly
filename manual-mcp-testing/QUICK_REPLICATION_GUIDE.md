# Quick MCP Tenderly Testing - Replication Guide

## What This Is
MCP (Model Context Protocol) Tenderly server provides 19 blockchain forensic analysis tools via JSON-RPC over stdio. This guide enables systematic testing in any fresh context.

## Environment Setup
```bash
cd /Users/dennisonbertram/Develop/ModelContextProtocol/mcp-tenderly
export TENDERLY_API_KEY="wq5807UeDFbHWksqa5jKUaUZG4BLEnvm"
export TENDERLY_ACCOUNT_SLUG="crazyRabbitLTC"
export TENDERLY_PROJECT_SLUG="proposalsimulation"
```

## Test Data
- **Transaction Hash**: `0x5cda7774d39b38f1e9545b8d737287a0231838a653986029d8fd53ba21ef6f27`
- **Test Contract**: `0xA0b86a33E6417b1c9D1e50c8E8f7B8Cd1D5E8C3d`
- **Test Wallet**: `0x742dFA5CcCa98b912d2f4e1E4F715c9eE8B38CC7`
- **Network**: `mainnet`

## 3-Step Validation Process

### 1. Server Initialization (15-20 seconds)
```bash
echo '{"jsonrpc": "2.0", "id": 1, "method": "initialize", "params": {"protocolVersion": "2024-11-05", "capabilities": {}, "clientInfo": {"name": "test-client", "version": "1.0.0"}}}' | TENDERLY_API_KEY="wq5807UeDFbHWksqa5jKUaUZG4BLEnvm" TENDERLY_ACCOUNT_SLUG="crazyRabbitLTC" TENDERLY_PROJECT_SLUG="proposalsimulation" npm run dev
```
**Expect**: JSON-RPC initialize response with server info

### 2. Tools Discovery (confirm all 19 tools)
```bash
echo '{"jsonrpc": "2.0", "id": 2, "method": "tools/list", "params": {}}' | TENDERLY_API_KEY="wq5807UeDFbHWksqa5jKUaUZG4BLEnvm" TENDERLY_ACCOUNT_SLUG="crazyRabbitLTC" TENDERLY_PROJECT_SLUG="proposalsimulation" npm run dev
```
**Expect**: Array with 19 tools including trace_transaction, simulate_transaction, analyze_trace

### 3. Critical Tool Test (trace_transaction)
```bash
echo '{"jsonrpc": "2.0", "id": 3, "method": "tools/call", "params": {"name": "trace_transaction", "arguments": {"hash": "0x5cda7774d39b38f1e9545b8d737287a0231838a653986029d8fd53ba21ef6f27", "network": "mainnet"}}}' | TENDERLY_API_KEY="wq5807UeDFbHWksqa5jKUaUZG4BLEnvm" TENDERLY_ACCOUNT_SLUG="crazyRabbitLTC" TENDERLY_PROJECT_SLUG="proposalsimulation" npm run dev
```
**Expect**: Transaction trace with callTree array showing USDC transfer details

## API Comparison (Optional)
Compare MCP response with raw API:
```bash
curl -X GET "https://api.tenderly.co/api/v1/public-contract/1/tx/0x5cda7774d39b38f1e9545b8d737287a0231838a653986029d8fd53ba21ef6f27"
```

## Success Indicators
- ✅ Server logs: `MCP Tenderly server v1.0.0 started successfully`
- ✅ HTTP requests: `[HTTP] GET /api/v1/public-contract/1/tx/... - 200`
- ✅ 19 tools in tools/list response
- ✅ Real transaction data in trace_transaction response
- ✅ Proper BigInt serialization (all numbers as strings)

## Troubleshooting
- **Timeout errors**: Commands need 30+ seconds for server initialization
- **MCP_ERROR**: Check environment variables are set
- **Empty response**: Server may not be fully initialized, retry with longer timeout

## All 19 Tools List
1. simulate_transaction, 2. simulate_batch, 3. replay_transaction, 4. analyze_trace, 5. debug_transaction, 6. find_errors, 7. get_wallet_transactions, 8. get_transaction_details, 9. get_address_info, 10. generate_report, 11. export_report, 12. cache_clear, 13. cache_optimize, 14. get_contract_verification, 15. search_contracts, 16. get_wallet_portfolio, 17. analyze_address_activity, 18. analyze_transaction, 19. trace_transaction

## Entry Points
- **Main**: `src/index.ts` (stdio mode)
- **CLI**: `src/cli/index.ts`  
- **Dev command**: `npm run dev` (uses tsx src/index.ts)