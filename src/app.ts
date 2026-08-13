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
import { productRequestRoutes } from './routes/productRequest.routes';
import { favoriteRoutes } from './routes/favorite.routes';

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

  app.register(authRoutes);
  app.register(productRoutes);
  app.register(categoryRoutes);
  app.register(cartRoutes);
  app.register(deliveryRoutes);
  app.register(orderRoutes);
  app.register(notificationRoutes);
  app.register(productRequestRoutes);
  app.register(favoriteRoutes);
  app.register(adminRoutes);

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
