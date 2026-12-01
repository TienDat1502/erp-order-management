import 'dotenv/config';
import { createPool, ensureDatabaseAndTable } from './config/db.js';
import { createMysqlOrderRepository } from './repositories/orderRepository.js';
import { createApp } from './app.js';

const PORT = Number(process.env.PORT || 3000);

async function start() {
  const pool = createPool();
  await ensureDatabaseAndTable(pool);

  const orderRepo = createMysqlOrderRepository(pool);
  const app = createApp(orderRepo);

  app.listen(PORT, () => {
    console.log(`Server đang chạy tại http://localhost:${PORT}`);
  });
}

start().catch((err) => {
  console.error('Không thể khởi động server:', err.message);
  process.exit(1);
});
