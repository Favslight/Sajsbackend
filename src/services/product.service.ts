import { pool } from '../config/db';

export const listProducts = async () => {
  const result = await pool.query(
    `SELECT p.*, c.name AS category_name
     FROM products p
     LEFT JOIN categories c ON c.id = p.category_id
     ORDER BY p.created_at DESC`
  );
  return result.rows;
};

export const getProductById = async (id: number) => {
  const result = await pool.query(
    `SELECT p.*, c.name AS category_name
     FROM products p
     LEFT JOIN categories c ON c.id = p.category_id
     WHERE p.id = $1`,
    [id]
  );
  return result.rows[0];
};

export const getProductsByCategory = async (categoryId: number) => {
  const result = await pool.query(
    `SELECT p.*, c.name AS category_name
     FROM products p
     LEFT JOIN categories c ON c.id = p.category_id
     WHERE p.category_id = $1
     ORDER BY p.created_at DESC`,
    [categoryId]
  );
  return result.rows;
};

export const createProduct = async (payload: {
  name: string;
  description: string;
  price: number;
  imageUrl: string;
  categoryId?: number | null;
}) => {
  const result = await pool.query(
    `INSERT INTO products (name, description, price, image_url, category_id)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING *`,
    [payload.name, payload.description, payload.price, payload.imageUrl, payload.categoryId || null]
  );
  return result.rows[0];
};

export const updateProduct = async (id: number, payload: {
  name?: string;
  description?: string;
  price?: number;
  imageUrl?: string;
  categoryId?: number | null;
}) => {
  const fields: string[] = [];
  const values: Array<string | number | null> = [];

  if (payload.name !== undefined) {
    fields.push(`name = $${fields.length + 1}`);
    values.push(payload.name);
  }
  if (payload.description !== undefined) {
    fields.push(`description = $${fields.length + 1}`);
    values.push(payload.description);
  }
  if (payload.price !== undefined) {
    fields.push(`price = $${fields.length + 1}`);
    values.push(payload.price);
  }
  if (payload.imageUrl !== undefined) {
    fields.push(`image_url = $${fields.length + 1}`);
    values.push(payload.imageUrl);
  }
  if (payload.categoryId !== undefined) {
    fields.push(`category_id = $${fields.length + 1}`);
    values.push(payload.categoryId);
  }

  if (!fields.length) return null;

  values.push(id);

  const result = await pool.query(
    `UPDATE products SET ${fields.join(', ')} WHERE id = $${fields.length + 1} RETURNING *`,
    values
  );
  return result.rows[0];
};

export const deleteProduct = async (id: number) => {
  const result = await pool.query('DELETE FROM products WHERE id = $1 RETURNING *', [id]);
  return result.rows[0];
};
