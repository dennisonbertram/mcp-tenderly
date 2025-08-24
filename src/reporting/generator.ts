/**
 * Main forensic report generator
 * Orchestrates report generation with multiple output formats
 */

import { DataAggregator } from './aggregator';
import { ReportTemplates } from './templates';
import { ReportExporters } from './exporters';
import type {
  ForensicAnalysis,
  ForensicReport,
  ReportSection,
  AnalysisData,
  ReportOptions,
  ReportStatistics,
  RiskAssessment
} from './types';

export class ReportGenerator {
  private aggregator: DataAggregator;
  private templates: ReportTemplates;
  private exporters: ReportExporters;

  constructor() {
    this.aggregator = new DataAggregator();
    this.templates = new ReportTemplates();
    this.exporters = new ReportExporters();
  }

  /**
   * Generate comprehensive forensic report
   */
  async generateReport(
    analysis: ForensicAnalysis,
    options?: ReportOptions
  ): Promise<ForensicReport> {
    const startTime = Date.now();

    // Validate input
    this.validateAnalysis(analysis);

    // Prepare and aggregate data
    const data = this.prepareAnalysisData(analysis);
    const aggregatedData = this.aggregator.aggregateData(data);
    
    // Calculate statistics and risk
    const statistics = this.aggregator.calculateStatistics(aggregatedData);
    const riskAssessment = analysis.riskAssessment || this.aggregator.assessRisk(aggregatedData);
    
    // Generate report sections
    const executiveSummary = await this.generateExecutiveSummary({
      ...aggregatedData,
      statistics,
      riskAssessment
    });
    
    const technicalAnalysis = await this.generateTechnicalDetails({
      ...aggregatedData,
      statistics
    });
    
    const securityAssessment = this.templates.createSecurityAssessment(
      aggregatedData,
      riskAssessment
    );
    
    const recommendations = await this.generateRecommendations({
      ...aggregatedData,
      recommendations: analysis.recommendations
    });

    // Handle custom sections
    const customSections: Record<string, ReportSection> = {};
    if (options?.customSections) {
      for (const custom of options.customSections) {
        customSections[custom.name] = custom.generator(aggregatedData);
      }
    }

    // Build the report
    const report: ForensicReport = {
      id: this.generateReportId(),
      timestamp: new Date().toISOString(),
      target: analysis.target,
      sections: {
        executiveSummary,
        technicalAnalysis,
        securityAssessment,
        recommendations,
        ...(Object.keys(customSections).length > 0 ? { customSections } : {})
      },
      metadata: {
        version: '1.0.0',
        generatedBy: 'MCP Tenderly Forensics',
        duration: Date.now() - startTime,
        analysisDepth: options?.analysisDepth || 'standard',
        dataPoints: this.countDataPoints(aggregatedData)
      }
    };

    // Include raw data if requested
    if (options?.includeRawData) {
      report.rawData = aggregatedData;
    }

    return report;
  }

  /**
   * Generate executive summary section
   */
  async generateExecutiveSummary(data: AnalysisData & {
    statistics?: ReportStatistics;
    riskAssessment?: RiskAssessment;
  }): Promise<ReportSection> {
    const stats = data.statistics || this.aggregator.calculateStatistics(data);
    const risk = data.riskAssessment || this.aggregator.assessRisk(data);
    
    return this.templates.createExecutiveSummary(data, stats, risk);
  }

  /**
   * Generate technical details section
   */
  async generateTechnicalDetails(data: AnalysisData & {
    statistics?: ReportStatistics;
  }): Promise<ReportSection> {
    const stats = data.statistics || this.aggregator.calculateStatistics(data);
    return this.templates.createTechnicalAnalysis(data, stats);
  }

  /**
   * Generate recommendations section
   */
  async generateRecommendations(data: AnalysisData & {
    recommendations?: string[];
  }): Promise<ReportSection> {
    const risk = this.aggregator.assessRisk(data);
    const autoRecommendations = this.aggregator.generateRecommendations(data);
    const allRecommendations = [
      ...(data.recommendations || []),
      ...autoRecommendations
    ];
    
    // Remove duplicates
    const uniqueRecommendations = [...new Set(allRecommendations)];
    
    return this.templates.createRecommendations(uniqueRecommendations, risk);
  }

  /**
   * Export report as JSON
   */
  async exportAsJSON(report: ForensicReport): Promise<string> {
    return this.exporters.exportAsJSON(report, { prettify: true });
  }

  /**
   * Export report as Markdown
   */
  async exportAsMarkdown(report: ForensicReport): Promise<string> {
    return this.exporters.exportAsMarkdown(report);
  }

  /**
   * Export report as HTML
   */
  async exportAsHTML(report: ForensicReport): Promise<string> {
    return this.exporters.exportAsHTML(report, { includeStyles: true });
  }

  /**
   * Export report as CSV
   */
  async exportAsCSV(report: ForensicReport): Promise<string> {
    return this.exporters.exportAsCSV(report);
  }

  /**
   * Prepare analysis data for processing
   */
  private prepareAnalysisData(analysis: ForensicAnalysis): AnalysisData {
    // Extract patterns from simulations and traces if not provided
    const extractedPatterns = this.aggregator.extractPatterns(
      analysis.simulationResults || [],
      analysis.traceAnalysis || []
    );

    // Combine with provided patterns
    const allPatterns = [
      ...(analysis.patterns || []),
      ...extractedPatterns
    ];

    // Remove duplicate patterns
    const uniquePatterns = this.deduplicatePatterns(allPatterns);

    return {
      simulations: analysis.simulationResults || [],
      traces: analysis.traceAnalysis || [],
      patterns: uniquePatterns,
      gasAnalysis: [], // Will be populated from simulations
      errors: [], // Will be populated from traces
      riskFactors: analysis.riskAssessment?.factors || []
    };
  }

  /**
   * Validate analysis input
   */
  private validateAnalysis(analysis: ForensicAnalysis): void {
    if (!analysis) {
      throw new Error('Analysis data is required');
    }

    if (!analysis.target) {
      throw new Error('Target information is required');
    }

    if (!analysis.target.address) {
      throw new Error('Target address is required');
    }

    if (!analysis.simulationResults) {
      throw new Error('Simulation results are required');
    }

    // Additional validation as needed
  }

  /**
   * Generate unique report ID
   */
  private generateReportId(): string {
    const timestamp = Date.now();
    const random = Math.random().toString(36).substring(2, 9);
    return `report-${timestamp}-${random}`;
  }

  /**
   * Count data points in analysis
   */
  private countDataPoints(data: AnalysisData): number {
    return (
      data.simulations.length +
      data.traces.length +
      data.patterns.length +
      data.gasAnalysis.length +
      data.errors.length +
      data.riskFactors.length
    );
  }

  /**
   * Deduplicate patterns based on type and description
   */
  private deduplicatePatterns(patterns: typeof AnalysisData.prototype.patterns): typeof patterns {
    const seen = new Set<string>();
    return patterns.filter(pattern => {
      const key = `${pattern.type}:${pattern.description}`;
      if (seen.has(key)) {
        return false;
      }
      seen.add(key);
      return true;
    });
  }
}