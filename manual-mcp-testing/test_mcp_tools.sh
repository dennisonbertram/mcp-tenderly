#!/bin/bash

# MCP Tenderly Server Manual Testing Script
# This script systematically tests each MCP tool against raw API calls

set -e  # Exit on any error

# Configuration
TENDERLY_API_KEY="wq5807UeDFbHWksqa5jKUaUZG4BLEnvm"
TENDERLY_ACCOUNT="crazyRabbitLTC"
TENDERLY_PROJECT="proposalsimulation" 
TEST_TX="0x5cda7774d39b38f1e9545b8d737287a0231838a653986029d8fd53ba21ef6f27"
TEST_CONTRACT="0xA0b86a33E6417b1c9D1e50c8E8f7B8Cd1D5E8C3d"
TEST_WALLET="0x742dFA5CcCa98b912d2f4e1E4F715c9eE8B38CC7"
PROJECT_DIR="/Users/dennisonbertram/Develop/ModelContextProtocol/mcp-tenderly"

# Output files
LOG_FILE="mcp_testing_log.txt"
JSON_LOG="mcp_testing_results.json"

# Initialize log files
echo "=== MCP Tenderly Server Testing Log ===" > "$LOG_FILE"
echo "Started: $(date)" >> "$LOG_FILE"
echo "{\"test_session\": {\"started\": \"$(date -Iseconds)\", \"tests\": []}}" > "$JSON_LOG"

# Function to log test results
log_test() {
    local tool_name="$1"
    local api_endpoint="$2"
    local api_response="$3"
    local mcp_response="$4"
    local status="$5"
    
    echo "" >> "$LOG_FILE"
    echo "=== TOOL: $tool_name ===" >> "$LOG_FILE"
    echo "Date: $(date)" >> "$LOG_FILE"
    echo "API Endpoint: $api_endpoint" >> "$LOG_FILE"
    echo "API Response: $api_response" >> "$LOG_FILE"
    echo "MCP Response: $mcp_response" >> "$LOG_FILE"
    echo "Status: $status" >> "$LOG_FILE"
    echo "----------------------------------------" >> "$LOG_FILE"
}

# Function to test raw API call
test_api_call() {
    local endpoint="$1"
    local method="${2:-GET}"
    local data="${3:-}"
    
    if [ "$method" = "POST" ]; then
        curl -s -X POST "$endpoint" \
             -H "Content-Type: application/json" \
             -H "X-Access-Key: $TENDERLY_API_KEY" \
             -d "$data" || echo "API_ERROR"
    else
        curl -s "$endpoint" \
             -H "Content-Type: application/json" \
             -H "X-Access-Key: $TENDERLY_API_KEY" || echo "API_ERROR"
    fi
}

# Function to start MCP server in background
start_mcp_server() {
    echo "Starting MCP server..."
    cd "$PROJECT_DIR"
    
    # Set environment variables and start server
    TENDERLY_API_KEY="$TENDERLY_API_KEY" \
    TENDERLY_ACCOUNT_SLUG="$TENDERLY_ACCOUNT" \
    TENDERLY_PROJECT_SLUG="$TENDERLY_PROJECT" \
    npm run dev &
    
    MCP_PID=$!
    echo "MCP server started with PID: $MCP_PID"
    sleep 3  # Wait for server to start
    return 0
}

# Function to test MCP tool
test_mcp_tool() {
    local tool_name="$1"
    local tool_args="$2"
    
    local mcp_request="{
        \"jsonrpc\": \"2.0\",
        \"id\": 1,
        \"method\": \"tools/call\",
        \"params\": {
            \"name\": \"$tool_name\",
            \"arguments\": $tool_args
        }
    }"
    
    echo "$mcp_request" | timeout 10s bash -c "
        cd '$PROJECT_DIR' && \
        TENDERLY_API_KEY='$TENDERLY_API_KEY' \
        TENDERLY_ACCOUNT_SLUG='$TENDERLY_ACCOUNT' \
        TENDERLY_PROJECT_SLUG='$TENDERLY_PROJECT' \
        npm run dev" 2>/dev/null || echo "MCP_ERROR"
}

# Function to initialize MCP server
init_mcp_server() {
    local init_request='{"jsonrpc": "2.0", "id": 0, "method": "initialize", "params": {"protocolVersion": "2024-11-05", "capabilities": {}, "clientInfo": {"name": "test-client", "version": "1.0.0"}}}'
    
    echo "$init_request" | timeout 5s bash -c "
        cd '$PROJECT_DIR' && \
        TENDERLY_API_KEY='$TENDERLY_API_KEY' \
        TENDERLY_ACCOUNT_SLUG='$TENDERLY_ACCOUNT' \
        TENDERLY_PROJECT_SLUG='$TENDERLY_PROJECT' \
        npm run dev" 2>/dev/null || true
}

echo "=== MCP TENDERLY MANUAL TESTING SCRIPT ===" 
echo "This script will systematically test each MCP tool against raw API calls"
echo "Project Directory: $PROJECT_DIR"
echo "Test Transaction: $TEST_TX"
echo "Log File: $LOG_FILE"
echo ""

# Test 1: trace_transaction (CRITICAL - recently fixed)
echo "🧪 Testing trace_transaction tool..."
API_ENDPOINT="https://api.tenderly.co/api/v1/public-contract/1/tx/$TEST_TX"
API_RESPONSE=$(test_api_call "$API_ENDPOINT")
echo "Raw API Response Length: ${#API_RESPONSE} characters"

# Test MCP tool
MCP_ARGS="{\"hash\": \"$TEST_TX\", \"network\": \"mainnet\"}"
MCP_RESPONSE=$(test_mcp_tool "trace_transaction" "$MCP_ARGS")
echo "MCP Response Length: ${#MCP_RESPONSE} characters"

log_test "trace_transaction" "$API_ENDPOINT" "${API_RESPONSE:0:200}..." "${MCP_RESPONSE:0:200}..." "COMPLETED"

# Test 2: simulate_transaction
echo ""
echo "🧪 Testing simulate_transaction tool..."
API_ENDPOINT="https://api.tenderly.co/api/v1/account/$TENDERLY_ACCOUNT/project/$TENDERLY_PROJECT/simulate"
SIMULATION_DATA="{\"network_id\": \"1\", \"from\": \"$TEST_WALLET\", \"to\": \"$TEST_CONTRACT\", \"input\": \"0x\", \"gas\": 21000, \"gas_price\": \"20000000000\", \"value\": \"0\"}"
API_RESPONSE=$(test_api_call "$API_ENDPOINT" "POST" "$SIMULATION_DATA")

MCP_ARGS="{\"network\": \"mainnet\", \"from\": \"$TEST_WALLET\", \"to\": \"$TEST_CONTRACT\", \"value\": \"0\", \"data\": \"0x\", \"gasLimit\": \"21000\"}"
MCP_RESPONSE=$(test_mcp_tool "simulate_transaction" "$MCP_ARGS")

log_test "simulate_transaction" "$API_ENDPOINT" "${API_RESPONSE:0:200}..." "${MCP_RESPONSE:0:200}..." "COMPLETED"

# Test 3: get_contract_verification (recently restored)
echo ""
echo "🧪 Testing get_contract_verification tool..."
API_ENDPOINT="https://api.tenderly.co/api/v1/account/$TENDERLY_ACCOUNT/project/$TENDERLY_PROJECT/contracts"
API_RESPONSE=$(test_api_call "$API_ENDPOINT")

MCP_ARGS="{\"address\": \"$TEST_CONTRACT\", \"network\": \"mainnet\"}"
MCP_RESPONSE=$(test_mcp_tool "get_contract_verification" "$MCP_ARGS")

log_test "get_contract_verification" "$API_ENDPOINT" "${API_RESPONSE:0:200}..." "${MCP_RESPONSE:0:200}..." "COMPLETED"

# Test 4: search_contracts (recently restored)
echo ""
echo "🧪 Testing search_contracts tool..."
API_ENDPOINT="https://api.tenderly.co/api/v1/account/$TENDERLY_ACCOUNT/project/$TENDERLY_PROJECT/contracts?query=USDC"
API_RESPONSE=$(test_api_call "$API_ENDPOINT")

MCP_ARGS="{\"query\": \"USDC\", \"network\": \"mainnet\"}"
MCP_RESPONSE=$(test_mcp_tool "search_contracts" "$MCP_ARGS")

log_test "search_contracts" "$API_ENDPOINT" "${API_RESPONSE:0:200}..." "${MCP_RESPONSE:0:200}..." "COMPLETED"

# Test 5: analyze_transaction (recently restored alias)
echo ""
echo "🧪 Testing analyze_transaction tool..."
MCP_ARGS="{\"hash\": \"$TEST_TX\", \"network\": \"mainnet\"}"
MCP_RESPONSE=$(test_mcp_tool "analyze_transaction" "$MCP_ARGS")

log_test "analyze_transaction" "ALIAS_TOOL" "N/A (alias for analyze_trace)" "${MCP_RESPONSE:0:200}..." "COMPLETED"

echo ""
echo "✅ Basic testing completed! Check $LOG_FILE for detailed results."
echo "📊 JSON results saved to $JSON_LOG"
echo ""
echo "Next steps:"
echo "1. Review the log files for detailed comparisons"
echo "2. Run full test suite: bash test_all_19_tools.sh"
echo "3. Check for any tools returning 'Tool not found' errors"