import { ExternalAdapter } from '../types.js';

export const awsS3Adapter: ExternalAdapter = {
  id: 'aws-s3',
  name: 'AWS S3',
  category: 'storage',
  compatibility: 'production-ready',

  serviceInfo: {
    name: 'AWS S3',
    description: 'Amazon Simple Storage Service (S3) is an object storage service offering industry-leading scalability, data availability, security, and performance.',
    useCases: [
      'Static website hosting',
      'Media storage (images, videos)',
      'Backup and archive',
      'Data lake storage',
      'File uploads/downloads',
    ],
    whenToPrefer: [
      'Already using AWS ecosystem',
      'Need enterprise-grade durability (99.999999999%)',
      'Require advanced features like lifecycle policies, cross-region replication',
      'Need tight IAM integration',
    ],
    website: 'https://aws.amazon.com/s3/',
    documentationUrl: 'https://docs.aws.amazon.com/s3/',
  },

  envVars: [
    {
      name: 'AWS_ACCESS_KEY_ID',
      description: 'Access key ID for AWS authentication',
      required: true,
      example: 'AKIAIOSFODNN7EXAMPLE',
      sensitive: true,
    },
    {
      name: 'AWS_SECRET_ACCESS_KEY',
      description: 'Secret access key for AWS authentication',
      required: true,
      example: 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY',
      sensitive: true,
    },
    {
      name: 'AWS_REGION',
      description: 'AWS region for the S3 bucket',
      required: true,
      defaultValue: 'us-east-1',
      example: 'us-west-2',
    },
    {
      name: 'S3_BUCKET_NAME',
      description: 'Name of the S3 bucket to use',
      required: true,
      example: 'my-app-storage',
    },
    {
      name: 'S3_ENDPOINT_URL',
      description: 'Custom endpoint URL (for S3-compatible services like LocalStack)',
      required: false,
      example: 'http://localhost:4566',
    },
  ],

  envVarSecrets: ['AWS_ACCESS_KEY_ID', 'AWS_SECRET_ACCESS_KEY'],

  setupSteps: [
    {
      order: 1,
      title: 'Create AWS Account',
      description: 'Sign up for an AWS account if you do not have one',
      estimatedTime: '10 minutes',
    },
    {
      order: 2,
      title: 'Create S3 Bucket',
      description: 'Create a new S3 bucket in your desired region with appropriate block public access settings',
      command: 'aws s3 mb s3://your-bucket-name --region us-east-1',
      estimatedTime: '5 minutes',
    },
    {
      order: 3,
      title: 'Configure Block Public Access',
      description: 'Ensure "Block all public access" is enabled unless you specifically need public buckets',
      estimatedTime: '2 minutes',
    },
    {
      order: 4,
      title: 'Create IAM User',
      description: 'Create an IAM user with programmatic access and attach S3 policies',
      command: 'aws iam create-user --user-name s3-uploader',
      estimatedTime: '10 minutes',
    },
    {
      order: 5,
      title: 'Attach IAM Policy',
      description: 'Attach policy granting least-privilege access (GetObject, PutObject, DeleteObject on specific prefix)',
      command: `aws iam put-user-policy --user-name s3-uploader --policy-name S3Access --policy-document '{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": ["s3:GetObject", "s3:PutObject", "s3:DeleteObject"],
      "Resource": "arn:aws:s3:::your-bucket-name/uploads/*"
    },
    {
      "Effect": "Allow",
      "Action": ["s3:ListBucket"],
      "Resource": "arn:aws:s3:::your-bucket-name"
    }
  ]
}'`,
      estimatedTime: '10 minutes',
    },
    {
      order: 6,
      title: 'Generate Access Keys',
      description: 'Generate access keys for the IAM user and store them securely',
      command: 'aws iam create-access-key --user-name s3-uploader',
      estimatedTime: '5 minutes',
    },
    {
      order: 7,
      title: 'Configure CORS (if browser access needed)',
      description: 'Set up CORS policy if clients will upload directly from browsers',
      command: `aws s3api put-bucket-cors --bucket your-bucket-name --cors-configuration '{
  "CORSRules": [
    {
      "AllowedOrigins": ["https://your-domain.com"],
      "AllowedMethods": ["GET", "PUT", "POST", "DELETE"],
      "AllowedHeaders": ["*"],
      "MaxAgeSeconds": 3000
    }
  ]
}'`,
      estimatedTime: '10 minutes',
    },
    {
      order: 8,
      title: 'Enable Versioning',
      description: 'Enable versioning for production buckets to recover from accidental deletions',
      command: 'aws s3api put-bucket-versioning --bucket your-bucket-name --versioning-configuration Status=Enabled',
      estimatedTime: '2 minutes',
    },
  ],

  setupNotes: [
    'Enable versioning for production buckets to recover from accidental deletions',
    'Consider using CORS configuration if accessing from browser clients',
    'Set up lifecycle policies for cost-effective storage management',
  ],

  testStrategy: {
    unitTests: [
      'File key generation',
      'URL signing logic',
      'Content type detection',
      'File size validation',
    ],
    integrationTests: [
      'Upload/download operations',
      'Delete operations',
      'Presigned URL generation',
      'Multipart upload for large files',
    ],
    mockStrategy: 'Use AWS SDK mock utilities or LocalStack for local testing',
    fixtures: ['sample-file.txt', 'test-image.jpg'],
  },

  verification: [
    {
      type: 'smoke-test',
      description: 'Upload a test file and verify it exists',
      command: 'aws s3 cp test.txt s3://your-bucket-name/ && aws s3 ls s3://your-bucket-name/test.txt',
    },
    {
      type: 'connection-test',
      description: 'Verify credentials and region configuration',
      command: 'aws s3api head-bucket --bucket your-bucket-name',
    },
  ],

  failureModes: [
    {
      symptom: 'Access Denied errors',
      cause: 'Incorrect IAM permissions or credentials',
      solution: 'Verify AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY are correct. Check IAM policy allows required S3 actions.',
      severity: 'critical',
    },
    {
      symptom: 'Bucket does not exist',
      cause: 'Typo in bucket name or wrong region',
      solution: 'Verify S3_BUCKET_NAME matches exactly and AWS_REGION is correct',
      severity: 'high',
    },
    {
      symptom: 'Slow upload speeds',
      cause: 'Large file without multipart upload or wrong region',
      solution: 'Enable multipart upload for files > 5MB. Consider using closest region.',
      severity: 'medium',
    },
    {
      symptom: 'CORS errors in browser',
      cause: 'Missing or incorrect CORS configuration on bucket',
      solution: 'Configure CORS policy on S3 bucket to allow your domain',
      severity: 'high',
    },
    {
      symptom: 'Presigned URL returns 403',
      cause: 'URL expired or signature mismatch',
      solution: 'Check URL expiration time. Ensure clock is synchronized. Verify endpoint URL matches region.',
      severity: 'high',
    },
    {
      symptom: 'Multipart upload fails',
      cause: 'Network interruption or part size too large',
      solution: 'Use smaller part size (5MB recommended). Implement retry logic.',
      severity: 'medium',
    },
    {
      symptom: 'Object metadata missing',
      cause: 'Metadata not set during upload',
      solution: 'Include Metadata parameter in PutObjectCommand. Note: metadata keys are case-insensitive.',
      severity: 'low',
    },
  ],

  troubleshooting: {
    credentialIssues: {
      'InvalidAccessKeyId': 'Access key does not exist. Verify in AWS IAM console.',
      'SecretAccessKey': 'Secret key is incorrect. Regenerate access keys.',
      'AccessDenied': 'IAM user lacks s3:* permissions on the bucket/prefix.',
    },
    commonErrors: {
      'NoSuchBucket': 'Bucket name is incorrect or bucket was deleted.',
      'PermanentRedirect': 'Using wrong endpoint. Use regional endpoint for bucket.',
      'MalformedPolicy': 'Bucket policy JSON is invalid. Use AWS Policy Validator.',
    },
  },

  localCaveats: {
    limitations: [
      'Network latency when testing against real AWS',
      'Costs incurred for each test operation',
      'Cannot test failure scenarios reliably',
    ],
    requiredServices: ['LocalStack (optional for local emulation)'],
    dockerComposeExample: `localstack:
  image: localstack/localstack
  ports:
    - "4566:4566"
  environment:
    - SERVICES=s3
    - DEFAULT_REGION=us-east-1`,
    emulationOptions: ['LocalStack', 'MinIO', 'Local S3 compatible storage'],
  },

  productionCaveats: {
    requirements: [
      'Enable versioning for data recovery',
      'Configure appropriate storage class (Standard, IA, Glacier)',
      'Set up bucket policies for security',
    ],
    monitoring: [
      'Monitor S3 API usage with CloudTrail',
      'Set up billing alerts',
      'Track storage metrics with CloudWatch',
    ],
    scalingConsiderations: [
      'S3 handles unlimited scale automatically',
      'Consider transfer acceleration for global access',
      'Use CloudFront for frequently accessed content',
    ],
    securityConsiderations: [
      'Never commit AWS credentials to version control',
      'Use IAM roles instead of access keys when possible',
      'Enable MFA Delete on buckets',
      'Use VPC endpoints for private access',
      'Use presigned URLs instead of making objects public',
    ],
    backupStrategy: 'Enable S3 Versioning and Cross-Region Replication for critical data',
  },

  uploadPatterns: {
    serverSide: {
      title: 'Server-Side Upload',
      description: 'Server uploads files directly to S3',
      useWhen: ['Need to validate/process files before storage', 'Server must track all uploads', 'Simple upload workflow'],
      pros: ['Full control over content', 'Can validate size/type', 'Easy to add metadata'],
      cons: ['Server bandwidth costs', 'Server becomes bottleneck', 'Higher memory usage for large files'],
    },
    presignedUpload: {
      title: 'Presigned Upload URL',
      description: 'Client uploads directly to S3 using a temporary signed URL',
      useWhen: ['Scalability is critical', 'Many concurrent uploads', 'Avoid server bottleneck'],
      pros: ['Server only generates URL', 'No bandwidth cost on server', 'Scales horizontally'],
      cons: ['Limited validation before upload', 'URL could be exploited if leaked', 'More complex error handling'],
      securityNotes: [
        'Use short expiration times (5-15 minutes)',
        'Validate Content-Type header matches file',
        'Use unique prefixes per user to isolate uploads',
        'Set maximum file size limits',
      ],
    },
    presignedDownload: {
      title: 'Presigned Download URL',
      description: 'Client downloads directly from S3 using a temporary signed URL',
      useWhen: ['Private objects need temporary access', 'Avoid making objects public', 'Time-limited access'],
      pros: ['Objects stay private', 'Access can be time-limited', 'No proxy server needed'],
      cons: ['URL can be shared before expiration', 'Need to handle URL expiration errors'],
      securityNotes: [
        'Use short expiration for sensitive content',
        'Consider using CloudFront signed URLs for additional control',
        'Log all presigned URL access for audit',
      ],
    },
    multipartUpload: {
      title: 'Multipart Upload',
      description: 'Large file upload using parallel parts',
      useWhen: ['Files larger than 5MB', 'Unreliable network conditions', 'Need resumable uploads'],
      pros: ['Resumable on failure', 'Parallel uploads faster', 'Better error handling'],
      cons: ['More complex implementation', 'Overhead for small files', 'Must clean up incomplete uploads'],
    },
  },

  integrationTemplate: {
    packageName: '@aws-sdk/client-s3',
    imports: [
      "import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';",
      "import { getSignedUrl } from '@aws-sdk/s3-request-presigner';",
    ],
    clientSetup: `const s3Client = new S3Client({
  region: process.env.AWS_REGION || 'us-east-1',
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID!,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY!,
  },
});

${process.env.S3_ENDPOINT_URL ? `// For LocalStack/testing
s3Client.config.endpoint = '${process.env.S3_ENDPOINT_URL}';
s3Client.config.forcePathStyle = true;` : ''}`,
    basicUsage: `// Upload file
const uploadCommand = new PutObjectCommand({
  Bucket: process.env.S3_BUCKET_NAME,
  Key: 'uploads/file.txt',
  Body: fileBuffer,
  ContentType: 'text/plain',
});
await s3Client.send(uploadCommand);

// Get presigned URL for download
const getCommand = new GetObjectCommand({
  Bucket: process.env.S3_BUCKET_NAME,
  Key: 'uploads/file.txt',
});
const signedUrl = await getSignedUrl(s3Client, getCommand, { expiresIn: 3600 });`,
    envExample: `# AWS S3 Configuration
AWS_ACCESS_KEY_ID=AKIAIOSFODNN7EXAMPLE
AWS_SECRET_ACCESS_KEY=wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY
AWS_REGION=us-east-1
S3_BUCKET_NAME=my-app-storage
# S3_ENDPOINT_URL=http://localhost:4566  # For LocalStack`,
  },

  // Reference to implementation module
  implementationModule: './implementations/storage/s3-storage.js',
};

export default awsS3Adapter;
