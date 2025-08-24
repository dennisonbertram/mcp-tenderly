/**
 * Integration tests for forensic report generation
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { ReportGenerator } from '../../src/reporting/generator';
import { DataAggregator } from '../../src/reporting/aggregator';
import type {
  ForensicAnalysis,
  ForensicReport,
  ReportOptions
} from '../../src/reporting/types';
import type { EnrichedSimulationResult } from '../../src/simulation/engine-types';
import type { DetailedTraceAnalysis } from '../../src/tracing/analyzer-types';

describe('Forensic Report Integration', () => {
  let generator: ReportGenerator;
  let complexAnalysis: ForensicAnalysis;

  beforeEach(() => {
    generator = new ReportGenerator();

    // Create a complex, realistic analysis
    complexAnalysis = {
      target: {
        address: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb9',
        network: 'ethereum-mainnet',
        analysisType: 'wallet'
      },
      simulationResults: [
        {
          id: 'sim-1',
          status: 'success',
          gasUsed: 250000,
          gasLimit: 300000,
          blockNumber: 18500000,
          logs: [
            {
              address: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48',
              topics: ['0xddf252ad...'],
              data: '0x000000...'
            }
          ],
          contracts: ['0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48'],
          assetChanges: [
            {
              assetId: 'USDC',
              from: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb9',
              to: '0x123456789abcdef',
              amount: '1000000',
              type: 'ERC20'
            }
          ],
          balanceChanges: [
            {
              address: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb9',
              before: '1000000000000000000',
              after: '999750000000000000'
            }
          ],
          enrichment: {
            gasCost: {
              total: 250000,
              breakdown: {
                base: 21000,
                data: 50000,
                execution: 179000
              }
            },
            efficiency: {
              score: 45,
              rating: 'poor',
              unusedGas: 50000,
              unusedGasPercentage: 16.67
            },
            patterns: ['high-gas-usage']
          },
          stateChanges: []
        },
        {
          id: 'sim-2',
          status: 'failed',
          gasUsed: 150000,
          gasLimit: 200000,
          blockNumber: 18500001,
          logs: [],
          contracts: [],
          assetChanges: [],
          balanceChanges: [],
          enrichment: {
            gasCost: {
              total: 150000,
              breakdown: {
                base: 21000,
                data: 29000,
                execution: 100000
              }
            },
            efficiency: {
              score: 0,
              rating: 'failed',
              unusedGas: 50000,
              unusedGasPercentage: 25
            },
            patterns: ['reverted-transaction']
          },
          stateChanges: []
        }
      ],
      traceAnalysis: [
        {
          traceAddress: [0],
          type: 'CALL',
          from: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb9',
          to: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48',
          value: '0',
          gas: 250000,
          gasUsed: 250000,
          input: '0xa9059cbb...',
          output: '0x0000000000000000000000000000000000000000000000000000000000000001',
          depth: 0,
          analysis: {
            functionName: 'transfer',
            functionSignature: '0xa9059cbb',
            parameters: [
              { name: 'recipient', value: '0x123456789abcdef' },
              { name: 'amount', value: '1000000' }
            ],
            decodedOutput: true,
            isError: false,
            errorReason: null,
            gasEfficiency: 'poor',
            unusedGas: 50000,
            stateChanges: [
              {
                contract: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48',
                slot: '0x1',
                oldValue: '0x1000000',
                newValue: '0x0'
              }
            ],
            events: [
              {
                name: 'Transfer',
                signature: '0xddf252ad...',
                parameters: {
                  from: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb9',
                  to: '0x123456789abcdef',
                  value: '1000000'
                }
              }
            ],
            internalCalls: [],
            securityFlags: ['unchecked-transfer'],
            optimizationHints: ['batch-transfers', 'use-multicall']
          }
        }
      ],
      riskAssessment: {
        score: 65,
        level: 'high',
        factors: [
          {
            name: 'Unchecked Transfer',
            description: 'Transfer does not verify return value',
            impact: 8,
            likelihood: 7,
            severity: 'high',
            mitigations: ['Use SafeERC20 library', 'Check transfer return value']
          },
          {
            name: 'High Gas Usage',
            description: 'Transaction uses excessive gas',
            impact: 5,
            likelihood: 9,
            severity: 'medium'
          }
        ],
        summary: 'High risk due to unchecked transfers and inefficient gas usage'
      },
      patterns: [
        {
          type: 'unchecked-transfer',
          description: 'ERC20 transfer without return value check',
          occurrences: 1,
          severity: 'high',
          evidence: [
            {
              location: 'Trace 0',
              value: 'transfer without verification'
            }
          ],
          recommendations: [
            'Implement SafeERC20 for all token transfers',
            'Add explicit return value checks'
          ]
        }
      ],
      recommendations: [
        'Implement comprehensive input validation',
        'Use OpenZeppelin SafeERC20 library',
        'Optimize gas usage through batching',
        'Add event logging for all critical operations'
      ]
    };
  });

  describe('End-to-End Report Generation', () => {
    it('should generate complete report for complex analysis', async () => {
      const report = await generator.generateReport(complexAnalysis);

      expect(report).toBeDefined();
      expect(report.id).toMatch(/^report-\d+-[a-z0-9]+$/);
      expect(report.sections.executiveSummary.severity).toBe('high');
      expect(report.metadata.dataPoints).toBeGreaterThan(5);
    });

    it('should include all analysis data in report', async () => {
      const options: ReportOptions = {
        includeRawData: true,
        analysisDepth: 'comprehensive'
      };

      const report = await generator.generateReport(complexAnalysis, options);

      expect(report.rawData).toBeDefined();
      expect(report.rawData?.simulations).toHaveLength(2);
      expect(report.rawData?.traces).toHaveLength(1);
      expect(report.rawData?.patterns.length).toBeGreaterThan(0);
    });

    it('should generate accurate statistics', async () => {
      const report = await generator.generateReport(complexAnalysis);
      const stats = report.sections.executiveSummary.data as any;

      expect(stats.stats.totalTransactions).toBe(2);
      expect(stats.stats.totalGasUsed).toBe(400000);
      expect(stats.stats.errorRate).toBe(50); // 1 failed out of 2
      expect(stats.stats.highFindings).toBeGreaterThan(0);
    });
  });

  describe('Export Formats', () => {
    let report: ForensicReport;

    beforeEach(async () => {
      report = await generator.generateReport(complexAnalysis);
    });

    it('should export valid JSON', async () => {
      const json = await generator.exportAsJSON(report);
      const parsed = JSON.parse(json);

      expect(parsed).toBeDefined();
      expect(parsed.target.address).toBe(complexAnalysis.target.address);
      expect(parsed.sections).toBeDefined();
    });

    it('should export comprehensive Markdown', async () => {
      const markdown = await generator.exportAsMarkdown(report);

      expect(markdown).toContain('# Forensic Analysis Report');
      expect(markdown).toContain('HIGH');
      expect(markdown).toContain('Unchecked Transfer');
      expect(markdown).toContain('400,000 gas');
      expect(markdown).toContain('50.0%'); // Error rate
    });

    it('should export styled HTML', async () => {
      const html = await generator.exportAsHTML(report);

      expect(html).toContain('<!DOCTYPE html>');
      expect(html).toContain('<style>');
      expect(html).toContain('severity-high');
      expect(html).toContain('Forensic Analysis Report');
      expect(html).not.toContain('<script>'); // No XSS
    });

    it('should export data as CSV', async () => {
      const csv = await generator.exportAsCSV(report);
      const rows = csv.split('\n');

      expect(rows.length).toBeGreaterThan(5);
      expect(rows[0]).toContain('Section,Title,Severity,Content');
      expect(csv).toContain('executiveSummary');
      expect(csv).toContain('high');
    });
  });

  describe('Performance and Scale', () => {
    it('should handle large dataset efficiently', async () => {
      // Create large dataset
      const largeAnalysis: ForensicAnalysis = {
        ...complexAnalysis,
        simulationResults: Array(500).fill(null).map((_, i) => ({
          ...complexAnalysis.simulationResults[0],
          id: `sim-${i}`
        })),
        traceAnalysis: Array(500).fill(null).map((_, i) => ({
          ...complexAnalysis.traceAnalysis[0],
          traceAddress: [i]
        }))
      };

      const startTime = Date.now();
      const report = await generator.generateReport(largeAnalysis);
      const duration = Date.now() - startTime;

      expect(report).toBeDefined();
      expect(duration).toBeLessThan(10000); // Should complete within 10 seconds
      expect(report.metadata.dataPoints).toBeGreaterThanOrEqual(1000); // 500 simulations + 500 traces + patterns
    });

    it('should generate multiple reports concurrently', async () => {
      const promises = Array(5).fill(null).map(() => 
        generator.generateReport(complexAnalysis)
      );

      const reports = await Promise.all(promises);

      expect(reports).toHaveLength(5);
      reports.forEach(report => {
        expect(report.id).toBeDefined();
        expect(report.sections.executiveSummary).toBeDefined();
      });

      // Each report should have unique ID
      const ids = reports.map(r => r.id);
      expect(new Set(ids).size).toBe(5);
    });
  });

  describe('Error Handling', () => {
    it('should handle empty simulation results gracefully', async () => {
      const emptyAnalysis: ForensicAnalysis = {
        ...complexAnalysis,
        simulationResults: [],
        traceAnalysis: []
      };

      const report = await generator.generateReport(emptyAnalysis);

      expect(report).toBeDefined();
      expect(report.sections.executiveSummary.content).toContain('0');
    });

    it('should handle missing patterns gracefully', async () => {
      const noPatternAnalysis: ForensicAnalysis = {
        ...complexAnalysis,
        patterns: [],
        riskAssessment: {
          ...complexAnalysis.riskAssessment,
          factors: []
        }
      };

      const report = await generator.generateReport(noPatternAnalysis);

      expect(report).toBeDefined();
      expect(report.sections.securityAssessment).toBeDefined();
    });

    it('should validate required fields', async () => {
      const invalidAnalysis = {
        target: null
      } as any;

      await expect(generator.generateReport(invalidAnalysis))
        .rejects.toThrow('Target information is required');
    });
  });

  describe('Custom Sections', () => {
    it('should support custom report sections', async () => {
      const options: ReportOptions = {
        customSections: [
          {
            name: 'mevAnalysis',
            generator: (data) => ({
              title: 'MEV Analysis',
              content: `Analyzed ${data.simulations.length} transactions for MEV opportunities`,
              severity: 'medium' as const
            })
          },
          {
            name: 'compliance',
            generator: (data) => ({
              title: 'Compliance Check',
              content: 'All transactions comply with regulatory requirements'
            })
          }
        ]
      };

      const report = await generator.generateReport(complexAnalysis, options);

      expect(report.sections.customSections).toBeDefined();
      expect(report.sections.customSections?.mevAnalysis).toBeDefined();
      expect(report.sections.customSections?.mevAnalysis.title).toBe('MEV Analysis');
      expect(report.sections.customSections?.compliance.title).toBe('Compliance Check');
    });
  });
});