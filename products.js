(function () {
  const fallbackImages = [
    './img/811DcpAxJeL._AC_UF1000,1000_QL80_.jpg',
    './img/9e47640fa478920ec200478368a3.jpg',
    './img/images%20(1).jpg',
    './img/images%20(2).jpg'
  ];

  function safeImageUrl(value) {
    const raw = String(value || '').trim();
    if (!raw) return '';
    if (raw.startsWith('./') || raw.startsWith('../') || raw.startsWith('/')) return raw;
    if (/^data:image\/(jpeg|png|webp);base64,/i.test(raw)) return raw;
    try {
      const parsed = new URL(raw, window.location.origin);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return parsed.href;
    } catch {
      return '';
    }
    return '';
  }

  function fromDatabase(row) {
    return {
      id: row.id,
      code: `TM-${String(row.id || '').slice(0, 6).toUpperCase()}`,
      name: row.name,
      category: row.category,
      categoryKey: categoryKey(row.category),
      price: Number(row.price),
      stock: Number(row.stock),
      image: safeImageUrl(row.image_url),
      description: row.description || '',
      ram: row.ram || '',
      storageCapacity: row.storage_capacity || '',
      processor: row.processor || ''
    };
  }

  async function getProducts() {
    if (!window.telmovilSupabase) throw new Error('Supabase no está configurado; no hay un catálogo persistente disponible.');
    const { data, error } = await window.telmovilSupabase
      .from('products')
      .select('id, name, category, price, stock, image_url, description, ram, storage_capacity, processor, created_at')
      .order('created_at', { ascending: false });
    if (error) throw error;
    return (data || []).map(fromDatabase);
  }

  async function saveProduct(product) {
    if (!window.telmovilSupabase) throw new Error('Supabase no está configurado. No se guardó el producto.');
    const bucket = window.telmovilSupabase.storage.from('product-images');
    const imageResponse = await fetch(product.image);
    if (!imageResponse.ok) throw new Error('No se pudo leer la imagen del producto.');
    const imageBlob = await imageResponse.blob();
    const imageKey = typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
    const imagePath = `${imageKey}.jpg`;
    const { error: uploadError } = await bucket.upload(imagePath, imageBlob, {
      contentType: 'image/jpeg',
      upsert: false
    });
    if (uploadError) throw uploadError;

    const { data: imageData } = bucket.getPublicUrl(imagePath);
    const { data, error } = await window.telmovilSupabase
      .from('products')
      .insert({
        name: product.name,
        category: product.category,
        price: product.price,
        stock: product.stock,
        image_url: imageData.publicUrl,
        description: product.description || '',
        ram: product.ram || '',
        storage_capacity: product.storageCapacity || '',
        processor: product.processor || ''
      })
      .select('id, name, category, price, stock, image_url, description, ram, storage_capacity, processor, created_at')
      .single();
    if (error) {
      // Limpia la imagen subida si el registro en base de datos falla.
      await bucket.remove([imagePath]).catch(() => {});
      throw error;
    }
    return fromDatabase(data);
  }

  async function updateStock(productId, stock) {
    if (!window.telmovilSupabase) throw new Error('Supabase no está configurado.');
    const { data, error } = await window.telmovilSupabase
      .from('products')
      .update({ stock: Number(stock) })
      .eq('id', productId)
      .select('id, stock')
      .single();
    if (error) throw error;
    return data;
  }

  async function deleteProduct(productId, imageUrl) {
    if (!window.telmovilSupabase) throw new Error('Supabase no está configurado.');
    if (!productId) throw new Error('No se encontró el identificador del producto. Recarga Administración e inténtalo de nuevo.');
    const { data, error } = await window.telmovilSupabase
      .from('products')
      .delete()
      .eq('id', productId)
      .select('id')
      .maybeSingle();
    if (error) throw error;
    if (!data) {
      throw new Error('Supabase no eliminó el producto. Revisa que la política products_admin_delete esté aplicada y que tu cuenta tenga acceso de administración.');
    }

    // La eliminación del registro ya quedó guardada; si la imagen no se puede
    // quitar por permisos, el producto igualmente desaparece del catálogo.
    try {
      const url = new URL(imageUrl);
      const marker = '/storage/v1/object/public/product-images/';
      const markerIndex = url.pathname.indexOf(marker);
      if (markerIndex >= 0) {
        const imagePath = decodeURIComponent(url.pathname.slice(markerIndex + marker.length));
        await window.telmovilSupabase.storage.from('product-images').remove([imagePath]);
      }
    } catch (storageError) {
      console.warn('El producto se eliminó, pero no se pudo quitar su imagen.', storageError);
    }
  }

  function categoryKey(category) {
    const value = String(category || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    if (value.includes('audio')) return 'audio';
    if (value.includes('vestible') || value.includes('wearable')) return 'wearables';
    if (value.includes('informatica') || value.includes('comput')) return 'computing';
    if (value.includes('telefono') || value.includes('phone')) return 'phones';
    if (value.includes('espacial') || value.includes('spatial') || value.includes('rv')) return 'spatial';
    return 'computing';
  }

  function fallbackImage(category) {
    const index = {
      audio: 2,
      wearables: 3,
      computing: 0,
      phones: 1,
      spatial: 3
    }[categoryKey(category)];
    return fallbackImages[index];
  }

  function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, (character) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    })[character]);
  }

  function prepareImage(file) {
    if (!file) return Promise.resolve(null);
    if (!file.type.startsWith('image/')) return Promise.reject(new Error('El archivo debe ser una imagen.'));
    if (file.size > 5 * 1024 * 1024) return Promise.reject(new Error('La imagen debe pesar 5 MB o menos.'));

    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('No se pudo leer la imagen.'));
      reader.onload = () => {
        const image = new Image();
        image.onerror = () => reject(new Error('No se pudo procesar la imagen.'));
        image.onload = () => {
          const maxSide = 1000;
          const scale = Math.min(1, maxSide / Math.max(image.width, image.height));
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(image.width * scale));
          canvas.height = Math.max(1, Math.round(image.height * scale));
          const context = canvas.getContext('2d');
          if (!context) return reject(new Error('No se pudo procesar la imagen.'));
          context.fillStyle = '#ffffff';
          context.fillRect(0, 0, canvas.width, canvas.height);
          context.drawImage(image, 0, 0, canvas.width, canvas.height);

          let quality = 0.78;
          let dataUrl = canvas.toDataURL('image/jpeg', quality);
          while (dataUrl.length > 650000 && quality > 0.4) {
            quality -= 0.1;
            dataUrl = canvas.toDataURL('image/jpeg', quality);
          }
          resolve(dataUrl);
        };
        image.src = String(reader.result);
      };
      reader.readAsDataURL(file);
    });
  }

  window.TelmovilCatalog = { getProducts, saveProduct, updateStock, deleteProduct, categoryKey, fallbackImage, escapeHtml, safeImageUrl, prepareImage };
})();
