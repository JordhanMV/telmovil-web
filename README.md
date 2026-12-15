# Telmovil Web

Sitio estático de Telmovil con catálogo, administración y conexión al catálogo de Supabase.

## Archivos principales

- `index.html`: página principal.
- `store.html`: catálogo de productos.
- `admin.html`: administración protegida con Supabase Auth.
- `supabase-setup.sql`: tablas, políticas RLS y bucket para imágenes.

## Abrir localmente

Desde la carpeta del proyecto, inicia un servidor HTTP local en el puerto 3000, por ejemplo:

```powershell
python -m http.server 3000
```

Abre `http://localhost:3000/`.

## Publicar en GitHub Pages

El workflow de `.github/workflows/pages.yml` publica el sitio al hacer push a `main`. En GitHub, selecciona **Settings → Pages → Build and deployment → GitHub Actions**.

La URL publicada es `https://jordhanmv.github.io/telmovil-web/`. Agrégala en Supabase en **Authentication → URL Configuration** como Site URL y agrega `https://jordhanmv.github.io/telmovil-web/**` como Redirect URL. Mantén RLS habilitado y nunca agregues una clave `service_role` o `secret` a los archivos del sitio.

## Configurar accesos de administración

1. Ejecuta `supabase-setup.sql` en Supabase SQL Editor. El SQL conserva a `vasquezjordhan@gmail.com` como propietaria y limita a esa cuenta la asignación de accesos.
2. Instala e inicia sesión en [Supabase CLI](https://supabase.com/docs/guides/cli) y despliega la función segura:

   ```powershell
   supabase functions deploy admin-access --project-ref laskoknsqkarnnylwibz
   ```

3. Crea las cuentas del personal en **Authentication → Users → Add user → Create new user**. Luego, desde el panel de administración, la propietaria puede autorizar o quitar el acceso de cada cuenta. Las cuentas autorizadas administran productos, pero no pueden autorizar a otras personas.

La función usa la clave `service_role` solo en el entorno de Supabase Edge Functions. No la guardes en GitHub ni en los archivos del sitio. La clave `sb_publishable_` usada por el navegador es publicable; las tablas y Storage permanecen protegidos por RLS.
