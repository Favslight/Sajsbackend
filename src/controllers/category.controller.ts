import { FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { createCategory, deleteCategory, listCategories, updateCategory } from '../services/category.service';

const categorySchema = z.object({
  name: z.string().min(2)
});

export const getCategories = async (_request: FastifyRequest, reply: FastifyReply) => {
  const categories = await listCategories();
  return reply.send(categories);
};

export const adminCreateCategory = async (request: FastifyRequest, reply: FastifyReply) => {
  const body = categorySchema.safeParse(request.body);
  if (!body.success) {
    return reply.status(400).send({ error: body.error.flatten().fieldErrors });
  }

  const created = await createCategory(body.data.name);
  return reply.status(201).send(created);
};

export const adminUpdateCategory = async (request: FastifyRequest, reply: FastifyReply) => {
  const id = Number((request.params as { id: string }).id);
  const body = categorySchema.safeParse(request.body);
  if (!body.success) {
    return reply.status(400).send({ error: body.error.flatten().fieldErrors });
  }

  const updated = await updateCategory(id, body.data.name);
  if (!updated) return reply.status(404).send({ error: 'Category not found' });
  return reply.send(updated);
};

export const adminDeleteCategory = async (request: FastifyRequest, reply: FastifyReply) => {
  const id = Number((request.params as { id: string }).id);
  const deleted = await deleteCategory(id);
  if (!deleted) return reply.status(404).send({ error: 'Category not found' });
  return reply.send({ message: 'Category deleted' });
};
