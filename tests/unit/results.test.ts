import { describe, it, expect } from 'vitest';
import {
  successResult,
  errorResult,
  warningResult,
  partialResult,
  StructuredResultSchema,
} from '../../src/core/results.js';

describe('Structured Results', () => {
  describe('successResult', () => {
    it('should create a success result', () => {
      const result = successResult({ key: 'value' });

      expect(result.status).toBe('success');
      expect(result.data).toEqual({ key: 'value' });
    });

    it('should include optional message', () => {
      const result = successResult({ data: 123 }, { message: 'Operation completed' });

      expect(result.message).toBe('Operation completed');
    });

    it('should include actions when provided', () => {
      const actions = [
        { type: 'action1', description: 'Did something', timestamp: '2024-01-01T00:00:00Z' },
      ];

      const result = successResult({}, { actions });

      expect(result.actions).toEqual(actions);
    });

    it('should include files when provided', () => {
      const files = [
        { path: '/test/file.txt', action: 'created' as const },
      ];

      const result = successResult({}, { files });

      expect(result.files).toEqual(files);
    });

    it('should include warnings when provided', () => {
      const warnings = [
        { code: 'WARN1', message: 'Warning message', severity: 'low' as const },
      ];

      const result = successResult({}, { warnings });

      expect(result.warnings).toEqual(warnings);
    });

    it('should include nextSteps when provided', () => {
      const nextSteps = [
        { action: 'Next action', reason: 'Because reasons', priority: 'high' as const },
      ];

      const result = successResult({}, { nextSteps });

      expect(result.nextSteps).toEqual(nextSteps);
    });
  });

  describe('errorResult', () => {
    it('should create an error result', () => {
      const result = errorResult('Something went wrong');

      expect(result.status).toBe('error');
    });

    it('should include the error message', () => {
      const result = errorResult('File not found');

      expect(result.message).toBe('File not found');
    });

    it('should include data when provided', () => {
      const result = errorResult('Error', { data: { code: 500 } });

      expect(result.data).toEqual({ code: 500 });
    });

    it('should include actions when provided', () => {
      const actions = [
        { type: 'error', description: 'Failed', timestamp: '2024-01-01T00:00:00Z' },
      ];

      const result = errorResult('Error', { actions });

      expect(result.actions).toEqual(actions);
    });
  });

  describe('warningResult', () => {
    it('should create a warning result', () => {
      const result = warningResult('Warning occurred', []);

      expect(result.status).toBe('warning');
    });

    it('should include the warning message', () => {
      const result = warningResult('Deprecated feature', []);

      expect(result.message).toBe('Deprecated feature');
    });

    it('should include warnings array', () => {
      const warnings = [
        { code: 'DEP001', message: 'Feature deprecated', severity: 'medium' as const },
      ];

      const result = warningResult('Warning', warnings);

      expect(result.warnings).toEqual(warnings);
    });
  });

  describe('partialResult', () => {
    it('should create a partial result', () => {
      const result = partialResult({ partial: true }, 'Some warnings occurred', []);

      expect(result.status).toBe('partial');
      expect(result.data).toEqual({ partial: true });
    });

    it('should include message', () => {
      const result = partialResult({}, 'Incomplete data', []);

      expect(result.message).toBe('Incomplete data');
    });

    it('should include warnings', () => {
      const warnings = [
        { code: 'WARN1', message: 'Warning', severity: 'low' as const },
      ];

      const result = partialResult({}, 'Message', warnings);

      expect(result.warnings).toEqual(warnings);
    });
  });

  describe('StructuredResultSchema', () => {
    it('should validate a complete structured result', () => {
      const result = {
        status: 'success',
        message: 'Operation completed',
        data: { key: 'value' },
        actions: [
          { type: 'action', description: 'Done', timestamp: '2024-01-01T00:00:00Z' },
        ],
        files: [
          { path: '/test', action: 'read' as const, size: 100 },
        ],
        commands: [
          { cmd: 'npm', args: ['run', 'build'], exitCode: 0, output: 'Build succeeded', duration: 1000 },
        ],
        warnings: [
          { code: 'WARN', message: 'Warning', severity: 'low' as const },
        ],
        nextSteps: [
          { action: 'Next', reason: 'Reason', priority: 'high' as const },
        ],
        metadata: { extra: 'info' },
      };

      const parsed = StructuredResultSchema.parse(result);
      expect(parsed.status).toBe('success');
    });

    it('should accept minimal result', () => {
      const minimal = { status: 'success' };
      const parsed = StructuredResultSchema.parse(minimal);

      expect(parsed.status).toBe('success');
    });

    it('should reject invalid status', () => {
      const invalid = { status: 'invalid' };

      expect(() => StructuredResultSchema.parse(invalid)).toThrow();
    });

    it('should reject invalid severity in warnings', () => {
      const invalid = {
        status: 'success',
        warnings: [
          { code: 'W', message: 'M', severity: 'invalid' },
        ],
      };

      expect(() => StructuredResultSchema.parse(invalid)).toThrow();
    });
  });
});
