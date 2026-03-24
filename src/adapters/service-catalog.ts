/**
 * Service Catalog
 *
 * Comprehensive catalog of all supported external services with:
 * - Service descriptions and use cases
 * - When to prefer each service
 * - Local development caveats
 * - Production deployment notes
 * - Compatibility matrix
 */

import { adapters, storageAdapters, databaseAdapters, authAdapters, paymentsAdapters, messagingAdapters, infrastructureAdapters } from './registry.js';
import { ExternalAdapter, AdapterCategory, CompatibilityLevel } from './types.js';

// ============================================================================
// Service Catalog Interface
// ============================================================================

export interface ServiceCatalogEntry {
  id: string;
  name: string;
  category: AdapterCategory;
  compatibility: CompatibilityLevel;
  summary: string;
  description: string;
  useCases: string[];
  whenToPrefer: string[];
  localCaveats: {
    limitations: string[];
    requirements: string[];
    alternatives?: string[];
  };
  productionNotes: {
    requirements: string[];
    monitoring: string[];
    security: string[];
  };
  quickStart: {
    packageName: string;
    envVars: string[];
    basicSetup: string;
  };
}

export interface CompatibilityMatrix {
  services: string[];
  localOnly: string[];
  localStaging: string[];
  productionReady: string[];
  combinations: {
    name: string;
    services: string[];
    notes: string;
  }[];
}

// ============================================================================
// Build Service Catalog
// ============================================================================

function buildServiceCatalogEntry(adapter: ExternalAdapter): ServiceCatalogEntry {
  return {
    id: adapter.id,
    name: adapter.name,
    category: adapter.category,
    compatibility: adapter.compatibility,
    summary: adapter.serviceInfo.useCases.slice(0, 2).join(', '),
    description: adapter.serviceInfo.description,
    useCases: adapter.serviceInfo.useCases,
    whenToPrefer: adapter.serviceInfo.whenToPrefer,
    localCaveats: {
      limitations: adapter.localCaveats.limitations,
      requirements: adapter.localCaveats.requiredServices,
      alternatives: adapter.localCaveats.emulationOptions,
    },
    productionNotes: {
      requirements: adapter.productionCaveats.requirements,
      monitoring: adapter.productionCaveats.monitoring,
      security: adapter.productionCaveats.securityConsiderations,
    },
    quickStart: {
      packageName: adapter.integrationTemplate.packageName,
      envVars: adapter.envVars.filter(e => e.required).map(e => e.name),
      basicSetup: adapter.integrationTemplate.clientSetup.split('\n').slice(0, 5).join('\n'),
    },
  };
}

export function getServiceCatalog(): ServiceCatalogEntry[] {
  return adapters.map(buildServiceCatalogEntry);
}

export function getServiceCatalogByCategory(category: AdapterCategory): ServiceCatalogEntry[] {
  return adapters
    .filter(a => a.category === category)
    .map(buildServiceCatalogEntry);
}

export function getServiceCatalogById(id: string): ServiceCatalogEntry | undefined {
  const adapter = adapters.find(a => a.id === id);
  return adapter ? buildServiceCatalogEntry(adapter) : undefined;
}

// ============================================================================
// Compatibility Matrix
// ============================================================================

export function getCompatibilityMatrix(): CompatibilityMatrix {
  const localOnly = adapters.filter(a => a.compatibility === 'local-only').map(a => a.name);
  const localStaging = adapters.filter(a => a.compatibility === 'local-staging').map(a => a.name);
  const productionReady = adapters.filter(a => a.compatibility === 'production-ready').map(a => a.name);

  return {
    services: adapters.map(a => a.name),
    localOnly,
    localStaging,
    productionReady,
    combinations: [
      {
        name: 'JWT + PostgreSQL + S3',
        services: ['JWT', 'PostgreSQL', 'AWS S3'],
        notes: 'Classic stack with self-contained auth, relational DB, and object storage. All services support local development with Docker.',
      },
      {
        name: 'Supabase Auth + Supabase DB + Supabase Storage',
        services: ['Supabase Auth', 'Supabase Database', 'Supabase Storage'],
        notes: 'Full Supabase stack for rapid development. Excellent for startups and prototypes. Limited customization but fast setup.',
      },
      {
        name: 'Clerk + Stripe + PostgreSQL',
        services: ['Clerk', 'Stripe', 'PostgreSQL'],
        notes: 'SaaS-ready stack with managed auth, payment processing, and flexible database. Clerk provides beautiful auth UI out of the box.',
      },
      {
        name: 'Auth0 + Stripe + MySQL',
        services: ['Auth0', 'Stripe', 'MySQL'],
        notes: 'Enterprise-focused stack with SAML/SSO support, payment processing, and familiar LAMP database. Good for B2B applications.',
      },
      {
        name: 'Supabase Auth + Stripe + Supabase Storage',
        services: ['Supabase Auth', 'Stripe', 'Supabase Storage'],
        notes: 'Minimal SaaS stack with auth, payments, and storage all from Supabase/Stripe. Reduces number of vendors.',
      },
      {
        name: 'JWT + MySQL + Twilio',
        services: ['JWT', 'MySQL', 'Twilio'],
        notes: 'SMS-focused stack for applications requiring phone verification or notifications. Use Iyzico instead of Stripe for Turkish market.',
      },
    ],
  };
}

// ============================================================================
// Service Recommendations
// ============================================================================

export interface ServiceRecommendation {
  scenario: string;
  recommended: string[];
  alternatives: string[];
  notes: string;
}

export function getServiceRecommendations(): ServiceRecommendation[] {
  return [
    {
      scenario: 'Quick MVP / Hackathon',
      recommended: ['Supabase Auth', 'Supabase Database', 'Supabase Storage'],
      alternatives: ['JWT + PostgreSQL + AWS S3'],
      notes: 'Supabase stack provides fastest setup with minimal configuration. All-in-one backend.',
    },
    {
      scenario: 'Enterprise / B2B SaaS',
      recommended: ['Auth0', 'Stripe', 'PostgreSQL'],
      alternatives: ['Clerk + Stripe + PostgreSQL'],
      notes: 'Auth0 offers SAML/SSO for enterprise customers. Stripe handles complex billing scenarios.',
    },
    {
      scenario: 'High-Scale Consumer App',
      recommended: ['Clerk', 'Stripe', 'PostgreSQL'],
      alternatives: ['Supabase Auth + Stripe + PostgreSQL'],
      notes: 'Clerk scales automatically and handles auth edge cases. Stripe for global payments.',
    },
    {
      scenario: 'Turkish Market / MENA Region',
      recommended: ['Clerk', 'Iyzico', 'PostgreSQL'],
      alternatives: ['Supabase Auth + Iyzico + PostgreSQL'],
      notes: 'Iyzico is the preferred payment processor for Turkish cards and installments.',
    },
    {
      scenario: 'Cost-Sensitive Project',
      recommended: ['JWT', 'PostgreSQL', 'Cloudflare R2'],
      alternatives: ['JWT + MySQL + AWS S3'],
      notes: 'Self-hosted auth (JWT), R2 has no egress fees. MySQL/PostgreSQL are free and open source.',
    },
    {
      scenario: 'Real-time Requirements',
      recommended: ['Supabase Auth', 'Supabase Database', 'Supabase Storage'],
      alternatives: ['Clerk + PostgreSQL + Twilio'],
      notes: 'Supabase has built-in real-time subscriptions. Twilio for SMS when needed.',
    },
    {
      scenario: 'Microservices Architecture',
      recommended: ['JWT', 'PostgreSQL', 'AWS S3'],
      alternatives: ['Auth0 + PostgreSQL + Cloudflare R2'],
      notes: 'JWT is stateless and ideal for microservices. RS256 for secure cross-service auth.',
    },
    {
      scenario: 'Mobile App Backend',
      recommended: ['Clerk', 'Supabase Database', 'AWS S3'],
      alternatives: ['Supabase Auth + Supabase Database + Supabase Storage'],
      notes: 'Clerk handles mobile auth flows well. Supabase DB has good mobile SDKs.',
    },
  ];
}

// ============================================================================
// Export Full Catalog as JSON
// ============================================================================

export function exportServiceCatalogJSON(): string {
  const catalog = {
    catalog: getServiceCatalog(),
    compatibilityMatrix: getCompatibilityMatrix(),
    recommendations: getServiceRecommendations(),
    generatedAt: new Date().toISOString(),
  };
  return JSON.stringify(catalog, null, 2);
}
