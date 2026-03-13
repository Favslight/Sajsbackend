import { FastifyInstance } from 'fastify';
import { createOrder, getMyOrders } from '../controllers/order.controller';
import { auth } from '../middleware/auth';

export const orderRoutes = async (fastify: FastifyInstance) => {
  fastify.post('/orders/create', { preHandler: auth }, createOrder);
  fastify.get('/orders/my-orders', { preHandler: auth }, getMyOrders);
};
