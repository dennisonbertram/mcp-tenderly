/**
 * Core Error Types for Tenderly Integration
 * Provides a comprehensive error hierarchy for better error handling and debugging
 */

/**
 * Base error class for all Tenderly-related errors
 */
export class TenderlyError extends Error {
  public readonly code: string;
  public readonly details?: unknown;
  public readonly cause?: Error;

  constructor(
    message: string,
    code: string,
    details?: unknown,
    cause?: Error
  ) {
    super(message);
    this.name = 'TenderlyError';
    this.code = code;
    this.details = details;
    if (cause) {
      this.cause = cause;
    }

    // Maintain proper stack trace for V8
    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, this.constructor);
    }
  }
}

/**
 * Error thrown when configuration is invalid or missing
 */
export class ConfigurationError extends TenderlyError {
  constructor(message: string, details?: unknown, cause?: Error) {
    super(message, 'CONFIG_ERROR', details, cause);
    this.name = 'ConfigurationError';
  }
}

/**
 * Error thrown when data validation fails
 */
export class ValidationError extends TenderlyError {
  constructor(message: string, details?: unknown, cause?: Error) {
    super(message, 'VALIDATION_ERROR', details, cause);
    this.name = 'ValidationError';
  }
}

/**
 * Error thrown when API requests fail
 */
export class ApiError extends TenderlyError {
  public readonly statusCode: number;
  public readonly response?: unknown;

  constructor(
    message: string,
    statusCode: number,
    response?: unknown,
    cause?: Error
  ) {
    super(message, 'API_ERROR', { statusCode, response }, cause);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.response = response;
  }
}

/**
 * Error thrown when network operations fail
 */
export class NetworkError extends TenderlyError {
  constructor(message: string, details?: unknown, cause?: Error) {
    super(message, 'NETWORK_ERROR', details, cause);
    this.name = 'NetworkError';
  }
}

/**
 * Error thrown when transaction simulation fails
 */
export class SimulationError extends TenderlyError {
  constructor(message: string, details?: unknown, cause?: Error) {
    super(message, 'SIMULATION_ERROR', details, cause);
    this.name = 'SimulationError';
  }
}

/**
 * Error thrown when transaction tracing fails
 */
export class TracingError extends TenderlyError {
  constructor(message: string, details?: unknown, cause?: Error) {
    super(message, 'TRACING_ERROR', details, cause);
    this.name = 'TracingError';
  }
}

/**
 * Error thrown when forensic analysis fails
 */
export class ForensicsError extends TenderlyError {
  constructor(message: string, details?: unknown, cause?: Error) {
    super(message, 'FORENSICS_ERROR', details, cause);
    this.name = 'ForensicsError';
  }
}

/**
 * Error thrown when cache operations fail
 */
export class CacheError extends TenderlyError {
  constructor(message: string, details?: unknown, cause?: Error) {
    super(message, 'CACHE_ERROR', details, cause);
    this.name = 'CacheError';
  }
}

/**
 * Error types for factory function
 */
export type ErrorType = 
  | 'configuration'
  | 'validation'
  | 'api'
  | 'network'
  | 'simulation'
  | 'tracing'
  | 'forensics'
  | 'cache';

/**
 * Factory function to create appropriate error types
 */
export function createError(
  type: ErrorType,
  message: string,
  options?: {
    details?: unknown;
    cause?: Error;
    statusCode?: number;
    response?: unknown;
  }
): TenderlyError {
  const { details, cause, statusCode, response } = options || {};

  switch (type) {
    case 'configuration':
      return new ConfigurationError(message, details, cause);
    case 'validation':
      return new ValidationError(message, details, cause);
    case 'api':
      return new ApiError(message, statusCode || 500, response, cause);
    case 'network':
      return new NetworkError(message, details, cause);
    case 'simulation':
      return new SimulationError(message, details, cause);
    case 'tracing':
      return new TracingError(message, details, cause);
    case 'forensics':
      return new ForensicsError(message, details, cause);
    case 'cache':
      return new CacheError(message, details, cause);
    default:
      return new TenderlyError(message, 'UNKNOWN_ERROR', details, cause);
  }
}

/**
 * Type guard for ConfigurationError
 */
export function isConfigurationError(error: unknown): error is ConfigurationError {
  return error instanceof ConfigurationError;
}

/**
 * Type guard for ValidationError
 */
export function isValidationError(error: unknown): error is ValidationError {
  return error instanceof ValidationError;
}

/**
 * Type guard for ApiError
 */
export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

/**
 * Type guard for any TenderlyError
 */
export function isTenderlyError(error: unknown): error is TenderlyError {
  return error instanceof TenderlyError;
}