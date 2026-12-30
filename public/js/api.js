async function chamar(url, method, corpo, token) {
  const resposta = await fetch(url, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: JSON.stringify(corpo)
  });
  const dados = await resposta.json().catch(() => ({}));
  if (!resposta.ok) throw new Error(dados.erro || 'Falha na comunicação com o servidor.');
  return dados;
}

export const trocarCodigo = (code) => chamar('/api/auth', 'POST', { code });
export const enviarMensagem = async (user, corpo) =>
  chamar('/api/mensagens', 'POST', corpo, await user.getIdToken());
export const editarMensagem = async (user, id, texto) =>
  chamar('/api/mensagens', 'PATCH', { id, texto }, await user.getIdToken());
export const apagarMensagens = async (user, ids) =>
  chamar('/api/mensagens', 'DELETE', { ids }, await user.getIdToken());
