import { FastifyReply, FastifyRequest } from 'fastify';

export const auth = async (request: FastifyRequest, reply: FastifyReply) => {
  try {
    await request.jwtVerify();
    if (request.user.role !== 'user') {
      return reply.status(403).send({ error: 'Forbidden' });
    }
  } catch (err) {
    return reply.status(401).send({ error: 'Unauthorized' });
  }
};
