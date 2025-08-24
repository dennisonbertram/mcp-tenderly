/**
 * Transaction Tracing Types
 * Interfaces and validation for transaction execution tracing
 */

import { z } from 'zod';

/**
 * Represents a single step in transaction execution trace
 */
export interface TraceStep {
  /** Program counter */
  pc: number;
  /** Operation code being executed */
  op: string;
  /** Gas remaining before operation */
  gas: bigint;
  /** Gas cost of this operation */
  gasCost: bigint;
  /** Current call depth */
  depth: number;
  /** Current stack state */
  stack: string[];
  /** Current memory state */
  memory: string[];
  /** Current storage state */
  storage: Record<string, string>;
  /** Error if operation failed */
  error?: string;
}

/**
 * Gas consumption analysis for a transaction
 */
export interface GasAnalysis {
  /** Total gas consumed */
  totalGasUsed: bigint;
  /** Base transaction gas */
  baseGas: bigint;
  /** Gas used for computation */
  computeGas: bigint;
  /** Gas used for storage operations */
  storageGas: bigint;
  /** Gas used for memory expansion */
  memoryGas: bigint;
  /** Gas refunded from storage operations */
  refundedGas: bigint;
  /** Effective gas price paid */
  effectiveGasPrice: bigint;
  /** Total cost in wei */
  totalCost: bigint;
}

/**
 * Represents a call frame in the execution tree
 */
export interface CallFrame {
  /** Type of call */
  type: 'CALL' | 'STATICCALL' | 'DELEGATECALL' | 'CREATE' | 'CREATE2';
  /** Caller address */
  from: string;
  /** Target address */
  to: string;
  /** Value transferred in wei */
  value: bigint;
  /** Gas provided for call */
  gas: bigint;
  /** Gas actually used */
  gasUsed: bigint;
  /** Input data */
  input: string;
  /** Output data */
  output: string;
  /** Error if call failed */
  error?: string;
  /** Nested calls */
  calls: CallFrame[];
}

/**
 * Complete transaction trace information
 */
export interface TransactionTrace {
  /** Hash of the traced transaction */
  transactionHash: string;
  /** Network where trace was performed */
  network: string;
  /** Execution trace steps */
  steps: TraceStep[];
  /** Gas consumption analysis */
  gasAnalysis: GasAnalysis;
  /** Call tree structure */
  callTree: CallFrame[];
  /** Block number of transaction */
  blockNumber?: number;
  /** Timestamp of trace */
  timestamp?: Date;
}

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
 * Zod schema for TraceStep
 */
export const TraceStepSchema = z.object({
  pc: z.number().int().nonnegative(),
  op: z.string().min(1),
  gas: z.union([z.bigint(), z.string()]).transform(val => 
    typeof val === 'string' ? BigInt(val) : val
  ),
  gasCost: z.union([z.bigint(), z.string()]).transform(val => 
    typeof val === 'string' ? BigInt(val) : val
  ),
  depth: z.number().int().nonnegative(),
  stack: z.array(z.string()),
  memory: z.array(z.string()),
  storage: z.record(z.string()),
  error: z.string().optional()
});

/**
 * Zod schema for GasAnalysis
 */
export const GasAnalysisSchema = z.object({
  totalGasUsed: z.union([z.bigint(), z.string()]).transform(val => 
    typeof val === 'string' ? BigInt(val) : val
  ),
  baseGas: z.union([z.bigint(), z.string()]).transform(val => 
    typeof val === 'string' ? BigInt(val) : val
  ),
  computeGas: z.union([z.bigint(), z.string()]).transform(val => 
    typeof val === 'string' ? BigInt(val) : val
  ),
  storageGas: z.union([z.bigint(), z.string()]).transform(val => 
    typeof val === 'string' ? BigInt(val) : val
  ),
  memoryGas: z.union([z.bigint(), z.string()]).transform(val => 
    typeof val === 'string' ? BigInt(val) : val
  ),
  refundedGas: z.union([z.bigint(), z.string()]).transform(val => 
    typeof val === 'string' ? BigInt(val) : val
  ),
  effectiveGasPrice: z.union([z.bigint(), z.string()]).transform(val => 
    typeof val === 'string' ? BigInt(val) : val
  ),
  totalCost: z.union([z.bigint(), z.string()]).transform(val => 
    typeof val === 'string' ? BigInt(val) : val
  )
});

/**
 * Zod schema for CallFrame (recursive)
 */
export const CallFrameSchema: z.ZodSchema<any> = z.lazy(() =>
  z.object({
    type: z.enum(['CALL', 'STATICCALL', 'DELEGATECALL', 'CREATE', 'CREATE2']),
    from: z.string().regex(ethereumAddressRegex, 'Invalid Ethereum address'),
    to: z.string().regex(ethereumAddressRegex, 'Invalid Ethereum address'),
    value: z.union([z.bigint(), z.string()]).transform(val => 
      typeof val === 'string' ? BigInt(val) : val
    ),
    gas: z.union([z.bigint(), z.string()]).transform(val => 
      typeof val === 'string' ? BigInt(val) : val
    ),
    gasUsed: z.union([z.bigint(), z.string()]).transform(val => 
      typeof val === 'string' ? BigInt(val) : val
    ),
    input: z.string().regex(hexStringRegex, 'Invalid hex string'),
    output: z.string().regex(hexStringRegex, 'Invalid hex string'),
    error: z.string().optional(),
    calls: z.array(CallFrameSchema)
  })
);

/**
 * Zod schema for TransactionTrace
 */
export const TransactionTraceSchema = z.object({
  transactionHash: z.string().regex(transactionHashRegex, 'Invalid transaction hash'),
  network: z.string().min(1),
  steps: z.array(TraceStepSchema),
  gasAnalysis: GasAnalysisSchema,
  callTree: z.array(CallFrameSchema),
  blockNumber: z.number().int().positive().optional(),
  timestamp: z.union([z.date(), z.string()]).transform(val =>
    typeof val === 'string' ? new Date(val) : val
  ).optional()
});

/**
 * Factory function to create a TraceStep with defaults
 */
export function createTraceStep(
  params: Pick<TraceStep, 'pc' | 'op'> & 
          Partial<Omit<TraceStep, 'pc' | 'op'>>
): TraceStep {
  const step: any = {
    pc: params.pc,
    op: params.op,
    gas: params.gas ?? 0n,
    gasCost: params.gasCost ?? 0n,
    depth: params.depth ?? 0,
    stack: params.stack || [],
    memory: params.memory || [],
    storage: params.storage || {}
  };
  
  if (params.error !== undefined) {
    step.error = params.error;
  }

  return TraceStepSchema.parse(step);
}

/**
 * Factory function to create a GasAnalysis with defaults
 */
export function createGasAnalysis(
  params: Pick<GasAnalysis, 'totalGasUsed'> & 
          Partial<Omit<GasAnalysis, 'totalGasUsed'>>
): GasAnalysis {
  const analysis: GasAnalysis = {
    totalGasUsed: params.totalGasUsed,
    baseGas: params.baseGas ?? 0n,
    computeGas: params.computeGas ?? 0n,
    storageGas: params.storageGas ?? 0n,
    memoryGas: params.memoryGas ?? 0n,
    refundedGas: params.refundedGas ?? 0n,
    effectiveGasPrice: params.effectiveGasPrice ?? 0n,
    totalCost: params.totalCost ?? 0n
  };

  return GasAnalysisSchema.parse(analysis);
}

/**
 * Factory function to create a CallFrame with defaults
 */
export function createCallFrame(
  params: Pick<CallFrame, 'type' | 'from' | 'to'> & 
          Partial<Omit<CallFrame, 'type' | 'from' | 'to'>>
): CallFrame {
  const frame: any = {
    type: params.type,
    from: params.from,
    to: params.to,
    value: params.value ?? 0n,
    gas: params.gas ?? 0n,
    gasUsed: params.gasUsed ?? 0n,
    input: params.input || '0x',
    output: params.output || '0x',
    calls: params.calls || []
  };
  
  if (params.error !== undefined) {
    frame.error = params.error;
  }

  return CallFrameSchema.parse(frame);
}

/**
 * Factory function to create a TransactionTrace with defaults
 */
export function createTransactionTrace(
  params: Pick<TransactionTrace, 'transactionHash' | 'network'> & 
          Partial<Omit<TransactionTrace, 'transactionHash' | 'network'>>
): TransactionTrace {
  const trace: any = {
    transactionHash: params.transactionHash,
    network: params.network,
    steps: params.steps || [],
    gasAnalysis: params.gasAnalysis || createGasAnalysis({ totalGasUsed: 0n }),
    callTree: params.callTree || [],
    timestamp: params.timestamp || new Date()
  };
  
  if (params.blockNumber !== undefined) {
    trace.blockNumber = params.blockNumber;
  }

  return TransactionTraceSchema.parse(trace);
}

/**
 * Validates and returns a TransactionTrace object
 */
export function validateTransactionTrace(data: unknown): TransactionTrace {
  return TransactionTraceSchema.parse(data);
}

/**
 * Type guard for TransactionTrace
 */
export function isTransactionTrace(data: unknown): data is TransactionTrace {
  const result = TransactionTraceSchema.safeParse(data);
  return result.success;
}