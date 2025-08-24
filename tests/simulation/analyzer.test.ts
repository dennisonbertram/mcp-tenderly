/**
 * Tests for Simulation Analyzer
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { SimulationAnalyzer } from '../../src/simulation/analyzer';
import type { TransactionSimulation } from '../../src/simulation/types';
import type { SimulationRequest } from '../../src/simulation/engine-types';

describe('SimulationAnalyzer', () => {
  let analyzer: SimulationAnalyzer;

  beforeEach(() => {
    analyzer = new SimulationAnalyzer();
  });

  describe('analyzeGasEfficiency', () => {
    it('should calculate perfect gas efficiency', () => {
      const simulation: TransactionSimulation = {
        transactionHash: '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
        network: 'mainnet',
        success: true,
        gasUsed: 21000n,
        gasPrice: 20000000000n,
        stateChanges: [],
        assetTransfers: [],
        logs: []
      };

      const request: SimulationRequest = {
        from: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb1',
        to: '0x5ACC84a3e955Bdd76467d3348077d003f00fFB97',
        gas: 21000n,
        network: 'mainnet'
      };

      const efficiency = analyzer.analyzeGasEfficiency(simulation, request);
      expect(efficiency).toBe(1.0);
    });

    it('should calculate partial gas efficiency', () => {
      const simulation: TransactionSimulation = {
        transactionHash: '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
        network: 'mainnet',
        success: true,
        gasUsed: 42000n,
        gasPrice: 20000000000n,
        stateChanges: [],
        assetTransfers: [],
        logs: []
      };

      const request: SimulationRequest = {
        from: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb1',
        to: '0x5ACC84a3e955Bdd76467d3348077d003f00fFB97',
        gas: 50000n,
        network: 'mainnet'
      };

      const efficiency = analyzer.analyzeGasEfficiency(simulation, request);
      expect(efficiency).toBeCloseTo(0.84, 2);
    });

    it('should handle missing gas limit', () => {
      const simulation: TransactionSimulation = {
        transactionHash: '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
        network: 'mainnet',
        success: true,
        gasUsed: 21000n,
        gasPrice: 20000000000n,
        stateChanges: [],
        assetTransfers: [],
        logs: []
      };

      const request: SimulationRequest = {
        from: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb1',
        to: '0x5ACC84a3e955Bdd76467d3348077d003f00fFB97',
        network: 'mainnet'
      };

      const efficiency = analyzer.analyzeGasEfficiency(simulation, request);
      expect(efficiency).toBeGreaterThan(0);
      expect(efficiency).toBeLessThanOrEqual(1);
    });

    it('should compare to network average', () => {
      const simulation: TransactionSimulation = {
        transactionHash: '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
        network: 'mainnet',
        success: true,
        gasUsed: 100000n,
        gasPrice: 20000000000n,
        stateChanges: [],
        assetTransfers: [],
        logs: []
      };

      const comparison = analyzer.compareToNetworkAverage(simulation);
      expect(comparison).toHaveProperty('isAboveAverage');
      expect(comparison).toHaveProperty('percentDifference');
      expect(comparison).toHaveProperty('recommendation');
    });
  });

  describe('assessRisk', () => {
    it('should assess low risk for simple transfers', () => {
      const simulation: TransactionSimulation = {
        transactionHash: '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
        network: 'mainnet',
        success: true,
        gasUsed: 21000n,
        gasPrice: 20000000000n,
        stateChanges: [],
        assetTransfers: [{
          from: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb1',
          to: '0x5ACC84a3e955Bdd76467d3348077d003f00fFB97',
          value: 1000000000000000000n,
          asset: 'ETH',
          type: 'native'
        }],
        logs: []
      };

      const risk = analyzer.assessRisk(simulation);
      expect(risk.level).toBe('low');
      expect(risk.factors).toHaveLength(0);
    });

    it('should assess high risk for failed transactions', () => {
      const simulation: TransactionSimulation = {
        transactionHash: '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
        network: 'mainnet',
        success: false,
        gasUsed: 50000n,
        gasPrice: 20000000000n,
        stateChanges: [],
        assetTransfers: [],
        logs: [],
        revertReason: 'Insufficient balance'
      };

      const risk = analyzer.assessRisk(simulation);
      expect(risk.level).toBe('high');
      expect(risk.factors).toContain('Transaction failed');
    });

    it('should assess medium risk for high gas consumption', () => {
      const simulation: TransactionSimulation = {
        transactionHash: '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
        network: 'mainnet',
        success: true,
        gasUsed: 500000n,
        gasPrice: 20000000000n,
        stateChanges: [],
        assetTransfers: [],
        logs: []
      };

      const risk = analyzer.assessRisk(simulation);
      expect(risk.level).toMatch(/^(medium|high)$/);
      expect(risk.factors).toContain('High gas consumption');
    });

    it('should detect multiple asset transfers risk', () => {
      const simulation: TransactionSimulation = {
        transactionHash: '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
        network: 'mainnet',
        success: true,
        gasUsed: 100000n,
        gasPrice: 20000000000n,
        stateChanges: [],
        assetTransfers: Array(15).fill(null).map((_, i) => ({
          from: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb1',
          to: `0x${i.toString().padStart(40, '0')}`,
          value: 1000000000000000n,
          asset: 'ETH',
          type: 'native' as const
        })),
        logs: []
      };

      const risk = analyzer.assessRisk(simulation);
      expect(risk.factors).toContain('Multiple asset transfers');
    });
  });

  describe('detectMEV', () => {
    it('should detect potential arbitrage', () => {
      const simulation: TransactionSimulation = {
        transactionHash: '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
        network: 'mainnet',
        success: true,
        gasUsed: 150000n,
        gasPrice: 50000000000n,
        stateChanges: [],
        assetTransfers: [
          {
            from: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb1',
            to: '0x7a250d5630B4cF539739dF2C5dAcb4c659F2488D',
            value: 1000000000000000000n,
            asset: 'USDC',
            type: 'erc20',
            tokenAddress: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48'
          },
          {
            from: '0x7a250d5630B4cF539739dF2C5dAcb4c659F2488D',
            to: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb1',
            value: 1100000000000000000n,
            asset: 'DAI',
            type: 'erc20',
            tokenAddress: '0x6B175474E89094C44Da98b954EedeAC495271d0F'
          }
        ],
        logs: []
      };

      const request: SimulationRequest = {
        from: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb1',
        to: '0x7a250d5630B4cF539739dF2C5dAcb4c659F2488D',
        data: '0x38ed1739', // Uniswap swap
        network: 'mainnet'
      };

      const mevAnalysis = analyzer.detectMEV(simulation, request);
      expect(mevAnalysis.hasMEVOpportunity).toBe(true);
      expect(mevAnalysis.type).toBe('arbitrage');
      expect(mevAnalysis.confidence).toBeGreaterThan(0.5);
    });

    it('should detect potential sandwich attack', () => {
      const simulation: TransactionSimulation = {
        transactionHash: '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
        network: 'mainnet',
        success: true,
        gasUsed: 200000n,
        gasPrice: 100000000000n,
        stateChanges: Array(10).fill(null).map((_, i) => ({
          address: '0x7a250d5630B4cF539739dF2C5dAcb4c659F2488D',
          key: `0x${i.toString().padStart(64, '0')}`,
          oldValue: '0x1000',
          newValue: '0x2000'
        })),
        assetTransfers: Array(5).fill(null).map(() => ({
          from: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb1',
          to: '0x7a250d5630B4cF539739dF2C5dAcb4c659F2488D',
          value: 1000000000000000000n,
          asset: 'ETH',
          type: 'native' as const
        })),
        logs: Array(10).fill(null).map((_, i) => ({
          address: '0x7a250d5630B4cF539739dF2C5dAcb4c659F2488D',
          topics: [`0x${i.toString().padStart(64, '0')}`],
          data: '0x',
          logIndex: i,
          removed: false
        }))
      };

      const request: SimulationRequest = {
        from: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb1',
        to: '0x7a250d5630B4cF539739dF2C5dAcb4c659F2488D',
        data: '0x7ff36ab5', // Uniswap swapExactETHForTokens
        network: 'mainnet'
      };

      const mevAnalysis = analyzer.detectMEV(simulation, request);
      expect(mevAnalysis.hasMEVOpportunity).toBe(true);
      expect(mevAnalysis.type).toContain('sandwich');
    });

    it('should not detect MEV in simple transfers', () => {
      const simulation: TransactionSimulation = {
        transactionHash: '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
        network: 'mainnet',
        success: true,
        gasUsed: 21000n,
        gasPrice: 20000000000n,
        stateChanges: [],
        assetTransfers: [{
          from: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb1',
          to: '0x5ACC84a3e955Bdd76467d3348077d003f00fFB97',
          value: 1000000000000000000n,
          asset: 'ETH',
          type: 'native'
        }],
        logs: []
      };

      const request: SimulationRequest = {
        from: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb1',
        to: '0x5ACC84a3e955Bdd76467d3348077d003f00fFB97',
        network: 'mainnet'
      };

      const mevAnalysis = analyzer.detectMEV(simulation, request);
      expect(mevAnalysis.hasMEVOpportunity).toBe(false);
    });
  });

  describe('calculateCostBreakdown', () => {
    it('should calculate complete cost breakdown', () => {
      const simulation: TransactionSimulation = {
        transactionHash: '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
        network: 'mainnet',
        success: true,
        gasUsed: 100000n,
        gasPrice: 50000000000n,
        stateChanges: [],
        assetTransfers: [],
        logs: []
      };

      const request: SimulationRequest = {
        from: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb1',
        to: '0x5ACC84a3e955Bdd76467d3348077d003f00fFB97',
        value: 1000000000000000000n,
        network: 'mainnet'
      };

      const costs = analyzer.calculateCostBreakdown(simulation, request);
      
      expect(costs.gasCost).toBe(5000000000000000n); // 100000 * 50 gwei
      expect(costs.valueCost).toBe(1000000000000000000n);
      expect(costs.totalCost).toBe(1005000000000000000n);
      expect(costs.breakdown).toHaveProperty('baseFee');
      expect(costs.breakdown).toHaveProperty('priorityFee');
    });

    it('should handle EIP-1559 transactions', () => {
      const simulation: TransactionSimulation = {
        transactionHash: '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
        network: 'mainnet',
        success: true,
        gasUsed: 50000n,
        gasPrice: 30000000000n, // Effective gas price
        stateChanges: [],
        assetTransfers: [],
        logs: []
      };

      const request: SimulationRequest = {
        from: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb1',
        to: '0x5ACC84a3e955Bdd76467d3348077d003f00fFB97',
        network: 'mainnet'
      };

      const costs = analyzer.calculateCostBreakdown(simulation, request);
      
      expect(costs.gasCost).toBe(1500000000000000n); // 50000 * 30 gwei
      expect(costs.valueCost).toBe(0n);
      expect(costs.totalCost).toBe(1500000000000000n);
    });
  });

  describe('generateRecommendations', () => {
    it('should recommend gas optimization for high consumption', () => {
      const simulation: TransactionSimulation = {
        transactionHash: '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
        network: 'mainnet',
        success: true,
        gasUsed: 1000000n,
        gasPrice: 50000000000n,
        stateChanges: [],
        assetTransfers: [],
        logs: []
      };

      const recommendations = analyzer.generateRecommendations(simulation);
      
      expect(recommendations).toContain('Consider optimizing contract code to reduce gas consumption');
      expect(recommendations.length).toBeGreaterThan(0);
    });

    it('should recommend batch operations for multiple transfers', () => {
      const simulation: TransactionSimulation = {
        transactionHash: '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
        network: 'mainnet',
        success: true,
        gasUsed: 200000n,
        gasPrice: 30000000000n,
        stateChanges: [],
        assetTransfers: Array(10).fill(null).map((_, i) => ({
          from: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb1',
          to: `0x${i.toString().padStart(40, '0')}`,
          value: 1000000000000000n,
          asset: 'ETH',
          type: 'native' as const
        })),
        logs: []
      };

      const recommendations = analyzer.generateRecommendations(simulation);
      
      expect(recommendations.some(r => r.includes('batch') || r.includes('multicall'))).toBe(true);
    });

    it('should warn about failed transactions', () => {
      const simulation: TransactionSimulation = {
        transactionHash: '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
        network: 'mainnet',
        success: false,
        gasUsed: 50000n,
        gasPrice: 20000000000n,
        stateChanges: [],
        assetTransfers: [],
        logs: [],
        revertReason: 'Insufficient funds'
      };

      const recommendations = analyzer.generateRecommendations(simulation);
      
      expect(recommendations).toContain('Transaction failed - review the revert reason: Insufficient funds');
    });
  });
});