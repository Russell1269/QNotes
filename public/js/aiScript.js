function requestAiSolution() {
  const promptInput = document.getElementById("aiInputPrompt");
  const chatBody = document.getElementById("aiChatBody");
  const submitBtn = document.getElementById("aiSubmitBtn");

  if (!promptInput || !chatBody || !submitBtn) {
    console.error("AI chat controls are missing from the page.");
    return;
  }

  const questionText = promptInput.value.trim();
  if (!questionText) {
    promptInput.focus();
    return;
  }

  const userMessage = document.createElement("div");
  userMessage.className =
    "bg-danger bg-opacity-10 p-2 rounded mb-2 text-end text-dark ms-auto ai-chat-message";
  userMessage.textContent = questionText;
  chatBody.appendChild(userMessage);

  const loadingId = `loader-${Date.now()}`;
  const loadingMessage = document.createElement("div");
  loadingMessage.id = loadingId;
  loadingMessage.className =
    "bg-white p-2 rounded shadow-sm border mb-2 text-secondary d-flex align-items-center gap-2 ai-chat-message";
  loadingMessage.setAttribute("role", "status");

  const spinner = document.createElement("span");
  spinner.className = "spinner-border spinner-border-sm text-danger";
  spinner.setAttribute("aria-hidden", "true");
  loadingMessage.append(spinner, document.createTextNode("Thinking..."));
  chatBody.appendChild(loadingMessage);

  promptInput.value = "";
  promptInput.disabled = true;
  submitBtn.disabled = true;
  chatBody.setAttribute("aria-busy", "true");
  chatBody.scrollTop = chatBody.scrollHeight;

  fetch("/ai/ai-solve", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-CSRF-Token":
        document
          .querySelector('meta[name="csrf-token"]')
          ?.getAttribute("content") || "",
    },
    body: JSON.stringify({ prompt: questionText }),
  })
    .then((response) => {
      if (response.redirected && response.url.includes("/login")) {
        alert("Please log in first to chat with AI.");
        window.location.href = "/login";
        return null;
      }

      if (!response.ok) {
        throw new Error(`AI request failed with status ${response.status}.`);
      }

      return response.json();
    })
    .then((data) => {
      loadingMessage.remove();
      if (data === null) return;

      const responseMessage = document.createElement("div");
      if (data && data.success) {
        responseMessage.className =
          "bg-white p-2 rounded shadow-sm border mb-2 text-dark ai-chat-message";
        responseMessage.textContent = String(data.answer ?? "");
      } else {
        responseMessage.className =
          "bg-warning bg-opacity-10 p-2 rounded mb-2 text-danger ai-chat-message";
        responseMessage.textContent = `Error: ${String(
          data && data.message ? data.message : "The request could not be completed.",
        )}`;
      }
      chatBody.appendChild(responseMessage);
    })
    .catch((error) => {
      console.error("AI client request failed:", error);
      loadingMessage.remove();

      const errorMessage = document.createElement("div");
      errorMessage.className =
        "bg-warning bg-opacity-10 p-2 rounded mb-2 text-danger ai-chat-message";
      errorMessage.textContent =
        "We couldn't get a response. Please try again.";
      chatBody.appendChild(errorMessage);
    })
    .finally(() => {
      promptInput.disabled = false;
      submitBtn.disabled = false;
      chatBody.removeAttribute("aria-busy");
      chatBody.scrollTop = chatBody.scrollHeight;
    });
}

document.getElementById("aiInputPrompt")?.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    event.preventDefault();
    requestAiSolution();
  }
});
