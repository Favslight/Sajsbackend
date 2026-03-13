import '@fastify/jwt';

declare module '@fastify/jwt' {
  interface FastifyJWT {
    payload: {
      id: number;
      role: 'user' | 'admin';
      email: string;
    };
    user: {
      id: number;
      role: 'user' | 'admin';
      email: string;
    };
  }
}
