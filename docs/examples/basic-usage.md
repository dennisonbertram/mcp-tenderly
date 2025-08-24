# Basic Usage Examples

This document provides practical examples of using the MCP Tenderly server for blockchain forensic analysis.

## Prerequisites

Before running these examples, ensure:
1. MCP Tenderly server is running
2. Tenderly API credentials are configured
3. You have an MCP client set up

## Example 1: Transaction Simulation

Simulate a token transfer to predict its outcome:

```typescript
import { Client } from '@modelcontextprotocol/sdk/client/index.js';

// Simulate an ERC-20 token transfer
const simulationResult = await client.callTool('simulate_transaction', {
  networkId: '1', // Ethereum mainnet
  from: '0x742d35Cc617C4b2c1a34c9A56a8a6dAc1E2B8C2C',
  to: '0xA0b86a33E6441A5eA5F3E6F8E6f8B3A9F0C5D8E7', // USDC contract
  input: '0xa9059cbb000000000000000000000000742d35cc617c4b2c1a34c9a56a8a6dac1e2b8c2c0000000000000000000000000000000000000000000000000de0b6b3a7640000',
  value: '0',
  gas: 100000
});

console.log('Simulation Results:');
console.log(`Success: ${simulationResult.success}`);
console.log(`Gas Used: ${simulationResult.gasUsed.toString()}`);
console.log(`Gas Price: ${simulationResult.gasPrice.toString()}`);

// Check for any state changes
simulationResult.stateChanges.forEach(change => {
  console.log(`State Change: ${change.address} - ${change.type}`);
});

// Check for asset transfers
simulationResult.assetTransfers.forEach(transfer => {
  console.log(`Transfer: ${transfer.from} → ${transfer.to}: ${transfer.value} ${transfer.symbol}`);
});
```

Expected Output:
```
Simulation Results:
Success: true
Gas Used: 65000
Gas Price: 20000000000
State Change: 0xA0b86a33... - STORAGE_WRITE
Transfer: 0x742d35Cc... → 0x742d35Cc...: 1000000000000000000 USDC
```

## Example 2: Debugging Failed Transactions

Analyze why a transaction failed:

```typescript
// Debug a failed transaction
const debugAnalysis = await client.callTool('debug_transaction', {
  hash: '0xf4e2b1c8d9a5e3f7b6c4a2d8e6f9c3b7a5d2e8f4c1b9a6e3d7f2c5b8a4e1d6f9',
  network: '1'
});

console.log('Debug Analysis:');
console.log(`Transaction Status: ${debugAnalysis.success ? 'SUCCESS' : 'FAILED'}`);

if (debugAnalysis.revertReason) {
  console.log(`Revert Reason: ${debugAnalysis.revertReason}`);
}

// Show execution steps that led to failure
debugAnalysis.steps.forEach((step, index) => {
  if (step.error) {
    console.log(`Step ${index}: ${step.opcode} - ERROR: ${step.error}`);
  }
});

// Show gas analysis
console.log(`Total Gas Used: ${debugAnalysis.gasAnalysis.totalGasUsed}`);
console.log(`Gas Limit: ${debugAnalysis.gasAnalysis.gasLimit}`);
```

Expected Output:
```
Debug Analysis:
Transaction Status: FAILED
Revert Reason: ERC20: insufficient allowance
Step 847: REVERT - ERROR: Insufficient allowance for transfer
Total Gas Used: 23843
Gas Limit: 100000
```

## Example 3: Wallet Investigation

Perform comprehensive analysis of a wallet address:

```typescript
// Investigate a wallet for suspicious activity
const investigation = await client.callTool('investigate_wallet', {
  address: '0x742d35Cc617C4b2c1a34c9A56a8a6dAc1E2B8C2C',
  network: '1',
  timeframe: '30d'
});

console.log('Wallet Investigation Report:');
console.log(`Address: ${investigation.walletAddress}`);
console.log(`Risk Score: ${investigation.riskScore}/100`);
console.log(`Analysis Type: ${investigation.analysisType}`);

// Show findings
investigation.findings.forEach(finding => {
  console.log(`Finding (${finding.severity}): ${finding.title}`);
  console.log(`  Description: ${finding.description}`);
  console.log(`  Evidence: ${finding.evidence}`);
});

// Show recommendations
investigation.recommendations.forEach(rec => {
  console.log(`Recommendation: ${rec}`);
});
```

Expected Output:
```
Wallet Investigation Report:
Address: 0x742d35Cc617C4b2c1a34c9A56a8a6dAc1E2B8C2C
Risk Score: 25/100
Analysis Type: wallet

Finding (medium): High Gas Usage Pattern
  Description: Wallet consistently uses gas prices 50% above average
  Evidence: 45 transactions with gas price > 25 gwei

Finding (low): Multiple DEX Interactions
  Description: Wallet interacts with 8 different DEX protocols
  Evidence: Uniswap V2/V3, SushiSwap, 1inch, Curve interactions

Recommendation: Monitor for MEV bot activity
Recommendation: Review gas optimization strategies
```

## Example 4: Batch Transaction Analysis

Analyze multiple transactions efficiently:

```typescript
// Prepare multiple simulation requests
const simulationRequests = [
  {
    networkId: '1',
    from: '0x742d35Cc617C4b2c1a34c9A56a8a6dAc1E2B8C2C',
    to: '0xA0b86a33E6441A5eA5F3E6F8E6f8B3A9F0C5D8E7',
    input: '0xa9059cbb...',
    value: '0'
  },
  {
    networkId: '1',
    from: '0x742d35Cc617C4b2c1a34c9A56a8a6dAc1E2B8C2C',
    to: '0xB1f84a28e6b4c3d2a9f7c8e5b2d4a7f3c6e9b1a4',
    input: '0x095ea7b3...',
    value: '0'
  }
];

// Execute batch simulation
const batchResults = await client.callTool('simulate_batch', {
  requests: simulationRequests
});

console.log('Batch Simulation Results:');
console.log(`Total Simulations: ${batchResults.results.length}`);
console.log(`Success Rate: ${(batchResults.summary.successRate * 100).toFixed(2)}%`);
console.log(`Total Gas Used: ${batchResults.summary.totalGasUsed.toString()}`);
console.log(`Average Gas Price: ${batchResults.summary.averageGasPrice.toString()}`);

// Show optimization suggestions
batchResults.optimization.recommendations.forEach(rec => {
  console.log(`Optimization: ${rec}`);
});
```

Expected Output:
```
Batch Simulation Results:
Total Simulations: 2
Success Rate: 100.00%
Total Gas Used: 130000
Average Gas Price: 20000000000

Optimization: Consider batching transactions to save 15% on gas
Optimization: Use multicall pattern for related operations
```

## Example 5: Generate Forensic Report

Create a comprehensive forensic report:

```typescript
// First, gather analysis data
const simulationData = await client.callTool('simulate_transaction', {...});
const traceData = await client.callTool('analyze_trace', {...});
const walletData = await client.callTool('investigate_wallet', {...});

// Generate comprehensive report
const report = await client.callTool('generate_report', {
  target: {
    address: '0x742d35Cc617C4b2c1a34c9A56a8a6dAc1E2B8C2C',
    network: '1',
    analysisType: 'wallet'
  },
  simulations: [simulationData],
  traces: [traceData],
  walletAnalysis: walletData,
  includeRecommendations: true
});

console.log('Forensic Report Generated:');
console.log(`Report ID: ${report.id}`);
console.log(`Generated At: ${report.generatedAt}`);

// Export report in different formats
const jsonReport = await client.callTool('export_report', {
  reportId: report.id,
  format: 'json'
});

const markdownReport = await client.callTool('export_report', {
  reportId: report.id,
  format: 'markdown'
});

const htmlReport = await client.callTool('export_report', {
  reportId: report.id,
  format: 'html'
});

console.log('Report exported in multiple formats');
```

## Example 6: Using MCP Prompts

Leverage pre-built workflow templates:

```typescript
// Use forensic investigation prompt
const forensicInvestigation = await client.usePrompt('forensic_investigation', {
  address: '0x742d35Cc617C4b2c1a34c9A56a8a6dAc1E2B8C2C',
  network: 'ethereum',
  timeframe: '90d'
});

console.log('Forensic Investigation Prompt Generated:');
console.log(forensicInvestigation.messages[0].content);

// Use gas optimization prompt
const gasOptimization = await client.usePrompt('gas_optimization', {
  hash: '0xabc123...',
  network: 'ethereum'
});

console.log('Gas Optimization Suggestions:');
console.log(gasOptimization.messages[0].content);

// Use DeFi position analysis prompt
const defiAnalysis = await client.usePrompt('defi_position_analysis', {
  address: '0x742d35Cc617C4b2c1a34c9A56a8a6dAc1E2B8C2C',
  protocols: ['uniswap-v3', 'compound', 'aave']
});

console.log('DeFi Position Analysis:');
console.log(defiAnalysis.messages[0].content);
```

## Example 7: Accessing Resources

Read blockchain data and cached results:

```typescript
// Get network configurations
const networks = await client.readResource('networks');
console.log(`Supported Networks: ${networks.length}`);

// Get specific network info
const ethereumConfig = await client.readResource('network/1');
console.log(`Network: ${ethereumConfig.name}`);
console.log(`Chain ID: ${ethereumConfig.chainId}`);

// Get transaction details
const transactionData = await client.readResource(
  'transaction/1/0xabc123...'
);
console.log(`Transaction from: ${transactionData.from}`);
console.log(`Transaction to: ${transactionData.to}`);

// Check cache statistics
const cacheStats = await client.readResource('cache/stats');
console.log(`Cache Hit Rate: ${(cacheStats.hitRate * 100).toFixed(2)}%`);
console.log(`Memory Usage: ${cacheStats.memoryUsage}MB`);
```

## Example 8: Error Handling

Handle errors gracefully in your applications:

```typescript
try {
  const result = await client.callTool('simulate_transaction', {
    networkId: '1',
    from: '0xinvalid',  // Invalid address
    to: '0xA0b86a33E6441A5eA5F3E6F8E6f8B3A9F0C5D8E7',
    input: '0x',
    value: '0'
  });
} catch (error) {
  console.error('Simulation failed:', error.message);
  
  // Handle specific error types
  if (error.code === 'VALIDATION_ERROR') {
    console.log('Validation errors:', error.details.errors);
  } else if (error.code === 'TENDERLY_API_ERROR') {
    console.log('Tenderly API issue:', error.details.apiError);
  } else if (error.code === 'RATE_LIMIT_EXCEEDED') {
    console.log('Rate limited, retry after:', error.details.retryAfter);
  }
}
```

## Advanced Usage Patterns

### 1. Transaction Flow Analysis

```typescript
// Analyze a complex transaction flow
const flowAnalysis = await client.usePrompt('transaction_flow_analysis', {
  startTransaction: '0xabc123...',
  endTransaction: '0xdef456...',
  network: 'ethereum'
});
```

### 2. MEV Opportunity Detection

```typescript
// Check for MEV opportunities
const mevAnalysis = await client.usePrompt('mev_analysis', {
  transaction: '0xabc123...',
  network: 'ethereum',
  blockNumber: 18500000
});
```

### 3. Smart Contract Security Audit

```typescript
// Perform security audit on a contract
const securityAudit = await client.usePrompt('security_audit', {
  address: '0xcontract...',
  network: 'ethereum',
  scope: 'standard' // or 'comprehensive'
});
```

## Best Practices

1. **Use Caching**: The server automatically caches results to improve performance
2. **Batch Operations**: Use batch tools for multiple related operations
3. **Error Handling**: Always handle errors gracefully with appropriate fallbacks
4. **Resource Management**: Monitor cache usage and clean up when needed
5. **Rate Limiting**: Respect API rate limits and handle 429 responses

## Performance Tips

1. **Warm the Cache**: Pre-load frequently accessed data
2. **Use Appropriate TTL**: Configure cache TTL based on data volatility
3. **Batch Requests**: Group related operations together
4. **Monitor Metrics**: Use cache statistics to optimize performance

These examples provide a solid foundation for building blockchain forensic analysis applications with the MCP Tenderly server. For more advanced usage patterns, check the [API documentation](../api/) and explore the [examples directory](../../examples/).