export type BusinessInput = {
  businessName: string;
  phone: string;
  address: string;
  showCustomerOnVerify: boolean;
};

export type BusinessResult = { ok: true; value: BusinessInput } | { ok: false; error: string };

// Checks business details coming from the browser. Same rules as onboarding.
export function validateBusiness(raw: unknown): BusinessResult {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return { ok: false, error: 'Your details could not be read. Please try again.' };
  }
  const r = raw as Record<string, unknown>;
  const businessName = typeof r.businessName === 'string' ? r.businessName.trim() : '';
  const phone = typeof r.phone === 'string' ? r.phone.trim() : '';
  const address = typeof r.address === 'string' ? r.address.trim() : '';

  if (businessName.length < 1) return { ok: false, error: 'Enter your business name.' };
  if (businessName.length > 120) return { ok: false, error: 'Business name is too long.' };

  const digits = phone.replace(/[^0-9]/g, '');
  if (digits.length < 7 || digits.length > 15) return { ok: false, error: 'Enter a valid phone number.' };
  if (phone.length > 30) return { ok: false, error: 'Phone number is too long.' };

  if (address.length < 1) return { ok: false, error: 'Enter your business address.' };
  if (address.length > 500) return { ok: false, error: 'Address is too long.' };

  return { ok: true, value: { businessName, phone, address, showCustomerOnVerify: r.showCustomerOnVerify === true } };
}
