
const form = document.querySelector("#prompt-form");
const input = document.querySelector("#prompt-input");
const messages = document.querySelector("#messages");
const reactor = document.querySelector(".reactor");

// CONEXIÓN CON EL SERVIDOR NEXUS
const NEXUS_API = "https://nexus-ai.dariomira26.workers.dev";

// ALMACENAMIENTO LOCAL
const MEMORY_KEY = "nexus_core_memory_v1";
const HISTORY_KEY = "nexus_core_history_v1";

const MAX_HISTORY = 19;
const MAX_MEMORIES = 5;
const MAX_CONTENT_LENGTH = 2000;

// COMPROBAR ELEMENTOS PRINCIPALES
if (!form || !input || !messages) {
  console.error("NEXUS: No se han encontrado los elementos principales.");
} else {

  // CONTROL DEL REACTOR
  function setReactorThinking(isThinking) {
    if (!reactor) return;
    reactor.classList.toggle("reactor-thinking", isThinking);
  }

  // CARGAR INFORMACIÓN
  function loadData(key, fallback) {
    try {
      const data = JSON.parse(localStorage.getItem(key));
      return Array.isArray(data) ? data : fallback;
    } catch (error) {
      console.error("NEXUS: No se pudo recuperar la información.", error);
      return fallback;
    }
  }

  // GUARDAR INFORMACIÓN
  function saveData(key, data) {
    try {
      localStorage.setItem(key, JSON.stringify(data));
    } catch (error) {
      console.error("NEXUS: No se pudo guardar la información.", error);
    }
  }

  // RECUPERAR HISTORIAL
  let conversationHistory = loadData(HISTORY_KEY, [])
    .filter(item =>
      item &&
      ["user", "assistant"].includes(item.role) &&
      typeof item.content === "string" &&
      item.content.trim().length > 0
    )
    .map(item => ({
      role: item.role,
      content: item.content.trim()
    }))
    .slice(-MAX_HISTORY);

  // RECUPERAR RECUERDOS
  let memories = loadData(MEMORY_KEY, [])
    .filter(item =>
      typeof item === "string" &&
      item.trim().length > 0
    )
    .map(item => item.trim())
    .slice(-MAX_MEMORIES);

  saveData(HISTORY_KEY, conversationHistory);
  saveData(MEMORY_KEY, memories);

  // PREPARAR HISTORIAL PARA EL SERVIDOR
  function prepareHistoryForAPI() {
    return conversationHistory
      .slice(-MAX_HISTORY)
      .map(item => ({
        role: item.role,
        content: item.content.slice(0, MAX_CONTENT_LENGTH)
      }));
  }

  // GUARDAR UN RECUERDO
  function saveMemory(text) {
    const fact = text.trim();

    if (!fact || fact.length > 200) return false;
    if (memories.includes(fact)) return false;

    memories.push(fact);
    memories = memories.slice(-MAX_MEMORIES);

    saveData(MEMORY_KEY, memories);
    return true;
  }

  // BORRAR RECUERDOS
  function forgetMemories() {
    memories = [];
    saveData(MEMORY_KEY, memories);
  }

  // MOSTRAR RECUERDOS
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

  // RECUPERAR CONVERSACIÓN EN PANTALLA
  conversationHistory.forEach(item => {
    addMessage(item.content, item.role);
  });

  // ENVIAR MENSAJES
  form.addEventListener("submit", async (event) => {
    event.preventDefault();

    const prompt = input.value.trim();

    if (!prompt) return;

    addMessage(prompt, "user");

    const lowerPrompt = prompt.toLowerCase();

    // GUARDAR RECUERDOS
    if (lowerPrompt.startsWith("recuerda que ")) {
      const fact = prompt.slice("recuerda que ".length).trim();

      if (saveMemory(fact)) {
        addMessage(
          "Información guardada en mi memoria, señor Mira.",
          "assistant"
        );
      } else {
        addMessage(
          "No he podido guardar ese recuerdo.",
          "assistant"
        );
      }

      input.value = "";
      input.focus();
      return;
    }

    // CONSULTAR RECUERDOS
    if (lowerPrompt === "mis recuerdos") {
      showMemories();
      input.value = "";
      input.focus();
      return;
    }

    // BORRAR RECUERDOS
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

    // GUARDAR MENSAJE DEL USUARIO
    const userMessage = {
      role: "user",
      content: prompt
    };

    conversationHistory.push(userMessage);
    conversationHistory = conversationHistory.slice(-MAX_HISTORY);

    saveData(HISTORY_KEY, conversationHistory);

    input.value = "";
    input.style.height = "auto";
    input.focus();

    const submitButton = form.querySelector('button[type="submit"]');

    if (submitButton) submitButton.disabled = true;

    const loadingMessage = addMessage(
      "NEXUS está pensando...",
      "assistant"
    );

    setReactorThinking(true);

    try {
      // CONTEXTO DE MEMORIA
      const memoryContext = {
        role: "user",
        content:
          "Contexto de recuerdos guardados por el usuario:\n" +
          (memories.length > 0
            ? memories.join("\n")
            : "No hay recuerdos guardados.") +
          "\nUtiliza esta información como contexto cuando sea relevante."
      };

      // PREPARAR HISTORIAL VALIDADO
      const apiHistory = prepareHistoryForAPI();

      // CONECTAR CON EL SERVIDOR
      const response = await fetch(NEXUS_API, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          messages: [
            memoryContext,
            ...apiHistory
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

      // MOSTRAR RESPUESTA
      await typeMessage(loadingMessage, data.answer);

      // GUARDAR RESPUESTA COMPLETA LOCALMENTE
      conversationHistory.push({
        role: "assistant",
        content: data.answer
      });

      conversationHistory = conversationHistory.slice(-MAX_HISTORY);

      saveData(HISTORY_KEY, conversationHistory);

    } catch (error) {
      console.error("Error de NEXUS:", error);

      // RETIRAR EL MENSAJE QUE NO HA PODIDO PROCESARSE
      const lastMessage = conversationHistory[conversationHistory.length - 1];

      if (
        lastMessage &&
        lastMessage.role === "user" &&
        lastMessage.content === prompt
      ) {
        conversationHistory.pop();
      }

      saveData(HISTORY_KEY, conversationHistory);

      loadingMessage.textContent =
        "Error de NEXUS: " + error.message;

    } finally {
      setReactorThinking(false);

      if (submitButton) submitButton.disabled = false;

      input.focus();
    }
  });

  // AJUSTAR CUADRO DE TEXTO
  input.addEventListener("input", () => {
    input.style.height = "auto";
    input.style.height = `${input.scrollHeight}px`;
  });

  // ESCRITURA PROGRESIVA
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

  // CREAR MENSAJES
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

}
