/**
 * Data aggregator for forensic report generation
 * Collects and processes data from all analysis modules
 */

import type {
  AnalysisData,
  ReportStatistics,
  RiskAssessment,
  RiskFactor,
  DetectedPattern,
  SeverityLevel
} from './types';
import type { EnrichedSimulationResult } from '../simulation/engine-types';
import type { DetailedTraceAnalysis } from '../tracing/analyzer-types';

export class DataAggregator {
  /**
   * Aggregate data from multiple sources
   */
  aggregateData(data: AnalysisData): AnalysisData {
    // Validate and clean the data
    const cleanedData: AnalysisData = {
      simulations: data.simulations || [],
      traces: data.traces || [],
      patterns: data.patterns || [],
      gasAnalysis: data.gasAnalysis || [],
      errors: data.errors || [],
      riskFactors: data.riskFactors || []
    };

    // Sort and organize data for better presentation
    cleanedData.patterns.sort((a, b) => 
      this.getSeverityWeight(b.severity) - this.getSeverityWeight(a.severity)
    );
    
    cleanedData.errors.sort((a, b) => 
      this.getSeverityWeight(b.severity) - this.getSeverityWeight(a.severity)
    );

    return cleanedData;
  }

  /**
   * Calculate statistics from analysis data
   */
  calculateStatistics(data: AnalysisData): ReportStatistics {
    const stats: ReportStatistics = {
      totalTransactions: data.simulations.length,
      totalGasUsed: 0,
      averageGasCost: 0,
      errorRate: 0,
      riskScore: 0,
      patternsDetected: data.patterns.length,
      optimizationOpportunities: data.gasAnalysis.length,
      criticalFindings: 0,
      highFindings: 0,
      mediumFindings: 0,
      lowFindings: 0
    };

    // Calculate gas statistics
    if (data.simulations.length > 0) {
      stats.totalGasUsed = data.simulations.reduce(
        (sum, sim) => sum + (sim.gasUsed || 0), 
        0
      );
      stats.averageGasCost = stats.totalGasUsed / data.simulations.length;
    }

    // Calculate error rate
    const failedSimulations = data.simulations.filter(
      sim => sim.status === 'failed'
    ).length;
    if (data.simulations.length > 0) {
      stats.errorRate = (failedSimulations / data.simulations.length) * 100;
    }

    // Count findings by severity
    [...data.patterns, ...data.errors].forEach(item => {
      switch (item.severity) {
        case 'critical':
          stats.criticalFindings++;
          break;
        case 'high':
          stats.highFindings++;
          break;
        case 'medium':
          stats.mediumFindings++;
          break;
        case 'low':
          stats.lowFindings++;
          break;
      }
    });

    // Calculate risk score based on findings
    stats.riskScore = this.calculateRiskScore(data);

    return stats;
  }

  /**
   * Assess overall risk from analysis data
   */
  assessRisk(data: AnalysisData): RiskAssessment {
    const score = this.calculateRiskScore(data);
    const level = this.getRiskLevel(score);

    const assessment: RiskAssessment = {
      score,
      level,
      factors: data.riskFactors || [],
      summary: this.generateRiskSummary(score, level, data)
    };

    return assessment;
  }

  /**
   * Extract patterns from simulation and trace data
   */
  extractPatterns(
    simulations: EnrichedSimulationResult[],
    traces: DetailedTraceAnalysis[]
  ): DetectedPattern[] {
    const patterns: DetectedPattern[] = [];

    // Check for high gas usage pattern
    simulations.forEach(sim => {
      if (sim.gasUsed && sim.gasUsed > 200000) {
        patterns.push({
          type: 'high-gas-usage',
          description: `Transaction uses excessive gas: ${sim.gasUsed}`,
          occurrences: 1,
          severity: this.getGasSeverity(sim.gasUsed),
          evidence: [{
            location: `Simulation ${sim.id}`,
            value: sim.gasUsed
          }]
        });
      }

      // Check for inefficient gas usage
      if (sim.enrichment?.efficiency?.score && sim.enrichment.efficiency.score < 50) {
        patterns.push({
          type: 'gas-inefficiency',
          description: `Poor gas efficiency score: ${sim.enrichment.efficiency.score}`,
          occurrences: 1,
          severity: 'medium',
          evidence: [{
            location: `Simulation ${sim.id}`,
            value: sim.enrichment.efficiency
          }],
          recommendations: [
            'Review contract logic for optimization opportunities',
            'Consider batching operations',
            'Optimize storage access patterns'
          ]
        });
      }
    });

    // Check for failed transactions pattern
    const failedCount = simulations.filter(s => s.status === 'failed').length;
    if (failedCount > 0) {
      const failureRate = (failedCount / simulations.length) * 100;
      if (failureRate > 20) {
        patterns.push({
          type: 'high-failure-rate',
          description: `High transaction failure rate: ${failureRate.toFixed(1)}%`,
          occurrences: failedCount,
          severity: failureRate > 50 ? 'critical' : 'high',
          evidence: simulations
            .filter(s => s.status === 'failed')
            .map(s => ({
              location: `Simulation ${s.id}`,
              value: s.status
            }))
        });
      }
    }

    // Check trace patterns
    traces.forEach(trace => {
      if (trace.analysis?.securityFlags && trace.analysis.securityFlags.length > 0) {
        trace.analysis.securityFlags.forEach(flag => {
          patterns.push({
            type: 'security-flag',
            description: flag,
            occurrences: 1,
            severity: 'high',
            evidence: [{
              location: `Trace at ${trace.traceAddress.join('.')}`,
              value: flag
            }]
          });
        });
      }
    });

    return patterns;
  }

  /**
   * Generate recommendations based on analysis
   */
  generateRecommendations(data: AnalysisData): string[] {
    const recommendations: string[] = [];

    // Add recommendations based on patterns
    data.patterns.forEach(pattern => {
      if (pattern.severity === 'critical' || pattern.severity === 'high') {
        if (pattern.type === 'reentrancy') {
          recommendations.push(
            'CRITICAL: Implement reentrancy guards using OpenZeppelin ReentrancyGuard or checks-effects-interactions pattern'
          );
        } else if (pattern.type === 'high-gas-usage') {
          recommendations.push(
            'Optimize gas usage by reviewing storage patterns and considering off-chain computation where possible'
          );
        }
      }

      // Add pattern-specific recommendations
      if (pattern.recommendations) {
        recommendations.push(...pattern.recommendations);
      }
    });

    // Add recommendations based on gas analysis
    if (data.gasAnalysis.length > 0) {
      const totalSavings = data.gasAnalysis.reduce(
        (sum, opt) => sum + opt.savings, 
        0
      );
      if (totalSavings > 100000) {
        recommendations.push(
          `Implement gas optimizations to save approximately ${totalSavings} gas units`
        );
      }
    }

    // Add recommendations based on errors
    const criticalErrors = data.errors.filter(e => 
      e.severity === 'critical' || e.severity === 'high'
    );
    if (criticalErrors.length > 0) {
      recommendations.push(
        'Address critical errors before deployment to production'
      );
    }

    // Add general best practices if needed
    if (data.riskFactors.some(f => f.severity === 'high' || f.severity === 'critical')) {
      recommendations.push(
        'Conduct thorough security audit before mainnet deployment',
        'Implement comprehensive test coverage including edge cases',
        'Consider formal verification for critical functions'
      );
    }

    // Remove duplicates and return
    return [...new Set(recommendations)];
  }

  /**
   * Calculate risk score from data (0-100)
   */
  private calculateRiskScore(data: AnalysisData): number {
    let score = 0;

    // Add points for patterns - weighted heavily for critical
    data.patterns.forEach(pattern => {
      const weight = this.getSeverityWeight(pattern.severity);
      score += weight * pattern.occurrences * 2; // Double weight for patterns
    });

    // Add points for errors
    data.errors.forEach(error => {
      score += this.getSeverityWeight(error.severity) * 2;
    });

    // Add points for risk factors - these contribute more to score
    data.riskFactors.forEach(factor => {
      const factorScore = (factor.impact * factor.likelihood);
      score += factorScore; // Full score, not halved
    });

    // Add points for failed simulations
    const failureRate = data.simulations.length > 0
      ? data.simulations.filter(s => s.status === 'failed').length / data.simulations.length
      : 0;
    score += failureRate * 50;

    // Cap at 100
    return Math.min(100, Math.round(score));
  }

  /**
   * Get risk level from score
   */
  private getRiskLevel(score: number): SeverityLevel {
    if (score >= 75) return 'critical';
    if (score >= 50) return 'high';
    if (score >= 25) return 'medium';
    return 'low';
  }

  /**
   * Get severity weight for scoring
   */
  private getSeverityWeight(severity: SeverityLevel): number {
    switch (severity) {
      case 'critical': return 10;
      case 'high': return 7;
      case 'medium': return 4;
      case 'low': return 1;
      default: return 0;
    }
  }

  /**
   * Get gas severity level
   */
  private getGasSeverity(gasUsed: number): SeverityLevel {
    if (gasUsed > 1000000) return 'critical';
    if (gasUsed > 500000) return 'high';
    if (gasUsed > 200000) return 'medium';
    return 'low';
  }

  /**
   * Generate risk summary text
   */
  private generateRiskSummary(
    score: number,
    level: SeverityLevel,
    data: AnalysisData
  ): string {
    const criticalCount = data.patterns.filter(p => p.severity === 'critical').length +
                         data.errors.filter(e => e.severity === 'critical').length;
    
    const highCount = data.patterns.filter(p => p.severity === 'high').length +
                     data.errors.filter(e => e.severity === 'high').length;

    let summary = `Overall risk assessment: ${level.toUpperCase()} (Score: ${score}/100). `;
    
    if (criticalCount > 0) {
      summary += `Found ${criticalCount} critical issue(s) requiring immediate attention. `;
    }
    
    if (highCount > 0) {
      summary += `Identified ${highCount} high-severity finding(s). `;
    }

    if (data.gasAnalysis.length > 0) {
      summary += `${data.gasAnalysis.length} gas optimization opportunities detected. `;
    }

    if (level === 'low') {
      summary += 'The analyzed code appears to be relatively safe with minimal risks.';
    } else if (level === 'critical') {
      summary += 'URGENT: Critical vulnerabilities detected. Do not deploy to production.';
    }

    return summary;
  }
}