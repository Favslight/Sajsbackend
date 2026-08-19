import { Resend } from 'resend';
import { env } from '../config/env';
import { listAdminNotificationEmails } from '../services/adminEmail.service';

const resend = env.RESEND_API_KEY ? new Resend(env.RESEND_API_KEY) : null;

export const sendEmail = async (to: string | string[], subject: string, html: string) => {
  if (!resend) {
    console.warn('[email] RESEND_API_KEY not set — skipping email:', subject);
    return { skipped: true };
  }

  const recipients = Array.isArray(to) ? to : [to];
  if (!recipients.length) return { skipped: true };

  try {
    const result = await resend.emails.send({
      from: env.EMAIL_FROM,
      to: recipients,
      subject,
      html
    });
    return result;
  } catch (err) {
    console.error('[email] Failed to send:', subject, err);
    return { error: err };
  }
};

export const notifyAdmins = async (subject: string, html: string) => {
  const emails = await listAdminNotificationEmails();
  const addresses = emails.map((e: { email: string }) => e.email);
  if (!addresses.length) {
    console.warn('[email] No admin notification emails configured');
    return { skipped: true };
  }
  return sendEmail(addresses, subject, html);
};

export const emailTemplates = {
  orderCreatedAdmin: (order: any, user: any) => `
    <h2>New order received</h2>
    <p><strong>Customer:</strong> ${user.name}</p>
    <p><strong>Email:</strong> ${user.email}</p>
    <p><strong>Phone:</strong> ${user.phone || 'Not provided'}</p>
    <p><strong>Invoice:</strong> ${order.invoice_number}</p>
    <p><strong>Total:</strong> ₦${Number(order.total_amount).toLocaleString()}</p>
    <p><strong>Pickup state:</strong> ${order.delivery_state}</p>
    <p><strong>City:</strong> ${order.pickup_city || order.delivery_address}</p>
    <p><strong>Closest park:</strong> ${order.pickup_park || 'See pickup details'}</p>
    <p>Status: pending payment approval</p>
  `,
  paymentApproved: (order: any) => `
    <h2>Payment approved</h2>
    <p>Hi! Your payment for order <strong>${order.invoice_number}</strong> has been approved.</p>
    <p><strong>Total paid:</strong> ₦${Number(order.total_amount).toLocaleString()}</p>
    <h3>Pickup information</h3>
    <p>City: ${order.pickup_city || ''}<br/>Closest park: ${order.pickup_park || order.delivery_address}<br/>${order.delivery_state}</p>
    <p>Your package will be sent to this pickup point. Bring a valid ID when collecting.</p>
    <p>Preorder items (if any) take up to <strong>60 days</strong> to arrive.</p>
  `,
  paymentRejected: (order: any) => `
    <h2>Payment not approved</h2>
    <p>Unfortunately, payment for order <strong>${order.invoice_number}</strong> was rejected.</p>
    <p>Please contact support if you believe this is a mistake.</p>
  `,
  productRequestAdmin: (request: any, user: any) => `
    <h2>New product request</h2>
    <p><strong>Customer:</strong> ${user.name} (${user.email}${user.phone ? `, ${user.phone}` : ''})</p>
    <p><strong>Request:</strong> ${request.description}</p>
    ${request.media_url ? `<p><a href="${request.media_url}">View attached media</a></p>` : ''}
  `,
  productRequestPriced: (request: any) => `
    <h2>We found a price for your request</h2>
    <p>You asked for: <em>${request.description}</em></p>
    <p><strong>Quoted price:</strong> ₦${Number(request.quoted_price).toLocaleString()}</p>
    ${request.admin_note ? `<p>Note from us: ${request.admin_note}</p>` : ''}
    <p>This item can be ordered as a <strong>preorder</strong> (arrives in about <strong>60 days</strong>). Sign in and open your requests to place the order.</p>
  `,
  preorderArrived: (item: any, order: any) => `
    <h2>Your preorder has arrived!</h2>
    <p>Good news — <strong>${item.name}</strong> from order <strong>${order.invoice_number}</strong> has arrived and is ready.</p>
    <p>We will proceed with delivery to: ${order.delivery_address}, ${order.delivery_state}</p>
  `,
  custom: (bodyHtml: string) => bodyHtml
};
