/**
 * HTML escape utility for safely interpolating database/user-supplied
 * values into print template HTML strings (used by Delivery Challan and
 * Issue Slip popup windows). Prevents stored XSS via material names,
 * remarks, signature fields, etc.
 */
export const escHtml = (value: unknown): string => {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
};

/**
 * Stricter escape for use inside a URL attribute (e.g. <img src="...">).
 * Only allows http(s), data:image, and blob: schemes — anything else is
 * replaced with an empty string to neutralize javascript: payloads.
 */
export const safeUrl = (value: unknown): string => {
  if (value === null || value === undefined) return '';
  const s = String(value).trim();
  if (!/^(https?:|data:image\/|blob:)/i.test(s)) return '';
  return escHtml(s);
};
