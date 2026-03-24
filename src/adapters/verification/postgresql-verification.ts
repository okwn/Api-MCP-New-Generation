import { PostgresRepository, PostgresConfig } from '../implementations/database/postgresql-repository.js';

export interface PostgresVerificationResult {
  success: boolean;
  connectionValid: boolean;
  version?: string;
  latencyMs: number;
  schemaAccessible: boolean;
  writeTestPassed: boolean;
  transactionTestPassed: boolean;
  errors: string[];
  details: {
    host: string;
    port: number;
    database: string;
  };
}

export async function verifyPostgresqlAdapter(
  config: PostgresConfig
): Promise<PostgresVerificationResult> {
  const repository = new PostgresRepository(config);
  const result: PostgresVerificationResult = {
    success: false,
    connectionValid: false,
    latencyMs: 0,
    schemaAccessible: false,
    writeTestPassed: false,
    transactionTestPassed: false,
    errors: [],
    details: {
      host: config.host,
      port: config.port,
      database: config.database,
    },
  };

  try {
    // 1. Health check
    const health = await repository.healthCheck();
    result.latencyMs = health.latencyMs;

    if (!health.healthy) {
      result.errors.push(`Connection failed: ${health.error}`);
      return result;
    }
    result.connectionValid = true;
    result.version = health.version;

    // 2. Check schema access
    const schemaResult = await repository.query(`
      SELECT schema_name
      FROM information_schema.schemata
      WHERE schema_name IN ('public', 'pg_catalog')
    `);
    result.schemaAccessible = schemaResult.rowCount > 0;

    if (!result.schemaAccessible) {
      result.errors.push('Cannot access public or pg_catalog schema');
      return result;
    }

    // 3. Test write capability with transaction
    await repository.transaction(async (client) => {
      // Create temp table
      await client.query(`
        CREATE TEMP TABLE __pg_verification__ (
          id SERIAL PRIMARY KEY,
          value TEXT NOT NULL,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
      `);

      // Insert test row
      await client.query(
        `INSERT INTO __pg_verification__ (value) VALUES ($1)`,
        ['test-value']
      );

      // Verify row was inserted
      const { rows } = await client.query(`SELECT * FROM __pg_verification__ WHERE value = $1`, [
        'test-value',
      ]);

      if (rows.length === 0) {
        throw new Error('Insert verification failed');
      }

      // Clean up within transaction
      await client.query(`DROP TABLE __pg_verification__`);
    });
    result.writeTestPassed = true;
    result.transactionTestPassed = true;

    result.success = true;
  } catch (error: any) {
    result.errors.push(error.message);
  } finally {
    await repository.close();
  }

  return result;
}

/**
 * PostgreSQL Troubleshooting Guide
 */
export const POSTGRESQL_TROUBLESHOOTING = {
  'ECONNREFUSED': {
    symptom: 'Connection refused',
    cause: 'PostgreSQL server is not running or port is blocked',
    solution: 'Verify PostgreSQL is running. Check host and port settings. For Docker, ensure port is exposed.',
  },
  'authentication failed': {
    symptom: 'Authentication failed',
    cause: 'Invalid username or password',
    solution: 'Verify DATABASE_USER and DATABASE_PASSWORD are correct. Check pg_hba.conf for authentication method.',
  },
  'database does not exist': {
    symptom: 'Database does not exist',
    cause: 'DATABASE_NAME is incorrect or database not created',
    solution: 'Create database with: CREATE DATABASE database_name; or verify DATABASE_NAME env var.',
  },
  'permission denied': {
    symptom: 'Permission denied for schema/table',
    cause: 'User lacks required privileges',
    solution: 'Grant permissions: GRANT ALL PRIVILEGES ON DATABASE dbname TO username;',
  },
  'relation does not exist': {
    symptom: 'Table/relation does not exist',
    cause: 'Migrations not run or wrong schema',
    solution: 'Run pending migrations. Check search_path includes your schema.',
  },
  'connection timeout': {
    symptom: 'Connection timeout',
    cause: 'Network issue or server not responding',
    solution: 'Check firewall rules. Verify host is reachable. Try increasing connectionTimeoutMillis.',
  },
  'too many connections': {
    symptom: 'too many connections',
    cause: 'Connection pool exhausted',
    solution: 'Reduce pool size or increase maxConnections. Close unused connections.',
  },
  'deadlock detected': {
    symptom: 'deadlock detected',
    cause: 'Two transactions waiting on each other',
    solution: 'Reorder table access in transactions. Use SELECT FOR UPDATE with consistent ordering.',
  },
};

export default verifyPostgresqlAdapter;
