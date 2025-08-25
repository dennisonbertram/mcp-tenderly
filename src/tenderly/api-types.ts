/**
 * Tenderly API Types and Transformations
 * Defines request/response interfaces for Tenderly API integration
 */

import { z } from 'zod';
import type { 
  TransactionSimulation, 
  TransactionTrace,
  AssetTransfer,
  TransactionLog,
  CallFrame,
  GasAnalysis
} from '../simulation/types';
import { 
  createTransactionSimulation,
  createAssetTransfer,
  createTransactionLog 
} from '../simulation/types';
import { 
  createTransactionTrace,
  createCallFrame,
  createGasAnalysis
} from '../tracing/types';

/**
 * Ethereum address validation regex
 */
const ethereumAddressRegex = /^0x[a-fA-F0-9]{40}$/;

/**
 * Transaction hash validation regex
 */
const transactionHashRegex = /^0x[a-fA-F0-9]{64}$/;

/**
 * Hex string validation regex
 */
const hexStringRegex = /^0x[a-fA-F0-9]*$/;

/**
 * Request to simulate a transaction on Tenderly
 */
export interface SimulationRequest {
  /** Network ID to simulate on */
  network_id: string;
  /** Transaction sender address */
  from: string;
  /** Transaction recipient address */
  to: string;
  /** Transaction input data */
  input: string;
  /** Gas limit for the transaction */
  gas?: number;
  /** Gas price in wei */
  gas_price?: string;
  /** Value to send in wei */
  value?: string;
  /** Block number to simulate at */
  block_number?: number | string;
  /** State overrides for simulation */
  state_overrides?: Record<string, any>;
  /** Whether to save the simulation */
  save?: boolean;
  /** Whether to save if simulation fails */
  save_if_fails?: boolean;
  /** Transaction hash to replay */
  tx?: string;
}

/**
 * Zod schema for SimulationRequest validation
 */
export const SimulationRequestSchema = z.object({
  network_id: z.string().min(1),
  from: z.string().regex(ethereumAddressRegex, 'Invalid Ethereum address'),
  to: z.string().regex(ethereumAddressRegex, 'Invalid Ethereum address'),
  input: z.string().regex(hexStringRegex, 'Invalid hex string'),
  gas: z.number().int().positive().optional(),
  gas_price: z.string().optional(),
  value: z.string().optional(),
  block_number: z.union([z.number(), z.string()]).optional(),
  state_overrides: z.record(z.any()).optional(),
  save: z.boolean().optional(),
  save_if_fails: z.boolean().optional(),
  tx: z.string().regex(transactionHashRegex, 'Invalid transaction hash').optional()
});

/**
 * Response from Tenderly simulation API
 */
export interface SimulationResponse {
  /** Transaction details */
  transaction: {
    hash: string;
    block_number: number;
    network_id: string;
    from: string;
    to: string;
    input: string;
    gas: number;
    gas_price: string;
    value: string;
    status: boolean;
  };
  /** Simulation results */
  simulation: {
    status: boolean;
    gas_used: number;
    logs: Array<{
      address: string;
      topics: string[];
      data: string;
      log_index: number;
    }>;
    asset_changes: Array<{
      asset_info: {
        type: string;
        contract_address?: string;
        symbol?: string;
        name?: string;
        decimals?: number;
        token_id?: string;
      };
      from: string;
      to: string;
      amount: string;
    }>;
    error_message?: string;
    error_reason?: string;
  };
}

/**
 * Zod schema for SimulationResponse validation
 */
export const SimulationResponseSchema = z.object({
  transaction: z.object({
    hash: z.string().regex(transactionHashRegex),
    block_number: z.number(),
    network_id: z.string(),
    from: z.string().regex(ethereumAddressRegex),
    to: z.string().regex(ethereumAddressRegex),
    input: z.string(),
    gas: z.number(),
    gas_price: z.string(),
    value: z.string(),
    status: z.boolean()
  }),
  simulation: z.object({
    status: z.boolean(),
    gas_used: z.number(),
    logs: z.array(z.object({
      address: z.string().regex(ethereumAddressRegex),
      topics: z.array(z.string()),
      data: z.string(),
      log_index: z.number()
    })),
    asset_changes: z.array(z.object({
      asset_info: z.object({
        type: z.string(),
        contract_address: z.string().optional(),
        symbol: z.string().optional(),
        name: z.string().optional(),
        decimals: z.number().optional(),
        token_id: z.string().optional()
      }),
      from: z.string().regex(ethereumAddressRegex),
      to: z.string().regex(ethereumAddressRegex),
      amount: z.string()
    })),
    error_message: z.string().optional(),
    error_reason: z.string().optional()
  })
});

/**
 * Response from Tenderly trace API
 */
export interface TraceResponse {
  /** Transaction hash */
  transaction_hash: string;
  /** Network ID */
  network_id: string;
  /** Block number */
  block_number: number;
  /** Call trace tree */
  trace: {
    type: 'CALL' | 'STATICCALL' | 'DELEGATECALL' | 'CREATE' | 'CREATE2';
    from: string;
    to: string;
    value: string;
    gas: number;
    gas_used: number;
    input: string;
    output: string;
    calls: any[];
    error?: string | null;
  };
  /** Total gas used */
  gas_used: number;
  /** Gas price */
  gas_price: string;
  /** Optional execution steps */
  steps?: Array<{
    pc: number;
    op: string;
    gas: number;
    gas_cost: number;
    depth: number;
  }>;
}

/**
 * Zod schema for TraceResponse validation (recursive for calls)
 */
const TraceCallSchema: z.ZodSchema<any> = z.lazy(() =>
  z.object({
    type: z.enum(['CALL', 'STATICCALL', 'DELEGATECALL', 'CREATE', 'CREATE2']),
    from: z.string().regex(ethereumAddressRegex),
    to: z.string().regex(ethereumAddressRegex),
    value: z.string(),
    gas: z.number(),
    gas_used: z.number(),
    input: z.string(),
    output: z.string(),
    calls: z.array(TraceCallSchema),
    error: z.union([z.string(), z.null()]).optional()
  })
);

export const TraceResponseSchema = z.object({
  transaction_hash: z.string().regex(transactionHashRegex),
  network_id: z.string(),
  block_number: z.number(),
  trace: TraceCallSchema,
  gas_used: z.number(),
  gas_price: z.string(),
  steps: z.array(z.object({
    pc: z.number(),
    op: z.string(),
    gas: z.number(),
    gas_cost: z.number(),
    depth: z.number()
  })).optional()
});

/**
 * RPC request structure
 */
export interface RPCRequest {
  /** RPC method name */
  method: string;
  /** Method parameters */
  params: unknown[];
  /** Request ID */
  id: number | string;
  /** JSON-RPC version */
  jsonrpc: '2.0';
}

/**
 * Zod schema for RPCRequest validation
 */
export const RPCRequestSchema = z.object({
  method: z.string().min(1),
  params: z.array(z.unknown()),
  id: z.union([z.number(), z.string()]),
  jsonrpc: z.literal('2.0')
});

/**
 * RPC response structure
 */
export interface RPCResponse {
  /** Response result */
  result?: unknown;
  /** Error information */
  error?: {
    code: number;
    message: string;
    data?: unknown;
  };
  /** Request ID */
  id: number | string;
  /** JSON-RPC version */
  jsonrpc: '2.0';
}

/**
 * Zod schema for RPCResponse validation
 */
export const RPCResponseSchema = z.object({
  result: z.unknown().optional(),
  error: z.object({
    code: z.number(),
    message: z.string(),
    data: z.unknown().optional()
  }).optional(),
  id: z.union([z.number(), z.string()]),
  jsonrpc: z.literal('2.0')
});

/**
 * Tenderly API error response
 */
export interface TenderlyError {
  error: {
    message: string;
    code: string;
    status: number;
    details?: any;
  };
}

/**
 * Zod schema for TenderlyError validation
 */
export const TenderlyErrorSchema = z.object({
  error: z.object({
    message: z.string(),
    code: z.string(),
    status: z.number(),
    details: z.any().optional()
  })
});

/**
 * Factory function to create a SimulationRequest
 */
export function createSimulationRequest(
  params: SimulationRequest
): SimulationRequest {
  return SimulationRequestSchema.parse(params);
}

/**
 * Factory function to create a SimulationResponse
 */
export function createSimulationResponse(
  params: SimulationResponse
): SimulationResponse {
  return SimulationResponseSchema.parse(params);
}

/**
 * Factory function to create a TraceResponse
 */
export function createTraceResponse(
  params: TraceResponse
): TraceResponse {
  return TraceResponseSchema.parse(params);
}

/**
 * Factory function to create an RPCRequest
 */
export function createRPCRequest(
  params: RPCRequest
): RPCRequest {
  return RPCRequestSchema.parse(params);
}

/**
 * Factory function to create an RPCResponse
 */
export function createRPCResponse(
  params: RPCResponse
): RPCResponse {
  return RPCResponseSchema.parse(params);
}

/**
 * Factory function to create a TenderlyError
 */
export function createTenderlyError(
  params: TenderlyError
): TenderlyError {
  return TenderlyErrorSchema.parse(params);
}

/**
 * Transform Tenderly SimulationResponse to domain TransactionSimulation
 */
export function transformSimulationResponse(
  response: SimulationResponse,
  network: string
): TransactionSimulation {
  // Transform logs with null checking
  const logs: TransactionLog[] = (response.simulation?.logs || []).map(log =>
    createTransactionLog({
      address: log.address,
      topics: log.topics,
      data: log.data,
      logIndex: log.log_index,
      removed: false
    })
  );

  // Transform asset transfers with null checking
  const assetTransfers: AssetTransfer[] = (response.simulation?.asset_changes || []).map(change => {
    let type: AssetTransfer['type'] = 'native';
    if (change.asset_info.type === 'ERC20') type = 'erc20';
    else if (change.asset_info.type === 'ERC721') type = 'erc721';
    else if (change.asset_info.type === 'ERC1155') type = 'erc1155';

    return createAssetTransfer({
      from: change.from,
      to: change.to,
      value: BigInt(change.amount),
      asset: change.asset_info.symbol || change.asset_info.type,
      type,
      tokenAddress: change.asset_info.contract_address,
      tokenId: change.asset_info.token_id
    });
  });

  return createTransactionSimulation({
    transactionHash: response.transaction?.hash || '',
    network,
    success: response.simulation?.status || false,
    gasUsed: BigInt(response.simulation?.gas_used || 0),
    gasPrice: BigInt(response.transaction?.gas_price || 0),
    stateChanges: [], // Tenderly doesn't provide state changes in this format
    assetTransfers,
    logs,
    revertReason: response.simulation?.error_reason,
    blockNumber: response.transaction?.block_number || 0,
    timestamp: new Date()
  });
}

/**
 * Transform Tenderly TraceResponse to domain TransactionTrace
 */
export function transformTraceResponse(
  response: TraceResponse,
  network: string
): TransactionTrace {
  // Transform call tree recursively
  function transformCall(call: any): CallFrame {
    return createCallFrame({
      type: call.type,
      from: call.from,
      to: call.to,
      value: BigInt(call.value || '0'),
      gas: BigInt(call.gas),
      gasUsed: BigInt(call.gas_used),
      input: call.input,
      output: call.output,
      error: call.error || undefined,
      calls: call.calls.map(transformCall)
    });
  }

  const callTree: CallFrame[] = [transformCall(response.trace)];

  // Create gas analysis
  const gasAnalysis: GasAnalysis = createGasAnalysis({
    totalGasUsed: BigInt(response.gas_used),
    baseGas: 21000n, // Standard base gas
    computeGas: BigInt(response.gas_used) - 21000n,
    storageGas: 0n, // Would need detailed trace to calculate
    memoryGas: 0n, // Would need detailed trace to calculate
    refundedGas: 0n, // Would need detailed trace to calculate
    effectiveGasPrice: BigInt(response.gas_price),
    totalCost: BigInt(response.gas_used) * BigInt(response.gas_price)
  });

  return createTransactionTrace({
    transactionHash: response.transaction_hash,
    network,
    steps: [], // Steps would be populated from detailed trace if available
    gasAnalysis,
    callTree,
    blockNumber: response.block_number,
    timestamp: new Date()
  });
}