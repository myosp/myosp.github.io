'use strict';

const skpText = value => String(value ?? '');
const skpKey = value => skpText(value).trim().replace(/\s+/g, ' ').toLocaleLowerCase('id');
const skpColumns = [
  'RHK Pimpinan/Atasan', 'RHK Ketua Tim', 'RHK', 'RHK Anggota Tim',
  'IKI Ketua Tim', 'IKI', 'IKI Anggota Tim', 'Aspek Ketua Tim', 'Aspek', 'Aspek Anggota Tim',
  'Target Ketua Tim', 'Target', 'Target Anggota Tim', 'Target Tahunan'
];

function filterSkp(rows, { unit, sheet, aspect, query }) {
  const words = skpKey(query).split(' ').filter(Boolean);
  return rows.filter(row => {
    if (unit && row.unit !== unit || sheet && row.sheet !== sheet) return false;
    if (aspect && ![...row.values].some(([key, value]) => key.startsWith('Aspek') && skpKey(value) === aspect)) return false;
    const haystack = skpKey([row.unit, row.sheet, ...row.values.values()].join(' '));
    return words.every(word => haystack.includes(word));
  });
}

function setupSkp() {
  const get = id => document.getElementById('skp-' + id);
  const controls = ['unit', 'sheet', 'aspect', 'search'].map(get);
  const pageSize = 25;
  let rows = [], columns = [], page = 0;

  function render() {
    const [unit, sheet, aspect, query] = controls.map(control => control.value);
    const visible = filterSkp(rows, { unit, sheet, aspect, query });
    const start = page * pageSize;
    const batch = visible.slice(start, start + pageSize);
    const body = document.createDocumentFragment();
    for (const row of batch) {
      const tr = document.createElement('tr');
      const values = [row.unit, row.sheet, String(row.row), ...columns.map(key => row.values.get(key))];
      values.forEach((value, index) => {
        const cell = document.createElement('td');
        if (value) {
          const content = document.createElement('div');
          content.className = 'skp-cell';
          const text = document.createElement('span');
          text.textContent = value;
          const copy = document.createElement('button');
          copy.type = 'button';
          copy.textContent = 'Salin';
          const label = ['Unit', 'Tabel sumber', 'Baris sumber'][index] || columns[index - 3];
          copy.setAttribute('aria-label', 'Salin ' + label + ', baris sumber ' + row.row);
          copy.addEventListener('click', async () => {
            try {
              await navigator.clipboard.writeText(value);
              get('copy-status').textContent = label + ' disalin.';
              copy.textContent = 'Tersalin';
              setTimeout(() => { copy.textContent = 'Salin'; }, 1300);
            } catch {
              const range = document.createRange();
              range.selectNodeContents(text);
              const selection = window.getSelection();
              selection?.removeAllRanges();
              selection?.addRange(range);
              get('copy-status').classList.remove('sr-only');
              get('copy-status').textContent = 'Sel dipilih. Gunakan menu Salin atau Ctrl/Cmd+C.';
            }
          });
          content.append(text, copy);
          cell.append(content);
        }
        tr.append(cell);
      });
      body.append(tr);
    }
    get('body').replaceChildren(body);
    get('prev').disabled = page === 0;
    get('next').disabled = start + pageSize >= visible.length;
    get('count').textContent = visible.length ? (start + 1) + '–' + (start + batch.length) + ' dari ' + visible.length + ' baris' : 'Tidak ada baris yang cocok.';
  }

  function fill(select, entries) {
    select.length = 1;
    for (const [value, label] of entries) select.add(new Option(label, value));
    select.value = '';
  }

  function show(data) {
    rows = data;
    page = 0;
    const available = new Set(data.flatMap(row => [...row.values.keys()]));
    columns = [...skpColumns.filter(key => available.has(key)), ...[...available].filter(key => !skpColumns.includes(key))];
    const header = document.createElement('tr');
    for (const label of ['Unit', 'Tabel sumber', 'Baris sumber', ...columns]) {
      const th = document.createElement('th');
      th.scope = 'col';
      th.textContent = label;
      header.append(th);
    }
    get('head').replaceChildren(header);
    const list = key => [...new Set(data.map(row => row[key]))].sort((a, b) => a.localeCompare(b, 'id')).map(value => [value, value]);
    fill(get('unit'), list('unit'));
    fill(get('sheet'), list('sheet'));
    const aspects = new Map();
    for (const row of data) for (const [key, value] of row.values) if (key.startsWith('Aspek')) aspects.set(skpKey(value), value.trim());
    fill(get('aspect'), [...aspects].sort(([a], [b]) => a.localeCompare(b, 'id')));
    get('search').value = '';
    get('results').hidden = !rows.length;
    render();
  }

  async function loadSnapshot() {
    get('retry').hidden = true;
    get('load').textContent = 'Memuat data SKP…';
    try {
      const response = await fetch('assets/data/skp-2027.json', { cache: 'no-cache' });
      if (!response.ok) throw Error('Data SKP tidak tersedia');
      const snapshot = await response.json();
      if (!Array.isArray(snapshot.rows) || !snapshot.rows.length) throw Error('Data SKP kosong');
      const data = snapshot.rows.map(row => ({ ...row, values: new Map(row.values) }));
      show(data);
      get('load').textContent = data.length + ' baris dari ' + new Set(data.map(row => row.unit)).size + ' unit.';
    } catch {
      get('load').textContent = 'Data SKP belum dapat dimuat.';
      get('retry').hidden = false;
    }
  }
  get('retry').addEventListener('click', loadSnapshot);
  controls.forEach(control => control.addEventListener(control.type === 'search' ? 'input' : 'change', () => { page = 0; render(); }));
  get('prev').addEventListener('click', () => { page--; render(); });
  get('next').addEventListener('click', () => { page++; render(); });
  return loadSnapshot();
}

setupSkp();
