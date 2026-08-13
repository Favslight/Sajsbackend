import { FastifyReply, FastifyRequest } from 'fastify';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { createUser, getUserByEmail } from '../services/user.service';
import { getAdminByEmail } from '../services/admin.service';

const signupSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(6),
  phone: z.string().min(7, 'Phone number is required')
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6)
});

export const signup = async (request: FastifyRequest, reply: FastifyReply) => {
  const body = signupSchema.safeParse(request.body);
  if (!body.success) {
    return reply.status(400).send({ error: body.error.flatten().fieldErrors });
  }

  const existing = await getUserByEmail(body.data.email);
  if (existing) {
    return reply.status(409).send({ error: 'Email already in use' });
  }

  const hashed = await bcrypt.hash(body.data.password, 10);
  const user = await createUser(body.data.name, body.data.email, hashed, body.data.phone);

  const token = request.server.jwt.sign({
    id: user.id,
    email: user.email,
    role: 'user'
  });

  return reply.status(201).send({
    message: 'Signup successful',
    token,
    user
  });
};

export const login = async (request: FastifyRequest, reply: FastifyReply) => {
  const body = loginSchema.safeParse(request.body);
  if (!body.success) {
    return reply.status(400).send({ error: body.error.flatten().fieldErrors });
  }

  const user = await getUserByEmail(body.data.email);
  if (!user) {
    return reply.status(401).send({ error: 'Invalid credentials' });
  }

  const match = await bcrypt.compare(body.data.password, user.password);
  if (!match) {
    return reply.status(401).send({ error: 'Invalid credentials' });
  }

  const token = request.server.jwt.sign({
    id: user.id,
    email: user.email,
    role: 'user'
  });

  return reply.send({
    message: 'Login successful',
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      created_at: user.created_at
    }
  });
};

export const adminLogin = async (request: FastifyRequest, reply: FastifyReply) => {
  const body = loginSchema.safeParse(request.body);
  if (!body.success) {
    return reply.status(400).send({ error: body.error.flatten().fieldErrors });
  }

  const admin = await getAdminByEmail(body.data.email);
  if (!admin) {
    return reply.status(401).send({ error: 'Invalid credentials' });
  }

  const match = await bcrypt.compare(body.data.password, admin.password);
  if (!match) {
    return reply.status(401).send({ error: 'Invalid credentials' });
  }

  const token = request.server.jwt.sign({
    id: admin.id,
    email: admin.email,
    role: 'admin'
  });

  return reply.send({
    message: 'Admin login successful',
    token,
    admin: {
      id: admin.id,
      name: admin.name,
      email: admin.email,
      created_at: admin.created_at
    }
  });
};
