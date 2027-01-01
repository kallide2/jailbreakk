import { initializeApp } from "https://www.gstatic.com/firebasejs/12.4.0/firebase-app.js";
import { getAuth, signInWithEmailAndPassword, createUserWithEmailAndPassword, sendPasswordResetEmail, deleteUser, signOut }
  from "https://www.gstatic.com/firebasejs/12.4.0/firebase-auth.js";
import { getDatabase, ref, push, set, query, limitToLast, onValue, serverTimestamp, update, onDisconnect, remove, onChildAdded, onChildRemoved }
  from "https://www.gstatic.com/firebasejs/12.4.0/firebase-database.js";

import { salvarPerfil, enviarMensagem, apagarMensagens, editarMensagem } from './api.js';
import { anexarTexto } from './youtube.js';

const firebaseConfig = {
  apiKey: "AIzaSyDcyozrBZ1egJc3EiG3qgrNkOXUMKgdt3U",
  authDomain: "jailbreakk-cf3d8.firebaseapp.com",
  projectId: "jailbreakk-cf3d8",
  databaseURL: "https://jailbreakk-cf3d8-default-rtdb.firebaseio.com",
  storageBucket: "jailbreakk-cf3d8.firebasestorage.app",
  messagingSenderId: "602166489401",
  appId: "1:602166489401:web:0331692ff8f7d9945078e8"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const banco = getDatabase(app);
const mensagens = ref(banco, 'mensagens');
const digitandoRef = ref(banco, 'digitando');

const $ = (id) => document.getElementById(id);
const loginScreen = $('loginScreen'), chatScreen = $('chatScreen');
const chatForm = $('chatForm'), messageInput = $('messageInput'), chatArea = $('chatArea');
const sidePanel = $('sidePanel'), chatOverlay = $('chatOverlay');
let pararDeOuvir = null;

document.addEventListener('gesturestart', (e) => e.preventDefault());

let perfil = null;

function abrirChat() {
  loginScreen.classList.remove('active');
  chatScreen.classList.add('active');
  registrarSW();
  pararDeOuvir?.();
  pararFotos?.();
  pararFotos = onValue(ref(banco, 'fotos'), (snap) => {
    fotosCache = snap.val() || {};
    atualizarFotosNaTela();
  }, (erro) => console.error('Não foi possível carregar as fotos:', erro.message));
  pararOcultas?.();
  pararOcultas = onValue(ref(banco, `ocultas/${auth.currentUser.uid}`), (snap) => {
    ocultas = new Set(Object.keys(snap.val() || {}));
    desenhar();
  }, (erro) => console.error('Não foi possível carregar as ocultas:', erro.message));
  pararDeOuvir?.();
  pararDeOuvir = onValue(query(mensagens, limitToLast(50)), (snap) => {
    recebidas = [];
    snap.forEach((item) => { recebidas.push({ id: item.key, ...item.val() }); });
    desenhar();
  }, (erro) => alert('Erro no chat: ' + erro.message));
  iniciarVoz();
  atualizarHud();
}

// ===== Login e cadastro próprios =====
const formEntrar = $('formEntrar'), formCadastro = $('formCadastro'), authMsg = $('authMsg');
const fotoInput = $('fotoInput'), fotoPreview = $('fotoPreview'), fotoVazia = $('fotoVazia');
let fotoArquivo = null;   // data URL da foto reduzida, pronta para enviar

// Fotos de perfil: ficam no banco (fotos/{uid}) e são buscadas pelo ID da pessoa
const FOTO_PADRAO = 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="%231b1c22"/></svg>';
let fotosCache = {};
let pararFotos = null;
const fotoDe = (uid, reserva) => fotosCache[uid] || reserva || FOTO_PADRAO;

// Troca a foto já desenhada (chat e voz) sem recriar as mensagens
function atualizarFotosNaTela() {
  chatArea.querySelectorAll('img[data-foto-uid]').forEach((img) => {
    const nova = fotoDe(img.dataset.fotoUid);
    if (img.src !== nova) img.src = nova;
  });
  renderizarCanais();
  atualizarHud();
  if (!cartaoPerfil.hidden && cartaoUid) preencherCartao(cartaoUid, cartaoNome);
}

function mostrarMsg(texto) { authMsg.textContent = texto; authMsg.hidden = !texto; }
function bloquear(form, ocupado) { form.querySelectorAll('button, input').forEach((el) => { el.disabled = ocupado; }); }

const ERROS = {
  'auth/email-already-in-use': 'Este e-mail já está cadastrado.',
  'auth/invalid-email': 'E-mail inválido.',
  'auth/weak-password': 'A senha precisa ter pelo menos 6 caracteres.',
  'auth/invalid-credential': 'E-mail ou senha incorretos.',
  'auth/wrong-password': 'E-mail ou senha incorretos.',
  'auth/user-not-found': 'E-mail ou senha incorretos.',
  'auth/too-many-requests': 'Muitas tentativas. Tente de novo em alguns minutos.',
  'auth/network-request-failed': 'Sem conexão. Verifique a internet.'
};
const traduzirErro = (erro) => ERROS[erro?.code] || erro?.message || 'Algo deu errado. Tente novamente.';

document.querySelectorAll('.auth-aba').forEach((aba) => {
  aba.addEventListener('click', () => {
    const cadastro = aba.dataset.aba === 'cadastro';
    document.querySelectorAll('.auth-aba').forEach((a) => a.setAttribute('aria-selected', String(a === aba)));
    formEntrar.hidden = cadastro;
    formCadastro.hidden = !cadastro;
    mostrarMsg('');
  });
});

// Foto: recorta ao centro e reduz para 96 px (JPEG em data URL, leve para o banco)
function reduzirFoto(arquivo) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(arquivo);
    const img = new Image();
    img.onload = () => {
      const lado = Math.min(img.width, img.height);
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 96;
      canvas.getContext('2d').drawImage(img, (img.width - lado) / 2, (img.height - lado) / 2, lado, lado, 0, 0, 96, 96);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL('image/jpeg', 0.8));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Imagem inválida.')); };
    img.src = url;
  });
}

fotoInput.addEventListener('change', async () => {
  const arquivo = fotoInput.files[0];
  if (!arquivo) return;
  if (!arquivo.type.startsWith('image/') || arquivo.size > 10 * 1024 * 1024) {
    mostrarMsg('Escolha uma imagem de até 10 MB.');
    fotoInput.value = '';
    return;
  }
  try {
    fotoArquivo = await reduzirFoto(arquivo);
    fotoPreview.src = fotoArquivo;
    fotoPreview.hidden = false;
    fotoVazia.hidden = true;
    mostrarMsg('');
  } catch (erro) {
    mostrarMsg(traduzirErro(erro));
  }
});

// Abre o chat se a conta tiver perfil; senão encerra a sessão
async function carregarSessao(forcarToken = false) {
  if (!auth.currentUser) return false;
  const { claims } = await auth.currentUser.getIdTokenResult(forcarToken);
  if (!claims.nome) {
    await signOut(auth);
    return false;
  }
  perfil = { nome: claims.nome };
  abrirChat();
  return true;
}

formEntrar.addEventListener('submit', async (e) => {
  e.preventDefault();
  const dados = new FormData(formEntrar);
  bloquear(formEntrar, true);
  mostrarMsg('');
  try {
    await signInWithEmailAndPassword(auth, String(dados.get('email')).trim(), String(dados.get('senha')));
    const ok = await carregarSessao();
    if (!ok) mostrarMsg('Esta conta ainda não tem perfil. Crie a conta novamente.');
  } catch (erro) {
    mostrarMsg(traduzirErro(erro));
  } finally {
    bloquear(formEntrar, false);
  }
});

$('btnEsqueciSenha').addEventListener('click', async () => {
  const email = formEntrar.email.value.trim();
  if (!email) return mostrarMsg('Digite seu e-mail no campo acima.');
  try {
    await sendPasswordResetEmail(auth, email);
    mostrarMsg('Se o e-mail estiver cadastrado, enviamos o link para redefinir a senha.');
  } catch (erro) {
    mostrarMsg(traduzirErro(erro));
  }
});

formCadastro.addEventListener('submit', async (e) => {
  e.preventDefault();
  const dados = new FormData(formCadastro);
  const nome = String(dados.get('nome')).trim().toLowerCase();
  const email = String(dados.get('email')).trim();
  const senha = String(dados.get('senha'));
  if (!/^[a-z0-9_.]{3,20}$/.test(nome)) return mostrarMsg('Nome de usuário: de 3 a 20 letras minúsculas, números, _ ou .');
  if (!fotoArquivo) return mostrarMsg('Escolha uma foto de perfil.');

  bloquear(formCadastro, true);
  mostrarMsg('');
  let conta = null;
  try {
    conta = (await createUserWithEmailAndPassword(auth, email, senha)).user;
    await salvarPerfil(conta, { nome, foto: fotoArquivo });
    if (!(await carregarSessao(true))) throw new Error('Não foi possível salvar o perfil.');
  } catch (erro) {
    // Desfaz a conta criada, para não sobrar uma conta sem perfil
    if (conta) await deleteUser(conta).catch(() => {});
    mostrarMsg(traduzirErro(erro));
  } finally {
    bloquear(formCadastro, false);
  }
});

async function iniciar() {
  await auth.authStateReady();
  await carregarSessao().catch(() => {});
}
iniciar();

function ajustarTela() {
  const vv = window.visualViewport;
  if (!vv) return;
  chatScreen.style.height = `${vv.height}px`;
  chatScreen.style.top = `${vv.offsetTop}px`;
  chatArea.scrollTop = chatArea.scrollHeight;
}
window.visualViewport?.addEventListener('resize', ajustarTela);
window.visualViewport?.addEventListener('scroll', ajustarTela);

// Enviar acontece já no toque. No celular o click pode ser perdido quando o teclado
// fecha ou a tela muda de altura, o que obrigava a tocar duas vezes.
const botaoEnviar = chatForm.querySelector('.send-btn');
botaoEnviar.addEventListener('pointerdown', (e) => {
  e.preventDefault(); // mantém o foco no campo, então o teclado não fecha
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  if (messageInput.value.trim()) chatForm.requestSubmit();
  else messageInput.focus();
});
botaoEnviar.addEventListener('mousedown', (e) => e.preventDefault());

const selecionadas = new Set();
let timer = null, inicio = null, segurou = false, tipoPonteiro = '';
let recebidas = [];
// Mensagens que esta conta escondeu para si ("excluir para mim"), guardadas no banco
let ocultas = new Set();
let pararOcultas = null;

const elementos = new Map(); // reaproveita mensagens para o vídeo não reiniciar

const diaDe = (ms) => {
  const d = new Date(ms);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
};

function criarSeparadorDia(ms) {
  const sep = document.createElement('div');
  sep.className = 'separador-dia';
  sep.setAttribute('role', 'separator');
  const rotulo = document.createElement('span');
  rotulo.textContent = new Date(ms).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' });
  sep.append(rotulo);
  return sep;
}

function desenhar() {
  let anterior = null;
  const itens = [];
  // Cada canal de texto mostra só as próprias mensagens (sem canal = chat principal)
  recebidas.filter((m) => !ocultas.has(m.id) && (m.canal || null) === (canalTextoAtual || null)).forEach((dados) => {
    if (typeof dados.criadoEm === 'number'
      && (!anterior || typeof anterior.criadoEm !== 'number' || diaDe(anterior.criadoEm) !== diaDe(dados.criadoEm))) {
      itens.push(criarSeparadorDia(dados.criadoEm));
    }
    const chave = `${dados.id}|${anterior?.id ?? ''}|${dados.texto ?? ''}|${dados.editadoEm ?? ''}`;
    const el = elementos.get(chave) || criarMensagem(dados, anterior);
    elementos.set(chave, el);
    el.dataset.id = dados.id;
    if (dados.uid === auth.currentUser.uid) {
      el.dataset.minha = '1';
      if (dados.texto) el.dataset.editavel = '1';
      else delete el.dataset.editavel;
    }
    anterior = dados;
    itens.push(el);
  });
  const posicao = chatArea.scrollTop;
  const atuais = new Set(itens);
  [...chatArea.children].forEach((el) => { if (!atuais.has(el)) el.remove(); });
  itens.forEach((el, i) => { if (chatArea.children[i] !== el) chatArea.insertBefore(el, chatArea.children[i] || null); });
  chatArea.scrollTop = selecionadas.size ? posicao : chatArea.scrollHeight;
  const existentes = new Set(itens.map((el) => el.dataset.id));
  selecionadas.forEach((id) => { if (!existentes.has(id)) selecionadas.delete(id); });
  if (editandoId && !existentes.has(editandoId)) cancelarEdicao();
  marcarEdicao();
  mostrarSelecao();
}

function mostrarSelecao() {
  chatArea.querySelectorAll('.msg').forEach((el) => el.classList.toggle('sel', selecionadas.has(el.dataset.id)));
  $('topBar').classList.toggle('selecionando', selecionadas.size > 0);
  $('contador').textContent = selecionadas.size || '';
  // Rótulo do botão de excluir conforme o que vai acontecer
  const marcadas = [...chatArea.querySelectorAll('.msg.sel')];
  const rotulo = !marcadas.length ? 'Excluir'
    : marcadas.every((el) => el.dataset.minha) ? 'Excluir para todos'
    : marcadas.every((el) => !el.dataset.minha) ? 'Excluir para mim'
    : 'Excluir';
  $('btnApagar').title = rotulo;
  $('btnApagar').setAttribute('aria-label', rotulo);
}
function alternar(id) {
  if (!selecionadas.delete(id)) selecionadas.add(id);
  mostrarSelecao();
}
const cancelarToque = () => clearTimeout(timer);

chatArea.addEventListener('pointerdown', (e) => {
  cancelarToque();
  segurou = false;
  tipoPonteiro = e.pointerType;
  if (e.button !== 0) return;
  const msg = e.target.closest('.msg');
  if (!msg || selecionadas.size) return;
  inicio = { x: e.clientX, y: e.clientY };
  timer = setTimeout(() => {
    segurou = true;
    navigator.vibrate?.(30);
    alternar(msg.dataset.id);
  }, 450);
});
chatArea.addEventListener('pointermove', (e) => {
  if (inicio && Math.hypot(e.clientX - inicio.x, e.clientY - inicio.y) > 10) cancelarToque();
});
['pointerup', 'pointercancel', 'scroll'].forEach((tipo) => chatArea.addEventListener(tipo, cancelarToque));
chatArea.addEventListener('contextmenu', (e) => {
  e.preventDefault();
  const msg = e.target.closest('.msg');
  if (msg && tipoPonteiro === 'mouse') alternar(msg.dataset.id);
});
chatArea.addEventListener('click', (e) => {
  if (Date.now() - arrastouEm < 400) { e.preventDefault(); return; }
  if ((segurou || selecionadas.size) && e.target.closest('a')) e.preventDefault();
  if (segurou) { segurou = false; return; }
  const msg = e.target.closest('.msg');
  if (msg && selecionadas.size) alternar(msg.dataset.id);
});

// ===== Editar: arrastar a sua mensagem para a esquerda =====
const LIMITE_ARRASTE = 64;   // px para acionar a edição
const MAX_ARRASTE = 96;      // px de deslocamento máximo
let arraste = null;
let arrastouEm = 0;
const barraEdicao = $('barraEdicao');
const textoBarra = $('textoBarra');
let editandoId = null, editandoOriginal = '', salvandoEdicao = false;
let respondendo = null;   // { id, nome, texto } da mensagem que está sendo respondida

chatArea.addEventListener('pointerdown', (e) => {
  if (e.button !== 0 || selecionadas.size) return;
  const msg = e.target.closest('.msg');
  if (!msg) return;
  arraste = { el: msg, x: e.clientX, y: e.clientY, dx: 0, ativo: false };
});
chatArea.addEventListener('pointermove', (e) => {
  if (!arraste) return;
  const dx = e.clientX - arraste.x;
  const dy = e.clientY - arraste.y;
  if (!arraste.ativo) {
    // Rolagem vertical tem prioridade: cancela o arraste
    if (Math.abs(dy) > 8 && Math.abs(dy) > Math.abs(dx)) { arraste = null; return; }
    // Arrastar para a esquerda: edita a sua mensagem, ou responde a de outra pessoa
    if (dx > -10) return;
    arraste.ativo = true;
    cancelarToque();
    arraste.el.classList.add('msg-deslizando');
  }
  const alvo = Math.max(-MAX_ARRASTE, Math.min(0, dx + 10));
  arraste.dx = alvo;
  arraste.el.style.transform = `translateX(${alvo}px)`;
  const lapis = arraste.el.querySelector('.msg-lapis');
  if (lapis && alvo < 0) lapis.style.opacity = Math.min(1, -alvo / LIMITE_ARRASTE);
});

function terminarArraste(cancelado) {
  if (!arraste) return;
  const { el, ativo, dx } = arraste;
  arraste = null;
  if (!ativo) return;
  arrastouEm = Date.now();
  const lapis = el.querySelector('.msg-lapis');
  el.classList.remove('msg-deslizando');
  el.classList.add('msg-voltando');
  if (!cancelado && dx <= -LIMITE_ARRASTE) {
    // Pequeno impulso para a esquerda antes de voltar: edita a sua mensagem, responde as outras
    const editar = el.dataset.editavel === '1';
    el.style.transform = 'translateX(-16px)';
    if (lapis) lapis.style.opacity = 0;
    setTimeout(() => {
      el.style.transform = '';
      el.classList.remove('msg-voltando');
      if (editar) iniciarEdicao(el.dataset.id);
      else iniciarResposta(el.dataset.id);
    }, 160);
  } else {
    el.style.transform = '';
    if (lapis) lapis.style.opacity = 0;
    setTimeout(() => el.classList.remove('msg-voltando'), 240);
  }
}
chatArea.addEventListener('pointerup', () => terminarArraste(false));
chatArea.addEventListener('pointercancel', () => terminarArraste(true));

function marcarEdicao() {
  chatArea.querySelectorAll('.msg').forEach((el) => el.classList.toggle('em-edicao', el.dataset.id === editandoId));
}
function iniciarEdicao(id) {
  const dados = recebidas.find((m) => m.id === id);
  if (!dados || !dados.texto) return;
  editandoId = id;
  editandoOriginal = dados.texto;
  atualizarBarra();
  messageInput.value = dados.texto;
  ajustarCampo();
  messageInput.focus();
  messageInput.setSelectionRange(dados.texto.length, dados.texto.length);
  marcarEdicao();
}
function cancelarEdicao() {
  editandoId = null;
  editandoOriginal = '';
  messageInput.value = '';
  atualizarBarra();
  ajustarCampo();
  marcarEdicao();
}

// Barra acima do campo: mostra "Editando mensagem" ou "Respondendo para ..."
function atualizarBarra() {
  const ativa = !!(editandoId || respondendo);
  chatForm.classList.toggle('em-edicao', ativa);
  barraEdicao.hidden = !ativa;
  textoBarra.textContent = '';
  if (editandoId) {
    textoBarra.textContent = 'Editando mensagem';
  } else if (respondendo) {
    const nome = document.createElement('b');
    nome.textContent = respondendo.nome;
    textoBarra.append('Respondendo para ', nome);
  }
}
function iniciarResposta(id) {
  const dados = recebidas.find((m) => m.id === id);
  if (!dados) return;
  respondendo = { id, nome: dados.nome, texto: dados.texto || 'Foto' };
  atualizarBarra();
  messageInput.focus();
}
function cancelarResposta() {
  respondendo = null;
  atualizarBarra();
}
async function salvarEdicao(texto, user) {
  if (salvandoEdicao) return;
  if (texto === editandoOriginal) { cancelarEdicao(); return; }
  salvandoEdicao = true;
  const id = editandoId;
  try {
    await editarMensagem(user, id, texto);
    if (editandoId === id) cancelarEdicao();
  } catch (erro) {
    console.error(erro);
    alert(erro.message || 'Não foi possível editar a mensagem.');
  } finally {
    salvandoEdicao = false;
  }
}
$('btnCancelarEdicao').addEventListener('click', () => (editandoId ? cancelarEdicao() : cancelarResposta()));

$('btnVoltar').addEventListener('click', () => { selecionadas.clear(); mostrarSelecao(); });
$('btnApagar').addEventListener('click', async () => {
  const marcadas = [...chatArea.querySelectorAll('.msg.sel')];
  if (!marcadas.length) return;
  const minhas = marcadas.filter((el) => el.dataset.minha).map((el) => el.dataset.id);
  const outras = marcadas.filter((el) => !el.dataset.minha).map((el) => el.dataset.id);
  // Apagar as suas para todos não tem volta: confirma antes
  if (minhas.length && !confirm('Excluir para todos? Essa ação não pode ser desfeita.')) return;
  try {
    // Suas mensagens: apagadas para todos. Confere se o servidor apagou todas.
    if (minhas.length) {
      const resposta = await apagarMensagens(auth.currentUser, minhas);
      if (resposta.apagadas !== minhas.length) throw new Error('Algumas mensagens não puderam ser apagadas.');
      recebidas = recebidas.filter((m) => !minhas.includes(m.id));
    }
    // Mensagens de outras pessoas: somem só para esta conta, e continuam para os outros
    if (outras.length) {
      await update(ref(banco, `ocultas/${auth.currentUser.uid}`), Object.fromEntries(outras.map((id) => [id, true])));
      outras.forEach((id) => ocultas.add(id));
    }
    selecionadas.clear();
    mostrarSelecao();
    desenhar();
  } catch (erro) {
    alert('Não foi possível apagar: ' + erro.message);
  }
});

/* ================= DESLIZE ESTILO DISCORD ================= */
const LARGURA_ABERTA = () => window.innerWidth;
let toqueX = 0, toqueY = 0, decidido = false, deslizando = false, aberto = false, deslocamento = 0;

function posicionarChat(valor, animar = true) {
  deslocamento = Math.max(0, Math.min(valor, LARGURA_ABERTA()));
  chatScreen.classList.toggle('arrastando', !animar);
  chatScreen.style.transform = deslocamento > 0 ? `translateX(${deslocamento}px)` : '';
}

function definirAberto(estado) {
  aberto = estado;
  chatScreen.classList.toggle('aberto', estado);
  posicionarChat(estado ? LARGURA_ABERTA() : 0, true);
}

[chatScreen, sidePanel].forEach((el) => el.addEventListener('touchstart', (e) => {
  if (e.touches.length !== 1 || selecionadas.size) return;
  if (e.target.closest('.input-wrapper')) { decidido = true; deslizando = false; return; }
  toqueX = e.touches[0].clientX;
  toqueY = e.touches[0].clientY;
  decidido = false;
  deslizando = false;
}, { passive: true }));

[chatScreen, sidePanel].forEach((el) => el.addEventListener('touchmove', (e) => {
  if (e.touches.length !== 1 || selecionadas.size) return;
  const dx = e.touches[0].clientX - toqueX;
  const dy = e.touches[0].clientY - toqueY;
  if (!decidido && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) {
    decidido = true;
    deslizando = Math.abs(dx) > Math.abs(dy) && (aberto ? dx < 0 : dx > 0);
  }
  if (!deslizando) return;
  const base = aberto ? LARGURA_ABERTA() : 0;
  posicionarChat(base + dx, false);
}, { passive: true }));

function finalizarDeslize() {
  if (!deslizando) return;
  deslizando = false;
  definirAberto(deslocamento > LARGURA_ABERTA() * 0.3);
}
[chatScreen, sidePanel].forEach((el) => {
  el.addEventListener('touchend', finalizarDeslize);
  el.addEventListener('touchcancel', finalizarDeslize);
});

chatOverlay.addEventListener('click', () => definirAberto(false));

/* ================= CANAIS DE VOZ (deitado) ================= */
const RTC_CONFIG = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' }
  ]
};
const MIC_OPCOES = { audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } };
const vozRef = ref(banco, 'voz');

let canalAtual = null;        // canal em que o usuário está agora
let presenca = {};            // espelho do Firebase: voz/{canal}/{uid}
let streamLocal = null;       // microfone (mantido ao trocar de canal)
let ctxAudio = null, timerAnalise = null;
let vozIniciada = false;
let inscricoes = [];          // listeners ativos apenas no canal atual
let filaVoz = Promise.resolve();
const pcs = new Map();
const filaIce = new Map();
const audios = new Map();
let mutado = false;   // microfone desligado pela pessoa
let surdo = false;    // som dos outros desligado pela pessoa
const eu = () => auth.currentUser?.uid;

const audiosBox = document.createElement('div');
audiosBox.style.display = 'none';
document.body.append(audiosBox);

const listaCanais = document.createElement('div');
listaCanais.className = 'lista-canais';
// Cabeçalho do servidor, com linha separando os canais
const cabecalhoServidor = document.createElement('button');
cabecalhoServidor.type = 'button';
cabecalhoServidor.className = 'cabecalho-servidor';
cabecalhoServidor.innerHTML = '<span>CONCORD</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
sidePanel.append(cabecalhoServidor, listaCanais);

// Menu do servidor: abre ao clicar em CONCORD
const menuServidor = document.createElement('div');
menuServidor.className = 'menu-servidor';
menuServidor.hidden = true;
menuServidor.innerHTML = `
  <button type="button" class="menu-item" data-item="categoria">
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M12 11v5M9.5 13.5h5"/></svg>
    <span>CRIAR CATEGORIA</span>
  </button>`;
document.body.append(menuServidor);

function fecharMenuServidor() {
  menuServidor.hidden = true;
  cabecalhoServidor.classList.remove('aberto');
}
cabecalhoServidor.addEventListener('click', () => {
  if (!menuServidor.hidden) { fecharMenuServidor(); return; }
  const r = cabecalhoServidor.getBoundingClientRect();
  menuServidor.style.left = `${r.left + 8}px`;
  menuServidor.style.top = `${r.bottom + 6}px`;
  menuServidor.style.width = `${r.width - 16}px`;
  menuServidor.hidden = false;
  cabecalhoServidor.classList.add('aberto');
});
menuServidor.querySelectorAll('.menu-item').forEach((botao) => botao.addEventListener('click', () => {
  fecharMenuServidor();
  abrirModal(botao.dataset.item);
}));

// Janela de criação (canal ou categoria), sobre um fundo escuro que cobre a tela toda
const modal = document.createElement('div');
modal.className = 'modal-overlay';
modal.hidden = true;
modal.innerHTML = `
  <div class="modal" role="dialog" aria-modal="true">
    <div class="modal-topo">
      <h2 class="modal-titulo"></h2>
      <button type="button" class="modal-fechar" aria-label="Fechar">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>
      </button>
    </div>
    <div class="modal-corpo"></div>
    <p class="modal-erro" aria-live="polite"></p>
    <div class="modal-acoes">
      <button type="button" class="modal-botao secundario" data-fechar>Cancelar</button>
      <button type="button" class="modal-botao primario" data-criar></button>
    </div>
  </div>`;
document.body.append(modal);

function abrirModal(tipo, categoriaInicial = '') {
  const ehCanal = tipo === 'canal';
  modal.querySelector('.modal-titulo').textContent = ehCanal ? 'Criar canal' : 'Criar categoria';
  modal.querySelector('.modal-corpo').innerHTML = ehCanal ? `
    <p class="modal-rotulo">Tipo de canal</p>
    <label class="modal-opcao">
      <input type="radio" name="tipo" value="texto" checked>
      <span class="modal-opcao-icone">${svg('<path d="M4 9h16M4 15h16M10 3l-2 18M16 3l-2 18"/>')}</span>
      <span class="modal-opcao-texto"><b>Texto</b><small>Envie mensagens, imagens, GIFs, emojis, opiniões e piadas</small></span>
    </label>
    <label class="modal-opcao">
      <input type="radio" name="tipo" value="voz">
      <span class="modal-opcao-icone">${svg(ICONE_VOZ)}</span>
      <span class="modal-opcao-texto"><b>Voz</b><small>Passe tempo com a turma com voz, vídeo e compartilhamento de tela</small></span>
    </label>
    <p class="modal-rotulo">Nome do canal</p>
    <div class="modal-campo"><span>#</span><input type="text" placeholder="novo-canal" maxlength="32" autocomplete="off"></div>`
    : `
    <p class="modal-rotulo">Nome da categoria</p>
    <div class="modal-campo"><input type="text" placeholder="Nova Categoria" maxlength="32" autocomplete="off"></div>`;
  modal.querySelector('[data-criar]').textContent = ehCanal ? 'Criar canal' : 'Criar categoria';
  modal.dataset.tipo = tipo;
  modal.querySelector('.modal-erro').textContent = '';
  // Categoria onde o canal será criado (vem do "+" da categoria)
  modal.dataset.categoria = categoriaInicial;
  // Não foca o campo: no celular isso abriria o teclado sem a pessoa pedir
  modal.hidden = false;
}

// Liga e desliga as chaves (privado) da janela
modal.addEventListener('click', (e) => {
  const chave = e.target.closest('.modal-switch');
  if (!chave) return;
  const ligado = chave.classList.toggle('ligado');
  chave.setAttribute('aria-checked', String(ligado));
});
function fecharModal() {
  modal.hidden = true;
}
modal.querySelector('.modal-fechar').addEventListener('click', fecharModal);
modal.querySelector('[data-fechar]').addEventListener('click', fecharModal);
// Cria o canal de texto ou a categoria com o nome digitado
function criarItem() {
  const ehCanal = modal.dataset.tipo === 'canal';
  const campo = modal.querySelector('.modal-corpo input[type="text"]');
  const erro = modal.querySelector('.modal-erro');
  erro.textContent = '';
  const nome = campo.value.trim();
  if (!nome) {
    erro.textContent = ehCanal ? 'Informe o nome do canal.' : 'Informe o nome da categoria.';
    campo.focus();
    return;
  }
  if (ehCanal) {
    const tipo = modal.querySelector('input[name="tipo"]:checked')?.value === 'voz' ? 'voz' : 'texto';
    // Nome de canal: minúsculas, espaços viram "-", sem símbolos.
    // Canal de voz usa só letras e números sem acento (vira chave no banco)
    const nomeCanal = tipo === 'voz'
      ? nome.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9_-]/g, '')
      : nome.toLowerCase().replace(/\s+/g, '-').replace(/[^\p{L}\p{N}_-]/gu, '');
    if (!nomeCanal) {
      erro.textContent = 'Use letras ou números no nome do canal.';
      return;
    }
    const alvo = modal.dataset.categoria;
    const categoria = alvo ? CATEGORIAS.find((c) => c.nome === alvo) : null;
    (categoria ? categoria.canais : CANAIS_SOLTOS).push({ id: gerarIdCanal(), nome: nomeCanal, tipo });
  } else {
    if (CATEGORIAS.some((c) => c.nome.toLowerCase() === nome.toLowerCase())) {
      erro.textContent = 'Já existe uma categoria com esse nome.';
      return;
    }
    CATEGORIAS.push({ nome, canais: [] });
  }
  fecharModal();
  renderizarCanais();
}
modal.querySelector('[data-criar]').addEventListener('click', criarItem);
modal.querySelector('.modal-corpo').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') criarItem();
});
document.addEventListener('pointerdown', (e) => {
  if (!menuServidor.hidden && !menuServidor.contains(e.target) && !cabecalhoServidor.contains(e.target)) fecharMenuServidor();
});

const svg = (corpo) => `<svg viewBox="0 0 24 24">${corpo}</svg>`;
const ICONE_VOZ = '<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19.5 5.5a9 9 0 0 1 0 13"/>';
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function formatarTempo(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const seg = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${seg}` : `${m}:${seg}`;
}

// Categorias criadas pela pessoa: cada uma tem seus canais de texto embaixo.
// Começa vazio; quando houver dados, entram aqui no mesmo formato.
const CATEGORIAS = [];   // [{ nome, canais: [{ nome }] }]
const categoriasRecolhidas = new Set();

const CANAIS_SOLTOS = [];   // canais sem categoria: [{ id, nome, tipo }]

// Cada canal tem um id único, para dois canais com o mesmo nome não se confundirem
const gerarIdCanal = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const todosCanais = () => [...CANAIS_SOLTOS, ...CATEGORIAS.flatMap((c) => c.canais)];

let canalTextoAtual = null;   // id do canal de texto aberto

function canalTextoHtml(c) {
  const ativo = c.id === canalTextoAtual ? ' ativo' : '';
  return `
    <button type="button" class="canal-texto${ativo}" data-canal="${esc(c.id)}">
      <span class="canal-hash">#</span>
      <span class="canal-nome">${esc(c.nome)}</span>
    </button>`;
}

// Canal de voz: clicar entra na call; mostra quem está dentro e o tempo da call
function canalVozHtml(c) {
  const n = c.id;   // chave da call no banco (voz/{id})
  const usuarios = presenca[n] || {};
  const entradas = Object.values(usuarios);
  const inicioCall = entradas.length
    ? Math.min(...entradas.map((u) => (typeof u.entradaEm === 'number' ? u.entradaEm : Date.now())))
    : null;
  const participantes = Object.entries(usuarios).map(([uid, u]) => `
    <div class="participante">
      <div class="avatar-voz${u.falando ? ' falando' : ''}">
        <img src="${esc(fotoDe(uid, u.foto))}" alt="" referrerpolicy="no-referrer">
      </div>
      <span class="nome-voz">${esc(u.nome)}</span>
    </div>`).join('');
  return `
    <div class="canal-bloco">
      <div class="canal${canalAtual === n ? ' ativo' : ''}" data-canal="${esc(n)}">
        <span class="icones">${svg(ICONE_VOZ)}</span>
        <span class="nome">${esc(c.nome)}</span>
        ${inicioCall ? `<span class="tempo" data-inicio="${inicioCall}">${formatarTempo(Date.now() - inicioCall)}</span>` : ''}
      </div>
      ${participantes ? `<div class="participantes">${participantes}</div>` : ''}
    </div>`;
}

function canalHtml(c) {
  return c.tipo === 'voz' ? canalVozHtml(c) : canalTextoHtml(c);
}

// Abre um canal de texto: marca o canal e muda o texto do campo para ele
function abrirCanalTexto(id) {
  canalTextoAtual = id;
  const canal = todosCanais().find((c) => c.id === id);
  messageInput.placeholder = `Conversar em #${canal ? canal.nome : ''}`;
  renderizarCanais();
  desenhar();
}

function htmlCategorias() {
  const soltos = CANAIS_SOLTOS.map(canalHtml).join('');
  const categorias = CATEGORIAS.map((cat) => {
    const recolhida = categoriasRecolhidas.has(cat.nome);
    return `
      <div class="categoria${recolhida ? ' recolhida' : ''}">
        <div class="categoria-linha">
          <button type="button" class="categoria-titulo" aria-expanded="${!recolhida}">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>
            <span>${esc(cat.nome)}</span>
          </button>
          <button type="button" class="categoria-mais" data-categoria="${esc(cat.nome)}" aria-label="Criar canal de texto nesta categoria">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>
          </button>
        </div>
        <div class="categoria-canais">${cat.canais.map(canalHtml).join('')}</div>
      </div>`;
  }).join('');
  return soltos + categorias;
}

// Abre um canal de texto ao clicar nele
listaCanais.addEventListener('click', (e) => {
  const canal = e.target.closest('.canal-texto');
  if (canal) abrirCanalTexto(canal.dataset.canal);
});

// O "+" da categoria abre a janela de criar canal já com essa categoria escolhida
listaCanais.addEventListener('click', (e) => {
  const mais = e.target.closest('.categoria-mais');
  if (mais) abrirModal('canal', mais.dataset.categoria);
});

// Abre e fecha uma categoria ao clicar no nome dela
listaCanais.addEventListener('click', (e) => {
  const titulo = e.target.closest('.categoria-titulo');
  if (!titulo) return;
  const categoria = titulo.closest('.categoria');
  const nome = titulo.querySelector('span').textContent;
  const recolhida = categoria.classList.toggle('recolhida');
  if (recolhida) categoriasRecolhidas.add(nome);
  else categoriasRecolhidas.delete(nome);
  titulo.setAttribute('aria-expanded', String(!recolhida));
});

function renderizarCanais() {
  listaCanais.innerHTML = htmlCategorias();
  atualizarPalco();
}

listaCanais.addEventListener('click', (e) => {
  // Toque do usuário: destrava a reprodução de áudio dos outros participantes
  audios.forEach((a) => a.play().catch(() => {}));
  const canal = e.target.closest('.canal');
  if (canal) { entrarOuSair(canal.dataset.canal); return; }
});

function iniciarVoz() {
  if (vozIniciada) return;
  vozIniciada = true;
  onValue(vozRef, (snap) => { presenca = snap.val() || {}; renderizarCanais(); });
  setInterval(() => {
    document.querySelectorAll('.tempo').forEach((el) => {
      el.textContent = formatarTempo(Date.now() - Number(el.dataset.inicio));
    });
  }, 1000);
  renderizarCanais();
}

function pedirMicrofone() {
  return navigator.mediaDevices.getUserMedia(MIC_OPCOES).catch(() => null);
}

function pararTracks(stream) {
  stream?.getTracks().forEach((t) => t.stop());
}

// Cada clique entra numa fila: uma troca só começa depois da anterior terminar
function entrarOuSair(n) {
  // Permite o aviso de voz no próprio clique (gesto do usuário)
  if ('Notification' in window && Notification.permission === 'default') {
    Notification.requestPermission().catch(() => {});
  }
  // Pede o microfone já no clique (gesto do usuário), quando ainda não há um
  const micPendente = canalAtual !== n && !streamLocal ? pedirMicrofone() : null;
  filaVoz = filaVoz.then(() => trocarCanal(n, micPendente)).catch(console.error);
  return filaVoz;
}

async function trocarCanal(n, micPendente) {
  // Mesmo canal: sai da call e desliga o microfone
  if (canalAtual === n) {
    await sairDoCanal();
    pararTracks(streamLocal);
    streamLocal = null;
    renderizarCanais();
    if (micPendente) pararTracks(await micPendente);
    return;
  }

  // Outro canal: sai do atual, mantendo o microfone, e entra no novo
  if (canalAtual) await sairDoCanal();

  if (!streamLocal) {
    const stream = await (micPendente || pedirMicrofone());
    if (!stream) {
      alert('Permita o uso do microfone para entrar na call.');
      return;
    }
    streamLocal = stream;
  } else if (micPendente) {
    pararTracks(await micPendente);
  }

  const uid = eu();
  if (!uid || !perfil) return;

  canalAtual = n;

  const minha = ref(banco, `voz/${n}/${uid}`);
  onDisconnect(minha).remove();

  // Escuta sinais antes de anunciar a presença
  inscricoes.push(onChildAdded(ref(banco, `sinais/${uid}`), (snap) => {
    const sinal = snap.val();
    remove(snap.ref).catch(() => {});
    if (sinal && sinal.canal === canalAtual) receberSinal(sinal);
  }));

  aplicarAudio();
  await set(minha, {
    nome: perfil.nome,
    entradaEm: serverTimestamp(),
    mudo: mutado,
    falando: false
  });
  iniciarMedidor(n, uid);

  const canalRef = ref(banco, `voz/${n}`);
  inscricoes.push(onChildAdded(canalRef, (snap) => {
    const outro = snap.key;
    if (outro === uid || pcs.has(outro)) return;
    // Quem tem o UID menor envia a oferta, evitando conexões duplicadas
    if (uid < outro) criarPC(outro, true);
  }));
  inscricoes.push(onChildRemoved(canalRef, (snap) => fecharPC(snap.key)));
  mostrarAvisoVoz(n);
  renderizarCanais();
}

// Sai do canal atual (presença, conexões e análise), mantendo o microfone
async function sairDoCanal() {
  // Ao sair da call, para a transmissão de tela
  if (telaLocal) { telaLocal.getTracks().forEach((t) => t.stop()); telaLocal = null; modoVideo = null; }
  const n = canalAtual;
  if (!n) return;
  const uid = eu();
  canalAtual = null;
  inscricoes.splice(0).forEach((cancelar) => cancelar());
  [...pcs.keys()].forEach(fecharPC);
  clearInterval(timerAnalise);
  timerAnalise = null;
  ctxAudio?.close().catch(() => {});
  ctxAudio = null;
  if (uid) {
    const minhaSaida = ref(banco, `voz/${n}/${uid}`);
    onDisconnect(minhaSaida).cancel();
    await remove(minhaSaida).catch(() => {});
  }
  fecharAvisoVoz();
  renderizarCanais();
}

// ===== Palco da call: quadros dos participantes e tela compartilhada =====
// Captura de tela só existe em navegadores de computador; no celular o botão compartilha a câmera
const TELA_SUPORTADA = !!navigator.mediaDevices?.getDisplayMedia;
let telaLocal = null;                // vídeo que eu estou transmitindo (tela ou câmera)
let modoVideo = null;                // 'tela' | 'camera'
const videosRemotos = new Map();     // uid -> stream de vídeo (tela de quem transmite)
const coresFotos = new Map();        // uid -> { src, cor }: cor média da foto, escurecida

const palco = document.createElement('div');
palco.className = 'palco';
palco.style.display = 'none';
palco.innerHTML = `
  <div class="palco-tela" style="display:none">
    <video autoplay playsinline muted></video>
    <span class="palco-etiqueta"></span>
  </div>
  <div class="palco-grade"></div>`;
chatArea.before(palco);
const palcoTela = palco.querySelector('.palco-tela');
const palcoVideo = palco.querySelector('video');
const palcoGrade = palco.querySelector('.palco-grade');

// Cor de fundo do quadro: média da foto da pessoa (ex.: foto na floresta = fundo verde)
function corDeFoto(uid, src) {
  const atual = coresFotos.get(uid);
  if (atual && atual.src === src) return atual.cor;
  const registro = { src, cor: '#2b2d31' };
  coresFotos.set(uid, registro);
  if (src) {
    const img = new Image();
    img.onload = () => {
      try {
        const tela = document.createElement('canvas');
        tela.width = tela.height = 16;
        const ctx = tela.getContext('2d');
        ctx.drawImage(img, 0, 0, 16, 16);
        const px = ctx.getImageData(0, 0, 16, 16).data;
        let r = 0, g = 0, b = 0, n = 0;
        for (let i = 0; i < px.length; i += 4) { r += px[i]; g += px[i + 1]; b += px[i + 2]; n++; }
        registro.cor = `rgb(${Math.round((r / n) * 0.5)}, ${Math.round((g / n) * 0.5)}, ${Math.round((b / n) * 0.5)})`;
        renderizarPalco();
      } catch { /* foto de outra origem não pode ser lida: fica a cor padrão */ }
    };
    img.src = src;
  }
  return registro.cor;
}

function renderizarPalco() {
  if (!canalAtual) return;
  const participantes = Object.entries(presenca[canalAtual] || {});
  const meu = eu();
  const [uidTela, dadosTela] = participantes.find(([, u]) => u.video) || [];
  palcoGrade.innerHTML = participantes.map(([uid, u]) => {
    const foto = fotoDe(uid, u.foto);
    return `
      <div class="quadro${u.falando ? ' falando' : ''}" style="background:${corDeFoto(uid, foto)}">
        <div class="quadro-avatar"><img src="${esc(foto)}" alt="" referrerpolicy="no-referrer"></div>
        <span class="quadro-nome">${esc(uid === meu ? 'Você' : u.nome)}</span>
        ${u.mudo ? `<span class="quadro-mudo"><svg viewBox="0 0 24 24">${ICONE_MIC}${CORTE}</svg></span>` : ''}
      </div>`;
  }).join('');
  if (uidTela) {
    const stream = uidTela === meu ? telaLocal : videosRemotos.get(uidTela);
    if (palcoVideo.srcObject !== (stream || null)) palcoVideo.srcObject = stream || null;
    palcoTela.style.display = '';
    const modo = uidTela === meu ? modoVideo : dadosTela.video;
    palcoTela.querySelector('.palco-etiqueta').textContent =
      `${uidTela === meu ? 'Você' : dadosTela.nome} está transmitindo ${modo === 'camera' ? 'a câmera' : 'a tela'}`;
    palco.classList.add('com-tela');
  } else {
    palcoVideo.srcObject = null;
    palcoTela.style.display = 'none';
    palco.classList.remove('com-tela');
  }
}

// Em call, o palco substitui as mensagens; fora dela, volta o chat
function atualizarPalco() {
  const emCall = !!canalAtual;
  palco.style.display = emCall ? 'flex' : 'none';
  chatArea.style.display = emCall ? 'none' : '';
  if (emCall) renderizarPalco();
}

// Pede nova negociação para quem já está conectado (ao começar ou parar de transmitir)
async function renegociar(outro) {
  const pc = pcs.get(outro);
  if (!pc) return;
  try {
    const oferta = await pc.createOffer();
    await pc.setLocalDescription(oferta);
    enviarSinal(outro, 'offer', pc.localDescription.toJSON());
  } catch (erro) {
    console.error(erro);
  }
}

async function alternarTela() {
  if (!canalAtual) { alert('Entre em uma call para compartilhar a tela ou a câmera.'); return; }
  if (telaLocal) { await pararTela(); return; }
  let stream, modo;
  try {
    if (TELA_SUPORTADA) {
      stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
      modo = 'tela';
    } else {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false });
      modo = 'camera';
    }
  } catch {
    return; // a pessoa cancelou ou não deu permissão
  }
  telaLocal = stream;
  modoVideo = modo;
  const faixa = stream.getVideoTracks()[0];
  faixa.onended = () => pararTela();   // parou pelo próprio navegador
  for (const [outro, pc] of pcs) {
    pc.addTrack(faixa, stream);
    await renegociar(outro);
  }
  update(ref(banco, `voz/${canalAtual}/${eu()}`), { video: modo }).catch(() => {});
  atualizarHud();
  renderizarPalco();
}

async function pararTela() {
  const stream = telaLocal;
  if (!stream) return;
  telaLocal = null;
  modoVideo = null;
  const faixas = stream.getTracks();
  faixas.forEach((t) => t.stop());
  for (const [outro, pc] of pcs) {
    const envios = pc.getSenders().filter((s) => faixas.includes(s.track));
    if (!envios.length) continue;
    envios.forEach((s) => pc.removeTrack(s));
    await renegociar(outro);
  }
  if (canalAtual) update(ref(banco, `voz/${canalAtual}/${eu()}`), { video: null }).catch(() => {});
  atualizarHud();
  renderizarPalco();
}

// ===== Painel do usuário na voz: microfone e som =====
const ICONE_MIC = '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>';
const ICONE_FONE = '<path d="M4 14v-2a8 8 0 0 1 16 0v2"/><rect x="3" y="14" width="4" height="6" rx="1.2"/><rect x="17" y="14" width="4" height="6" rx="1.2"/>';
const CORTE = '<path class="corte" d="M3 3l18 18"/>';

const hud = document.createElement('div');
hud.className = 'hud-voz';
hud.innerHTML = `
  <button type="button" class="hud-usuario" aria-label="Ver perfil">
    <img class="hud-foto" alt="" referrerpolicy="no-referrer">
    <span class="hud-nome"></span>
  </button>
  <div class="hud-botoes">
    <button type="button" class="hud-btn" data-acao="tela" aria-label="Compartilhar tela" aria-pressed="false">
      <svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4M12 12.5V8.5M9.8 10.7 12 8.5l2.2 2.2"/></svg>
    </button>
    <button type="button" class="hud-btn" data-acao="mudo" aria-label="Desligar microfone" aria-pressed="false">
      <svg viewBox="0 0 24 24">${ICONE_MIC}${CORTE}</svg>
    </button>
    <button type="button" class="hud-btn" data-acao="surdo" aria-label="Desligar som" aria-pressed="false">
      <svg viewBox="0 0 24 24">${ICONE_FONE}${CORTE}</svg>
    </button>
  </div>`;
sidePanel.append(hud);

// Cartão de perfil: abre ao clicar no próprio nome, no painel de baixo
const cartaoPerfil = document.createElement('div');
cartaoPerfil.className = 'cartao-perfil';
cartaoPerfil.hidden = true;
cartaoPerfil.innerHTML = `
  <div class="cp-banner"></div>
  <div class="cp-corpo">
    <div class="cp-avatar"><img alt="" referrerpolicy="no-referrer"></div>
    <div class="cp-recado">
      <span class="cp-mais"><svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg></span>
      <span>Acabei de ler...</span>
    </div>
    <div class="cp-info">
      <div class="cp-nome"></div>
      <div class="cp-usuario"></div>
    </div>
  </div>`;
// Fica fora dos painéis com rolagem e é posicionado perto de quem foi clicado
document.body.append(cartaoPerfil);
let cartaoUid = null, cartaoNome = '';

function preencherCartao(uid, nome) {
  cartaoUid = uid;
  cartaoNome = nome;
  cartaoPerfil.querySelector('.cp-avatar img').src = fotoDe(uid, null);
  cartaoPerfil.querySelector('.cp-nome').textContent = nome;
  cartaoPerfil.querySelector('.cp-usuario').textContent = `@${nome}`;
}

function fecharCartao() {
  cartaoPerfil.hidden = true;
  cartaoUid = null;
}

function abrirCartao(uid, nome, ancora) {
  if (!cartaoPerfil.hidden && cartaoUid === uid) { fecharCartao(); return; }
  preencherCartao(uid, nome);
  cartaoPerfil.hidden = false;
  const altura = cartaoPerfil.offsetHeight;
  const largura = cartaoPerfil.offsetWidth;
  const esquerda = Math.min(Math.max(8, ancora.left), window.innerWidth - largura - 8);
  let topo = ancora.bottom + 8;
  if (topo + altura > window.innerHeight - 8) topo = ancora.top - altura - 8;
  cartaoPerfil.style.left = `${esquerda}px`;
  cartaoPerfil.style.top = `${Math.max(8, topo)}px`;
}

hud.querySelector('.hud-usuario').addEventListener('click', (e) => {
  // Usa o painel inteiro como âncora: o cartão fica acima dele, com espaço, sem encostar na borda
  abrirCartao(eu(), perfil?.nome || '', hud.getBoundingClientRect());
});
document.addEventListener('pointerdown', (e) => {
  if (!cartaoPerfil.hidden && !cartaoPerfil.contains(e.target)) fecharCartao();
});
hud.querySelector('[data-acao="tela"]').addEventListener('click', alternarTela);
hud.querySelector('[data-acao="mudo"]').addEventListener('click', () => { mutado = !mutado; aplicarAudio(); atualizarHud(); sincronizarMudo(); });
hud.querySelector('[data-acao="surdo"]').addEventListener('click', () => { surdo = !surdo; aplicarAudio(); atualizarHud(); });

// Aplica o estado ao microfone e ao som dos outros participantes
function aplicarAudio() {
  streamLocal?.getAudioTracks().forEach((t) => { t.enabled = !mutado && !surdo; });
  audios.forEach((a) => { a.muted = surdo; });
}
// Avisa os outros participantes que o microfone foi desligado
function sincronizarMudo() {
  const uid = eu();
  if (!canalAtual || !uid) return;
  set(ref(banco, `voz/${canalAtual}/${uid}/mudo`), mutado).catch(console.error);
}
function atualizarHud() {
  const uid = eu();
  const foto = fotoDe(uid, null);
  const nome = perfil?.nome || '';
  hud.querySelector('.hud-foto').src = foto;
  hud.querySelector('.hud-nome').textContent = nome;
  for (const [acao, ligado] of [['tela', !!telaLocal], ['mudo', mutado], ['surdo', surdo]]) {
    const botao = hud.querySelector(`[data-acao="${acao}"]`);
    botao.classList.toggle('ativo', ligado);
    botao.setAttribute('aria-pressed', String(ligado));
  }
  const botaoTela = hud.querySelector('[data-acao="tela"]');
  botaoTela.title = TELA_SUPORTADA ? 'Compartilhar tela' : 'Compartilhar câmera';
}

// ===== Aviso de voz (notificação do próprio app) =====
// Obs.: o aviso "Um site está usando seu microfone" é do Chrome e não pode ser alterado.
const AVISO_VOZ = 'voz-conectada';
let registroSW = null;

function registrarSW() {
  if (!('serviceWorker' in navigator)) return;
  navigator.serviceWorker.register('/sw.js')
    .then((r) => { registroSW = r; })
    .catch(console.error);
}

async function mostrarAvisoVoz(n) {
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  const reg = registroSW || await navigator.serviceWorker?.ready.catch(() => null);
  if (!reg) return;
  reg.showNotification(`${n} · BATE PAPO`, {
    body: 'Voz conectada',
    tag: AVISO_VOZ,
    icon: fotoDe(auth.currentUser?.uid, null),
    silent: true,
    renotify: false
  }).catch(console.error);
}

async function fecharAvisoVoz() {
  const reg = registroSW || await navigator.serviceWorker?.ready.catch(() => null);
  if (!reg) return;
  (await reg.getNotifications({ tag: AVISO_VOZ })).forEach((aviso) => aviso.close());
}


// Detecta quando a pessoa fala e atualiza a borda do avatar
function iniciarMedidor(n, uid) {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  ctxAudio = new Ctx();
  ctxAudio.resume().catch(() => {});
  const analisador = ctxAudio.createAnalyser();
  analisador.fftSize = 512;
  ctxAudio.createMediaStreamSource(streamLocal).connect(analisador);
  const buffer = new Uint8Array(analisador.fftSize);
  let ultimoSom = 0, estado = false;
  timerAnalise = setInterval(() => {
    analisador.getByteTimeDomainData(buffer);
    let soma = 0;
    for (const v of buffer) { const x = (v - 128) / 128; soma += x * x; }
    const volume = Math.sqrt(soma / buffer.length);
    if (volume > 0.035) ultimoSom = Date.now();
    const falando = Date.now() - ultimoSom < 400;
    // Só envia o sinal verde enquanto a pessoa está de fato na call
    if (canalAtual !== n) return;
    if (falando !== estado) {
      estado = falando;
      update(ref(banco, `voz/${n}/${uid}`), { falando }).catch(() => {});
    }
  }, 120);
}

function criarPC(outro, iniciador) {
  if (!streamLocal) return null;
  const pc = new RTCPeerConnection(RTC_CONFIG);
  pcs.set(outro, pc);
  filaIce.set(outro, []);
  streamLocal.getTracks().forEach((t) => pc.addTrack(t, streamLocal));
  // Quem entra depois recebe a tela que já está sendo transmitida
  if (telaLocal) telaLocal.getTracks().forEach((t) => pc.addTrack(t, telaLocal));
  pc.onicecandidate = (e) => { if (e.candidate) enviarSinal(outro, 'ice', e.candidate.toJSON()); };
  pc.ontrack = (e) => {
    // Vídeo é a tela de quem transmite; áudio segue para o som da call
    if (e.track.kind === 'video') {
      videosRemotos.set(outro, new MediaStream([e.track]));
      renderizarPalco();
      return;
    }
    tocarAudio(outro, e.streams[0] || new MediaStream([e.track]));
  };
  pc.onconnectionstatechange = () => {
    if (pc.connectionState === 'failed' || pc.connectionState === 'closed') fecharPC(outro);
  };
  if (iniciador) {
    pc.createOffer()
      .then((oferta) => pc.setLocalDescription(oferta))
      .then(() => enviarSinal(outro, 'offer', pc.localDescription.toJSON()))
      .catch(console.error);
  }
  return pc;
}

function enviarSinal(para, tipo, dados) {
  if (!canalAtual) return;
  set(push(ref(banco, `sinais/${para}`)), {
    de: eu(),
    canal: canalAtual,
    tipo,
    dados
  }).catch(() => {});
}

async function drenarIce(outro) {
  const pc = pcs.get(outro);
  const fila = filaIce.get(outro) || [];
  while (pc && fila.length) {
    await pc.addIceCandidate(fila.shift()).catch(() => {});
  }
}

async function receberSinal({ de, tipo, dados }) {
  try {
    if (tipo === 'offer') {
      const pc = pcs.get(de) || criarPC(de, false);
      if (!pc) return;
      await pc.setRemoteDescription(dados);
      await drenarIce(de);
      await pc.setLocalDescription(await pc.createAnswer());
      enviarSinal(de, 'answer', pc.localDescription.toJSON());
    } else if (tipo === 'answer') {
      const pc = pcs.get(de);
      if (pc) {
        await pc.setRemoteDescription(dados);
        await drenarIce(de);
      }
    } else if (tipo === 'ice') {
      const pc = pcs.get(de);
      if (!pc) return;
      if (pc.remoteDescription) await pc.addIceCandidate(dados).catch(() => {});
      else filaIce.get(de)?.push(dados);
    }
  } catch (erro) {
    console.error(erro);
  }
}

function tocarAudio(outro, stream) {
  let audio = audios.get(outro);
  if (!audio) {
    audio = new Audio();
    audio.muted = surdo;
    audio.autoplay = true;
    audio.playsInline = true;
    audiosBox.append(audio);
    audios.set(outro, audio);
  }
  audio.srcObject = stream;
  audio.play().catch(() => {});
}

function fecharPC(outro) {
  pcs.get(outro)?.close();
  videosRemotos.delete(outro);
  pcs.delete(outro);
  filaIce.delete(outro);
  const audio = audios.get(outro);
  if (audio) {
    audio.srcObject = null;
    audio.remove();
    audios.delete(outro);
  }
}

/* ================= DIGITANDO ================= */
const hudDigitando = document.createElement('div');
hudDigitando.className = 'digitando';
hudDigitando.innerHTML = '<span class="pontos"><i></i><i></i><i></i></span><span class="texto"></span>';
messageInput.closest('.input-wrapper').before(hudDigitando);

let digitandoLista = {};
let meuTimer = null, ultimoAviso = 0;

function avisarDigitando(ativo) {
  const user = auth.currentUser;
  if (!user || !perfil) return;
  const alvo = ref(banco, `digitando/${user.uid}`);
  if (ativo) {
    onDisconnect(alvo).remove();
    set(alvo, { nome: perfil.nome, criadoEm: Date.now() }).catch(() => {});
  } else {
    remove(alvo).catch(() => {});
  }
}

function atualizarDigitando() {
  const meu = auth.currentUser?.uid;
  const agora = Date.now();
  const nomes = Object.entries(digitandoLista)
    .filter(([uid, v]) => uid !== meu && v && agora - v.criadoEm < 6000)
    .map(([, v]) => v.nome);
  const texto = hudDigitando.querySelector('.texto');
  if (!nomes.length) {
    hudDigitando.classList.remove('ativo');
    texto.replaceChildren();
    return;
  }
  const destaque = (nome) => { const b = document.createElement('strong'); b.textContent = nome; return b; };
  let partes;
  if (nomes.length === 1) partes = [destaque(nomes[0]), ' está miando…'];
  else if (nomes.length === 2) partes = [destaque(nomes[0]), ' e ', destaque(nomes[1]), ' estão miando…'];
  else partes = ['Várias pessoas estão miando…'];
  texto.replaceChildren(...partes);
  hudDigitando.classList.add('ativo');
}

onValue(digitandoRef, (snap) => { digitandoLista = snap.val() || {}; atualizarDigitando(); });
setInterval(atualizarDigitando, 2000);

// Ao tocar no campo, já aparece "está miando..." para os outros
let manterDigitando = null;
function iniciarDigitando() {
  avisarDigitando(true);
  clearInterval(manterDigitando);
  manterDigitando = setInterval(() => avisarDigitando(true), 2000);
}
function pararDigitando() {
  clearInterval(manterDigitando);
  manterDigitando = null;
  clearTimeout(meuTimer);
  avisarDigitando(false);
}
messageInput.addEventListener('focus', iniciarDigitando);
messageInput.addEventListener('blur', pararDigitando);
messageInput.addEventListener('input', () => {
  if (!manterDigitando && document.activeElement === messageInput) iniciarDigitando();
});
chatForm.addEventListener('submit', pararDigitando);

function criarMensagem({ uid, nome, foto, texto, imagem, criadoEm, editadoEm, resposta }, anterior) {
  // Mensagem respondendo outra nunca fica agrupada: mostra sempre o cabeçalho e a citação
  const agrupada = !resposta && anterior && anterior.uid === uid && anterior.nome === nome
    && Math.floor(criadoEm / 60000) === Math.floor(anterior.criadoEm / 60000);

  const msg = document.createElement('div');
  msg.className = agrupada ? 'msg' : 'msg inicio';
  if (resposta) msg.classList.add('com-resposta');
  const lado = document.createElement('div');
  lado.className = 'lado';
  const conteudo = document.createElement('div');
  conteudo.className = 'conteudo';

  if (!agrupada) {
    const avatar = document.createElement('img');
    avatar.className = 'avatar';
    avatar.alt = '';
    avatar.referrerPolicy = 'no-referrer';
    avatar.src = fotoDe(uid, foto);
    avatar.dataset.fotoUid = uid;

    const data = new Date(criadoEm);
    const hora = document.createElement('time');
    const horario = data.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    hora.textContent = data.toDateString() === new Date().toDateString()
      ? horario
      : `${data.toLocaleDateString('pt-BR')} ${horario}`;

    const autor = document.createElement('span');
    autor.className = 'autor';
    autor.style.color = '#ffffff';
    autor.append(nome, hora);
    lado.append(avatar);
    conteudo.append(autor);
    // Clicar no avatar ou no nome abre o cartão dessa pessoa
    [avatar, autor].forEach((el) => el.addEventListener('click', () => {
      if (selecionadas.size || Date.now() - arrastouEm < 400) return;
      abrirCartao(uid, nome, el.getBoundingClientRect());
    }));
  }

  if (texto) anexarTexto(conteudo, texto, () => !segurou && !selecionadas.size);
  if (imagem) {
    const fotoEl = document.createElement('img');
    fotoEl.className = 'foto-msg';
    fotoEl.alt = 'Foto';
    fotoEl.loading = 'lazy';
    fotoEl.src = imagem;
    conteudo.append(fotoEl);
  }
  if (editadoEm) {
    const marca = document.createElement('span');
    marca.className = 'editado';
    marca.textContent = '(editado)';
    conteudo.append(marca);
  }
  if (resposta) {
    // Citação da mensagem respondida, com conector, avatar, nome e trecho
    const linha = document.createElement('div');
    linha.className = 'resposta';
    linha.innerHTML = '<svg class="resposta-seta" viewBox="0 0 34 22" aria-hidden="true"><path d="M4 26V17a6 6 0 0 1 6-6h24"/></svg>';
    const mini = document.createElement('img');
    mini.className = 'resposta-foto';
    mini.alt = '';
    mini.referrerPolicy = 'no-referrer';
    mini.src = fotoDe(resposta.uid);
    mini.dataset.fotoUid = resposta.uid;
    const nomeResp = document.createElement('span');
    nomeResp.className = 'resposta-nome';
    nomeResp.textContent = resposta.nome;
    const trecho = document.createElement('span');
    trecho.className = 'resposta-texto';
    trecho.textContent = resposta.texto;
    linha.append(mini, nomeResp, trecho);
    linha.addEventListener('click', () => {
      const alvo = chatArea.querySelector(`.msg[data-id="${CSS.escape(resposta.id)}"]`);
      if (!alvo) return;
      alvo.scrollIntoView({ block: 'center', behavior: 'smooth' });
      alvo.classList.add('destacado');
      setTimeout(() => alvo.classList.remove('destacado'), 1200);
    });
    msg.append(linha);
  }
  msg.append(lado, conteudo);
  if (texto && uid === auth.currentUser?.uid) {
    const lapis = document.createElement('span');
    lapis.className = 'msg-lapis';
    lapis.setAttribute('aria-hidden', 'true');
    lapis.innerHTML = '<svg viewBox="0 0 24 24"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/><path d="m15 5 4 4"/></svg>';
    msg.append(lapis);
  }
  return msg;
}

function ajustarCampo() {
  messageInput.style.height = '36px';
  messageInput.style.height = `${Math.min(messageInput.scrollHeight, 120)}px`;
}
messageInput.addEventListener('input', ajustarCampo);
messageInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
    e.preventDefault();
    chatForm.requestSubmit();
  }
});

chatForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const texto = messageInput.value.trim();
  const user = auth.currentUser;
  if (!texto || !user || !perfil) return;
  if (editandoId) { await salvarEdicao(texto, user); return; }
  // Limpa já, para permitir envios seguidos sem esperar o servidor
  const salvo = respondendo;
  const respostaA = salvo?.id || null;
  respondendo = null;
  atualizarBarra();
  messageInput.value = '';
  ajustarCampo();
  messageInput.focus();
  try {
    const corpo = { texto };
    if (respostaA) corpo.respostaA = respostaA;
    if (canalTextoAtual) corpo.canal = canalTextoAtual;
    await enviarMensagem(user, corpo);
  } catch (erro) {
    console.error(erro);
    // Se a pessoa já digitou outra coisa, o texto que falhou volta antes dela, sem apagar nada
    messageInput.value = messageInput.value ? `${texto} ${messageInput.value}` : texto;
    if (salvo && !respondendo) { respondendo = salvo; atualizarBarra(); }
    ajustarCampo();
    alert(erro.message || 'Mensagem não enviada. Tente novamente.');
  }
});
  
