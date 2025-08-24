/**
 * Tests for Transaction Simulation Types
 * Testing simulation interfaces, validation, and factory functions
 */

import { describe, it, expect } from 'vitest';
import { z } from 'zod';
import {
  TransactionSimulation,
  StateChange,
  AssetTransfer,
  TransactionLog,
  TransactionSimulationSchema,
  StateChangeSchema,
  AssetTransferSchema,
  TransactionLogSchema,
  createTransactionSimulation,
  createStateChange,
  createAssetTransfer,
  createTransactionLog,
  validateTransactionSimulation
} from '../../src/simulation/types';

describe('Transaction Simulation Types', () => {
  describe('StateChange Interface', () => {
    it('should accept valid state change', () => {
      const stateChange: StateChange = {
        address: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb0',
        key: '0x0000000000000000000000000000000000000000000000000000000000000001',
        oldValue: '0x0000000000000000000000000000000000000000000000000000000000000000',
        newValue: '0x0000000000000000000000000000000000000000000000000000000000000064'
      };

      expect(stateChange).toBeDefined();
      expect(stateChange.address).toBe('0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb0');
    });

    it('should validate state change with Zod', () => {
      const stateChange = {
        address: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb0',
        key: '0x01',
        oldValue: '0x00',
        newValue: '0x64'
      };

      const result = StateChangeSchema.safeParse(stateChange);
      expect(result.success).toBe(true);
    });

    it('should reject invalid address format', () => {
      const invalidStateChange = {
        address: 'not-an-address',
        key: '0x01',
        oldValue: '0x00',
        newValue: '0x64'
      };

      const result = StateChangeSchema.safeParse(invalidStateChange);
      expect(result.success).toBe(false);
    });
  });

  describe('AssetTransfer Interface', () => {
    it('should accept valid asset transfer', () => {
      const transfer: AssetTransfer = {
        from: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb0',
        to: '0x5B38Da6a701c568545dCfcB03FcB875f56beddC4',
        value: 1000000000000000000n, // 1 ETH in wei
        asset: 'ETH',
        type: 'native'
      };

      expect(transfer).toBeDefined();
      expect(transfer.value).toBe(1000000000000000000n);
      expect(transfer.type).toBe('native');
    });

    it('should accept ERC20 transfer', () => {
      const transfer: AssetTransfer = {
        from: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb0',
        to: '0x5B38Da6a701c568545dCfcB03FcB875f56beddC4',
        value: 100000000n, // 100 USDC (6 decimals)
        asset: 'USDC',
        type: 'erc20',
        tokenAddress: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48'
      };

      expect(transfer.type).toBe('erc20');
      expect(transfer.tokenAddress).toBeDefined();
    });

    it('should validate asset transfer with Zod', () => {
      const transfer = {
        from: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb0',
        to: '0x5B38Da6a701c568545dCfcB03FcB875f56beddC4',
        value: '1000000000000000000',
        asset: 'ETH',
        type: 'native'
      };

      const result = AssetTransferSchema.safeParse(transfer);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.value).toBe(1000000000000000000n);
      }
    });
  });

  describe('TransactionLog Interface', () => {
    it('should accept valid transaction log', () => {
      const log: TransactionLog = {
        address: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb0',
        topics: [
          '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef',
          '0x0000000000000000000000000000000000000000000000000000000000000000'
        ],
        data: '0x0000000000000000000000000000000000000000000000000000000000000064',
        logIndex: 0,
        removed: false
      };

      expect(log).toBeDefined();
      expect(log.topics).toHaveLength(2);
      expect(log.removed).toBe(false);
    });

    it('should validate transaction log with Zod', () => {
      const log = {
        address: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb0',
        topics: ['0xddf252ad'],
        data: '0x64',
        logIndex: 0,
        removed: false
      };

      const result = TransactionLogSchema.safeParse(log);
      expect(result.success).toBe(true);
    });
  });

  describe('TransactionSimulation Interface', () => {
    it('should accept valid transaction simulation', () => {
      const simulation: TransactionSimulation = {
        transactionHash: '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
        network: 'mainnet',
        success: true,
        gasUsed: 21000n,
        gasPrice: 30000000000n, // 30 gwei
        stateChanges: [],
        assetTransfers: [],
        logs: [],
        blockNumber: 18000000,
        timestamp: new Date('2024-01-01T00:00:00Z')
      };

      expect(simulation).toBeDefined();
      expect(simulation.success).toBe(true);
      expect(simulation.gasUsed).toBe(21000n);
    });

    it('should accept failed simulation with revert reason', () => {
      const simulation: TransactionSimulation = {
        transactionHash: '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
        network: 'mainnet',
        success: false,
        gasUsed: 0n,
        gasPrice: 30000000000n,
        stateChanges: [],
        assetTransfers: [],
        logs: [],
        revertReason: 'Insufficient balance',
        blockNumber: 18000000,
        timestamp: new Date()
      };

      expect(simulation.success).toBe(false);
      expect(simulation.revertReason).toBe('Insufficient balance');
    });

    it('should validate transaction simulation with Zod', () => {
      const simulation = {
        transactionHash: '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
        network: 'mainnet',
        success: true,
        gasUsed: '21000',
        gasPrice: '30000000000',
        stateChanges: [],
        assetTransfers: [],
        logs: [],
        blockNumber: 18000000,
        timestamp: '2024-01-01T00:00:00Z'
      };

      const result = TransactionSimulationSchema.safeParse(simulation);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.gasUsed).toBe(21000n);
        expect(result.data.timestamp).toBeInstanceOf(Date);
      }
    });

    it('should reject invalid transaction hash', () => {
      const invalidSimulation = {
        transactionHash: 'not-a-hash',
        network: 'mainnet',
        success: true,
        gasUsed: '21000',
        gasPrice: '30000000000',
        stateChanges: [],
        assetTransfers: [],
        logs: [],
        blockNumber: 18000000,
        timestamp: new Date()
      };

      const result = TransactionSimulationSchema.safeParse(invalidSimulation);
      expect(result.success).toBe(false);
    });
  });

  describe('Factory Functions', () => {
    describe('createStateChange', () => {
      it('should create valid state change', () => {
        const stateChange = createStateChange({
          address: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb0',
          key: '0x01'
        });

        expect(stateChange.address).toBe('0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb0');
        expect(stateChange.key).toBe('0x01');
        expect(stateChange.oldValue).toBe('0x00');
        expect(stateChange.newValue).toBe('0x00');
      });
    });

    describe('createAssetTransfer', () => {
      it('should create native asset transfer', () => {
        const transfer = createAssetTransfer({
          from: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb0',
          to: '0x5B38Da6a701c568545dCfcB03FcB875f56beddC4',
          value: 1000000000000000000n
        });

        expect(transfer.asset).toBe('ETH');
        expect(transfer.type).toBe('native');
      });

      it('should create ERC20 transfer', () => {
        const transfer = createAssetTransfer({
          from: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb0',
          to: '0x5B38Da6a701c568545dCfcB03FcB875f56beddC4',
          value: 100000000n,
          asset: 'USDC',
          type: 'erc20',
          tokenAddress: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48'
        });

        expect(transfer.type).toBe('erc20');
        expect(transfer.tokenAddress).toBe('0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48');
      });
    });

    describe('createTransactionLog', () => {
      it('should create valid transaction log', () => {
        const log = createTransactionLog({
          address: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb0',
          topics: ['0xddf252ad'],
          data: '0x64'
        });

        expect(log.logIndex).toBe(0);
        expect(log.removed).toBe(false);
      });
    });

    describe('createTransactionSimulation', () => {
      it('should create successful simulation with defaults', () => {
        const simulation = createTransactionSimulation({
          transactionHash: '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
          network: 'mainnet'
        });

        expect(simulation.success).toBe(true);
        expect(simulation.gasUsed).toBe(0n);
        expect(simulation.gasPrice).toBe(0n);
        expect(simulation.stateChanges).toEqual([]);
        expect(simulation.assetTransfers).toEqual([]);
        expect(simulation.logs).toEqual([]);
        expect(simulation.timestamp).toBeInstanceOf(Date);
      });

      it('should create failed simulation with revert reason', () => {
        const simulation = createTransactionSimulation({
          transactionHash: '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
          network: 'mainnet',
          success: false,
          revertReason: 'Out of gas'
        });

        expect(simulation.success).toBe(false);
        expect(simulation.revertReason).toBe('Out of gas');
      });
    });
  });

  describe('Validation Helper', () => {
    it('should validate and return valid simulation', () => {
      const input = {
        transactionHash: '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
        network: 'mainnet',
        success: true,
        gasUsed: '21000',
        gasPrice: '30000000000',
        stateChanges: [],
        assetTransfers: [],
        logs: [],
        blockNumber: 18000000,
        timestamp: new Date()
      };

      const simulation = validateTransactionSimulation(input);
      expect(simulation.gasUsed).toBe(21000n);
    });

    it('should throw ZodError for invalid simulation', () => {
      const invalidInput = {
        transactionHash: 'invalid',
        network: 'mainnet'
      };

      expect(() => {
        validateTransactionSimulation(invalidInput);
      }).toThrow(z.ZodError);
    });
  });
});