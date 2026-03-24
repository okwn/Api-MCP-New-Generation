import { ExternalAdapter } from '../types.js';

export const supabaseDbAdapter: ExternalAdapter = {
  id: 'supabase-db',
  name: 'Supabase Database',
  category: 'database',
  compatibility: 'production-ready',

  serviceInfo: {
    name: 'Supabase Database',
    description: 'Supabase is an open source Firebase alternative providing a complete backend including PostgreSQL database, authentication, real-time subscriptions, storage, and edge functions.',
    useCases: [
      'Mobile and web application backends',
      'Real-time data subscriptions',
      'User authentication integration',
      'Full-stack serverless applications',
      'Rapid prototyping',
      'Startups needing quick backend setup',
    ],
    whenToPrefer: [
      'Need database + auth + storage together',
      'Want Firebase alternative with SQL',
      'Need real-time subscriptions out of the box',
      'Want managed PostgreSQL with easy setup',
      'Need instant APIs from database schema',
    ],
    website: 'https://supabase.com/',
    documentationUrl: 'https://supabase.com/docs',
  },

  envVars: [
    {
      name: 'SUPABASE_URL',
      description: 'Supabase project URL',
      required: true,
      example: 'https://xxxxx.supabase.co',
      sensitive: false,
    },
    {
      name: 'SUPABASE_ANON_KEY',
      description: 'Supabase anonymous (public) key',
      required: true,
      example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
      sensitive: true,
    },
    {
      name: 'SUPABASE_SERVICE_ROLE_KEY',
      description: 'Supabase service role key (keep secret!)',
      required: true,
      example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
      sensitive: true,
    },
    {
      name: 'SUPABASE_DB_PASSWORD',
      description: 'PostgreSQL database password (for direct connection)',
      required: false,
      sensitive: true,
    },
  ],

  envVarSecrets: ['SUPABASE_ANON_KEY', 'SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_DB_PASSWORD'],

  setupSteps: [
    {
      order: 1,
      title: 'Create Supabase Account',
      description: 'Sign up at supabase.com and create a new project',
      estimatedTime: '5 minutes',
    },
    {
      order: 2,
      title: 'Get API Keys',
      description: 'Navigate to Settings > API and copy the URL and keys',
      estimatedTime: '2 minutes',
    },
    {
      order: 3,
      title: 'Configure Database Schema',
      description: 'Use Supabase Studio or psql to create tables and RLS policies',
      estimatedTime: '30 minutes',
    },
    {
      order: 4,
      title: 'Set up Realtime (Optional)',
      description: 'Enable realtime for specific tables in Database > Replication',
      estimatedTime: '5 minutes',
    },
  ],

  setupNotes: [
    'Supabase provides instant REST and GraphQL APIs from your schema',
    'Enable Row Level Security (RLS) on all tables by default',
    'Use Supabase Auth for integrated authentication',
    'Real-time subscriptions built-in for enabled tables',
  ],

  testStrategy: {
    unitTests: [
      'RLS policy evaluation',
      'Database function logic',
      'Trigger behavior',
      'Data validation constraints',
    ],
    integrationTests: [
      'CRUD operations via Supabase client',
      'RLS policy enforcement',
      'Auth flow integration',
      'Real-time subscription triggers',
    ],
    mockStrategy: 'Use Supabase local CLI (`supabase start`) for testing',
    fixtures: ['test-data.sql', 'migrations/'],
  },

  verification: [
    {
      type: 'connection-test',
      description: 'Test connection using Supabase client',
      command: 'curl "https://<project>.supabase.co/rest/v1/" -H "apikey: <anon-key>"',
    },
    {
      type: 'smoke-test',
      description: 'Query the database to verify access',
      command: 'supabase db execute -f test-query.sql',
    },
  ],

  failureModes: [
    {
      symptom: 'Connection failed',
      cause: 'Invalid URL or API keys',
      solution: 'Verify SUPABASE_URL and keys are correct',
      severity: 'critical',
    },
    {
      symptom: 'RLS policy denied',
      cause: 'User not authenticated or policy blocking access',
      solution: 'Check RLS policies and ensure proper authentication',
      severity: 'high',
    },
    {
      symptom: 'Rate limit exceeded',
      cause: 'Too many requests to API',
      solution: 'Implement request batching or upgrade plan',
      severity: 'medium',
    },
    {
      symptom: 'Real-time not working',
      cause: 'Realtime not enabled on table',
      solution: 'Enable replication for the table in Supabase Dashboard',
      severity: 'medium',
    },
  ],

  localCaveats: {
    limitations: [
      'Local development requires Supabase CLI',
      'Some features like edge functions need deployment',
      'Auth email templates need configuration',
    ],
    requiredServices: ['Supabase CLI (`npm install -g supabase`)'],
    dockerComposeExample: `supabase:
  image: supabase/postgres:15.1.0.147
  ports:
    - "54322:5432"
  environment:
    POSTGRES_DB: postgres
    POSTGRES_PASSWORD: postgres
    POSTGRES_HOST_PASSWORD: postgres
  volumes:
    - supabase_db_data:/var/lib/postgresql/data`,
    emulationOptions: ['Supabase CLI local development', 'Direct PostgreSQL connection'],
  },

  productionCaveats: {
    requirements: [
      'Configure RLS policies for all tables',
      'Set up proper auth email templates',
      'Configure network security settings',
    ],
    monitoring: [
      'Use Supabase Dashboard for metrics',
      'Monitor database size and usage',
      'Track API usage per table',
    ],
    scalingConsiderations: [
      'Supabase manages scaling automatically',
      'Consider compute add-ons for higher traffic',
      'Use connection pooling via Supabase',
    ],
    securityConsiderations: [
      'Never expose SERVICE_ROLE_KEY',
      'Always use RLS policies',
      'Validate JWT tokens from Supabase Auth',
      'Use column-level security for sensitive data',
    ],
    backupStrategy: 'Supabase provides automated backups (check your plan)',
  },

  integrationTemplate: {
    packageName: '@supabase/supabase-js',
    imports: [
      "import { createClient } from '@supabase/supabase-js';",
    ],
    clientSetup: `import { createClient } from '@supabase/supabase-js';

export const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_ANON_KEY!,
  {
    auth: {
      persistSession: process.env.NODE_ENV !== 'test',
      autoRefreshToken: true,
    },
    realtime: {
      params: {
        eventsPerSecond: 10,
      },
    },
  }
);

// Admin client for server-side operations
export const supabaseAdmin = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  {
    auth: {
      persistSession: false,
    },
  }
);`,
    basicUsage: `// Fetch data (uses RLS)
const { data, error } = await supabase
  .from('posts')
  .select('*, author:users(name)')
  .eq('published', true);

// Insert data
const { data, error } = await supabase
  .from('posts')
  .insert({ title: 'Hello', author_id: user.id })
  .select()
  .single();

// Real-time subscription
const channel = supabase
  .channel('posts')
  .on('postgres_changes', { event: '*', schema: 'public', table: 'posts' }, handleChange)
  .subscribe();

// Auth
const { data, error } = await supabase.auth.signInWithPassword({
  email: 'user@example.com',
  password: 'password',
});`,
    envExample: `# Supabase Configuration
SUPABASE_URL=https://xxxxx.supabase.co
SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
SUPABASE_SERVICE_ROLE_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
SUPABASE_DB_PASSWORD=your-db-password`,
  },

  // Type generation
  typeGeneration: {
    command: 'npx supabase gen types typescript --project-id your-project-id > src/types/database.generated.ts',
    localCommand: 'npx supabase gen types typescript --local > src/types/database.generated.ts',
    description: 'Generate TypeScript types from your database schema',
    notes: [
      'Run after database schema changes',
      'Include in CI/CD pipeline',
      'Types reflect current RLS policies',
    ],
  },

  // Local development
  localDev: {
    cliCommands: [
      'supabase start - Start local Supabase instance',
      'supabase stop - Stop local instance',
      'supabase status - Show local instance URLs and keys',
      'supabase db push - Push schema changes to local',
      'supabase db reset - Reset local database',
      'supabase functions serve - Serve edge functions locally',
    ],
    envDefaults: {
      SUPABASE_URL: 'http://localhost:54321',
      SUPABASE_ANON_KEY: '<from supabase status>',
      SUPABASE_SERVICE_ROLE_KEY: '<from supabase status>',
    },
  },

  // Reference to implementation module
  implementationModule: './implementations/database/supabase-client.js',
};

export default supabaseDbAdapter;
