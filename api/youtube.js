/** Busca título e canal de um vídeo do YouTube (o navegador não acessa o oEmbed direto). */
export default async function handler(req, res) {
  const { id } = req.query;
  if (typeof id !== 'string' || !/^[\w-]{11}$/.test(id)) return res.status(400).json({ erro: 'Vídeo inválido.' });
  try {
    const resposta = await fetch(`https://www.youtube.com/oembed?format=json&url=https://youtu.be/${id}`);
    if (!resposta.ok) return res.status(404).json({ erro: 'Vídeo não encontrado.' });
    const { title, author_name } = await resposta.json();
    res.setHeader('Cache-Control', 's-maxage=86400, max-age=3600');
    return res.status(200).json({ titulo: title, canal: author_name });
  } catch (erro) {
    console.error(erro);
    return res.status(502).json({ erro: 'Falha ao consultar o YouTube.' });
  }
}
