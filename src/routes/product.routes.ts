import { FastifyInstance } from 'fastify';
import { getAllProducts, getProductsForCategory, getSingleProduct } from '../controllers/product.controller';

export const productRoutes = async (fastify: FastifyInstance) => {
  fastify.get('/api/products', getAllProducts);
  fastify.get('/products', getAllProducts);
  fastify.get('/api/products/:id', getSingleProduct);
  fastify.get('/products/:id', getSingleProduct);
  fastify.get('/api/products/category/:id', getProductsForCategory);
  fastify.get('/products/category/:id', getProductsForCategory);
};
