/**
 * External Adapters Registry
 *
 * Central registry for all external service adapters.
 */

import { ExternalAdapter, createAdapterRegistry, AdapterCategory, CompatibilityLevel } from './types.js';

// Import all adapters by category
import { awsS3Adapter } from './storage/s3.js';
import { cloudflareR2Adapter } from './storage/r2.js';
import { supabaseStorageAdapter } from './storage/supabase-storage.js';
import { postgresqlAdapter } from './database/postgresql.js';
import { mysqlAdapter } from './database/mysql.js';
import { supabaseDbAdapter } from './database/supabase-db.js';
import { jwtAdapter } from './auth/jwt.js';
import { supabaseAuthAdapter } from './auth/supabase-auth.js';
import { clerkAdapter } from './auth/clerk.js';
import { auth0Adapter } from './auth/auth0.js';
import { stripeAdapter } from './payments/stripe.js';
import { iyzicoAdapter } from './payments/iyzico.js';
import { resendAdapter } from './messaging/resend.js';
import { twilioAdapter } from './messaging/twilio.js';
import { telegramAdapter } from './messaging/telegram.js';
import { dockerAdapter } from './infrastructure/docker.js';
import { ngrokAdapter } from './infrastructure/ngrok.js';
import { openapiAdapter } from './infrastructure/openapi.js';

// All available adapters
export const adapters: ExternalAdapter[] = [
  // Storage
  awsS3Adapter,
  cloudflareR2Adapter,
  supabaseStorageAdapter,
  // Database
  postgresqlAdapter,
  mysqlAdapter,
  supabaseDbAdapter,
  // Auth
  jwtAdapter,
  supabaseAuthAdapter,
  clerkAdapter,
  auth0Adapter,
  // Payments
  stripeAdapter,
  iyzicoAdapter,
  // Messaging
  resendAdapter,
  twilioAdapter,
  telegramAdapter,
  // Infrastructure
  dockerAdapter,
  ngrokAdapter,
  openapiAdapter,
];

// Create registry
export const adapterRegistry = createAdapterRegistry(adapters);

// Export adapters by category
export const storageAdapters = adapterRegistry.getByCategory('storage');
export const databaseAdapters = adapterRegistry.getByCategory('database');
export const authAdapters = adapterRegistry.getByCategory('auth');
export const paymentsAdapters = adapterRegistry.getByCategory('payments');
export const messagingAdapters = adapterRegistry.getByCategory('messaging');
export const infrastructureAdapters = adapterRegistry.getByCategory('infrastructure');

// Export adapters by compatibility
export const localOnlyAdapters = adapterRegistry.getCompatible('local-only');
export const localStagingAdapters = adapterRegistry.getCompatible('local-staging');
export const productionReadyAdapters = adapterRegistry.getCompatible('production-ready');

// Helper functions
export function getAdapterById(id: string): ExternalAdapter | undefined {
  return adapterRegistry.getById(id);
}

export function getAdaptersByCategory(category: AdapterCategory): ExternalAdapter[] {
  return adapterRegistry.getByCategory(category);
}

export function getAdaptersByCompatibility(level: CompatibilityLevel): ExternalAdapter[] {
  return adapterRegistry.getCompatible(level);
}

// Re-export types
export { ExternalAdapter, AdapterCategory, CompatibilityLevel } from './types.js';
export { EnvVar, SetupStep, TestStrategy, VerificationMethod, FailureMode } from './types.js';
export { LocalCaveats, ProductionCaveats, ServiceInfo } from './types.js';
