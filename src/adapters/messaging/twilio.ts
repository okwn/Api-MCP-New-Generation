import { ExternalAdapter } from '../types.js';

export const twilioAdapter: ExternalAdapter = {
  id: 'twilio',
  name: 'Twilio',
  category: 'messaging',
  compatibility: 'production-ready',

  serviceInfo: {
    name: 'Twilio',
    description: 'Twilio is a comprehensive cloud communications platform providing APIs for SMS, voice calls, video, email, and WhatsApp messaging with global reach.',
    useCases: [
      'SMS notifications',
      'Voice call handling',
      'Two-factor authentication (2FA)',
      'Appointment reminders',
      'WhatsApp messaging',
      'Video conferencing',
    ],
    whenToPrefer: [
      'Need SMS notifications globally',
      'Want voice call capabilities',
      'Need WhatsApp integration',
      'Building call centers',
      'Require phone number verification (2FA)',
    ],
    website: 'https://www.twilio.com/',
    documentationUrl: 'https://www.twilio.com/docs',
  },

  envVars: [
    {
      name: 'TWILIO_ACCOUNT_SID',
      description: 'Twilio Account SID',
      required: true,
      example: 'ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx',
      sensitive: false,
    },
    {
      name: 'TWILIO_AUTH_TOKEN',
      description: 'Twilio Auth Token',
      required: true,
      sensitive: true,
      example: 'xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx',
    },
    {
      name: 'TWILIO_PHONE_NUMBER',
      description: 'Twilio phone number for sending SMS/calls',
      required: true,
      example: '+1234567890',
    },
    {
      name: 'TWILIO_MESSAGING_SERVICE_SID',
      description: 'Messaging Service SID for better delivery',
      required: false,
      example: 'MGxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx',
    },
  ],

  envVarSecrets: ['TWILIO_AUTH_TOKEN'],

  setupSteps: [
    {
      order: 1,
      title: 'Create Twilio Account',
      description: 'Sign up at twilio.com and get account SID',
      estimatedTime: '10 minutes',
    },
    {
      order: 2,
      title: 'Get Phone Number',
      description: 'Purchase a phone number from Twilio console',
      command: 'twilio api:core:available-phone-numbers:us:local:list',
      estimatedTime: '15 minutes',
    },
    {
      order: 3,
      title: 'Configure Credentials',
      description: 'Set up Account SID and Auth Token',
      estimatedTime: '2 minutes',
    },
    {
      order: 4,
      title: 'Verify Sender (For SMS)',
      description: 'Register phone numbers or use approved sender IDs',
      estimatedTime: '10 minutes',
    },
  ],

  setupNotes: [
    'Phone numbers have monthly costs',
    'SMS delivery not guaranteed (depends on carrier)',
    'International SMS has higher costs',
    'Consider Messaging Service for better delivery',
  ],

  testStrategy: {
    unitTests: [
      'Phone number validation',
      'Message template rendering',
      'TwiML response generation',
    ],
    integrationTests: [
      'Send SMS operations',
      'Receive webhook for incoming messages',
      'Voice call handling',
      '2FA code generation and verification',
    ],
    mockStrategy: 'Use Twilio test credentials and mock webhooks',
    fixtures: ['twilio-test-phone-numbers.json'],
  },

  verification: [
    {
      type: 'smoke-test',
      description: 'Test Twilio connection',
      command: 'curl -X GET "https://api.twilio.com/2010-04-01/Accounts/\$TWILIO_ACCOUNT_SID/Messages.json" -u "\$TWILIO_ACCOUNT_SID:\$TWILIO_AUTH_TOKEN"',
    },
    {
      type: 'connection-test',
      description: 'Verify credentials work',
      command: 'twilio api:core:messages:list --limit 1',
    },
  ],

  failureModes: [
    {
      symptom: 'Authentication failed',
      cause: 'Invalid Account SID or Auth Token',
      solution: 'Verify TWILIO_ACCOUNT_SID and TWILIO_AUTH_TOKEN',
      severity: 'critical',
    },
    {
      symptom: 'Phone number not capable',
      cause: 'Number cannot send SMS or make calls',
      solution: 'Check number capabilities in Twilio console',
      severity: 'high',
    },
    {
      symptom: 'Message not delivered',
      cause: 'Carrier rejection, number format issue, or opt-out',
      solution: 'Verify number format with country code, check opt-out lists',
      severity: 'high',
    },
    {
      symptom: 'Rate limit exceeded',
      cause: 'Too many messages sent',
      solution: 'Implement rate limiting and queuing',
      severity: 'medium',
    },
  ],

  localCaveats: {
    limitations: [
      'Cannot receive SMS/calls locally without ngrok',
      'Test mode has limited capabilities',
    ],
    requiredServices: ['ngrok for webhook testing', 'Twilio CLI'],
    emulationOptions: ['Twilio test credentials', 'Mock Twilio in unit tests'],
  },

  productionCaveats: {
    requirements: [
      'Use appropriate phone number type for use case',
      'Configure messaging service for SMS',
      'Set up inbound webhook for replies',
    ],
    monitoring: [
      'Track message delivery rates',
      'Monitor cost usage',
      'Set up alerts for delivery failures',
    ],
    scalingConsiderations: [
      'Use Messaging Service for high volume',
      'Consider prefix filtering for routing',
      'Use Alias numbers for tracking',
    ],
    securityConsiderations: [
      'Protect Twilio credentials',
      'Validate incoming webhooks with signature',
      'Implement opt-out handling',
      'Secure phone number verification codes',
    ],
  },

  integrationTemplate: {
    packageName: 'twilio',
    imports: [
      "import twilio from 'twilio';",
    ],
    clientSetup: `import twilio from 'twilio';

export const twilioClient = twilio(
  process.env.TWILIO_ACCOUNT_SID,
  process.env.TWILIO_AUTH_TOKEN
);

export const FROM_PHONE = process.env.TWILIO_PHONE_NUMBER!;`,
    basicUsage: `// Send SMS
const message = await twilioClient.messages.create({
  body: 'Hello from Twilio!',
  from: FROM_PHONE,
  to: '+1234567890',
});

// Send with messaging service
const message = await twilioClient.messages.create({
  body: 'Hello with messaging service!',
  messagingServiceSid: process.env.TWILIO_MESSAGING_SERVICE_SID,
  to: '+1234567890',
});

// Send MMS
const message = await twilioClient.messages.create({
  body: 'Check out this image!',
  from: FROM_PHONE,
  to: '+1234567890',
  mediaUrl: ['https://example.com/image.jpg'],
});

// Receive SMS webhook (Express)
app.post('/webhooks/sms', async (req, res) => {
  const { From, Body, MessageSid } = req.body;

  // Process incoming message
  console.log(\`Received message from \${From}: \${Body}\`);

  // Respond with TwiML
  res.type('text/xml').send(\`
    <Response>
      <Message>Thanks for your message!</Message>
    </Response>
  \`);
});

// 2FA verification
app.post('/auth/verify-sms', async (req, res) => {
  const { phone, code } = req.body;

  // Generate and send code
  const verification = await twilioClient.verify.v2
    .services(process.env.TWILIO_VERIFY_SERVICE_SID)
    .verifications.create({ to: phone, channel: 'sms' });

  res.json({ status: verification.status });
});

app.post('/auth/confirm-sms', async (req, res) => {
  const { phone, code } = req.body;

  const check = await twilioClient.verify.v2
    .services(process.env.TWILIO_VERIFY_SERVICE_SID)
    .verificationChecks.create({ to: phone, code });

  if (check.status === 'approved') {
    // User verified!
  }
});`,
    envExample: `# Twilio Configuration
TWILIO_ACCOUNT_SID=ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
TWILIO_AUTH_TOKEN=xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
TWILIO_PHONE_NUMBER=+1234567890
TWILIO_MESSAGING_SERVICE_SID=MGxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx`,
  },
};

export default twilioAdapter;
