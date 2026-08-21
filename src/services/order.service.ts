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
    `SELECT oi.id, oi.quantity, oi.price, oi.size, oi.color, oi.is_preorder,
            oi.arrived, oi.arrived_at, oi.expected_arrival,
            COALESCE(p.name, oi.product_name, 'Deleted product') AS name,
            COALESCE(oi.image_url, p.image_url) AS image_url,
            oi.product_id
     FROM order_items oi
     LEFT JOIN products p ON p.id = oi.product_id
     WHERE oi.order_id = $1`,
    [orderId]
  );
  return result.rows;
};

export const getOrdersByStatus = async (
  status: string | null,
  limit = 50,
  offset = 0
) => {
  const params: Array<string | number> = [];
  let where = '';
  if (status) {
    params.push(status);
    where = `WHERE o.status = $${params.length}`;
  }
  params.push(limit, offset);

  const result = await pool.query(
    `SELECT o.*,
            COALESCE(o.customer_name, u.name) AS user_name,
            COALESCE(o.customer_email, u.email) AS user_email,
            COALESCE(o.customer_phone, u.phone) AS user_phone
     FROM orders o
     JOIN users u ON u.id = o.user_id
     ${where}
     ORDER BY o.created_at DESC
     LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );

  const countResult = await pool.query(
    `SELECT COUNT(*)::int AS total FROM orders o ${where}`,
    status ? [status] : []
  );

  return { items: result.rows, total: countResult.rows[0].total, limit, offset };
};

export const getPendingOrders = async () => {
  const { items } = await getOrdersByStatus('pending', 200, 0);
  return items;
};

export const getAllOrders = async () => {
  const { items } = await getOrdersByStatus(null, 200, 0);
  return items;
};

export const updateOrderStatus = async (orderId: number, status: 'approved' | 'rejected') => {
  const result = await pool.query(
    'UPDATE orders SET status = $1 WHERE id = $2 RETURNING *',
    [status, orderId]
  );
  return result.rows[0];
};

export const getTotalRevenue = async () => {
  const result = await pool.query(
    `SELECT
       COALESCE(SUM(total_amount), 0)::numeric AS total_revenue,
       COUNT(*)::int AS approved_orders
     FROM orders
     WHERE status = 'approved'`
  );
  return result.rows[0];
};

export const getOrderStats = async () => {
  const result = await pool.query(
    `SELECT
       COUNT(*) FILTER (WHERE status = 'pending')::int AS pending,
       COUNT(*) FILTER (WHERE status = 'approved')::int AS approved,
       COUNT(*) FILTER (WHERE status = 'rejected')::int AS rejected,
       COUNT(*)::int AS total
     FROM orders`
  );
  return result.rows[0];
};

export const markOrderItemArrived = async (orderItemId: number) => {
  const result = await pool.query(
    `UPDATE order_items
     SET arrived = TRUE, arrived_at = NOW()
     WHERE id = $1
     RETURNING *`,
    [orderItemId]
  );
  return result.rows[0];
};

export const getOrderItemWithOrder = async (orderItemId: number) => {
  const result = await pool.query(
    `SELECT oi.*, p.name, o.invoice_number, o.user_id, o.delivery_address, o.delivery_state,
            u.name AS user_name, u.email AS user_email
     FROM order_items oi
     JOIN products p ON p.id = oi.product_id
     JOIN orders o ON o.id = oi.order_id
     JOIN users u ON u.id = o.user_id
     WHERE oi.id = $1`,
    [orderItemId]
  );
  return result.rows[0];
};

export const listPreorderItems = async (limit = 50, offset = 0, arrived?: boolean) => {
  const params: Array<string | number | boolean> = [];
  const where = ['oi.is_preorder = TRUE'];
  if (arrived !== undefined) {
    params.push(arrived);
    where.push(`oi.arrived = $${params.length}`);
  }
  params.push(limit, offset);

  const result = await pool.query(
    `SELECT oi.*, COALESCE(p.name, oi.product_name, 'Deleted product') AS name,
            COALESCE(oi.image_url, p.image_url) AS image_url,
            o.invoice_number, o.status AS order_status,
            COALESCE(o.customer_name, u.name) AS user_name,
            COALESCE(o.customer_email, u.email) AS user_email,
            COALESCE(o.customer_phone, u.phone) AS user_phone
     FROM order_items oi
     LEFT JOIN products p ON p.id = oi.product_id
     JOIN orders o ON o.id = oi.order_id
     JOIN users u ON u.id = o.user_id
     WHERE ${where.join(' AND ')}
     ORDER BY oi.expected_arrival ASC NULLS LAST, oi.id DESC
     LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );

  return { items: result.rows, limit, offset };
};
