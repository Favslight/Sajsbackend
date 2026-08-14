import { pool } from '../config/db';
import { attachImagesToProducts } from './productImage.service';

export const listFavoritesByUser = async (userId: number) => {
  const result = await pool.query(
    `SELECT f.id AS favorite_id, f.created_at AS favorited_at, p.*, c.name AS category_name
     FROM favorites f
     JOIN products p ON p.id = f.product_id
     LEFT JOIN categories c ON c.id = p.category_id
     WHERE f.user_id = $1
     ORDER BY f.created_at DESC`,
    [userId]
  );
  return attachImagesToProducts(result.rows);
};

export const addFavorite = async (userId: number, productId: number) => {
  const result = await pool.query(
    `INSERT INTO favorites (user_id, product_id)
     VALUES ($1, $2)
     ON CONFLICT (user_id, product_id) DO NOTHING
     RETURNING *`,
    [userId, productId]
  );
  return result.rows[0];
};

export const removeFavorite = async (userId: number, productId: number) => {
  const result = await pool.query(
    'DELETE FROM favorites WHERE user_id = $1 AND product_id = $2 RETURNING *',
    [userId, productId]
  );
  return result.rows[0];
};

export const isFavorite = async (userId: number, productId: number) => {
  const result = await pool.query(
    'SELECT id FROM favorites WHERE user_id = $1 AND product_id = $2',
    [userId, productId]
  );
  return Boolean(result.rows[0]);
};
