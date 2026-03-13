import { FastifyInstance } from 'fastify';
import { addToCart, getCart, removeFromCart, updateCart } from '../controllers/cart.controller';
import { auth } from '../middleware/auth';

export const cartRoutes = async (fastify: FastifyInstance) => {
  fastify.get('/cart', { preHandler: auth }, getCart);
  fastify.post('/cart/add', { preHandler: auth }, addToCart);
  fastify.put('/cart/update', { preHandler: auth }, updateCart);
  fastify.delete('/cart/remove/:id', { preHandler: auth }, removeFromCart);
};
