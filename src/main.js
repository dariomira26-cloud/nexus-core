
const form = document.querySelector("#prompt-form");
const input = document.querySelector("#prompt-input");
const messages = document.querySelector("#messages");
const reactor = document.querySelector(".reactor");

const NEXUS_API = "https://nexus-ai.dariomira26.workers.dev";

const MEMORY_KEY = "nexus_core_memory_v1";
const HISTORY_KEY = "nexus_core_history_v1";

const MAX_HISTORY = 19;
const MAX_MEMORIES = 5;

// Control del reactor holográfico
function setReactorThinking(isThinking) {
  if (!reactor) return;

  reactor.classList.toggle("reactor-thinking", isThinking);
}

// Cargar información guardada
function loadData(key, fallback) {
  try {
    const data = JSON.parse(localStorage.getItem(key));
    return Array.isArray(data) ? data : fallback;
  } catch {
    return fallback;
  }
}

// Guardar información
function saveData(key, data) {
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch (error) {
    console.error("No se pudo guardar la información:", error);
  }
}

// Recuperar historial
let conversationHistory = loadData(HISTORY_KEY, [])
  .filter(item =>
    item &&
    ["user", "assistant"].includes(item.role) &&
    typeof item.content === "string" &&
    item.content.trim().length > 0 &&
    item.content.length <= 2000
  )
  .slice(-MAX_HISTORY);

// Recuperar recuerdos
let memories = loadData(MEMORY_KEY, [])
  .filter(item => typeof item === "string")
  .slice(-MAX_MEMORIES);

saveData(HISTORY_KEY, conversationHistory);
saveData(MEMORY_KEY, memories);

// Guardar un recuerdo
function saveMemory(text) {
  const fact = text.trim();

  if (!fact || fact.length > 200) return false;
  if (memories.includes(fact)) return false;

  memories.push(fact);
  memories = memories.slice(-MAX_MEMORIES);

  saveData(MEMORY_KEY, memories);
  return true;
}

// Borrar todos los recuerdos
function forgetMemories() {
  memories = [];
  saveData(MEMORY_KEY, memories);
}

// Mostrar recuerdos
function showMemories() {
  if (memories.length === 0) {
    addMessage(
      "Todavía no tengo recuerdos guardados, señor Mira.",
      "assistant"
    );
    return;
  }

  addMessage(
    "Estos son mis recuerdos guardados:\n" +
    memories.map((item, index) =>
      `${index + 1}. ${item}`
    ).join("\n"),
    "assistant"
  );
}

// Recuperar conversación al abrir NEXUS
conversationHistory.forEach(item => {
  addMessage(item.content, item.role);
});

// Enviar mensajes
form.addEventListener("submit", async (event) => {
  event.preventDefault();

  const prompt = input.value.trim();

  if (!prompt) return;

  addMessage(prompt, "user");

  const lowerPrompt = prompt.toLowerCase();

  // Guardar recuerdos
  if (lowerPrompt.startsWith("recuerda que ")) {
    const fact = prompt.slice("recuerda que ".length).trim();

    if (saveMemory(fact)) {
      addMessage(
        "Información guardada en mi memoria, señor Mira.",
        "assistant"
      );
    } else {
      addMessage(
        "No he podido guardar ese recuerdo. Compruebe que no esté repetido y que no supere los 200 caracteres.",
        "assistant"
      );
    }

    input.value = "";
    input.focus();
    return;
  }

  // Consultar recuerdos
  if (lowerPrompt === "mis recuerdos") {
    showMemories();
    input.value = "";
    input.focus();
    return;
  }

  // Borrar recuerdos
  if (lowerPrompt === "olvida todos mis recuerdos") {
    forgetMemories();

    addMessage(
      "He borrado los recuerdos guardados en este navegador.",
      "assistant"
    );

    input.value = "";
    input.focus();
    return;
  }

  // Añadir mensaje al historial
  conversationHistory.push({
    role: "user",
    content: prompt
  });

  conversationHistory = conversationHistory.slice(-MAX_HISTORY);
  saveData(HISTORY_KEY, conversationHistory);

  input.value = "";
  input.focus();

  const submitButton = form.querySelector('button[type="submit"]');

  if (submitButton) submitButton.disabled = true;

  const loadingMessage = addMessage(
    "NEXUS está pensando...",
    "assistant"
  );

  // Activar reactor
  setReactorThinking(true);

  try {
    // Preparar recuerdos como contexto
    const memoryContext = {
      role: "user",
      content:
        "Contexto de recuerdos guardados por el usuario:\n" +
        (memories.length > 0
          ? memories.join("\n")
          : "No hay recuerdos guardados.") +
        "\nUtiliza esta información como contexto cuando sea relevante."
    };

    // Enviar petición al servidor
    const response = await fetch(NEXUS_API, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        messages: [
          memoryContext,
          ...conversationHistory
        ]
      })
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Error de conexión.");
    }

    if (!data.answer || typeof data.answer !== "string") {
      throw new Error("NEXUS no ha recibido una respuesta válida.");
    }

    await typeMessage(loadingMessage, data.answer);

    // Guardar respuesta de NEXUS
    conversationHistory.push({
      role: "assistant",
      content: data.answer
    });

    conversationHistory = conversationHistory.slice(-MAX_HISTORY);
    saveData(HISTORY_KEY, conversationHistory);

  } catch (error) {
    console.error("Error de NEXUS:", error);

    // Retirar mensaje fallido del historial
    conversationHistory.pop();
    saveData(HISTORY_KEY, conversationHistory);

    loadingMessage.textContent =
      "Error de NEXUS: " + error.message;

  } finally {
    // Desactivar reactor al terminar
    setReactorThinking(false);

    if (submitButton) submitButton.disabled = false;
    input.focus();
  }
});

// Ajustar tamaño del cuadro de texto
input.addEventListener("input", () => {
  input.style.height = "auto";
  input.style.height = `${input.scrollHeight}px`;
});
// Escritura progresiva de NEXUS
async function typeMessage(element, text) {
  const reducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  ).matches;

  if (reducedMotion) {
    element.textContent = text;
    return;
  }

  element.textContent = "";

  const words = text.split(/(\s+)/);

  for (const word of words) {
    element.textContent += word;

    if (word.trim()) {
      await new Promise(resolve => setTimeout(resolve, 85));
    }

    messages.scrollTop = messages.scrollHeight;
  }
}
// Crear mensajes en pantalla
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
