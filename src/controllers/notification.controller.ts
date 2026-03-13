import { FastifyReply, FastifyRequest } from 'fastify';
import { listNotificationsByUser } from '../services/notification.service';

export const getMyNotifications = async (request: FastifyRequest, reply: FastifyReply) => {
  const userId = request.user.id;
  const notifications = await listNotificationsByUser(userId);
  return reply.send(notifications);
};
