import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';

function formatDateVn(isoString) {
  const date = new Date(isoString);
  const vnMs = date.getTime() + 7 * 60 * 60 * 1000;
  return new Date(vnMs).toISOString().slice(0, 10);
}

function createInMemoryOrderRepository() {
  let nextId = 1;
  let orders = [];

  return {
    reset() {
      nextId = 1;
      orders = [];
    },
    seedOrder(order) {
      orders.push({ ...order });
      if (order.id >= nextId) {
        nextId = order.id + 1;
      }
    },
    async findAll() {
      return [...orders].sort((a, b) => b.id - a.id);
    },
    async findById(id) {
      return orders.find((o) => o.id === id) || null;
    },
    async create({ customer_name, item_name, quantity, unit_price, total_amount, status }) {
      const now = new Date().toISOString();
      const order = {
        id: nextId++,
        customer_name,
        item_name,
        quantity,
        unit_price,
        total_amount,
        status,
        delivered_at: null,
        created_at: now,
        updated_at: now,
      };
      orders.push(order);
      return { ...order };
    },
    async update(id, { customer_name, item_name, quantity, unit_price, total_amount }) {
      const order = orders.find((o) => o.id === id && o.status === 'Mới');
      if (!order) return null;
      order.customer_name = customer_name;
      order.item_name = item_name;
      order.quantity = quantity;
      order.unit_price = unit_price;
      order.total_amount = total_amount;
      order.updated_at = new Date().toISOString();
      return { ...order };
    },
    async updateStatus(id, status) {
      const order = orders.find((o) => o.id === id && o.status === 'Mới');
      if (!order) return null;
      const now = new Date().toISOString();
      order.status = status;
      order.delivered_at = status === 'Đã giao' ? now : null;
      order.updated_at = now;
      return { ...order };
    },
    async getDailyRevenue() {
      const grouped = new Map();
      for (const order of orders) {
        if (order.status !== 'Đã giao') continue;
        const day = formatDateVn(order.delivered_at || order.updated_at);
        const current = grouped.get(day) || { delivered_date: day, order_count: 0, total_revenue: 0 };
        current.order_count += 1;
        current.total_revenue = Math.round((current.total_revenue + order.total_amount) * 100) / 100;
        grouped.set(day, current);
      }
      return Array.from(grouped.values()).sort((a, b) => b.delivered_date.localeCompare(a.delivered_date));
    },
  };
}

describe('Order Management API', () => {
  const repo = createInMemoryOrderRepository();
  let server;
  let baseUrl;

  before(async () => {
    const app = createApp(repo);
    await new Promise((resolve) => {
      server = app.listen(0, () => {
        const { port } = server.address();
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });
  });

  after(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  beforeEach(() => {
    repo.reset();
  });

  it('tạo đơn ở trạng thái Mới và server tự tính thành tiền (bỏ qua giá trị giả từ client)', async () => {
    const res = await fetch(`${baseUrl}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customer_name: 'Nguyễn Văn A',
        item_name: 'Chuột không dây',
        quantity: 3,
        unit_price: 250000,
        total_amount: 1,
        status: 'Đã giao',
      }),
    });

    assert.equal(res.status, 201);
    const { data } = await res.json();
    assert.equal(data.status, 'Mới');
    assert.equal(data.total_amount, 750000);
    assert.equal(data.customer_name, 'Nguyễn Văn A');
  });

  it('từ chối khi số lượng hoặc đơn giá <= 0 hoặc thiếu dữ liệu', async () => {
    const invalidPayloads = [
      { customer_name: 'A', item_name: 'B', quantity: 0, unit_price: 10000 },
      { customer_name: 'A', item_name: 'B', quantity: -2, unit_price: 10000 },
      { customer_name: 'A', item_name: 'B', quantity: 2, unit_price: 0 },
      { customer_name: 'A', item_name: 'B', quantity: 2, unit_price: -500 },
      { customer_name: '   ', item_name: 'B', quantity: 2, unit_price: 10000 },
      { customer_name: 'A', item_name: '', quantity: 2, unit_price: 10000 },
    ];

    for (const payload of invalidPayloads) {
      const res = await fetch(`${baseUrl}/api/orders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      assert.equal(res.status, 400);
    }
  });

  it('cho phép sửa đơn khi đang ở trạng thái Mới và tính lại thành tiền', async () => {
    const createRes = await fetch(`${baseUrl}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customer_name: 'Trần B',
        item_name: 'Bàn phím',
        quantity: 1,
        unit_price: 500000,
      }),
    });
    const created = (await createRes.json()).data;

    const updateRes = await fetch(`${baseUrl}/api/orders/${created.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customer_name: 'Trần B (Sửa)',
        item_name: 'Bàn phím cơ',
        quantity: 2,
        unit_price: 600000,
      }),
    });

    assert.equal(updateRes.status, 200);
    const updated = (await updateRes.json()).data;
    assert.equal(updated.customer_name, 'Trần B (Sửa)');
    assert.equal(updated.total_amount, 1200000);
    assert.equal(updated.status, 'Mới');
  });

  it('chặn sửa và đổi trạng thái sau khi đơn đã Đã giao hoặc Hủy', async () => {
    // Đơn 1 -> Đã giao
    const res1 = await fetch(`${baseUrl}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customer_name: 'Khách 1',
        item_name: 'Mặt hàng 1',
        quantity: 2,
        unit_price: 100000,
      }),
    });
    const order1 = (await res1.json()).data;

    const deliverRes = await fetch(`${baseUrl}/api/orders/${order1.id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'Đã giao' }),
    });
    assert.equal(deliverRes.status, 200);
    const delivered = (await deliverRes.json()).data;
    assert.equal(delivered.status, 'Đã giao');
    assert.ok(delivered.delivered_at);

    const editAfterDeliver = await fetch(`${baseUrl}/api/orders/${order1.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customer_name: 'Khách 1 mới',
        item_name: 'Mặt hàng 1',
        quantity: 5,
        unit_price: 100000,
      }),
    });
    assert.equal(editAfterDeliver.status, 409);

    const cancelAfterDeliver = await fetch(`${baseUrl}/api/orders/${order1.id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'Hủy' }),
    });
    assert.equal(cancelAfterDeliver.status, 409);

    // Đơn 2 -> Hủy
    const res2 = await fetch(`${baseUrl}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customer_name: 'Khách 2',
        item_name: 'Mặt hàng 2',
        quantity: 1,
        unit_price: 200000,
      }),
    });
    const order2 = (await res2.json()).data;

    const invalidStatusRes = await fetch(`${baseUrl}/api/orders/${order2.id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'Đang giao' }),
    });
    assert.equal(invalidStatusRes.status, 400);

    const cancelRes = await fetch(`${baseUrl}/api/orders/${order2.id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'Hủy' }),
    });
    assert.equal(cancelRes.status, 200);
    const cancelled = (await cancelRes.json()).data;
    assert.equal(cancelled.status, 'Hủy');
    assert.equal(cancelled.delivered_at, null);

    const deliverAfterCancel = await fetch(`${baseUrl}/api/orders/${order2.id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'Đã giao' }),
    });
    assert.equal(deliverAfterCancel.status, 409);
  });

  it('báo cáo doanh thu theo ngày chỉ tính đơn Đã giao và nhóm theo ngày giao hàng', async () => {
    repo.seedOrder({
      id: 1,
      customer_name: 'A',
      item_name: 'SP1',
      quantity: 2,
      unit_price: 100000,
      total_amount: 200000,
      status: 'Đã giao',
      created_at: '2026-11-30T03:00:00.000Z', // Tạo 10:00 sáng 30/11 giờ VN
      delivered_at: '2026-12-01T05:00:00.000Z', // Giao 12:00 trưa 01/12 giờ VN -> phải tính vào 01/12
      updated_at: '2026-12-01T05:00:00.000Z',
    });
    repo.seedOrder({
      id: 2,
      customer_name: 'B',
      item_name: 'SP2',
      quantity: 1,
      unit_price: 300000,
      total_amount: 300000,
      status: 'Đã giao',
      created_at: '2026-11-30T10:00:00.000Z', // Tạo 17:00 chiều 30/11 giờ VN
      delivered_at: '2026-11-30T11:00:00.000Z', // Giao 18:00 chiều 30/11 giờ VN -> tính vào 30/11
      updated_at: '2026-11-30T11:00:00.000Z',
    });
    repo.seedOrder({
      id: 3,
      customer_name: 'C',
      item_name: 'SP3',
      quantity: 1,
      unit_price: 500000,
      total_amount: 500000,
      status: 'Mới',
      delivered_at: null,
      created_at: '2026-11-30T12:00:00.000Z',
      updated_at: '2026-11-30T12:00:00.000Z',
    });
    repo.seedOrder({
      id: 4,
      customer_name: 'D',
      item_name: 'SP4',
      quantity: 1,
      unit_price: 700000,
      total_amount: 700000,
      status: 'Hủy',
      delivered_at: null,
      created_at: '2026-12-01T02:00:00.000Z',
      updated_at: '2026-12-01T02:30:00.000Z',
    });
    repo.seedOrder({
      id: 5,
      customer_name: 'E',
      item_name: 'SP5',
      quantity: 3,
      unit_price: 150000,
      total_amount: 450000,
      status: 'Đã giao',
      created_at: '2026-12-01T01:00:00.000Z', // Tạo 08:00 sáng 01/12 giờ VN
      delivered_at: '2026-12-01T03:00:00.000Z', // Giao 10:00 sáng 01/12 giờ VN -> tính vào 01/12
      updated_at: '2026-12-01T03:00:00.000Z',
    });

    const res = await fetch(`${baseUrl}/api/reports/daily-revenue`);
    assert.equal(res.status, 200);
    const { data } = await res.json();

    assert.deepEqual(data, [
      { delivered_date: '2026-12-01', order_count: 2, total_revenue: 650000 },
      { delivered_date: '2026-11-30', order_count: 1, total_revenue: 300000 },
    ]);
  });
});
