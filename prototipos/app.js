'use strict';

const root = document.querySelector('#app');
const toast = document.querySelector('#status');
const dialog = document.querySelector('#confirmation');
const storageKey = 'integra-sgmp-v1';
let data = seed();
try {
  const saved = localStorage.getItem(storageKey);
  if (saved) {
    data = JSON.parse(saved);
    initPreventive(data);
    initDependencies(data);
    initCatalog(data);
    initComplements(data);
  }
} catch {
  // The demonstration can still run in memory when storage is unavailable.
}
syncCatalog(data);
let user;
let roleChoice = 'RC';
let selectedUser = 'RC-01';
let activeTab = 0;
let currentRecord;
let toastTimer;
let lastRoute;

const html = value => String(value ?? '').replace(/[&<>"']/g, ch => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[ch]);
const date = value => value ? value.slice(0, 10).split('-').reverse().join('/') : '—';
const time = value => value ? `${date(value)} às ${value.slice(11, 16)}` : '—';
const link = (route, label, style = '') => `<a href="#${html(route)}" class="${style}">${html(label)}</a>`;
const options = entries => entries.map(entry => typeof entry === 'string' ? [entry, entry] : entry);
const optionTags = (entries, value) => options(entries).map(([key, title]) => `<option value="${html(key)}"${key === value ? ' selected' : ''}>${html(title)}</option>`).join('');
const personName = id => people[id]?.name || (id === 'SI' ? 'SGMP' : '—');
const placeName = record => places[record.place]?.name || '—';
const role = () => user?.role;
const messages = /(?:^|[ /])M\d{2}/;
const stateStyle = {
  Resolvida: 'ok', Concluída: 'ok', Suspensa: 'wait', 'Pendente de confirmação': 'wait',
  'Aguardando confirmação': 'wait', 'Aguardando complemento': 'wait',
  Retrabalho: 'bad', Rejeitada: 'bad', Cancelada: 'bad', Duplicada: 'neutral',
  Pendente: 'wait', Liberada: 'ok', Ativo: 'ok', Desativado: 'neutral',
  'Em cotação': 'neutral', 'Aguardando autorização': 'wait', Atendida: 'ok', 'Não atendida': 'bad',
  'Compromisso existente': 'wait', 'Compromisso incerto': 'bad',
  Vigente: 'ok', Vencido: 'bad', 'Vigência futura': 'neutral'
};
const badge = state => `<span class="tag ${stateStyle[state] || ''}">${html(state)}</span>`;
const notice = body => `<p class="notice">${html(body)}</p>`;
const panel = (title, body) => `<section class="panel"><h2>${html(title)}</h2>${body}</section>`;
const heading = (title, description, action = '') => `<div class="title intro"><div><h1>${html(title)}</h1><p>${html(description)}</p></div>${action}</div>`;
const facts = pairs => `<dl class="facts">${pairs.filter(([, value]) => value).map(([label, value]) => `<div><dt>${html(label)}</dt><dd>${html(value)}</dd></div>`).join('')}</dl>`;
const visible = records => Object.values(records).filter(record => canSee(user, record, data));
const summaries = {
  solicitacoes: ['Solicitações', 'Protocolos, avaliações e decisões de atendimento.', '▤'],
  ordens: ['Ordens de serviço', 'Acompanhe as intervenções e suas próximas etapas.', '▣'],
  validacao: ['Validação', 'Pareceres técnicos, manifestações e resultados.', '✓'],
  historico: ['Histórico', 'Consulte protocolos, ordens de serviço e manutenção preventiva.', '◷'],
  preventiva: ['Preventiva', 'Consulte os planos e a agenda de manutenção.', '▦'],
  dependencias: ['Dependências', 'Acompanhe materiais e serviços especializados.', '▧'],
  cadastros: ['Cadastros', 'Consulte clientes, contratos e vínculos operacionais.', '▥'],
  pendencias: ['Pendências', 'Acompanhe impedimentos e datas de liberação.', '◴']
};

function announce(message) {
  toast.textContent = message;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast.textContent = ''; }, 4400);
}

function save(next) {
  let persisted = true;
  try {
    localStorage.setItem(storageKey, JSON.stringify(next));
  } catch {
    persisted = false;
  }
  data = next;
  syncCatalog(data);
  if (user?.id && people[user.id]) user = { ...people[user.id], id: user.id };
  return persisted;
}

function confirmAction(title, body, label, confirm) {
  dialog.innerHTML = `<h2 id="dialog-title">${html(title)}</h2><p>${html(body)}</p>
    <form method="dialog"><div class="actions"><button value="cancel" autofocus>Voltar</button><button class="primary" value="yes">${html(label)}</button></div></form>`;
  dialog.returnValue = '';
  dialog.onclose = () => { if (dialog.returnValue === 'yes') confirm(); };
  dialog.showModal();
}

function routeTo(route) {
  activeTab = 0;
  if (location.hash === `#${route}`) render();
  else location.hash = route;
}

function selectProfile(id) {
  if (!people[id]) return;
  user = { ...people[id], id };
  routeTo('painel');
  announce('Perfil selecionado');
}

function menuTitle(area) {
  if (role() === 'RC' && area === 'ordens') return 'Meus atendimentos';
  if (role() === 'RC' && area === 'validacao') return 'Confirmações';
  if (role() === 'RC' && area === 'preventiva') return 'Agenda preventiva';
  return summaries[area]?.[0] || 'Painel';
}

function menuAreas() {
  if (role() === 'TE') return ['painel', 'ordens', 'dependencias', 'historico'];
  if (role() === 'RC') return ['painel', 'solicitacoes', 'preventiva', 'ordens', 'validacao', 'historico'];
  return ['painel', 'solicitacoes', 'preventiva', 'ordens', 'dependencias', 'validacao', 'historico', 'cadastros', 'pendencias'];
}

function header() {
  const switcher = user ? `<label class="profile-label">Trocar perfil <select id="switch">${optionTags(Object.entries(people).map(([id, person]) => [id, `${profiles[person.role]} · ${person.name}`]), user.id)}</select></label>
    <button type="button" data-click="login">Perfis</button>` : '';
  return `<header><div class="brand"><div class="mark" aria-hidden="true">in</div><div><strong>SGMP</strong><small>Integra Manutenção Predial</small></div></div>
    <div class="header-tools">${switcher}<button type="button" data-click="reset">Restaurar demonstração</button>${user ? '<button type="button" class="menu-toggle" data-click="menu" aria-expanded="false">Menu</button>' : ''}</div></header>`;
}

function login() {
  const available = Object.entries(people).filter(([, person]) => person.role === roleChoice);
  return `<main class="login">${heading('Escolha um perfil', 'Acesse a demonstração com um dos usuários fictícios da Integra ou de seus clientes.')}
    <div class="grid">${Object.entries(profiles).map(([key, title]) => `<button class="card" data-role="${key}" aria-pressed="${key === roleChoice}">
    <strong>${html(title)}</strong><small>${html(Object.values(people).filter(person => person.role === key).map(person => person.name).join(' ou '))}</small></button>`).join('')}</div>
    <div class="panel selection"><label>Usuário demonstrativo * <select id="login-user">${optionTags(available.map(([id, person]) => [id, person.name + (person.org ? ` · ${clients[person.org]}` : '')]), selectedUser)}</select></label>
    <div class="actions compact"><button class="primary" data-click="enter">Entrar</button></div></div></main>`;
}

function shell(area, content, detail = false) {
  const entries = menuAreas().map(key => `<a href="#${key}" ${key === area ? 'aria-current="page"' : ''}><span aria-hidden="true">${summaries[key]?.[2] || '⌂'}</span>${html(menuTitle(key))}</a>`).join('');
  const parent = menuAreas().includes(area) ? area : 'ordens';
  const trail = area === 'painel' ? 'Painel' : `${link('painel', 'Painel')} <span aria-hidden="true">/</span> ${detail ? link(parent, menuTitle(parent)) + ' <span aria-hidden="true">/</span> Detalhe' : html(menuTitle(area))}`;
  return `<div class="layout"><aside id="menu" aria-label="Menu do perfil"><small>${html(profiles[user.role])}${user.org ? `<br>${html(clients[user.org])}` : ''}</small>${entries}
    <div class="aside-foot">Demonstração acadêmica · IFES<br>${html(time(data.time))}</div></aside>
    <main id="main"><nav class="crumb" aria-label="Trilha de navegação">${trail}</nav>${content}</main></div>`;
}

function nextStep(order) {
  if (terminal.includes(order.state)) return 'Consultar resultado';
  if (order.preventiveAdjustment?.pending) return 'Coordenação avalia ajuste da intervenção';
  if (order.state === 'Retrabalho') return order.rework ? 'Técnico verifica o plano revisto' : 'Coordenação revisa o plano de execução';
  if (order.state === 'Suspensa' && order.report?.external) return 'Coordenação encaminha o relatório externo';
  if (order.state === 'Suspensa' && dependencyReady(data, order)) return 'Técnico verifica as condições e inicia a etapa';
  if (order.state === 'Suspensa') return 'Tratamento da pendência';
  if (order.state === 'Aguardando confirmação') return order.response ? 'Coordenação avalia manifestação' : 'Cliente manifesta a resolução';
  if (order.state === 'Pendente de confirmação') return order.response ? 'Coordenação verifica a retomada' : 'Aguardando nova manifestação';
  if (order.state === 'Aguardando validação técnica') return order.opinion && order.originType !== 'Preventiva' ? 'Apoio solicita confirmação' : 'Coordenação emite parecer';
  if (order.state === 'Em execução') return order.report ? 'Coordenação encaminha relatório' : 'Técnico registra resultado';
  if (order.state === 'Aberta') {
    if (!order.release) return 'Coordenação libera a etapa';
    if (!order.diagnosis) return 'Técnico registra diagnóstico';
    if (workGuard(data, order)) return 'Verificar impedimento';
    return 'Técnico inicia execução';
  }
  return 'Acompanhar estado';
}

function validationVisible(order) {
  return validationStates.includes(order.state) && (role() !== 'RC' || Boolean(order.request || order.cancellation?.notice));
}

function dashboard() {
  const requests = visible(data.requests);
  const orders = visible(data.orders);
  const validations = orders.filter(validationVisible);
  const cards = [];
  const add = (title, count, url, label) => cards.push(`<article class="card"><h2>${title}</h2><span class="count">${count}</span>${link(url, label)}</article>`);
  if (role() === 'CO') {
    add('Solicitações a avaliar', requests.filter(record => record.state === 'Recebida').length, 'solicitacoes', 'Abrir solicitações');
    add('Ordens a coordenar', orders.filter(order => order.state === 'Aberta' || order.state === 'Em execução').length, 'ordens', 'Abrir ordens');
    add('Análises pendentes', validations.filter(order => !order.opinion || (order.response && !terminal.includes(order.state))).length, 'validacao', 'Abrir validação');
  }
  if (role() === 'TE') add('Ordens atribuídas em aberto', orders.filter(order => !terminal.includes(order.state)).length, 'ordens', 'Abrir ordens atribuídas');
  if (role() === 'AD') {
    add('Confirmações a solicitar', validations.filter(order => order.originType !== 'Preventiva' && order.opinion && order.state === 'Aguardando validação técnica').length, 'validacao', 'Abrir comunicações');
    add('Solicitações registradas', requests.length, 'solicitacoes', 'Abrir solicitações');
  }
  if (role() === 'RC') {
    add('Minhas solicitações', requests.length, 'solicitacoes', 'Acompanhar solicitações');
    add('Confirmações a responder', validations.filter(order => order.state === 'Aguardando confirmação' && !order.response).length, 'validacao', 'Abrir confirmações');
  }
  if (role() !== 'TE') {
    const agenda = Object.values(data.occurrences).filter(record => preventiveVisible(data, user, record)
      && (record.state === 'Programada' || (record.proposal?.sent && !record.proposal.response && !terminal.includes(record.state))));
    add('Intervenções na agenda', agenda.length, 'preventiva', menuTitle('preventiva'));
  }
  const create = ['RC', 'AD'].includes(role()) ? link('solicitacoes/nova', 'Nova solicitação', 'primary') : '';
  return heading(`Olá, ${user.name.split(' ')[0]}`, user.org ? clients[user.org] : profiles[user.role], create)
    + `<div class="grid">${cards.join('')}</div><div class="compact">${link('historico', 'Consultar histórico')}</div>`;
}

function filterField(label, name, values) {
  if (!values) return `<label>${label}<input type="search" name="${name}"></label>`;
  return `<label>${label}<select name="${name}">${optionTags([['', 'Todos'], ...values])}</select></label>`;
}

function list(area) {
  const isSol = area === 'solicitacoes';
  const isHistory = area === 'historico';
  const isVal = area === 'validacao';
  let records = visible(isSol ? data.requests : data.orders);
  if (isVal) records = records.filter(validationVisible);
  if (isHistory) {
    const withoutOrder = visible(data.requests).filter(record => !record.os && ['Rejeitada', 'Duplicada', 'Cancelada'].includes(record.state));
    records = [...records, ...withoutOrder, ...Object.values(data.occurrences).filter(record => preventiveVisible(data, user, record)),
      ...Object.values(data.plans).filter(record => preventiveVisible(data, user, record))];
  }
  const title = menuTitle(area);
  const create = isSol && ['RC', 'AD'].includes(role()) ? link('solicitacoes/nova', 'Nova solicitação', 'primary') : '';
  const headers = [isSol ? 'Protocolo' : 'Registro', 'Local', 'Estado', isVal ? 'Versão' : 'Prioridade', isHistory ? 'Origem' : isSol ? 'Recebida em' : 'Próxima ação'];
  const rows = records.sort((a,b) => b.created.localeCompare(a.created) || b.id.localeCompare(a.id)).map(record => {
    const destination = record.kind ? 'preventiva' : isVal ? 'validacao' : record.source ? 'ordens' : 'solicitacoes';
    const id = record.id;
    const place = placeName(record);
    const source = record.source || record.os || record.plan || (record.kind === 'plan' ? 'Plano preventivo' : '');
    return `<tr data-record data-state="${html(record.state)}" data-org="${html(record.org)}" data-priority="${html(record.priority)}" data-search="${html([id, place, source, record.problem, record.scope].join(' '))}"><td>${link(`${destination}/${id}`, id)}${isSol ? `<br><small>${html(record.problem)}</small>` : ''}</td>
      <td>${html(place)}</td><td>${badge(record.state)}</td><td>${html(isVal ? `v${record.report?.version || '—'}` : record.priority || '—')}</td>
      <td>${html(isHistory ? source || 'Solicitação' : isSol ? date(record.created) : nextStep(record))}</td></tr>`;
  }).join('');
  const states = [...new Set(records.map(record => record.state))].sort();
  const stateFilter = filterField('Estado', 'state', states);
  const priorityFilter = role() !== 'RC' && !isVal ? filterField('Prioridade', 'priority', priorities) : '';
  const orgFilter = ['CO', 'AD'].includes(role()) ? filterField('Cliente', 'org', Object.entries(clients)) : '';
  const emptyLabels = { solicitacoes: 'Nenhuma solicitação encontrada', ordens: 'Nenhuma ordem de serviço para os filtros', validacao: 'Nenhuma validação disponível', historico: 'Nenhum histórico para os filtros' };
  return heading(title, summaries[area][1], create)
    + `<section class="panel"><form class="filters" id="filters">${filterField('Buscar por ID ou local', 'search')}${stateFilter}${priorityFilter}${orgFilter}
      <button type="reset">Limpar</button></form><div class="table-wrap"><table><thead><tr>${headers.map(label => `<th scope="col">${label}</th>`).join('')}</tr></thead>
      <tbody>${rows}<tr id="empty-row" ${records.length ? 'hidden' : ''}><td colspan="5" class="empty">${emptyLabels[area]}</td></tr></tbody></table></div></section>`;
}

function filterRows(form) {
  const values = new FormData(form);
  const search = values.get('search').trim().toLocaleLowerCase('pt-BR');
  const from = values.get('from');
  const to = values.get('to');
  let resultCount = 0;
  for (const row of root.querySelectorAll('[data-record]')) {
    const matches = ['state', 'priority', 'org', 'building', 'place', 'commitment'].every(field => !values.get(field) || values.get(field) === row.dataset[field]);
    const day = row.dataset.day;
    const inPeriod = (!from || (day && day >= from)) && (!to || (day && day <= to));
    row.hidden = !matches || !inPeriod || !row.dataset.search.toLocaleLowerCase('pt-BR').includes(search);
    if (!row.hidden) resultCount++;
  }
  document.querySelector('#empty-row').hidden = resultCount > 0;
}

function field(name, label, kind, entries, required = true, selected = '') {
  const key = `field-${name}`;
  const attrs = `name="${name}" id="${key}" aria-describedby="${key}-error" ${required ? 'required' : ''}`;
  let control;
  if (kind === 'select') control = `<select ${attrs}>${optionTags([['', 'Selecione'], ...entries], selected)}</select>`;
  else if (kind === 'textarea') control = `<textarea ${attrs}>${html(selected)}</textarea>`;
  else control = `<input type="${kind || 'text'}" ${attrs} value="${html(selected)}">`;
  const wide = kind === 'textarea' ? 'wide' : '';
  return `<label class="${wide}" for="${key}">${label}${required ? ' *' : ''}${control}<span class="field-error" id="${key}-error"></span></label>`;
}

function form(title, name, label, fields = '', detail = '', subject) {
  const guard = actionBlock(data, name, subject || currentRecord, user);
  const formId = name + (subject ? '-' + subject.id : '');
  return panel(title, `<form novalidate data-action="${name}"${subject ? ` data-subject="${html(subject.id)}"` : ''}>${detail ? `<p>${html(detail)}</p>` : ''}
    <div class="form-error" role="alert"></div>${fields ? `<div class="field-grid">${fields.replace(/(\b(?:id|for|aria-describedby)=")field-/g, '$1' + formId + '-field-')}</div>` : ''}
    <div class="actions compact"><button class="primary"${guard ? ' disabled aria-describedby="action-' + formId + '-reason"' : ''}>${label}</button></div>
    ${guard ? `<p id="action-${formId}-reason">${html(guard)}</p>` : ''}</form>`);
}

function select(name, label, entries, selected = '') { return field(name, label, 'select', entries, true, selected); }
function long(name, label, required = true, selected = '') { return field(name, label, 'textarea', null, required, selected); }

function recordHeader(record, title, details, links = '') {
  return `<section class="panel record"><div class="title"><div><div class="id">${html(record.id)}</div><h1>${html(title)}</h1></div>${badge(record.state)}</div>
    ${facts(details)}${links ? `<div class="actions compact">${links}</div>` : ''}</section>`;
}

function tabs(items) {
  return `<div class="tabs" role="tablist" aria-label="Seções do registro">${items.map(([label], index) => `<button type="button" id="tab-${index}" role="tab" aria-controls="tab-content" aria-selected="${index === activeTab}" tabindex="${index === activeTab ? 0 : -1}" data-tab="${index}">${label}</button>`).join('')}</div>
    <div id="tab-content" role="tabpanel" aria-labelledby="tab-${activeTab}">${items[activeTab]?.[1]() || ''}</div>`;
}

function timeline(record, communicationOnly = false) {
  const matches = event => {
    if (record.kind === 'plan') return event.plan === record.id;
    if (record.kind === 'occurrence') return event.occurrence === record.id;
    if (record.source) return event.os === record.id || event.sol === record.source || event.occurrence === record.source;
    return event.sol === record.id;
  };
  const list = data.events.filter(event => matches(event)
    && (role() !== 'RC' || event.public) && (role() !== 'TE' || !event.dependency || technicalDependencyEvent(event))
    && (!communicationOnly || messages.test(event.ref)));
  if (!list.length) return panel(communicationOnly ? 'Comunicações' : 'Histórico do registro', '<p>Nenhum evento registrado.</p>');
  const items = list.slice().reverse().map(event => `<li><strong>${html(event.title)}</strong><br>
    <small>${html(time(event.date))} · ${html(personName(event.author))}${event.version ? ` · v${event.version}` : ''}${role() !== 'RC' ? ` · ${html(event.ref)}` : ''}</small>${event.detail ? `<p>${html(event.detail)}</p>` : ''}</li>`).join('');
  return panel(communicationOnly ? 'Comunicações' : 'Histórico do registro', `<ol class="timeline">${items}</ol>`);
}

function createRequest() {
  const administrative = role() === 'AD';
  const eligiblePlaces = Object.entries(places).filter(([, place]) => administrative || place.org === user.org);
  const requester = administrative ? select('requester', 'Solicitante identificado', Object.entries(people)
    .filter(([, person]) => person.role === 'RC').map(([id, person]) => [id, `${person.name} · ${clients[person.org]}`])) : '';
  const fields = requester + select('place', 'Local da ocorrência', eligiblePlaces.map(([id, place]) => [id, place.name]))
    + long('problem', 'Descreva o problema') + field('evidence', 'Evidência simulada (opcional)', 'text', null, false)
    + (administrative ? long('channel', 'Canal e referência do contato') : '');
  return heading('Nova solicitação', 'Informe onde ocorreu o problema e o que precisa de atenção.')
    + form(administrative ? 'Registro em nome do solicitante identificado' : `Solicitante · ${user.name}`, 'create', 'Enviar solicitação', fields);
}

function requestDetail(record) {
  const order = data.orders[record.os];
  const contract = places[record.place]?.contract;
  const assessment = record.assessment;
  const detail = [['Solicitante', personName(record.requester)], ['Organização', clients[record.org]],
    ['Local', placeName(record)], ['Recebida em', time(record.created)], ['Prioridade', record.priority]];
  const headerLinks = (canSee(user, order, data) ? link(`ordens/${order.id}`, `Ver ordem ${order.id}`) : '')
    + (catalogVisible(data, user, record.place) ? link('cadastros/' + record.place, 'Consultar vínculo do local') : '');
  const view = [['Dados', () => panel('Relato da ocorrência', `<p>${html(record.problem)}</p>${facts([
    ['Evidência', record.evidence], ['Canal registrado', role() !== 'RC' ? record.channel : ''],
    ['Contrato', ['CO', 'AD'].includes(role()) ? `${contract} · ${contractValid(data, record) ? 'Vigente' : 'Vencido'}` : ''],
    ['Cobertura', ['CO', 'AD'].includes(role()) ? contracts[contract]?.coverage : '']
  ])}`)]];
  if (['CO', 'AD'].includes(role())) {
    view.push(['Avaliação', () => {
      const result = assessment ? panel('Avaliação registrada', facts([
        ['Pertinência e elegibilidade', assessment.eligible], ['Dados suficientes', assessment.sufficient],
        ['Possível duplicidade', assessment.duplicate], ['Risco', assessment.risk], ['Impacto', assessment.impact],
        ['Prioridade', record.priority], ['Responsável', personName(assessment.assigned)], ['Fundamento', assessment.reason]
      ])) : '';
      if (role() === 'CO' && record.state === 'Em atendimento' && record.os) {
        return result + form('Ordem de serviço vinculada', 'approve', 'Recuperar OS vinculada');
      }
      if (role() !== 'CO' || record.state !== 'Recebida') return result || panel('Avaliação', '<p>Nenhuma avaliação registrada.</p>');
      const fields = select('eligible', 'Demanda pertinente e coberta', ['Sim', 'Não'], assessment?.eligible)
        + select('sufficient', 'Dados suficientes', ['Sim', 'Não'], assessment?.sufficient)
        + select('duplicate', 'Possível duplicidade', ['Não', 'Sim'], assessment?.duplicate)
        + select('risk', 'Risco à segurança', ['Sem risco imediato', 'Imediato'], assessment?.risk)
        + select('impact', 'Impacto na operação', ['Leve', 'Grave'], assessment?.impact)
        + select('assigned', 'Responsável técnico', technicians(), assessment?.assigned)
        + long('reason', 'Fundamento da avaliação', true, assessment?.reason)
        + long('orientation', 'Orientação de segurança, obrigatória se houver risco imediato', false, assessment?.orientation);
      return result + form('Triagem da solicitação', 'assess', 'Registrar avaliação', fields, 'A prioridade considera o risco e o impacto informados.')
        + form('Decisão de atendimento', 'approve', 'Aprovar e gerar OS', '', 'A aprovação vincula uma única ordem de serviço ao protocolo.');
    }]);
  }
  view.push(['Comunicações', () => requestAlternatives(record) + timeline(record, true)], ['Histórico', () => timeline(record)]);
  return recordHeader(record, 'Solicitação de manutenção', detail, headerLinks) + tabs(view);
}

function reportPanel(order) {
  const report = order.report;
  if (!report) return panel('Relatório de execução', '<p>Nenhum resultado registrado.</p>');
  return panel(`Relatório de execução · v${report.version}`, facts([
    ['Atividades', report.work], ['Materiais usados', report.materials], ['Testes', report.tests],
    ['Evidência simulada', report.evidence], ['Resultado', report.result]
  ]));
}

function orderDetail(order) {
  const tech = role() === 'TE';
  const coordinator = role() === 'CO';
  const client = role() === 'RC';
  const preventive = order.originType === 'Preventiva';
  const source = preventive ? data.occurrences[order.source] : data.requests[order.source];
  const sourceLink = preventive ? preventiveVisible(data, user, source) : canSee(user, source, data);
  const headerLinks = (sourceLink ? link(`${preventive ? 'preventiva' : 'solicitacoes'}/${order.source}`, `Ver origem ${order.source}`) : '')
    + (validationVisible(order) ? link(`validacao/${order.id}`, client ? 'Ver confirmação e resultado' : 'Ver validação') : '')
    + (catalogVisible(data, user, order.place) ? link('cadastros/' + order.place, 'Consultar vínculo do local') : '')
    + (['CO', 'AD'].includes(role()) && pendingCause(data, order) ? link('pendencias/' + order.id, 'Ver pendência') : '');
  const details = [['Local', placeName(order)], ['Modalidade', order.originType], ['Responsável', personName(order.assigned)],
    ['Prioridade', order.priority], ['Próxima ação', nextStep(order)]];
  const coordination = () => {
    const overview = panel('Etapa de manutenção', facts([
      [preventive ? 'Ocorrência de origem' : 'Solicitação de origem', `${order.source} · ${source?.scope || source?.problem || ''}`], ['Escopo', order.release?.scope],
      ['Agenda', order.release?.schedule ? time(order.release.schedule) : 'Sem horário informado'],
      ['Liberação', order.release ? 'Etapa liberada' : 'Aguardando liberação']
    ]) + (!client && order.preventiveAdjustment ? notice('Ajuste de agenda em avaliação pela coordenação. ' + order.preventiveAdjustment.reason) : ''));
    const content = overview + orderAlternatives(order);
    if (!coordinator || order.state !== 'Aberta' || order.release || order.withdrawal) return content;
    return content + form('Liberar etapa', 'release', 'Atribuir e liberar etapa',
      select('assigned', 'Confirmar responsável', technicians(), order.assigned)
      + select('conditions', 'Contrato e impedimentos verificados', ['Verificados, sem impedimento'])
      + field('schedule', 'Agenda (opcional)', 'datetime-local', null, false) + long('scope', 'Escopo desta etapa'));
  };
  const diagnosis = () => {
    const recorded = order.diagnosis;
    const overview = recorded ? panel('Diagnóstico e condições', facts([
      ['Acesso', recorded.access], ['Segurança', recorded.safety], ['Diagnóstico', recorded.finding],
      ['Orientação', recorded.orientation]
    ])) : '';
    if (!tech || !['Aberta', 'Retrabalho'].includes(order.state) || recorded) return overview || panel('Diagnóstico', '<p>Inspeção ainda não registrada.</p>');
    return form('Inspeção não invasiva', 'diagnose', 'Registrar diagnóstico',
      select('access', 'Acesso ao local', ['Liberado', 'Impedido']) + select('safety', 'Condições de segurança', ['Seguro', 'Risco imediato'])
      + select('resources', 'Material necessário', ['Disponíveis', 'Indisponíveis'])
      + select('external', 'Necessita serviço especializado', ['Não', 'Sim'])
      + field('material', 'Material, quantidade e fonte')
      + long('finding', 'Diagnóstico, se a inspeção for segura', false)
      + long('orientation', 'Orientação, se houver impedimento', false));
  };
  const execution = () => {
    let body = '';
    if (tech && (['Aberta', 'Retrabalho'].includes(order.state) || (order.state === 'Suspensa' && !order.report && orderNeeds(data, order).length))) {
      body += form('Início da execução', 'start', 'Iniciar etapa', '', 'A execução exige etapa liberada, acesso seguro e recursos conferidos.');
    }
    if (tech && order.state === 'Em execução' && !order.report) body += form('Resultado da etapa', 'report', 'Registrar resultado',
      select('result', 'Resultado da intervenção', ['Terminado', 'Inconclusivo avaliável'])
      + field('materials', 'Materiais usados e quantidades') + long('work', 'Atividades realizadas')
      + long('tests', 'Testes e resultados') + field('evidence', 'Evidência simulada'));
    if (order.report || !body) body += reportPanel(order);
    if (order.versions?.length) body += panel('Versões anteriores', `<ol class="timeline">${order.versions.map(item => `<li>
      <strong>Relatório v${html(item.report.version)}</strong><p>${html(item.report.tests)}</p><small>${html(item.opinion?.verdict)}</small></li>`).join('')}</ol>`);
    if (coordinator && (order.state === 'Em execução' || (order.state === 'Suspensa' && order.report?.external))) {
      body += form('Encaminhamento técnico', 'submitReport', 'Consolidar e encaminhar', '', 'Encaminhe a versão registrada pelo técnico para análise da coordenação.');
    }
    return body;
  };
  const views = [['Coordenação', coordination]];
  if (!client) views.push(['Diagnóstico', diagnosis], ['Recursos', () => panel('Recursos da etapa', facts([
    ['Material', order.diagnosis?.material], ['Disponibilidade', order.diagnosis?.resources], ['Serviço especializado', order.diagnosis?.external]
  ]) + (order.diagnosis ? '' : '<p>Os recursos serão informados na inspeção.</p>')) + orderDependencyPanel(order)],
    ['Execução e relatório', execution]);
  views.push(['Comunicação e histórico', () => timeline(order)]);
  return recordHeader(order, 'Ordem de serviço', details, headerLinks) + tabs(views);
}

function validationDetail(order) {
  const client = role() === 'RC';
  const request = order.request;
  const response = order.response;
  const opinion = order.opinion;
  const report = order.report;
  const preventive = order.originType === 'Preventiva';
  const details = [[preventive ? 'Ocorrência' : 'Protocolo', order.source], ['Local', placeName(order)], ['Versão', `v${report?.version || '—'}`],
    ['Prazo da confirmação', request ? time(request.deadline) : null], ['Próxima ação', nextStep(order)]];
  const views = [];
  if (order.cancellation?.submitted) {
    return recordHeader(order, 'Validação de cancelamento', details, link(orderLink(order), 'Ver ordem ' + order.id))
      + tabs([['Cancelamento', () => cancellationValidation(order)], ['Histórico', () => timeline(order)]]);
  }
  if (!client) views.push(['Relatório e parecer', () => {
    let result = reportPanel(order);
    if (opinion) result += panel('Parecer técnico', facts([['Resultado', opinion.verdict], ['Fundamento', opinion.reason]]));
    if (role() === 'CO' && order.state === 'Aguardando validação técnica' && !opinion) result += form('Emitir parecer técnico', 'opinion', 'Registrar parecer',
      select('verdict', 'Resultado do parecer', ['Favorável', 'Reprovado', 'Inconclusivo'])
      + select('checks', 'Escopo, testes, evidência e segurança', ['Verificados']) + long('reason', 'Fundamento técnico'));
    return result;
  }]);
  if (!preventive) views.push(['Confirmação', () => {
    let result = request ? panel('Comunicado ao cliente', `<p>${html(request.content)}</p>${facts([
    ['Versão', `v${request.version}`], ['Prazo', time(request.deadline)], ['Canal', request.channel],
    ['Referência de envio', client ? '' : request.evidence]
    ])}`) : panel('Pedido de confirmação', '<p>Nenhum pedido de confirmação registrado.</p>');
    if (role() === 'AD' && order.state === 'Aguardando validação técnica') result += form('Solicitar confirmação ao cliente', 'requestConfirmation', 'Solicitar confirmação',
      field('channel', 'Canal') + field('evidence', 'Referência do envio') + long('content', 'Mensagem sobre o resultado da manutenção')
      + stampField('deadline', 'Prazo original da confirmação', nextDemonstrationDeadline(data)),
      'O pedido ficará vinculado à versão analisada.');
    if (response) result += panel('Manifestação do cliente', facts([
      ['Representante', personName(response.who)], ['Versão', `v${response.version}`],
      ['Resposta', response.choice], ['Motivo', response.reason], ['Recebida em', time(response.date)]
    ]) + (order.state === 'Aguardando confirmação' ? notice('Manifestação registrada. Aguardando análise da coordenação.') : ''));
    if (order.state === 'Pendente de confirmação' && order.confirmationPending) result += notice(order.confirmationPending);
    if ((client || role() === 'AD') && request && waitingConfirmation.includes(order.state) && !response) result += form(`Manifestação da versão v${request.version}`, 'respond', 'Registrar manifestação',
      confirmationIdentityFields(order) + (role() === 'AD' ? stampField('date', 'Data do contato', data.time) : '')
      + select('choice', 'Sua resposta', outcomes)
      + long('reason', 'Motivo, obrigatório em caso de discordância ou retirada', false));
    if (role() === 'CO' && waitingConfirmation.includes(order.state)) result += form('Avaliar manifestação', 'review', 'Registrar avaliação da manifestação',
      select('checks', 'Identidade, expressão, versão, vigência e prazo', ['Verificados', 'Incompatíveis'])
      + long('reason', 'Fundamento da análise'), 'Se a confirmação expressa for válida e as guardas forem satisfeitas, o sistema conclui a OS e resolve a solicitação na mesma operação.');
    return result;
  }]);
  views.push(['Histórico', () => timeline(order)]);
  return recordHeader(order, client ? 'Confirmação do atendimento' : 'Validação do atendimento', details,
    link(`ordens/${order.id}`, `Ver ordem ${order.id}`) + (['CO', 'AD'].includes(role()) && pendingCause(data, order)
      ? link('pendencias/' + order.id, 'Ver pendência') : '')) + tabs(views);
}

function render() {
  currentRecord = null;
  const route = location.hash.slice(1);
  const changed = route !== lastRoute;
  if (changed) activeTab = 0;
  lastRoute = route;
  if (!user) {
    root.innerHTML = header() + login();
    return;
  }
  const [area = 'painel', key, extra] = (route || 'painel').split('/');
  let body;
  const techDetail = role() === 'TE' && key && ['solicitacoes', 'validacao', 'preventiva', 'cadastros'].includes(area);
  const allowed = menuAreas().includes(area) || techDetail;
  if (allowed && (!extra || (area === 'preventiva' && extra === 'historico'))) {
    if (!key) {
      const screens = { painel: dashboard, preventiva: preventiveList, dependencias: dependenciesList, pendencias: managementPending, cadastros: catalogScreen };
      body = screens[area] ? screens[area]() : list(area);
    }
    else if (area === 'cadastros') {
      if (['CO', 'AD'].includes(role()) && /^grupo-[0-3]$/.test(key)) {
        if (changed) activeTab = +key.at(-1);
        body = catalogScreen();
      } else body = catalogDetail(key);
    }
    else if (area === 'pendencias') {
      currentRecord = pendingRecord(data, key);
      if (currentRecord) body = pendingDetail(currentRecord);
    }
    else if (area === 'dependencias' && Object.hasOwn(data.attempts, key) && dependencyVisible(data, user, data.attempts[key])) {
      currentRecord = data.attempts[key];
      body = dependencyDetail(currentRecord);
    }
    else if (area === 'preventiva') {
      if (key === 'novo' && role() === 'CO') body = planEditor();
      else {
        const record = Object.hasOwn(data.plans, key) ? data.plans[key]
          : Object.hasOwn(data.occurrences, key) ? data.occurrences[key] : undefined;
        if (preventiveVisible(data, user, record)) {
          currentRecord = record;
          if (extra === 'historico' && activeTab === 0) activeTab = record.kind === 'plan' || ['CO', 'AD'].includes(role()) ? 3 : 2;
          body = record.kind === 'plan' ? planDetail(record) : occurrenceDetail(record);
        }
      }
    }
    else if (key === 'nova' && area === 'solicitacoes' && ['RC', 'AD'].includes(role())) body = createRequest();
    else if (['solicitacoes', 'ordens', 'validacao'].includes(area)) {
      const records = area === 'solicitacoes' ? data.requests : data.orders;
      const record = Object.hasOwn(records, key) ? records[key] : undefined;
      if (canSee(user, record, data) && (area !== 'validacao' || validationVisible(record))) {
        currentRecord = record;
        if (area === 'solicitacoes') body = requestDetail(record);
        if (area === 'ordens') body = orderDetail(record);
        if (area === 'validacao') body = validationDetail(record);
      }
    }
  }
  root.innerHTML = header() + (body ? shell(area, body, Boolean(key)) : shell('painel',
    heading('Acesso não permitido a este registro', 'Abra uma fila disponível para o seu perfil.', link('painel', 'Voltar ao painel', 'primary'))));
}

function handleAction(formElement) {
  const name = formElement.dataset.action;
  const formError = formElement.querySelector('.form-error');
  formError.textContent = '';
  let invalidField;
  const values = {};
  for (const field of formElement.querySelectorAll('[name]')) {
    const value = field.value.trim();
    const invalid = field.required && !value;
    field.setAttribute('aria-invalid', String(invalid));
    const fieldError = document.getElementById(`${field.id}-error`);
    if (fieldError) fieldError.textContent = invalid ? 'Preencha este campo.' : '';
    if (invalid && !invalidField) invalidField = field;
    values[field.name] = value;
  }
  if (invalidField) {
    formError.textContent = 'Confira os campos obrigatórios.';
    invalidField.focus();
    return;
  }
  function apply() {
    try {
      const next = structuredClone(data);
      const records = currentRecord?.kind === 'plan' ? next.plans : currentRecord?.kind === 'occurrence' ? next.occurrences
        : currentRecord?.kind === 'attempt' ? next.attempts
        : currentRecord?.source ? next.orders : next.requests;
      const subject = formElement.dataset.subject;
      const record = subject ? next.attempts[subject] : records[currentRecord?.id];
      if (subject && record?.os !== currentRecord?.id) throw new Error('A tentativa não pertence a esta ordem de serviço.');
      const guard = actionBlock(next, name, record, user);
      if (guard) throw new Error(guard);
      const [destination, message] = actions[name].run(next, record, values, user);
      const persisted = save(next);
      if (destination) routeTo(destination);
      else render();
      announce(persisted ? message : `${message}. Dados disponíveis apenas nesta aba.`);
    } catch (error) {
      formError.textContent = error.message;
    }
  }
  if (name === 'approve' && !currentRecord?.os) confirmAction('Aprovar e gerar OS', 'A solicitação passará para Em atendimento e receberá uma ordem de serviço vinculada.', 'Confirmar aprovação', apply);
  else if (name === 'review') confirmAction('Registrar avaliação da manifestação', 'O sistema aplicará o desfecho conforme a manifestação e as guardas da versão vigente.', 'Confirmar avaliação', apply);
  else if (name === 'cancelPreventive' || name === 'disablePreventivePlan') confirmAction('Confirmar disposição', 'A justificativa ficará registrada no histórico.', 'Confirmar disposição', apply);
  else apply();
}

root.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button) return;
  if (button.dataset.role) {
    roleChoice = button.dataset.role;
    selectedUser = Object.keys(people).find(id => people[id].role === roleChoice);
    render();
    root.querySelector(`[data-role="${roleChoice}"]`).focus();
  }
  if (button.dataset.tab !== undefined) {
    activeTab = Number(button.dataset.tab);
    if (lastRoute?.endsWith('/historico') && lastRoute.startsWith('preventiva/')) {
      lastRoute = lastRoute.slice(0, -'/historico'.length);
      history.replaceState(null, '', '#' + lastRoute);
    }
    render();
    root.querySelector(`#tab-${activeTab}`).focus();
  }
  if (button.dataset.click === 'enter') selectProfile(selectedUser);
  if (button.dataset.click === 'login') {
    user = null;
    routeTo('perfis');
  }
  if (button.dataset.click === 'menu') {
    const open = document.querySelector('#menu').classList.toggle('open');
    button.setAttribute('aria-expanded', String(open));
  }
  if (button.dataset.click === 'reset') confirmAction('Restaurar demonstração', 'Todos os registros editados nesta demonstração serão substituídos pelos dados iniciais. O relógio também será restaurado.', 'Restaurar dados', () => {
    save(seed());
    user = null;
    roleChoice = 'RC';
    selectedUser = 'RC-01';
    routeTo('perfis');
    announce('Dados demonstrativos restaurados');
  });
});
root.addEventListener('keydown', event => {
  const button = event.target.closest('[role="tab"]');
  const tabList = button?.parentElement;
  if (!tabList || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
  event.preventDefault();
  const count = tabList.childElementCount;
  const index = { ArrowLeft: (activeTab + count - 1) % count, ArrowRight: (activeTab + 1) % count, Home: 0, End: count - 1 }[event.key];
  tabList.children[index].click();
});
root.addEventListener('change', event => {
  if (event.target.id === 'switch') selectProfile(event.target.value);
  if (event.target.id === 'login-user') selectedUser = event.target.value;
  if (event.target.form?.id === 'filters') filterRows(event.target.form);
});
root.addEventListener('input', event => {
  if (event.target.form?.id === 'filters') filterRows(event.target.form);
});
root.addEventListener('reset', event => {
  if (event.target.id === 'filters') setTimeout(() => filterRows(event.target), 0);
});
root.addEventListener('submit', event => {
  event.preventDefault();
  if (event.target.dataset.action) handleAction(event.target);
});
window.addEventListener('hashchange', render);
render();
