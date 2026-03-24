import { ExternalAdapter } from '../types.js';

export const mysqlAdapter: ExternalAdapter = {
  id: 'mysql',
  name: 'MySQL',
  category: 'database',
  compatibility: 'production-ready',

  serviceInfo: {
    name: 'MySQL',
    description: 'MySQL is the world\'s most popular open source database, known for speed, reliability, and ease of use. Particularly strong in web applications and LAMP stack deployments.',
    useCases: [
      'Web application data storage',
      'Content management systems',
      'E-commerce platforms',
      'Logging and analytics',
      'Session storage',
      'Data warehousing',
    ],
    whenToPrefer: [
      'Building LAMP/LEMP stack applications',
      'Need for MariaDB compatibility',
      'Large community and hosting support',
      'Simple CRUD operations with high volume',
      'WordPress and popular CMS platforms',
    ],
    website: 'https://www.mysql.com/',
    documentationUrl: 'https://dev.mysql.com/doc/',
  },

  envVars: [
    {
      name: 'DATABASE_HOST',
      description: 'MySQL server hostname or IP address',
      required: true,
      example: 'localhost',
      defaultValue: 'localhost',
    },
    {
      name: 'DATABASE_PORT',
      description: 'MySQL server port number',
      required: true,
      defaultValue: '3306',
      example: '3306',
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
      example: 'root',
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
      example: 'mysql://user:password@localhost:3306/dbname',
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
      title: 'Install MySQL',
      description: 'Install MySQL server on your machine',
      command: 'brew install mysql # macOS',
      estimatedTime: '10 minutes',
    },
    {
      order: 2,
      title: 'Start MySQL Service',
      description: 'Start the MySQL service',
      command: 'brew services start mysql # macOS',
      estimatedTime: '1 minute',
    },
    {
      order: 3,
      title: 'Secure Installation (Optional)',
      description: 'Run security script to set root password and remove test DB',
      command: 'mysql_secure_installation',
      estimatedTime: '5 minutes',
    },
    {
      order: 4,
      title: 'Create Database',
      description: 'Create a new database for your application',
      command: 'mysql -u root -p -e "CREATE DATABASE myapp_development;"',
      estimatedTime: '1 minute',
    },
    {
      order: 5,
      title: 'Create User',
      description: 'Create a database user with appropriate privileges',
      command: 'mysql -u root -p -e "CREATE USER \'myapp\'@\'localhost\' IDENTIFIED BY \'password\';"',
      estimatedTime: '1 minute',
    },
  ],

  setupNotes: [
    'Use MySQL 8.0+ for better security and performance',
    'Configure innodb_buffer_pool_size appropriately',
    'Use connection pooling for production',
    'Enable query cache considerations for MySQL 5.7 (deprecated in 8.0)',
  ],

  testStrategy: {
    unitTests: [
      'Query builders',
      'Data validation',
      'Migration scripts',
      'Schema definitions',
    ],
    integrationTests: [
      'CRUD operations',
      'Transaction handling',
      'Connection pooling',
      'Foreign key constraints',
      'Index usage',
    ],
    mockStrategy: 'Use MySQL in Docker container for integration tests',
    fixtures: ['test-data.sql', 'migrations/'],
  },

  verification: [
    {
      type: 'connection-test',
      description: 'Test database connection',
      command: 'mysql -u user -p -e "SELECT 1;"',
    },
    {
      type: 'smoke-test',
      description: 'Check MySQL version and status',
      command: 'mysql -u user -p -e "SELECT version();"',
    },
  ],

  failureModes: [
    {
      symptom: 'Connection refused',
      cause: 'MySQL not running or wrong host/port',
      solution: 'Verify MySQL is running and DATABASE_HOST/DATABASE_PORT are correct',
      severity: 'critical',
    },
    {
      symptom: 'Access denied',
      cause: 'Invalid username/password or user not allowed from this host',
      solution: 'Verify credentials and user has permission to connect from your host',
      severity: 'critical',
    },
    {
      symptom: 'Unknown database',
      cause: 'Database does not exist',
      solution: 'Verify DATABASE_NAME exists, create if not',
      severity: 'high',
    },
    {
      symptom: 'Too many connections',
      cause: 'Connection limit reached',
      solution: 'Use connection pooling or increase max_connections',
      severity: 'high',
    },
    {
      symptom: 'Table locked',
      cause: 'Long-running queries or transactions',
      solution: 'Wait for locks to release or optimize queries',
      severity: 'medium',
    },
  ],

  localCaveats: {
    limitations: [
      'MySQL service must be running',
      'Different SQL dialect than PostgreSQL',
    ],
    requiredServices: ['MySQL server running locally'],
    dockerComposeExample: `mysql:
  image: mysql:8.0
  ports:
    - "3306:3306"
  environment:
    MYSQL_ROOT_PASSWORD: rootpassword
    MYSQL_DATABASE: myapp_development
    MYSQL_USER: myapp
    MYSQL_PASSWORD: password
  volumes:
    - mysql_data:/var/lib/mysql`,
    emulationOptions: ['MySQL in Docker', 'MariaDB (MySQL-compatible)'],
  },

  productionCaveats: {
    requirements: [
      'Enable SSL/TLS for connections',
      'Configure connection pooling',
      'Set appropriate max_connections',
      'Configure innodb settings for workload',
    ],
    monitoring: [
      'Monitor query performance',
      'Track connection usage',
      'Monitor disk I/O',
      'Set up slow query logging',
    ],
    scalingConsiderations: [
      'Use read replicas for read scaling',
      'Connection pooling essential',
      'Consider partitioning for large tables',
      'MySQL Group Replication for HA',
    ],
    securityConsiderations: [
      'Never expose MySQL to internet directly',
      'Use SSL connections',
      'Follow least privilege principle',
      'Regular security updates',
      'Disable remote root login',
    ],
    backupStrategy: 'mysqldump for backups + binlog for point-in-time recovery',
  },

  integrationTemplate: {
    packageName: 'mysql2',
    imports: [
      "import mysql from 'mysql2/promise';",
      "import { drizzle } from 'drizzle-orm/mysql2';",
    ],
    clientSetup: `import mysql from 'mysql2/promise';

export const pool = mysql.createPool({
  host: process.env.DATABASE_HOST || 'localhost',
  port: parseInt(process.env.DATABASE_PORT || '3306'),
  database: process.env.DATABASE_NAME!,
  user: process.env.DATABASE_USER!,
  password: process.env.DATABASE_PASSWORD!,
  ssl: process.env.DATABASE_SSL === 'true' ? {} : undefined,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
});

// For Drizzle ORM
export const db = drizzle(pool);`,
    basicUsage: `// Direct query
const [rows] = await pool.execute('SELECT * FROM users WHERE id = ?', [userId]);

// With Drizzle ORM
const user = await db.select().from(users).where(eq(users.id, userId));

// Transaction
const connection = await pool.getConnection();
try {
  await connection.beginTransaction();
  await connection.execute('INSERT INTO orders (...) VALUES (...)', [...]);
  await connection.commit();
} catch (e) {
  await connection.rollback();
  throw e;
} finally {
  connection.release();
}`,
    envExample: `# MySQL Configuration
DATABASE_HOST=localhost
DATABASE_PORT=3306
DATABASE_NAME=myapp_development
DATABASE_USER=root
DATABASE_PASSWORD=secretpassword
DATABASE_SSL=false`,
  },
};

export default mysqlAdapter;
