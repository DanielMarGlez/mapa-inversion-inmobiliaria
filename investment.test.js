const test = require('node:test');
const assert = require('node:assert/strict');
const { engine, beRent, purchaseTax, reduction } = require('./investment');
const { reportHTML } = require('./report');
const { merge, serialize } = require('./favorites');

const base = {
  price: 110000,
  sz: 55,
  rentM: 880,
  H: 5,
  fin: 0.8,
  yrs: 25,
  rate: 0.03,
  tax: purchaseTax('28079', 110000, 'used'),
  oth: 0.015,
  red: 0.5,
  mtr: 0.3,
  ga: 0.25,
  vac: 0.5 / 12,
  g: 0.03,
  infl: 0.02,
  plv: 0.005,
};
const close = (x, y) => assert.ok(Math.abs(x - y) < 1e-7, `${x} ≠ ${y}`);

test('La vacancia solo reduce el ingreso, incluso con inflación y estrés de renta', () => {
  const normal = engine(base),
    stress = engine({ ...base, vac: 2 / 12 });
  for (const [i, row] of stress.rows.entries()) {
    close(row.opex, normal.rows[i].opex);
    close(row.opex, 880 * 12 * 1.02 ** i * 0.25);
    close(row.rent, 880 * 10 * 1.02 ** i);
  }
  close(engine({ ...base, rentK: 0.9 }).rows[1].opex, 880 * 0.9 * 12 * 1.02 * 0.25);
});

test('El alquiler mínimo equilibra el flujo antes de IRPF con y sin intereses', () => {
  for (const rate of [0, 0.03])
    for (const vac of [0, 2 / 12]) {
      const input = { ...base, rate, vac };
      const { pay, be } = beRent(input);
      close(be, pay / (1 - vac - base.ga));
      const e = engine({ ...input, rentM: be }),
        r = e.rows[0];
      close(r.cf + r.tax, 0);
      close(e.be, (1 - vac) * 100);
      close(e.be, (100 * (r.opex + r.int + r.prin)) / r.grossRent);
    }
  assert.equal(beRent({ ...base, fin: 0 }).be, null);
  assert.equal(beRent({ ...base, vac: 0.75 }).be, null);
  close(engine({ ...base, fin: 0 }).be, 25);
});

test('La modalidad solo modifica la reducción del rendimiento positivo', () => {
  const annual = (mode) => engine({ ...base, red: reduction(mode) / 100 }).rows[0];
  const home = annual('home'),
    rooms = annual('rooms');
  assert.ok(home.tax > 0);
  close(rooms.tax, (rooms.rent - rooms.opex - rooms.amort - rooms.int) * 0.3);
  close(rooms.tax, 2 * home.tax);
  close(home.cf - rooms.cf, home.tax);
  assert.equal(engine({ ...base, rentM: 1 }).rows[0].tax, 0);
});

test('ITP autonómico, ajuste manual y obra nueva con IVA o IGIC y AJD', () => {
  const tax = (code, ...opts) => purchaseTax(code, 110000, ...opts);
  for (const [code, percent] of Object.entries({
    28079: 6,
    46001: 9,
    39001: 9,
    30001: 7.75,
    15001: 8,
  }))
    assert.equal(tax(code, 'used').percent, percent);
  assert.equal(tax('46001', 'used', '10').percent, 10);
  close(purchaseTax('08019', 800000, 'used').percent, 10.25);
  assert.equal(tax('35001', 'new').percent, 7.75);
  assert.equal(tax('38001', 'new', 'auto', 6.5).percent, 7.25);
  const madrid = tax('28079', 'new', '9');
  assert.equal(madrid.percent, 10.75);
  close(engine({ ...base, tax: madrid }).costs, 110000 * 0.1225);
});

test('Reforma al 3 % y mobiliario al 10 % con límite al vender', () => {
  for (const H of [5, 10, 12]) {
    const bare = engine({ ...base, H }),
      full = engine({ ...base, H, capex: 10000, furniture: 5000 });
    close(full.equity - bare.equity, 15000);
    full.rows.forEach((r, i) => close(r.amort - bare.rows[i].amort, 300 + (i < 10 ? 500 : 0)));
    close(full.gain - bare.gain, -15000 + 300 * H + 500 * Math.min(10, H));
  }
});

test('reportHTML usa el tamaño y precio del piso y el mismo escenario que la venta', () => {
  const html = reportHTML({
    e: engine(base),
    priceRates: [2.5, base.g * 100, 4.1],
    r: ['45145', 'Recas', 'Toledo', 5037],
    f: [983, 900, 1100, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1],
    iv: [],
    S: [],
    img: '',
    chart: '',
    sel: (id) => ({ sz: '80', rate: '3', rental: 'Vivienda habitual' })[id] || '',
  });
  assert.match(html, /16,0 €\/m²\/mes/);
  assert.match(html, /55 m² · 110\.000 € \(2000 €\/m²/);
  assert.ok(
    html.includes(
      'Escenario precio anual 3/5/10 años (según escenario elegido)</td><td>2,5 % / 3,0 % / 4,1 %',
    ),
  );
  assert.ok(html.includes('Venta año 5 (3,0 %/año)'));
  assert.ok(!html.includes('centrada en ritmo reciente'));
});

const fav = { id: 'a', code: '28079', status: 'interesa', notes: 'Ático', sz: 55, furniture: 2500 };
const known = new Set(['28079', '08019']);
test('Favoritos conserva modalidad, compra y reducción manual sin exigirlas en datos antiguos', () => {
  for (const settings of [
    {},
    { rental: 'rooms', purchase: 'new' },
    { rental: 'home', purchase: 'used', red: 60 },
  ]) {
    const items = [{ ...fav, ...settings }];
    assert.deepEqual(merge([], serialize(items), known), items);
  }
});
test('Favoritos conserva datos, omite temporizadores y fusiona por id o municipio', () => {
  const json = serialize([{ ...fav, _t: 123 }]);
  assert.deepEqual(merge([], json, known), [fav]);
  const second = { ...fav, id: 'b', code: '08019' };
  assert.deepEqual(
    merge(
      [fav],
      JSON.stringify([{ ...second, id: 'a' }, { ...fav, id: 'c' }, second, second]),
      known,
    ),
    [fav, second],
  );
});

test('Un archivo incorrecto se rechaza completo sin alterar los favoritos', () => {
  const current = [fav];
  for (const bad of [
    { id: "'" },
    { code: '00000' },
    { price: '100' },
    { rent: -1 },
    { status: 'otro' },
    { notes: 42 },
    { rental: 'hotel' },
    { purchase: null },
    { red: 110 },
  ])
    assert.throws(() => merge(current, serialize([{ ...fav, ...bad }]), known));
  assert.throws(() => merge(current, '{}', known));
  assert.deepEqual(current, [fav]);
});
