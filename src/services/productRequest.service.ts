import { pool } from '../config/db';

export const createProductRequest = async (payload: {
  userId: number;
  description: string;
  mediaUrl?: string | null;
}) => {
  const result = await pool.query(
    `INSERT INTO product_requests (user_id, description, media_url)
     VALUES ($1, $2, $3)
     RETURNING *`,
    [payload.userId, payload.description, payload.mediaUrl || null]
  );
  return result.rows[0];
};

export const getProductRequestsByUser = async (userId: number) => {
  const result = await pool.query(
    `SELECT pr.*, p.name AS product_name, p.image_url AS product_image
     FROM product_requests pr
     LEFT JOIN products p ON p.id = pr.product_id
     WHERE pr.user_id = $1
     ORDER BY pr.created_at DESC`,
    [userId]
  );
  return result.rows;
};

export const getProductRequestById = async (id: number) => {
  const result = await pool.query(
    `SELECT pr.*, u.name AS user_name, u.email AS user_email, u.phone AS user_phone,
            p.name AS product_name, p.image_url AS product_image
     FROM product_requests pr
     JOIN users u ON u.id = pr.user_id
     LEFT JOIN products p ON p.id = pr.product_id
     WHERE pr.id = $1`,
    [id]
  );
  return result.rows[0];
};

export const listProductRequests = async (limit = 50, offset = 0, status?: string) => {
  const params: Array<string | number> = [];
  let where = '';
  if (status) {
    params.push(status);
    where = `WHERE pr.status = $${params.length}`;
  }
  params.push(limit, offset);

  const result = await pool.query(
    `SELECT pr.*, u.name AS user_name, u.email AS user_email, u.phone AS user_phone
     FROM product_requests pr
     JOIN users u ON u.id = pr.user_id
     ${where}
     ORDER BY pr.created_at DESC
     LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );

  const countResult = await pool.query(
    `SELECT COUNT(*)::int AS total FROM product_requests pr ${where}`,
    status ? [status] : []
  );

  return { items: result.rows, total: countResult.rows[0].total, limit, offset };
};

export const quoteProductRequest = async (
  id: number,
  quotedPrice: number,
  adminNote: string | null,
  productId: number | null
) => {
  const result = await pool.query(
    `UPDATE product_requests
     SET quoted_price = $1, admin_note = $2, product_id = $3, status = 'priced', updated_at = NOW()
     WHERE id = $4
     RETURNING *`,
    [quotedPrice, adminNote, productId, id]
  );
  return result.rows[0];
};

export const updateProductRequestStatus = async (
  id: number,
  status: 'pending' | 'priced' | 'rejected' | 'ordered'
) => {
  const result = await pool.query(
    `UPDATE product_requests SET status = $1, updated_at = NOW() WHERE id = $2 RETURNING *`,
    [status, id]
  );
  return result.rows[0];
};
