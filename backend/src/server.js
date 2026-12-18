import 'dotenv/config';
import cors from 'cors';
import express from 'express';
import { generateGeminiReply, resolveChatModel, streamGeminiReply } from './services/gemini.js';

const app = express();
const port = Number(process.env.PORT || 10000);
const maxMessageLength = 12000;
const maxHistoryItems = 24;
const requestWindowMs = 60_000;
const maxRequestsPerWindow = 10;
const rateBuckets = new Map();
const rateBucketCleanup = setInterval(() => {
  const cutoff = Date.now() - requestWindowMs;
  for (const [key, times] of rateBuckets) {
    const recent = times.filter((time) => time >= cutoff);
    if (recent.length) rateBuckets.set(key, recent);
    else rateBuckets.delete(key);
  }
}, requestWindowMs);
rateBucketCleanup.unref?.();

const allowedOrigins = (process.env.FRONTEND_ORIGIN || '*')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

app.set('trust proxy', true);
app.use(cors({ origin: allowedOrigins.includes('*') ? true : allowedOrigins }));
app.use(express.json({ limit: '1mb' }));

function clientKey(request) {
  return request.ip || request.socket.remoteAddress || 'unknown';
}

function consumeRateLimit(key) {
  const now = Date.now();
  const recent = (rateBuckets.get(key) || []).filter((time) => now - time < requestWindowMs);
  if (recent.length >= maxRequestsPerWindow) {
    rateBuckets.set(key, recent);
    return false;
  }
  recent.push(now);
  rateBuckets.set(key, recent);
  return true;
}

function normalizeMessages(input) {
  if (!Array.isArray(input) || input.length > maxHistoryItems) return null;
  const normalized = input.map((message) => {
    if (!message || !['user', 'assistant'].includes(message.role) || typeof message.content !== 'string') return null;
    const content = message.content.trim();
    if (!content || content.length > maxMessageLength) return null;
    return { role: message.role, content };
  });
  return normalized.every(Boolean) ? normalized : null;
}

function publicError(error) {
  if (error?.code === 'AI_NOT_CONFIGURED') return { status: 503, message: 'AI service is temporarily unavailable.' };
  if (error?.status === 429 || error?.providerStatus === 'RESOURCE_EXHAUSTED') return { status: 429, message: 'The AI service is busy. Please try again in a moment.' };
  if (error?.status === 400) return { status: 400, message: 'The message could not be processed.' };
  if (error?.name === 'AbortError') return { status: 504, message: 'The AI response took too long. Please try again.' };
  return { status: 502, message: 'The AI service could not respond right now.' };
}

app.get('/', (_request, response) => {
  response.json({ name: 'class-web-backend', status: 'ok', message: 'API is running.' });
});

app.get('/health', (_request, response) => {
  response.json({ ok: true, service: 'class-web-backend' });
});


app.post('/api/live-token', async (request, response) => {
  if (!consumeRateLimit(`live:${clientKey(request)}`)) {
    return response.status(429).json({ ok: false, error: 'Too many voice sessions. Please wait a moment.' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return response.status(503).json({ ok: false, error: 'Voice service is not configured.' });
  }

  const model = process.env.GEMINI_LIVE_MODEL || 'gemini-live-1';

  try {
    const now = Date.now();
    const tokenResponse = await fetch('https://generativelanguage.googleapis.com/v1alpha/auth_tokens', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({
        uses: 1,
        expireTime: new Date(now + 30 * 60 * 1000).toISOString(),
        newSessionExpireTime: new Date(now + 60 * 1000).toISOString(),
        bidiGenerateContentSetup: {
          model: `models/${model}`,
          generationConfig: {
            responseModalities: ['AUDIO'],
            speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Aoede' } } },
          },
          systemInstruction: {
            parts: [{ text: 'You are arc, a helpful voice assistant inside a modern class website. Speak naturally and warmly in the language the user uses, including Vietnamese. Keep spoken answers clear and reasonably concise. Do not use Markdown in spoken replies. Never guess or use a personal name for the visitor.' }],
          },
          inputAudioTranscription: {},
          outputAudioTranscription: {},
        },
      }),
      signal: AbortSignal.timeout(12_000),
    });

    const payload = await tokenResponse.json().catch(() => ({}));
    if (!tokenResponse.ok || typeof payload.name !== 'string') {
      console.error('gemini_live_token_failed', {
        status: tokenResponse.status,
        providerStatus: payload?.error?.status,
        providerMessage: typeof payload?.error?.message === 'string' ? payload.error.message.slice(0, 240) : undefined,
      });
      return response.status(502).json({ ok: false, error: 'Could not start voice mode. Please try again.' });
    }

    return response.json({ ok: true, token: payload.name, model });
  } catch (error) {
    console.error('gemini_live_token_error', { name: error?.name, message: error?.message?.slice(0, 200) });
    return response.status(502).json({ ok: false, error: 'Could not connect to the voice service.' });
  }
});

app.post('/api/chat', async (request, response) => {
  if (!consumeRateLimit(clientKey(request))) {
    return response.status(429).json({ ok: false, error: 'Too many requests. Please try again shortly.' });
  }

  const messages = normalizeMessages(request.body?.messages);
  if (!messages || messages.at(-1)?.role !== 'user') {
    return response.status(400).json({ ok: false, error: 'A valid conversation ending with a user message is required.' });
  }

  const requestedModel = request.body?.model;
  const model = resolveChatModel(requestedModel);
  const wantsStream = request.body?.stream === true || request.headers.accept?.includes('text/event-stream');

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 45_000);

  try {
    if (wantsStream) {
      response.status(200).set({
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
        'X-Accel-Buffering': 'no',
      });
      response.flushHeaders?.();
      const result = await streamGeminiReply(messages, controller.signal, model, (text) => {
        if (!response.writableEnded) response.write(`data: ${JSON.stringify({ text })}\n\n`);
      });
      if (!response.writableEnded) {
        response.write(`data: ${JSON.stringify({ done: true, model: result.model })}\n\n`);
        response.end();
      }
      return;
    }

    const result = await generateGeminiReply(messages, controller.signal, model);
    return response.json({ ok: true, reply: result.text, model: result.model });
  } catch (error) {
    const safe = publicError(error);
    console.error('chat_request_failed', { status: safe.status, providerStatus: error?.providerStatus, providerMessage: error?.providerMessage, primaryProviderStatus: error?.primaryProviderStatus, primaryProviderMessage: error?.primaryProviderMessage, code: error?.code });
    if (wantsStream) {
      if (!response.headersSent) response.status(safe.status).set('Content-Type', 'text/event-stream; charset=utf-8');
      if (!response.writableEnded) {
        response.write(`data: ${JSON.stringify({ error: safe.message })}\n\n`);
        response.end();
      }
      return;
    }
    return response.status(safe.status).json({ ok: false, error: safe.message });
  } finally {
    clearTimeout(timeout);
  }
});

app.use((_request, response) => {
  response.status(404).json({ ok: false, error: 'Not found' });
});

app.listen(port, '0.0.0.0', () => {
  console.log(`class-web-backend listening on port ${port}`);
});
