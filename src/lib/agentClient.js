const LOCAL_DEFAULT_AGENT_URL = "http://127.0.0.1:8787";

export function getAgentApiBaseUrl() {
  const configured = import.meta.env.VITE_AGENT_API_URL?.trim();
  if (configured) {
    return configured.replace(/\/$/, "");
  }

  if (
    typeof window !== "undefined" &&
    (window.location.hostname === "localhost" ||
      window.location.hostname === "127.0.0.1")
  ) {
    return LOCAL_DEFAULT_AGENT_URL;
  }

  return "";
}

/**
 * Stream a conversation turn from the Achaia Labs Cloudflare Worker over SSE.
 */
export async function streamAgentChat({
  payload,
  signal,
  onEvent,
}) {
  const baseUrl = getAgentApiBaseUrl();
  if (!baseUrl) {
    throw new Error(
      "Agent backend URL (VITE_AGENT_API_URL) is not configured for this environment."
    );
  }

  const response = await fetch(`${baseUrl}/api/chat`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "text/event-stream",
    },
    body: JSON.stringify(payload),
    signal,
  });

  if (!response.ok) {
    let errMessage = `Request failed (${response.status})`;
    try {
      const json = await response.json();
      if (json?.message) errMessage = json.message;
    } catch {
      // Ignore parse failure on non-JSON error
    }
    throw new Error(errMessage);
  }

  if (!response.body) {
    throw new Error("Streaming response body was empty.");
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  const processLine = (line) => {
    const trimmed = line.trim();
    if (!trimmed.startsWith("data:")) return;
    const rawJson = trimmed.slice(5).trim();
    if (!rawJson) return;

    try {
      const parsed = JSON.parse(rawJson);
      onEvent?.(parsed);
    } catch {
      // Ignore malformed SSE chunks safely
    }
  };

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? "";

    for (const line of lines) {
      processLine(line);
    }
  }

  if (buffer.trim()) {
    processLine(buffer);
  }
}

