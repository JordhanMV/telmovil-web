(function () {
  const panel = document.getElementById('admin-access-panel');
  const form = document.getElementById('admin-access-grant-form');
  const emailInput = document.getElementById('admin-access-email');
  const message = document.getElementById('admin-access-message');
  const list = document.getElementById('admin-access-list');
  const supabase = window.telmovilSupabase;
  let initialized = false;

  function setMessage(text, isError = false) {
    if (!message) return;
    message.textContent = text;
    message.classList.toggle('text-light-error', isError);
  }

  async function callAccessFunction(action, email) {
    const { data, error } = await supabase.functions.invoke('admin-access', {
      body: { action, email }
    });
    if (error) throw new Error(data?.error || error.message || 'No se pudo contactar la función de administración.');
    if (data?.error) throw new Error(data.error);
    return data;
  }

  function renderUsers(users) {
    list.replaceChildren();
    for (const user of users) {
      if (!user.email) continue;
      const row = document.createElement('div');
      row.className = 'flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3';

      const details = document.createElement('div');
      const email = document.createElement('p');
      email.className = 'font-body text-body-md text-light-on-surface';
      email.textContent = user.email;
      const status = document.createElement('p');
      status.className = 'font-body text-body-sm text-light-on-surface-variant';
      status.textContent = user.is_owner ? 'Propietario · acceso permanente' : user.has_access ? 'Autorizado para administrar productos' : 'Sin acceso de administración';
      details.append(email, status);
      row.append(details);

      if (!user.is_owner) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = user.has_access
          ? 'rounded-full border border-light-outline-variant px-4 py-2 font-label text-label-md text-light-on-surface hover:bg-light-surface-container'
          : 'rounded-full bg-lime-accent px-4 py-2 font-label text-label-md text-on-lime-accent';
        button.textContent = user.has_access ? 'Quitar acceso' : 'Autorizar';
        button.addEventListener('click', async () => {
          button.disabled = true;
          try {
            await callAccessFunction(user.has_access ? 'revoke' : 'grant', user.email);
            setMessage(user.has_access ? `Se quitó el acceso a ${user.email}.` : `Se autorizó a ${user.email}.`);
            await loadUsers();
          } catch (error) {
            setMessage(error.message, true);
            button.disabled = false;
          }
        });
        row.append(button);
      }

      list.append(row);
    }
    if (!list.children.length) {
      const empty = document.createElement('p');
      empty.className = 'py-3 font-body text-body-sm text-light-on-surface-variant';
      empty.textContent = 'No hay cuentas registradas en Supabase Auth.';
      list.append(empty);
    }
  }

  async function loadUsers() {
    setMessage('Cargando cuentas de Supabase Auth…');
    try {
      const data = await callAccessFunction('list');
      renderUsers(data.users || []);
      setMessage('Solo las cuentas que autorices aquí podrán administrar productos.');
    } catch (error) {
      setMessage(`${error.message} Verifica que la función admin-access esté desplegada y que el SQL actualizado esté aplicado.`, true);
    }
  }

  function initializeForOwner(context) {
    if (initialized || !context?.isOwner || !panel) return;
    initialized = true;
    panel.hidden = false;
    panel.classList.remove('hidden');
    loadUsers();
  }

  window.addEventListener('telmovil:admin-ready', (event) => initializeForOwner(event.detail));
  initializeForOwner(window.telmovilAdminContext);

  if (form) {
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const email = emailInput.value.trim().toLowerCase();
      const button = form.querySelector('[type="submit"]');
      if (button) button.disabled = true;
      try {
        await callAccessFunction('grant', email);
        emailInput.value = '';
        setMessage(`Se autorizó a ${email}.`);
        await loadUsers();
      } catch (error) {
        setMessage(error.message, true);
      }
      if (button) button.disabled = false;
    });
  }
})();
