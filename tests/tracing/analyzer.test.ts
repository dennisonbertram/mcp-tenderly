/**
 * Tests for TraceAnalyzer implementation
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { TraceAnalyzer } from '../../src/tracing/analyzer';
import { TenderlyClient } from '../../src/tenderly/client';
import { CacheManager } from '../../src/cache';
import { 
  createTransactionTrace,
  createTraceStep,
  createCallFrame,
  createGasAnalysis
} from '../../src/tracing/types';

// Mock dependencies
vi.mock('../../src/tenderly/client');
vi.mock('../../src/cache');

describe('TraceAnalyzer', () => {
  let analyzer: TraceAnalyzer;
  let mockClient: TenderlyClient;
  let mockCache: CacheManager<any>;

  beforeEach(() => {
    mockClient = {
      getTransactionTrace: vi.fn(),
      simulateTransaction: vi.fn()
    } as any;
    
    mockCache = {
      get: vi.fn(),
      set: vi.fn(),
      has: vi.fn(),
      delete: vi.fn(),
      clear: vi.fn()
    } as any;

    analyzer = new TraceAnalyzer(mockClient, mockCache);
  });

  describe('analyzeTrace', () => {
    it('should analyze a successful transaction trace', async () => {
      const mockTrace = createTransactionTrace({
        transactionHash: '0x' + '1'.repeat(64),
        network: 'mainnet',
        steps: [
          createTraceStep({ pc: 0, op: 'PUSH1', gas: 100000n, gasCost: 3n }),
          createTraceStep({ pc: 2, op: 'PUSH1', gas: 99997n, gasCost: 3n }),
          createTraceStep({ pc: 4, op: 'ADD', gas: 99994n, gasCost: 3n }),
          createTraceStep({ pc: 5, op: 'STOP', gas: 99991n, gasCost: 0n })
        ],
        gasAnalysis: createGasAnalysis({ 
          totalGasUsed: 21009n,
          baseGas: 21000n,
          computeGas: 9n
        }),
        callTree: [
          createCallFrame({
            type: 'CALL',
            from: '0x' + '0'.repeat(40),
            to: '0x' + '1'.repeat(40),
            gas: 100000n,
            gasUsed: 21009n
          })
        ]
      });

      vi.mocked(mockClient.getTransactionTrace).mockResolvedValue(mockTrace);

      const analysis = await analyzer.analyzeTrace('0x' + '1'.repeat(64), 'mainnet');

      expect(analysis).toBeDefined();
      expect(analysis.execution.success).toBe(true);
      expect(analysis.execution.totalSteps).toBe(4);
      expect(analysis.execution.gasUsed).toBe(21009n);
      expect(analysis.errors).toHaveLength(0);
      expect(analysis.callFlow.totalCalls).toBe(1);
    });

    it('should analyze a failed transaction with revert', async () => {
      const mockTrace = createTransactionTrace({
        transactionHash: '0x' + '2'.repeat(64),
        network: 'mainnet',
        steps: [
          createTraceStep({ pc: 0, op: 'PUSH1', gas: 100000n, gasCost: 3n }),
          createTraceStep({ pc: 2, op: 'PUSH1', gas: 99997n, gasCost: 3n }),
          createTraceStep({ 
            pc: 4, 
            op: 'REVERT', 
            gas: 99994n, 
            gasCost: 0n,
            error: 'execution reverted: Insufficient balance'
          })
        ],
        gasAnalysis: createGasAnalysis({ 
          totalGasUsed: 50000n,
          baseGas: 21000n,
          computeGas: 29000n
        }),
        callTree: [
          createCallFrame({
            type: 'CALL',
            from: '0x' + '0'.repeat(40),
            to: '0x' + '1'.repeat(40),
            gas: 100000n,
            gasUsed: 50000n,
            error: 'execution reverted: Insufficient balance'
          })
        ]
      });

      vi.mocked(mockClient.getTransactionTrace).mockResolvedValue(mockTrace);

      const analysis = await analyzer.analyzeTrace('0x' + '2'.repeat(64), 'mainnet');

      expect(analysis.execution.success).toBe(false);
      expect(analysis.execution.revertReason).toBe('Insufficient balance');
      expect(analysis.errors).toHaveLength(1);
      expect(analysis.errors[0].type).toBe('REVERT');
      expect(analysis.errors[0].message).toContain('Insufficient balance');
      expect(analysis.recommendations).toContain('Check contract requirements before sending transaction');
    });

    it('should use cache when available', async () => {
      const cacheKey = 'trace:mainnet:0x' + '3'.repeat(64);
      const cachedAnalysis = {
        execution: { success: true, totalSteps: 10, gasUsed: 30000n },
        errors: []
      };

      vi.mocked(mockCache.has).mockReturnValue(true);
      vi.mocked(mockCache.get).mockReturnValue(cachedAnalysis);

      const analysis = await analyzer.analyzeTrace('0x' + '3'.repeat(64), 'mainnet');

      expect(mockCache.has).toHaveBeenCalledWith(cacheKey);
      expect(mockCache.get).toHaveBeenCalledWith(cacheKey);
      expect(mockClient.getTransactionTrace).not.toHaveBeenCalled();
      expect(analysis).toBe(cachedAnalysis);
    });

    it('should cache analysis results', async () => {
      const mockTrace = createTransactionTrace({
        transactionHash: '0x' + '4'.repeat(64),
        network: 'mainnet',
        steps: [],
        gasAnalysis: createGasAnalysis({ totalGasUsed: 21000n }),
        callTree: []
      });

      vi.mocked(mockClient.getTransactionTrace).mockResolvedValue(mockTrace);
      vi.mocked(mockCache.has).mockReturnValue(false);

      await analyzer.analyzeTrace('0x' + '4'.repeat(64), 'mainnet');

      expect(mockCache.set).toHaveBeenCalledWith(
        'trace:mainnet:0x' + '4'.repeat(64),
        expect.any(Object)
      );
    });
  });

  describe('analyzeSteps', () => {
    it('should analyze individual steps', async () => {
      const steps = [
        createTraceStep({ pc: 0, op: 'PUSH1', gas: 100000n, gasCost: 3n, depth: 0 }),
        createTraceStep({ pc: 2, op: 'PUSH20', gas: 99997n, gasCost: 3n, depth: 0 }),
        createTraceStep({ pc: 23, op: 'SSTORE', gas: 99994n, gasCost: 20000n, depth: 0, 
          storage: { '0x0': '0x1' } }),
        createTraceStep({ pc: 24, op: 'STOP', gas: 79994n, gasCost: 0n, depth: 0 })
      ];

      const analysis = await analyzer.analyzeSteps(steps);

      expect(analysis).toHaveLength(4);
      expect(analysis[0].op).toBe('PUSH1');
      expect(analysis[0].analysis.category).toBe('PUSH');
      expect(analysis[0].analysis.gasEfficiency).toBe('OPTIMAL');
      
      expect(analysis[2].op).toBe('SSTORE');
      expect(analysis[2].analysis.category).toBe('STORAGE');
      expect(analysis[2].analysis.gasEfficiency).toBe('INEFFICIENT');
      expect(analysis[2].analysis.notes).toContain('Storage operation - expensive gas cost');
    });

    it('should identify security concerns in steps', async () => {
      const steps = [
        createTraceStep({ pc: 0, op: 'DELEGATECALL', gas: 100000n, gasCost: 700n, depth: 0 }),
        createTraceStep({ pc: 1, op: 'SELFDESTRUCT', gas: 99300n, gasCost: 5000n, depth: 0 })
      ];

      const analysis = await analyzer.analyzeSteps(steps);

      expect(analysis[0].analysis.securityImpact).toBe('HIGH');
      expect(analysis[0].analysis.notes).toContain('DELEGATECALL can be dangerous if target is untrusted');
      
      expect(analysis[1].analysis.securityImpact).toBe('CRITICAL');
      expect(analysis[1].analysis.notes).toContain('SELFDESTRUCT permanently destroys the contract');
    });

    it('should handle empty steps array', async () => {
      const analysis = await analyzer.analyzeSteps([]);
      expect(analysis).toEqual([]);
    });
  });

  describe('findErrors', () => {
    it('should find revert errors in trace', async () => {
      const trace = createTransactionTrace({
        transactionHash: '0x' + '5'.repeat(64),
        network: 'mainnet',
        steps: [
          createTraceStep({ pc: 0, op: 'PUSH1', gas: 100000n }),
          createTraceStep({ 
            pc: 2, 
            op: 'REVERT', 
            gas: 99997n,
            error: 'execution reverted: Invalid input'
          })
        ],
        gasAnalysis: createGasAnalysis({ totalGasUsed: 30000n }),
        callTree: [
          createCallFrame({
            type: 'CALL',
            from: '0x' + '0'.repeat(40),
            to: '0x' + '1'.repeat(40),
            error: 'execution reverted: Invalid input'
          })
        ]
      });

      const errorAnalysis = await analyzer.findErrors(trace);

      expect(errorAnalysis).toBeDefined();
      expect(errorAnalysis.type).toBe('REVERT');
      expect(errorAnalysis.message).toContain('Invalid input');
      expect(errorAnalysis.location.step).toBe(1);
      expect(errorAnalysis.location.opcode).toBe('REVERT');
      expect(errorAnalysis.suggestions).toContain('Verify input parameters match contract requirements');
    });

    it('should detect out-of-gas errors', async () => {
      const trace = createTransactionTrace({
        transactionHash: '0x' + '6'.repeat(64),
        network: 'mainnet',
        steps: [
          createTraceStep({ pc: 0, op: 'SSTORE', gas: 5000n, gasCost: 20000n }),
        ],
        gasAnalysis: createGasAnalysis({ 
          totalGasUsed: 100000n,
          computeGas: 79000n
        }),
        callTree: [
          createCallFrame({
            type: 'CALL',
            from: '0x' + '0'.repeat(40),
            to: '0x' + '1'.repeat(40),
            gas: 100000n,
            gasUsed: 100000n,
            error: 'out of gas'
          })
        ]
      });

      const errorAnalysis = await analyzer.findErrors(trace);

      expect(errorAnalysis.type).toBe('OUT_OF_GAS');
      expect(errorAnalysis.severity).toBe('CRITICAL');
      expect(errorAnalysis.suggestions).toContain('Increase gas limit for this transaction');
      expect(errorAnalysis.suggestions).toContain('Optimize contract code to reduce gas consumption');
    });

    it('should return null for successful traces', async () => {
      const trace = createTransactionTrace({
        transactionHash: '0x' + '7'.repeat(64),
        network: 'mainnet',
        steps: [
          createTraceStep({ pc: 0, op: 'STOP', gas: 100000n })
        ],
        gasAnalysis: createGasAnalysis({ totalGasUsed: 21000n }),
        callTree: [
          createCallFrame({
            type: 'CALL',
            from: '0x' + '0'.repeat(40),
            to: '0x' + '1'.repeat(40),
            gas: 100000n,
            gasUsed: 21000n
          })
        ]
      });

      const errorAnalysis = await analyzer.findErrors(trace);
      expect(errorAnalysis).toBeNull();
    });
  });

  describe('optimizeGas', () => {
    it('should identify storage optimization opportunities', async () => {
      const trace = createTransactionTrace({
        transactionHash: '0x' + '8'.repeat(64),
        network: 'mainnet',
        steps: [
          createTraceStep({ pc: 0, op: 'SLOAD', gas: 100000n, gasCost: 2100n }),
          createTraceStep({ pc: 1, op: 'SLOAD', gas: 97900n, gasCost: 2100n }),
          createTraceStep({ pc: 2, op: 'SLOAD', gas: 95800n, gasCost: 2100n }),
          createTraceStep({ pc: 3, op: 'SSTORE', gas: 93700n, gasCost: 20000n }),
          createTraceStep({ pc: 4, op: 'SSTORE', gas: 73700n, gasCost: 20000n })
        ],
        gasAnalysis: createGasAnalysis({ 
          totalGasUsed: 66300n,
          storageGas: 46300n
        }),
        callTree: []
      });

      const optimization = await analyzer.optimizeGas(trace);

      expect(optimization).toBeDefined();
      expect(optimization.currentGasUsed).toBe(66300n);
      expect(optimization.optimizations.length).toBeGreaterThan(0);
      
      const storageOpt = optimization.optimizations.find(o => o.type === 'STORAGE_PACKING');
      expect(storageOpt).toBeDefined();
      
      expect(optimization.recommendations).toContain('Cache frequently accessed storage variables in memory');
      expect(optimization.savingsPercentage).toBeGreaterThan(0);
    });

    it('should identify loop optimization opportunities', async () => {
      const steps = [];
      // Simulate a loop pattern
      for (let i = 0; i < 10; i++) {
        steps.push(createTraceStep({ pc: i * 3, op: 'DUP1', gas: BigInt(100000 - i * 100), gasCost: 3n }));
        steps.push(createTraceStep({ pc: i * 3 + 1, op: 'SLOAD', gas: BigInt(99997 - i * 100), gasCost: 2100n }));
        steps.push(createTraceStep({ pc: i * 3 + 2, op: 'ADD', gas: BigInt(97897 - i * 100), gasCost: 3n }));
      }

      const trace = createTransactionTrace({
        transactionHash: '0x' + '9'.repeat(64),
        network: 'mainnet',
        steps,
        gasAnalysis: createGasAnalysis({ 
          totalGasUsed: 42060n,
          computeGas: 21060n,
          storageGas: 21000n
        }),
        callTree: []
      });

      const optimization = await analyzer.optimizeGas(trace);

      expect(optimization.optimizations.some(o => o.type === 'LOOP_OPTIMIZATION')).toBe(true);
      expect(optimization.recommendations).toContain('Cache array length outside of loops');
    });

    it('should handle already optimized code', async () => {
      const trace = createTransactionTrace({
        transactionHash: '0x' + 'a'.repeat(64),
        network: 'mainnet',
        steps: [
          createTraceStep({ pc: 0, op: 'PUSH1', gas: 100000n, gasCost: 3n }),
          createTraceStep({ pc: 2, op: 'STOP', gas: 99997n, gasCost: 0n })
        ],
        gasAnalysis: createGasAnalysis({ 
          totalGasUsed: 21003n,
          baseGas: 21000n,
          computeGas: 3n
        }),
        callTree: []
      });

      const optimization = await analyzer.optimizeGas(trace);

      expect(optimization.currentGasUsed).toBe(21003n);
      expect(optimization.optimizedGasEstimate).toBe(21003n);
      expect(optimization.savingsAmount).toBe(0n);
      expect(optimization.savingsPercentage).toBe(0);
      expect(optimization.recommendations).toContain('Contract appears to be well-optimized');
    });
  });

  describe('analyzeCallFlow', () => {
    it('should analyze complex nested call flows', async () => {
      const mockTrace = createTransactionTrace({
        transactionHash: '0x' + 'b'.repeat(64),
        network: 'mainnet',
        steps: [],
        gasAnalysis: createGasAnalysis({ totalGasUsed: 150000n }),
        callTree: [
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
              }),
              createCallFrame({
                type: 'CALL',
                from: '0x' + '1'.repeat(40),
                to: '0x' + '4'.repeat(40),
                gas: 30000n,
                gasUsed: 25000n,
                error: 'execution reverted'
              })
            ]
          })
        ]
      });

      vi.mocked(mockClient.getTransactionTrace).mockResolvedValue(mockTrace);

      const analysis = await analyzer.analyzeTrace('0x' + 'b'.repeat(64), 'mainnet');

      expect(analysis.callFlow.totalCalls).toBe(4);
      expect(analysis.callFlow.maxDepth).toBe(3);
      expect(analysis.callFlow.failedCalls).toContain('0x' + '4'.repeat(40));
    });
  });

  describe('analyzeStateChanges', () => {
    it('should track storage state changes', async () => {
      const mockTrace = createTransactionTrace({
        transactionHash: '0x' + 'c'.repeat(64),
        network: 'mainnet',
        steps: [
          createTraceStep({ 
            pc: 0, 
            op: 'SSTORE', 
            gas: 100000n, 
            gasCost: 20000n,
            storage: { '0x0': '0x0' }
          }),
          createTraceStep({ 
            pc: 1, 
            op: 'SSTORE', 
            gas: 80000n, 
            gasCost: 5000n,
            storage: { '0x0': '0x1' }
          }),
          createTraceStep({ 
            pc: 2, 
            op: 'SSTORE', 
            gas: 75000n, 
            gasCost: 5000n,
            storage: { '0x0': '0x1', '0x1': '0x2' }
          })
        ],
        gasAnalysis: createGasAnalysis({ totalGasUsed: 50000n }),
        callTree: []
      });

      vi.mocked(mockClient.getTransactionTrace).mockResolvedValue(mockTrace);

      const analysis = await analyzer.analyzeTrace('0x' + 'c'.repeat(64), 'mainnet');

      expect(analysis.stateChanges).toHaveLength(2);
      expect(analysis.stateChanges[0].slot).toBe('0x0');
      expect(analysis.stateChanges[0].oldValue).toBe('0x0');
      expect(analysis.stateChanges[0].newValue).toBe('0x1');
      expect(analysis.stateChanges[1].slot).toBe('0x1');
    });
  });
});