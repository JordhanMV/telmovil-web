(function () {
  const CART_STORAGE_KEY = 'telmovil.store.cart.v1';
  // Se configura cuando el negocio indique el número internacional de WhatsApp.
  const BUSINESS_WHATSAPP_NUMBER = '50588886842';
  const cartModal = document.getElementById('cart-modal');
  const cartDialog = cartModal?.querySelector('[role="dialog"]');
  const cartItemsEl = document.getElementById('cart-items');
  const cartCountEl = document.getElementById('cart-count');
  const cartTotalEl = document.getElementById('cart-total');
  const cartMessageEl = document.getElementById('cart-message');
  const checkoutForm = document.getElementById('checkout-form');
  const startCheckoutButton = document.getElementById('start-checkout');
  const addressField = document.getElementById('delivery-address-field');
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

  checkoutForm?.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!validateStock()) {
      cartMessageEl.textContent = 'La disponibilidad cambió. Ajusta las cantidades antes de enviar el pedido.';
      return;
    }
    const whatsapp = BUSINESS_WHATSAPP_NUMBER.replace(/\D/g, '');
    if (!whatsapp) {
      cartMessageEl.textContent = 'El carrito ya está listo, pero falta configurar el WhatsApp del negocio para recibir pedidos.';
      return;
    }
    const data = new FormData(checkoutForm);
    const lines = cart.map((item) => {
      const product = productById(item.id);
      return `• ${product.name} x${item.quantity}: $${(Number(product.price) * item.quantity).toFixed(2)}`;
    });
    const payment = data.get('payment_method');
    const paymentLabels = {
      transfer: 'Transferencia bancaria (coordinar datos)',
      cash_delivery: 'Efectivo contra entrega',
      pickup_cash: 'Retiro en local y pago en efectivo'
    };
    const message = [
      'Hola Telmovil, quiero realizar este pedido:',
      ...lines,
      `Total: $${cartTotal().toFixed(2)}`,
      `Nombre: ${data.get('customer_name')}`,
      `Teléfono: ${data.get('customer_phone')}`,
      `Entrega: ${payment === 'pickup_cash' ? 'Retiro en local' : data.get('delivery_address')}`,
      `Forma de pago: ${paymentLabels[payment] || payment}`
    ].join('\n');
    window.location.href = `https://wa.me/${whatsapp}?text=${encodeURIComponent(message)}`;
  });

  window.addEventListener('telmovil:catalog-ready', (event) => {
    products = Array.isArray(event.detail) ? event.detail : [];
    cart = cart.filter((item) => productById(item.id));
    renderCart();
  });
  renderCart();
})();
