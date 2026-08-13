import { FastifyInstance } from 'fastify';
import { addToFavorites, getMyFavorites, removeFromFavorites } from '../controllers/favorite.controller';
import { auth } from '../middleware/auth';

export const favoriteRoutes = async (fastify: FastifyInstance) => {
  fastify.get('/favorites', { preHandler: auth }, getMyFavorites);
  fastify.post('/favorites', { preHandler: auth }, addToFavorites);
  fastify.delete('/favorites/:productId', { preHandler: auth }, removeFromFavorites);
};
