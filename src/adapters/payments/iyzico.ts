import { ExternalAdapter } from '../types.js';

export const iyzicoAdapter: ExternalAdapter = {
  id: 'iyzico',
  name: 'Iyzico',
  category: 'payments',
  compatibility: 'production-ready',

  serviceInfo: {
    name: 'Iyzico',
    description: 'Iyzico is a Turkish payment gateway providing comprehensive payment solutions for e-commerce businesses in Turkey and surrounding regions, supporting Turkish cards, installments, and local payment methods.',
    useCases: [
      'Turkish market payments',
      'Installment payments (Taksit)',
      'Marketplace payments',
      'Subscription billing',
      'Virtual POS integration',
      'QR payments',
    ],
    whenToPrefer: [
      'Operating in Turkish market',
      'Need local payment methods (BKM Express, etc.)',
      'Want installment payment support',
      'Need Turkish card focus',
      'Operating in MENA region',
    ],
    website: 'https://www.iyzico.com/',
    documentationUrl: 'https://docs.iyzipay.com/',
  },

  envVars: [
    {
      name: 'IYZICO_API_KEY',
      description: 'Iyzico API key',
      required: true,
      sensitive: true,
      example: 'api_key_xxxxx',
    },
    {
      name: 'IYZICO_SECRET_KEY',
      description: 'Iyzico secret key',
      required: true,
      sensitive: true,
      example: 'secret_key_xxxxx',
    },
    {
      name: 'IYZICO_BASE_URL',
      description: 'Iyzico API base URL',
      required: true,
      defaultValue: 'https://sandbox-api.iyzipay.com',
      example: 'https://api.iyzipay.com',
    },
    {
      name: 'IYZICO_CALLBACK_URL',
      description: 'Payment callback URL',
      required: true,
      example: 'https://yourapp.com/payment/callback',
    },
  ],

  envVarSecrets: ['IYZICO_API_KEY', 'IYZICO_SECRET_KEY'],

  setupSteps: [
    {
      order: 1,
      title: 'Create Iyzico Account',
      description: 'Sign up at iyzico.com and complete merchant registration',
      estimatedTime: '1-3 days (approval process)',
    },
    {
      order: 2,
      title: 'Get API Credentials',
      description: 'Get API key and secret from Iyzico merchant panel',
      estimatedTime: '5 minutes',
    },
    {
      order: 3,
      title: 'Configure Callback URLs',
      description: 'Set success and failure callback URLs in merchant panel',
      estimatedTime: '5 minutes',
    },
    {
      order: 4,
      title: 'Start with Sandbox',
      description: 'Use sandbox environment for testing before production',
      estimatedTime: '5 minutes',
    },
  ],

  setupNotes: [
    'Iyzico requires merchant approval which may take 1-3 days',
    'Always test with sandbox credentials first',
    'Installment rates vary by card and bank',
    'Consider using form-based checkout for PCI compliance',
  ],

  testStrategy: {
    unitTests: [
      'Price calculations with installments',
      'Card number validation (Luhn)',
      'Currency conversion',
      'Webhook signature verification',
    ],
    integrationTests: [
      'Complete payment flow',
      'Installment calculation',
      'Refund processing',
      'Webhook handling',
    ],
    mockStrategy: 'Use Iyzico sandbox environment',
    fixtures: ['iyzico-test-cards.json'],
  },

  verification: [
    {
      type: 'smoke-test',
      description: 'Test Iyzico connection',
      command: 'curl -X POST "https://sandbox-api.iyzipay.com/payment/make-form-data" -u "api_key:secret_key"',
    },
    {
      type: 'connection-test',
      description: 'Verify sandbox credentials work',
      command: 'curl -X GET "https://sandbox-api.iyzipay.com/payment/make-form-data" ...',
    },
  ],

  failureModes: [
    {
      symptom: 'Authentication failed',
      cause: 'Invalid API key or secret',
      solution: 'Verify IYZICO_API_KEY and IYZICO_SECRET_KEY are correct',
      severity: 'critical',
    },
    {
      symptom: 'Card declined',
      cause: 'Insufficient funds, expired card, or bank rejection',
      solution: 'Check card details; use test cards for testing',
      severity: 'high',
    },
    {
      symptom: 'Installment not available',
      cause: 'Card or merchant doesn\'t support installments',
      solution: 'Calculate single payment if installment fails',
      severity: 'medium',
    },
    {
      symptom: 'Callback signature mismatch',
      cause: 'Wrong payment result signature',
      solution: 'Verify signature calculation with Iyzico documentation',
      severity: 'high',
    },
  ],

  localCaveats: {
    limitations: [
      'Real payments require merchant approval',
      'Callback URLs need to be accessible (use ngrok)',
      'Turkish characters in requests need encoding',
    ],
    requiredServices: ['ngrok or public URL for callbacks'],
    emulationOptions: ['Iyzico sandbox', 'Test cards provided by Iyzico'],
  },

  productionCaveats: {
    requirements: [
      'Complete Iyzico merchant approval',
      'Configure production callback URLs',
      'Set up SSL certificate',
    ],
    monitoring: [
      'Track payment success rates',
      'Monitor installment usage',
      'Set up alerts for failed payments',
    ],
    scalingConsiderations: [
      'Iyzico handles scaling',
      'Consider async processing for high volume',
    ],
    securityConsiderations: [
      'Never store card details',
      'Use form-based checkout for PCI',
      'Validate all callback signatures',
      'Implement idempotent requests',
    ],
  },

  integrationTemplate: {
    packageName: 'iyzipay',
    imports: [
      "import Iyzipay from 'iyzipay';",
    ],
    clientSetup: `import Iyzipay from 'iyzipay';

export const iyzico = new Iyzipay({
  apiKey: process.env.IYZICO_API_KEY!,
  secretKey: process.env.IYZICO_SECRET_KEY!,
  uri: process.env.IYZICO_BASE_URL!,
  locale: Iyzipay.LOCALE.TR,
});`,
    basicUsage: `// Create payment form
const paymentForm = await iyzico.checkoutFormInitialize.create({
  locale: Iyzipay.LOCALE.TR,
  conversationId: order.id,
  price: '100.00',
  paidPrice: '100.00',
  currency: Iyzico.CURRENCY.TRY,
  basketId: order.id,
  paymentGroup: Iyzico.PAYMENT_GROUP.PRODUCT,
  callbackUrl: process.env.IYZICO_CALLBACK_URL!,
  enabledInstallments: [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
  buyer: {
    id: buyer.id,
    name: buyer.name,
    surname: buyer.surname,
    email: buyer.email,
    identityNumber: buyer.tcKimlikNo,
    registrationAddress: buyer.address,
    ip: req.ip,
    city: buyer.city,
    country: 'Turkey',
  },
  shippingAddress: { ... },
  billingAddress: { ... },
  basketItems: [
    {
      id: item.id,
      name: item.name,
      category1: item.category,
      itemType: Iyzico.BASKET_ITEM_TYPE.PHYSICAL,
      price: item.price.toString(),
    },
  ],
});

// Handle callback
app.post('/payment/callback', async (req, res) => {
  const result = await iyzico.checkoutForm.retrieve({
    locale: Iyzico.LOCALE.TR,
    conversationId: req.body.conversationId,
    paymentId: req.body.paymentId,
    token: req.body.token,
  });

  if (result.status === 'success') {
    await fulfillOrder(result.conversationId);
    res.redirect('/order/success');
  } else {
    res.redirect('/order/failed');
  }
});`,
    envExample: `# Iyzico Configuration
IYZICO_API_KEY=your_api_key
IYZICO_SECRET_KEY=your_secret_key
IYZICO_BASE_URL=https://sandbox-api.iyzipay.com
IYZICO_CALLBACK_URL=http://localhost:3000/payment/callback`,
  },
};

export default iyzicoAdapter;
