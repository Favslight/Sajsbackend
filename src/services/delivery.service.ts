import { pool } from '../config/db';

export const listDeliveryStates = async () => {
  const result = await pool.query('SELECT * FROM delivery_prices ORDER BY state ASC');
  return result.rows;
};

export const getDeliveryPriceByState = async (state: string) => {
  const result = await pool.query('SELECT * FROM delivery_prices WHERE state = $1', [state]);
  return result.rows[0];
};

export const updateDeliveryPrice = async (id: number, price: number) => {
  const result = await pool.query(
    'UPDATE delivery_prices SET price = $1 WHERE id = $2 RETURNING *',
    [price, id]
  );
  return result.rows[0];
};
