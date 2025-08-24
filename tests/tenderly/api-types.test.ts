/**
 * Tests for Tenderly API Types
 * Validates request/response types and transformations
 */

import { describe, it, expect } from 'vitest';
import {
  SimulationRequest,
  SimulationRequestSchema,
  SimulationResponse,
  SimulationResponseSchema,
  TraceResponse,
  TraceResponseSchema,
  RPCRequest,
  RPCRequestSchema,
  RPCResponse,
  RPCResponseSchema,
  TenderlyError,
  TenderlyErrorSchema,
  createSimulationRequest,
  createSimulationResponse,
  createTraceResponse,
  createRPCRequest,
  createRPCResponse,
  createTenderlyError,
  transformSimulationResponse,
  transformTraceResponse
} from '../../src/tenderly/api-types';

describe('Tenderly API Types', () => {
  describe('SimulationRequest', () => {
    it('should create a valid simulation request with required fields', () => {
      const request = createSimulationRequest({
        network_id: '1',
        from: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb7',
        to: '0x5aAeb6053f3E94C9b9A09f33669435E7Ef1BeAed',
        input: '0x095ea7b3',
        gas: 50000,
        gas_price: '20000000000',
        value: '1000000000000000000'
      });

      expect(request.network_id).toBe('1');
      expect(request.from).toBe('0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb7');
      expect(request.to).toBe('0x5aAeb6053f3E94C9b9A09f33669435E7Ef1BeAed');
      expect(request.input).toBe('0x095ea7b3');
      expect(request.gas).toBe(50000);
      expect(request.gas_price).toBe('20000000000');
      expect(request.value).toBe('1000000000000000000');
    });

    it('should create a simulation request with optional fields', () => {
      const request = createSimulationRequest({
        network_id: '1',
        from: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb7',
        to: '0x5aAeb6053f3E94C9b9A09f33669435E7Ef1BeAed',
        input: '0x',
        block_number: 18000000,
        state_overrides: {
          '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb7': {
            balance: '10000000000000000000'
          }
        }
      });

      expect(request.block_number).toBe(18000000);
      expect(request.state_overrides).toBeDefined();
    });

    it('should validate simulation request schema', () => {
      const validRequest = {
        network_id: '1',
        from: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb7',
        to: '0x5aAeb6053f3E94C9b9A09f33669435E7Ef1BeAed',
        input: '0x'
      };

      const result = SimulationRequestSchema.safeParse(validRequest);
      expect(result.success).toBe(true);
    });

    it('should reject invalid ethereum addresses', () => {
      const invalidRequest = {
        network_id: '1',
        from: 'invalid_address',
        to: '0x5aAeb6053f3E94C9b9A09f33669435E7Ef1BeAed',
        input: '0x'
      };

      const result = SimulationRequestSchema.safeParse(invalidRequest);
      expect(result.success).toBe(false);
    });
  });

  describe('SimulationResponse', () => {
    it('should create a valid simulation response', () => {
      const response = createSimulationResponse({
        transaction: {
          hash: '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
          block_number: 18000000,
          network_id: '1',
          from: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb7',
          to: '0x5aAeb6053f3E94C9b9A09f33669435E7Ef1BeAed',
          input: '0x095ea7b3',
          gas: 50000,
          gas_price: '20000000000',
          value: '0',
          status: true
        },
        simulation: {
          status: true,
          gas_used: 45000,
          logs: [],
          asset_changes: []
        }
      });

      expect(response.transaction.hash).toBeDefined();
      expect(response.simulation.status).toBe(true);
      expect(response.simulation.gas_used).toBe(45000);
    });

    it('should handle failed simulation response', () => {
      const response = createSimulationResponse({
        transaction: {
          hash: '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
          block_number: 18000000,
          network_id: '1',
          from: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb7',
          to: '0x5aAeb6053f3E94C9b9A09f33669435E7Ef1BeAed',
          input: '0x',
          gas: 50000,
          gas_price: '20000000000',
          value: '0',
          status: false
        },
        simulation: {
          status: false,
          gas_used: 50000,
          logs: [],
          asset_changes: [],
          error_message: 'Execution reverted',
          error_reason: 'Insufficient balance'
        }
      });

      expect(response.simulation.status).toBe(false);
      expect(response.simulation.error_message).toBe('Execution reverted');
      expect(response.simulation.error_reason).toBe('Insufficient balance');
    });

    it('should transform simulation response to domain type', () => {
      const apiResponse = createSimulationResponse({
        transaction: {
          hash: '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
          block_number: 18000000,
          network_id: '1',
          from: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb7',
          to: '0x5aAeb6053f3E94C9b9A09f33669435E7Ef1BeAed',
          input: '0x',
          gas: 50000,
          gas_price: '20000000000',
          value: '1000000000000000000',
          status: true
        },
        simulation: {
          status: true,
          gas_used: 45000,
          logs: [
            {
              address: '0x5aAeb6053f3E94C9b9A09f33669435E7Ef1BeAed',
              topics: ['0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef'],
              data: '0x0000000000000000000000000000000000000000000000000de0b6b3a7640000',
              log_index: 0
            }
          ],
          asset_changes: [
            {
              asset_info: {
                type: 'ERC20',
                contract_address: '0x5aAeb6053f3E94C9b9A09f33669435E7Ef1BeAed',
                symbol: 'TEST',
                name: 'Test Token',
                decimals: 18
              },
              from: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb7',
              to: '0x5aAeb6053f3E94C9b9A09f33669435E7Ef1BeAed',
              amount: '1000000000000000000'
            }
          ]
        }
      });

      const domainSimulation = transformSimulationResponse(apiResponse, 'mainnet');
      
      expect(domainSimulation.transactionHash).toBe(apiResponse.transaction.hash);
      expect(domainSimulation.network).toBe('mainnet');
      expect(domainSimulation.success).toBe(true);
      expect(domainSimulation.gasUsed).toBe(45000n);
      expect(domainSimulation.logs).toHaveLength(1);
      expect(domainSimulation.assetTransfers).toHaveLength(1);
      expect(domainSimulation.assetTransfers[0].type).toBe('erc20');
    });
  });

  describe('TraceResponse', () => {
    it('should create a valid trace response', () => {
      const response = createTraceResponse({
        transaction_hash: '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
        network_id: '1',
        block_number: 18000000,
        trace: {
          type: 'CALL',
          from: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb7',
          to: '0x5aAeb6053f3E94C9b9A09f33669435E7Ef1BeAed',
          value: '0',
          gas: 50000,
          gas_used: 45000,
          input: '0x095ea7b3',
          output: '0x0000000000000000000000000000000000000000000000000000000000000001',
          calls: []
        },
        gas_used: 45000,
        gas_price: '20000000000'
      });

      expect(response.transaction_hash).toBeDefined();
      expect(response.trace.type).toBe('CALL');
      expect(response.gas_used).toBe(45000);
    });

    it('should handle nested call traces', () => {
      const response = createTraceResponse({
        transaction_hash: '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
        network_id: '1',
        block_number: 18000000,
        trace: {
          type: 'CALL',
          from: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb7',
          to: '0x5aAeb6053f3E94C9b9A09f33669435E7Ef1BeAed',
          value: '0',
          gas: 50000,
          gas_used: 45000,
          input: '0x',
          output: '0x',
          calls: [
            {
              type: 'DELEGATECALL',
              from: '0x5aAeb6053f3E94C9b9A09f33669435E7Ef1BeAed',
              to: '0x1234567890abcdef1234567890abcdef12345678',
              value: '0',
              gas: 30000,
              gas_used: 25000,
              input: '0x',
              output: '0x',
              calls: []
            }
          ]
        },
        gas_used: 45000,
        gas_price: '20000000000'
      });

      expect(response.trace.calls).toHaveLength(1);
      expect(response.trace.calls[0].type).toBe('DELEGATECALL');
    });

    it('should transform trace response to domain type', () => {
      const apiResponse = createTraceResponse({
        transaction_hash: '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
        network_id: '1',
        block_number: 18000000,
        trace: {
          type: 'CALL',
          from: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb7',
          to: '0x5aAeb6053f3E94C9b9A09f33669435E7Ef1BeAed',
          value: '1000000000000000000',
          gas: 50000,
          gas_used: 45000,
          input: '0x095ea7b3',
          output: '0x0000000000000000000000000000000000000000000000000000000000000001',
          calls: [],
          error: null
        },
        gas_used: 45000,
        gas_price: '20000000000',
        steps: [
          { pc: 0, op: 'PUSH1', gas: 50000, gas_cost: 3, depth: 1 }
        ]
      });

      const domainTrace = transformTraceResponse(apiResponse, 'mainnet');
      
      expect(domainTrace.transactionHash).toBe(apiResponse.transaction_hash);
      expect(domainTrace.network).toBe('mainnet');
      expect(domainTrace.callTree).toHaveLength(1);
      expect(domainTrace.callTree[0].type).toBe('CALL');
      expect(domainTrace.callTree[0].value).toBe(1000000000000000000n);
      expect(domainTrace.gasAnalysis.totalGasUsed).toBe(45000n);
    });
  });

  describe('RPC Types', () => {
    it('should create a valid RPC request', () => {
      const request = createRPCRequest({
        method: 'eth_call',
        params: [
          {
            to: '0x5aAeb6053f3E94C9b9A09f33669435E7Ef1BeAed',
            data: '0x70a08231'
          },
          'latest'
        ],
        id: 1,
        jsonrpc: '2.0'
      });

      expect(request.method).toBe('eth_call');
      expect(request.params).toHaveLength(2);
      expect(request.id).toBe(1);
    });

    it('should create a valid RPC response', () => {
      const response = createRPCResponse({
        result: '0x0000000000000000000000000000000000000000000000000de0b6b3a7640000',
        id: 1,
        jsonrpc: '2.0'
      });

      expect(response.result).toBeDefined();
      expect(response.id).toBe(1);
    });

    it('should handle RPC error response', () => {
      const response = createRPCResponse({
        error: {
          code: -32000,
          message: 'Invalid request'
        },
        id: 1,
        jsonrpc: '2.0'
      });

      expect(response.error).toBeDefined();
      expect(response.error?.code).toBe(-32000);
    });
  });

  describe('TenderlyError', () => {
    it('should create a valid Tenderly error', () => {
      const error = createTenderlyError({
        error: {
          message: 'Invalid API key',
          code: 'UNAUTHORIZED',
          status: 401
        }
      });

      expect(error.error.message).toBe('Invalid API key');
      expect(error.error.code).toBe('UNAUTHORIZED');
      expect(error.error.status).toBe(401);
    });

    it('should handle error with details', () => {
      const error = createTenderlyError({
        error: {
          message: 'Validation failed',
          code: 'VALIDATION_ERROR',
          status: 400,
          details: {
            field: 'from',
            reason: 'Invalid address format'
          }
        }
      });

      expect(error.error.details).toBeDefined();
      expect(error.error.details.field).toBe('from');
    });
  });
});