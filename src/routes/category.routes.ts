import { FastifyInstance } from 'fastify';
import { getCategories } from '../controllers/category.controller';

export const categoryRoutes = async (fastify: FastifyInstance) => {
  fastify.get('/categories', getCategories);
};
