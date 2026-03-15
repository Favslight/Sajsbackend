import { FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { pool } from '../config/db';
import { env } from '../config/env';
import { getDeliveryPriceByState } from '../services/delivery.service';
import { createNotification } from '../services/notification.service';
import { getAllOrders, getOrderItems, getOrdersByUser, getPendingOrders, updateOrderStatus } from '../services/order.service';
import { generateInvoice } from '../utils/generateInvoice';

const orderSchema = z.object({
  delivery_state: z.string().min(2),
  delivery_address: z.string().min(5),
  size: z.string().optional()
});

const toNumber = (value: unknown) => {
  if (typeof value === 'number') return value;
  if (typeof value === 'string') return Number(value);
  return 0;
};

export const createOrder = async (request: FastifyRequest, reply: FastifyReply) => {
  const body = orderSchema.safeParse(request.body);
  if (!body.success) {
    return reply.status(400).send({ error: body.error.flatten().fieldErrors });
  }

  const userId = request.user.id;
  const delivery = await getDeliveryPriceByState(body.data.delivery_state);
  if (!delivery) return reply.status(404).send({ error: 'Delivery state not found' });

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const cartResult = await client.query('SELECT * FROM cart WHERE user_id = $1 FOR UPDATE', [userId]);
    let cart = cartResult.rows[0];

    if (!cart) {
      const createdCart = await client.query('INSERT INTO cart (user_id) VALUES ($1) RETURNING *', [userId]);
      cart = createdCart.rows[0];
    }

    const itemsResult = await client.query(
      `SELECT ci.id, ci.quantity, ci.size, p.id AS product_id, p.price
       FROM cart_items ci
       JOIN products p ON p.id = ci.product_id
       WHERE ci.cart_id = $1`,
      [cart.id]
    );
    const items = itemsResult.rows;

    if (!items.length) {
      await client.query('ROLLBACK');
      return reply.status(400).send({ error: 'Cart is empty' });
    }

    const cartTotal = items.reduce((sum: number, item: any) => sum + toNumber(item.price) * item.quantity, 0);
    const deliveryPrice = toNumber(delivery.price);
    const totalAmount = cartTotal + deliveryPrice;

    let invoiceNumber = generateInvoice();
    let orderRow;

    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        const orderRes = await client.query(
          `INSERT INTO orders
           (user_id, invoice_number, delivery_state, delivery_address, delivery_price, total_amount, status)
           VALUES ($1, $2, $3, $4, $5, $6, 'pending')
           RETURNING *`,
          [
            userId,
            invoiceNumber,
            body.data.delivery_state,
            body.data.delivery_address,
            deliveryPrice,
            totalAmount
          ]
        );
        orderRow = orderRes.rows[0];
        break;
      } catch (err: any) {
        if (err.code === '23505') {
          invoiceNumber = generateInvoice();
          continue;
        }
        throw err;
      }
    }

    if (!orderRow) {
      throw new Error('Failed to generate invoice number');
    }

    const orderItemsValues: string[] = [];
    const orderItemsParams: Array<number> = [];
    let paramIndex = 1;

    for (const item of items) {
      orderItemsValues.push(`($${paramIndex++}, $${paramIndex++}, $${paramIndex++}, $${paramIndex++}, $${paramIndex++})`);
      const itemSize = body.data.size || item.size;
      orderItemsParams.push(orderRow.id, item.product_id, item.quantity, toNumber(item.price), itemSize);
    }

    await client.query(
      `INSERT INTO order_items (order_id, product_id, quantity, price, size)
       VALUES ${orderItemsValues.join(', ')}`,
      orderItemsParams
    );

    await client.query('DELETE FROM cart_items WHERE cart_id = $1', [cart.id]);

    await client.query('COMMIT');

    return reply.status(201).send({
      message: 'Order created. Please complete bank transfer.',
      order: orderRow,
      bank_details: {
        account_name: env.ACCOUNT_NAME,
        account_number: env.ACCOUNT_NUMBER,
        bank_name: env.BANK_NAME,
        invoice_number: orderRow.invoice_number
      }
    });
  } catch (err) {
    await client.query('ROLLBACK');
    return reply.status(500).send({ error: 'Failed to create order' });
  } finally {
    client.release();
  }
};

export const getMyOrders = async (request: FastifyRequest, reply: FastifyReply) => {
  const userId = request.user.id;
  const orders = await getOrdersByUser(userId);

  const withItems = [] as Array<Record<string, unknown>>;
  for (const order of orders) {
    const items = await getOrderItems(order.id);
    withItems.push({ ...order, items });
  }

  return reply.send(withItems);
};

export const adminGetPendingOrders = async (_request: FastifyRequest, reply: FastifyReply) => {
  const orders = await getPendingOrders();
  const withItems = [] as Array<Record<string, unknown>>;
  for (const order of orders) {
    const items = await getOrderItems(order.id);
    withItems.push({ ...order, items });
  }
  return reply.send(withItems);
};

export const adminGetAllOrders = async (_request: FastifyRequest, reply: FastifyReply) => {
  const orders = await getAllOrders();
  const withItems = [] as Array<Record<string, unknown>>;
  for (const order of orders) {
    const items = await getOrderItems(order.id);
    withItems.push({ ...order, items });
  }
  return reply.send(withItems);
};

export const adminApproveOrder = async (request: FastifyRequest, reply: FastifyReply) => {
  const id = Number((request.params as { id: string }).id);
  const existing = await pool.query('SELECT * FROM orders WHERE id = $1', [id]);
  const order = existing.rows[0];
  if (!order) return reply.status(404).send({ error: 'Order not found' });
  if (order.status !== 'pending') {
    return reply.status(400).send({ error: 'Order already processed' });
  }

  const updated = await updateOrderStatus(id, 'approved');
  await createNotification(order.user_id, `Your order ${order.invoice_number} has been approved.`);
  return reply.send(updated);
};

export const adminRejectOrder = async (request: FastifyRequest, reply: FastifyReply) => {
  const id = Number((request.params as { id: string }).id);
  const existing = await pool.query('SELECT * FROM orders WHERE id = $1', [id]);
  const order = existing.rows[0];
  if (!order) return reply.status(404).send({ error: 'Order not found' });
  if (order.status !== 'pending') {
    return reply.status(400).send({ error: 'Order already processed' });
  }

  const updated = await updateOrderStatus(id, 'rejected');
  await createNotification(order.user_id, `Your order ${order.invoice_number} has been rejected.`);
  return reply.send(updated);
};
