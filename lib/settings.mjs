export function setting(value) {
  const trimmed = value?.trim() || '';
  return trimmed.startsWith('your_') ? '' : trimmed;
}

export async function rsvpId(uid, name, phone) {
  const input = new TextEncoder().encode(JSON.stringify([uid, name.trim(), phone]));
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', input));
  return Array.from(digest, byte => byte.toString(16).padStart(2, '0')).join('');
}
