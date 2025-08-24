/**
 * Tenderly API Client
 * Main client class for interacting with Tenderly blockchain development platform
 */

import { TenderlyHTTPClient } from './http';
import type { TenderlyConfig } from '../core/config';
import type { TransactionSimulation, TransactionTrace } from '../simulation/types';
import type {
  SimulationRequest,
  SimulationResponse,
  TraceResponse,
  RPCRequest,
  RPCResponse
} from './api-types';
import {
  createSimulationRequest,
  createRPCRequest,
  transformSimulationResponse,
  transformTraceResponse
} from './api-types';

/**
 * Rate limiter implementation for API requests
 */
class RateLimiter {
  private requests: number[] = [];
  private readonly maxRequests: number;
  private readonly windowMs: number;

  constructor(maxRequests: number = 60, windowMs: number = 60000) {
    this.maxRequests = maxRequests;
    this.windowMs = windowMs;
  }

  /**
   * Check if a request can be made
   */
  async checkLimit(): Promise<void> {
    const now = Date.now();
    
    // Remove old requests outside the window
    this.requests = this.requests.filter(time => now - time < this.windowMs);
    
    // Check if we've exceeded the limit
    if (this.requests.length >= this.maxRequests) {
      throw new Error(`Rate limit exceeded: ${this.maxRequests} requests per ${this.windowMs / 1000} seconds`);
    }
    
    // Add the current request
    this.requests.push(now);
  }

  /**
   * Reset the rate limiter
   */
  reset(): void {
    this.requests = [];
  }
}

/**
 * Main client for Tenderly API interactions
 */
export class TenderlyClient {
  private readonly httpClient: TenderlyHTTPClient;
  readonly config: TenderlyConfig;
  readonly rateLimiter: RateLimiter;
  private requestIdCounter: number = 0;

  /**
   * Create a new TenderlyClient instance
   * @param config - Tenderly configuration object
   */
  constructor(config: TenderlyConfig) {
    this.config = config;
    this.httpClient = new TenderlyHTTPClient(config);
    this.rateLimiter = new RateLimiter(60, 60000); // 60 requests per minute
  }

  /**
   * Simulate a transaction on Tenderly
   * @param params - Simulation request parameters
   * @returns Transaction simulation result
   */
  async simulateTransaction(params: SimulationRequest): Promise<TransactionSimulation> {
    // Apply rate limiting
    await this.rateLimiter.checkLimit();

    // Validate request
    const validatedRequest = createSimulationRequest(params);

    // Build API path
    const path = `${this.httpClient.getAccountProjectPath()}/simulate`;

    try {
      // Make API request
      const response = await this.httpClient.post<SimulationResponse>(path, validatedRequest);
      
      // Transform response to domain model
      return transformSimulationResponse(response.data, params.network_id);
    } catch (error) {
      // Re-throw with context
      throw this.wrapError(error, 'Failed to simulate transaction');
    }
  }

  /**
   * Get transaction trace from Tenderly
   * @param hash - Transaction hash
   * @param network - Network name
   * @returns Transaction trace information
   */
  async traceTransaction(hash: string, network: string): Promise<TransactionTrace> {
    // Apply rate limiting
    await this.rateLimiter.checkLimit();

    // Validate transaction hash format
    const hashRegex = /^0x[a-fA-F0-9]{64}$/;
    if (!hashRegex.test(hash)) {
      throw new Error(`Invalid transaction hash: ${hash}`);
    }

    // Build API path
    const path = `${this.httpClient.getAccountProjectPath()}/transactions/${hash}/trace`;

    try {
      // Make API request
      const response = await this.httpClient.get<TraceResponse>(path);
      
      // Transform response to domain model
      return transformTraceResponse(response.data, network);
    } catch (error: any) {
      // Handle not found specially
      if (error?.response?.status === 404) {
        throw new Error(`Transaction not found: ${hash}`);
      }
      // Re-throw with context
      throw this.wrapError(error, 'Failed to trace transaction');
    }
  }

  /**
   * Get transaction details from blockchain
   * @param hash - Transaction hash
   * @param network - Network name
   * @returns Transaction details
   */
  async getTransaction(hash: string, network: string): Promise<any> {
    // Use RPC call to get transaction by hash
    return await this.rpcCall('eth_getTransactionByHash', [hash], network);
  }

  /**
   * Make an RPC call through Tenderly
   * @param method - RPC method name
   * @param params - Method parameters
   * @param network - Network to execute on
   * @returns RPC result
   */
  async rpcCall(method: string, params: unknown[], network: string): Promise<unknown> {
    // Apply rate limiting
    await this.rateLimiter.checkLimit();

    // Create RPC request
    const rpcRequest: RPCRequest = createRPCRequest({
      method,
      params,
      id: ++this.requestIdCounter,
      jsonrpc: '2.0'
    });

    // Build API path
    const path = `${this.httpClient.getAccountProjectPath()}/rpc`;

    try {
      // Make API request
      const response = await this.httpClient.post<RPCResponse>(path, rpcRequest);
      
      // Check for RPC error
      if (response.data.error) {
        throw new Error(response.data.error.message || 'RPC call failed');
      }
      
      return response.data.result;
    } catch (error) {
      // Re-throw with context
      throw this.wrapError(error, `RPC call failed: ${method}`);
    }
  }

  /**
   * Check if the Tenderly API is healthy
   * @returns True if API is responding, false otherwise
   */
  async checkHealth(): Promise<boolean> {
    try {
      const response = await this.httpClient.get('/health');
      return response.status === 200;
    } catch {
      return false;
    }
  }

  /**
   * Wrap errors with additional context
   * @param error - Original error
   * @param message - Context message
   * @returns Wrapped error
   */
  private wrapError(error: any, message: string): Error {
    if (error instanceof Error) {
      const wrappedError = new Error(`${message}: ${error.message}`);
      wrappedError.stack = error.stack;
      return wrappedError;
    }
    return new Error(`${message}: ${String(error)}`);
  }

}