import { FastifyInstance } from 'fastify';
import {
  adminCreateProduct,
  adminDeleteProduct,
  adminUpdateProduct,
  getAllProducts,
  getFeatured
} from '../controllers/product.controller';
import {
  adminCreateCategory,
  adminDeleteCategory,
  adminUpdateCategory,
  getCategories
} from '../controllers/category.controller';
import { adminUpdateDeliveryPrice, getDeliveryStates } from '../controllers/delivery.controller';
import {
  adminApproveOrder,
  adminGetAllOrders,
  adminGetApprovedOrders,
  adminGetPayments,
  adminGetPendingOrders,
  adminGetRejectedOrders,
  adminGetRevenue,
  adminListPreorders,
  adminMarkPreorderArrived,
  adminRejectOrder
} from '../controllers/order.controller';
import {
  adminAddNotificationEmail,
  adminDeleteNotificationEmail,
  adminListNotificationEmails,
  adminListUsers,
  adminSendCustomEmail,
  adminUpdateNotificationEmail
} from '../controllers/adminExtra.controller';
import {
  adminCreateTrending,
  adminDeleteTrending,
  adminListTrending,
  adminUpdateTrending
} from '../controllers/trending.controller';
import {
  adminListProductRequests,
  adminQuoteProductRequest,
  adminRejectProductRequest
} from '../controllers/productRequest.controller';
import { adminAuth } from '../middleware/adminAuth';

export const adminRoutes = async (fastify: FastifyInstance) => {
  fastify.get('/admin/products', { preHandler: adminAuth }, getAllProducts);
  fastify.post('/admin/products', { preHandler: adminAuth }, adminCreateProduct);
  fastify.put('/admin/products/:id', { preHandler: adminAuth }, adminUpdateProduct);
  fastify.delete('/admin/products/:id', { preHandler: adminAuth }, adminDeleteProduct);
  fastify.get('/admin/products/featured', { preHandler: adminAuth }, getFeatured);

  fastify.get('/admin/categories', { preHandler: adminAuth }, getCategories);
  fastify.post('/admin/categories', { preHandler: adminAuth }, adminCreateCategory);
  fastify.put('/admin/categories/:id', { preHandler: adminAuth }, adminUpdateCategory);
  fastify.delete('/admin/categories/:id', { preHandler: adminAuth }, adminDeleteCategory);

  fastify.get('/admin/delivery/states', { preHandler: adminAuth }, getDeliveryStates);
  fastify.put('/admin/delivery/:id', { preHandler: adminAuth }, adminUpdateDeliveryPrice);

  fastify.get('/admin/orders/pending', { preHandler: adminAuth }, adminGetPendingOrders);
  fastify.get('/admin/orders/approved', { preHandler: adminAuth }, adminGetApprovedOrders);
  fastify.get('/admin/orders/rejected', { preHandler: adminAuth }, adminGetRejectedOrders);
  fastify.get('/admin/orders', { preHandler: adminAuth }, adminGetAllOrders);
  fastify.put('/admin/orders/approve/:id', { preHandler: adminAuth }, adminApproveOrder);
  fastify.put('/admin/orders/reject/:id', { preHandler: adminAuth }, adminRejectOrder);

  fastify.get('/admin/payments', { preHandler: adminAuth }, adminGetPayments);
  fastify.get('/admin/payments/pending', { preHandler: adminAuth }, adminGetPendingOrders);
  fastify.get('/admin/payments/approved', { preHandler: adminAuth }, adminGetApprovedOrders);
  fastify.get('/admin/payments/rejected', { preHandler: adminAuth }, adminGetRejectedOrders);

  fastify.get('/admin/revenue', { preHandler: adminAuth }, adminGetRevenue);
  fastify.get('/admin/users', { preHandler: adminAuth }, adminListUsers);

  fastify.get('/admin/preorders', { preHandler: adminAuth }, adminListPreorders);
  fastify.put('/admin/preorders/:id/arrived', { preHandler: adminAuth }, adminMarkPreorderArrived);

  fastify.get('/admin/product-requests', { preHandler: adminAuth }, adminListProductRequests);
  fastify.put('/admin/product-requests/:id/quote', { preHandler: adminAuth }, adminQuoteProductRequest);
  fastify.put('/admin/product-requests/:id/reject', { preHandler: adminAuth }, adminRejectProductRequest);

  fastify.get('/admin/trending', { preHandler: adminAuth }, adminListTrending);
  fastify.post('/admin/trending', { preHandler: adminAuth }, adminCreateTrending);
  fastify.put('/admin/trending/:id', { preHandler: adminAuth }, adminUpdateTrending);
  fastify.delete('/admin/trending/:id', { preHandler: adminAuth }, adminDeleteTrending);

  fastify.get('/admin/notification-emails', { preHandler: adminAuth }, adminListNotificationEmails);
  fastify.post('/admin/notification-emails', { preHandler: adminAuth }, adminAddNotificationEmail);
  fastify.put('/admin/notification-emails/:id', { preHandler: adminAuth }, adminUpdateNotificationEmail);
  fastify.delete('/admin/notification-emails/:id', { preHandler: adminAuth }, adminDeleteNotificationEmail);

  fastify.post('/admin/emails/custom', { preHandler: adminAuth }, adminSendCustomEmail);
};
