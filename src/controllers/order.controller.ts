import { FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { pool } from '../config/db';
import { env } from '../config/env';
import { getDeliveryPriceByState } from '../services/delivery.service';
import { createNotification } from '../services/notification.service';
import {
  getOrderItemWithOrder,
  getOrderItems,
  getOrderStats,
  getOrdersByStatus,
  getOrdersByUser,
  getTotalRevenue,
  listPreorderItems,
  markOrderItemArrived,
  updateOrderStatus
} from '../services/order.service';
import { getUserById } from '../services/user.service';
import { emailTemplates, notifyAdmins, sendEmail } from '../services/email.service';
import { generateInvoice } from '../utils/generateInvoice';
import { parsePagination } from '../utils/helpers';

const orderSchema = z.object({
  delivery_state: z.string().min(2),
  pickup_city: z.string().min(2).optional(),
  pickup_park: z.string().min(2).optional(),
  delivery_address: z.string().min(2).optional()
}).refine(
  (data) => Boolean((data.pickup_city && data.pickup_park) || data.delivery_address),
  { message: 'City and closest park are required for pickup' }
);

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
      `SELECT ci.id, ci.quantity, ci.size, ci.color,
              p.id AS product_id, p.price, p.availability, p.preorder_days, p.name, p.image_url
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

    for (const item of items) {
      if (!item.size && item.requires_size) {
        // soft check via product flags already on cart join — skip if columns absent
      }
    }

    const cartTotal = items.reduce(
      (sum: number, item: any) => sum + toNumber(item.price) * item.quantity,
      0
    );
    const deliveryPrice = toNumber(delivery.price);
    const totalAmount = cartTotal + deliveryPrice;

    const pickupCity = body.data.pickup_city?.trim() || '';
    const pickupPark = body.data.pickup_park?.trim() || '';
    const deliveryAddress =
      pickupCity && pickupPark
        ? `${pickupCity} · Closest park: ${pickupPark}`
        : body.data.delivery_address!.trim();

    const userSnapshot = await getUserById(userId);

    let invoiceNumber = generateInvoice();
    let orderRow;

    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        const orderRes = await client.query(
          `INSERT INTO orders
           (user_id, invoice_number, delivery_state, delivery_address, delivery_price, total_amount, status,
            pickup_city, pickup_park, customer_name, customer_email, customer_phone)
           VALUES ($1, $2, $3, $4, $5, $6, 'pending', $7, $8, $9, $10, $11)
           RETURNING *`,
          [
            userId,
            invoiceNumber,
            body.data.delivery_state,
            deliveryAddress,
            deliveryPrice,
            totalAmount,
            pickupCity || null,
            pickupPark || null,
            userSnapshot?.name || null,
            userSnapshot?.email || null,
            userSnapshot?.phone || null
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

    for (const item of items) {
      const isPreorder = item.availability === 'preorder';
      const days = item.preorder_days || 60;
      const expected = isPreorder
        ? new Date(Date.now() + days * 24 * 60 * 60 * 1000)
        : null;

      await client.query(
        `INSERT INTO order_items
         (order_id, product_id, quantity, price, size, color, is_preorder, expected_arrival, product_name, image_url)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
        [
          orderRow.id,
          item.product_id,
          item.quantity,
          toNumber(item.price),
          item.size || null,
          item.color || null,
          isPreorder,
          expected,
          item.name || null,
          item.image_url || null
        ]
      );
    }

    await client.query('DELETE FROM cart_items WHERE cart_id = $1', [cart.id]);
    await client.query('COMMIT');

    const orderItems = await getOrderItems(orderRow.id);

    const user = userSnapshot || (await getUserById(userId));
    if (user) {
      void notifyAdmins(
        `New order ${orderRow.invoice_number}`,
        emailTemplates.orderCreatedAdmin(
          { ...orderRow, pickup_city: pickupCity, pickup_park: pickupPark },
          user
        )
      );
    }

    const hasPreorder = items.some((i: any) => i.availability === 'preorder');

    return reply.status(201).send({
      message: hasPreorder
        ? 'Order created. Preorder items take up to 60 days to arrive. Please complete bank transfer.'
        : 'Order created. Please complete bank transfer.',
      order: { ...orderRow, items: orderItems },
      has_preorder: hasPreorder,
      preorder_note: hasPreorder
        ? 'One or more items are preorder and typically arrive within 60 days.'
        : null,
      bank_details: {
        account_name: env.ACCOUNT_NAME,
        account_number: env.ACCOUNT_NUMBER,
        bank_name: env.BANK_NAME,
        invoice_number: orderRow.invoice_number
      }
    });
  } catch (err) {
    await client.query('ROLLBACK');
    request.log.error(err);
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

const adminOrdersWithItems = async (status: string | null, limit: number, offset: number) => {
  const result = await getOrdersByStatus(status, limit, offset);
  const withItems = [] as Array<Record<string, unknown>>;
  for (const order of result.items) {
    const items = await getOrderItems(order.id);
    withItems.push({ ...order, items });
  }
  return { ...result, items: withItems };
};

export const adminGetPendingOrders = async (request: FastifyRequest, reply: FastifyReply) => {
  const query = request.query as Record<string, unknown>;
  const { limit, offset } = parsePagination(query);
  const result = await adminOrdersWithItems('pending', limit, offset);
  if (query.limit === undefined && query.offset === undefined) return reply.send(result.items);
  return reply.send(result);
};

export const adminGetApprovedOrders = async (request: FastifyRequest, reply: FastifyReply) => {
  const query = request.query as Record<string, unknown>;
  const { limit, offset } = parsePagination(query);
  const result = await adminOrdersWithItems('approved', limit, offset);
  if (query.limit === undefined && query.offset === undefined) return reply.send(result.items);
  return reply.send(result);
};

export const adminGetRejectedOrders = async (request: FastifyRequest, reply: FastifyReply) => {
  const query = request.query as Record<string, unknown>;
  const { limit, offset } = parsePagination(query);
  const result = await adminOrdersWithItems('rejected', limit, offset);
  if (query.limit === undefined && query.offset === undefined) return reply.send(result.items);
  return reply.send(result);
};

export const adminGetAllOrders = async (request: FastifyRequest, reply: FastifyReply) => {
  const query = request.query as Record<string, unknown>;
  const { limit, offset } = parsePagination(query);
  const status = typeof query.status === 'string' ? query.status : null;
  const result = await adminOrdersWithItems(status, limit, offset);
  if (query.limit === undefined && query.offset === undefined && !status) return reply.send(result.items);
  return reply.send(result);
};

/** Payments mirror order payment statuses */
export const adminGetPayments = async (request: FastifyRequest, reply: FastifyReply) => {
  const query = request.query as Record<string, unknown>;
  const { limit, offset } = parsePagination(query);
  const status = typeof query.status === 'string' ? query.status : null;
  const result = await adminOrdersWithItems(status, limit, offset);
  return reply.send({
    ...result,
    message: 'Payments are tracked via order payment status (pending/approved/rejected)'
  });
};

export const adminGetRevenue = async (_request: FastifyRequest, reply: FastifyReply) => {
  const revenue = await getTotalRevenue();
  const stats = await getOrderStats();
  return reply.send({ ...revenue, ...stats });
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

  const user = await getUserById(order.user_id);
  if (user?.email) {
    void sendEmail(user.email, `Payment approved — ${order.invoice_number}`, emailTemplates.paymentApproved(order));
  }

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

  const user = await getUserById(order.user_id);
  if (user?.email) {
    void sendEmail(user.email, `Payment update — ${order.invoice_number}`, emailTemplates.paymentRejected(order));
  }

  return reply.send(updated);
};

export const adminMarkPreorderArrived = async (request: FastifyRequest, reply: FastifyReply) => {
  const id = Number((request.params as { id: string }).id);
  const item = await getOrderItemWithOrder(id);
  if (!item) return reply.status(404).send({ error: 'Order item not found' });
  if (!item.is_preorder) return reply.status(400).send({ error: 'Item is not a preorder' });
  if (item.arrived) return reply.status(400).send({ error: 'Already marked as arrived' });

  const updated = await markOrderItemArrived(id);
  await createNotification(
    item.user_id,
    `Your preorder item "${item.name}" (order ${item.invoice_number}) has arrived.`
  );

  if (item.user_email) {
    void sendEmail(
      item.user_email,
      `Preorder arrived — ${item.name}`,
      emailTemplates.preorderArrived(item, item)
    );
  }

  return reply.send(updated);
};

export const adminListPreorders = async (request: FastifyRequest, reply: FastifyReply) => {
  const query = request.query as Record<string, unknown>;
  const { limit, offset } = parsePagination(query);
  let arrived: boolean | undefined;
  if (query.arrived === 'true') arrived = true;
  if (query.arrived === 'false') arrived = false;
  const result = await listPreorderItems(limit, offset, arrived);
  return reply.send(result);
};
