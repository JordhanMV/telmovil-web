(function () {
  const supabase = window.telmovilSupabase;
  const panel = document.getElementById('store-orders-panel');
  const list = document.getElementById('orders-list');
  const feedback = document.getElementById('orders-feedback');
  const refreshButton = document.getElementById('refresh-orders');
  let initialized = false;

  function setFeedback(message, isError = false) {
    if (!feedback) return;
    feedback.textContent = message;
    feedback.classList.toggle('text-light-error', isError);
  }

  function infoLine(label, value) {
    const line = document.createElement('p');
    line.className = 'font-body text-body-sm text-light-on-surface';
    const key = document.createElement('strong');
    key.textContent = `${label}: `;
    const text = document.createElement('span');
    text.textContent = value || '—';
    line.append(key, text);
    return line;
  }

  async function saveOrderUpdate(order, patch) {
    const { data, error } = await supabase.from('store_orders').update(patch).eq('id', order.id).select('id').maybeSingle();
    if (error) throw error;
    if (!data) throw new Error('Supabase no guardó el cambio. Revisa las políticas para administrar pedidos.');
    Object.assign(order, patch);
  }

  async function renderOrder(order, signedUrlsByPath) {
    const card = document.createElement('article');
    card.className = 'rounded-lg border border-light-outline-variant bg-light-surface-container-low p-4 md:p-5';
    const header = document.createElement('div');
    header.className = 'mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-light-outline-variant pb-3';
    const title = document.createElement('h3');
    title.className = 'font-headline text-title-md text-light-on-surface';
    title.textContent = `Pedido ${String(order.id).slice(0, 8).toUpperCase()}`;
    const status = document.createElement('span');
    status.className = 'rounded-full bg-light-surface-container-high px-3 py-1 font-label text-label-sm text-light-on-surface';
    const statusLabels = {
      pending_stock: 'Pendiente de confirmar inventario',
      awaiting_payment: 'Inventario confirmado · esperando comprobante',
      payment_review: 'Comprobante en revisión',
      approved: 'Aprobado',
      rejected: 'Rechazado'
    };
    status.textContent = statusLabels[order.status] || 'Pendiente de revisión';
    header.append(title, status);
    card.append(header);

    const date = order.created_at ? new Date(order.created_at).toLocaleString('es-NI') : '';
    const details = document.createElement('div');
    details.className = 'grid gap-1 md:grid-cols-2';
    details.append(
      infoLine('Fecha', date),
      infoLine('Cliente', order.customer_name),
      infoLine('Cédula', order.customer_id),
      infoLine('Teléfono', order.customer_phone),
      infoLine('Entrega', !order.fulfillment_method
        ? (order.status === 'approved' ? 'Pendiente de elección del cliente' : 'Se elige después de aprobar')
        : order.fulfillment_method === 'pickup'
          ? `Retiro en ${order.pickup_branch}${order.pickup_branch_confirmed ? ' · sucursal confirmada' : ' · disponibilidad por confirmar'}`
          : `Domicilio: ${order.delivery_address}`),
      infoLine('Pago', ({ transfer: 'Transferencia bancaria', pickup_cash: 'Efectivo al retirar', cash_delivery: 'Método anterior · efectivo' })[order.payment_method]),
      infoLine('Total', `$${Number(order.total).toFixed(2)}`)
    );
    card.append(details);

    if (order.status === 'approved' && order.fulfillment_method === 'pickup') {
      const branchConfirmation = document.createElement('label');
      branchConfirmation.className = 'mt-4 flex items-start gap-2 rounded-md border border-light-outline-variant p-3 font-body text-body-sm text-light-on-surface';
      const branchCheckbox = document.createElement('input');
      branchCheckbox.type = 'checkbox';
      branchCheckbox.checked = order.pickup_branch_confirmed === true;
      branchCheckbox.className = 'mt-1';
      branchCheckbox.addEventListener('change', async () => {
        branchCheckbox.disabled = true;
        const newValue = branchCheckbox.checked;
        try {
          await saveOrderUpdate(order, { pickup_branch_confirmed: newValue });
          setFeedback(newValue
            ? `Disponibilidad confirmada en ${order.pickup_branch}. El cliente ya puede retirarlo.`
            : `Se quitó la confirmación de disponibilidad en ${order.pickup_branch}.`);
          await loadOrders();
        } catch (error) {
          branchCheckbox.checked = !newValue;
          setFeedback(error.message || 'No se pudo guardar la confirmación de sucursal.', true);
        } finally {
          branchCheckbox.disabled = false;
        }
      });
      branchConfirmation.append(branchCheckbox, document.createTextNode(` Verifiqué el inventario y la disponibilidad en ${order.pickup_branch}`));
      card.append(branchConfirmation);
    }

    const itemTitle = document.createElement('p');
    itemTitle.className = 'mt-4 font-label text-label-sm uppercase text-light-on-surface';
    itemTitle.textContent = 'Productos solicitados';
    const itemList = document.createElement('ul');
    itemList.className = 'mt-1 list-disc pl-5 font-body text-body-sm text-light-on-surface-variant';
    (Array.isArray(order.items) ? order.items : []).forEach((item) => {
      const line = document.createElement('li');
      line.textContent = `${item.name} · ${item.quantity} unidad(es) · $${Number(item.line_total || 0).toFixed(2)}`;
      itemList.append(line);
    });
    card.append(itemTitle, itemList);

    if (order.payment_method === 'transfer' && order.voucher_path) {
      const proofTitle = document.createElement('p');
      proofTitle.className = 'mt-4 font-label text-label-sm uppercase text-light-on-surface';
      proofTitle.textContent = 'Comprobante de transferencia';
      card.append(proofTitle);
      const signedEntry = signedUrlsByPath?.get(order.voucher_path);
      if (signedEntry?.signedUrl && !signedEntry.error) {
        const proofLink = document.createElement('a');
        proofLink.href = signedEntry.signedUrl;
        proofLink.target = '_blank';
        proofLink.rel = 'noopener noreferrer';
        proofLink.className = 'mt-2 inline-block';
        proofLink.setAttribute('aria-label', 'Abrir comprobante en tamaño completo');
        const proofImage = document.createElement('img');
        proofImage.src = signedEntry.signedUrl;
        proofImage.alt = `Comprobante del pedido ${String(order.id).slice(0, 8)}`;
        proofImage.className = 'max-h-72 max-w-full rounded-md border border-light-outline-variant object-contain';
        proofLink.append(proofImage);
        card.append(proofLink);
      } else {
        const unavailable = document.createElement('p');
        unavailable.className = 'mt-2 font-body text-body-sm text-light-error';
        unavailable.textContent = signedEntry?.error || 'No se pudo abrir el comprobante.';
        card.append(unavailable);
      }
    }

    if (['pending_stock', 'awaiting_payment', 'payment_review'].includes(order.status)) {
      const reviews = document.createElement('div');
      reviews.className = 'mt-5 flex flex-col gap-3 border-t border-light-outline-variant pt-4 sm:flex-row sm:flex-wrap';
      let approveButton = null;
      if (order.status === 'pending_stock' || (order.status === 'payment_review' && !order.stock_confirmed)) {
        const stockLabel = document.createElement('label');
        stockLabel.className = 'flex items-center gap-2 font-body text-body-sm text-light-on-surface';
        const stockCheckbox = document.createElement('input');
        stockCheckbox.type = 'checkbox';
        stockCheckbox.checked = order.stock_confirmed === true;
        stockCheckbox.addEventListener('change', async () => {
          stockCheckbox.disabled = true;
          const patch = { stock_confirmed: stockCheckbox.checked };
          const notifyTransferCustomer = order.payment_method === 'transfer'
            && order.status === 'pending_stock'
            && stockCheckbox.checked;
          if (notifyTransferCustomer) patch.status = 'awaiting_payment';
          try {
            await saveOrderUpdate(order, patch);
            if (notifyTransferCustomer) {
              setFeedback('Disponibilidad confirmada. El cliente ya puede consultar y pagar el pedido.');
              await loadOrders();
            } else if (order.status === 'payment_review' && stockCheckbox.checked) {
              setFeedback('Disponibilidad confirmada. Ya puedes revisar el comprobante y aprobar el pedido.');
              await loadOrders();
            } else if (approveButton) {
              approveButton.disabled = !order.stock_confirmed;
            }
          } catch (error) { stockCheckbox.checked = !stockCheckbox.checked; setFeedback(error.message, true); }
          finally { stockCheckbox.disabled = false; }
        });
        stockLabel.append(stockCheckbox, document.createTextNode('Confirmé disponibilidad en tienda'));
        reviews.append(stockLabel);
      }

      if (order.payment_method === 'transfer' && order.status === 'payment_review') {
        const voucherLabel = document.createElement('label');
        voucherLabel.className = 'flex items-center gap-2 font-body text-body-sm text-light-on-surface';
        const voucherCheckbox = document.createElement('input');
        voucherCheckbox.type = 'checkbox';
        voucherCheckbox.checked = order.voucher_verified === true;
        voucherCheckbox.addEventListener('change', async () => {
          voucherCheckbox.disabled = true;
          try {
            await saveOrderUpdate(order, { voucher_verified: voucherCheckbox.checked });
            if (approveButton) approveButton.disabled = !order.stock_confirmed || !order.voucher_verified;
          }
          catch (error) { voucherCheckbox.checked = !voucherCheckbox.checked; setFeedback(error.message, true); }
          finally { voucherCheckbox.disabled = false; }
        });
        voucherLabel.append(voucherCheckbox, document.createTextNode('Verifiqué que el comprobante es legítimo'));
        reviews.append(voucherLabel);
      }

      const actions = document.createElement('div');
      actions.className = 'mt-4 flex gap-2';
      const pendingApproval = order.payment_method === 'transfer'
        ? order.status === 'payment_review'
        : order.status === 'pending_stock';
      if (pendingApproval) {
        const approve = document.createElement('button');
        approveButton = approve;
        approve.type = 'button';
        approve.textContent = 'Aprobar pedido';
        approve.disabled = !order.stock_confirmed || (order.payment_method === 'transfer' && !order.voucher_verified);
        approve.className = 'rounded-full bg-lime-accent px-4 py-2 font-label text-label-sm text-on-lime-accent disabled:opacity-50';
        actions.append(approve);
        approve.addEventListener('click', async () => {
          approve.disabled = true;
          try {
            await saveOrderUpdate(order, { status: 'approved' });
            setFeedback(`Pedido ${String(order.id).slice(0, 8).toUpperCase()} aprobado y existencias actualizadas.`);
            window.dispatchEvent(new CustomEvent('telmovil:inventory-changed'));
            await loadOrders();
          } catch (error) {
            setFeedback(error.message || 'No se pudo actualizar el pedido.', true);
            approve.disabled = false;
          }
        });
      }
      const reject = document.createElement('button');
      reject.type = 'button';
      reject.textContent = 'Rechazar';
      reject.className = 'rounded-full border border-light-outline-variant px-4 py-2 font-label text-label-sm text-light-error';
      reject.addEventListener('click', async () => {
        reject.disabled = true;
        try {
          await saveOrderUpdate(order, { status: 'rejected' });
          setFeedback(`Pedido ${String(order.id).slice(0, 8).toUpperCase()} rechazado.`);
          await loadOrders();
        } catch (error) {
          setFeedback(error.message || 'No se pudo rechazar el pedido.', true);
          reject.disabled = false;
        }
      });
      actions.append(reject);
      card.append(reviews, actions);
    }
    const tools = document.createElement('div');
    tools.className = 'mt-4 flex flex-wrap justify-end gap-3 border-t border-light-outline-variant pt-4';
    const print = document.createElement('button');
    print.type = 'button';
    print.className = 'rounded-full bg-lime-accent px-5 py-2 font-label text-label-md text-on-lime-accent';
    print.textContent = 'Imprimir pedido';
    print.addEventListener('click', async () => {
      const sheet = document.createElement('article');
      sheet.id = 'order-print';
      const brand = document.createElement('h2');
      brand.textContent = 'TELMOVIL · Resumen del pedido';
      sheet.append(brand, header.cloneNode(true), details.cloneNode(true),
        itemTitle.cloneNode(true), itemList.cloneNode(true));
      print.disabled = true;
      try {
        if (order.payment_method === 'transfer' && order.voucher_path) {
          print.textContent = 'Cargando comprobante…';
          const image = document.createElement('img');
          image.alt = 'Comprobante de transferencia';
          const entry = signedUrlsByPath?.get(order.voucher_path);
          try {
            if (!entry?.signedUrl || entry.error) throw new Error('Enlace no disponible');
            image.src = entry.signedUrl;
            await image.decode();
          } catch {
            // El enlace temporal puede haber caducado mientras el panel estaba abierto.
            const { data, error } = await supabase.storage.from('payment-vouchers')
              .createSignedUrl(order.voucher_path, 300);
            if (error || !data?.signedUrl) throw new Error('Comprobante no disponible');
            image.src = data.signedUrl;
            await image.decode();
          }
          const proof = document.createElement('figure');
          const caption = document.createElement('figcaption');
          caption.textContent = image.alt;
          proof.append(caption, image);
          sheet.append(proof);
        }
        document.body.append(sheet);
        window.print();
      } catch {
        setFeedback('No se pudo preparar la impresión. Actualiza los pedidos y vuelve a intentarlo.', true);
      } finally {
        sheet.remove();
        print.disabled = false;
        print.textContent = 'Imprimir pedido';
      }
    });

    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'rounded-full border border-light-error px-5 py-2 font-label text-label-md text-light-error hover:bg-light-error-container';
    remove.textContent = 'Eliminar pedido';
    remove.addEventListener('click', async () => {
      if (!window.confirm(`¿Eliminar definitivamente el ${title.textContent} de ${order.customer_name}? También desaparecerá del historial del cliente. No se reponen existencias ni se hacen reembolsos.`)) return;
      remove.disabled = true;
      try {
        const { data, error } = await supabase.from('store_orders').delete()
          .eq('id', order.id).eq('status', order.status).select('id').maybeSingle();
        if (error) throw error;
        if (!data) throw new Error('No se eliminó el pedido. Actualiza la lista y verifica los permisos de administrador.');
        card.remove();
        await loadOrders();
      } catch (error) {
        setFeedback(error.code === '42501' ? 'Sin permiso para eliminar. Verifica supabase-delete-orders.sql.' : error.message, true);
        remove.disabled = false;
      }
    });
    tools.append(print, remove);
    card.append(tools);
    return card;
  }

  async function loadOrders() {
    if (!supabase || !list) return;
    if (refreshButton) refreshButton.disabled = true;
    setFeedback('Cargando pedidos…');
    try {
      const { data, error } = await supabase.from('store_orders').select('*').order('created_at', { ascending: false }).limit(100);
      if (error) throw error;
      list.replaceChildren();
      if (!data?.length) {
        const pendingEl = document.getElementById('kpi-pending-orders');
        if (pendingEl) pendingEl.textContent = '0';
        setFeedback('Todavía no hay pedidos.');
        return;
      }
      const pendingCount = data.filter((order) => ['pending_stock', 'awaiting_payment', 'payment_review'].includes(order.status)).length;
      const pendingEl = document.getElementById('kpi-pending-orders');
      if (pendingEl) pendingEl.textContent = String(pendingCount);

      const voucherPaths = data
        .filter((order) => order.payment_method === 'transfer' && order.voucher_path)
        .map((order) => order.voucher_path);
      const signedUrlsByPath = new Map();
      if (voucherPaths.length) {
        const { data: signedBatch, error: signedError } = await supabase.storage
          .from('payment-vouchers')
          .createSignedUrls(voucherPaths, 3600);
        if (!signedError && Array.isArray(signedBatch)) {
          for (const item of signedBatch) {
            if (item?.path) signedUrlsByPath.set(item.path, item);
          }
        }
      }

      for (const order of data) list.append(await renderOrder(order, signedUrlsByPath));
      setFeedback(`${data.length} pedido(s).`);
    } catch (error) {
      console.error('No se pudieron cargar los pedidos.', error);
      setFeedback(error.message || 'No se pudieron cargar los pedidos. Aplica el SQL actualizado de Supabase.', true);
    } finally {
      if (refreshButton) refreshButton.disabled = false;
    }
  }

  function initialize(event) {
    if (initialized || !event?.detail || !panel) return;
    initialized = true;
    loadOrders();
  }

  refreshButton?.addEventListener('click', loadOrders);
  window.addEventListener('telmovil:admin-ready', initialize);
  if (window.telmovilAdminContext) initialize({ detail: window.telmovilAdminContext });
})();
