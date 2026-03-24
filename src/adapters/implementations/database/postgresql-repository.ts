import { Pool, PoolClient, QueryResult, QueryResultRow } from 'pg';

export interface PostgresConfig {
  host: string;
  port: number;
  database: string;
  user: string;
  password: string;
  ssl?: boolean;
  maxConnections?: number;
  idleTimeoutMillis?: number;
  connectionTimeoutMillis?: number;
}

export interface Migration {
  id: string;
  name: string;
  up: string;
  down?: string;
}

export interface MigrationResult {
  applied: string[];
  failed: Array<{ id: string; error: string }>;
}

export interface HealthCheckResult {
  healthy: boolean;
  latencyMs: number;
  version?: string;
  error?: string;
}

export interface TransactionOptions {
  isolationLevel?: 'READ COMMITTED' | 'REPEATABLE READ' | 'SERIALIZABLE';
}

export class PostgresRepository {
  private pool: Pool;
  private migrations: Migration[] = [];
  private migrationsTable = 'schema_migrations';

  constructor(config: PostgresConfig) {
    this.pool = new Pool({
      host: config.host,
      port: config.port,
      database: config.database,
      user: config.user,
      password: config.password,
      ssl: config.ssl ? { rejectUnauthorized: false } : false,
      max: config.maxConnections || 20,
      idleTimeoutMillis: config.idleTimeoutMillis || 30000,
      connectionTimeoutMillis: config.connectionTimeoutMillis || 5000,
    });

    this.pool.on('error', (err) => {
      console.error('Unexpected PostgreSQL pool error:', err);
    });
  }

  /**
   * Execute a query
   */
  async query<T extends QueryResultRow = any>(
    text: string,
    params?: unknown[]
  ): Promise<QueryResult<T>> {
    return this.pool.query<T>(text, params);
  }

  /**
   * Get a client for transaction or complex operations
   */
  async getClient(): Promise<PoolClient> {
    return this.pool.connect();
  }

  /**
   * Execute a transaction with automatic rollback on error
   */
  async transaction<T>(
    callback: (client: PoolClient) => Promise<T>,
    options: TransactionOptions = {}
  ): Promise<T> {
    const client = await this.pool.connect();
    try {
      if (options.isolationLevel) {
        await client.query(`SET TRANSACTION ISOLATION LEVEL ${options.isolationLevel}`);
      }
      await client.query('BEGIN');
      const result = await callback(client);
      await client.query('COMMIT');
      return result;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  /**
   * Health check - returns connection status, latency, and version
   */
  async healthCheck(): Promise<HealthCheckResult> {
    const start = Date.now();
    try {
      const result = await this.pool.query('SELECT version()');
      return {
        healthy: true,
        latencyMs: Date.now() - start,
        version: result.rows[0]?.version,
      };
    } catch (error: any) {
      return {
        healthy: false,
        latencyMs: Date.now() - start,
        error: error.message,
      };
    }
  }

  /**
   * Ping the database - simple connectivity check
   */
  async ping(): Promise<boolean> {
    try {
      await this.pool.query('SELECT 1');
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Set migrations for this repository
   */
  setMigrations(migrations: Migration[]): void {
    this.migrations = migrations.sort((a, b) => a.id.localeCompare(b.id));
  }

  /**
   * Get migrations table name
   */
  getMigrationsTable(): string {
    return this.migrationsTable;
  }

  /**
   * Create migrations table if it doesn't exist
   */
  async ensureMigrationsTable(): Promise<void> {
    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS ${this.migrationsTable} (
        id VARCHAR(255) PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
  }

  /**
   * Run all pending migrations
   */
  async runMigrations(): Promise<MigrationResult> {
    await this.ensureMigrationsTable();

    const applied: string[] = [];
    const failed: Array<{ id: string; error: string }> = [];

    // Get already applied migrations
    const { rows } = await this.pool.query<{ id: string }>(
      `SELECT id FROM ${this.migrationsTable}`
    );
    const appliedIds = new Set(rows.map((r) => r.id));

    for (const migration of this.migrations) {
      if (appliedIds.has(migration.id)) continue;

      const client = await this.pool.connect();
      try {
        await client.query('BEGIN');
        await client.query(migration.up);
        await client.query(
          `INSERT INTO ${this.migrationsTable} (id, name) VALUES ($1, $2)`,
          [migration.id, migration.name]
        );
        await client.query('COMMIT');
        applied.push(migration.id);
      } catch (error: any) {
        await client.query('ROLLBACK');
        failed.push({ id: migration.id, error: error.message });
      } finally {
        client.release();
      }
    }

    return { applied, failed };
  }

  /**
   * Get list of applied migrations
   */
  async getAppliedMigrations(): Promise<Array<{ id: string; name: string; appliedAt: Date }>> {
    const { rows } = await this.pool.query<{ id: string; name: string; applied_at: Date }>(
      `SELECT id, name, applied_at FROM ${this.migrationsTable} ORDER BY id`
    );
    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      appliedAt: r.applied_at,
    }));
  }

  /**
   * Rollback a specific migration
   */
  async rollbackMigration(migrationId: string): Promise<void> {
    const migration = this.migrations.find((m) => m.id === migrationId);
    if (!migration) throw new Error(`Migration ${migrationId} not found`);
    if (!migration.down) throw new Error(`Migration ${migrationId} has no down migration`);

    await this.transaction(async (client) => {
      await client.query(migration.down!);
      await client.query(`DELETE FROM ${this.migrationsTable} WHERE id = $1`, [migrationId]);
    });
  }

  /**
   * Rollback last applied migration
   */
  async rollbackLastMigration(): Promise<string | null> {
    const { rows } = await this.pool.query<{ id: string; name: string }>(
      `SELECT id, name FROM ${this.migrationsTable} ORDER BY applied_at DESC LIMIT 1`
    );

    if (rows.length === 0) return null;

    const lastMigration = rows[0];
    await this.rollbackMigration(lastMigration.id);
    return lastMigration.id;
  }

  /**
   * Reset all migrations (run down on all, then up on all)
   */
  async resetMigrations(): Promise<void> {
    await this.ensureMigrationsTable();

    // Rollback all in reverse order
    const applied = await this.getAppliedMigrations();
    for (const migration of [...applied].reverse()) {
      const migrationDef = this.migrations.find((m) => m.id === migration.id);
      if (migrationDef?.down) {
        await this.rollbackMigration(migration.id);
      }
    }
  }

  /**
   * Get pool statistics
   */
  getPoolStats(): {
    total: number;
    idle: number;
    waiting: number;
  } {
    return {
      total: this.pool.totalCount,
      idle: this.pool.idleCount,
      waiting: this.pool.waitingCount,
    };
  }

  /**
   * Close the pool
   */
  async close(): Promise<void> {
    await this.pool.end();
  }
}

/**
 * Repository pattern example for User entity
 *
 * // repository/user-repository.ts
 * import { PostgresRepository, QueryResultRow } from './postgresql-repository';
 *
 * interface User extends QueryResultRow {
 *   id: string;
 *   email: string;
 *   name: string;
 *   created_at: Date;
 * }
 *
 * class UserRepository extends PostgresRepository {
 *   async findById(id: string): Promise<User | null> {
 *     const result = await this.query<User>(
 *       'SELECT * FROM users WHERE id = $1',
 *       [id]
 *     );
 *     return result.rows[0] || null;
 *   }
 *
 *   async findByEmail(email: string): Promise<User | null> {
 *     const result = await this.query<User>(
 *       'SELECT * FROM users WHERE email = $1',
 *       [email]
 *     );
 *     return result.rows[0] || null;
 *   }
 *
 *   async create(data: { email: string; name: string; passwordHash: string }): Promise<User> {
 *     const result = await this.query<User>(
 *       `INSERT INTO users (email, name, password_hash)
 *        VALUES ($1, $2, $3)
 *        RETURNING *`,
 *       [data.email, data.name, data.passwordHash]
 *     );
 *     return result.rows[0];
 *   }
 *
 *   async delete(id: string): Promise<boolean> {
 *     const result = await this.query(
 *       'DELETE FROM users WHERE id = $1',
 *       [id]
 *     );
 *     return (result.rowCount ?? 0) > 0;
 *   }
 * }
 *
 * // service/user-service.ts
 * class UserService {
 *   constructor(private repo: UserRepository) {}
 *
 *   async getUser(id: string) {
 *     return this.repo.findById(id);
 *   }
 *
 *   async createUser(data: { email: string; name: string; password: string }) {
 *     const existing = await this.repo.findByEmail(data.email);
 *     if (existing) {
 *       throw new Error('User already exists');
 *     }
 *     const passwordHash = await hashPassword(data.password);
 *     return this.repo.create({ ...data, passwordHash });
 *   }
 * }
 */

export default PostgresRepository;
