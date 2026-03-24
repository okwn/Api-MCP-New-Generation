import { ExternalAdapter } from '../types.js';

export const ngrokAdapter: ExternalAdapter = {
  id: 'ngrok',
  name: 'ngrok',
  category: 'infrastructure',
  compatibility: 'local-staging',

  serviceInfo: {
    name: 'ngrok',
    description: 'ngrok creates secure, public URLs to local web servers, enabling external access to locally running services for webhook testing, demos, and development.',
    useCases: [
      'Webhook testing with external services',
      'Demo local development to stakeholders',
      'Mobile app testing with backend on localhost',
      'OAuth callback URLs for local development',
      'Stripe/webhook integration testing',
      'Telegram bot webhook testing',
    ],
    whenToPrefer: [
      'Need to expose local server for webhooks',
      'Testing OAuth flows locally',
      'Demo work without deploying',
      'Mobile app testing',
      'Quick cloud previews',
    ],
    website: 'https://ngrok.com/',
    documentationUrl: 'https://ngrok.com/docs',
  },

  envVars: [
    {
      name: 'NGROK_AUTH_TOKEN',
      description: 'ngrok authentication token',
      required: true,
      sensitive: true,
      example: '2abc123def456...',
    },
    {
      name: 'NGROK_REGION',
      description: 'ngrok server region',
      required: false,
      defaultValue: 'us',
      example: 'us, eu, ap, au',
    },
    {
      name: 'NGROK_SUBdomain',
      description: 'Preferred subdomain for your tunnel',
      required: false,
      example: 'my-app',
    },
    {
      name: 'NGROK_AUTH',
      description: 'Basic auth protection for tunnel (user:pass)',
      required: false,
      example: 'user:password',
    },
  ],

  envVarSecrets: ['NGROK_AUTH_TOKEN'],

  setupSteps: [
    {
      order: 1,
      title: 'Create ngrok Account',
      description: 'Sign up at ngrok.com',
      estimatedTime: '5 minutes',
    },
    {
      order: 2,
      title: 'Get Auth Token',
      description: 'Copy your authtoken from ngrok Dashboard',
      estimatedTime: '2 minutes',
    },
    {
      order: 3,
      title: 'Install ngrok',
      description: 'Install ngrok CLI',
      command: 'brew install ngrok # macOS',
      estimatedTime: '5 minutes',
    },
    {
      order: 4,
      title: 'Configure authtoken',
      description: 'Link ngrok to your account',
      command: 'ngrok config add-authtoken $NGROK_AUTH_TOKEN',
      estimatedTime: '1 minute',
    },
  ],

  setupNotes: [
    'Free tier creates random URLs; paid plans get fixed domains',
    'Tunnels close when ngrok process ends',
    'Use TCP tunnels for non-HTTP services',
    'Consider using config file for complex setups',
  ],

  testStrategy: {
    unitTests: [
      'Tunnel URL generation',
      'Config file parsing',
    ],
    integrationTests: [
      'Start tunnel and verify accessible',
      'Test webhook delivery through tunnel',
      'Verify HTTPS works correctly',
    ],
    mockStrategy: 'Mock ngrok process; use real tunnel only in integration tests',
    fixtures: [],
  },

  verification: [
    {
      type: 'connection-test',
      description: 'Verify ngrok is configured',
      command: 'ngrok config check',
    },
    {
      type: 'smoke-test',
      description: 'Start tunnel and check status',
      command: 'ngrok http 3000 --log=stdout & sleep 2 && curl localhost:4040/api/tunnels',
    },
  ],

  failureModes: [
    {
      symptom: 'Authtoken invalid',
      cause: 'Wrong or expired authtoken',
      solution: 'Verify NGROK_AUTH_TOKEN is correct; get new token from dashboard',
      severity: 'critical',
    },
    {
      symptom: 'Connection refused',
      cause: 'Local service not running on specified port',
      solution: 'Ensure your service is running before starting ngrok',
      severity: 'critical',
    },
    {
      symptom: 'Domain already in use',
      cause: 'Subdomain taken (paid feature)',
      solution: 'Choose different subdomain or use random URL',
      severity: 'medium',
    },
    {
      symptom: 'Tunnel disconnects',
      cause: 'Network issues or ngrok process stopped',
      solution: 'Implement reconnection logic; use supervisor to keep alive',
      severity: 'medium',
    },
  ],

  localCaveats: {
    limitations: [
      'Free tier gives random URLs each session',
      'Tunnel not persistent - recreates on restart',
      'Cannot use same subdomain on free tier',
    ],
    requiredServices: ['Local web service running'],
    emulationOptions: ['Cloudflare Tunnel (Argo)', 'LocalTunnel', 'Telebit'],
  },

  productionCaveats: {
    requirements: [
      'Not for production use - only development/staging',
      'Paid plan required for production-like environments',
      'Set up proper authentication on tunnels',
    ],
    monitoring: [
      'Use ngrok dashboard for tunnel inspection',
      'Check localhost:4040 for tunnel status',
    ],
    scalingConsiderations: [
      'Not designed for production scaling',
      'Use proper cloud infrastructure for production',
    ],
    securityConsiderations: [
      'Always use HTTPS tunnel for sensitive data',
      'Add basic auth to tunnels for extra security',
      'Never expose development databases',
      'Be aware tunnel traffic goes through ngrok servers',
    ],
  },

  integrationTemplate: {
    packageName: '@ngrok/ngrok-api-typescript',
    imports: [
      "import ngrok from '@ngrok/ngrok';",
    ],
    clientSetup: `import ngrok from '@ngrok/ngrok';

export async function createTunnel(port: number, options?: {
  subdomain?: string;
  auth?: string;
  region?: string;
}): Promise<string> {
  const tunnel = await ngrok.forward({
    addr: port,
    authtoken: process.env.NGROK_AUTH_TOKEN!,
    subdomain: options?.subdomain,
    basic_auth: options?.auth,
    region: options?.region || 'us',
  });

  return tunnel.url();
}

export async function closeTunnel(): Promise<void> {
  const sessions = await ngrok.sessions();
  await sessions.forEach(s => s.close());
}`,
    basicUsage: `// CLI usage
ngrok http 3000

// With config file (~/.ngrok2/ngrok.yml)
# authtoken: your-token
# tunnels:
#   app:
#     addr: 3000
#     subdomain: my-app
#     basic_auth: user:pass

// Programmatic usage
import ngrok from '@ngrok/ngrok';

async function startTunnel() {
  const tunnel = await ngrok.forward(3000, {
    authtoken: process.env.NGROK_AUTH_TOKEN,
  });

  console.log(\`Tunnel opened at: \${tunnel.url()}\`);

  // Get tunnel info
  const info = await tunnel.getInfo();
  console.log(\`Tunnel ID: \${info.id}\`);
}

startTunnel().catch(console.error);

// Express middleware to check ngrok headers
app.use((req, res, next) => {
  if (req.headers['x-forwarded-host']?.includes('.ngrok.io')) {
    // Request came through ngrok
    req.headers['x-real-origin'] = 'ngrok';
  }
  next();
});`,
    envExample: `# ngrok Configuration
NGROK_AUTH_TOKEN=2abc123def456ghi789...
NGROK_REGION=us
NGROK_SUBDOMAIN=my-app
NGROK_AUTH=user:password`,
  },
};

export default ngrokAdapter;
