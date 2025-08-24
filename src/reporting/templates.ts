/**
 * Report template system for forensic report generation
 * Provides professional, consistent report formatting
 */

import type {
  ReportSection,
  AnalysisData,
  ReportStatistics,
  RiskAssessment,
  SeverityLevel,
  DetectedPattern,
  GasOptimization,
  ErrorAnalysis
} from './types';

export class ReportTemplates {
  /**
   * Create executive summary section
   */
  createExecutiveSummary(
    data: AnalysisData,
    stats: ReportStatistics,
    risk: RiskAssessment
  ): ReportSection {
    const severity = risk.level;
    
    let content = '## Forensic Analysis Report\n\n';
    content += `**Analysis Date:** ${new Date().toISOString()}\n`;
    content += `**Risk Level:** ${risk.level.toUpperCase()}\n`;
    content += `**Risk Score:** ${risk.score}/100\n\n`;

    content += '### Key Findings\n\n';
    
    // Add critical findings first
    if (stats.criticalFindings > 0) {
      content += `⚠️ **CRITICAL:** ${stats.criticalFindings} critical finding(s) requiring immediate attention\n\n`;
    }
    
    if (stats.highFindings > 0) {
      content += `🔴 **HIGH:** ${stats.highFindings} high-severity finding(s) detected\n\n`;
    }

    content += '### Summary Statistics\n\n';
    content += `- **Total Transactions Analyzed:** ${stats.totalTransactions}\n`;
    content += `- **Total Gas Used:** ${this.formatNumber(stats.totalGasUsed)} gas units\n`;
    content += `- **Average Gas Cost:** ${this.formatNumber(Math.round(stats.averageGasCost))} gas units\n`;
    content += `- **Error Rate:** ${stats.errorRate.toFixed(1)}%\n`;
    content += `- **Patterns Detected:** ${stats.patternsDetected}\n`;
    content += `- **Optimization Opportunities:** ${stats.optimizationOpportunities}\n\n`;

    content += '### Risk Assessment\n\n';
    content += risk.summary + '\n';

    return {
      title: 'Executive Summary',
      content,
      severity,
      data: { stats, risk }
    };
  }

  /**
   * Create technical analysis section
   */
  createTechnicalAnalysis(
    data: AnalysisData,
    stats: ReportStatistics
  ): ReportSection {
    const subsections: ReportSection[] = [];

    // Simulation Results subsection
    subsections.push(this.createSimulationSubsection(data));

    // Trace Analysis subsection
    subsections.push(this.createTraceSubsection(data));

    // Gas Optimization subsection
    subsections.push(this.createGasOptimizationSubsection(data));

    // Error Analysis subsection
    subsections.push(this.createErrorAnalysisSubsection(data));

    let content = '## Technical Analysis\n\n';
    content += 'Comprehensive technical analysis of blockchain transactions and smart contract interactions.\n\n';

    return {
      title: 'Technical Analysis',
      content,
      subsections,
      data: { stats }
    };
  }

  /**
   * Create security assessment section
   */
  createSecurityAssessment(
    data: AnalysisData,
    risk: RiskAssessment
  ): ReportSection {
    let content = '## Security Assessment\n\n';
    content += `**Risk Score:** ${risk.score}/100\n`;
    content += `**Risk Level:** ${risk.level.toUpperCase()}\n\n`;

    if (data.patterns.length > 0) {
      content += '### Detected Patterns\n\n';
      data.patterns.forEach(pattern => {
        content += `#### ${pattern.type}\n`;
        content += `- **Severity:** ${pattern.severity.toUpperCase()}\n`;
        content += `- **Description:** ${pattern.description}\n`;
        content += `- **Occurrences:** ${pattern.occurrences}\n\n`;
      });
    }

    if (risk.factors.length > 0) {
      content += '### Risk Factors\n\n';
      risk.factors.forEach(factor => {
        content += `#### ${factor.name}\n`;
        content += `- **Impact:** ${factor.impact}/10\n`;
        content += `- **Likelihood:** ${factor.likelihood}/10\n`;
        content += `- **Description:** ${factor.description}\n\n`;
      });
    }

    return {
      title: 'Security Assessment',
      content,
      severity: risk.level,
      data: { patterns: data.patterns, risk }
    };
  }

  /**
   * Create recommendations section
   */
  createRecommendations(
    recommendations: string[],
    risk: RiskAssessment
  ): ReportSection {
    let content = '## Recommendations\n\n';

    // Sort recommendations by priority (critical first)
    const sorted = [...recommendations].sort((a, b) => {
      const aCritical = a.toLowerCase().includes('critical');
      const bCritical = b.toLowerCase().includes('critical');
      if (aCritical && !bCritical) return -1;
      if (!aCritical && bCritical) return 1;
      return 0;
    });

    if (sorted.length === 0) {
      content += 'No specific recommendations at this time.\n';
    } else {
      content += '### Action Items\n\n';
      sorted.forEach((rec, index) => {
        content += `${index + 1}. ${rec}\n`;
      });
    }

    return {
      title: 'Recommendations',
      content,
      severity: risk.level === 'critical' ? 'critical' : undefined,
      data: { recommendations: sorted }
    };
  }

  /**
   * Create simulation results subsection
   */
  private createSimulationSubsection(data: AnalysisData): ReportSection {
    let content = '### Simulation Results\n\n';
    
    if (data.simulations.length === 0) {
      content += 'No simulations performed.\n';
    } else {
      content += `Analyzed ${data.simulations.length} simulation(s):\n\n`;
      
      const successful = data.simulations.filter(s => s.status === 'success').length;
      const failed = data.simulations.filter(s => s.status === 'failed').length;
      
      content += `- **Successful:** ${successful}\n`;
      content += `- **Failed:** ${failed}\n`;
      
      if (failed > 0) {
        content += `- **Failure Rate:** ${((failed / data.simulations.length) * 100).toFixed(1)}%\n`;
      }
    }

    return {
      title: 'Simulation Results',
      content
    };
  }

  /**
   * Create trace analysis subsection
   */
  private createTraceSubsection(data: AnalysisData): ReportSection {
    let content = '### Trace Analysis\n\n';
    
    if (data.traces.length === 0) {
      content += 'No trace analysis performed.\n';
    } else {
      content += `Analyzed ${data.traces.length} trace(s):\n\n`;
      
      const errors = data.traces.filter(t => t.analysis?.isError).length;
      const withFlags = data.traces.filter(t => 
        t.analysis?.securityFlags && t.analysis.securityFlags.length > 0
      ).length;
      
      if (errors > 0) {
        content += `- **Errors Detected:** ${errors}\n`;
      }
      if (withFlags > 0) {
        content += `- **Security Flags:** ${withFlags}\n`;
      }
    }

    return {
      title: 'Trace Analysis',
      content
    };
  }

  /**
   * Create gas optimization subsection
   */
  private createGasOptimizationSubsection(data: AnalysisData): ReportSection {
    let content = '### Gas Optimization\n\n';
    
    if (data.gasAnalysis.length === 0) {
      content += 'No gas optimization opportunities identified.\n';
    } else {
      content += `Identified ${data.gasAnalysis.length} optimization opportunity(ies):\n\n`;
      
      data.gasAnalysis.forEach(opt => {
        content += `- **${opt.location}:** Save ${this.formatNumber(opt.savings)} gas (${opt.savingsPercent}%)\n`;
        content += `  - ${opt.description}\n`;
      });
      
      const totalSavings = data.gasAnalysis.reduce((sum, opt) => sum + opt.savings, 0);
      content += `\n**Total Potential Savings:** ${this.formatNumber(totalSavings)} gas units\n`;
    }

    return {
      title: 'Gas Optimization',
      content
    };
  }

  /**
   * Create error analysis subsection
   */
  private createErrorAnalysisSubsection(data: AnalysisData): ReportSection {
    let content = '### Error Analysis\n\n';
    
    if (data.errors.length === 0) {
      content += 'No errors detected.\n';
    } else {
      content += `Found ${data.errors.length} error(s):\n\n`;
      
      data.errors.forEach(error => {
        content += `- **${error.error}** at ${error.location}\n`;
        content += `  - Severity: ${error.severity.toUpperCase()}\n`;
        content += `  - ${error.description}\n`;
      });
    }

    return {
      title: 'Error Analysis',
      content
    };
  }

  /**
   * Format number with thousands separator
   */
  formatNumber(num: number): string {
    return num.toLocaleString('en-US');
  }

  /**
   * Format percentage
   */
  formatPercentage(value: number): string {
    return `${(value * 100).toFixed(1)}%`;
  }

  /**
   * Generate table of contents
   */
  generateTableOfContents(sections: ReportSection[]): string {
    let toc = '# Table of Contents\n\n';
    
    sections.forEach((section, index) => {
      toc += `${index + 1}. [${section.title}](#${this.slugify(section.title)})\n`;
      
      if (section.subsections) {
        section.subsections.forEach((sub, subIndex) => {
          toc += `   ${index + 1}.${subIndex + 1}. [${sub.title}](#${this.slugify(sub.title)})\n`;
        });
      }
    });
    
    toc += '\n---\n\n';
    return toc;
  }

  /**
   * Convert title to URL slug
   */
  private slugify(text: string): string {
    return text
      .toLowerCase()
      .replace(/[^\w\s-]/g, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .trim();
  }
}