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

Después de conocer la URL final de Pages, agrégala en Supabase en **Authentication → URL Configuration** como Site URL y como Redirect URL. Mantén RLS habilitado y nunca agregues una clave `service_role` o `secret` a los archivos del sitio.

La clave `sb_publishable_` usada por el navegador es publicable; las tablas y Storage deben permanecer protegidos por las políticas de `supabase-setup.sql`.
