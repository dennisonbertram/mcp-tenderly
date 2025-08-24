/**
 * Core types and interfaces for forensic report generation
 */

import type { 
  EnrichedSimulationResult 
} from '../simulation/engine-types';
import type { 
  DetailedTraceAnalysis 
} from '../tracing/analyzer-types';

/**
 * Target of forensic analysis
 */
export interface ReportTarget {
  address: string;
  network: string;
  analysisType: 'wallet' | 'transaction' | 'pattern';
}

/**
 * Severity levels for findings
 */
export type SeverityLevel = 'low' | 'medium' | 'high' | 'critical';

/**
 * Chart data for visualization
 */
export interface ChartData {
  type: 'bar' | 'line' | 'pie' | 'scatter';
  title: string;
  data: {
    labels: string[];
    datasets: Array<{
      label: string;
      data: number[];
      backgroundColor?: string;
      borderColor?: string;
    }>;
  };
  options?: Record<string, unknown>;
}

/**
 * Individual report section
 */
export interface ReportSection {
  title: string;
  content: string;
  data?: unknown;
  charts?: ChartData[];
  severity?: SeverityLevel;
  subsections?: ReportSection[];
}

/**
 * Risk assessment details
 */
export interface RiskAssessment {
  score: number; // 0-100
  level: SeverityLevel;
  factors: RiskFactor[];
  summary: string;
}

/**
 * Individual risk factor
 */
export interface RiskFactor {
  name: string;
  description: string;
  impact: number; // 0-10
  likelihood: number; // 0-10
  severity: SeverityLevel;
  mitigations?: string[];
}

/**
 * Detected pattern in analysis
 */
export interface DetectedPattern {
  type: string;
  description: string;
  occurrences: number;
  severity: SeverityLevel;
  evidence: Array<{
    location: string;
    value: unknown;
  }>;
  recommendations?: string[];
}

/**
 * Gas optimization opportunity
 */
export interface GasOptimization {
  location: string;
  currentGas: number;
  optimizedGas: number;
  savings: number;
  savingsPercent: number;
  description: string;
  implementation?: string;
}

/**
 * Error analysis details
 */
export interface ErrorAnalysis {
  error: string;
  location: string;
  type: string;
  severity: SeverityLevel;
  description: string;
  stackTrace?: string[];
  possibleCauses?: string[];
  solutions?: string[];
}

/**
 * Complete analysis data
 */
export interface AnalysisData {
  simulations: EnrichedSimulationResult[];
  traces: DetailedTraceAnalysis[];
  patterns: DetectedPattern[];
  gasAnalysis: GasOptimization[];
  errors: ErrorAnalysis[];
  riskFactors: RiskFactor[];
}

/**
 * Complete forensic analysis input
 */
export interface ForensicAnalysis {
  target: ReportTarget;
  simulationResults: EnrichedSimulationResult[];
  traceAnalysis: DetailedTraceAnalysis[];
  riskAssessment: RiskAssessment;
  patterns: DetectedPattern[];
  recommendations: string[];
  timestamp?: string;
  metadata?: Record<string, unknown>;
}

/**
 * Complete forensic report
 */
export interface ForensicReport {
  id: string;
  timestamp: string;
  target: ReportTarget;
  sections: {
    executiveSummary: ReportSection;
    technicalAnalysis: ReportSection;
    securityAssessment: ReportSection;
    recommendations: ReportSection;
    customSections?: Record<string, ReportSection>;
  };
  metadata: {
    version: string;
    generatedBy: string;
    duration: number; // milliseconds
    analysisDepth?: 'basic' | 'standard' | 'comprehensive';
    dataPoints?: number;
  };
  rawData?: AnalysisData;
}

/**
 * Report generation options
 */
export interface ReportOptions {
  includeRawData?: boolean;
  analysisDepth?: 'basic' | 'standard' | 'comprehensive';
  customSections?: Array<{
    name: string;
    generator: (data: AnalysisData) => ReportSection;
  }>;
  templateOverrides?: Partial<ReportTemplateConfig>;
}

/**
 * Report template configuration
 */
export interface ReportTemplateConfig {
  title?: string;
  logo?: string;
  colors?: {
    primary: string;
    secondary: string;
    success: string;
    warning: string;
    danger: string;
  };
  fonts?: {
    heading: string;
    body: string;
    code: string;
  };
  includeCharts?: boolean;
  includeTableOfContents?: boolean;
  footerText?: string;
}

/**
 * Export format options
 */
export type ExportFormat = 'json' | 'markdown' | 'html' | 'csv';

/**
 * Export options for different formats
 */
export interface ExportOptions {
  format: ExportFormat;
  prettify?: boolean; // For JSON
  includeStyles?: boolean; // For HTML
  includeCharts?: boolean; // For HTML/Markdown
  csvDelimiter?: string; // For CSV
  filename?: string;
}

/**
 * Report statistics
 */
export interface ReportStatistics {
  totalTransactions: number;
  totalGasUsed: number;
  averageGasCost: number;
  errorRate: number;
  riskScore: number;
  patternsDetected: number;
  optimizationOpportunities: number;
  criticalFindings: number;
  highFindings: number;
  mediumFindings: number;
  lowFindings: number;
}