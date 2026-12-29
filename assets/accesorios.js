(function(root){
  const accessories = {
    cases: 'Fundas y protectores',
    screens: 'Protectores de pantalla',
    headphones: 'Auriculares',
    chargers: 'Cargadores',
    straps: 'Correas para Apple Watch',
    cables: 'Cables y adaptadores',
    batteries: 'Baterías portátiles',
    mounts: 'Soportes',
    other: 'Otros accesorios'
  };
  if(typeof module !== 'undefined' && module.exports) module.exports = accessories;
  else root.TelmovilAccessories = accessories;
})(globalThis);
