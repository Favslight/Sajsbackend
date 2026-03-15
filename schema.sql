-- Sajs Collection Database Schema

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
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS products (
  id BIGSERIAL PRIMARY KEY,
  name VARCHAR(200) NOT NULL,
  description TEXT NOT NULL,
  price NUMERIC(12,2) NOT NULL,
  image_url TEXT NOT NULL,
  category_id BIGINT REFERENCES categories(id) ON DELETE SET NULL,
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
  size TEXT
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
  product_id BIGINT REFERENCES products(id) ON DELETE RESTRICT,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  price NUMERIC(12,2) NOT NULL,
  size TEXT
);

CREATE TABLE IF NOT EXISTS notifications (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT REFERENCES users(id) ON DELETE CASCADE,
  message TEXT NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Seed admin (replace the password hash with a bcrypt hash of your chosen password)
-- Example bcrypt hash format: $2a$10$...
INSERT INTO admins (name, email, password)
VALUES ('Admin', 'admin@sajscollection.com', 'REPLACE_WITH_BCRYPT_HASH')
ON CONFLICT (email) DO NOTHING;

-- Seed delivery prices for Nigerian states (default price = 0; update via admin endpoint)
INSERT INTO delivery_prices (state, price) VALUES
('Abia', 0),
('Adamawa', 0),
('Akwa Ibom', 0),
('Anambra', 0),
('Bauchi', 0),
('Bayelsa', 0),
('Benue', 0),
('Borno', 0),
('Cross River', 0),
('Delta', 0),
('Ebonyi', 0),
('Edo', 0),
('Ekiti', 0),
('Enugu', 0),
('FCT', 0),
('Gombe', 0),
('Imo', 0),
('Jigawa', 0),
('Kaduna', 0),
('Kano', 0),
('Katsina', 0),
('Kebbi', 0),
('Kogi', 0),
('Kwara', 0),
('Lagos', 0),
('Nasarawa', 0),
('Niger', 0),
('Ogun', 0),
('Ondo', 0),
('Osun', 0),
('Oyo', 0),
('Plateau', 0),
('Rivers', 0),
('Sokoto', 0),
('Taraba', 0),
('Yobe', 0),
('Zamfara', 0)
ON CONFLICT (state) DO NOTHING;

-- Migration: Add size column if it doesn't exist
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='cart_items' AND column_name='size') THEN
    ALTER TABLE cart_items ADD COLUMN size TEXT;
  END IF;
  
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='order_items' AND column_name='size') THEN
    ALTER TABLE order_items ADD COLUMN size TEXT;
  END IF;
END $$;
