import { promisify } from 'node:util';
import { scrypt, randomBytes, timingSafeEqual } from 'node:crypto';
import { FirebaseError, initializeApp, getApps } from 'firebase/app';
import { getAuth, signInWithEmailAndPassword } from 'firebase/auth';
import { collection, doc, getFirestore, runTransaction, serverTimestamp, setLogLevel, writeBatch } from 'firebase/firestore/lite';
import { setting } from '../lib/settings.mjs';

// 실패한 쓰기 요청에는 방명록 본문과 비밀번호 검증값이 포함된다.
setLogLevel('silent');

const derive = promisify(scrypt);
export async function makeVerifier(pin) {
  const salt = randomBytes(16).toString('hex');
  const hash = (await derive(pin, salt, 32)).toString('hex');
  return { salt, hash };
}
export async function verifyPin(pin, { salt, hash }) {
  const candidate = await derive(pin, salt, 32);
  return timingSafeEqual(candidate, Buffer.from(hash, 'hex'));
}

let connection;
function writerDb(config) {
  if (!connection) {
    const app = getApps().find(a => a.name === 'guestbook-writer') ||
      initializeApp({apiKey:config.apiKey, projectId:config.projectId}, 'guestbook-writer');
    connection = signInWithEmailAndPassword(getAuth(app), config.email, config.password)
      .then(() => getFirestore(app));
  }
  return connection;
}

export async function saveGuestbook(db, method, { id, name, message, password }) {
  if (method === 'POST') {
    const post = doc(collection(db, 'guestbookPublic'));
    const batch = writeBatch(db);
    batch.set(post, { name: name.trim(), message: message.trim(), createdAt: serverTimestamp() });
    batch.set(doc(db, 'guestbookSecrets', post.id), await makeVerifier(password));
    await batch.commit();
    return 201;
  }
  const secret = doc(db, 'guestbookSecrets', id);
  return runTransaction(db, async tx => {
    const saved = await tx.get(secret);
    if (!saved.exists()) return 403;
    const verifier = saved.data();
    const now = Date.now();
    const failures = verifier.until > now ? verifier.failures : 0;
    if (failures >= 5) return 429;
    if (!await verifyPin(password, verifier)) {
      tx.update(secret, { failures: failures + 1, until: failures ? verifier.until : now + 900_000 });
      return 403;
    }
    tx.update(doc(db, 'guestbookPublic', id), { message: message.trim() });
    tx.update(secret, { failures: 0, until: 0 });
    return 200;
  });
}

export async function handleGuestbook(method, data, env = process.env) {
  if (!['POST','PATCH'].includes(method)) return 405;
  if (!data || typeof data.password !== 'string' || !/^\d{4}$/.test(data.password) ||
      typeof data.message !== 'string' || !data.message.trim() || data.message.length > 300) return 400;
  if (method === 'POST' && (typeof data.name !== 'string' || !data.name.trim() || data.name.length > 60)) return 400;
  if (method === 'PATCH' && (typeof data.id !== 'string' || !/^[a-zA-Z0-9_-]{1,128}$/.test(data.id))) return 400;
  const config = { apiKey: setting(env.GUESTBOOK_API_KEY), projectId: setting(env.VITE_FIREBASE_PROJECT_ID),
    email: env.GUESTBOOK_WRITER_EMAIL, password: env.GUESTBOOK_WRITER_PASSWORD };
  if (!Object.values(config).every(Boolean)) return 503;
  let requestConnection;
  let stage = 'connect';
  try {
    requestConnection = writerDb(config);
    const db = await requestConnection;
    stage = method === 'POST' ? 'create' : 'edit';
    return await saveGuestbook(db, method, data);
  } catch (error) {
    console.error({type: error instanceof FirebaseError ? 'FirebaseError' : 'Error', stage});
    if (connection === requestConnection) connection = undefined;
    return 503;
  }
}
