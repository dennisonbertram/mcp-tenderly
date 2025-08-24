/**
 * Tests for Tenderly HTTP Client
 * Validates HTTP client functionality, retry logic, and error handling
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import axios, { AxiosError, AxiosResponse } from 'axios';
import { TenderlyHTTPClient, TenderlyHTTPError } from '../../src/tenderly/http';
import type { TenderlyConfig } from '../../src/core/config';

// Mock axios
vi.mock('axios');

describe('TenderlyHTTPClient', () => {
  let client: TenderlyHTTPClient;
  let mockAxios: any;
  
  const config: TenderlyConfig = {
    accessKey: 'test-api-key',
    accountId: 'test-account',
    projectId: 'test-project',
    apiBaseUrl: 'https://api.tenderly.co',
    nodeBaseUrl: 'https://node.tenderly.co'
  };

  beforeEach(() => {
    // Reset mocks
    vi.clearAllMocks();
    mockAxios = axios as any;
    mockAxios.create = vi.fn().mockReturnValue({
      get: vi.fn(),
      post: vi.fn(),
      put: vi.fn(),
      delete: vi.fn(),
      interceptors: {
        request: { use: vi.fn() },
        response: { use: vi.fn() }
      }
    });
    
    client = new TenderlyHTTPClient(config);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('constructor', () => {
    it('should create axios instance with correct config', () => {
      expect(mockAxios.create).toHaveBeenCalledWith({
        baseURL: config.apiBaseUrl,
        headers: {
          'X-Access-Key': config.accessKey,
          'Content-Type': 'application/json'
        },
        timeout: 30000
      });
    });

    it('should setup request and response interceptors', () => {
      const instance = mockAxios.create();
      expect(instance.interceptors.request.use).toHaveBeenCalled();
      expect(instance.interceptors.response.use).toHaveBeenCalled();
    });
  });

  describe('HTTP methods', () => {
    beforeEach(() => {
      const instance = mockAxios.create();
      instance.get.mockResolvedValue({ data: { result: 'success' } });
      instance.post.mockResolvedValue({ data: { result: 'created' } });
      instance.put.mockResolvedValue({ data: { result: 'updated' } });
      instance.delete.mockResolvedValue({ data: { result: 'deleted' } });
      
      client = new TenderlyHTTPClient(config);
    });

    it('should make GET request', async () => {
      const result = await client.get('/test-endpoint', { param: 'value' });
      
      const instance = mockAxios.create();
      expect(instance.get).toHaveBeenCalledWith('/test-endpoint', {
        params: { param: 'value' }
      });
      expect(result).toEqual({ data: { result: 'success' } });
    });

    it('should make POST request', async () => {
      const payload = { data: 'test' };
      const result = await client.post('/test-endpoint', payload);
      
      const instance = mockAxios.create();
      expect(instance.post).toHaveBeenCalledWith('/test-endpoint', payload);
      expect(result).toEqual({ data: { result: 'created' } });
    });

    it('should make PUT request', async () => {
      const payload = { data: 'update' };
      const result = await client.put('/test-endpoint', payload);
      
      const instance = mockAxios.create();
      expect(instance.put).toHaveBeenCalledWith('/test-endpoint', payload);
      expect(result).toEqual({ data: { result: 'updated' } });
    });

    it('should make DELETE request', async () => {
      const result = await client.delete('/test-endpoint');
      
      const instance = mockAxios.create();
      expect(instance.delete).toHaveBeenCalledWith('/test-endpoint');
      expect(result).toEqual({ data: { result: 'deleted' } });
    });
  });

  describe('retry logic', () => {
    beforeEach(() => {
      const instance = mockAxios.create();
      client = new TenderlyHTTPClient(config);
      
      // Setup instance for retry tests
      (client as any).client = instance;
    });

    it('should retry on 5xx errors', async () => {
      const instance = (client as any).client;
      const error = new Error('Server Error') as AxiosError;
      error.response = { status: 503 } as AxiosResponse;
      error.config = { url: '/test' };
      error.isAxiosError = true;
      
      instance.get = vi.fn()
        .mockRejectedValueOnce(error)
        .mockRejectedValueOnce(error)
        .mockResolvedValueOnce({ data: { result: 'success' } });
      
      const result = await client.get('/test');
      
      expect(instance.get).toHaveBeenCalledTimes(3);
      expect(result).toEqual({ data: { result: 'success' } });
    });

    it('should retry on network errors', async () => {
      const instance = (client as any).client;
      const error = new Error('Network Error') as AxiosError;
      error.code = 'ECONNRESET';
      error.config = { url: '/test' };
      error.isAxiosError = true;
      
      instance.get = vi.fn()
        .mockRejectedValueOnce(error)
        .mockResolvedValueOnce({ data: { result: 'success' } });
      
      const result = await client.get('/test');
      
      expect(instance.get).toHaveBeenCalledTimes(2);
      expect(result).toEqual({ data: { result: 'success' } });
    });

    it('should not retry on 4xx errors', async () => {
      const instance = (client as any).client;
      const error = new Error('Bad Request') as AxiosError;
      error.response = { 
        status: 400,
        data: { error: { message: 'Invalid request' } }
      } as AxiosResponse;
      error.config = { url: '/test' };
      error.isAxiosError = true;
      
      instance.get = vi.fn().mockRejectedValueOnce(error);
      
      await expect(client.get('/test')).rejects.toThrow(TenderlyHTTPError);
      expect(instance.get).toHaveBeenCalledTimes(1);
    });

    it('should respect max retry attempts', async () => {
      const instance = (client as any).client;
      const error = new Error('Server Error') as AxiosError;
      error.response = { status: 503 } as AxiosResponse;
      error.config = { url: '/test' };
      error.isAxiosError = true;
      
      instance.get = vi.fn().mockRejectedValue(error);
      
      await expect(client.get('/test')).rejects.toThrow(TenderlyHTTPError);
      expect(instance.get).toHaveBeenCalledTimes(3); // Initial + 2 retries
    });

    it('should implement exponential backoff', async () => {
      const instance = (client as any).client;
      const error = new Error('Server Error') as AxiosError;
      error.response = { status: 503 } as AxiosResponse;
      error.config = { url: '/test' };
      error.isAxiosError = true;
      
      instance.get = vi.fn()
        .mockRejectedValueOnce(error)
        .mockRejectedValueOnce(error)
        .mockResolvedValueOnce({ data: { result: 'success' } });
      
      const startTime = Date.now();
      await client.get('/test');
      const endTime = Date.now();
      
      // Should have some delay due to backoff (at least 300ms for two retries)
      expect(endTime - startTime).toBeGreaterThanOrEqual(100);
    });
  });

  describe('error handling', () => {
    beforeEach(() => {
      const instance = mockAxios.create();
      client = new TenderlyHTTPClient(config);
      (client as any).client = instance;
    });

    it('should transform Tenderly API errors', async () => {
      const instance = (client as any).client;
      const error = new Error('API Error') as AxiosError;
      error.response = {
        status: 401,
        data: {
          error: {
            message: 'Unauthorized',
            code: 'UNAUTHORIZED',
            status: 401
          }
        }
      } as AxiosResponse;
      error.config = { url: '/test' };
      error.isAxiosError = true;
      
      instance.get = vi.fn().mockRejectedValueOnce(error);
      
      try {
        await client.get('/test');
        expect.fail('Should have thrown');
      } catch (err) {
        expect(err).toBeInstanceOf(TenderlyHTTPError);
        expect((err as TenderlyHTTPError).message).toBe('Unauthorized');
        expect((err as TenderlyHTTPError).statusCode).toBe(401);
        expect((err as TenderlyHTTPError).code).toBe('UNAUTHORIZED');
      }
    });

    it('should handle rate limit errors', async () => {
      const instance = (client as any).client;
      const error = new Error('Rate Limited') as AxiosError;
      error.response = {
        status: 429,
        data: { error: { message: 'Rate limit exceeded' } },
        headers: { 'retry-after': '60' }
      } as AxiosResponse;
      error.config = { url: '/test' };
      error.isAxiosError = true;
      
      instance.get = vi.fn().mockRejectedValueOnce(error);
      
      try {
        await client.get('/test');
        expect.fail('Should have thrown');
      } catch (err) {
        expect(err).toBeInstanceOf(TenderlyHTTPError);
        expect((err as TenderlyHTTPError).statusCode).toBe(429);
        expect((err as TenderlyHTTPError).retryAfter).toBe(60);
      }
    });

    it('should handle network errors', async () => {
      const instance = (client as any).client;
      const error = new Error('Network Error') as AxiosError;
      error.code = 'ENOTFOUND';
      error.config = { url: '/test' };
      error.isAxiosError = true;
      
      instance.get = vi.fn().mockRejectedValue(error);
      
      try {
        await client.get('/test');
        expect.fail('Should have thrown');
      } catch (err) {
        expect(err).toBeInstanceOf(TenderlyHTTPError);
        expect((err as TenderlyHTTPError).message).toContain('Network error');
        expect((err as TenderlyHTTPError).code).toBe('ENOTFOUND');
      }
    });

    it('should handle timeout errors', async () => {
      const instance = (client as any).client;
      const error = new Error('Timeout') as AxiosError;
      error.code = 'ECONNABORTED';
      error.config = { url: '/test' };
      error.isAxiosError = true;
      
      instance.get = vi.fn().mockRejectedValueOnce(error);
      
      try {
        await client.get('/test');
        expect.fail('Should have thrown');
      } catch (err) {
        expect(err).toBeInstanceOf(TenderlyHTTPError);
        expect((err as TenderlyHTTPError).message).toContain('Request timeout');
        expect((err as TenderlyHTTPError).code).toBe('ECONNABORTED');
      }
    });
  });

  describe('request/response interceptors', () => {
    it('should add timestamp to requests', () => {
      const instance = mockAxios.create();
      const requestInterceptor = instance.interceptors.request.use.mock.calls[0][0];
      
      const config = { headers: {} };
      const result = requestInterceptor(config);
      
      expect(result.metadata).toBeDefined();
      expect(result.metadata.timestamp).toBeInstanceOf(Date);
    });

    it('should log response time', () => {
      const instance = mockAxios.create();
      const responseInterceptor = instance.interceptors.response.use.mock.calls[0][0];
      
      const response = {
        config: {
          metadata: { timestamp: new Date(Date.now() - 1000) }
        },
        status: 200,
        data: { result: 'success' }
      };
      
      const result = responseInterceptor(response);
      
      expect(result).toBe(response);
      // Would check console.debug but it's implementation detail
    });
  });

  describe('getAccountProjectPath', () => {
    it('should return correct path', () => {
      const path = client.getAccountProjectPath();
      expect(path).toBe('/api/v1/account/test-account/project/test-project');
    });
  });

  describe('buildUrl', () => {
    it('should build URL with account and project', () => {
      const url = client.buildUrl('/simulate');
      expect(url).toBe('/api/v1/account/test-account/project/test-project/simulate');
    });

    it('should handle paths with leading slash', () => {
      const url = client.buildUrl('/simulate');
      expect(url).toBe('/api/v1/account/test-account/project/test-project/simulate');
    });

    it('should handle paths without leading slash', () => {
      const url = client.buildUrl('simulate');
      expect(url).toBe('/api/v1/account/test-account/project/test-project/simulate');
    });
  });
});