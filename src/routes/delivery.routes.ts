import { FastifyInstance } from 'fastify';
import { getDeliveryStates } from '../controllers/delivery.controller';

export const deliveryRoutes = async (fastify: FastifyInstance) => {
  fastify.get('/api/delivery/states', getDeliveryStates);
  fastify.get('/delivery/states', getDeliveryStates); // Keep legacy just in case
};
