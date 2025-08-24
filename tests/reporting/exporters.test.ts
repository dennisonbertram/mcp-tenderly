/**
 * Tests for report export utilities
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { ReportExporters } from '../../src/reporting/exporters';
import type { ForensicReport } from '../../src/reporting/types';

describe('ReportExporters', () => {
  let exporters: ReportExporters;
  let mockReport: ForensicReport;

  beforeEach(() => {
    exporters = new ReportExporters();
    
    mockReport = {
      id: 'report-123',
      timestamp: '2024-01-15T12:00:00Z',
      target: {
        address: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb9',
        network: 'ethereum-mainnet',
        analysisType: 'wallet'
      },
      sections: {
        executiveSummary: {
          title: 'Executive Summary',
          content: 'High-level overview of findings',
          severity: 'medium'
        },
        technicalAnalysis: {
          title: 'Technical Analysis',
          content: 'Detailed technical findings',
          subsections: [
            { title: 'Gas Analysis', content: 'Gas usage details' },
            { title: 'Error Analysis', content: 'Error details' }
          ]
        },
        securityAssessment: {
          title: 'Security Assessment',
          content: 'Security findings',
          severity: 'high'
        },
        recommendations: {
          title: 'Recommendations',
          content: 'Suggested actions'
        }
      },
      metadata: {
        version: '1.0.0',
        generatedBy: 'MCP Tenderly Forensics',
        duration: 1500
      }
    };
  });

  describe('exportAsJSON', () => {
    it('should export report as JSON string', () => {
      const json = exporters.exportAsJSON(mockReport);
      const parsed = JSON.parse(json);

      expect(parsed.id).toBe('report-123');
      expect(parsed.target.address).toBe('0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb9');
      expect(parsed.sections.executiveSummary).toBeDefined();
    });

    it('should prettify JSON when option is set', () => {
      const json = exporters.exportAsJSON(mockReport, { prettify: true });
      
      expect(json).toContain('\n');
      expect(json).toContain('  '); // Indentation
    });

    it('should handle reports with raw data', () => {
      mockReport.rawData = {
        simulations: [],
        traces: [],
        patterns: [],
        gasAnalysis: [],
        errors: [],
        riskFactors: []
      };

      const json = exporters.exportAsJSON(mockReport);
      const parsed = JSON.parse(json);

      expect(parsed.rawData).toBeDefined();
    });
  });

  describe('exportAsMarkdown', () => {
    it('should export report as Markdown', () => {
      const markdown = exporters.exportAsMarkdown(mockReport);

      expect(markdown).toContain('# Forensic Analysis Report');
      expect(markdown).toContain('## Executive Summary');
      expect(markdown).toContain('## Technical Analysis');
      expect(markdown).toContain('## Security Assessment');
      expect(markdown).toContain('## Recommendations');
    });

    it('should include metadata section', () => {
      const markdown = exporters.exportAsMarkdown(mockReport);

      expect(markdown).toContain('Report ID:** report-123');
      expect(markdown).toContain('Generated:** 2024-01-15T12:00:00Z');
      expect(markdown).toContain('Target:** 0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb9');
    });

    it('should handle subsections', () => {
      const markdown = exporters.exportAsMarkdown(mockReport);

      expect(markdown).toContain('### Gas Analysis');
      expect(markdown).toContain('### Error Analysis');
    });

    it('should include severity badges', () => {
      const markdown = exporters.exportAsMarkdown(mockReport);

      expect(markdown).toContain('[MEDIUM]');
      expect(markdown).toContain('[HIGH]');
    });
  });

  describe('exportAsHTML', () => {
    it('should export report as HTML', () => {
      const html = exporters.exportAsHTML(mockReport);

      expect(html).toContain('<!DOCTYPE html>');
      expect(html).toContain('<html');
      expect(html).toContain('<head>');
      expect(html).toContain('<body>');
      expect(html).toContain('</html>');
    });

    it('should include report content', () => {
      const html = exporters.exportAsHTML(mockReport);

      expect(html).toContain('Forensic Analysis Report');
      expect(html).toContain('Executive Summary');
      expect(html).toContain('Technical Analysis');
      expect(html).toContain('Security Assessment');
      expect(html).toContain('Recommendations');
    });

    it('should include CSS styles when option is set', () => {
      const html = exporters.exportAsHTML(mockReport, { includeStyles: true });

      expect(html).toContain('<style>');
      expect(html).toContain('font-family');
      expect(html).toContain('color');
      expect(html).toContain('margin');
    });

    it('should add severity classes', () => {
      const html = exporters.exportAsHTML(mockReport);

      expect(html).toContain('severity-medium');
      expect(html).toContain('severity-high');
    });

    it('should properly escape HTML content', () => {
      mockReport.sections.executiveSummary.content = 'Test <script>alert("XSS")</script>';
      const html = exporters.exportAsHTML(mockReport);

      expect(html).not.toContain('<script>alert');
      expect(html).toContain('&lt;script&gt;');
    });
  });

  describe('exportAsCSV', () => {
    it('should export summary data as CSV', () => {
      const csv = exporters.exportAsCSV(mockReport);

      expect(csv).toContain('Section,Title,Severity,Content');
      expect(csv).toContain('executiveSummary');
      expect(csv).toContain('Executive Summary');
      expect(csv).toContain('medium');
    });

    it('should handle custom delimiter', () => {
      const csv = exporters.exportAsCSV(mockReport, { delimiter: ';' });

      expect(csv).toContain('Section;Title;Severity;Content');
      expect(csv.split(';').length).toBeGreaterThan(4);
    });

    it('should escape CSV values properly', () => {
      mockReport.sections.executiveSummary.content = 'Content with, comma and "quotes"';
      const csv = exporters.exportAsCSV(mockReport);

      expect(csv).toContain('"Content with, comma and ""quotes"""');
    });

    it('should include metadata rows', () => {
      const csv = exporters.exportAsCSV(mockReport);

      expect(csv).toContain('Metadata');
      expect(csv).toContain('report-123');
      expect(csv).toContain('2024-01-15T12:00:00Z');
    });

    it('should export raw data when available', () => {
      mockReport.rawData = {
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

      const csv = exporters.exportAsCSV(mockReport, { includeRawData: true });

      expect(csv).toContain('Raw Data');
      expect(csv).toContain('sim-1');
      expect(csv).toContain('50000');
    });
  });

  describe('sanitizeFilename', () => {
    it('should sanitize filename for filesystem', () => {
      const filename = exporters.sanitizeFilename('report:123/test<>file.json');
      
      expect(filename).toBe('report_123_test__file.json'); // Double underscore for <>
    });

    it('should handle spaces and special characters', () => {
      const filename = exporters.sanitizeFilename('My Report @ 2024.json');
      
      expect(filename).toBe('My_Report___2024.json');
    });
  });
});