# Complete MCP TypeScript SDK Implementation Guide

## Table of Contents
1. [Installation & Setup](#installation--setup)
2. [Key Classes & Interfaces](#key-classes--interfaces)
3. [Server Implementation Examples](#server-implementation-examples)
4. [Client Implementation Examples](#client-implementation-examples)
5. [Advanced Features](#advanced-features)
6. [TypeScript-Specific Features](#typescript-specific-features)
7. [Configuration & Best Practices](#configuration--best-practices)
8. [Testing & Debugging](#testing--debugging)
9. [Production Deployment](#production-deployment)

## Installation & Setup

### Prerequisites
- Node.js v18.x or higher
- TypeScript (recommended for full type safety)

### Installation
```bash
npm install @modelcontextprotocol/sdk zod
```

### Basic Project Setup
```typescript
// package.json dependencies
{
  "dependencies": {
    "@modelcontextprotocol/sdk": "^1.17.4",
    "zod": "^3.22.4"
  },
  "type": "module"
}
```

## Key Classes & Interfaces

### Core Server Classes

#### McpServer
The main server implementation handling protocol compliance and message routing.

```typescript
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";

const server = new McpServer({
  name: "my-server",           // Required: Server identifier
  version: "1.0.0"            // Required: Server version
});
```

#### ResourceTemplate
For creating dynamic, parameterized resources with intelligent completions.

```typescript
import { ResourceTemplate } from "@modelcontextprotocol/sdk/server/mcp.js";

const template = new ResourceTemplate(
  "user://{userId}/profile",  // URI pattern with parameters
  {
    list: undefined,          // Optional: List handler
    complete: {               // Optional: Completion handlers
      userId: (value, context) => getUserSuggestions(value)
    }
  }
);
```

#### Transport Classes
For different communication methods:

```typescript
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { HttpTransport } from "@modelcontextprotocol/sdk/server/http.js";

// For local development (stdin/stdout)
const stdioTransport = new StdioServerTransport();

// For HTTP-based communication
const httpTransport = new HttpTransport(options);
```

### Core Client Classes

#### McpClient
For building applications that connect to MCP servers:

```typescript
import { McpClient } from "@modelcontextprotocol/sdk/client/mcp.js";

const client = new McpClient({
  name: "my-client",
  version: "1.0.0"
});
```

### Utility Modules

#### completable
Helper for context-aware argument completions:

```typescript
import { completable } from "@modelcontextprotocol/sdk/server/completable.js";

const schema = {
  department: completable(z.string(), (value) => 
    ["engineering", "sales", "marketing"].filter(d => d.startsWith(value))
  )
};
```

#### metadataUtils
Utilities for handling display names:

```typescript
import { getDisplayName } from "@modelcontextprotocol/sdk/shared/metadataUtils.js";

const displayName = getDisplayName(tool); // Handles title precedence
```

## Server Implementation Examples

### Basic Server with All Three Primitives

```typescript
import { McpServer, ResourceTemplate } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { completable } from "@modelcontextprotocol/sdk/server/completable.js";
import { z } from "zod";

const server = new McpServer({
  name: "demo-server",
  version: "1.0.0"
});

// 1. TOOLS - For actions and computations
server.registerTool(
  "calculate",
  {
    title: "Calculator",
    description: "Perform mathematical calculations",
    inputSchema: {
      operation: z.enum(["add", "subtract", "multiply", "divide"]),
      a: z.number().describe("First number"),
      b: z.number().describe("Second number")
    }
  },
  async ({ operation, a, b }) => {
    let result: number;
    switch (operation) {
      case "add": result = a + b; break;
      case "subtract": result = a - b; break;
      case "multiply": result = a * b; break;
      case "divide": 
        if (b === 0) throw new Error("Division by zero");
        result = a / b; 
        break;
    }
    
    return {
      content: [{
        type: "text",
        text: `${a} ${operation} ${b} = ${result}`
      }]
    };
  }
);

// 2. RESOURCES - For data exposure
// Static resource
server.registerResource(
  "config",
  "config://app",
  {
    title: "Application Configuration",
    description: "Server configuration data",
    mimeType: "application/json"
  },
  async (uri) => ({
    contents: [{
      uri: uri.href,
      text: JSON.stringify({
        version: "1.0.0",
        environment: "production",
        features: ["calculations", "user-data"]
      }, null, 2)
    }]
  })
);

// Dynamic resource with parameters and completions
server.registerResource(
  "user-data",
  new ResourceTemplate("user://{userId}/profile", {
    list: undefined,
    complete: {
      userId: (value, context) => {
        // Mock user ID suggestions
        return ["user1", "user2", "admin", "guest"]
          .filter(id => id.startsWith(value));
      }
    }
  }),
  {
    title: "User Profile",
    description: "User profile information",
    mimeType: "application/json"
  },
  async (uri, { userId }) => {
    // Mock user data
    const userData = {
      id: userId,
      name: `User ${userId}`,
      email: `${userId}@example.com`,
      lastLogin: new Date().toISOString()
    };

    return {
      contents: [{
        uri: uri.href,
        text: JSON.stringify(userData, null, 2)
      }]
    };
  }
);

// 3. PROMPTS - For interaction templates
server.registerPrompt(
  "analyze-data",
  {
    title: "Data Analysis",
    description: "Analyze provided data with specific focus",
    argsSchema: {
      data: z.string().describe("Data to analyze"),
      focus: completable(z.string(), (value) => {
        return ["trends", "anomalies", "patterns", "summary"]
          .filter(f => f.startsWith(value));
      })
    }
  },
  ({ data, focus }) => ({
    messages: [{
      role: "user",
      content: {
        type: "text",
        text: `Please analyze this data with focus on ${focus}:\n\n${data}`
      }
    }]
  })
);

// Connect and start server
const transport = new StdioServerTransport();
await server.connect(transport);
```

### Advanced Tool with ResourceLinks

```typescript
// Tool that returns file references without embedding content
server.registerTool(
  "list-project-files",
  {
    title: "Project File Lister",
    description: "List files in a project directory",
    inputSchema: {
      pattern: z.string().describe("File pattern to match"),
      includeHidden: z.boolean().default(false)
    }
  },
  async ({ pattern, includeHidden }) => {
    // Mock file discovery
    const files = [
      "README.md",
      "package.json", 
      "src/index.ts",
      "src/server.ts",
      ".env"
    ].filter(file => {
      if (!includeHidden && file.startsWith('.')) return false;
      return file.includes(pattern) || pattern === "*";
    });

    return {
      content: [
        {
          type: "text",
          text: `Found ${files.length} files matching pattern "${pattern}":`
        },
        ...files.map(file => ({
          type: "resource_link" as const,
          uri: `file:///project/${file}`,
          name: file,
          mimeType: file.endsWith('.ts') ? 'text/typescript' : 
                   file.endsWith('.json') ? 'application/json' : 
                   'text/plain',
          description: `Project file: ${file}`
        }))
      ]
    };
  }
);
```

### Server with LLM Sampling

```typescript
// Tool that uses LLM capabilities via sampling
server.registerTool(
  "smart-summary",
  {
    title: "AI Text Summarizer",
    description: "Summarize text using connected LLM",
    inputSchema: {
      text: z.string().describe("Text to summarize"),
      maxLength: z.number().default(150).describe("Maximum summary length")
    }
  },
  async ({ text, maxLength }) => {
    try {
      // Request LLM completion from connected client
      const response = await server.createMessage({
        messages: [{
          role: "user",
          content: {
            type: "text",
            text: `Please provide a concise summary of this text in no more than ${maxLength} characters:\n\n${text}`
          }
        }],
        maxTokens: Math.ceil(maxLength / 4), // Rough token estimate
        temperature: 0.3
      });

      return {
        content: [{
          type: "text",
          text: response.content.text || "Summary generation failed"
        }]
      };
    } catch (error) {
      return {
        content: [{
          type: "text", 
          text: `Error generating summary: ${error.message}`
        }]
      };
    }
  }
);
```

## Client Implementation Examples

### Basic MCP Client

```typescript
import { McpClient } from "@modelcontextprotocol/sdk/client/mcp.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

async function createClient() {
  const client = new McpClient({
    name: "my-client",
    version: "1.0.0"
  });

  // Connect to server via stdio
  const transport = new StdioClientTransport({
    command: "node",
    args: ["./server.js"]
  });

  await client.connect(transport);
  return client;
}

// Usage examples
async function useClient() {
  const client = await createClient();

  try {
    // List available tools
    const tools = await client.listTools();
    console.log("Available tools:", tools);

    // Call a tool
    const result = await client.callTool("calculate", {
      operation: "add",
      a: 5,
      b: 3
    });
    console.log("Calculation result:", result);

    // List resources
    const resources = await client.listResources();
    console.log("Available resources:", resources);

    // Read a resource
    const config = await client.readResource("config://app");
    console.log("Config:", config);

    // Get completions
    const completions = await client.complete({
      ref: { type: "ref/prompt", name: "analyze-data" },
      argument: { name: "focus", value: "tr" },
    });
    console.log("Completions:", completions);

  } finally {
    await client.close();
  }
}
```

### Client with Error Handling

```typescript
async function robustClient() {
  const client = await createClient();

  // Tool call with comprehensive error handling
  async function safeToolCall(toolName: string, args: any) {
    try {
      const result = await client.callTool(toolName, args);
      return { success: true, data: result };
    } catch (error) {
      if (error.code === -32601) {
        return { success: false, error: "Tool not found" };
      } else if (error.code === -32602) {
        return { success: false, error: "Invalid parameters" };
      } else {
        return { success: false, error: error.message };
      }
    }
  }

  // Resource read with retry
  async function safeResourceRead(uri: string, maxRetries = 3) {
    for (let i = 0; i < maxRetries; i++) {
      try {
        return await client.readResource(uri);
      } catch (error) {
        if (i === maxRetries - 1) throw error;
        await new Promise(resolve => setTimeout(resolve, 1000 * (i + 1)));
      }
    }
  }
}
```

## Advanced Features

### Context-Aware Completions

```typescript
// Advanced completion with context dependency
server.registerResource(
  "github-repo",
  new ResourceTemplate("github://{owner}/{repo}/file/{path}", {
    complete: {
      // Owner completion
      owner: (value) => {
        return ["facebook", "google", "microsoft", "apple"]
          .filter(org => org.startsWith(value));
      },
      
      // Repository completion based on selected owner
      repo: (value, context) => {
        const owner = context?.arguments?.["owner"];
        const reposByOwner = {
          "facebook": ["react", "jest", "docusaurus"],
          "google": ["tensorflow", "go", "protobuf"],
          "microsoft": ["vscode", "typescript", "playwright"]
        };
        
        const repos = reposByOwner[owner] || ["unknown"];
        return repos.filter(repo => repo.startsWith(value));
      },
      
      // File path completion based on owner and repo
      path: async (value, context) => {
        const { owner, repo } = context?.arguments || {};
        if (!owner || !repo) return [];
        
        // Mock API call to get file structure
        const files = await getRepoFiles(owner, repo);
        return files.filter(file => file.startsWith(value));
      }
    }
  }),
  metadata,
  handler
);
```

### Dynamic Server Configuration

```typescript
class DynamicMcpServer {
  private server: McpServer;
  private tools = new Map<string, any>();
  private resources = new Map<string, any>();

  constructor(config: { name: string; version: string }) {
    this.server = new McpServer(config);
    this.setupEventHandlers();
  }

  // Add tools dynamically
  addTool(name: string, config: any, handler: any) {
    this.tools.set(name, { config, handler });
    this.server.registerTool(name, config, handler);
  }

  // Remove tools dynamically
  removeTool(name: string) {
    if (this.tools.has(name)) {
      this.tools.delete(name);
      // Note: Current SDK doesn't support unregistering, 
      // this would require server restart in practice
    }
  }

  // Add resources with hot-reload capability
  addResource(name: string, uri: string, metadata: any, handler: any) {
    this.resources.set(name, { uri, metadata, handler });
    this.server.registerResource(name, uri, metadata, handler);
  }

  private setupEventHandlers() {
    // Handle capability negotiation
    this.server.onCapabilitiesRequest = () => ({
      tools: Array.from(this.tools.keys()).map(name => ({
        name,
        ...this.tools.get(name).config
      })),
      resources: Array.from(this.resources.keys()).map(name => ({
        name,
        uri: this.resources.get(name).uri,
        ...this.resources.get(name).metadata
      }))
    });
  }
}
```

## TypeScript-Specific Features

### Full Type Safety with Zod Integration

```typescript
import { z } from "zod";

// Define comprehensive schemas
const UserSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string().email(),
  age: z.number().min(0).max(120),
  roles: z.array(z.enum(["admin", "user", "viewer"]))
});

const ToolInputSchema = z.object({
  userId: z.string().uuid(),
  operation: z.enum(["create", "read", "update", "delete"]),
  data: UserSchema.optional()
});

// Type inference from schemas
type ToolInput = z.infer<typeof ToolInputSchema>;
type User = z.infer<typeof UserSchema>;

server.registerTool(
  "user-management",
  {
    title: "User Management",
    description: "Manage user accounts",
    inputSchema: ToolInputSchema
  },
  async (input: ToolInput) => {
    // TypeScript knows the exact shape of input
    const { userId, operation, data } = input;
    
    switch (operation) {
      case "create":
        if (!data) throw new Error("Data required for create operation");
        return await createUser(data);
      case "read":
        return await getUser(userId);
      // ... other operations
    }
  }
);
```

### Custom Type Definitions

```typescript
// Define custom interfaces for your domain
interface DatabaseConfig {
  host: string;
  port: number;
  database: string;
  credentials?: {
    username: string;
    password: string;
  };
}

interface QueryResult<T = any> {
  rows: T[];
  rowCount: number;
  command: string;
  duration: number;
}

// Create typed resource handlers
const createDatabaseResource = <T>(
  name: string,
  query: string,
  resultSchema: z.ZodSchema<T>
) => {
  server.registerResource(
    name,
    `db://query/${name}`,
    {
      title: `Database Query: ${name}`,
      description: `Execute query: ${query}`,
      mimeType: "application/json"
    },
    async (): Promise<{ contents: Array<{ uri: string; text: string }> }> => {
      const result: QueryResult<T> = await executeQuery(query);
      
      // Validate result shape
      const validatedRows = result.rows.map(row => resultSchema.parse(row));
      
      return {
        contents: [{
          uri: `db://query/${name}`,
          text: JSON.stringify({
            data: validatedRows,
            meta: {
              rowCount: result.rowCount,
              duration: result.duration
            }
          }, null, 2)
        }]
      };
    }
  );
};
```

### Advanced Generics for Reusability

```typescript
// Generic resource template factory
function createCRUDResource<T>(
  entityName: string,
  schema: z.ZodSchema<T>,
  repository: Repository<T>
) {
  const template = new ResourceTemplate(
    `${entityName}://{id}`,
    {
      complete: {
        id: async (value) => {
          const entities = await repository.search(value);
          return entities.map(e => e.id);
        }
      }
    }
  );

  server.registerResource(
    entityName,
    template,
    {
      title: `${entityName.charAt(0).toUpperCase() + entityName.slice(1)} Resource`,
      description: `Access ${entityName} data by ID`
    },
    async (uri, { id }) => {
      const entity = await repository.findById(id);
      if (!entity) throw new Error(`${entityName} not found: ${id}`);
      
      const validated = schema.parse(entity);
      
      return {
        contents: [{
          uri: uri.href,
          text: JSON.stringify(validated, null, 2)
        }]
      };
    }
  );
}

// Usage
createCRUDResource("user", UserSchema, userRepository);
createCRUDResource("product", ProductSchema, productRepository);
```

## Configuration & Best Practices

### Environment-Based Configuration

```typescript
import { config } from "dotenv";
config();

interface ServerConfig {
  name: string;
  version: string;
  debug: boolean;
  transport: {
    type: "stdio" | "http";
    options?: any;
  };
  features: {
    sampling: boolean;
    completions: boolean;
    resourceLinks: boolean;
  };
}

const serverConfig: ServerConfig = {
  name: process.env.MCP_SERVER_NAME || "my-server",
  version: process.env.MCP_SERVER_VERSION || "1.0.0",
  debug: process.env.NODE_ENV === "development",
  transport: {
    type: (process.env.MCP_TRANSPORT as "stdio" | "http") || "stdio",
    options: process.env.MCP_TRANSPORT === "http" ? {
      port: parseInt(process.env.PORT || "3000"),
      host: process.env.HOST || "localhost"
    } : undefined
  },
  features: {
    sampling: process.env.MCP_ENABLE_SAMPLING === "true",
    completions: process.env.MCP_ENABLE_COMPLETIONS !== "false",
    resourceLinks: process.env.MCP_ENABLE_RESOURCE_LINKS !== "false"
  }
};
```

### Error Handling Patterns

```typescript
// Custom error types
class McpServerError extends Error {
  constructor(
    message: string,
    public code: number = -32000,
    public data?: any
  ) {
    super(message);
    this.name = "McpServerError";
  }
}

class ValidationError extends McpServerError {
  constructor(message: string, data?: any) {
    super(message, -32602, data);
    this.name = "ValidationError";
  }
}

// Error handling wrapper
function withErrorHandling<T extends any[], R>(
  fn: (...args: T) => Promise<R>
) {
  return async (...args: T): Promise<R> => {
    try {
      return await fn(...args);
    } catch (error) {
      if (error instanceof z.ZodError) {
        throw new ValidationError(
          "Input validation failed",
          error.issues
        );
      }
      
      if (error instanceof McpServerError) {
        throw error;
      }
      
      // Log unexpected errors
      console.error("Unexpected error:", error);
      throw new McpServerError("Internal server error");
    }
  };
}

// Usage
server.registerTool(
  "safe-tool",
  config,
  withErrorHandling(async (input) => {
    // Tool implementation
    return result;
  })
);
```

### Logging and Monitoring

```typescript
import { createLogger, format, transports } from "winston";

const logger = createLogger({
  level: process.env.LOG_LEVEL || "info",
  format: format.combine(
    format.timestamp(),
    format.errors({ stack: true }),
    format.json()
  ),
  transports: [
    new transports.File({ filename: "error.log", level: "error" }),
    new transports.File({ filename: "combined.log" })
  ]
});

// Add console logging in development
if (process.env.NODE_ENV !== "production") {
  logger.add(new transports.Console({
    format: format.simple()
  }));
}

// Logging middleware for tools
function withLogging<T extends any[], R>(
  toolName: string,
  fn: (...args: T) => Promise<R>
) {
  return async (...args: T): Promise<R> => {
    const startTime = Date.now();
    logger.info(`Tool ${toolName} called`, { args });
    
    try {
      const result = await fn(...args);
      const duration = Date.now() - startTime;
      logger.info(`Tool ${toolName} completed`, { duration });
      return result;
    } catch (error) {
      const duration = Date.now() - startTime;
      logger.error(`Tool ${toolName} failed`, { 
        error: error.message, 
        duration 
      });
      throw error;
    }
  };
}
```

## Testing & Debugging

### Unit Testing with Jest

```typescript
import { describe, test, expect, beforeEach, afterEach } from "@jest/globals";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

describe("MCP Server", () => {
  let server: McpServer;

  beforeEach(() => {
    server = new McpServer({
      name: "test-server",
      version: "1.0.0"
    });
  });

  test("should register and execute tools correctly", async () => {
    // Register a test tool
    server.registerTool(
      "test-add",
      {
        title: "Test Addition",
        inputSchema: {
          a: z.number(),
          b: z.number()
        }
      },
      async ({ a, b }) => ({
        content: [{ type: "text", text: String(a + b) }]
      })
    );

    // Test tool execution (requires test client setup)
    // This is a simplified example - actual testing would require 
    // mock transport setup
  });

  test("should handle tool registration errors", () => {
    expect(() => {
      server.registerTool(
        "invalid-tool",
        {} as any, // Invalid config
        async () => ({ content: [] })
      );
    }).toThrow();
  });
});
```

### Integration Testing

```typescript
import { McpClient } from "@modelcontextprotocol/sdk/client/mcp.js";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

describe("MCP Integration", () => {
  test("client-server communication", async () => {
    // Start server
    const server = new McpServer({
      name: "test-server",
      version: "1.0.0"
    });

    server.registerTool(
      "echo",
      {
        inputSchema: { message: z.string() }
      },
      async ({ message }) => ({
        content: [{ type: "text", text: message }]
      })
    );

    const serverTransport = new StdioServerTransport();
    await server.connect(serverTransport);

    // Connect client
    const client = new McpClient({
      name: "test-client",
      version: "1.0.0"
    });

    const clientTransport = new StdioClientTransport({
      command: "node",
      args: ["./test-server.js"]
    });

    await client.connect(clientTransport);

    // Test communication
    const result = await client.callTool("echo", {
      message: "Hello, World!"
    });

    expect(result.content[0].text).toBe("Hello, World!");

    await client.close();
  });
});
```

## Production Deployment

### Docker Configuration

```dockerfile
# Dockerfile
FROM node:18-alpine

WORKDIR /app

# Copy package files
COPY package*.json ./
RUN npm ci --only=production

# Copy source code
COPY dist/ ./dist/

# Create non-root user
RUN addgroup -g 1001 -S nodejs
RUN adduser -S nodejs -u 1001

USER nodejs

EXPOSE 3000

CMD ["node", "dist/server.js"]
```

### Process Management with PM2

```javascript
// ecosystem.config.js
module.exports = {
  apps: [{
    name: 'mcp-server',
    script: 'dist/server.js',
    instances: 1, // MCP servers typically single instance
    exec_mode: 'fork',
    env: {
      NODE_ENV: 'production',
      MCP_TRANSPORT: 'http',
      PORT: 3000
    },
    error_file: './logs/err.log',
    out_file: './logs/out.log',
    log_file: './logs/combined.log',
    time: true
  }]
};
```

### Health Monitoring

```typescript
// Add health check endpoint for HTTP transport
import express from "express";

const app = express();

// Health check
app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    memory: process.memoryUsage(),
    version: process.env.MCP_SERVER_VERSION
  });
});

// Metrics endpoint
app.get('/metrics', (req, res) => {
  res.json({
    tools: Array.from(server.getRegisteredTools().keys()),
    resources: Array.from(server.getRegisteredResources().keys()),
    // Add custom metrics
  });
});
```

This comprehensive guide covers all aspects of implementing MCP servers and clients using the TypeScript SDK, from basic setup to production deployment. The examples demonstrate best practices for type safety, error handling, testing, and scalability.