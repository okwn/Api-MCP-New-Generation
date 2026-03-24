import { ExternalAdapter } from '../types.js';

export const clerkAdapter: ExternalAdapter = {
  id: 'clerk',
  name: 'Clerk',
  category: 'auth',
  compatibility: 'production-ready',

  serviceInfo: {
    name: 'Clerk',
    description: 'Clerk is a developer-focused authentication platform providing pre-built UI components, SDKs for React and Next.js, and comprehensive user management with support for multiple authentication methods.',
    useCases: [
      'React/Next.js application authentication',
      'Multi-factor authentication (MFA/2FA)',
      'Social login with 20+ providers',
      'User management dashboard',
      'Organizations and multi-tenancy',
      'Custom login flows',
    ],
    whenToPrefer: [
      'Using React, Next.js, or Remix',
      'Need beautiful pre-built auth UI quickly',
      'Want built-in user management dashboard',
      'Need organizations/multi-tenancy support',
      'Want comprehensive MFA support',
    ],
    website: 'https://clerk.com/',
    documentationUrl: 'https://clerk.com/docs',
  },

  envVars: [
    {
      name: 'CLERK_PUBLISHABLE_KEY',
      description: 'Clerk publishable API key (safe to expose)',
      required: true,
      example: 'your_clerk_publishable_key_here',
      sensitive: false,
    },
    {
      name: 'CLERK_SECRET_KEY',
      description: 'Clerk secret key (keep server-side only)',
      required: true,
      sensitive: true,
      example: 'your_clerk_secret_key_here',
    },
    {
      name: 'CLERK_WEBHOOK_SECRET',
      description: 'Secret for verifying webhook signatures',
      required: false,
      sensitive: true,
    },
  ],

  envVarSecrets: ['CLERK_SECRET_KEY', 'CLERK_WEBHOOK_SECRET'],

  setupSteps: [
    {
      order: 1,
      title: 'Create Clerk Account',
      description: 'Sign up at clerk.com and create a new application',
      estimatedTime: '5 minutes',
    },
    {
      order: 2,
      title: 'Get API Keys',
      description: 'Copy Publishable Key and Secret Key from Clerk Dashboard',
      estimatedTime: '2 minutes',
    },
    {
      order: 3,
      title: 'Configure SAML Connection (Optional)',
      description: 'Set up enterprise SAML for organization SSO',
      estimatedTime: '20 minutes',
    },
    {
      order: 4,
      title: 'Set up Webhooks (Optional)',
      description: 'Configure webhooks for user lifecycle events',
      estimatedTime: '15 minutes',
    },
  ],

  setupNotes: [
    'Clerk provides beautiful, accessible UI components out of the box',
    'Use Clerk middleware for Next.js/Remix route protection',
    'Organizations feature enables multi-tenant applications',
    'Webhooks sync user data to your database',
  ],

  testStrategy: {
    unitTests: [
      'Auth middleware logic',
      'Session validation',
      'Role-based access control',
      'Organization membership checks',
    ],
    integrationTests: [
      'Complete sign-in/sign-up flows',
      'OAuth provider flows',
      'MFA enrollment and verification',
      'Organization switching',
      'Webhook processing',
    ],
    mockStrategy: 'Use Clerk testing utilities or mock Clerk responses',
    fixtures: ['clerk-mock-server.ts'],
  },

  verification: [
    {
      type: 'smoke-test',
      description: 'Test Clerk connection',
      command: 'curl -X GET "https://api.clerk.com/v1/users" -H "Authorization: Bearer $CLERK_SECRET_KEY"',
    },
    {
      type: 'connection-test',
      description: 'Verify API key is valid',
      command: 'clerk verify --secret-key $CLERK_SECRET_KEY',
    },
  ],

  failureModes: [
    {
      symptom: '401 Unauthorized on API calls',
      cause: 'Invalid or expired API key',
      solution: 'Verify CLERK_SECRET_KEY is correct and not expired',
      severity: 'critical',
    },
    {
      symptom: 'OAuth redirect error',
      cause: 'Redirect URL not configured in Clerk',
      solution: 'Add redirect URL in Clerk Dashboard > URLs',
      severity: 'high',
    },
    {
      symptom: 'Webhook signature mismatch',
      cause: 'Wrong webhook secret or payload tampered',
      solution: 'Verify CLERK_WEBHOOK_SECRET matches dashboard',
      severity: 'high',
    },
    {
      symptom: 'User not found after creation',
      cause: 'Webhook not processed yet or failed',
      solution: 'Check webhook logs in Clerk Dashboard',
      severity: 'medium',
    },
  ],

  localCaveats: {
    limitations: [
      'OAuth flows need real provider apps for testing',
      'Some Clerk features require production instance',
    ],
    requiredServices: ['Clerk account with API keys'],
    emulationOptions: ['Mock Clerk in unit tests', 'Use Clerk dev instance'],
  },

  productionCaveats: {
    requirements: [
      'Configure allowed origins for frontend',
      'Set up webhooks for user sync',
      'Configure MFA if required',
    ],
    monitoring: [
      'Monitor auth success/failure rates',
      'Track webhook delivery status',
      'Set up alerts for suspicious activity',
    ],
    scalingConsiderations: [
      'Clerk handles scaling automatically',
      'Enterprise plan offers dedicated infrastructure',
    ],
    securityConsiderations: [
      'Never expose CLERK_SECRET_KEY on frontend',
      'Use Clerk middleware for route protection',
      'Validate webhook signatures',
      'Enable MFA for sensitive applications',
    ],
  },

  integrationTemplate: {
    packageName: '@clerk/nextjs',
    imports: [
      "import { clerkClient, clerkPlugin, getAuth } from '@clerk/fastify';",
      // OR for Next.js: "import { auth, currentUser } from '@clerk/nextjs';",
    ],
    clientSetup: `// Next.js: middleware.ts
import { auth } from '@clerk/nextjs';

export default auth((req, evt) => {
  // Protect routes
  if (!req.auth) {
    return Response.redirect('/sign-in');
  }
});

// API route
import { getAuth } from '@clerk/fastify';

fastify.register(clerkPlugin);

// In your handler:
fastify.get('/', async (req, reply) => {
  const { userId } = getAuth(req);
  if (!userId) {
    return reply.status(401).send('Unauthorized');
  }
  const user = await clerkClient.users.getUser(userId);
  return user;
});`,
    basicUsage: `// Next.js: SignIn component
import { SignIn } from '@clerk/nextjs';

export default function Page() {
  return <SignIn />;
}

// Next.js: Protect API route
import { auth } from '@clerk/nextjs';

export async function GET(req: Request) {
  const { userId } = auth();
  if (!userId) {
    return new Response('Unauthorized', { status: 401 });
  }
  // Your logic here
}

// Get user data
import { currentUser } from '@clerk/nextjs';

const user = await currentUser();

// Organizations
import { orgRouter } from '@clerk/nextjs/server';

export async function GET(req: Request) {
  const { orgId } = auth();
  const membership = await orgRouter.getOrganizationMembership({ organizationId: orgId });
  return membership;
}`,
    envExample: `# Clerk Configuration
CLERK_PUBLISHABLE_KEY=your_clerk_publishable_key_here
CLERK_SECRET_KEY=your_clerk_secret_key_here
CLERK_WEBHOOK_SECRET=your_clerk_webhook_secret_here`,
  },
};

export default clerkAdapter;
