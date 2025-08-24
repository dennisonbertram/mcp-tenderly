/**
 * Tenderly HTTP Client
 * Axios-based HTTP client with retry logic and error handling
 */

import axios, { 
  AxiosInstance, 
  AxiosError, 
  AxiosRequestConfig,
  AxiosResponse,
  InternalAxiosRequestConfig 
} from 'axios';
import type { TenderlyConfig } from '../core/config';

/**
 * Custom error class for Tenderly HTTP errors
 */
export class TenderlyHTTPError extends Error {
  constructor(
    message: string,
    public statusCode?: number,
    public code?: string,
    public details?: any,
    public retryAfter?: number
  ) {
    super(message);
    this.name = 'TenderlyHTTPError';
  }
}

/**
 * Configuration for retry logic
 */
interface RetryConfig {
  maxRetries: number;
  baseDelay: number;
  maxDelay: number;
}

/**
 * Extended Axios request config with metadata
 */
interface ExtendedAxiosRequestConfig extends InternalAxiosRequestConfig {
  metadata?: {
    timestamp: Date;
    retryCount?: number;
  };
}

/**
 * HTTP client for Tenderly API interactions
 */
export class TenderlyHTTPClient {
  private client: AxiosInstance;
  private config: TenderlyConfig;
  private retryConfig: RetryConfig = {
    maxRetries: 2,
    baseDelay: 100,
    maxDelay: 5000
  };

  constructor(config: TenderlyConfig) {
    this.config = config;
    this.client = this.createAxiosInstance();
    this.setupInterceptors();
  }

  /**
   * Create and configure axios instance
   */
  private createAxiosInstance(): AxiosInstance {
    return axios.create({
      baseURL: this.config.apiBaseUrl,
      headers: {
        'X-Access-Key': this.config.accessKey,
        'Content-Type': 'application/json'
      },
      timeout: 30000
    });
  }

  /**
   * Setup request and response interceptors
   */
  private setupInterceptors(): void {
    // Request interceptor
    this.client.interceptors.request.use(
      (config: InternalAxiosRequestConfig) => {
        // Add metadata for timing
        (config as ExtendedAxiosRequestConfig).metadata = {
          timestamp: new Date()
        };
        return config;
      },
      (error) => Promise.reject(error)
    );

    // Response interceptor
    this.client.interceptors.response.use(
      (response) => {
        // Log response time
        const config = response.config as ExtendedAxiosRequestConfig;
        if (config.metadata?.timestamp) {
          const duration = Date.now() - config.metadata.timestamp.getTime();
          console.debug(`[HTTP] ${config.method?.toUpperCase()} ${config.url} - ${response.status} (${duration}ms)`);
        }
        return response;
      },
      (error) => Promise.reject(error)
    );
  }

  /**
   * Execute request with retry logic
   */
  private async executeWithRetry<T>(
    request: () => Promise<AxiosResponse<T>>,
    retryCount = 0
  ): Promise<AxiosResponse<T>> {
    try {
      const response = await request();
      return response;
    } catch (error) {
      if (this.shouldRetry(error as AxiosError, retryCount)) {
        const delay = this.calculateRetryDelay(retryCount);
        await this.sleep(delay);
        return this.executeWithRetry(request, retryCount + 1);
      }
      throw this.transformError(error as AxiosError);
    }
  }

  /**
   * Determine if request should be retried
   */
  private shouldRetry(error: AxiosError, retryCount: number): boolean {
    if (retryCount >= this.retryConfig.maxRetries) {
      return false;
    }

    // Retry on network errors
    if (!error.response && error.code) {
      const retryCodes = ['ECONNRESET', 'ETIMEDOUT', 'ENOTFOUND', 'ECONNREFUSED'];
      return retryCodes.includes(error.code);
    }

    // Retry on 5xx errors (except 501 Not Implemented)
    if (error.response) {
      const status = error.response.status;
      return status >= 500 && status !== 501;
    }

    return false;
  }

  /**
   * Calculate retry delay with exponential backoff
   */
  private calculateRetryDelay(retryCount: number): number {
    const delay = Math.min(
      this.retryConfig.baseDelay * Math.pow(2, retryCount),
      this.retryConfig.maxDelay
    );
    // Add jitter to prevent thundering herd
    return delay + Math.random() * 100;
  }

  /**
   * Sleep for specified milliseconds
   */
  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Transform axios error to TenderlyHTTPError
   */
  private transformError(error: AxiosError): TenderlyHTTPError {
    if (error.response) {
      const { status, data, headers } = error.response;
      const errorData = data as any;
      
      // Handle Tenderly API error format
      if (errorData?.error) {
        const retryAfter = headers && headers['retry-after'] 
          ? parseInt(headers['retry-after'] as string) 
          : undefined;
          
        return new TenderlyHTTPError(
          errorData.error.message || 'API Error',
          status,
          errorData.error.code,
          errorData.error.details,
          retryAfter
        );
      }
      
      // Generic HTTP error with retry-after header support
      const retryAfter = headers && headers['retry-after'] 
        ? parseInt(headers['retry-after'] as string) 
        : undefined;
        
      return new TenderlyHTTPError(
        `HTTP ${status}: ${error.message}`,
        status,
        error.code,
        errorData,
        retryAfter
      );
    }
    
    // Network or timeout error
    if (error.code === 'ECONNABORTED') {
      return new TenderlyHTTPError(
        'Request timeout',
        undefined,
        error.code
      );
    }
    
    return new TenderlyHTTPError(
      `Network error: ${error.message}`,
      undefined,
      error.code
    );
  }

  /**
   * GET request
   */
  async get<T = any>(path: string, params?: any): Promise<AxiosResponse<T>> {
    return this.executeWithRetry(() => 
      this.client.get<T>(path, { params })
    );
  }

  /**
   * POST request
   */
  async post<T = any>(path: string, data?: any): Promise<AxiosResponse<T>> {
    return this.executeWithRetry(() => 
      this.client.post<T>(path, data)
    );
  }

  /**
   * PUT request
   */
  async put<T = any>(path: string, data?: any): Promise<AxiosResponse<T>> {
    return this.executeWithRetry(() => 
      this.client.put<T>(path, data)
    );
  }

  /**
   * DELETE request
   */
  async delete<T = any>(path: string): Promise<AxiosResponse<T>> {
    return this.executeWithRetry(() => 
      this.client.delete<T>(path)
    );
  }

  /**
   * Get the account/project path segment
   */
  getAccountProjectPath(): string {
    return `/api/v1/account/${this.config.accountId}/project/${this.config.projectId}`;
  }

  /**
   * Build full URL with account and project
   */
  buildUrl(endpoint: string): string {
    const basePath = this.getAccountProjectPath();
    const cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
    return `${basePath}${cleanEndpoint}`;
  }
}