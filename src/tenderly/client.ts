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
   * Get transaction details with multiple fallbacks
   * @param hash - Transaction hash
   * @param network - Network name
   * @returns Transaction data (Tenderly trace > Node RPC > Public RPC)
   */
  async getTransaction(hash: string, network: string): Promise<any> {
    // Apply rate limiting
    await this.rateLimiter.checkLimit();

    // Validate transaction hash format
    const hashRegex = /^0x[a-fA-F0-9]{64}$/;
    if (!hashRegex.test(hash)) {
      throw new Error(`Invalid transaction hash: ${hash}`);
    }

    // First try Tenderly's transaction endpoint for rich trace data
    const path = `${this.httpClient.getAccountProjectPath()}/transactions/${hash}`;

    try {
      const response = await this.httpClient.get<any>(path);
      // Return rich Tenderly trace data if available
      return {
        source: 'tenderly_trace',
        ...response.data
      };
    } catch (error: any) {
      // If not found in Tenderly, try Node RPC if available
      if (error?.statusCode === 404 || error?.response?.status === 404) {
        // Check if we have Node RPC key for this network
        const nodeRpcKey = this.config.nodeRpcKeys?.[network.toLowerCase()];
        if (nodeRpcKey) {
          try {
            const result = await this.rpcCall('eth_getTransactionByHash', [hash], network);
            return {
              source: 'tenderly_node_rpc',
              ...result
            };
          } catch (rpcError: any) {
            // If Node RPC fails, fall back to public RPC
            return await this.getTransactionFromPublicRPC(hash, network);
          }
        } else {
          // No Node RPC key, go directly to public RPC fallback
          return await this.getTransactionFromPublicRPC(hash, network);
        }
      }
      // Re-throw other errors
      throw this.wrapError(error, 'Failed to get transaction details');
    }
  }

  /**
   * Get transaction from public RPC as fallback
   * @param hash - Transaction hash
   * @param network - Network name
   * @returns Basic transaction data from public RPC
   */
  private async getTransactionFromPublicRPC(hash: string, network: string): Promise<any> {
    // Map network names to public RPC endpoints
    const publicRpcUrls: Record<string, string> = {
      'mainnet': 'https://ethereum.publicnode.com',
      'ethereum': 'https://ethereum.publicnode.com',
      'sepolia': 'https://ethereum-sepolia.publicnode.com',
      'goerli': 'https://ethereum-goerli.publicnode.com'
    };

    const rpcUrl = publicRpcUrls[network.toLowerCase()] || publicRpcUrls['mainnet'];

    const rpcRequest = {
      jsonrpc: '2.0',
      method: 'eth_getTransactionByHash',
      params: [hash],
      id: 1
    };

    try {
      const response = await fetch(rpcUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(rpcRequest)
      });

      if (!response.ok) {
        throw new Error(`Public RPC failed: ${response.status} ${response.statusText}`);
      }

      const data = await response.json();
      
      if (data.error) {
        throw new Error(data.error.message || 'Public RPC call failed');
      }

      if (!data.result) {
        throw new Error(`Transaction not found: ${hash}`);
      }

      // Return basic transaction data with source indicator
      return {
        source: 'public_rpc',
        hash: data.result.hash,
        blockHash: data.result.blockHash,
        blockNumber: data.result.blockNumber,
        from: data.result.from,
        to: data.result.to,
        value: data.result.value,
        gas: data.result.gas,
        gasPrice: data.result.gasPrice,
        maxFeePerGas: data.result.maxFeePerGas,
        maxPriorityFeePerGas: data.result.maxPriorityFeePerGas,
        input: data.result.input,
        nonce: data.result.nonce,
        transactionIndex: data.result.transactionIndex,
        type: data.result.type,
        chainId: data.result.chainId,
        note: 'Basic transaction data from public RPC. For detailed tracing, import to Tenderly project.'
      };
    } catch (error) {
      throw this.wrapError(error, `Failed to get transaction from public RPC`);
    }
  }

  /**
   * Allowed RPC methods - whitelist approach for security
   */
  private static readonly ALLOWED_RPC_METHODS = new Set([
    'eth_getBalance',
    'eth_getTransactionCount', 
    'eth_getCode',
    'eth_getTransactionByHash',
    'eth_getTransactionReceipt',
    'eth_blockNumber',
    'eth_getBlockByNumber',
    'eth_getBlockByHash',
    'eth_getLogs',
    'eth_call',
    'eth_estimateGas',
    'net_version',
    'web3_clientVersion',
    'eth_chainId'
  ]);

  /**
   * Ethereum address validation regex
   */
  private static readonly ETH_ADDRESS_REGEX = /^0x[a-fA-F0-9]{40}$/;

  /**
   * Transaction hash validation regex  
   */
  private static readonly TX_HASH_REGEX = /^0x[a-fA-F0-9]{64}$/;

  /**
   * Hex string validation regex
   */
  private static readonly HEX_REGEX = /^0x[a-fA-F0-9]*$/;

  /**
   * Sanitize RPC call inputs to prevent injection attacks
   */
  private sanitizeRPCInputs(method: string, params: unknown[], network: string): void {
    // Method name validation - whitelist approach
    if (!TenderlyClient.ALLOWED_RPC_METHODS.has(method)) {
      throw new Error(`RPC method '${method}' is not allowed for security reasons`);
    }

    // Network validation
    if (!network || typeof network !== 'string' || !/^[a-zA-Z0-9]+$/.test(network)) {
      throw new Error(`Invalid network name: ${network}`);
    }

    // Parameter validation based on method type
    if (!Array.isArray(params)) {
      throw new Error('RPC params must be an array');
    }

    // Method-specific parameter validation
    switch (method) {
      case 'eth_getBalance':
      case 'eth_getTransactionCount':
      case 'eth_getCode':
        if (params.length < 2) break; // Allow incomplete params for some calls
        if (typeof params[0] === 'string' && !TenderlyClient.ETH_ADDRESS_REGEX.test(params[0])) {
          throw new Error(`Invalid Ethereum address: ${params[0]}`);
        }
        break;

      case 'eth_getTransactionByHash':
      case 'eth_getTransactionReceipt':
        if (params.length > 0 && typeof params[0] === 'string' && !TenderlyClient.TX_HASH_REGEX.test(params[0])) {
          throw new Error(`Invalid transaction hash: ${params[0]}`);
        }
        break;

      case 'eth_getBlockByNumber':
      case 'eth_getBlockByHash':
        if (params.length > 0) {
          const blockParam = params[0];
          if (typeof blockParam === 'string' && 
              blockParam !== 'latest' && 
              blockParam !== 'earliest' && 
              blockParam !== 'pending' &&
              !/^0x[a-fA-F0-9]+$/.test(blockParam)) {
            throw new Error(`Invalid block parameter: ${blockParam}`);
          }
        }
        break;

      case 'eth_call':
      case 'eth_estimateGas':
        if (params.length > 0 && typeof params[0] === 'object' && params[0] !== null) {
          const callObj = params[0] as Record<string, unknown>;
          if (callObj.to && typeof callObj.to === 'string' && !TenderlyClient.ETH_ADDRESS_REGEX.test(callObj.to)) {
            throw new Error(`Invalid 'to' address in call object: ${callObj.to}`);
          }
          if (callObj.from && typeof callObj.from === 'string' && !TenderlyClient.ETH_ADDRESS_REGEX.test(callObj.from)) {
            throw new Error(`Invalid 'from' address in call object: ${callObj.from}`);
          }
          if (callObj.data && typeof callObj.data === 'string' && !TenderlyClient.HEX_REGEX.test(callObj.data)) {
            throw new Error(`Invalid hex data in call object: ${callObj.data}`);
          }
        }
        break;
    }

    // General parameter sanitization
    for (let i = 0; i < params.length; i++) {
      const param = params[i];
      if (typeof param === 'string') {
        // Check for potential injection patterns
        if (param.includes('\\') || param.includes('${') || param.includes('`')) {
          throw new Error(`Potentially unsafe parameter detected at index ${i}: ${param}`);
        }
        // Limit parameter length to prevent DoS
        if (param.length > 10000) {
          throw new Error(`Parameter at index ${i} exceeds maximum length`);
        }
      }
    }
  }

  /**
   * Make an RPC call through Tenderly Node RPC
   * @param method - RPC method name
   * @param params - Method parameters
   * @param network - Network to execute on
   * @returns RPC result
   */
  async rpcCall(method: string, params: unknown[], network: string): Promise<unknown> {
    // Input sanitization - prevents injection attacks
    this.sanitizeRPCInputs(method, params, network);

    // Apply rate limiting
    await this.rateLimiter.checkLimit();

    // Create RPC request
    const rpcRequest: RPCRequest = createRPCRequest({
      method,
      params,
      id: ++this.requestIdCounter,
      jsonrpc: '2.0'
    });

    // Get the appropriate Node RPC key for the network
    const nodeRpcKey = this.config.nodeRpcKeys?.[network.toLowerCase()];
    if (!nodeRpcKey) {
      throw new Error(`No Node RPC key configured for network: ${network}`);
    }

    // Use Node RPC endpoint directly
    const nodeRpcUrl = `https://${network}.gateway.tenderly.co/${nodeRpcKey}`;

    try {
      // Make direct RPC call to Tenderly Node
      const response = await fetch(nodeRpcUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(rpcRequest)
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const data = await response.json() as RPCResponse;
      
      // Check for RPC error
      if (data.error) {
        throw new Error(data.error.message || 'RPC call failed');
      }
      
      return data.result;
    } catch (error) {
      // Re-throw with context
      throw this.wrapError(error, `RPC call failed: ${method}`);
    }
  }

  /**
   * Get contract information from Tenderly
   * @param address - Contract address
   * @param network - Network ID or name
   * @returns Contract information
   */
  async getContract(address: string, network: string): Promise<any> {
    try {
      const networkId = this.resolveNetworkId(network);
      const endpoint = `/api/v1/account/${this.config.account}/project/${this.config.project}/contracts/${networkId}:${address}`;
      
      const response = await this.httpClient.get(endpoint);
      return response.data;
    } catch (error: any) {
      if (error.response?.status === 404) {
        // Contract not found in project
        throw error;
      }
      throw this.wrapError(error, `Failed to get contract ${address} on network ${network}`);
    }
  }

  /**
   * Get all contracts in the project
   * @param network - Optional network filter
   * @returns List of contracts
   */
  async getContracts(network?: string): Promise<any[]> {
    try {
      let endpoint = `/api/v1/account/${this.config.account}/project/${this.config.project}/contracts`;
      
      if (network) {
        const networkId = this.resolveNetworkId(network);
        endpoint += `?network_id=${networkId}`;
      }
      
      const response = await this.httpClient.get(endpoint);
      return response.data?.contracts || [];
    } catch (error: any) {
      if (error.response?.status === 404) {
        // No contracts found
        return [];
      }
      throw this.wrapError(error, 'Failed to get contracts from project');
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

  /**
   * Map network names to network IDs
   * @param network - Network name
   * @returns Network ID
   */
  private getNetworkId(network: string): string {
    const networkMap: Record<string, string> = {
      'mainnet': '1',
      'ethereum': '1',
      'eth': '1',
      'goerli': '5',
      'sepolia': '11155111',
      'polygon': '137',
      'matic': '137',
      'arbitrum': '42161',
      'optimism': '10',
      'base': '8453',
      'avalanche': '43114',
      'bsc': '56',
      'binance': '56'
    };
    
    return networkMap[network.toLowerCase()] || '1';
  }

  /**
   * Get transaction trace from Tenderly using public API
   * @param hash - Transaction hash
   * @param network - Network name
   * @returns Transaction trace information
   */
  async getTransactionTrace(hash: string, network: string): Promise<any> {
    // Apply rate limiting
    await this.rateLimiter.checkLimit();

    // Validate transaction hash format
    const hashRegex = /^0x[a-fA-F0-9]{64}$/;
    if (!hashRegex.test(hash)) {
      throw new Error(`Invalid transaction hash: ${hash}`);
    }

    // Use the public API endpoint which works for any transaction
    const networkId = this.getNetworkId(network);
    const path = `/api/v1/public-contract/${networkId}/tx/${hash}`;

    try {
      // Make API request to public endpoint
      const response = await this.httpClient.get<any>(path);
      
      // Transform the call_trace array into our TransactionTrace format
      const data = response.data;
      
      // Check if transaction exists
      if (!data || !data.hash) {
        throw new Error(`Transaction not found: ${hash}`);
      }
      
      // Transform call_trace array to CallFrame format
      const callTree = (data.call_trace || []).map((trace: any) => ({
        type: trace.call_type || 'CALL',
        from: trace.from,
        to: trace.to || trace.address,
        value: BigInt(trace.value || '0'),
        gas: BigInt(trace.gas || '0'),
        gasUsed: BigInt(trace.gas_used || '0'),
        input: trace.input || '0x',
        output: trace.output || '0x',
        error: trace.error || null,
        depth: trace.trace_address?.length || 0,
        calls: [] // Sub-calls would need to be reconstructed from flat list
      }));
      
      // Create gas analysis
      const gasAnalysis = {
        totalGas: BigInt(data.gas || '0'),
        gasUsed: BigInt(data.gas_used || '0'),
        gasPrice: BigInt(data.gas_price || '0'),
        gasCost: BigInt(data.gas_used || '0') * BigInt(data.gas_price || '0'),
        gasRefund: BigInt('0'),
        breakdown: []
      };
      
      // Create transaction trace
      return {
        transactionHash: data.hash,
        network: network,
        blockNumber: parseInt(data.block_number || '0', 16),
        blockHash: data.block_hash,
        timestamp: new Date(parseInt(data.timestamp || '0') * 1000),
        gasAnalysis: gasAnalysis,
        callTree: callTree,
        steps: [], // Would need to process traces for detailed steps
        status: data.status === true || data.status === '0x1',
        error: data.status ? null : 'Transaction failed'
      };
    } catch (error: any) {
      // Handle not found specially
      if (error?.response?.status === 404) {
        throw new Error(`Transaction not found: ${hash}`);
      }
      // Re-throw with context
      throw this.wrapError(error, 'Failed to get transaction trace');
    }
  }
}
