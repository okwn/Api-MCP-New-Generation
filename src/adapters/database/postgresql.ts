import { ExternalAdapter } from '../types.js';

export const postgresqlAdapter: ExternalAdapter = {
  id: 'postgresql',
  name: 'PostgreSQL',
  category: 'database',
  compatibility: 'production-ready',

  serviceInfo: {
    name: 'PostgreSQL',
    description: 'PostgreSQL is a powerful, open source object-relational database system known for reliability, feature robustness, and performance.',
    useCases: [
      'Transactional data storage',
      'Complex queries and analytics',
      'JSON data storage (JSONB)',
      'Geospatial data (PostGIS)',
      'Full-text search',
      'Time-series data',
    ],
    whenToPrefer: [
      'Need ACID compliance and strong transactions',
      'Complex relational data with joins',
      'Need for custom functions and stored procedures',
      'JSON data with query capabilities',
      'PostGIS for geospatial applications',
      'Strong community and ecosystem',
    ],
    website: 'https://www.postgresql.org/',
    documentationUrl: 'https://www.postgresql.org/docs/',
  },

  envVars: [
    {
      name: 'DATABASE_HOST',
      description: 'PostgreSQL server hostname or IP address',
      required: true,
      example: 'localhost or 127.0.0.1',
      defaultValue: 'localhost',
    },
    {
      name: 'DATABASE_PORT',
      description: 'PostgreSQL server port number',
      required: true,
      defaultValue: '5432',
      example: '5432',
    },
    {
      name: 'DATABASE_NAME',
      description: 'Name of the database to connect to',
      required: true,
      example: 'myapp_development',
    },
    {
      name: 'DATABASE_USER',
      description: 'Database username',
      required: true,
      example: 'postgres',
    },
    {
      name: 'DATABASE_PASSWORD',
      description: 'Database password',
      required: true,
      sensitive: true,
    },
    {
      name: 'DATABASE_URL',
      description: 'Full connection string (alternative to individual vars)',
      required: false,
      example: 'postgresql://user:password@localhost:5432/dbname',
      sensitive: true,
    },
    {
      name: 'DATABASE_SSL',
      description: 'Enable SSL connection',
      required: false,
      defaultValue: 'false',
    },
  ],

  envVarSecrets: ['DATABASE_PASSWORD', 'DATABASE_URL'],

  setupSteps: [
    {
      order: 1,
      title: 'Install PostgreSQL',
      description: 'Install PostgreSQL server on your machine or server',
      command: 'brew install postgresql@15 # macOS',
      estimatedTime: '10 minutes',
    },
    {
      order: 2,
      title: 'Start PostgreSQL Service',
      description: 'Start the PostgreSQL service',
      command: 'brew services start postgresql@15 # macOS',
      estimatedTime: '1 minute',
    },
    {
      order: 3,
      title: 'Create Database',
      description: 'Create a new database for your application',
      command: 'createdb myapp_development',
      estimatedTime: '1 minute',
    },
    {
      order: 4,
      title: 'Create User',
      description: 'Create a database user with appropriate permissions',
      command: 'psql -c "CREATE USER myapp WITH PASSWORD \'password\';"',
      estimatedTime: '1 minute',
    },
    {
      order: 5,
      title: 'Grant Privileges',
      description: 'Grant necessary privileges to the user for the database',
      command: 'psql -c "GRANT ALL PRIVILEGES ON DATABASE myapp_development TO myapp;"',
      estimatedTime: '1 minute',
    },
  ],

  setupNotes: [
    'Consider using connection pooling (PgBouncer) for production',
    'Enable SSL in production environments',
    'Configure appropriate max_connections setting',
    'Consider using schemas to organize database objects',
  ],

  testStrategy: {
    unitTests: [
      'Query builders and ORM operations',
      'Data validation and transformation',
      'Migration scripts',
      'Schema definitions',
    ],
    integrationTests: [
      'CRUD operations',
      'Transaction handling',
      'Connection pooling',
      'Migration execution',
      'Foreign key constraints',
    ],
    mockStrategy: 'Use test containers or in-memory databases (SQLite) for unit tests',
    fixtures: ['test-data.sql', 'migrations/'],
  },

  verification: [
    {
      type: 'connection-test',
      description: 'Test database connection',
      command: 'psql "postgresql://user:password@localhost:5432/dbname" -c "SELECT 1;"',
    },
    {
      type: 'smoke-test',
      description: 'Run a simple query to verify full stack works',
      command: 'psql "postgresql://user:password@localhost:5432/dbname" -c "SELECT version();"',
    },
  ],

  failureModes: [
    {
      symptom: 'Connection refused',
      cause: 'PostgreSQL not running or wrong host/port',
      solution: 'Verify PostgreSQL is running and DATABASE_HOST/DATABASE_PORT are correct',
      severity: 'critical',
    },
    {
      symptom: 'Authentication failed',
      cause: 'Invalid username or password',
      solution: 'Verify DATABASE_USER and DATABASE_PASSWORD are correct',
      severity: 'critical',
    },
    {
      symptom: 'Database does not exist',
      cause: 'Database not created or wrong name',
      solution: 'Verify DATABASE_NAME exists, create if not: createdb dbname',
      severity: 'high',
    },
    {
      symptom: 'Too many connections',
      cause: 'Exceeded max_connections limit',
      solution: 'Use connection pooling or increase max_connections',
      severity: 'high',
    },
    {
      symptom: 'SSL connection errors',
      cause: 'SSL configuration mismatch',
      solution: 'Verify DATABASE_SSL setting matches server requirements',
      severity: 'medium',
    },
    {
      symptom: 'Deadlock detected',
      cause: 'Concurrent transactions conflicting',
      solution: 'Reorder table operations. Use SELECT FOR UPDATE with consistent ordering.',
      severity: 'medium',
    },
    {
      symptom: 'relation does not exist',
      cause: 'Migrations not run',
      solution: 'Run database migrations: npm run db:migrate',
      severity: 'high',
    },
  ],

  troubleshooting: {
    connectionIssues: {
      'ECONNREFUSED': 'PostgreSQL not running. Start with: brew services start postgresql@15',
      'authentication failed': 'Check DATABASE_USER and DATABASE_PASSWORD. Verify pg_hba.conf authentication method.',
      'database does not exist': 'Create database: createdb dbname or psql -c "CREATE DATABASE dbname"',
    },
    performance: {
      'slow queries': 'Use EXPLAIN ANALYZE to profile. Add indexes for WHERE clause columns.',
      'too many connections': 'Use PgBouncer for connection pooling. Reduce pool max size.',
      'deadlock': 'Reorder operations in transactions. Access tables in consistent order.',
    },
  },

  localCaveats: {
    limitations: [
      'Each developer needs PostgreSQL installed',
      'Database state persists between test runs',
    ],
    requiredServices: ['PostgreSQL server running locally'],
    dockerComposeExample: `postgresql:
  image: postgres:15-alpine
  ports:
    - "5432:5432"
  environment:
    POSTGRES_DB: myapp_development
    POSTGRES_USER: postgres
    POSTGRES_PASSWORD: postgres
  volumes:
    - postgres_data:/var/lib/postgresql/data`,
    emulationOptions: ['PostgreSQL in Docker', 'Supabase local development'],
  },

  productionCaveats: {
    requirements: [
      'Enable SSL/TLS for all connections',
      'Configure connection pooling (PgBouncer)',
      'Set up appropriate max_connections',
      'Configure statement_timeout',
    ],
    monitoring: [
      'Monitor connection pool usage',
      'Track slow queries',
      'Monitor disk usage',
      'Set up alerting for connection exhaustion',
    ],
    scalingConsiderations: [
      'Use read replicas for read scaling',
      'Connection pooling essential for horizontal scaling',
      'Consider partitioning for large tables',
      'Use PgBouncer or similar for connection management',
    ],
    securityConsiderations: [
      'Never expose database directly to internet',
      'Use SSL connections always',
      'Follow principle of least privilege for users',
      'Regular security updates',
      'Encrypt sensitive data at rest',
    ],
    backupStrategy: 'Use pg_dump for backups + point-in-time recovery with WAL',
  },

  integrationTemplate: {
    packageName: 'pg',
    imports: [
      "import { Pool } from 'pg';",
      "import { drizzle } from 'drizzle-orm/node-postgres';",
      "import * as schema from './schema';",
    ],
    clientSetup: `import { Pool } from 'pg';

export const pool = new Pool({
  host: process.env.DATABASE_HOST || 'localhost',
  port: parseInt(process.env.DATABASE_PORT || '5432'),
  database: process.env.DATABASE_NAME!,
  user: process.env.DATABASE_USER!,
  password: process.env.DATABASE_PASSWORD!,
  ssl: process.env.DATABASE_SSL === 'true' ? { rejectUnauthorized: false } : false,
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
});

// For Drizzle ORM
export const db = drizzle(pool, { schema });`,
    basicUsage: `// Direct query
const result = await pool.query('SELECT * FROM users WHERE id = $1', [userId]);

// With Drizzle ORM
const user = await db.select().from(schema.users).where(eq(schema.users.id, userId));

// Transaction
const client = await pool.connect();
try {
  await client.query('BEGIN');
  await client.query('INSERT INTO orders (...) VALUES (...)', [...]);
  await client.query('COMMIT');
} catch (e) {
  await client.query('ROLLBACK');
  throw e;
} finally {
  client.release();
}`,
    envExample: `# PostgreSQL Configuration
DATABASE_HOST=localhost
DATABASE_PORT=5432
DATABASE_NAME=myapp_development
DATABASE_USER=postgres
DATABASE_PASSWORD=secretpassword
DATABASE_SSL=false`,
  },

  // Healthcheck configuration
  healthcheck: {
    endpoint: '/health/db',
    description: 'Returns database connection status, latency, and version',
    critical: true,
  },

  // Migration structure
  migrationStructure: {
    tableName: 'schema_migrations',
    columns: ['id (VARCHAR)', 'name (VARCHAR)', 'applied_at (TIMESTAMP)'],
    pattern: 'Timestamp-based: YYYYMMDDHHMMSS_description',
    example: '20240315120000_create_users_table',
  },

  // Reference to implementation module
  implementationModule: './implementations/database/postgresql-repository.js',
};

export default postgresqlAdapter;
