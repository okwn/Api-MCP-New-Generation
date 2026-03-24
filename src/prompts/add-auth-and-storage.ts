/**
 * Add Auth and Storage Prompt
 *
 * Guided workflow for adding authentication and file storage to an API project.
 * Supports multiple auth providers and storage backends.
 */

export interface AddAuthAndStorageInput {
  projectPath: string;
  authProvider?: 'clerk' | 'supabase' | 'lucia' | 'nextauth' | 'custom-jwt';
  storageProvider?: 's3' | 'supabase-storage' | 'local';
  authEnvVars?: string[];
  storageEnvVars?: string[];
}

export interface AddAuthAndStorageOutput {
  status: 'success' | 'partial' | 'error';
  authConfigured: boolean;
  storageConfigured: boolean;
  files: Array<{
    path: string;
    action: 'created' | 'modified';
  }>;
  middlewareAdded: string[];
  envVarsRequired: string[];
  envVarsOptional: string[];
  setupSteps: Array<{
    order: number;
    title: string;
    command?: string;
  }>;
  blockers: string[];
}

export const addAuthAndStoragePrompt = {
  name: 'add_auth_and_storage',
  description: 'Add authentication and file storage capabilities to an API project. Supports Clerk, Supabase Auth, Lucia, NextAuth, or custom JWT for auth. Supports S3, Supabase Storage, or local filesystem for storage.',

  arguments: [
    {
      name: 'projectPath',
      description: 'Path to the API project (absolute path)',
      required: true,
    },
    {
      name: 'authProvider',
      description: 'Auth provider: clerk, supabase, lucia, nextauth, or custom-jwt',
      required: false,
      default: 'clerk',
    },
    {
      name: 'storageProvider',
      description: 'Storage provider: s3, supabase-storage, or local',
      required: false,
      default: 's3',
    },
    {
      name: 'authEnvVars',
      description: 'List of required auth environment variables (auto-detected if not provided)',
      required: false,
    },
    {
      name: 'storageEnvVars',
      description: 'List of required storage environment variables (auto-detected if not provided)',
      required: false,
    },
  ],

  getActionPlan: (input: AddAuthAndStorageInput): string => {
    const auth = input.authProvider || 'clerk';
    const storage = input.storageProvider || 's3';

    return `
# Add Auth and Storage Action Plan

## Project: ${input.projectPath}
## Auth Provider: ${auth}
## Storage Provider: ${storage}

## Phase 1: Auth Implementation

### Clerk
1. Install: @clerk/clerk-sdk-node
2. Create src/middleware/clerk.ts
3. Add auth middleware to protected routes
4. Create auth utilities: getAuth(), requireAuth()

### Supabase Auth
1. Install: @supabase/supabase-js
2. Create src/middleware/supabase-auth.ts
3. Setup JWT verification middleware
4. Create auth utilities with session management

### Lucia Auth
1. Install: lucia, @lucia-auth/adapter-drizzle
2. Create src/auth/ directory with Lucia setup
3. Create session middleware
4. Setup database adapters

### NextAuth
1. Install: next-auth
2. Create src/auth/ directory with NextAuth config
3. Create API route handler
4. Add session middleware

### Custom JWT
1. Create src/middleware/jwt.ts
2. Implement JWT sign/verify utilities
3. Create auth middleware with token extraction
4. Add refresh token logic

## Phase 2: Storage Implementation

### S3
1. Install: @aws-sdk/client-s3, @aws-sdk/s3-request-presigner
2. Create src/services/s3-storage.ts adapter
3. Add upload, download, delete operations
4. Implement presigned URLs for client uploads

### Supabase Storage
1. Install: @supabase/supabase-js
2. Create src/services/supabase-storage.ts adapter
3. Add bucket management
4. Add file operations with RLS considerations

### Local Storage
1. Create src/services/local-storage.ts
2. Configure upload directory
3. Add file serving endpoint
4. Implement basic security (filename sanitization)

## Phase 3: Middleware Registration
1. Add auth middleware to src/middleware/index.ts
2. Add storage service to src/services/index.ts
3. Register routes in main app

## Phase 4: Environment Variables
${auth === 'clerk' ? `
CLERK_PUBLISHABLE_KEY=pk_...
CLERK_SECRET_KEY=sk_...
CLERK_WEBHOOK_SECRET=your_clerk_webhook_secret_here` : ''}
${auth === 'supabase' ? `
SUPABASE_URL=https://xxx.supabase.co
SUPABASE_ANON_KEY=eyJ...
SUPABASE_SERVICE_ROLE_KEY=eyJ...` : ''}
${auth === 'lucia' ? `
DATABASE_URL=postgresql://...
` : ''}
${storage === 's3' ? `
AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=...
AWS_SECRET_ACCESS_KEY=...
S3_BUCKET_NAME=my-bucket` : ''}
${storage === 'supabase-storage' ? `
SUPABASE_URL=https://xxx.supabase.co
SUPABASE_ACCESS_TOKEN=...` : ''}

## Phase 5: Testing
1. Create auth unit tests
2. Create storage unit tests
3. Create integration tests for protected endpoints
4. Test file upload flow

## Stop Conditions - ASK FOR CONFIRMATION:
- If auth provider requires API keys not present (show required env vars, ask to continue without or abort)
- If storage provider credentials missing (show required env vars, ask to continue without or abort)
- If project already has auth/storage (confirm overwrite vs skip vs abort)

## Auto-Continue Conditions:
- Missing packages will be added to package.json
- Example .env entries will be added to .env.example
- Setup commands will be shown but not executed (user must run them)
`;
  },
};

export default addAuthAndStoragePrompt;
