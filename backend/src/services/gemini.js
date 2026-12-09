const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-3.8-flash';
const GEMINI_ENDPOINT = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;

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

export async function generateGeminiReply(messages, signal) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    const error = new Error('AI service is not configured');
    error.code = 'AI_NOT_CONFIGURED';
    throw error;
  }

  const response = await fetch(`${GEMINI_ENDPOINT}?key=${encodeURIComponent(apiKey)}`, {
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

  return { text, model: payload.modelVersion || GEMINI_MODEL };
}
