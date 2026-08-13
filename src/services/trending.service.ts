import { pool } from '../config/db';

export const listTrendingItems = async (activeOnly = false) => {
  const result = await pool.query(
    `SELECT t.*, p.name AS product_name, p.price AS product_price, p.image_url AS product_image,
            p.description AS product_description, p.availability, p.requires_size, p.requires_color,
            p.available_sizes, p.available_colors, p.category_id, c.name AS category_name
     FROM trending_items t
     LEFT JOIN products p ON p.id = t.product_id
     LEFT JOIN categories c ON c.id = p.category_id
     ${activeOnly ? 'WHERE t.is_active = TRUE' : ''}
     ORDER BY t.sort_order ASC, t.created_at DESC`
  );
  return result.rows;
};

export const getTrendingItemById = async (id: number) => {
  const result = await pool.query('SELECT * FROM trending_items WHERE id = $1', [id]);
  return result.rows[0];
};

export const createTrendingItem = async (payload: {
  title: string;
  description?: string | null;
  imageUrl?: string | null;
  price?: number | null;
  productId?: number | null;
  sortOrder?: number;
  isActive?: boolean;
}) => {
  const result = await pool.query(
    `INSERT INTO trending_items (title, description, image_url, price, product_id, sort_order, is_active)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING *`,
    [
      payload.title,
      payload.description || null,
      payload.imageUrl || null,
      payload.price ?? null,
      payload.productId ?? null,
      payload.sortOrder ?? 0,
      payload.isActive ?? true
    ]
  );
  return result.rows[0];
};

export const updateTrendingItem = async (
  id: number,
  payload: {
    title?: string;
    description?: string | null;
    imageUrl?: string | null;
    price?: number | null;
    productId?: number | null;
    sortOrder?: number;
    isActive?: boolean;
  }
) => {
  const fields: string[] = [];
  const values: Array<string | number | boolean | null> = [];

  const map: Record<string, unknown> = {
    title: payload.title,
    description: payload.description,
    image_url: payload.imageUrl,
    price: payload.price,
    product_id: payload.productId,
    sort_order: payload.sortOrder,
    is_active: payload.isActive
  };

  for (const [col, val] of Object.entries(map)) {
    if (val !== undefined) {
      fields.push(`${col} = $${fields.length + 1}`);
      values.push(val as string | number | boolean | null);
    }
  }

  if (!fields.length) return null;
  values.push(id);

  const result = await pool.query(
    `UPDATE trending_items SET ${fields.join(', ')} WHERE id = $${fields.length + 1} RETURNING *`,
    values
  );
  return result.rows[0];
};

export const deleteTrendingItem = async (id: number) => {
  const result = await pool.query('DELETE FROM trending_items WHERE id = $1 RETURNING *', [id]);
  return result.rows[0];
};
