(function () {
  const ownerEmail = 'vasquezjordhan@gmail.com';
  const supabase = window.telmovilSupabase;
  const panel = document.getElementById('admin-login-panel');
  const form = document.getElementById('admin-login-form');
  const message = document.getElementById('admin-login-message');
  const emailInput = document.getElementById('admin-login-email');
  const passwordInput = document.getElementById('admin-login-password');
  const forgotPasswordButton = document.getElementById('admin-forgot-password');
  const resetForm = document.getElementById('admin-password-reset-form');
  const newPasswordInput = document.getElementById('admin-new-password');
  const confirmPasswordInput = document.getElementById('admin-confirm-password');
  const resetMessage = document.getElementById('admin-reset-message');
  const logoutButton = document.getElementById('admin-logout');
  const switchAccountButton = document.getElementById('admin-switch-account');
  const hashParams = new URLSearchParams(window.location.hash.slice(1));
  const queryParams = new URLSearchParams(window.location.search);
  const recoveryLink = hashParams.get('type') === 'recovery'
    || queryParams.get('type') === 'recovery'
    || queryParams.get('recovery') === '1';

  function showPasswordReset(text = '') {
    document.body.classList.remove('admin-authenticated');
    if (panel) panel.hidden = false;
    if (form) form.hidden = true;
    if (resetForm) {
      resetForm.hidden = false;
      resetForm.classList.remove('hidden');
    }
    if (resetMessage) resetMessage.textContent = text;
  }

  function showLogin(text) {
    document.body.classList.remove('admin-authenticated');
    if (panel) panel.hidden = false;
    if (form) form.hidden = false;
    if (resetForm) {
      resetForm.hidden = true;
      resetForm.classList.add('hidden');
    }
    if (message && text) message.textContent = text;
  }

  function loginErrorMessage(error) {
    const reason = String(error?.message || '').toLowerCase();
    console.error('Error de inicio de sesión de Supabase:', error);
    if (reason.includes('email not confirmed')) return 'Confirma el correo desde el mensaje de invitaci\u00f3n antes de iniciar sesi\u00f3n.';
    if (reason.includes('invalid api key') || reason.includes('apikey')) return 'La clave publicable de Supabase no fue aceptada. Revisa la configuraci\u00f3n.';
    if (reason.includes('invalid login credentials')) return 'Correo o contrase\u00f1a incorrectos. Si creaste una invitaci\u00f3n, primero acepta el correo y define la contrase\u00f1a.';
    if (reason.includes('failed to fetch') || reason.includes('network') || reason.includes('load failed')) return 'No hay conexión con Supabase. Verifica internet, recarga la página y vuelve a intentarlo.';
    if (reason) return `Error de Supabase: ${error.message}`;
    return 'No se pudo iniciar sesi\u00f3n. Revisa tu conexi\u00f3n e int\u00e9ntalo de nuevo.';
  }

  async function applySession(session) {
    const email = session?.user?.email?.toLowerCase();
    if (!email) {
      showLogin('');
      return;
    }

    const isOwner = email === ownerEmail;
    if (!isOwner) {
      const { data: hasAccess, error } = await supabase.rpc('has_store_admin_access');
      if (error || !hasAccess) {
        showLogin('Esta cuenta no tiene acceso de administraci\u00f3n. Puedes volver a la tienda o cerrar sesi\u00f3n para entrar con otra cuenta.');
        if (switchAccountButton) {
          switchAccountButton.hidden = false;
          switchAccountButton.classList.remove('hidden');
        }
        return;
      }
    }

    if (switchAccountButton) {
      switchAccountButton.hidden = true;
      switchAccountButton.classList.add('hidden');
    }
    document.body.classList.add('admin-authenticated');
    if (panel) panel.hidden = true;
    if (message) message.textContent = '';
    window.telmovilAdminContext = { email, userId: session.user.id, isOwner };
    window.dispatchEvent(new CustomEvent('telmovil:admin-ready', { detail: window.telmovilAdminContext }));
  }

  if (!supabase) {
    showLogin('No se pudo conectar con Supabase. Revisa la configuraci\u00f3n del proyecto.');
    return;
  }

  supabase.auth.getSession().then(({ data, error }) => {
    if (error) showLogin('No se pudo verificar la sesi\u00f3n. Int\u00e9ntalo de nuevo.');
    else if (recoveryLink && data.session) {
      applySession(data.session).then(() => {
        if (document.body.classList.contains('admin-authenticated')) showPasswordReset();
      });
    }
    else applySession(data.session);
  });

  supabase.auth.onAuthStateChange((event, session) => {
    window.setTimeout(() => {
      if (event === 'PASSWORD_RECOVERY' && session) {
        applySession(session).then(() => {
          if (document.body.classList.contains('admin-authenticated')) showPasswordReset();
        });
      } else applySession(session);
    }, 0);
  });

  if (forgotPasswordButton) {
    forgotPasswordButton.addEventListener('click', async () => {
      if (message) message.textContent = '';
      forgotPasswordButton.disabled = true;
      try {
        const { error } = await supabase.auth.resetPasswordForEmail(emailInput.value.trim().toLowerCase(), {
          redirectTo: `${window.location.origin}${window.location.pathname}`
        });
        if (message) message.textContent = error
          ? loginErrorMessage(error)
          : 'Si se pudo enviar el correo, recibir\u00e1s un enlace para crear una contrase\u00f1a nueva.';
      } catch (error) {
        if (message) message.textContent = loginErrorMessage(error);
      }
      forgotPasswordButton.disabled = false;
    });
  }

  if (form) {
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (message) message.textContent = '';
      const submitButton = form.querySelector('[type="submit"]');
      if (submitButton) submitButton.disabled = true;

      try {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: emailInput.value.trim(),
          password: passwordInput.value
        });

        if (error) {
          if (message) message.textContent = loginErrorMessage(error);
        } else {
          applySession(data.session);
          if (data.session?.user?.email?.toLowerCase() === ownerEmail && passwordInput) passwordInput.value = '';
        }
      } catch (error) {
        if (message) message.textContent = loginErrorMessage(error);
      }

      if (submitButton) submitButton.disabled = false;
    });
  }

  if (resetForm) {
    resetForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (resetMessage) resetMessage.textContent = '';
      if (newPasswordInput.value.length < 8) {
        if (resetMessage) resetMessage.textContent = 'La contrase\u00f1a debe tener al menos 8 caracteres.';
        return;
      }
      if (newPasswordInput.value !== confirmPasswordInput.value) {
        if (resetMessage) resetMessage.textContent = 'Las contrase\u00f1as no coinciden.';
        return;
      }

      const submitButton = resetForm.querySelector('[type="submit"]');
      if (submitButton) submitButton.disabled = true;
      try {
        const { data, error } = await supabase.auth.updateUser({ password: newPasswordInput.value });
        if (error) {
          if (resetMessage) resetMessage.textContent = loginErrorMessage(error);
        } else {
          const accountEmail = data.user?.email?.toLowerCase();
          const isOwner = accountEmail === ownerEmail;
          let hasAccess = isOwner;
          if (!isOwner) {
            const { data: accessResult, error: accessError } = await supabase.rpc('has_store_admin_access');
            hasAccess = !accessError && accessResult === true;
          }
          if (!hasAccess) {
            if (resetMessage) resetMessage.textContent = 'Esta cuenta no est\u00e1 autorizada para administrar la tienda.';
            await supabase.auth.signOut();
          } else {
            newPasswordInput.value = '';
            confirmPasswordInput.value = '';
            await supabase.auth.signOut();
            showLogin('Contrase\u00f1a guardada. Inicia sesi\u00f3n con tu nueva contrase\u00f1a.');
          }
        }
      } catch (error) {
        if (resetMessage) resetMessage.textContent = loginErrorMessage(error);
      }
      if (submitButton) submitButton.disabled = false;
    });
  }

  if (switchAccountButton) {
    switchAccountButton.addEventListener('click', async () => {
      switchAccountButton.disabled = true;
      const { error } = await supabase.auth.signOut();
      if (error) showLogin('No se pudo cerrar la sesi\u00f3n. Int\u00e9ntalo de nuevo.');
      else {
        switchAccountButton.hidden = true;
        switchAccountButton.classList.add('hidden');
        showLogin('Sesi\u00f3n cerrada. Inicia sesi\u00f3n con una cuenta autorizada.');
      }
      switchAccountButton.disabled = false;
    });
  }

  if (logoutButton) {
    logoutButton.addEventListener('click', async () => {
      const { error } = await supabase.auth.signOut();
      if (error) showLogin('No se pudo cerrar la sesi\u00f3n. Int\u00e9ntalo de nuevo.');
    });
  }
})();
