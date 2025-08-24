/**
 * Extended types for trace analysis and debugging
 * Provides comprehensive interfaces for detailed transaction analysis
 */

import { z } from 'zod';
import { TransactionTrace, CallFrame, TraceStep } from './types';

/**
 * Detailed execution context for a trace step
 */
export interface ExecutionContext {
  /** Contract address being executed */
  address: string;
  /** Caller address */
  caller: string;
  /** Value sent with call */
  callValue: bigint;
  /** Input data for call */
  callData: string;
  /** Current stack state */
  stack: string[];
  /** Current memory state */
  memory: string[];
  /** Current storage state */
  storage: Record<string, string>;
  /** Return data buffer */
  returnData: string;
}

/**
 * Analysis of a specific opcode
 */
export interface OpCodeAnalysis {
  /** Category of operation */
  category: 'ARITHMETIC' | 'COMPARISON' | 'BITWISE' | 'HASH' | 'ENVIRONMENTAL' | 
            'BLOCK' | 'STACK' | 'MEMORY' | 'STORAGE' | 'CONTROL' | 'PUSH' | 
            'DUP' | 'SWAP' | 'LOG' | 'CREATE' | 'CALL' | 'SYSTEM';
  /** Subcategory for more detail */
  subcategory: string;
  /** Gas efficiency rating */
  gasEfficiency: 'OPTIMAL' | 'ACCEPTABLE' | 'INEFFICIENT' | 'WASTED';
  /** Security impact assessment */
  securityImpact: 'NONE' | 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  /** Additional notes about the operation */
  notes: string[];
}

/**
 * Detailed analysis of a single execution step
 */
export interface StepAnalysis {
  /** Step number in trace */
  step: number;
  /** Program counter */
  pc: number;
  /** Operation code */
  op: string;
  /** Gas before operation */
  gas: bigint;
  /** Gas cost of operation */
  gasCost: bigint;
  /** Call depth */
  depth: number;
  /** Error if step failed */
  error?: string;
  /** Execution context */
  context: ExecutionContext;
  /** Analysis of the operation */
  analysis: OpCodeAnalysis;
}

/**
 * Represents a state change in storage
 */
export interface StateChangeAnalysis {
  /** Address where change occurred */
  address: string;
  /** Storage slot that changed */
  slot: string;
  /** Previous value */
  oldValue: string;
  /** New value */
  newValue: string;
  /** Step where change occurred */
  step: number;
}

/**
 * Detailed error information
 */
export interface ErrorDetail {
  /** Type of error */
  type: 'REVERT' | 'INVALID_OPCODE' | 'OUT_OF_GAS' | 'STACK_OVERFLOW' | 
        'STACK_UNDERFLOW' | 'INVALID_JUMP' | 'WRITE_PROTECTION' | 'OTHER';
  /** Error message */
  message: string;
  /** Contract address where error occurred */
  address: string;
  /** Step number where error occurred */
  step: number;
  /** Opcode that caused error */
  opcode: string;
  /** Stack trace if available */
  stackTrace: string[];
}

/**
 * Analysis of call flow
 */
export interface CallFlowAnalysis {
  /** Main call frame */
  mainCall: CallFrame;
  /** Total number of calls */
  totalCalls: number;
  /** Maximum call depth reached */
  maxDepth: number;
  /** List of failed call addresses */
  failedCalls: string[];
}

/**
 * Detailed gas consumption analysis
 */
export interface DetailedGasAnalysis {
  /** Gas per opcode type */
  perOpcode: Record<string, bigint>;
  /** Most expensive operations */
  expensiveOps: Array<{
    opcode: string;
    count: number;
    totalGas: bigint;
    averageGas: bigint;
  }>;
  /** Optimization opportunities */
  optimizationOpportunities: Array<{
    type: string;
    location: string;
    potentialSavings: bigint;
    description: string;
  }>;
  /** Comparison with similar transactions */
  comparisons: Array<{
    hash: string;
    gasUsed: bigint;
    difference: bigint;
    percentageDiff: number;
  }>;
}

/**
 * Complete detailed trace analysis
 */
export interface DetailedTraceAnalysis {
  /** Original transaction trace */
  trace: TransactionTrace;
  /** Execution summary */
  execution: {
    totalSteps: number;
    gasUsed: bigint;
    success: boolean;
    revertReason?: string;
  };
  /** Call flow analysis */
  callFlow: CallFlowAnalysis;
  /** State changes during execution */
  stateChanges: StateChangeAnalysis[];
  /** Errors encountered */
  errors: ErrorDetail[];
  /** Recommendations for improvement */
  recommendations: string[];
  /** Detailed gas analysis */
  gasAnalysis: DetailedGasAnalysis;
}

/**
 * Error analysis result
 */
export interface ErrorAnalysis {
  /** Error type */
  type: 'REVERT' | 'INVALID_OPCODE' | 'OUT_OF_GAS' | 'STACK_OVERFLOW' | 
        'STACK_UNDERFLOW' | 'INVALID_JUMP' | 'WRITE_PROTECTION' | 'OTHER';
  /** Human-readable error message */
  message: string;
  /** Decoded error data if available */
  decoded?: {
    signature: string;
    params: any[];
  };
  /** Location where error occurred */
  location: {
    address: string;
    step: number;
    pc: number;
    opcode: string;
  };
  /** Error context */
  context: {
    callStack: string[];
    gasUsed: bigint;
    gasLimit: bigint;
    value: bigint;
  };
  /** Suggested fixes */
  suggestions: string[];
  /** Error severity */
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  /** Error category for classification */
  category: string;
}

/**
 * Gas optimization recommendation
 */
export interface GasOptimization {
  /** Current gas usage */
  currentGasUsed: bigint;
  /** Estimated optimized gas usage */
  optimizedGasEstimate: bigint;
  /** Potential gas savings */
  savingsAmount: bigint;
  /** Savings as percentage */
  savingsPercentage: number;
  /** Specific optimizations */
  optimizations: Array<{
    type: 'STORAGE_PACKING' | 'LOOP_OPTIMIZATION' | 'CONSTANT_FOLDING' | 
          'DEAD_CODE' | 'REDUNDANT_OPERATIONS' | 'MEMORY_OPTIMIZATION' | 'OTHER';
    location: {
      address: string;
      steps: number[];
    };
    currentCost: bigint;
    optimizedCost: bigint;
    savings: bigint;
    description: string;
    implementation: string;
  }>;
  /** General recommendations */
  recommendations: string[];
}

/**
 * Debug step information
 */
export interface DebugStep {
  /** Current step number */
  step: number;
  /** Program counter */
  pc: number;
  /** Current operation */
  op: string;
  /** Gas remaining */
  gas: bigint;
  /** Current execution context */
  context: ExecutionContext;
  /** Breakpoint hit if any */
  breakpoint?: string;
  /** Can step forward */
  canStepForward: boolean;
  /** Can step backward */
  canStepBackward: boolean;
}

/**
 * Variable inspection result
 */
export interface VariableInspection {
  /** Variable name */
  name: string;
  /** Variable type */
  type: string;
  /** Current value */
  value: any;
  /** Storage location */
  location: 'stack' | 'memory' | 'storage' | 'calldata';
  /** Slot or position */
  slot?: string;
  /** Size in bytes */
  size: number;
}

/**
 * Storage value inspection
 */
export interface StorageValue {
  /** Storage slot */
  slot: string;
  /** Current value */
  value: string;
  /** Previous value if changed */
  previousValue?: string;
  /** Step when last modified */
  lastModified?: number;
}

/**
 * Breakpoint condition
 */
export interface BreakpointCondition {
  /** Breakpoint type */
  type: 'OPCODE' | 'ADDRESS' | 'STEP' | 'CONDITION' | 'ERROR';
  /** Value to match */
  value: string;
  /** Optional condition expression */
  condition?: string;
  /** Enabled state */
  enabled: boolean;
}

// Validation schemas

const ethereumAddressRegex = /^0x[a-fA-F0-9]{40}$/;
const hexStringRegex = /^0x[a-fA-F0-9]*$/;

export const ExecutionContextSchema = z.object({
  address: z.string().regex(ethereumAddressRegex),
  caller: z.string().regex(ethereumAddressRegex),
  callValue: z.union([z.bigint(), z.string()]).transform(val => 
    typeof val === 'string' ? BigInt(val) : val
  ),
  callData: z.string().regex(hexStringRegex),
  stack: z.array(z.string()),
  memory: z.array(z.string()),
  storage: z.record(z.string()),
  returnData: z.string().regex(hexStringRegex)
});

export const OpCodeAnalysisSchema = z.object({
  category: z.enum(['ARITHMETIC', 'COMPARISON', 'BITWISE', 'HASH', 'ENVIRONMENTAL',
                    'BLOCK', 'STACK', 'MEMORY', 'STORAGE', 'CONTROL', 'PUSH',
                    'DUP', 'SWAP', 'LOG', 'CREATE', 'CALL', 'SYSTEM']),
  subcategory: z.string(),
  gasEfficiency: z.enum(['OPTIMAL', 'ACCEPTABLE', 'INEFFICIENT', 'WASTED']),
  securityImpact: z.enum(['NONE', 'LOW', 'MEDIUM', 'HIGH', 'CRITICAL']),
  notes: z.array(z.string())
});

export const StepAnalysisSchema = z.object({
  step: z.number().int().nonnegative(),
  pc: z.number().int().nonnegative(),
  op: z.string(),
  gas: z.union([z.bigint(), z.string()]).transform(val => 
    typeof val === 'string' ? BigInt(val) : val
  ),
  gasCost: z.union([z.bigint(), z.string()]).transform(val => 
    typeof val === 'string' ? BigInt(val) : val
  ),
  depth: z.number().int().nonnegative(),
  error: z.string().optional(),
  context: ExecutionContextSchema,
  analysis: OpCodeAnalysisSchema
});

export const StateChangeAnalysisSchema = z.object({
  address: z.string().regex(ethereumAddressRegex),
  slot: z.string(),
  oldValue: z.string(),
  newValue: z.string(),
  step: z.number().int().nonnegative()
});

export const ErrorDetailSchema = z.object({
  type: z.enum(['REVERT', 'INVALID_OPCODE', 'OUT_OF_GAS', 'STACK_OVERFLOW',
                'STACK_UNDERFLOW', 'INVALID_JUMP', 'WRITE_PROTECTION', 'OTHER']),
  message: z.string(),
  address: z.string().regex(ethereumAddressRegex),
  step: z.number().int().nonnegative(),
  opcode: z.string(),
  stackTrace: z.array(z.string())
});

export const CallFlowAnalysisSchema = z.object({
  mainCall: z.any(), // Will use CallFrameSchema from types.ts
  totalCalls: z.number().int().positive(),
  maxDepth: z.number().int().positive(),
  failedCalls: z.array(z.string().regex(ethereumAddressRegex))
});

export const DetailedGasAnalysisSchema = z.object({
  perOpcode: z.record(z.union([z.bigint(), z.string()]).transform(val => 
    typeof val === 'string' ? BigInt(val) : val
  )),
  expensiveOps: z.array(z.object({
    opcode: z.string(),
    count: z.number().int().positive(),
    totalGas: z.union([z.bigint(), z.string()]).transform(val => 
      typeof val === 'string' ? BigInt(val) : val
    ),
    averageGas: z.union([z.bigint(), z.string()]).transform(val => 
      typeof val === 'string' ? BigInt(val) : val
    )
  })),
  optimizationOpportunities: z.array(z.object({
    type: z.string(),
    location: z.string(),
    potentialSavings: z.union([z.bigint(), z.string()]).transform(val => 
      typeof val === 'string' ? BigInt(val) : val
    ),
    description: z.string()
  })),
  comparisons: z.array(z.object({
    hash: z.string(),
    gasUsed: z.union([z.bigint(), z.string()]).transform(val => 
      typeof val === 'string' ? BigInt(val) : val
    ),
    difference: z.union([z.bigint(), z.string()]).transform(val => 
      typeof val === 'string' ? BigInt(val) : val
    ),
    percentageDiff: z.number()
  }))
});

export const DetailedTraceAnalysisSchema = z.object({
  trace: z.any(), // Will use TransactionTraceSchema from types.ts
  execution: z.object({
    totalSteps: z.number().int().nonnegative(),
    gasUsed: z.union([z.bigint(), z.string()]).transform(val => 
      typeof val === 'string' ? BigInt(val) : val
    ),
    success: z.boolean(),
    revertReason: z.string().optional()
  }),
  callFlow: CallFlowAnalysisSchema,
  stateChanges: z.array(StateChangeAnalysisSchema),
  errors: z.array(ErrorDetailSchema),
  recommendations: z.array(z.string()),
  gasAnalysis: DetailedGasAnalysisSchema
});

export const ErrorAnalysisSchema = z.object({
  type: z.enum(['REVERT', 'INVALID_OPCODE', 'OUT_OF_GAS', 'STACK_OVERFLOW',
                'STACK_UNDERFLOW', 'INVALID_JUMP', 'WRITE_PROTECTION', 'OTHER']),
  message: z.string(),
  decoded: z.object({
    signature: z.string(),
    params: z.array(z.any())
  }).optional(),
  location: z.object({
    address: z.string().regex(ethereumAddressRegex),
    step: z.number().int().nonnegative(),
    pc: z.number().int().nonnegative(),
    opcode: z.string()
  }),
  context: z.object({
    callStack: z.array(z.string().regex(ethereumAddressRegex)),
    gasUsed: z.union([z.bigint(), z.string()]).transform(val => 
      typeof val === 'string' ? BigInt(val) : val
    ),
    gasLimit: z.union([z.bigint(), z.string()]).transform(val => 
      typeof val === 'string' ? BigInt(val) : val
    ),
    value: z.union([z.bigint(), z.string()]).transform(val => 
      typeof val === 'string' ? BigInt(val) : val
    )
  }),
  suggestions: z.array(z.string()),
  severity: z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']),
  category: z.string()
});

export const GasOptimizationSchema = z.object({
  currentGasUsed: z.union([z.bigint(), z.string()]).transform(val => 
    typeof val === 'string' ? BigInt(val) : val
  ),
  optimizedGasEstimate: z.union([z.bigint(), z.string()]).transform(val => 
    typeof val === 'string' ? BigInt(val) : val
  ),
  savingsAmount: z.union([z.bigint(), z.string()]).transform(val => 
    typeof val === 'string' ? BigInt(val) : val
  ),
  savingsPercentage: z.number(),
  optimizations: z.array(z.object({
    type: z.enum(['STORAGE_PACKING', 'LOOP_OPTIMIZATION', 'CONSTANT_FOLDING',
                  'DEAD_CODE', 'REDUNDANT_OPERATIONS', 'MEMORY_OPTIMIZATION', 'OTHER']),
    location: z.object({
      address: z.string().regex(ethereumAddressRegex),
      steps: z.array(z.number().int().nonnegative())
    }),
    currentCost: z.union([z.bigint(), z.string()]).transform(val => 
      typeof val === 'string' ? BigInt(val) : val
    ),
    optimizedCost: z.union([z.bigint(), z.string()]).transform(val => 
      typeof val === 'string' ? BigInt(val) : val
    ),
    savings: z.union([z.bigint(), z.string()]).transform(val => 
      typeof val === 'string' ? BigInt(val) : val
    ),
    description: z.string(),
    implementation: z.string()
  })),
  recommendations: z.array(z.string())
});

// Factory functions

export function createDetailedTraceAnalysis(
  params: DetailedTraceAnalysis
): DetailedTraceAnalysis {
  return DetailedTraceAnalysisSchema.parse(params);
}

export function createStepAnalysis(
  params: StepAnalysis
): StepAnalysis {
  return StepAnalysisSchema.parse(params);
}

export function createErrorAnalysis(
  params: ErrorAnalysis
): ErrorAnalysis {
  return ErrorAnalysisSchema.parse(params);
}

export function createGasOptimization(
  params: GasOptimization
): GasOptimization {
  return GasOptimizationSchema.parse(params);
}

// Validation functions

export function validateDetailedTraceAnalysis(data: unknown): DetailedTraceAnalysis {
  return DetailedTraceAnalysisSchema.parse(data);
}

export function validateStepAnalysis(data: unknown): StepAnalysis {
  return StepAnalysisSchema.parse(data);
}

export function validateErrorAnalysis(data: unknown): ErrorAnalysis {
  return ErrorAnalysisSchema.parse(data);
}

export function validateGasOptimization(data: unknown): GasOptimization {
  return GasOptimizationSchema.parse(data);
}

// Type guards

export function isDetailedTraceAnalysis(data: unknown): data is DetailedTraceAnalysis {
  try {
    const result = DetailedTraceAnalysisSchema.safeParse(data);
    return result.success;
  } catch {
    return false;
  }
}

export function isStepAnalysis(data: unknown): data is StepAnalysis {
  try {
    const result = StepAnalysisSchema.safeParse(data);
    return result.success;
  } catch {
    return false;
  }
}

export function isErrorAnalysis(data: unknown): data is ErrorAnalysis {
  try {
    const result = ErrorAnalysisSchema.safeParse(data);
    return result.success;
  } catch {
    return false;
  }
}

export function isGasOptimization(data: unknown): data is GasOptimization {
  try {
    const result = GasOptimizationSchema.safeParse(data);
    return result.success;
  } catch {
    return false;
  }
}