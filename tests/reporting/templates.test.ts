/**
 * Tests for report templates
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { ReportTemplates } from '../../src/reporting/templates';
import type {
  ReportSection,
  AnalysisData,
  ReportStatistics,
  RiskAssessment
} from '../../src/reporting/types';

describe('ReportTemplates', () => {
  let templates: ReportTemplates;
  let mockData: AnalysisData;
  let mockStats: ReportStatistics;
  let mockRisk: RiskAssessment;

  beforeEach(() => {
    templates = new ReportTemplates();
    
    mockData = {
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
      patterns: [],
      gasAnalysis: [],
      errors: [],
      riskFactors: []
    };

    mockStats = {
      totalTransactions: 1,
      totalGasUsed: 50000,
      averageGasCost: 50000,
      errorRate: 0,
      riskScore: 25,
      patternsDetected: 0,
      optimizationOpportunities: 0,
      criticalFindings: 0,
      highFindings: 0,
      mediumFindings: 1,
      lowFindings: 0
    };

    mockRisk = {
      score: 25,
      level: 'medium',
      factors: [],
      summary: 'Medium risk detected'
    };
  });

  describe('createExecutiveSummary', () => {
    it('should create executive summary section', () => {
      const section = templates.createExecutiveSummary(
        mockData,
        mockStats,
        mockRisk
      );

      expect(section.title).toBe('Executive Summary');
      expect(section.content).toContain('Forensic Analysis Report');
      expect(section.severity).toBe('medium');
      expect(section.content).toContain('Total Transactions Analyzed:** 1');
      expect(section.content).toContain('50,000 gas');
    });

    it('should highlight critical findings', () => {
      mockStats.criticalFindings = 2;
      mockRisk.level = 'critical';

      const section = templates.createExecutiveSummary(
        mockData,
        mockStats,
        mockRisk
      );

      expect(section.severity).toBe('critical');
      expect(section.content).toContain('CRITICAL');
      expect(section.content).toContain('2 critical');
    });
  });

  describe('createTechnicalAnalysis', () => {
    it('should create technical analysis section', () => {
      const section = templates.createTechnicalAnalysis(mockData, mockStats);

      expect(section.title).toBe('Technical Analysis');
      expect(section.content).toBeDefined();
      expect(section.subsections).toBeDefined();
      expect(section.subsections).toHaveLength(4);
    });

    it('should include simulation results subsection', () => {
      const section = templates.createTechnicalAnalysis(mockData, mockStats);
      const simSection = section.subsections?.find(s => 
        s.title === 'Simulation Results'
      );

      expect(simSection).toBeDefined();
      expect(simSection?.content).toContain('1 simulation');
    });

    it('should include gas analysis subsection', () => {
      mockData.gasAnalysis = [{
        location: 'function1',
        currentGas: 100000,
        optimizedGas: 80000,
        savings: 20000,
        savingsPercent: 20,
        description: 'Optimize storage'
      }];

      const section = templates.createTechnicalAnalysis(mockData, mockStats);
      const gasSection = section.subsections?.find(s => 
        s.title === 'Gas Optimization'
      );

      expect(gasSection).toBeDefined();
      expect(gasSection?.content).toContain('20,000 gas');
      expect(gasSection?.content).toContain('20%');
    });
  });

  describe('createSecurityAssessment', () => {
    it('should create security assessment section', () => {
      const section = templates.createSecurityAssessment(
        mockData,
        mockRisk
      );

      expect(section.title).toBe('Security Assessment');
      expect(section.severity).toBe('medium');
      expect(section.content).toContain('Risk Score:** 25/100');
    });

    it('should list detected patterns', () => {
      mockData.patterns = [
        {
          type: 'reentrancy',
          description: 'Potential reentrancy',
          occurrences: 1,
          severity: 'high',
          evidence: []
        }
      ];

      const section = templates.createSecurityAssessment(
        mockData,
        mockRisk
      );

      expect(section.content).toContain('Detected Patterns');
      expect(section.content).toContain('reentrancy');
      expect(section.content).toContain('HIGH');
    });
  });

  describe('createRecommendations', () => {
    it('should create recommendations section', () => {
      const recommendations = [
        'Implement reentrancy guards',
        'Optimize gas usage',
        'Add input validation'
      ];

      const section = templates.createRecommendations(
        recommendations,
        mockRisk
      );

      expect(section.title).toBe('Recommendations');
      expect(section.content).toContain('Implement reentrancy guards');
      expect(section.content).toContain('Optimize gas usage');
      expect(section.content).toContain('Add input validation');
    });

    it('should prioritize critical recommendations', () => {
      mockRisk.level = 'critical';
      const recommendations = [
        'CRITICAL: Fix vulnerability immediately',
        'Regular recommendation'
      ];

      const section = templates.createRecommendations(
        recommendations,
        mockRisk
      );

      expect(section.severity).toBe('critical');
      expect(section.content.indexOf('CRITICAL')).toBeLessThan(
        section.content.indexOf('Regular')
      );
    });
  });

  describe('formatNumber', () => {
    it('should format numbers with thousands separator', () => {
      expect(templates.formatNumber(1000)).toBe('1,000');
      expect(templates.formatNumber(1000000)).toBe('1,000,000');
      expect(templates.formatNumber(50000.5)).toBe('50,000.5');
    });
  });

  describe('formatPercentage', () => {
    it('should format percentages correctly', () => {
      expect(templates.formatPercentage(0.5)).toBe('50.0%');
      expect(templates.formatPercentage(0.123)).toBe('12.3%');
      expect(templates.formatPercentage(1)).toBe('100.0%');
    });
  });

  describe('generateTableOfContents', () => {
    it('should generate table of contents', () => {
      const sections = [
        { title: 'Executive Summary', content: 'Content 1' },
        { title: 'Technical Analysis', content: 'Content 2' },
        { title: 'Security Assessment', content: 'Content 3' },
        { title: 'Recommendations', content: 'Content 4' }
      ];

      const toc = templates.generateTableOfContents(sections);

      expect(toc).toContain('Table of Contents');
      expect(toc).toContain('Executive Summary');
      expect(toc).toContain('Technical Analysis');
      expect(toc).toContain('Security Assessment');
      expect(toc).toContain('Recommendations');
    });
  });
});