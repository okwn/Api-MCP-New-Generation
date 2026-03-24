import { ExternalAdapter } from '../types.js';

export const supabaseStorageAdapter: ExternalAdapter = {
  id: 'supabase-storage',
  name: 'Supabase Storage',
  category: 'storage',
  compatibility: 'production-ready',

  serviceInfo: {
    name: 'Supabase Storage',
    description: 'Supabase Storage is a service for managing user-generated content like images and videos, built on S3-compatible object storage with a REST API and Row Level Security policies.',
    useCases: [
      'User profile images',
      'Media uploads (images, videos, audio)',
      'Document storage',
      'Private file storage with access control',
      'Public file hosting',
    ],
    whenToPrefer: [
      'Already using Supabase for database/auth',
      'Need easy-to-use REST API for file operations',
      'Want built-in Row Level Security for access control',
      'Need simple image transformations (resize, format)',
      'Pre-signed URL generation without AWS SDK',
    ],
    website: 'https://supabase.com/storage',
    documentationUrl: 'https://supabase.com/docs/guides/storage',
  },

  envVars: [
    {
      name: 'SUPABASE_URL',
      description: 'Supabase project URL found in project settings',
      required: true,
      example: 'https://xxxxx.supabase.co',
      sensitive: false,
    },
    {
      name: 'SUPABASE_ANON_KEY',
      description: 'Supabase anonymous (public) key for client-side operations',
      required: true,
      example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
      sensitive: true,
    },
    {
      name: 'SUPABASE_SERVICE_ROLE_KEY',
      description: 'Supabase service role key for server-side operations (keep secret!)',
      required: true,
      example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
      sensitive: true,
    },
    {
      name: 'SUPABASE_STORAGE_BUCKET',
      description: 'Default storage bucket name',
      required: true,
      example: 'user-uploads',
    },
  ],

  envVarSecrets: ['SUPABASE_ANON_KEY', 'SUPABASE_SERVICE_ROLE_KEY'],

  setupSteps: [
    {
      order: 1,
      title: 'Create Supabase Account',
      description: 'Sign up for Supabase at supabase.com and create a new project',
      estimatedTime: '5 minutes',
    },
    {
      order: 2,
      title: 'Create Storage Bucket',
      description: 'Go to Storage in Supabase dashboard and create a new bucket',
      command: 'supabase storage create bucket user-uploads --public',
      estimatedTime: '5 minutes',
    },
    {
      order: 3,
      title: 'Configure Storage Policies',
      description: 'Set up Row Level Security policies for the bucket to control access',
      estimatedTime: '15 minutes',
    },
    {
      order: 4,
      title: 'Get API Keys',
      description: 'Retrieve SUPABASE_URL and keys from Project Settings > API',
      estimatedTime: '5 minutes',
    },
  ],

  setupNotes: [
    'Storage buckets can be public or private',
    'Use RLS policies for fine-grained access control',
    'Built-in image transformation API available at /storage/v1/image/<bucket>/<path>',
    'Can create multiple buckets for different content types',
  ],

  testStrategy: {
    unitTests: [
      'File path validation',
      'MIME type detection',
      'URL generation',
      'Policy evaluation logic',
    ],
    integrationTests: [
      'Upload operations',
      'Download operations',
      'Delete operations',
      'Public/private access',
      'RLS policy enforcement',
    ],
    mockStrategy: 'Use Supabase local development with `supabase start` or mock storage API',
    fixtures: ['test-image.jpg', 'sample.pdf'],
  },

  verification: [
    {
      type: 'smoke-test',
      description: 'Upload a test file using the storage API',
      command: 'curl -X POST "https://<project>.supabase.co/storage/v1/object/<bucket>/test.txt" -H "Authorization: Bearer <anon_key>" -d "test content"',
    },
    {
      type: 'connection-test',
      description: 'List buckets to verify credentials',
      command: 'curl "https://<project>.supabase.co/storage/v1/bucket" -H "apikey: <anon_key>"',
    },
  ],

  failureModes: [
    {
      symptom: 'Storage bucket not found',
      cause: 'Bucket not created or incorrect bucket name',
      solution: 'Verify SUPABASE_STORAGE_BUCKET matches an existing bucket',
      severity: 'high',
    },
    {
      symptom: 'Permission denied',
      cause: 'RLS policies blocking access or invalid anon key',
      solution: 'Check RLS policies allow the operation and anon key is valid',
      severity: 'high',
    },
    {
      symptom: 'File too large',
      cause: 'Exceeded size limits (50MB default for uploaded files)',
      solution: 'Configure storage limits or split large files',
      severity: 'medium',
    },
    {
      symptom: 'Invalid content type',
      cause: 'Trying to upload disallowed file type',
      solution: 'Check allowed MIME types in bucket settings',
      severity: 'low',
    },
  ],

  localCaveats: {
    limitations: [
      'Local development requires `supabase start` running',
      'Some features like image transformations require network',
    ],
    requiredServices: ['Supabase CLI for local development'],
    dockerComposeExample: `supabase:
  image: supabase/postgres:15.1.0.147
  ports:
    - "54321:5432"
  environment:
    POSTGRES_PASSWORD: postgres
    POSTGRES_DB: postgres`,
    emulationOptions: ['Supabase local CLI', 'Mock storage API'],
  },

  productionCaveats: {
    requirements: [
      'Configure appropriate RLS policies for all buckets',
      'Set up storage bandwidth limits if needed',
      'Consider CDN integration for large media files',
    ],
    monitoring: [
      'Monitor storage usage in Supabase Dashboard',
      'Track API usage and bandwidth',
    ],
    scalingConsiderations: [
      'Supabase handles scaling automatically',
      'Consider CDN for global media delivery',
      'Use appropriate storage tier for access patterns',
    ],
    securityConsiderations: [
      'Never expose SERVICE_ROLE_KEY on client',
      'Use RLS policies to protect user files',
      'Validate file types server-side before upload',
      'Set maximum file size limits',
    ],
  },

  integrationTemplate: {
    packageName: '@supabase/storage-js',
    imports: [
      "import { createClient } from '@supabase/supabase-js';",
      "import { StorageBucketClient } from '@supabase/storage-js';",
    ],
    clientSetup: `import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  {
    auth: {
      persistSession: false,
    },
  }
);

// Or use Storage client directly
const storageUrl = \`\${process.env.SUPABASE_URL!}/storage/v1\`;
const storageClient = new StorageBucketClient(storageUrl, {
  apikey: process.env.SUPABASE_SERVICE_ROLE_KEY!,
});`,
    basicUsage: `// Upload file
const { data, error } = await supabase.storage
  .from(process.env.SUPABASE_STORAGE_BUCKET!)
  .upload('user-123/profile.jpg', fileBuffer, {
    contentType: 'image/jpeg',
    upsert: true,
  });

// Get public URL
const { data: urlData } = supabase.storage
  .from(process.env.SUPABASE_STORAGE_BUCKET!)
  .getPublicUrl('user-123/profile.jpg');

// Delete file
await supabase.storage
  .from(process.env.SUPABASE_STORAGE_BUCKET!)
  .remove(['user-123/profile.jpg']);`,
    envExample: `# Supabase Storage Configuration
SUPABASE_URL=https://xxxxx.supabase.co
SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
SUPABASE_SERVICE_ROLE_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
SUPABASE_STORAGE_BUCKET=user-uploads`,
  },
};

export default supabaseStorageAdapter;
