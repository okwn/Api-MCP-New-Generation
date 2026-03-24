import { z } from 'zod';

// Structured Result Schema - all tool outputs use this
export const StructuredResultSchema = z.object({
  status: z.enum(['success', 'error', 'warning', 'partial']),
  message: z.string().optional(),
  data: z.record(z.unknown()).optional(),
  actions: z.array(z.object({
    type: z.string(),
    description: z.string(),
    timestamp: z.string(),
  })).optional(),
  files: z.array(z.object({
    path: z.string(),
    action: z.enum(['created', 'modified', 'deleted', 'read', 'analyzed']),
    size: z.number().optional(),
  })).optional(),
  commands: z.array(z.object({
    cmd: z.string(),
    args: z.array(z.string()).optional(),
    exitCode: z.number().optional(),
    output: z.string().optional(),
    duration: z.number().optional(),
  })).optional(),
  warnings: z.array(z.object({
    code: z.string(),
    message: z.string(),
    severity: z.enum(['low', 'medium', 'high']),
  })).optional(),
  nextSteps: z.array(z.object({
    action: z.string(),
    reason: z.string(),
    priority: z.enum(['high', 'medium', 'low']).optional(),
  })).optional(),
  metadata: z.record(z.unknown()).optional(),
});

export type StructuredResult = z.infer<typeof StructuredResultSchema>;

// Factory functions for creating structured results
export function successResult(
  data: Record<string, unknown> = {},
  options: {
    message?: string;
    actions?: StructuredResult['actions'];
    files?: StructuredResult['files'];
    warnings?: StructuredResult['warnings'];
    nextSteps?: StructuredResult['nextSteps'];
  } = {}
): StructuredResult {
  return StructuredResultSchema.parse({
    status: 'success',
    data,
    ...options,
  });
}

export function errorResult(
  errorMessage: string,
  options: {
    data?: Record<string, unknown>;
    actions?: StructuredResult['actions'];
    warnings?: StructuredResult['warnings'];
    nextSteps?: StructuredResult['nextSteps'];
  } = {}
): StructuredResult {
  return StructuredResultSchema.parse({
    status: 'error',
    message: errorMessage,
    data: options.data,
    ...options,
  });
}

export function warningResult(
  message: string,
  warnings: StructuredResult['warnings'],
  options: {
    data?: Record<string, unknown>;
    actions?: StructuredResult['actions'];
    nextSteps?: StructuredResult['nextSteps'];
  } = {}
): StructuredResult {
  return StructuredResultSchema.parse({
    status: 'warning',
    message,
    warnings,
    ...options,
  });
}

export function partialResult(
  data: Record<string, unknown>,
  message: string,
  warnings: StructuredResult['warnings'],
  options: {
    actions?: StructuredResult['actions'];
    files?: StructuredResult['files'];
    nextSteps?: StructuredResult['nextSteps'];
  } = {}
): StructuredResult {
  return StructuredResultSchema.parse({
    status: 'partial',
    message,
    data,
    warnings,
    ...options,
  });
}
