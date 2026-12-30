import { auth, db } from '../lib/firebase.js';

const NOME = /^[a-z0-9_.]{3,20}$/;
const FOTO = /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/;

/** Cria o perfil (nome de usuário e foto) de uma conta recém-criada. Só pode ser feito uma vez. */
export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ erro: 'Método não permitido.' });

  const token = (req.headers.authorization || '').replace(/^Bearer /, '');
  let user;
  try {
    user = await auth.verifyIdToken(token);
  } catch {
    return res.status(401).json({ erro: 'Sessão inválida. Entre novamente.' });
  }
  if (user.nome) return res.status(409).json({ erro: 'Esta conta já tem perfil.' });

  const { nome, foto } = req.body ?? {};
  if (typeof nome !== 'string' || !NOME.test(nome)) {
    return res.status(400).json({ erro: 'Nome de usuário inválido.' });
  }
  // Foto: JPEG em data URL, pequena (o cliente já reduz para 96 px)
  if (typeof foto !== 'string' || foto.length > 20_000 || !FOTO.test(foto)) {
    return res.status(400).json({ erro: 'Foto inválida.' });
  }

  // Reserva o nome de usuário de forma atômica
  const reserva = await db.ref(`usernames/${nome}`).transaction((atual) => {
    if (atual && atual.uid !== user.uid) return; // já existe: aborta
    return { uid: user.uid };
  });
  if (!reserva.committed) return res.status(409).json({ erro: 'Este nome de usuário já está em uso.' });

  await auth.setCustomUserClaims(user.uid, { nome });
  await db.ref(`fotos/${user.uid}`).set(foto);
  return res.status(200).json({ ok: true });
}
