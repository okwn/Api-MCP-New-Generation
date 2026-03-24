import 'dotenv/config';
import { z } from 'zod';

const ConfigSchema = z.object({
  serverName: z.string().default('api-mcp-new-generation'),
  serverPort: z.number().default(3000),
  serverHost: z.string().default('localhost'),
  defaultTimeout: z.number().default(30000),
  defaultRetries: z.number().default(3),
  externalApiToken: z.string().optional(),
  externalServiceUrl: z.string().url().optional(),
  logLevel: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
});

export type Config = z.infer<typeof ConfigSchema>;

// Patterns for sensitive environment variables that should never be logged
const SENSITIVE_ENV_PATTERNS = [
  /password/i,
  /secret/i,
  /token/i,
  /key/i,
  /api[_-]?key/i,
  /access[_-]?key/i,
  /auth/i,
  /credential/i,
  /private[_-]?key/i,
  /bearer/i,
];

function isSensitiveEnvVar(name: string): boolean {
  return SENSITIVE_ENV_PATTERNS.some(pattern => pattern.test(name));
}

function loadConfig(): Config {
  // Check for sensitive env vars that may have been exposed
  const sensitiveUsed: string[] = [];
  for (const key of Object.keys(process.env)) {
    if (isSensitiveEnvVar(key) && process.env[key]) {
      sensitiveUsed.push(key);
    }
  }

  if (sensitiveUsed.length > 0) {
    console.warn(`[CONFIG] Warning: ${sensitiveUsed.length} sensitive environment variable(s) detected: ${sensitiveUsed.join(', ')}`);
    console.warn('[CONFIG] These values will be redacted in logs.');
  }

  return ConfigSchema.parse({
    serverName: process.env.MCP_SERVER_NAME,
    serverPort: parseInt(process.env.MCP_SERVER_PORT || '3000', 10),
    serverHost: process.env.MCP_SERVER_HOST || 'localhost',
    defaultTimeout: parseInt(process.env.DEFAULT_API_TIMEOUT || '30000', 10),
    defaultRetries: parseInt(process.env.DEFAULT_API_RETRIES || '3', 10),
    externalApiToken: process.env.EXTERNAL_API_TOKEN,
    externalServiceUrl: process.env.EXTERNAL_SERVICE_URL,
    logLevel: process.env.LOG_LEVEL || 'info',
  });
}

export const config = loadConfig();
