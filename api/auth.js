import { auth } from '../lib/firebase.js';

/** Troca o código do Discord por um token do Firebase com nome e foto verificados. */
export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ erro: 'Método não permitido.' });
  const { code } = req.body ?? {};
  if (typeof code !== 'string' || !code) return res.status(400).json({ erro: 'Código ausente.' });

  try {
    const troca = await fetch('https://discord.com/api/oauth2/token', {
      method: 'POST',
      body: new URLSearchParams({
        client_id: process.env.DISCORD_CLIENT_ID,
        client_secret: process.env.DISCORD_CLIENT_SECRET,
        grant_type: 'authorization_code',
        redirect_uri: process.env.DISCORD_REDIRECT_URI,
        code
      })
    });
    if (!troca.ok) return res.status(401).json({ erro: 'O Discord recusou o acesso.' });
    const { access_token } = await troca.json();

    const resposta = await fetch('https://discord.com/api/users/@me', {
      headers: { Authorization: `Bearer ${access_token}` }
    });
    if (!resposta.ok) return res.status(401).json({ erro: 'Não foi possível ler o perfil.' });
    const d = await resposta.json();

    // Opcional: restringe o chat a IDs específicos (separados por vírgula)
    const permitidos = (process.env.DISCORD_ALLOWED_IDS || '').split(',').map((s) => s.trim()).filter(Boolean);
    if (permitidos.length && !permitidos.includes(d.id)) {
      return res.status(403).json({ erro: 'Sua conta não tem acesso a este chat.' });
    }

    const nome = (d.global_name || d.username).slice(0, 40);
    const foto = d.avatar
      ? `https://cdn.discordapp.com/avatars/${d.id}/${d.avatar}.png?size=64`
      : `https://cdn.discordapp.com/embed/avatars/${(BigInt(d.id) >> 22n) % 6n}.png`;

    const token = await auth.createCustomToken(`discord:${d.id}`, { nome, foto });
    return res.status(200).json({ token });
  } catch (erro) {
    console.error(erro);
    return res.status(500).json({ erro: 'Erro interno no login.' });
  }
}
