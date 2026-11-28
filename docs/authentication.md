# Autenticação do Paneleiro
Referência: Raízes de Artemísia (auth.ts, LoginForm.tsx, rotas password-reset, validação de senha). A arquitetura do Paneleiro é Node HTTP + PostgreSQL, sem NextAuth.

## Google
Crie credenciais OAuth de aplicativo Web no Google Cloud, configure a tela de consentimento e registre a URI exata `http://localhost:3002/api/auth/google/callback` para desenvolvimento e `https://SEU-DOMINIO/api/auth/google/callback` para produção. Preencha GOOGLE_CLIENT_ID e GOOGLE_CLIENT_SECRET no .env do Paneleiro, nunca no Git. Rode npm run dev (não dev:test). O servidor executa a migração db/001.sql. Google usa código de autorização, state, PKCE, consulta userinfo via TLS, e-mail verificado e sub estável. Contas de senha com e-mail igual não são vinculadas automaticamente; entre com senha ou recupere o acesso. O modo dev:test é isolado e não oferece Google/SMTP real.

## Segurança
Sessões opacas de 30 dias, cookies HttpOnly/SameSite e Secure sob HTTPS, hashes de tokens, bcrypt 12, proteção de origem e limites de tentativas. Recuperação por código de 6 dígitos com HMAC, expiração de 10 minutos, limite de tentativas, consumo transacional e revogação de sessões. Verificação de e-mail no cadastro existente não equivale a 2FA a cada login.
