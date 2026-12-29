import { initializeApp } from "https://www.gstatic.com/firebasejs/12.4.0/firebase-app.js";
import { getAuth, signInWithCustomToken, signOut }
  from "https://www.gstatic.com/firebasejs/12.4.0/firebase-auth.js";
import { getDatabase, ref, push, set, query, limitToLast, onValue, serverTimestamp, update, onDisconnect, remove, onChildAdded, onChildRemoved }
  from "https://www.gstatic.com/firebasejs/12.4.0/firebase-database.js";

import { trocarCodigo, enviarMensagem, apagarMensagens } from './api.js';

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
const loginScreen = $('loginScreen'), chatScreen = $('chatScreen'), discordBtn = $('discordBtn');
const chatForm = $('chatForm'), messageInput = $('messageInput'), chatArea = $('chatArea');
const sidePanel = $('sidePanel'), chatOverlay = $('chatOverlay');
let pararDeOuvir = null;

document.addEventListener('gesturestart', (e) => e.preventDefault());

const CLIENT_ID = '1583345012333346858';
const REDIRECT = location.origin + location.pathname.replace(/index\.html$/, '');
let perfil = null;

discordBtn.addEventListener('click', () => {
  if (!location.protocol.startsWith('http')) {
    alert('Abra o chat pelo endereço do site, não pelo arquivo baixado.');
    return;
  }
  const state = crypto.randomUUID();
  localStorage.setItem('state', state);
  location.href = 'https://discord.com/oauth2/authorize?' + new URLSearchParams({
    client_id: CLIENT_ID, response_type: 'code', redirect_uri: REDIRECT, scope: 'identify', state
  });
});

function abrirChat() {
  loginScreen.classList.remove('active');
  chatScreen.classList.add('active');
  pararDeOuvir?.();
  pararDeOuvir = onValue(query(mensagens, limitToLast(50)), (snap) => {
    recebidas = [];
    snap.forEach((item) => { recebidas.push({ id: item.key, ...item.val() }); });
    desenhar();
  }, (erro) => alert('Erro no chat: ' + erro.message));
  iniciarVoz();
}

async function iniciar() {
  const volta = new URLSearchParams(location.search);
  const code = volta.get('code');
  if (location.search) history.replaceState(null, '', location.pathname);
  await auth.authStateReady();

  if (code && volta.get('state') === localStorage.getItem('state')) {
    localStorage.removeItem('state');
    const { token } = await trocarCodigo(code);
    await signInWithCustomToken(auth, token);
  }

  if (!auth.currentUser) return;
  const { claims } = await auth.currentUser.getIdTokenResult();
  if (!claims.nome) { await signOut(auth); return; } // sessão anônima antiga
  perfil = { nome: claims.nome, foto: claims.foto };
  abrirChat();
}

iniciar().catch((erro) => alert('Erro no login: ' + erro.message));

function ajustarTela() {
  const vv = window.visualViewport;
  if (!vv) return;
  chatScreen.style.height = `${vv.height}px`;
  chatScreen.style.top = `${vv.offsetTop}px`;
  chatArea.scrollTop = chatArea.scrollHeight;
}
window.visualViewport?.addEventListener('resize', ajustarTela);
window.visualViewport?.addEventListener('scroll', ajustarTela);

chatForm.querySelector('.send-btn').addEventListener('pointerdown', (e) => e.preventDefault());

const selecionadas = new Set();
let timer = null, inicio = null, segurou = false, tipoPonteiro = '';
let recebidas = [];
let ocultas = new Set();
try { ocultas = new Set(JSON.parse(localStorage.getItem('ocultas')) || []); } catch {}

function desenhar() {
  let anterior = null;
  const itens = recebidas.filter((m) => !ocultas.has(m.id)).map((dados) => {
    const el = criarMensagem(dados, anterior);
    el.dataset.id = dados.id;
    if (dados.uid === auth.currentUser.uid) el.dataset.minha = '1';
    anterior = dados;
    return el;
  });
  const posicao = chatArea.scrollTop;
  chatArea.replaceChildren(...itens);
  chatArea.scrollTop = selecionadas.size ? posicao : chatArea.scrollHeight;
  const existentes = new Set(itens.map((el) => el.dataset.id));
  selecionadas.forEach((id) => { if (!existentes.has(id)) selecionadas.delete(id); });
  mostrarSelecao();
}

function mostrarSelecao() {
  chatArea.querySelectorAll('.msg').forEach((el) => el.classList.toggle('sel', selecionadas.has(el.dataset.id)));
  $('topBar').classList.toggle('selecionando', selecionadas.size > 0);
  $('contador').textContent = selecionadas.size || '';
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
  if (segurou) { segurou = false; return; }
  const msg = e.target.closest('.msg');
  if (msg && selecionadas.size) alternar(msg.dataset.id);
});

$('btnVoltar').addEventListener('click', () => { selecionadas.clear(); mostrarSelecao(); });
$('btnApagar').addEventListener('click', async () => {
  const marcadas = [...chatArea.querySelectorAll('.msg.sel')];
  if (!marcadas.length) return;
  const minhas = marcadas.filter((el) => el.dataset.minha).map((el) => el.dataset.id);
  const outras = marcadas.filter((el) => !el.dataset.minha).map((el) => el.dataset.id);
  try {
    if (minhas.length) await apagarMensagens(auth.currentUser, minhas);
    outras.forEach((id) => ocultas.add(id));
    try { localStorage.setItem('ocultas', JSON.stringify([...ocultas])); } catch {}
    selecionadas.clear();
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

/* ================= BOTÃO + E MÍDIA ================= */
const ICONE = (corpo) => `<svg viewBox="0 0 24 24">${corpo}</svg>`;
const campo = messageInput.parentElement;
const btnMais = document.createElement('button');
btnMais.type = 'button';
btnMais.className = 'mais-btn';
btnMais.setAttribute('aria-label', 'Mais opções');
btnMais.textContent = '+';
campo.insertBefore(btnMais, messageInput);

const painelMidia = document.createElement('div');
painelMidia.className = 'midia';
painelMidia.innerHTML = `
  <div class="midia-interno">
    <div class="puxador"></div>
    <div class="grade-midia" id="gradeMidia"></div>
  </div>`;
campo.parentElement.appendChild(painelMidia);

const entradaFoto = document.createElement('input');
entradaFoto.type = 'file';
entradaFoto.accept = 'image/*';
entradaFoto.multiple = true;
entradaFoto.className = 'entrada-oculta';
const entradaArquivo = document.createElement('input');
entradaArquivo.type = 'file';
entradaArquivo.multiple = true;
entradaArquivo.className = 'entrada-oculta';
painelMidia.append(entradaFoto, entradaArquivo);

const gradeMidia = $('gradeMidia');
const escolhidas = new Set();
function montarGrade(arquivos = []) {
  escolhidas.clear();
  gradeMidia.replaceChildren();
  const camera = document.createElement('button');
  camera.type = 'button';
  camera.className = 'celula';
  camera.innerHTML = ICONE('<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>');
  camera.addEventListener('click', () => { entradaFoto.setAttribute('capture', 'environment'); entradaFoto.click(); entradaFoto.removeAttribute('capture'); });
  gradeMidia.append(camera);
  arquivos.forEach((arq) => {
    if (!arq.type.startsWith('image/')) return;
    const celula = document.createElement('button');
    celula.type = 'button';
    celula.className = 'celula';
    const img = document.createElement('img');
    img.src = URL.createObjectURL(arq);
    img.alt = '';
    const marca = document.createElement('span');
    marca.className = 'marca';
    marca.innerHTML = ICONE('<path d="M5 12.5l4.5 4.5L19 7.5"/>');
    celula.append(img, marca);
    celula.addEventListener('click', () => {
      celula.classList.toggle('selecionada');
      if (celula.classList.contains('selecionada')) escolhidas.add(arq);
      else escolhidas.delete(arq);
    });
    gradeMidia.append(celula);
  });
  for (let i = gradeMidia.children.length; i < 8; i++) {
    const vazia = document.createElement('div');
    vazia.className = 'celula';
    vazia.style.cursor = 'default';
    gradeMidia.append(vazia);
  }
}
montarGrade();

function alternarMidia(estado = !painelMidia.classList.contains('aberto')) {
  painelMidia.classList.toggle('aberto', estado);
  btnMais.classList.toggle('aberto', estado);
}
btnMais.addEventListener('click', () => {
  const abrir = !painelMidia.classList.contains('aberto');
  alternarMidia(abrir);
  if (abrir) entradaFoto.click();
});
messageInput.addEventListener('focus', () => alternarMidia(false));
entradaFoto.addEventListener('change', () => montarGrade([...entradaFoto.files]));
chatForm.addEventListener('submit', () => alternarMidia(false));

function comprimir(arquivo) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(arquivo);
    const img = new Image();
    img.onload = () => {
      const escala = Math.min(1, 900 / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * escala);
      c.height = Math.round(img.height * escala);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      let qualidade = 0.75;
      let dados = c.toDataURL('image/jpeg', qualidade);
      while (dados.length > 450000 && qualidade > 0.4) {
        qualidade -= 0.1;
        dados = c.toDataURL('image/jpeg', qualidade);
      }
      URL.revokeObjectURL(url);
      dados.length > 450000 ? reject(new Error('A foto é muito grande.')) : resolve(dados);
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Não foi possível abrir a foto.')); };
    img.src = url;
  });
}

chatForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!escolhidas.size || !auth.currentUser || !perfil) return;
  const lista = [...escolhidas];
  escolhidas.clear();
  gradeMidia.querySelectorAll('.selecionada').forEach((el) => el.classList.remove('selecionada'));
  alternarMidia(false);
  for (const arquivo of lista) {
    try {
      const imagem = await comprimir(arquivo);
      await enviarMensagem(auth.currentUser, { imagem });
    } catch (erro) {
      alert('Não foi possível enviar a foto: ' + erro.message);
    }
  }
});

function corDoNome(uid) {
  let soma = 0;
  for (const ch of uid) soma = (soma * 31 + ch.charCodeAt(0)) % 360;
  return `hsl(${soma}, 75%, 72%)`;
}

/* ================= CANAIS DE VOZ (deitado) ================= */
const CANAIS_VOZ = [1, 2, 3];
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
let mudo = false, vozIniciada = false;
let inscricoes = [];          // listeners ativos apenas no canal atual
let filaVoz = Promise.resolve();
const pcs = new Map();
const filaIce = new Map();
const audios = new Map();
const eu = () => auth.currentUser?.uid;

const audiosBox = document.createElement('div');
audiosBox.style.display = 'none';
document.body.append(audiosBox);

const listaCanais = document.createElement('div');
listaCanais.className = 'lista-canais';
sidePanel.append(listaCanais);

const svg = (corpo) => `<svg viewBox="0 0 24 24">${corpo}</svg>`;
const ICONE_VOZ = '<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19.5 5.5a9 9 0 0 1 0 13"/>';
const ICONE_MIC = '<path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3z"/><path d="M19 11a7 7 0 0 1-14 0M12 18v3"/>';
const ICONE_MIC_MUDO = ICONE_MIC + '<path d="M3 3l18 18"/>';
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function formatarTempo(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const seg = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${seg}` : `${m}:${seg}`;
}

function renderizarCanais() {
  listaCanais.innerHTML = CANAIS_VOZ.map((n) => {
    const usuarios = presenca[n] || {};
    const entradas = Object.values(usuarios);
    const inicioCall = entradas.length
      ? Math.min(...entradas.map((u) => (typeof u.entradaEm === 'number' ? u.entradaEm : Date.now())))
      : null;
    const participantes = Object.entries(usuarios).map(([uid, u]) => `
      <div class="participante">
        <div class="avatar-voz${u.falando ? ' falando' : ''}${uid === eu() ? ' eu' : ''}">
          <img src="${esc(u.foto)}" alt="" referrerpolicy="no-referrer">
          <span class="mic${u.mudo ? ' mudo' : ''}">${svg(u.mudo ? ICONE_MIC_MUDO : ICONE_MIC)}</span>
        </div>
        <span class="nome-voz">${esc(u.nome)}</span>
      </div>`).join('');
    return `
      <div class="canal-bloco">
        <div class="canal${canalAtual === n ? ' ativo' : ''}" data-canal="${n}">
          <span class="icones">${svg(ICONE_VOZ)}</span>
          <span class="nome">${n} · BATE PAPO</span>
          ${inicioCall ? `<span class="tempo" data-inicio="${inicioCall}">${formatarTempo(Date.now() - inicioCall)}</span>` : ''}
        </div>
        ${participantes ? `<div class="participantes">${participantes}</div>` : ''}
      </div>`;
  }).join('');
}

listaCanais.addEventListener('click', (e) => {
  // Toque do usuário: destrava a reprodução de áudio dos outros participantes
  audios.forEach((a) => a.play().catch(() => {}));
  const canal = e.target.closest('.canal');
  if (canal) { entrarOuSair(Number(canal.dataset.canal)); return; }
  if (e.target.closest('.avatar-voz.eu')) alternarMudo();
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
    mudo = false;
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
  streamLocal.getAudioTracks().forEach((t) => { t.enabled = !mudo; });

  const minha = ref(banco, `voz/${n}/${uid}`);
  onDisconnect(minha).remove();

  // Escuta sinais antes de anunciar a presença
  inscricoes.push(onChildAdded(ref(banco, `sinais/${uid}`), (snap) => {
    const sinal = snap.val();
    remove(snap.ref).catch(() => {});
    if (sinal && sinal.canal === canalAtual) receberSinal(sinal);
  }));

  await set(minha, {
    nome: perfil.nome,
    foto: perfil.foto,
    entradaEm: serverTimestamp(),
    mudo,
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
  renderizarCanais();
}

// Sai do canal atual (presença, conexões e análise), mantendo o microfone
async function sairDoCanal() {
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
  renderizarCanais();
}

function alternarMudo() {
  if (!canalAtual || !streamLocal) return;
  mudo = !mudo;
  streamLocal.getAudioTracks().forEach((t) => { t.enabled = !mudo; });
  update(ref(banco, `voz/${canalAtual}/${eu()}`), { mudo, falando: false }).catch(() => {});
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
    if (!mudo && volume > 0.035) ultimoSom = Date.now();
    const falando = !mudo && Date.now() - ultimoSom < 400;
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
  pc.onicecandidate = (e) => { if (e.candidate) enviarSinal(outro, 'ice', e.candidate.toJSON()); };
  pc.ontrack = (e) => tocarAudio(outro, e.streams[0] || new MediaStream([e.track]));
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

function criarMensagem({ uid, nome, foto, texto, imagem, criadoEm }, anterior) {
  const agrupada = anterior && anterior.uid === uid && anterior.nome === nome
    && Math.floor(criadoEm / 60000) === Math.floor(anterior.criadoEm / 60000);

  const msg = document.createElement('div');
  msg.className = agrupada ? 'msg' : 'msg inicio';
  const lado = document.createElement('div');
  lado.className = 'lado';
  const conteudo = document.createElement('div');
  conteudo.className = 'conteudo';

  if (!agrupada) {
    const avatar = document.createElement('img');
    avatar.className = 'avatar';
    avatar.alt = '';
    avatar.referrerPolicy = 'no-referrer';
    avatar.src = foto;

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
  }

  if (texto) conteudo.append(texto);
  if (imagem) {
    const fotoEl = document.createElement('img');
    fotoEl.className = 'foto-msg';
    fotoEl.alt = 'Foto';
    fotoEl.loading = 'lazy';
    fotoEl.src = imagem;
    conteudo.append(fotoEl);
  }
  msg.append(lado, conteudo);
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
  messageInput.value = '';
  ajustarCampo();
  messageInput.focus();
  try {
    await enviarMensagem(user, { texto });
  } catch (erro) {
    console.error(erro);
    messageInput.value = texto;
    alert('Mensagem não enviada. Tente novamente.');
  }
});
  

/* ================= CABEÇALHO E PARTICIPANTES (celular deitado) ================= */
const tituloChat = document.createElement('div');
tituloChat.className = 'titulo-chat';
tituloChat.innerHTML = '<span>#</span>chat-admin';

const painelMembros = document.createElement('aside');
painelMembros.className = 'painel-membros';
sidePanel.append(tituloChat, painelMembros);

// Lista quem aparece nas mensagens carregadas
function atualizarMembros() {
  const membros = new Map();
  chatArea.querySelectorAll('.msg').forEach((msg) => {
    const nome = msg.querySelector('.autor')?.firstChild?.textContent;
    const foto = msg.querySelector('img.avatar')?.src;
    if (nome && foto) membros.set(nome, foto);
  });
  const titulo = document.createElement('h3');
  titulo.textContent = `Participantes — ${membros.size}`;
  painelMembros.replaceChildren(titulo, ...[...membros].map(([nome, foto]) => {
    const item = document.createElement('div');
    item.className = 'membro';
    const img = document.createElement('img');
    img.src = foto;
    img.alt = '';
    const texto = document.createElement('span');
    texto.textContent = nome;
    item.append(img, texto);
    return item;
  }));
}
new MutationObserver(atualizarMembros).observe(chatArea, { childList: true });
atualizarMembros();
