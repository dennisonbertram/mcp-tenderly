/**
 * Tests for Simulation Engine Types
 */

import { describe, it, expect } from 'vitest';
import {
  SimulationRequest,
  SimulationRequestSchema,
  StateOverrides,
  StateOverridesSchema,
  EnrichedSimulationResult,
  EnrichedSimulationResultSchema,
  BatchSimulationResult,
  BatchSimulationResultSchema,
  SimulationAnalysis,
  SimulationAnalysisSchema,
  CostBreakdown,
  CostBreakdownSchema,
  DetectedPattern,
  DetectedPatternSchema,
  PatternType,
  createSimulationRequest,
  createStateOverrides,
  createEnrichedResult,
  createBatchResult,
  validateSimulationRequest,
  isSimulationRequest
} from '../../src/simulation/engine-types';

describe('SimulationRequest', () => {
  describe('validation', () => {
    it('should validate a minimal simulation request', () => {
      const request: SimulationRequest = {
        from: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb1',
        to: '0x5ACC84a3e955Bdd76467d3348077d003f00fFB97',
        network: 'mainnet'
      };

      const validated = SimulationRequestSchema.parse(request);
      expect(validated.from).toBe(request.from);
      expect(validated.to).toBe(request.to);
      expect(validated.network).toBe(request.network);
    });

    it('should validate a complete simulation request', () => {
      const request: SimulationRequest = {
        from: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb1',
        to: '0x5ACC84a3e955Bdd76467d3348077d003f00fFB97',
        data: '0x095ea7b3',
        value: 1000000000000000000n,
        gas: 21000n,
        gasPrice: 20000000000n,
        network: 'mainnet',
        blockNumber: 15000000
      };

      const validated = SimulationRequestSchema.parse(request);
      expect(validated.value).toBe(1000000000000000000n);
      expect(validated.gas).toBe(21000n);
      expect(validated.gasPrice).toBe(20000000000n);
    });

    it('should reject invalid ethereum addresses', () => {
      const request = {
        from: 'invalid-address',
        to: '0x5ACC84a3e955Bdd76467d3348077d003f00fFB97',
        network: 'mainnet'
      };

      expect(() => SimulationRequestSchema.parse(request)).toThrow();
    });

    it('should transform string values to bigint', () => {
      const request = {
        from: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb1',
        to: '0x5ACC84a3e955Bdd76467d3348077d003f00fFB97',
        value: '1000000000000000000',
        gas: '21000',
        gasPrice: '20000000000',
        network: 'mainnet'
      };

      const validated = SimulationRequestSchema.parse(request);
      expect(validated.value).toBe(1000000000000000000n);
      expect(validated.gas).toBe(21000n);
      expect(validated.gasPrice).toBe(20000000000n);
    });
  });

  describe('factory functions', () => {
    it('should create a simulation request with defaults', () => {
      const request = createSimulationRequest({
        from: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb1',
        to: '0x5ACC84a3e955Bdd76467d3348077d003f00fFB97',
        network: 'mainnet'
      });

      expect(request.from).toBeDefined();
      expect(request.to).toBeDefined();
      expect(request.network).toBe('mainnet');
    });

    it('should validate created requests', () => {
      const request = createSimulationRequest({
        from: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb1',
        to: '0x5ACC84a3e955Bdd76467d3348077d003f00fFB97',
        network: 'mainnet',
        value: 1000000000000000000n
      });

      expect(validateSimulationRequest(request)).toEqual(request);
    });
  });

  describe('type guards', () => {
    it('should identify valid simulation requests', () => {
      const request = {
        from: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb1',
        to: '0x5ACC84a3e955Bdd76467d3348077d003f00fFB97',
        network: 'mainnet'
      };

      expect(isSimulationRequest(request)).toBe(true);
    });

    it('should reject invalid simulation requests', () => {
      const request = {
        from: 'invalid',
        to: '0x5ACC84a3e955Bdd76467d3348077d003f00fFB97',
        network: 'mainnet'
      };

      expect(isSimulationRequest(request)).toBe(false);
    });
  });
});

describe('StateOverrides', () => {
  describe('validation', () => {
    it('should validate state overrides', () => {
      const overrides: StateOverrides = {
        '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb1': {
          balance: 1000000000000000000n,
          nonce: 10,
          code: '0x6080604052',
          state: {
            '0x0': '0x1'
          }
        }
      };

      const validated = StateOverridesSchema.parse(overrides);
      expect(validated['0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb1'].balance).toBe(1000000000000000000n);
    });

    it('should allow partial overrides', () => {
      const overrides: StateOverrides = {
        '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb1': {
          balance: 1000000000000000000n
        }
      };

      const validated = StateOverridesSchema.parse(overrides);
      expect(validated['0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb1'].balance).toBe(1000000000000000000n);
    });
  });

  describe('factory functions', () => {
    it('should create state overrides', () => {
      const overrides = createStateOverrides({
        '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb1': {
          balance: 1000000000000000000n,
          nonce: 10
        }
      });

      expect(overrides['0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb1'].balance).toBe(1000000000000000000n);
    });
  });
});

describe('SimulationAnalysis', () => {
  describe('validation', () => {
    it('should validate simulation analysis', () => {
      const analysis: SimulationAnalysis = {
        gasEfficiency: 0.85,
        riskLevel: 'medium',
        recommendations: ['Use multicall for batch operations'],
        costAnalysis: {
          totalCost: 1000000000000000n,
          gasCost: 900000000000000n,
          valueCost: 100000000000000n,
          breakdown: {
            base: 500000000000000n,
            priority: 400000000000000n
          }
        }
      };

      const validated = SimulationAnalysisSchema.parse(analysis);
      expect(validated.gasEfficiency).toBe(0.85);
      expect(validated.riskLevel).toBe('medium');
    });

    it('should enforce gas efficiency range', () => {
      const analysis = {
        gasEfficiency: 1.5, // Invalid: > 1
        riskLevel: 'medium',
        recommendations: [],
        costAnalysis: {
          totalCost: 1000000000000000n,
          gasCost: 900000000000000n,
          valueCost: 100000000000000n,
          breakdown: {}
        }
      };

      expect(() => SimulationAnalysisSchema.parse(analysis)).toThrow();
    });
  });
});

describe('DetectedPattern', () => {
  describe('validation', () => {
    it('should validate detected patterns', () => {
      const pattern: DetectedPattern = {
        type: 'mev_opportunity',
        severity: 'high',
        description: 'Potential MEV opportunity detected',
        details: {
          profit: '1000000000000000000',
          method: 'arbitrage'
        },
        confidence: 0.95
      };

      const validated = DetectedPatternSchema.parse(pattern);
      expect(validated.type).toBe('mev_opportunity');
      expect(validated.severity).toBe('high');
      expect(validated.confidence).toBe(0.95);
    });

    it('should validate all pattern types', () => {
      const patternTypes: PatternType[] = [
        'mev_opportunity',
        'sandwich_attack',
        'frontrun_risk',
        'unusual_gas_usage',
        'contract_vulnerability',
        'reentrancy_risk',
        'price_manipulation'
      ];

      patternTypes.forEach(type => {
        const pattern: DetectedPattern = {
          type,
          severity: 'medium',
          description: `Pattern of type ${type}`,
          confidence: 0.8
        };

        const validated = DetectedPatternSchema.parse(pattern);
        expect(validated.type).toBe(type);
      });
    });

    it('should enforce confidence range', () => {
      const pattern = {
        type: 'mev_opportunity',
        severity: 'high',
        description: 'Pattern',
        confidence: 1.5 // Invalid: > 1
      };

      expect(() => DetectedPatternSchema.parse(pattern)).toThrow();
    });
  });
});

describe('EnrichedSimulationResult', () => {
  describe('validation', () => {
    it('should validate enriched simulation result', () => {
      const result: EnrichedSimulationResult = {
        transactionHash: '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
        network: 'mainnet',
        success: true,
        gasUsed: 21000n,
        gasPrice: 20000000000n,
        stateChanges: [],
        assetTransfers: [],
        logs: [],
        analysis: {
          gasEfficiency: 0.85,
          riskLevel: 'low',
          recommendations: [],
          costAnalysis: {
            totalCost: 420000000000000n,
            gasCost: 420000000000000n,
            valueCost: 0n,
            breakdown: {}
          }
        },
        patterns: [],
        timestamp: new Date()
      };

      const validated = EnrichedSimulationResultSchema.parse(result);
      expect(validated.analysis.gasEfficiency).toBe(0.85);
      expect(validated.analysis.riskLevel).toBe('low');
    });

    it('should include related transactions when present', () => {
      const result: EnrichedSimulationResult = {
        transactionHash: '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
        network: 'mainnet',
        success: true,
        gasUsed: 21000n,
        gasPrice: 20000000000n,
        stateChanges: [],
        assetTransfers: [],
        logs: [],
        analysis: {
          gasEfficiency: 0.85,
          riskLevel: 'high',
          recommendations: ['Review related transactions'],
          costAnalysis: {
            totalCost: 420000000000000n,
            gasCost: 420000000000000n,
            valueCost: 0n,
            breakdown: {}
          }
        },
        patterns: [
          {
            type: 'mev_opportunity',
            severity: 'high',
            description: 'MEV detected',
            confidence: 0.9
          }
        ],
        relatedTransactions: [
          '0xabcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890'
        ],
        timestamp: new Date()
      };

      const validated = EnrichedSimulationResultSchema.parse(result);
      expect(validated.relatedTransactions).toHaveLength(1);
      expect(validated.patterns).toHaveLength(1);
    });
  });

  describe('factory functions', () => {
    it('should create enriched result from base simulation', () => {
      const baseSimulation = {
        transactionHash: '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
        network: 'mainnet',
        success: true,
        gasUsed: 21000n,
        gasPrice: 20000000000n,
        stateChanges: [],
        assetTransfers: [],
        logs: []
      };

      const analysis: SimulationAnalysis = {
        gasEfficiency: 0.9,
        riskLevel: 'low',
        recommendations: [],
        costAnalysis: {
          totalCost: 420000000000000n,
          gasCost: 420000000000000n,
          valueCost: 0n,
          breakdown: {}
        }
      };

      const result = createEnrichedResult(baseSimulation, analysis);
      expect(result.analysis).toEqual(analysis);
      expect(result.patterns).toEqual([]);
    });
  });
});

describe('BatchSimulationResult', () => {
  describe('validation', () => {
    it('should validate batch simulation result', () => {
      const batchResult: BatchSimulationResult = {
        results: [],
        summary: {
          totalGasUsed: 0n,
          successRate: 1.0,
          averageGasPrice: 0n,
          totalCost: 0n
        },
        optimization: {
          potentialSavings: 0n,
          recommendations: []
        }
      };

      const validated = BatchSimulationResultSchema.parse(batchResult);
      expect(validated.summary.successRate).toBe(1.0);
    });

    it('should validate batch with results', () => {
      const enrichedResult: EnrichedSimulationResult = {
        transactionHash: '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
        network: 'mainnet',
        success: true,
        gasUsed: 21000n,
        gasPrice: 20000000000n,
        stateChanges: [],
        assetTransfers: [],
        logs: [],
        analysis: {
          gasEfficiency: 0.85,
          riskLevel: 'low',
          recommendations: [],
          costAnalysis: {
            totalCost: 420000000000000n,
            gasCost: 420000000000000n,
            valueCost: 0n,
            breakdown: {}
          }
        },
        patterns: []
      };

      const batchResult: BatchSimulationResult = {
        results: [enrichedResult],
        summary: {
          totalGasUsed: 21000n,
          successRate: 1.0,
          averageGasPrice: 20000000000n,
          totalCost: 420000000000000n
        },
        optimization: {
          potentialSavings: 10000000000000n,
          recommendations: ['Use multicall for batch operations']
        }
      };

      const validated = BatchSimulationResultSchema.parse(batchResult);
      expect(validated.results).toHaveLength(1);
      expect(validated.optimization.potentialSavings).toBe(10000000000000n);
    });
  });

  describe('factory functions', () => {
    it('should create batch result from multiple simulations', () => {
      const results: EnrichedSimulationResult[] = [
        {
          transactionHash: '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
          network: 'mainnet',
          success: true,
          gasUsed: 21000n,
          gasPrice: 20000000000n,
          stateChanges: [],
          assetTransfers: [],
          logs: [],
          analysis: {
            gasEfficiency: 0.85,
            riskLevel: 'low',
            recommendations: [],
            costAnalysis: {
              totalCost: 420000000000000n,
              gasCost: 420000000000000n,
              valueCost: 0n,
              breakdown: {}
            }
          },
          patterns: []
        }
      ];

      const batchResult = createBatchResult(results);
      expect(batchResult.results).toEqual(results);
      expect(batchResult.summary.totalGasUsed).toBe(21000n);
      expect(batchResult.summary.successRate).toBe(1.0);
    });

    it('should calculate correct summary statistics', () => {
      const results: EnrichedSimulationResult[] = [
        {
          transactionHash: '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
          network: 'mainnet',
          success: true,
          gasUsed: 21000n,
          gasPrice: 20000000000n,
          stateChanges: [],
          assetTransfers: [],
          logs: [],
          analysis: {
            gasEfficiency: 0.85,
            riskLevel: 'low',
            recommendations: [],
            costAnalysis: {
              totalCost: 420000000000000n,
              gasCost: 420000000000000n,
              valueCost: 0n,
              breakdown: {}
            }
          },
          patterns: []
        },
        {
          transactionHash: '0xabcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890',
          network: 'mainnet',
          success: false,
          gasUsed: 50000n,
          gasPrice: 30000000000n,
          stateChanges: [],
          assetTransfers: [],
          logs: [],
          analysis: {
            gasEfficiency: 0.5,
            riskLevel: 'high',
            recommendations: [],
            costAnalysis: {
              totalCost: 1500000000000000n,
              gasCost: 1500000000000000n,
              valueCost: 0n,
              breakdown: {}
            }
          },
          patterns: []
        }
      ];

      const batchResult = createBatchResult(results);
      expect(batchResult.summary.totalGasUsed).toBe(71000n);
      expect(batchResult.summary.successRate).toBe(0.5);
      expect(batchResult.summary.averageGasPrice).toBe(25000000000n);
    });
  });
});