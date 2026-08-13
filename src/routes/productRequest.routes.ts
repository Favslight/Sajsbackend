import { FastifyInstance } from 'fastify';
import {
  addPricedRequestToCart,
  getMyProductRequests,
  submitProductRequest
} from '../controllers/productRequest.controller';
import { auth } from '../middleware/auth';

export const productRequestRoutes = async (fastify: FastifyInstance) => {
  fastify.post('/product-requests', { preHandler: auth }, submitProductRequest);
  fastify.get('/product-requests/mine', { preHandler: auth }, getMyProductRequests);
  fastify.post('/product-requests/:id/add-to-cart', { preHandler: auth }, addPricedRequestToCart);
};
