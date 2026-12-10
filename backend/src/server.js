import 'dotenv/config';
import cors from 'cors';
import express from 'express';
import { generateGeminiReply } from './services/gemini.js';

const app = express();
const port = Number(process.env.PORT || 10000);
const maxMessageLength = 12000;
const maxHistoryItems = 24;
const requestWindowMs = 60_000;
const maxRequestsPerWindow = 10;
const rateBuckets = new Map();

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
  if (error?.status === 429) return { status: 429, message: 'The AI service is busy. Please try again in a moment.' };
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

app.post('/api/chat', async (request, response) => {
  if (!consumeRateLimit(clientKey(request))) {
    return response.status(429).json({ ok: false, error: 'Too many requests. Please try again shortly.' });
  }

  const messages = normalizeMessages(request.body?.messages);
  if (!messages || messages.at(-1)?.role !== 'user') {
    return response.status(400).json({ ok: false, error: 'A valid conversation ending with a user message is required.' });
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 45_000);

  try {
    const result = await generateGeminiReply(messages, controller.signal);
    return response.json({ ok: true, reply: result.text, model: result.model });
  } catch (error) {
    const safe = publicError(error);
    console.error('chat_request_failed', { status: safe.status, providerStatus: error?.providerStatus, providerMessage: error?.providerMessage, primaryProviderStatus: error?.primaryProviderStatus, primaryProviderMessage: error?.primaryProviderMessage, code: error?.code });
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
