import { Router } from 'express';

export function createOrderRoutes(orderService) {
  const router = Router();

  router.get('/orders', async (_req, res, next) => {
    try {
      const orders = await orderService.listOrders();
      res.json({ data: orders });
    } catch (err) {
      next(err);
    }
  });

  router.get('/orders/:id', async (req, res, next) => {
    try {
      const order = await orderService.getOrderById(req.params.id);
      res.json({ data: order });
    } catch (err) {
      next(err);
    }
  });

  router.post('/orders', async (req, res, next) => {
    try {
      const order = await orderService.createOrder(req.body);
      res.status(201).json({ data: order });
    } catch (err) {
      next(err);
    }
  });

  router.put('/orders/:id', async (req, res, next) => {
    try {
      const order = await orderService.updateOrder(req.params.id, req.body);
      res.json({ data: order });
    } catch (err) {
      next(err);
    }
  });

  router.patch('/orders/:id/status', async (req, res, next) => {
    try {
      const status = req.body?.status;
      const order = await orderService.changeOrderStatus(req.params.id, status);
      res.json({ data: order });
    } catch (err) {
      next(err);
    }
  });

  router.get('/reports/daily-revenue', async (_req, res, next) => {
    try {
      const rows = await orderService.getDailyRevenueReport();
      res.json({ data: rows });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
