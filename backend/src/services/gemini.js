const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-3.8-flash';
const GEMINI_FALLBACK_MODEL = process.env.GEMINI_FALLBACK_MODEL || 'gemini-3.5-flash-lite';

const systemInstruction = [
  'You are arc, a helpful AI assistant inside a modern class website.',
  'Answer naturally and clearly. Match the user language, including Vietnamese when the user writes Vietnamese.',
  'Use concise Markdown when it improves readability. Do not claim to have performed actions you cannot perform.',
  'Never address the visitor by a guessed personal name. Use neutral greetings.',
].join(' ');

function toGeminiContents(messages) {
  return messages.map(({ role, content }) => ({
    role: role === 'assistant' ? 'model' : 'user',
    parts: [{ text: content }],
  }));
}

async function requestModel(model, apiKey, messages, signal) {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
  const response = await fetch(`${endpoint}?key=${encodeURIComponent(apiKey)}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    signal,
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: systemInstruction }] },
      contents: toGeminiContents(messages),
      generationConfig: {
        temperature: 0.7,
        maxOutputTokens: 2048,
      },
    }),
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error('Gemini request failed');
    error.status = response.status;
    error.providerStatus = payload?.error?.status;
    error.providerMessage = typeof payload?.error?.message === 'string'
      ? payload.error.message.slice(0, 300)
      : undefined;
    throw error;
  }

  const text = payload?.candidates?.[0]?.content?.parts
    ?.filter((part) => typeof part.text === 'string')
    .map((part) => part.text)
    .join('')
    .trim();

  if (!text) {
    const error = new Error('Gemini returned no text');
    error.code = payload?.promptFeedback?.blockReason || 'EMPTY_RESPONSE';
    throw error;
  }

  return { text, model: payload.modelVersion || model };
}

function isTemporaryUnavailable(error) {
  return error?.status === 503 || error?.providerStatus === 'UNAVAILABLE';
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
      console.warn('gemini_retry_after_unavailable', { model, nextAttempt: attempt + 2 });
      await wait(700, signal);
    }
  }
  throw lastError;
}

export async function generateGeminiReply(messages, signal) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    const error = new Error('AI service is not configured');
    error.code = 'AI_NOT_CONFIGURED';
    throw error;
  }

  try {
    return await requestWithRetry(GEMINI_MODEL, apiKey, messages, signal);
  } catch (error) {
    if (!isTemporaryUnavailable(error)) throw error;

    if (!GEMINI_FALLBACK_MODEL || GEMINI_FALLBACK_MODEL === GEMINI_MODEL) {
      throw error;
    }

    console.warn('gemini_primary_unavailable_using_fallback', {
      primaryModel: GEMINI_MODEL,
      fallbackModel: GEMINI_FALLBACK_MODEL,
    });

    try {
      return await requestWithRetry(GEMINI_FALLBACK_MODEL, apiKey, messages, signal);
    } catch (fallbackError) {
      fallbackError.primaryProviderStatus = error?.providerStatus;
      fallbackError.primaryProviderMessage = error?.providerMessage;
      throw fallbackError;
    }
  }
}
