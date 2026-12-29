(function (Excel) {
  const columns = {
    sku: 'SKU', name: 'Producto', category: 'Categoría', price: 'Precio USD', stock: 'Stock',
    ram: 'RAM', storage_capacity: 'Almacenamiento', processor: 'Procesador',
    description: 'Descripción', image_url: 'Imagen URL'
  };
  const accessories = typeof document==='undefined' ? require('./accesorios.js') : window.TelmovilAccessories;
  const categories = ['Teléfonos','Audio','Dispositivos vestibles','Informática','RV y realidad espacial',...Object.values(accessories)];
  const normalize = s => String(s).trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();

  function workbook(products = []) {
    const book = new Excel.Workbook();
    const sheet = book.addWorksheet('Inventario',{views:[{state:'frozen',ySplit:1,xSplit:1}]});
    sheet.columns = Object.entries(columns).map(([key,header],i) =>
      ({key,header,width:[26,36,28,18,13,14,21,26,52,50][i]}));
    sheet.getColumn(1).numFmt = '@';
    sheet.getColumn(4).numFmt = '0.00';
    sheet.addRows(products);
    sheet.autoFilter = 'A1:J1';
    sheet.dataValidations.add('C2:C2001',{type:'list',formulae:['"'+categories.join(',')+'"']});
    const help = book.addWorksheet('Instrucciones');
    help.getColumn(1).width = 112;
    [
      'TELMOVIL    /    Cómo actualizar el inventario',
      'Trabaja en Inventario. Usa hasta 2000 filas por archivo y conserva los encabezados.',
      'Para actualizar, exporta primero el inventario actual. Mantén el SKU de cada variante.',
      'El precio es el precio base en USD. Stock es la cantidad total disponible, no la cantidad que llegó.',
      'Para SKU existentes solo se cambian Precio USD y Stock. Puedes dejar uno vacío para conservarlo.',
      'Para productos nuevos completa las cinco primeras columnas. Las demás son opcionales.',
      'Usa valores sin fórmulas. La imagen puede ser una URL https. Si falta, se mostrará Imagen pendiente.',
      'Accesorios: usa un SKU por modelo, color y tamaño. Indica la compatibilidad en Descripción.',
      'Ejemplo ficticio (no se importa)    SAM-001   |   Galaxy A16 128 GB   |   Teléfonos   |   145.00   |   20'
    ].forEach(line => { help.addRow([line]).height=26; });
    for (const tab of [sheet,help]) {
      const header=tab.getRow(1);
      header.height=30;
      header.eachCell(cell=>{
        cell.fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF17251D'}};
        cell.font={bold:true,color:{argb:'FFCAFF62'}};
        cell.alignment={vertical:'middle'};
      });
    }
    return book;
  }

  function review(sheet, products) {
    if (!sheet || sheet.rowCount>2001 || sheet.columnCount>60) throw Error('Usa la plantilla con hasta 2000 productos.');
    const map = new Map(), seen = new Set(), changes=[], lines=[];
    const current = new Map(products.map(p=>[p.sku,p]));
    sheet.getRow(1).eachCell((cell,index)=>{
      const key=Object.keys(columns).find(k=>normalize(columns[k])===normalize(cell.text));
      if (!key) return;
      if (map.has(key)) throw Error('Columna repetida: '+columns[key]);
      map.set(key,index);
    });
    if (!map.has('sku') || !(map.has('price') || map.has('stock'))) throw Error('Falta SKU, Precio USD o Stock. Revisa la plantilla.');
    let errors=0, added=0, same=0;
    sheet.eachRow((row,n)=>{
      if(n===1) return;
      const item={};
      try {
        for(const [key,index] of map) {
          const value=row.getCell(index).value;
          if(value!=null && !['string','number'].includes(typeof value)) throw Error('Usa valores simples en '+columns[key]);
          item[key]=String(value ?? '').trim();
        }
        if(!Object.values(item).some(Boolean)) return;
        const sku=item.sku=item.sku.toUpperCase();
        if(!/^[A-Z0-9][A-Z0-9._-]{0,63}$/.test(sku)) throw Error('SKU vacío o inválido');
        if(seen.has(sku)) throw Error('SKU repetido');
        seen.add(sku);
        const old=current.get(sku);
        if(old && item.name && item.name!==old.name) throw Error('El SKU pertenece a '+old.name);
        const price=String(item.price || old?.price || '').replace(',','.');
        const stock=String(item.stock || (old?.stock ?? ''));
        if(!/^\d{1,8}(\.\d{1,2})?$/.test(price) || +price<=0) throw Error('Precio inválido');
        if(!/^\d+$/.test(stock) || +stock>2147483647) throw Error('Stock inválido');
        item.price=+price;
        item.stock=+stock;
        if(!old) {
          if(!item.name) throw Error('Falta el producto');
          item.category=categories.find(c=>normalize(c)===normalize(item.category));
          if(!item.category) throw Error('Categoría inválida');
          if(item.image_url && !/^https:\/\//i.test(item.image_url)) throw Error('Usa imagen HTTPS o deja en blanco');
          if(item.image_url) new URL(item.image_url);
          added++;
        } else {
          if(+old.price===item.price && old.stock===item.stock) { same++; return; }
          Object.assign(item,{old_id:old.id,old_price:old.price,old_stock:old.stock});
        }
        changes.push(item);
        lines.push([n,sku,old?.name || item.name,old?'Actualizar':'Nuevo',
          (old?old.price+' → ':'')+price,(old?old.stock+' → ':'')+stock]);
      } catch(e) {
        errors++;
        lines.push([n,item.sku||'',item.name||'','Error: '+e.message,'','']);
      }
    });
    return {changes,lines,errors,summary:added+' nuevos · '+(changes.length-added)+' actualizaciones · '+same+' sin cambios · '+errors+' errores'};
  }

  function csvSheet(text){
    const sheet=new Excel.Workbook().addWorksheet('Inventario');
    const separator=text.split(/[\r\n]/,1)[0].includes(';')?';':',';
    let row=[], value='', quoted=false;
    for(let i=0;i<=text.length;i++){
      const c=text[i] ?? '\n';
      if(c==='"'){
        if(quoted && text[i+1]==='"'){ value+='"'; i++; }
        else quoted=!quoted;
      } else if(!quoted && (c===separator || c==='\n' || c==='\r')){
        row.push(value);
        value='';
        if(row.length>60) throw Error('Demasiadas columnas.');
        if(c!==separator){
          if(row.some(v=>v.trim())) sheet.addRow(row);
          if(sheet.rowCount>2001) throw Error('Máximo 2000 productos por archivo.');
          row=[];
          if(c==='\r' && text[i+1]==='\n') i++;
        }
      } else value+=c;
    }
    if(quoted) throw Error('Hay comillas sin cerrar en el CSV.');
    return sheet;
  }
  if(typeof document==='undefined') { module.exports={workbook,review,csvSheet}; return; }
  const el=id=>document.getElementById('xlsx-'+id);
  let pending=[];
  function reset(){
    pending=[];
    el('confirm').hidden=true;
    el('preview').replaceChildren();
    el('message').textContent='';
  }
  async function catalog(){
    const rows=[];
    for(;;){
      const {data,error}=await window.telmovilSupabase.from('products')
        .select('id,'+Object.keys(columns).join(',')).order('id').range(rows.length,rows.length+499);
      if(error) throw Error(error.code==='42703'?'Primero ejecuta supabase-inventory.sql en Supabase.':error.message);
      if(!data.length) return rows;
      rows.push(...data);
    }
  }
  function action(id,fn){
    el(id).onclick=async()=>{
      const controls=['file','review','confirm','export'].map(el);
      controls.forEach(c=>c.disabled=true);
      el('message').textContent='Procesando…';
      try { await fn(); }
      catch(e){ reset(); el('message').textContent=e.message; }
      finally { controls.forEach(c=>c.disabled=false); }
    };
  }
  el('file').onchange=()=>{
    reset();
    el('name').textContent=el('file').files[0]?.name || 'Arrastra o elige tu archivo';
  };
  for(const event of ['dragenter','dragleave','drop']){
    el('file').addEventListener(event,()=>el('drop').classList.toggle('dragging',event==='dragenter'));
  }
  action('export',async()=>{
    reset();
    const rows=await catalog();
    const buffer=await workbook(rows).xlsx.writeBuffer();
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([buffer]));
    a.download='Inventario-Telmovil-'+new Date().toISOString().slice(0,10)+'.xlsx';
    a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),30000);
    el('message').textContent=rows.length+' productos exportados.';
  });
  action('review',async()=>{
    reset();
    const file=el('file').files[0];
    if(!file || !/\.(xlsx|csv)$/i.test(file.name) || file.size>5242880) throw Error('Selecciona un archivo .xlsx o .csv de hasta 5 MB.');
    el('message').textContent='Revisando inventario…';
    let sheet;
    if(/\.csv$/i.test(file.name)) sheet=csvSheet(await file.text());
    else {
      const book=new Excel.Workbook();
      await book.xlsx.load(await file.arrayBuffer());
      sheet=book.getWorksheet('Inventario') || book.worksheets[0];
    }
    const result=review(sheet,await catalog());
    el('message').textContent=result.summary+(result.errors?' · Corrige el archivo y vuelve a seleccionarlo.':'');
    for(const values of [['Fila','SKU','Producto','Resultado','USD','Stock'],...result.lines]){
      const tr=el('preview').insertRow();
      for(const value of values){
        const cell=tr.insertCell();
        cell.className='p-2 border-b';
        cell.textContent=value;
      }
    }
    if(!result.errors && result.changes.length){
      pending=result.changes;
      el('confirm').hidden=false;
    }
  });
  action('confirm',async()=>{
    if(!pending.length) return;
    const {data,error}=await window.telmovilSupabase.rpc('import_inventory',{rows_json:pending});
    if(error) throw error;
    reset();
    el('file').value='';
    el('file').onchange();
    el('message').textContent='Importación completada. Productos guardados: '+data;
    window.dispatchEvent(new Event('telmovil:inventory-changed'));
  });
})(typeof document==='undefined'?require('./exceljs.min.js'):window.ExcelJS);
