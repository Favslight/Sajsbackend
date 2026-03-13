import { FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { listDeliveryStates, updateDeliveryPrice } from '../services/delivery.service';

const updateSchema = z.object({
  price: z.coerce.number().nonnegative()
});

export const getDeliveryStates = async (_request: FastifyRequest, reply: FastifyReply) => {
  const states = await listDeliveryStates();
  return reply.send(states);
};

export const adminUpdateDeliveryPrice = async (request: FastifyRequest, reply: FastifyReply) => {
  const id = Number((request.params as { id: string }).id);
  const body = updateSchema.safeParse(request.body);
  if (!body.success) {
    return reply.status(400).send({ error: body.error.flatten().fieldErrors });
  }

  const updated = await updateDeliveryPrice(id, body.data.price);
  if (!updated) return reply.status(404).send({ error: 'Delivery state not found' });

  return reply.send(updated);
};
