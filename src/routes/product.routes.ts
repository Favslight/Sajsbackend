import { FastifyInstance } from 'fastify';
import {
  getAllProducts,
  getFeatured,
  getProductsForCategory,
  getSingleProduct
} from '../controllers/product.controller';
import { getPublicTrending } from '../controllers/trending.controller';

export const productRoutes = async (fastify: FastifyInstance) => {
  fastify.get('/api/products/featured', getFeatured);
  fastify.get('/products/featured', getFeatured);
  fastify.get('/api/trending', getPublicTrending);
  fastify.get('/trending', getPublicTrending);

  fastify.get('/api/products', getAllProducts);
  fastify.get('/products', getAllProducts);
  fastify.get('/api/products/category/:id', getProductsForCategory);
  fastify.get('/products/category/:id', getProductsForCategory);
  fastify.get('/api/products/:id', getSingleProduct);
  fastify.get('/products/:id', getSingleProduct);
};
