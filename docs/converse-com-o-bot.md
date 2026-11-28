# Converse com o Bot — auditoria inicial

## Escopo experimental
Trabalhar exclusivamente em feature/converse-com-o-bot. Não realizar merge ou deploy em produção. O fork moreirawzzl/site-bot é o ambiente de desenvolvimento; mdrade/site-bot e Raízes de Artemísia permanecem intactos.

## Evidências iniciais
- Site: index.html, styles.css, script.js, assets. Identidade escura, violeta e verde-limão. Preservar conteúdos e comportamentos existentes.
- Bot: hiyuki/comandos.js carrega plugins recursivamente por categoria e registra aliases. Há também bot.mjs, extras.mjs e paneleiro.mjs; auditoria integral ainda pendente. Não inferir comandos apenas de nomes de arquivos.
- Raízes: auth.ts usa NextAuth Credentials/Google, bcrypt, Prisma, JWT e Zod; middleware protege admin e carrinho. Registro, recuperação e rate limiting foram inspecionados inicialmente.
- Melhorias obrigatórias: não copiar allowDangerousEmailAccountLinking; substituir Math.random por crypto.randomInt, proteger códigos com HMAC e segredo separado, invalidar códigos anteriores, consumo atômico, revogar sessões, substituir rate limit em memória por armazenamento persistente, evitar enumeração.

## Arquitetura proposta
Next.js App Router, TypeScript, React, Auth.js, Prisma/PostgreSQL independente, Zod, Nodemailer. Avaliar versões e compatibilidade antes da migração. Preservar a página original. Catálogo público, busca, filtros, cards animados com reduced-motion e teclado, chat com comando preenchido sem envio automático.

Executor separado da sessão WhatsApp, deny-by-default, argumentos validados, limites de tamanho/tempo/concorrência, sem shell/eval, sem acesso a grupos, contatos, credenciais ou economia real. Classificações WEB_SUPPORTED, WEB_ADAPTED, WHATSAPP_ONLY, RESTRICTED. Não importar plugins não auditados no servidor. O ping original mede WhatsApp e revela métricas internas; adaptação web deve medir apenas resposta web e indicar claramente a diferença.

## Contas
Cadastro com nome completo, usuário, e-mail, senha e confirmação, termos e privacidade; verificação de e-mail com código de seis dígitos por dez minutos, limitação de tentativas e reenvio. Login Credentials/Google, preservar comando selecionado, sessões revogáveis, logout global, recuperação de senha sem enumeração. TOTP opcional para usuários, obrigatório para ADMIN/OWNER, segredo criptografado, códigos de recuperação de uso único protegidos, prevenção de replay. Não conceder acesso antes do segundo fator. Perfil, segurança, dispositivos, histórico de acessos, preferências, exportação/exclusão de dados, consentimentos e notificações.

## Cota
Cinco testes totais por conta verificada, configurável, transações atômicas, reserva de cota e idempotência por usuário, restituição em falha interna, sem cobrança por comando inválido. Não confiar em localStorage. Administrador autorizado pode conceder testes extras com auditoria. Definir recuperação de reservas expiradas e reconciliar execução antes da liberação.

## Administração
VISITOR, USER, PREMIUM, MODERATOR, ADMIN, OWNER; checagem servidor em toda operação; impedir autoelevação. Dashboard de usuários e execução, gestão de usuários, suspensão, sessões, cotas, comandos previamente autorizados, manutenção, cadastro, avisos, changelog e logs administrativos sem segredos. Nenhum cargo web concede acesso a comandos de proprietário do WhatsApp.

## Entregas e critérios
1. Auditoria integral e catálogo com fontes, aliases, permissões, sintaxe e classificação.
2. Interface e chat acessíveis, sem respostas simuladas apresentadas como reais.
3. Autenticação, banco independente, migrations, .env.example sem credenciais.
4. Executor isolado e cota.
5. Minha Conta e administração.
6. Testes de autenticação, 2FA, revogação, concorrência, idempotência, sexto comando, bloqueios, isolamento, regressão, build e Windows.
7. Preview experimental se disponível, relatório de arquivos, commits, comandos e limitações. Aprovação antes de merge.

Estado: documentação inicial apenas. Nenhuma funcionalidade implementada ou testada neste commit.
