# Service Catalog

Comprehensive catalog of all supported external services for the API MCP Server.

## Overview

This catalog contains 17 external service adapters across 6 categories:

- **Storage**: AWS S3, Cloudflare R2, Supabase Storage
- **Database**: PostgreSQL, MySQL, Supabase Database
- **Auth**: JWT, Supabase Auth, Clerk, Auth0
- **Payments**: Stripe, Iyzico
- **Messaging**: Resend, Twilio, Telegram Bot API
- **Infrastructure**: Docker, ngrok, OpenAPI Tools

## Compatibility Levels

| Level | Description | Services |
|-------|-------------|----------|
| **local-only** | Works only in local development | Docker |
| **local-staging** | Works in local + staging environments | ngrok |
| **production-ready** | Full production ready | All other services |

## Category Summary

### Storage Adapters

| Service | Description | Best For |
|---------|-------------|----------|
| **AWS S3** | Industry-leading object storage | AWS ecosystems, enterprise needs |
| **Cloudflare R2** | S3-compatible without egress fees | Cost-sensitive, Cloudflare users |
| **Supabase Storage** | Built-in user content management | Using Supabase stack |

### Database Adapters

| Service | Description | Best For |
|---------|-------------|----------|
| **PostgreSQL** | Advanced relational database | Complex queries, ACID compliance |
| **MySQL** | Popular web database | LAMP stack, WordPress |
| **Supabase Database** | PostgreSQL with instant APIs | Supabase stack, real-time |

### Auth Adapters

| Service | Description | Best For |
|---------|-------------|----------|
| **JWT** | Self-contained tokens | Full control, microservices |
| **Supabase Auth** | Built-in auth | Supabase ecosystem |
| **Clerk** | Beautiful pre-built UI | React/Next.js apps |
| **Auth0** | Enterprise SSO | B2B, SAML requirements |

### Payments Adapters

| Service | Description | Best For |
|---------|-------------|----------|
| **Stripe** | Global payments | International, SaaS subscriptions |
| **Iyzico** | Turkish payments | Turkish market, installments |

### Messaging Adapters

| Service | Description | Best For |
|---------|-------------|----------|
| **Resend** | Modern email API | Transactional emails |
| **Twilio** | SMS/Voice/WhatsApp | Multi-channel messaging |
| **Telegram** | Bot API | Chatbots, notifications |

### Infrastructure Adapters

| Service | Description | Best For |
|---------|-------------|----------|
| **Docker** | Containerization | Local development |
| **ngrok** | Tunnel to localhost | Webhook testing |
| **OpenAPI** | API tooling | Documentation, code generation |

## Quick Reference

### Want the fastest setup?
→ **Supabase Stack** (Auth + DB + Storage)

### Building enterprise B2B SaaS?
→ **Auth0 + Stripe + PostgreSQL**

### Need global payments with subscriptions?
→ **Clerk + Stripe + PostgreSQL**

### Working in Turkish market?
→ **Clerk + Iyzico + PostgreSQL**

### Cost-sensitive project?
→ **JWT + PostgreSQL + Cloudflare R2**

## Service Details

### AWS S3
- **Category**: Storage
- **Compatibility**: Production-ready
- **Package**: `@aws-sdk/client-s3`
- **Env Vars**: `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_REGION`, `S3_BUCKET_NAME`
- **Local Dev**: LocalStack or MinIO
- **Key Features**: 99.999999999% durability, versioning, lifecycle policies

### Cloudflare R2
- **Category**: Storage
- **Compatibility**: Production-ready
- **Package**: `@aws-sdk/client-s3` (S3-compatible)
- **Env Vars**: `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`
- **Local Dev**: Requires Cloudflare account
- **Key Features**: No egress fees, S3-compatible

### Supabase Storage
- **Category**: Storage
- **Compatibility**: Production-ready
- **Package**: `@supabase/storage-js`
- **Env Vars**: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_STORAGE_BUCKET`
- **Local Dev**: Supabase CLI
- **Key Features**: REST API, Row Level Security, image transformations

### PostgreSQL
- **Category**: Database
- **Compatibility**: Production-ready
- **Package**: `pg` or `drizzle-orm`
- **Env Vars**: `DATABASE_HOST`, `DATABASE_PORT`, `DATABASE_NAME`, `DATABASE_USER`, `DATABASE_PASSWORD`
- **Local Dev**: Docker or Homebrew
- **Key Features**: ACID, JSONB, PostGIS, full-text search

### MySQL
- **Category**: Database
- **Compatibility**: Production-ready
- **Package**: `mysql2`
- **Env Vars**: `DATABASE_HOST`, `DATABASE_PORT`, `DATABASE_NAME`, `DATABASE_USER`, `DATABASE_PASSWORD`
- **Local Dev**: Docker or Homebrew
- **Key Features**: LAMP stack, wide hosting support

### Supabase Database
- **Category**: Database
- **Compatibility**: Production-ready
- **Package**: `@supabase/supabase-js`
- **Env Vars**: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
- **Local Dev**: Supabase CLI
- **Key Features**: Instant REST/GraphQL APIs, real-time subscriptions

### JWT
- **Category**: Auth
- **Compatibility**: Production-ready
- **Package**: `jsonwebtoken`
- **Env Vars**: `JWT_SECRET`, `JWT_ACCESS_TOKEN_EXPIRY`, `JWT_REFRESH_TOKEN_EXPIRY`
- **Local Dev**: Mock in tests
- **Key Features**: Stateless, microservices-friendly

### Supabase Auth
- **Category**: Auth
- **Compatibility**: Production-ready
- **Package**: `@supabase/supabase-js`
- **Env Vars**: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
- **Local Dev**: Supabase CLI
- **Key Features**: OAuth providers, magic links, RLS integration

### Clerk
- **Category**: Auth
- **Compatibility**: Production-ready
- **Package**: `@clerk/fastify` or `@clerk/nextjs`
- **Env Vars**: `CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`
- **Local Dev**: Clerk dev instance
- **Key Features**: Pre-built UI, organizations, MFA

### Auth0
- **Category**: Auth
- **Compatibility**: Production-ready
- **Package**: `express-oauth2-jwt-bearer`
- **Env Vars**: `AUTH0_DOMAIN`, `AUTH0_CLIENT_ID`, `AUTH0_CLIENT_SECRET`
- **Local Dev**: Auth0 dev keys
- **Key Features**: SAML/SSO, enterprise connections

### Stripe
- **Category**: Payments
- **Compatibility**: Production-ready
- **Package**: `stripe`
- **Env Vars**: `STRIPE_SECRET_KEY`, `STRIPE_PUBLISHABLE_KEY`, `STRIPE_WEBHOOK_SECRET`
- **Local Dev**: Stripe CLI
- **Key Features**: Subscriptions, global payments, PCI compliance

### Iyzico
- **Category**: Payments
- **Compatibility**: Production-ready
- **Package**: `iyzipay`
- **Env Vars**: `IYZICO_API_KEY`, `IYZICO_SECRET_KEY`, `IYZICO_BASE_URL`
- **Local Dev**: Sandbox environment
- **Key Features**: Turkish cards, installments, BKM Express

### Resend
- **Category**: Messaging
- **Compatibility**: Production-ready
- **Package**: `resend`
- **Env Vars**: `RESEND_API_KEY`, `RESEND_FROM_EMAIL`
- **Local Dev**: Test mode
- **Key Features**: React Email, high deliverability

### Twilio
- **Category**: Messaging
- **Compatibility**: Production-ready
- **Package**: `twilio`
- **Env Vars**: `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_PHONE_NUMBER`
- **Local Dev**: ngrok for webhooks
- **Key Features**: SMS, voice, WhatsApp, 2FA

### Telegram Bot API
- **Category**: Messaging
- **Compatibility**: Production-ready
- **Package**: `grammy` or `telegraf`
- **Env Vars**: `TELEGRAM_BOT_TOKEN`
- **Local Dev**: ngrok for webhooks
- **Key Features**: Free, bot-friendly, inline keyboards

### Docker
- **Category**: Infrastructure
- **Compatibility**: Local-only
- **Package**: Built-in
- **Env Vars**: `DOCKER_HOST`
- **Local Dev**: Docker Desktop
- **Key Features**: Containerization, compose

### ngrok
- **Category**: Infrastructure
- **Compatibility**: Local-staging
- **Package**: `@ngrok/ngrok`
- **Env Vars**: `NGROK_AUTH_TOKEN`
- **Local Dev**: Always needed
- **Key Features**: Public URLs, webhook testing

### OpenAPI Tools
- **Category**: Infrastructure
- **Compatibility**: Production-ready
- **Package**: `@openapitools/openapi-generator-cli`
- **Env Vars**: `OPENAPI_SPEC_PATH`, `OPENAPI_OUTPUT_DIR`
- **Local Dev**: Always needed
- **Key Features**: Code generation, mocking, validation

## Recommended Stacks

### MVP / Hackathon
```
Supabase Auth + Supabase Database + Supabase Storage
```
Fastest setup, all-in-one backend.

### Enterprise B2B SaaS
```
Auth0 + Stripe + PostgreSQL
```
SAML/SSO support, complex billing.

### High-Scale Consumer App
```
Clerk + Stripe + PostgreSQL
```
Beautiful auth, global payments.

### Turkish Market
```
Clerk + Iyzico + PostgreSQL
```
Local payment processor.

### Cost-Sensitive
```
JWT + PostgreSQL + Cloudflare R2
```
No vendor fees, self-hosted auth.

## Using the Service Catalog

### Browse All Services
```
get_service_catalog
```

### Filter by Category
```
get_service_catalog with category: "storage"
```

### Get Specific Adapter
```
get_service_catalog with adapterId: "stripe"
```

### List Production-Ready Services
```
list_compatible_adapters with compatibility: "production-ready"
```

### Get Full Configuration
```
get_adapter_config with adapterId: "postgresql", projectPath: "/path/to/project"
```

### Validate Your Setup
```
validate_integration with adapterId: "stripe", projectPath: "/path/to/project"
```
