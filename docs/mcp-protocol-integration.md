# MCP Protocol Integration

## Overview

The MCP Tenderly server now fully integrates with the Model Context Protocol SDK, exposing all tools, prompts, and resources through the standard MCP JSON-RPC protocol.

## Key Changes

### 1. Tool Registration

Tools are now accessible via the standard MCP protocol methods:
- `tools/list` - Lists all available tools
- `tools/call` - Executes a specific tool

### 2. Implementation Details

The integration bridges our custom `MCPTool` format with the MCP SDK's expected format:

```typescript
// In server.ts
private setupToolHandlers(): void {
  // Handle tools/list request
  this.server.setRequestHandler(ListToolsRequestSchema, async () => {
    const tools = this.listTools();
    
    // Convert our MCPTool format to the SDK's Tool format
    const sdkTools: Tool[] = tools.map(tool => ({
      name: tool.name,
      description: tool.description,
      inputSchema: this.zodToJsonSchema(tool.inputSchema),
    }));

    return { tools: sdkTools };
  });

  // Handle tools/call request
  this.server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const { name, arguments: args } = request.params;
    const result = await this.executeTool(name, args || {});
    
    return {
      content: [{
        type: 'text',
        text: typeof result.data === 'string' 
          ? result.data 
          : JSON.stringify(result.data, null, 2),
      }],
    };
  });
}
```

### 3. Schema Conversion

Since we use Zod schemas internally but the MCP SDK expects JSON Schema format, we implemented a conversion utility:

```typescript
private zodToJsonSchema(zodSchema: z.ZodSchema<any>): any {
  // Converts Zod schemas to JSON Schema format
  // Handles objects, arrays, strings, numbers, booleans, enums, etc.
}
```

## Protocol Examples

### List Tools
```json
// Request
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/list",
  "params": {}
}

// Response
{
  "jsonrpc": "2.0",
  "id": 1,
  "result": {
    "tools": [
      {
        "name": "simulate_transaction",
        "description": "Simulate a blockchain transaction",
        "inputSchema": {
          "type": "object",
          "properties": {
            "network": { "type": "string" },
            "from": { "type": "string" },
            "to": { "type": "string" },
            "value": { "type": "string" },
            "data": { "type": "string" },
            "gasLimit": { "type": "string" }
          },
          "required": ["network", "from", "to", "value"]
        }
      },
      // ... more tools
    ]
  }
}
```

### Call Tool
```json
// Request
{
  "jsonrpc": "2.0",
  "id": 2,
  "method": "tools/call",
  "params": {
    "name": "get_transaction_details",
    "arguments": {
      "transactionHashes": ["0x123..."],
      "network": "mainnet"
    }
  }
}

// Response
{
  "jsonrpc": "2.0",
  "id": 2,
  "result": {
    "content": [
      {
        "type": "text",
        "text": "{ \"network\": \"mainnet\", \"transactions\": [...] }"
      }
    ]
  }
}
```

## Similar Support for Prompts and Resources

### Prompts
- `prompts/list` - Lists all available prompts
- `prompts/get` - Retrieves and renders a specific prompt

### Resources
- `resources/list` - Lists all available resources
- `resources/read` - Reads the content of a specific resource

## Testing

Run the integration test to verify everything works:

```bash
npx tsx src/test-mcp-integration.ts
```

Expected output:
```
✅ Server started successfully
✅ Tools are properly registered with MCP SDK (13 tools)
✅ Tool execution works through MCP protocol
✅ Prompts are properly registered (8 prompts)
✅ Resources are properly registered (8 resources)
✅ All tests completed. Server shut down.
```

## Usage with MCP Clients

The server can now be used with any MCP-compliant client:

```typescript
import { MCPServer } from './mcp/server.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';

const server = new MCPServer(config);
const transport = new StdioServerTransport();

// Connect server to transport
await server.connect(transport);

// Server is now ready to handle MCP protocol requests
```

## Benefits

1. **Standards Compliance**: Fully compliant with the MCP protocol specification
2. **Interoperability**: Works with any MCP-compliant client
3. **Backwards Compatible**: Maintains existing tool registration API
4. **Type Safety**: Preserves TypeScript type safety throughout
5. **Schema Conversion**: Automatic conversion between Zod and JSON Schema formats

## Migration Notes

No changes are required to existing tool, prompt, or resource definitions. The integration layer handles all protocol translation automatically.