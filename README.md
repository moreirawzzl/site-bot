<div align="center">
  <img src="assets/paneleiro-banner.svg" alt="BOT Paneleiro — mais ritmo para grupos no WhatsApp" width="100%" />

  <p><strong>Uma apresentação clara e atual do BOT Paneleiro.</strong></p>
  <p>Site estático, responsivo e pronto para personalizar e publicar.</p>

  <p>
    <a href="https://github.com/mdrade/site-bot">Repositório</a>
    · <a href="#ver-o-site">Ver o site</a>
    · <a href="#personalizar-preços-e-contato">Personalizar</a>
    · <a href="#publicar-no-github-pages">Publicar</a>
  </p>
</div>

---

## Sobre o projeto

Esta é a página independente de apresentação do **BOT Paneleiro**, um bot para grupos no WhatsApp. Ela explica os principais recursos e apresenta duas formas de conversar sobre o projeto: **aluguel** e **compra**. Os valores ficam como “A combinar” até serem definidos.

O site foi feito com HTML, CSS e JavaScript puros. Não precisa instalar pacotes para abrir ou publicar.

## O que a página apresenta

- Recursos de administração de grupos, como boas-vindas, anti-link e anti-flood.
- Utilidades como consultas, leitura de QR codes, extração de texto de imagens e ferramentas de áudio.
- Mídia e diversão, incluindo figurinha animada com áudio, desafios e rankings.
- Opções de aluguel e compra com preços fáceis de atualizar.
- Layout adaptável para celular e computador, menu mobile e perguntas frequentes.

## Ver o site

### Abrir no computador

1. Baixe ou clone este repositório.
2. Abra a pasta do projeto.
3. Dê dois cliques em `index.html`.

### Clonar com Git

```bash
git clone https://github.com/mdrade/site-bot.git
cd site-bot
```

Depois, abra `index.html` no navegador. Para servir a pasta localmente, também é possível executar `python -m http.server 8000` e visitar `http://localhost:8000`.

## Personalizar preços e contato

Abra `script.js` e edite o objeto `SITE_CONFIG`, no começo do arquivo:

```js
const SITE_CONFIG = {
  whatsapp: "5511999999999", // DDI + DDD + número, somente dígitos
  email: "contato@seudominio.com",
  prices: {
    rent: "A combinar",
    buy: "A combinar",
  },
};
```

Preencha pelo menos um canal comercial para ativar o envio direto pelo formulário. Com WhatsApp configurado, a página abre uma conversa com a mensagem pronta; com e-mail, prepara um e-mail. Se os dois campos ficarem vazios, o formulário tenta copiar a mensagem para a área de transferência.

**O formulário não armazena nem envia pedidos para um servidor.** A mensagem só é encaminhada pelo WhatsApp ou e-mail configurado, após a pessoa revisar e enviar.

Para editar textos, use `index.html`. Para cores, tipografia, espaçamentos e efeitos, use `styles.css`.

## Publicar no GitHub Pages

1. No GitHub, abra **Settings → Pages** neste repositório.
2. Em **Build and deployment**, escolha **Deploy from a branch**.
3. Selecione a branch `main` e a pasta `/ (root)`, depois salve.
4. Aguarde a publicação e abra o endereço que aparecer na mesma tela.

O endereço padrão deste repositório será `https://mdrade.github.io/site-bot/` quando o GitHub Pages estiver ativado.

## Estrutura

```text
site-bot/
├── assets/
│   ├── favicon.svg
│   └── paneleiro-banner.svg
├── index.html       # Conteúdo e estrutura da página
├── styles.css       # Identidade visual e responsividade
├── script.js        # Menu, preços e formulário de contato
└── README.md        # Este guia
```

## Compartilhar mudanças

Depois de editar os arquivos:

```bash
git add .
git commit -m "Atualiza a página do BOT Paneleiro"
git push
```

Quem colaborar pode baixar o projeto com `git clone` ou receber acesso ao repositório pelo GitHub.
