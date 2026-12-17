(function () {
  const supabase = window.telmovilSupabase;
  const feedback = document.getElementById('auth-feedback');
  const signInForm = document.getElementById('customer-signin-form');
  const registerForm = document.getElementById('customer-register-form');
  const signInEmail = document.getElementById('signin-email') || document.getElementById('m-signin-email');
  const signInPassword = document.getElementById('signin-password') || document.getElementById('m-signin-password');
  const registerName = document.getElementById('reg-name') || document.getElementById('m-reg-name');
  const registerEmail = document.getElementById('reg-email') || document.getElementById('m-reg-email');
  const registerPassword = document.getElementById('reg-password') || document.getElementById('m-reg-password');
  const storeUrl = new URL('./store.html', window.location.href).href;
  const isMobilePage = decodeURIComponent(window.location.pathname).toLowerCase().endsWith('/login movil.html');
  const shouldShowMobile = window.matchMedia('(max-width: 767px)').matches;

  if (shouldShowMobile !== isMobilePage) {
    const destination = new URL(shouldShowMobile ? './login%20movil.html' : './Login.html', window.location.href);
    destination.search = window.location.search;
    destination.hash = window.location.hash;
    window.location.replace(destination.href);
    return;
  }

  function showMessage(message, isError = false) {
    if (!feedback) return;
    feedback.textContent = message;
    feedback.classList.remove('hidden', 'text-light-error', 'text-light-on-surface-variant');
    feedback.classList.add(isError ? 'text-light-error' : 'text-light-on-surface-variant');
  }

  function goToStore(openAccount = false) {
    const destination = new URL(storeUrl);
    if (openAccount) destination.searchParams.set('cuenta', '1');
    window.location.assign(destination.href);
  }

  function readableError(error) {
    const reason = String(error?.message || '').toLowerCase();
    if (reason.includes('invalid login credentials')) return 'El correo o la contraseña no son correctos.';
    if (reason.includes('email not confirmed')) return 'Confirma tu correo desde el mensaje que te enviamos.';
    if (reason.includes('password should be at least')) return 'La contraseña debe tener al menos 8 caracteres.';
    if (reason.includes('user already registered')) return 'Ese correo ya tiene una cuenta. Inicia sesión.';
    if (reason.includes('redirect') && reason.includes('allow')) return 'Supabase bloqueó el enlace de regreso. Agrega la URL de la tienda en Authentication → URL Configuration.';
    if (reason.includes('failed to fetch') || reason.includes('network')) return 'No hay conexión con Supabase. Revisa internet e inténtalo de nuevo.';
    return error?.message || 'No se pudo completar la operación. Inténtalo de nuevo.';
  }

  function setBusy(form, busy) {
    const button = form?.querySelector('[type="submit"]');
    if (button) button.disabled = busy;
  }

  signInForm?.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!supabase) {
      showMessage('No se pudo conectar con Supabase.', true);
      return;
    }
    setBusy(signInForm, true);
    showMessage('Iniciando sesión…');
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: signInEmail.value.trim().toLowerCase(),
        password: signInPassword.value
      });
      if (error) throw error;
      goToStore(true);
    } catch (error) {
      showMessage(readableError(error), true);
      setBusy(signInForm, false);
    }
  });

  registerForm?.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!supabase) {
      showMessage('No se pudo conectar con Supabase.', true);
      return;
    }
    const fullName = registerName.value.trim();
    const email = registerEmail.value.trim().toLowerCase();
    const password = registerPassword.value;
    if (fullName.length < 2) {
      showMessage('Escribe tu nombre completo.', true);
      registerName.focus();
      return;
    }
    if (password.length < 8) {
      showMessage('La contraseña debe tener al menos 8 caracteres.', true);
      registerPassword.focus();
      return;
    }

    setBusy(registerForm, true);
    showMessage('Creando tu cuenta…');
    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { full_name: fullName },
          emailRedirectTo: storeUrl
        }
      });
      if (error) throw error;
      if (data.session) {
        goToStore(true);
      } else {
        showMessage('Revisa tu correo para confirmar la cuenta. Después vuelve aquí e inicia sesión.');
        registerForm.reset();
        document.getElementById('tab-signin')?.click();
        setBusy(registerForm, false);
      }
    } catch (error) {
      showMessage(readableError(error), true);
      setBusy(registerForm, false);
    }
  });

  document.querySelector('a[href="#forgot"]')?.addEventListener('click', async (event) => {
    event.preventDefault();
    if (!supabase) {
      showMessage('No se pudo conectar con Supabase.', true);
      return;
    }
    const email = signInEmail?.value.trim().toLowerCase();
    if (!email) {
      showMessage('Escribe tu correo y vuelve a seleccionar “Olvidaste tu contraseña”.', true);
      signInEmail?.focus();
      return;
    }
    showMessage('Enviando el enlace de recuperación…');
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: storeUrl });
      if (error) throw error;
      showMessage('Si existe una cuenta con ese correo, recibirás un enlace para cambiar la contraseña.');
    } catch (error) {
      showMessage(readableError(error), true);
    }
  });

  if (!supabase) {
    showMessage('No se pudo conectar con Supabase. Intenta más tarde.', true);
    return;
  }

  supabase.auth.getSession().then(({ data, error }) => {
    if (error) showMessage('No se pudo verificar la sesión. Recarga la página.', true);
    else if (data.session) goToStore(true);
  }).catch((error) => showMessage(readableError(error), true));

})();
