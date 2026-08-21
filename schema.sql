-- Sajs Collection Database Schema (full)

CREATE TABLE IF NOT EXISTS users (
  id BIGSERIAL PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(120) UNIQUE NOT NULL,
  password VARCHAR(255) NOT NULL,
  phone VARCHAR(30),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS admins (
  id BIGSERIAL PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(120) UNIQUE NOT NULL,
  password VARCHAR(255) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS categories (
  id BIGSERIAL PRIMARY KEY,
  name VARCHAR(120) UNIQUE NOT NULL,
  description TEXT,
  image_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS products (
  id BIGSERIAL PRIMARY KEY,
  name VARCHAR(200) NOT NULL,
  description TEXT NOT NULL,
  price NUMERIC(12,2) NOT NULL,
  image_url TEXT NOT NULL,
  category_id BIGINT REFERENCES categories(id) ON DELETE SET NULL,
  availability VARCHAR(20) NOT NULL DEFAULT 'in_stock' CHECK (availability IN ('in_stock', 'preorder')),
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  requires_size BOOLEAN NOT NULL DEFAULT FALSE,
  requires_color BOOLEAN NOT NULL DEFAULT FALSE,
  available_sizes TEXT,
  available_colors TEXT,
  preorder_days INTEGER NOT NULL DEFAULT 60,
  is_custom BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS cart (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS cart_items (
  id BIGSERIAL PRIMARY KEY,
  cart_id BIGINT REFERENCES cart(id) ON DELETE CASCADE,
  product_id BIGINT REFERENCES products(id) ON DELETE RESTRICT,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  size TEXT,
  color TEXT
);

CREATE TABLE IF NOT EXISTS delivery_prices (
  id BIGSERIAL PRIMARY KEY,
  state VARCHAR(100) UNIQUE NOT NULL,
  price NUMERIC(12,2) NOT NULL
);

CREATE TABLE IF NOT EXISTS orders (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT REFERENCES users(id) ON DELETE RESTRICT,
  invoice_number VARCHAR(30) UNIQUE NOT NULL,
  delivery_state VARCHAR(100) NOT NULL,
  delivery_address TEXT NOT NULL,
  delivery_price NUMERIC(12,2) NOT NULL,
  total_amount NUMERIC(12,2) NOT NULL,
  status VARCHAR(20) NOT NULL CHECK (status IN ('pending', 'approved', 'rejected')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS order_items (
  id BIGSERIAL PRIMARY KEY,
  order_id BIGINT REFERENCES orders(id) ON DELETE CASCADE,
  product_id BIGINT REFERENCES products(id) ON DELETE SET NULL,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  price NUMERIC(12,2) NOT NULL,
  size TEXT,
  color TEXT,
  is_preorder BOOLEAN NOT NULL DEFAULT FALSE,
  arrived BOOLEAN NOT NULL DEFAULT FALSE,
  arrived_at TIMESTAMPTZ,
  expected_arrival TIMESTAMPTZ,
  product_name VARCHAR(200),
  image_url TEXT
);

CREATE TABLE IF NOT EXISTS notifications (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT REFERENCES users(id) ON DELETE CASCADE,
  message TEXT NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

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

CREATE TABLE IF NOT EXISTS admin_notification_emails (
  id BIGSERIAL PRIMARY KEY,
  email VARCHAR(120) UNIQUE NOT NULL,
  label VARCHAR(120),
  is_primary BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS favorites (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  product_id BIGINT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, product_id)
);

CREATE TABLE IF NOT EXISTS product_images (
  id BIGSERIAL PRIMARY KEY,
  product_id BIGINT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  image_url TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_product_images_product_id ON product_images(product_id);

INSERT INTO admins (name, email, password)
VALUES ('Admin', 'admin@sajscollection.com', 'REPLACE_WITH_BCRYPT_HASH')
ON CONFLICT (email) DO NOTHING;

INSERT INTO delivery_prices (state, price) VALUES
('Abia', 0), ('Adamawa', 0), ('Akwa Ibom', 0), ('Anambra', 0), ('Bauchi', 0),
('Bayelsa', 0), ('Benue', 0), ('Borno', 0), ('Cross River', 0), ('Delta', 0),
('Ebonyi', 0), ('Edo', 0), ('Ekiti', 0), ('Enugu', 0), ('FCT', 0),
('Gombe', 0), ('Imo', 0), ('Jigawa', 0), ('Kaduna', 0), ('Kano', 0),
('Katsina', 0), ('Kebbi', 0), ('Kogi', 0), ('Kwara', 0), ('Lagos', 0),
('Nasarawa', 0), ('Niger', 0), ('Ogun', 0), ('Ondo', 0), ('Osun', 0),
('Oyo', 0), ('Plateau', 0), ('Rivers', 0), ('Sokoto', 0), ('Taraba', 0),
('Yobe', 0), ('Zamfara', 0)
ON CONFLICT (state) DO NOTHING;

INSERT INTO admin_notification_emails (email, label, is_primary)
SELECT 'admin@sajscollection.com', 'Primary Admin', TRUE
WHERE NOT EXISTS (SELECT 1 FROM admin_notification_emails LIMIT 1);
