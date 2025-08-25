/**
 * Core Configuration Interface for Tenderly Integration
 * Defines the configuration structure and validation for Tenderly API access
 */

import { z } from 'zod';

/**
 * Configuration interface for Tenderly API integration
 */
export interface TenderlyConfig {
  /** Tenderly API access key for authentication */
  accessKey: string;
  /** Tenderly account identifier */
  accountId: string;
  /** Tenderly project identifier */
  projectId: string;
  /** Base URL for Tenderly API endpoints */
  apiBaseUrl: string;
  /** Base URL for Tenderly node endpoints */
  nodeBaseUrl: string;
  /** Node RPC keys per network */
  nodeRpcKeys?: Record<string, string>;
}

/**
 * Zod validation schema for TenderlyConfig
 * Ensures all fields are valid and URLs are properly formatted
 */
export const TenderlyConfigSchema = z.object({
  accessKey: z.string().min(1, 'Access key cannot be empty'),
  accountId: z.string().min(1, 'Account ID cannot be empty'),
  projectId: z.string().min(1, 'Project ID cannot be empty'),
  apiBaseUrl: z.string().url('API base URL must be a valid URL'),
  nodeBaseUrl: z.string().url('Node base URL must be a valid URL'),
  nodeRpcKeys: z.record(z.string()).optional()
});

/**
 * Type inferred from the Zod schema for type safety
 */
export type ValidatedTenderlyConfig = z.infer<typeof TenderlyConfigSchema>;

/**
 * Default configuration values for Tenderly URLs
 */
const DEFAULT_CONFIG = {
  apiBaseUrl: 'https://api.tenderly.co',
  nodeBaseUrl: 'https://node.tenderly.co'
} as const;

/**
 * Factory function to create a TenderlyConfig with defaults
 * @param config Partial configuration with required fields
 * @returns Validated TenderlyConfig instance
 * @throws {z.ZodError} If configuration is invalid
 */
export function createTenderlyConfig(
  config: Omit<TenderlyConfig, 'apiBaseUrl' | 'nodeBaseUrl'> & 
         Partial<Pick<TenderlyConfig, 'apiBaseUrl' | 'nodeBaseUrl'>>
): TenderlyConfig {
  const fullConfig: TenderlyConfig = {
    ...DEFAULT_CONFIG,
    ...config
  };

  return validateTenderlyConfig(fullConfig);
}

/**
 * Validates and returns a TenderlyConfig object
 * @param config Configuration object to validate
 * @returns Validated TenderlyConfig
 * @throws {z.ZodError} If configuration is invalid
 */
export function validateTenderlyConfig(config: unknown): TenderlyConfig {
  return TenderlyConfigSchema.parse(config);
}

/**
 * Type guard to check if an object is a valid TenderlyConfig
 * @param config Object to check
 * @returns True if config is valid TenderlyConfig
 */
export function isTenderlyConfig(config: unknown): config is TenderlyConfig {
  const result = TenderlyConfigSchema.safeParse(config);
  return result.success;
}