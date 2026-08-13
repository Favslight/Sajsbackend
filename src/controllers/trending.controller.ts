import { FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import {
  createTrendingItem,
  deleteTrendingItem,
  getTrendingItemById,
  listTrendingItems,
  updateTrendingItem
} from '../services/trending.service';
import { parseMultipart, uploadToCloudinary } from '../utils/multipart';

const schema = z.object({
  title: z.string().min(2),
  description: z.string().optional().nullable(),
  image_url: z.string().url().optional().nullable(),
  price: z.coerce.number().positive().optional().nullable(),
  product_id: z.coerce.number().optional().nullable(),
  sort_order: z.coerce.number().int().optional(),
  is_active: z
    .union([z.boolean(), z.string()])
    .optional()
    .transform((v) => (typeof v === 'string' ? v === 'true' : v))
});

const updateSchema = schema.partial();

const uploadFromBuffer = (buffer: Buffer, mimetype: string) =>
  uploadToCloudinary(buffer, mimetype, 'sajs-collection/trending');

export const getPublicTrending = async (_request: FastifyRequest, reply: FastifyReply) => {
  const items = await listTrendingItems(true);
  return reply.send(items);
};

export const adminListTrending = async (_request: FastifyRequest, reply: FastifyReply) => {
  const items = await listTrendingItems(false);
  return reply.send(items);
};

export const adminCreateTrending = async (request: FastifyRequest, reply: FastifyReply) => {
  let data: z.infer<typeof schema>;
  let imageUrl: string | null | undefined;

  if (request.isMultipart()) {
    const { fields, file } = await parseMultipart(request);
    const parsed = schema.safeParse(fields);
    if (!parsed.success) return reply.status(400).send({ error: parsed.error.flatten().fieldErrors });
    data = parsed.data;
    if (file) imageUrl = await uploadFromBuffer(file.buffer, file.mimetype);
  } else {
    const parsed = schema.safeParse(request.body);
    if (!parsed.success) return reply.status(400).send({ error: parsed.error.flatten().fieldErrors });
    data = parsed.data;
    imageUrl = data.image_url;
  }

  const created = await createTrendingItem({
    title: data.title,
    description: data.description,
    imageUrl: imageUrl ?? null,
    price: data.price ?? null,
    productId: data.product_id ?? null,
    sortOrder: data.sort_order,
    isActive: data.is_active
  });
  return reply.status(201).send(created);
};

export const adminUpdateTrending = async (request: FastifyRequest, reply: FastifyReply) => {
  const id = Number((request.params as { id: string }).id);
  const existing = await getTrendingItemById(id);
  if (!existing) return reply.status(404).send({ error: 'Trending item not found' });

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

  const updated = await updateTrendingItem(id, {
    title: data.title,
    description: data.description,
    imageUrl: imageUrl,
    price: data.price,
    productId: data.product_id,
    sortOrder: data.sort_order,
    isActive: data.is_active
  });

  return reply.send(updated);
};

export const adminDeleteTrending = async (request: FastifyRequest, reply: FastifyReply) => {
  const id = Number((request.params as { id: string }).id);
  const deleted = await deleteTrendingItem(id);
  if (!deleted) return reply.status(404).send({ error: 'Trending item not found' });
  return reply.send({ message: 'Trending item deleted' });
};
