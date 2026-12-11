import crypto from "crypto";
import fs from "fs";
import path from "path";
import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { env } from "../config/env";

const uploadRoot = path.resolve(__dirname, "../../uploads");

function s3Configured(): boolean {
  return Boolean(env.s3.bucket && env.s3.accessKeyId && env.s3.secretAccessKey);
}

function client(): S3Client {
  return new S3Client({
    region: env.s3.region,
    endpoint: env.s3.endpoint || undefined,
    forcePathStyle: env.s3.forcePathStyle,
    credentials: {
      accessKeyId: env.s3.accessKeyId,
      secretAccessKey: env.s3.secretAccessKey,
    },
  });
}

export interface StoredObject {
  key: string;
  url: string;
  bucket: string | null;
}

/**
 * Stores a file in S3-compatible storage when credentials are present.
 * Local development falls back to backend/uploads so catalogue media can be tested without R2 or S3.
 */
export async function storeFile(params: {
  folder: string;
  originalName: string;
  mimeType: string;
  body: Buffer;
}): Promise<StoredObject> {
  const safeName = params.originalName.replace(/[^a-zA-Z0-9._-]/g, "_");
  const key = `${params.folder}/${Date.now()}-${crypto.randomBytes(6).toString("hex")}-${safeName}`;

  if (s3Configured()) {
    await client().send(
      new PutObjectCommand({
        Bucket: env.s3.bucket,
        Key: key,
        Body: params.body,
        ContentType: params.mimeType,
      }),
    );
    const base = env.s3.publicBaseUrl || `${env.s3.endpoint.replace(/\/$/, "")}/${env.s3.bucket}`;
    return { key, url: `${base.replace(/\/$/, "")}/${key}`, bucket: env.s3.bucket };
  }

  const destination = path.join(uploadRoot, key);
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  fs.writeFileSync(destination, params.body);
  return {
    key,
    url: `${env.publicBaseUrl.replace(/\/$/, "")}/uploads/${key}`,
    bucket: null,
  };
}

export { uploadRoot };
