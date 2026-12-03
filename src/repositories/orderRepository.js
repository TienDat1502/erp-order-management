export function createMysqlOrderRepository(pool) {
  return {
    async findAll() {
      const [rows] = await pool.query(
        `SELECT id, customer_name, item_name, quantity, unit_price, total_amount, status, delivered_at, created_at, updated_at
         FROM orders
         ORDER BY id DESC`
      );
      return rows;
    },

    async findById(id) {
      const [rows] = await pool.query(
        `SELECT id, customer_name, item_name, quantity, unit_price, total_amount, status, delivered_at, created_at, updated_at
         FROM orders
         WHERE id = ?`,
        [id]
      );
      return rows[0] || null;
    },

    async create({ customer_name, item_name, quantity, unit_price, total_amount, status }) {
      const [result] = await pool.query(
        `INSERT INTO orders (customer_name, item_name, quantity, unit_price, total_amount, status)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [customer_name, item_name, quantity, unit_price, total_amount, status]
      );
      return this.findById(result.insertId);
    },

    async update(id, { customer_name, item_name, quantity, unit_price, total_amount }) {
      const [result] = await pool.query(
        `UPDATE orders
         SET customer_name = ?, item_name = ?, quantity = ?, unit_price = ?, total_amount = ?
         WHERE id = ? AND status = 'Mới'`,
        [customer_name, item_name, quantity, unit_price, total_amount, id]
      );
      if (result.affectedRows === 0) {
        return null;
      }
      return this.findById(id);
    },

    async updateStatus(id, status) {
      const [result] = await pool.query(
        `UPDATE orders
         SET status = ?,
             delivered_at = CASE WHEN ? = 'Đã giao' THEN CURRENT_TIMESTAMP ELSE NULL END
         WHERE id = ? AND status = 'Mới'`,
        [status, status, id]
      );
      if (result.affectedRows === 0) {
        return null;
      }
      return this.findById(id);
    },

    async getDailyRevenue() {
      const [rows] = await pool.query(
        `SELECT
           DATE_FORMAT(CONVERT_TZ(COALESCE(delivered_at, updated_at), @@session.time_zone, '+07:00'), '%Y-%m-%d') AS delivered_date,
           COUNT(*) AS order_count,
           SUM(total_amount) AS total_revenue
         FROM orders
         WHERE status = 'Đã giao'
         GROUP BY DATE_FORMAT(CONVERT_TZ(COALESCE(delivered_at, updated_at), @@session.time_zone, '+07:00'), '%Y-%m-%d')
         ORDER BY delivered_date DESC`
      );
      return rows;
    },
  };
}
