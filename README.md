# MCP Tenderly - Blockchain Forensic Analysis Server

A Model Context Protocol (MCP) server that provides AI assistants with blockchain forensic analysis capabilities through Tenderly's platform.

## Quick Start

### Prerequisites
- Node.js 18+
- [Tenderly API key](https://docs.tenderly.co/tenderly-api/authentication)

### Installation
```bash
git clone <repository-url>
cd mcp-tenderly
npm install
npm run build
```

### Configuration
Create a `.env` file:
```bash
TENDERLY_API_KEY=your_api_key_here
TENDERLY_ACCOUNT_SLUG=your_account_slug  
TENDERLY_PROJECT_SLUG=your_project_slug
```

## Using with Claude Code

### Install the MCP Server
```bash
claude mcp add mcp-tenderly --local stdio node dist/index.js
```

### Set Environment Variables
```bash
claude mcp env mcp-tenderly TENDERLY_API_KEY=your_api_key_here
claude mcp env mcp-tenderly TENDERLY_ACCOUNT_SLUG=your_account_slug
claude mcp env mcp-tenderly TENDERLY_PROJECT_SLUG=your_project_slug
```

### Verify Installation
```bash
claude mcp list
```

## Using with Claude Desktop

Add to your Claude Desktop MCP configuration file (`claude_desktop_config.json`):

```json
{
  "mcpServers": {
    "mcp-tenderly": {
      "command": "node",
      "args": ["/path/to/mcp-tenderly/dist/index.js"],
      "env": {
        "TENDERLY_API_KEY": "your_api_key_here",
        "TENDERLY_ACCOUNT_SLUG": "your_account_slug",
        "TENDERLY_PROJECT_SLUG": "your_project_slug"
      }
    }
  }
}
```

## Available Tools

### Transaction Analysis
- `trace_transaction` - Get detailed transaction execution trace
- `analyze_trace` - Analyze transaction trace for insights
- `debug_transaction` - Step-by-step debugging with memory/storage
- `find_errors` - Detect and explain transaction errors

### Simulation & Replay
- `simulate_transaction` - Test transaction before execution
- `simulate_batch` - Batch transaction simulation
- `replay_transaction` - Replay historical transactions

### Forensic Analysis
- `get_wallet_transactions` - Retrieve wallet transaction history
- `get_transaction_details` - Detailed transaction information
- `get_address_info` - Comprehensive address analysis

### Contract Analysis
- `get_contract_verification` - Contract verification status
- `search_contracts` - Search contracts in project

### Reporting
- `generate_report` - Create forensic analysis reports
- `export_report` - Export reports (markdown, HTML, JSON)

### Utilities
- `cache_clear` - Clear analysis cache
- `cache_optimize` - Optimize cache performance

## Example Usage

Once configured with Claude Code or Claude Desktop, you can use natural language:

```
"Analyze this transaction: 0x123... and explain what went wrong"
"Simulate sending 1 ETH from 0x456... to 0x789..."
"Generate a forensic report for wallet 0xabc..."
"Debug the failed transaction 0xdef... step by step"
```

## Supported Networks
- Ethereum Mainnet
- Polygon
- Arbitrum
- Optimism
- Base
- Sepolia (testnet)
- Goerli (testnet)

## Documentation
- [Getting Started Guide](docs/guides/getting-started.md)
- [API Reference](docs/api/)
- [Examples](examples/)

## License
MIT