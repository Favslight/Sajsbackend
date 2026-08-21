import { pool } from '../config/db';
import { categoryNeedsSizeColor } from '../utils/helpers';
import { attachImagesToProducts } from './productImage.service';

const enrichProduct = (row: any) => {
  if (!row) return row;
  const inferred = categoryNeedsSizeColor(row.category_name);
  return {
    ...row,
    requires_size: row.requires_size || inferred.requires_size,
    requires_color: row.requires_color || inferred.requires_color,
    preorder_days: row.preorder_days ?? 60,
    availability: row.availability || 'in_stock'
  };
};

export const listProducts = async (opts?: {
  limit?: number;
  offset?: number;
  categoryId?: number;
  featured?: boolean;
}) => {
  const params: Array<string | number | boolean> = [];
  const where: string[] = [];

  if (opts?.categoryId) {
    params.push(opts.categoryId);
    where.push(`p.category_id = $${params.length}`);
  }
  if (opts?.featured) {
    where.push('p.is_featured = TRUE');
  }

  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const limit = opts?.limit ?? 100;
  const offset = opts?.offset ?? 0;
  params.push(limit, offset);

  const result = await pool.query(
    `SELECT p.*, c.name AS category_name
     FROM products p
     LEFT JOIN categories c ON c.id = p.category_id
     ${whereSql}
     ORDER BY p.created_at DESC
     LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );

  const countParams = params.slice(0, params.length - 2);
  const countResult = await pool.query(
    `SELECT COUNT(*)::int AS total FROM products p ${whereSql}`,
    countParams
  );

  const items = await attachImagesToProducts(result.rows.map(enrichProduct));

  return {
    items,
    total: countResult.rows[0].total,
    limit,
    offset
  };
};

export const getFeaturedProducts = async () => {
  const result = await pool.query(
    `SELECT p.*, c.name AS category_name
     FROM products p
     LEFT JOIN categories c ON c.id = p.category_id
     WHERE p.is_featured = TRUE
     ORDER BY p.created_at DESC`
  );
  return attachImagesToProducts(result.rows.map(enrichProduct));
};

export const getProductById = async (id: number) => {
  const result = await pool.query(
    `SELECT p.*, c.name AS category_name
     FROM products p
     LEFT JOIN categories c ON c.id = p.category_id
     WHERE p.id = $1`,
    [id]
  );
  const product = enrichProduct(result.rows[0]);
  if (!product) return null;
  const [withImages] = await attachImagesToProducts([product]);
  return withImages;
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
  return attachImagesToProducts(result.rows.map(enrichProduct));
};

export type ProductPayload = {
  name: string;
  description: string;
  price: number;
  imageUrl: string;
  categoryId?: number | null;
  availability?: 'in_stock' | 'preorder';
  isFeatured?: boolean;
  requiresSize?: boolean;
  requiresColor?: boolean;
  availableSizes?: string | null;
  availableColors?: string | null;
  preorderDays?: number;
  isCustom?: boolean;
};

export const createProduct = async (payload: ProductPayload) => {
  const result = await pool.query(
    `INSERT INTO products
     (name, description, price, image_url, category_id, availability, is_featured,
      requires_size, requires_color, available_sizes, available_colors, preorder_days, is_custom)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
     RETURNING *`,
    [
      payload.name,
      payload.description,
      payload.price,
      payload.imageUrl,
      payload.categoryId || null,
      payload.availability || 'in_stock',
      payload.isFeatured ?? false,
      payload.requiresSize ?? false,
      payload.requiresColor ?? false,
      payload.availableSizes || null,
      payload.availableColors || null,
      payload.preorderDays ?? 60,
      payload.isCustom ?? false
    ]
  );
  return result.rows[0];
};

export const updateProduct = async (
  id: number,
  payload: Partial<ProductPayload> & { imageUrl?: string; categoryId?: number | null }
) => {
  const fields: string[] = [];
  const values: Array<string | number | boolean | null> = [];

  const map: Record<string, unknown> = {
    name: payload.name,
    description: payload.description,
    price: payload.price,
    image_url: payload.imageUrl,
    category_id: payload.categoryId,
    availability: payload.availability,
    is_featured: payload.isFeatured,
    requires_size: payload.requiresSize,
    requires_color: payload.requiresColor,
    available_sizes: payload.availableSizes,
    available_colors: payload.availableColors,
    preorder_days: payload.preorderDays,
    is_custom: payload.isCustom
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
    `UPDATE products SET ${fields.join(', ')} WHERE id = $${fields.length + 1} RETURNING *`,
    values
  );
  return result.rows[0];
};

export const deleteProduct = async (id: number) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('DELETE FROM cart_items WHERE product_id = $1', [id]);
    await client.query('DELETE FROM favorites WHERE product_id = $1', [id]);
    await client.query('UPDATE trending_items SET product_id = NULL WHERE product_id = $1', [id]);
    await client.query('UPDATE product_requests SET product_id = NULL WHERE product_id = $1', [id]);
    await client.query(
      `UPDATE order_items oi
       SET product_name = COALESCE(oi.product_name, p.name),
           image_url = COALESCE(oi.image_url, p.image_url)
       FROM products p
       WHERE oi.product_id = p.id AND oi.product_id = $1`,
      [id]
    );
    await client.query('UPDATE order_items SET product_id = NULL WHERE product_id = $1', [id]);
    await client.query('DELETE FROM product_images WHERE product_id = $1', [id]);
    const result = await client.query('DELETE FROM products WHERE id = $1 RETURNING *', [id]);
    await client.query('COMMIT');
    return result.rows[0];
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
};
