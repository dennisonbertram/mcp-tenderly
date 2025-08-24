/**
 * Simulation Result Formatter
 * Formats simulation results for different output formats and use cases
 */

import type {
  EnrichedSimulationResult,
  BatchSimulationResult,
  DetectedPattern
} from './engine-types';
import type { StateChange, AssetTransfer, TransactionLog } from './types';

/**
 * Formatter for simulation results
 */
export class SimulationFormatter {
  /**
   * Format result as human-readable summary
   */
  formatSummary(result: EnrichedSimulationResult): string {
    const lines: string[] = [];
    
    // Header
    lines.push('═══════════════════════════════════════════════════════════════');
    lines.push(`Transaction Simulation ${result.success ? '✅ SUCCESS' : '❌ FAILED'}`);
    lines.push('═══════════════════════════════════════════════════════════════');
    lines.push('');
    
    // Basic info
    lines.push(`Transaction Hash: ${this.truncateAddress(result.transactionHash)}`);
    lines.push(`Network: ${result.network}`);
    lines.push(`Status: ${result.success ? 'SUCCESS' : 'FAILED'}`);
    
    if (result.revertReason) {
      lines.push(`Revert Reason: ${result.revertReason}`);
    }
    
    lines.push('');
    
    // Gas and costs
    lines.push('Gas & Costs:');
    lines.push(`  Gas Used: ${this.formatGas(result.gasUsed)}`);
    lines.push(`  Gas Price: ${Number(result.gasPrice) / 1e9} gwei`);
    lines.push(`  Total Cost: ${this.formatWei(result.analysis.costAnalysis.totalCost)}`);
    lines.push(`  Gas Efficiency: ${(result.analysis.gasEfficiency * 100).toFixed(1)}%`);
    lines.push('');
    
    // Risk assessment
    lines.push(`Risk Level: ${result.analysis.riskLevel}`);
    
    // Patterns/Warnings
    if (result.patterns.length > 0) {
      lines.push('');
      lines.push('⚠️ WARNINGS:');
      result.patterns.forEach(pattern => {
        lines.push(`  - ${pattern.description} (${pattern.severity} severity)`);
      });
    }
    
    // Asset transfers
    if (result.assetTransfers.length > 0) {
      lines.push('');
      lines.push('Asset Transfers:');
      result.assetTransfers.forEach(transfer => {
        const amount = transfer.type === 'native' 
          ? this.formatWei(transfer.value)
          : `${transfer.value} ${transfer.asset}`;
        lines.push(`  ${this.truncateAddress(transfer.from)} → ${this.truncateAddress(transfer.to)}: ${amount}`);
      });
    }
    
    // Recommendations
    if (result.analysis.recommendations.length > 0) {
      lines.push('');
      lines.push('Recommendations:');
      result.analysis.recommendations.forEach(rec => {
        lines.push(`  • ${rec}`);
      });
    }
    
    lines.push('');
    lines.push('═══════════════════════════════════════════════════════════════');
    
    return lines.join('\n');
  }

  /**
   * Format result as structured JSON
   */
  formatJSON(result: EnrichedSimulationResult): string {
    const formatted = {
      transaction: {
        hash: result.transactionHash,
        network: result.network,
        timestamp: result.timestamp?.toISOString()
      },
      execution: {
        success: result.success,
        gasUsed: result.gasUsed.toString(),
        gasPrice: result.gasPrice.toString(),
        revertReason: result.revertReason
      },
      analysis: {
        gasEfficiency: result.analysis.gasEfficiency,
        riskLevel: result.analysis.riskLevel,
        recommendations: result.analysis.recommendations
      },
      costs: {
        total: result.analysis.costAnalysis.totalCost.toString(),
        gas: result.analysis.costAnalysis.gasCost.toString(),
        value: result.analysis.costAnalysis.valueCost.toString(),
        breakdown: Object.fromEntries(
          Object.entries(result.analysis.costAnalysis.breakdown).map(
            ([key, value]) => [key, value.toString()]
          )
        )
      },
      transfers: result.assetTransfers.map(t => ({
        from: t.from,
        to: t.to,
        value: t.value.toString(),
        asset: t.asset,
        type: t.type,
        tokenAddress: t.tokenAddress,
        tokenId: t.tokenId
      })),
      stateChanges: result.stateChanges.length,
      logs: result.logs.length,
      patterns: result.patterns,
      relatedTransactions: result.relatedTransactions
    };
    
    return JSON.stringify(formatted, null, 2);
  }

  /**
   * Format result as ASCII table
   */
  formatTable(result: EnrichedSimulationResult): string {
    const lines: string[] = [];
    
    // Main info table
    lines.push('┌─────────────────────┬────────────────────────────────────────────┐');
    lines.push(`│ Status              │ ${this.padRight(result.success ? 'SUCCESS' : 'FAILED', 42)} │`);
    lines.push(`│ Network             │ ${this.padRight(result.network, 42)} │`);
    lines.push(`│ Gas Used            │ ${this.padRight(this.formatGas(result.gasUsed), 42)} │`);
    lines.push(`│ Gas Price           │ ${this.padRight(`${Number(result.gasPrice) / 1e9} gwei`, 42)} │`);
    lines.push(`│ Total Cost          │ ${this.padRight(this.formatWei(result.analysis.costAnalysis.totalCost), 42)} │`);
    lines.push(`│ Gas Efficiency      │ ${this.padRight(`${(result.analysis.gasEfficiency * 100).toFixed(1)}%`, 42)} │`);
    lines.push(`│ Risk Level          │ ${this.padRight(result.analysis.riskLevel, 42)} │`);
    
    if (result.revertReason) {
      lines.push(`│ Revert Reason       │ ${this.padRight(result.revertReason.substring(0, 42), 42)} │`);
    }
    
    lines.push('└─────────────────────┴────────────────────────────────────────────┘');
    
    // Asset transfers table
    if (result.assetTransfers.length > 0) {
      lines.push('');
      lines.push('Asset Transfers:');
      lines.push('┌──────────────┬──────────────┬──────────────────────┬──────────┐');
      lines.push('│ From         │ To           │ Amount               │ Asset    │');
      lines.push('├──────────────┼──────────────┼──────────────────────┼──────────┤');
      
      result.assetTransfers.forEach(transfer => {
        const from = this.truncateAddress(transfer.from);
        const to = this.truncateAddress(transfer.to);
        const amount = transfer.type === 'native'
          ? this.formatWei(transfer.value).replace(' ETH', '')
          : transfer.value.toString();
        const asset = transfer.asset.substring(0, 8);
        
        lines.push(`│ ${this.padRight(from, 12)} │ ${this.padRight(to, 12)} │ ${this.padRight(amount, 20)} │ ${this.padRight(asset, 8)} │`);
      });
      
      lines.push('└──────────────┴──────────────┴──────────────────────┴──────────┘');
    }
    
    return lines.join('\n');
  }

  /**
   * Format batch simulation results
   */
  formatBatchSummary(batch: BatchSimulationResult): string {
    const lines: string[] = [];
    
    lines.push('═══════════════════════════════════════════════════════════════');
    lines.push('Batch Simulation Results');
    lines.push('═══════════════════════════════════════════════════════════════');
    lines.push('');
    
    // Summary statistics
    lines.push(`Total Transactions: ${batch.results.length}`);
    lines.push(`Success Rate: ${(batch.summary.successRate * 100).toFixed(1)}%`);
    lines.push(`Total Gas Used: ${this.formatGas(batch.summary.totalGasUsed)}`);
    lines.push(`Average Gas Price: ${Number(batch.summary.averageGasPrice) / 1e9} gwei`);
    lines.push(`Total Cost: ${this.formatWei(batch.summary.totalCost)}`);
    
    if (batch.optimization.potentialSavings > 0n) {
      lines.push(`Potential Savings: ${this.formatWei(batch.optimization.potentialSavings)}`);
    }
    
    // Optimization recommendations
    if (batch.optimization.recommendations.length > 0) {
      lines.push('');
      lines.push('Optimization Recommendations:');
      batch.optimization.recommendations.forEach(rec => {
        lines.push(`  • ${rec}`);
      });
    }
    
    // Individual transaction summaries
    lines.push('');
    lines.push('Individual Transactions:');
    lines.push('───────────────────────────────────────────────────────────────');
    
    batch.results.forEach((result, index) => {
      lines.push(`Transaction #${index + 1}: ${this.truncateAddress(result.transactionHash)}`);
      lines.push(`  Status: ${result.success ? 'SUCCESS' : 'FAILED'}`);
      lines.push(`  Gas: ${this.formatGas(result.gasUsed)}`);
      lines.push(`  Risk: ${result.analysis.riskLevel}`);
      
      if (result.patterns.length > 0) {
        lines.push(`  Warnings: ${result.patterns.map(p => p.type).join(', ')}`);
      }
      
      if (index < batch.results.length - 1) {
        lines.push('');
      }
    });
    
    lines.push('═══════════════════════════════════════════════════════════════');
    
    return lines.join('\n');
  }

  /**
   * Generate detailed forensic report
   */
  formatForensicReport(result: EnrichedSimulationResult): string {
    const lines: string[] = [];
    
    lines.push('╔══════════════════════════════════════════════════════════════╗');
    lines.push('║              FORENSIC ANALYSIS REPORT                        ║');
    lines.push('╚══════════════════════════════════════════════════════════════╝');
    lines.push('');
    
    // Transaction details
    lines.push('━━━ Transaction Details ━━━');
    lines.push(`Transaction Hash: ${this.truncateAddress(result.transactionHash)}`);
    lines.push(`Network: ${result.network}`);
    lines.push(`Timestamp: ${result.timestamp ? this.formatTimestamp(result.timestamp) : 'N/A'}`);
    lines.push(`Block Number: ${result.blockNumber || 'N/A'}`);
    lines.push('');
    
    // Execution summary
    lines.push('━━━ Execution Summary ━━━');
    lines.push(`Status: ${result.success ? '✅ SUCCESS' : '❌ FAILED'}`);
    
    if (!result.success) {
      lines.push('');
      lines.push('FAILURE ANALYSIS:');
      lines.push(`  Revert Reason: ${result.revertReason || 'Unknown'}`);
      lines.push(`  Gas Consumed Before Failure: ${this.formatGas(result.gasUsed)}`);
    }
    
    lines.push(`Gas Used: ${this.formatGas(result.gasUsed)}`);
    lines.push(`Gas Price: ${Number(result.gasPrice) / 1e9} gwei`);
    lines.push(`Total Cost: ${this.formatWei(result.analysis.costAnalysis.totalCost)}`);
    lines.push('');
    
    // State changes
    if (result.stateChanges.length > 0) {
      lines.push(`━━━ State Changes (${result.stateChanges.length}) ━━━`);
      result.stateChanges.slice(0, 10).forEach(change => {
        lines.push(`  ${this.truncateAddress(change.address)}:`);
        lines.push(`    Key: ${change.key.substring(0, 20)}...`);
        lines.push(`    Old: ${change.oldValue.substring(0, 20)}...`);
        lines.push(`    New: ${change.newValue.substring(0, 20)}...`);
      });
      if (result.stateChanges.length > 10) {
        lines.push(`  ... and ${result.stateChanges.length - 10} more`);
      }
      lines.push('');
    }
    
    // Asset transfers
    if (result.assetTransfers.length > 0) {
      lines.push(`━━━ Asset Transfers (${result.assetTransfers.length}) ━━━`);
      result.assetTransfers.forEach(transfer => {
        const amount = transfer.type === 'native'
          ? this.formatWei(transfer.value)
          : `${transfer.value} ${transfer.asset}`;
        lines.push(`  ${this.truncateAddress(transfer.from)} → ${this.truncateAddress(transfer.to)}`);
        lines.push(`    Amount: ${amount}`);
        if (transfer.tokenAddress) {
          lines.push(`    Token: ${this.truncateAddress(transfer.tokenAddress)}`);
        }
      });
      lines.push('');
    }
    
    // Event logs
    if (result.logs.length > 0) {
      lines.push(`━━━ Event Logs (${result.logs.length}) ━━━`);
      result.logs.slice(0, 5).forEach(log => {
        lines.push(`  Log #${log.logIndex}:`);
        lines.push(`    Contract: ${this.truncateAddress(log.address)}`);
        lines.push(`    Topics: ${log.topics.length}`);
        if (log.topics[0]) {
          lines.push(`    Event Signature: ${log.topics[0].substring(0, 20)}...`);
        }
      });
      if (result.logs.length > 5) {
        lines.push(`  ... and ${result.logs.length - 5} more`);
      }
      lines.push('');
    }
    
    // Risk assessment
    lines.push('━━━ Risk Assessment ━━━');
    lines.push(`Risk Level: ${result.analysis.riskLevel.toUpperCase()}`);
    lines.push(`Gas Efficiency: ${(result.analysis.gasEfficiency * 100).toFixed(1)}%`);
    lines.push('');
    
    // Detected patterns
    if (result.patterns.length > 0) {
      lines.push('━━━ Detected Patterns ━━━');
      result.patterns.forEach(pattern => {
        lines.push(`  ${pattern.type.toUpperCase()}`);
        lines.push(`    Severity: ${pattern.severity}`);
        lines.push(`    Confidence: ${(pattern.confidence * 100).toFixed(0)}%`);
        lines.push(`    Description: ${pattern.description}`);
        if (pattern.details) {
          lines.push(`    Details: ${JSON.stringify(pattern.details)}`);
        }
      });
      lines.push('');
    }
    
    // Recommendations
    if (result.analysis.recommendations.length > 0) {
      lines.push('━━━ Recommendations ━━━');
      result.analysis.recommendations.forEach(rec => {
        lines.push(`  • ${rec}`);
      });
      lines.push('');
    }
    
    // Related transactions
    if (result.relatedTransactions && result.relatedTransactions.length > 0) {
      lines.push('━━━ Related Transactions ━━━');
      result.relatedTransactions.forEach(tx => {
        lines.push(`  ${this.truncateAddress(tx)}`);
      });
      lines.push('');
    }
    
    lines.push('╔══════════════════════════════════════════════════════════════╗');
    lines.push('║                    END OF REPORT                             ║');
    lines.push('╚══════════════════════════════════════════════════════════════╝');
    
    return lines.join('\n');
  }

  /**
   * Format wei value to ETH
   */
  formatWei(wei: bigint): string {
    // Convert to string with 18 decimal places
    const weiStr = wei.toString().padStart(19, '0'); // At least 19 chars for 1 ETH
    const wholePart = weiStr.slice(0, -18) || '0';
    const decimalPart = weiStr.slice(-18);
    
    // For display, we'll show up to 18 decimal places but remove trailing zeros
    let decimals = decimalPart;
    
    // Remove trailing zeros
    decimals = decimals.replace(/0+$/, '');
    
    // If all decimals were zeros, show at least one
    if (decimals === '') {
      return `${wholePart}.0 ETH`;
    }
    
    return `${wholePart}.${decimals} ETH`;
  }

  /**
   * Format gas value with commas
   */
  formatGas(gas: bigint): string {
    return gas.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  /**
   * Truncate ethereum address
   */
  truncateAddress(address: string): string {
    if (address.length <= 10) return address;
    return `${address.substring(0, 6)}...${address.substring(address.length - 4)}`;
  }

  /**
   * Format timestamp
   */
  formatTimestamp(date: Date): string {
    return date.toISOString().replace('T', ' ').replace('Z', ' UTC');
  }

  /**
   * Pad string to the right
   */
  private padRight(str: string, length: number): string {
    return str.padEnd(length, ' ');
  }
}