/**
 * Tests for Simulation Result Formatter
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { SimulationFormatter } from '../../src/simulation/formatter';
import type { EnrichedSimulationResult, BatchSimulationResult } from '../../src/simulation/engine-types';

describe('SimulationFormatter', () => {
  let formatter: SimulationFormatter;

  beforeEach(() => {
    formatter = new SimulationFormatter();
  });

  describe('formatSummary', () => {
    it('should format a successful transaction summary', () => {
      const result: EnrichedSimulationResult = {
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
        logs: [],
        analysis: {
          gasEfficiency: 0.9,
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

      const summary = formatter.formatSummary(result);
      
      expect(summary).toContain('SUCCESS');
      expect(summary).toContain('21,000');
      expect(summary).toContain('0.00042 ETH');
      expect(summary).toContain('Risk Level: low');
    });

    it('should format a failed transaction summary', () => {
      const result: EnrichedSimulationResult = {
        transactionHash: '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
        network: 'mainnet',
        success: false,
        gasUsed: 50000n,
        gasPrice: 20000000000n,
        stateChanges: [],
        assetTransfers: [],
        logs: [],
        revertReason: 'Insufficient balance',
        analysis: {
          gasEfficiency: 0.5,
          riskLevel: 'high',
          recommendations: ['Transaction failed - review the revert reason: Insufficient balance'],
          costAnalysis: {
            totalCost: 1000000000000000n,
            gasCost: 1000000000000000n,
            valueCost: 0n,
            breakdown: {}
          }
        },
        patterns: []
      };

      const summary = formatter.formatSummary(result);
      
      expect(summary).toContain('FAILED');
      expect(summary).toContain('Insufficient balance');
      expect(summary).toContain('Risk Level: high');
    });

    it('should include pattern warnings', () => {
      const result: EnrichedSimulationResult = {
        transactionHash: '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
        network: 'mainnet',
        success: true,
        gasUsed: 150000n,
        gasPrice: 50000000000n,
        stateChanges: [],
        assetTransfers: [],
        logs: [],
        analysis: {
          gasEfficiency: 0.7,
          riskLevel: 'medium',
          recommendations: [],
          costAnalysis: {
            totalCost: 7500000000000000n,
            gasCost: 7500000000000000n,
            valueCost: 0n,
            breakdown: {}
          }
        },
        patterns: [
          {
            type: 'mev_opportunity',
            severity: 'high',
            description: 'MEV opportunity detected',
            confidence: 0.8
          },
          {
            type: 'unusual_gas_usage',
            severity: 'medium',
            description: 'High gas consumption',
            confidence: 0.9
          }
        ]
      };

      const summary = formatter.formatSummary(result);
      
      expect(summary).toContain('⚠️ WARNINGS');
      expect(summary).toContain('MEV opportunity detected');
      expect(summary).toContain('High gas consumption');
    });
  });

  describe('formatJSON', () => {
    it('should format result as structured JSON', () => {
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
          gasEfficiency: 0.9,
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

      const json = formatter.formatJSON(result);
      const parsed = JSON.parse(json);
      
      expect(parsed).toHaveProperty('transaction');
      expect(parsed).toHaveProperty('execution');
      expect(parsed).toHaveProperty('analysis');
      expect(parsed).toHaveProperty('costs');
      expect(parsed.transaction.hash).toBe(result.transactionHash);
      expect(parsed.execution.success).toBe(true);
      expect(parsed.costs.total).toBe('420000000000000');
    });

    it('should handle bigint serialization', () => {
      const result: EnrichedSimulationResult = {
        transactionHash: '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
        network: 'mainnet',
        success: true,
        gasUsed: 100000n,
        gasPrice: 50000000000n,
        stateChanges: [],
        assetTransfers: [{
          from: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb1',
          to: '0x5ACC84a3e955Bdd76467d3348077d003f00fFB97',
          value: 1000000000000000000n,
          asset: 'ETH',
          type: 'native'
        }],
        logs: [],
        analysis: {
          gasEfficiency: 0.8,
          riskLevel: 'low',
          recommendations: [],
          costAnalysis: {
            totalCost: 5000000000000000n,
            gasCost: 5000000000000000n,
            valueCost: 0n,
            breakdown: {
              base: 3500000000000000n,
              priority: 1500000000000000n
            }
          }
        },
        patterns: []
      };

      const json = formatter.formatJSON(result);
      const parsed = JSON.parse(json);
      
      expect(parsed.execution.gasUsed).toBe('100000');
      expect(parsed.costs.gas).toBe('5000000000000000');
      expect(parsed.transfers[0].value).toBe('1000000000000000000');
    });
  });

  describe('formatTable', () => {
    it('should format result as ASCII table', () => {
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
          gasEfficiency: 0.9,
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

      const table = formatter.formatTable(result);
      
      expect(table).toContain('│');
      expect(table).toContain('─');
      expect(table).toContain('Status');
      expect(table).toContain('SUCCESS');
      expect(table).toContain('Gas Used');
      expect(table).toContain('21,000');
    });

    it('should include transfers in table', () => {
      const result: EnrichedSimulationResult = {
        transactionHash: '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
        network: 'mainnet',
        success: true,
        gasUsed: 21000n,
        gasPrice: 20000000000n,
        stateChanges: [],
        assetTransfers: [
          {
            from: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb1',
            to: '0x5ACC84a3e955Bdd76467d3348077d003f00fFB97',
            value: 1000000000000000000n,
            asset: 'ETH',
            type: 'native'
          },
          {
            from: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb1',
            to: '0x1234567890123456789012345678901234567890',
            value: 500000000000000000n,
            asset: 'ETH',
            type: 'native'
          }
        ],
        logs: [],
        analysis: {
          gasEfficiency: 0.9,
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

      const table = formatter.formatTable(result);
      
      expect(table).toContain('Asset Transfers');
      expect(table).toContain('1.0');
      expect(table).toContain('0.5');
      expect(table).toContain('ETH');
    });
  });

  describe('formatBatchSummary', () => {
    it('should format batch simulation results', () => {
      const batchResult: BatchSimulationResult = {
        results: [
          {
            transactionHash: '0x1111111111111111111111111111111111111111111111111111111111111111',
            network: 'mainnet',
            success: true,
            gasUsed: 21000n,
            gasPrice: 20000000000n,
            stateChanges: [],
            assetTransfers: [],
            logs: [],
            analysis: {
              gasEfficiency: 0.9,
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
            transactionHash: '0x2222222222222222222222222222222222222222222222222222222222222222',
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
        ],
        summary: {
          totalGasUsed: 71000n,
          successRate: 0.5,
          averageGasPrice: 25000000000n,
          totalCost: 1920000000000000n
        },
        optimization: {
          potentialSavings: 100000000000000n,
          recommendations: ['Use multicall for batch operations']
        }
      };

      const summary = formatter.formatBatchSummary(batchResult);
      
      expect(summary).toContain('Batch Simulation Results');
      expect(summary).toContain('Total Transactions: 2');
      expect(summary).toContain('Success Rate: 50.0%');
      expect(summary).toContain('Total Gas Used: 71,000');
      expect(summary).toContain('Use multicall for batch operations');
    });

    it('should show individual transaction summaries', () => {
      const batchResult: BatchSimulationResult = {
        results: [
          {
            transactionHash: '0x1111111111111111111111111111111111111111111111111111111111111111',
            network: 'mainnet',
            success: true,
            gasUsed: 21000n,
            gasPrice: 20000000000n,
            stateChanges: [],
            assetTransfers: [],
            logs: [],
            analysis: {
              gasEfficiency: 0.9,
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
        ],
        summary: {
          totalGasUsed: 21000n,
          successRate: 1.0,
          averageGasPrice: 20000000000n,
          totalCost: 420000000000000n
        },
        optimization: {
          potentialSavings: 0n,
          recommendations: []
        }
      };

      const summary = formatter.formatBatchSummary(batchResult);
      
      expect(summary).toContain('Transaction #1');
      expect(summary).toContain('0x1111...1111');
      expect(summary).toContain('SUCCESS');
    });
  });

  describe('formatForensicReport', () => {
    it('should generate detailed forensic report', () => {
      const result: EnrichedSimulationResult = {
        transactionHash: '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
        network: 'mainnet',
        success: true,
        gasUsed: 150000n,
        gasPrice: 50000000000n,
        stateChanges: [
          {
            address: '0x7a250d5630B4cF539739dF2C5dAcb4c659F2488D',
            key: '0x01',
            oldValue: '0x1000',
            newValue: '0x2000'
          }
        ],
        assetTransfers: [
          {
            from: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb1',
            to: '0x5ACC84a3e955Bdd76467d3348077d003f00fFB97',
            value: 1000000000000000000n,
            asset: 'ETH',
            type: 'native'
          }
        ],
        logs: [
          {
            address: '0x7a250d5630B4cF539739dF2C5dAcb4c659F2488D',
            topics: ['0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef'],
            data: '0x',
            logIndex: 0,
            removed: false
          }
        ],
        analysis: {
          gasEfficiency: 0.7,
          riskLevel: 'medium',
          recommendations: ['Consider gas optimization'],
          costAnalysis: {
            totalCost: 7500000000000000n,
            gasCost: 7500000000000000n,
            valueCost: 0n,
            breakdown: {}
          }
        },
        patterns: [
          {
            type: 'mev_opportunity',
            severity: 'high',
            description: 'Potential MEV opportunity detected',
            confidence: 0.8
          }
        ],
        timestamp: new Date('2024-01-01T00:00:00Z')
      };

      const report = formatter.formatForensicReport(result);
      
      expect(report).toContain('FORENSIC ANALYSIS REPORT');
      expect(report).toContain('Transaction Hash: 0x1234...cdef');
      expect(report).toContain('State Changes (1)');
      expect(report).toContain('Event Logs (1)');
      expect(report).toContain('Risk Assessment');
      expect(report).toContain('Detected Patterns');
      expect(report).toContain('Recommendations');
    });

    it('should include failure analysis for reverted transactions', () => {
      const result: EnrichedSimulationResult = {
        transactionHash: '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
        network: 'mainnet',
        success: false,
        gasUsed: 50000n,
        gasPrice: 20000000000n,
        stateChanges: [],
        assetTransfers: [],
        logs: [],
        revertReason: 'Insufficient balance',
        analysis: {
          gasEfficiency: 0.5,
          riskLevel: 'high',
          recommendations: ['Transaction failed - review the revert reason: Insufficient balance'],
          costAnalysis: {
            totalCost: 1000000000000000n,
            gasCost: 1000000000000000n,
            valueCost: 0n,
            breakdown: {}
          }
        },
        patterns: [],
        timestamp: new Date('2024-01-01T00:00:00Z')
      };

      const report = formatter.formatForensicReport(result);
      
      expect(report).toContain('FAILURE ANALYSIS');
      expect(report).toContain('Revert Reason: Insufficient balance');
      expect(report).toContain('Gas Consumed Before Failure');
    });
  });

  describe('utility functions', () => {
    it('should format wei values correctly', () => {
      expect(formatter.formatWei(1000000000000000000n)).toBe('1.0 ETH');
      expect(formatter.formatWei(500000000000000000n)).toBe('0.5 ETH');
      expect(formatter.formatWei(1234567890123456789n)).toBe('1.234567890123456789 ETH');
      expect(formatter.formatWei(1000000000n)).toBe('0.000000001 ETH');
    });

    it('should format gas values with commas', () => {
      expect(formatter.formatGas(21000n)).toBe('21,000');
      expect(formatter.formatGas(1000000n)).toBe('1,000,000');
      expect(formatter.formatGas(123456789n)).toBe('123,456,789');
    });

    it('should truncate addresses', () => {
      expect(formatter.truncateAddress('0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb1'))
        .toBe('0x742d...bEb1');
      expect(formatter.truncateAddress('0x0000000000000000000000000000000000000000'))
        .toBe('0x0000...0000');
    });

    it('should format timestamps', () => {
      const date = new Date('2024-01-01T12:34:56Z');
      const formatted = formatter.formatTimestamp(date);
      expect(formatted).toContain('2024');
      expect(formatted).toContain('12:34:56');
    });
  });
});