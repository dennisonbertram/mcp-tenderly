/**
 * Tests for Core Configuration Interface
 * Testing TenderlyConfig interface, validation, and factory functions
 */

import { describe, it, expect } from 'vitest';
import { z } from 'zod';
import { 
  TenderlyConfig,
  TenderlyConfigSchema,
  createTenderlyConfig,
  validateTenderlyConfig
} from '../../src/core/config';

describe('TenderlyConfig', () => {
  describe('Interface and Type Definitions', () => {
    it('should accept valid configuration object', () => {
      const config: TenderlyConfig = {
        accessKey: 'test-access-key',
        accountId: 'test-account-id',
        projectId: 'test-project-id',
        apiBaseUrl: 'https://api.tenderly.co',
        nodeBaseUrl: 'https://node.tenderly.co'
      };

      expect(config).toBeDefined();
      expect(config.accessKey).toBe('test-access-key');
      expect(config.accountId).toBe('test-account-id');
      expect(config.projectId).toBe('test-project-id');
      expect(config.apiBaseUrl).toBe('https://api.tenderly.co');
      expect(config.nodeBaseUrl).toBe('https://node.tenderly.co');
    });
  });

  describe('Zod Validation Schema', () => {
    it('should validate correct configuration', () => {
      const config = {
        accessKey: 'test-access-key',
        accountId: 'test-account-id',
        projectId: 'test-project-id',
        apiBaseUrl: 'https://api.tenderly.co',
        nodeBaseUrl: 'https://node.tenderly.co'
      };

      const result = TenderlyConfigSchema.safeParse(config);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data).toEqual(config);
      }
    });

    it('should reject configuration with missing fields', () => {
      const invalidConfig = {
        accessKey: 'test-access-key',
        accountId: 'test-account-id'
        // Missing projectId, apiBaseUrl, nodeBaseUrl
      };

      const result = TenderlyConfigSchema.safeParse(invalidConfig);
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues.length).toBeGreaterThan(0);
      }
    });

    it('should reject configuration with invalid URL formats', () => {
      const invalidConfig = {
        accessKey: 'test-access-key',
        accountId: 'test-account-id',
        projectId: 'test-project-id',
        apiBaseUrl: 'not-a-valid-url',
        nodeBaseUrl: 'also-not-valid'
      };

      const result = TenderlyConfigSchema.safeParse(invalidConfig);
      expect(result.success).toBe(false);
      if (!result.success) {
        const urlErrors = result.error.issues.filter(
          issue => issue.message.includes('URL')
        );
        expect(urlErrors.length).toBeGreaterThan(0);
      }
    });

    it('should reject empty string values', () => {
      const invalidConfig = {
        accessKey: '',
        accountId: 'test-account-id',
        projectId: 'test-project-id',
        apiBaseUrl: 'https://api.tenderly.co',
        nodeBaseUrl: 'https://node.tenderly.co'
      };

      const result = TenderlyConfigSchema.safeParse(invalidConfig);
      expect(result.success).toBe(false);
    });
  });

  describe('Factory Function', () => {
    it('should create config with all required fields', () => {
      const config = createTenderlyConfig({
        accessKey: 'my-key',
        accountId: 'my-account',
        projectId: 'my-project'
      });

      expect(config.accessKey).toBe('my-key');
      expect(config.accountId).toBe('my-account');
      expect(config.projectId).toBe('my-project');
      expect(config.apiBaseUrl).toBe('https://api.tenderly.co');
      expect(config.nodeBaseUrl).toBe('https://node.tenderly.co');
    });

    it('should allow overriding default URLs', () => {
      const config = createTenderlyConfig({
        accessKey: 'my-key',
        accountId: 'my-account',
        projectId: 'my-project',
        apiBaseUrl: 'https://custom-api.example.com',
        nodeBaseUrl: 'https://custom-node.example.com'
      });

      expect(config.apiBaseUrl).toBe('https://custom-api.example.com');
      expect(config.nodeBaseUrl).toBe('https://custom-node.example.com');
    });

    it('should throw error for invalid configuration in factory', () => {
      expect(() => {
        createTenderlyConfig({
          accessKey: '',
          accountId: 'my-account',
          projectId: 'my-project'
        });
      }).toThrow();
    });
  });

  describe('Validation Helper', () => {
    it('should validate and return valid config', () => {
      const input = {
        accessKey: 'test-key',
        accountId: 'test-account',
        projectId: 'test-project',
        apiBaseUrl: 'https://api.tenderly.co',
        nodeBaseUrl: 'https://node.tenderly.co'
      };

      const config = validateTenderlyConfig(input);
      expect(config).toEqual(input);
    });

    it('should throw ZodError for invalid config', () => {
      const invalidInput = {
        accessKey: 'test-key',
        accountId: 'test-account'
        // Missing required fields
      };

      expect(() => {
        validateTenderlyConfig(invalidInput);
      }).toThrow(z.ZodError);
    });
  });
});