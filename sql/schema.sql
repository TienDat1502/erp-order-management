CREATE DATABASE IF NOT EXISTS erp_orders
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE erp_orders;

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
);
