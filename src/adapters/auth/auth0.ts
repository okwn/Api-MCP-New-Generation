import { ExternalAdapter } from '../types.js';

export const auth0Adapter: ExternalAdapter = {
  id: 'auth0',
  name: 'Auth0',
  category: 'auth',
  compatibility: 'production-ready',

  serviceInfo: {
    name: 'Auth0',
    description: 'Auth0 is a comprehensive identity management platform providing authentication, authorization, and secure access for applications with support for 30+ social providers, enterprise connections, and MFA.',
    useCases: [
      'Enterprise authentication',
      'SAML/SSO integration',
      'API authorization (OAuth 2.0, OIDC)',
      'Multi-tenant applications',
      'B2B identity management',
      'Passwordless authentication',
    ],
    whenToPrefer: [
      'Enterprise needs with SAML support',
      'Complex SSO requirements',
      'Need for extensive customization',
      'Large-scale B2B applications',
      'Compliance-heavy industries (HIPAA, SOC2)',
    ],
    website: 'https://auth0.com/',
    documentationUrl: 'https://auth0.com/docs',
  },

  envVars: [
    {
      name: 'AUTH0_DOMAIN',
      description: 'Auth0 tenant domain',
      required: true,
      example: 'your-tenant.auth0.com',
      sensitive: false,
    },
    {
      name: 'AUTH0_CLIENT_ID',
      description: 'Auth0 application client ID',
      required: true,
      example: 'xxxxxxxxxxxxxxxx',
      sensitive: false,
    },
    {
      name: 'AUTH0_CLIENT_SECRET',
      description: 'Auth0 application client secret',
      required: true,
      sensitive: true,
      example: 'xxxxxxxxxxxxxxxx',
    },
    {
      name: 'AUTH0_AUDIENCE',
      description: 'API identifier (audience) for your API',
      required: false,
      example: 'https://api.example.com',
    },
    {
      name: 'AUTH0_SECRET',
      description: 'Secret for signed JSON Web Tokens (or use RS256)',
      required: false,
      sensitive: true,
    },
  ],

  envVarSecrets: ['AUTH0_CLIENT_SECRET', 'AUTH0_SECRET'],

  setupSteps: [
    {
      order: 1,
      title: 'Create Auth0 Account',
      description: 'Sign up at auth0.com and create a tenant',
      estimatedTime: '5 minutes',
    },
    {
      order: 2,
      title: 'Create Application',
      description: 'Create a Regular Web Application or SPA in Auth0 Dashboard',
      estimatedTime: '5 minutes',
    },
    {
      order: 3,
      title: 'Configure Application',
      description: 'Set allowed URLs, OAuth providers, and app metadata',
      estimatedTime: '15 minutes',
    },
    {
      order: 4,
      title: 'Create API',
      description: 'Create an API in Auth0 for your backend',
      estimatedTime: '5 minutes',
    },
    {
      order: 5,
      title: 'Configure Connections',
      description: 'Enable desired identity providers (Social, Database, Enterprise)',
      estimatedTime: '20 minutes',
    },
  ],

  setupNotes: [
    'Use Management API for user management operations',
    'Configure refresh token rotation for SPAs',
    'Implement proper logout with Auth0 logout endpoint',
    'Use rules/actions for token customization',
  ],

  testStrategy: {
    unitTests: [
      'Token validation logic',
      'Middleware authorization checks',
      'Role/permission mapping',
    ],
    integrationTests: [
      'Full authentication flows',
      'OAuth callback handling',
      'Token refresh flows',
      'API authorization',
    ],
    mockStrategy: 'Use Auth0 mock server or testing credentials',
    fixtures: ['auth0-test-credentials.json'],
  },

  verification: [
    {
      type: 'smoke-test',
      description: 'Test Auth0 connection',
      command: 'curl "https://YOUR_DOMAIN.auth0.com/oauth/token" -H "Content-Type: application/json" -d "..."',
    },
    {
      type: 'connection-test',
      description: 'Verify domain configuration',
      command: 'curl "https://YOUR_DOMAIN.auth0.com/.well-known/openid-configuration"',
    },
  ],

  failureModes: [
    {
      symptom: 'Invalid token signature',
      cause: 'Wrong domain, audience, or signing key',
      solution: 'Verify AUTH0_DOMAIN, AUTH0_AUDIENCE, and JWKS configuration',
      severity: 'critical',
    },
    {
      symptom: 'Client credentials grant fails',
      cause: 'Invalid client_id or client_secret',
      solution: 'Verify credentials in Auth0 Dashboard',
      severity: 'critical',
    },
    {
      symptom: 'Redirect URI mismatch',
      cause: 'Callback URL not in allowed list',
      solution: 'Add exact callback URL in Auth0 Dashboard > Application Settings',
      severity: 'high',
    },
    {
      symptom: 'Access denied for API',
      cause: 'Missing or wrong scope',
      solution: 'Request correct scopes and verify audience',
      severity: 'high',
    },
  ],

  localCaveats: {
    limitations: [
      'OAuth flows require real provider apps for social login',
      'Need ngrok or similar for callback URLs in local dev',
    ],
    requiredServices: ['Auth0 account with application configured'],
    emulationOptions: ['Use Auth0 dev keys', 'Mock Auth0 in unit tests'],
  },

  productionCaveats: {
    requirements: [
      'Use secure callback URLs (HTTPS)',
      'Implement proper token validation',
      'Configure logout endpoint properly',
    ],
    monitoring: [
      'Use Auth0 Analytics',
      'Monitor failed login attempts',
      'Track API usage',
    ],
    scalingConsiderations: [
      'Auth0 handles scaling automatically',
      'Enterprise offers dedicated infrastructure',
    ],
    securityConsiderations: [
      'Never expose client_secret publicly',
      'Use HS256 or RS256 consistently',
      'Implement proper logout (clear sessions)',
      'Enable brute force protection',
      'Use anomaly detection features',
    ],
  },

  integrationTemplate: {
    packageName: 'express-oauth2-jwt-bearer',
    imports: [
      "import { auth, requiredScopes } from 'express-oauth2-jwt-bearer';",
      "import { ManagementClient } from 'auth0';",
    ],
    clientSetup: `import { auth, InvalidTokenError } from 'express-oauth2-jwt-bearer';

const jwtCheck = auth({
  audience: process.env.AUTH0_AUDIENCE || 'https://api.example.com',
  issuerBaseURL: \`https://\${process.env.AUTH0_DOMAIN}\`,
  tokenSigningAlg: 'RS256',
});

// Error handler for auth
const handleInvalidToken = (err: InvalidTokenError, req: Request, res: Response, next: NextFunction) => {
  if (err.name === 'InvalidTokenError') {
    return res.status(401).json({ error: 'Invalid token' });
  }
  next(err);
};

// Management API client
import { ManagementClient } from 'auth0';
const management = new ManagementClient({
  domain: process.env.AUTH0_DOMAIN!,
  clientId: process.env.AUTH0_CLIENT_ID,
  clientSecret: process.env.AUTH0_CLIENT_SECRET,
});`,
    basicUsage: `// Protect routes with JWT
app.use('/api', jwtCheck);

// Require specific scope
app.get('/api/read', jwtCheck, requiredScopes('read:data'), (req, res) => {
  res.json({ message: 'Protected data' });
});

// Get user info from token
app.get('/api/user', jwtCheck, (req, res) => {
  const { auth } = req as any;
  res.json({ userId: auth.payload.sub });
});

// Management API: List users
const users = await management.users.list({ q: 'email:"user@example.com"' });

// Management API: Create user
const newUser = await management.users.create({
  connection: 'Username-Password-Authentication',
  email: 'user@example.com',
  password: 'securepassword',
});

// Exchange authorization code for tokens
// (handled by express-oauth2-jwt-bearer automatically)`,
    envExample: `# Auth0 Configuration
AUTH0_DOMAIN=your-tenant.auth0.com
AUTH0_CLIENT_ID=xxxxxxxxxxxxxxxx
AUTH0_CLIENT_SECRET=xxxxxxxxxxxxxxxx
AUTH0_AUDIENCE=https://api.example.com`,
  },
};

export default auth0Adapter;
