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
    eager: [
      { width: 1600, height: 1600, crop: 'limit', quality: 'auto:good', fetch_format: 'auto' }
    ],
    eager_async: false
  });
  return result.eager?.[0]?.secure_url || result.secure_url;
};
