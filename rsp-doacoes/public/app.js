const $ = s => document.querySelector(s);
let token = sessionStorage.getItem('rsp_token');

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const dataBR = d => (d ? d.split('-').reverse().join('/') : '—');

function aviso(msg, ok) {
  const e = $('#aviso');
  e.textContent = msg; e.className = ok ? 'ok' : 'erro'; e.hidden = false;
  clearTimeout(aviso.t); aviso.t = setTimeout(() => (e.hidden = true), 4500);
}

async function api(url, metodo = 'GET', corpo) {
  const r = await fetch('/api' + url, {
    method: metodo,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: 'Bearer ' + token }) },
    body: corpo && JSON.stringify(corpo),
  });
  const d = await r.json().catch(() => ({}));
  if (r.status === 401 && url !== '/login') { sair('Sua sessão expirou. Entre novamente.'); throw new Error('401'); }
  if (!r.ok) throw new Error(d.erro || 'Não foi possível concluir a operação');
  return d;
}

const tenta = fn => async (...a) => { try { await fn(...a); } catch (e) { if (e.message !== '401') aviso(e.message); } };
const dados = f => Object.fromEntries(new FormData(f));

function sair(msg) {
  token = null; sessionStorage.clear();
  $('#app').hidden = true; $('#login').hidden = false;
  if (msg) aviso(msg);
}

function entrar(nome) {
  $('#login').hidden = true; $('#app').hidden = false;
  $('#quem').textContent = nome;
  carregaFamilias(); carregaEstoque();
}

// ---- login ----
$('#f-login').onsubmit = tenta(async e => {
  e.preventDefault();
  const r = await api('/login', 'POST', dados(e.target));
  token = r.token; sessionStorage.setItem('rsp_token', token); sessionStorage.setItem('rsp_nome', r.nome);
  e.target.reset(); entrar(r.nome);
});
$('#sair').onclick = () => sair();

// ---- abas ----
document.querySelectorAll('nav button').forEach(b => b.onclick = () => {
  document.querySelectorAll('nav button').forEach(x => x.classList.toggle('ativa', x === b));
  document.querySelectorAll('.aba').forEach(a => (a.hidden = a.id !== 'aba-' + b.dataset.aba));
});

// ---- famílias ----
let familias = [];
async function carregaFamilias() {
  familias = await api('/beneficiarios');
  $('#t-fam').innerHTML = familias.length ? familias.map(f => `<tr>
    <td>${esc(f.nome_responsavel)}</td><td>${esc(f.cpf_mascarado)}</td><td>${f.quantidade_membros}</td>
    <td>${esc(f.endereco)}</td><td>${esc(f.telefone || '—')}</td>
    <td class="acoes-l"><button class="sec" data-ed="${f.id}">Editar</button><button class="perigo" data-ex="${f.id}">Excluir</button></td></tr>`).join('')
    : '<tr><td colspan="6">Nenhuma família cadastrada.</td></tr>';
}

$('#t-fam').onclick = tenta(async e => {
  const ed = e.target.dataset.ed, ex = e.target.dataset.ex;
  if (ed) {
    const f = familias.find(x => x.id == ed), form = $('#f-fam');
    form.id.value = f.id; form.nome_responsavel.value = f.nome_responsavel; form.quantidade_membros.value = f.quantidade_membros;
    form.endereco.value = f.endereco; form.telefone.value = f.telefone || '';
    form.cpf.value = f.cpf_mascarado; form.cpf.disabled = true; $('#cancela').hidden = false;
    form.scrollIntoView({ behavior: 'smooth' });
  }
  if (ex && confirm('Excluir esta família?')) { await api('/beneficiarios/' + ex, 'DELETE'); aviso('Família excluída', true); carregaFamilias(); }
});

function limpaFamilia() { const f = $('#f-fam'); f.reset(); f.id.value = ''; f.cpf.disabled = false; $('#cancela').hidden = true; }
$('#cancela').onclick = limpaFamilia;
$('#f-fam').onsubmit = tenta(async e => {
  e.preventDefault();
  const d = dados(e.target);
  if (d.id) await api('/beneficiarios/' + d.id, 'PUT', d); else await api('/beneficiarios', 'POST', d);
  aviso('Família salva', true); limpaFamilia(); carregaFamilias();
});

// ---- entrada ----
$('#f-ent').onsubmit = tenta(async e => {
  e.preventDefault();
  await api('/estoque', 'POST', dados(e.target));
  aviso('Entrada registrada', true); e.target.reset(); carregaEstoque();
});

// ---- estoque e saída ----
async function carregaEstoque() {
  const lotes = await api('/estoque');
  $('#t-est').innerHTML = lotes.length ? lotes.map(l => {
    let tag = '<span class="tag t-ok">Em dia</span>';
    if (l.vencido == 1) tag = '<span class="tag t-venc">Vencido</span>';
    else if (l.dias_para_vencer !== null && l.dias_para_vencer <= 15) tag = `<span class="tag t-alerta">Vence em ${l.dias_para_vencer} d</span>`;
    return `<tr><td>${esc(l.descricao_item)}</td><td>${esc(l.tipo_insumo)}</td><td>${l.quantidade_atual}</td><td>${dataBR(l.data_validade)}</td><td>${tag}</td></tr>`;
  }).join('') : '<tr><td colspan="5">Estoque vazio.</td></tr>';
  const itens = [...new Set(lotes.filter(l => l.vencido != 1).map(l => l.descricao_item))];
  $('#sel-item').innerHTML = itens.map(i => `<option>${esc(i)}</option>`).join('');
}

$('#f-saida').onsubmit = tenta(async e => {
  e.preventDefault();
  await api('/saidas', 'POST', dados(e.target));
  aviso('Saída registrada (lote mais próximo do vencimento primeiro)', true); e.target.reset(); carregaEstoque();
});

if (token) entrar(sessionStorage.getItem('rsp_nome') || '');
