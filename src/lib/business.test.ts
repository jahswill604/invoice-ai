import { describe, expect, it } from 'vitest';
import { validateBusiness } from './business';

const ok = { businessName: ' Eden Kiddies ', phone: '+234 803 123 4567', address: 'Shop 107, Asaba', showCustomerOnVerify: true };

describe('validateBusiness', () => {
  it('accepts good details and trims them', () => {
    const r = validateBusiness(ok);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.value.businessName).toBe('Eden Kiddies');
      expect(r.value.showCustomerOnVerify).toBe(true);
    }
  });
  it('treats anything but true as off for the customer switch', () => {
    const r = validateBusiness({ ...ok, showCustomerOnVerify: 'true' });
    expect(r.ok && r.value.showCustomerOnVerify).toBe(false);
  });
  it('rejects bad input', () => {
    expect(validateBusiness(null).ok).toBe(false);
    expect(validateBusiness([]).ok).toBe(false);
    expect(validateBusiness({ ...ok, businessName: '  ' }).ok).toBe(false);
    expect(validateBusiness({ ...ok, businessName: 'x'.repeat(121) }).ok).toBe(false);
    expect(validateBusiness({ ...ok, phone: '123' }).ok).toBe(false);
    expect(validateBusiness({ ...ok, phone: '1'.repeat(16) }).ok).toBe(false);
    expect(validateBusiness({ ...ok, address: '' }).ok).toBe(false);
    expect(validateBusiness({ ...ok, address: 'x'.repeat(501) }).ok).toBe(false);
    expect(validateBusiness({ ...ok, businessName: 5 }).ok).toBe(false);
  });
});
