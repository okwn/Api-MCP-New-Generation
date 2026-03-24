import { S3StorageAdapter, S3StorageConfig } from '../implementations/storage/s3-storage.js';

export interface S3VerificationResult {
  success: boolean;
  credentialsValid: boolean;
  bucketReachable: boolean;
  uploadTestPassed: boolean;
  downloadTestPassed: boolean;
  errors: string[];
  details: {
    bucketName: string;
    region: string;
    latencyMs?: number;
  };
}

export async function verifyS3Adapter(config: S3StorageConfig): Promise<S3VerificationResult> {
  const adapter = new S3StorageAdapter(config);
  const result: S3VerificationResult = {
    success: false,
    credentialsValid: false,
    bucketReachable: false,
    uploadTestPassed: false,
    downloadTestPassed: false,
    errors: [],
    details: {
      bucketName: config.bucketName,
      region: config.region,
    },
  };

  const startTime = Date.now();

  // 1. Verify credentials and bucket
  const verifyResult = await adapter.verify();
  result.details.latencyMs = Date.now() - startTime;

  if (!verifyResult.success) {
    if (!verifyResult.credentialsValid) {
      result.errors.push(`Credentials invalid: ${verifyResult.error}`);
    } else if (!verifyResult.bucketExists) {
      result.errors.push(`Bucket does not exist: ${verifyResult.error}`);
    } else {
      result.errors.push(`Verification failed: ${verifyResult.error}`);
    }
    return result;
  }

  result.credentialsValid = true;
  result.bucketReachable = true;

  // 2. Upload test
  const testKey = `__verification__/test-${Date.now()}.txt`;
  const testContent = Buffer.from('S3 verification test file - ' + new Date().toISOString());

  try {
    await adapter.upload({
      key: testKey,
      body: testContent,
      contentType: 'text/plain',
      metadata: { verification: 'true', createdAt: new Date().toISOString() },
    });
    result.uploadTestPassed = true;
  } catch (error: any) {
    result.errors.push(`Upload test failed: ${error.message}`);
    return result;
  }

  // 3. Download test with content verification
  try {
    const downloaded = await adapter.download({ key: testKey });
    if (downloaded.toString() !== testContent.toString()) {
      result.errors.push('Download content mismatch - data corruption detected');
      return result;
    }
    result.downloadTestPassed = true;
  } catch (error: any) {
    result.errors.push(`Download test failed: ${error.message}`);
    return result;
  }

  // 4. Metadata check
  try {
    const metadata = await adapter.getMetadata(testKey);
    if (!metadata) {
      result.errors.push('Could not retrieve object metadata after upload');
      return result;
    }
    if (metadata.size !== testContent.length) {
      result.errors.push(`Size mismatch: expected ${testContent.length}, got ${metadata.size}`);
      return result;
    }
  } catch (error: any) {
    result.errors.push(`Metadata check failed: ${error.message}`);
    return result;
  }

  // 5. Cleanup
  try {
    await adapter.delete(testKey);
  } catch {
    // Ignore cleanup errors - bucket will eventually clean up
  }

  result.success = true;
  return result;
}

/**
 * S3 Troubleshooting Guide
 */
export const S3_TROUBLESHOOTING = {
  'InvalidAccessKeyId': {
    symptom: 'Credentials invalid error',
    cause: 'Access key ID is incorrect or the access key does not exist',
    solution: 'Verify AWS_ACCESS_KEY_ID is correct. Check in AWS IAM console.',
  },
  'AccessDenied': {
    symptom: 'Access denied to bucket or objects',
    cause: 'IAM user lacks required permissions, or bucket policy denies access',
    solution: 'Check IAM policy allows s3:* actions on the bucket. Verify bucket policy does not explicitly deny.',
  },
  'NoSuchBucket': {
    symptom: 'Bucket does not exist',
    cause: 'Bucket name is incorrect or bucket was deleted',
    solution: 'Verify S3_BUCKET_NAME is correct. Create bucket if needed.',
  },
  'AllAccessDisabled': {
    symptom: 'All access to bucket is disabled',
    cause: 'Bucket is private and no access is configured',
    solution: 'Use presigned URLs for access, or update bucket policy for required access.',
  },
  'MalformedPolicy': {
    symptom: 'Invalid bucket policy',
    cause: 'Bucket policy JSON is malformed',
    solution: 'Validate bucket policy JSON syntax using AWS Policy Generator.',
  },
  'PermanentlyRedirected': {
    symptom: 'Bucket redirects to different endpoint',
    cause: 'Using regional endpoint incorrectly, or DNS not propagated',
    solution: 'Use correct regional endpoint, or use global bucket URL.',
  },
};

export default verifyS3Adapter;
