import { FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import {
  addAdminNotificationEmail,
  deleteAdminNotificationEmail,
  listAdminNotificationEmails,
  updateAdminNotificationEmail
} from '../services/adminEmail.service';
import { getAllUserEmails, listUsers } from '../services/user.service';
import { sendEmail } from '../services/email.service';
import { parsePagination } from '../utils/helpers';

const emailSchema = z.object({
  email: z.string().email(),
  label: z.string().optional(),
  is_primary: z.boolean().optional()
});

const customEmailSchema = z.object({
  subject: z.string().min(2),
  html: z.string().min(2),
  to: z.enum(['all', 'specific']).default('specific'),
  emails: z.array(z.string().email()).optional(),
  user_ids: z.array(z.coerce.number()).optional()
});

export const adminListUsers = async (request: FastifyRequest, reply: FastifyReply) => {
  const { limit, offset } = parsePagination(request.query as Record<string, unknown>);
  const result = await listUsers(limit, offset);
  return reply.send(result);
};

export const adminListNotificationEmails = async (_request: FastifyRequest, reply: FastifyReply) => {
  const emails = await listAdminNotificationEmails();
  return reply.send(emails);
};

export const adminAddNotificationEmail = async (request: FastifyRequest, reply: FastifyReply) => {
  const body = emailSchema.safeParse(request.body);
  if (!body.success) return reply.status(400).send({ error: body.error.flatten().fieldErrors });
  const created = await addAdminNotificationEmail(
    body.data.email,
    body.data.label,
    body.data.is_primary
  );
  return reply.status(201).send(created);
};

export const adminUpdateNotificationEmail = async (request: FastifyRequest, reply: FastifyReply) => {
  const id = Number((request.params as { id: string }).id);
  const body = emailSchema.partial().safeParse(request.body);
  if (!body.success) return reply.status(400).send({ error: body.error.flatten().fieldErrors });
  const updated = await updateAdminNotificationEmail(id, body.data);
  if (!updated) return reply.status(404).send({ error: 'Email not found' });
  return reply.send(updated);
};

export const adminDeleteNotificationEmail = async (request: FastifyRequest, reply: FastifyReply) => {
  const id = Number((request.params as { id: string }).id);
  const deleted = await deleteAdminNotificationEmail(id);
  if (!deleted) return reply.status(404).send({ error: 'Email not found' });
  return reply.send({ message: 'Deleted' });
};

export const adminSendCustomEmail = async (request: FastifyRequest, reply: FastifyReply) => {
  const body = customEmailSchema.safeParse(request.body);
  if (!body.success) return reply.status(400).send({ error: body.error.flatten().fieldErrors });

  let recipients: string[] = [];

  if (body.data.to === 'all') {
    const users = await getAllUserEmails();
    recipients = users.map((u: { email: string }) => u.email);
  } else {
    recipients = [...(body.data.emails || [])];
    if (body.data.user_ids?.length) {
      const users = await getAllUserEmails();
      const idSet = new Set(body.data.user_ids);
      recipients.push(
        ...users.filter((u: { id: number }) => idSet.has(u.id)).map((u: { email: string }) => u.email)
      );
    }
  }

  recipients = [...new Set(recipients.filter(Boolean))];
  if (!recipients.length) {
    return reply.status(400).send({ error: 'No recipients found' });
  }

  // Resend accepts batches; send in chunks of 50
  const chunks: string[][] = [];
  for (let i = 0; i < recipients.length; i += 50) {
    chunks.push(recipients.slice(i, i + 50));
  }

  const results = [];
  for (const chunk of chunks) {
    results.push(await sendEmail(chunk, body.data.subject, body.data.html));
  }

  return reply.send({
    message: `Email queued to ${recipients.length} recipient(s)`,
    recipients_count: recipients.length,
    results
  });
};
