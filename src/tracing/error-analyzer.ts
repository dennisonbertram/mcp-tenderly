/**
 * Error Analyzer for transaction failures
 * Provides detailed error analysis, pattern detection, and fix suggestions
 */

import { TransactionTrace, CallFrame } from './types';
import { ErrorAnalysis, createErrorAnalysis } from './analyzer-types';

/**
 * Error patterns that can be detected
 */
export type ErrorPattern = 
  | 'INSUFFICIENT_FUNDS'
  | 'UNAUTHORIZED'
  | 'INVALID_INPUT'
  | 'DEADLINE_EXPIRED'
  | 'REENTRANCY'
  | 'GAS'
  | 'STACK_ERROR'
  | 'UNKNOWN';

/**
 * Decoded revert reason information
 */
export interface DecodedRevertReason {
  signature: string;
  params: any[];
  panicReason?: string;
}

/**
 * Root cause information
 */
export interface RootCause {
  address: string;
  error: string;
  depth: number;
  callPath: string[];
}

/**
 * Error analyzer class
 */
export class ErrorAnalyzer {
  /**
   * Analyze error in a transaction trace
   */
  async analyzeError(trace: TransactionTrace): Promise<ErrorAnalysis | null> {
    // Find the error in the trace
    const errorStep = trace.steps.find(s => s.error);
    const errorCall = this.findErrorCall(trace.callTree);
    
    if (!errorStep && !errorCall) {
      return null;
    }
    
    const error = errorStep?.error || errorCall?.error || '';
    const errorType = this.classifyError(error);
    
    // Decode revert reason if applicable
    const decoded = this.decodeRevertReason(error);
    
    // Detect error pattern
    const pattern = this.detectErrorPattern(error);
    
    // Generate context information
    const context = {
      callStack: this.buildCallStack(trace.callTree),
      gasUsed: trace.gasAnalysis.totalGasUsed,
      gasLimit: errorCall?.gas || (trace.gasAnalysis.totalGasUsed + 1000000n),
      value: errorCall?.value || 0n,
      balance: this.extractBalance(decoded),
      decoded
    };
    
    // Generate suggestions
    const suggestions = this.suggestFixes(pattern, context);
    
    return createErrorAnalysis({
      type: errorType,
      message: this.formatErrorMessage(error, decoded),
      decoded,
      location: {
        address: errorCall?.to || '0x' + '1'.repeat(40),
        step: trace.steps.indexOf(errorStep || trace.steps[0]),
        pc: errorStep?.pc || 0,
        opcode: errorStep?.op || 'CALL'
      },
      context: {
        callStack: context.callStack,
        gasUsed: context.gasUsed,
        gasLimit: context.gasLimit,
        value: context.value
      },
      suggestions,
      severity: this.getErrorSeverity(errorType),
      category: pattern
    });
  }
  
  /**
   * Decode revert reason from error message
   */
  decodeRevertReason(errorMsg: string): DecodedRevertReason | undefined {
    if (!errorMsg.includes('revert')) {
      return undefined;
    }
    
    // Extract the revert reason
    const match = errorMsg.match(/execution reverted:\s*(.+)/i);
    if (!match) {
      return undefined;
    }
    
    const reason = match[1];
    
    // Check for custom error pattern: ErrorName(param1, param2, ...)
    const customErrorMatch = reason.match(/^([A-Z][a-zA-Z0-9]*)\(([^)]*)\)$/);
    if (customErrorMatch) {
      const errorName = customErrorMatch[1];
      const paramsStr = customErrorMatch[2];
      
      // Special handling for Error(string) pattern
      if (errorName === 'Error') {
        return {
          signature: 'Error(string)',
          params: [paramsStr]
        };
      }
      
      // Special handling for Panic(uint256)
      if (errorName === 'Panic') {
        const panicCode = paramsStr;
        return {
          signature: 'Panic(uint256)',
          params: [panicCode],
          panicReason: this.getPanicReason(panicCode)
        };
      }
      
      // Parse parameters
      const params = paramsStr ? paramsStr.split(',').map(p => p.trim()) : [];
      
      // Infer parameter types
      const paramTypes = params.map(p => this.inferParameterType(p));
      const signature = `${errorName}(${paramTypes.join(',')})`;
      
      return {
        signature,
        params
      };
    }
    
    // Simple revert message
    return {
      signature: 'Error(string)',
      params: [reason]
    };
  }
  
  /**
   * Detect error pattern from message
   */
  detectErrorPattern(errorMsg: string): ErrorPattern {
    const msgLower = errorMsg.toLowerCase();
    
    if (msgLower.includes('insufficient') || msgLower.includes('balance')) {
      return 'INSUFFICIENT_FUNDS';
    }
    
    if (msgLower.includes('unauthorized') || msgLower.includes('not authorized') || 
        msgLower.includes('only owner') || msgLower.includes('access denied')) {
      return 'UNAUTHORIZED';
    }
    
    if (msgLower.includes('invalid') || msgLower.includes('parameter')) {
      return 'INVALID_INPUT';
    }
    
    if (msgLower.includes('deadline') || msgLower.includes('expired')) {
      return 'DEADLINE_EXPIRED';
    }
    
    if (msgLower.includes('reentranc')) {
      return 'REENTRANCY';
    }
    
    if (msgLower.includes('out of gas')) {
      return 'GAS';
    }
    
    if (msgLower.includes('stack')) {
      return 'STACK_ERROR';
    }
    
    return 'UNKNOWN';
  }
  
  /**
   * Suggest fixes based on error pattern
   */
  suggestFixes(pattern: ErrorPattern, context: any): string[] {
    const suggestions: string[] = [];
    
    switch (pattern) {
      case 'INSUFFICIENT_FUNDS':
        suggestions.push('Ensure account has sufficient balance');
        
        // Check if we have balance info from decoded error
        if (context.decoded && context.decoded.signature.includes('InsufficientBalance') && 
            context.decoded.params.length >= 2) {
          const required = BigInt(context.decoded.params[0]);
          const available = BigInt(context.decoded.params[1]);
          const requiredEth = Number(required) / 1e18;
          const availableEth = Number(available) / 1e18;
          suggestions.push(`Required: ${requiredEth} ETH, Available: ${availableEth} ETH`);
        } else if (context.value && context.balance !== undefined) {
          const requiredEth = Number(context.value) / 1e18;
          const availableEth = Number(context.balance) / 1e18;
          suggestions.push(`Required: ${requiredEth} ETH, Available: ${availableEth} ETH`);
        }
        
        suggestions.push('Consider reducing transaction value');
        break;
        
      case 'UNAUTHORIZED':
        suggestions.push('Check authorization requirements');
        suggestions.push('Ensure sender has required role or permission');
        suggestions.push('Verify contract ownership');
        break;
        
      case 'INVALID_INPUT':
        suggestions.push('Verify input parameters match contract requirements');
        suggestions.push('Check parameter types and values');
        suggestions.push('Ensure addresses are valid and checksummed');
        break;
        
      case 'DEADLINE_EXPIRED':
        suggestions.push('Set a longer deadline for the transaction');
        suggestions.push('Submit transaction earlier');
        suggestions.push('Check current block timestamp');
        break;
        
      case 'REENTRANCY':
        suggestions.push('Transaction attempted to re-enter protected function');
        suggestions.push('Review contract interaction flow');
        suggestions.push('Ensure external calls follow checks-effects-interactions pattern');
        break;
        
      case 'GAS':
        if (context.gasUsed && context.gasLimit) {
          const suggestedGas = (context.gasUsed * 120n) / 100n; // 20% buffer
          suggestions.push('Increase gas limit by at least 20%');
          suggestions.push(`Current: ${context.gasLimit}, Suggested: ${suggestedGas}`);
        }
        suggestions.push('Optimize contract code to reduce gas consumption');
        break;
        
      case 'STACK_ERROR':
        suggestions.push('Reduce stack depth in contract logic');
        suggestions.push('Consider refactoring deep recursive calls');
        break;
        
      default:
        suggestions.push('Review transaction parameters and contract state');
        suggestions.push('Check contract documentation for requirements');
    }
    
    return suggestions;
  }
  
  /**
   * Find root cause of failure in nested calls
   */
  async findRootCause(trace: TransactionTrace): Promise<RootCause | null> {
    const callPath: string[] = [];
    
    const findDeepestError = (
      calls: CallFrame[], 
      depth: number = 1, 
      path: string[] = []
    ): RootCause | null => {
      for (const call of calls) {
        // Build path without duplicates
        const currentPath = [...path];
        if (path.length === 0 || path[path.length - 1] !== call.from) {
          currentPath.push(call.from);
        }
        if (currentPath[currentPath.length - 1] !== call.to) {
          currentPath.push(call.to);
        }
        
        if (call.error) {
          // Check if there are deeper errors
          if (call.calls && call.calls.length > 0) {
            const deeper = findDeepestError(call.calls, depth + 1, currentPath);
            if (deeper) return deeper;
          }
          
          // This is the deepest error
          return {
            address: call.to,
            error: call.error,
            depth,
            callPath: currentPath
          };
        }
        
        if (call.calls && call.calls.length > 0) {
          const nested = findDeepestError(call.calls, depth + 1, currentPath);
          if (nested) return nested;
        }
      }
      
      return null;
    };
    
    return findDeepestError(trace.callTree);
  }
  
  /**
   * Get panic reason from panic code
   */
  getPanicReason(code: string): string {
    const panicReasons: Record<string, string> = {
      '0x00': 'Generic compiler panic',
      '0x01': 'Assert failed',
      '0x11': 'Arithmetic overflow or underflow',
      '0x12': 'Division or modulo by zero',
      '0x21': 'Invalid enum value',
      '0x22': 'Invalid storage byte array access',
      '0x31': 'Pop on empty array',
      '0x32': 'Array index out of bounds',
      '0x41': 'Memory allocation overflow',
      '0x51': 'Called zero-initialized function pointer'
    };
    
    return panicReasons[code] || `Unknown panic code: ${code}`;
  }
  
  // Private helper methods
  
  private findErrorCall(calls: CallFrame[]): CallFrame | null {
    for (const call of calls) {
      if (call.error) return call;
      if (call.calls) {
        const nested = this.findErrorCall(call.calls);
        if (nested) return nested;
      }
    }
    return null;
  }
  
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
  
  private buildCallStack(calls: CallFrame[]): string[] {
    const stack: string[] = [];
    
    const traverse = (frames: CallFrame[]) => {
      for (const frame of frames) {
        stack.push(frame.from);
        if (frame.to !== frame.from) {
          stack.push(frame.to);
        }
        if (frame.calls) {
          traverse(frame.calls);
        }
      }
    };
    
    traverse(calls);
    return [...new Set(stack)]; // Remove duplicates while preserving order
  }
  
  private extractBalance(decoded?: DecodedRevertReason): bigint | undefined {
    if (!decoded) return undefined;
    
    // Look for balance-related custom errors
    if (decoded.signature.includes('InsufficientBalance')) {
      // Assuming second parameter is available balance
      if (decoded.params.length >= 2) {
        try {
          return BigInt(decoded.params[1]);
        } catch {
          // If it's already a string representation of a number
          return BigInt(decoded.params[1].toString());
        }
      }
    }
    
    // For other balance-related errors, check if params contain balance info
    if (decoded.params.length >= 2 && decoded.signature.toLowerCase().includes('balance')) {
      try {
        return BigInt(decoded.params[1]);
      } catch {
        return undefined;
      }
    }
    
    return undefined;
  }
  
  private formatErrorMessage(error: string, decoded?: DecodedRevertReason): string {
    if (!decoded) return error;
    
    // Extract just the message for Error(string)
    if (decoded.signature === 'Error(string)' && decoded.params.length > 0) {
      return decoded.params[0];
    }
    
    // Format custom errors nicely
    if (decoded.signature.includes('(')) {
      const errorName = decoded.signature.split('(')[0];
      return `${errorName}: ${decoded.params.join(', ')}`;
    }
    
    return error;
  }
  
  private inferParameterType(param: string): string {
    // Check if it's an address (40 hex chars)
    if (/^0x[a-fA-F0-9]{40}$/.test(param)) {
      return 'address';
    }
    
    // Check if it's a number
    if (/^\d+$/.test(param)) {
      return 'uint256';
    }
    
    // Check if it's hex data
    if (/^0x[a-fA-F0-9]+$/.test(param)) {
      return 'bytes32';
    }
    
    // Default to string
    return 'string';
  }
  
  private getErrorSeverity(type: ErrorAnalysis['type']): ErrorAnalysis['severity'] {
    switch (type) {
      case 'OUT_OF_GAS':
      case 'INVALID_OPCODE':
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
}