import { FastifyInstance } from 'fastify';
import { getAllProducts, getProductsForCategory, getSingleProduct } from '../controllers/product.controller';

export const productRoutes = async (fastify: FastifyInstance) => {
  fastify.get('/products', getAllProducts);
  fastify.get('/products/:id', getSingleProduct);
  fastify.get('/products/category/:id', getProductsForCategory);
};
