const $ = s => document.querySelector(s);
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const rs = n => '₹' + Math.round(n).toLocaleString('en-IN');
const day = (offset = 0) => new Date(Date.now() + offset * 864e5).toLocaleDateString('en-CA');

const users = load('users', [{ user: 'admin', pass: 'admin123', role: 'Admin' }]);
const db = load('db', {
  clients: [{ id: 1, name: 'Ravi Kumar', contact: '9876543210', address: 'Chennai', nominee: 'Priya', medical: 'None' }],
  policies: [{ id: 2, client: 'Ravi Kumar', type: 'Endowment Plan', premium: 24000, term: 20, sum: 500000, start: day(-340), end: day(6965), status: 'Active', doc: '' }],
  premiums: [{ id: 3, client: 'Ravi Kumar', amount: 24000, due: day(5), paid: '', status: 'Due' }],
  renewals: [{ id: 4, client: 'Ravi Kumar', date: day(25), status: 'Pending' }],
  claims: [], leads: [{ id: 5, name: 'Meena S', contact: '9123456780', status: 'New' }]
});

// field: [key, label, type or list of options]
const client = ['client', 'Client', () => db.clients.map(c => c.name)];
const schema = {
  clients: [['name', 'Name'], ['contact', 'Contact', 'tel'], ['address', 'Address'], ['nominee', 'Nominee'], ['medical', 'Medical history']],
  policies: [client, ['type', 'Policy type', ['Endowment Plan', 'Health Insurance', 'Money Back Plan', 'Child Plan', 'Pension Plan', 'Term Insurance']], ['premium', 'Yearly premium', 'number'], ['term', 'Term (years)', 'number'], ['sum', 'Sum assured', 'number'], ['start', 'Start date', 'date'], ['end', 'End date', 'date'], ['status', 'Status', ['Active', 'Pending', 'Matured', 'Lapsed', 'Renewal Due']], ['doc', 'Document', 'file']],
  premiums: [client, ['amount', 'Amount', 'number'], ['due', 'Due date', 'date'], ['paid', 'Paid on', 'date'], ['status', 'Status', ['Due', 'Paid']]],
  renewals: [client, ['date', 'Renewal date', 'date'], ['status', 'Status', ['Pending', 'Reminded', 'Renewed']]],
  claims: [client, ['amount', 'Claim amount', 'number'], ['reason', 'Reason'], ['date', 'Claim date', 'date'], ['status', 'Status', ['Registered', 'Under Review', 'Approved', 'Rejected']]],
  leads: [['name', 'Name'], ['contact', 'Contact', 'tel'], ['status', 'Status', ['New', 'Contacted', 'Interested', 'Lost']]]
};
const names = { dashboard: '📊 Dashboard', clients: '👥 Clients', policies: '📋 Policies', premiums: '💰 Premiums', commission: '🧮 Commission', renewals: '🔄 Renewals', claims: '🏥 Claims', leads: '🎯 Leads', reports: '📈 Reports' };
let page = 'dashboard', registering = false, me = load('me', null), chart;

const rate = y => y <= 1 ? 25 : y === 2 ? 15 : y <= 5 ? 10 : 5;
const firstYearTotal = () => db.policies.filter(p => p.status === 'Active').reduce((t, p) => t + p.premium * rate(Math.floor((Date.now() - new Date(p.start)) / 31536e6) + 1) / 100, 0);
const stats = () => `<div class="stats">${[
  ['Clients', db.clients.length], ['Policies sold', db.policies.length],
  ['Premiums collected', rs(db.premiums.filter(p => p.status === 'Paid').reduce((t, p) => t + +p.amount, 0))],
  ['Yearly commission', rs(firstYearTotal())]
].map(([l, v]) => `<div>${l}<b>${v}</b></div>`).join('')}</div>`;

function alerts() {
  const due = db.premiums.filter(p => p.status !== 'Paid' && p.due <= day(30));
  return due.map(p => `<p class="alert">${esc(p.client)}: ${rs(p.amount)} ${p.due < day() ? 'overdue since' : 'due on'} ${p.due}</p>`).join('') || '<p class="alert">No premiums due in the next 30 days.</p>';
}

function table(key, query = '') {
  const cols = schema[key];
  const rows = db[key].filter(r => Object.values(r).join(' ').toLowerCase().includes(query.toLowerCase()));
  const extra = r => key === 'leads' ? `<button data-act="convert" data-id="${r.id}">Convert</button>`
    : key === 'clients' ? `<button data-act="portfolio" data-id="${r.id}">Policies</button>`
    : ['renewals', 'premiums'].includes(key) ? `<button data-act="remind" data-id="${r.id}">Remind</button>` : '';
  return `<table><tr>${cols.map(c => `<th>${c[1]}</th>`).join('')}<th>Actions</th></tr>${rows.map(r =>
    `<tr>${cols.map(([k]) => `<td>${k === 'status' ? `<span class="tag ${/Lapsed|Rejected|Lost/.test(r[k]) ? 'bad' : ''}">${esc(r[k])}</span>` : esc(r[k])}</td>`).join('')}<td>${extra(r)}<button data-act="edit" data-id="${r.id}">Edit</button><button data-act="del" data-id="${r.id}">Delete</button></td></tr>`
  ).join('') || `<tr><td colspan="${cols.length + 1}">No records found. Use "Add new" to create one.</td></tr>`}</table>`;
}

function render() {
  $('#title').textContent = names[page].slice(3);
  $('#nav').innerHTML = Object.entries(names).map(([k, v]) => `<button data-page="${k}" class="${k === page ? 'on' : ''}">${v}</button>`).join('');
  const v = $('#view');
  if (schema[page]) {
    v.innerHTML = `<div class="bar"><input id="search" placeholder="Search ${page}"><button class="primary" data-act="add">Add new</button><button data-act="csv">Export CSV</button></div><div class="wrap" id="list">${table(page)}</div>`;
  } else if (page === 'dashboard') {
    v.innerHTML = stats() + alerts();
  } else if (page === 'commission') {
    v.innerHTML = `<div class="bar"><input id="amt" type="number" min="0" placeholder="Premium amount (₹)"><select id="yr"><option value="1">Year 1 (25%)</option><option value="2">Year 2 (15%)</option><option value="3">Year 3-5 (10%)</option><option value="6">Renewal (5%)</option></select></div><div class="stats"><div>Your commission<b id="result">₹0</b></div></div>`;
  } else {
    v.innerHTML = stats() + `<div class="bar"><button data-act="pdf">Save as PDF</button></div><div class="chart"><canvas id="chart"></canvas></div>`;
    chart?.destroy();
    if (window.Chart) chart = new Chart($('#chart'), { type: 'bar', data: { labels: Object.keys(schema), datasets: [{ label: 'Records (sales, renewals, client acquisition)', data: Object.keys(schema).map(k => db[k].length), backgroundColor: '#3b82f6' }] }, options: { maintainAspectRatio: false } });
  }
}

function openForm(row = {}) {
  if (schema[page][0] === client && !db.clients.length) return alert('Add a client first.');
  $('#form').innerHTML = schema[page].map(([k, label, type = 'text']) => {
    const options = typeof type === 'function' ? type() : type;
    const field = Array.isArray(options)
      ? `<select name="${k}">${options.map(o => `<option ${o === row[k] ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>`
      : `<input name="${k}" type="${type}" ${type === 'file' ? '' : `value="${esc(row[k])}"`} ${['file'].includes(type) || k === 'paid' ? '' : 'required'} ${type === 'number' ? 'min="0"' : ''}>`;
    return `<label>${label}${field}</label>`;
  }).join('') + '<button class="primary">Save</button><button type="button" onclick="modal.close()">Cancel</button>';
  $('#form').onsubmit = e => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.target));
    if ('doc' in data) data.doc = data.doc.name || row.doc || ''; // stores file name only
    if (row.id) {
      if (page === 'clients') ['policies', 'premiums', 'renewals', 'claims'].forEach(k => db[k].forEach(x => { if (x.client === row.name) x.client = data.name; }));
      Object.assign(row, data);
    } else db[page].push({ id: Date.now(), ...data });
    save('db', db); $('#modal').close(); render();
  };
  $('#modal').showModal();
}

function exportCSV() {
  const cell = v => { let s = String(v ?? ''); if (/^[=+\-@]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };
  const lines = [schema[page].map(c => cell(c[1])), ...db[page].map(r => schema[page].map(c => cell(r[c[0]])))];
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/csv' }));
  a.download = page + '.csv'; a.click();
}

document.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  const { act, id, page: next } = b.dataset;
  if (next) { page = next; $('#side').classList.remove('open'); return render(); }
  const row = db[page]?.find(r => r.id == id);
  if (act === 'add') openForm();
  if (act === 'edit') openForm(row);
  if (act === 'del' && confirm('Delete this record?')) { db[page] = db[page].filter(r => r !== row); save('db', db); render(); }
  if (act === 'convert') { db.clients.push({ id: Date.now(), name: row.name, contact: row.contact, address: '', nominee: '', medical: '' }); db.leads = db.leads.filter(r => r !== row); save('db', db); render(); }
  if (act === 'portfolio') alert(db.policies.filter(p => p.client === row.name).map(p => `${p.type}: ${rs(p.sum)} (${p.status})`).join('\n') || 'No policies yet.');
  if (act === 'remind') { alert(`Simulated email reminder sent to ${row.client}.`); if (page === 'renewals') { row.status = 'Reminded'; save('db', db); render(); } }
  if (act === 'csv') exportCSV();
  if (act === 'pdf') print();
});

document.addEventListener('input', e => {
  if (e.target.id === 'search') $('#list').innerHTML = table(page, e.target.value);
  if (['amt', 'yr'].includes(e.target.id)) $('#result').textContent = rs($('#amt').value * rate(+$('#yr').value) / 100);
});

function start() {
  $('#auth').hidden = !!me; $('#app').hidden = !me;
  if (me) { $('#who').textContent = `${me.user} (${me.role})`; render(); }
}
$('#authSwitch').onclick = () => {
  registering = !registering;
  $('#authTitle').textContent = registering ? 'Create your account' : 'Log in to your agent portal';
  $('#authBtn').textContent = registering ? 'Register' : 'Log in';
  $('#authSwitch').textContent = registering ? 'Have an account? Log in' : 'New here? Register';
};
$('#authForm').onsubmit = e => {
  e.preventDefault();
  const f = Object.fromEntries(new FormData(e.target));
  let found = users.find(u => u.user === f.user);
  if (registering) {
    if (found) return alert('That username is taken.');
    users.push(found = f); save('users', users);
  } else if (!found || found.pass !== f.pass || found.role !== f.role) return alert('Username, password or role is wrong.');
  me = { user: found.user, role: found.role }; save('me', me); e.target.reset(); start();
};
$('#logout').onclick = () => { me = null; save('me', null); start(); };
$('#menu').onclick = () => $('#side').classList.toggle('open');
$('#theme').onclick = () => { save('dark', document.body.classList.toggle('dark')); };
document.body.classList.toggle('dark', load('dark', false));
start();
