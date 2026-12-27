
const form = document.querySelector("#prompt-form");
const input = document.querySelector("#prompt-input");
const messages = document.querySelector("#messages");

const NEXUS_API = "https://nexus-ai.dariomira26.workers.dev";

// Historial de la conversación actual
const conversationHistory = [];

form.addEventListener("submit", async (event) => {
  event.preventDefault();

  const prompt = input.value.trim();

  if (!prompt) return;

  addMessage(prompt, "user");

  conversationHistory.push({
    role: "user",
    content: prompt
  });

  // Conservamos como máximo 20 mensajes
  if (conversationHistory.length > 20) {
    conversationHistory.shift();
  }

  input.value = "";
  input.focus();

  const submitButton = form.querySelector('button[type="submit"]');

  if (submitButton) submitButton.disabled = true;

  const loadingMessage = addMessage(
    "NEXUS está pensando...",
    "assistant"
  );

  try {
    const response = await fetch(NEXUS_API, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        messages: conversationHistory
      })
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Error de conexión.");
    }

    if (!data.answer || typeof data.answer !== "string") {
      throw new Error("NEXUS no ha recibido una respuesta válida.");
    }

    loadingMessage.textContent = data.answer;

    // Guardamos también la respuesta de NEXUS
    conversationHistory.push({
      role: "assistant",
      content: data.answer
    });

    if (conversationHistory.length > 20) {
      conversationHistory.shift();
    }

  } catch (error) {
    console.error("Error de NEXUS:", error);

    // Retiramos el mensaje que no pudo procesarse
    conversationHistory.pop();

    loadingMessage.textContent =
      "No he podido conectar con mi cerebro. Inténtalo de nuevo.";

  } finally {
    if (submitButton) submitButton.disabled = false;
    input.focus();
  }
});

input.addEventListener("input", () => {
  input.style.height = "auto";
  input.style.height = `${input.scrollHeight}px`;
});

function addMessage(text, role) {
  const message = document.createElement("p");

  message.className = `message message--${role}`;
  message.textContent = text;

  messages.append(message);

  message.scrollIntoView({
    behavior: "smooth",
    block: "nearest"
  });

  return message;
}
