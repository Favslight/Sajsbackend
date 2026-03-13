import { FastifyInstance } from 'fastify';
import { getDeliveryStates } from '../controllers/delivery.controller';

export const deliveryRoutes = async (fastify: FastifyInstance) => {
  fastify.get('/delivery/states', getDeliveryStates);
};
