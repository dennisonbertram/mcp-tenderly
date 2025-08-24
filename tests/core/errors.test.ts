/**
 * Tests for Core Error Types
 * Testing error hierarchy and error handling utilities
 */

import { describe, it, expect } from 'vitest';
import {
  TenderlyError,
  ConfigurationError,
  ValidationError,
  ApiError,
  NetworkError,
  SimulationError,
  TracingError,
  ForensicsError,
  CacheError,
  createError,
  isConfigurationError,
  isValidationError,
  isApiError,
  isTenderlyError
} from '../../src/core/errors';

describe('Error Types', () => {
  describe('TenderlyError Base Class', () => {
    it('should create base error with message and code', () => {
      const error = new TenderlyError('Test error', 'TEST_ERROR');
      
      expect(error).toBeInstanceOf(Error);
      expect(error).toBeInstanceOf(TenderlyError);
      expect(error.message).toBe('Test error');
      expect(error.code).toBe('TEST_ERROR');
      expect(error.name).toBe('TenderlyError');
    });

    it('should include optional details', () => {
      const details = { field: 'test', value: 123 };
      const error = new TenderlyError('Test error', 'TEST_ERROR', details);
      
      expect(error.details).toEqual(details);
    });

    it('should include optional cause', () => {
      const cause = new Error('Original error');
      const error = new TenderlyError('Test error', 'TEST_ERROR', undefined, cause);
      
      expect(error.cause).toBe(cause);
    });
  });

  describe('ConfigurationError', () => {
    it('should create configuration error', () => {
      const error = new ConfigurationError('Invalid config');
      
      expect(error).toBeInstanceOf(ConfigurationError);
      expect(error).toBeInstanceOf(TenderlyError);
      expect(error.code).toBe('CONFIG_ERROR');
      expect(error.name).toBe('ConfigurationError');
    });
  });

  describe('ValidationError', () => {
    it('should create validation error', () => {
      const error = new ValidationError('Invalid data');
      
      expect(error).toBeInstanceOf(ValidationError);
      expect(error).toBeInstanceOf(TenderlyError);
      expect(error.code).toBe('VALIDATION_ERROR');
      expect(error.name).toBe('ValidationError');
    });
  });

  describe('ApiError', () => {
    it('should create API error with status code', () => {
      const error = new ApiError('API request failed', 404);
      
      expect(error).toBeInstanceOf(ApiError);
      expect(error).toBeInstanceOf(TenderlyError);
      expect(error.code).toBe('API_ERROR');
      expect(error.statusCode).toBe(404);
      expect(error.name).toBe('ApiError');
    });

    it('should include response data if provided', () => {
      const responseData = { error: 'Not found' };
      const error = new ApiError('API request failed', 404, responseData);
      
      expect(error.response).toEqual(responseData);
    });
  });

  describe('NetworkError', () => {
    it('should create network error', () => {
      const error = new NetworkError('Connection timeout');
      
      expect(error).toBeInstanceOf(NetworkError);
      expect(error).toBeInstanceOf(TenderlyError);
      expect(error.code).toBe('NETWORK_ERROR');
      expect(error.name).toBe('NetworkError');
    });
  });

  describe('SimulationError', () => {
    it('should create simulation error', () => {
      const error = new SimulationError('Simulation failed');
      
      expect(error).toBeInstanceOf(SimulationError);
      expect(error).toBeInstanceOf(TenderlyError);
      expect(error.code).toBe('SIMULATION_ERROR');
      expect(error.name).toBe('SimulationError');
    });
  });

  describe('TracingError', () => {
    it('should create tracing error', () => {
      const error = new TracingError('Trace failed');
      
      expect(error).toBeInstanceOf(TracingError);
      expect(error).toBeInstanceOf(TenderlyError);
      expect(error.code).toBe('TRACING_ERROR');
      expect(error.name).toBe('TracingError');
    });
  });

  describe('ForensicsError', () => {
    it('should create forensics error', () => {
      const error = new ForensicsError('Analysis failed');
      
      expect(error).toBeInstanceOf(ForensicsError);
      expect(error).toBeInstanceOf(TenderlyError);
      expect(error.code).toBe('FORENSICS_ERROR');
      expect(error.name).toBe('ForensicsError');
    });
  });

  describe('CacheError', () => {
    it('should create cache error', () => {
      const error = new CacheError('Cache operation failed');
      
      expect(error).toBeInstanceOf(CacheError);
      expect(error).toBeInstanceOf(TenderlyError);
      expect(error.code).toBe('CACHE_ERROR');
      expect(error.name).toBe('CacheError');
    });
  });

  describe('Error Factory', () => {
    it('should create appropriate error based on type', () => {
      const configError = createError('configuration', 'Invalid config');
      expect(configError).toBeInstanceOf(ConfigurationError);

      const validationError = createError('validation', 'Invalid data');
      expect(validationError).toBeInstanceOf(ValidationError);

      const apiError = createError('api', 'Request failed', { statusCode: 500 });
      expect(apiError).toBeInstanceOf(ApiError);
      expect((apiError as ApiError).statusCode).toBe(500);

      const networkError = createError('network', 'Timeout');
      expect(networkError).toBeInstanceOf(NetworkError);

      const simulationError = createError('simulation', 'Failed');
      expect(simulationError).toBeInstanceOf(SimulationError);

      const tracingError = createError('tracing', 'Failed');
      expect(tracingError).toBeInstanceOf(TracingError);

      const forensicsError = createError('forensics', 'Failed');
      expect(forensicsError).toBeInstanceOf(ForensicsError);

      const cacheError = createError('cache', 'Failed');
      expect(cacheError).toBeInstanceOf(CacheError);
    });

    it('should create generic TenderlyError for unknown type', () => {
      const error = createError('unknown' as any, 'Error');
      expect(error).toBeInstanceOf(TenderlyError);
      expect(error.code).toBe('UNKNOWN_ERROR');
    });
  });

  describe('Type Guards', () => {
    it('should identify ConfigurationError', () => {
      const configError = new ConfigurationError('Test');
      const genericError = new Error('Test');
      
      expect(isConfigurationError(configError)).toBe(true);
      expect(isConfigurationError(genericError)).toBe(false);
    });

    it('should identify ValidationError', () => {
      const validationError = new ValidationError('Test');
      const genericError = new Error('Test');
      
      expect(isValidationError(validationError)).toBe(true);
      expect(isValidationError(genericError)).toBe(false);
    });

    it('should identify ApiError', () => {
      const apiError = new ApiError('Test', 400);
      const genericError = new Error('Test');
      
      expect(isApiError(apiError)).toBe(true);
      expect(isApiError(genericError)).toBe(false);
    });

    it('should identify any TenderlyError', () => {
      const tenderlyError = new TenderlyError('Test', 'TEST');
      const configError = new ConfigurationError('Test');
      const genericError = new Error('Test');
      
      expect(isTenderlyError(tenderlyError)).toBe(true);
      expect(isTenderlyError(configError)).toBe(true);
      expect(isTenderlyError(genericError)).toBe(false);
    });
  });
});