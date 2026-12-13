// Los porcentajes de la tabla se expresan en puntos. El motor usa fracciones.
const Investment = (() => {
  const PCA = {
    '04': 1,
    11: 1,
    14: 1,
    18: 1,
    21: 1,
    23: 1,
    29: 1,
    41: 1,
    22: 2,
    44: 2,
    50: 2,
    33: 3,
    '07': 4,
    35: 5,
    38: 5,
    39: 6,
    '05': 7,
    '09': 7,
    24: 7,
    34: 7,
    37: 7,
    40: 7,
    42: 7,
    47: 7,
    49: 7,
    '02': 8,
    13: 8,
    16: 8,
    19: 8,
    45: 8,
    '08': 9,
    17: 9,
    25: 9,
    43: 9,
    '03': 10,
    12: 10,
    46: 10,
    '06': 11,
    10: 11,
    15: 12,
    27: 12,
    32: 12,
    36: 12,
    28: 13,
    30: 14,
    31: 15,
    '01': 16,
    20: 16,
    48: 16,
    26: 17,
    51: 18,
    52: 19,
  };
  // Tipos orientativos o primer tramo. Valencia e IGIC usan supuestos editables.
  const ITP = [null, 7, 8, 8, 8, 6.5, 9, 8, 9, 10, 10, 8, 8, 6, 7.75, 6, 4, 7, 3, 3];
  const AJD = [
    null,
    1.2,
    1.5,
    1.2,
    1.5,
    0.75,
    1.5,
    1.5,
    1.5,
    1.5,
    1.4,
    1.5,
    1.5,
    0.75,
    1.5,
    0.5,
    0.5,
    1,
    0.25,
    0.25,
  ];

  function purchaseTax(code, price, type, override = 'auto', igic = 6.5) {
    const ca = PCA[code.slice(0, 2)];
    if (type === 'new') {
      const canarias = ca === 5;
      const indirect = canarias ? igic : 10;
      const label = (canarias ? 'IGIC ' : 'IVA ') + indirect + ' % + AJD ' + AJD[ca] + ' %';
      return { label: label.replaceAll('.', ','), percent: indirect + AJD[ca] };
    }
    let percent = ITP[ca];
    if (override !== 'auto') percent = Number(override);
    else if (ca === 9 && price > 600000) {
      // Tarifa progresiva catalana.
      const extra =
        Math.max(price - 600000, 0) + Math.max(price - 900000, 0) + Math.max(price - 1500000, 0);
      percent += extra / price;
    }
    return { label: 'ITP', percent };
  }

  function beRent({ price, fin, rate, yrs, vac, ga }) {
    const loan = price * fin,
      mr = rate / 12,
      n = yrs * 12;
    const pay = mr ? (loan * mr) / (1 - Math.pow(1 + mr, -n)) : loan / n;
    const margin = 1 - vac - ga;
    return { loan, mr, pay, be: loan && margin > 0 ? pay / margin : null };
  }

  function income(grossRent, vac, ga) {
    return { grossRent, rent: grossRent * (1 - vac), opex: grossRent * ga };
  }

  function savTax(g) {
    if (g <= 0) return 0;
    const B = [
      [6000, 0.19],
      [50000, 0.21],
      [200000, 0.23],
      [300000, 0.27],
      [1e12, 0.3],
    ];
    let t = 0,
      prev = 0;
    for (const [lim, r] of B) {
      if (g > prev) {
        t += (Math.min(g, lim) - prev) * r;
        prev = lim;
      }
    }
    return t;
  }
  function irr(cf) {
    let lo = -0.99,
      hi = 1;
    const npv = (r) => cf.reduce((a, v, t) => a + v / Math.pow(1 + r, t), 0);
    if (npv(lo) * npv(hi) > 0) return NaN;
    for (let i = 0; i < 80; i++) {
      const m = (lo + hi) / 2;
      if (npv(lo) * npv(m) <= 0) hi = m;
      else lo = m;
    }
    return (lo + hi) / 2;
  }
  function engine(o) {
    const {
      price,
      sz,
      H,
      rentM,
      capex = 0,
      furniture = 0,
      g,
      tax,
      oth,
      ga,
      infl,
      vac,
      red,
      mtr,
      plv,
    } = o;
    const { loan, mr, pay } = beRent(o);
    const costs = price * (tax.percent / 100 + oth);
    const invested = price + costs + capex + furniture;
    const equity = invested - loan;
    const building = 0.5 * (price + costs) + capex;
    const cfs = [-equity],
      rows = [];
    let bal = loan,
      taxSum = 0,
      depreciation = 0;
    for (let y = 1; y <= H; y++) {
      const grossRent = rentM * (o.rentK || 1) * 12 * Math.pow(1 + infl, y - 1);
      const { rent, opex } = income(grossRent, vac, ga);
      const amort =
        Math.min(building, y * 0.03 * building) -
        Math.min(building, (y - 1) * 0.03 * building) +
        (y <= 10 ? furniture / 10 : 0);
      depreciation += amort;
      let int = 0,
        prin = 0;
      for (let k = 0; k < 12 && bal > 0; k++) {
        const interest = bal * mr,
          principal = Math.min(bal, pay - interest);
        int += interest;
        prin += principal;
        bal -= principal;
      }
      const debt = int + prin,
        net = rent - opex - int - amort;
      const tax = Math.max(0, net) * (1 - red) * mtr;
      taxSum += tax;
      const cf = rent - opex - debt - tax;
      rows.push({
        y,
        grossRent,
        rent,
        opex,
        amort,
        int,
        prin,
        tax,
        cf,
        dscr: debt ? (rent - opex) / debt : null,
      });
      cfs.push(cf);
    }
    // Se supone que el mobiliario se transmite junto con la vivienda.
    const sale = price * Math.pow(1 + g, H) * (o.saleK || 1),
      saleCost = sale * (0.03 + plv);
    const gain = sale - saleCost - (invested - depreciation),
      gtax = savTax(gain);
    const endEq = sale - saleCost - gtax - bal;
    cfs[H] += endEq;
    const r1 = rows[0],
      noi1 = r1.rent - r1.opex;
    return {
      H,
      sz,
      capex,
      furniture,
      rentM,
      price,
      costs,
      tax,
      loan,
      equity,
      pay,
      rows,
      sale,
      saleCost,
      gain,
      gtax,
      bal,
      endEq,
      g,
      irr: irr(cfs) * 100,
      coc: (r1.cf / equity) * 100,
      dscr: r1.dscr,
      be: ((r1.opex + r1.int + r1.prin) / r1.grossRent) * 100,
      yoc: (noi1 / invested) * 100,
      multiple: cfs.slice(1).reduce((a, v) => a + v, 0) / equity,
      taxSum,
    };
  }

  const reduction = (mode) => (mode === 'rooms' ? 0 : 50);
  return { engine, beRent, income, purchaseTax, reduction };
})();
if (typeof module !== 'undefined') module.exports = Investment;
