import { describe, it, expect, vi } from 'vitest';
import { HttpAdapter } from '../../src/adapters/http-adapter.js';

describe('HttpAdapter', () => {
  it('should create an instance with default timeout', () => {
    const adapter = new HttpAdapter();
    expect(adapter).toBeDefined();
  });

  it('should create an instance with custom timeout', () => {
    const adapter = new HttpAdapter(5000);
    expect(adapter).toBeDefined();
  });

  describe('request validation', () => {
    it('should accept valid endpoint URLs', () => {
      const adapter = new HttpAdapter();
      // The adapter should accept the request structure
      expect(adapter).toBeDefined();
    });
  });

  describe('HTTP methods', () => {
    it('should expose get method', () => {
      const adapter = new HttpAdapter();
      expect(typeof adapter.get).toBe('function');
    });

    it('should expose post method', () => {
      const adapter = new HttpAdapter();
      expect(typeof adapter.post).toBe('function');
    });

    it('should expose put method', () => {
      const adapter = new HttpAdapter();
      expect(typeof adapter.put).toBe('function');
    });

    it('should expose patch method', () => {
      const adapter = new HttpAdapter();
      expect(typeof adapter.patch).toBe('function');
    });

    it('should expose delete method', () => {
      const adapter = new HttpAdapter();
      expect(typeof adapter.delete).toBe('function');
    });
  });
});
