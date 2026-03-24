import axios, { AxiosError, AxiosRequestConfig, AxiosResponse } from 'axios';
import { logger } from '../core/logger.js';
import { ApiRequest, ApiResponse } from '../core/types.js';

export class HttpAdapter {
  private defaultTimeout: number;

  constructor(defaultTimeout = 30000) {
    this.defaultTimeout = defaultTimeout;
  }

  async request(config: ApiRequest): Promise<ApiResponse> {
    const startTime = Date.now();

    const axiosConfig: AxiosRequestConfig = {
      method: config.endpoint.includes('POST') ? 'POST' :
              config.endpoint.includes('PUT') ? 'PUT' :
              config.endpoint.includes('PATCH') ? 'PATCH' :
              config.endpoint.includes('DELETE') ? 'DELETE' : 'GET',
      url: config.endpoint,
      params: config.params,
      data: config.body,
      headers: config.headers,
      timeout: config.timeout || this.defaultTimeout,
      validateStatus: () => true, // Don't throw on non-2xx
    };

    logger.debug('Executing HTTP request', { url: config.endpoint, method: axiosConfig.method });

    try {
      const response: AxiosResponse = await axios(axiosConfig);
      const duration = Date.now() - startTime;

      return {
        status: response.status,
        statusText: response.statusText,
        data: response.data,
        headers: response.headers as Record<string, string>,
        duration,
      };
    } catch (error) {
      const duration = Date.now() - startTime;
      const axiosError = error as AxiosError;

      logger.error('HTTP request failed', {
        error: axiosError.message,
        url: config.endpoint,
        duration,
      });

      return {
        status: axiosError.response?.status || 0,
        statusText: axiosError.message,
        data: axiosError.response?.data || null,
        headers: (axiosError.response?.headers || {}) as Record<string, string>,
        duration,
      };
    }
  }

  async get(url: string, params?: Record<string, unknown>, headers?: Record<string, string>): Promise<ApiResponse> {
    return this.request({ endpoint: url, params, headers });
  }

  async post(url: string, body?: unknown, headers?: Record<string, string>): Promise<ApiResponse> {
    return this.request({ endpoint: url, body, headers });
  }

  async put(url: string, body?: unknown, headers?: Record<string, string>): Promise<ApiResponse> {
    return this.request({ endpoint: url, body, headers });
  }

  async patch(url: string, body?: unknown, headers?: Record<string, string>): Promise<ApiResponse> {
    return this.request({ endpoint: url, body, headers });
  }

  async delete(url: string, headers?: Record<string, string>): Promise<ApiResponse> {
    return this.request({ endpoint: url, headers });
  }
}

export const httpAdapter = new HttpAdapter();
