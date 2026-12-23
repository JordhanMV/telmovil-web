-- Ejecuta una vez para permitir PNG y WebP transparentes en el bucket de imágenes.
update storage.buckets
set allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'],
    file_size_limit = 5242880
where id = 'product-images';
