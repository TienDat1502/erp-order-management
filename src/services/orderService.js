export const ORDER_STATUS = {
  NEW: 'Mới',
  DELIVERED: 'Đã giao',
  CANCELLED: 'Hủy',
};

const ALLOWED_NEXT_STATUSES = [ORDER_STATUS.DELIVERED, ORDER_STATUS.CANCELLED];

export class AppError extends Error {
  constructor(statusCode, message) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
  }
}

function roundTo2(value) {
  return Math.round(value * 100) / 100;
}

function parsePositiveNumber(rawValue, fieldLabel) {
  if (rawValue === null || rawValue === undefined || rawValue === '' || typeof rawValue === 'boolean') {
    throw new AppError(400, `${fieldLabel} phải là số lớn hơn 0.`);
  }
  const num = Number(rawValue);
  if (!Number.isFinite(num) || num <= 0) {
    throw new AppError(400, `${fieldLabel} phải lớn hơn 0.`);
  }
  const rounded = roundTo2(num);
  if (rounded <= 0) {
    throw new AppError(400, `${fieldLabel} quá nhỏ, phải lớn hơn 0.`);
  }
  return rounded;
}

function parseNonEmptyString(rawValue, fieldLabel) {
  if (typeof rawValue !== 'string' || rawValue.trim().length === 0) {
    throw new AppError(400, `${fieldLabel} không được để trống.`);
  }
  return rawValue.trim();
}

function parseOrderId(rawId) {
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0) {
    throw new AppError(400, 'ID đơn hàng không hợp lệ.');
  }
  return id;
}

function validateOrderPayload(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new AppError(400, 'Dữ liệu gửi lên không hợp lệ.');
  }

  const customer_name = parseNonEmptyString(payload.customer_name, 'Khách hàng');
  const item_name = parseNonEmptyString(payload.item_name, 'Mặt hàng');
  const quantity = parsePositiveNumber(payload.quantity, 'Số lượng');
  const unit_price = parsePositiveNumber(payload.unit_price, 'Đơn giá');

  // Thành tiền luôn do server tự tính
  const total_amount = roundTo2(quantity * unit_price);

  return {
    customer_name,
    item_name,
    quantity,
    unit_price,
    total_amount,
  };
}

export function createOrderService(orderRepo) {
  return {
    async listOrders() {
      return orderRepo.findAll();
    },

    async getOrderById(rawId) {
      const id = parseOrderId(rawId);
      const order = await orderRepo.findById(id);
      if (!order) {
        throw new AppError(404, 'Không tìm thấy đơn hàng.');
      }
      return order;
    },

    async createOrder(payload) {
      const validData = validateOrderPayload(payload);
      return orderRepo.create({
        ...validData,
        status: ORDER_STATUS.NEW,
      });
    },

    async updateOrder(rawId, payload) {
      const id = parseOrderId(rawId);
      const existing = await orderRepo.findById(id);
      if (!existing) {
        throw new AppError(404, 'Không tìm thấy đơn hàng.');
      }
      if (existing.status !== ORDER_STATUS.NEW) {
        throw new AppError(409, 'Đơn hàng đã giao hoặc đã hủy, không thể sửa.');
      }

      const validData = validateOrderPayload(payload);
      const updated = await orderRepo.update(id, validData);
      if (!updated) {
        throw new AppError(409, 'Đơn hàng đã thay đổi trạng thái, không thể sửa.');
      }
      return updated;
    },

    async changeOrderStatus(rawId, nextStatus) {
      const id = parseOrderId(rawId);
      if (!ALLOWED_NEXT_STATUSES.includes(nextStatus)) {
        throw new AppError(400, 'Trạng thái mới chỉ có thể là "Đã giao" hoặc "Hủy".');
      }

      const existing = await orderRepo.findById(id);
      if (!existing) {
        throw new AppError(404, 'Không tìm thấy đơn hàng.');
      }
      if (existing.status !== ORDER_STATUS.NEW) {
        throw new AppError(409, 'Đơn hàng đã giao hoặc đã hủy, không thể đổi trạng thái.');
      }

      const updated = await orderRepo.updateStatus(id, nextStatus);
      if (!updated) {
        throw new AppError(409, 'Đơn hàng đã thay đổi trạng thái trước đó.');
      }
      return updated;
    },

    async getDailyRevenueReport() {
      return orderRepo.getDailyRevenue();
    },
  };
}
