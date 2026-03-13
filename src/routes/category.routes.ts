import { FastifyInstance } from 'fastify';
import { getCategories } from '../controllers/category.controller';

export const categoryRoutes = async (fastify: FastifyInstance) => {
  fastify.get('/api/categories', getCategories);
  fastify.get('/categories', getCategories);
};
