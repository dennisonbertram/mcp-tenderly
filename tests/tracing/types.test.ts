/**
 * Tests for Transaction Tracing Types
 * Testing tracing interfaces, validation, and factory functions
 */

import { describe, it, expect } from 'vitest';
import { z } from 'zod';
import {
  TransactionTrace,
  TraceStep,
  GasAnalysis,
  CallFrame,
  TransactionTraceSchema,
  TraceStepSchema,
  GasAnalysisSchema,
  CallFrameSchema,
  createTransactionTrace,
  createTraceStep,
  createGasAnalysis,
  createCallFrame,
  validateTransactionTrace
} from '../../src/tracing/types';

describe('Transaction Tracing Types', () => {
  describe('TraceStep Interface', () => {
    it('should accept valid trace step', () => {
      const step: TraceStep = {
        pc: 0,
        op: 'PUSH1',
        gas: 100000n,
        gasCost: 3n,
        depth: 1,
        stack: ['0x60', '0x40'],
        memory: [],
        storage: {},
        error: undefined
      };

      expect(step).toBeDefined();
      expect(step.op).toBe('PUSH1');
      expect(step.gas).toBe(100000n);
      expect(step.gasCost).toBe(3n);
    });

    it('should accept trace step with error', () => {
      const step: TraceStep = {
        pc: 100,
        op: 'REVERT',
        gas: 0n,
        gasCost: 0n,
        depth: 1,
        stack: [],
        memory: [],
        storage: {},
        error: 'execution reverted'
      };

      expect(step.error).toBe('execution reverted');
    });

    it('should validate trace step with Zod', () => {
      const step = {
        pc: 0,
        op: 'PUSH1',
        gas: '100000',
        gasCost: '3',
        depth: 1,
        stack: ['0x60'],
        memory: [],
        storage: {}
      };

      const result = TraceStepSchema.safeParse(step);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.gas).toBe(100000n);
        expect(result.data.gasCost).toBe(3n);
      }
    });

    it('should reject invalid opcode', () => {
      const invalidStep = {
        pc: 0,
        op: '',
        gas: '100000',
        gasCost: '3',
        depth: 1,
        stack: [],
        memory: [],
        storage: {}
      };

      const result = TraceStepSchema.safeParse(invalidStep);
      expect(result.success).toBe(false);
    });
  });

  describe('GasAnalysis Interface', () => {
    it('should accept valid gas analysis', () => {
      const analysis: GasAnalysis = {
        totalGasUsed: 50000n,
        baseGas: 21000n,
        computeGas: 20000n,
        storageGas: 9000n,
        memoryGas: 0n,
        refundedGas: 0n,
        effectiveGasPrice: 30000000000n, // 30 gwei
        totalCost: 1500000000000000n // 0.0015 ETH
      };

      expect(analysis).toBeDefined();
      expect(analysis.totalGasUsed).toBe(50000n);
      expect(analysis.baseGas).toBe(21000n);
    });

    it('should validate gas analysis with Zod', () => {
      const analysis = {
        totalGasUsed: '50000',
        baseGas: '21000',
        computeGas: '20000',
        storageGas: '9000',
        memoryGas: '0',
        refundedGas: '0',
        effectiveGasPrice: '30000000000',
        totalCost: '1500000000000000'
      };

      const result = GasAnalysisSchema.safeParse(analysis);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.totalGasUsed).toBe(50000n);
        expect(result.data.totalCost).toBe(1500000000000000n);
      }
    });
  });

  describe('CallFrame Interface', () => {
    it('should accept valid call frame', () => {
      const frame: CallFrame = {
        type: 'CALL',
        from: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb0',
        to: '0x5B38Da6a701c568545dCfcB03FcB875f56beddC4',
        value: 0n,
        gas: 100000n,
        gasUsed: 21000n,
        input: '0x',
        output: '0x',
        error: undefined,
        calls: []
      };

      expect(frame).toBeDefined();
      expect(frame.type).toBe('CALL');
      expect(frame.gas).toBe(100000n);
      expect(frame.calls).toEqual([]);
    });

    it('should accept nested call frames', () => {
      const innerFrame: CallFrame = {
        type: 'DELEGATECALL',
        from: '0x5B38Da6a701c568545dCfcB03FcB875f56beddC4',
        to: '0x1234567890123456789012345678901234567890',
        value: 0n,
        gas: 50000n,
        gasUsed: 10000n,
        input: '0x123456',
        output: '0xabcdef',
        calls: []
      };

      const frame: CallFrame = {
        type: 'CALL',
        from: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb0',
        to: '0x5B38Da6a701c568545dCfcB03FcB875f56beddC4',
        value: 1000000000000000000n,
        gas: 100000n,
        gasUsed: 50000n,
        input: '0x',
        output: '0x',
        calls: [innerFrame]
      };

      expect(frame.calls).toHaveLength(1);
      expect(frame.calls[0]).toBe(innerFrame);
    });

    it('should validate call frame with Zod', () => {
      const frame = {
        type: 'CALL',
        from: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb0',
        to: '0x5B38Da6a701c568545dCfcB03FcB875f56beddC4',
        value: '0',
        gas: '100000',
        gasUsed: '21000',
        input: '0x',
        output: '0x',
        calls: []
      };

      const result = CallFrameSchema.safeParse(frame);
      expect(result.success).toBe(true);
    });

    it('should reject invalid call type', () => {
      const invalidFrame = {
        type: 'INVALID_TYPE',
        from: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb0',
        to: '0x5B38Da6a701c568545dCfcB03FcB875f56beddC4',
        value: '0',
        gas: '100000',
        gasUsed: '21000',
        input: '0x',
        output: '0x',
        calls: []
      };

      const result = CallFrameSchema.safeParse(invalidFrame);
      expect(result.success).toBe(false);
    });
  });

  describe('TransactionTrace Interface', () => {
    it('should accept valid transaction trace', () => {
      const trace: TransactionTrace = {
        transactionHash: '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
        network: 'mainnet',
        steps: [],
        gasAnalysis: {
          totalGasUsed: 21000n,
          baseGas: 21000n,
          computeGas: 0n,
          storageGas: 0n,
          memoryGas: 0n,
          refundedGas: 0n,
          effectiveGasPrice: 30000000000n,
          totalCost: 630000000000000n
        },
        callTree: [],
        blockNumber: 18000000,
        timestamp: new Date('2024-01-01T00:00:00Z')
      };

      expect(trace).toBeDefined();
      expect(trace.transactionHash).toBe('0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef');
      expect(trace.network).toBe('mainnet');
      expect(trace.gasAnalysis.totalGasUsed).toBe(21000n);
    });

    it('should validate transaction trace with Zod', () => {
      const trace = {
        transactionHash: '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
        network: 'mainnet',
        steps: [],
        gasAnalysis: {
          totalGasUsed: '21000',
          baseGas: '21000',
          computeGas: '0',
          storageGas: '0',
          memoryGas: '0',
          refundedGas: '0',
          effectiveGasPrice: '30000000000',
          totalCost: '630000000000000'
        },
        callTree: [],
        blockNumber: 18000000,
        timestamp: '2024-01-01T00:00:00Z'
      };

      const result = TransactionTraceSchema.safeParse(trace);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.gasAnalysis.totalGasUsed).toBe(21000n);
        expect(result.data.timestamp).toBeInstanceOf(Date);
      }
    });
  });

  describe('Factory Functions', () => {
    describe('createTraceStep', () => {
      it('should create valid trace step with defaults', () => {
        const step = createTraceStep({
          pc: 0,
          op: 'PUSH1'
        });

        expect(step.pc).toBe(0);
        expect(step.op).toBe('PUSH1');
        expect(step.gas).toBe(0n);
        expect(step.gasCost).toBe(0n);
        expect(step.depth).toBe(0);
        expect(step.stack).toEqual([]);
        expect(step.memory).toEqual([]);
        expect(step.storage).toEqual({});
      });
    });

    describe('createGasAnalysis', () => {
      it('should create gas analysis with defaults', () => {
        const analysis = createGasAnalysis({
          totalGasUsed: 50000n
        });

        expect(analysis.totalGasUsed).toBe(50000n);
        expect(analysis.baseGas).toBe(0n);
        expect(analysis.computeGas).toBe(0n);
        expect(analysis.storageGas).toBe(0n);
        expect(analysis.memoryGas).toBe(0n);
        expect(analysis.refundedGas).toBe(0n);
        expect(analysis.effectiveGasPrice).toBe(0n);
        expect(analysis.totalCost).toBe(0n);
      });
    });

    describe('createCallFrame', () => {
      it('should create call frame with defaults', () => {
        const frame = createCallFrame({
          type: 'CALL',
          from: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb0',
          to: '0x5B38Da6a701c568545dCfcB03FcB875f56beddC4'
        });

        expect(frame.type).toBe('CALL');
        expect(frame.value).toBe(0n);
        expect(frame.gas).toBe(0n);
        expect(frame.gasUsed).toBe(0n);
        expect(frame.input).toBe('0x');
        expect(frame.output).toBe('0x');
        expect(frame.calls).toEqual([]);
      });
    });

    describe('createTransactionTrace', () => {
      it('should create transaction trace with defaults', () => {
        const trace = createTransactionTrace({
          transactionHash: '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
          network: 'mainnet'
        });

        expect(trace.transactionHash).toBe('0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef');
        expect(trace.network).toBe('mainnet');
        expect(trace.steps).toEqual([]);
        expect(trace.gasAnalysis).toBeDefined();
        expect(trace.callTree).toEqual([]);
        expect(trace.timestamp).toBeInstanceOf(Date);
      });
    });
  });

  describe('Validation Helper', () => {
    it('should validate and return valid trace', () => {
      const input = {
        transactionHash: '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
        network: 'mainnet',
        steps: [],
        gasAnalysis: {
          totalGasUsed: '21000',
          baseGas: '21000',
          computeGas: '0',
          storageGas: '0',
          memoryGas: '0',
          refundedGas: '0',
          effectiveGasPrice: '30000000000',
          totalCost: '630000000000000'
        },
        callTree: []
      };

      const trace = validateTransactionTrace(input);
      expect(trace.gasAnalysis.totalGasUsed).toBe(21000n);
    });

    it('should throw ZodError for invalid trace', () => {
      const invalidInput = {
        transactionHash: 'invalid',
        network: 'mainnet'
      };

      expect(() => {
        validateTransactionTrace(invalidInput);
      }).toThrow(z.ZodError);
    });
  });
});