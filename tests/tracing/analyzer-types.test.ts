/**
 * Tests for trace analyzer types and interfaces
 */

import { describe, it, expect } from 'vitest';
import {
  DetailedTraceAnalysis,
  StepAnalysis,
  ErrorAnalysis,
  GasOptimization,
  CallFlowAnalysis,
  StateChangeAnalysis,
  ErrorDetail,
  DetailedGasAnalysis,
  DebugStep,
  VariableInspection,
  StorageValue,
  BreakpointCondition,
  ExecutionContext,
  OpCodeAnalysis,
  validateDetailedTraceAnalysis,
  validateStepAnalysis,
  validateErrorAnalysis,
  validateGasOptimization,
  createDetailedTraceAnalysis,
  createStepAnalysis,
  createErrorAnalysis,
  createGasOptimization,
  isDetailedTraceAnalysis,
  isStepAnalysis,
  isErrorAnalysis,
  isGasOptimization
} from '../../src/tracing/analyzer-types';

describe('Trace Analyzer Types', () => {
  describe('DetailedTraceAnalysis', () => {
    it('should create valid DetailedTraceAnalysis with minimal data', () => {
      const analysis = createDetailedTraceAnalysis({
        trace: {
          transactionHash: '0x' + '1'.repeat(64),
          network: 'mainnet',
          steps: [],
          gasAnalysis: {
            totalGasUsed: 21000n,
            baseGas: 21000n,
            computeGas: 0n,
            storageGas: 0n,
            memoryGas: 0n,
            refundedGas: 0n,
            effectiveGasPrice: 1000000000n,
            totalCost: 21000000000000n
          },
          callTree: []
        },
        execution: {
          totalSteps: 0,
          gasUsed: 21000n,
          success: true
        },
        callFlow: {
          mainCall: {
            type: 'CALL',
            from: '0x' + '0'.repeat(40),
            to: '0x' + '1'.repeat(40),
            value: 0n,
            gas: 21000n,
            gasUsed: 21000n,
            input: '0x',
            output: '0x',
            calls: []
          },
          totalCalls: 1,
          maxDepth: 1,
          failedCalls: []
        },
        stateChanges: [],
        errors: [],
        recommendations: [],
        gasAnalysis: {
          perOpcode: {},
          expensiveOps: [],
          optimizationOpportunities: [],
          comparisons: []
        }
      });

      expect(analysis).toBeDefined();
      expect(analysis.execution.success).toBe(true);
      expect(analysis.callFlow.totalCalls).toBe(1);
      expect(analysis.errors).toHaveLength(0);
    });

    it('should handle failed transaction with revert reason', () => {
      const analysis = createDetailedTraceAnalysis({
        trace: {
          transactionHash: '0x' + '2'.repeat(64),
          network: 'mainnet',
          steps: [],
          gasAnalysis: {
            totalGasUsed: 50000n,
            baseGas: 21000n,
            computeGas: 29000n,
            storageGas: 0n,
            memoryGas: 0n,
            refundedGas: 0n,
            effectiveGasPrice: 1000000000n,
            totalCost: 50000000000000n
          },
          callTree: []
        },
        execution: {
          totalSteps: 100,
          gasUsed: 50000n,
          success: false,
          revertReason: 'Insufficient balance'
        },
        callFlow: {
          mainCall: {
            type: 'CALL',
            from: '0x' + '0'.repeat(40),
            to: '0x' + '1'.repeat(40),
            value: 1000000000000000000n,
            gas: 100000n,
            gasUsed: 50000n,
            input: '0x',
            output: '0x',
            error: 'Insufficient balance',
            calls: []
          },
          totalCalls: 1,
          maxDepth: 1,
          failedCalls: ['0x' + '1'.repeat(40)]
        },
        stateChanges: [],
        errors: [{
          type: 'REVERT',
          message: 'Insufficient balance',
          address: '0x' + '1'.repeat(40),
          step: 99,
          opcode: 'REVERT',
          stackTrace: []
        }],
        recommendations: ['Check account balance before sending transaction'],
        gasAnalysis: {
          perOpcode: { 'REVERT': 3000n },
          expensiveOps: [],
          optimizationOpportunities: [],
          comparisons: []
        }
      });

      expect(analysis.execution.success).toBe(false);
      expect(analysis.execution.revertReason).toBe('Insufficient balance');
      expect(analysis.errors).toHaveLength(1);
      expect(analysis.errors[0].type).toBe('REVERT');
    });

    it('should validate DetailedTraceAnalysis schema', () => {
      const validData = {
        trace: {
          transactionHash: '0x' + 'a'.repeat(64),
          network: 'mainnet',
          steps: [],
          gasAnalysis: {
            totalGasUsed: '21000',
            baseGas: '21000',
            computeGas: '0',
            storageGas: '0',
            memoryGas: '0',
            refundedGas: '0',
            effectiveGasPrice: '1000000000',
            totalCost: '21000000000000'
          },
          callTree: []
        },
        execution: {
          totalSteps: 0,
          gasUsed: '21000',
          success: true
        },
        callFlow: {
          mainCall: {
            type: 'CALL',
            from: '0x' + '0'.repeat(40),
            to: '0x' + '1'.repeat(40),
            value: '0',
            gas: '21000',
            gasUsed: '21000',
            input: '0x',
            output: '0x',
            calls: []
          },
          totalCalls: 1,
          maxDepth: 1,
          failedCalls: []
        },
        stateChanges: [],
        errors: [],
        recommendations: [],
        gasAnalysis: {
          perOpcode: {},
          expensiveOps: [],
          optimizationOpportunities: [],
          comparisons: []
        }
      };

      const result = validateDetailedTraceAnalysis(validData);
      expect(result).toBeDefined();
      expect(result.execution.gasUsed).toBe(21000n);
    });

    it('should use type guard correctly', () => {
      const validAnalysis = createDetailedTraceAnalysis({
        trace: {
          transactionHash: '0x' + '3'.repeat(64),
          network: 'mainnet',
          steps: [],
          gasAnalysis: {
            totalGasUsed: 21000n,
            baseGas: 21000n,
            computeGas: 0n,
            storageGas: 0n,
            memoryGas: 0n,
            refundedGas: 0n,
            effectiveGasPrice: 1000000000n,
            totalCost: 21000000000000n
          },
          callTree: []
        },
        execution: {
          totalSteps: 0,
          gasUsed: 21000n,
          success: true
        },
        callFlow: {
          mainCall: {
            type: 'CALL',
            from: '0x' + '0'.repeat(40),
            to: '0x' + '1'.repeat(40),
            value: 0n,
            gas: 21000n,
            gasUsed: 21000n,
            input: '0x',
            output: '0x',
            calls: []
          },
          totalCalls: 1,
          maxDepth: 1,
          failedCalls: []
        },
        stateChanges: [],
        errors: [],
        recommendations: [],
        gasAnalysis: {
          perOpcode: {},
          expensiveOps: [],
          optimizationOpportunities: [],
          comparisons: []
        }
      });

      expect(isDetailedTraceAnalysis(validAnalysis)).toBe(true);
      expect(isDetailedTraceAnalysis({})).toBe(false);
      expect(isDetailedTraceAnalysis(null)).toBe(false);
    });
  });

  describe('StepAnalysis', () => {
    it('should create valid StepAnalysis', () => {
      const stepAnalysis = createStepAnalysis({
        step: 0,
        pc: 0,
        op: 'PUSH1',
        gas: 1000000n,
        gasCost: 3n,
        depth: 0,
        context: {
          address: '0x' + '1'.repeat(40),
          caller: '0x' + '0'.repeat(40),
          callValue: 0n,
          callData: '0x',
          stack: [],
          memory: [],
          storage: {},
          returnData: '0x'
        },
        analysis: {
          category: 'STACK',
          subcategory: 'PUSH',
          gasEfficiency: 'OPTIMAL',
          securityImpact: 'NONE',
          notes: []
        }
      });

      expect(stepAnalysis).toBeDefined();
      expect(stepAnalysis.op).toBe('PUSH1');
      expect(stepAnalysis.analysis.category).toBe('STACK');
    });

    it('should handle step with error', () => {
      const stepAnalysis = createStepAnalysis({
        step: 10,
        pc: 100,
        op: 'REVERT',
        gas: 50000n,
        gasCost: 0n,
        depth: 1,
        error: 'Execution reverted',
        context: {
          address: '0x' + '2'.repeat(40),
          caller: '0x' + '1'.repeat(40),
          callValue: 0n,
          callData: '0x',
          stack: ['0x1'],
          memory: [],
          storage: {},
          returnData: '0x08c379a0' // Error selector
        },
        analysis: {
          category: 'CONTROL',
          subcategory: 'REVERT',
          gasEfficiency: 'WASTED',
          securityImpact: 'HIGH',
          notes: ['Transaction reverted', 'Gas consumed but state not changed']
        }
      });

      expect(stepAnalysis.error).toBe('Execution reverted');
      expect(stepAnalysis.analysis.securityImpact).toBe('HIGH');
    });

    it('should validate StepAnalysis schema', () => {
      const validData = {
        step: 0,
        pc: 0,
        op: 'ADD',
        gas: '100000',
        gasCost: '3',
        depth: 0,
        context: {
          address: '0x' + 'a'.repeat(40),
          caller: '0x' + 'b'.repeat(40),
          callValue: '0',
          callData: '0x',
          stack: [],
          memory: [],
          storage: {},
          returnData: '0x'
        },
        analysis: {
          category: 'ARITHMETIC',
          subcategory: 'ADD',
          gasEfficiency: 'OPTIMAL',
          securityImpact: 'NONE',
          notes: []
        }
      };

      const result = validateStepAnalysis(validData);
      expect(result).toBeDefined();
      expect(result.gas).toBe(100000n);
    });

    it('should use type guard correctly', () => {
      const validStep = createStepAnalysis({
        step: 0,
        pc: 0,
        op: 'STOP',
        gas: 0n,
        gasCost: 0n,
        depth: 0,
        context: {
          address: '0x' + '0'.repeat(40),
          caller: '0x' + '0'.repeat(40),
          callValue: 0n,
          callData: '0x',
          stack: [],
          memory: [],
          storage: {},
          returnData: '0x'
        },
        analysis: {
          category: 'CONTROL',
          subcategory: 'STOP',
          gasEfficiency: 'OPTIMAL',
          securityImpact: 'NONE',
          notes: []
        }
      });

      expect(isStepAnalysis(validStep)).toBe(true);
      expect(isStepAnalysis({ op: 'INVALID' })).toBe(false);
    });
  });

  describe('ErrorAnalysis', () => {
    it('should create valid ErrorAnalysis for revert', () => {
      const errorAnalysis = createErrorAnalysis({
        type: 'REVERT',
        message: 'Insufficient funds',
        decoded: {
          signature: 'Error(string)',
          params: ['Insufficient funds']
        },
        location: {
          address: '0x' + '1'.repeat(40),
          step: 150,
          pc: 500,
          opcode: 'REVERT'
        },
        context: {
          callStack: [
            '0x' + '0'.repeat(40),
            '0x' + '1'.repeat(40)
          ],
          gasUsed: 45000n,
          gasLimit: 100000n,
          value: 1000000000000000000n
        },
        suggestions: [
          'Check account balance before transaction',
          'Reduce transaction value'
        ],
        severity: 'HIGH',
        category: 'INSUFFICIENT_FUNDS'
      });

      expect(errorAnalysis).toBeDefined();
      expect(errorAnalysis.type).toBe('REVERT');
      expect(errorAnalysis.suggestions).toHaveLength(2);
    });

    it('should handle out-of-gas error', () => {
      const errorAnalysis = createErrorAnalysis({
        type: 'OUT_OF_GAS',
        message: 'Out of gas',
        location: {
          address: '0x' + '2'.repeat(40),
          step: 5000,
          pc: 10000,
          opcode: 'SSTORE'
        },
        context: {
          callStack: ['0x' + '0'.repeat(40)],
          gasUsed: 3000000n,
          gasLimit: 3000000n,
          value: 0n
        },
        suggestions: [
          'Increase gas limit',
          'Optimize contract code to reduce gas consumption',
          'Consider breaking operation into smaller transactions'
        ],
        severity: 'CRITICAL',
        category: 'GAS'
      });

      expect(errorAnalysis.type).toBe('OUT_OF_GAS');
      expect(errorAnalysis.severity).toBe('CRITICAL');
    });

    it('should validate ErrorAnalysis schema', () => {
      const validData = {
        type: 'INVALID_OPCODE',
        message: 'Invalid opcode 0xfe',
        location: {
          address: '0x' + 'c'.repeat(40),
          step: 100,
          pc: 200,
          opcode: 'INVALID'
        },
        context: {
          callStack: ['0x' + 'd'.repeat(40)],
          gasUsed: '10000',
          gasLimit: '100000',
          value: '0'
        },
        suggestions: [],
        severity: 'CRITICAL',
        category: 'INVALID_OPERATION'
      };

      const result = validateErrorAnalysis(validData);
      expect(result).toBeDefined();
      expect(result.context.gasUsed).toBe(10000n);
    });

    it('should use type guard correctly', () => {
      const validError = createErrorAnalysis({
        type: 'STACK_UNDERFLOW',
        message: 'Stack underflow',
        location: {
          address: '0x' + '0'.repeat(40),
          step: 10,
          pc: 20,
          opcode: 'POP'
        },
        context: {
          callStack: [],
          gasUsed: 1000n,
          gasLimit: 100000n,
          value: 0n
        },
        suggestions: ['Review contract logic'],
        severity: 'HIGH',
        category: 'STACK_ERROR'
      });

      expect(isErrorAnalysis(validError)).toBe(true);
      expect(isErrorAnalysis({ type: 'UNKNOWN' })).toBe(false);
    });
  });

  describe('GasOptimization', () => {
    it('should create valid GasOptimization', () => {
      const optimization = createGasOptimization({
        currentGasUsed: 150000n,
        optimizedGasEstimate: 100000n,
        savingsAmount: 50000n,
        savingsPercentage: 33.33,
        optimizations: [
          {
            type: 'STORAGE_PACKING',
            location: {
              address: '0x' + '1'.repeat(40),
              steps: [10, 20, 30]
            },
            currentCost: 60000n,
            optimizedCost: 20000n,
            savings: 40000n,
            description: 'Pack storage variables to use fewer slots',
            implementation: 'Reorder struct fields by size'
          },
          {
            type: 'LOOP_OPTIMIZATION',
            location: {
              address: '0x' + '1'.repeat(40),
              steps: [100, 101, 102]
            },
            currentCost: 30000n,
            optimizedCost: 20000n,
            savings: 10000n,
            description: 'Cache array length in loops',
            implementation: 'Store array.length in local variable'
          }
        ],
        recommendations: [
          'Consider using storage packing for struct fields',
          'Cache frequently accessed storage variables',
          'Use events instead of storage for historical data'
        ]
      });

      expect(optimization).toBeDefined();
      expect(optimization.savingsAmount).toBe(50000n);
      expect(optimization.optimizations).toHaveLength(2);
    });

    it('should handle case with no optimizations', () => {
      const optimization = createGasOptimization({
        currentGasUsed: 21000n,
        optimizedGasEstimate: 21000n,
        savingsAmount: 0n,
        savingsPercentage: 0,
        optimizations: [],
        recommendations: ['Contract is already optimized']
      });

      expect(optimization.savingsAmount).toBe(0n);
      expect(optimization.optimizations).toHaveLength(0);
    });

    it('should validate GasOptimization schema', () => {
      const validData = {
        currentGasUsed: '100000',
        optimizedGasEstimate: '80000',
        savingsAmount: '20000',
        savingsPercentage: 20,
        optimizations: [
          {
            type: 'CONSTANT_FOLDING',
            location: {
              address: '0x' + 'e'.repeat(40),
              steps: [5]
            },
            currentCost: '10000',
            optimizedCost: '3',
            savings: '9997',
            description: 'Replace computation with constant',
            implementation: 'Use pre-computed value'
          }
        ],
        recommendations: ['Use constants where possible']
      };

      const result = validateGasOptimization(validData);
      expect(result).toBeDefined();
      expect(result.currentGasUsed).toBe(100000n);
    });

    it('should use type guard correctly', () => {
      const validOptimization = createGasOptimization({
        currentGasUsed: 50000n,
        optimizedGasEstimate: 40000n,
        savingsAmount: 10000n,
        savingsPercentage: 20,
        optimizations: [],
        recommendations: []
      });

      expect(isGasOptimization(validOptimization)).toBe(true);
      expect(isGasOptimization({ currentGasUsed: 'invalid' })).toBe(false);
    });
  });

  describe('Complex nested structures', () => {
    it('should handle deeply nested call flows', () => {
      const analysis = createDetailedTraceAnalysis({
        trace: {
          transactionHash: '0x' + '4'.repeat(64),
          network: 'mainnet',
          steps: [],
          gasAnalysis: {
            totalGasUsed: 200000n,
            baseGas: 21000n,
            computeGas: 179000n,
            storageGas: 0n,
            memoryGas: 0n,
            refundedGas: 0n,
            effectiveGasPrice: 1000000000n,
            totalCost: 200000000000000n
          },
          callTree: []
        },
        execution: {
          totalSteps: 1000,
          gasUsed: 200000n,
          success: true
        },
        callFlow: {
          mainCall: {
            type: 'CALL',
            from: '0x' + '0'.repeat(40),
            to: '0x' + '1'.repeat(40),
            value: 0n,
            gas: 250000n,
            gasUsed: 200000n,
            input: '0x',
            output: '0x',
            calls: [
              {
                type: 'DELEGATECALL',
                from: '0x' + '1'.repeat(40),
                to: '0x' + '2'.repeat(40),
                value: 0n,
                gas: 200000n,
                gasUsed: 150000n,
                input: '0x',
                output: '0x',
                calls: [
                  {
                    type: 'STATICCALL',
                    from: '0x' + '2'.repeat(40),
                    to: '0x' + '3'.repeat(40),
                    value: 0n,
                    gas: 100000n,
                    gasUsed: 50000n,
                    input: '0x',
                    output: '0x',
                    calls: []
                  }
                ]
              }
            ]
          },
          totalCalls: 3,
          maxDepth: 3,
          failedCalls: []
        },
        stateChanges: [],
        errors: [],
        recommendations: [],
        gasAnalysis: {
          perOpcode: {},
          expensiveOps: [],
          optimizationOpportunities: [],
          comparisons: []
        }
      });

      expect(analysis.callFlow.maxDepth).toBe(3);
      expect(analysis.callFlow.totalCalls).toBe(3);
    });

    it('should handle multiple state changes', () => {
      const analysis = createDetailedTraceAnalysis({
        trace: {
          transactionHash: '0x' + '5'.repeat(64),
          network: 'mainnet',
          steps: [],
          gasAnalysis: {
            totalGasUsed: 100000n,
            baseGas: 21000n,
            computeGas: 79000n,
            storageGas: 40000n,
            memoryGas: 0n,
            refundedGas: 0n,
            effectiveGasPrice: 1000000000n,
            totalCost: 100000000000000n
          },
          callTree: []
        },
        execution: {
          totalSteps: 500,
          gasUsed: 100000n,
          success: true
        },
        callFlow: {
          mainCall: {
            type: 'CALL',
            from: '0x' + '0'.repeat(40),
            to: '0x' + '1'.repeat(40),
            value: 0n,
            gas: 150000n,
            gasUsed: 100000n,
            input: '0x',
            output: '0x',
            calls: []
          },
          totalCalls: 1,
          maxDepth: 1,
          failedCalls: []
        },
        stateChanges: [
          {
            address: '0x' + '1'.repeat(40),
            slot: '0x0',
            oldValue: '0x0',
            newValue: '0x1',
            step: 100
          },
          {
            address: '0x' + '1'.repeat(40),
            slot: '0x1',
            oldValue: '0x0',
            newValue: '0x' + 'f'.repeat(64),
            step: 200
          }
        ],
        errors: [],
        recommendations: [],
        gasAnalysis: {
          perOpcode: {
            'SSTORE': 40000n
          },
          expensiveOps: [
            {
              opcode: 'SSTORE',
              count: 2,
              totalGas: 40000n,
              averageGas: 20000n
            }
          ],
          optimizationOpportunities: [],
          comparisons: []
        }
      });

      expect(analysis.stateChanges).toHaveLength(2);
      expect(analysis.gasAnalysis.expensiveOps).toHaveLength(1);
    });
  });
});