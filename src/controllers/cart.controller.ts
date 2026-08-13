import { FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { addCartItem, getCartItems, getOrCreateCart, removeCartItem, updateCartItem } from '../services/cart.service';
import { getProductById } from '../services/product.service';
import { categoryNeedsSizeColor } from '../utils/helpers';

const addSchema = z.object({
  product_id: z.coerce.number(),
  quantity: z.coerce.number().int().positive(),
  size: z.string().optional(),
  color: z.string().optional()
});

const updateSchema = z.object({
  cart_item_id: z.coerce.number(),
  quantity: z.coerce.number().int().positive()
});

const toNumber = (value: unknown) => {
  if (typeof value === 'number') return value;
  if (typeof value === 'string') return Number(value);
  return 0;
};

export const getCart = async (request: FastifyRequest, reply: FastifyReply) => {
  const userId = request.user.id;
  const cart = await getOrCreateCart(userId);
  const items = await getCartItems(cart.id);

  const total = items.reduce((sum: number, item: any) => sum + toNumber(item.price) * item.quantity, 0);
  const hasPreorder = items.some((item: any) => item.availability === 'preorder');

  return reply.send({
    cart_id: cart.id,
    items,
    total,
    has_preorder: hasPreorder,
    preorder_note: hasPreorder
      ? 'Your cart includes preorder items. These typically take up to 60 days to arrive.'
      : null
  });
};

export const addToCart = async (request: FastifyRequest, reply: FastifyReply) => {
  const body = addSchema.safeParse(request.body);
  if (!body.success) {
    return reply.status(400).send({ error: body.error.flatten().fieldErrors });
  }

  const product = await getProductById(body.data.product_id);
  if (!product) return reply.status(404).send({ error: 'Product not found' });

  const inferred = categoryNeedsSizeColor(product.category_name);
  const needsSize = product.requires_size || inferred.requires_size;
  const needsColor = product.requires_color || inferred.requires_color;

  if (needsSize && !body.data.size) {
    return reply.status(400).send({
      error: 'Please specify a size for this product',
      requires_size: true,
      available_sizes: product.available_sizes || null
    });
  }
  if (needsColor && !body.data.color) {
    return reply.status(400).send({
      error: 'Please specify a color for this product',
      requires_color: true,
      available_colors: product.available_colors || null
    });
  }

  const cart = await getOrCreateCart(request.user.id);
  const item = await addCartItem(
    cart.id,
    body.data.product_id,
    body.data.quantity,
    body.data.size,
    body.data.color
  );

  return reply.status(201).send({
    ...item,
    availability: product.availability,
    preorder_note:
      product.availability === 'preorder'
        ? `This is a preorder item and typically arrives within ${product.preorder_days || 60} days.`
        : null
  });
};

export const updateCart = async (request: FastifyRequest, reply: FastifyReply) => {
  const body = updateSchema.safeParse(request.body);
  if (!body.success) {
    return reply.status(400).send({ error: body.error.flatten().fieldErrors });
  }

  const cart = await getOrCreateCart(request.user.id);
  const item = await updateCartItem(body.data.cart_item_id, cart.id, body.data.quantity);
  if (!item) return reply.status(404).send({ error: 'Cart item not found' });

  return reply.send(item);
};

export const removeFromCart = async (request: FastifyRequest, reply: FastifyReply) => {
  const id = Number((request.params as { id: string }).id);
  const cart = await getOrCreateCart(request.user.id);
  const removed = await removeCartItem(id, cart.id);
  if (!removed) return reply.status(404).send({ error: 'Cart item not found' });
  return reply.send({ message: 'Item removed' });
};
