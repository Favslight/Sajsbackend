import { pool } from '../config/db';

export const listCategories = async () => {
  const result = await pool.query('SELECT * FROM categories ORDER BY name ASC');
  return result.rows;
};

export const createCategory = async (payload: {
  name: string;
  description?: string | null;
  imageUrl?: string | null;
}) => {
  const result = await pool.query(
    `INSERT INTO categories (name, description, image_url)
     VALUES ($1, $2, $3)
     RETURNING *`,
    [payload.name, payload.description || null, payload.imageUrl || null]
  );
  return result.rows[0];
};

export const updateCategory = async (
  id: number,
  payload: { name?: string; description?: string | null; imageUrl?: string | null }
) => {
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
  if (payload.imageUrl !== undefined) {
    fields.push(`image_url = $${fields.length + 1}`);
    values.push(payload.imageUrl);
  }

  if (!fields.length) return null;
  values.push(id);

  const result = await pool.query(
    `UPDATE categories SET ${fields.join(', ')} WHERE id = $${fields.length + 1} RETURNING *`,
    values
  );
  return result.rows[0];
};

export const deleteCategory = async (id: number) => {
  const result = await pool.query('DELETE FROM categories WHERE id = $1 RETURNING *', [id]);
  return result.rows[0];
};
