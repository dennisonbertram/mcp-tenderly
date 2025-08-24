/**
 * Forensic report generation module
 * Exports all reporting functionality
 */

export { ReportGenerator } from './generator';
export { DataAggregator } from './aggregator';
export { ReportTemplates } from './templates';
export { ReportExporters } from './exporters';

export type {
  ForensicReport,
  ForensicAnalysis,
  ReportSection,
  ReportTarget,
  AnalysisData,
  ReportStatistics,
  RiskAssessment,
  RiskFactor,
  DetectedPattern,
  GasOptimization,
  ErrorAnalysis,
  ChartData,
  SeverityLevel,
  ReportOptions,
  ReportTemplateConfig,
  ExportFormat,
  ExportOptions
} from './types';