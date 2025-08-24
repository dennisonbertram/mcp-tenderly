/**
 * MCP Prompts implementation
 */

import { MCPServer } from './server.js';
import { MCPPrompt } from './types.js';

export function registerPrompts(server: MCPServer): void {
  // Forensic investigation prompt
  server.registerPrompt({
    name: 'forensic_investigation',
    title: 'Blockchain Forensic Investigation',
    description: 'Investigate wallet activity and transaction patterns',
    arguments: [
      {
        name: 'address',
        description: 'Wallet address to investigate',
        required: true,
      },
      {
        name: 'network',
        description: 'Blockchain network (e.g., mainnet, polygon)',
        required: true,
      },
      {
        name: 'timeframe',
        description: 'Time period for analysis (e.g., 7d, 30d, 1y)',
        required: false,
        default: '30d',
      },
    ],
    template: `Investigate the wallet {address} on {network} network for the past {timeframe}.
    
Analyze:
1. Transaction patterns and frequency
2. Interaction with known contracts
3. Fund flow and sources
4. Risk indicators
5. Suspicious activities

Provide a comprehensive forensic report with findings and recommendations.`,
  });

  // Debug failed transaction prompt
  server.registerPrompt({
    name: 'debug_failed_transaction',
    title: 'Debug Failed Transaction',
    description: 'Debug why a transaction failed or reverted',
    arguments: [
      {
        name: 'hash',
        description: 'Transaction hash',
        required: true,
      },
      {
        name: 'network',
        description: 'Network name',
        required: true,
      },
    ],
    template: `Debug the failed transaction {hash} on {network}.

Analyze:
1. The exact reason for failure
2. The call trace and execution path
3. State changes that occurred before failure
4. Gas consumption patterns
5. Contract interactions

Provide actionable recommendations to fix the issue.`,
  });

  // Security audit prompt
  server.registerPrompt({
    name: 'security_audit',
    title: 'Smart Contract Security Audit',
    description: 'Perform security analysis on smart contract interactions',
    arguments: [
      {
        name: 'address',
        description: 'Smart contract address',
        required: true,
      },
      {
        name: 'network',
        description: 'Blockchain network',
        required: true,
      },
      {
        name: 'scope',
        description: 'Audit scope (basic, comprehensive, critical)',
        required: false,
        default: 'comprehensive',
      },
    ],
    template: `Perform a {scope} security audit on the smart contract at {address} on {network}.

Examine:
1. Common vulnerability patterns
2. Access control issues
3. Reentrancy risks
4. Integer overflow/underflow
5. Front-running vulnerabilities
6. Gas optimization opportunities

Provide a detailed security report with severity ratings and remediation steps.`,
  });

  // Gas optimization prompt
  server.registerPrompt({
    name: 'gas_optimization',
    title: 'Transaction Gas Optimization',
    description: 'Analyze transaction for gas optimization opportunities',
    arguments: [
      {
        name: 'hash',
        description: 'Transaction hash to analyze',
        required: true,
      },
      {
        name: 'network',
        description: 'Network name',
        required: true,
      },
    ],
    template: `Analyze transaction {hash} on {network} for gas optimization.

Evaluate:
1. Current gas consumption breakdown
2. Inefficient operations
3. Storage access patterns
4. Loop optimizations
5. Data packing opportunities

Provide specific recommendations to reduce gas costs with estimated savings.`,
  });

  // MEV analysis prompt
  server.registerPrompt({
    name: 'mev_analysis',
    title: 'MEV Opportunity Analysis',
    description: 'Analyze MEV opportunities and risks',
    arguments: [
      {
        name: 'transaction',
        description: 'Transaction hash or parameters',
        required: true,
      },
      {
        name: 'network',
        description: 'Network name',
        required: true,
      },
    ],
    template: `Analyze MEV opportunities for transaction {transaction} on {network}.

Identify:
1. Arbitrage opportunities
2. Sandwich attack risks
3. Front-running vulnerabilities
4. Liquidation opportunities
5. Flash loan possibilities

Provide recommendations for MEV protection or extraction strategies.`,
  });

  // DeFi position analysis prompt
  server.registerPrompt({
    name: 'defi_position',
    title: 'DeFi Position Analysis',
    description: 'Analyze DeFi positions and risks',
    arguments: [
      {
        name: 'address',
        description: 'Wallet address',
        required: true,
      },
      {
        name: 'network',
        description: 'Network name',
        required: true,
      },
      {
        name: 'protocols',
        description: 'Specific protocols to analyze (comma-separated)',
        required: false,
        default: 'all',
      },
    ],
    template: `Analyze DeFi positions for {address} on {network} across {protocols}.

Examine:
1. Current positions and values
2. Liquidation risks
3. Impermanent loss
4. Yield opportunities
5. Protocol risks
6. Historical performance

Provide risk assessment and optimization recommendations.`,
  });

  // Transaction batch analysis prompt
  server.registerPrompt({
    name: 'batch_analysis',
    title: 'Batch Transaction Analysis',
    description: 'Analyze a batch of related transactions',
    arguments: [
      {
        name: 'transactions',
        description: 'Comma-separated transaction hashes',
        required: true,
      },
      {
        name: 'network',
        description: 'Network name',
        required: true,
      },
    ],
    template: `Analyze the batch of transactions {transactions} on {network}.

Identify:
1. Common patterns
2. Related addresses
3. Fund flow
4. Timing patterns
5. Contract interactions

Provide insights on the relationship between these transactions.`,
  });

  // Wallet profiling prompt
  server.registerPrompt({
    name: 'wallet_profile',
    title: 'Wallet Profile Analysis',
    description: 'Create a comprehensive profile of a wallet',
    arguments: [
      {
        name: 'address',
        description: 'Wallet address',
        required: true,
      },
      {
        name: 'network',
        description: 'Network name',
        required: true,
      },
    ],
    template: `Create a comprehensive profile for wallet {address} on {network}.

Analyze:
1. Transaction history
2. Token holdings
3. DeFi activity
4. NFT collections
5. Interaction patterns
6. Risk indicators

Generate a detailed wallet profile with behavioral insights.`,
  });
}