/**
 * Trace Formatter for human-readable and structured output
 * Provides various formatting options for trace analysis results
 */

import { TransactionTrace, CallFrame } from './types';
import { 
  DetailedTraceAnalysis, 
  ErrorAnalysis, 
  GasOptimization 
} from './analyzer-types';

/**
 * Formatting options
 */
export type FormatType = 'text' | 'json' | 'markdown';

/**
 * Trace formatter class
 */
export class TraceFormatter {
  /**
   * Format a transaction trace
   */
  formatTrace(trace: TransactionTrace, format: FormatType = 'text'): string {
    if (format === 'json') {
      return JSON.stringify(trace, (key, value) => 
        typeof value === 'bigint' ? value.toString() : value, 2
      );
    }

    const lines: string[] = [];
    lines.push('='.repeat(60));
    lines.push(`Transaction: ${this.truncateAddress(trace.transactionHash)}`);
    lines.push(`Network: ${trace.network}`);
    lines.push(`Gas Used: ${this.formatGas(trace.gasAnalysis.totalGasUsed)}`);
    lines.push(`Steps: ${trace.steps.length}`);
    
    if (trace.blockNumber) {
      lines.push(`Block: ${trace.blockNumber}`);
    }
    
    lines.push('='.repeat(60));
    lines.push('');
    
    // Add step summary
    if (trace.steps.length > 0) {
      lines.push('Execution Steps:');
      const maxSteps = Math.min(10, trace.steps.length);
      for (let i = 0; i < maxSteps; i++) {
        const step = trace.steps[i];
        const gasStr = this.formatGas(step.gas);
        const errorStr = step.error ? ` [ERROR: ${step.error}]` : '';
        lines.push(`  ${i.toString().padStart(3)}: ${step.op.padEnd(15)} Gas: ${gasStr}${errorStr}`);
      }
      
      if (trace.steps.length > 10) {
        lines.push(`  ... and ${trace.steps.length - 10} more steps`);
      }
    }
    
    return lines.join('\n');
  }

  /**
   * Format call stack with ASCII tree
   */
  formatCallStack(callTree: CallFrame[], indent: string = ''): string {
    const lines: string[] = [];
    
    callTree.forEach((call, index) => {
      const isLast = index === callTree.length - 1;
      const prefix = indent + (isLast ? '└─ ' : '├─ ');
      const status = call.error ? ' [FAILED]' : '';
      
      lines.push(
        `${prefix}${call.type} ` +
        `${this.truncateAddress(call.from)} → ${this.truncateAddress(call.to)} ` +
        `(Gas: ${this.formatGas(call.gasUsed)}/${this.formatGas(call.gas)})${status}`
      );
      
      if (call.error) {
        const errorIndent = indent + (isLast ? '   ' : '│  ');
        lines.push(`${errorIndent}Error: ${call.error}`);
      }
      
      if (call.calls && call.calls.length > 0) {
        const nextIndent = indent + (isLast ? '   ' : '│  ');
        lines.push(this.formatCallStack(call.calls, nextIndent));
      }
    });
    
    return lines.join('\n');
  }

  /**
   * Format detailed analysis
   */
  formatDetailedAnalysis(analysis: DetailedTraceAnalysis): string {
    const lines: string[] = [];
    
    lines.push('');
    lines.push('=' .repeat(60));
    lines.push('DETAILED TRACE ANALYSIS');
    lines.push('='.repeat(60));
    
    // Execution summary
    lines.push('');
    lines.push('Execution Summary:');
    lines.push(`  Success: ${analysis.execution.success ? '✓' : '✗'}`);
    lines.push(`  Total Steps: ${analysis.execution.totalSteps}`);
    lines.push(`  Gas Used: ${this.formatGas(analysis.execution.gasUsed)}`);
    
    if (analysis.execution.revertReason) {
      lines.push(`  Revert Reason: ${analysis.execution.revertReason}`);
    }
    
    // Call flow
    lines.push('');
    lines.push('Call Flow:');
    lines.push(`  Total Calls: ${analysis.callFlow.totalCalls}`);
    lines.push(`  Max Depth: ${analysis.callFlow.maxDepth}`);
    
    if (analysis.callFlow.failedCalls.length > 0) {
      lines.push('  Failed Calls:');
      analysis.callFlow.failedCalls.forEach(addr => {
        lines.push(`    - ${this.truncateAddress(addr)}`);
      });
    }
    
    // State changes
    if (analysis.stateChanges.length > 0) {
      lines.push('');
      lines.push('State Changes:');
      analysis.stateChanges.slice(0, 5).forEach(change => {
        lines.push(
          `  ${this.truncateAddress(change.address)} ` +
          `[${change.slot}]: ${this.truncateValue(change.oldValue)} → ${this.truncateValue(change.newValue)} ` +
          `(Step ${change.step})`
        );
      });
      
      if (analysis.stateChanges.length > 5) {
        lines.push(`  ... and ${analysis.stateChanges.length - 5} more changes`);
      }
    }
    
    // Errors
    if (analysis.errors.length > 0) {
      lines.push('');
      lines.push('Errors Detected:');
      analysis.errors.forEach(error => {
        lines.push(`  ${error.type} at step ${error.step} (${error.opcode})`);
        lines.push(`    ${error.message}`);
      });
    }
    
    // Gas analysis
    if (Object.keys(analysis.gasAnalysis.perOpcode).length > 0) {
      lines.push('');
      lines.push('Gas by Opcode:');
      const sorted = Object.entries(analysis.gasAnalysis.perOpcode)
        .sort(([, a], [, b]) => Number(b - a))
        .slice(0, 5);
      
      sorted.forEach(([op, gas]) => {
        lines.push(`  ${op.padEnd(15)} ${this.formatGas(gas)}`);
      });
    }
    
    // Recommendations
    if (analysis.recommendations.length > 0) {
      lines.push('');
      lines.push('Recommendations:');
      analysis.recommendations.forEach(rec => {
        lines.push(`  • ${rec}`);
      });
    }
    
    lines.push('');
    lines.push('='.repeat(60));
    
    return lines.join('\n');
  }

  /**
   * Format error analysis
   */
  formatErrorAnalysis(error: ErrorAnalysis): string {
    const lines: string[] = [];
    
    lines.push('');
    lines.push('='.repeat(60));
    lines.push('ERROR ANALYSIS');
    lines.push('='.repeat(60));
    
    lines.push(`Type: ${error.type}`);
    lines.push(`Severity: ${error.severity}`);
    lines.push(`Category: ${error.category}`);
    lines.push(`Message: ${error.message}`);
    
    if (error.decoded) {
      lines.push('');
      lines.push('Decoded Error:');
      lines.push(`  Signature: ${error.decoded.signature}`);
      lines.push(`  Parameters: ${error.decoded.params.join(', ')}`);
    }
    
    lines.push('');
    lines.push('Location:');
    lines.push(`  Address: ${this.truncateAddress(error.location.address)}`);
    lines.push(`  Step: ${error.location.step}`);
    lines.push(`  Opcode: ${error.location.opcode}`);
    
    lines.push('');
    lines.push('Context:');
    lines.push(`  Gas Used: ${this.formatGas(error.context.gasUsed)}`);
    lines.push(`  Gas Limit: ${this.formatGas(error.context.gasLimit)}`);
    
    if (error.suggestions.length > 0) {
      lines.push('');
      lines.push('Suggestions:');
      error.suggestions.forEach(sug => {
        lines.push(`  • ${sug}`);
      });
    }
    
    lines.push('');
    lines.push('='.repeat(60));
    
    return lines.join('\n');
  }

  /**
   * Format gas optimization report
   */
  formatGasOptimization(optimization: GasOptimization): string {
    const lines: string[] = [];
    
    lines.push('');
    lines.push('='.repeat(60));
    lines.push('GAS OPTIMIZATION REPORT');
    lines.push('='.repeat(60));
    
    lines.push(`Current Gas: ${this.formatGas(optimization.currentGasUsed)}`);
    lines.push(`Optimized: ${this.formatGas(optimization.optimizedGasEstimate)}`);
    lines.push(`Savings: ${this.formatGas(optimization.savingsAmount)} (${optimization.savingsPercentage}%)`);
    
    if (optimization.optimizations.length > 0) {
      lines.push('');
      lines.push('Optimization Opportunities:');
      
      optimization.optimizations.forEach((opt, index) => {
        lines.push('');
        lines.push(`${index + 1}. ${opt.type}`);
        lines.push(`   ${opt.description}`);
        lines.push(`   Current Cost: ${this.formatGas(opt.currentCost)}`);
        lines.push(`   Optimized Cost: ${this.formatGas(opt.optimizedCost)}`);
        lines.push(`   Savings: ${this.formatGas(opt.savings)}`);
        lines.push(`   Implementation: ${opt.implementation}`);
      });
    } else {
      lines.push('');
      lines.push('No optimization opportunities found.');
    }
    
    if (optimization.recommendations.length > 0) {
      lines.push('');
      lines.push('Recommendations:');
      optimization.recommendations.forEach(rec => {
        lines.push(`  • ${rec}`);
      });
    }
    
    lines.push('');
    lines.push('='.repeat(60));
    
    return lines.join('\n');
  }

  /**
   * Format summary
   */
  formatSummary(trace: TransactionTrace): string {
    const lines: string[] = [];
    
    lines.push('Transaction Summary');
    lines.push('-'.repeat(40));
    lines.push(`Hash: ${this.truncateAddress(trace.transactionHash)}`);
    lines.push(`Network: ${trace.network}`);
    lines.push(`Steps: ${trace.steps.length}`);
    lines.push(`Gas: ${this.formatGas(trace.gasAnalysis.totalGasUsed)}`);
    
    if (trace.gasAnalysis.storageGas > 0n) {
      lines.push(`  Storage: ${this.formatGas(trace.gasAnalysis.storageGas)}`);
    }
    if (trace.gasAnalysis.computeGas > 0n) {
      lines.push(`  Compute: ${this.formatGas(trace.gasAnalysis.computeGas)}`);
    }
    
    return lines.join('\n');
  }

  /**
   * Truncate address for display
   */
  truncateAddress(address: string): string {
    if (address.length <= 10) return address;
    return `${address.slice(0, 6)}...${address.slice(-4)}`;
  }

  /**
   * Format gas value with commas
   */
  formatGas(gas: bigint): string {
    return gas.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  /**
   * Format timestamp
   */
  formatTimestamp(date: Date): string {
    return date.toISOString().replace('T', ' ').slice(0, 19);
  }

  /**
   * Truncate value for display
   */
  private truncateValue(value: string): string {
    if (value.length <= 10) return value;
    return `${value.slice(0, 6)}...`;
  }
}