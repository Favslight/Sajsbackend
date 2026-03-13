import Fastify from 'fastify';
import cors from '@fastify/cors';
import jwt from '@fastify/jwt';
import multipart from '@fastify/multipart';
import { env } from './config/env';
import { authRoutes } from './routes/auth.routes';
import { productRoutes } from './routes/product.routes';
import { categoryRoutes } from './routes/category.routes';
import { cartRoutes } from './routes/cart.routes';
import { deliveryRoutes } from './routes/delivery.routes';
import { orderRoutes } from './routes/order.routes';
import { adminRoutes } from './routes/admin.routes';
import { notificationRoutes } from './routes/notification.routes';

export const buildApp = () => {
  const app = Fastify({
    logger: true
  });

  app.register(cors, {
    origin: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS']
  });

  app.register(jwt, {
    secret: env.JWT_SECRET
  });

  app.register(multipart, {
    limits: {
      fileSize: 10 * 1024 * 1024
    }
  });

  app.get('/health', async () => ({ status: 'ok' }));

  app.register(authRoutes, { prefix: '/api' });
  app.register(productRoutes, { prefix: '/api' });
  app.register(categoryRoutes, { prefix: '/api' });
  app.register(cartRoutes, { prefix: '/api' });
  app.register(deliveryRoutes, { prefix: '/api' });
  app.register(orderRoutes, { prefix: '/api' });
  app.register(notificationRoutes, { prefix: '/api' });
  app.register(adminRoutes, { prefix: '/api/admin' });

  app.setNotFoundHandler((request, reply) => {
    reply.status(404).send({ error: 'Route not found' });
  });

  app.setErrorHandler((error, request, reply) => {
    request.log.error(error);
    const statusCode = error.statusCode ?? 500;
    reply.status(statusCode).send({
      error: error.message || 'Internal server error'
    });
  });

  return app;
};
