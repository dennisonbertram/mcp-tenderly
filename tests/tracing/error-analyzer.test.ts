/**
 * Tests for ErrorAnalyzer implementation
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { ErrorAnalyzer } from '../../src/tracing/error-analyzer';
import {
  createTransactionTrace,
  createTraceStep,
  createCallFrame,
  createGasAnalysis
} from '../../src/tracing/types';

describe('ErrorAnalyzer', () => {
  let analyzer: ErrorAnalyzer;

  beforeEach(() => {
    analyzer = new ErrorAnalyzer();
  });

  describe('analyzeError', () => {
    it('should analyze revert with custom error', async () => {
      const trace = createTransactionTrace({
        transactionHash: '0x' + '1'.repeat(64),
        network: 'mainnet',
        steps: [
          createTraceStep({ 
            pc: 0, 
            op: 'REVERT', 
            gas: 50000n,
            error: 'execution reverted: InsufficientBalance(1000000000000000000, 500000000000000000)'
          })
        ],
        gasAnalysis: createGasAnalysis({ totalGasUsed: 30000n }),
        callTree: []
      });

      const analysis = await analyzer.analyzeError(trace);

      expect(analysis).toBeDefined();
      expect(analysis!.type).toBe('REVERT');
      expect(analysis!.decoded).toBeDefined();
      expect(analysis!.decoded!.signature).toBe('InsufficientBalance(uint256,uint256)');
      expect(analysis!.decoded!.params).toEqual([
        '1000000000000000000',
        '500000000000000000'
      ]);
      expect(analysis!.suggestions).toContain('Required: 1 ETH, Available: 0.5 ETH');
    });

    it('should analyze revert with Error(string) pattern', async () => {
      const trace = createTransactionTrace({
        transactionHash: '0x' + '2'.repeat(64),
        network: 'mainnet',
        steps: [
          createTraceStep({ 
            pc: 0, 
            op: 'REVERT', 
            gas: 50000n,
            error: 'execution reverted: Error(Not authorized)'
          })
        ],
        gasAnalysis: createGasAnalysis({ totalGasUsed: 30000n }),
        callTree: []
      });

      const analysis = await analyzer.analyzeError(trace);

      expect(analysis).toBeDefined();
      expect(analysis!.decoded).toBeDefined();
      expect(analysis!.decoded!.signature).toBe('Error(string)');
      expect(analysis!.decoded!.params).toEqual(['Not authorized']);
      expect(analysis!.suggestions).toContain('Check authorization requirements');
    });

    it('should analyze out-of-gas error', async () => {
      const trace = createTransactionTrace({
        transactionHash: '0x' + '3'.repeat(64),
        network: 'mainnet',
        steps: [
          createTraceStep({ pc: 0, op: 'SSTORE', gas: 5000n, gasCost: 20000n })
        ],
        gasAnalysis: createGasAnalysis({ 
          totalGasUsed: 3000000n,
          computeGas: 2900000n,
          storageGas: 100000n
        }),
        callTree: [
          createCallFrame({
            type: 'CALL',
            from: '0x' + '0'.repeat(40),
            to: '0x' + '1'.repeat(40),
            gas: 3000000n,
            gasUsed: 3000000n,
            error: 'out of gas'
          })
        ]
      });

      const analysis = await analyzer.analyzeError(trace);

      expect(analysis).toBeDefined();
      expect(analysis!.type).toBe('OUT_OF_GAS');
      expect(analysis!.suggestions).toContain('Increase gas limit by at least 20%');
      expect(analysis!.suggestions).toContain('Current: 3000000, Suggested: 3600000');
    });

    it('should analyze stack overflow error', async () => {
      const trace = createTransactionTrace({
        transactionHash: '0x' + '4'.repeat(64),
        network: 'mainnet',
        steps: [
          createTraceStep({ 
            pc: 0, 
            op: 'PUSH1', 
            gas: 50000n,
            stack: new Array(1024).fill('0x1'),
            error: 'stack overflow'
          })
        ],
        gasAnalysis: createGasAnalysis({ totalGasUsed: 30000n }),
        callTree: []
      });

      const analysis = await analyzer.analyzeError(trace);

      expect(analysis).toBeDefined();
      expect(analysis!.type).toBe('STACK_OVERFLOW');
      expect(analysis!.suggestions).toContain('Reduce stack depth in contract logic');
      expect(analysis!.suggestions).toContain('Consider refactoring deep recursive calls');
    });

    it('should return null for successful transactions', async () => {
      const trace = createTransactionTrace({
        transactionHash: '0x' + '5'.repeat(64),
        network: 'mainnet',
        steps: [
          createTraceStep({ pc: 0, op: 'STOP', gas: 50000n })
        ],
        gasAnalysis: createGasAnalysis({ totalGasUsed: 21000n }),
        callTree: []
      });

      const analysis = await analyzer.analyzeError(trace);
      expect(analysis).toBeNull();
    });
  });

  describe('decodeRevertReason', () => {
    it('should decode custom error with parameters', () => {
      const errorMsg = 'execution reverted: TransferFailed(0x1234567890123456789012345678901234567890, 1000000000000000000)';
      const decoded = analyzer.decodeRevertReason(errorMsg);

      expect(decoded).toBeDefined();
      expect(decoded!.signature).toBe('TransferFailed(address,uint256)');
      expect(decoded!.params).toEqual([
        '0x1234567890123456789012345678901234567890',
        '1000000000000000000'
      ]);
    });

    it('should decode Error(string) pattern', () => {
      const errorMsg = 'execution reverted: Error(Insufficient funds)';
      const decoded = analyzer.decodeRevertReason(errorMsg);

      expect(decoded).toBeDefined();
      expect(decoded!.signature).toBe('Error(string)');
      expect(decoded!.params).toEqual(['Insufficient funds']);
    });

    it('should decode Panic(uint256) pattern', () => {
      const errorMsg = 'execution reverted: Panic(0x11)';
      const decoded = analyzer.decodeRevertReason(errorMsg);

      expect(decoded).toBeDefined();
      expect(decoded!.signature).toBe('Panic(uint256)');
      expect(decoded!.params).toEqual(['0x11']);
      expect(decoded!.panicReason).toBe('Arithmetic overflow or underflow');
    });

    it('should handle simple revert messages', () => {
      const errorMsg = 'execution reverted: Insufficient balance';
      const decoded = analyzer.decodeRevertReason(errorMsg);

      expect(decoded).toBeDefined();
      expect(decoded!.signature).toBe('Error(string)');
      expect(decoded!.params).toEqual(['Insufficient balance']);
    });

    it('should return undefined for non-revert errors', () => {
      const errorMsg = 'out of gas';
      const decoded = analyzer.decodeRevertReason(errorMsg);
      expect(decoded).toBeUndefined();
    });
  });

  describe('detectErrorPattern', () => {
    it('should detect insufficient balance pattern', () => {
      const pattern = analyzer.detectErrorPattern('Insufficient balance');
      expect(pattern).toBe('INSUFFICIENT_FUNDS');
    });

    it('should detect unauthorized access pattern', () => {
      const pattern = analyzer.detectErrorPattern('Not authorized');
      expect(pattern).toBe('UNAUTHORIZED');
    });

    it('should detect invalid input pattern', () => {
      const pattern = analyzer.detectErrorPattern('Invalid input parameters');
      expect(pattern).toBe('INVALID_INPUT');
    });

    it('should detect deadline expired pattern', () => {
      const pattern = analyzer.detectErrorPattern('Deadline has expired');
      expect(pattern).toBe('DEADLINE_EXPIRED');
    });

    it('should detect reentrancy pattern', () => {
      const pattern = analyzer.detectErrorPattern('ReentrancyGuard: reentrant call');
      expect(pattern).toBe('REENTRANCY');
    });

    it('should return UNKNOWN for unrecognized patterns', () => {
      const pattern = analyzer.detectErrorPattern('Some random error');
      expect(pattern).toBe('UNKNOWN');
    });
  });

  describe('suggestFixes', () => {
    it('should suggest fixes for insufficient funds', () => {
      const suggestions = analyzer.suggestFixes('INSUFFICIENT_FUNDS', {
        value: 1000000000000000000n,
        balance: 500000000000000000n
      });

      expect(suggestions).toContain('Ensure account has sufficient balance');
      expect(suggestions).toContain('Required: 1 ETH, Available: 0.5 ETH');
      expect(suggestions).toContain('Consider reducing transaction value');
    });

    it('should suggest fixes for unauthorized access', () => {
      const suggestions = analyzer.suggestFixes('UNAUTHORIZED', {});

      expect(suggestions).toContain('Check authorization requirements');
      expect(suggestions).toContain('Ensure sender has required role or permission');
      expect(suggestions).toContain('Verify contract ownership');
    });

    it('should suggest fixes for gas issues', () => {
      const suggestions = analyzer.suggestFixes('GAS', {
        gasUsed: 3000000n,
        gasLimit: 3000000n
      });

      expect(suggestions).toContain('Increase gas limit by at least 20%');
      expect(suggestions).toContain('Current: 3000000, Suggested: 3600000');
      expect(suggestions).toContain('Optimize contract code to reduce gas consumption');
    });

    it('should suggest fixes for deadline expired', () => {
      const suggestions = analyzer.suggestFixes('DEADLINE_EXPIRED', {});

      expect(suggestions).toContain('Set a longer deadline for the transaction');
      expect(suggestions).toContain('Submit transaction earlier');
      expect(suggestions).toContain('Check current block timestamp');
    });

    it('should suggest fixes for reentrancy', () => {
      const suggestions = analyzer.suggestFixes('REENTRANCY', {});

      expect(suggestions).toContain('Transaction attempted to re-enter protected function');
      expect(suggestions).toContain('Review contract interaction flow');
      expect(suggestions).toContain('Ensure external calls follow checks-effects-interactions pattern');
    });
  });

  describe('findRootCause', () => {
    it('should find root cause for nested call failures', async () => {
      const trace = createTransactionTrace({
        transactionHash: '0x' + '6'.repeat(64),
        network: 'mainnet',
        steps: [],
        gasAnalysis: createGasAnalysis({ totalGasUsed: 100000n }),
        callTree: [
          createCallFrame({
            type: 'CALL',
            from: '0x' + '0'.repeat(40),
            to: '0x' + '1'.repeat(40),
            gas: 200000n,
            gasUsed: 100000n,
            calls: [
              createCallFrame({
                type: 'CALL',
                from: '0x' + '1'.repeat(40),
                to: '0x' + '2'.repeat(40),
                gas: 150000n,
                gasUsed: 80000n,
                calls: [
                  createCallFrame({
                    type: 'CALL',
                    from: '0x' + '2'.repeat(40),
                    to: '0x' + '3'.repeat(40),
                    gas: 100000n,
                    gasUsed: 50000n,
                    error: 'execution reverted: Token transfer failed'
                  })
                ]
              })
            ]
          })
        ]
      });

      const rootCause = await analyzer.findRootCause(trace);

      expect(rootCause).toBeDefined();
      expect(rootCause!.address).toBe('0x' + '3'.repeat(40));
      expect(rootCause!.error).toContain('Token transfer failed');
      expect(rootCause!.depth).toBe(3);
      expect(rootCause!.callPath).toEqual([
        '0x' + '0'.repeat(40),
        '0x' + '1'.repeat(40),
        '0x' + '2'.repeat(40),
        '0x' + '3'.repeat(40)
      ]);
    });

    it('should return null for successful traces', async () => {
      const trace = createTransactionTrace({
        transactionHash: '0x' + '7'.repeat(64),
        network: 'mainnet',
        steps: [],
        gasAnalysis: createGasAnalysis({ totalGasUsed: 21000n }),
        callTree: []
      });

      const rootCause = await analyzer.findRootCause(trace);
      expect(rootCause).toBeNull();
    });
  });

  describe('getPanicReason', () => {
    it('should identify arithmetic overflow/underflow', () => {
      const reason = analyzer.getPanicReason('0x11');
      expect(reason).toBe('Arithmetic overflow or underflow');
    });

    it('should identify division by zero', () => {
      const reason = analyzer.getPanicReason('0x12');
      expect(reason).toBe('Division or modulo by zero');
    });

    it('should identify invalid enum value', () => {
      const reason = analyzer.getPanicReason('0x21');
      expect(reason).toBe('Invalid enum value');
    });

    it('should identify invalid storage access', () => {
      const reason = analyzer.getPanicReason('0x22');
      expect(reason).toBe('Invalid storage byte array access');
    });

    it('should identify pop on empty array', () => {
      const reason = analyzer.getPanicReason('0x31');
      expect(reason).toBe('Pop on empty array');
    });

    it('should identify array out of bounds', () => {
      const reason = analyzer.getPanicReason('0x32');
      expect(reason).toBe('Array index out of bounds');
    });

    it('should identify memory allocation overflow', () => {
      const reason = analyzer.getPanicReason('0x41');
      expect(reason).toBe('Memory allocation overflow');
    });

    it('should identify zero initialized function pointer', () => {
      const reason = analyzer.getPanicReason('0x51');
      expect(reason).toBe('Called zero-initialized function pointer');
    });

    it('should return unknown for unrecognized codes', () => {
      const reason = analyzer.getPanicReason('0x99');
      expect(reason).toBe('Unknown panic code: 0x99');
    });
  });
});