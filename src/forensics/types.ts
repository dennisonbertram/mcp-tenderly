/**
 * Forensic Analysis Types
 * Interfaces and validation for blockchain forensic analysis and reporting
 */

import { z } from 'zod';

/**
 * Categories for forensic findings
 */
export type FindingCategory = 
  | 'security'
  | 'performance'
  | 'suspicious_activity'
  | 'compliance'
  | 'fraud'
  | 'money_laundering'
  | 'contract_vulnerability';

/**
 * Severity levels for findings
 */
export type SeverityLevel = 'low' | 'medium' | 'high' | 'critical';

/**
 * Risk levels for overall assessment
 */
export type RiskLevelType = 'low' | 'medium' | 'high' | 'critical';

/**
 * Represents a single forensic finding
 */
export interface Finding {
  /** Unique identifier for the finding */
  id: string;
  /** Category of the finding */
  category: FindingCategory;
  /** Severity level */
  severity: SeverityLevel;
  /** Title of the finding */
  title: string;
  /** Detailed description */
  description: string;
  /** Supporting evidence */
  evidence: Record<string, unknown>;
  /** Recommended action */
  recommendation: string;
  /** Confidence score (0-1) */
  confidence: number;
}

/**
 * Complete forensic analysis report
 */
export interface ForensicReport {
  /** Unique report identifier */
  id: string;
  /** Wallet address analyzed */
  walletAddress: string;
  /** Network of analysis */
  network: string;
  /** Type of analysis performed */
  analysisType: 'wallet' | 'transaction' | 'pattern';
  /** Transaction hash (for transaction analysis) */
  transactionHash?: string;
  /** Overall risk score (0-100) */
  riskScore: number;
  /** Risk level based on score */
  riskLevel: RiskLevelType;
  /** List of findings */
  findings: Finding[];
  /** Recommendations for action */
  recommendations: string[];
  /** Detected patterns (for pattern analysis) */
  patterns?: string[];
  /** Additional metadata */
  metadata?: Record<string, unknown>;
  /** Report generation timestamp */
  generatedAt: Date;
}

/**
 * Ethereum address validation regex
 */
const ethereumAddressRegex = /^0x[a-fA-F0-9]{40}$/;

/**
 * Transaction hash validation regex
 */
const transactionHashRegex = /^0x[a-fA-F0-9]{64}$/;

/**
 * Zod schema for Finding
 */
export const FindingSchema = z.object({
  id: z.string().min(1),
  category: z.enum([
    'security',
    'performance',
    'suspicious_activity',
    'compliance',
    'fraud',
    'money_laundering',
    'contract_vulnerability'
  ]),
  severity: z.enum(['low', 'medium', 'high', 'critical']),
  title: z.string().min(1),
  description: z.string().min(1),
  evidence: z.record(z.unknown()),
  recommendation: z.string(),
  confidence: z.number().min(0).max(1)
});

/**
 * Zod schema for ForensicReport
 */
export const ForensicReportSchema = z.object({
  id: z.string().min(1),
  walletAddress: z.string().regex(ethereumAddressRegex, 'Invalid Ethereum address'),
  network: z.string().min(1),
  analysisType: z.enum(['wallet', 'transaction', 'pattern']),
  transactionHash: z.string().regex(transactionHashRegex).optional(),
  riskScore: z.number().min(0).max(100),
  riskLevel: z.enum(['low', 'medium', 'high', 'critical']),
  findings: z.array(FindingSchema),
  recommendations: z.array(z.string()),
  patterns: z.array(z.string()).optional(),
  metadata: z.record(z.unknown()).optional(),
  generatedAt: z.union([z.date(), z.string()]).transform(val =>
    typeof val === 'string' ? new Date(val) : val
  )
});

/**
 * Risk level utility class
 */
export class RiskLevel {
  /**
   * Determines risk level from numeric score
   */
  static fromScore(score: number): RiskLevelType {
    if (score < 0 || score > 100) {
      throw new Error('Risk score must be between 0 and 100');
    }
    
    if (score <= 30) return 'low';
    if (score <= 60) return 'medium';
    if (score <= 80) return 'high';
    return 'critical';
  }
}

/**
 * Factory function to create a Finding with defaults
 */
export function createFinding(
  params: Pick<Finding, 'category' | 'severity' | 'title' | 'description'> & 
          Partial<Omit<Finding, 'category' | 'severity' | 'title' | 'description'>>
): Finding {
  const finding: Finding = {
    id: params.id || `finding-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
    category: params.category,
    severity: params.severity,
    title: params.title,
    description: params.description,
    evidence: params.evidence || {},
    recommendation: params.recommendation || '',
    confidence: params.confidence ?? 0.5
  };

  return FindingSchema.parse(finding);
}

/**
 * Factory function to create a ForensicReport with defaults
 */
export function createForensicReport(
  params: Pick<ForensicReport, 'walletAddress' | 'network' | 'analysisType' | 'riskScore'> & 
          Partial<Omit<ForensicReport, 'walletAddress' | 'network' | 'analysisType' | 'riskScore'>>
): ForensicReport {
  const report: any = {
    id: params.id || `report-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
    walletAddress: params.walletAddress,
    network: params.network,
    analysisType: params.analysisType,
    riskScore: params.riskScore,
    riskLevel: params.riskLevel || RiskLevel.fromScore(params.riskScore),
    findings: params.findings || [],
    recommendations: params.recommendations || [],
    generatedAt: params.generatedAt || new Date()
  };
  
  if (params.transactionHash !== undefined) {
    report.transactionHash = params.transactionHash;
  }
  if (params.patterns !== undefined) {
    report.patterns = params.patterns;
  }
  if (params.metadata !== undefined) {
    report.metadata = params.metadata;
  }

  return ForensicReportSchema.parse(report);
}

/**
 * Validates and returns a ForensicReport object
 */
export function validateForensicReport(data: unknown): ForensicReport {
  return ForensicReportSchema.parse(data);
}

/**
 * Type guard for ForensicReport
 */
export function isForensicReport(data: unknown): data is ForensicReport {
  const result = ForensicReportSchema.safeParse(data);
  return result.success;
}

/**
 * Type guard for Finding
 */
export function isFinding(data: unknown): data is Finding {
  const result = FindingSchema.safeParse(data);
  return result.success;
}