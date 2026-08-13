import { FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { cloudinary } from '../config/cloudinary';
import {
  createProduct,
  deleteProduct,
  getFeaturedProducts,
  getProductById,
  getProductsByCategory,
  listProducts,
  updateProduct
} from '../services/product.service';
import { parsePagination } from '../utils/helpers';
import { parseMultipart } from '../utils/multipart';

const productSchema = z.object({
  name: z.string().min(2),
  description: z.string().min(5),
  price: z.coerce.number().positive(),
  category_id: z.coerce.number().optional().nullable(),
  image_url: z.string().url().optional(),
  availability: z.enum(['in_stock', 'preorder']).optional(),
  is_featured: z
    .union([z.boolean(), z.string()])
    .optional()
    .transform((v) => (typeof v === 'string' ? v === 'true' : v)),
  requires_size: z
    .union([z.boolean(), z.string()])
    .optional()
    .transform((v) => (typeof v === 'string' ? v === 'true' : v)),
  requires_color: z
    .union([z.boolean(), z.string()])
    .optional()
    .transform((v) => (typeof v === 'string' ? v === 'true' : v)),
  available_sizes: z.string().optional().nullable(),
  available_colors: z.string().optional().nullable(),
  preorder_days: z.coerce.number().int().positive().optional()
});

const updateSchema = productSchema.partial();

const extractPublicId = (url: string) => {
  const match = url.match(/upload\/(?:v\d+\/)?(.+)\.[a-zA-Z0-9]+$/);
  return match ? match[1] : null;
};

const uploadFromBuffer = async (buffer: Buffer, mimetype: string) => {
  const base64 = buffer.toString('base64');
  const dataUri = `data:${mimetype};base64,${base64}`;
  const result = await cloudinary.uploader.upload(dataUri, {
    folder: 'sajs-collection'
  });
  return result.secure_url;
};

export const getAllProducts = async (request: FastifyRequest, reply: FastifyReply) => {
  const query = request.query as Record<string, unknown>;
  const { limit, offset } = parsePagination(query, { limit: 100, offset: 0 });
  const categoryId = query.category_id ? Number(query.category_id) : undefined;
  const featured = query.featured === 'true' || query.featured === true;

  const result = await listProducts({
    limit,
    offset,
    categoryId: Number.isFinite(categoryId) ? categoryId : undefined,
    featured: featured || undefined
  });

  // Backward compatible: if no pagination query, return array; else return paginated object
  if (query.limit === undefined && query.offset === undefined && !featured && !categoryId) {
    return reply.send(result.items);
  }

  return reply.send(result);
};

export const getFeatured = async (_request: FastifyRequest, reply: FastifyReply) => {
  const products = await getFeaturedProducts();
  return reply.send(products);
};

export const getSingleProduct = async (request: FastifyRequest, reply: FastifyReply) => {
  const id = Number((request.params as { id: string }).id);
  const product = await getProductById(id);
  if (!product) return reply.status(404).send({ error: 'Product not found' });
  return reply.send(product);
};

export const getProductsForCategory = async (request: FastifyRequest, reply: FastifyReply) => {
  const id = Number((request.params as { id: string }).id);
  const products = await getProductsByCategory(id);
  return reply.send(products);
};

export const adminCreateProduct = async (request: FastifyRequest, reply: FastifyReply) => {
  let payload: z.infer<typeof productSchema>;
  let imageUrl: string | undefined;

  if (request.isMultipart()) {
    const { fields, file } = await parseMultipart(request);
    const parsed = productSchema.safeParse(fields);
    if (!parsed.success) {
      return reply.status(400).send({ error: parsed.error.flatten().fieldErrors });
    }
    if (!file) return reply.status(400).send({ error: 'Image file is required' });

    imageUrl = await uploadFromBuffer(file.buffer, file.mimetype);
    payload = parsed.data;
  } else {
    const parsed = productSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: parsed.error.flatten().fieldErrors });
    }
    payload = parsed.data;
    if (!payload.image_url) {
      return reply.status(400).send({ error: 'image_url or multipart file is required' });
    }
    imageUrl = payload.image_url;
  }

  const product = await createProduct({
    name: payload.name,
    description: payload.description,
    price: payload.price,
    imageUrl: imageUrl!,
    categoryId: payload.category_id ?? null,
    availability: payload.availability,
    isFeatured: payload.is_featured,
    requiresSize: payload.requires_size,
    requiresColor: payload.requires_color,
    availableSizes: payload.available_sizes,
    availableColors: payload.available_colors,
    preorderDays: payload.preorder_days
  });

  return reply.status(201).send(product);
};

export const adminUpdateProduct = async (request: FastifyRequest, reply: FastifyReply) => {
  const id = Number((request.params as { id: string }).id);
  const existing = await getProductById(id);
  if (!existing) return reply.status(404).send({ error: 'Product not found' });

  let updates: z.infer<typeof updateSchema> = {};
  let imageUrl: string | undefined;

  if (request.isMultipart()) {
    const { fields, file } = await parseMultipart(request);
    const parsed = updateSchema.safeParse(fields);
    if (!parsed.success) {
      return reply.status(400).send({ error: parsed.error.flatten().fieldErrors });
    }
    updates = parsed.data;

    if (file) {
      imageUrl = await uploadFromBuffer(file.buffer, file.mimetype);
      updates.image_url = imageUrl;
    }
  } else {
    const parsed = updateSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: parsed.error.flatten().fieldErrors });
    }
    updates = parsed.data;
    if (updates.image_url) imageUrl = updates.image_url;
  }

  const updated = await updateProduct(id, {
    name: updates.name,
    description: updates.description,
    price: updates.price,
    imageUrl: updates.image_url,
    categoryId: updates.category_id,
    availability: updates.availability,
    isFeatured: updates.is_featured,
    requiresSize: updates.requires_size,
    requiresColor: updates.requires_color,
    availableSizes: updates.available_sizes,
    availableColors: updates.available_colors,
    preorderDays: updates.preorder_days
  });

  if (!updated) return reply.status(400).send({ error: 'No changes provided' });

  if (imageUrl && existing.image_url) {
    const publicId = extractPublicId(existing.image_url);
    if (publicId) {
      await cloudinary.uploader.destroy(publicId);
    }
  }

  return reply.send(updated);
};

export const adminDeleteProduct = async (request: FastifyRequest, reply: FastifyReply) => {
  const id = Number((request.params as { id: string }).id);
  const existing = await getProductById(id);
  if (!existing) return reply.status(404).send({ error: 'Product not found' });

  const deleted = await deleteProduct(id);

  if (deleted?.image_url) {
    const publicId = extractPublicId(deleted.image_url);
    if (publicId) {
      await cloudinary.uploader.destroy(publicId);
    }
  }

  return reply.send({ message: 'Product deleted' });
};
