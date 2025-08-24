/**
 * Tests for TraceFormatter implementation
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { TraceFormatter } from '../../src/tracing/formatter';
import {
  createTransactionTrace,
  createTraceStep,
  createCallFrame,
  createGasAnalysis
} from '../../src/tracing/types';
import {
  createDetailedTraceAnalysis,
  createStepAnalysis,
  createErrorAnalysis,
  createGasOptimization
} from '../../src/tracing/analyzer-types';

describe('TraceFormatter', () => {
  let formatter: TraceFormatter;

  beforeEach(() => {
    formatter = new TraceFormatter();
  });

  describe('formatTrace', () => {
    it('should format a simple successful trace', () => {
      const trace = createTransactionTrace({
        transactionHash: '0x' + '1'.repeat(64),
        network: 'mainnet',
        steps: [
          createTraceStep({ pc: 0, op: 'PUSH1', gas: 100000n, gasCost: 3n }),
          createTraceStep({ pc: 2, op: 'STOP', gas: 99997n, gasCost: 0n })
        ],
        gasAnalysis: createGasAnalysis({ totalGasUsed: 21003n }),
        callTree: []
      });

      const formatted = formatter.formatTrace(trace);
      
      expect(formatted).toContain('Transaction: 0x1111');
      expect(formatted).toContain('Network: mainnet');
      expect(formatted).toContain('Gas Used: 21,003');
      expect(formatted).toContain('Steps: 2');
      expect(formatted).toContain('PUSH1');
      expect(formatted).toContain('STOP');
    });

    it('should format a trace with errors', () => {
      const trace = createTransactionTrace({
        transactionHash: '0x' + '2'.repeat(64),
        network: 'mainnet',
        steps: [
          createTraceStep({ 
            pc: 0, 
            op: 'REVERT', 
            gas: 50000n,
            error: 'execution reverted: Insufficient balance'
          })
        ],
        gasAnalysis: createGasAnalysis({ totalGasUsed: 30000n }),
        callTree: []
      });

      const formatted = formatter.formatTrace(trace);
      
      expect(formatted).toContain('ERROR');
      expect(formatted).toContain('REVERT');
      expect(formatted).toContain('Insufficient balance');
    });

    it('should format as JSON when requested', () => {
      const trace = createTransactionTrace({
        transactionHash: '0x' + '3'.repeat(64),
        network: 'mainnet',
        steps: [],
        gasAnalysis: createGasAnalysis({ totalGasUsed: 21000n }),
        callTree: []
      });

      const json = formatter.formatTrace(trace, 'json');
      const parsed = JSON.parse(json);
      
      expect(parsed.transactionHash).toBe('0x' + '3'.repeat(64));
      expect(parsed.network).toBe('mainnet');
      expect(parsed.gasAnalysis.totalGasUsed).toBe('21000');
    });
  });

  describe('formatCallStack', () => {
    it('should format simple call stack', () => {
      const callTree = [
        createCallFrame({
          type: 'CALL',
          from: '0x' + '0'.repeat(40),
          to: '0x' + '1'.repeat(40),
          gas: 100000n,
          gasUsed: 50000n
        })
      ];

      const formatted = formatter.formatCallStack(callTree);
      
      expect(formatted).toContain('CALL');
      expect(formatted).toContain('0x0000...0000');
      expect(formatted).toContain('0x1111...1111');
      expect(formatted).toContain('50,000');
    });

    it('should format nested call stack with ASCII tree', () => {
      const callTree = [
        createCallFrame({
          type: 'CALL',
          from: '0x' + '0'.repeat(40),
          to: '0x' + '1'.repeat(40),
          gas: 200000n,
          gasUsed: 150000n,
          calls: [
            createCallFrame({
              type: 'DELEGATECALL',
              from: '0x' + '1'.repeat(40),
              to: '0x' + '2'.repeat(40),
              gas: 150000n,
              gasUsed: 100000n,
              calls: [
                createCallFrame({
                  type: 'STATICCALL',
                  from: '0x' + '2'.repeat(40),
                  to: '0x' + '3'.repeat(40),
                  gas: 50000n,
                  gasUsed: 20000n
                })
              ]
            })
          ]
        })
      ];

      const formatted = formatter.formatCallStack(callTree);
      
      expect(formatted).toContain('└─'); // Root uses └─
      expect(formatted).toContain('DELEGATECALL');
      expect(formatted).toContain('STATICCALL');
    });

    it('should indicate failed calls', () => {
      const callTree = [
        createCallFrame({
          type: 'CALL',
          from: '0x' + '0'.repeat(40),
          to: '0x' + '1'.repeat(40),
          gas: 100000n,
          gasUsed: 50000n,
          error: 'execution reverted'
        })
      ];

      const formatted = formatter.formatCallStack(callTree);
      
      expect(formatted).toContain('FAILED');
      expect(formatted).toContain('execution reverted');
    });
  });

  describe('formatDetailedAnalysis', () => {
    it('should format complete analysis with recommendations', () => {
      const analysis = createDetailedTraceAnalysis({
        trace: createTransactionTrace({
          transactionHash: '0x' + '4'.repeat(64),
          network: 'mainnet',
          steps: [],
          gasAnalysis: createGasAnalysis({ totalGasUsed: 50000n }),
          callTree: []
        }),
        execution: {
          totalSteps: 100,
          gasUsed: 50000n,
          success: true
        },
        callFlow: {
          mainCall: createCallFrame({
            type: 'CALL',
            from: '0x' + '0'.repeat(40),
            to: '0x' + '1'.repeat(40),
            gas: 100000n,
            gasUsed: 50000n
          }),
          totalCalls: 3,
          maxDepth: 2,
          failedCalls: []
        },
        stateChanges: [
          {
            address: '0x' + '1'.repeat(40),
            slot: '0x0',
            oldValue: '0x0',
            newValue: '0x1',
            step: 50
          }
        ],
        errors: [],
        recommendations: [
          'Consider optimizing storage operations',
          'Cache frequently accessed variables'
        ],
        gasAnalysis: {
          perOpcode: { 'SSTORE': 20000n },
          expensiveOps: [],
          optimizationOpportunities: [],
          comparisons: []
        }
      });

      const formatted = formatter.formatDetailedAnalysis(analysis);
      
      expect(formatted).toContain('DETAILED TRACE ANALYSIS');
      expect(formatted).toContain('Success: ✓');
      expect(formatted).toContain('Total Steps: 100');
      expect(formatted).toContain('Gas Used: 50,000');
      expect(formatted).toContain('State Changes');
      expect(formatted).toContain('Recommendations');
      expect(formatted).toContain('Consider optimizing storage operations');
    });

    it('should format failed analysis with errors', () => {
      const analysis = createDetailedTraceAnalysis({
        trace: createTransactionTrace({
          transactionHash: '0x' + '5'.repeat(64),
          network: 'mainnet',
          steps: [],
          gasAnalysis: createGasAnalysis({ totalGasUsed: 30000n }),
          callTree: []
        }),
        execution: {
          totalSteps: 50,
          gasUsed: 30000n,
          success: false,
          revertReason: 'Insufficient balance'
        },
        callFlow: {
          mainCall: createCallFrame({
            type: 'CALL',
            from: '0x' + '0'.repeat(40),
            to: '0x' + '1'.repeat(40),
            gas: 100000n,
            gasUsed: 30000n,
            error: 'execution reverted'
          }),
          totalCalls: 1,
          maxDepth: 1,
          failedCalls: ['0x' + '1'.repeat(40)]
        },
        stateChanges: [],
        errors: [
          {
            type: 'REVERT',
            message: 'Insufficient balance',
            address: '0x' + '1'.repeat(40),
            step: 49,
            opcode: 'REVERT',
            stackTrace: []
          }
        ],
        recommendations: ['Check account balance before transaction'],
        gasAnalysis: {
          perOpcode: {},
          expensiveOps: [],
          optimizationOpportunities: [],
          comparisons: []
        }
      });

      const formatted = formatter.formatDetailedAnalysis(analysis);
      
      expect(formatted).toContain('Success: ✗');
      expect(formatted).toContain('Revert Reason: Insufficient balance');
      expect(formatted).toContain('Errors Detected');
      expect(formatted).toContain('REVERT');
      expect(formatted).toContain('Failed Calls');
    });
  });

  describe('formatErrorAnalysis', () => {
    it('should format error analysis with suggestions', () => {
      const error = createErrorAnalysis({
        type: 'REVERT',
        message: 'Insufficient balance',
        decoded: {
          signature: 'InsufficientBalance(uint256,uint256)',
          params: ['1000000000000000000', '500000000000000000']
        },
        location: {
          address: '0x' + '1'.repeat(40),
          step: 10,
          pc: 100,
          opcode: 'REVERT'
        },
        context: {
          callStack: ['0x' + '0'.repeat(40), '0x' + '1'.repeat(40)],
          gasUsed: 30000n,
          gasLimit: 100000n,
          value: 1000000000000000000n
        },
        suggestions: [
          'Check account balance',
          'Required: 1 ETH, Available: 0.5 ETH'
        ],
        severity: 'HIGH',
        category: 'INSUFFICIENT_FUNDS'
      });

      const formatted = formatter.formatErrorAnalysis(error);
      
      expect(formatted).toContain('ERROR ANALYSIS');
      expect(formatted).toContain('Type: REVERT');
      expect(formatted).toContain('Severity: HIGH');
      expect(formatted).toContain('InsufficientBalance(uint256,uint256)');
      expect(formatted).toContain('Required: 1 ETH');
      expect(formatted).toContain('Suggestions');
    });
  });

  describe('formatGasOptimization', () => {
    it('should format gas optimization recommendations', () => {
      const optimization = createGasOptimization({
        currentGasUsed: 100000n,
        optimizedGasEstimate: 70000n,
        savingsAmount: 30000n,
        savingsPercentage: 30,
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
            description: 'Pack storage variables',
            implementation: 'Reorder struct fields'
          }
        ],
        recommendations: [
          'Use storage packing',
          'Cache storage variables'
        ]
      });

      const formatted = formatter.formatGasOptimization(optimization);
      
      expect(formatted).toContain('GAS OPTIMIZATION REPORT');
      expect(formatted).toContain('Current Gas: 100,000');
      expect(formatted).toContain('Optimized: 70,000');
      expect(formatted).toContain('Savings: 30,000 (30%)');
      expect(formatted).toContain('STORAGE_PACKING');
      expect(formatted).toContain('Pack storage variables');
    });

    it('should handle no optimization case', () => {
      const optimization = createGasOptimization({
        currentGasUsed: 21000n,
        optimizedGasEstimate: 21000n,
        savingsAmount: 0n,
        savingsPercentage: 0,
        optimizations: [],
        recommendations: ['Contract is already optimized']
      });

      const formatted = formatter.formatGasOptimization(optimization);
      
      expect(formatted).toContain('No optimization opportunities found');
      expect(formatted).toContain('Contract is already optimized');
    });
  });

  describe('formatSummary', () => {
    it('should create concise summary', () => {
      const trace = createTransactionTrace({
        transactionHash: '0x' + '6'.repeat(64),
        network: 'mainnet',
        steps: Array(100).fill(null).map((_, i) => 
          createTraceStep({ pc: i, op: 'ADD', gas: BigInt(100000 - i * 100) })
        ),
        gasAnalysis: createGasAnalysis({ 
          totalGasUsed: 50000n,
          storageGas: 20000n,
          computeGas: 30000n
        }),
        callTree: []
      });

      const summary = formatter.formatSummary(trace);
      
      expect(summary).toContain('Transaction Summary');
      expect(summary).toContain('Hash: 0x6666...6666');
      expect(summary).toContain('Steps: 100');
      expect(summary).toContain('Gas: 50,000');
      expect(summary).toContain('Storage: 20,000');
      expect(summary).toContain('Compute: 30,000');
    });
  });

  describe('utilities', () => {
    it('should truncate addresses correctly', () => {
      const addr = '0x1234567890123456789012345678901234567890';
      const truncated = formatter.truncateAddress(addr);
      expect(truncated).toBe('0x1234...7890');
    });

    it('should format gas values with commas', () => {
      const formatted = formatter.formatGas(1234567n);
      expect(formatted).toBe('1,234,567');
    });

    it('should format timestamps', () => {
      const date = new Date('2024-01-01T12:00:00Z');
      const formatted = formatter.formatTimestamp(date);
      expect(formatted).toContain('2024');
      expect(formatted).toContain('12:00');
    });
  });
});