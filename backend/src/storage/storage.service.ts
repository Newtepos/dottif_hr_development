import { createReadStream } from 'node:fs';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { dirname, resolve, sep } from 'node:path';
import type { Readable } from 'node:stream';
import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.js';

/**
 * Where attachments live. STORAGE_DRIVER=local writes to UPLOAD_DIR (development);
 * STORAGE_DRIVER=s3 uses any S3-compatible bucket such as Cloudflare R2 (production).
 */
@Injectable()
export class StorageService {
  private readonly driver: Env['STORAGE_DRIVER'];
  private readonly root: string;
  private readonly s3?: S3Client;
  private readonly bucket?: string;

  constructor(config: ConfigService<Env, true>) {
    this.driver = config.get('STORAGE_DRIVER', { infer: true });
    this.root = resolve(config.get('UPLOAD_DIR', { infer: true }));
    if (this.driver === 'local' && config.get('NODE_ENV', { infer: true }) === 'production') {
      new Logger(StorageService.name).warn(
        'STORAGE_DRIVER=local in production: attachments are lost when the container is replaced unless UPLOAD_DIR is a persistent disk. Use STORAGE_DRIVER=s3 (Cloudflare R2 or AWS S3).',
      );
    }
    if (this.driver === 's3') {
      this.bucket = config.get('S3_BUCKET', { infer: true });
      if (!this.bucket) throw new Error('S3_BUCKET is required when STORAGE_DRIVER=s3');
      this.s3 = new S3Client({
        region: config.get('S3_REGION', { infer: true }),
        endpoint: config.get('S3_ENDPOINT', { infer: true }),
        credentials: {
          accessKeyId: config.get('S3_ACCESS_KEY_ID', { infer: true }) ?? '',
          secretAccessKey: config.get('S3_SECRET_ACCESS_KEY', { infer: true }) ?? '',
        },
      });
    }
  }

  async put(key: string, body: Buffer, contentType: string): Promise<void> {
    if (this.s3) {
      await this.s3.send(new PutObjectCommand({ Bucket: this.bucket, Key: key, Body: body, ContentType: contentType }));
      return;
    }
    const path = this.localPath(key);
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, body);
  }

  async get(key: string): Promise<Readable> {
    if (this.s3) {
      const res = await this.s3.send(new GetObjectCommand({ Bucket: this.bucket, Key: key }));
      if (!res.Body) throw new NotFoundException('File not found');
      return res.Body as Readable;
    }
    const stream = createReadStream(this.localPath(key));
    await new Promise<void>((ok, fail) => {
      stream.once('open', () => ok());
      stream.once('error', () => fail(new NotFoundException('File not found')));
    });
    return stream;
  }

  async delete(key: string): Promise<void> {
    if (this.s3) {
      await this.s3.send(new DeleteObjectCommand({ Bucket: this.bucket, Key: key }));
      return;
    }
    await rm(this.localPath(key), { force: true });
  }

  /** Keeps every key inside UPLOAD_DIR. */
  private localPath(key: string): string {
    const path = resolve(this.root, key);
    if (!path.startsWith(this.root + sep)) throw new Error('Invalid storage key');
    return path;
  }
}
