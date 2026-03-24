import { ExternalAdapter } from '../types.js';

export const openapiAdapter: ExternalAdapter = {
  id: 'openapi',
  name: 'OpenAPI Tools',
  category: 'infrastructure',
  compatibility: 'production-ready',

  serviceInfo: {
    name: 'OpenAPI Tools',
    description: 'OpenAPI Specification (OAS) is a standard format for describing REST APIs. OpenAPI tools enable code generation, documentation, validation, and API exploration.',
    useCases: [
      'API documentation generation',
      'Client SDK generation',
      'Server stub generation',
      'API validation',
      'Contract testing',
      'Mock server generation',
    ],
    whenToPrefer: [
      'Building REST APIs that need documentation',
      'Want to generate client libraries',
      'Need API contract testing',
      'Want to validate API responses',
      'Building SDKs for public APIs',
    ],
    website: 'https://www.openapis.org/',
    documentationUrl: 'https://spec.openapis.org/oas/latest.html',
  },

  envVars: [
    {
      name: 'OPENAPI_SPEC_PATH',
      description: 'Path to OpenAPI specification file',
      required: false,
      defaultValue: './openapi.json',
      example: './docs/openapi.yaml',
    },
    {
      name: 'OPENAPI_OUTPUT_DIR',
      description: 'Directory for generated code',
      required: false,
      defaultValue: './generated',
      example: './src/generated',
    },
    {
      name: 'OPENAPI_GENERATOR_CLI',
      description: 'OpenAPI Generator CLI version',
      required: false,
      defaultValue: 'latest',
    },
  ],

  setupSteps: [
    {
      order: 1,
      title: 'Create OpenAPI Specification',
      description: 'Write OpenAPI 3.x specification for your API',
      estimatedTime: '30 minutes',
    },
    {
      order: 2,
      title: 'Install OpenAPI Generator',
      description: 'Install the generator CLI',
      command: 'npm install -g @openapitools/openapi-generator-cli',
      estimatedTime: '5 minutes',
    },
    {
      order: 3,
      title: 'Validate Specification',
      description: 'Validate your OpenAPI spec',
      command: 'npx @redocly/cli validate openapi.yaml',
      estimatedTime: '5 minutes',
    },
    {
      order: 4,
      title: 'Generate Client (Optional)',
      description: 'Generate TypeScript client',
      command: 'openapi-generator-cli generate -i openapi.yaml -g typescript-fetch -o ./generated/client',
      estimatedTime: '10 minutes',
    },
  ],

  setupNotes: [
    'Use Swagger Editor for visual specification editing',
    'Keep spec in YAML for better version control',
    'Use $ref for reusable components',
    'Consider using Spectral for style guidelines',
  ],

  testStrategy: {
    unitTests: [
      'OpenAPI spec validation',
      'Schema validation logic',
      'Generated code compilation',
    ],
    integrationTests: [
      'Validate API responses against spec',
      'Contract tests between client and server',
      'Test all endpoints from spec',
    ],
    mockStrategy: 'Use Prism mock server from OpenAPI spec',
    fixtures: ['openapi.test.yaml'],
  },

  verification: [
    {
      type: 'smoke-test',
      description: 'Validate OpenAPI spec',
      command: 'npx @redocly/cli validate openapi.yaml',
    },
    {
      type: 'connection-test',
      description: 'Start mock server',
      command: 'npx @stoplight/prism mock openapi.yaml',
    },
  ],

  failureModes: [
    {
      symptom: 'Invalid OpenAPI spec',
      cause: 'Syntax errors or incorrect structure',
      solution: 'Use validator and fix all errors',
      severity: 'critical',
    },
    {
      symptom: 'Generator errors',
      cause: 'Unsupported features or wrong template',
      solution: 'Check generator compatibility; use supported features',
      severity: 'medium',
    },
    {
      symptom: 'Outdated generated code',
      cause: 'Spec changed but not regenerated',
      solution: 'Set up CI to regenerate on spec changes',
      severity: 'low',
    },
  ],

  localCaveats: {
    limitations: [
      'Generated code may need manual tweaks',
      'Some generators have bugs or limited templates',
    ],
    requiredServices: ['Node.js for CLI tools'],
    emulationOptions: ['Use Prism for mocking', 'Use external validators'],
  },

  productionCaveats: {
    requirements: [
      'Keep OpenAPI spec in version control',
      'Automate code generation in CI/CD',
      'Use semantic versioning for spec changes',
    ],
    monitoring: [
      'Track API breaking changes with diffs',
      'Monitor generated code quality',
    ],
    scalingConsiderations: [
      'Large specs can be slow to generate',
      'Consider splitting large specs into parts',
    ],
    securityConsiderations: [
      'Don\'t commit sensitive info in spec',
      'Remove internal endpoints from public spec',
      'Use server variables for environment-specific URLs',
    ],
  },

  integrationTemplate: {
    packageName: '@openapitools/openapi-generator-cli',
    imports: [
      "import { Client } from './generated/client';",
    ],
    clientSetup: `// Generated client setup (example for typescript-fetch)
import { Configuration, OpenAPI } from './generated/client';

const config = new Configuration({
  basePath: process.env.API_BASE_URL || 'http://localhost:3000',
  headers: {
    'Authorization': \`Bearer \${process.env.API_TOKEN}\`,
  },
});

export const apiClient = new OpenAPI(config);

// Direct fetch usage
async function callApi<T>(endpoint: string, options?: RequestInit): Promise<T> {
  const response = await fetch(\`\${config.basePath}\${endpoint}\`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...config.headers,
      ...options?.headers,
    },
  });

  if (!response.ok) {
    throw new Error(\`API Error: \${response.status}\`);
  }

  return response.json();
}`,
    basicUsage: `# OpenAPI spec example (openapi.yaml)
openapi: 3.0.3
info:
  title: My API
  version: 1.0.0
paths:
  /users:
    get:
      summary: List users
      responses:
        '200':
          description: Success
          content:
            application/json:
              schema:
                type: array
                items:
                  $ref: '#/components/schemas/User'

components:
  schemas:
    User:
      type: object
      properties:
        id:
          type: string
        email:
          type: string

# Generate client
openapi-generator-cli generate \\
  -i openapi.yaml \\
  -g typescript-fetch \\
  -o ./generated/client

# Start mock server
npx @stoplight/prism mock openapi.yaml

# Validate spec
npx @redocly/cli validate openapi.yaml`,
    envExample: `# OpenAPI Configuration
OPENAPI_SPEC_PATH=./openapi.yaml
OPENAPI_OUTPUT_DIR=./generated
OPENAPI_GENERATOR_CLI=latest`,
  },
};

export default openapiAdapter;
