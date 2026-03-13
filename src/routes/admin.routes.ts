import { FastifyInstance } from 'fastify';
import {
  adminCreateProduct,
  adminDeleteProduct,
  adminUpdateProduct
} from '../controllers/product.controller';
import {
  adminCreateCategory,
  adminDeleteCategory,
  adminUpdateCategory
} from '../controllers/category.controller';
import { adminUpdateDeliveryPrice } from '../controllers/delivery.controller';
import {
  adminApproveOrder,
  adminGetAllOrders,
  adminGetPendingOrders,
  adminRejectOrder
} from '../controllers/order.controller';
import { adminAuth } from '../middleware/adminAuth';

export const adminRoutes = async (fastify: FastifyInstance) => {
  fastify.post('/products', { preHandler: adminAuth }, adminCreateProduct);
  fastify.put('/products/:id', { preHandler: adminAuth }, adminUpdateProduct);
  fastify.delete('/products/:id', { preHandler: adminAuth }, adminDeleteProduct);

  fastify.post('/categories', { preHandler: adminAuth }, adminCreateCategory);
  fastify.put('/categories/:id', { preHandler: adminAuth }, adminUpdateCategory);
  fastify.delete('/categories/:id', { preHandler: adminAuth }, adminDeleteCategory);

  fastify.put('/delivery/:id', { preHandler: adminAuth }, adminUpdateDeliveryPrice);

  fastify.get('/orders/pending', { preHandler: adminAuth }, adminGetPendingOrders);
  fastify.get('/orders', { preHandler: adminAuth }, adminGetAllOrders);
  fastify.put('/orders/approve/:id', { preHandler: adminAuth }, adminApproveOrder);
  fastify.put('/orders/reject/:id', { preHandler: adminAuth }, adminRejectOrder);
};
