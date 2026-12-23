(function () {
  const supabase = window.telmovilSupabase;
  const listEl = document.getElementById('promo-list');
  const emptyEl = document.getElementById('promo-empty');
  const formPanel = document.getElementById('promo-form-panel');
  const form = document.getElementById('promo-form');
  const feedback = document.getElementById('promo-feedback');
  const newBtn = document.getElementById('new-promo-btn');
  const cancelBtn = document.getElementById('cancel-promo');
  const saveBtn = document.getElementById('save-promo-btn');
  const codeInput = document.getElementById('promo-code');
  const typeSelect = document.getElementById('promo-type');
  const valueInput = document.getElementById('promo-value');
  const descInput = document.getElementById('promo-desc');
  let editingId = null;

  if (!supabase || !listEl || !form) return;

  function setFeedback(text, isError = false) {
    if (!feedback) return;
    feedback.textContent = text;
    feedback.className = 'mt-2 font-body text-body-sm ' + (isError ? 'text-light-error' : 'text-dark-panel-muted');
  }

  function clearForm() {
    editingId = null;
    form.reset();
    typeSelect.value = 'percent';
    saveBtn.textContent = 'Guardar';
    formPanel.classList.add('hidden');
    setFeedback('');
  }

  function showForm() {
    formPanel.classList.remove('hidden');
    codeInput.focus();
  }

  function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[c]);
  }
  function renderPromo(promo) {
    const active = promo.is_active === true;
    const row = document.createElement('div');
    row.className = active
      ? 'rounded-lg border border-dark-outline-variant/50 p-4 flex items-center justify-between gap-3 bg-dark-surface-container-low'
      : 'rounded-lg border border-dark-outline-variant/50 p-4 flex items-center justify-between gap-3 opacity-70';
    row.dataset.id = promo.id;

    const codeBadge = document.createElement('p');
    codeBadge.className = 'font-mono text-mono-sm ' + (active ? 'text-lime-accent' : 'text-dark-panel-muted');
    codeBadge.textContent = escapeHtml(promo.code) + ' · ' + formatValue(promo.type, promo.value);

    const desc = document.createElement('p');
    desc.className = 'font-body text-title-sm ' + (active ? 'text-on-dark-panel' : 'text-dark-panel-muted');
    desc.textContent = escapeHtml(promo.description) || 'Sin descripción';

    const info = document.createElement('div');
    info.append(codeBadge, desc);

    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = active
      ? 'promo-toggle rounded-full bg-lime-accent text-on-lime-accent px-3.5 py-1 font-label text-label-md'
      : 'promo-toggle rounded-full border border-dark-outline-variant text-dark-panel-muted px-3.5 py-1 font-label text-label-md';
    toggle.setAttribute('aria-pressed', active ? 'true' : 'false');
    const toggleLabel = document.createElement('span');
    toggleLabel.setAttribute('data-design-text-token', 'label-md');
    toggleLabel.textContent = active ? 'Activa' : 'En pausa';
    toggle.append(toggleLabel);

    const editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.className = 'rounded-full border border-dark-outline-variant px-3 py-1 font-label text-label-xs text-dark-panel-muted hover:bg-dark-surface-bright';
    editBtn.innerHTML = '<span class="material-symbols-outlined text-body-sm" aria-hidden="true">edit</span>';
    editBtn.title = 'Editar';

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'rounded-full border border-dark-error/60 px-3 py-1 font-label text-label-xs text-dark-error hover:bg-dark-error/10';
    delBtn.innerHTML = '<span class="material-symbols-outlined text-body-sm" aria-hidden="true">delete</span>';
    delBtn.title = 'Eliminar';

    const actions = document.createElement('div');
    actions.className = 'flex items-center gap-2';
    actions.append(toggle, editBtn, delBtn);

    row.append(info, actions);

    toggle.addEventListener('click', async () => {
      try {
        toggle.disabled = true;
        const { error } = await supabase.from('promotions').update({ is_active: !active }).eq('id', promo.id);
        if (error) throw error;
        loadPromotions();
      } catch (error) {
        setFeedback(error.message || 'No se pudo cambiar el estado.', true);
      } finally {
        toggle.disabled = false;
      }
    });

    editBtn.addEventListener('click', () => {
      editingId = promo.id;
      codeInput.value = promo.code;
      typeSelect.value = promo.type;
      valueInput.value = promo.value;
      descInput.value = promo.description;
      saveBtn.textContent = 'Guardar cambios';
      showForm();
    });

    delBtn.addEventListener('click', async () => {
      if (!confirm('¿Eliminar la promoción "' + escapeHtml(promo.code) + '"?')) return;
      try {
        delBtn.disabled = true;
        const { error } = await supabase.from('promotions').delete().eq('id', promo.id);
        if (error) throw error;
        loadPromotions();
      } catch (error) {
        setFeedback(error.message || 'No se pudo eliminar.', true);
      } finally {
        delBtn.disabled = false;
      }
    });

    return row;
  }

  async function loadPromotions() {
    setFeedback('Cargando promociones…');
    listEl.replaceChildren();
    emptyEl.hidden = true;
    try {
      const { data, error } = await supabase
        .from('promotions')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw error;
      const promos = data || [];
      if (promos.length === 0) {
        emptyEl.hidden = false;
        setFeedback('No hay promociones creadas.');
        return;
      }
      promos.forEach((p) => listEl.append(renderPromo(p)));
      const activeCount = promos.filter((p) => p.is_active === true).length;
      setFeedback(activeCount + ' promoción' + (activeCount !== 1 ? 'es activas' : ' activa') + '.');
    } catch (error) {
      setFeedback(error.message || 'No se pudieron cargar las promociones.', true);
    }
  }

  newBtn.addEventListener('click', () => {
    editingId = null;
    form.reset();
    typeSelect.value = 'percent';
    saveBtn.textContent = 'Guardar';
    setFeedback('');
    showForm();
  });

  cancelBtn.addEventListener('click', clearForm);

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    saveBtn.disabled = true;
    setFeedback('');
    try {
      const code = codeInput.value.trim();
      const type = typeSelect.value;
      const value = Number(valueInput.value);
      const description = descInput.value.trim();

      if (!code) throw new Error('El código es obligatorio.');
      if (!value && value !== 0) throw new Error('El valor es obligatorio.');
      if (!Number.isFinite(value) || value <= 0) throw new Error('El valor debe ser mayor que cero.');
      if (type === 'percent' && value > 99.99) throw new Error('El porcentaje debe ser menor que 100%.');

      if (editingId) {
        const { error } = await supabase
          .from('promotions')
          .update({ code, type, value, description, is_active: true })
          .eq('id', editingId);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('promotions')
          .insert({ code, type, value, description, is_active: true });
        if (error) throw error;
      }

      clearForm();
      loadPromotions();
    } catch (error) {
      setFeedback(error.message || 'No se pudo guardar la promoción.', true);
    } finally {
      saveBtn.disabled = false;
    }
  });

  loadPromotions();
})();

  function formatValue(type, value) {
    const num = Number(value);
    if (type === 'percent') return num + '%';
    return '$' + num.toFixed(2);
  }
