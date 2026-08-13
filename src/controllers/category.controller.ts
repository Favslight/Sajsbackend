import { FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { createCategory, deleteCategory, listCategories, updateCategory } from '../services/category.service';
import { cloudinary } from '../config/cloudinary';

const categorySchema = z.object({
  name: z.string().min(2),
  description: z.string().optional().nullable(),
  image_url: z.string().url().optional().nullable()
});

const updateSchema = categorySchema.partial().extend({
  name: z.string().min(2).optional()
});

const uploadFromBuffer = async (buffer: Buffer, mimetype: string) => {
  const base64 = buffer.toString('base64');
  const dataUri = `data:${mimetype};base64,${base64}`;
  const result = await cloudinary.uploader.upload(dataUri, { folder: 'sajs-collection/categories' });
  return result.secure_url;
};

const parseMultipart = async (request: FastifyRequest) => {
  const fields: Record<string, string> = {};
  let file: { buffer: Buffer; mimetype: string } | null = null;
  const parts = request.parts();
  for await (const part of parts) {
    if (part.type === 'file') {
      file = { buffer: await part.toBuffer(), mimetype: part.mimetype };
    } else {
      fields[part.fieldname] = part.value as string;
    }
  }
  return { fields, file };
};

export const getCategories = async (_request: FastifyRequest, reply: FastifyReply) => {
  const categories = await listCategories();
  return reply.send(categories);
};

export const adminCreateCategory = async (request: FastifyRequest, reply: FastifyReply) => {
  let data: z.infer<typeof categorySchema>;
  let imageUrl: string | null | undefined;

  if (request.isMultipart()) {
    const { fields, file } = await parseMultipart(request);
    const parsed = categorySchema.safeParse(fields);
    if (!parsed.success) return reply.status(400).send({ error: parsed.error.flatten().fieldErrors });
    data = parsed.data;
    if (file) imageUrl = await uploadFromBuffer(file.buffer, file.mimetype);
  } else {
    const parsed = categorySchema.safeParse(request.body);
    if (!parsed.success) return reply.status(400).send({ error: parsed.error.flatten().fieldErrors });
    data = parsed.data;
    imageUrl = data.image_url;
  }

  const created = await createCategory({
    name: data.name,
    description: data.description,
    imageUrl: imageUrl ?? null
  });
  return reply.status(201).send(created);
};

export const adminUpdateCategory = async (request: FastifyRequest, reply: FastifyReply) => {
  const id = Number((request.params as { id: string }).id);
  let data: z.infer<typeof updateSchema>;
  let imageUrl: string | undefined;

  if (request.isMultipart()) {
    const { fields, file } = await parseMultipart(request);
    const parsed = updateSchema.safeParse(fields);
    if (!parsed.success) return reply.status(400).send({ error: parsed.error.flatten().fieldErrors });
    data = parsed.data;
    if (file) imageUrl = await uploadFromBuffer(file.buffer, file.mimetype);
  } else {
    const parsed = updateSchema.safeParse(request.body);
    if (!parsed.success) return reply.status(400).send({ error: parsed.error.flatten().fieldErrors });
    data = parsed.data;
    if (data.image_url) imageUrl = data.image_url;
  }

  const updated = await updateCategory(id, {
    name: data.name,
    description: data.description,
    imageUrl: imageUrl
  });
  if (!updated) return reply.status(404).send({ error: 'Category not found' });
  return reply.send(updated);
};

export const adminDeleteCategory = async (request: FastifyRequest, reply: FastifyReply) => {
  const id = Number((request.params as { id: string }).id);
  const deleted = await deleteCategory(id);
  if (!deleted) return reply.status(404).send({ error: 'Category not found' });
  return reply.send({ message: 'Category deleted' });
};
