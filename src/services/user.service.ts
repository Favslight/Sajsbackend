import { pool } from '../config/db';

export const createUser = async (name: string, email: string, password: string, phone?: string) => {
  const result = await pool.query(
    `INSERT INTO users (name, email, password, phone)
     VALUES ($1, $2, $3, $4)
     RETURNING id, name, email, phone, created_at`,
    [name, email, password, phone || null]
  );
  return result.rows[0];
};

export const getUserByEmail = async (email: string) => {
  const result = await pool.query('SELECT * FROM users WHERE email = $1', [email]);
  return result.rows[0];
};

export const getUserById = async (id: number) => {
  const result = await pool.query('SELECT id, name, email, phone, created_at FROM users WHERE id = $1', [id]);
  return result.rows[0];
};
