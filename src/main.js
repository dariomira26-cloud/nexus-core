const form = document.querySelector("#prompt-form");
const input = document.querySelector("#prompt-input");
const messages = document.querySelector("#messages");

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const prompt = input.value.trim();

  if (!prompt) return;

  addMessage(prompt, "user");
  addMessage(
    "Your message is ready. Connect an AI provider to enable NEXUS responses.",
    "assistant",
  );
  input.value = "";
  input.focus();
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
  message.scrollIntoView({ behavior: "smooth", block: "nearest" });
}
