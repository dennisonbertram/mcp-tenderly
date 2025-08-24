/**
 * Simulation Analyzer
 * Post-simulation analysis and insights generation
 */

import type { TransactionSimulation } from './types';
import type {
  SimulationRequest,
  SimulationAnalysis,
  DetectedPattern,
  CostBreakdown
} from './engine-types';

/**
 * Risk assessment result
 */
export interface RiskAssessment {
  level: 'low' | 'medium' | 'high';
  factors: string[];
  score: number;
}

/**
 * MEV analysis result
 */
export interface MEVAnalysis {
  hasMEVOpportunity: boolean;
  type?: string;
  confidence: number;
  estimatedProfit?: bigint;
  details?: Record<string, unknown>;
}

/**
 * Network comparison result
 */
export interface NetworkComparison {
  isAboveAverage: boolean;
  percentDifference: number;
  recommendation: string;
}

/**
 * Analyzer for transaction simulations
 */
export class SimulationAnalyzer {
  // Network average gas usage (simplified - could be fetched from API)
  private readonly networkAverageGas: Map<string, bigint> = new Map([
    ['mainnet', 100000n],
    ['polygon', 80000n],
    ['arbitrum', 70000n],
    ['optimism', 75000n],
    ['bsc', 90000n]
  ]);

  /**
   * Analyze gas efficiency
   */
  analyzeGasEfficiency(
    simulation: TransactionSimulation,
    request: SimulationRequest
  ): number {
    const actualGas = simulation.gasUsed;
    const expectedGas = request.gas || this.estimateExpectedGas(simulation);
    
    if (actualGas === 0n) return 0;
    
    // Calculate efficiency as a ratio of actual to expected
    // But cap it at 1.0 for the schema validation
    const efficiency = Math.min(1.0, Number(actualGas) / Number(expectedGas));
    
    return efficiency;
  }

  /**
   * Compare to network average
   */
  compareToNetworkAverage(simulation: TransactionSimulation): NetworkComparison {
    const averageGas = this.networkAverageGas.get(simulation.network) || 100000n;
    const difference = Number(simulation.gasUsed) - Number(averageGas);
    const percentDifference = (difference / Number(averageGas)) * 100;
    
    let recommendation = '';
    if (percentDifference > 50) {
      recommendation = 'Transaction uses significantly more gas than average. Consider optimization.';
    } else if (percentDifference > 20) {
      recommendation = 'Transaction uses more gas than average. Review for potential optimizations.';
    } else if (percentDifference < -20) {
      recommendation = 'Transaction is gas-efficient compared to network average.';
    } else {
      recommendation = 'Transaction gas usage is within normal range.';
    }
    
    return {
      isAboveAverage: difference > 0,
      percentDifference,
      recommendation
    };
  }

  /**
   * Assess transaction risk
   */
  assessRisk(simulation: TransactionSimulation): RiskAssessment {
    const factors: string[] = [];
    let score = 0;
    
    // Check if transaction failed
    if (!simulation.success) {
      factors.push('Transaction failed');
      score += 10;
    }
    
    // Check gas consumption
    if (simulation.gasUsed > 1000000n) {
      factors.push('Very high gas consumption');
      score += 8;
    } else if (simulation.gasUsed >= 500000n) {
      factors.push('High gas consumption');
      score += 5;
    }
    
    // Check number of state changes
    if (simulation.stateChanges.length > 100) {
      factors.push('Excessive state changes');
      score += 7;
    } else if (simulation.stateChanges.length > 50) {
      factors.push('Many state changes');
      score += 4;
    }
    
    // Check asset transfers
    if (simulation.assetTransfers.length > 10) {
      factors.push('Multiple asset transfers');
      score += 3;
    }
    
    // Check for unusual patterns
    const uniqueAddresses = new Set(
      simulation.stateChanges.map(sc => sc.address)
    );
    if (uniqueAddresses.size < simulation.stateChanges.length / 3) {
      factors.push('Repetitive state changes');
      score += 4;
    }
    
    // Determine risk level
    let level: 'low' | 'medium' | 'high';
    if (score >= 10) {
      level = 'high';
    } else if (score >= 5) {
      level = 'medium';
    } else {
      level = 'low';
    }
    
    return {
      level,
      factors,
      score
    };
  }

  /**
   * Detect MEV opportunities
   */
  detectMEV(
    simulation: TransactionSimulation,
    request: SimulationRequest
  ): MEVAnalysis {
    let hasMEVOpportunity = false;
    let type = '';
    let confidence = 0;
    const details: Record<string, unknown> = {};
    
    // Check for swap transactions (simplified detection)
    const isSwap = request.data?.startsWith('0x38ed1739') || // swapExactTokensForTokens
                   request.data?.startsWith('0x7ff36ab5') || // swapExactETHForTokens
                   request.data?.startsWith('0x18cbafe5') || // swapExactTokensForETH
                   request.data?.startsWith('0xfb3bdb41');   // swapETHForExactTokens
    
    if (isSwap) {
      // Check for profitable swaps (simplified)
      if (simulation.assetTransfers.length >= 2) {
        hasMEVOpportunity = true;
        type = 'arbitrage';
        confidence = 0.7;
        details.transferCount = simulation.assetTransfers.length;
      }
      
      // Check for sandwich attack patterns
      if (simulation.logs.length > 5 && simulation.assetTransfers.length > 3) {
        hasMEVOpportunity = true;
        type = type ? `${type}, sandwich` : 'sandwich';
        confidence = Math.max(confidence, 0.8);
        details.logCount = simulation.logs.length;
      }
    }
    
    // Check for high gas price transactions (potential frontrunning target)
    if (simulation.gasPrice > 100000000000n) { // > 100 gwei
      if (!hasMEVOpportunity) {
        hasMEVOpportunity = true;
        type = 'frontrun_target';
        confidence = 0.5;
      }
      details.highGasPrice = simulation.gasPrice.toString();
    }
    
    // Check for liquidation patterns
    if (simulation.stateChanges.length > 20 && 
        simulation.assetTransfers.some(t => t.value > 10000000000000000000n)) { // > 10 ETH
      hasMEVOpportunity = true;
      type = type ? `${type}, liquidation` : 'liquidation';
      confidence = Math.max(confidence, 0.6);
      details.largeTransfer = true;
    }
    
    return {
      hasMEVOpportunity,
      type: type || undefined,
      confidence,
      details: Object.keys(details).length > 0 ? details : undefined
    };
  }

  /**
   * Calculate cost breakdown
   */
  calculateCostBreakdown(
    simulation: TransactionSimulation,
    request: SimulationRequest
  ): CostBreakdown {
    const gasCost = simulation.gasUsed * simulation.gasPrice;
    const valueCost = request.value || 0n;
    const totalCost = gasCost + valueCost;
    
    // Estimate base and priority fees (simplified)
    // In reality, this would come from the transaction or network data
    const baseFee = gasCost * 7n / 10n; // Assume 70% is base fee
    const priorityFee = gasCost * 3n / 10n; // Assume 30% is priority fee
    
    return {
      totalCost,
      gasCost,
      valueCost,
      breakdown: {
        baseFee,
        priorityFee,
        executionCost: gasCost,
        transferValue: valueCost
      }
    };
  }

  /**
   * Generate recommendations
   */
  generateRecommendations(simulation: TransactionSimulation): string[] {
    const recommendations: string[] = [];
    
    // Failed transaction
    if (!simulation.success) {
      const reason = simulation.revertReason || 'Unknown reason';
      recommendations.push(`Transaction failed - review the revert reason: ${reason}`);
      return recommendations;
    }
    
    // Gas optimization
    if (simulation.gasUsed >= 1000000n) {
      recommendations.push('Consider optimizing contract code to reduce gas consumption');
      recommendations.push('Review for unnecessary storage operations');
    } else if (simulation.gasUsed > 500000n) {
      recommendations.push('Consider gas optimization techniques');
    }
    
    // Multiple transfers
    if (simulation.assetTransfers.length > 5) {
      recommendations.push('Consider using multicall or batch operations for multiple transfers');
    }
    
    // State changes
    if (simulation.stateChanges.length > 100) {
      recommendations.push('High number of state changes detected - review for optimization');
    }
    
    // High gas price
    if (simulation.gasPrice > 100000000000n) { // > 100 gwei
      recommendations.push('High gas price detected - consider waiting for lower network congestion');
    }
    
    // Repeated addresses
    const addressCounts = new Map<string, number>();
    simulation.stateChanges.forEach(sc => {
      addressCounts.set(sc.address, (addressCounts.get(sc.address) || 0) + 1);
    });
    
    const repetitiveAddresses = Array.from(addressCounts.entries())
      .filter(([_, count]) => count > 10);
    
    if (repetitiveAddresses.length > 0) {
      recommendations.push('Consider optimizing repeated operations on the same contracts');
    }
    
    return recommendations;
  }

  /**
   * Create full analysis
   */
  createAnalysis(
    simulation: TransactionSimulation,
    request: SimulationRequest
  ): SimulationAnalysis {
    const gasEfficiency = this.analyzeGasEfficiency(simulation, request);
    const risk = this.assessRisk(simulation);
    const costAnalysis = this.calculateCostBreakdown(simulation, request);
    const recommendations = this.generateRecommendations(simulation);
    
    return {
      gasEfficiency,
      riskLevel: risk.level,
      recommendations,
      costAnalysis
    };
  }

  /**
   * Detect patterns
   */
  detectPatterns(
    simulation: TransactionSimulation,
    request: SimulationRequest
  ): DetectedPattern[] {
    const patterns: DetectedPattern[] = [];
    
    // MEV detection
    const mevAnalysis = this.detectMEV(simulation, request);
    if (mevAnalysis.hasMEVOpportunity) {
      patterns.push({
        type: 'mev_opportunity',
        severity: mevAnalysis.confidence > 0.7 ? 'high' : 'medium',
        description: `MEV opportunity detected: ${mevAnalysis.type}`,
        details: mevAnalysis.details,
        confidence: mevAnalysis.confidence
      });
    }
    
    // Unusual gas usage
    if (simulation.gasUsed > 1000000n) {
      patterns.push({
        type: 'unusual_gas_usage',
        severity: 'high',
        description: 'Extremely high gas consumption detected',
        details: {
          gasUsed: simulation.gasUsed.toString(),
          threshold: '1000000'
        },
        confidence: 1.0
      });
    } else if (simulation.gasUsed > 500000n) {
      patterns.push({
        type: 'unusual_gas_usage',
        severity: 'medium',
        description: 'High gas consumption detected',
        details: {
          gasUsed: simulation.gasUsed.toString(),
          threshold: '500000'
        },
        confidence: 0.9
      });
    }
    
    // Potential vulnerabilities
    if (!simulation.success && simulation.revertReason) {
      if (simulation.revertReason.toLowerCase().includes('reentr')) {
        patterns.push({
          type: 'reentrancy_risk',
          severity: 'high',
          description: 'Potential reentrancy vulnerability detected',
          details: {
            revertReason: simulation.revertReason
          },
          confidence: 0.8
        });
      }
    }
    
    // Price manipulation
    const largeTransfers = simulation.assetTransfers.filter(
      t => t.value > 100000000000000000000n // > 100 ETH or equivalent
    );
    if (largeTransfers.length > 0) {
      patterns.push({
        type: 'price_manipulation',
        severity: 'medium',
        description: 'Large value transfers detected - potential price impact',
        details: {
          transferCount: largeTransfers.length,
          totalValue: largeTransfers.reduce((sum, t) => sum + t.value, 0n).toString()
        },
        confidence: 0.6
      });
    }
    
    return patterns;
  }

  /**
   * Estimate expected gas for a transaction
   */
  private estimateExpectedGas(simulation: TransactionSimulation): bigint {
    // Base gas for transaction
    let expectedGas = 21000n;
    
    // Add gas for data
    if (simulation.logs.length > 0) {
      expectedGas += BigInt(simulation.logs.length * 375); // Approximate log gas
    }
    
    // Add gas for state changes
    expectedGas += BigInt(simulation.stateChanges.length * 5000); // Approximate SSTORE gas
    
    // Add gas for transfers
    expectedGas += BigInt(simulation.assetTransfers.length * 3000); // Approximate transfer gas
    
    return expectedGas;
  }
}