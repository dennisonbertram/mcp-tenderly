/**
 * Tests for Forensic Analysis Types
 * Testing forensics interfaces, validation, and factory functions
 */

import { describe, it, expect } from 'vitest';
import { z } from 'zod';
import {
  ForensicReport,
  Finding,
  ForensicReportSchema,
  FindingSchema,
  createForensicReport,
  createFinding,
  validateForensicReport,
  RiskLevel,
  FindingCategory
} from '../../src/forensics/types';

describe('Forensic Analysis Types', () => {
  describe('Finding Interface', () => {
    it('should accept valid finding', () => {
      const finding: Finding = {
        id: 'finding-001',
        category: 'security',
        severity: 'high',
        title: 'Potential reentrancy vulnerability',
        description: 'The contract appears vulnerable to reentrancy attacks',
        evidence: {
          transactionHash: '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
          contractAddress: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb0',
          lineNumbers: [42, 43, 44]
        },
        recommendation: 'Implement reentrancy guards',
        confidence: 0.95
      };

      expect(finding).toBeDefined();
      expect(finding.category).toBe('security');
      expect(finding.severity).toBe('high');
      expect(finding.confidence).toBe(0.95);
    });

    it('should validate finding with Zod', () => {
      const finding = {
        id: 'finding-001',
        category: 'security',
        severity: 'high',
        title: 'Vulnerability detected',
        description: 'Description of the issue',
        evidence: { data: 'test' },
        recommendation: 'Fix the issue',
        confidence: 0.8
      };

      const result = FindingSchema.safeParse(finding);
      expect(result.success).toBe(true);
    });

    it('should reject invalid severity level', () => {
      const invalidFinding = {
        id: 'finding-001',
        category: 'security',
        severity: 'extreme', // Invalid
        title: 'Test',
        description: 'Test',
        evidence: {},
        recommendation: 'Test',
        confidence: 0.5
      };

      const result = FindingSchema.safeParse(invalidFinding);
      expect(result.success).toBe(false);
    });

    it('should reject invalid confidence value', () => {
      const invalidFinding = {
        id: 'finding-001',
        category: 'security',
        severity: 'high',
        title: 'Test',
        description: 'Test',
        evidence: {},
        recommendation: 'Test',
        confidence: 1.5 // Invalid (> 1)
      };

      const result = FindingSchema.safeParse(invalidFinding);
      expect(result.success).toBe(false);
    });
  });

  describe('ForensicReport Interface', () => {
    it('should accept valid wallet analysis report', () => {
      const report: ForensicReport = {
        id: 'report-001',
        walletAddress: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb0',
        network: 'mainnet',
        analysisType: 'wallet',
        riskScore: 75,
        riskLevel: 'high',
        findings: [
          {
            id: 'finding-001',
            category: 'suspicious_activity',
            severity: 'high',
            title: 'High-risk interactions detected',
            description: 'Wallet has interacted with flagged contracts',
            evidence: { contracts: ['0x123...'] },
            recommendation: 'Review transaction history',
            confidence: 0.9
          }
        ],
        recommendations: [
          'Review all recent transactions',
          'Check for compromised keys'
        ],
        metadata: {
          transactionsAnalyzed: 100,
          timeRange: '30 days'
        },
        generatedAt: new Date('2024-01-01T00:00:00Z')
      };

      expect(report).toBeDefined();
      expect(report.analysisType).toBe('wallet');
      expect(report.riskScore).toBe(75);
      expect(report.riskLevel).toBe('high');
      expect(report.findings).toHaveLength(1);
    });

    it('should accept transaction analysis report', () => {
      const report: ForensicReport = {
        id: 'report-002',
        walletAddress: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb0',
        network: 'mainnet',
        analysisType: 'transaction',
        transactionHash: '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
        riskScore: 30,
        riskLevel: 'low',
        findings: [],
        recommendations: ['Transaction appears normal'],
        generatedAt: new Date()
      };

      expect(report.analysisType).toBe('transaction');
      expect(report.transactionHash).toBeDefined();
      expect(report.riskLevel).toBe('low');
    });

    it('should accept pattern analysis report', () => {
      const report: ForensicReport = {
        id: 'report-003',
        walletAddress: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb0',
        network: 'mainnet',
        analysisType: 'pattern',
        riskScore: 50,
        riskLevel: 'medium',
        findings: [],
        recommendations: [],
        patterns: [
          'Flash loan usage',
          'MEV bot activity'
        ],
        generatedAt: new Date()
      };

      expect(report.analysisType).toBe('pattern');
      expect(report.patterns).toBeDefined();
      expect(report.patterns).toHaveLength(2);
    });

    it('should validate forensic report with Zod', () => {
      const report = {
        id: 'report-001',
        walletAddress: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb0',
        network: 'mainnet',
        analysisType: 'wallet',
        riskScore: 65,
        riskLevel: 'medium',
        findings: [],
        recommendations: ['Review transactions'],
        generatedAt: '2024-01-01T00:00:00Z'
      };

      const result = ForensicReportSchema.safeParse(report);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.generatedAt).toBeInstanceOf(Date);
      }
    });

    it('should reject invalid risk score', () => {
      const invalidReport = {
        id: 'report-001',
        walletAddress: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb0',
        network: 'mainnet',
        analysisType: 'wallet',
        riskScore: 150, // Invalid (> 100)
        riskLevel: 'high',
        findings: [],
        recommendations: [],
        generatedAt: new Date()
      };

      const result = ForensicReportSchema.safeParse(invalidReport);
      expect(result.success).toBe(false);
    });

    it('should reject invalid analysis type', () => {
      const invalidReport = {
        id: 'report-001',
        walletAddress: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb0',
        network: 'mainnet',
        analysisType: 'invalid_type',
        riskScore: 50,
        riskLevel: 'medium',
        findings: [],
        recommendations: [],
        generatedAt: new Date()
      };

      const result = ForensicReportSchema.safeParse(invalidReport);
      expect(result.success).toBe(false);
    });
  });

  describe('Factory Functions', () => {
    describe('createFinding', () => {
      it('should create valid finding with defaults', () => {
        const finding = createFinding({
          category: 'security',
          severity: 'high',
          title: 'Security Issue',
          description: 'A security issue was found'
        });

        expect(finding.id).toBeDefined();
        expect(finding.id).toMatch(/^finding-/);
        expect(finding.category).toBe('security');
        expect(finding.evidence).toEqual({});
        expect(finding.recommendation).toBe('');
        expect(finding.confidence).toBe(0.5);
      });

      it('should allow overriding defaults', () => {
        const finding = createFinding({
          id: 'custom-id',
          category: 'performance',
          severity: 'low',
          title: 'Performance Issue',
          description: 'Minor performance issue',
          confidence: 0.95
        });

        expect(finding.id).toBe('custom-id');
        expect(finding.confidence).toBe(0.95);
      });
    });

    describe('createForensicReport', () => {
      it('should create wallet analysis report with defaults', () => {
        const report = createForensicReport({
          walletAddress: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb0',
          network: 'mainnet',
          analysisType: 'wallet',
          riskScore: 25
        });

        expect(report.id).toBeDefined();
        expect(report.id).toMatch(/^report-/);
        expect(report.riskLevel).toBe('low');
        expect(report.findings).toEqual([]);
        expect(report.recommendations).toEqual([]);
        expect(report.generatedAt).toBeInstanceOf(Date);
      });

      it('should automatically set risk level based on score', () => {
        const lowRisk = createForensicReport({
          walletAddress: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb0',
          network: 'mainnet',
          analysisType: 'wallet',
          riskScore: 20
        });
        expect(lowRisk.riskLevel).toBe('low');

        const mediumRisk = createForensicReport({
          walletAddress: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb0',
          network: 'mainnet',
          analysisType: 'wallet',
          riskScore: 50
        });
        expect(mediumRisk.riskLevel).toBe('medium');

        const highRisk = createForensicReport({
          walletAddress: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb0',
          network: 'mainnet',
          analysisType: 'wallet',
          riskScore: 75
        });
        expect(highRisk.riskLevel).toBe('high');

        const criticalRisk = createForensicReport({
          walletAddress: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb0',
          network: 'mainnet',
          analysisType: 'wallet',
          riskScore: 95
        });
        expect(criticalRisk.riskLevel).toBe('critical');
      });

      it('should create transaction analysis report', () => {
        const report = createForensicReport({
          walletAddress: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb0',
          network: 'mainnet',
          analysisType: 'transaction',
          transactionHash: '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
          riskScore: 10
        });

        expect(report.analysisType).toBe('transaction');
        expect(report.transactionHash).toBe('0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef');
      });
    });
  });

  describe('Validation Helper', () => {
    it('should validate and return valid report', () => {
      const input = {
        id: 'report-123',
        walletAddress: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb0',
        network: 'mainnet',
        analysisType: 'wallet',
        riskScore: 45,
        riskLevel: 'medium',
        findings: [],
        recommendations: [],
        generatedAt: new Date()
      };

      const report = validateForensicReport(input);
      expect(report.riskScore).toBe(45);
    });

    it('should throw ZodError for invalid report', () => {
      const invalidInput = {
        walletAddress: 'invalid-address',
        network: 'mainnet'
      };

      expect(() => {
        validateForensicReport(invalidInput);
      }).toThrow(z.ZodError);
    });
  });

  describe('Risk Level Calculation', () => {
    it('should correctly determine risk levels', () => {
      expect(RiskLevel.fromScore(10)).toBe('low');
      expect(RiskLevel.fromScore(30)).toBe('low');
      expect(RiskLevel.fromScore(40)).toBe('medium');
      expect(RiskLevel.fromScore(60)).toBe('medium');
      expect(RiskLevel.fromScore(70)).toBe('high');
      expect(RiskLevel.fromScore(80)).toBe('high');
      expect(RiskLevel.fromScore(90)).toBe('critical');
      expect(RiskLevel.fromScore(100)).toBe('critical');
    });
  });
});