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
import {
  deleteImagesByProductId,
  insertProductImages,
  MAX_PRODUCT_IMAGES,
  replaceProductImages
} from '../services/productImage.service';
import { parsePagination } from '../utils/helpers';
import { collectImageFiles, parseMultipartAll, uploadToCloudinary } from '../utils/multipart';

const productSchema = z.object({
  name: z.string().min(2),
  description: z.string().min(5),
  price: z.coerce.number().positive(),
  category_id: z.coerce.number().optional().nullable(),
  image_url: z.string().url().optional(),
  image_urls: z.array(z.string().url()).min(1).max(MAX_PRODUCT_IMAGES).optional(),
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

const destroyCloudinaryUrls = async (urls: string[]) => {
  for (const url of urls) {
    const publicId = extractPublicId(url);
    if (publicId) {
      try {
        await cloudinary.uploader.destroy(publicId);
      } catch {
        /* ignore cleanup errors */
      }
    }
  }
};

const uploadFiles = async (files: Array<{ buffer: Buffer; mimetype: string }>) => {
  const urls: string[] = [];
  for (const file of files) {
    urls.push(await uploadToCloudinary(file.buffer, file.mimetype, 'sajs-collection'));
  }
  return urls;
};

const resolveImageUrls = (payload: {
  image_url?: string;
  image_urls?: string[];
}): string[] | null => {
  if (payload.image_urls?.length) return payload.image_urls.slice(0, MAX_PRODUCT_IMAGES);
  if (payload.image_url) return [payload.image_url];
  return null;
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
  let imageUrls: string[] | null = null;

  if (request.isMultipart()) {
    const { fields, files } = await parseMultipartAll(request);
    const parsed = productSchema.safeParse(fields);
    if (!parsed.success) {
      return reply.status(400).send({ error: parsed.error.flatten().fieldErrors });
    }
    payload = parsed.data;

    const imageFiles = collectImageFiles(files);
    if (!imageFiles.length) {
      return reply.status(400).send({ error: 'At least one product image is required (max 7)' });
    }
    if (imageFiles.length > MAX_PRODUCT_IMAGES) {
      return reply.status(400).send({ error: `Maximum ${MAX_PRODUCT_IMAGES} images allowed` });
    }

    imageUrls = await uploadFiles(imageFiles);
  } else {
    const parsed = productSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: parsed.error.flatten().fieldErrors });
    }
    payload = parsed.data;
    imageUrls = resolveImageUrls(payload);
    if (!imageUrls?.length) {
      return reply.status(400).send({ error: 'image_url, image_urls, or multipart images required' });
    }
  }

  const product = await createProduct({
    name: payload.name,
    description: payload.description,
    price: payload.price,
    imageUrl: imageUrls![0],
    categoryId: payload.category_id ?? null,
    availability: payload.availability,
    isFeatured: payload.is_featured,
    requiresSize: payload.requires_size,
    requiresColor: payload.requires_color,
    availableSizes: payload.available_sizes,
    availableColors: payload.available_colors,
    preorderDays: payload.preorder_days
  });

  await insertProductImages(product.id, imageUrls!);

  const full = await getProductById(product.id);
  return reply.status(201).send(full);
};

export const adminUpdateProduct = async (request: FastifyRequest, reply: FastifyReply) => {
  const id = Number((request.params as { id: string }).id);
  const existing = await getProductById(id);
  if (!existing) return reply.status(404).send({ error: 'Product not found' });

  let updates: z.infer<typeof updateSchema> = {};
  let newImageUrls: string[] | null = null;

  if (request.isMultipart()) {
    const { fields, files } = await parseMultipartAll(request);
    const parsed = updateSchema.safeParse(fields);
    if (!parsed.success) {
      return reply.status(400).send({ error: parsed.error.flatten().fieldErrors });
    }
    updates = parsed.data;

    const imageFiles = collectImageFiles(files);
    if (imageFiles.length) {
      if (imageFiles.length > MAX_PRODUCT_IMAGES) {
        return reply.status(400).send({ error: `Maximum ${MAX_PRODUCT_IMAGES} images allowed` });
      }
      newImageUrls = await uploadFiles(imageFiles);
      updates.image_url = newImageUrls[0];
    }
  } else {
    const parsed = updateSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: parsed.error.flatten().fieldErrors });
    }
    updates = parsed.data;
    const resolved = resolveImageUrls(updates);
    if (resolved?.length) {
      newImageUrls = resolved;
      updates.image_url = resolved[0];
    }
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

  if (newImageUrls?.length) {
    const oldUrls = (existing.images as string[]) || [existing.image_url].filter(Boolean);
    await replaceProductImages(id, newImageUrls);
    await destroyCloudinaryUrls(oldUrls.filter((u) => !newImageUrls!.includes(u)));
  }

  if (!updated && !newImageUrls?.length) {
    return reply.status(400).send({ error: 'No changes provided' });
  }

  const full = await getProductById(id);
  return reply.send(full);
};

export const adminDeleteProduct = async (request: FastifyRequest, reply: FastifyReply) => {
  const id = Number((request.params as { id: string }).id);
  const existing = await getProductById(id);
  if (!existing) return reply.status(404).send({ error: 'Product not found' });

  const galleryUrls = await deleteImagesByProductId(id);
  const deleted = await deleteProduct(id);

  const allUrls = [...new Set([...(existing.images as string[] || []), ...galleryUrls, deleted?.image_url].filter(Boolean))];
  await destroyCloudinaryUrls(allUrls);

  return reply.send({ message: 'Product deleted' });
};
