# Getting Started with MCP Tenderly

This guide will help you set up and start using the MCP Tenderly server for blockchain forensic analysis.

## Prerequisites

Before you begin, ensure you have:

1. **Node.js v18.0.0 or higher** installed
2. **Tenderly account** with API access
3. **Git** for cloning the repository

## Step 1: Get Tenderly API Credentials

1. Visit [Tenderly Dashboard](https://dashboard.tenderly.co)
2. Sign in or create an account
3. Navigate to **Settings > Authorization**
4. Generate a new API key
5. Note your **Account Slug** and **Project Slug**

## Step 2: Installation

```bash
# Clone the repository
git clone https://github.com/your-org/mcp-tenderly.git
cd mcp-tenderly

# Install dependencies
npm install

# Build the project
npm run build
```

## Step 3: Configuration

### Option A: Environment Variables (Recommended)

Create a `.env` file in the project root:

```bash
# Tenderly Configuration
TENDERLY_API_KEY=your_api_key_here
TENDERLY_ACCOUNT_SLUG=your_account_slug
TENDERLY_PROJECT_SLUG=your_project_slug

# Optional Configuration
CACHE_ENABLED=true
CACHE_TTL=3600
LOG_LEVEL=info
```

### Option B: Configuration File

Generate a configuration template:

```bash
npx mcp-tenderly init --output ./config.json
```

Edit the generated `config.json`:

```json
{
  "name": "mcp-tenderly",
  "version": "1.0.0",
  "description": "MCP server for Tenderly blockchain forensic analysis",
  "tenderly": {
    "apiKey": "your_api_key_here",
    "projectSlug": "your_project_slug",
    "accountSlug": "your_account_slug",
    "apiUrl": "https://api.tenderly.co"
  },
  "cache": {
    "ttl": 3600,
    "maxSize": 100,
    "persistPath": "./cache"
  },
  "logging": {
    "level": "info",
    "format": "json"
  }
}
```

## Step 4: Test Your Setup

Verify everything is working correctly:

```bash
# Test server configuration
npx mcp-tenderly test
```

Expected output:
```
Testing MCP server configuration...
✓ 8 resources available
✓ 14 tools available
✓ 8 prompts available
✓ Tool execution: success

✅ All tests passed!
```

## Step 5: Start the Server

```bash
# Using environment variables
npm start

# Using configuration file
npx mcp-tenderly start --config ./config.json
```

The server will start and display:
```
MCP Tenderly server started in stdio mode
Ready to accept connections via stdio
```

## Step 6: Explore Available Features

List all available features:

```bash
# List everything
npx mcp-tenderly list

# List specific features
npx mcp-tenderly list --tools
npx mcp-tenderly list --resources
npx mcp-tenderly list --prompts
```

## Basic Usage Examples

### 1. Simulate a Transaction

Use the MCP client to simulate a transaction:

```typescript
const result = await client.callTool('simulate_transaction', {
  networkId: '1',
  from: '0x742d35Cc617C4b2c1a34c9A56a8a6dAc1E2B8C2C',
  to: '0xA0b86a33E6441A5eA5F3E6F8E6f8B3A9F0C5D8E7',
  input: '0xa9059cbb000000000000000000000000742d35cc617c4b2c1a34c9a56a8a6dac1e2b8c2c0000000000000000000000000000000000000000000000000de0b6b3a7640000',
  value: '0'
});

console.log(`Simulation ${result.success ? 'succeeded' : 'failed'}`);
console.log(`Gas used: ${result.gasUsed}`);
```

### 2. Debug a Failed Transaction

```typescript
const analysis = await client.usePrompt('debug_failed_transaction', {
  hash: '0xf4e2b1c8d9a5e3f7b6c4a2d8e6f9c3b7a5d2e8f4c1b9a6e3d7f2c5b8a4e1d6f9',
  network: 'ethereum'
});

console.log('Debug Analysis:', analysis);
```

### 3. Investigate a Wallet

```typescript
const report = await client.callTool('investigate_wallet', {
  address: '0x742d35Cc617C4b2c1a34c9A56a8a6dAc1E2B8C2C',
  network: 'ethereum',
  timeframe: '30d'
});

console.log(`Risk Score: ${report.riskScore}/100`);
console.log(`Findings: ${report.findings.length}`);
```

## Integration with AI Applications

### Claude Desktop Integration

Add to your Claude Desktop configuration:

```json
{
  "mcpServers": {
    "tenderly": {
      "command": "node",
      "args": ["/path/to/mcp-tenderly/dist/index.js"],
      "env": {
        "TENDERLY_API_KEY": "your_api_key",
        "TENDERLY_ACCOUNT_SLUG": "your_account",
        "TENDERLY_PROJECT_SLUG": "your_project"
      }
    }
  }
}
```

### Custom MCP Client

```typescript
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

const transport = new StdioClientTransport({
  command: 'node',
  args: ['./dist/index.js'],
  env: {
    TENDERLY_API_KEY: process.env.TENDERLY_API_KEY,
    // ... other env vars
  }
});

const client = new Client({
  name: 'forensic-investigator',
  version: '1.0.0'
});

await client.connect(transport);
```

## Common Workflows

### 1. Transaction Forensics Workflow

```typescript
// 1. Simulate the transaction
const simulation = await client.callTool('simulate_transaction', params);

// 2. Analyze the trace
const trace = await client.callTool('analyze_trace', {
  hash: simulation.transactionHash,
  network: 'ethereum'
});

// 3. Generate report
const report = await client.callTool('generate_report', {
  simulations: [simulation],
  traces: [trace],
  analysisType: 'transaction'
});
```

### 2. Wallet Investigation Workflow

```typescript
// Use the pre-built forensic investigation prompt
const investigation = await client.usePrompt('forensic_investigation', {
  address: '0x...',
  network: 'ethereum',
  timeframe: '90d'
});
```

## Troubleshooting

### Common Issues

1. **API Key Not Working**
   ```bash
   Error: Unauthorized access to Tenderly API
   ```
   - Verify your API key is correct
   - Check account and project slugs
   - Ensure API key has necessary permissions

2. **Network Connection Issues**
   ```bash
   Error: Network error connecting to Tenderly
   ```
   - Check internet connection
   - Verify Tenderly service status
   - Check firewall settings

3. **Rate Limiting**
   ```bash
   Error: Rate limit exceeded
   ```
   - Wait before making more requests
   - Adjust `RATE_LIMIT_REQUESTS_PER_MINUTE` in config
   - Upgrade Tenderly plan for higher limits

### Debug Mode

Enable debug logging:

```bash
LOG_LEVEL=debug npm start
```

### Health Check

Verify server health:

```bash
# Quick health check
npx mcp-tenderly test

# Check cache statistics
curl http://localhost:3000/resources/cache/stats
```

## Next Steps

1. **Explore the API**: Read the [MCP Resources](../api/mcp-resources.md) documentation
2. **Learn Tools**: Check the [MCP Tools](../api/mcp-tools.md) reference
3. **Build Workflows**: Use [MCP Prompts](../api/mcp-prompts.md) for complex analysis
4. **See Examples**: Browse the [examples/](../../examples/) directory
5. **Contribute**: Read the contributing guidelines

## Support

- **Documentation**: Full API documentation in [docs/](../)
- **Issues**: Report bugs on [GitHub Issues](https://github.com/your-org/mcp-tenderly/issues)
- **Examples**: Working examples in [examples/](../../examples/)

Happy investigating! 🕵️‍♂️🔗