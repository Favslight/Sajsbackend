import { randomInt } from 'crypto';

export const generateInvoice = () => {
  const number = randomInt(100000, 999999);
  return `INV-${number}`;
};
