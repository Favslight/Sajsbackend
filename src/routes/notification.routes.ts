import { FastifyInstance } from 'fastify';
import { getMyNotifications } from '../controllers/notification.controller';
import { auth } from '../middleware/auth';

export const notificationRoutes = async (fastify: FastifyInstance) => {
  fastify.get('/notifications', { preHandler: auth }, getMyNotifications);
};
