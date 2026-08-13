import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.string().default('development'),
  PORT: z.string().default('4000'),
  DATABASE_URL: z.string().min(1),
  DATABASE_SSL: z.string().optional(),
  JWT_SECRET: z.string().min(10),
  CLOUDINARY_CLOUD_NAME: z.string().min(1),
  CLOUDINARY_API_KEY: z.string().min(1),
  CLOUDINARY_API_SECRET: z.string().min(1),
  ACCOUNT_NAME: z.string().optional(),
  ACCOUNT_NUMBER: z.string().optional(),
  BANK_NAME: z.string().optional(),
  RESEND_API_KEY: z.string().optional(),
  EMAIL_FROM: z.string().optional()
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  // eslint-disable-next-line no-console
  console.error('Invalid environment variables', parsed.error.flatten().fieldErrors);
  throw new Error('Invalid environment variables');
}

export const env = {
  NODE_ENV: parsed.data.NODE_ENV,
  PORT: Number(parsed.data.PORT),
  DATABASE_URL: parsed.data.DATABASE_URL,
  DATABASE_SSL: parsed.data.DATABASE_SSL === 'true',
  JWT_SECRET: parsed.data.JWT_SECRET,
  CLOUDINARY_CLOUD_NAME: parsed.data.CLOUDINARY_CLOUD_NAME,
  CLOUDINARY_API_KEY: parsed.data.CLOUDINARY_API_KEY,
  CLOUDINARY_API_SECRET: parsed.data.CLOUDINARY_API_SECRET,
  ACCOUNT_NAME: parsed.data.ACCOUNT_NAME || '',
  ACCOUNT_NUMBER: parsed.data.ACCOUNT_NUMBER || '',
  BANK_NAME: parsed.data.BANK_NAME || '',
  RESEND_API_KEY: parsed.data.RESEND_API_KEY || '',
  EMAIL_FROM: parsed.data.EMAIL_FROM || 'Sajs Collection <onboarding@resend.dev>'
};
