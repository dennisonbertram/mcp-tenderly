/**
 * Transaction trace analyzer implementation
 * Provides comprehensive analysis of blockchain transaction execution
 */

import { TenderlyClient } from '../tenderly/client';
import { CacheManager } from '../cache';
import { 
  TransactionTrace, 
  TraceStep, 
  CallFrame,
  createTransactionTrace 
} from './types';
import {
  DetailedTraceAnalysis,
  StepAnalysis,
  ErrorAnalysis,
  GasOptimization,
  CallFlowAnalysis,
  StateChangeAnalysis,
  ErrorDetail,
  DetailedGasAnalysis,
  ExecutionContext,
  OpCodeAnalysis,
  createDetailedTraceAnalysis,
  createStepAnalysis,
  createErrorAnalysis,
  createGasOptimization
} from './analyzer-types';

/**
 * Main trace analyzer class
 */
export class TraceAnalyzer {
  constructor(
    private client: TenderlyClient,
    private cache: CacheManager<any>
  ) {}

  /**
   * Analyze a complete transaction trace
   */
  async analyzeTrace(hash: string, network: string): Promise<DetailedTraceAnalysis> {
    const cacheKey = `trace:${network}:${hash}`;
    
    // Check cache first
    if (this.cache.has(cacheKey)) {
      return this.cache.get(cacheKey);
    }

    // Fetch trace from Tenderly
    const trace = await this.client.getTransactionTrace(hash, network);
    
    // Perform analysis
    const analysis = await this.performDetailedAnalysis(trace);
    
    // Cache the result
    this.cache.set(cacheKey, analysis);
    
    return analysis;
  }

  /**
   * Analyze individual execution steps
   */
  async analyzeSteps(steps: TraceStep[]): Promise<StepAnalysis[]> {
    const analyzed: StepAnalysis[] = [];
    
    for (let i = 0; i < steps.length; i++) {
      const step = steps[i];
      const context = this.buildExecutionContext(step, steps, i);
      const analysis = this.analyzeOpCode(step.op, step.gasCost);
      
      analyzed.push(createStepAnalysis({
        step: i,
        pc: step.pc,
        op: step.op,
        gas: step.gas,
        gasCost: step.gasCost,
        depth: step.depth,
        error: step.error,
        context,
        analysis
      }));
    }
    
    return analyzed;
  }

  /**
   * Find and analyze errors in a trace
   */
  async findErrors(trace: TransactionTrace): Promise<ErrorAnalysis | null> {
    // Check for errors in steps
    const errorStep = trace.steps.findIndex(s => s.error);
    if (errorStep !== -1) {
      const step = trace.steps[errorStep];
      return this.createErrorAnalysis(step, errorStep, trace);
    }
    
    // Check for errors in call tree
    const errorCall = this.findErrorInCallTree(trace.callTree);
    if (errorCall) {
      return this.createErrorAnalysisFromCall(errorCall, trace);
    }
    
    return null;
  }

  /**
   * Analyze and optimize gas usage
   */
  async optimizeGas(trace: TransactionTrace): Promise<GasOptimization> {
    const currentGasUsed = trace.gasAnalysis.totalGasUsed;
    const optimizations: GasOptimization['optimizations'] = [];
    let estimatedSavings = 0n;
    
    // Analyze storage operations
    const storageOptimization = this.analyzeStorageOptimization(trace.steps);
    if (storageOptimization) {
      optimizations.push(storageOptimization);
      estimatedSavings += storageOptimization.savings;
    }
    
    // Analyze loops
    const loopOptimization = this.analyzeLoopOptimization(trace.steps);
    if (loopOptimization) {
      optimizations.push(loopOptimization);
      estimatedSavings += loopOptimization.savings;
    }
    
    // Calculate optimized estimate
    const optimizedGasEstimate = currentGasUsed - estimatedSavings;
    const savingsPercentage = currentGasUsed > 0n ? 
      Number((estimatedSavings * 100n) / currentGasUsed) : 0;
    
    // Generate recommendations
    const recommendations = this.generateGasRecommendations(trace, optimizations);
    
    return createGasOptimization({
      currentGasUsed,
      optimizedGasEstimate,
      savingsAmount: estimatedSavings,
      savingsPercentage,
      optimizations,
      recommendations
    });
  }

  /**
   * Perform detailed analysis of a trace
   */
  private async performDetailedAnalysis(trace: TransactionTrace): Promise<DetailedTraceAnalysis> {
    // Analyze execution
    const execution = this.analyzeExecution(trace);
    
    // Analyze call flow
    const callFlow = this.analyzeCallFlow(trace.callTree);
    
    // Analyze state changes
    const stateChanges = this.analyzeStateChanges(trace.steps);
    
    // Find errors
    const errors = await this.findAllErrors(trace);
    
    // Generate recommendations
    const recommendations = this.generateRecommendations(trace, errors);
    
    // Detailed gas analysis
    const gasAnalysis = this.performGasAnalysis(trace);
    
    return createDetailedTraceAnalysis({
      trace,
      execution,
      callFlow,
      stateChanges,
      errors,
      recommendations,
      gasAnalysis
    });
  }

  /**
   * Analyze execution summary
   */
  private analyzeExecution(trace: TransactionTrace): DetailedTraceAnalysis['execution'] {
    const hasError = trace.steps.some(s => s.error) || 
                    trace.callTree.some(c => c.error);
    
    let revertReason: string | undefined;
    if (hasError) {
      const errorStep = trace.steps.find(s => s.error);
      const errorCall = trace.callTree.find(c => c.error);
      const errorMsg = errorStep?.error || errorCall?.error || '';
      revertReason = this.extractRevertReason(errorMsg);
    }
    
    return {
      totalSteps: trace.steps.length,
      gasUsed: trace.gasAnalysis.totalGasUsed,
      success: !hasError,
      revertReason
    };
  }

  /**
   * Analyze call flow
   */
  private analyzeCallFlow(callTree: CallFrame[]): CallFlowAnalysis {
    const mainCall = callTree[0] || this.createEmptyCallFrame();
    const { totalCalls, maxDepth, failedCalls } = this.countCalls(callTree);
    
    return {
      mainCall,
      totalCalls: Math.max(1, totalCalls), // Ensure at least 1
      maxDepth: Math.max(1, maxDepth), // Ensure at least 1
      failedCalls
    };
  }

  /**
   * Count calls recursively
   */
  private countCalls(
    calls: CallFrame[], 
    depth: number = 1
  ): { totalCalls: number; maxDepth: number; failedCalls: string[] } {
    let totalCalls = calls.length;
    let maxDepth = depth;
    const failedCalls: string[] = [];
    
    for (const call of calls) {
      if (call.error) {
        failedCalls.push(call.to);
      }
      
      if (call.calls && call.calls.length > 0) {
        const nested = this.countCalls(call.calls, depth + 1);
        totalCalls += nested.totalCalls;
        maxDepth = Math.max(maxDepth, nested.maxDepth);
        failedCalls.push(...nested.failedCalls);
      }
    }
    
    return { totalCalls, maxDepth, failedCalls };
  }

  /**
   * Analyze state changes in storage
   */
  private analyzeStateChanges(steps: TraceStep[]): StateChangeAnalysis[] {
    const changes: StateChangeAnalysis[] = [];
    const storageStates: Map<string, Map<string, string>> = new Map();
    
    for (let i = 0; i < steps.length; i++) {
      const step = steps[i];
      
      if (step.op === 'SSTORE' && step.storage) {
        // Simplified: In real implementation, would track address context
        const address = '0x' + '1'.repeat(40); // Placeholder
        
        if (!storageStates.has(address)) {
          storageStates.set(address, new Map());
        }
        
        const addressStorage = storageStates.get(address)!;
        
        for (const [slot, value] of Object.entries(step.storage)) {
          const oldValue = addressStorage.get(slot) || '0x0';
          if (oldValue !== value) {
            changes.push({
              address,
              slot,
              oldValue,
              newValue: value,
              step: i
            });
            addressStorage.set(slot, value);
          }
        }
      }
    }
    
    return changes;
  }

  /**
   * Find all errors in trace
   */
  private async findAllErrors(trace: TransactionTrace): Promise<ErrorDetail[]> {
    const errors: ErrorDetail[] = [];
    const seenErrors = new Set<string>();
    
    // Check steps for errors
    trace.steps.forEach((step, index) => {
      if (step.error) {
        // Use just the error message for deduplication
        const errorMsg = this.extractRevertReason(step.error) || step.error;
        const errorKey = errorMsg;
        if (!seenErrors.has(errorKey)) {
          seenErrors.add(errorKey);
          errors.push({
            type: this.classifyError(step.error),
            message: step.error,
            address: '0x' + '1'.repeat(40), // Placeholder
            step: index,
            opcode: step.op,
            stackTrace: []
          });
        }
      }
    });
    
    // Check call tree for errors (avoid duplicates based on error message)
    this.findErrorsInCallTree(trace.callTree, errors, seenErrors);
    
    return errors;
  }

  /**
   * Find errors in call tree recursively
   */
  private findErrorsInCallTree(calls: CallFrame[], errors: ErrorDetail[], seenErrors: Set<string>): void {
    for (const call of calls) {
      if (call.error) {
        // Use just the error message for deduplication
        const errorMsg = this.extractRevertReason(call.error) || call.error;
        const errorKey = errorMsg;
        if (!seenErrors.has(errorKey)) {
          seenErrors.add(errorKey);
          errors.push({
            type: this.classifyError(call.error),
            message: call.error,
            address: call.to,
            step: 0, // Would need to correlate with steps
            opcode: 'CALL',
            stackTrace: []
          });
        }
      }
      
      if (call.calls) {
        this.findErrorsInCallTree(call.calls, errors, seenErrors);
      }
    }
  }

  /**
   * Generate recommendations based on analysis
   */
  private generateRecommendations(trace: TransactionTrace, errors: ErrorDetail[]): string[] {
    const recommendations: string[] = [];
    
    if (errors.length > 0) {
      const errorTypes = new Set(errors.map(e => e.type));
      
      if (errorTypes.has('REVERT')) {
        recommendations.push('Check contract requirements before sending transaction');
      }
      
      if (errorTypes.has('OUT_OF_GAS')) {
        recommendations.push('Increase gas limit for this transaction');
        recommendations.push('Optimize contract code to reduce gas consumption');
      }
    }
    
    // Gas optimization recommendations
    if (trace.gasAnalysis.storageGas > trace.gasAnalysis.computeGas) {
      recommendations.push('Consider optimizing storage operations');
    }
    
    return recommendations;
  }

  /**
   * Perform detailed gas analysis
   */
  private performGasAnalysis(trace: TransactionTrace): DetailedGasAnalysis {
    const perOpcode: Record<string, bigint> = {};
    const opcodeCount: Record<string, number> = {};
    
    // Count gas per opcode
    for (const step of trace.steps) {
      if (!perOpcode[step.op]) {
        perOpcode[step.op] = 0n;
        opcodeCount[step.op] = 0;
      }
      perOpcode[step.op] += step.gasCost;
      opcodeCount[step.op]++;
    }
    
    // Find expensive operations
    const expensiveOps = Object.entries(perOpcode)
      .filter(([_, gas]) => gas > 1000n)
      .map(([opcode, totalGas]) => ({
        opcode,
        count: opcodeCount[opcode],
        totalGas,
        averageGas: totalGas / BigInt(opcodeCount[opcode])
      }))
      .sort((a, b) => Number(b.totalGas - a.totalGas));
    
    return {
      perOpcode,
      expensiveOps,
      optimizationOpportunities: [],
      comparisons: []
    };
  }

  /**
   * Build execution context for a step
   */
  private buildExecutionContext(
    step: TraceStep, 
    allSteps: TraceStep[], 
    index: number
  ): ExecutionContext {
    return {
      address: '0x' + '0'.repeat(40), // Placeholder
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
   * Analyze an opcode
   */
  private analyzeOpCode(op: string, gasCost: bigint): OpCodeAnalysis {
    const category = this.categorizeOpCode(op);
    const gasEfficiency = this.evaluateGasEfficiency(op, gasCost);
    const securityImpact = this.evaluateSecurityImpact(op);
    const notes = this.generateOpCodeNotes(op, gasCost);
    
    return {
      category,
      subcategory: op,
      gasEfficiency,
      securityImpact,
      notes
    };
  }

  /**
   * Categorize an opcode
   */
  private categorizeOpCode(op: string): OpCodeAnalysis['category'] {
    if (op.startsWith('PUSH')) return 'PUSH';
    if (op.startsWith('DUP')) return 'DUP';
    if (op.startsWith('SWAP')) return 'SWAP';
    if (op.startsWith('LOG')) return 'LOG';
    if (['ADD', 'SUB', 'MUL', 'DIV', 'MOD', 'EXP'].includes(op)) return 'ARITHMETIC';
    if (['LT', 'GT', 'EQ', 'ISZERO'].includes(op)) return 'COMPARISON';
    if (['AND', 'OR', 'XOR', 'NOT', 'SHL', 'SHR'].includes(op)) return 'BITWISE';
    if (['SHA3', 'KECCAK256'].includes(op)) return 'HASH';
    if (['SLOAD', 'SSTORE'].includes(op)) return 'STORAGE';
    if (['MLOAD', 'MSTORE', 'MSTORE8'].includes(op)) return 'MEMORY';
    if (['CALL', 'DELEGATECALL', 'STATICCALL', 'CALLCODE'].includes(op)) return 'CALL';
    if (['CREATE', 'CREATE2'].includes(op)) return 'CREATE';
    if (['STOP', 'RETURN', 'REVERT', 'INVALID', 'SELFDESTRUCT'].includes(op)) return 'CONTROL';
    if (['ADDRESS', 'BALANCE', 'CALLER', 'CALLVALUE'].includes(op)) return 'ENVIRONMENTAL';
    if (['BLOCKHASH', 'COINBASE', 'TIMESTAMP', 'NUMBER'].includes(op)) return 'BLOCK';
    if (['POP', 'CALLDATALOAD', 'CALLDATASIZE'].includes(op)) return 'STACK';
    return 'SYSTEM';
  }

  /**
   * Evaluate gas efficiency
   */
  private evaluateGasEfficiency(op: string, gasCost: bigint): OpCodeAnalysis['gasEfficiency'] {
    if (gasCost === 0n) return 'OPTIMAL';
    if (op === 'SSTORE' && gasCost >= 20000n) return 'INEFFICIENT';
    if (op === 'SLOAD' && gasCost >= 2100n) return 'ACCEPTABLE';
    if (gasCost > 5000n) return 'INEFFICIENT';
    if (gasCost > 100n) return 'ACCEPTABLE';
    return 'OPTIMAL';
  }

  /**
   * Evaluate security impact
   */
  private evaluateSecurityImpact(op: string): OpCodeAnalysis['securityImpact'] {
    if (op === 'SELFDESTRUCT') return 'CRITICAL';
    if (op === 'DELEGATECALL') return 'HIGH';
    if (['CREATE', 'CREATE2', 'CALL'].includes(op)) return 'MEDIUM';
    if (['SSTORE', 'CALLCODE'].includes(op)) return 'LOW';
    return 'NONE';
  }

  /**
   * Generate notes for an opcode
   */
  private generateOpCodeNotes(op: string, gasCost: bigint): string[] {
    const notes: string[] = [];
    
    if (op === 'SSTORE') {
      notes.push('Storage operation - expensive gas cost');
    }
    
    if (op === 'DELEGATECALL') {
      notes.push('DELEGATECALL can be dangerous if target is untrusted');
    }
    
    if (op === 'SELFDESTRUCT') {
      notes.push('SELFDESTRUCT permanently destroys the contract');
    }
    
    if (gasCost > 10000n) {
      notes.push(`High gas cost: ${gasCost}`);
    }
    
    return notes;
  }

  /**
   * Create error analysis from a step
   */
  private createErrorAnalysis(
    step: TraceStep, 
    stepIndex: number, 
    trace: TransactionTrace
  ): ErrorAnalysis {
    const errorType = this.classifyError(step.error || '');
    const message = step.error || 'Unknown error';
    const revertReason = this.extractRevertReason(message);
    
    return createErrorAnalysis({
      type: errorType,
      message: revertReason || message,
      location: {
        address: '0x' + '1'.repeat(40), // Placeholder
        step: stepIndex,
        pc: step.pc,
        opcode: step.op
      },
      context: {
        callStack: [],
        gasUsed: trace.gasAnalysis.totalGasUsed,
        gasLimit: step.gas + trace.gasAnalysis.totalGasUsed,
        value: 0n
      },
      suggestions: this.generateErrorSuggestions(errorType, message),
      severity: this.getErrorSeverity(errorType),
      category: this.getErrorCategory(errorType)
    });
  }

  /**
   * Create error analysis from a call
   */
  private createErrorAnalysisFromCall(
    call: CallFrame, 
    trace: TransactionTrace
  ): ErrorAnalysis {
    const errorType = this.classifyError(call.error || '');
    const message = call.error || 'Unknown error';
    const revertReason = this.extractRevertReason(message);
    
    return createErrorAnalysis({
      type: errorType,
      message: revertReason || message,
      location: {
        address: call.to,
        step: 0, // Would need to correlate
        pc: 0,
        opcode: 'CALL'
      },
      context: {
        callStack: [call.from, call.to],
        gasUsed: call.gasUsed,
        gasLimit: call.gas,
        value: call.value
      },
      suggestions: this.generateErrorSuggestions(errorType, message),
      severity: this.getErrorSeverity(errorType),
      category: this.getErrorCategory(errorType)
    });
  }

  /**
   * Classify error type
   */
  private classifyError(error: string): ErrorAnalysis['type'] {
    const errorLower = error.toLowerCase();
    if (errorLower.includes('revert')) return 'REVERT';
    if (errorLower.includes('out of gas')) return 'OUT_OF_GAS';
    if (errorLower.includes('invalid opcode')) return 'INVALID_OPCODE';
    if (errorLower.includes('stack overflow')) return 'STACK_OVERFLOW';
    if (errorLower.includes('stack underflow')) return 'STACK_UNDERFLOW';
    if (errorLower.includes('invalid jump')) return 'INVALID_JUMP';
    if (errorLower.includes('write protection')) return 'WRITE_PROTECTION';
    return 'OTHER';
  }

  /**
   * Extract revert reason from error message
   */
  private extractRevertReason(error: string): string | undefined {
    const match = error.match(/execution reverted:\s*(.+)/i);
    return match ? match[1] : undefined;
  }

  /**
   * Generate error suggestions
   */
  private generateErrorSuggestions(type: ErrorAnalysis['type'], message: string): string[] {
    const suggestions: string[] = [];
    
    switch (type) {
      case 'REVERT':
        suggestions.push('Verify input parameters match contract requirements');
        if (message.toLowerCase().includes('insufficient')) {
          suggestions.push('Check account balance or allowance');
        }
        break;
      case 'OUT_OF_GAS':
        suggestions.push('Increase gas limit for this transaction');
        suggestions.push('Optimize contract code to reduce gas consumption');
        break;
      case 'INVALID_OPCODE':
        suggestions.push('Check contract bytecode for compilation errors');
        break;
    }
    
    return suggestions;
  }

  /**
   * Get error severity
   */
  private getErrorSeverity(type: ErrorAnalysis['type']): ErrorAnalysis['severity'] {
    switch (type) {
      case 'OUT_OF_GAS':
      case 'INVALID_OPCODE':
      case 'SELFDESTRUCT' as any:
        return 'CRITICAL';
      case 'REVERT':
      case 'STACK_OVERFLOW':
      case 'STACK_UNDERFLOW':
        return 'HIGH';
      case 'INVALID_JUMP':
        return 'MEDIUM';
      default:
        return 'LOW';
    }
  }

  /**
   * Get error category
   */
  private getErrorCategory(type: ErrorAnalysis['type']): string {
    switch (type) {
      case 'OUT_OF_GAS':
        return 'GAS';
      case 'REVERT':
        return 'LOGIC';
      case 'INVALID_OPCODE':
      case 'INVALID_JUMP':
        return 'INVALID_OPERATION';
      case 'STACK_OVERFLOW':
      case 'STACK_UNDERFLOW':
        return 'STACK_ERROR';
      default:
        return 'OTHER';
    }
  }

  /**
   * Analyze storage optimization opportunities
   */
  private analyzeStorageOptimization(steps: TraceStep[]): GasOptimization['optimizations'][0] | null {
    const storageOps = steps.filter(s => ['SLOAD', 'SSTORE'].includes(s.op));
    
    if (storageOps.length < 2) return null;
    
    // Check for repeated SLOAD operations
    const sloadCount = storageOps.filter(s => s.op === 'SLOAD').length;
    if (sloadCount > 2) {
      const currentCost = BigInt(sloadCount) * 2100n;
      const optimizedCost = 2100n + BigInt(sloadCount - 1) * 3n; // Cache in memory
      
      return {
        type: 'STORAGE_PACKING',
        location: {
          address: '0x' + '1'.repeat(40),
          steps: storageOps.map((_, i) => i)
        },
        currentCost,
        optimizedCost,
        savings: currentCost - optimizedCost,
        description: 'Cache frequently accessed storage variables in memory',
        implementation: 'Store storage values in local variables and reuse'
      };
    }
    
    return null;
  }

  /**
   * Analyze loop optimization opportunities
   */
  private analyzeLoopOptimization(steps: TraceStep[]): GasOptimization['optimizations'][0] | null {
    // Detect loop patterns (simplified)
    const patterns: Map<string, number> = new Map();
    
    for (let i = 0; i < steps.length - 2; i++) {
      const pattern = `${steps[i].op}-${steps[i+1].op}-${steps[i+2].op}`;
      patterns.set(pattern, (patterns.get(pattern) || 0) + 1);
    }
    
    // Find repeated patterns
    for (const [pattern, count] of patterns) {
      if (count > 3 && pattern.includes('SLOAD')) {
        return {
          type: 'LOOP_OPTIMIZATION',
          location: {
            address: '0x' + '1'.repeat(40),
            steps: Array.from({ length: count }, (_, i) => i * 3)
          },
          currentCost: BigInt(count) * 2100n,
          optimizedCost: 2100n + BigInt(count - 1) * 3n,
          savings: BigInt(count - 1) * 2097n,
          description: 'Cache array length outside of loops',
          implementation: 'Store array.length in a local variable before loop'
        };
      }
    }
    
    return null;
  }

  /**
   * Generate gas recommendations
   */
  private generateGasRecommendations(
    trace: TransactionTrace, 
    optimizations: GasOptimization['optimizations']
  ): string[] {
    const recommendations: string[] = [];
    
    if (optimizations.length === 0) {
      recommendations.push('Contract appears to be well-optimized');
      return recommendations;
    }
    
    if (optimizations.some(o => o.type === 'STORAGE_PACKING')) {
      recommendations.push('Cache frequently accessed storage variables in memory');
    }
    
    if (optimizations.some(o => o.type === 'LOOP_OPTIMIZATION')) {
      recommendations.push('Cache array length outside of loops');
    }
    
    if (trace.gasAnalysis.storageGas > trace.gasAnalysis.computeGas * 2n) {
      recommendations.push('Consider using events instead of storage for historical data');
    }
    
    return recommendations;
  }

  /**
   * Find error in call tree
   */
  private findErrorInCallTree(calls: CallFrame[]): CallFrame | null {
    for (const call of calls) {
      if (call.error) return call;
      if (call.calls) {
        const nested = this.findErrorInCallTree(call.calls);
        if (nested) return nested;
      }
    }
    return null;
  }

  /**
   * Create empty call frame
   */
  private createEmptyCallFrame(): CallFrame {
    return {
      type: 'CALL',
      from: '0x' + '0'.repeat(40),
      to: '0x' + '0'.repeat(40),
      value: 0n,
      gas: 0n,
      gasUsed: 0n,
      input: '0x',
      output: '0x',
      calls: []
    };
  }
}