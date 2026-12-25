import { handleGuestbook } from '../../server/guestbook.mjs';

export default async function guestbook(request) {
  const headers = { 'Cache-Control': 'no-store' };
  if (!['POST','PATCH'].includes(request.method)) return new Response(null, {status:405, headers});
  if (!request.headers.get('content-type')?.startsWith('application/json')) return new Response(null, {status:415, headers});
  let body;
  try { body = await request.json(); } catch { return new Response(null, {status:400, headers}); }
  const status = await handleGuestbook(request.method, body);
  return Response.json({saved: status < 300}, {status, headers});
}
