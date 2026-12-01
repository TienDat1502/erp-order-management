import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { AppError, createOrderService } from './services/orderService.js';
import { createOrderRoutes } from './routes/orders.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const publicDir = path.resolve(__dirname, '../public');

export function createApp(orderRepo) {
  const app = express();
  const orderService = createOrderService(orderRepo);

  app.use(express.json());
  app.use(express.static(publicDir));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.use('/api', createOrderRoutes(orderService));

  // Xử lý lỗi chung
  app.use((err, _req, res, _next) => {
    if (err instanceof AppError) {
      return res.status(err.statusCode).json({ error: err.message });
    }
    if (err?.type === 'entity.parse.failed') {
      return res.status(400).json({ error: 'JSON gửi lên không đúng định dạng.' });
    }
    console.error(err);
    return res.status(500).json({ error: 'Lỗi hệ thống.' });
  });

  return app;
}
