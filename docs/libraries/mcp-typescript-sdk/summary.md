# MCP TypeScript SDK - Executive Summary

## Overview

The MCP TypeScript SDK is the official implementation for building Model Context Protocol servers and clients in TypeScript/JavaScript. It provides a complete, type-safe toolkit for creating AI applications that can securely expose data and functionality to LLMs through a standardized protocol.

## Installation & Requirements

```bash
npm install @modelcontextprotocol/sdk
```

**Requirements:** Node.js v18.x or higher

## Key Classes and Interfaces

### Core Server Classes
- **`McpServer`** - Main server implementation handling protocol compliance and message routing
- **`ResourceTemplate`** - For creating dynamic, parameterized resources with intelligent completions
- **`StdioServerTransport`** - Standard I/O transport for local server communication
- **Transport classes** - Various transport mechanisms (stdio, HTTP)

### Core Client Classes  
- **`McpClient`** - Client implementation for connecting to MCP servers
- **Transport clients** - Matching client-side transport implementations

### Utility Modules
- **`completable`** - Helper for context-aware argument completions
- **`metadataUtils`** - Utilities for handling display names and metadata
- **Type definitions** - Comprehensive TypeScript interfaces for all MCP protocol types

## Three Core Primitives

### 1. Resources (Data Exposure)
Resources are read-only data endpoints, similar to GET requests in REST APIs:

```typescript
// Static resource
server.registerResource("config", "config://app", metadata, handler);

// Dynamic resource with parameters
server.registerResource("user", new ResourceTemplate("user://{id}"), metadata, handler);
```

**Key Features:**
- Static and dynamic (templated) resources
- Context-aware parameter completions
- MIME type support
- URI-based addressing

### 2. Tools (Actions & Functions)
Tools allow LLMs to perform actions and computations with side effects:

```typescript
server.registerTool("calculate", {
  title: "Calculator",
  inputSchema: { a: z.number(), b: z.number() }
}, async ({ a, b }) => ({
  content: [{ type: "text", text: String(a + b) }]
}));
```

**Key Features:**
- Zod schema validation for inputs
- Async operation support
- ResourceLink returns for performance
- External API integration capabilities

### 3. Prompts (Interaction Templates)
Prompts provide reusable templates for LLM interactions:

```typescript
server.registerPrompt("review-code", {
  title: "Code Review",
  argsSchema: { code: z.string() }
}, ({ code }) => ({
  messages: [{ role: "user", content: { type: "text", text: `Review: ${code}` }}]
}));
```

**Key Features:**
- Template arguments with validation
- Context-aware completions
- Message formatting for LLM consumption

## Advanced Features

### LLM Sampling
Servers can request LLM completions from connected clients:

```typescript
const response = await mcpServer.server.createMessage({
  messages: [{ role: "user", content: { type: "text", text: "Summarize this..." }}],
  maxTokens: 150,
  temperature: 0.1
});
```

### Context-Aware Completions
Intelligent argument suggestions based on previously entered values:

```typescript
server.registerResource("repo", new ResourceTemplate("github://{owner}/{repo}", {
  complete: {
    repo: (value, context) => {
      const owner = context?.arguments?.["owner"];
      return getReposForOwner(owner).filter(r => r.startsWith(value));
    }
  }
}), metadata, handler);
```

### ResourceLinks for Performance
Reference resources without embedding full content:

```typescript
{
  type: "resource_link",
  uri: "file:///project/README.md",
  name: "README.md",
  mimeType: "text/markdown"
}
```

## Transport Options

### 1. Standard I/O (stdio)
For local development and simple deployments:

```typescript
const transport = new StdioServerTransport();
await server.connect(transport);
```

### 2. Streamable HTTP
For web-based and remote deployments:

```typescript
const transport = new HttpTransport(options);
await server.connect(transport);
```

## TypeScript-Specific Advantages

1. **Full Type Safety** - Complete TypeScript definitions for all MCP protocol types
2. **IntelliSense Support** - Rich IDE autocompletion and error detection
3. **Zod Integration** - Runtime schema validation with compile-time type inference
4. **Modern ES Modules** - Native ESM support with proper import/export syntax
5. **Backwards Compatibility** - Gradual migration path from older APIs

## Common Use Cases

1. **Database Integration** - Expose database queries as resources and tools
2. **File System Access** - Provide file reading/writing capabilities
3. **API Gateways** - Bridge external APIs for LLM consumption
4. **Development Tools** - Code analysis, testing, and deployment automation
5. **Data Processing** - Transform and analyze data for AI applications

## Best Practices

1. **Use `register*` methods** for new code (recommended over legacy `tool()`, `prompt()`, `resource()`)
2. **Implement proper error handling** for async operations
3. **Validate inputs** using Zod schemas
4. **Use ResourceLinks** when returning references to large files
5. **Provide meaningful titles and descriptions** for UI presentation
6. **Implement completions** for better user experience

## Architecture Patterns

### Simple Server
```typescript
const server = new McpServer({ name: "my-server", version: "1.0.0" });
server.registerTool("action", schema, handler);
const transport = new StdioServerTransport();
await server.connect(transport);
```

### Dynamic Server
```typescript
// Resources that change based on parameters
server.registerResource("data", new ResourceTemplate("data://{type}/{id}"), 
  metadata, dynamicHandler);
```

### Client Implementation
```typescript
const client = new McpClient({ name: "my-client", version: "1.0.0" });
await client.connect(transport);
const result = await client.callTool("tool-name", { param: "value" });
```

## Getting Started Checklist

1. ✅ Install the SDK: `npm install @modelcontextprotocol/sdk`
2. ✅ Create an `McpServer` instance with name and version
3. ✅ Register resources, tools, and/or prompts using `register*` methods
4. ✅ Set up transport (StdioServerTransport for local development)
5. ✅ Connect server to transport with `await server.connect(transport)`
6. ✅ Test using MCP client tools or applications

The MCP TypeScript SDK provides everything needed to build production-ready context servers and clients with full type safety, comprehensive error handling, and modern JavaScript/TypeScript development practices.