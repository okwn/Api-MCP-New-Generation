import { ExternalAdapter } from '../types.js';

export const cloudflareR2Adapter: ExternalAdapter = {
  id: 'cloudflare-r2',
  name: 'Cloudflare R2',
  category: 'storage',
  compatibility: 'production-ready',

  serviceInfo: {
    name: 'Cloudflare R2',
    description: 'Cloudflare R2 is an S3-compatible object storage that allows developers to store large amounts of unstructured data without the egress fees typical of other cloud providers.',
    useCases: [
      'Media storage with cost savings on egress',
      'Backup storage',
      'Static website hosting',
      'Data lake storage',
      'Multi-cloud migration from S3',
    ],
    whenToPrefer: [
      'Need S3 compatibility without egress fees',
      'Already using Cloudflare for CDN or other services',
      'Cost-sensitive projects with large data egress',
      'Want to avoid vendor lock-in (S3-compatible)',
    ],
    website: 'https://www.cloudflare.com/products/r2/',
    documentationUrl: 'https://developers.cloudflare.com/r2/',
  },

  envVars: [
    {
      name: 'R2_ACCOUNT_ID',
      description: 'Cloudflare account ID found in the Cloudflare dashboard',
      required: true,
      example: '1a2b3c4d5e6f7g8h9i0j1a2b3c4d5e6f',
      sensitive: false,
    },
    {
      name: 'R2_ACCESS_KEY_ID',
      description: 'R2 API token access key ID',
      required: true,
      example: '1a2b3c4d5e6f7g8h9i0j',
      sensitive: true,
    },
    {
      name: 'R2_SECRET_ACCESS_KEY',
      description: 'R2 API token secret access key',
      required: true,
      example: '1a2b3c4d5e6f7g8h9i0j1a2b3c4d5e6f7g8h9i0j',
      sensitive: true,
    },
    {
      name: 'R2_BUCKET_NAME',
      description: 'Name of the R2 bucket to use',
      required: true,
      example: 'my-app-storage',
    },
    {
      name: 'R2_PUBLIC_URL',
      description: 'Public URL for accessing R2 objects (Custom Domain or R2.dev subdomain)',
      required: false,
      example: 'https://files.example.com',
    },
  ],

  envVarSecrets: ['R2_ACCESS_KEY_ID', 'R2_SECRET_ACCESS_KEY'],

  setupSteps: [
    {
      order: 1,
      title: 'Create Cloudflare Account',
      description: 'Sign up for Cloudflare and verify your domain (if using custom domain)',
      estimatedTime: '10 minutes',
    },
    {
      order: 2,
      title: 'Enable R2 Storage',
      description: 'Go to Cloudflare Dashboard > R2 > Enable R2 storage',
      estimatedTime: '5 minutes',
    },
    {
      order: 3,
      title: 'Create R2 Bucket',
      description: 'Create a new R2 bucket with your desired name and region',
      estimatedTime: '5 minutes',
    },
    {
      order: 4,
      title: 'Create API Token',
      description: 'Create an R2 API token with appropriate permissions (Admin, Read, Write)',
      command: 'curl -X POST "https://api.cloudflare.com/client/v4/user/tokens" -H "Authorization: Bearer $CLOUDFLARE_API_TOKEN" ...',
      estimatedTime: '10 minutes',
    },
    {
      order: 5,
      title: 'Configure Public Access (Optional)',
      description: 'Set up a Custom Domain or use R2.dev subdomain for public access',
      estimatedTime: '15 minutes',
    },
  ],

  setupNotes: [
    'R2 does not charge egress fees - design for this advantage',
    'Use Workers for serverless R2 access patterns',
    'Consider setting up Cache Rules for frequently accessed objects',
  ],

  testStrategy: {
    unitTests: [
      'File key generation',
      'URL generation logic',
      'Content type detection',
    ],
    integrationTests: [
      'Upload/download operations',
      'Delete operations',
      'Presigned URL generation',
      'Public URL access',
    ],
    mockStrategy: 'Use MinIO with S3-compatible mode or Cloudflare Workers with test fixtures',
    fixtures: ['sample-file.txt', 'test-image.jpg'],
  },

  verification: [
    {
      type: 'smoke-test',
      description: 'Upload a test file and verify it exists',
      command: 'curl -X PUT "https://api.cloudflare.com/client/v4/r2/buckets/{bucket}/objects/test.txt" ...',
    },
    {
      type: 'connection-test',
      description: 'List buckets to verify credentials',
      command: 'curl "https://api.cloudflare.com/client/v4/r2/buckets" -H "Authorization: Bearer $R2_API_TOKEN"',
    },
  ],

  failureModes: [
    {
      symptom: 'Authentication failed',
      cause: 'Invalid API token or credentials',
      solution: 'Verify R2_ACCESS_KEY_ID and R2_SECRET_ACCESS_KEY are correct. Check token permissions.',
      severity: 'critical',
    },
    {
      symptom: 'Bucket not found',
      cause: 'Wrong bucket name or account mismatch',
      solution: 'Verify R2_BUCKET_NAME and R2_ACCOUNT_ID are correct',
      severity: 'high',
    },
    {
      symptom: 'CORS errors in browser',
      cause: 'Missing CORS policy on bucket',
      solution: 'Configure CORS rules via Cloudflare Dashboard or API',
      severity: 'high',
    },
    {
      symptom: 'Public URL not accessible',
      cause: 'Custom domain not configured or DNS not pointing correctly',
      solution: 'Verify R2_PUBLIC_URL is set and DNS is properly configured',
      severity: 'medium',
    },
  ],

  localCaveats: {
    limitations: [
      'No local emulation for R2 (unlike LocalStack for S3)',
      'Need actual Cloudflare account for testing',
      'Network latency during development',
    ],
    requiredServices: ['Cloudflare account with R2 enabled'],
    emulationOptions: ['MinIO in S3-compatible mode', 'LocalStack (different provider)'],
  },

  productionCaveats: {
    requirements: [
      'Configure appropriate access policies',
      'Set up rate limiting for public access',
      'Use Workers for serverless access patterns',
    ],
    monitoring: [
      'Monitor storage usage in Cloudflare Dashboard',
      'Set up alerts for unusual access patterns',
    ],
    scalingConsiderations: [
      'R2 scales automatically - no configuration needed',
      'Consider Workers for high-traffic access patterns',
      'Use Cache Rules to reduce API calls',
    ],
    securityConsiderations: [
      'Never commit API tokens to version control',
      'Use minimal permissions for API tokens',
      'Enable CORS only for allowed domains',
      'Consider private bucket access for sensitive files',
    ],
  },

  integrationTemplate: {
    packageName: '@aws-sdk/client-s3',
    imports: [
      "import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';",
      "import { getSignedUrl } from '@aws-sdk/s3-request-presigner';",
    ],
    clientSetup: `const r2Client = new S3Client({
  region: 'auto',
  endpoint: \`https://\${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com\`,
  credentials: {
    accessKeyId: process.env.R2_ACCESS_KEY_ID!,
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY!,
  },
});`,
    basicUsage: `// Upload file
const uploadCommand = new PutObjectCommand({
  Bucket: process.env.R2_BUCKET_NAME,
  Key: 'uploads/file.txt',
  Body: fileBuffer,
  ContentType: 'text/plain',
});
await r2Client.send(uploadCommand);

// Get presigned URL
const getCommand = new GetObjectCommand({
  Bucket: process.env.R2_BUCKET_NAME,
  Key: 'uploads/file.txt',
});
const signedUrl = await getSignedUrl(r2Client, getCommand, { expiresIn: 3600 });`,
    envExample: `# Cloudflare R2 Configuration
R2_ACCOUNT_ID=1a2b3c4d5e6f7g8h9i0j1a2b3c4d5e6f
R2_ACCESS_KEY_ID=1a2b3c4d5e6f7g8h9i0j
R2_SECRET_ACCESS_KEY=1a2b3c4d5e6f7g8h9i0j1a2b3c4d5e6f7g8h9i0j
R2_BUCKET_NAME=my-app-storage
R2_PUBLIC_URL=https://files.example.com`,
  },
};

export default cloudflareR2Adapter;
