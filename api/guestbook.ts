import type { VercelRequest, VercelResponse } from '@vercel/node';
import { handleGuestbook } from '../server/guestbook.mjs';

export default async function guestbook(req: VercelRequest, res: VercelResponse) {
    res.setHeader('Cache-Control', 'no-store');
    if (req.method !== 'POST' && req.method !== 'PATCH') return res.status(405).end();
    if (!req.headers['content-type']?.startsWith('application/json')) return res.status(415).end();
    const status = await handleGuestbook(req.method, req.body);
    return res.status(status).json({saved: status < 300});
}
