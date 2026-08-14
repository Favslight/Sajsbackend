import { pool } from '../config/db';

export const MAX_PRODUCT_IMAGES = 7;

export const getImagesByProductId = async (productId: number) => {
  const result = await pool.query(
    `SELECT id, image_url, sort_order
     FROM product_images
     WHERE product_id = $1
     ORDER BY sort_order ASC`,
    [productId]
  );
  return result.rows;
};

export const getImagesByProductIds = async (productIds: number[]) => {
  if (!productIds.length) return new Map<number, string[]>();

  const result = await pool.query(
    `SELECT product_id, image_url, sort_order
     FROM product_images
     WHERE product_id = ANY($1)
     ORDER BY product_id, sort_order ASC`,
    [productIds]
  );

  const map = new Map<number, string[]>();
  for (const row of result.rows) {
    const list = map.get(row.product_id) || [];
    list.push(row.image_url);
    map.set(row.product_id, list);
  }
  return map;
};

export const insertProductImages = async (productId: number, imageUrls: string[]) => {
  if (!imageUrls.length) return [];

  const values: string[] = [];
  const params: Array<number | string> = [productId];

  imageUrls.forEach((url, index) => {
    const base = params.length;
    values.push(`($1, $${base + 1}, $${base + 2})`);
    params.push(url, index);
  });

  const result = await pool.query(
    `INSERT INTO product_images (product_id, image_url, sort_order)
     VALUES ${values.join(', ')}
     RETURNING *`,
    params
  );
  return result.rows;
};

export const replaceProductImages = async (productId: number, imageUrls: string[]) => {
  await pool.query('DELETE FROM product_images WHERE product_id = $1', [productId]);
  return insertProductImages(productId, imageUrls);
};

export const deleteImagesByProductId = async (productId: number) => {
  const result = await pool.query(
    'DELETE FROM product_images WHERE product_id = $1 RETURNING image_url',
    [productId]
  );
  return result.rows.map((r: { image_url: string }) => r.image_url);
};

export const attachImagesToProducts = async <T extends { id: number; image_url?: string }>(
  products: T[]
): Promise<Array<T & { images: string[] }>> => {
  if (!products.length) return [];

  const map = await getImagesByProductIds(products.map((p) => p.id));

  return products.map((product) => {
    const gallery = map.get(product.id) || [];
    const images = gallery.length
      ? gallery
      : product.image_url
        ? [product.image_url]
        : [];

    return {
      ...product,
      images,
      image_url: images[0] || product.image_url
    };
  });
};
