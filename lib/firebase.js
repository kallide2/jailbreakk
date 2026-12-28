import { initializeApp, cert, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getDatabase } from 'firebase-admin/database';

const app = getApps()[0] ?? initializeApp({
  credential: cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)),
  databaseURL: process.env.FIREBASE_DATABASE_URL
});

export const auth = getAuth(app);
export const db = getDatabase(app);

/** Valida o ID token enviado em "Authorization: Bearer ...". Retorna null se inválido. */
export async function usuarioDaRequisicao(req) {
  const token = (req.headers.authorization || '').replace(/^Bearer /, '');
  try {
    const user = await auth.verifyIdToken(token);
    return user.nome ? user : null;
  } catch {
    return null;
  }
}
