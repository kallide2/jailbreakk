function idDoVideo(link) {
  try {
    const url = new URL(link);
    const host = url.hostname.replace(/^(www|m)\./, '');
    let id = null;
    if (host === 'youtu.be') id = url.pathname.slice(1);
    else if (host === 'youtube.com') id = url.searchParams.get('v') || url.pathname.match(/^\/(?:shorts|embed|live)\/([^/]+)/)?.[1];
    return /^[\w-]{11}$/.test(id || '') ? id : null;
  } catch {
    return null;
  }
}

const criar = (tag, classe, texto) => {
  const el = document.createElement(tag);
  el.className = classe;
  if (texto) el.textContent = texto;
  return el;
};

const criarLink = (href, texto, classe = 'link-msg') => {
  const a = criar('a', classe, texto);
  a.href = href;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  return a;
};

function criarCartao(id, link, podeTocar) {
  const cartao = criar('div', 'yt-cartao');
  const canal = criar('div', 'yt-canal');
  const titulo = criarLink(link, 'Vídeo do YouTube', 'yt-titulo');
  const player = criar('button', 'yt-player');
  player.type = 'button';
  player.setAttribute('aria-label', 'Reproduzir vídeo');
  const capa = criar('img', '');
  capa.src = `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
  capa.alt = '';
  player.append(capa, criar('span', 'yt-play'));
  player.addEventListener('click', () => {
    if (!podeTocar()) return;
    const video = criar('iframe', 'yt-player');
    video.src = `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&playsinline=1`;
    video.allow = 'autoplay; encrypted-media; fullscreen; picture-in-picture';
    video.allowFullscreen = true;
    player.replaceWith(video);
  });
  cartao.append(criar('div', 'yt-site', 'YouTube'), canal, titulo, player);

  fetch(`/api/youtube?id=${id}`)
    .then((r) => (r.ok ? r.json() : null))
    .then((dados) => {
      if (!dados) return;
      canal.textContent = dados.canal;
      titulo.textContent = dados.titulo;
    })
    .catch(() => {});
  return cartao;
}

/** Escreve o texto com links clicáveis e, se houver vídeo do YouTube, adiciona o cartão. */
export function anexarTexto(destino, texto, podeTocar) {
  let video = null;
  texto.split(/(https?:\/\/\S+)/).forEach((parte, i) => {
    if (i % 2 === 0) return destino.append(parte);
    destino.append(criarLink(parte, parte));
    const id = idDoVideo(parte);
    if (id && !video) video = { id, link: parte };
  });
  if (video) destino.append(criarCartao(video.id, video.link, podeTocar));
}
