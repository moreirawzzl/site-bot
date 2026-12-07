# Paneleiro — controles e responsabilidades (2026-12-07)
Este inventário é uma base operacional, não certificação jurídica ou auditoria independente.
Dados e obrigações precisam ser confirmados para todo o bot, não apenas site e API.

| Nº | Controle | Evidência / estado |
|---|---|---|
| 1 | Autenticação | Google OAuth com PKCE e state, contas verificadas, bcrypt e sessão aleatória; MFA obrigatório na conta Google administrativa depende do titular. |
| 2 | Controle de acesso | Autorização server-side, cliente limitado a grupos próprios, administrador verificado, integração bearer. |
| 3 | Criptografia | HTTPS; hash das sessões; script de backup com age. Confirmar criptografia em repouso e validação de certificados do banco e da hospedagem. |
| 4 | HTTPS/TLS | Origem HTTPS em produção, Secure cookies e HSTS; verificar configuração de TLS na hospedagem do bot e banco. |
| 5 | Senhas | bcrypt custo 12, limite 72 bytes, reset por código com expiração e revogação de sessões. |
| 6 | SQL injection | Parâmetros SQL e listas fechadas; testes de entradas inválidas. |
| 7 | XSS/CSRF | CSP, no-sniff, frame deny, origem e Fetch Metadata, texto via textContent. |
| 8 | Rate limiting | Limites persistidos em PostgreSQL para IP, conta, login, reset e ponte; revisar capacidade em produção. |
| 9 | APIs | Gateway fechado, tipos e tamanho de payload, autenticação por finalidade, sem cache, erros genéricos. |
| 10 | Dependências | Audit e análise estática em CI, semanalmente e em alterações. Falhas exigem atualização e reteste. |
| 11 | Privacidade | Página /privacidade com versão; completar identificação e revisar inventário. |
| 12 | Bases legais | Finalidades documentadas no aviso; responsável deve validar bases e teste de legítimo interesse. |
| 13 | Minimização | Solicitações guardam tipo, conta, estado e datas; não coletam texto livre nem informações de pagamento. Revisar histórico e dados do bot. |
| 14 | Finalidades | Aviso identifica tratamentos de conta, teste, vinculação, grupos e segurança. |
| 15 | Consentimento | Registro versionado de leitura (não confundir ciência com consentimento); solicitações de revogação. Não há rastreadores opcionais no código web. Se adicionados, exigir opt-in granular e revogação. |
| 16 | Cookies | Aviso de cookies de sessão/OAuth e preferências, opção de limpar aparência. |
| 17 | Direitos | Central autenticada com pedido e acompanhamento; exportação dos dados de conta web. |
| 18 | Exclusão | Pedido rastreável; administrador verifica e executa a exclusão em todos os sistemas aplicáveis. Não há deleção automática ampla. |
| 19 | Retenção | Cron protegido limpa tokens expirados; operações de jogo têm limpeza existente de 30 dias. Ativar CRON_SECRET e validar o cron. Aprovar prazos por categoria antes de apagar dados históricos. |
| 20 | Operadores | Inventariar Vercel, banco, hospedagem bot, WhatsApp, Google, serviços de consulta; revisar DPA/transferências e contratos efetivamente assinados. |
| 21 | Termos | Página pública, revisão jurídica e aceite comercial pendentes. |
| 22 | Preços | R$ 5 / 30 dias / 1 grupo, referência confirmável; outras modalidades sob proposta. |
| 23 | Cobrança | Informar preço total, período, renovação, comprovante e gateway antes de contratar; checkout não alterado. |
| 24 | Cancelamento | Central registra solicitação e canal comercial; providência efetiva pelo administrador. |
| 25 | Reembolso | Central registra solicitação; respeitar CDC e direito de arrependimento quando aplicável; estorno efetivo pelo meio de pagamento. |
| 26 | Fornecedor | Canal comercial conhecido; nome/razão social, CPF/CNPJ aplicável e endereço ainda precisam ser fornecidos. |
| 27 | Publicidade | Demonstrar recurso real e informar limites; sem promessas de infalibilidade. |
| 28 | Depoimentos | Não publicar avaliações inventadas; guardar autorização e prova de autenticidade. |
| 29 | Licenças | Inventariar código, assets e dependências; aviso do Hello em assets/hello-LICENSE.md; revisar licenças de todos os recursos. |
| 30 | IA | Aviso de limitações; identificar especificamente recursos de IA após inventário do bot. |
| 31 | Backups | script criptografado pronto; configurar host, credencial dedicada, destino privado e agendamento, testar recuperação. |
| 32 | Logs | Eventos estruturados com status e categoria fixa, sem IP bruto, token, corpo ou e-mail; auditoria administrativa persistida. |
| 33 | Monitoramento | Eventos de 401/403/413/415/429/5xx; configurar alertas e canal restrito na hospedagem. |
| 34 | Incidentes | Runbook abaixo. |
| 35 | Notificação | Avaliar risco relevante e notificar ANPD e titulares quando exigido, observar prazo aplicável. |
| 36 | Testes | Testes de autorização, integração, CSRF, limites, propriedade, privacidade, build e CI; pentest independente pendente. |
| 37 | Revisão | CI automatizada; exigir revisão humana/proteção de branch no GitHub, não habilitada automaticamente. |
| 38 | Administração | E-mail Google verificado configurado no servidor; sessão revogável, auditoria; MFA/least privilege na infraestrutura. |
| 39 | Vulnerabilidades | Verificar CI semanal, registrar, priorizar e corrigir; confirmar notificações de Dependabot. |
| 40 | Auditoria | Este registro e plano de evidências; revisão periódica e independente ainda necessária. |

## Ativação e rotinas
- Configure CRON_SECRET com valor aleatório de pelo menos 32 caracteres na Vercel; a execução diária é autenticada e remove somente credenciais/rate counters expirados. Valide status sem imprimir segredo.
- Em host confiável com PostgreSQL client e age, configure DATABASE_URL com TLS verificado e usuário restrito de backup, BACKUP_DIR durável privado e BACKUP_AGE_RECIPIENT (chave pública). Guarde a chave privada fora do host. Agende `scripts/backup-encrypted.sh` diariamente por cron/systemd, com variáveis de um arquivo de configuração restrito. Não coloque o dump ou segredo no Git. Teste restauração isolada mensalmente; estabeleça retenção e expiração dos backups.
- Restrinja acesso a logs, banco e consoles; habilite MFA e configure alertas para picos anormais de 401/403/429 ou 5xx repetidos. Evite registrar URLs completas, corpos de requisição ou cabeçalhos Authorization.
- Pedidos de acesso devem ser atendidos pelo responsável. Verifique identidade, localize dados em site, bot, pagamento e operadores, aplique ação e comunique o titular; só então marque concluído. Revogação não cancela bases legais independentes; preserve registros exigidos por lei.
- Defina o responsável por privacidade, nome/identificação comercial, endereço, prazos de dados, fornecedores e contratos. Não considere o projeto certificado ou plenamente conforme antes dessa revisão.

## Incidente
1. Contenha: desabilite integração comprometida ou revogue chave/sessão afetada, preserve evidências em ambiente restrito. Não publique dados do incidente em issue pública.
2. Avalie escopo, categorias de dados, titulares e risco; registre horário de ciência, responsáveis, decisões e medidas. Rotacione segredos e corrija a causa.
3. Informe o controlador. Em caso de risco ou dano relevante aos titulares, avalie comunicação à ANPD e titulares; prazo geral de três dias úteis conforme Resolução CD/ANPD 15/2024, ressalvadas regras específicas. Não invente confirmação de notificação.
4. Restaure de fonte confiável, valide integridade e acompanhe indicadores; documente lições, testes e medidas preventivas.

Referências oficiais: https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709compilado.htm ; https://www.gov.br/anpd/pt-br/canais_atendimento/agente-de-tratamento/comunicado-de-incidente-de-seguranca-cis ; https://www.gov.br/anpd/pt-br/assuntos/titular-de-dados-1/direito-dos-titulares ; https://www.planalto.gov.br/ccivil_03/leis/l8078compilado.htm .
