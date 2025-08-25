/**
 * Main MCP server implementation
 */

import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { Transport } from '@modelcontextprotocol/sdk/shared/transport.js';
import {
  MCPServerConfig,
  MCPServerConfigSchema,
  MCPResource,
  MCPTool,
  MCPPrompt,
  ToolRequest,
  ToolResponse,
  MCPError,
  MCPErrorCode,
  BatchRequest,
  BatchResponse,
  ProgressReport,
  ResourceTemplate,
  SUPPORTED_NETWORKS,
} from './types.js';
import {
  ListToolsRequestSchema,
  CallToolRequestSchema,
  Tool,
  ListPromptsRequestSchema,
  GetPromptRequestSchema,
  Prompt,
  ListResourcesRequestSchema,
  ReadResourceRequestSchema,
  Resource,
} from '@modelcontextprotocol/sdk/types.js';
import { TenderlyClient } from '../tenderly/client.js';
import { CacheManager } from '../cache/manager.js';
import { SimulationEngine } from '../simulation/engine.js';
import { TraceAnalyzer } from '../tracing/analyzer.js';
import { ReportGenerator } from '../reporting/generator.js';
import { registerResources } from './resources.js';
import { registerTools } from './tools.js';
import { registerPrompts } from './prompts.js';
import winston from 'winston';
import { z } from 'zod';

export class MCPServer {
  private server: Server;
  private config: MCPServerConfig;
  private tenderlyClient: TenderlyClient;
  private cacheManager: CacheManager;
  private simulationEngine: SimulationEngine;
  private traceAnalyzer: TraceAnalyzer;
  private reportGenerator: ReportGenerator;
  private logger: winston.Logger;
  private running: boolean = false;
  private resources: Map<string, MCPResource> = new Map();
  private resourceTemplates: ResourceTemplate[] = [];
  private tools: Map<string, MCPTool> = new Map();
  private prompts: Map<string, MCPPrompt> = new Map();
  private progressListeners: ((report: ProgressReport) => void)[] = [];
  private requestCounts: Map<string, number> = new Map();
  private rateLimitWindow: number = 60000; // 1 minute

  constructor(config: MCPServerConfig) {
    // Validate configuration
    this.config = MCPServerConfigSchema.parse(config);
    
    // Initialize logger
    this.logger = winston.createLogger({
      level: this.config.logging.level,
      format: this.config.logging.format === 'json' 
        ? winston.format.json()
        : winston.format.simple(),
      transports: [
        new winston.transports.Console(),
      ],
    });

    // Initialize MCP server
    this.server = new Server(
      {
        name: this.config.name,
        version: this.config.version,
      },
      {
        capabilities: {
          resources: {},
          tools: {},
          prompts: {},
        },
      }
    );

    // Initialize components (will be created on start)
    this.tenderlyClient = null as any;
    this.cacheManager = null as any;
    this.simulationEngine = null as any;
    this.traceAnalyzer = null as any;
    this.reportGenerator = null as any;
  }

  async start(): Promise<void> {
    if (this.running) {
      throw new Error('Server is already running');
    }

    try {
      // Validate API key
      if (!this.config.tenderly.accessKey) {
        throw new Error('Tenderly API key is required');
      }

      // Initialize components
      await this.initializeComponents();

      // Register all resources, tools, and prompts
      await this.registerAll();

      // Start rate limit cleanup
      this.startRateLimitCleanup();

      this.running = true;
      this.logger.info('MCP Server started successfully', {
        name: this.config.name,
        version: this.config.version,
      });
    } catch (error) {
      this.logger.error('Failed to start MCP Server', error);
      throw error;
    }
  }

  async stop(): Promise<void> {
    if (!this.running) {
      return;
    }

    this.running = false;
    this.logger.info('MCP Server stopped');
  }

  async restart(): Promise<void> {
    await this.stop();
    await this.start();
  }

  async shutdown(): Promise<void> {
    await this.stop();
    
    // Cleanup resources
    if (this.cacheManager) {
      await this.cacheManager.shutdown();
    }

    this.logger.info('MCP Server shut down completely');
  }

  private async initializeComponents(): Promise<void> {
    // Initialize Tenderly client using correct configuration
    this.tenderlyClient = new TenderlyClient({
      accessKey: this.config.tenderly.accessKey,
      accountId: this.config.tenderly.accountId,
      projectId: this.config.tenderly.projectId,
      apiBaseUrl: this.config.tenderly.apiBaseUrl,
      nodeBaseUrl: this.config.tenderly.nodeBaseUrl,
    });

    // Initialize cache manager
    this.cacheManager = new CacheManager({
      defaultTTL: this.config.cache.ttl,
      maxEntries: this.config.cache.maxSize,
      persistentPath: this.config.cache.persistPath,
      enableAnalytics: true,
      enableCompression: true,
      enableBackgroundCleanup: true,
    });

    // Initialize analysis engines
    this.simulationEngine = new SimulationEngine(this.tenderlyClient);
    this.traceAnalyzer = new TraceAnalyzer(this.tenderlyClient, this.cacheManager);
    
    this.reportGenerator = new ReportGenerator();
  }

  private async registerAll(): Promise<void> {
    // Register resources
    await registerResources(this);

    // Register tools
    registerTools(this);

    // Register prompts
    registerPrompts(this);

    // Set up MCP protocol handlers for tools, prompts, and resources
    this.setupProtocolHandlers();
  }

  /**
   * Convert Zod schema to JSON Schema format
   */
  private zodToJsonSchema(zodSchema: z.ZodSchema<any>): any {
    // This is a simplified conversion - in production, you might want to use
    // a library like zod-to-json-schema for more complete conversion
    if (zodSchema instanceof z.ZodObject) {
      const shape = (zodSchema as any).shape || {};
      const properties: Record<string, any> = {};
      const required: string[] = [];
      
      for (const [key, value] of Object.entries(shape)) {
        const zodField = value as z.ZodSchema<any>;
        
        // Check if field is required (not optional)
        if (!(zodField instanceof z.ZodOptional)) {
          required.push(key);
        }
        
        // Convert field type to JSON Schema
        properties[key] = this.zodFieldToJsonSchema(zodField);
      }
      
      return {
        type: 'object',
        properties,
        required: required.length > 0 ? required : undefined,
      };
    }
    
    // Fallback for non-object schemas
    return {
      type: 'object',
      additionalProperties: true,
    };
  }

  /**
   * Convert individual Zod field to JSON Schema property
   */
  private zodFieldToJsonSchema(zodField: z.ZodSchema<any>): any {
    // Handle optional fields
    if (zodField instanceof z.ZodOptional) {
      return this.zodFieldToJsonSchema(zodField._def.innerType);
    }
    
    // Handle default fields
    if (zodField instanceof z.ZodDefault) {
      const schema = this.zodFieldToJsonSchema((zodField as any)._def.innerType);
      schema.default = (zodField as any)._def.defaultValue();
      return schema;
    }
    
    // Handle basic types
    if (zodField instanceof z.ZodString) {
      return { type: 'string' };
    }
    if (zodField instanceof z.ZodNumber) {
      return { type: 'number' };
    }
    if (zodField instanceof z.ZodBoolean) {
      return { type: 'boolean' };
    }
    if (zodField instanceof z.ZodArray) {
      return {
        type: 'array',
        items: this.zodFieldToJsonSchema((zodField as any)._def.type),
      };
    }
    if (zodField instanceof z.ZodObject) {
      return this.zodToJsonSchema(zodField);
    }
    if (zodField instanceof z.ZodEnum) {
      return {
        type: 'string',
        enum: (zodField as any)._def.values,
      };
    }
    if (zodField instanceof z.ZodUnion) {
      const types = (zodField as any)._def.options.map((opt: z.ZodSchema<any>) => 
        this.zodFieldToJsonSchema(opt)
      );
      return { oneOf: types };
    }
    if (zodField instanceof z.ZodAny) {
      return {};
    }
    
    // Default fallback
    return { type: 'string' };
  }

  /**
   * Set up MCP protocol handlers for tools, prompts, and resources
   */
  private setupProtocolHandlers(): void {
    this.setupToolHandlers();
    this.setupPromptHandlers();
    this.setupResourceHandlers();
  }

  /**
   * Set up MCP protocol handlers for tools/list and tools/call
   */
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

      return {
        tools: sdkTools,
      };
    });

    // Handle tools/call request
    this.server.setRequestHandler(CallToolRequestSchema, async (request) => {
      const { name, arguments: args } = request.params;
      
      try {
        // Execute the tool using our existing executeTool method
        const result = await this.executeTool(name, args || {});
        
        if (result.success) {
          // Return the result in the expected format
          return {
            content: [
              {
                type: 'text' as const,
                text: typeof result.data === 'string' 
                  ? result.data 
                  : JSON.stringify(result.data, (key, value) => 
                      typeof value === 'bigint' ? value.toString() : value, 2),
              },
            ],
          };
        } else {
          // Return error as text content
          return {
            content: [
              {
                type: 'text' as const,
                text: `Error: ${result.error}`,
              },
            ],
            isError: true,
          };
        }
      } catch (error: any) {
        this.logger.error(`Tool execution failed: ${name}`, error);
        return {
          content: [
            {
              type: 'text' as const,
              text: `Error executing tool '${name}': ${error.message || 'Unknown error'}`,
            },
          ],
          isError: true,
        };
      }
    });
  }

  /**
   * Set up MCP protocol handlers for prompts/list and prompts/get
   */
  private setupPromptHandlers(): void {
    // Handle prompts/list request
    this.server.setRequestHandler(ListPromptsRequestSchema, async () => {
      const prompts = this.listPrompts();
      
      // Convert our MCPPrompt format to the SDK's Prompt format
      const sdkPrompts: Prompt[] = prompts.map(prompt => ({
        name: prompt.name,
        description: prompt.description,
        arguments: prompt.arguments?.map(arg => ({
          name: arg.name,
          description: arg.description,
          required: arg.required,
        })) || [],
      }));

      return {
        prompts: sdkPrompts,
      };
    });

    // Handle prompts/get request
    this.server.setRequestHandler(GetPromptRequestSchema, async (request) => {
      const { name, arguments: args } = request.params;
      
      try {
        const prompt = this.getPrompt(name);
        if (!prompt) {
          throw new Error(`Prompt '${name}' not found`);
        }

        // Render the prompt with provided arguments
        const rendered = await this.renderPrompt(name, args || {});
        
        return {
          description: prompt.description,
          messages: [
            {
              role: 'user' as const,
              content: {
                type: 'text' as const,
                text: rendered,
              },
            },
          ],
        };
      } catch (error: any) {
        this.logger.error(`Prompt retrieval failed: ${name}`, error);
        throw error;
      }
    });
  }

  /**
   * Set up MCP protocol handlers for resources/list and resources/read
   */
  private setupResourceHandlers(): void {
    // Handle resources/list request
    this.server.setRequestHandler(ListResourcesRequestSchema, async () => {
      const resources = await this.listResources();
      
      // Convert our MCPResource format to the SDK's Resource format
      const sdkResources: Resource[] = resources.map(resource => ({
        uri: resource.uri,
        name: resource.name,
        description: resource.description,
        mimeType: resource.mimeType,
      }));

      return {
        resources: sdkResources,
      };
    });

    // Handle resources/read request
    this.server.setRequestHandler(ReadResourceRequestSchema, async (request) => {
      const { uri } = request.params;
      
      try {
        const resource = await this.getResource(uri);
        if (!resource) {
          throw new Error(`Resource '${uri}' not found`);
        }

        // Get the resource content from the data field
        const content = resource.data;
        
        return {
          contents: [
            {
              uri: resource.uri,
              mimeType: resource.mimeType,
              text: typeof content === 'string' 
                ? content 
                : JSON.stringify(content, null, 2),
            },
          ],
        };
      } catch (error: any) {
        this.logger.error(`Resource read failed: ${uri}`, error);
        throw error;
      }
    });
  }

  // Resource management
  async listResources(): Promise<MCPResource[]> {
    return Array.from(this.resources.values());
  }

  async getResource(uri: string): Promise<MCPResource | null> {
    // Check static resources
    const resource = this.resources.get(uri);
    if (resource) {
      return resource;
    }

    // Check template resources
    for (const template of this.resourceTemplates) {
      const match = this.matchTemplate(uri, template.uriTemplate);
      if (match) {
        return await template.handler(match);
      }
    }

    return null;
  }

  registerResource(resource: MCPResource): void {
    this.resources.set(resource.uri, resource);
  }

  registerResourceTemplate(template: ResourceTemplate): void {
    this.resourceTemplates.push(template);
  }

  getResourceTemplates(): ResourceTemplate[] {
    return this.resourceTemplates;
  }

  // Tool management
  listTools(): MCPTool[] {
    return Array.from(this.tools.values());
  }

  registerTool(tool: MCPTool): void {
    this.tools.set(tool.name, tool);
  }

  async executeTool(toolName: string, params: any): Promise<ToolResponse> {
    // Rate limiting
    if (!this.checkRateLimit(toolName)) {
      return {
        success: false,
        error: 'Rate limit exceeded. Please try again later.',
      };
    }

    const tool = this.tools.get(toolName);
    if (!tool) {
      return {
        success: false,
        error: `Tool '${toolName}' not found`,
      };
    }

    try {
      // Validate parameters
      const validatedParams = tool.inputSchema.parse(params);
      
      // Execute tool
      const result = await tool.handler(validatedParams);
      
      return {
        success: true,
        data: result,
      };
    } catch (error: any) {
      this.logger.error(`Tool execution failed: ${toolName}`, error);
      
      if (error.name === 'ZodError') {
        return {
          success: false,
          error: `Invalid parameters: ${error.message}`,
        };
      }
      
      return {
        success: false,
        error: error.message || 'Tool execution failed',
      };
    }
  }

  async executeBatch(batch: BatchRequest): Promise<BatchResponse> {
    const results: ToolResponse[] = [];
    const errors: MCPError[] = [];
    let successCount = 0;
    let failureCount = 0;

    const executeRequest = async (request: ToolRequest) => {
      try {
        const result = await this.executeTool(request.tool, request.params);
        if (result.success) {
          successCount++;
        } else {
          failureCount++;
          if (!batch.continueOnError) {
            throw new MCPError(
              MCPErrorCode.ToolExecutionError,
              result.error || 'Tool execution failed'
            );
          }
        }
        return result;
      } catch (error: any) {
        failureCount++;
        const mcpError = new MCPError(
          MCPErrorCode.ToolExecutionError,
          error.message
        );
        errors.push(mcpError);
        
        if (!batch.continueOnError) {
          throw mcpError;
        }
        
        return {
          success: false,
          error: error.message,
        };
      }
    };

    if (batch.parallel) {
      const promises = batch.requests.map(executeRequest);
      const batchResults = await Promise.allSettled(promises);
      
      for (const result of batchResults) {
        if (result.status === 'fulfilled') {
          results.push(result.value);
        } else {
          results.push({
            success: false,
            error: result.reason.message,
          });
        }
      }
    } else {
      for (const request of batch.requests) {
        const result = await executeRequest(request);
        results.push(result);
      }
    }

    return {
      results,
      errors,
      successCount,
      failureCount,
    };
  }

  // Prompt management
  listPrompts(): MCPPrompt[] {
    return Array.from(this.prompts.values());
  }

  registerPrompt(prompt: MCPPrompt): void {
    this.prompts.set(prompt.name, prompt);
  }

  getPrompt(name: string): MCPPrompt | undefined {
    return this.prompts.get(name);
  }

  async renderPrompt(name: string, args: Record<string, string>): Promise<string> {
    const prompt = this.prompts.get(name);
    if (!prompt) {
      throw new Error(`Prompt '${name}' not found`);
    }

    let rendered = prompt.template;
    for (const [key, value] of Object.entries(args)) {
      rendered = rendered.replace(`{${key}}`, value);
    }

    return rendered;
  }

  // Progress reporting
  onProgress(listener: (report: ProgressReport) => void): void {
    this.progressListeners.push(listener);
  }

  reportProgress(report: ProgressReport): void {
    for (const listener of this.progressListeners) {
      listener(report);
    }
  }

  // Rate limiting
  private checkRateLimit(identifier: string): boolean {
    // Use a global counter for rate limiting across all tools
    const globalKey = 'global';
    const count = this.requestCounts.get(globalKey) || 0;
    if (count >= this.config.rateLimiting.maxRequests) {
      return false;
    }
    
    this.requestCounts.set(globalKey, count + 1);
    return true;
  }

  private startRateLimitCleanup(): void {
    setInterval(() => {
      this.requestCounts.clear();
    }, this.config.rateLimiting.windowMs);
  }

  // Template matching
  private matchTemplate(uri: string, template: string): Record<string, string> | null {
    const templateParts = template.split('/');
    const uriParts = uri.split('/');
    
    if (templateParts.length !== uriParts.length) {
      return null;
    }
    
    const params: Record<string, string> = {};
    
    for (let i = 0; i < templateParts.length; i++) {
      const templatePart = templateParts[i];
      const uriPart = uriParts[i];
      
      if (templatePart.startsWith('{') && templatePart.endsWith('}')) {
        const paramName = templatePart.slice(1, -1);
        params[paramName] = uriPart;
      } else if (templatePart !== uriPart) {
        return null;
      }
    }
    
    return params;
  }

  // Getters for testing
  getName(): string {
    return this.config.name;
  }

  getVersion(): string {
    return this.config.version;
  }

  getConfig(): MCPServerConfig {
    return this.config;
  }

  isRunning(): boolean {
    return this.running;
  }

  getTenderlyClient(): TenderlyClient {
    return this.tenderlyClient;
  }

  getCacheManager(): CacheManager {
    return this.cacheManager;
  }

  getSimulationEngine(): SimulationEngine {
    return this.simulationEngine;
  }

  getTraceAnalyzer(): TraceAnalyzer {
    return this.traceAnalyzer;
  }


  getReportGenerator(): ReportGenerator {
    return this.reportGenerator;
  }

  /**
   * Connect the MCP server to a transport
   * @param transport - Transport to connect to
   */
  async connect(transport: Transport): Promise<void> {
    // Start the server components first
    await this.start();
    
    // Connect the underlying MCP server to the transport
    await this.server.connect(transport);
    
    this.logger.info('MCP Server connected to transport successfully');
  }
}