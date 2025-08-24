/**
 * Simulation Engine
 * High-level interface for transaction simulation with analysis and insights
 */

import { TenderlyClient } from '../tenderly/client';
import type { TransactionSimulation } from './types';
import type { TransactionTrace } from '../tracing/types';
import type {
  SimulationRequest,
  StateOverrides,
  EnrichedSimulationResult,
  BatchSimulationResult,
  SimulationAnalysis,
  DetectedPattern,
  CostBreakdown
} from './engine-types';
import {
  validateSimulationRequest,
  createEnrichedResult,
  createBatchResult
} from './engine-types';
import type { SimulationRequest as TenderlySimRequest } from '../tenderly/api-types';
import { SimulationAnalyzer } from './analyzer';
import crypto from 'crypto';

/**
 * Cache entry for simulation results
 */
interface CacheEntry {
  result: EnrichedSimulationResult;
  timestamp: number;
}

/**
 * Main simulation engine for transaction analysis
 */
export class SimulationEngine {
  private readonly client: TenderlyClient;
  private readonly analyzer: SimulationAnalyzer;
  private readonly cache: Map<string, CacheEntry>;
  private readonly cacheMaxAge: number = 5 * 60 * 1000; // 5 minutes
  private readonly concurrencyLimit: number = 5;

  constructor(client: TenderlyClient) {
    this.client = client;
    this.analyzer = new SimulationAnalyzer();
    this.cache = new Map();
  }

  /**
   * Simulate a single transaction with enriched analysis
   */
  async simulate(request: SimulationRequest): Promise<EnrichedSimulationResult> {
    // Validate request
    const validatedRequest = validateSimulationRequest(request);

    // Check cache if block number is specified
    const cacheKey = this.getCacheKey(validatedRequest);
    if (validatedRequest.blockNumber && this.cache.has(cacheKey)) {
      const cached = this.cache.get(cacheKey)!;
      if (Date.now() - cached.timestamp < this.cacheMaxAge) {
        return cached.result;
      }
    }

    // Convert to Tenderly format
    const tenderlyRequest = this.toTenderlyRequest(validatedRequest);

    // Execute simulation
    const simulation = await this.client.simulateTransaction(tenderlyRequest);

    // Analyze results
    const analysis = this.analyzer.createAnalysis(simulation, validatedRequest);
    const patterns = this.analyzer.detectPatterns(simulation, validatedRequest);

    // Create enriched result
    const result = createEnrichedResult(simulation, analysis, patterns);

    // Cache if block number is specified
    if (validatedRequest.blockNumber) {
      this.cache.set(cacheKey, {
        result,
        timestamp: Date.now()
      });
    }

    return result;
  }

  /**
   * Simulate multiple transactions in batch
   */
  async simulateBatch(requests: SimulationRequest[]): Promise<BatchSimulationResult> {
    // Validate all requests
    const validatedRequests = requests.map(r => validateSimulationRequest(r));

    // Process in batches with concurrency control
    const results: EnrichedSimulationResult[] = [];
    
    for (let i = 0; i < validatedRequests.length; i += this.concurrencyLimit) {
      const batch = validatedRequests.slice(i, i + this.concurrencyLimit);
      const batchResults = await Promise.all(
        batch.map(req => this.simulate(req))
      );
      results.push(...batchResults);
    }

    return createBatchResult(results);
  }

  /**
   * Replay a historical transaction
   */
  async replayTransaction(hash: string, network: string): Promise<EnrichedSimulationResult> {
    // For replay, we need to get the original transaction details
    // The trace doesn't contain all the original transaction data
    // So we'll use the simulation API directly with the transaction hash
    
    // Create a simulation request that references the transaction
    const tenderlyRequest: TenderlySimRequest = {
      network_id: network,
      from: '0x0000000000000000000000000000000000000000', // Will be overridden by tx data
      to: '0x0000000000000000000000000000000000000000', // Will be overridden by tx data
      input: '0x', // Will be overridden by tx data
      save: false,
      save_if_fails: false,
      // Use the transaction hash to replay
      tx: hash
    };

    // Execute simulation
    const simulation = await this.client.simulateTransaction(tenderlyRequest);

    // Analyze results
    const analysis = this.analyzer.createAnalysis(simulation, {
      from: '0x0000000000000000000000000000000000000000',
      to: '0x0000000000000000000000000000000000000000',
      network
    } as SimulationRequest);
    
    const patterns = this.analyzer.detectPatterns(simulation, {
      from: '0x0000000000000000000000000000000000000000',
      to: '0x0000000000000000000000000000000000000000',
      network
    } as SimulationRequest);

    // Create enriched result
    return createEnrichedResult(simulation, analysis, patterns);
  }

  /**
   * Simulate with state overrides
   */
  async simulateWithOverrides(
    request: SimulationRequest,
    overrides: StateOverrides
  ): Promise<EnrichedSimulationResult> {
    // Validate request
    const validatedRequest = validateSimulationRequest(request);

    // Convert to Tenderly format with overrides
    const tenderlyRequest = this.toTenderlyRequest(validatedRequest);
    (tenderlyRequest as any).state_overrides = overrides;

    // Execute simulation
    const simulation = await this.client.simulateTransaction(tenderlyRequest);

    // Analyze results
    const analysis = this.analyzer.createAnalysis(simulation, validatedRequest);
    const patterns = this.analyzer.detectPatterns(simulation, validatedRequest);

    // Create enriched result
    return createEnrichedResult(simulation, analysis, patterns);
  }

  /**
   * Convert to Tenderly API request format
   */
  private toTenderlyRequest(request: SimulationRequest): TenderlySimRequest {
    const tenderlyReq: TenderlySimRequest = {
      network_id: request.network,
      from: request.from,
      to: request.to,
      save: false,
      save_if_fails: false
    };

    if (request.data) tenderlyReq.input = request.data;
    if (request.value !== undefined) tenderlyReq.value = request.value.toString();
    if (request.gas !== undefined) tenderlyReq.gas = Number(request.gas);
    if (request.gasPrice !== undefined) tenderlyReq.gas_price = request.gasPrice.toString();
    if (request.blockNumber !== undefined) tenderlyReq.block_number = request.blockNumber;

    return tenderlyReq;
  }

  /**
   * Generate cache key for simulation request
   */
  private getCacheKey(request: SimulationRequest): string {
    const data = JSON.stringify({
      from: request.from,
      to: request.to,
      data: request.data,
      value: request.value?.toString(),
      gas: request.gas?.toString(),
      gasPrice: request.gasPrice?.toString(),
      network: request.network,
      blockNumber: request.blockNumber
    });
    return crypto.createHash('sha256').update(data).digest('hex');
  }

  /**
   * Clear the cache
   */
  clearCache(): void {
    this.cache.clear();
  }

  /**
   * Get cache statistics
   */
  getCacheStats(): { size: number; maxAge: number } {
    return {
      size: this.cache.size,
      maxAge: this.cacheMaxAge
    };
  }
}