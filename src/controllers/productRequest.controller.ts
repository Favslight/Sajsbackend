import { FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { cloudinary } from '../config/cloudinary';
import {
  createProductRequest,
  getProductRequestById,
  getProductRequestsByUser,
  listProductRequests,
  quoteProductRequest,
  updateProductRequestStatus
} from '../services/productRequest.service';
import { createProduct } from '../services/product.service';
import { addCartItem, getOrCreateCart } from '../services/cart.service';
import { getUserById } from '../services/user.service';
import { createNotification } from '../services/notification.service';
import { emailTemplates, notifyAdmins, sendEmail } from '../services/email.service';
import { parsePagination } from '../utils/helpers';
import { parseMultipart } from '../utils/multipart';

const createSchema = z.object({
  description: z.string().min(5)
});

const quoteSchema = z.object({
  quoted_price: z.coerce.number().positive(),
  admin_note: z.string().optional().nullable(),
  create_product: z
    .union([z.boolean(), z.string()])
    .optional()
    .transform((v) => (typeof v === 'string' ? v === 'true' : v ?? true))
});

const uploadFromBuffer = async (buffer: Buffer, mimetype: string) => {
  const base64 = buffer.toString('base64');
  const dataUri = `data:${mimetype};base64,${base64}`;
  const result = await cloudinary.uploader.upload(dataUri, { folder: 'sajs-collection/requests' });
  return result.secure_url;
};

export const submitProductRequest = async (request: FastifyRequest, reply: FastifyReply) => {
  let description: string;
  let mediaUrl: string | null = null;

  if (request.isMultipart()) {
    const { fields, file } = await parseMultipart(request);
    const parsed = createSchema.safeParse(fields);
    if (!parsed.success) return reply.status(400).send({ error: parsed.error.flatten().fieldErrors });
    description = parsed.data.description;
    if (file) mediaUrl = await uploadFromBuffer(file.buffer, file.mimetype);
  } else {
    const parsed = createSchema.safeParse(request.body);
    if (!parsed.success) return reply.status(400).send({ error: parsed.error.flatten().fieldErrors });
    description = parsed.data.description;
    const body = request.body as { media_url?: string };
    if (body.media_url) mediaUrl = body.media_url;
  }

  const created = await createProductRequest({
    userId: request.user.id,
    description,
    mediaUrl
  });

  const user = await getUserById(request.user.id);
  if (user) {
    void notifyAdmins(
      'New product request',
      emailTemplates.productRequestAdmin(created, user)
    );
  }

  return reply.status(201).send({
    message: "Thanks! We'll review your request and send you a price.",
    request: created
  });
};

export const getMyProductRequests = async (request: FastifyRequest, reply: FastifyReply) => {
  const items = await getProductRequestsByUser(request.user.id);
  return reply.send(items);
};

export const addPricedRequestToCart = async (request: FastifyRequest, reply: FastifyReply) => {
  const id = Number((request.params as { id: string }).id);
  const size = (request.body as { size?: string; color?: string; quantity?: number })?.size;
  const color = (request.body as { size?: string; color?: string; quantity?: number })?.color;
  const quantity = Number((request.body as { quantity?: number })?.quantity || 1);

  const pr = await getProductRequestById(id);
  if (!pr) return reply.status(404).send({ error: 'Request not found' });
  if (pr.user_id !== request.user.id) return reply.status(403).send({ error: 'Forbidden' });
  if (pr.status !== 'priced' || !pr.product_id) {
    return reply.status(400).send({ error: 'Request is not priced yet' });
  }

  const cart = await getOrCreateCart(request.user.id);
  const item = await addCartItem(cart.id, pr.product_id, quantity, size, color);
  await updateProductRequestStatus(id, 'ordered');

  return reply.status(201).send({
    message: 'Added to cart as a preorder item (typically arrives within 60 days).',
    item,
    preorder_note: 'Preorder items take up to 60 days to arrive.'
  });
};

export const adminListProductRequests = async (request: FastifyRequest, reply: FastifyReply) => {
  const query = request.query as Record<string, unknown>;
  const { limit, offset } = parsePagination(query);
  const status = typeof query.status === 'string' ? query.status : undefined;
  const result = await listProductRequests(limit, offset, status);
  return reply.send(result);
};

export const adminQuoteProductRequest = async (request: FastifyRequest, reply: FastifyReply) => {
  const id = Number((request.params as { id: string }).id);
  const body = quoteSchema.safeParse(request.body);
  if (!body.success) return reply.status(400).send({ error: body.error.flatten().fieldErrors });

  const existing = await getProductRequestById(id);
  if (!existing) return reply.status(404).send({ error: 'Request not found' });

  let productId = existing.product_id as number | null;

  if (body.data.create_product !== false) {
    const product = await createProduct({
      name: `Custom request #${id}`,
      description: existing.description,
      price: body.data.quoted_price,
      imageUrl: existing.media_url || 'https://images.unsplash.com/photo-1515562141207-7a88fb7ce338?q=80&w=1200&auto=format&fit=crop',
      availability: 'preorder',
      preorderDays: 60,
      isCustom: true,
      requiresSize: true,
      requiresColor: true
    });
    productId = product.id;
  }

  const updated = await quoteProductRequest(
    id,
    body.data.quoted_price,
    body.data.admin_note || null,
    productId
  );

  await createNotification(
    existing.user_id,
    `We quoted ₦${Number(body.data.quoted_price).toLocaleString()} for your product request.`
  );

  if (existing.user_email) {
    void sendEmail(
      existing.user_email,
      'Price ready for your product request',
      emailTemplates.productRequestPriced(updated)
    );
  }

  return reply.send(updated);
};

export const adminRejectProductRequest = async (request: FastifyRequest, reply: FastifyReply) => {
  const id = Number((request.params as { id: string }).id);
  const existing = await getProductRequestById(id);
  if (!existing) return reply.status(404).send({ error: 'Request not found' });

  const updated = await updateProductRequestStatus(id, 'rejected');
  await createNotification(existing.user_id, 'Sorry, we could not fulfill your product request.');
  return reply.send(updated);
};
