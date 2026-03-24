import * as fs from 'fs';
import * as path from 'path';
import { logger } from './logger.js';
import { successResult, StructuredResult } from './results.js';

export interface EnvTemplateConfig {
  projectPath: string;
  serviceName: string;
  port: number;
  generateAll?: boolean;
}

export interface GeneratedEnvTemplates extends StructuredResult {
  data: {
    templates: Array<{
      envType: string;
      filePath: string;
      variables: Array<{
        name: string;
        required: boolean;
        example: string;
        description: string;
      }>;
    }>;
    files: string[];
  };
}

interface EnvVariable {
  name: string;
  required: boolean;
  example: string;
  description: string;
}

interface EnvTemplate {
  name: string;
  description: string;
  variables: EnvVariable[];
}

const BASE_VARIABLES: EnvVariable[] = [
  {
    name: 'NODE_ENV',
    required: true,
    example: 'development',
    description: 'Node environment (development, test, staging, production)',
  },
  {
    name: 'PORT',
    required: true,
    example: '3000',
    description: 'Server port number',
  },
  {
    name: 'LOG_LEVEL',
    required: false,
    example: 'info',
    description: 'Logging level (debug, info, warn, error)',
  },
];

const LOCAL_VARIABLES: EnvVariable[] = [
  ...BASE_VARIABLES,
  {
    name: 'CORS_ORIGIN',
    required: false,
    example: 'http://localhost:3000',
    description: 'CORS allowed origin for local development',
  },
];

const TEST_VARIABLES: EnvVariable[] = [
  ...BASE_VARIABLES,
  {
    name: 'TEST_API_KEY',
    required: false,
    example: 'test-key-123',
    description: 'API key for test environment',
  },
  {
    name: 'MOCK_EXTERNAL_SERVICES',
    required: false,
    example: 'true',
    description: 'Whether to mock external services in tests',
  },
];

const STAGING_VARIABLES: EnvVariable[] = [
  ...BASE_VARIABLES,
  {
    name: 'API_KEY',
    required: true,
    example: 'sk_staging_xxxx',
    description: 'API key for staging environment',
  },
  {
    name: 'EXTERNAL_SERVICE_URL',
    required: false,
    example: 'https://api.staging.example.com',
    description: 'External service URL for staging',
  },
  {
    name: 'DATABASE_URL',
    required: false,
    example: 'postgresql://user:pass@host:5432/db',
    description: 'Database connection string',
  },
  {
    name: 'CORS_ORIGIN',
    required: false,
    example: 'https://staging.example.com',
    description: 'CORS allowed origin for staging',
  },
  {
    name: 'LOG_LEVEL',
    required: false,
    example: 'info',
    description: 'Logging level',
  },
  {
    name: 'ENABLE_REQUEST_LOGGING',
    required: false,
    example: 'true',
    description: 'Enable detailed request logging',
  },
];

const PRODUCTION_VARIABLES: EnvVariable[] = [
  ...BASE_VARIABLES,
  {
    name: 'API_KEY',
    required: true,
    example: 'sk_prod_xxxx',
    description: 'API key for production (keep secret)',
  },
  {
    name: 'EXTERNAL_SERVICE_URL',
    required: true,
    example: 'https://api.example.com',
    description: 'External service URL for production',
  },
  {
    name: 'DATABASE_URL',
    required: true,
    example: 'postgresql://user:pass@host:5432/db',
    description: 'Database connection string',
  },
  {
    name: 'CORS_ORIGIN',
    required: true,
    example: 'https://app.example.com',
    description: 'CORS allowed origin for production',
  },
  {
    name: 'LOG_LEVEL',
    required: false,
    example: 'warn',
    description: 'Logging level (warn in production)',
  },
  {
    name: 'ENABLE_REQUEST_LOGGING',
    required: false,
    example: 'false',
    description: 'Disable detailed request logging in production',
  },
  {
    name: 'RATE_LIMIT_REQUESTS',
    required: false,
    example: '100',
    description: 'Maximum requests per minute per IP',
  },
  {
    name: 'RATE_LIMIT_WINDOW_MS',
    required: false,
    example: '60000',
    description: 'Rate limit window in milliseconds',
  },
];

const TEMPLATES: EnvTemplate[] = [
  { name: 'local', description: 'Local development environment', variables: LOCAL_VARIABLES },
  { name: 'test', description: 'Test environment', variables: TEST_VARIABLES },
  { name: 'staging', description: 'Staging environment', variables: STAGING_VARIABLES },
  { name: 'production', description: 'Production environment', variables: PRODUCTION_VARIABLES },
];

export class EnvTemplateGenerator {
  async generate(config: EnvTemplateConfig): Promise<GeneratedEnvTemplates> {
    const actions: StructuredResult['actions'] = [];
    const generatedTemplates: GeneratedEnvTemplates['data']['templates'] = [];
    const files: string[] = [];

    logger.info('Generating environment templates', { config });

    actions.push({
      type: 'env:init',
      description: 'Starting environment template generation',
      timestamp: new Date().toISOString(),
    });

    const templatesToGenerate = config.generateAll
      ? TEMPLATES
      : TEMPLATES.filter(t => ['local', 'test'].includes(t.name));

    for (const template of templatesToGenerate) {
      const fileName = template.name === 'local' ? '.env' : `.env.${template.name}`;
      const filePath = path.join(config.projectPath, fileName);

      const content = this.generateEnvFile(template.variables, config.port, config.serviceName);
      fs.writeFileSync(filePath, content);
      files.push(fileName);

      generatedTemplates.push({
        envType: template.name,
        filePath,
        variables: template.variables,
      });

      actions.push({
        type: 'env:created',
        description: `Generated ${fileName} template`,
        timestamp: new Date().toISOString(),
      });
    }

    // Generate .env.example (combined template)
    const examplePath = path.join(config.projectPath, '.env.example');
    const allVars = [...LOCAL_VARIABLES, ...PRODUCTION_VARIABLES]
      .filter((v, i, arr) => arr.findIndex(x => x.name === v.name) === i);
    const exampleContent = this.generateEnvFile(allVars, config.port, config.serviceName);
    fs.writeFileSync(examplePath, exampleContent);
    files.push('.env.example');

    actions.push({
      type: 'env:example',
      description: 'Generated .env.example template',
      timestamp: new Date().toISOString(),
    });

    // Generate .gitignore entry for env files
    const gitignorePath = path.join(config.projectPath, '.gitignore');
    let gitignoreContent = '';
    if (fs.existsSync(gitignorePath)) {
      gitignoreContent = fs.readFileSync(gitignorePath, 'utf-8');
    }
    if (!gitignoreContent.includes('.env')) {
      gitignoreContent += '\n# Environment files\n.env\n.env.local\n.env.*.local\n';
      fs.writeFileSync(gitignorePath, gitignoreContent);
      actions.push({
        type: 'gitignore:updated',
        description: 'Updated .gitignore to exclude env files',
        timestamp: new Date().toISOString(),
      });
    }

    logger.info('Environment templates generated', { fileCount: files.length });

    return {
      ...successResult(
        {
          templates: generatedTemplates,
          files,
        },
        {
          message: `Generated ${files.length} environment templates`,
          actions,
          nextSteps: [
            {
              action: 'Copy .env.example to .env and fill in values',
              reason: 'Environment-specific values need to be configured',
              priority: 'high',
            },
            {
              action: 'Never commit .env files to version control',
              reason: 'Contains sensitive information',
              priority: 'high',
            },
          ],
        }
      ),
    };
  }

  private generateEnvFile(
    variables: EnvVariable[],
    defaultPort: number,
    serviceName: string
  ): string {
    const header = `# ${serviceName} Environment Configuration
# Generated by api-mcp-new-generation
# DO NOT COMMIT THIS FILE TO VERSION CONTROL

`;

    const sections: string[] = [];
    let currentSection = '';

    for (const variable of variables) {
      const section = this.getSection(variable.name);
      if (section !== currentSection) {
        currentSection = section;
        sections.push(`\n# ${section}\n`);
      }

      const defaultValue = this.getDefaultValue(variable.name, defaultPort);
      const comment = `# ${variable.description}${variable.required ? ' (REQUIRED)' : ''}`;
      const line = `${variable.name}=${defaultValue}`;

      sections.push(`${comment}\n${line}\n`);
    }

    return header + sections.join('');
  }

  private getSection(variableName: string): string {
    if (['PORT', 'NODE_ENV', 'LOG_LEVEL'].includes(variableName)) {
      return 'Server Configuration';
    }
    if (variableName.startsWith('CORS_')) {
      return 'CORS Configuration';
    }
    if (variableName.startsWith('DATABASE_')) {
      return 'Database Configuration';
    }
    if (variableName.startsWith('EXTERNAL_')) {
      return 'External Services';
    }
    if (variableName.startsWith('RATE_LIMIT_')) {
      return 'Rate Limiting';
    }
    if (variableName.startsWith('TEST_') || variableName.startsWith('MOCK_')) {
      return 'Test Configuration';
    }
    if (['API_KEY', 'TEST_API_KEY'].includes(variableName)) {
      return 'Authentication';
    }
    if (variableName.startsWith('ENABLE_')) {
      return 'Feature Flags';
    }
    return 'Application';
  }

  private getDefaultValue(variableName: string, defaultPort: number): string {
    switch (variableName) {
      case 'NODE_ENV':
        return 'development';
      case 'PORT':
        return String(defaultPort);
      case 'LOG_LEVEL':
        return 'info';
      case 'CORS_ORIGIN':
        return '*';
      case 'MOCK_EXTERNAL_SERVICES':
        return 'true';
      case 'ENABLE_REQUEST_LOGGING':
        return 'true';
      case 'RATE_LIMIT_REQUESTS':
        return '100';
      case 'RATE_LIMIT_WINDOW_MS':
        return '60000';
      default:
        return '';
    }
  }

  getTemplateVariables(envType: 'local' | 'test' | 'staging' | 'production'): EnvVariable[] {
    const template = TEMPLATES.find(t => t.name === envType);
    return template ? template.variables : [];
  }

  getAllTemplates(): EnvTemplate[] {
    return TEMPLATES;
  }
}

export const envTemplateGenerator = new EnvTemplateGenerator();
