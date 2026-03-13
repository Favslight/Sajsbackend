import { FastifyInstance } from 'fastify';
import { adminLogin, login, signup } from '../controllers/auth.controller';

export const authRoutes = async (fastify: FastifyInstance) => {
  fastify.post('/auth/signup', signup);
  fastify.post('/auth/login', login);
  fastify.post('/admin/login', adminLogin);
};
