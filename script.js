// Edite estes campos quando definir os preços e o canal comercial.
// WhatsApp: use DDI + DDD + número, apenas dígitos. Exemplo de formato: 5511999999999.
const SITE_CONFIG = {
  whatsapp: "",
  email: "",
  prices: {
    rent: "A combinar",
    buy: "A combinar",
  },
};

const menuToggle = document.querySelector(".menu-toggle");
const mainNav = document.querySelector(".main-nav");

menuToggle?.addEventListener("click", () => {
  const isOpen = menuToggle.getAttribute("aria-expanded") === "true";
  menuToggle.setAttribute("aria-expanded", String(!isOpen));
  menuToggle.setAttribute("aria-label", isOpen ? "Abrir menu" : "Fechar menu");
  mainNav?.classList.toggle("is-open", !isOpen);
});

mainNav?.querySelectorAll("a").forEach((link) => {
  link.addEventListener("click", () => {
    menuToggle?.setAttribute("aria-expanded", "false");
    menuToggle?.setAttribute("aria-label", "Abrir menu");
    mainNav.classList.remove("is-open");
  });
});

document.querySelectorAll("[data-price]").forEach((price) => {
  const key = price.dataset.price;
  if (SITE_CONFIG.prices[key]) price.textContent = SITE_CONFIG.prices[key];
});

document.querySelectorAll("[data-interest]").forEach((link) => {
  link.addEventListener("click", () => {
    const select = document.querySelector("#interest");
    if (select) select.value = link.dataset.interest;
  });
});

const interestForm = document.querySelector("#interest-form");
const feedback = document.querySelector("#form-feedback");

interestForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!interestForm.reportValidity()) return;

  const formData = new FormData(interestForm);
  const name = String(formData.get("name") || "").trim();
  const interest = String(formData.get("interest") || "duvida");
  const note = String(formData.get("message") || "").trim();
  const interestLabel = interest === "duvida" ? "conhecer melhor o projeto" : `conversar sobre ${interest}`;
  const message = [
    `Olá! Meu nome é ${name} e gostaria de ${interestLabel} do BOT Paneleiro.`,
    note ? `\n\nMensagem: ${note}` : "",
  ].join("");

  const whatsapp = SITE_CONFIG.whatsapp.replace(/\D/g, "");
  if (whatsapp) {
    window.open(`https://wa.me/${whatsapp}?text=${encodeURIComponent(message)}`, "_blank", "noopener,noreferrer");
    feedback.textContent = "Sua mensagem está pronta no WhatsApp. É só revisar e enviar.";
    return;
  }

  if (SITE_CONFIG.email.trim()) {
    const subject = encodeURIComponent(`Interesse no BOT Paneleiro — ${interest}`);
    window.location.href = `mailto:${SITE_CONFIG.email.trim()}?subject=${subject}&body=${encodeURIComponent(message)}`;
    feedback.textContent = "Sua mensagem está pronta no aplicativo de e-mail.";
    return;
  }

  try {
    await navigator.clipboard.writeText(message);
    feedback.textContent = "Mensagem copiada. Adicione o WhatsApp ou e-mail comercial em script.js para ativar o envio direto.";
  } catch {
    feedback.textContent = "Adicione o WhatsApp ou e-mail comercial em script.js para ativar o envio direto.";
  }
});

document.querySelector("#year").textContent = new Date().getFullYear();

// Preselect the offer chosen from the chat quota notice.
const initialInterest=new URLSearchParams(window.location.search).get('interest');
if(['compra','aluguel'].includes(initialInterest)){const select=document.querySelector('#interest');if(select)select.value=initialInterest;}
