import { pool } from '../config/db';

export const listAdminNotificationEmails = async () => {
  const result = await pool.query(
    'SELECT * FROM admin_notification_emails ORDER BY is_primary DESC, created_at ASC'
  );
  return result.rows;
};

export const addAdminNotificationEmail = async (email: string, label?: string, isPrimary = false) => {
  if (isPrimary) {
    await pool.query('UPDATE admin_notification_emails SET is_primary = FALSE');
  }
  const result = await pool.query(
    `INSERT INTO admin_notification_emails (email, label, is_primary)
     VALUES ($1, $2, $3)
     RETURNING *`,
    [email, label || null, isPrimary]
  );
  return result.rows[0];
};

export const updateAdminNotificationEmail = async (
  id: number,
  payload: { email?: string; label?: string; is_primary?: boolean }
) => {
  if (payload.is_primary) {
    await pool.query('UPDATE admin_notification_emails SET is_primary = FALSE');
  }

  const fields: string[] = [];
  const values: Array<string | number | boolean | null> = [];

  if (payload.email !== undefined) {
    fields.push(`email = $${fields.length + 1}`);
    values.push(payload.email);
  }
  if (payload.label !== undefined) {
    fields.push(`label = $${fields.length + 1}`);
    values.push(payload.label);
  }
  if (payload.is_primary !== undefined) {
    fields.push(`is_primary = $${fields.length + 1}`);
    values.push(payload.is_primary);
  }

  if (!fields.length) return null;
  values.push(id);

  const result = await pool.query(
    `UPDATE admin_notification_emails SET ${fields.join(', ')} WHERE id = $${fields.length + 1} RETURNING *`,
    values
  );
  return result.rows[0];
};

export const deleteAdminNotificationEmail = async (id: number) => {
  const result = await pool.query(
    'DELETE FROM admin_notification_emails WHERE id = $1 RETURNING *',
    [id]
  );
  return result.rows[0];
};
