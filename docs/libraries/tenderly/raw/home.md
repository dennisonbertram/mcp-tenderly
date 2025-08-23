# Tenderly Documentation

Find developer guides, code samples, SDKs, API references, and more.

[Create Account](https://dashboard.tenderly.co/register)

## Core Platform Features

### Platform Overview
Explore Tenderly's product suite, infrastructure solutions, and development tooling.

### Developer guides
Find step-by-step guides for building, testing, and launching dapps with Tenderly.

### API reference
Explore Tenderly's API reference and learn how to manage Simulations, Alerts, Web3 Actions and more.

### API authentication
This guide shows you how to generate access tokens to authenticate access to the Tenderly APIs.

### Teams
Learn how to set up your team projects, add members, and set up permissions.

### FAQ
Got questions? Browse our FAQs for quick answers, or reach out to our support team.

## Popular Topics

- **Build CI pipelines with Github Actions and Virtual TestNets**
- **Find and Fix Bugs With Debugger**
- **Install Dev Toolkit Browser Extension**
- **Create a Virtual TestNet**
- **Mint test ETH with Unlimited Faucet**
- **Stage Contracts**
- **Verify Contracts With Foundry**
- **Verify Contracts With Hardhat Plugin**
- **Simulate Transactions With Simulation RPC**
- **Install Transaction Preview MetaMask Snap**

## Quick Integration Example

### tenderly_simulateTransaction cURL request

```bash
curl https://mainnet.gateway.tenderly.co/$TENDERLY_NODE_ACCESS_KEY \
-X POST \
-H "Content-Type: application/json" \
-d '{
"id": 0,
"jsonrpc": "2.0",
"method": "tenderly_simulateTransaction",
"params": [
    {
        "from": "0xd8da6bf26964af9d7eed9e03e53415d37aa96045",
        "to": "0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2",
        "gas": "0x0",
        "gasPrice": "0x0",
        "value": "0x0",
        "data": "0xa9059cbb00000000000000000000000020a5814b73ef3537c6e099a0d45c798f4bd6e1d60000000000000000000000000000000000000000000000000000000000000001"
    },
    "latest"
]
}'
```

## Supported Networks
Build on 108 networks including:
- Ethereum Mainnet
- Arbitrum One  
- Avalanche C-Chain
- Linea
- Base Mainnet
- Optimistic Ethereum
- Polygon
- Boba Ethereum
- Unichain
- BNB
- Gnosis Chain
- Zora

## Learn by Product

### Virtual TestNets
- **Virtual TestNets**: Customizable mainnet replica for collaborative development, testing, and staging
- **Unlimited Faucet**: Instantly fund ERC-20 and native balances
- **Admin RPC**: Set ERC-20 and native balances and manipulate Virtual TestNet state
- **Public Explorer**: Share publicly accessible transaction explorer
- **Client Libraries**: Integrate viem or ethers with Virtual TestNets
- **UI Libraries**: Integrate React UI libraries with Virtual TestNets

### Node RPC
- **Node RPC**: Access blockchains via RPC
- **Integrations**: Integrate with Tenderly node
- **RPC Reference**: Access blockchains via RPC
- **Node Extensions**: Extend the node with custom RPC methods
- **Simulate RPC**: Simulate transactions via RPC
- **Trace RPC**: Get transaction traces through an RPC endpoint
- **Request Batching**: Batch RPC calls in a single HTTPS request
- **RPC Builder**: Set up your RPC calls using the RPC builder

### Simulation API
- **Single Simulations**: Simulate single transactions
- **Bundled Simulations**: Simulate multiple transactions
- **Asset Changes**: Get accurate asset and balance changes
- **Gas Estimation**: Get accurate gas usage
- **State Overrides**: Override account balances and smart contract variables to simulate non-existing conditions

### Developer Explorer
- **Transaction Listing**: Filter, sort & order transactions
- **Transaction Overview**: Analyze transaction execution
- **Contracts**: Add and manage contracts
- **Wallets**: Add and manage wallets

### Monitoring
- **Alerts**: Get notified about on-chain events
- **Alerting Webhooks**: Send Alert data to external webhooks
- **Alert Triggers**: Choose between 12+ on-chain triggers
- **Alert Destinations**: Send Alert data to Pager Duty, Telegram, Slack, or email
- **Web3 Actions**: Serverless backend for on-chain events written in JavaScript
- **Key-Value Storage**: Persist data from Web3 Actions using a secure key-value storage
- **Secrets Storage**: Securely store sensitive information made available to Web3 Actions
- **Node Access**: Direct access to Node from Web3 Actions code

### Development Tools
- **Debugger**: Find & fix errors quickly
- **Gas Profiler**: Get accurate gas usage estimates  
- **Simulator UI**: Debug contracts in browser
- **Contract Verification**: Verify smart contracts privately or publicly using Foundry and Hardhat
- **Sandbox**: Develop contracts and run transactions on Forks from browser

## Resources
- **Platform Overview**: Explore Tenderly's product suite, infrastructure solutions, and development tooling
- **Developer Guides**: Find step-by-step guides for building, testing, and launching dapps with Tenderly
- **API Reference**: Explore Tenderly REST APIs for managing development and monitoring infrastructure
- **RPC Reference**: Explore RPC Node JSON RPC reference extended with Tenderly methods