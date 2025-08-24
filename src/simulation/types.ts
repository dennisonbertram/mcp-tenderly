/**
 * Transaction Simulation Types
 * Interfaces and validation for blockchain transaction simulations
 */

import { z } from 'zod';

/**
 * Represents a state change in contract storage
 */
export interface StateChange {
  /** Contract address where state change occurred */
  address: string;
  /** Storage key that was modified */
  key: string;
  /** Previous value at storage key */
  oldValue: string;
  /** New value at storage key */
  newValue: string;
}

/**
 * Represents an asset transfer (ETH, ERC20, ERC721, etc.)
 */
export interface AssetTransfer {
  /** Address sending the asset */
  from: string;
  /** Address receiving the asset */
  to: string;
  /** Amount transferred (in smallest unit) */
  value: bigint;
  /** Asset symbol or identifier */
  asset: string;
  /** Type of asset transfer */
  type: 'native' | 'erc20' | 'erc721' | 'erc1155';
  /** Token contract address (for non-native transfers) */
  tokenAddress?: string;
  /** Token ID (for NFT transfers) */
  tokenId?: string;
}

/**
 * Represents an event log emitted during transaction
 */
export interface TransactionLog {
  /** Contract address that emitted the log */
  address: string;
  /** Array of indexed log topics */
  topics: string[];
  /** Non-indexed log data */
  data: string;
  /** Log index in the transaction */
  logIndex: number;
  /** Whether the log was removed (reorg) */
  removed: boolean;
}

/**
 * Complete transaction simulation result
 */
export interface TransactionSimulation {
  /** Hash of the simulated transaction */
  transactionHash: string;
  /** Network where simulation was run */
  network: string;
  /** Whether the transaction succeeded */
  success: boolean;
  /** Gas consumed by the transaction */
  gasUsed: bigint;
  /** Gas price used in simulation */
  gasPrice: bigint;
  /** State changes that would occur */
  stateChanges: StateChange[];
  /** Asset transfers that would occur */
  assetTransfers: AssetTransfer[];
  /** Event logs that would be emitted */
  logs: TransactionLog[];
  /** Revert reason if transaction failed */
  revertReason?: string;
  /** Block number used for simulation */
  blockNumber?: number;
  /** Timestamp of simulation */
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
 * Zod schema for StateChange
 */
export const StateChangeSchema = z.object({
  address: z.string().regex(ethereumAddressRegex, 'Invalid Ethereum address'),
  key: z.string().regex(hexStringRegex, 'Invalid hex string'),
  oldValue: z.string().regex(hexStringRegex, 'Invalid hex string'),
  newValue: z.string().regex(hexStringRegex, 'Invalid hex string')
});

/**
 * Zod schema for AssetTransfer
 */
export const AssetTransferSchema = z.object({
  from: z.string().regex(ethereumAddressRegex, 'Invalid Ethereum address'),
  to: z.string().regex(ethereumAddressRegex, 'Invalid Ethereum address'),
  value: z.union([z.bigint(), z.string()]).transform(val => 
    typeof val === 'string' ? BigInt(val) : val
  ),
  asset: z.string().min(1),
  type: z.enum(['native', 'erc20', 'erc721', 'erc1155']),
  tokenAddress: z.string().regex(ethereumAddressRegex).optional(),
  tokenId: z.string().optional()
});

/**
 * Zod schema for TransactionLog
 */
export const TransactionLogSchema = z.object({
  address: z.string().regex(ethereumAddressRegex, 'Invalid Ethereum address'),
  topics: z.array(z.string().regex(hexStringRegex)),
  data: z.string().regex(hexStringRegex, 'Invalid hex string'),
  logIndex: z.number().int().nonnegative(),
  removed: z.boolean()
});

/**
 * Zod schema for TransactionSimulation
 */
export const TransactionSimulationSchema = z.object({
  transactionHash: z.string().regex(transactionHashRegex, 'Invalid transaction hash'),
  network: z.string().min(1),
  success: z.boolean(),
  gasUsed: z.union([z.bigint(), z.string()]).transform(val => 
    typeof val === 'string' ? BigInt(val) : val
  ),
  gasPrice: z.union([z.bigint(), z.string()]).transform(val => 
    typeof val === 'string' ? BigInt(val) : val
  ),
  stateChanges: z.array(StateChangeSchema),
  assetTransfers: z.array(AssetTransferSchema),
  logs: z.array(TransactionLogSchema),
  revertReason: z.string().optional(),
  blockNumber: z.number().int().positive().optional(),
  timestamp: z.union([z.date(), z.string()]).transform(val =>
    typeof val === 'string' ? new Date(val) : val
  ).optional()
});

/**
 * Factory function to create a StateChange with defaults
 */
export function createStateChange(
  params: Pick<StateChange, 'address' | 'key'> & 
          Partial<Pick<StateChange, 'oldValue' | 'newValue'>>
): StateChange {
  const stateChange: StateChange = {
    address: params.address,
    key: params.key,
    oldValue: params.oldValue || '0x00',
    newValue: params.newValue || '0x00'
  };

  return StateChangeSchema.parse(stateChange);
}

/**
 * Factory function to create an AssetTransfer with defaults
 */
export function createAssetTransfer(
  params: Pick<AssetTransfer, 'from' | 'to' | 'value'> & 
          Partial<Omit<AssetTransfer, 'from' | 'to' | 'value'>>
): AssetTransfer {
  const transfer: any = {
    from: params.from,
    to: params.to,
    value: params.value,
    asset: params.asset || 'ETH',
    type: params.type || 'native'
  };
  
  if (params.tokenAddress !== undefined) {
    transfer.tokenAddress = params.tokenAddress;
  }
  if (params.tokenId !== undefined) {
    transfer.tokenId = params.tokenId;
  }

  return AssetTransferSchema.parse(transfer);
}

/**
 * Factory function to create a TransactionLog with defaults
 */
export function createTransactionLog(
  params: Pick<TransactionLog, 'address' | 'topics' | 'data'> & 
          Partial<Pick<TransactionLog, 'logIndex' | 'removed'>>
): TransactionLog {
  const log: TransactionLog = {
    address: params.address,
    topics: params.topics,
    data: params.data,
    logIndex: params.logIndex ?? 0,
    removed: params.removed ?? false
  };

  return TransactionLogSchema.parse(log);
}

/**
 * Factory function to create a TransactionSimulation with defaults
 */
export function createTransactionSimulation(
  params: Pick<TransactionSimulation, 'transactionHash' | 'network'> & 
          Partial<Omit<TransactionSimulation, 'transactionHash' | 'network'>>
): TransactionSimulation {
  const simulation: any = {
    transactionHash: params.transactionHash,
    network: params.network,
    success: params.success ?? true,
    gasUsed: params.gasUsed ?? 0n,
    gasPrice: params.gasPrice ?? 0n,
    stateChanges: params.stateChanges || [],
    assetTransfers: params.assetTransfers || [],
    logs: params.logs || [],
    timestamp: params.timestamp || new Date()
  };
  
  if (params.revertReason !== undefined) {
    simulation.revertReason = params.revertReason;
  }
  if (params.blockNumber !== undefined) {
    simulation.blockNumber = params.blockNumber;
  }

  return TransactionSimulationSchema.parse(simulation);
}

/**
 * Validates and returns a TransactionSimulation object
 */
export function validateTransactionSimulation(data: unknown): TransactionSimulation {
  return TransactionSimulationSchema.parse(data);
}

/**
 * Type guard for TransactionSimulation
 */
export function isTransactionSimulation(data: unknown): data is TransactionSimulation {
  const result = TransactionSimulationSchema.safeParse(data);
  return result.success;
}