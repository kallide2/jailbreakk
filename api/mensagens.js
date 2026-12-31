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

async function enviar(user, { texto, imagem, respostaA, canal } = {}, res) {
  const dados = {};
  if (typeof texto === 'string' && texto.trim() && texto.trim().length <= MAX_TEXTO) {
    dados.texto = texto.trim();
  } else if (typeof imagem === 'string' && imagem.length <= MAX_IMAGEM
      && /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(imagem)) {
    dados.imagem = imagem;
  } else {
    return res.status(400).json({ erro: 'Mensagem inválida.' });
  }
  // Resposta: guarda um resumo da mensagem original, para continuar visível mesmo se ela for apagada
  let resposta = null;
  if (respostaA !== undefined && respostaA !== null) {
    if (typeof respostaA !== 'string' || !/^[\w-]{1,40}$/.test(respostaA)) {
      return res.status(400).json({ erro: 'Resposta inválida.' });
    }
    const original = (await db.ref(`mensagens/${respostaA}`).get()).val();
    if (!original) return res.status(400).json({ erro: 'A mensagem original não existe mais.' });
    resposta = {
      id: respostaA,
      uid: original.uid,
      nome: original.nome,
      texto: typeof original.texto === 'string' ? original.texto.slice(0, 120) : 'Foto'
    };
  }
  // Canal de texto: sem canal = chat principal; com canal, a mensagem fica só nesse canal
  if (canal !== undefined && canal !== null && (typeof canal !== 'string' || !/^[\p{L}\p{N}_-]{1,32}$/u.test(canal))) {
    return res.status(400).json({ erro: 'Canal inválido.' });
  }
  if (!(await dentroDoLimite(user.uid))) {
    return res.status(429).json({ erro: 'Muitas mensagens. Aguarde alguns segundos.' });
  }
  const nova = await db.ref('mensagens').push({
    ...dados,
    ...(resposta && { resposta }),
    ...(canal && { canal }),
    uid: user.uid, nome: user.nome, criadoEm: ServerValue.TIMESTAMP
  });
  return res.status(201).json({ id: nova.key });
}

async function editar(user, { id, texto } = {}, res) {
  if (typeof id !== 'string' || !/^[\w-]{1,40}$/.test(id)) {
    return res.status(400).json({ erro: 'Mensagem inválida.' });
  }
  if (typeof texto !== 'string' || !texto.trim() || texto.trim().length > MAX_TEXTO) {
    return res.status(400).json({ erro: 'Texto inválido.' });
  }
  const ref = db.ref(`mensagens/${id}`);
  const atual = (await ref.get()).val();
  // Só o autor edita, e só mensagens de texto
  if (!atual || atual.uid !== user.uid || typeof atual.texto !== 'string') {
    return res.status(403).json({ erro: 'Não foi possível editar esta mensagem.' });
  }
  if (!(await dentroDoLimite(user.uid))) {
    return res.status(429).json({ erro: 'Muitas mensagens. Aguarde alguns segundos.' });
  }
  await ref.update({ texto: texto.trim(), editadoEm: ServerValue.TIMESTAMP });
  return res.status(200).json({ ok: true });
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
    if (req.method === 'PATCH') return await editar(user, req.body, res);
    if (req.method === 'DELETE') return await apagar(user, req.body, res);
    return res.status(405).json({ erro: 'Método não permitido.' });
  } catch (erro) {
    console.error(erro);
    return res.status(500).json({ erro: 'Erro interno.' });
  }
}
