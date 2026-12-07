# Segurança do Paneleiro
Os testes de segurança são executados sem credenciais de produção e sem tráfego contra o site publicado.
`npm run test:security` executa testes de autorização com banco simulado, validação de campos e 100 mil iterações determinísticas de entradas inválidas. As iterações não equivalem a 100 mil técnicas de ataque distintas. Não substituem testes com PostgreSQL real, navegador, análise de sessões ou pentest em ambiente isolado.
O workflow Security checks executa build, testes, auditoria de dependências e análise estática. Verifique os resultados em Actions. Falhas devem ser analisadas antes de publicar. A proteção de branch precisa ser configurada separadamente para exigir aprovação dos checks.
Não envie credenciais, tokens, sessões ou dados pessoais em issues públicas.

Veja também [inventário dos 40 controles e procedimentos](docs/SECURITY-COMPLIANCE.md). O cron e os backups exigem configuração de infraestrutura, e a página de privacidade não representa uma certificação de conformidade.
