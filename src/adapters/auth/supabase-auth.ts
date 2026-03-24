import { ExternalAdapter } from '../types.js';

export const supabaseAuthAdapter: ExternalAdapter = {
  id: 'supabase-auth',
  name: 'Supabase Auth',
  category: 'auth',
  compatibility: 'production-ready',

  serviceInfo: {
    name: 'Supabase Auth',
    description: 'Supabase Auth provides a complete authentication system including email/password, social logins (OAuth), magic links, and session management with built-in JWT handling.',
    useCases: [
      'Email/password authentication',
      'Social login (Google, GitHub, Facebook, etc.)',
      'Magic link email authentication',
      'Phone/SMS authentication',
      'User session management',
      'Row Level Security integration',
    ],
    whenToPrefer: [
      'Already using Supabase for database/storage',
      'Need built-in RLS integration for auth',
      'Want OAuth providers without complex setup',
      'Need magic link authentication',
      'Want managed user sessions',
    ],
    website: 'https://supabase.com/auth',
    documentationUrl: 'https://supabase.com/docs/guides/auth',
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
      description: 'Supabase anonymous key for client',
      required: true,
      example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
      sensitive: true,
    },
    {
      name: 'SUPABASE_SERVICE_ROLE_KEY',
      description: 'Service role key for admin operations',
      required: true,
      example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
      sensitive: true,
    },
  ],

  envVarSecrets: ['SUPABASE_ANON_KEY', 'SUPABASE_SERVICE_ROLE_KEY'],

  setupSteps: [
    {
      order: 1,
      title: 'Configure Auth Providers',
      description: 'Enable desired auth methods in Supabase Dashboard > Authentication > Providers',
      estimatedTime: '15 minutes',
    },
    {
      order: 2,
      title: 'Set Site URL and Redirect URLs',
      description: 'Configure allowed redirect URLs for OAuth and magic links',
      estimatedTime: '5 minutes',
    },
    {
      order: 3,
      title: 'Configure Email Templates',
      description: 'Customize confirmation, magic link, and reset password emails',
      estimatedTime: '10 minutes',
    },
    {
      order: 4,
      title: 'Set up OAuth (if using)',
      description: 'Configure OAuth app credentials from each provider',
      estimatedTime: '20 minutes',
    },
  ],

  setupNotes: [
    'Enable email confirmation for production',
    'Configure rate limiting to prevent abuse',
    'Use Row Level Security policies for user data access',
    'Implement proper error handling for auth failures',
  ],

  testStrategy: {
    unitTests: [
      'Auth helper functions',
      'Session validation logic',
      'Password requirements validation',
    ],
    integrationTests: [
      'Sign up flow',
      'Sign in with different providers',
      'Magic link flow',
      'Session management',
      'Logout and token invalidation',
    ],
    mockStrategy: 'Use Supabase local CLI or mock auth in unit tests',
    fixtures: ['test-users.json'],
  },

  verification: [
    {
      type: 'smoke-test',
      description: 'Test user signup',
      command: 'curl -X POST "https://<project>.supabase.co/auth/v1/signup" -H "apikey: <key>" -H "Content-Type: application/json" -d \'{"email":"test@example.com","password":"password"}\'',
    },
    {
      type: 'connection-test',
      description: 'List providers to verify configuration',
      command: 'curl "https://<project>.supabase.co/auth/v1/providers" -H "apikey: <key>"',
    },
  ],

  failureModes: [
    {
      symptom: 'OAuth redirect error',
      cause: 'Redirect URL not configured in Supabase',
      solution: 'Add exact redirect URL in Dashboard > Authentication > URL Configuration',
      severity: 'high',
    },
    {
      symptom: 'Email not sent',
      cause: 'Email provider not configured or rate limited',
      solution: 'Check email provider settings, configure custom SMTP if needed',
      severity: 'medium',
    },
    {
      symptom: 'Session expired',
      cause: 'JWT expired and refresh failed',
      solution: 'Implement proper session refresh handling in client',
      severity: 'medium',
    },
    {
      symptom: 'User not found',
      cause: 'User deleted but client has old session',
      solution: 'Clear local session and re-authenticate',
      severity: 'low',
    },
  ],

  localCaveats: {
    limitations: [
      'OAuth flows require real provider apps for testing',
      'Email sending may not work in local dev',
    ],
    requiredServices: ['Supabase CLI for local dev'],
    emulationOptions: ['Supabase local CLI', 'Mock auth in tests'],
  },

  productionCaveats: {
    requirements: [
      'Enable email confirmation for sensitive apps',
      'Configure custom SMTP for reliable email',
      'Set up rate limiting',
    ],
    monitoring: [
      'Track auth attempts and failures',
      'Monitor active sessions per user',
      'Alert on suspicious login patterns',
    ],
    scalingConsiderations: [
      'Supabase handles auth scaling automatically',
      'Consider custom SMTP for high volume email',
    ],
    securityConsiderations: [
      'Never expose SERVICE_ROLE_KEY on client',
      'Always use RLS policies with user_id',
      'Implement proper logout (clear session)',
      'Use secure, httpOnly cookies for sessions',
      'Enable MFA for high-security applications',
    ],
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
      persistSession: typeof window !== 'undefined',
      autoRefreshToken: true,
      detectSessionInUrl: true, // For OAuth callback
    },
  }
);

// Admin client for user management
export const supabaseAdmin = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);`,
    basicUsage: `// Sign up
const { data, error } = await supabase.auth.signUp({
  email: 'user@example.com',
  password: 'password',
});

// Sign in
const { data, error } = await supabase.auth.signInWithPassword({
  email: 'user@example.com',
  password: 'password',
});

// OAuth sign in (Google)
const { data, error } = await supabase.auth.signInWithOAuth({
  provider: 'google',
  options: {
    redirectTo: 'https://app.example.com/callback',
  },
});

// Magic link
await supabase.auth.signInWithOtp({
  email: 'user@example.com',
});

// Get current session
const { data: { session } } = await supabase.auth.getSession();

// Listen to auth state changes
supabase.auth.onAuthStateChange((event, session) => {
  console.log('Auth event:', event);
});

// Sign out
await supabase.auth.signOut();

// Admin: Get user by ID
const { user } = await supabaseAdmin.auth.admin.getUserById(userId);

// Admin: List users
const { users } = await supabaseAdmin.auth.admin.listUsers();`,
    envExample: `# Supabase Auth Configuration
SUPABASE_URL=https://xxxxx.supabase.co
SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
SUPABASE_SERVICE_ROLE_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...`,
  },
};

export default supabaseAuthAdapter;
