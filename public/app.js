const alertBox = document.getElementById('alert-box');
const orderForm = document.getElementById('order-form');
const formTitle = document.getElementById('form-title');
const orderIdInput = document.getElementById('order-id');
const customerNameInput = document.getElementById('customer-name');
const itemNameInput = document.getElementById('item-name');
const quantityInput = document.getElementById('quantity');
const unitPriceInput = document.getElementById('unit-price');
const previewTotalEl = document.getElementById('preview-total');
const submitBtn = document.getElementById('submit-btn');
const cancelEditBtn = document.getElementById('cancel-edit-btn');
const refreshBtn = document.getElementById('refresh-btn');
const ordersTbody = document.getElementById('orders-tbody');
const reportTbody = document.getElementById('report-tbody');

function formatCurrency(amount) {
  return `${Number(amount || 0).toLocaleString('vi-VN')} ₫`;
}

function formatDateTime(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function showAlert(message, type = 'success') {
  alertBox.textContent = message;
  alertBox.className = `alert ${type}`;
}

function clearAlert() {
  alertBox.textContent = '';
  alertBox.className = 'alert hidden';
}

function updatePreviewTotal() {
  const qty = Number(quantityInput.value);
  const price = Number(unitPriceInput.value);
  if (Number.isFinite(qty) && qty > 0 && Number.isFinite(price) && price > 0) {
    previewTotalEl.textContent = formatCurrency(Math.round(qty * price * 100) / 100);
  } else {
    previewTotalEl.textContent = '0 ₫';
  }
}

function resetForm() {
  orderIdInput.value = '';
  orderForm.reset();
  formTitle.textContent = 'Tạo đơn hàng mới';
  submitBtn.textContent = 'Tạo đơn';
  cancelEditBtn.classList.add('hidden');
  updatePreviewTotal();
}

function startEditOrder(order) {
  clearAlert();
  orderIdInput.value = String(order.id);
  customerNameInput.value = order.customer_name;
  itemNameInput.value = order.item_name;
  quantityInput.value = String(order.quantity);
  unitPriceInput.value = String(order.unit_price);
  formTitle.textContent = `Sửa đơn hàng #${order.id}`;
  submitBtn.textContent = 'Lưu thay đổi';
  cancelEditBtn.classList.remove('hidden');
  updatePreviewTotal();
  customerNameInput.focus();
}

function createStatusBadge(status) {
  const span = document.createElement('span');
  span.classList.add('badge');
  span.textContent = status;

  if (status === 'Mới') {
    span.classList.add('badge-new');
  } else if (status === 'Đã giao') {
    span.classList.add('badge-delivered');
  } else {
    span.classList.add('badge-cancelled');
  }
  return span;
}

function createCell(text, className = '') {
  const td = document.createElement('td');
  if (className) td.className = className;
  td.textContent = text;
  return td;
}

async function apiRequest(url, options = {}) {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(body.error || 'Có lỗi xảy ra.');
  }
  return body.data;
}

function renderOrders(orders) {
  ordersTbody.innerHTML = '';

  if (!orders.length) {
    const tr = document.createElement('tr');
    const td = createCell('Chưa có đơn hàng nào.', 'empty');
    td.colSpan = 10;
    tr.appendChild(td);
    ordersTbody.appendChild(tr);
    return;
  }

  for (const order of orders) {
    const tr = document.createElement('tr');

    tr.appendChild(createCell(`#${order.id}`));
    tr.appendChild(createCell(order.customer_name));
    tr.appendChild(createCell(order.item_name));
    tr.appendChild(createCell(Number(order.quantity).toLocaleString('vi-VN'), 'num'));
    tr.appendChild(createCell(formatCurrency(order.unit_price), 'num'));
    tr.appendChild(createCell(formatCurrency(order.total_amount), 'num'));

    const statusTd = document.createElement('td');
    statusTd.appendChild(createStatusBadge(order.status));
    tr.appendChild(statusTd);

    tr.appendChild(createCell(formatDateTime(order.created_at)));
    tr.appendChild(createCell(order.delivered_at ? formatDateTime(order.delivered_at) : '—'));

    const actionTd = document.createElement('td');
    if (order.status === 'Mới') {
      const wrap = document.createElement('div');
      wrap.className = 'actions-cell';

      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'btn btn-secondary btn-sm';
      editBtn.textContent = 'Sửa';
      editBtn.addEventListener('click', () => startEditOrder(order));

      const deliverBtn = document.createElement('button');
      deliverBtn.type = 'button';
      deliverBtn.className = 'btn btn-success btn-sm';
      deliverBtn.textContent = 'Đã giao';
      deliverBtn.addEventListener('click', () => handleStatusChange(order.id, 'Đã giao'));

      const cancelBtn = document.createElement('button');
      cancelBtn.type = 'button';
      cancelBtn.className = 'btn btn-danger btn-sm';
      cancelBtn.textContent = 'Hủy';
      cancelBtn.addEventListener('click', () => handleStatusChange(order.id, 'Hủy'));

      wrap.append(editBtn, deliverBtn, cancelBtn);
      actionTd.appendChild(wrap);
    } else {
      const locked = document.createElement('span');
      locked.className = 'locked-text';
      locked.textContent = 'Đã khóa';
      actionTd.appendChild(locked);
    }

    tr.appendChild(actionTd);
    ordersTbody.appendChild(tr);
  }
}

function renderReport(rows) {
  reportTbody.innerHTML = '';

  if (!rows.length) {
    const tr = document.createElement('tr');
    const td = createCell('Chưa có đơn hàng Đã giao nào.', 'empty');
    td.colSpan = 3;
    tr.appendChild(td);
    reportTbody.appendChild(tr);
    return;
  }

  for (const row of rows) {
    const tr = document.createElement('tr');
    tr.appendChild(createCell(row.delivered_date));
    tr.appendChild(createCell(String(row.order_count), 'num'));
    tr.appendChild(createCell(formatCurrency(row.total_revenue), 'num'));
    reportTbody.appendChild(tr);
  }
}

async function loadAllData() {
  try {
    const [orders, reportRows] = await Promise.all([
      apiRequest('/api/orders'),
      apiRequest('/api/reports/daily-revenue'),
    ]);
    renderOrders(orders);
    renderReport(reportRows);
  } catch (err) {
    showAlert(err.message, 'error');
  }
}

async function handleStatusChange(orderId, nextStatus) {
  clearAlert();
  try {
    await apiRequest(`/api/orders/${orderId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status: nextStatus }),
    });
    if (orderIdInput.value === String(orderId)) {
      resetForm();
    }
    showAlert(`Đã chuyển đơn #${orderId} sang trạng thái "${nextStatus}".`, 'success');
    await loadAllData();
  } catch (err) {
    showAlert(err.message, 'error');
  }
}

orderForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  clearAlert();

  const editingId = orderIdInput.value;
  const payload = {
    customer_name: customerNameInput.value,
    item_name: itemNameInput.value,
    quantity: Number(quantityInput.value),
    unit_price: Number(unitPriceInput.value),
  };

  try {
    if (editingId) {
      await apiRequest(`/api/orders/${editingId}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      showAlert(`Đã cập nhật đơn hàng #${editingId}.`, 'success');
    } else {
      const created = await apiRequest('/api/orders', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      showAlert(`Đã tạo đơn hàng #${created.id} ở trạng thái "Mới".`, 'success');
    }
    resetForm();
    await loadAllData();
  } catch (err) {
    showAlert(err.message, 'error');
  }
});

quantityInput.addEventListener('input', updatePreviewTotal);
unitPriceInput.addEventListener('input', updatePreviewTotal);
cancelEditBtn.addEventListener('click', () => {
  clearAlert();
  resetForm();
});
refreshBtn.addEventListener('click', () => {
  clearAlert();
  loadAllData();
});

loadAllData();
