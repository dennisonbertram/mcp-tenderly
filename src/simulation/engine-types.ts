/**
 * Simulation Engine Types
 * Advanced types and interfaces for the transaction simulation engine
 */

import { z } from 'zod';
import type { TransactionSimulation } from './types';
import { TransactionSimulationSchema } from './types';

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
 * Request for simulating a transaction
 */
export interface SimulationRequest {
  /** Address initiating the transaction */
  from: string;
  /** Target address for the transaction */
  to: string;
  /** Encoded function call data */
  data?: string;
  /** ETH value to send (in wei) */
  value?: bigint;
  /** Gas limit for the transaction */
  gas?: bigint;
  /** Gas price (in wei) */
  gasPrice?: bigint;
  /** Network to simulate on */
  network: string;
  /** Specific block number for simulation */
  blockNumber?: number;
}

/**
 * State overrides for simulation
 */
export interface StateOverrides {
  [address: string]: {
    /** Override account balance */
    balance?: bigint;
    /** Override account nonce */
    nonce?: number;
    /** Override contract code */
    code?: string;
    /** Override storage values */
    state?: {
      [key: string]: string;
    };
  };
}

/**
 * Cost breakdown for a transaction
 */
export interface CostBreakdown {
  /** Total cost of the transaction */
  totalCost: bigint;
  /** Gas cost component */
  gasCost: bigint;
  /** Value transfer component */
  valueCost: bigint;
  /** Detailed breakdown by component */
  breakdown: {
    [key: string]: bigint;
  };
}

/**
 * Analysis results for a simulation
 */
export interface SimulationAnalysis {
  /** Gas efficiency score (0-1) */
  gasEfficiency: number;
  /** Risk assessment level */
  riskLevel: 'low' | 'medium' | 'high';
  /** Actionable recommendations */
  recommendations: string[];
  /** Cost analysis breakdown */
  costAnalysis: CostBreakdown;
}

/**
 * Types of patterns that can be detected
 */
export type PatternType = 
  | 'mev_opportunity'
  | 'sandwich_attack'
  | 'frontrun_risk'
  | 'unusual_gas_usage'
  | 'contract_vulnerability'
  | 'reentrancy_risk'
  | 'price_manipulation';

/**
 * Detected pattern in simulation
 */
export interface DetectedPattern {
  /** Type of pattern detected */
  type: PatternType;
  /** Severity of the pattern */
  severity: 'low' | 'medium' | 'high';
  /** Human-readable description */
  description: string;
  /** Additional pattern details */
  details?: Record<string, unknown>;
  /** Confidence score (0-1) */
  confidence: number;
}

/**
 * Enriched simulation result with analysis
 */
export interface EnrichedSimulationResult extends TransactionSimulation {
  /** Analysis and insights */
  analysis: SimulationAnalysis;
  /** Detected patterns */
  patterns: DetectedPattern[];
  /** Related transaction hashes */
  relatedTransactions?: string[];
}

/**
 * Result of batch simulation
 */
export interface BatchSimulationResult {
  /** Individual simulation results */
  results: EnrichedSimulationResult[];
  /** Aggregate summary statistics */
  summary: {
    /** Total gas consumed across all simulations */
    totalGasUsed: bigint;
    /** Percentage of successful simulations */
    successRate: number;
    /** Average gas price across simulations */
    averageGasPrice: bigint;
    /** Total cost of all simulations */
    totalCost: bigint;
  };
  /** Optimization recommendations */
  optimization: {
    /** Potential cost savings */
    potentialSavings: bigint;
    /** Optimization recommendations */
    recommendations: string[];
  };
}

/**
 * Zod schema for SimulationRequest
 */
export const SimulationRequestSchema = z.object({
  from: z.string().regex(ethereumAddressRegex, 'Invalid Ethereum address'),
  to: z.string().regex(ethereumAddressRegex, 'Invalid Ethereum address'),
  data: z.string().regex(hexStringRegex, 'Invalid hex string').optional(),
  value: z.union([z.bigint(), z.string()]).transform(val => 
    typeof val === 'string' ? BigInt(val) : val
  ).optional(),
  gas: z.union([z.bigint(), z.string()]).transform(val => 
    typeof val === 'string' ? BigInt(val) : val
  ).optional(),
  gasPrice: z.union([z.bigint(), z.string()]).transform(val => 
    typeof val === 'string' ? BigInt(val) : val
  ).optional(),
  network: z.string().min(1),
  blockNumber: z.number().int().positive().optional()
});

/**
 * Zod schema for StateOverrides
 */
export const StateOverridesSchema = z.record(
  z.string().regex(ethereumAddressRegex),
  z.object({
    balance: z.union([z.bigint(), z.string()]).transform(val => 
      typeof val === 'string' ? BigInt(val) : val
    ).optional(),
    nonce: z.number().int().nonnegative().optional(),
    code: z.string().regex(hexStringRegex).optional(),
    state: z.record(z.string(), z.string()).optional()
  })
);

/**
 * Zod schema for CostBreakdown
 */
export const CostBreakdownSchema = z.object({
  totalCost: z.union([z.bigint(), z.string()]).transform(val => 
    typeof val === 'string' ? BigInt(val) : val
  ),
  gasCost: z.union([z.bigint(), z.string()]).transform(val => 
    typeof val === 'string' ? BigInt(val) : val
  ),
  valueCost: z.union([z.bigint(), z.string()]).transform(val => 
    typeof val === 'string' ? BigInt(val) : val
  ),
  breakdown: z.record(z.string(), z.union([z.bigint(), z.string()]).transform(val => 
    typeof val === 'string' ? BigInt(val) : val
  ))
});

/**
 * Zod schema for SimulationAnalysis
 */
export const SimulationAnalysisSchema = z.object({
  gasEfficiency: z.number().min(0).max(1),
  riskLevel: z.enum(['low', 'medium', 'high']),
  recommendations: z.array(z.string()),
  costAnalysis: CostBreakdownSchema
});

/**
 * Zod schema for DetectedPattern
 */
export const DetectedPatternSchema = z.object({
  type: z.enum([
    'mev_opportunity',
    'sandwich_attack',
    'frontrun_risk',
    'unusual_gas_usage',
    'contract_vulnerability',
    'reentrancy_risk',
    'price_manipulation'
  ]),
  severity: z.enum(['low', 'medium', 'high']),
  description: z.string(),
  details: z.record(z.unknown()).optional(),
  confidence: z.number().min(0).max(1)
});

/**
 * Zod schema for EnrichedSimulationResult
 */
export const EnrichedSimulationResultSchema = TransactionSimulationSchema.extend({
  analysis: SimulationAnalysisSchema,
  patterns: z.array(DetectedPatternSchema),
  relatedTransactions: z.array(z.string().regex(transactionHashRegex)).optional()
});

/**
 * Zod schema for BatchSimulationResult
 */
export const BatchSimulationResultSchema = z.object({
  results: z.array(EnrichedSimulationResultSchema),
  summary: z.object({
    totalGasUsed: z.union([z.bigint(), z.string()]).transform(val => 
      typeof val === 'string' ? BigInt(val) : val
    ),
    successRate: z.number().min(0).max(1),
    averageGasPrice: z.union([z.bigint(), z.string()]).transform(val => 
      typeof val === 'string' ? BigInt(val) : val
    ),
    totalCost: z.union([z.bigint(), z.string()]).transform(val => 
      typeof val === 'string' ? BigInt(val) : val
    )
  }),
  optimization: z.object({
    potentialSavings: z.union([z.bigint(), z.string()]).transform(val => 
      typeof val === 'string' ? BigInt(val) : val
    ),
    recommendations: z.array(z.string())
  })
});

/**
 * Factory function to create a simulation request
 */
export function createSimulationRequest(
  params: Pick<SimulationRequest, 'from' | 'to' | 'network'> & 
          Partial<Omit<SimulationRequest, 'from' | 'to' | 'network'>>
): SimulationRequest {
  const request: any = {
    from: params.from,
    to: params.to,
    network: params.network
  };

  if (params.data !== undefined) request.data = params.data;
  if (params.value !== undefined) request.value = params.value;
  if (params.gas !== undefined) request.gas = params.gas;
  if (params.gasPrice !== undefined) request.gasPrice = params.gasPrice;
  if (params.blockNumber !== undefined) request.blockNumber = params.blockNumber;

  return SimulationRequestSchema.parse(request);
}

/**
 * Factory function to create state overrides
 */
export function createStateOverrides(overrides: StateOverrides): StateOverrides {
  return StateOverridesSchema.parse(overrides);
}

/**
 * Factory function to create enriched result
 */
export function createEnrichedResult(
  simulation: TransactionSimulation,
  analysis: SimulationAnalysis,
  patterns: DetectedPattern[] = [],
  relatedTransactions?: string[]
): EnrichedSimulationResult {
  const result: any = {
    ...simulation,
    analysis,
    patterns
  };

  if (relatedTransactions) {
    result.relatedTransactions = relatedTransactions;
  }

  return EnrichedSimulationResultSchema.parse(result);
}

/**
 * Factory function to create batch result
 */
export function createBatchResult(results: EnrichedSimulationResult[]): BatchSimulationResult {
  // Calculate summary statistics
  const totalGasUsed = results.reduce((sum, r) => sum + r.gasUsed, 0n);
  const successCount = results.filter(r => r.success).length;
  const successRate = results.length > 0 ? successCount / results.length : 0;
  
  // Calculate average gas price
  const totalGasPrice = results.reduce((sum, r) => sum + r.gasPrice, 0n);
  const averageGasPrice = results.length > 0 
    ? totalGasPrice / BigInt(results.length) 
    : 0n;
  
  // Calculate total cost
  const totalCost = results.reduce(
    (sum, r) => sum + r.analysis.costAnalysis.totalCost, 
    0n
  );

  // Generate optimization recommendations
  const recommendations: string[] = [];
  const hasMultipleTransfers = results.some(r => r.assetTransfers.length > 1);
  if (hasMultipleTransfers) {
    recommendations.push('Use multicall for batch operations');
  }
  
  const highGasTransactions = results.filter(r => r.gasUsed > 100000n);
  if (highGasTransactions.length > 0) {
    recommendations.push('Consider gas optimization for high-consumption transactions');
  }

  // Calculate potential savings (simplified - could be more sophisticated)
  const potentialSavings = results.length > 1 
    ? BigInt(Math.floor(Number(totalGasUsed) * 0.1)) // 10% potential savings
    : 0n;

  return BatchSimulationResultSchema.parse({
    results,
    summary: {
      totalGasUsed,
      successRate,
      averageGasPrice,
      totalCost
    },
    optimization: {
      potentialSavings,
      recommendations
    }
  });
}

/**
 * Validates and returns a SimulationRequest object
 */
export function validateSimulationRequest(data: unknown): SimulationRequest {
  return SimulationRequestSchema.parse(data);
}

/**
 * Type guard for SimulationRequest
 */
export function isSimulationRequest(data: unknown): data is SimulationRequest {
  const result = SimulationRequestSchema.safeParse(data);
  return result.success;
}