(function () {
  const CART_STORAGE_KEY = 'telmovil.store.cart.v1';
  // Se configura cuando el negocio indique el número internacional de WhatsApp.
  const cartModal = document.getElementById('cart-modal');
  const cartDialog = cartModal?.querySelector('[role="dialog"]');
  const cartItemsEl = document.getElementById('cart-items');
  const cartCountEl = document.getElementById('cart-count');
  const cartTotalEl = document.getElementById('cart-total');
  const cartMessageEl = document.getElementById('cart-message');
  const checkoutForm = document.getElementById('checkout-form');
  const startCheckoutButton = document.getElementById('start-checkout');
  const addressField = document.getElementById('delivery-address-field');
  const confirmation = document.getElementById('order-confirmation');
  const trackerModal = document.getElementById('order-tracker-modal');
  const trackerDialog = trackerModal?.querySelector('[role="dialog"]');
  const trackerForm = document.getElementById('order-lookup-form');
  const trackerFeedback = document.getElementById('order-tracker-feedback');
  const trackerResult = document.getElementById('order-tracker-result');
  const trackerTransferPanel = document.getElementById('tracker-transfer-panel');
  const trackerVoucherForm = document.getElementById('tracker-voucher-form');
  const trackerVoucherInput = document.getElementById('tracker-voucher');
  let products = Array.isArray(window.TelmovilProducts) ? window.TelmovilProducts : [];
  let cart = [];
  let closeTimer;

  try {
    const saved = JSON.parse(localStorage.getItem(CART_STORAGE_KEY) || '[]');
    if (Array.isArray(saved)) {
      cart = saved.filter((item) => item && typeof item.id === 'string' && Number.isInteger(item.quantity) && item.quantity > 0);
    }
  } catch (error) {
    console.warn('No se pudo restaurar el carrito.', error);
  }

  function productById(id) {
    return products.find((product) => String(product.id) === String(id));
  }

  function saveCart() {
    try { localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart)); }
    catch (error) { console.warn('No se pudo guardar el carrito.', error); }
  }

  function cartTotal() {
    return cart.reduce((sum, item) => sum + (Number(productById(item.id)?.price) || 0) * item.quantity, 0);
  }

  function renderCart() {
    const itemCount = cart.reduce((sum, item) => sum + item.quantity, 0);
    if (cartCountEl) cartCountEl.textContent = String(itemCount);
    if (cartItemsEl) {
      cartItemsEl.replaceChildren();
      const visibleItems = cart.filter((item) => productById(item.id));
      if (!visibleItems.length) {
        const empty = document.createElement('p');
        empty.className = 'py-12 text-center font-body text-body-md text-light-on-surface-variant';
        empty.textContent = 'Tu carrito está vacío.';
        cartItemsEl.append(empty);
      }
      visibleItems.forEach((item) => {
        const product = productById(item.id);
        const safeName = window.TelmovilCatalog.escapeHtml(product.name);
        const safeImage = window.TelmovilCatalog.escapeHtml(product.image || '');
        const safeId = window.TelmovilCatalog.escapeHtml(String(item.id));
        const row = document.createElement('article');
        row.className = 'flex gap-3 border-b border-light-outline-variant pb-4';
        row.innerHTML = `
          <img src="${safeImage}" alt="${safeName}" class="h-20 w-20 rounded-md object-cover bg-light-surface-container-low">
          <div class="min-w-0 flex-1">
            <p class="truncate font-body text-title-sm text-light-on-surface">${safeName}</p>
            <p class="mt-1 font-headline text-title-sm text-light-on-surface">$${Number(product.price).toFixed(2)}</p>
            <div class="mt-2 flex items-center gap-2">
              <button type="button" data-cart-action="decrease" data-product-id="${safeId}" aria-label="Quitar una unidad de ${safeName}" class="h-8 w-8 rounded-full border border-light-outline-variant">−</button>
              <span class="min-w-5 text-center font-body text-body-sm tabular-nums">${item.quantity}</span>
              <button type="button" data-cart-action="increase" data-product-id="${safeId}" aria-label="Agregar una unidad de ${safeName}" class="h-8 w-8 rounded-full border border-light-outline-variant" ${item.quantity >= Number(product.stock) ? 'disabled' : ''}>+</button>
              <button type="button" data-cart-action="remove" data-product-id="${safeId}" class="ml-auto font-label text-label-sm text-light-error">Quitar</button>
            </div>
          </div>`;
        cartItemsEl.append(row);
      });
    }
    if (cartTotalEl) cartTotalEl.textContent = `$${cartTotal().toFixed(2)}`;
    if (startCheckoutButton) startCheckoutButton.disabled = cart.length === 0;
    saveCart();
  }

  function openCart() {
    if (!cartModal || !cartDialog) return;
    window.clearTimeout(closeTimer);
    renderCart();
    confirmation?.classList.add('hidden');
    checkoutForm?.classList.add('hidden');
    if (checkoutForm) checkoutForm.style.display = 'none';
    cartItemsEl?.classList.remove('hidden');
    startCheckoutButton?.classList.remove('hidden');
    cartModal.classList.remove('hidden');
    cartModal.classList.add('flex');
    cartModal.setAttribute('aria-hidden', 'false');
    document.getElementById('open-cart')?.setAttribute('aria-expanded', 'true');
    document.body.classList.add('overflow-hidden');
    requestAnimationFrame(() => cartDialog.classList.remove('translate-x-full'));
    cartDialog.focus();
  }

  function closeCart() {
    if (!cartModal || !cartDialog) return;
    cartDialog.classList.add('translate-x-full');
    cartModal.setAttribute('aria-hidden', 'true');
    document.getElementById('open-cart')?.setAttribute('aria-expanded', 'false');
    document.body.classList.remove('overflow-hidden');
    window.clearTimeout(closeTimer);
    closeTimer = window.setTimeout(() => {
      cartModal.classList.add('hidden');
      cartModal.classList.remove('flex');
    }, 300);
  }

  function validateStock() {
    return cart.every((item) => {
      const product = productById(item.id);
      return product && Number(product.stock) >= item.quantity;
    });
  }

  document.getElementById('open-cart')?.addEventListener('click', openCart);
  cartModal?.querySelectorAll('[data-close-cart]').forEach((button) => button.addEventListener('click', closeCart));
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && cartModal && !cartModal.classList.contains('hidden')) closeCart();
  });

  document.getElementById('back-to-cart')?.addEventListener('click', () => {
    checkoutForm?.classList.add('hidden');
    if (checkoutForm) checkoutForm.style.display = 'none';
    cartItemsEl?.classList.remove('hidden');
    startCheckoutButton?.classList.remove('hidden');
  });

  startCheckoutButton?.addEventListener('click', () => {
    if (!cart.length) return;
    if (!validateStock()) {
      cartMessageEl.textContent = 'La disponibilidad cambió. Ajusta las cantidades antes de continuar.';
      return;
    }
    cartItemsEl?.classList.add('hidden');
    startCheckoutButton.classList.add('hidden');
    if (checkoutForm) {
      checkoutForm.classList.remove('hidden');
      checkoutForm.style.display = 'flex';
    }
    cartMessageEl.textContent = '';
    checkoutForm?.querySelector('input[name="customer_name"]')?.focus();
  });

  cartModal?.addEventListener('click', (event) => {
    const button = event.target.closest('[data-cart-action]');
    if (!button) return;
    const item = cart.find((entry) => entry.id === button.dataset.productId);
    const product = productById(button.dataset.productId);
    if (!item || !product) return;
    cartMessageEl.textContent = '';
    if (button.dataset.cartAction === 'increase') {
      if (item.quantity >= Number(product.stock)) {
        cartMessageEl.textContent = 'No hay más unidades disponibles de este producto.';
        return;
      }
      item.quantity += 1;
    } else if (button.dataset.cartAction === 'decrease') {
      item.quantity -= 1;
      if (item.quantity <= 0) cart = cart.filter((entry) => entry.id !== item.id);
    } else if (button.dataset.cartAction === 'remove') {
      cart = cart.filter((entry) => entry.id !== item.id);
    }
    renderCart();
  });

  document.addEventListener('click', (event) => {
    const button = event.target.closest('.add-to-bag-btn');
    if (!button) return;
    const product = productById(button.dataset.addToBag);
    if (!product) return;
    const item = cart.find((entry) => entry.id === String(product.id));
    if (Number(product.stock) <= 0 || (item && item.quantity >= Number(product.stock))) {
      cartMessageEl.textContent = 'No hay más unidades disponibles de este producto.';
      openCart();
      return;
    }
    if (item) item.quantity += 1;
    else cart.push({ id: String(product.id), quantity: 1 });
    cartMessageEl.textContent = `${product.name} se agregó al carrito.`;
    renderCart();
    if (button.id === 'detail-add-to-bag') {
      document.querySelector('[data-close-product-modal]')?.click();
    }
  });

  checkoutForm?.querySelectorAll('input[name="payment_method"]').forEach((radio) => {
    radio.addEventListener('change', () => {
      const pickup = radio.checked && radio.value === 'pickup_cash';
      if (pickup) {
        addressField?.classList.add('hidden');
        const address = checkoutForm.elements.delivery_address;
        if (address) address.required = false;
      } else if (radio.checked) {
        addressField?.classList.remove('hidden');
        const address = checkoutForm.elements.delivery_address;
        if (address) address.required = true;
      }
    });
  });

  checkoutForm?.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!validateStock()) {
      cartMessageEl.textContent = 'La disponibilidad cambió. Ajusta las cantidades antes de enviar el pedido.';
      return;
    }
    const supabase = window.telmovilSupabase;
    if (!supabase) {
      cartMessageEl.textContent = 'No se pudo conectar con el sistema de pedidos. Inténtalo de nuevo más tarde.';
      return;
    }
    const data = new FormData(checkoutForm);
    const payment = String(data.get('payment_method') || '');
    const submitButton = checkoutForm.querySelector('[type="submit"]');
    if (submitButton) submitButton.disabled = true;
    cartMessageEl.textContent = 'Enviando la solicitud…';
    try {
      const orderId = crypto.randomUUID();
      const orderItems = cart.map((item) => {
        const product = productById(item.id);
        return {
          product_id: String(product.id),
          name: product.name,
          quantity: item.quantity,
          unit_price: Number(product.price),
          line_total: Number(product.price) * item.quantity
        };
      });
      const order = {
        id: orderId,
        customer_name: String(data.get('customer_name') || '').trim(),
        customer_id: String(data.get('customer_id') || '').trim(),
        customer_phone: String(data.get('customer_phone') || '').trim(),
        delivery_address: payment === 'pickup_cash' ? '' : String(data.get('delivery_address') || '').trim(),
        payment_method: payment,
        items: orderItems,
        total: cartTotal(),
        voucher_path: null
      };
      const { error } = await supabase.from('store_orders').insert(order);
      if (error) throw error;

      cart = [];
      renderCart();
      const customerPhone = String(data.get('customer_phone') || '').trim();
      checkoutForm.reset();
      addressField?.classList.remove('hidden');
      if (checkoutForm.elements.delivery_address) checkoutForm.elements.delivery_address.required = true;
      checkoutForm.classList.add('hidden');
      checkoutForm.style.display = 'none';
      confirmation?.classList.remove('hidden');
      const code = document.getElementById('order-confirmation-code');
      if (code) code.textContent = orderId;
      const trackButton = document.getElementById('track-new-order');
      if (trackButton) {
        trackButton.dataset.orderId = orderId;
        trackButton.dataset.customerPhone = customerPhone;
      }
      const hint = document.getElementById('order-confirmation-hint');
      if (hint) hint.textContent = payment === 'transfer'
        ? 'Guarda el folio. No transfieras todavía: primero confirmaremos que el producto está disponible.'
        : 'Guarda el folio y consúltalo para ver cuándo se confirma la disponibilidad.';
      cartMessageEl.textContent = '';
    } catch (error) {
      console.error('No se pudo enviar la solicitud de compra.', error);
      cartMessageEl.textContent = error.message || 'No se pudo enviar el pedido. Inténtalo de nuevo.';
    } finally {
      if (submitButton) submitButton.disabled = false;
    }
  });
  let trackerPolling;
  let lastTrackedOrder = null;

  function openOrderTracker(orderId = '', customerPhone = '') {
    if (!trackerModal || !trackerDialog) return;
    window.clearInterval(trackerPolling);
    trackerResult?.classList.add('hidden');
    trackerTransferPanel?.classList.add('hidden');
    trackerFeedback.textContent = '';
    document.getElementById('lookup-order-id').value = orderId;
    document.getElementById('lookup-order-phone').value = customerPhone;
    trackerModal.classList.remove('hidden');
    trackerModal.classList.add('flex');
    trackerModal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('overflow-hidden');
    trackerDialog.focus();
  }

  function closeOrderTracker() {
    if (!trackerModal) return;
    trackerModal.classList.add('hidden');
    trackerModal.classList.remove('flex');
    trackerModal.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('overflow-hidden');
    window.clearInterval(trackerPolling);
  }

  async function refreshTrackedOrder() {
    const orderId = document.getElementById('lookup-order-id')?.value.trim();
    const phone = document.getElementById('lookup-order-phone')?.value.trim();
    if (!orderId || !phone) return;
    const supabase = window.telmovilSupabase;
    if (!supabase) throw new Error('No se pudo conectar con el sistema de pedidos.');
    const { data, error } = await supabase.rpc('get_store_order_status', {
      p_order_id: orderId,
      p_customer_phone: phone
    });
    if (error) throw error;
    const order = Array.isArray(data) ? data[0] : data;
    if (!order) throw new Error('No encontramos un pedido con ese folio y teléfono. Revisa los datos.');
    lastTrackedOrder = order;

    const statusLabels = {
      pending_stock: 'Estamos confirmando que el producto esté disponible. No transfieras todavía.',
      awaiting_payment: 'Producto disponible. Puedes realizar la transferencia y subir el comprobante aquí.',
      payment_review: 'Recibimos el comprobante. Administración está verificando el pago.',
      approved: 'Pedido aprobado. La persona encargada se comunicará contigo para coordinar la entrega.',
      rejected: 'El pedido fue rechazado. Comunícate con Telmovil para más información.'
    };
    trackerResult.replaceChildren();
    trackerResult.classList.remove('hidden');
    const title = document.createElement('h3');
    title.className = 'font-headline text-title-md uppercase text-light-on-surface';
    title.textContent = `Pedido ${order.order_id}`;
    const status = document.createElement('p');
    status.className = 'mt-2 font-body text-body-md text-light-on-surface-variant';
    status.textContent = statusLabels[order.order_status] || 'Estado del pedido actualizado.';
    const total = document.createElement('p');
    total.className = 'mt-2 font-label text-label-md text-light-on-surface';
    total.textContent = `Total: $${Number(order.total).toFixed(2)}`;
    const items = document.createElement('ul');
    items.className = 'mt-2 list-disc pl-5 font-body text-body-sm text-light-on-surface-variant';
    (Array.isArray(order.items) ? order.items : []).forEach((item) => {
      const line = document.createElement('li');
      line.textContent = `${item.name} × ${item.quantity}`;
      items.append(line);
    });
    trackerResult.append(title, status, total, items);
    trackerTransferPanel?.classList.toggle('hidden', !(order.payment_method === 'transfer' && order.order_status === 'awaiting_payment'));
    trackerFeedback.textContent = '';
  }

  document.getElementById('open-order-tracker')?.addEventListener('click', () => openOrderTracker());
  document.getElementById('track-new-order')?.addEventListener('click', (event) => {
    const button = event.currentTarget;
    closeCart();
    openOrderTracker(button.dataset.orderId, button.dataset.customerPhone);
    trackerForm?.requestSubmit();
  });
  trackerModal?.querySelectorAll('[data-close-order-tracker]').forEach((button) => button.addEventListener('click', closeOrderTracker));
  trackerForm?.addEventListener('submit', async (event) => {
    event.preventDefault();
    trackerFeedback.textContent = 'Consultando pedido…';
    try {
      await refreshTrackedOrder();
      window.clearInterval(trackerPolling);
      trackerPolling = window.setInterval(() => refreshTrackedOrder().catch((error) => {
        trackerFeedback.textContent = error.message;
      }), 15000);
    } catch (error) {
      trackerResult?.classList.add('hidden');
      trackerTransferPanel?.classList.add('hidden');
      trackerFeedback.textContent = error.message || 'No se pudo consultar el pedido.';
    }
  });
  trackerVoucherForm?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const file = trackerVoucherInput?.files?.[0];
    if (!lastTrackedOrder || lastTrackedOrder.order_status !== 'awaiting_payment') return;
    if (!file || !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) {
      trackerFeedback.textContent = 'Adjunta una imagen JPG, PNG o WebP de máximo 5 MB.';
      return;
    }
    const button = trackerVoucherForm.querySelector('[type="submit"]');
    if (button) button.disabled = true;
    trackerFeedback.textContent = 'Subiendo el comprobante…';
    try {
      const extension = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }[file.type];
      const path = `${lastTrackedOrder.order_id}/${crypto.randomUUID()}.${extension}`;
      const { error: uploadError } = await window.telmovilSupabase.storage
        .from('payment-vouchers')
        .upload(path, file, { contentType: file.type, upsert: false });
      if (uploadError) throw uploadError;
      const { data, error } = await window.telmovilSupabase.rpc('submit_store_order_voucher', {
        p_order_id: lastTrackedOrder.order_id,
        p_customer_phone: document.getElementById('lookup-order-phone').value.trim(),
        p_voucher_path: path
      });
      if (error) throw error;
      if (data !== true) throw new Error('No se pudo asociar el comprobante. Vuelve a consultar el pedido.');
      trackerVoucherForm.reset();
      trackerFeedback.textContent = 'Comprobante enviado. Administración lo revisará.';
      await refreshTrackedOrder();
    } catch (error) {
      trackerFeedback.textContent = error.message || 'No se pudo enviar el comprobante.';
    } finally {
      if (button) button.disabled = false;
    }
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && trackerModal && !trackerModal.classList.contains('hidden')) closeOrderTracker();
  });

  window.addEventListener('telmovil:catalog-ready', (event) => {
    products = Array.isArray(event.detail) ? event.detail : [];
    cart = cart.filter((item) => productById(item.id));
    renderCart();
  });
  renderCart();
})();
