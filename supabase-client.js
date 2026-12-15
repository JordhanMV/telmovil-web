(function () {
  const projectUrl = 'https://laskoknsqkarnnylwibz.supabase.co';
  const publishableKey = 'sb_publishable_PF4otM27iUWDjlnpXsZNoQ_6o0YMeZc';

  if (!window.supabase || typeof window.supabase.createClient !== 'function') {
    console.error('No se pudo cargar la biblioteca de Supabase.');
    return;
  }

  window.telmovilSupabase = window.supabase.createClient(projectUrl, publishableKey);
})();
