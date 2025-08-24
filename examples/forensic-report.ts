/**
 * Example: Generating Forensic Reports
 * 
 * This example demonstrates how to use the forensic report generator
 * to create comprehensive blockchain analysis reports in multiple formats.
 */

import { ReportGenerator } from '../src/reporting';
import type { 
  ForensicAnalysis, 
  ReportOptions 
} from '../src/reporting';

async function generateForensicReport() {
  // Initialize the report generator
  const generator = new ReportGenerator();

  // Prepare forensic analysis data
  // In a real scenario, this would come from simulation and trace analysis
  const analysis: ForensicAnalysis = {
    target: {
      address: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb9',
      network: 'ethereum-mainnet',
      analysisType: 'wallet'
    },
    
    // Simulation results from transaction analysis
    simulationResults: [
      {
        id: 'sim-001',
        status: 'success',
        gasUsed: 250000,
        gasLimit: 300000,
        blockNumber: 18500000,
        logs: [
          {
            address: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48',
            topics: ['0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef'],
            data: '0x00000000000000000000000000000000000000000000000000000000000f4240'
          }
        ],
        contracts: ['0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48'],
        assetChanges: [
          {
            assetId: 'USDC',
            from: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb9',
            to: '0x123456789abcdef0123456789abcdef01234567',
            amount: '1000000',
            type: 'ERC20'
          }
        ],
        balanceChanges: [
          {
            address: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb9',
            before: '1000000000000000000',
            after: '999750000000000000'
          }
        ],
        enrichment: {
          gasCost: {
            total: 250000,
            breakdown: {
              base: 21000,
              data: 50000,
              execution: 179000
            }
          },
          efficiency: {
            score: 45,
            rating: 'poor',
            unusedGas: 50000,
            unusedGasPercentage: 16.67
          },
          patterns: ['high-gas-usage', 'unchecked-transfer']
        },
        stateChanges: []
      }
    ],
    
    // Trace analysis results
    traceAnalysis: [
      {
        traceAddress: [0],
        type: 'CALL',
        from: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb9',
        to: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48',
        value: '0',
        gas: 250000,
        gasUsed: 250000,
        input: '0xa9059cbb000000000000000000000000123456789abcdef0123456789abcdef0123456700000000000000000000000000000000000000000000000000000000000f4240',
        output: '0x0000000000000000000000000000000000000000000000000000000000000001',
        depth: 0,
        analysis: {
          functionName: 'transfer',
          functionSignature: '0xa9059cbb',
          parameters: [
            { 
              name: 'recipient', 
              value: '0x123456789abcdef0123456789abcdef01234567' 
            },
            { 
              name: 'amount', 
              value: '1000000' 
            }
          ],
          decodedOutput: true,
          isError: false,
          errorReason: null,
          gasEfficiency: 'poor',
          unusedGas: 50000,
          stateChanges: [
            {
              contract: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48',
              slot: '0x0000000000000000000000000000000000000000000000000000000000000001',
              oldValue: '0x00000000000000000000000000000000000000000000000000000000001e8480',
              newValue: '0x00000000000000000000000000000000000000000000000000000000000f4240'
            }
          ],
          events: [
            {
              name: 'Transfer',
              signature: '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef',
              parameters: {
                from: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb9',
                to: '0x123456789abcdef0123456789abcdef01234567',
                value: '1000000'
              }
            }
          ],
          internalCalls: [],
          securityFlags: ['unchecked-transfer'],
          optimizationHints: ['batch-transfers', 'use-multicall']
        }
      }
    ],
    
    // Risk assessment
    riskAssessment: {
      score: 65,
      level: 'high',
      factors: [
        {
          name: 'Unchecked Transfer',
          description: 'ERC20 transfer does not verify return value',
          impact: 8,
          likelihood: 7,
          severity: 'high',
          mitigations: [
            'Use OpenZeppelin SafeERC20 library',
            'Implement explicit return value checks',
            'Add require statements for transfer success'
          ]
        },
        {
          name: 'High Gas Usage',
          description: 'Transaction consumes excessive gas for simple transfer',
          impact: 5,
          likelihood: 9,
          severity: 'medium',
          mitigations: [
            'Optimize contract storage patterns',
            'Batch multiple transfers',
            'Use more efficient data structures'
          ]
        }
      ],
      summary: 'High risk identified due to unchecked token transfers and inefficient gas usage. Immediate action recommended to implement SafeERC20 and optimize gas consumption.'
    },
    
    // Detected patterns
    patterns: [
      {
        type: 'unchecked-transfer',
        description: 'ERC20 transfer without return value verification',
        occurrences: 1,
        severity: 'high',
        evidence: [
          {
            location: 'Transaction 0xa9059cbb at block 18500000',
            value: 'transfer(address,uint256) called without checking return'
          }
        ],
        recommendations: [
          'Replace transfer() with safeTransfer() from SafeERC20',
          'Add require(success) after transfer calls',
          'Implement comprehensive error handling'
        ]
      },
      {
        type: 'gas-inefficiency',
        description: 'Excessive gas consumption for standard operation',
        occurrences: 1,
        severity: 'medium',
        evidence: [
          {
            location: 'USDC transfer operation',
            value: '250,000 gas used (typical: 65,000)'
          }
        ],
        recommendations: [
          'Review and optimize storage access patterns',
          'Consider using proxy patterns for upgradability',
          'Implement gas-efficient token standards'
        ]
      }
    ],
    
    // Recommendations
    recommendations: [
      'CRITICAL: Implement SafeERC20 for all token operations to prevent silent failures',
      'HIGH: Add comprehensive input validation for all external functions',
      'MEDIUM: Optimize gas usage through batching and efficient storage patterns',
      'LOW: Add event logging for all state-changing operations',
      'Consider implementing a circuit breaker pattern for emergency stops',
      'Add reentrancy guards to all external functions',
      'Implement access control using OpenZeppelin AccessControl',
      'Consider upgradeability patterns for future improvements'
    ]
  };

  // Configure report options
  const options: ReportOptions = {
    includeRawData: true,
    analysisDepth: 'comprehensive',
    customSections: [
      {
        name: 'mevAnalysis',
        generator: (data) => ({
          title: 'MEV Analysis',
          content: `
## MEV Vulnerability Assessment

Analyzed ${data.simulations.length} transaction(s) for MEV opportunities:

- **Sandwich Attack Risk:** LOW - Single token transfer with slippage protection
- **Front-running Risk:** MEDIUM - Public mempool exposure without commit-reveal
- **Back-running Opportunities:** LOW - No significant arbitrage opportunities detected

### Recommendations:
1. Use private mempools (Flashbots) for sensitive transactions
2. Implement commit-reveal schemes for time-sensitive operations
3. Add slippage protection to all swap operations
          `,
          severity: 'medium'
        })
      },
      {
        name: 'compliance',
        generator: (data) => ({
          title: 'Compliance & Regulatory',
          content: `
## Compliance Assessment

### AML/KYC Considerations:
- Target address: Not flagged in known sanctions lists
- Transaction patterns: Normal user behavior detected
- Volume analysis: Within typical retail ranges

### Regulatory Compliance:
- All transfers comply with ERC20 standard
- No violations of smart contract best practices detected
- Audit trail properly maintained through event emissions

**Status:** COMPLIANT
          `
        })
      }
    ]
  };

  console.log('Generating forensic report...');
  
  // Generate the report
  const report = await generator.generateReport(analysis, options);
  
  console.log(`Report generated: ${report.id}`);
  console.log(`Risk Level: ${report.sections.securityAssessment.severity?.toUpperCase()}`);
  console.log(`Data Points Analyzed: ${report.metadata.dataPoints}`);
  console.log(`Generation Time: ${report.metadata.duration}ms\n`);

  // Export in different formats
  console.log('Exporting report in multiple formats...\n');

  // 1. Export as JSON
  const jsonReport = await generator.exportAsJSON(report);
  console.log('JSON Export (first 500 chars):');
  console.log(jsonReport.substring(0, 500) + '...\n');

  // 2. Export as Markdown
  const markdownReport = await generator.exportAsMarkdown(report);
  console.log('Markdown Export (first 1000 chars):');
  console.log(markdownReport.substring(0, 1000) + '...\n');

  // 3. Export as HTML
  const htmlReport = await generator.exportAsHTML(report);
  console.log('HTML Export (first 800 chars):');
  console.log(htmlReport.substring(0, 800) + '...\n');

  // 4. Export as CSV
  const csvReport = await generator.exportAsCSV(report);
  console.log('CSV Export (first 500 chars):');
  console.log(csvReport.substring(0, 500) + '...\n');

  // Save reports to files (in production)
  if (process.env.SAVE_REPORTS === 'true') {
    const fs = await import('fs/promises');
    const path = await import('path');
    
    const reportsDir = path.join(process.cwd(), 'reports');
    await fs.mkdir(reportsDir, { recursive: true });
    
    await fs.writeFile(
      path.join(reportsDir, `${report.id}.json`),
      jsonReport
    );
    await fs.writeFile(
      path.join(reportsDir, `${report.id}.md`),
      markdownReport
    );
    await fs.writeFile(
      path.join(reportsDir, `${report.id}.html`),
      htmlReport
    );
    await fs.writeFile(
      path.join(reportsDir, `${report.id}.csv`),
      csvReport
    );
    
    console.log(`Reports saved to ${reportsDir}/`);
  }

  return report;
}

// Run the example
if (require.main === module) {
  generateForensicReport()
    .then(() => {
      console.log('Forensic report generation complete!');
      process.exit(0);
    })
    .catch((error) => {
      console.error('Error generating report:', error);
      process.exit(1);
    });
}

export { generateForensicReport };