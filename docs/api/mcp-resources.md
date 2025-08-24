# MCP Resources Documentation

This document describes all available MCP Resources in the Tenderly server.

## Overview

Resources in MCP are read-only data endpoints that provide access to blockchain data, network configurations, cached analysis results, and system status information.

## Available Resources

### Network Resources

#### `networks`
Lists all supported blockchain networks.

**URI**: `networks`  
**Type**: `application/json`  
**Description**: Returns array of all supported blockchain networks with their configurations.

**Response Format**:
```json
[
  {
    "id": "1",
    "name": "Ethereum Mainnet",
    "chainId": 1,
    "rpcUrl": "https://rpc.tenderly.co/fork/...",
    "blockExplorer": "https://etherscan.io",
    "nativeCurrency": {
      "name": "Ether",
      "symbol": "ETH",
      "decimals": 18
    }
  }
]
```

#### `network/{id}` (Template)
Gets configuration for a specific network.

**URI Template**: `network/{id}`  
**Parameters**:
- `id`: Network identifier (e.g., "1" for Ethereum, "137" for Polygon)

**Response**: Single network configuration object.

### Transaction Resources

#### `transaction/{network}/{hash}` (Template)
Retrieves transaction details from the blockchain.

**URI Template**: `transaction/{network}/{hash}`  
**Parameters**:
- `network`: Network identifier
- `hash`: Transaction hash (with or without 0x prefix)

**Response Format**:
```json
{
  "hash": "0x...",
  "network": "1",
  "blockNumber": 18500000,
  "from": "0x...",
  "to": "0x...",
  "value": "1000000000000000000",
  "gas": 21000,
  "gasPrice": "20000000000",
  "input": "0x",
  "status": 1,
  "timestamp": "2023-11-01T12:00:00Z"
}
```

### Analysis Resources

#### `simulation/{simulationId}` (Template)
Retrieves cached simulation results.

**URI Template**: `simulation/{simulationId}`  
**Parameters**:
- `simulationId`: Unique simulation identifier

**Response**: Full `EnrichedSimulationResult` object with analysis data.

#### `trace/{network}/{hash}` (Template)
Gets transaction trace analysis results.

**URI Template**: `trace/{network}/{hash}`  
**Parameters**:
- `network`: Network identifier
- `hash`: Transaction hash

**Response**: `DetailedTraceAnalysis` object with step-by-step execution data.

### Report Resources

#### `report/{reportId}` (Template)
Retrieves generated forensic reports.

**URI Template**: `report/{reportId}`  
**Parameters**:
- `reportId`: Report identifier

**Response**: Complete `ForensicReport` object.

#### `analysis/{analysisId}` (Template)
Gets comprehensive analysis data.

**URI Template**: `analysis/{analysisId}`  
**Parameters**:
- `analysisId`: Analysis session identifier

**Response**: Aggregated analysis data from multiple sources.

### System Resources

#### `cache/stats`
Provides cache performance statistics.

**URI**: `cache/stats`  
**Type**: `application/json`  
**Response Format**:
```json
{
  "totalEntries": 5420,
  "memoryUsage": 87.5,
  "diskUsage": 245.8,
  "hitRate": 0.847,
  "missRate": 0.153,
  "averageAccessTime": 2.3,
  "performanceReport": {
    "recommendations": [
      "Consider increasing memory cache size",
      "Hot keys detected: 0x1234... accessed 1547 times"
    ]
  }
}
```

#### `cache/health`
Cache system health information.

**URI**: `cache/health`  
**Response**: Health status and diagnostics.

## Resource Templates

Many resources use templates for dynamic access:

### Parameter Completion
The server provides intelligent completions for resource parameters:

- **Network IDs**: Suggests valid network identifiers (1, 137, 42161, etc.)
- **Transaction Hashes**: Validates hash format and suggests recent transactions
- **Addresses**: Validates Ethereum address format

### Example Usage

```typescript
// Get Ethereum network config
const ethConfig = await client.readResource('network/1');

// Get transaction details
const txData = await client.readResource('transaction/1/0xabc123...');

// Get simulation results
const simResults = await client.readResource('simulation/sim_20231101_001');
```

## Error Handling

Resources return appropriate HTTP status codes:

- **200**: Success
- **404**: Resource not found
- **400**: Invalid parameters
- **429**: Rate limit exceeded
- **500**: Internal server error

Error responses include detailed error information:

```json
{
  "error": {
    "code": "RESOURCE_NOT_FOUND",
    "message": "Transaction 0x... not found on network 1",
    "details": {
      "network": "1",
      "hash": "0x...",
      "suggestions": ["Check transaction hash", "Verify network ID"]
    }
  }
}
```

## Performance Considerations

- **Caching**: All resources are cached for optimal performance
- **Batch Access**: Use tools for multiple resource access
- **Rate Limits**: Respects Tenderly API rate limits
- **Compression**: Large responses are automatically compressed