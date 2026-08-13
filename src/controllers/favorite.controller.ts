import { FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { addFavorite, listFavoritesByUser, removeFavorite } from '../services/favorite.service';
import { getProductById } from '../services/product.service';

const schema = z.object({
  product_id: z.coerce.number()
});

export const getMyFavorites = async (request: FastifyRequest, reply: FastifyReply) => {
  const items = await listFavoritesByUser(request.user.id);
  return reply.send(items);
};

export const addToFavorites = async (request: FastifyRequest, reply: FastifyReply) => {
  const body = schema.safeParse(request.body);
  if (!body.success) return reply.status(400).send({ error: body.error.flatten().fieldErrors });

  const product = await getProductById(body.data.product_id);
  if (!product) return reply.status(404).send({ error: 'Product not found' });

  const fav = await addFavorite(request.user.id, body.data.product_id);
  return reply.status(201).send(fav || { message: 'Already in favorites' });
};

export const removeFromFavorites = async (request: FastifyRequest, reply: FastifyReply) => {
  const productId = Number((request.params as { productId: string }).productId);
  const removed = await removeFavorite(request.user.id, productId);
  if (!removed) return reply.status(404).send({ error: 'Favorite not found' });
  return reply.send({ message: 'Removed from favorites' });
};
