(function () {
  const CART_STORAGE_KEY = 'telmovil.store.cart.v1';
  // Se configura cuando el negocio indique el número internacional de WhatsApp.
  const cartModal = document.getElementById('cart-modal');
  const cartDialog = cartModal?.querySelector('[role="dialog"]');
  const cartItemsEl = document.getElementById('cart-items');
  const cartCountEl = document.getElementById('cart-count');
  const cartTotalEl = document.getElementById('cart-total');
  const promoInput = document.getElementById('cart-promo-code');
  const applyPromoButton = document.getElementById('apply-promo-code');
  const promoFeedback = document.getElementById('cart-promo-feedback');
  const discountRow = document.getElementById('cart-discount-row');
  const discountEl = document.getElementById('cart-discount');
  const cartMessageEl = document.getElementById('cart-message');
  const checkoutForm = document.getElementById('checkout-form');
  const startCheckoutButton = document.getElementById('start-checkout');
  const confirmation = document.getElementById('order-confirmation');
  const trackerModal = document.getElementById('order-tracker-modal');
  const trackerDialog = trackerModal?.querySelector('[role="dialog"]');
  const trackerForm = document.getElementById('order-lookup-form');
  const trackerFeedback = document.getElementById('order-tracker-feedback');
  const trackerResult = document.getElementById('order-tracker-result');
  const trackerTransferPanel = document.getElementById('tracker-transfer-panel');
  const fulfillmentPanel = document.getElementById('order-fulfillment-panel');
  const fulfillmentForm = document.getElementById('order-fulfillment-form');
  const fulfillmentStatus = document.getElementById('fulfillment-status');
  const fulfillmentMethod = document.getElementById('fulfillment-method');
  const pickupBranchField = document.getElementById('pickup-branch-field');
  const pickupBranch = document.getElementById('pickup-branch');
  const deliveryAddressField = document.getElementById('delivery-address-field');
  const fulfillmentAddress = document.getElementById('fulfillment-address');
  const trackerVoucherForm = document.getElementById('tracker-voucher-form');
  const trackerVoucherInput = document.getElementById('tracker-voucher');
  const customerAccountModal = document.getElementById('customer-account-modal');
  const customerAccountDialog = customerAccountModal?.querySelector('[role="dialog"]');
  const customerAuthPanel = document.getElementById('customer-auth-panel');
  const customerAuthForm = document.getElementById('customer-auth-form');
  const customerRecoveryPanel = document.getElementById('customer-recovery-panel');
  const customerSessionPanel = document.getElementById('customer-session-panel');
  const customerOrdersPanel = document.getElementById('customer-orders-panel');
  const customerAccountFeedback = document.getElementById('customer-account-feedback');
  const customerOrdersList = document.getElementById('customer-orders-list');
  const customerAccountButtonLabel = document.getElementById('customer-account-button-label');
  let customerUser = null;
  let customerAuthMode = 'login';
  let products = Array.isArray(window.TelmovilProducts) ? window.TelmovilProducts : [];
  let cart = [];
  let appliedPromotion = null;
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

  function discountAmount(subtotal, promotion) {
    if (!promotion || subtotal <= 0) return 0;
    const amount = promotion.type === 'percent' ? subtotal * Number(promotion.value) / 100 : Number(promotion.value);
    return Math.min(subtotal, Math.max(0, amount));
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
        const safeImage = window.TelmovilCatalog.escapeHtml(window.TelmovilCatalog.safeImageUrl(product.image || ''));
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
    const subtotal = cartTotal();
    const discount = discountAmount(subtotal, appliedPromotion);
    if (cartTotalEl) cartTotalEl.textContent = `$${(subtotal - discount).toFixed(2)}`;
    if (discountRow) discountRow.classList.toggle('hidden', !appliedPromotion);
    if (discountRow) discountRow.classList.toggle('flex', Boolean(appliedPromotion));
    if (discountEl) discountEl.textContent = `−$${discount.toFixed(2)}`;
    if (startCheckoutButton) startCheckoutButton.disabled = cart.length === 0;
    saveCart();
  }

  applyPromoButton?.addEventListener('click', async () => {
    const code = String(promoInput?.value || '').trim().toUpperCase();
    const supabase = window.telmovilSupabase;
    if (!code) {
      appliedPromotion = null;
      if (promoFeedback) { promoFeedback.textContent = 'Escribe un código promocional.'; promoFeedback.className = 'mb-3 font-body text-body-sm text-light-error'; }
      renderCart();
      return;
    }
    if (!supabase) return;
    applyPromoButton.disabled = true;
    try {
      const { data, error } = await supabase.from('promotions').select('code,type,value,description').eq('code', code).eq('is_active', true).maybeSingle();
      if (error) throw error;
      if (!data) throw new Error('El código no existe o ya no está activo.');
      appliedPromotion = data;
      promoInput.value = data.code;
      if (promoFeedback) { promoFeedback.textContent = data.description || 'Código aplicado correctamente.'; promoFeedback.className = 'mb-3 font-body text-body-sm text-light-primary'; }
      renderCart();
    } catch (error) {
      appliedPromotion = null;
      if (promoFeedback) { promoFeedback.textContent = error.message || 'No se pudo validar el código.'; promoFeedback.className = 'mb-3 font-body text-body-sm text-light-error'; }
      renderCart();
    } finally { applyPromoButton.disabled = false; }
  });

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
      const customerPhone = String(data.get('customer_phone') || '').trim();
      if (customerPhone.replace(/\D/g, '').length < 5) {
        cartMessageEl.textContent = 'Escribe un número de teléfono válido con al menos 5 dígitos.';
        return;
      }
      const orderItems = cart.map((item) => ({
        product_id: String(item.id),
        quantity: item.quantity
      }));
      const { data: createdRows, error } = await supabase.rpc('create_store_order', {
        p_customer_name: String(data.get('customer_name') || '').trim(),
        p_customer_id: String(data.get('customer_id') || '').trim(),
        p_customer_phone: customerPhone,
        p_payment_method: payment,
        p_items: orderItems,
        p_promo_code: appliedPromotion?.code || null
      });
      if (error) throw error;
      const created = Array.isArray(createdRows) ? createdRows[0] : createdRows;
      if (!created?.order_id) throw new Error('No se recibió el folio del pedido.');
      const orderId = created.order_id;

      cart = [];
      appliedPromotion = null;
      if (promoInput) promoInput.value = '';
      if (promoFeedback) promoFeedback.textContent = '';
      renderCart();
      checkoutForm.reset();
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
    fulfillmentPanel?.classList.add('hidden');
    fulfillmentForm?.reset();
    fulfillmentMethod?.dispatchEvent(new Event('change'));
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
      approved: 'Pedido aprobado. Ya puedes elegir la sucursal o la forma de entrega aquí abajo.',
      rejected: 'El pedido fue rechazado. Comunícate con Telmovil para más información.'
    };
    trackerResult.replaceChildren();
    trackerResult.classList.remove('hidden');
    const title = document.createElement('h3');
    title.className = 'break-all font-mono text-mono-sm font-semibold text-light-on-surface';
    title.textContent = `Pedido ${order.order_id}`;
    const status = document.createElement('p');
    status.className = 'mt-3 rounded-xl border border-light-primary/15 bg-white p-4 font-body text-body-md leading-relaxed text-light-on-surface-variant';
    status.textContent = statusLabels[order.order_status] || 'Estado del pedido actualizado.';
    const total = document.createElement('p');
    total.className = 'mt-4 inline-flex rounded-full bg-light-primary px-4 py-2 font-label text-label-sm uppercase tracking-wide text-white';
    total.textContent = `Total: $${Number(order.total).toFixed(2)}`;
    const items = document.createElement('ul');
    items.className = 'mt-4 space-y-2 border-t border-light-outline-variant/60 pt-4 font-body text-body-sm text-light-on-surface-variant';
    (Array.isArray(order.items) ? order.items : []).forEach((item) => {
      const line = document.createElement('li');
      line.className = 'flex items-center justify-between gap-3 rounded-lg bg-white px-3 py-2';
      const itemName = document.createElement('span');
      itemName.className = 'min-w-0 truncate';
      itemName.textContent = item.name;
      const quantity = document.createElement('span');
      quantity.className = 'shrink-0 rounded-full bg-light-surface-container-low px-2 py-1 font-label text-label-xs';
      quantity.textContent = `× ${item.quantity}`;
      line.append(itemName, quantity);
      items.append(line);
    });
    trackerResult.append(title, status, total, items);
    trackerTransferPanel?.classList.toggle('hidden', !(order.payment_method === 'transfer' && order.order_status === 'awaiting_payment'));
    if (fulfillmentPanel) {
      const isApproved = order.order_status === 'approved';
      fulfillmentPanel.classList.toggle('hidden', !isApproved);
      const hasChoice = Boolean(order.fulfillment_method);
      const canChangePickup = order.fulfillment_method === 'pickup' && !order.pickup_branch_confirmed;
      fulfillmentForm?.classList.toggle('hidden', !isApproved || (hasChoice && !canChangePickup));
      if (fulfillmentStatus) {
        if (!hasChoice) {
          fulfillmentStatus.textContent = order.payment_method === 'pickup_cash'
            ? 'Elige la sucursal donde retirarás y pagarás en efectivo.'
            : 'Elige retiro en sucursal o entrega a domicilio.';
        } else if (order.fulfillment_method === 'pickup') {
          fulfillmentStatus.textContent = order.pickup_branch_confirmed
            ? `Retiro en ${order.pickup_branch}: sucursal y disponibilidad confirmadas.`
            : `Elegiste retirar en ${order.pickup_branch}. Administración está confirmando el inventario; puedes cambiar de sucursal mientras no esté confirmado. Espera la confirmación antes de ir.`;
        } else {
          fulfillmentStatus.textContent = `Entrega a domicilio en: ${order.delivery_address}`;
        }
      }
      if (fulfillmentMethod && (!hasChoice || canChangePickup)) {
        const deliveryOption = fulfillmentMethod.querySelector('option[value="delivery"]');
        if (deliveryOption) deliveryOption.disabled = order.payment_method === 'pickup_cash';
        if (!fulfillmentMethod.value && hasChoice) {
          fulfillmentMethod.value = order.fulfillment_method;
          if (pickupBranch && order.fulfillment_method === 'pickup') pickupBranch.value = order.pickup_branch || '';
          fulfillmentMethod.dispatchEvent(new Event('change'));
        }
      }
    }
    trackerFeedback.textContent = '';
  }

  fulfillmentMethod?.addEventListener('change', () => {
    const pickup = fulfillmentMethod.value === 'pickup';
    pickupBranchField?.classList.toggle('hidden', !pickup);
    pickupBranchField?.classList.toggle('flex', pickup);
    deliveryAddressField?.classList.toggle('hidden', pickup || !fulfillmentMethod.value);
    deliveryAddressField?.classList.toggle('flex', !pickup && Boolean(fulfillmentMethod.value));
    if (pickupBranch) pickupBranch.required = pickup;
    if (fulfillmentAddress) fulfillmentAddress.required = !pickup && Boolean(fulfillmentMethod.value);
  });

  fulfillmentForm?.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!lastTrackedOrder || lastTrackedOrder.order_status !== 'approved') return;
    const method = fulfillmentMethod?.value || '';
    const branch = method === 'pickup' ? (pickupBranch?.value || '') : '';
    const address = method === 'delivery' ? (fulfillmentAddress?.value || '').trim() : '';
    const button = fulfillmentForm.querySelector('[type="submit"]');
    if (button) button.disabled = true;
    trackerFeedback.textContent = 'Guardando la forma de entrega…';
    try {
      const { data, error } = await window.telmovilSupabase.rpc('set_store_order_fulfillment', {
        p_order_id: lastTrackedOrder.order_id,
        p_customer_phone: document.getElementById('lookup-order-phone').value.trim(),
        p_fulfillment_method: method,
        p_pickup_branch: branch || null,
        p_delivery_address: address
      });
      if (error) throw error;
      if (data !== true) throw new Error('No se pudo guardar. Verifica el folio y vuelve a consultar el pedido.');
      fulfillmentForm.reset();
      fulfillmentMethod?.dispatchEvent(new Event('change'));
      trackerFeedback.textContent = 'Forma de entrega guardada. Administración confirmará la disponibilidad de la sucursal.';
      await refreshTrackedOrder();
    } catch (error) {
      trackerFeedback.textContent = error.message || 'No se pudo guardar la forma de entrega.';
    } finally {
      if (button) button.disabled = false;
    }
  });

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
      fulfillmentPanel?.classList.add('hidden');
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

  const customerAuthEmail = document.getElementById('customer-auth-email');
  const customerAuthPassword = document.getElementById('customer-auth-password');
  const customerAuthSubmit = document.getElementById('customer-auth-submit');
  const customerAuthToggle = document.getElementById('customer-auth-toggle');
  const customerRecoveryForm = document.getElementById('customer-recovery-form');
  const customerNewPassword = document.getElementById('customer-new-password');

  function setCustomerAccountFeedback(message, isError = false) {
    if (!customerAccountFeedback) return;
    customerAccountFeedback.textContent = message;
    customerAccountFeedback.classList.toggle('text-light-error', isError);
    customerAccountFeedback.classList.toggle('text-light-primary', !isError);
  }

  function setCustomerAuthMode(mode) {
    customerAuthMode = mode;
    const isSignup = mode === 'signup';
    if (customerAuthSubmit) customerAuthSubmit.textContent = isSignup ? 'Crear cuenta' : 'Iniciar sesión';
    if (customerAuthToggle) customerAuthToggle.textContent = isSignup ? 'Ya tengo una cuenta' : 'Crear una cuenta';
    if (customerAuthPassword) customerAuthPassword.autocomplete = isSignup ? 'new-password' : 'current-password';
    setCustomerAccountFeedback('');
  }

  function showCustomerPasswordRecovery() {
    customerAuthPanel?.classList.add('hidden');
    customerSessionPanel?.classList.add('hidden');
    customerOrdersPanel?.classList.add('hidden');
    customerRecoveryPanel?.classList.remove('hidden');
    setCustomerAccountFeedback('Escribe una contraseña nueva de al menos 8 caracteres.');
  }

  function openCustomerAccount() {
    if (!customerAccountModal || !customerAccountDialog) return;
    customerAccountModal.classList.remove('hidden');
    customerAccountModal.classList.add('flex');
    customerAccountModal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('overflow-hidden');
    customerAccountDialog.focus();
    setCustomerAccountFeedback('');
    if (customerUser) refreshCustomerOrders();
  }

  function closeCustomerAccount() {
    if (!customerAccountModal) return;
    customerAccountModal.classList.add('hidden');
    customerAccountModal.classList.remove('flex');
    customerAccountModal.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('overflow-hidden');
  }

  const customerOrderStatusLabels = {
    pending_stock: 'Confirmando disponibilidad',
    awaiting_payment: 'Disponible · esperando transferencia',
    payment_review: 'Comprobante en revisión',
    approved: 'Aprobado',
    rejected: 'Rechazado'
  };

  async function refreshCustomerOrders() {
    if (!customerUser || !customerOrdersList || !window.telmovilSupabase) return;
    customerOrdersList.replaceChildren();
    const countBadge = document.getElementById('customer-orders-count');
    setCustomerAccountFeedback('Cargando tus pedidos…');
    try {
      const { data, error } = await window.telmovilSupabase
        .from('store_orders')
        .select('id, customer_phone, status, payment_method, items, total, created_at')
        .eq('customer_user_id', customerUser.id)
        .order('created_at', { ascending: false })
        .limit(25);
      if (error) throw error;
      if (!data?.length) {
        if (countBadge) countBadge.textContent = '0 pedidos';
        const empty = document.createElement('div');
        empty.className = 'flex flex-col items-center rounded-2xl border border-light-outline-variant/50 bg-light-surface-container-low px-5 py-8 text-center md:px-8 md:py-10';
        const icon = document.createElement('span');
        icon.className = 'inline-flex h-14 w-14 items-center justify-center rounded-full bg-light-secondary-container text-light-primary';
        icon.setAttribute('aria-hidden', 'true');
        const iconSymbol = document.createElement('span');
        iconSymbol.className = 'material-symbols-outlined text-headline-sm';
        iconSymbol.textContent = 'receipt_long';
        icon.append(iconSymbol);
        const title = document.createElement('p');
        title.className = 'mt-4 font-label text-label-md text-light-primary';
        title.textContent = 'Todavía no hay pedidos vinculados a tu cuenta.';
        const description = document.createElement('p');
        description.className = 'mt-1 max-w-md font-body text-body-sm text-light-on-surface-variant';
        description.textContent = 'Cuando solicites un dispositivo con tu sesión iniciada, podrás consultar aquí el estado de tu pedido.';
        const explore = document.createElement('a');
        explore.href = './store.html#catalog';
        explore.className = 'mt-5 inline-flex items-center gap-3 rounded-full bg-lime-accent py-1.5 pl-5 pr-1.5 font-label text-label-sm uppercase text-on-lime-accent';
        explore.append(document.createTextNode('Explorar tienda'));
        const arrowCircle = document.createElement('span');
        arrowCircle.className = 'inline-flex h-8 w-8 items-center justify-center rounded-full bg-on-lime-accent text-light-surface-container-lowest';
        const arrow = document.createElement('span');
        arrow.className = 'material-symbols-outlined text-body-md';
        arrow.setAttribute('aria-hidden', 'true');
        arrow.textContent = 'arrow_forward';
        arrowCircle.append(arrow);
        explore.append(arrowCircle);
        empty.append(icon, title, description, explore);
        customerOrdersList.append(empty);
        setCustomerAccountFeedback('');
        return;
      }

      if (countBadge) countBadge.textContent = data.length === 1 ? '1 pedido' : `${data.length} pedidos`;
      data.forEach((order) => {
        const card = document.createElement('article');
        card.className = 'rounded-xl border border-light-outline-variant/70 bg-light-surface-container-low p-4';
        const folio = document.createElement('p');
        folio.className = 'break-all font-label text-label-sm text-light-on-surface';
        folio.textContent = `Pedido ${String(order.id).slice(0, 8).toUpperCase()}`;
        const status = document.createElement('p');
        status.className = 'mt-1 inline-flex rounded-full bg-light-secondary-container px-3 py-1 font-label text-label-sm text-light-primary';
        status.textContent = customerOrderStatusLabels[order.status] || 'Estado actualizado';
        const summary = document.createElement('p');
        summary.className = 'mt-1 font-body text-body-sm text-light-on-surface-variant';
        const itemNames = (Array.isArray(order.items) ? order.items : []).map((item) => `${item.name} × ${item.quantity}`).join(', ');
        summary.textContent = `${itemNames} · Total: $${Number(order.total).toFixed(2)}`;
        const viewButton = document.createElement('button');
        viewButton.type = 'button';
        viewButton.className = 'mt-3 self-start rounded-full bg-lime-accent px-4 py-2 font-label text-label-sm text-on-lime-accent';
        viewButton.textContent = 'Ver pedido';
        viewButton.addEventListener('click', () => {
          closeCustomerAccount();
          openOrderTracker(order.id, order.customer_phone);
          trackerForm?.requestSubmit();
        });
        card.append(folio, status, summary, viewButton);
        customerOrdersList.append(card);
      });
      setCustomerAccountFeedback('');
    } catch (error) {
      console.error('No se pudieron cargar los pedidos de la cuenta.', error);
      setCustomerAccountFeedback(error.message || 'No se pudieron cargar tus pedidos.', true);
    }
  }

  function applyCustomerSession(session) {
    customerUser = session?.user || null;
    const isSignedIn = Boolean(customerUser);
    customerAuthPanel?.classList.toggle('hidden', isSignedIn);
    customerSessionPanel?.classList.toggle('hidden', !isSignedIn);
    customerOrdersPanel?.classList.toggle('hidden', !isSignedIn);
    customerRecoveryPanel?.classList.add('hidden');
    if (customerAccountButtonLabel) customerAccountButtonLabel.textContent = isSignedIn ? 'Cuenta' : 'Mi cuenta';
    document.getElementById('open-customer-account')?.setAttribute('aria-label', isSignedIn ? `Mi cuenta: ${customerUser.email || 'sesión iniciada'}` : 'Mi cuenta');
    const emailLabel = document.getElementById('customer-session-email');
    if (emailLabel) emailLabel.textContent = customerUser?.email || 'Cuenta de cliente';
    const identity = String(customerUser?.user_metadata?.full_name || customerUser?.email || 'Telmovil').split('@')[0].trim();
    const initials = identity.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => Array.from(part)[0]).join('').toUpperCase() || 'TM';
    const initialsBadge = document.getElementById('customer-account-initials');
    if (initialsBadge) initialsBadge.textContent = initials;
    const verified = Boolean(customerUser?.email_confirmed_at || customerUser?.confirmed_at);
    const verificationBadge = document.getElementById('customer-session-status');
    if (verificationBadge) {
      verificationBadge.textContent = verified ? 'Verificada' : 'Correo pendiente';
      verificationBadge.classList.toggle('bg-hero-periwinkle/25', verified);
      verificationBadge.classList.toggle('text-light-inverse-on-surface', verified);
      verificationBadge.classList.toggle('bg-light-error-container', !verified);
      verificationBadge.classList.toggle('text-light-on-error-container', !verified);
    }
    const savedName = String(customerUser?.user_metadata?.full_name || '').trim();
    const orderName = checkoutForm?.elements.customer_name;
    if (isSignedIn && savedName && orderName && !orderName.value) orderName.value = savedName;
    if (isSignedIn && customerAccountModal && !customerAccountModal.classList.contains('hidden')) refreshCustomerOrders();
  }

  document.getElementById('open-customer-account')?.addEventListener('click', () => {
    if (!customerUser) {
      window.location.href = './Login.html';
      return;
    }
    openCustomerAccount();
  });
  customerAccountModal?.querySelectorAll('[data-close-customer-account]').forEach((button) => button.addEventListener('click', closeCustomerAccount));
  customerAuthToggle?.addEventListener('click', () => setCustomerAuthMode(customerAuthMode === 'login' ? 'signup' : 'login'));
  document.getElementById('refresh-customer-orders')?.addEventListener('click', refreshCustomerOrders);

  customerAuthForm?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const supabase = window.telmovilSupabase;
    if (!supabase) {
      setCustomerAccountFeedback('No hay conexión con Supabase. Inténtalo de nuevo.', true);
      return;
    }
    const email = customerAuthEmail.value.trim().toLowerCase();
    const password = customerAuthPassword.value;
    const button = customerAuthForm.querySelector('[type="submit"]');
    if (button) button.disabled = true;
    setCustomerAccountFeedback(customerAuthMode === 'signup' ? 'Creando tu cuenta…' : 'Iniciando sesión…');
    try {
      if (customerAuthMode === 'signup') {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: `${window.location.origin}${window.location.pathname}` }
        });
        if (error) throw error;
        if (data.session) {
          applyCustomerSession(data.session);
          setCustomerAccountFeedback('Cuenta creada. Ya puedes vincular tus pedidos a esta cuenta.');
        } else {
          setCustomerAccountFeedback('Revisa tu correo y confirma la cuenta; después podrás iniciar sesión.');
        }
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        applyCustomerSession(data.session);
        setCustomerAccountFeedback('Sesión iniciada.');
      }
    } catch (error) {
      console.error('No se pudo completar el acceso de cliente.', error);
      const reason = String(error?.message || '').toLowerCase();
      const message = reason.includes('invalid login credentials')
        ? 'Correo o contraseña incorrectos.'
        : reason.includes('email not confirmed')
          ? 'Confirma tu correo desde el mensaje que te enviamos.'
          : error.message || 'No se pudo completar el acceso.';
      setCustomerAccountFeedback(message, true);
    } finally {
      if (button) button.disabled = false;
    }
  });

  document.getElementById('customer-password-reset')?.addEventListener('click', async () => {
    const supabase = window.telmovilSupabase;
    const email = customerAuthEmail?.value.trim().toLowerCase();
    if (!email) {
      setCustomerAccountFeedback('Escribe tu correo para enviarte el enlace de recuperación.', true);
      customerAuthEmail?.focus();
      return;
    }
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}${window.location.pathname}`
      });
      if (error) throw error;
      setCustomerAccountFeedback('Si existe una cuenta con ese correo, recibirás un enlace para cambiar la contraseña.');
    } catch (error) {
      setCustomerAccountFeedback(error.message || 'No se pudo enviar el enlace de recuperación.', true);
    }
  });

  customerRecoveryForm?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const password = customerNewPassword.value;
    if (password.length < 8) {
      setCustomerAccountFeedback('La contraseña debe tener al menos 8 caracteres.', true);
      return;
    }
    try {
      const { error } = await window.telmovilSupabase.auth.updateUser({ password });
      if (error) throw error;
      const { data } = await window.telmovilSupabase.auth.getSession();
      applyCustomerSession(data.session);
      customerRecoveryForm.reset();
      setCustomerAccountFeedback('Contraseña actualizada.');
    } catch (error) {
      setCustomerAccountFeedback(error.message || 'No se pudo actualizar la contraseña.', true);
    }
  });

  document.getElementById('customer-sign-out')?.addEventListener('click', async () => {
    try {
      const { error } = await window.telmovilSupabase.auth.signOut();
      if (error) throw error;
      customerOrdersList?.replaceChildren();
      window.location.href = './Login.html';
    } catch (error) {
      setCustomerAccountFeedback(error.message || 'No se pudo cerrar la sesión.', true);
    }
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && customerAccountModal && !customerAccountModal.classList.contains('hidden')) closeCustomerAccount();
  });

  if (window.telmovilSupabase) {
    window.telmovilSupabase.auth.getSession().then(({ data, error }) => {
      if (error) {
        setCustomerAccountFeedback('No se pudo verificar la sesión de cliente.', true);
        return;
      }
      applyCustomerSession(data.session);
      if (data.session && new URLSearchParams(window.location.search).get('cuenta') === '1') {
        openCustomerAccount();
        window.history.replaceState({}, document.title, window.location.pathname);
      }
      const hashParams = new URLSearchParams(window.location.hash.slice(1));
      if (data.session && hashParams.get('type') === 'recovery') {
        openCustomerAccount();
        showCustomerPasswordRecovery();
      }
    }).catch((error) => setCustomerAccountFeedback(error.message || 'No se pudo verificar la sesión.', true));

    window.telmovilSupabase.auth.onAuthStateChange((event, session) => {
      window.setTimeout(() => {
        if (event === 'PASSWORD_RECOVERY' && session) {
          applyCustomerSession(null);
          openCustomerAccount();
          showCustomerPasswordRecovery();
        } else {
          applyCustomerSession(session);
        }
      }, 0);
    });
  }

  window.addEventListener('telmovil:catalog-ready', (event) => {
    products = Array.isArray(event.detail) ? event.detail : [];
    cart = cart.filter((item) => productById(item.id));
    renderCart();
  });
  renderCart();
})();
