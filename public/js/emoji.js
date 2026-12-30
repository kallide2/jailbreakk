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

function criarPainel() {
  const painel = document.createElement('div');
  painel.className = 'emoji-painel';
  painel.hidden = true;
  painel.innerHTML = `
    <div class="emoji-topo">
      <input type="search" class="emoji-busca" placeholder="Buscar emoji" aria-label="Buscar emoji" autocomplete="off" enterkeyhint="search">
      <div class="emoji-abas" role="tablist" aria-label="Categorias"></div>
    </div>
    <div class="emoji-grade"></div>`;
  return painel;
}

export function iniciarEmoji(form, input) {
  const botao = form.querySelector('.emoji-btn');
  if (!botao) return;

  const painel = criarPainel();
  form.closest('.input-wrapper').append(painel);
  const busca = painel.querySelector('.emoji-busca');
  const abas = painel.querySelector('.emoji-abas');
  const grade = painel.querySelector('.emoji-grade');
  let categoria = 0;

  CATEGORIAS.forEach((c, i) => {
    const aba = document.createElement('button');
    aba.type = 'button';
    aba.className = 'emoji-aba';
    aba.role = 'tab';
    aba.title = c.nome;
    aba.setAttribute('aria-label', c.nome);
    aba.textContent = c.icone;
    aba.addEventListener('click', () => {
      categoria = i;
      busca.value = '';
      desenhar();
    });
    abas.append(aba);
  });

  function desenhar() {
    const termo = normalizar(busca.value);
    grade.replaceChildren();
    abas.querySelectorAll('.emoji-aba').forEach((a, i) => {
      const ativa = !termo && i === categoria;
      a.setAttribute('aria-selected', String(ativa));
    });

    let lista;
    let titulo;
    if (termo) {
      lista = CATEGORIAS.flatMap((c) => c.itens).filter(([, chaves]) => normalizar(chaves).includes(termo));
      titulo = 'Resultados';
    } else {
      lista = CATEGORIAS[categoria].itens;
      titulo = CATEGORIAS[categoria].nome;
    }

    const cabecalho = document.createElement('div');
    cabecalho.className = 'emoji-titulo';
    cabecalho.textContent = titulo;
    grade.append(cabecalho);

    if (!lista.length) {
      const vazio = document.createElement('div');
      vazio.className = 'emoji-vazio';
      vazio.textContent = 'Nenhum emoji encontrado';
      grade.append(vazio);
      return;
    }
    lista.forEach(([emoji, chaves]) => {
      const item = document.createElement('button');
      item.type = 'button';
      item.className = 'emoji-item';
      item.textContent = emoji;
      item.title = chaves.split(' ')[0];
      item.setAttribute('aria-label', chaves);
      item.addEventListener('click', () => inserir(emoji));
      grade.append(item);
    });
  }

  function inserir(emoji) {
    const inicio = input.selectionStart ?? input.value.length;
    const fim = input.selectionEnd ?? inicio;
    const novo = input.value.slice(0, inicio) + emoji + input.value.slice(fim);
    if (novo.length > input.maxLength) return;
    input.value = novo;
    const pos = inicio + emoji.length;
    input.focus();
    input.setSelectionRange(pos, pos);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }

  const fechar = () => { painel.hidden = true; };
  const alternar = () => {
    painel.hidden = !painel.hidden;
    if (!painel.hidden) desenhar();
  };

  // Mantém o foco no campo de texto ao tocar no botão e nos itens
  botao.addEventListener('pointerdown', (e) => e.preventDefault());
  abas.addEventListener('pointerdown', (e) => e.preventDefault());
  grade.addEventListener('pointerdown', (e) => e.preventDefault());
  botao.addEventListener('click', alternar);
  busca.addEventListener('input', () => desenhar());
  busca.addEventListener('keydown', (e) => { if (e.key === 'Escape') fechar(); });

  document.addEventListener('pointerdown', (e) => {
    if (painel.hidden) return;
    if (painel.contains(e.target) || botao.contains(e.target)) return;
    fechar();
  });
}
