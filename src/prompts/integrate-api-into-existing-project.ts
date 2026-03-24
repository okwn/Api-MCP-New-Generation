/**
 * Integrate API Into Existing Project Prompt
 *
 * Guided workflow for attaching an API layer to an existing project.
 * Detects project type and adapts integration strategy accordingly.
 */

export interface IntegrateApiIntoExistingProjectInput {
  projectPath: string;
  mode?: 'standalone-server' | 'monorepo-apps-api' | 'colocated' | 'external-backend' | 'auto';
  includeApiClient?: boolean;
  includeEnvExamples?: boolean;
}

export interface IntegrateApiIntoExistingProjectOutput {
  status: 'success' | 'partial' | 'error';
  detectedProjectType: string;
  integrationMode: string;
  files: Array<{
    path: string;
    action: 'created' | 'modified' | 'skipped';
    reason?: string;
  }>;
  endpoints: string[];
  envVarsRequired: string[];
  envVarsOptional: string[];
  blockers: string[];
}

export const integrateApiIntoExistingProjectPrompt = {
  name: 'integrate_api_into_existing_project',
  description: 'Attach an API service layer to an existing project. Detects project type and adapts integration strategy accordingly.',

  arguments: [
    {
      name: 'projectPath',
      description: 'Path to the existing project (absolute path)',
      required: true,
    },
    {
      name: 'mode',
      description: 'Integration mode: standalone-server, monorepo-apps-api, colocated, external-backend, or auto (detect automatically)',
      required: false,
      default: 'auto',
    },
    {
      name: 'includeApiClient',
      description: 'Generate client SDK for consuming the API (default: true)',
      required: false,
      default: 'true',
    },
    {
      name: 'includeEnvExamples',
      description: 'Generate .env.example files (default: true)',
      required: false,
      default: 'true',
    },
  ],

  getActionPlan: (input: IntegrateApiIntoExistingProjectInput): string => {
    const mode = input.mode || 'auto';

    return `
# Integrate API Into Existing Project Action Plan

## Project: ${input.projectPath}
## Mode: ${mode}

## Phase 1: Project Detection
1. Scan project structure to detect type:
   - Next.js (app router or pages router)
   - Remix
   - NestJS
   - Express/Fastify app
   - Raw Node.js
   - Other
2. Check existing package.json for dependencies
3. Detect existing API patterns (routes, controllers, etc.)
4. Identify environment variable patterns

## Phase 2: Integration Strategy

### If standalone-server:
- Create /packages/api or /api directory
- Setup as separate Express/Fastify app
- Configure proxy from main app to API

### If monorepo-apps-api:
- Create apps/api directory
- Share types package with other apps
- Configure workspace dependencies

### If colocated:
- Add routes, controllers, services to existing src/
- Merge with existing Express/Fastify app
- Avoid conflicts with existing middleware

### If external-backend:
- Generate API client SDK only
- Create integration helpers
- Document API contract

### If auto:
- Choose best mode based on detected project type
- Default to colocated if simple project
- Default to standalone-server for Next.js/Remix

## Phase 3: File Generation
1. Generate directory structure if missing
2. Create routes/index.ts with route registration
3. Create base controller and service patterns
4. ${input.includeApiClient !== false ? 'Create API client in src/lib/api-client.ts' : 'Skip API client'}
5. ${input.includeEnvExamples !== false ? 'Create .env.example with all required variables' : 'Skip .env.example'}

## Phase 4: Connection Points
1. Identify where to mount API routes
2. Add middleware if needed (auth, validation)
3. Setup CORS for client access
4. Configure proxy if separate server

## Stop Conditions - ASK FOR CONFIRMATION:
- If detected project type is ambiguous (confirm detected type vs manual select)
- If integration mode choices conflict with existing structure (confirm proceed vs choose different mode)
- If existing API patterns might conflict (show what will be modified)

## Auto-Continue Conditions:
- Missing directories will be created
- Existing files will be backed up before modification
- Dependencies will be added to package.json
`;
  },
};

export default integrateApiIntoExistingProjectPrompt;
