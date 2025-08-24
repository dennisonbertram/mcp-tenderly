/**
 * Tests for forensic report types and interfaces
 */

import { describe, it, expect } from 'vitest';
import type {
  ForensicReport,
  ReportSection,
  ForensicAnalysis,
  AnalysisData,
  ReportTarget,
  RiskAssessment,
  DetectedPattern,
  ChartData,
  ReportOptions,
  ExportFormat
} from '../../src/reporting/types';

describe('Forensic Report Types', () => {
  describe('ReportTarget', () => {
    it('should define valid report target structure', () => {
      const target: ReportTarget = {
        address: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb9',
        network: 'ethereum-mainnet',
        analysisType: 'wallet'
      };

      expect(target.address).toBeDefined();
      expect(target.network).toBeDefined();
      expect(['wallet', 'transaction', 'pattern']).toContain(target.analysisType);
    });
  });

  describe('ReportSection', () => {
    it('should define report section structure', () => {
      const section: ReportSection = {
        title: 'Executive Summary',
        content: 'High-level findings',
        data: { key: 'value' },
        charts: [],
        severity: 'high'
      };

      expect(section.title).toBeDefined();
      expect(section.content).toBeDefined();
      expect(['low', 'medium', 'high', 'critical']).toContain(section.severity!);
    });
  });

  describe('ForensicReport', () => {
    it('should define complete forensic report structure', () => {
      const report: ForensicReport = {
        id: 'report-123',
        timestamp: new Date().toISOString(),
        target: {
          address: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb9',
          network: 'ethereum-mainnet',
          analysisType: 'wallet'
        },
        sections: {
          executiveSummary: {
            title: 'Executive Summary',
            content: 'Overview',
            severity: 'medium'
          },
          technicalAnalysis: {
            title: 'Technical Analysis',
            content: 'Details'
          },
          securityAssessment: {
            title: 'Security Assessment',
            content: 'Risks',
            severity: 'high'
          },
          recommendations: {
            title: 'Recommendations',
            content: 'Actions'
          }
        },
        metadata: {
          version: '1.0.0',
          generatedBy: 'MCP Tenderly Forensics',
          duration: 1500
        }
      };

      expect(report.id).toBeDefined();
      expect(report.timestamp).toBeDefined();
      expect(report.target).toBeDefined();
      expect(report.sections.executiveSummary).toBeDefined();
      expect(report.sections.technicalAnalysis).toBeDefined();
      expect(report.sections.securityAssessment).toBeDefined();
      expect(report.sections.recommendations).toBeDefined();
      expect(report.metadata).toBeDefined();
    });
  });

  describe('ExportFormat', () => {
    it('should support all required export formats', () => {
      const formats: ExportFormat[] = ['json', 'markdown', 'html', 'csv'];
      
      formats.forEach(format => {
        expect(['json', 'markdown', 'html', 'csv']).toContain(format);
      });
    });
  });

  describe('ChartData', () => {
    it('should define chart data structure', () => {
      const chart: ChartData = {
        type: 'bar',
        title: 'Gas Usage Analysis',
        data: {
          labels: ['Call 1', 'Call 2'],
          datasets: [{
            label: 'Gas Used',
            data: [21000, 45000]
          }]
        }
      };

      expect(chart.type).toBeDefined();
      expect(chart.title).toBeDefined();
      expect(chart.data).toBeDefined();
    });
  });
});