# Known Limitations

**Date:** 2026-03-24
**Version:** 1.0.0

---

## Implementation Limitations

### 1. Missing External Dependencies

**Description:** Implementation classes for several external services cannot be imported or used because their npm packages are not installed.

**Affected Adapters:**
- AWS S3 Storage (`@aws-sdk/client-s3`, `@aws-sdk/s3-request-presigner`, `@aws-sdk/lib-storage`)
- Stripe Payments (`stripe`)
- PostgreSQL (`pg`, `@types/pg`)
- Supabase (`@supabase/supabase-js`)
- Resend Email (`resend`)
- Telegram Bot (`grammy`, `@grammyjs/conversations`)

**Impact:** Attempting to use these adapters will result in `Module not found` errors at runtime.

**Workaround:** Install the required packages:
```bash
npm install pg @supabase/supabase-js resendgrammy @aws-sdk/client-s3 @aws-sdk/s3-request-presigner @aws-sdk/lib-storage stripe
```

---

### 2. React JSX Support

**Description:** The Resend email adapter includes JSX/React support for email templates, but `@types/react` is not installed.

**Impact:** TypeScript compilation fails for files using React.createElement or JSX syntax in email templates.

**Workaround:** Install React types if using React Email templates:
```bash
npm install @types/react
```

Note: This only affects type checking, not runtime behavior if React is already available.

---

### 3. Node.js Buffer Global

**Description:** Several implementation files use Node.js `Buffer` global, which may not be recognized depending on the TypeScript configuration.

**Affected Files:**
- `src/adapters/implementations/storage/s3-storage.ts`
- `src/adapters/implementations/messaging/resend-email.ts`
- `src/adapters/implementations/messaging/telegram-bot.ts`
- `src/adapters/implementations/payments/stripe-webhook-handler.ts`

**Impact:** TypeScript compilation may fail if `lib` in tsconfig doesn't include `"ES2015"` or higher.

**Workaround:** Ensure tsconfig includes appropriate lib settings:
```json
{
  "compilerOptions": {
    "lib": ["ES2020", "DOM"]
  }
}
```

---

### 4. ESM Module Compatibility

**Description:** The project uses ESM modules (`.js` extensions in imports, `"type": "module"` in package.json), but some parts of the codebase may have issues with ESM-only packages.

**Impact:** Some npm packages that are CommonJS-only may not work without additional configuration.

**Known Issues:**
- `dotenv` requires special import: `import 'dotenv/config'` instead of `import dotenv; dotenv.config()`

---

## Functional Limitations

### 5. HTTP Adapter Only Supports GET/POST in Helper Methods

**Description:** The `HttpAdapter` class has helper methods (`get`, `post`, `put`, `patch`, `delete`) but they determine HTTP method by parsing the URL string rather than accepting a method parameter.

**Impact:**
- Cannot test specific HTTP methods with the helper methods
- Method is inferred from URL (e.g., URL containing "POST" will use POST)

**Workaround:** Use `httpAdapter.request()` directly with explicit method in endpoint config.

---

### 6. Adapter Registry getAll() Missing

**Description:** The `AdapterRegistry` interface did not have a `getAll()` method, causing TypeScript errors in `api-integration-map.ts`.

**Status:** FIXED - Added `getAll()` method to `AdapterRegistry` interface and implementation.

---

### 7. Test Result Type Conflict

**Description:** `TestResult` was defined in both `types.ts` and `test-runner.ts`, causing export conflicts.

**Status:** FIXED - Renamed to `TestRunResult` in `test-runner.ts`.

---

### 8. No Pagination Support in API Integration Map

**Description:** The `generate_api_integration_map` function scans source files but has no pagination for large projects.

**Impact:** Very large projects (>10,000 files) may experience performance issues or memory exhaustion.

**Workaround:** Use `includeTests: false` and `includeOptionals: false` for large projects to reduce scanning scope.

---

### 9. Mermaid Diagram Format Limited

**Description:** The `formatAsMermaid()` output produces diagrams that may not render correctly in all Markdown viewers.

**Impact:** The Mermaid output is best viewed in GitHub, GitLab, or VS Code Markdown Preview.

---

### 10. Webhook Testing Requires Stripe CLI

**Description:** Local webhook testing for Stripe requires the Stripe CLI to be installed and configured.

**Impact:** Without Stripe CLI, webhook testing cannot be performed locally.

**Requirements:**
- Stripe CLI installed: `brew install stripe/stripe-cli/stripe` (macOS) or `npm install -g stripe-cli`
- Stripe account with webhook endpoint configured
- `stripe listen` running to forward webhooks

---

## Test Coverage Limitations

### 11. Integration Tests Use Incorrect Server Pattern

**Description:** Integration tests attempt to call `server.requestHandler()` directly, but the MCP server doesn't expose this method publicly.

**Impact:** All 15 integration tests fail with `server.requestHandler is not a function`.

**Status:** Known issue - integration tests need to be rewritten to use proper MCP transport mocking.

---

### 12. No Smoke Tests Script

**Description:** `npm run test:smoke` is not defined in package.json.

**Impact:** Cannot run smoke tests using the npm script.

**Workaround:** Run smoke tests directly:
```bash
npx vitest run tests/smoke
```

---

### 13. Validation Tests Use Private APIs

**Description:** Unit tests in `validation.test.ts` access internal state of `HealthValidator` class.

**Impact:** Tests may break if internal implementation changes.

---

### 14. Project Detection Heuristics

**Description:** Project type detection in `integration-analyzer.ts` uses heuristics that may be inaccurate for edge cases.

**Known Edge Cases:**
- Monorepo detection may fail if `apps/api` doesn't contain typical Express/Fastify structure
- Package manager detection relies on file existence checks which may be slow for large node_modules

---

## Security Limitations

### 15. No Authentication on MCP Server

**Description:** The MCP server accepts all connections with no authentication.

**Impact:** Anyone with access to the stdio transport can execute any tool.

**Note:** MCP protocol does not currently define a standard auth mechanism. Authentication should be handled at the transport layer (e.g., SSH, secure container).

---

### 16. No Input Sanitization for File Paths

**Description:** File system operations in tools like `generate_api_integration_map` and `create_api_service` don't sanitize file paths.

**Impact:** Path traversal attacks possible if a malicious project path is provided.

**Example Attack:**
```
projectPath="/tmp/../../../etc/passwd"
```

**Workaround:** Validate that all paths stay within expected directories.

---

### 17. Secrets in Memory

**Description:** Environment variables containing secrets are loaded into process memory but not cleared.

**Impact:** Secrets may remain in memory longer than necessary.

**Note:** This is a limitation of Node.js itself. Consider using secret managers for production.

---

### 18. No Rate Limiting

**Description:** No rate limiting on tool invocations.

**Impact:** Malicious or buggy clients could overwhelm the server.

---

## Documentation Limitations

### 19. Incomplete Adapter Documentation

**Description:** Some adapters are fully documented (AWS S3, Stripe) while others are minimal stubs (Cloudflare R2, Auth0).

**Impact:** Inconsistent user experience when using `get_adapter_config` tool.

---

### 20. No API Documentation for MCP Endpoints

**Description:** The MCP server's request/response format is not documented.

**Impact:** Developers cannot easily create custom MCP clients.

---

### 21. Prompt Catalog Examples Limited

**Description:** The `docs/prompt-catalog.md` includes usage examples for Claude Code, OpenCode, and Codex CLI but doesn't cover all possible invocation patterns.

---

## Platform Limitations

### 22. Windows Path Handling

**Description:** Some file path operations use Unix-style paths which may cause issues on Windows.

**Impact:** Tools may fail on Windows with path-related errors.

**Known Issues:**
- Path joining in `local-api-runner.ts` may not work correctly on Windows
- Temp directory usage (`/tmp`) is Unix-specific

---

### 23. Shell Command Compatibility

**Description:** Several tools spawn shell commands that are Unix-specific (`lsof`, `pkill`, shell process handling).

**Impact:** Tools may not work correctly on Windows or macOS in some cases.

---

### 24. Node.js Version Dependency

**Description:** The project requires a modern Node.js version with ESM support.

**Minimum Version:** Node.js 18.0+ (for `fetch` global and ESM improvements)

**Impact:** Older Node.js versions will fail to run the server.

---

## Performance Limitations

### 25. No Streaming Support

**Description:** Large outputs (like API integration maps for big projects) are returned as complete strings.

**Impact:** Memory usage may be high for large projects.

---

### 26. No Caching

**Description:** Project scanning in `generate_api_integration_map` doesn't cache results.

**Impact:** Repeated scans of the same project are wasteful.

---

### 27. Glob Pattern Performance

**Description:** `scanSourceFiles()` in `api-integration-map.ts` uses `**/*.ts` patterns which can be slow for large codebases.

**Impact:** Initial project scan may take several seconds for large monorepos.

---

## Tool-Specific Limitations

### 28. generate_api_integration_map - No Watch Mode

**Description:** The tool performs a one-time scan and doesn't watch for file changes.

**Impact:** Users must re-run the tool to get updated results.

---

### 29. create_api_service - No Rollback

**Description:** If service creation fails partway through, there's no automatic rollback.

**Impact:** Partial service creation may leave the project in an inconsistent state.

---

### 30. run_api_tests - No Parallel Execution

**Description:** Tests run sequentially, not in parallel.

**Impact:** Test execution may be slower than necessary on multi-core machines.

---

## Future Considerations

These are known limitations that may be addressed in future versions:

1. **Native ESM-only packages:** Add support for packages that are ESM-only
2. **Pagination/Lazy Loading:** Add for large project scanning
3. **Caching Layer:** Redis or in-memory cache for scan results
4. **Webhook Simulation:** Built-in webhook testing without external CLI
5. **GraphQL Support:** Add GraphQL API support alongside REST
6. **gRPC Support:** Add gRPC service generation
7. **Multi-project Workspace:** Handle multiple projects in single workspace
8. **Secret Manager Integration:** HashiCorp Vault, AWS Secrets Manager, etc.
