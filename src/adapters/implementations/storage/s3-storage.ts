import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
  HeadBucketCommand,
  HeadObjectCommand,
  ListObjectsV2Command,
  S3ClientConfig,
} from '@aws-sdk/client-s3';
import { getSignedUrl, getSignedUrlConfig } from '@aws-sdk/s3-request-presigner';
import { Upload } from '@aws-sdk/lib-storage';
import { Readable } from 'stream';
import { createReadStream, createWriteStream } from 'fs';
import { pipeline } from 'stream/promises';

export interface S3StorageConfig {
  region: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucketName: string;
  endpointUrl?: string;
}

export interface UploadOptions {
  key: string;
  body: Buffer | Readable | string;
  contentType?: string;
  metadata?: Record<string, string>;
}

export interface DownloadOptions {
  key: string;
  destinationPath?: string;
}

export interface PresignedUrlOptions {
  key: string;
  contentType?: string;
  expiresIn?: number;
}

export interface ObjectMetadata {
  key: string;
  size: number;
  lastModified: Date;
  contentType?: string;
  etag: string;
}

export interface ListOptions {
  prefix?: string;
  maxKeys?: number;
  continuationToken?: string;
}

export interface ListResult {
  objects: ObjectMetadata[];
  nextContinuationToken?: string;
  isTruncated: boolean;
}

export interface VerifyResult {
  success: boolean;
  credentialsValid: boolean;
  bucketExists: boolean;
  error?: string;
}

export class S3StorageAdapter {
  private client: S3Client;
  private bucketName: string;

  constructor(config: S3StorageConfig) {
    const clientConfig: S3ClientConfig = {
      region: config.region,
      credentials: {
        accessKeyId: config.accessKeyId,
        secretAccessKey: config.secretAccessKey,
      },
    };

    if (config.endpointUrl) {
      clientConfig.endpoint = config.endpointUrl;
      clientConfig.forcePathStyle = true;
    }

    this.client = new S3Client(clientConfig);
    this.bucketName = config.bucketName;
  }

  /**
   * Server-side upload - server uploads directly to S3
   */
  async upload(options: UploadOptions): Promise<{ key: string; etag: string }> {
    const command = new PutObjectCommand({
      Bucket: this.bucketName,
      Key: options.key,
      Body: options.body,
      ContentType: options.contentType,
      Metadata: options.metadata,
    });

    const result = await this.client.send(command);
    return { key: options.key, etag: result.ETag || '' };
  }

  /**
   * Server-side upload from a file path
   */
  async uploadFile(
    key: string,
    filePath: string,
    contentType?: string,
    metadata?: Record<string, string>
  ): Promise<{ key: string; etag: string }> {
    const command = new PutObjectCommand({
      Bucket: this.bucketName,
      Key: key,
      Body: createReadStream(filePath),
      ContentType: contentType,
      Metadata: metadata,
    });

    const result = await this.client.send(command);
    return { key, etag: result.ETag || '' };
  }

  /**
   * Presigned upload URL - client uploads directly to S3 (bypasses server)
   * Use this when you want clients to upload files without passing through your server
   */
  async getPresignedUploadUrl(options: PresignedUrlOptions): Promise<string> {
    const command = new PutObjectCommand({
      Bucket: this.bucketName,
      Key: options.key,
      ContentType: options.contentType,
    });

    const config: getSignedUrlConfig = {
      expiresIn: options.expiresIn || 3600,
    };

    return getSignedUrl(this.client, command, config);
  }

  /**
   * Presigned download URL - client downloads directly from S3
   * Use this for giving temporary access to private objects
   */
  async getPresignedDownloadUrl(key: string, expiresIn = 3600): Promise<string> {
    const command = new GetObjectCommand({
      Bucket: this.bucketName,
      Key: key,
    });

    return getSignedUrl(this.client, command, { expiresIn });
  }

  /**
   * Server-side download - server fetches from S3
   */
  async download(options: DownloadOptions): Promise<Buffer> {
    const command = new GetObjectCommand({
      Bucket: this.bucketName,
      Key: options.key,
    });

    const result = await this.client.send(command);
    const stream = result.Body as Readable;

    if (options.destinationPath) {
      await pipeline(stream, createWriteStream(options.destinationPath));
      return Buffer.alloc(0);
    }

    const chunks: Buffer[] = [];
    for await (const chunk of stream) {
      chunks.push(chunk as Buffer);
    }
    return Buffer.concat(chunks);
  }

  /**
   * Download to a local file path
   */
  async downloadToFile(key: string, destinationPath: string): Promise<void> {
    await this.download({ key, destinationPath });
  }

  /**
   * Delete an object
   */
  async delete(key: string): Promise<void> {
    const command = new DeleteObjectCommand({
      Bucket: this.bucketName,
      Key: key,
    });
    await this.client.send(command);
  }

  /**
   * Check if an object exists
   */
  async exists(key: string): Promise<boolean> {
    try {
      const command = new HeadObjectCommand({
        Bucket: this.bucketName,
        Key: key,
      });
      await this.client.send(command);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Get object metadata without downloading
   */
  async getMetadata(key: string): Promise<ObjectMetadata | null> {
    try {
      const command = new HeadObjectCommand({
        Bucket: this.bucketName,
        Key: key,
      });
      const result = await this.client.send(command);
      return {
        key,
        size: result.ContentLength || 0,
        lastModified: result.LastModified || new Date(),
        contentType: result.ContentType,
        etag: result.ETag || '',
      };
    } catch {
      return null;
    }
  }

  /**
   * List objects in bucket with optional prefix
   */
  async list(options: ListOptions = {}): Promise<ListResult> {
    const command = new ListObjectsV2Command({
      Bucket: this.bucketName,
      Prefix: options.prefix,
      MaxKeys: options.maxKeys || 100,
      ContinuationToken: options.continuationToken,
    });

    const result = await this.client.send(command);

    const objects: ObjectMetadata[] = (result.Contents || []).map((obj) => ({
      key: obj.Key || '',
      size: obj.Size || 0,
      lastModified: obj.LastModified || new Date(),
      etag: obj.ETag || '',
    }));

    return {
      objects,
      nextContinuationToken: result.NextContinuationToken,
      isTruncated: result.IsTruncated || false,
    };
  }

  /**
   * Multipart upload for large files - recommended for files > 5MB
   */
  async multipartUpload(
    key: string,
    body: Buffer | Readable | string,
    contentType?: string,
    partSize = 5 * 1024 * 1024
  ): Promise<{ key: string; etag: string }> {
    const upload = new Upload({
      client: this.client,
      params: {
        Bucket: this.bucketName,
        Key: key,
        Body: body,
        ContentType: contentType,
      },
      partSize,
    });

    const result = await upload.done();
    return { key, etag: result.ETag || '' };
  }

  /**
   * Multipart upload from a local file
   */
  async multipartUploadFile(
    key: string,
    filePath: string,
    contentType?: string,
    partSize = 5 * 1024 * 1024
  ): Promise<{ key: string; etag: string }> {
    return this.multipartUpload(key, createReadStream(filePath), contentType, partSize);
  }

  /**
   * Verify S3 connection and bucket access
   */
  async verify(): Promise<VerifyResult> {
    try {
      const headBucketCommand = new HeadBucketCommand({
        Bucket: this.bucketName,
      });
      await this.client.send(headBucketCommand);
      return {
        success: true,
        credentialsValid: true,
        bucketExists: true,
      };
    } catch (error: any) {
      if (error.name === 'NotFound' || error.$metadata?.httpStatusCode === 404) {
        return {
          success: false,
          credentialsValid: true,
          bucketExists: false,
          error: `Bucket '${this.bucketName}' does not exist`,
        };
      }
      if (error.name === 'AccessDenied') {
        return {
          success: false,
          credentialsValid: true,
          bucketExists: true,
          error: 'Access denied - check IAM permissions for this bucket',
        };
      }
      if (error.name === 'InvalidAccessKeyId') {
        return {
          success: false,
          credentialsValid: false,
          bucketExists: false,
          error: 'Invalid access key ID',
        };
      }
      if (error.name === 'SigningRequiresAuthentication') {
        return {
          success: false,
          credentialsValid: false,
          bucketExists: false,
          error: 'Invalid secret access key',
        };
      }
      return {
        success: false,
        credentialsValid: false,
        bucketExists: false,
        error: error.message || 'Unknown error',
      };
    }
  }

  /**
   * Get the underlying S3 client for advanced operations
   */
  getClient(): S3Client {
    return this.client;
  }

  /**
   * Get bucket name
   */
  getBucketName(): string {
    return this.bucketName;
  }
}

/**
 * Secure usage patterns and when to use each upload method
 *
 * 1. SERVER-SIDE UPLOAD (upload, uploadFile)
 *    - Use when: You need to process/validate files before storage
 *    - Pros: Server has full control, can validate size/type, add metadata
 *    - Cons: Uses server bandwidth and memory
 *    - Risk: Server becomes bottleneck for large files
 *
 * 2. PRESIGNED UPLOAD URL (getPresignedUploadUrl)
 *    - Use when: Clients upload directly to S3, you want to avoid server bottleneck
 *    - Pros: Scalable, server only generates URL, no bandwidth cost
 *    - Cons: Limited validation capability, URL can be exploited if leaked
 *    - Security: Use short expiration (5-15 min), validate content-type header
 *
 * 3. PRESIGNED DOWNLOAD URL (getPresignedDownloadUrl)
 *    - Use when: Private objects need temporary public access
 *    - Pros: No need to make objects public, time-limited access
 *    - Cons: URL can be shared before expiration
 *    - Security: Use short expiration for sensitive content
 *
 * 4. MULTIPART UPLOAD (multipartUpload, multipartUploadFile)
 *    - Use when: Files > 5MB, unreliable networks
 *    - Pros: Resumable, parallel uploads, better error handling
 *    - Cons: More complex, overhead for small files
 */

export default S3StorageAdapter;
