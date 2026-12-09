import 'dotenv/config';
import cors from 'cors';
import express from 'express';

const app = express();
const port = Number(process.env.PORT || 10000);
const allowedOrigins = (process.env.FRONTEND_ORIGIN || '*')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(cors({
  origin: allowedOrigins.includes('*') ? true : allowedOrigins,
}));
app.use(express.json({ limit: '1mb' }));

app.get('/', (_request, response) => {
  response.json({ name: 'class-web-backend', status: 'ok', message: 'API is running.' });
});

app.get('/health', (_request, response) => {
  response.json({ ok: true, service: 'class-web-backend' });
});

app.post('/api/chat', (request, response) => {
  const message = typeof request.body?.message === 'string' ? request.body.message.trim() : '';

  if (!message) {
    return response.status(400).json({ ok: false, error: 'message is required' });
  }

  return response.json({
    ok: true,
    reply: 'This backend is ready for the real AI provider. Your message was received.',
    received: message,
  });
});

app.use((_request, response) => {
  response.status(404).json({ ok: false, error: 'Not found' });
});

app.listen(port, '0.0.0.0', () => {
  console.log(`class-web-backend listening on port ${port}`);
});
