import { describe, expect, it } from 'vitest';
import { formatInvoiceMoney, invoiceCustomerName } from './history';

describe('invoice history helpers', () => {
  it('reads the customer name safely', () => {
    expect(invoiceCustomerName({ name: 'Ada' })).toBe('Ada');
    expect(invoiceCustomerName(null)).toBe('');
    expect(invoiceCustomerName([1])).toBe('');
    expect(invoiceCustomerName({ name: 5 })).toBe('');
  });
  it('formats money with a currency code', () => {
    expect(formatInvoiceMoney('12500', 'ngn')).toBe('NGN 12,500.00');
    expect(formatInvoiceMoney(0, 'USD')).toBe('USD 0.00');
  });
  it('falls back on bad input', () => {
    expect(formatInvoiceMoney('abc', 'NGN')).toBe('');
    expect(formatInvoiceMoney(10, '??')).toBe('NGN 10.00');
  });
});
