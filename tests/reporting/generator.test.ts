/**
 * Tests for forensic report generator
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { ReportGenerator } from '../../src/reporting/generator';
import type {
  ForensicAnalysis,
  ForensicReport,
  ReportOptions
} from '../../src/reporting/types';

describe('ReportGenerator', () => {
  let generator: ReportGenerator;
  let mockAnalysis: ForensicAnalysis;

  beforeEach(() => {
    generator = new ReportGenerator();
    
    mockAnalysis = {
      target: {
        address: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb9',
        network: 'ethereum-mainnet',
        analysisType: 'wallet'
      },
      simulationResults: [{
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
      traceAnalysis: [],
      riskAssessment: {
        score: 25,
        level: 'medium',
        factors: [],
        summary: 'Medium risk detected'
      },
      patterns: [],
      recommendations: [
        'Optimize gas usage',
        'Review contract logic'
      ]
    };
  });

  describe('generateReport', () => {
    it('should generate complete forensic report', async () => {
      const report = await generator.generateReport(mockAnalysis);

      expect(report).toBeDefined();
      expect(report.id).toBeDefined();
      expect(report.timestamp).toBeDefined();
      expect(report.target).toEqual(mockAnalysis.target);
    });

    it('should include all required sections', async () => {
      const report = await generator.generateReport(mockAnalysis);

      expect(report.sections.executiveSummary).toBeDefined();
      expect(report.sections.technicalAnalysis).toBeDefined();
      expect(report.sections.securityAssessment).toBeDefined();
      expect(report.sections.recommendations).toBeDefined();
    });

    it('should include metadata', async () => {
      const report = await generator.generateReport(mockAnalysis);

      expect(report.metadata.version).toBeDefined();
      expect(report.metadata.generatedBy).toBe('MCP Tenderly Forensics');
      expect(report.metadata.duration).toBeGreaterThanOrEqual(0);
    });

    it('should respect report options', async () => {
      const options: ReportOptions = {
        includeRawData: true,
        analysisDepth: 'comprehensive'
      };

      const report = await generator.generateReport(mockAnalysis, options);

      expect(report.rawData).toBeDefined();
      expect(report.metadata.analysisDepth).toBe('comprehensive');
    });

    it('should handle custom sections', async () => {
      const options: ReportOptions = {
        customSections: [{
          name: 'customAnalysis',
          generator: (data) => ({
            title: 'Custom Analysis',
            content: `Found ${data.simulations.length} simulations`
          })
        }]
      };

      const report = await generator.generateReport(mockAnalysis, options);

      expect(report.sections.customSections).toBeDefined();
      expect(report.sections.customSections?.customAnalysis).toBeDefined();
      expect(report.sections.customSections?.customAnalysis.title).toBe('Custom Analysis');
    });
  });

  describe('generateExecutiveSummary', () => {
    it('should generate executive summary section', async () => {
      const data = generator['prepareAnalysisData'](mockAnalysis);
      const section = await generator.generateExecutiveSummary({
        ...data,
        riskAssessment: mockAnalysis.riskAssessment
      });

      expect(section.title).toBe('Executive Summary');
      expect(section.content).toContain('Forensic Analysis Report');
      expect(section.severity).toBe('medium');
    });
  });

  describe('generateTechnicalDetails', () => {
    it('should generate technical details section', async () => {
      const data = generator['prepareAnalysisData'](mockAnalysis);
      const section = await generator.generateTechnicalDetails(data);

      expect(section.title).toBe('Technical Analysis');
      expect(section.subsections).toBeDefined();
      expect(section.subsections).toHaveLength(4);
    });
  });

  describe('generateRecommendations', () => {
    it('should generate recommendations section', async () => {
      const data = generator['prepareAnalysisData'](mockAnalysis);
      const section = await generator.generateRecommendations({
        ...data,
        recommendations: mockAnalysis.recommendations
      });

      expect(section.title).toBe('Recommendations');
      expect(section.content).toContain('Optimize gas usage');
      expect(section.content).toContain('Review contract logic');
    });
  });

  describe('export methods', () => {
    let report: ForensicReport;

    beforeEach(async () => {
      report = await generator.generateReport(mockAnalysis);
    });

    it('should export as JSON', async () => {
      const json = await generator.exportAsJSON(report);
      const parsed = JSON.parse(json);

      expect(parsed.id).toBe(report.id);
      expect(parsed.sections).toBeDefined();
    });

    it('should export as Markdown', async () => {
      const markdown = await generator.exportAsMarkdown(report);

      expect(markdown).toContain('# Forensic Analysis Report');
      expect(markdown).toContain('## Executive Summary');
      expect(markdown).toContain('## Technical Analysis');
    });

    it('should export as HTML', async () => {
      const html = await generator.exportAsHTML(report);

      expect(html).toContain('<!DOCTYPE html>');
      expect(html).toContain('<h1>Forensic Analysis Report</h1>');
      expect(html).toContain('Executive Summary');
    });

    it('should export as CSV', async () => {
      const csv = await generator.exportAsCSV(report);

      expect(csv).toContain('Section,Title,Severity,Content');
      expect(csv).toContain('executiveSummary');
      expect(csv).toContain('Technical Analysis');
    });
  });

  describe('error handling', () => {
    it('should handle missing simulation results', async () => {
      mockAnalysis.simulationResults = [];
      
      const report = await generator.generateReport(mockAnalysis);
      
      expect(report).toBeDefined();
      expect(report.sections.executiveSummary).toBeDefined();
    });

    it('should handle missing risk assessment', async () => {
      mockAnalysis.riskAssessment = {
        score: 0,
        level: 'low',
        factors: [],
        summary: ''
      };
      
      const report = await generator.generateReport(mockAnalysis);
      
      expect(report).toBeDefined();
      expect(report.sections.securityAssessment).toBeDefined();
    });

    it('should handle errors gracefully', async () => {
      // Create analysis with invalid data
      const invalidAnalysis = {
        ...mockAnalysis,
        simulationResults: null as any
      };

      await expect(generator.generateReport(invalidAnalysis)).rejects.toThrow();
    });
  });

  describe('performance', () => {
    it('should generate report within 30 seconds', async () => {
      const startTime = Date.now();
      
      await generator.generateReport(mockAnalysis);
      
      const duration = Date.now() - startTime;
      expect(duration).toBeLessThan(30000);
    });

    it('should handle large datasets efficiently', async () => {
      // Create large dataset
      const largeAnalysis: ForensicAnalysis = {
        ...mockAnalysis,
        simulationResults: Array(100).fill(mockAnalysis.simulationResults[0]),
        traceAnalysis: Array(100).fill({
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
            functionName: 'test',
            functionSignature: '0x',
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
        })
      };

      const startTime = Date.now();
      const report = await generator.generateReport(largeAnalysis);
      const duration = Date.now() - startTime;

      expect(report).toBeDefined();
      expect(duration).toBeLessThan(5000); // Should still be fast
    });
  });
});