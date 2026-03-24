/**
 * Diagnose Local API Failure Prompt
 *
 * Guided workflow for diagnosing why a local API server fails to start
 * or returns errors. Systematic diagnostic approach.
 */

export interface DiagnoseLocalApiFailureInput {
  projectPath: string;
  symptom?: string;
  errorLog?: string;
}

export interface DiagnoseLocalApiFailureOutput {
  status: 'success' | 'partial' | 'error';
  diagnosis: {
    rootCause?: string;
    category: 'configuration' | 'dependency' | 'code' | 'network' | 'permissions' | 'unknown';
  };
  checks: Array<{
    name: string;
    status: 'pass' | 'fail' | 'warning';
    details?: string;
  }>;
  solutions: Array<{
    step: number;
    action: string;
    command?: string;
    filesToCheck?: string[];
  }>;
  blockers: string[];
}

export const diagnoseLocalApiFailurePrompt = {
  name: 'diagnose_local_api_failure',
  description: 'Diagnose why a local API server fails to start or returns errors. Performs systematic checks for configuration, dependencies, code issues, and network problems.',

  arguments: [
    {
      name: 'projectPath',
      description: 'Path to the API project with the failure (absolute path)',
      required: true,
    },
    {
      name: 'symptom',
      description: "Description of the failure (e.g., 'server won\\'t start', 'returns 500 on /users')",
      required: false,
    },
    {
      name: 'errorLog',
      description: 'Error log output if available (paste error message)',
      required: false,
    },
  ],

  getActionPlan: (input: DiagnoseLocalApiFailureInput): string => {
    return `
# Diagnose Local API Failure Action Plan

## Project: ${input.projectPath}
## Reported Symptom: ${input.symptom || 'Not specified'}
## Error Log: ${input.errorLog ? '\n```\n' + input.errorLog + '\n```' : 'Not provided'}

## Diagnostic Phase 1: Environment Checks

### Check 1.1: Environment Variables
- Verify .env file exists
- Verify all required env vars are set
- Verify env var types (strings vs numbers)
- Check for typos in env var names
- Verify port number is valid (1024-65535)

### Check 1.2: Dependencies
- Run: npm ls (or pnpm ls)
- Check for missing packages
- Check for version conflicts
- Check for peer dependency warnings

### Check 1.3: Node Version
- Verify Node.js version meets requirements
- Check engines field in package.json
- Check .nvmrc or .node-version file

## Diagnostic Phase 2: Code Analysis

### Check 2.1: Entry Point
- Verify src/index.ts or src/server.ts exists
- Verify main field in package.json points to correct file
- Verify TypeScript compiles without errors: npx tsc --noEmit

### Check 2.2: Import Errors
- Check for circular dependencies
- Verify all import paths use correct extensions (.js for ESM)
- Check for missing file extensions in imports
- Verify barrel exports (index.ts) exist

### Check 2.3: Middleware Chain
- Verify middleware added in correct order
- Check for middleware that might be blocking (e.g., auth before public routes)
- Verify error handler is last in chain

## Diagnostic Phase 3: Network & Ports

### Check 3.1: Port Availability
- Verify port is not already in use: lsof -i :3000 (or netstat)
- Try different port if conflict detected
- Check if firewall is blocking

### Check 3.2: Host Binding
- Verify server binds to 0.0.0.0 (not just localhost)
- Check for IPv6 vs IPv4 issues

## Diagnostic Phase 4: Runtime Errors

### Check 4.1: Database Connection
- If using database, verify connection string is correct
- Verify database is running
- Check connection pooling settings
- Test connection manually

### Check 4.2: External Services
- If using external services (Stripe, S3, etc.), verify credentials
- Check if service is down (status pages)
- Verify network can reach external services

### Check 4.3: File System
- Verify write permissions for logs/
- Check if required directories exist
- Verify upload directories exist and are writable

## Diagnostic Phase 5: Error Log Analysis

### If error contains "Cannot find module":
- Identify the module name
- Run npm install <module-name>
- Check if it's a TypeScript compilation issue

### If error contains "Connection refused":
- Verify server is actually listening
- Check port number matches
- Check host binding

### If error contains "EADDRINUSE":
- Port is already in use
- Kill existing process or use different port

### If error contains "MongoDB/SQL error":
- Database connection issue
- Verify DATABASE_URL
- Check database is running
- Verify schema is up to date

### If error contains "Stripe/S3 error":
- External service credentials issue
- Verify env vars are correct
- Check if using wrong key (test vs live)

## Common Solutions

### Solution 1: Missing Dependencies
Command: npm install

### Solution 2: Clear Cache
Commands:
- rm -rf node_modules/.cache
- npm rebuild

### Solution 3: Port Conflict
Either: kill $(lsof -t -i:3000)
Or: Change port in .env

### Solution 4: Reset Environment
1. Delete node_modules
2. Delete package-lock.json
3. Run npm install

## Stop Conditions - ASK FOR CONFIRMATION:
- Before running destructive commands (rm -rf, etc.)
- Before killing processes
- Before modifying configuration files

## Auto-Continue Conditions:
- Read-only diagnostic commands can run automatically
- File existence checks
- Log analysis
- Configuration validation
`;
  },
};

export default diagnoseLocalApiFailurePrompt;
