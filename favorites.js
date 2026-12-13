const Favorites = (() => {
  const FSTAT = {
    interesa: '👀 Interesa',
    visitado: '🚶 Visitado',
    oferta: '✉️ Oferta hecha',
    descartado: '❌ Descartado',
  };
  const numbers = ['price', 'sz', 'rent', 'capex', 'furniture', 'ts', 'upd'];
  const fields = ['id', 'code', 'status', 'notes', 'rental', 'purchase', 'red', ...numbers];
  function serialize(items) {
    return JSON.stringify({ items }, ['items', ...fields], 2);
  }

  function merge(existing, text, municipalities) {
    const payload = JSON.parse(text);
    const items = Array.isArray(payload) ? payload : payload?.items;
    if (!Array.isArray(items)) throw Error('Se esperaba una lista de favoritos.');
    const ids = new Set(existing.map((f) => f.id)),
      codes = new Set(existing.map((f) => f.code));
    const result = existing.slice();
    for (const [index, f] of items.entries()) {
      if (
        !f ||
        typeof f.id !== 'string' ||
        !/^[a-zA-Z0-9_-]{1,128}$/.test(f.id) ||
        !municipalities.has(f.code) ||
        typeof f.status !== 'string' ||
        !Object.hasOwn(FSTAT, f.status) ||
        typeof f.notes !== 'string' ||
        ('rental' in f && !['home', 'rooms'].includes(f.rental)) ||
        ('purchase' in f && !['used', 'new'].includes(f.purchase)) ||
        ('red' in f && ![0, 50, 60, 70, 90, 100].includes(f.red)) ||
        numbers.some((k) => f[k] != null && (!Number.isFinite(f[k]) || f[k] < 0))
      )
        throw Error('Favorito no válido en posición ' + (index + 1));
      if (ids.has(f.id) || codes.has(f.code)) continue;
      result.push(
        Object.fromEntries(fields.filter((k) => Object.hasOwn(f, k)).map((k) => [k, f[k]])),
      );
      ids.add(f.id);
      codes.add(f.code);
    }
    return result;
  }
  return { FSTAT, serialize, merge };
})();
if (typeof module !== 'undefined') module.exports = Favorites;
