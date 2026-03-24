/**
 * Generate External Service Map Prompt
 *
 * Guided workflow for generating a comprehensive map of all external service
 * integrations in a project. Uses the API integration map system.
 */

export interface GenerateExternalServiceMapInput {
  projectPath: string;
  outputFormat?: 'json' | 'markdown' | 'mermaid';
  includeTests?: boolean;
  includeOptionals?: boolean;
}

export interface GenerateExternalServiceMapOutput {
  status: 'success' | 'partial' | 'error';
  map: {
    generatedAt: string;
    projectPath: string;
    projectType: string;
    externalServices: Array<{
      adapterId: string;
      name: string;
      category: string;
      status: 'configured' | 'referenced' | 'missing';
      envVars: string[];
      files: string[];
    }>;
    missingIntegrations: string[];
    envVarGroups: Array<{
      name: string;
      variables: Array<{
        name: string;
        required: boolean;
        sensitive: boolean;
      }>;
    }>;
    testCoverage: Array<{
      integration: string;
      covered: boolean;
    }>;
    risks: Array<{
      category: string;
      severity: string;
      title: string;
      mitigation?: string;
    }>;
  };
  summary: {
    totalExternalServices: number;
    configuredServices: number;
    missingServices: number;
    overallRiskLevel: string;
    testCoveragePercent: number;
  };
}

export const generateExternalServiceMapPrompt = {
  name: 'generate_external_service_map',
  description: 'Generate a comprehensive map of all external service integrations in a project including S3, Stripe, Supabase, PostgreSQL, Telegram, Resend, and more. Shows configuration status, missing integrations, environment variables, test coverage, and risk assessment.',

  arguments: [
    {
      name: 'projectPath',
      description: 'Path to the project to analyze (absolute path)',
      required: true,
    },
    {
      name: 'outputFormat',
      description: 'Output format: json (default), markdown, or mermaid',
      required: false,
      default: 'json',
    },
    {
      name: 'includeTests',
      description: 'Include test files in analysis (default: true)',
      required: false,
      default: 'true',
    },
    {
      name: 'includeOptionals',
      description: 'Include optional dependencies in analysis (default: true)',
      required: false,
      default: 'true',
    },
  ],

  getActionPlan: (input: GenerateExternalServiceMapInput): string => {
    const format = input.outputFormat || 'json';

    return `
# Generate External Service Map Action Plan

## Project: ${input.projectPath}
## Output Format: ${format}

## Phase 1: Project Scanning
1. Scan src/ directory for source files
2. Scan config/ for configuration files
3. Scan .env.example or .env for environment variables
4. ${input.includeTests !== false ? 'Scan tests/ directory for test files' : 'Skip test files'}

## Phase 2: External Service Detection
1. Search for imports of external service SDKs:
   - @aws-sdk/client-s3, @aws-sdk/s3-request-presigner (S3)
   - stripe, @stripe/stripe-js (Stripe)
   - @supabase/supabase-js (Supabase)
   - pg, pg-pool (PostgreSQL)
   - resend (Resend)
   - grammny, @grammyjs/conversations (Telegram)
   - clerk, @clerk/clerk-sdk-node (Clerk)
   - next-auth (NextAuth)
2. Detect service configuration by env var patterns
3. Check for adapter implementations in src/adapters/

## Phase 3: Configuration Analysis
1. Extract required env vars for each service
2. Check if env vars are present in .env or .env.example
3. Determine configuration status:
   - configured: env vars present and service detected in code
   - referenced: service detected in code but missing env vars
   - missing: service adapter not implemented but recommended

## Phase 4: File Mapping
1. Map each service to files that use it
2. Identify service initialization files
3. Identify service configuration files
4. Find test files for each service

## Phase 5: Risk Assessment
1. Identify missing error handling
2. Identify missing retry logic
3. Identify missing healthchecks
4. Identify missing test coverage
5. Assess credential management security

## Phase 6: Environment Variable Grouping
Group env vars by service:
- AWS credentials and region
- Stripe keys and webhook secrets
- Supabase URL and keys
- Database connection strings
- Auth provider credentials
- Notification service credentials

## Phase 7: Output Generation

### JSON Format
Complete machine-readable structure with all details.

### Markdown Format
Human-readable document organized by:
- Summary
- External Services (with status)
- Missing Integrations
- Environment Variables
- Test Coverage
- Risks and Mitigations

### Mermaid Format
Visual diagram showing:
- Service relationships
- Data flow
- Authentication dependencies

## Stop Conditions - ALWAYS ASK FOR CONFIRMATION:
- Before generating documentation that will overwrite existing files
- If project path is not a valid directory

## Auto-Continue Conditions:
- All analysis steps run read-only
- Output is printed to console or written to specified file
- No modifications to project files
`;
  },
};

export default generateExternalServiceMapPrompt;
