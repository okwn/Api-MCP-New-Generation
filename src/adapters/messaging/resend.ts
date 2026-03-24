import { ExternalAdapter } from '../types.js';

export const resendAdapter: ExternalAdapter = {
  id: 'resend',
  name: 'Resend',
  category: 'messaging',
  compatibility: 'production-ready',

  serviceInfo: {
    name: 'Resend',
    description: 'Resend is a modern email API designed for developers, providing a simple interface to send transactional emails, with built-in React email component support.',
    useCases: [
      'Transactional emails',
      'Welcome emails',
      'Password reset emails',
      'Order confirmation emails',
      'Newsletter emails',
      'Email sequences',
    ],
    whenToPrefer: [
      'Need simple, developer-friendly email API',
      'Using React for frontend',
      'Want beautiful email templates with React',
      'Need quick email integration',
      'Prefer not to deal with SMTP servers',
    ],
    website: 'https://resend.com/',
    documentationUrl: 'https://resend.com/docs',
  },

  envVars: [
    {
      name: 'RESEND_API_KEY',
      description: 'Resend API key',
      required: true,
      sensitive: true,
      example: 're_xxxxxxxxxxxxxxxxxxxxxxxx',
    },
    {
      name: 'RESEND_FROM_EMAIL',
      description: 'Default sender email address',
      required: true,
      example: 'onboarding@resend.dev',
    },
    {
      name: 'RESEND_FROM_NAME',
      description: 'Default sender name',
      required: false,
      defaultValue: 'Your App',
    },
  ],

  envVarSecrets: ['RESEND_API_KEY'],

  setupSteps: [
    {
      order: 1,
      title: 'Create Resend Account',
      description: 'Sign up at resend.com',
      estimatedTime: '5 minutes',
    },
    {
      order: 2,
      title: 'Add Domain (Optional but Recommended)',
      description: 'Add and verify your domain for sending',
      estimatedTime: '10 minutes',
    },
    {
      order: 3,
      title: 'Create API Key',
      description: 'Create an API key in Resend dashboard',
      estimatedTime: '2 minutes',
    },
    {
      order: 4,
      title: 'Configure DNS Records',
      description: 'Add DKIM, SPF, and DMARC records if using custom domain',
      estimatedTime: '10 minutes',
    },
  ],

  setupNotes: [
    'resend.dev domains work out of box for testing',
    'Custom domains require DNS verification',
    'Use React Email components for beautiful templates',
    'Free tier includes 100 emails/day',
  ],

  testStrategy: {
    unitTests: [
      'Email template rendering',
      'Email address validation',
      'Attachment handling',
      'Template variable substitution',
    ],
    integrationTests: [
      'Send email operations',
      'Batch sending',
      'Email delivery verification',
      'Bounce handling',
    ],
    mockStrategy: 'Use Resend test mode or mock email sending',
    fixtures: ['test-email-templates/'],
  },

  verification: [
    {
      type: 'smoke-test',
      description: 'Send a test email',
      command: 'curl -X POST "https://api.resend.com/emails" -H "Authorization: Bearer $RESEND_API_KEY" ...',
    },
    {
      type: 'connection-test',
      description: 'Verify API key is valid',
      command: 'curl "https://api.resend.com/domains" -H "Authorization: Bearer $RESEND_API_KEY"',
    },
  ],

  failureModes: [
    {
      symptom: 'Authentication failed',
      cause: 'Invalid API key',
      solution: 'Verify RESEND_API_KEY is correct',
      severity: 'critical',
    },
    {
      symptom: 'Email not delivered',
      cause: 'Invalid recipient, spam filter, or domain issue',
      solution: 'Check recipient email, verify domain, check spam folders',
      severity: 'high',
    },
    {
      symptom: 'Domain not verified',
      cause: 'Trying to send from unverified domain',
      solution: 'Verify domain in Resend dashboard or use resend.dev domain',
      severity: 'high',
    },
    {
      symptom: 'Rate limit exceeded',
      cause: 'Too many emails sent',
      solution: 'Implement sending limits and exponential backoff',
      severity: 'medium',
    },
  ],

  localCaveats: {
    limitations: [
      'No local email delivery (uses Resend API)',
      'Real delivery testing needs proper DNS',
    ],
    requiredServices: ['Resend account with API key'],
    emulationOptions: ['Use Resend test API', 'Log emails instead of sending'],
  },

  productionCaveats: {
    requirements: [
      'Verify custom domain for deliverability',
      'Set up DMARC, DKIM, SPF records',
      'Configure bounce handling',
    ],
    monitoring: [
      'Track email delivery rates',
      'Monitor bounce rates',
      'Set up alerts for delivery failures',
    ],
    scalingConsiderations: [
      'Resend handles scaling automatically',
      'Enterprise plan for high volume',
    ],
    securityConsiderations: [
      'Never expose API key on frontend',
      'Validate all email addresses before sending',
      'Implement unsubscribe handling',
      'Protect against email injection',
    ],
  },

  integrationTemplate: {
    packageName: 'resend',
    imports: [
      "import { Resend } from 'resend';",
    ],
    clientSetup: `import { Resend } from 'resend';

export const resend = new Resend(process.env.RESEND_API_KEY);

export const FROM_EMAIL = process.env.RESEND_FROM_EMAIL!;
export const FROM_NAME = process.env.RESEND_FROM_NAME || 'Your App';`,
    basicUsage: `// Send simple email
const { data, error } = await resend.emails.send({
  from: \`\${FROM_NAME} <\${FROM_EMAIL}>\`,
  to: ['user@example.com'],
  subject: 'Hello World',
  html: '<p>Hello from Resend!</p>',
});

// Send with React Email template
import { EmailTemplate } from './email-templates/welcome';

const { data, error } = await resend.emails.send({
  from: \`\${FROM_NAME} <\${FROM_EMAIL}>\`,
  to: ['user@example.com'],
  react: EmailTemplate({ name: 'John' }),
});

// Send batch emails
await resend.batch.send([
  {
    from: \`\${FROM_NAME} <\${FROM_EMAIL}>\`,
    to: ['user1@example.com'],
    subject: 'Subject 1',
    html: '<p>Content 1</p>',
  },
  {
    from: \`\${FROM_NAME} <\${FROM_EMAIL}>\`,
    to: ['user2@example.com'],
    subject: 'Subject 2',
    html: '<p>Content 2</p>',
  },
]);

// Handle bounces (via webhook)
app.post('/webhooks/resend', async (req, res) => {
  const { type, email } = req.body;
  if (type === 'bounce' || type === 'complaint') {
    await markEmailAsInvalid(email);
  }
  res.json({ received: true });
});`,
    envExample: `# Resend Configuration
RESEND_API_KEY=re_xxxxxxxxxxxxxxxxxxxxxxxx
RESEND_FROM_EMAIL=onboarding@yourdomain.com
RESEND_FROM_NAME=Your App`,
  },
};

export default resendAdapter;
