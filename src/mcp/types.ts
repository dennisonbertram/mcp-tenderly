/**
 * Type definitions for MCP server implementation
 */

import { z } from 'zod';

// Server Configuration
export const MCPServerConfigSchema = z.object({
  name: z.string(),
  version: z.string(),
  description: z.string().default('MCP server for Tenderly blockchain analysis'),
  tenderly: z.object({
    accessKey: z.string(),
    accountId: z.string(),
    projectId: z.string(),
    apiBaseUrl: z.string().default('https://api.tenderly.co'),
    nodeBaseUrl: z.string().default('https://rpc.tenderly.co'),
    nodeRpcKeys: z.record(z.string()).optional(),
  }),
  cache: z.object({
    ttl: z.number().default(3600),
    maxSize: z.number().default(100),
    persistPath: z.string().optional(),
  }).default({
    ttl: 3600,
    maxSize: 100,
  }),
  logging: z.object({
    level: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
    format: z.enum(['json', 'text']).default('json'),
  }).default({
    level: 'info',
    format: 'json',
  }),
  rateLimiting: z.object({
    maxRequests: z.number().default(100),
    windowMs: z.number().default(60000),
  }).default({
    maxRequests: 100,
    windowMs: 60000,
  }),
});

export type MCPServerConfig = z.infer<typeof MCPServerConfigSchema>;

// Resource Types
export const MCPResourceSchema = z.object({
  type: z.enum(['network', 'transaction', 'simulation', 'trace', 'report', 'cache']),
  id: z.string(),
  uri: z.string(),
  name: z.string(),
  description: z.string().optional(),
  mimeType: z.string(),
  data: z.any(),
});

export type MCPResource = z.infer<typeof MCPResourceSchema>;

// Tool Types
export const MCPToolSchema = z.object({
  name: z.string(),
  description: z.string(),
  inputSchema: z.any(), // ZodSchema
  handler: z.function().args(z.any()).returns(z.promise(z.any())),
});

export type MCPTool = z.infer<typeof MCPToolSchema>;

// Prompt Types
export const PromptArgumentSchema = z.object({
  name: z.string(),
  description: z.string(),
  required: z.boolean(),
  default: z.string().optional(),
});

export const MCPPromptSchema = z.object({
  name: z.string(),
  title: z.string(),
  description: z.string(),
  arguments: z.array(PromptArgumentSchema),
  template: z.string(),
});

export type MCPPrompt = z.infer<typeof MCPPromptSchema>;

// Resource Templates
export const ResourceTemplateSchema = z.object({
  uriTemplate: z.string(),
  parameters: z.array(z.string()),
  handler: z.function().args(z.record(z.string())).returns(z.promise(MCPResourceSchema)),
});

export type ResourceTemplate = z.infer<typeof ResourceTemplateSchema>;

// Tool Request/Response
export const ToolRequestSchema = z.object({
  tool: z.string(),
  params: z.record(z.any()),
});

export type ToolRequest = z.infer<typeof ToolRequestSchema>;

export const ToolResponseSchema = z.discriminatedUnion('success', [
  z.object({
    success: z.literal(true),
    data: z.any(),
  }),
  z.object({
    success: z.literal(false),
    error: z.string(),
  }),
]);

export type ToolResponse = z.infer<typeof ToolResponseSchema>;

// Network configuration for resources
export interface NetworkConfig {
  chainId: number;
  name: string;
  displayName: string;
  rpcUrl: string;
  explorerUrl?: string;
  nativeCurrency?: {
    name: string;
    symbol: string;
    decimals: number;
  };
}

// Supported networks
export const SUPPORTED_NETWORKS: Record<string, NetworkConfig> = {
  'mainnet': {
    chainId: 1,
    name: 'mainnet',
    displayName: 'Ethereum Mainnet',
    rpcUrl: 'https://rpc.tenderly.co/fork/mainnet',
    explorerUrl: 'https://etherscan.io',
    nativeCurrency: {
      name: 'Ether',
      symbol: 'ETH',
      decimals: 18,
    },
  },
  'sepolia': {
    chainId: 11155111,
    name: 'sepolia',
    displayName: 'Sepolia Testnet',
    rpcUrl: 'https://rpc.tenderly.co/fork/sepolia',
    explorerUrl: 'https://sepolia.etherscan.io',
    nativeCurrency: {
      name: 'Sepolia Ether',
      symbol: 'SEP',
      decimals: 18,
    },
  },
  'polygon': {
    chainId: 137,
    name: 'polygon',
    displayName: 'Polygon',
    rpcUrl: 'https://rpc.tenderly.co/fork/polygon',
    explorerUrl: 'https://polygonscan.com',
    nativeCurrency: {
      name: 'MATIC',
      symbol: 'MATIC',
      decimals: 18,
    },
  },
  'arbitrum': {
    chainId: 42161,
    name: 'arbitrum',
    displayName: 'Arbitrum One',
    rpcUrl: 'https://rpc.tenderly.co/fork/arbitrum',
    explorerUrl: 'https://arbiscan.io',
    nativeCurrency: {
      name: 'Ether',
      symbol: 'ETH',
      decimals: 18,
    },
  },
  'optimism': {
    chainId: 10,
    name: 'optimism',
    displayName: 'Optimism',
    rpcUrl: 'https://rpc.tenderly.co/fork/optimism',
    explorerUrl: 'https://optimistic.etherscan.io',
    nativeCurrency: {
      name: 'Ether',
      symbol: 'ETH',
      decimals: 18,
    },
  },
  'base': {
    chainId: 8453,
    name: 'base',
    displayName: 'Base',
    rpcUrl: 'https://rpc.tenderly.co/fork/base',
    explorerUrl: 'https://basescan.org',
    nativeCurrency: {
      name: 'Ether',
      symbol: 'ETH',
      decimals: 18,
    },
  },
};

// MCP Protocol Messages
export interface MCPMessage {
  jsonrpc: '2.0';
  id?: string | number;
}

export interface MCPRequest extends MCPMessage {
  method: string;
  params?: any;
}

export interface MCPResponse extends MCPMessage {
  result?: any;
  error?: {
    code: number;
    message: string;
    data?: any;
  };
}

// MCP Error Codes
export enum MCPErrorCode {
  ParseError = -32700,
  InvalidRequest = -32600,
  MethodNotFound = -32601,
  InvalidParams = -32602,
  InternalError = -32603,
  ServerError = -32000,
  NetworkError = -32001,
  RateLimitError = -32002,
  AuthenticationError = -32003,
  ResourceNotFound = -32004,
  ToolExecutionError = -32005,
}

// MCP Error Class
export class MCPError extends Error {
  constructor(
    public code: MCPErrorCode,
    message: string,
    public data?: any
  ) {
    super(message);
    this.name = 'MCPError';
  }

  toJSON() {
    return {
      code: this.code,
      message: this.message,
      data: this.data,
    };
  }
}

// Progress reporting for long operations
export interface ProgressReport {
  operation: string;
  current: number;
  total: number;
  message?: string;
  percentage: number;
}

// Batch operation support
export interface BatchRequest {
  requests: ToolRequest[];
  parallel?: boolean;
  continueOnError?: boolean;
}

export interface BatchResponse {
  results: ToolResponse[];
  errors: MCPError[];
  successCount: number;
  failureCount: number;
}

// Export all types
export interface PromptArgument {
  name: string;
  description: string;
  required: boolean;
  default?: string;
}