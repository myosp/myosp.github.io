'use strict';

const skpText = value => String(value ?? '');
const skpKey = value => skpText(value).trim().replace(/\s+/g, ' ').toLocaleLowerCase('id');
const skpColumns = [
  'RHK Pimpinan/Atasan', 'RHK Ketua Tim', 'RHK', 'RHK Anggota Tim',
  'IKI Ketua Tim', 'IKI', 'IKI Anggota Tim', 'Aspek Ketua Tim', 'Aspek', 'Aspek Anggota Tim',
  'Target Ketua Tim', 'Target', 'Target Anggota Tim', 'Target Tahunan'
];

function isSkpHeader(row) {
  const labels = row.map(skpKey);
  return labels.some(label => /^(rencana hasil kerja|rencana kinerja atasan)/.test(label)) &&
    labels.some(label => /^(iki |indikator kinerja individu)/.test(label));
}

function skpColumnName(heading) {
  const label = skpKey(heading);
  if (/^rencana (hasil kerja (pimpinan|atasan)|kinerja atasan)/.test(label)) return 'RHK Pimpinan/Atasan';
  if (label.startsWith('rencana hasil kerja ketua tim')) return 'RHK Ketua Tim';
  if (label.startsWith('rencana hasil kerja anggota tim')) return 'RHK Anggota Tim';
  if (label.startsWith('rencana hasil kerja (+ renkin)')) return 'RHK';
  if (label.startsWith('indikator kinerja individu')) return 'IKI';
  if (label.startsWith('target ketua tim')) return 'Target Ketua Tim';
  if (label.startsWith('target anggota tim')) return 'Target Anggota Tim';
  if (label === 'target tahunan') return 'Target Tahunan';
  if (label === 'iki ketua tim') return 'IKI Ketua Tim';
  if (label === 'iki anggota tim') return 'IKI Anggota Tim';
  if (label === 'target') return 'Target';
  const quarter = label.match(/^target tw\s*([1-4])\b/);
  return quarter ? 'Target TW ' + quarter[1] : skpText(heading).trim().replace(/\s+/g, ' ');
}

function excelColumnLabel(column) {
  let label = '';
  for (let n = column + 1; n > 0; n = Math.floor((n - 1) / 26)) {
    label = String.fromCharCode(65 + (n - 1) % 26) + label;
  }
  return label;
}

function rowsFromSkp(grid, unit, sheet, merged = []) {
  const rows = [];
  let fields = [];
  for (const [index, row] of grid.entries()) {
    if (isSkpHeader(row)) {
      const labels = row.map(skpColumnName);
      const aspectCount = labels.filter(label => skpKey(label) === 'aspek').length;
      let aspectIndex = 0;
      const seen = new Map();
      fields = labels.map((label, column) => {
        if (!label) return 'Kolom ' + excelColumnLabel(column);
        if (skpKey(label) === 'aspek') {
          label = aspectCount > 1 ? ['Aspek Ketua Tim', 'Aspek Anggota Tim'][aspectIndex++] || 'Aspek' : 'Aspek';
        }
        const count = (seen.get(skpKey(label)) || 0) + 1;
        seen.set(skpKey(label), count);
        return count > 1 ? label + ' (' + count + ')' : label;
      });
      continue;
    }
    if (!fields.length) continue;
    const content = row.map(skpKey).filter(Boolean);
    if (!content.length || content[0].startsWith('*)') || content[0] === 'skp pejabat fungsional') continue;
    const relevant = fields.some((key, col) => /^(RHK|IKI|Target|Aspek)(?:\s|$)/.test(key) && skpKey(row[col]));
    if (!relevant) continue;
    const values = new Map();
    fields.forEach((key, column) => {
      const value = skpText(row[column]);
      if (key && value.trim()) values.set(key, value);
    });
    for (const {s, e} of merged) {
      const key = fields[s.c];
      if (s.c !== e.c || s.r >= index || index > e.r || !key || values.has(key)) continue;
      const source = grid[s.r] || [];
      if (!isSkpHeader(source) && skpKey(source[s.c])) values.set(key, skpText(source[s.c]));
    }
    rows.push({ unit, sheet, row: index + 1, values });
  }
  return rows;
}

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
  let rows = [], columns = [], page = 0, loadVersion = 0;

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
          const label = ['Unit', 'Tab sumber', 'Baris Excel'][index] || columns[index - 3];
          copy.setAttribute('aria-label', 'Salin ' + label + ', baris Excel ' + row.row);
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
    for (const label of ['Unit', 'Tab sumber', 'Baris Excel', ...columns]) {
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

  get('files').addEventListener('change', async event => {
    const version = ++loadVersion;
    const files = [...event.target.files];
    if (!files.length) return;
    get('load').textContent = 'Membaca file Excel…';
    if (!globalThis.XLSX) {
      get('load').textContent = 'Pembaca Excel belum termuat. Periksa koneksi, lalu muat ulang halaman.';
      return;
    }
    const results = await Promise.allSettled(files.map(async file => {
      const book = XLSX.read(await file.arrayBuffer());
      const unit = file.name.replace(/\.xlsx$/i, '').replace(/^\d+\.\s*SKP\s*\d{4}\s*/i, '');
      return book.SheetNames.flatMap(name => {
        const sheet = book.Sheets[name];
        const grid = XLSX.utils.sheet_to_json(sheet, { header: 1, raw: false, defval: '', blankrows: true, range: 0 });
        return rowsFromSkp(grid, unit, name, sheet['!merges']);
      });
    }));
    if (version !== loadVersion) return;
    const data = results.flatMap(result => result.status === 'fulfilled' ? result.value : []);
    const missed = files.filter((file, index) => results[index].status !== 'fulfilled' || !results[index].value.length);
    show(data);
    const status = data.length ? data.length + ' baris SKP terbaca.' : 'Tidak ditemukan tabel dengan kolom RHK dan IKI.';
    get('load').textContent = status + (missed.length ? ' Gagal dibaca atau format tidak cocok: ' + missed.map(file => file.name).join(', ') + '.' : '');
  });
  controls.forEach(control => control.addEventListener(control.type === 'search' ? 'input' : 'change', () => { page = 0; render(); }));
  get('prev').addEventListener('click', () => { page--; render(); });
  get('next').addEventListener('click', () => { page++; render(); });
}

setupSkp();
