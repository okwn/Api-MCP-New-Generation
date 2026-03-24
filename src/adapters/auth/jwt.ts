import { ExternalAdapter } from '../types.js';

export const jwtAdapter: ExternalAdapter = {
  id: 'jwt',
  name: 'JWT (JSON Web Tokens)',
  category: 'auth',
  compatibility: 'production-ready',

  serviceInfo: {
    name: 'JWT (JSON Web Tokens)',
    description: 'JWT is an open standard (RFC 7519) for securely transmitting information between parties as JSON objects. Tokens can be signed using algorithms like HS256 or RS256.',
    useCases: [
      'Stateless authentication',
      'API authorization',
      'Single Sign-On (SSO)',
      'Secure information exchange',
      'Access token management',
    ],
    whenToPrefer: [
      'Need stateless authentication',
      'Building microservice architecture',
      'Need to integrate multiple services',
      'Want to avoid database lookups for auth checks',
      'Building public APIs',
    ],
    website: 'https://jwt.io/',
    documentationUrl: 'https://datatracker.ietf.org/doc/html/rfc7519',
  },

  envVars: [
    {
      name: 'JWT_SECRET',
      description: 'Secret key for signing HS256 tokens (use strong random string)',
      required: true,
      sensitive: true,
      example: 'your-super-secret-key-at-least-32-characters',
    },
    {
      name: 'JWT_ACCESS_TOKEN_EXPIRY',
      description: 'Access token expiry time',
      required: false,
      defaultValue: '15m',
      example: '15m, 1h, 7d',
    },
    {
      name: 'JWT_REFRESH_TOKEN_EXPIRY',
      description: 'Refresh token expiry time',
      required: false,
      defaultValue: '7d',
      example: '7d, 30d',
    },
    {
      name: 'JWT_ISSUER',
      description: 'Expected token issuer (iss claim)',
      required: false,
      example: 'https://api.example.com',
    },
    {
      name: 'JWT_AUDIENCE',
      description: 'Expected token audience (aud claim)',
      required: false,
      example: 'https://app.example.com',
    },
    {
      name: 'JWT_ALGORITHM',
      description: 'Signing algorithm',
      required: false,
      defaultValue: 'HS256',
      example: 'HS256, RS256',
    },
    // For RS256 (asymmetric)
    {
      name: 'JWT_PUBLIC_KEY',
      description: 'Public key for RS256 verification',
      required: false,
      sensitive: true,
    },
    {
      name: 'JWT_PRIVATE_KEY',
      description: 'Private key for RS256 signing',
      required: false,
      sensitive: true,
    },
  ],

  envVarSecrets: ['JWT_SECRET', 'JWT_PRIVATE_KEY'],

  setupSteps: [
    {
      order: 1,
      title: 'Generate Secret Key',
      description: 'Generate a strong random secret for HS256 signing',
      command: 'openssl rand -base64 32',
      estimatedTime: '1 minute',
    },
    {
      order: 2,
      title: 'Choose Algorithm',
      description: 'Select HS256 for simple setups or RS256 for microservices',
      estimatedTime: '5 minutes',
    },
    {
      order: 3,
      title: 'Configure Token Expiry',
      description: 'Set appropriate expiry times for access and refresh tokens',
      estimatedTime: '5 minutes',
    },
    {
      order: 4,
      title: 'Implement Token Endpoints',
      description: 'Create endpoints for login, logout, token refresh, and verification',
      estimatedTime: '30 minutes',
    },
  ],

  setupNotes: [
    'Always use strong, random secrets for HS256',
    'RS256 is preferred for multi-service architectures',
    'Implement token refresh mechanism',
    'Consider token blacklisting for logout',
    'Store refresh tokens securely (httpOnly cookies)',
  ],

  testStrategy: {
    unitTests: [
      'Token generation with claims',
      'Token verification',
      'Token expiry validation',
      'Claims extraction',
      'Refresh token rotation',
    ],
    integrationTests: [
      'Full auth flow (login -> get token -> use token -> refresh)',
      'Token invalidation on logout',
      'Concurrent token usage',
      'Race conditions in token refresh',
    ],
    mockStrategy: 'Mock JWT library for unit tests, use real tokens in integration tests',
    fixtures: ['test-jwt-secret.txt'],
  },

  verification: [
    {
      type: 'smoke-test',
      description: 'Generate and verify a test token',
      command: 'node -e "const jwt = require(\'jsonwebtoken\'); console.log(jwt.sign({test: 1}, process.env.JWT_SECRET))"',
    },
    {
      type: 'connection-test',
      description: 'Verify token can be decoded with secret',
      command: 'node -e "const jwt = require(\'jsonwebtoken\'); jwt.verify(token, secret, (e,d) => console.log(e || d))"',
    },
  ],

  failureModes: [
    {
      symptom: 'Token verification fails',
      cause: 'Wrong secret, expired token, or invalid signature',
      solution: 'Verify JWT_SECRET matches, check token expiry, ensure signature is valid',
      severity: 'critical',
    },
    {
      symptom: 'Token expired errors',
      cause: 'Access token has expired',
      solution: 'Implement token refresh flow, increase expiry if needed',
      severity: 'high',
    },
    {
      symptom: 'Invalid issuer/audience',
      cause: 'Token not meant for this application',
      solution: 'Verify JWT_ISSUER and JWT_AUDIENCE settings',
      severity: 'high',
    },
    {
      symptom: 'Algorithm mismatch',
      cause: 'Using wrong algorithm to verify',
      solution: 'Ensure JWT_ALGORITHM matches token algorithm',
      severity: 'high',
    },
  ],

  localCaveats: {
    limitations: [
      'Cannot test token revocation reliably',
      'Token refresh race conditions hard to test locally',
    ],
    requiredServices: [],
    emulationOptions: ['Mock JWT in tests', 'Use short-lived tokens for testing'],
  },

  productionCaveats: {
    requirements: [
      'Use strong, randomly generated secrets',
      'Implement token refresh mechanism',
      'Consider token blacklisting for logout',
      'Use short-lived access tokens (15m-1h)',
    ],
    monitoring: [
      'Track token validation failures',
      'Monitor for brute force attacks',
      'Log token usage patterns',
    ],
    scalingConsiderations: [
      'Stateless = easy horizontal scaling',
      'Consider token refresh service for complex flows',
      'RS256 allows verification without secret sharing',
    ],
    securityConsiderations: [
      'Never expose JWT_SECRET in client code',
      'Use short-lived access tokens',
      'Implement refresh token rotation',
      'Consider storing tokens in secure cookies',
      'Add token binding to user session',
    ],
    backupStrategy: 'N/A - tokens are stateless; ensure user data in claims can be recovered',
  },

  integrationTemplate: {
    packageName: 'jsonwebtoken',
    imports: [
      "import jwt from 'jsonwebtoken';",
    ],
    clientSetup: `import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET!;
const JWT_ACCESS_EXPIRY = process.env.JWT_ACCESS_TOKEN_EXPIRY || '15m';
const JWT_REFRESH_EXPIRY = process.env.JWT_REFRESH_TOKEN_EXPIRY || '7d';
const JWT_ALGORITHM = (process.env.JWT_ALGORITHM || 'HS256') as 'HS256' | 'RS256';

export interface TokenPayload {
  userId: string;
  email: string;
  roles?: string[];
}

export interface Tokens {
  accessToken: string;
  refreshToken: string;
}

export function generateTokens(payload: TokenPayload): Tokens {
  const accessToken = jwt.sign(payload, JWT_SECRET, {
    expiresIn: JWT_ACCESS_EXPIRY,
    algorithm: JWT_ALGORITHM,
    issuer: process.env.JWT_ISSUER,
    audience: process.env.JWT_AUDIENCE,
  });

  const refreshToken = jwt.sign({ ...payload, type: 'refresh' }, JWT_SECRET, {
    expiresIn: JWT_REFRESH_EXPIRY,
    algorithm: JWT_ALGORITHM,
  });

  return { accessToken, refreshToken };
}

export function verifyToken(token: string): TokenPayload {
  return jwt.verify(token, JWT_SECRET, {
    algorithms: [JWT_ALGORITHM],
    issuer: process.env.JWT_ISSUER,
    audience: process.env.JWT_AUDIENCE,
  }) as TokenPayload;
}`,
    basicUsage: `// Generate tokens on login
const tokens = generateTokens({ userId: user.id, email: user.email });

// Verify token on protected route
app.get('/protected', authenticateToken, (req, res) => {
  // req.user contains the decoded token payload
  res.json({ user: req.user });
});

// Refresh token
app.post('/refresh', async (req, res) => {
  const { refreshToken } = req.body;
  try {
    const payload = verifyToken(refreshToken);
    if ((payload as any).type !== 'refresh') throw new Error('Not a refresh token');
    const tokens = generateTokens(payload);
    res.json(tokens);
  } catch (e) {
    res.status(401).json({ error: 'Invalid refresh token' });
  }
});`,
    envExample: `# JWT Configuration
JWT_SECRET=your-super-secret-key-at-least-32-characters-long
JWT_ACCESS_TOKEN_EXPIRY=15m
JWT_REFRESH_TOKEN_EXPIRY=7d
JWT_ISSUER=https://api.example.com
JWT_AUDIENCE=https://app.example.com
JWT_ALGORITHM=HS256`,
  },
};

export default jwtAdapter;
