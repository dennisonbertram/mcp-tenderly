/**
 * Tests for Debug Assistant implementation
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { DebugSession } from '../../src/tracing/debugger';
import {
  createTransactionTrace,
  createTraceStep,
  createGasAnalysis
} from '../../src/tracing/types';

describe('DebugSession', () => {
  let session: DebugSession;
  let trace: ReturnType<typeof createTransactionTrace>;

  beforeEach(() => {
    trace = createTransactionTrace({
      transactionHash: '0x' + '1'.repeat(64),
      network: 'mainnet',
      steps: [
        createTraceStep({ 
          pc: 0, 
          op: 'PUSH1', 
          gas: 100000n, 
          gasCost: 3n,
          stack: [],
          memory: []
        }),
        createTraceStep({ 
          pc: 2, 
          op: 'PUSH1', 
          gas: 99997n, 
          gasCost: 3n,
          stack: ['0x60'],
          memory: []
        }),
        createTraceStep({ 
          pc: 4, 
          op: 'MSTORE', 
          gas: 99994n, 
          gasCost: 6n,
          stack: ['0x60', '0x40'],
          memory: ['0x0000000000000000000000000000000000000000000000000000000000000060']
        }),
        createTraceStep({ 
          pc: 5, 
          op: 'SLOAD', 
          gas: 99988n, 
          gasCost: 2100n,
          stack: [],
          storage: { '0x0': '0x1' }
        }),
        createTraceStep({ 
          pc: 6, 
          op: 'ADD', 
          gas: 97888n, 
          gasCost: 3n,
          stack: ['0x1', '0x2']
        }),
        createTraceStep({ 
          pc: 7, 
          op: 'STOP', 
          gas: 97885n, 
          gasCost: 0n,
          stack: ['0x3']
        })
      ],
      gasAnalysis: createGasAnalysis({ totalGasUsed: 2115n }),
      callTree: []
    });

    session = new DebugSession(trace);
  });

  describe('initialization', () => {
    it('should initialize at step 0', () => {
      const state = session.getCurrentState();
      expect(state.currentStep).toBe(0);
      expect(state.totalSteps).toBe(6);
      expect(state.canStepForward).toBe(true);
      expect(state.canStepBackward).toBe(false);
    });

    it('should load the initial step data', () => {
      const step = session.getCurrentStep();
      expect(step.step).toBe(0);
      expect(step.op).toBe('PUSH1');
      expect(step.pc).toBe(0);
      expect(step.gas).toBe(100000n);
    });
  });

  describe('stepping', () => {
    it('should step forward through execution', async () => {
      const step1 = await session.stepForward();
      expect(step1.step).toBe(1);
      expect(step1.op).toBe('PUSH1');
      expect(step1.canStepBackward).toBe(true);

      const step2 = await session.stepForward();
      expect(step2.step).toBe(2);
      expect(step2.op).toBe('MSTORE');
    });

    it('should step backward through execution', async () => {
      // Move forward first
      await session.stepForward();
      await session.stepForward();
      
      const step = await session.stepBackward();
      expect(step.step).toBe(1);
      expect(step.op).toBe('PUSH1');
      expect(step.canStepForward).toBe(true);
    });

    it('should not step beyond boundaries', async () => {
      // Try to step backward from beginning
      const step = await session.stepBackward();
      expect(step.step).toBe(0);
      
      // Step to the end
      for (let i = 0; i < 10; i++) {
        await session.stepForward();
      }
      
      const state = session.getCurrentState();
      expect(state.currentStep).toBe(5); // Last step
      expect(state.canStepForward).toBe(false);
    });

    it('should jump to specific step', async () => {
      await session.jumpToStep(3);
      const step = session.getCurrentStep();
      expect(step.step).toBe(3);
      expect(step.op).toBe('SLOAD');
    });
  });

  describe('inspection', () => {
    it('should inspect stack variables', async () => {
      await session.jumpToStep(4); // Step with stack data
      
      const inspection = await session.inspectVariable('stack[0]');
      expect(inspection.name).toBe('stack[0]');
      expect(inspection.value).toBe('0x1');
      expect(inspection.location).toBe('stack');
      expect(inspection.type).toBe('uint256');
    });

    it('should inspect memory', async () => {
      await session.jumpToStep(2); // After MSTORE
      
      const inspection = await session.inspectVariable('memory[0x40]');
      expect(inspection.name).toBe('memory[0x40]');
      expect(inspection.value).toBe('0x0000000000000000000000000000000000000000000000000000000000000060');
      expect(inspection.location).toBe('memory');
    });

    it('should inspect storage', async () => {
      await session.jumpToStep(3); // After SLOAD
      
      const storage = await session.inspectStorage(
        '0x' + '1'.repeat(40),
        '0x0'
      );
      expect(storage.slot).toBe('0x0');
      expect(storage.value).toBe('0x1');
    });

    it('should handle invalid variable names', async () => {
      const inspection = await session.inspectVariable('invalid');
      expect(inspection.value).toBe(undefined);
      expect(inspection.type).toBe('unknown');
    });
  });

  describe('breakpoints', () => {
    it('should set and hit opcode breakpoint', async () => {
      await session.setBreakpoint({
        type: 'OPCODE',
        value: 'SLOAD',
        enabled: true,
        condition: ''
      });

      const steps = await session.continueExecution();
      expect(steps).toHaveLength(3); // Steps 1, 2, 3
      expect(steps[steps.length - 1].op).toBe('SLOAD');
      expect(steps[steps.length - 1].breakpoint).toBe('OPCODE:SLOAD');
    });

    it('should set and hit step breakpoint', async () => {
      await session.setBreakpoint({
        type: 'STEP',
        value: '4',
        enabled: true,
        condition: ''
      });

      const steps = await session.continueExecution();
      expect(steps).toHaveLength(4); // Steps 1, 2, 3, 4
      expect(steps[steps.length - 1].step).toBe(4);
    });

    it('should handle conditional breakpoints', async () => {
      await session.setBreakpoint({
        type: 'CONDITION',
        value: 'gas < 98000',
        enabled: true,
        condition: 'gas < 98000'
      });

      const steps = await session.continueExecution();
      const lastStep = steps[steps.length - 1];
      expect(lastStep.gas).toBeLessThan(98000n);
    });

    it('should disable and enable breakpoints', async () => {
      const bp = await session.setBreakpoint({
        type: 'OPCODE',
        value: 'ADD',
        enabled: false,
        condition: ''
      });

      let steps = await session.continueExecution();
      expect(steps[steps.length - 1].op).toBe('STOP'); // Went to end

      // Reset and enable
      await session.jumpToStep(0);
      await session.toggleBreakpoint(bp.id);
      
      steps = await session.continueExecution();
      expect(steps[steps.length - 1].op).toBe('ADD');
    });

    it('should clear all breakpoints', async () => {
      await session.setBreakpoint({
        type: 'OPCODE',
        value: 'ADD',
        enabled: true,
        condition: ''
      });

      await session.clearBreakpoints();
      const steps = await session.continueExecution();
      expect(steps[steps.length - 1].op).toBe('STOP'); // Went to end
    });
  });

  describe('execution context', () => {
    it('should provide execution context at each step', async () => {
      await session.jumpToStep(2);
      const context = session.getExecutionContext();
      
      expect(context.address).toBeDefined();
      expect(context.caller).toBeDefined();
      expect(context.callValue).toBe(0n);
      expect(context.stack).toEqual(['0x60', '0x40']);
      expect(context.memory).toHaveLength(1);
    });

    it('should track gas consumption', () => {
      const gasInfo = session.getGasInfo();
      expect(gasInfo.totalUsed).toBe(2115n);
      expect(gasInfo.remaining).toBe(97885n);
      expect(gasInfo.refunded).toBe(0n);
    });
  });

  describe('search and navigation', () => {
    it('should find next occurrence of opcode', async () => {
      const step = await session.findNext('PUSH1');
      expect(step).toBe(1); // Second PUSH1
      
      const step2 = await session.findNext('PUSH1');
      expect(step2).toBe(-1); // No more PUSH1
    });

    it('should find previous occurrence of opcode', async () => {
      await session.jumpToStep(4);
      const step = await session.findPrevious('PUSH1');
      expect(step).toBe(1); // Second PUSH1
    });

    it('should find all occurrences of opcode', () => {
      const occurrences = session.findAll('PUSH1');
      expect(occurrences).toEqual([0, 1]);
    });
  });

  describe('watch expressions', () => {
    it('should add and evaluate watch expressions', async () => {
      await session.addWatch('stack.length');
      await session.addWatch('gas');
      
      await session.jumpToStep(2);
      const watches = session.evaluateWatches();
      
      expect(watches['stack.length']).toBe(2);
      expect(watches['gas']).toBe(99994n);
    });

    it('should remove watch expressions', async () => {
      await session.addWatch('gas');
      await session.removeWatch('gas');
      
      const watches = session.evaluateWatches();
      expect(watches['gas']).toBeUndefined();
    });
  });

  describe('history', () => {
    it('should maintain step history', async () => {
      await session.stepForward();
      await session.jumpToStep(4);
      await session.stepBackward();
      
      const history = session.getHistory();
      expect(history).toEqual([0, 1, 4, 3]);
    });

    it('should limit history size', async () => {
      // Make many steps
      for (let i = 0; i < 20; i++) {
        await session.jumpToStep(i % 6);
      }
      
      const history = session.getHistory();
      expect(history.length).toBeLessThanOrEqual(10); // Default history limit
    });
  });

  describe('error handling', () => {
    it('should handle traces with errors', () => {
      const errorTrace = createTransactionTrace({
        transactionHash: '0x' + '2'.repeat(64),
        network: 'mainnet',
        steps: [
          createTraceStep({ 
            pc: 0, 
            op: 'REVERT', 
            gas: 50000n,
            error: 'execution reverted'
          })
        ],
        gasAnalysis: createGasAnalysis({ totalGasUsed: 30000n }),
        callTree: []
      });

      const errorSession = new DebugSession(errorTrace);
      const step = errorSession.getCurrentStep();
      
      expect(step.op).toBe('REVERT');
      expect(step.context.error).toBe('execution reverted');
    });
  });
});