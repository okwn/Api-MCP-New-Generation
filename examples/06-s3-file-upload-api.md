# Example 6: S3 File Upload API

**Use Case:** API for handling file uploads to AWS S3 with presigned URLs
**Difficulty:** Intermediate
**Stack:** Express + AWS S3 + presigned URLs

---

## Architecture

```
┌─────────────────┐     ┌─────────────────┐     ┌─────────────────┐
│   Browser        │────▶│   Express API    │────▶│   AWS S3         │
│   (direct       │     │   :3000          │     │   buckets/       │
│    upload)      │◀────│   (presigned     │     │                   │
│                   │     │    URLs)         │     │                   │
└─────────────────┘     └─────────────────┘     └─────────────────┘
```

---

## Step 1: Project Setup

```bash
mkdir s3-upload-api && cd s3-upload-api

cat > package.json << 'EOF'
{
  "name": "s3-upload-api",
  "version": "1.0.0",
  "type": "module",
  "scripts": {
    "dev": "tsx watch src/index.ts",
    "build": "tsc",
    "start": "node dist/index.js",
    "test": "vitest run"
  },
  "dependencies": {
    "express": "^4.18.2",
    "@aws-sdk/client-s3": "^3.490.0",
    "@aws-sdk/s3-request-presigner": "^3.490.0",
    "@aws-sdk/lib-storage": "^3.490.0",
    "zod": "^3.22.4",
    "cors": "^2.8.5",
    "helmet": "^7.1.0",
    "dotenv": "^16.3.1",
    "uuid": "^9.0.1"
  },
  "devDependencies": {
    "@types/express": "^4.17.21",
    "@types/node": "^20.10.0",
    "@types/uuid": "^9.0.7",
    "typescript": "^5.3.0",
    "tsx": "^4.6.0",
    "vitest": "^1.1.0"
  }
}
EOF

npm install
```

---

## Step 2: S3 Configuration

### AWS IAM Policy

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "AllowS3Uploads",
      "Effect": "Allow",
      "Action": [
        "s3:PutObject",
        "s3:GetObject",
        "s3:DeleteObject",
        "s3:ListBucket"
      ],
      "Resource": [
        "arn:aws:s3:::your-bucket-name",
        "arn:aws:s3:::your-bucket-name/*"
      ]
    },
    {
      "Sid": "AllowPresignedUrls",
      "Effect": "Allow",
      "Action": [
        "s3:PutObject",
        "s3:GetObject"
      ],
      "Resource": "*",
      "Condition": {
        "StringEquals": {
          "s3:authType": "REST-ASSUMED-ROLE"
        }
      }
    }
  ]
}
```

### Create Bucket (AWS Console or CLI)

```bash
# Create bucket
aws s3 mb s3://your-bucket-name --region us-east-1

# Enable CORS
aws s3api put-bucket-cors --bucket your-bucket-name --cors-configuration '{
  "CORSRules": [
    {
      "AllowedOrigins": ["http://localhost:5173"],
      "AllowedMethods": ["GET", "PUT", "POST", "DELETE"],
      "AllowedHeaders": ["*"],
      "ExposeHeaders": ["ETag"],
      "MaxAgeSeconds": 3600
    }
  ]
}'
```

---

## Step 3: Express Application

```typescript
// src/index.ts
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { config } from 'dotenv';
import { s3Router } from './routes/s3.js';
import { healthRouter } from './routes/health.js';

config();

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(helmet());
app.use(cors({
  origin: process.env.CORS_ORIGIN,
  credentials: true,
}));
app.use(express.json());

// Routes
app.use('/s3', s3Router);
app.use('/health', healthRouter);

app.listen(PORT, () => {
  console.log(`API running on port ${PORT}`);
});
```

---

## Step 4: S3 Service

```typescript
// src/services/s3-service.ts
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
  HeadBucketCommand,
  ListObjectsV2Command,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { Upload } from '@aws-sdk/lib-storage';
import { v4 as uuidv4 } from 'uuid';

const s3Client = new S3Client({
  region: process.env.AWS_REGION || 'us-east-1',
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID!,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY!,
  },
});

const BUCKET_NAME = process.env.S3_BUCKET_NAME!;
const PRESIGNED_EXPIRY = 3600; // 1 hour

export interface UploadParams {
  filename: string;
  contentType: string;
  size?: number; // Max size in bytes
  folder?: string;
}

export interface DownloadParams {
  key: string;
  expiresIn?: number;
}

export interface PresignedUploadUrl {
  uploadUrl: string;
  key: string;
  expiresIn: number;
}

export interface PresignedDownloadUrl {
  downloadUrl: string;
  key: string;
  expiresIn: number;
}

// Check if bucket exists and is accessible
export async function checkBucketAccess(): Promise<boolean> {
  try {
    await s3Client.send(new HeadBucketCommand({ Bucket: BUCKET_NAME }));
    return true;
  } catch (error: any) {
    console.error('Bucket access check failed:', error.message);
    return false;
  }
}

// Generate presigned URL for direct client upload
export async function getPresignedUploadUrl(params: UploadParams): Promise<PresignedUploadUrl> {
  const key = params.folder
    ? `${params.folder}/${uuidv4()}-${params.filename}`
    : `${uuidv4()}-${params.filename}`;

  const command = new PutObjectCommand({
    Bucket: BUCKET_NAME,
    Key: key,
    ContentType: params.contentType,
    ...(params.size && { ContentLengthRange: [0, params.size] }),
  });

  const uploadUrl = await getSignedUrl(s3Client, command, {
    expiresIn: PRESIGNED_EXPIRY,
  });

  return {
    uploadUrl,
    key,
    expiresIn: PRESIGNED_EXPIRY,
  };
}

// Generate presigned URL for direct client download
export async function getPresignedDownloadUrl(params: DownloadParams): Promise<PresignedDownloadUrl> {
  const command = new GetObjectCommand({
    Bucket: BUCKET_NAME,
    Key: params.key,
  });

  const downloadUrl = await getSignedUrl(s3Client, command, {
    expiresIn: params.expiresIn || PRESIGNED_EXPIRY,
  });

  return {
    downloadUrl,
    key: params.key,
    expiresIn: params.expiresIn || PRESIGNED_EXPIRY,
  };
}

// Server-side upload (for small files or backend processing)
export async function uploadFile(
  key: string,
  body: Buffer | Uint8Array,
  contentType: string
): Promise<void> {
  const command = new PutObjectCommand({
    Bucket: BUCKET_NAME,
    Key: key,
    Body: body,
    ContentType: contentType,
  });

  await s3Client.send(command);
}

// Server-side download
export async function downloadFile(key: string): Promise<Buffer> {
  const command = new GetObjectCommand({
    Bucket: BUCKET_NAME,
    Key: key,
  });

  const response = await s3Client.send(command);
  const stream = response.Body as NodeJS.ReadableStream;

  const chunks: Buffer[] = [];
  for await (const chunk of stream) {
    chunks.push(Buffer.from(chunk));
  }

  return Buffer.concat(chunks);
}

// Delete file
export async function deleteFile(key: string): Promise<void> {
  const command = new DeleteObjectCommand({
    Bucket: BUCKET_NAME,
    Key: key,
  });

  await s3Client.send(command);
}

// List files in folder
export async function listFiles(prefix?: string): Promise<string[]> {
  const command = new ListObjectsV2Command({
    Bucket: BUCKET_NAME,
    Prefix: prefix,
  });

  const response = await s3Client.send(command);
  return (response.Contents || []).map(obj => obj.Key!);
}

// Multipart upload (for large files)
export async function multipartUpload(
  key: string,
  body: Buffer | Uint8Array,
  contentType: string
): Promise<void> {
  const upload = new Upload({
    client: s3Client,
    params: {
      Bucket: BUCKET_NAME,
      Key: key,
      Body: body,
      ContentType: contentType,
    },
    queueSize: 4, // Concurrent parts
    partSize: 5 * 1024 * 1024, // 5MB parts
  });

  upload.on('httpUploadProgress', (progress) => {
    console.log(`Upload progress: ${progress.loaded}/${progress.total}`);
  });

  await upload.done();
}
```

---

## Step 5: S3 Routes

```typescript
// src/routes/s3.ts
import { Router } from 'express';
import { z } from 'zod';
import { v4 as uuidv4 } from 'uuid';
import {
  getPresignedUploadUrl,
  getPresignedDownloadUrl,
  uploadFile,
  downloadFile,
  deleteFile,
  listFiles,
  multipartUpload,
  checkBucketAccess,
} from '../services/s3-service.js';

export const s3Router = Router();

const presignedUploadSchema = z.object({
  filename: z.string().min(1),
  contentType: z.string().min(1),
  size: z.number().optional(),
  folder: z.string().optional(),
});

const presignedDownloadSchema = z.object({
  key: z.string().min(1),
  expiresIn: z.number().optional(),
});

const serverUploadSchema = z.object({
  key: z.string().min(1),
  contentType: z.string().min(1),
  base64: z.string(),
});

const deleteSchema = z.object({
  key: z.string().min(1),
});

// Check S3 connectivity
s3Router.get('/status', async (req, res) => {
  const accessible = await checkBucketAccess();

  return res.json({
    status: accessible ? 'connected' : 'error',
    bucket: process.env.S3_BUCKET_NAME,
    region: process.env.AWS_REGION,
  });
});

// Generate presigned upload URL (for direct client upload)
s3Router.post('/presigned-upload', async (req, res) => {
  try {
    const body = presignedUploadSchema.parse(req.body);

    // Validate content type
    const allowedTypes = [
      'image/jpeg',
      'image/png',
      'image/gif',
      'image/webp',
      'application/pdf',
      'text/plain',
      'application/json',
    ];

    if (!allowedTypes.includes(body.contentType)) {
      return res.status(400).json({
        error: 'Invalid content type',
        allowedTypes,
      });
    }

    // Validate file size (max 10MB for presigned, 5MB for server upload)
    if (body.size && body.size > 10 * 1024 * 1024) {
      return res.status(400).json({
        error: 'File too large for presigned upload (max 10MB)',
      });
    }

    const result = await getPresignedUploadUrl({
      filename: body.filename,
      contentType: body.contentType,
      size: body.size,
      folder: body.folder,
    });

    return res.json(result);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: error.errors });
    }
    console.error('Presigned upload error:', error);
    return res.status(500).json({ error: 'Failed to generate upload URL' });
  }
});

// Generate presigned download URL
s3Router.post('/presigned-download', async (req, res) => {
  try {
    const body = presignedDownloadSchema.parse(req.body);

    const result = await getPresignedDownloadUrl({
      key: body.key,
      expiresIn: body.expiresIn,
    });

    return res.json(result);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: error.errors });
    }
    console.error('Presigned download error:', error);
    return res.status(500).json({ error: 'Failed to generate download URL' });
  }
});

// Server-side upload (for small files or when you need to process before upload)
s3Router.post('/upload', async (req, res) => {
  try {
    const body = serverUploadSchema.parse(req.body);

    if (!process.env.AWS_ACCESS_KEY_ID) {
      return res.status(500).json({ error: 'S3 not configured' });
    }

    const buffer = Buffer.from(body.base64, 'base64');
    const key = `${body.folder || 'uploads'}/${uuidv4()}-${Date.now()}`;

    await uploadFile(key, buffer, body.contentType);

    return res.status(201).json({
      key,
      url: `https://${process.env.S3_BUCKET_NAME}.s3.${process.env.AWS_REGION}.amazonaws.com/${key}`,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: error.errors });
    }
    console.error('Upload error:', error);
    return res.status(500).json({ error: 'Failed to upload file' });
  }
});

// Server-side multipart upload (for large files)
s3Router.post('/multipart-upload', async (req, res) => {
  try {
    const body = serverUploadSchema.parse(req.body);

    if (!process.env.AWS_ACCESS_KEY_ID) {
      return res.status(500).json({ error: 'S3 not configured' });
    }

    const buffer = Buffer.from(body.base64, 'base64');
    const key = `${body.folder || 'uploads'}/${uuidv4()}-${Date.now()}`;

    await multipartUpload(key, buffer, body.contentType);

    return res.status(201).json({
      key,
      url: `https://${process.env.S3_BUCKET_NAME}.s3.${process.env.AWS_REGION}.amazonaws.com/${key}`,
    });
  } catch (error) {
    console.error('Multipart upload error:', error);
    return res.status(500).json({ error: 'Failed to upload file' });
  }
});

// Download file (server-side)
s3Router.get('/download/:key(*+)', async (req, res) => {
  try {
    const { key } = req.params;

    const buffer = await downloadFile(decodeURIComponent(key));

    return res.send(buffer);
  } catch (error: any) {
    if (error.name === 'NoSuchKey') {
      return res.status(404).json({ error: 'File not found' });
    }
    console.error('Download error:', error);
    return res.status(500).json({ error: 'Failed to download file' });
  }
});

// Delete file
s3Router.delete('/', async (req, res) => {
  try {
    const body = deleteSchema.parse(req.body);

    await deleteFile(body.key);

    return res.status(204).send();
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: error.errors });
    }
    console.error('Delete error:', error);
    return res.status(500).json({ error: 'Failed to delete file' });
  }
});

// List files
s3Router.get('/files', async (req, res) => {
  try {
    const { prefix } = req.query;

    const files = await listFiles(prefix as string | undefined);

    return res.json({
      files: files.map(key => ({
        key,
        url: `https://${process.env.S3_BUCKET_NAME}.s3.${process.env.AWS_REGION}.amazonaws.com/${key}`,
      })),
    });
  } catch (error) {
    console.error('List files error:', error);
    return res.status(500).json({ error: 'Failed to list files' });
  }
});
```

```typescript
// src/routes/health.ts
import { Router } from 'express';
import { checkBucketAccess } from '../services/s3-service.js';

export const healthRouter = Router();

healthRouter.get('/', async (req, res) => {
  const s3Accessible = await checkBucketAccess();

  res.json({
    status: s3Accessible ? 'healthy' : 'degraded',
    s3: s3Accessible ? 'connected' : 'error',
    timestamp: new Date().toISOString(),
  });
});
```

---

## Step 6: Frontend Upload Example

```typescript
// Frontend: React component for file upload using presigned URL

async function uploadFile(file: File) {
  // 1. Get presigned URL from our API
  const { uploadUrl, key } = await fetch('/s3/presigned-upload', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      filename: file.name,
      contentType: file.type,
      size: file.size,
      folder: 'user-uploads',
    }),
  }).then(res => res.json());

  // 2. Upload directly to S3 using presigned URL
  await fetch(uploadUrl, {
    method: 'PUT',
    headers: { 'Content-Type': file.type },
    body: file,
  });

  // 3. Return the S3 key for reference
  return { key };
}

async function downloadFile(key: string) {
  // 1. Get presigned download URL
  const { downloadUrl } = await fetch('/s3/presigned-download', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ key }),
  }).then(res => res.json());

  // 2. Download directly from S3
  const response = await fetch(downloadUrl);
  const blob = await response.blob();

  return blob;
}
```

---

## Step 7: Environment Variables

```bash
# .env
NODE_ENV=development
PORT=3000
AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=AKIA...
AWS_SECRET_ACCESS_KEY=...
S3_BUCKET_NAME=my-upload-bucket
CORS_ORIGIN=http://localhost:5173
```

```bash
# .env.example
NODE_ENV=development
PORT=3000
# AWS region for S3
AWS_REGION=us-east-1
# AWS credentials (use IAM roles in production, not access keys)
AWS_ACCESS_KEY_ID=AKIA...
AWS_SECRET_ACCESS_KEY=...
# S3 bucket name
S3_BUCKET_NAME=my-upload-bucket
# Allowed CORS origin
CORS_ORIGIN=http://localhost:5173
```

---

## Step 8: Verification

```bash
# 1. Configure AWS credentials
export AWS_ACCESS_KEY_ID="your-access-key"
export AWS_SECRET_ACCESS_KEY="your-secret-key"
export AWS_REGION="us-east-1"
export S3_BUCKET_NAME="your-bucket-name"

# 2. Start server
npm run dev

# 3. Check S3 status
curl http://localhost:3000/s3/status
# {"status":"connected","bucket":"your-bucket-name","region":"us-east-1"}

# 4. Get presigned upload URL
curl -X POST http://localhost:3000/s3/presigned-upload \
  -H "Content-Type: application/json" \
  -d '{"filename":"test.jpg","contentType":"image/jpeg","size":1024,"folder":"test"}'
# {"uploadUrl":"https://...","key":"test/uuid-test.jpg","expiresIn":3600}

# 5. Upload file directly to S3 (using the presigned URL)
curl -X PUT -H "Content-Type: image/jpeg" \
  --data-binary @test.jpg \
  "https://your-presigned-url"

# 6. Get presigned download URL
curl -X POST http://localhost:3000/s3/presigned-download \
  -H "Content-Type: application/json" \
  -d '{"key":"test/uuid-test.jpg"}'
# {"downloadUrl":"https://...","key":"test/uuid-test.jpg","expiresIn":3600}

# 7. List files
curl "http://localhost:3000/s3/files?prefix=test"
# {"files":[{"key":"test/uuid-test.jpg","url":"https://..."}]}

# 8. Delete file
curl -X DELETE http://localhost:3000/s3/ \
  -H "Content-Type: application/json" \
  -d '{"key":"test/uuid-test.jpg"}'
```

---

## Common Failures

| Symptom | Cause | Fix |
|---------|-------|-----|
| `CredentialsError` | Missing or wrong AWS credentials | Check AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY |
| `Bucket does not exist` | Wrong bucket name or region | Verify S3_BUCKET_NAME and AWS_REGION |
| `Access Denied` | IAM policy missing permissions | Add S3 permissions to IAM role/user |
| `CORS error in browser` | Bucket CORS not configured | Configure CORS on S3 bucket |
| `Signature mismatch` | Presigned URL expired | URL only valid for 1 hour by default |
| `ContentLengthRange error` | File too large | Increase or remove size limit |

---

## Security Considerations

### 1. Presigned URL Security
- Presigned URLs grant temporary access to specific S3 operations
- Set short expiration times (`expiresIn`)
- Validate `contentType` to prevent malicious uploads

### 2. File Type Validation
```typescript
// Always validate content types
const allowedTypes = ['image/jpeg', 'image/png', 'application/pdf'];
if (!allowedTypes.includes(contentType)) {
  throw new Error('Invalid file type');
}
```

### 3. File Size Limits
```typescript
// Reject files over 10MB for presigned uploads
if (size > 10 * 1024 * 1024) {
  throw new Error('File too large');
}
```

### 4. Filename Sanitization
```typescript
// Never use user-provided filenames directly as S3 keys
const key = `${folder}/${uuidv4()}-${sanitize(filename)}`;
```

---

## Integration Map Output

```json
{
  "generatedAt": "2026-03-24T12:00:00.000Z",
  "projectPath": "/path/to/s3-upload-api",
  "projectType": "express-s3",
  "localEndpoints": [
    { "path": "/health", "method": "GET" },
    { "path": "/s3/status", "method": "GET" },
    { "path": "/s3/presigned-upload", "method": "POST" },
    { "path": "/s3/presigned-download", "method": "POST" },
    { "path": "/s3/upload", "method": "POST" },
    { "path": "/s3/multipart-upload", "method": "POST" },
    { "path": "/s3/download/:key", "method": "GET" },
    { "path": "/s3/", "method": "DELETE" },
    { "path": "/s3/files", "method": "GET" }
  ],
  "externalServices": [
    {
      "adapterId": "aws-s3",
      "name": "AWS S3",
      "category": "storage",
      "status": "configured",
      "envVars": ["AWS_REGION", "AWS_ACCESS_KEY_ID", "AWS_SECRET_ACCESS_KEY", "S3_BUCKET_NAME"],
      "features": ["Presigned URLs", "Multipart Upload", "Server-side encryption"]
    }
  ],
  "storageDependencies": [
    {
      "type": "AWS S3",
      "bucket": "process.env.S3_BUCKET_NAME",
      "region": "process.env.AWS_REGION",
      "uploadPatterns": ["presigned-upload", "server-upload", "multipart-upload"]
    }
  ],
  "envVarGroups": [
    {
      "name": "AWS",
      "variables": [
        { "name": "AWS_REGION", "required": true, "sensitive": false },
        { "name": "AWS_ACCESS_KEY_ID", "required": true, "sensitive": true },
        { "name": "AWS_SECRET_ACCESS_KEY", "required": true, "sensitive": true },
        { "name": "S3_BUCKET_NAME", "required": true, "sensitive": false }
      ]
    }
  ],
  "risks": [
    {
      "category": "security",
      "severity": "medium",
      "title": "Presigned URL expiration",
      "description": "Presigned URLs are valid for 1 hour by default",
      "mitigation": "Implement proper expiration handling on client"
    },
    {
      "category": "security",
      "severity": "high",
      "title": "No content scanning",
      "description": "Uploaded files are not scanned for malware",
      "mitigation": "Add virus scanning service (e.g., ClamAV)"
    }
  ],
  "rolloutReadiness": {
    "overall": "ready",
    "checks": [
      { "name": "S3 bucket accessible", "status": "pass" },
      { "name": "Presigned URLs working", "status": "pass" },
      { "name": "CORS configured", "status": "pass" }
    ],
    "blockers": []
  }
}
```
