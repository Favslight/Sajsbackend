import { pool } from '../config/db';

export const getOrdersByUser = async (userId: number) => {
  const result = await pool.query(
    'SELECT * FROM orders WHERE user_id = $1 ORDER BY created_at DESC',
    [userId]
  );
  return result.rows;
};

export const getOrderItems = async (orderId: number) => {
  const result = await pool.query(
    `SELECT oi.id, oi.quantity, oi.price, oi.size, p.name, p.image_url
     FROM order_items oi
     JOIN products p ON p.id = oi.product_id
     WHERE oi.order_id = $1`,
    [orderId]
  );
  return result.rows;
};

export const getPendingOrders = async () => {
  const result = await pool.query(
    `SELECT o.*, u.name AS user_name, u.email AS user_email
     FROM orders o
     JOIN users u ON u.id = o.user_id
     WHERE o.status = 'pending'
     ORDER BY o.created_at DESC`
  );
  return result.rows;
};

export const getAllOrders = async () => {
  const result = await pool.query(
    `SELECT o.*, u.name AS user_name, u.email AS user_email
     FROM orders o
     JOIN users u ON u.id = o.user_id
     ORDER BY o.created_at DESC`
  );
  return result.rows;
};

export const updateOrderStatus = async (orderId: number, status: 'approved' | 'rejected') => {
  const result = await pool.query(
    'UPDATE orders SET status = $1 WHERE id = $2 RETURNING *',
    [status, orderId]
  );
  return result.rows[0];
};
