import { FastifyRequest } from 'fastify';

export const parseMultipart = async (request: FastifyRequest) => {
  const fields: Record<string, string> = {};
  let file: { buffer: Buffer; mimetype: string } | null = null;

  const parts = request.parts();
  for await (const part of parts) {
    if (part.type === 'file') {
      const buffer = await part.toBuffer();
      file = { buffer, mimetype: part.mimetype };
    } else {
      fields[part.fieldname] = part.value as string;
    }
  }

  return { fields, file };
};

export const uploadToCloudinary = async (
  buffer: Buffer,
  mimetype: string,
  folder: string
) => {
  const { cloudinary } = await import('../config/cloudinary');
  const base64 = buffer.toString('base64');
  const dataUri = `data:${mimetype};base64,${base64}`;
  const result = await cloudinary.uploader.upload(dataUri, { folder });
  return result.secure_url;
};
