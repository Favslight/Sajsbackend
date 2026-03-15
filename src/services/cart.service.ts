import { pool } from '../config/db';

export const getOrCreateCart = async (userId: number) => {
  const existing = await pool.query('SELECT * FROM cart WHERE user_id = $1', [userId]);
  if (existing.rows[0]) return existing.rows[0];

  const created = await pool.query('INSERT INTO cart (user_id) VALUES ($1) RETURNING *', [userId]);
  return created.rows[0];
};

export const getCartItems = async (cartId: number) => {
  const result = await pool.query(
    `SELECT ci.id, ci.quantity, ci.size, p.id AS product_id, p.name, p.price, p.image_url
     FROM cart_items ci
     JOIN products p ON p.id = ci.product_id
     WHERE ci.cart_id = $1`,
    [cartId]
  );
  return result.rows;
};

export const addCartItem = async (cartId: number, productId: number, quantity: number, size?: string) => {
  const existing = await pool.query(
    'SELECT * FROM cart_items WHERE cart_id = $1 AND product_id = $2 AND (size = $3 OR (size IS NULL AND $3 IS NULL))',
    [cartId, productId, size || null]
  );

  if (existing.rows[0]) {
    const updated = await pool.query(
      'UPDATE cart_items SET quantity = quantity + $1 WHERE id = $2 RETURNING *',
      [quantity, existing.rows[0].id]
    );
    return updated.rows[0];
  }

  const created = await pool.query(
    'INSERT INTO cart_items (cart_id, product_id, quantity, size) VALUES ($1, $2, $3, $4) RETURNING *',
    [cartId, productId, quantity, size]
  );
  return created.rows[0];
};

export const updateCartItem = async (cartItemId: number, cartId: number, quantity: number) => {
  const result = await pool.query(
    'UPDATE cart_items SET quantity = $1 WHERE id = $2 AND cart_id = $3 RETURNING *',
    [quantity, cartItemId, cartId]
  );
  return result.rows[0];
};

export const removeCartItem = async (cartItemId: number, cartId: number) => {
  const result = await pool.query(
    'DELETE FROM cart_items WHERE id = $1 AND cart_id = $2 RETURNING *',
    [cartItemId, cartId]
  );
  return result.rows[0];
};

export const clearCartItems = async (cartId: number) => {
  await pool.query('DELETE FROM cart_items WHERE cart_id = $1', [cartId]);
};
