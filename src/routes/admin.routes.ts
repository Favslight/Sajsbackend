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
  fastify.post('/admin/products', { preHandler: adminAuth }, adminCreateProduct);
  fastify.put('/admin/products/:id', { preHandler: adminAuth }, adminUpdateProduct);
  fastify.delete('/admin/products/:id', { preHandler: adminAuth }, adminDeleteProduct);

  fastify.post('/admin/categories', { preHandler: adminAuth }, adminCreateCategory);
  fastify.put('/admin/categories/:id', { preHandler: adminAuth }, adminUpdateCategory);
  fastify.delete('/admin/categories/:id', { preHandler: adminAuth }, adminDeleteCategory);

  fastify.put('/admin/delivery/:id', { preHandler: adminAuth }, adminUpdateDeliveryPrice);

  fastify.get('/admin/orders/pending', { preHandler: adminAuth }, adminGetPendingOrders);
  fastify.get('/admin/orders', { preHandler: adminAuth }, adminGetAllOrders);
  fastify.put('/admin/orders/approve/:id', { preHandler: adminAuth }, adminApproveOrder);
  fastify.put('/admin/orders/reject/:id', { preHandler: adminAuth }, adminRejectOrder);
};
