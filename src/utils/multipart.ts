import { FastifyRequest } from 'fastify';

export type MultipartFile = { buffer: Buffer; mimetype: string; fieldname: string };

export const parseMultipart = async (request: FastifyRequest) => {
  const { fields, files } = await parseMultipartAll(request);
  const file = files[0] || null;
  return { fields, file };
};

export const parseMultipartAll = async (request: FastifyRequest) => {
  const fields: Record<string, string> = {};
  const files: MultipartFile[] = [];

  const parts = request.parts();
  for await (const part of parts) {
    if (part.type === 'file') {
      const buffer = await part.toBuffer();
      files.push({ buffer, mimetype: part.mimetype, fieldname: part.fieldname });
    } else {
      fields[part.fieldname] = part.value as string;
    }
  }

  return { fields, files };
};

/** Collect image files from multipart (field names: image, images) */
export const collectImageFiles = (files: MultipartFile[]) =>
  files.filter((f) => f.fieldname === 'image' || f.fieldname === 'images');

/**
 * Upload to Cloudinary and return the stable original secure_url.
 * Delivery-time transforms (f_auto,q_auto,w_*) are applied on the frontend CDN URL
 * so we never store broken eager URLs and images always resolve.
 */
export const uploadToCloudinary = async (
  buffer: Buffer,
  mimetype: string,
  folder: string
) => {
  const { cloudinary } = await import('../config/cloudinary');
  const base64 = buffer.toString('base64');
  const dataUri = `data:${mimetype};base64,${base64}`;

  const result = await cloudinary.uploader.upload(dataUri, {
    folder,
    resource_type: 'image',
    // Cap huge phone photos at upload so originals aren't multi‑MB forever
    transformation: [{ width: 1600, height: 1600, crop: 'limit', quality: 'auto:good' }],
    // Warm common card sizes on Cloudinary's CDN (async — doesn't block response URL)
    eager: [
      { width: 720, crop: 'limit', fetch_format: 'auto', quality: 'auto' },
      { width: 400, crop: 'limit', fetch_format: 'auto', quality: 'auto' }
    ],
    eager_async: true
  });

  // Always persist the canonical URL (no transform path) for reliable loading
  return result.secure_url as string;
};
