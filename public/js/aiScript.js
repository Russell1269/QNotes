function formatAiMarkdown(text) {
  if (!text) return "";

  let formatted = text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

  formatted = formatted.replace(
    /```([\s\(\S\)]*?)```/g,
    '<pre class="bg-light p-2 rounded border my-1 small"><code>$1</code></pre>',
  );

  formatted = formatted.replace(
    /`([^`]+)`/g,
    '<code class="bg-light px-1 rounded text-danger">$1</code>',
  );

  formatted = formatted.replace(
    /^###\s+(.*)$/gm,
    '<h6 class="fw-bold mt-2 mb-1 text-dark">$1</h6>',
  );
  formatted = formatted.replace(
    /^##\s+(.*)$/gm,
    '<h5 class="fw-bold mt-2 mb-1 text-dark">$1</h5>',
  );

  formatted = formatted.replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>");

  formatted = formatted.replace(/\*(.*?)\*/g, "<em>$1</em>");

  formatted = formatted.replace(
    /^\s*[\*\-]\s+(.*)$/gm,
    '<div class="ms-2">• $1</div>',
  );

  formatted = formatted.replace(/\n/g, "<br>");

  return formatted;
}

function appendAiMessageToChat(chatBody, role, text) {
  const messageDiv = document.createElement("div");

  if (role === "user") {
    messageDiv.className =
      "bg-danger bg-opacity-10 p-2 rounded mb-2 text-end text-dark ms-auto ai-chat-message";
    messageDiv.textContent = text;
  } else if (role === "model") {
    messageDiv.className =
      "bg-white p-2 rounded shadow-sm border mb-2 text-dark ai-chat-message";
    messageDiv.innerHTML = formatAiMarkdown(text);
  } else {
    messageDiv.className =
      "bg-warning bg-opacity-10 p-2 rounded mb-2 text-danger ai-chat-message";
    messageDiv.textContent = text;
  }

  // messageDiv.textContent = text;
  chatBody.appendChild(messageDiv);
  chatBody.scrollTop = chatBody.scrollHeight;
  return messageDiv;
}

// পেজ লোড হলে আগের চ্যাট হিস্ট্রি লোড করা
async function loadAiChatHistory() {
  const chatBody = document.getElementById("aiChatBody");
  if (!chatBody) return;

  try {
    const response = await fetch("/ai/ai-history");
    if (response.redirected || !response.ok) return;

    const data = await response.json();
    if (
      data.success &&
      Array.isArray(data.messages) &&
      data.messages.length > 0
    ) {
      data.messages.forEach((msg) => {
        appendAiMessageToChat(chatBody, msg.role, msg.text);
      });
    }
  } catch (error) {
    console.error("Failed to load AI chat history:", error);
  }
}

document.addEventListener("DOMContentLoaded", loadAiChatHistory);

// প্রশ্ন পাঠানো এবং স্ট্রিম রিসিভ করা
async function requestAiSolution() {
  const promptInput = document.getElementById("aiInputPrompt");
  const chatBody = document.getElementById("aiChatBody");
  const submitBtn = document.getElementById("aiSubmitBtn");

  if (!promptInput || !chatBody || !submitBtn) return;

  const questionText = promptInput.value.trim();
  if (!questionText) {
    promptInput.focus();
    return;
  }

  appendAiMessageToChat(chatBody, "user", questionText);

  const loadingMessage = document.createElement("div");
  loadingMessage.className =
    "bg-white p-2 rounded shadow-sm border mb-2 text-secondary d-flex align-items-center gap-2 ai-chat-message";
  loadingMessage.innerHTML = `<span class="spinner-border spinner-border-sm text-danger"></span> Thinking...`;
  chatBody.appendChild(loadingMessage);

  promptInput.value = "";
  promptInput.disabled = true;
  submitBtn.disabled = true;
  chatBody.scrollTop = chatBody.scrollHeight;

  try {
    const response = await fetch("/ai/ai-solve", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-CSRF-Token":
          document
            .querySelector('meta[name="csrf-token"]')
            ?.getAttribute("content") || "",
      },
      body: JSON.stringify({ prompt: questionText }),
    });

    if (response.redirected && response.url.includes("/login")) {
      alert("Please log in first to chat with AI.");
      window.location.href = "/login";
      return;
    }

    if (!response.ok) {
      throw new Error(`Request failed with status ${response.status}`);
    }

    // লোডিং সরিয়ে খালি মেসেজ বক্স তৈরি
    loadingMessage.remove();
    const aiMessageDiv = appendAiMessageToChat(chatBody, "model", "");

    // স্ট্রিম রিডার দিয়ে সরাসরি টেক্সট পড়া (response.json() নয়)
    const reader = response.body.getReader();
    const decoder = new TextDecoder("utf-8");
    const accumulatedText="";

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      accumulatedText += decoder.decode(value, { stream: true });
      aiMessageDiv.innerHTML = formatAiMarkdown(accumulatedText);
      chatBody.scrollTop = chatBody.scrollHeight;
    }
  } catch (error) {
    console.error("AI client request failed:", error);
    loadingMessage.remove();
    appendAiMessageToChat(
      chatBody,
      "error",
      "We couldn't get a response. Please try again.",
    );
  } finally {
    promptInput.disabled = false;
    submitBtn.disabled = false;
    promptInput.focus();
  }
}

document
  .getElementById("aiInputPrompt")
  ?.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      requestAiSolution();
    }
  });
