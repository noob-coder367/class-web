const CHAT_MODELS = ['gemini-3.5-flash-lite', 'gemini-3.6-flash', 'gemini-3.8-flash'];
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
const GEMINI_FALLBACK_MODEL = process.env.GEMINI_FALLBACK_MODEL || 'gemini-3.6-flash';
const MODEL_ATTEMPT_TIMEOUT_MS = 11_000;

const systemInstruction = [
  'You are arc, a helpful AI assistant inside a modern class website.',
  'Answer naturally and clearly. Match the user language, including Vietnamese when the user writes Vietnamese.',
  'Use concise Markdown when it improves readability. Do not claim to have performed actions you cannot perform.',
  'Never address the visitor by a guessed personal name. Use neutral greetings.',
].join(' ');

export { CHAT_MODELS };

export function resolveChatModel(model) {
  return CHAT_MODELS.includes(model) ? model : (CHAT_MODELS.includes(GEMINI_MODEL) ? GEMINI_MODEL : CHAT_MODELS[0]);
}

function toGeminiContents(messages) {
  return messages.map(({ role, content }) => ({
    role: role === 'assistant' ? 'model' : 'user',
    parts: [{ text: content }],
  }));
}

function createAttemptSignal(parentSignal) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(new DOMException('Model attempt timed out', 'AbortError')), MODEL_ATTEMPT_TIMEOUT_MS);
  const abortParent = () => controller.abort(parentSignal.reason || new DOMException('Aborted', 'AbortError'));
  if (parentSignal?.aborted) abortParent();
  else parentSignal?.addEventListener('abort', abortParent, { once: true });
  return {
    signal: controller.signal,
    cleanup() {
      clearTimeout(timeout);
      parentSignal?.removeEventListener('abort', abortParent);
    },
  };
}

function providerError(response, payload) {
  const error = new Error('Gemini request failed');
  error.status = response.status;
  error.providerStatus = payload?.error?.status;
  error.providerMessage = typeof payload?.error?.message === 'string' ? payload.error.message.slice(0, 300) : undefined;
  return error;
}

function extractText(payload) {
  return payload?.candidates?.[0]?.content?.parts
    ?.filter((part) => typeof part.text === 'string')
    .map((part) => part.text)
    .join('')
    .trim();
}

function requestBody(messages) {
  return JSON.stringify({
    systemInstruction: { parts: [{ text: systemInstruction }] },
    contents: toGeminiContents(messages),
    generationConfig: { temperature: 0.7, maxOutputTokens: 2048 },
  });
}

async function requestModel(model, apiKey, messages, parentSignal) {
  const attempt = createAttemptSignal(parentSignal);
  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
    const response = await fetch(`${endpoint}?key=${encodeURIComponent(apiKey)}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      signal: attempt.signal,
      body: requestBody(messages),
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw providerError(response, payload);
    const text = extractText(payload);
    if (!text) {
      const error = new Error('Gemini returned no text');
      error.code = payload?.promptFeedback?.blockReason || 'EMPTY_RESPONSE';
      throw error;
    }
    return { text, model: payload.modelVersion || model };
  } finally {
    attempt.cleanup();
  }
}

function isTemporaryUnavailable(error) {
  return error?.name === 'AbortError'
    || error?.status === 429
    || error?.status === 503
    || error?.providerStatus === 'RESOURCE_EXHAUSTED'
    || error?.providerStatus === 'UNAVAILABLE';
}

function wait(ms, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(signal.reason || new DOMException('Aborted', 'AbortError'));
      return;
    }
    const timer = setTimeout(done, ms);
    function done() {
      signal?.removeEventListener('abort', abort);
      resolve();
    }
    function abort() {
      clearTimeout(timer);
      reject(signal.reason || new DOMException('Aborted', 'AbortError'));
    }
    signal?.addEventListener('abort', abort, { once: true });
  });
}

async function requestWithRetry(model, apiKey, messages, signal) {
  let lastError;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      return await requestModel(model, apiKey, messages, signal);
    } catch (error) {
      lastError = error;
      if (!isTemporaryUnavailable(error) || attempt === 1) throw error;
      console.warn('gemini_retry_after_temporary_failure', { model, nextAttempt: attempt + 2, reason: error?.providerStatus || error?.status || error?.name });
      await wait(350, signal);
    }
  }
  throw lastError;
}

function fallbackModelFor(primaryModel) {
  if (CHAT_MODELS.includes(GEMINI_FALLBACK_MODEL) && GEMINI_FALLBACK_MODEL !== primaryModel) return GEMINI_FALLBACK_MODEL;
  return CHAT_MODELS.find((model) => model !== primaryModel) || null;
}

async function withFallback(primaryModel, operation) {
  try {
    return await operation(primaryModel);
  } catch (error) {
    if (!isTemporaryUnavailable(error)) throw error;
    const fallbackModel = fallbackModelFor(primaryModel);
    if (!fallbackModel) throw error;
    console.warn('gemini_primary_unavailable_using_fallback', { primaryModel, fallbackModel });
    try {
      return await operation(fallbackModel);
    } catch (fallbackError) {
      fallbackError.primaryProviderStatus = error?.providerStatus || error?.status;
      fallbackError.primaryProviderMessage = error?.providerMessage;
      throw fallbackError;
    }
  }
}

export async function generateGeminiReply(messages, signal, requestedModel) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    const error = new Error('AI service is not configured');
    error.code = 'AI_NOT_CONFIGURED';
    throw error;
  }
  const primaryModel = resolveChatModel(requestedModel);
  return withFallback(primaryModel, (model) => requestWithRetry(model, apiKey, messages, signal));
}

async function requestStreamingModel(model, apiKey, messages, parentSignal, onChunk) {
  const attempt = createAttemptSignal(parentSignal);
  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:streamGenerateContent`;
    const response = await fetch(`${endpoint}?alt=sse&key=${encodeURIComponent(apiKey)}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'text/event-stream' },
      signal: attempt.signal,
      body: requestBody(messages),
    });
    if (!response.ok) {
      const payload = await response.json().catch(() => ({}));
      throw providerError(response, payload);
    }
    if (!response.body) throw new Error('Gemini streaming response has no body');

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let modelVersion = model;
    let fullText = '';
    const consume = (line) => {
      if (!line.startsWith('data:')) return;
      const value = line.slice(5).trim();
      if (!value || value === '[DONE]') return;
      const payload = JSON.parse(value);
      modelVersion = payload.modelVersion || modelVersion;
      const text = extractText(payload);
      if (text) {
        fullText += text;
        onChunk(text);
      }
    };

    while (true) {
      const { value, done } = await reader.read();
      buffer += decoder.decode(value || new Uint8Array(), { stream: !done });
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() || '';
      lines.forEach(consume);
      if (done) break;
    }
    if (buffer) consume(buffer);
    if (!fullText.trim()) {
      const error = new Error('Gemini returned no streamed text');
      error.code = 'EMPTY_RESPONSE';
      throw error;
    }
    return { text: fullText.trim(), model: modelVersion };
  } finally {
    attempt.cleanup();
  }
}

export async function streamGeminiReply(messages, signal, requestedModel, onChunk) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    const error = new Error('AI service is not configured');
    error.code = 'AI_NOT_CONFIGURED';
    throw error;
  }
  const primaryModel = resolveChatModel(requestedModel);
  return withFallback(primaryModel, (model) => requestStreamingModel(model, apiKey, messages, signal, onChunk));
}
