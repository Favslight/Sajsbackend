import { FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { addCartItem, getCartItems, getOrCreateCart, removeCartItem, updateCartItem } from '../services/cart.service';
import { getProductById } from '../services/product.service';

const addSchema = z.object({
  product_id: z.coerce.number(),
  quantity: z.coerce.number().int().positive(),
  size: z.string().optional()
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

  return reply.send({
    cart_id: cart.id,
    items,
    total
  });
};

export const addToCart = async (request: FastifyRequest, reply: FastifyReply) => {
  const body = addSchema.safeParse(request.body);
  if (!body.success) {
    return reply.status(400).send({ error: body.error.flatten().fieldErrors });
  }

  const product = await getProductById(body.data.product_id);
  if (!product) return reply.status(404).send({ error: 'Product not found' });

  const cart = await getOrCreateCart(request.user.id);
  const item = await addCartItem(cart.id, body.data.product_id, body.data.quantity, body.data.size);

  return reply.status(201).send(item);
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
