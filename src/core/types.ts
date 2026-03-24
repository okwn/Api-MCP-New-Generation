import { z } from 'zod';

// API Configuration Schemas
export const ApiEndpointSchema = z.object({
  id: z.string(),
  name: z.string(),
  url: z.string().url(),
  method: z.enum(['GET', 'POST', 'PUT', 'PATCH', 'DELETE']),
  headers: z.record(z.string()).optional(),
  description: z.string().optional(),
});

export type ApiEndpoint = z.infer<typeof ApiEndpointSchema>;

export const ApiRequestSchema = z.object({
  endpoint: z.string(),
  params: z.record(z.unknown()).optional(),
  body: z.unknown().optional(),
  headers: z.record(z.string()).optional(),
  timeout: z.number().optional(),
});

export type ApiRequest = z.infer<typeof ApiRequestSchema>;

export const ApiResponseSchema = z.object({
  status: z.number(),
  statusText: z.string(),
  data: z.unknown(),
  headers: z.record(z.string()),
  duration: z.number(),
});

export type ApiResponse = z.infer<typeof ApiResponseSchema>;

// Project Integration Schemas
export const ProjectConfigSchema = z.object({
  name: z.string(),
  baseUrl: z.string().url().optional(),
  apiPrefix: z.string().optional(),
  endpoints: z.array(ApiEndpointSchema).optional(),
  auth: z.object({
    type: z.enum(['none', 'bearer', 'basic', 'api-key']),
    token: z.string().optional(),
    username: z.string().optional(),
    password: z.string().optional(),
    apiKeyHeader: z.string().optional(),
  }).optional(),
});

export type ProjectConfig = z.infer<typeof ProjectConfigSchema>;

// Integration Mapping Schema
export const IntegrationMappingSchema = z.object({
  id: z.string(),
  name: z.string(),
  sourceService: z.string(),
  targetService: z.string(),
  mappings: z.array(z.object({
    sourcePath: z.string(),
    targetPath: z.string(),
    transform: z.string().optional(),
  })),
});

export type IntegrationMapping = z.infer<typeof IntegrationMappingSchema>;

// Test Result Schema
export const TestResultSchema = z.object({
  id: z.string(),
  name: z.string(),
  passed: z.boolean(),
  duration: z.number(),
  error: z.string().optional(),
  request: ApiRequestSchema,
  response: ApiResponseSchema.optional(),
});

export type TestResult = z.infer<typeof TestResultSchema>;
