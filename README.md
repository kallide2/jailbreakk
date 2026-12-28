# VOID chat

- `public/`: interface (HTML, CSS, JS)
- `api/`: back-end (login, enviar e apagar mensagens)
- `lib/`: Firebase Admin
- `database.rules.json`: regras do Realtime Database

## Publicar
1. Coloque `servericon.png` em `public/`.
2. Discord Developer Portal > OAuth2: copie o Client Secret e cadastre o Redirect (URL do site, com `/` no final).
3. Firebase > Configurações > Contas de serviço: gere a chave privada (JSON).
4. Envie o projeto para a Vercel e preencha as variáveis do `.env.example`. `FIREBASE_SERVICE_ACCOUNT` recebe o JSON inteiro.
5. Publique `database.rules.json` no console do Firebase.
6. Desative o login anônimo em Authentication.

Nunca coloque o Client Secret ou a chave do Firebase dentro de `public/`.
