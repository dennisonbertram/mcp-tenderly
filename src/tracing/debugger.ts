/**
 * Debug Assistant for interactive transaction debugging
 * Provides step-through debugging, breakpoints, and variable inspection
 */

import { TransactionTrace, TraceStep } from './types';
import { 
  DebugStep, 
  ExecutionContext, 
  BreakpointCondition,
  VariableInspection,
  StorageValue
} from './analyzer-types';

/**
 * Breakpoint with ID for management
 */
interface Breakpoint extends BreakpointCondition {
  id: string;
}

/**
 * Debug session state
 */
interface DebugState {
  currentStep: number;
  totalSteps: number;
  canStepForward: boolean;
  canStepBackward: boolean;
}

/**
 * Gas information
 */
interface GasInfo {
  totalUsed: bigint;
  remaining: bigint;
  refunded: bigint;
}

/**
 * Interactive debug session
 */
export class DebugSession {
  private trace: TransactionTrace;
  private currentStepIndex: number = 0;
  private breakpoints: Map<string, Breakpoint> = new Map();
  private watchExpressions: Set<string> = new Set();
  private history: number[] = [];
  private historyLimit: number = 10;
  private breakpointCounter: number = 0;

  constructor(trace: TransactionTrace) {
    this.trace = trace;
    this.history.push(0);
  }

  /**
   * Get current debug state
   */
  getCurrentState(): DebugState {
    return {
      currentStep: this.currentStepIndex,
      totalSteps: this.trace.steps.length,
      canStepForward: this.currentStepIndex < this.trace.steps.length - 1,
      canStepBackward: this.currentStepIndex > 0
    };
  }

  /**
   * Get current step information
   */
  getCurrentStep(): DebugStep {
    return this.createDebugStep(this.currentStepIndex);
  }

  /**
   * Step forward in execution
   */
  async stepForward(): Promise<DebugStep> {
    if (this.currentStepIndex < this.trace.steps.length - 1) {
      this.currentStepIndex++;
      this.addToHistory(this.currentStepIndex);
    }
    return this.createDebugStep(this.currentStepIndex);
  }

  /**
   * Step backward in execution
   */
  async stepBackward(): Promise<DebugStep> {
    if (this.currentStepIndex > 0) {
      this.currentStepIndex--;
      this.addToHistory(this.currentStepIndex);
    }
    return this.createDebugStep(this.currentStepIndex);
  }

  /**
   * Jump to specific step
   */
  async jumpToStep(stepIndex: number): Promise<void> {
    if (stepIndex >= 0 && stepIndex < this.trace.steps.length) {
      this.currentStepIndex = stepIndex;
      this.addToHistory(stepIndex);
    }
  }

  /**
   * Continue execution until breakpoint or end
   */
  async continueExecution(): Promise<DebugStep[]> {
    const steps: DebugStep[] = [];
    
    while (this.currentStepIndex < this.trace.steps.length - 1) {
      this.currentStepIndex++;
      const debugStep = this.createDebugStep(this.currentStepIndex);
      steps.push(debugStep);
      
      // Check breakpoints
      const hitBreakpoint = this.checkBreakpoints(debugStep);
      if (hitBreakpoint) {
        debugStep.breakpoint = hitBreakpoint;
        break;
      }
    }
    
    return steps;
  }

  /**
   * Set a breakpoint
   */
  async setBreakpoint(condition: BreakpointCondition): Promise<Breakpoint> {
    const id = `bp_${this.breakpointCounter++}`;
    const breakpoint: Breakpoint = { ...condition, id };
    this.breakpoints.set(id, breakpoint);
    return breakpoint;
  }

  /**
   * Toggle breakpoint enabled state
   */
  async toggleBreakpoint(id: string): Promise<void> {
    const bp = this.breakpoints.get(id);
    if (bp) {
      bp.enabled = !bp.enabled;
    }
  }

  /**
   * Clear all breakpoints
   */
  async clearBreakpoints(): Promise<void> {
    this.breakpoints.clear();
  }

  /**
   * Inspect a variable
   */
  async inspectVariable(name: string): Promise<VariableInspection> {
    const step = this.trace.steps[this.currentStepIndex];
    
    // Parse variable name
    if (name.startsWith('stack[')) {
      const index = parseInt(name.match(/\[(\d+)\]/)?.[1] || '0');
      if (step.stack && index < step.stack.length) {
        return {
          name,
          type: 'uint256',
          value: step.stack[index],
          location: 'stack',
          size: 32
        };
      }
    }
    
    if (name.startsWith('memory[')) {
      const addr = name.match(/\[(0x[a-fA-F0-9]+)\]/)?.[1];
      if (addr && step.memory && step.memory.length > 0) {
        // Memory is typically stored as a single concatenated string or array
        // For simplicity, return the first memory value if it exists
        return {
          name,
          type: 'bytes32',
          value: step.memory[0] || undefined,
          location: 'memory',
          size: 32
        };
      }
    }
    
    // Default for unknown variables
    return {
      name,
      type: 'unknown',
      value: undefined,
      location: 'stack',
      size: 0
    };
  }

  /**
   * Inspect storage at address and slot
   */
  async inspectStorage(address: string, slot: string): Promise<StorageValue> {
    const step = this.trace.steps[this.currentStepIndex];
    const value = step.storage?.[slot] || '0x0';
    
    return {
      slot,
      value,
      lastModified: this.findLastStorageModification(slot)
    };
  }

  /**
   * Get execution context at current step
   */
  getExecutionContext(): ExecutionContext {
    const step = this.trace.steps[this.currentStepIndex];
    
    return {
      address: '0x' + '1'.repeat(40), // Placeholder
      caller: '0x' + '0'.repeat(40), // Placeholder
      callValue: 0n,
      callData: '0x',
      stack: step.stack || [],
      memory: step.memory || [],
      storage: step.storage || {},
      returnData: '0x'
    };
  }

  /**
   * Get gas information
   */
  getGasInfo(): GasInfo {
    // Get the last step for the remaining gas
    const lastStep = this.trace.steps[this.trace.steps.length - 1];
    
    return {
      totalUsed: this.trace.gasAnalysis.totalGasUsed,
      remaining: lastStep.gas,
      refunded: this.trace.gasAnalysis.refundedGas
    };
  }

  /**
   * Find next occurrence of opcode
   */
  async findNext(opcode: string): Promise<number> {
    for (let i = this.currentStepIndex + 1; i < this.trace.steps.length; i++) {
      if (this.trace.steps[i].op === opcode) {
        // Update current position and return the index
        this.currentStepIndex = i;
        this.addToHistory(i);
        return i;
      }
    }
    return -1;
  }

  /**
   * Find previous occurrence of opcode
   */
  async findPrevious(opcode: string): Promise<number> {
    for (let i = this.currentStepIndex - 1; i >= 0; i--) {
      if (this.trace.steps[i].op === opcode) {
        return i;
      }
    }
    return -1;
  }

  /**
   * Find all occurrences of opcode
   */
  findAll(opcode: string): number[] {
    const occurrences: number[] = [];
    this.trace.steps.forEach((step, index) => {
      if (step.op === opcode) {
        occurrences.push(index);
      }
    });
    return occurrences;
  }

  /**
   * Add watch expression
   */
  async addWatch(expression: string): Promise<void> {
    this.watchExpressions.add(expression);
  }

  /**
   * Remove watch expression
   */
  async removeWatch(expression: string): Promise<void> {
    this.watchExpressions.delete(expression);
  }

  /**
   * Evaluate all watch expressions
   */
  evaluateWatches(): Record<string, any> {
    const results: Record<string, any> = {};
    const step = this.trace.steps[this.currentStepIndex];
    
    for (const expr of this.watchExpressions) {
      if (expr === 'stack.length') {
        results[expr] = step.stack?.length || 0;
      } else if (expr === 'gas') {
        results[expr] = step.gas;
      } else if (expr === 'pc') {
        results[expr] = step.pc;
      } else if (expr === 'op') {
        results[expr] = step.op;
      }
    }
    
    return results;
  }

  /**
   * Get step history
   */
  getHistory(): number[] {
    return [...this.history];
  }

  // Private helper methods

  private createDebugStep(index: number): DebugStep {
    const step = this.trace.steps[index];
    const context = this.getExecutionContext();
    
    // Add error to context if present
    if (step.error) {
      (context as any).error = step.error;
    }
    
    return {
      step: index,
      pc: step.pc,
      op: step.op,
      gas: step.gas,
      context,
      canStepForward: index < this.trace.steps.length - 1,
      canStepBackward: index > 0
    };
  }

  private checkBreakpoints(debugStep: DebugStep): string | undefined {
    for (const [id, bp] of this.breakpoints) {
      if (!bp.enabled) continue;
      
      switch (bp.type) {
        case 'OPCODE':
          if (debugStep.op === bp.value) {
            return `OPCODE:${bp.value}`;
          }
          break;
          
        case 'STEP':
          if (debugStep.step === parseInt(bp.value)) {
            return `STEP:${bp.value}`;
          }
          break;
          
        case 'CONDITION':
          if (this.evaluateCondition(bp.condition || '', debugStep)) {
            return `CONDITION:${bp.value}`;
          }
          break;
          
        case 'ADDRESS':
          if (debugStep.context.address === bp.value) {
            return `ADDRESS:${bp.value}`;
          }
          break;
          
        case 'ERROR':
          if ((debugStep.context as any).error) {
            return `ERROR`;
          }
          break;
      }
    }
    
    return undefined;
  }

  private evaluateCondition(condition: string, debugStep: DebugStep): boolean {
    // Simple condition evaluation
    if (condition.includes('gas <')) {
      const gasLimit = BigInt(condition.match(/gas < (\d+)/)?.[1] || '0');
      return debugStep.gas < gasLimit;
    }
    
    if (condition.includes('gas >')) {
      const gasLimit = BigInt(condition.match(/gas > (\d+)/)?.[1] || '0');
      return debugStep.gas > gasLimit;
    }
    
    if (condition.includes('step ==')) {
      const stepNum = parseInt(condition.match(/step == (\d+)/)?.[1] || '0');
      return debugStep.step === stepNum;
    }
    
    return false;
  }

  private findLastStorageModification(slot: string): number | undefined {
    for (let i = this.currentStepIndex; i >= 0; i--) {
      const step = this.trace.steps[i];
      if (step.op === 'SSTORE' && step.storage?.[slot]) {
        return i;
      }
    }
    return undefined;
  }

  private addToHistory(stepIndex: number): void {
    this.history.push(stepIndex);
    if (this.history.length > this.historyLimit) {
      this.history.shift();
    }
  }
}