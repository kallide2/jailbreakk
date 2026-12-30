// Seletor de emojis: painel minimalista acima do campo de mensagem.
// Sem dependências. Insere o emoji na posição do cursor, respeitando o limite de caracteres.

const CATEGORIAS = [
  { nome: 'Carinhas', icone: '😀', itens: [
    ['😀', 'feliz sorriso'], ['😃', 'sorriso'], ['😄', 'risada'], ['😁', 'dentes'], ['😆', 'gargalhada'],
    ['😅', 'suor alívio'], ['🤣', 'rindo chorando'], ['😂', 'lágrimas alegria'], ['🙂', 'sorriso leve'], ['😉', 'piscadela'],
    ['😊', 'corado feliz'], ['😇', 'anjo'], ['😍', 'apaixonado'], ['🥰', 'carinho'], ['😘', 'beijo'],
    ['😋', 'delicioso'], ['😜', 'brincalhão'], ['🤪', 'maluco'], ['🤔', 'pensando'], ['🤨', 'desconfiado'],
    ['😐', 'neutro'], ['😶', 'mudo'], ['😏', 'malicioso'], ['😒', 'entediado'], ['🙄', 'revirar olhos'],
    ['😬', 'constrangido'], ['😌', 'aliviado'], ['😔', 'triste'], ['😢', 'chorando'], ['😭', 'soluçando'],
    ['😡', 'bravo'], ['🤬', 'xingando'], ['😱', 'medo'], ['😴', 'sono dormindo'], ['🥱', 'bocejo'],
    ['🤯', 'mente explodindo'], ['😎', 'óculos escuros'], ['🤩', 'deslumbrado'], ['🥳', 'festa'], ['😤', 'bufando'],
    ['🤗', 'abraço'], ['🤭', 'risinho'], ['🫡', 'saudação'], ['🫠', 'derretendo'], ['😷', 'máscara doente'],
  ]},
  { nome: 'Pessoas e gestos', icone: '👍', itens: [
    ['👍', 'joinha ok'], ['👎', 'negativo'], ['👏', 'palmas'], ['🙌', 'celebrar'], ['👐', 'mãos abertas'],
    ['🤝', 'aperto de mão'], ['🙏', 'por favor obrigado rezar'], ['💪', 'força forte'], ['✌️', 'paz vitória'], ['🤞', 'torcer dedos'],
    ['👌', 'ok perfeito'], ['🤌', 'italiano'], ['👋', 'oi tchau'], ['🫶', 'coração nas mãos'], ['👀', 'olhos'],
    ['🧠', 'cérebro'], ['💀', 'caveira'], ['👻', 'fantasma'], ['🤖', 'robô'], ['👑', 'coroa'],
    ['🙋', 'levantar a mão'], ['🤷', 'não sei'], ['🤦', 'palma no rosto'], ['💅', 'unhas'], ['🫵', 'você'],
  ]},
  { nome: 'Animais', icone: '🐶', itens: [
    ['🐶', 'cachorro'], ['🐱', 'gato'], ['🐭', 'rato'], ['🦊', 'raposa'], ['🐻', 'urso'],
    ['🐼', 'panda'], ['🐨', 'coala'], ['🐯', 'tigre'], ['🦁', 'leão'], ['🐮', 'vaca'],
    ['🐷', 'porco'], ['🐸', 'sapo'], ['🐵', 'macaco'], ['🐔', 'galinha'], ['🐧', 'pinguim'],
    ['🐦', 'pássaro'], ['🦄', 'unicórnio'], ['🐝', 'abelha'], ['🦋', 'borboleta'], ['🐢', 'tartaruga'],
    ['🐙', 'polvo'], ['🐬', 'golfinho'], ['🦈', 'tubarão'], ['🐍', 'cobra'],
  ]},
  { nome: 'Comida', icone: '🍕', itens: [
    ['🍎', 'maçã'], ['🍕', 'pizza'], ['🍔', 'hambúrguer'], ['🍟', 'batata frita'], ['🌭', 'cachorro-quente'],
    ['🌮', 'taco'], ['🍣', 'sushi'], ['🍜', 'macarrão'], ['🍩', 'donut'], ['🍪', 'biscoito'],
    ['🎂', 'bolo'], ['🍫', 'chocolate'], ['🍿', 'pipoca'], ['☕', 'café'], ['🍺', 'cerveja'],
    ['🥤', 'refrigerante'], ['🍓', 'morango'], ['🍉', 'melancia'], ['🍌', 'banana'], ['🥑', 'abacate'],
    ['🍗', 'frango'], ['🥚', 'ovo'], ['🧀', 'queijo'], ['🍦', 'sorvete'],
  ]},
  { nome: 'Atividades', icone: '⚽', itens: [
    ['⚽', 'futebol'], ['🏀', 'basquete'], ['🏈', 'futebol americano'], ['🎾', 'tênis'], ['🎮', 'videogame'],
    ['🎲', 'dado'], ['🎯', 'alvo'], ['🎸', 'guitarra'], ['🎤', 'microfone'], ['🎧', 'fones'],
    ['🎬', 'cinema'], ['🏆', 'troféu'], ['🥇', 'medalha'], ['🎉', 'festa confete'], ['🎈', 'balão'],
    ['🎁', 'presente'], ['🏊', 'natação'], ['🚴', 'bicicleta'], ['🎳', 'boliche'], ['🧩', 'quebra-cabeça'],
    ['🎨', 'arte'], ['🎹', 'piano'], ['🎭', 'teatro'], ['🏁', 'bandeira chegada'],
  ]},
  { nome: 'Objetos', icone: '💡', itens: [
    ['💻', 'notebook computador'], ['📱', 'celular'], ['⌨️', 'teclado'], ['🖥️', 'monitor'], ['📷', 'câmera'],
    ['💡', 'ideia lâmpada'], ['🔋', 'bateria'], ['🔑', 'chave'], ['🔒', 'cadeado fechado'], ['🔓', 'cadeado aberto'],
    ['📌', 'alfinete'], ['✏️', 'lápis'], ['📚', 'livros'], ['📎', 'clipe'], ['🛒', 'carrinho'],
    ['💰', 'dinheiro'], ['💎', 'diamante'], ['🔔', 'sino notificação'], ['📢', 'megafone'], ['⏰', 'despertador'],
    ['⌛', 'ampulheta'], ['🧲', 'ímã'], ['🔧', 'chave inglesa'], ['🛠️', 'ferramentas'],
  ]},
  { nome: 'Símbolos', icone: '❤️', itens: [
    ['❤️', 'coração vermelho'], ['🧡', 'coração laranja'], ['💛', 'coração amarelo'], ['💚', 'coração verde'], ['💙', 'coração azul'],
    ['💜', 'coração roxo'], ['🖤', 'coração preto'], ['💔', 'coração partido'], ['💯', 'cem'], ['✅', 'check certo'],
    ['❌', 'x errado'], ['⭐', 'estrela'], ['✨', 'brilho'], ['🔥', 'fogo'], ['💥', 'explosão'],
    ['⚡', 'raio'], ['💤', 'zzz'], ['❗', 'exclamação'], ['❓', 'interrogação'], ['➕', 'mais'],
    ['➖', 'menos'], ['🔴', 'vermelho'], ['🟢', 'verde'], ['🔵', 'azul'], ['⚠️', 'aviso'],
    ['🚫', 'proibido'], ['🎶', 'notas musicais'], ['💬', 'balão de fala'],
  ]},
];

const normalizar = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const RECENTES_CHAVE = 'emojis-recentes';
const MAX_RECENTES = 24;

function lerRecentes() {
  try { return JSON.parse(localStorage.getItem(RECENTES_CHAVE)) || []; } catch { return []; }
}
function gravarRecente(emoji) {
  try {
    const lista = [emoji, ...lerRecentes().filter((e) => e !== emoji)].slice(0, MAX_RECENTES);
    localStorage.setItem(RECENTES_CHAVE, JSON.stringify(lista));
  } catch {}
}

const ICONE_CATEGORIA = [
  // Carinhas, Pessoas e gestos, Animais, Comida, Atividades, Objetos, Símbolos
  '<circle cx="12" cy="12" r="9"/><path d="M8.5 14.5a4 4 0 0 0 7 0"/><path d="M9.5 9.5h.01M14.5 9.5h.01"/>',
  '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  '<circle cx="7" cy="11" r="1.8"/><circle cx="10" cy="6.5" r="1.8"/><circle cx="14" cy="6.5" r="1.8"/><circle cx="17" cy="11" r="1.8"/><path d="M8 17c0-2.5 1.8-4.5 4-4.5s4 2 4 4.5c0 1.4-1.1 2.4-2.5 2.4h-3C9.1 19.4 8 18.4 8 17z"/>',
  '<path d="M4 9h12v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z"/><path d="M16 11h1.5a2.5 2.5 0 0 1 0 5H16"/><path d="M7 3v2M10 3v2M13 3v2"/>',
  '<path d="M6 7h12a4 4 0 0 1 4 4v3a3 3 0 0 1-5.5 1.7L15.5 14h-7l-1 1.7A3 3 0 0 1 2 14v-3a4 4 0 0 1 4-4z"/><path d="M7 10v3M5.5 11.5h3"/><circle cx="16" cy="10.5" r=".6"/><circle cx="18" cy="12.5" r=".6"/>',
  '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>',
  '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
];
const ICONE = {
  relogio: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  busca: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
  seta: '<path d="M6 9l6 6 6-6"/>',
  ajustes: '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',
  mais: '<path d="M12 5v14M5 12h14"/>',
};
const svgIcone = (corpo, classe = '') => `<svg viewBox="0 0 24 24" class="${classe}" aria-hidden="true">${corpo}</svg>`;

function criarPainel() {
  const painel = document.createElement('div');
  painel.className = 'emoji-painel';
  painel.dataset.tab = 'emoji';
  painel.hidden = true;
  painel.innerHTML = `
    <div class="emoji-cabecalho">
      <div class="emoji-abas-topo" role="tablist">
        <button type="button" class="emoji-tab-topo" role="tab" data-tab="emoji" aria-selected="true">Emoji</button>
        <button type="button" class="emoji-tab-topo" role="tab" data-tab="figurinha" aria-selected="false">Figurinha</button>
      </div>
      <div class="emoji-acoes-topo" aria-hidden="true">
        ${svgIcone(ICONE.ajustes)}
        ${svgIcone(ICONE.mais)}
      </div>
    </div>
    <div class="emoji-busca-wrap">
      ${svgIcone(ICONE.busca, 'emoji-lupa')}
      <input type="search" class="emoji-busca" placeholder="Encontre o emoji perfeito" aria-label="Encontre o emoji perfeito" autocomplete="off">
    </div>
    <div class="emoji-corpo">
      <nav class="emoji-rail" aria-label="Categorias"></nav>
      <div class="emoji-conteudo">
        <div class="emoji-grade"></div>
      </div>
    </div>
`;
  return painel;
}

export function iniciarEmoji(form, input) {
  const botao = form.querySelector('.emoji-btn');
  if (!botao) return;

  const painel = criarPainel();
  form.closest('.input-wrapper').append(painel);
  const busca = painel.querySelector('.emoji-busca');
  const rail = painel.querySelector('.emoji-rail');
  const grade = painel.querySelector('.emoji-grade');

  // Categorias: Recentes (quando houver) + as demais
  const todas = () => {
    const recentes = lerRecentes();
    const lista = [];
    if (recentes.length) {
      lista.push({ id: 'recentes', nome: 'Recentes', corpo: ICONE.relogio,
        itens: recentes.map((e) => [e, 'recente']) });
    }
    CATEGORIAS.forEach((c, i) => lista.push({ id: `c${i}`, nome: c.nome, corpo: ICONE_CATEGORIA[i], itens: c.itens }));
    return lista;
  };
  let ativa = 'c0';
  let abaAtual = 'emoji';

  function desenharRail() {
    rail.replaceChildren();
    todas().forEach((c) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'emoji-rail-item';
      b.dataset.id = c.id;
      b.title = c.nome;
      b.setAttribute('aria-label', c.nome);
      b.innerHTML = svgIcone(c.corpo);
      b.setAttribute('aria-selected', String(!normalizar(busca.value) && c.id === ativa));
      b.addEventListener('click', () => {
        ativa = c.id;
        busca.value = '';
        desenhar();
      });
      rail.append(b);
    });
  }

  function desenhar() {
    if (abaAtual === 'figurinha') {
      grade.replaceChildren();
      const vazio = document.createElement('div');
      vazio.className = 'emoji-vazio';
      vazio.textContent = 'Figurinhas em breve';
      grade.append(vazio);
      return;
    }
    const categorias = todas();
    if (!categorias.some((c) => c.id === ativa)) ativa = categorias[0].id;
    const termo = normalizar(busca.value);
    desenharRail();

    let titulo;
    let lista;
    if (termo) {
      titulo = 'Resultados';
      lista = CATEGORIAS.flatMap((c) => c.itens).filter(([, chaves]) => normalizar(chaves).includes(termo));
    } else {
      const atual = categorias.find((c) => c.id === ativa);
      titulo = atual.nome;
      lista = atual.itens;
    }

    grade.replaceChildren();
    const cab = document.createElement('div');
    cab.className = 'emoji-titulo';
    cab.innerHTML = `<span>${titulo}</span>${svgIcone(ICONE.seta)}`;
    grade.append(cab);

    if (!lista.length) {
      const vazio = document.createElement('div');
      vazio.className = 'emoji-vazio';
      vazio.textContent = 'Nenhum emoji encontrado';
      grade.append(vazio);
      return;
    }
    const itensEl = document.createElement('div');
    itensEl.className = 'emoji-itens';
    lista.forEach(([emoji, chaves]) => {
      const item = document.createElement('button');
      item.type = 'button';
      item.className = 'emoji-item';
      item.textContent = emoji;
      item.dataset.nome = chaves.split(' ')[0];
      item.setAttribute('aria-label', chaves.split(' ')[0]);
      item.addEventListener('click', () => inserir(emoji));
      itensEl.append(item);
    });
    grade.append(itensEl);
  }

  function inserir(emoji) {
    const inicio = input.selectionStart ?? input.value.length;
    const fim = input.selectionEnd ?? inicio;
    const novo = input.value.slice(0, inicio) + emoji + input.value.slice(fim);
    if (novo.length > input.maxLength) return;
    input.value = novo;
    const pos = inicio + emoji.length;
    gravarRecente(emoji);
    input.focus();
    input.setSelectionRange(pos, pos);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }

  painel.querySelectorAll('.emoji-tab-topo').forEach((t) => {
    t.addEventListener('click', () => {
      abaAtual = t.dataset.tab;
      painel.dataset.tab = abaAtual;
      painel.querySelectorAll('.emoji-tab-topo').forEach((o) => o.setAttribute('aria-selected', String(o === t)));
      busca.value = '';
      desenhar();
    });
  });

  busca.addEventListener('input', () => desenhar());
  busca.addEventListener('keydown', (e) => { if (e.key === 'Escape') fechar(); });

  const fechar = () => { painel.hidden = true; };
  const alternar = () => {
    painel.hidden = !painel.hidden;
    if (!painel.hidden) desenhar();
  };

  // Mantém o foco no campo de texto ao tocar no botão, abas, categorias e itens
  [botao, painel.querySelector('.emoji-abas-topo'), rail, grade].forEach((el) =>
    el.addEventListener('pointerdown', (e) => { if (e.target !== busca) e.preventDefault(); }));
  botao.addEventListener('click', alternar);

  document.addEventListener('pointerdown', (e) => {
    if (painel.hidden) return;
    if (painel.contains(e.target) || botao.contains(e.target)) return;
    fechar();
  });
}
