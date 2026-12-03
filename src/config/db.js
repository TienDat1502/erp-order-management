import mysql from 'mysql2/promise';

export function getDbConfig() {
  return {
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'erp_orders',
  };
}

export function createPool() {
  const config = getDbConfig();
  return mysql.createPool({
    host: config.host,
    port: config.port,
    user: config.user,
    password: config.password,
    database: config.database,
    waitForConnections: true,
    connectionLimit: 10,
    decimalNumbers: true,
    timezone: '+07:00',
  });
}

export async function ensureDatabaseAndTable(pool) {
  const config = getDbConfig();
  const safeDbName = config.database.replace(/`/g, '');

  // Tạo database nếu chưa tồn tại (trước khi dùng pool)
  const adminConn = await mysql.createConnection({
    host: config.host,
    port: config.port,
    user: config.user,
    password: config.password,
  });

  try {
    await adminConn.query(
      `CREATE DATABASE IF NOT EXISTS \`${safeDbName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
    );
  } finally {
    await adminConn.end();
  }

  // Tạo bảng orders nếu chưa tồn tại
  await pool.query(`
    CREATE TABLE IF NOT EXISTS orders (
      id INT AUTO_INCREMENT PRIMARY KEY,
      customer_name VARCHAR(255) NOT NULL,
      item_name VARCHAR(255) NOT NULL,
      quantity DECIMAL(12, 2) NOT NULL,
      unit_price DECIMAL(15, 2) NOT NULL,
      total_amount DECIMAL(18, 2) NOT NULL,
      status ENUM('Mới', 'Đã giao', 'Hủy') NOT NULL DEFAULT 'Mới',
      delivered_at TIMESTAMP NULL DEFAULT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      CONSTRAINT chk_orders_quantity_positive CHECK (quantity > 0),
      CONSTRAINT chk_orders_unit_price_positive CHECK (unit_price > 0)
    )
  `);

  // Migration nhẹ cho bảng orders đã tồn tại từ phiên bản trước (chưa có cột delivered_at)
  const [cols] = await pool.query(
    `SELECT COUNT(*) AS cnt
     FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'orders' AND COLUMN_NAME = 'delivered_at'`,
    [safeDbName]
  );

  if (cols[0].cnt === 0) {
    await pool.query(
      `ALTER TABLE orders ADD COLUMN delivered_at TIMESTAMP NULL DEFAULT NULL AFTER status`
    );
    await pool.query(
      `UPDATE orders SET delivered_at = updated_at WHERE status = 'Đã giao' AND delivered_at IS NULL`
    );
  }
}
