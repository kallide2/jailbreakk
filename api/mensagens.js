import { ServerValue } from 'firebase-admin/database';
import { db, usuarioDaRequisicao } from '../lib/firebase.js';

const LIMITE = 10;          // mensagens
const JANELA_MS = 10_000;   // por janela
const MAX_TEXTO = 500;
const MAX_IMAGEM = 460_000;

async function dentroDoLimite(uid) {
  const agora = Date.now();
  const { committed } = await db.ref(`limites/${uid}`).transaction((atual) => {
    if (!atual || agora - atual.inicio > JANELA_MS) return { inicio: agora, total: 1 };
    if (atual.total >= LIMITE) return; // aborta
    return { inicio: atual.inicio, total: atual.total + 1 };
  });
  return committed;
}

async function enviar(user, { texto, imagem } = {}, res) {
  const dados = {};
  if (typeof texto === 'string' && texto.trim() && texto.trim().length <= MAX_TEXTO) {
    dados.texto = texto.trim();
  } else if (typeof imagem === 'string' && imagem.length <= MAX_IMAGEM
      && /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(imagem)) {
    dados.imagem = imagem;
  } else {
    return res.status(400).json({ erro: 'Mensagem inválida.' });
  }
  if (!(await dentroDoLimite(user.uid))) {
    return res.status(429).json({ erro: 'Muitas mensagens. Aguarde alguns segundos.' });
  }
  const nova = await db.ref('mensagens').push({
    ...dados, uid: user.uid, nome: user.nome, foto: user.foto, criadoEm: ServerValue.TIMESTAMP
  });
  return res.status(201).json({ id: nova.key });
}

async function apagar(user, { ids } = {}, res) {
  if (!Array.isArray(ids) || !ids.length || ids.length > 50
      || !ids.every((id) => typeof id === 'string' && /^[\w-]{1,40}$/.test(id))) {
    return res.status(400).json({ erro: 'Lista inválida.' });
  }
  const donos = await Promise.all(ids.map((id) => db.ref(`mensagens/${id}/uid`).get()));
  const minhas = ids.filter((_, i) => donos[i].val() === user.uid);
  if (minhas.length) await db.ref('mensagens').update(Object.fromEntries(minhas.map((id) => [id, null])));
  return res.status(200).json({ apagadas: minhas.length });
}

export default async function handler(req, res) {
  try {
    const user = await usuarioDaRequisicao(req);
    if (!user) return res.status(401).json({ erro: 'Faça login novamente.' });
    if (req.method === 'POST') return await enviar(user, req.body, res);
    if (req.method === 'DELETE') return await apagar(user, req.body, res);
    return res.status(405).json({ erro: 'Método não permitido.' });
  } catch (erro) {
    console.error(erro);
    return res.status(500).json({ erro: 'Erro interno.' });
  }
}
