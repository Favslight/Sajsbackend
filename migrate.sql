-- Sajs Collection full migration (safe / idempotent)

-- Users phone
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='users' AND column_name='phone') THEN
    ALTER TABLE users ADD COLUMN phone VARCHAR(30);
  END IF;
END $$;

-- Categories: image + description for landing
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='categories' AND column_name='image_url') THEN
    ALTER TABLE categories ADD COLUMN image_url TEXT;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='categories' AND column_name='description') THEN
    ALTER TABLE categories ADD COLUMN description TEXT;
  END IF;
END $$;

-- Products: featured, preorder, size/color helpers
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='products' AND column_name='availability') THEN
    ALTER TABLE products ADD COLUMN availability VARCHAR(20) NOT NULL DEFAULT 'in_stock';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='products' AND column_name='is_featured') THEN
    ALTER TABLE products ADD COLUMN is_featured BOOLEAN NOT NULL DEFAULT FALSE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='products' AND column_name='requires_size') THEN
    ALTER TABLE products ADD COLUMN requires_size BOOLEAN NOT NULL DEFAULT FALSE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='products' AND column_name='requires_color') THEN
    ALTER TABLE products ADD COLUMN requires_color BOOLEAN NOT NULL DEFAULT FALSE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='products' AND column_name='available_sizes') THEN
    ALTER TABLE products ADD COLUMN available_sizes TEXT;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='products' AND column_name='available_colors') THEN
    ALTER TABLE products ADD COLUMN available_colors TEXT;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='products' AND column_name='preorder_days') THEN
    ALTER TABLE products ADD COLUMN preorder_days INTEGER NOT NULL DEFAULT 60;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='products' AND column_name='is_custom') THEN
    ALTER TABLE products ADD COLUMN is_custom BOOLEAN NOT NULL DEFAULT FALSE;
  END IF;
END $$;

ALTER TABLE products DROP CONSTRAINT IF EXISTS products_availability_check;
ALTER TABLE products ADD CONSTRAINT products_availability_check
  CHECK (availability IN ('in_stock', 'preorder'));

-- Cart items color
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='cart_items' AND column_name='size') THEN
    ALTER TABLE cart_items ADD COLUMN size TEXT;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='cart_items' AND column_name='color') THEN
    ALTER TABLE cart_items ADD COLUMN color TEXT;
  END IF;
END $$;

-- Order items: color + preorder tracking
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='order_items' AND column_name='size') THEN
    ALTER TABLE order_items ADD COLUMN size TEXT;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='order_items' AND column_name='color') THEN
    ALTER TABLE order_items ADD COLUMN color TEXT;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='order_items' AND column_name='is_preorder') THEN
    ALTER TABLE order_items ADD COLUMN is_preorder BOOLEAN NOT NULL DEFAULT FALSE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='order_items' AND column_name='arrived') THEN
    ALTER TABLE order_items ADD COLUMN arrived BOOLEAN NOT NULL DEFAULT FALSE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='order_items' AND column_name='arrived_at') THEN
    ALTER TABLE order_items ADD COLUMN arrived_at TIMESTAMPTZ;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='order_items' AND column_name='expected_arrival') THEN
    ALTER TABLE order_items ADD COLUMN expected_arrival TIMESTAMPTZ;
  END IF;
END $$;

-- Product requests ("tell us what you want")
CREATE TABLE IF NOT EXISTS product_requests (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  description TEXT NOT NULL,
  media_url TEXT,
  status VARCHAR(30) NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'priced', 'rejected', 'ordered')),
  quoted_price NUMERIC(12,2),
  admin_note TEXT,
  product_id BIGINT REFERENCES products(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Trending items for landing page
CREATE TABLE IF NOT EXISTS trending_items (
  id BIGSERIAL PRIMARY KEY,
  title VARCHAR(200) NOT NULL,
  description TEXT,
  image_url TEXT,
  price NUMERIC(12,2),
  product_id BIGINT REFERENCES products(id) ON DELETE SET NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Admin notification emails
CREATE TABLE IF NOT EXISTS admin_notification_emails (
  id BIGSERIAL PRIMARY KEY,
  email VARCHAR(120) UNIQUE NOT NULL,
  label VARCHAR(120),
  is_primary BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Favorites
CREATE TABLE IF NOT EXISTS favorites (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  product_id BIGINT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, product_id)
);

-- Product gallery (up to 7 images per product)
CREATE TABLE IF NOT EXISTS product_images (
  id BIGSERIAL PRIMARY KEY,
  product_id BIGINT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  image_url TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_product_images_product_id ON product_images(product_id);

-- Backfill gallery from existing primary image_url
INSERT INTO product_images (product_id, image_url, sort_order)
SELECT p.id, p.image_url, 0
FROM products p
WHERE p.image_url IS NOT NULL AND p.image_url <> ''
  AND NOT EXISTS (
    SELECT 1 FROM product_images pi WHERE pi.product_id = p.id
  );

-- Seed primary admin notification email if empty
INSERT INTO admin_notification_emails (email, label, is_primary)
SELECT 'admin@sajscollection.com', 'Primary Admin', TRUE
WHERE NOT EXISTS (SELECT 1 FROM admin_notification_emails LIMIT 1);

-- Pickup location (city + closest park) instead of house address
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='orders' AND column_name='pickup_city') THEN
    ALTER TABLE orders ADD COLUMN pickup_city VARCHAR(120);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='orders' AND column_name='pickup_park') THEN
    ALTER TABLE orders ADD COLUMN pickup_park VARCHAR(200);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='orders' AND column_name='customer_name') THEN
    ALTER TABLE orders ADD COLUMN customer_name VARCHAR(120);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='orders' AND column_name='customer_email') THEN
    ALTER TABLE orders ADD COLUMN customer_email VARCHAR(120);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='orders' AND column_name='customer_phone') THEN
    ALTER TABLE orders ADD COLUMN customer_phone VARCHAR(30);
  END IF;
END $$;

UPDATE orders o
SET
  customer_name = COALESCE(o.customer_name, u.name),
  customer_email = COALESCE(o.customer_email, u.email),
  customer_phone = COALESCE(o.customer_phone, u.phone)
FROM users u
WHERE u.id = o.user_id
  AND (o.customer_name IS NULL OR o.customer_email IS NULL);

-- Allow deleting products that appear on past orders
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='order_items' AND column_name='product_name') THEN
    ALTER TABLE order_items ADD COLUMN product_name VARCHAR(200);
  END IF;
END $$;

UPDATE order_items oi
SET product_name = p.name
FROM products p
WHERE p.id = oi.product_id AND (oi.product_name IS NULL OR oi.product_name = '');

-- Snapshot product image on each order line (survives product edits/deletes)
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='order_items' AND column_name='image_url') THEN
    ALTER TABLE order_items ADD COLUMN image_url TEXT;
  END IF;
END $$;

UPDATE order_items oi
SET image_url = p.image_url
FROM products p
WHERE p.id = oi.product_id
  AND (oi.image_url IS NULL OR oi.image_url = '');

ALTER TABLE order_items DROP CONSTRAINT IF EXISTS order_items_product_id_fkey;
ALTER TABLE order_items ALTER COLUMN product_id DROP NOT NULL;
ALTER TABLE order_items
  ADD CONSTRAINT order_items_product_id_fkey
  FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL;
