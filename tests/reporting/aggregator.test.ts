/**
 * Tests for forensic data aggregator
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { DataAggregator } from '../../src/reporting/aggregator';
import type {
  AnalysisData,
  ReportStatistics,
  RiskAssessment,
  DetectedPattern
} from '../../src/reporting/types';
import type { EnrichedSimulationResult } from '../../src/simulation/engine-types';
import type { DetailedTraceAnalysis } from '../../src/tracing/analyzer-types';

describe('DataAggregator', () => {
  let aggregator: DataAggregator;

  beforeEach(() => {
    aggregator = new DataAggregator();
  });

  describe('aggregateData', () => {
    it('should aggregate simulation and trace data', () => {
      const simulations: EnrichedSimulationResult[] = [{
        id: 'sim-1',
        status: 'success',
        gasUsed: 50000,
        gasLimit: 100000,
        blockNumber: 12345,
        logs: [],
        contracts: [],
        assetChanges: [],
        balanceChanges: [],
        enrichment: {
          gasCost: {
            total: 50000,
            breakdown: {
              base: 21000,
              data: 29000,
              execution: 0
            }
          },
          efficiency: {
            score: 75,
            rating: 'good',
            unusedGas: 50000,
            unusedGasPercentage: 50
          },
          patterns: []
        },
        stateChanges: []
      }];

      const traces: DetailedTraceAnalysis[] = [{
        traceAddress: [0],
        type: 'CALL',
        from: '0x123',
        to: '0x456',
        value: '0',
        gas: 50000,
        gasUsed: 50000,
        input: '0x',
        output: '0x',
        depth: 0,
        analysis: {
          functionName: 'transfer',
          functionSignature: '0xa9059cbb',
          parameters: [],
          decodedOutput: null,
          isError: false,
          errorReason: null,
          gasEfficiency: 'good',
          unusedGas: 0,
          stateChanges: [],
          events: [],
          internalCalls: [],
          securityFlags: [],
          optimizationHints: []
        }
      }];

      const result = aggregator.aggregateData({
        simulations,
        traces,
        patterns: [],
        gasAnalysis: [],
        errors: [],
        riskFactors: []
      });

      expect(result).toBeDefined();
      expect(result.simulations).toHaveLength(1);
      expect(result.traces).toHaveLength(1);
    });

    it('should handle empty data gracefully', () => {
      const result = aggregator.aggregateData({
        simulations: [],
        traces: [],
        patterns: [],
        gasAnalysis: [],
        errors: [],
        riskFactors: []
      });

      expect(result).toBeDefined();
      expect(result.simulations).toHaveLength(0);
    });
  });

  describe('calculateStatistics', () => {
    it('should calculate report statistics from analysis data', () => {
      const data: AnalysisData = {
        simulations: [{
          id: 'sim-1',
          status: 'success',
          gasUsed: 50000,
          gasLimit: 100000,
          blockNumber: 12345,
          logs: [],
          contracts: [],
          assetChanges: [],
          balanceChanges: [],
          enrichment: {
            gasCost: {
              total: 50000,
              breakdown: {
                base: 21000,
                data: 29000,
                execution: 0
              }
            },
            efficiency: {
              score: 75,
              rating: 'good',
              unusedGas: 50000,
              unusedGasPercentage: 50
            },
            patterns: []
          },
          stateChanges: []
        }],
        traces: [],
        patterns: [
          {
            type: 'reentrancy',
            description: 'Potential reentrancy',
            occurrences: 1,
            severity: 'high',
            evidence: []
          }
        ],
        gasAnalysis: [
          {
            location: 'function1',
            currentGas: 100000,
            optimizedGas: 80000,
            savings: 20000,
            savingsPercent: 20,
            description: 'Optimize storage'
          }
        ],
        errors: [],
        riskFactors: [
          {
            name: 'High Gas',
            description: 'High gas usage',
            impact: 7,
            likelihood: 8,
            severity: 'high'
          }
        ]
      };

      const stats = aggregator.calculateStatistics(data);

      expect(stats.totalTransactions).toBe(1);
      expect(stats.totalGasUsed).toBe(50000);
      expect(stats.averageGasCost).toBe(50000);
      expect(stats.patternsDetected).toBe(1);
      expect(stats.optimizationOpportunities).toBe(1);
      expect(stats.highFindings).toBe(1);
    });

    it('should handle empty statistics', () => {
      const stats = aggregator.calculateStatistics({
        simulations: [],
        traces: [],
        patterns: [],
        gasAnalysis: [],
        errors: [],
        riskFactors: []
      });

      expect(stats.totalTransactions).toBe(0);
      expect(stats.totalGasUsed).toBe(0);
      expect(stats.averageGasCost).toBe(0);
      expect(stats.errorRate).toBe(0);
    });
  });

  describe('assessRisk', () => {
    it('should calculate risk assessment from data', () => {
      const data: AnalysisData = {
        simulations: [],
        traces: [],
        patterns: [
          {
            type: 'reentrancy',
            description: 'Critical vulnerability',
            occurrences: 2,
            severity: 'critical',
            evidence: []
          }
        ],
        gasAnalysis: [],
        errors: [
          {
            error: 'revert',
            location: 'transfer',
            type: 'runtime',
            severity: 'high',
            description: 'Transaction reverted'
          }
        ],
        riskFactors: [
          {
            name: 'Reentrancy',
            description: 'Reentrancy vulnerability',
            impact: 10,
            likelihood: 8,
            severity: 'critical'
          }
        ]
      };

      const assessment = aggregator.assessRisk(data);

      expect(assessment).toBeDefined();
      expect(assessment.level).toBe('critical');
      expect(assessment.score).toBeGreaterThan(75);
      expect(assessment.factors).toHaveLength(1);
    });

    it('should return low risk for clean data', () => {
      const assessment = aggregator.assessRisk({
        simulations: [],
        traces: [],
        patterns: [],
        gasAnalysis: [],
        errors: [],
        riskFactors: []
      });

      expect(assessment.level).toBe('low');
      expect(assessment.score).toBeLessThan(25);
    });
  });

  describe('extractPatterns', () => {
    it('should extract patterns from simulation and trace data', () => {
      const simulations: EnrichedSimulationResult[] = [{
        id: 'sim-1',
        status: 'success',
        gasUsed: 500000, // High gas usage
        gasLimit: 600000,
        blockNumber: 12345,
        logs: [],
        contracts: [],
        assetChanges: [],
        balanceChanges: [],
        enrichment: {
          gasCost: {
            total: 500000,
            breakdown: {
              base: 21000,
              data: 29000,
              execution: 450000
            }
          },
          efficiency: {
            score: 20,
            rating: 'poor',
            unusedGas: 100000,
            unusedGasPercentage: 16.67
          },
          patterns: []
        },
        stateChanges: []
      }];

      const patterns = aggregator.extractPatterns(simulations, []);

      expect(patterns).toBeDefined();
      expect(patterns.length).toBeGreaterThan(0);
      expect(patterns.some(p => p.type === 'high-gas-usage')).toBe(true);
    });
  });

  describe('generateRecommendations', () => {
    it('should generate recommendations based on analysis', () => {
      const data: AnalysisData = {
        simulations: [],
        traces: [],
        patterns: [
          {
            type: 'reentrancy',
            description: 'Reentrancy vulnerability',
            occurrences: 1,
            severity: 'critical',
            evidence: []
          }
        ],
        gasAnalysis: [
          {
            location: 'storage',
            currentGas: 100000,
            optimizedGas: 50000,
            savings: 50000,
            savingsPercent: 50,
            description: 'Optimize storage'
          }
        ],
        errors: [],
        riskFactors: []
      };

      const recommendations = aggregator.generateRecommendations(data);

      expect(recommendations).toBeDefined();
      expect(recommendations.length).toBeGreaterThan(0);
      expect(recommendations.some(r => 
        r.toLowerCase().includes('reentrancy')
      )).toBe(true);
    });
  });
});