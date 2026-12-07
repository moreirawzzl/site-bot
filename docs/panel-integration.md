# API do painel Paneleiro

O site usa o mesmo banco PostgreSQL de autenticação e administração. O Supabase
de estado do WhatsApp é separado: não duplicar tabelas ou chaves entre projetos.

## Sessão e acesso

- GET /api/me devolve as permissões da sessão Google verificada.
- /admin redireciona visitantes sem sessão ao login do próprio site; depois do
  OAuth, retorna ao painel. Contas sem o ADMIN_EMAIL autorizado continuam
  recebendo 404 na página privada e 403 na API.
- A API administrativa exige o cookie HttpOnly da sessão. Mudanças exigem
  também a origem canônica. Não coloque BOT_BRIDGE_SECRET no navegador.

## Fluxo real

- GET /api/admin/dashboard: controle desejado, último heartbeat, grupos,
  indicadores, auditoria, revisão e confirmações de aplicação por grupo.
- POST /api/admin/control: grava start, stop ou restart (não é uma confirmação
  de execução). POST /api/admin/group: vincular, pausar, ativar, sair, etc.
- POST /api/bridge/poll: o supervisor do bot envia heartbeat, inventário,
  estatísticas, eventos de presença e confirmações das revisões. Recebe controle, ordens de saída
  e políticas; o intervalo normal é de 2 segundos (agente atualizado).
- POST /api/client/welcome, /api/client/members, /api/bridge/welcome e
  /api/bridge/member-access: operações de configuração e permissões.
- Os endpoints bridge exigem o bearer BOT_BRIDGE_SECRET; o BOT_PANEL_URL no
  supervisor deve apontar para a origem HTTPS do site.

O painel diferencia API indisponível, agente sem heartbeat e WhatsApp
conectado. Uma resposta de sucesso grava a solicitação no banco; só o
heartbeat e a confirmação da revisão indicam aplicação no bot. As ações ficam
bloqueadas quando o dashboard não consegue confirmar a sessão ou consultar a API.
