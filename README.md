# Site do BOT Paneleiro

Site de apresentação independente do código do bot. Para abrir, dê dois cliques em `index.html` ou publique a pasta `site` em uma hospedagem estática.

## Personalização

No início de `script.js`, ajuste:

- `prices.rent` e `prices.buy` para preencher os valores quando estiverem definidos;
- `whatsapp` com DDI, DDD e número, usando apenas dígitos;
- ou `email` com o e-mail comercial.

As opções de preço começam como **A combinar**. Com WhatsApp ou e-mail configurado, o formulário prepara a mensagem no canal escolhido. Sem um canal definido, ele tenta copiar o texto e informa como ativar o envio direto.

O conteúdo da página pode ser editado diretamente em `index.html`; cores, tipografia e layout ficam em `styles.css`.
