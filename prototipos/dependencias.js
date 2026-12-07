'use strict';

const dependencyStates = ['Aberta', 'Em cotação', 'Aguardando autorização', 'Em atendimento', 'Atendida', 'Não atendida', 'Cancelada'];
const dependencyTerminal = dependencyStates.slice(4);
const dependencyTypes = { material: 'Materiais', service: 'Serviços especializados' };
const coverageOptions = ['Coberto', 'Extra', 'Incerto'];
const commitmentOptions = ['Inexistente', 'Esclarecido', 'Existente', 'Incerto'];
const partners = {
  'FM-01': { type: 'material', name: 'Hidrocom Materiais', profile: 'Vedações e conexões' },
  'FM-02': { type: 'material', name: 'Predial Suprimentos', profile: 'Materiais de manutenção' },
  'PE-01': { type: 'service', name: 'Eletroserv Técnica', profile: 'Ensaios de quadros elétricos' },
  'PE-02': { type: 'service', name: 'Solução Predial Especializada', profile: 'Diagnóstico e ensaios elétricos' }
};
const expenseAuthorizers = {
  'CC-01': { name: 'Helena Nunes', org: 'CL-01' },
  'CC-02': { name: 'André Souza', org: 'CL-02' }
};
const isMaterial = record => record.type === 'material';
const dependencyProcess = record => isMaterial(record) ? 'P04' : 'P05';
const dependencyRoute = record => 'dependencias/' + record.id;
const dependencyDay = data => isoDay(data.time);
const dependencyMoney = cents => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(cents / 100);
const blockingCommitment = record => ['Existente', 'Incerto'].includes(record.commitment);
const dependencyOrder = (data, record) => data.orders[record.os];
const attemptNeed = (data, record) => record.specification || data.needs[record.need];
const orderNeeds = (data, order) => Object.values(data.needs).filter(need => need.os === order.id);
const orderAttempts = (data, order) => Object.values(data.attempts).filter(record => record.os === order.id);
const selectedProposal = record => record.proposals[record.choice?.proposal];
const latestItem = list => list.at(-1);
const numbersMatch = (a, b) => Math.abs(a - b) < 0.000001;

function initDependencies(data) {
  if (data.dependencyVersion) return;
  const examples = [
    ['020', 'EQ-02', 'material', 'AQ-020', 'Vedação para a bomba B-02', 'Ajuste da vedação e teste de estanqueidade', '2026-11-25'],
    ['030', 'EQ-03', 'service', 'CS-030', 'Teste especializado no quadro Q-03', 'Teste especializado e relatório de resultado', '2026-11-26']
  ];
  for (const [number, place, type, attempt, scope, work, deadline] of examples) {
    const id = 'OS-' + number;
    const sol = 'SOL-' + number;
    const needId = 'N-' + number;
    if (data.orders[id] || data.requests[sol] || data.needs[needId] || data.attempts[attempt]) continue;
    const material = type === 'material';
    const order = {
      id, source: sol, originType: 'Corretiva', org: 'CL-01', place, assigned: 'TE-01',
      created: initialTime, state: 'Suspensa', priority: 'Normal',
      release: { scope: work, assigned: 'TE-01' },
      diagnosis: { access: 'Liberado', safety: 'Seguro', resources: material ? 'Indisponíveis' : 'Disponíveis',
        external: material ? 'Não' : 'Sim', finding: scope, material: material ? 'Duas vedações para a bomba B-02' : 'Materiais conhecidos conferidos' }
    };
    const need = {
      id: needId, os: id, org: order.org, place, type, scope, deadline, created: initialTime, attempt,
      authorization: { by: 'CO-01', date: initialTime, reason: 'Necessidade da etapa vigente com escopo autorizado.' },
      ...(material ? { quantity: 2, unit: 'un', available: 0, source: 'Kit de manutenção', location: 'Sala de bombas', date: dependencyDay(data) }
        : { reason: 'A equipe não possui o equipamento de ensaio.', qualification: 'Experiência documentada em ensaios elétricos', exclusively: 'Sim' })
    };
    data.orders[id] = order;
    data.requests[sol] = { id: sol, org: order.org, place, requester: 'RC-01', created: initialTime, priority: 'Normal',
      state: 'Em atendimento', problem: scope, os: id };
    data.needs[needId] = need;
    data.attempts[attempt] = makeAttempt(need, attempt, initialTime);
    data.episodes[id] = { process: 'P03', active: true, waiting: attempt };
    dependencyEvent(data, data.attempts[attempt], 'CO-01', material ? 'P03-A06 / P04-E01' : 'P03-A09 / P05-E01',
      'Necessidade autorizada e OS suspensa', scope);
  }
  data.dependencyVersion = 1;
}

function makeAttempt(need, id, created) {
  return { id, kind: 'attempt', need: need.id, os: need.os, org: need.org, place: need.place, type: need.type,
    state: 'Aberta', created, specification: { ...need }, commitment: 'Inexistente', proposals: {}, deliveries: [], conferences: [], late: [] };
}

function dependencyVisible(data, actor, record) {
  return Boolean(record && actor && ['CO', 'AD', 'TE'].includes(actor.role) && canSee(actor, dependencyOrder(data, record), data));
}

function dependencyEvent(data, record, author, ref, title, detail = '') {
  logEvent(data, dependencyOrder(data, record), author, ref, title, detail, false, undefined, record.id);
}

function technicalDependencyEvent(event) {
  return /P03-|P04-A0[18]|P05-A0[179]|E06|M10-E|M14-R/.test(event.ref);
}

function dependencyCommitment(data, record) {
  const order = dependencyOrder(data, record);
  const blocked = orderAttempts(data, order).find(blockingCommitment);
  if (blocked) order.commitment = order.dependencyCommitment = blocked.id;
  else if (order.dependencyCommitment) {
    if (order.commitment === order.dependencyCommitment) delete order.commitment;
    delete order.dependencyCommitment;
  }
}

function validDepDay(day) {
  return /^\d{4}-\d{2}-\d{2}$/.test(day || '') && Number.isFinite(+calendarDate(day)) && calendarDate(day).toISOString().slice(0, 10) === day;
}

function checkContact(data, date, earliest) {
  requireRule(validDepDay(date) && date >= isoDay(earliest) && date <= dependencyDay(data), 'Informe uma data de contato entre o registro original e o relógio atual.');
}

function checkDue(data, date, maximum, minimum = dependencyDay(data)) {
  requireRule(validDepDay(date) && date >= minimum && (!maximum || date <= maximum), 'Informe um prazo válido dentro do limite da dependência.');
}

function moneyInput(value) {
  requireRule(/^\d+(?:[.,]\d{1,2})?$/.test(value), 'Informe um valor monetário não negativo, com até duas casas decimais.');
  const cents = Math.round(Number(value.replace(',', '.')) * 100);
  requireRule(Number.isSafeInteger(cents), 'Informe um valor monetário válido.');
  return cents;
}

function quantityInput(value) {
  requireRule(/^\d+(?:[.,]\d{1,6})?$/.test(value), 'Informe uma quantidade não negativa com até seis casas decimais.');
  const quantity = Number(value.replace(',', '.'));
  requireRule(Number.isFinite(quantity) && quantity <= Number.MAX_SAFE_INTEGER / 1000000, 'Informe uma quantidade válida.');
  return quantity;
}

function uniqueDependencyId(data, prefix, records) {
  const key = 'dependency-' + prefix;
  data.sequence[key] ??= 1;
  let id;
  do id = prefix + '-' + String(data.sequence[key]++).padStart(3, '0');
  while (records[id]);
  return id;
}

function orderDependencyGuard(data, order) {
  if (!['Aberta', 'Suspensa', 'Retrabalho'].includes(order.state) || !order.release || !order.diagnosis) return 'Libere a etapa e registre o diagnóstico antes de tratar a necessidade.';
  if (!contractValid(data, order) || order.withdrawal || order.preventiveAdjustment?.pending) return 'Há impedimento na ordem de serviço.';
  return '';
}

function dependencyReady(data, order) {
  const needs = orderNeeds(data, order);
  return needs.length > 0 && needs.every(need => data.attempts[need.attempt]?.verified?.sufficient)
    && data.episodes[order.id]?.process === 'P03' && data.episodes[order.id]?.active;
}

function setNeed(data, order, values, type) {
  const current = orderNeeds(data, order).find(need => need.type === type && need.scope === values.scope);
  requireRule(!current, 'Já existe uma necessidade com este escopo. Abra o registro existente.');
  const dependency = { id: uniqueDependencyId(data, 'N', data.needs), os: order.id, place: order.place, org: order.org, type,
    created: data.time, scope: values.scope };
  data.needs[dependency.id] = dependency;
  return dependency;
}

function knownMaterialsReady(data, order) {
  return order.diagnosis.resources === 'Disponíveis'
    && orderNeeds(data, order).filter(isMaterial).every(need => data.attempts[need.attempt]?.verified?.sufficient);
}

function authorizeNeed(data, order, need, values, actor) {
  requireRule(!order.commitment && !orderAttempts(data, order).some(record => blockingCommitment(record)), 'Compromisso anterior não esclarecido');
  requireRule(isMaterial(need) || knownMaterialsReady(data, order), 'Resolva os materiais conhecidos em P03 antes de abrir a contratação.');
  checkDue(data, values.deadline);
  need.authorization = { by: actor.id, date: data.time, reason: values.authorization };
  need.deadline = values.deadline;
  const id = uniqueDependencyId(data, isMaterial(need) ? 'AQ' : 'CS', data.attempts);
  const record = makeAttempt(need, id, data.time);
  data.attempts[id] = record;
  need.attempt = id;
  order.state = 'Suspensa';
  data.episodes[order.id] = { process: 'P03', active: true, waiting: id };
  dependencyEvent(data, record, actor.id, isMaterial(record) ? 'P03-A06 / P04-E01' : 'P03-A09 / P05-E01', 'Necessidade autorizada e OS suspensa', need.scope);
  return [dependencyRoute(record), id + ' Aberta · ' + order.id + ' Suspensa'];
}

function extraGuard(data, record) {
  const proposal = selectedProposal(record);
  if (!proposal) return 'Selecione uma proposta viável.';
  if (proposal.validity < dependencyDay(data)) return 'Proposta vencida';
  if (record.choice.coverage === 'Coberto') return '';
  const current = record.expense;
  if (!current?.approved || current.proposal !== proposal.id || current.version !== proposal.version
      || current.scope !== proposal.scope || current.amount !== proposal.amount || current.validity !== proposal.validity
      || current.response?.validity < dependencyDay(data)) return 'Autorização extra ausente ou incompatível';
  return '';
}

function formalizationGuard(data, record) {
  if (record.formalization) return blockingCommitment(record) ? 'Compromisso anterior não esclarecido' : 'A formalização já foi registrada.';
  if (!['Em cotação', 'Aguardando autorização'].includes(record.state)) return 'A formalização exige uma proposta selecionada.';
  if (record.expense?.review && !record.expense.approved) return 'Despesa não autorizada · Autorização extra ausente ou incompatível';
  const order = dependencyOrder(data, record);
  if (!data.needs[record.need]?.authorization || !contractValid(data, order) || order.withdrawal || record.issue) return 'Verifique contrato, autorização operacional e impedimentos.';
  if (order.commitment || orderAttempts(data, order).some(item => item.id !== record.id && blockingCommitment(item))) return 'Compromisso anterior não esclarecido';
  if (dependencyDay(data) > data.needs[record.need].deadline) return 'O prazo da dependência terminou.';
  return extraGuard(data, record);
}

function serviceStartGuard(data, record) {
  const order = dependencyOrder(data, record);
  const need = data.needs[record.need];
  const conditions = record.siteCheck;
  if (isMaterial(record) || record.confirmation?.result !== 'Confirmada') return 'A contratação deve estar confirmada.';
  if (record.complement && record.complement.response?.result !== 'Confirmada') return 'Aguarde a confirmação do complemento.';
  if (record.issue || record.apuration || order.withdrawal || !contractValid(data, order)) return 'Há impedimento para a liberação.';
  if (!conditions || conditions.access !== 'Liberado' || conditions.safety !== 'Seguro'
      || conditions.resources !== 'Disponíveis' || conditions.material !== 'Suficiente') return 'Confira segurança, acesso, recursos e materiais.';
  if (record.agreed < dependencyDay(data) || need.deadline < dependencyDay(data)) return 'A data acordada ou o prazo da dependência venceu.';
  return extraGuard(data, record);
}

function dependencyActionBlock(data, action, record, actor) {
  if (action.order) {
    if (!record?.source || !canSee(actor, record, data)) return 'Acesso não permitido a este registro';
    return action.guard?.(data, record) || '';
  }
  if (!dependencyVisible(data, actor, record)) return 'Acesso não permitido a este registro';
  if (dependencyTerminal.includes(record.state) && !action.terminal) return 'A tentativa está encerrada.';
  return action.guard?.(data, record) || '';
}

function addDependencyAction(name, roles, run, guard, flags = {}) {
  actions[name] = { dependency: true, roles, run, guard, ...flags };
}

addDependencyAction('declareMaterialNeed', ['TE'], (data, order, values, actor) => {
  const quantity = quantityInput(values.quantity);
  const available = quantityInput(values.available);
  requireRule(quantity > 0 && available <= quantity, 'Informe a quantidade necessária e a disponibilidade verificada.');
  checkContact(data, values.date, order.created);
  const need = setNeed(data, order, values, 'material');
  Object.assign(need, { quantity, available, unit: values.unit, source: values.source, location: values.location, date: values.date });
  logEvent(data, order, actor.id, 'P03-A02 / D03', 'Necessidade de material registrada', need.id + ' · ' + need.scope);
  return [null, need.id + ' registrada para avaliação'];
}, orderDependencyGuard, { order: true });

addDependencyAction('authorizeMaterialNeed', ['CO'], (data, order, values, actor) => {
  const need = data.needs[values.need];
  requireRule(need?.os === order.id && isMaterial(need) && !need.attempt, 'Selecione uma necessidade de material sem tentativa vinculada.');
  requireRule(!orderAttempts(data, order).some(record => !isMaterial(record) && !dependencyTerminal.includes(record.state)),
    'Disponha a contratação em andamento antes de abrir uma aquisição.');
  return authorizeNeed(data, order, need, values, actor);
}, orderDependencyGuard, { order: true });

addDependencyAction('authorizeServiceNeed', ['CO'], (data, order, values, actor) => {
  requireRule(order.diagnosis.external === 'Sim' && knownMaterialsReady(data, order),
  'Resolva os materiais conhecidos em P03 e confirme a necessidade de serviço especializado.');
  const need = setNeed(data, order, values, 'service');
  Object.assign(need, { reason: values.reason, qualification: values.qualification, exclusively: values.exclusively });
  return authorizeNeed(data, order, need, values, actor);
}, orderDependencyGuard, { order: true });

addDependencyAction('retryDependency', ['CO'], (data, record, values, actor) => {
  const need = data.needs[record.need];
  requireRule(need.attempt === record.id && record.state !== 'Atendida' && !record.issue?.withdrawal
    && !blockingCommitment(record) && !dependencyOrder(data, record).withdrawal, 'Compromisso anterior não esclarecido ou necessidade encerrada.');
  const revisedNeed = { ...need };
  if (isMaterial(need)) {
    const quantity = quantityInput(values.quantity);
    requireRule(quantity > 0 && quantity <= (record.published?.balance ?? need.quantity), 'Informe quantidade dentro do saldo da tentativa anterior.');
    revisedNeed.quantity = quantity;
    revisedNeed.available = 0;
  }
  return authorizeNeed(data, dependencyOrder(data, record), Object.assign(need, revisedNeed), values, actor);
}, (data, record) => !dependencyTerminal.includes(record.state) || record.state === 'Atendida' || data.needs[record.need].attempt !== record.id
  ? 'A revisão exige tentativa anterior encerrada e saldo pertinente.' : orderDependencyGuard(data, dependencyOrder(data, record)), { terminal: true });

addDependencyAction('checkMaterialNeed', ['TE'], (data, record, values, actor) => {
  const need = data.needs[record.need];
  const available = quantityInput(values.available);
  requireRule(available <= need.quantity, 'Confira a quantidade disponível para esta necessidade.');
  checkContact(data, values.date, record.created);
  record.check = { ...values, available, integral: numbersMatch(available, need.quantity) && values.adequate === 'Adequado', by: actor.id };
  dependencyEvent(data, record, actor.id, 'P04-A01 / D01', 'Disponibilidade de material conferida', values.evidence);
  return [null, record.id + ' · Disponibilidade conferida'];
}, (_, record) => !isMaterial(record) || record.state !== 'Aberta' || record.issue ? 'A conferência requer aquisição aberta.' : '');

addDependencyAction('checkServiceNeed', ['CO'], (data, record, values, actor) => {
  const order = dependencyOrder(data, record);
  requireRule(knownMaterialsReady(data, order), 'Resolva os materiais conhecidos em P03 antes de consultar prestadores.');
  record.check = { ...values, by: actor.id, valid: values.adequate === 'Confirmada' };
  if (!record.check.valid) record.issue = { reason: values.reason };
  dependencyEvent(data, record, actor.id, 'P05-A01 / D01', 'Insuficiência interna avaliada', values.reason);
  return [null, record.id + ' · Avaliação registrada'];
}, (_, record) => isMaterial(record) || record.state !== 'Aberta' || record.issue ? 'A avaliação requer contratação aberta.' : '');

addDependencyAction('consultDependency', ['AD'], (data, record, values, actor) => {
  const consulted = [values.partner, values.second].filter(Boolean);
  requireRule(new Set(consulted).size === consulted.length && consulted.every(id => partners[id]?.type === record.type),
    'Selecione até dois parceiros distintos da categoria.');
  const need = data.needs[record.need];
  checkDue(data, values.deadline, need.deadline);
  checkDue(data, values.decisionBy, need.deadline, values.deadline);
  record.consultation = { partners: consulted, date: data.time, deadline: values.deadline, decisionBy: values.decisionBy, content: values.content };
  record.state = 'Em cotação';
  dependencyEvent(data, record, actor.id, dependencyProcess(record) + (isMaterial(record) ? '-A02 / M07' : '-A02 / M11'),
    'Consulta registrada', consulted.map(id => partners[id].name).join(' e '));
  return [null, record.id + ' Em cotação · Consulta registrada'];
}, (data, record) => record.state !== 'Aberta' || record.issue || !contractValid(data, dependencyOrder(data, record))
  || !data.needs[record.need].authorization || !record.check || record.check.integral || (!isMaterial(record) && !record.check.valid)
  ? 'A consulta exige necessidade conferida, autorizada e ainda não atendida.' : '');

function registerLate(data, record, actor, type, values, ref) {
  const key = [type, values.reference, values.date, values.evidence].join('|');
  requireRule(!record.late.some(item => item.key === key), 'Esse retorno já consta do histórico.');
  record.late.push({ ...values, key, type });
  dependencyEvent(data, record, actor.id, ref, 'Retorno fora da espera registrado', values.reference + ' · ' + values.evidence);
  return [null, 'Retorno anexado ao histórico de ' + record.id];
}

addDependencyAction('recordDependencyProposal', ['AD'], (data, record, values, actor) => {
  const consultation = record.consultation;
  requireRule(consultation.partners.includes(values.partner), 'Parceiro fora da consulta registrada.');
  checkContact(data, values.date, consultation.date);
  requireRule(Number.isSafeInteger(+values.version) && +values.version > 0, 'Informe uma versão inteira positiva.');
  const id = values.partner + ' / ' + values.reference + ' / v' + values.version;
  requireRule(!Object.hasOwn(record.proposals, id), 'Essa proposta já está registrada.');
  if (dependencyDay(data) > consultation.deadline || record.state !== 'Em cotação' || record.choice) {
    return registerLate(data, record, actor, 'Proposta', values, isMaterial(record) ? 'M08-H' : 'M12-H');
  }
  checkDue(data, values.validity, null, values.date);
  checkDue(data, values.delivery, null, values.date);
  record.proposals[id] = { ...values, id, amount: moneyInput(values.amount), date: values.date };
  dependencyEvent(data, record, actor.id, isMaterial(record) ? 'P04-E02-M / M08' : 'P05-E02-M / M12',
    'Resposta à consulta registrada', values.reference);
  return [null, 'Resposta registrada · ' + record.id];
}, (_, record) => record.consultation ? '' : 'A tentativa ainda não possui consulta.', { terminal: true });

function proposalSelectionGuard(data, record) {
  const consultation = record.consultation;
  if (!consultation || !['Em cotação', 'Aguardando autorização'].includes(record.state) || record.formalization || record.issue) return 'A seleção exige cotação em andamento.';
  const replies = Object.values(record.proposals);
  if (dependencyDay(data) <= consultation.deadline && consultation.partners.some(id => !replies.some(item => item.partner === id))) {
    return 'Aguarde todas as respostas ou o prazo original da consulta.';
  }
  if (dependencyDay(data) > consultation.decisionBy) return 'O prazo original da decisão venceu.';
  return '';
}

addDependencyAction('selectDependencyProposal', ['CO'], (data, record, values, actor) => {
  const proposal = record.proposals[values.proposal];
  requireRule(coverageOptions.includes(values.coverage) && proposal?.viable === 'Viável', 'Selecione uma proposta tecnicamente viável.');
  requireRule(proposal.validity >= dependencyDay(data), 'Proposta vencida');
  requireRule(proposal.delivery >= dependencyDay(data) && proposal.delivery <= data.needs[record.need].deadline, 'A entrega ou execução deve caber no prazo da dependência.');
  if (record.choice?.proposal === proposal.id && record.choice.coverage === values.coverage) {
    return [null, 'A proposta já está selecionada · ' + record.id];
  }
  if (record.expense) (record.pastExpenses ??= []).push(record.expense);
  delete record.expense;
  record.choice = { ...values, by: actor.id, date: data.time };
  dependencyEvent(data, record, actor.id, dependencyProcess(record) + '-A03 / D02', 'Proposta selecionada', proposal.reference + ' · ' + values.coverage + ' · ' + values.reason);
  return [null, 'Proposta selecionada · ' + record.id];
}, proposalSelectionGuard);

addDependencyAction('requestExpense', ['AD'], (data, record, values, actor) => {
  const proposal = selectedProposal(record);
  requireRule(expenseAuthorizers[values.authorizer]?.org === record.org, 'Identifique o autorizador vinculado ao contrato.');
  checkDue(data, values.deadline, [proposal.validity, data.needs[record.need].deadline].sort()[0]);
  checkDue(data, values.decisionBy, [proposal.validity, data.needs[record.need].deadline].sort()[0], values.deadline);
  record.expense = { ...values, proposal: proposal.id, scope: proposal.scope, version: proposal.version,
    amount: proposal.amount, validity: proposal.validity, sent: data.time };
  record.state = 'Aguardando autorização';
  dependencyEvent(data, record, actor.id, dependencyProcess(record) + '-A04 / M09-P', 'Autorização solicitada', values.reference);
  return [null, record.id + ' Aguardando autorização'];
}, (data, record) => {
  const proposal = selectedProposal(record);
  if (!proposal || record.choice.coverage === 'Coberto' || record.expense || record.formalization || record.issue) return 'Selecione uma proposta extra ou de cobertura incerta.';
  return proposal.validity < dependencyDay(data) ? 'Proposta vencida' : '';
});

addDependencyAction('recordExpenseResponse', ['AD'], (data, record, values, actor) => {
  const request = record.expense;
  requireRule(expenseAuthorizers[values.authorizer]?.org === record.org && expenseAuthorizers[values.authorizer], 'Identifique o contato registrado.');
  checkContact(data, values.date, request.sent);
  if (dependencyDay(data) > request.deadline || record.state !== 'Aguardando autorização' || request.response || record.formalization) {
    return registerLate(data, record, actor, 'Autorização', { ...values, request: request.reference }, 'M09-H');
  }
  checkDue(data, values.validity, null, values.date);
  request.response = { ...values, amount: moneyInput(values.amount), recorded: data.time };
  dependencyEvent(data, record, actor.id, dependencyProcess(record) + '-E03-M / M09-R', 'Manifestação do autorizador registrada', values.response);
  return [null, 'Manifestação registrada · ' + record.id];
}, (_, record) => record.expense ? '' : 'Nenhuma solicitação de autorização vinculada.', { terminal: true });

addDependencyAction('reviewExpense', ['CO'], (data, record, values, actor) => {
  const request = record.expense;
  const response = request.response;
  const proposal = selectedProposal(record);
  requireRule(response || dependencyDay(data) > request.deadline, 'Aguarde a manifestação ou o prazo original.');
  request.approved = Boolean(response && response.response === 'Autorização expressa'
    && response.authorizer === request.authorizer && response.reference === proposal.reference && response.version === proposal.version
    && response.scope === proposal.scope && response.amount === proposal.amount && response.validity <= request.validity
    && dependencyDay(data) <= request.decisionBy && dependencyDay(data) <= response.validity && values.checks === 'Verificados');
  request.review = { ...values, by: actor.id, date: data.time };
  if (!request.approved) record.issue = { reason: 'Despesa não autorizada · ' + values.reason };
  dependencyEvent(data, record, actor.id, dependencyProcess(record) + '-X-AV03 / D03', request.approved ? 'Autorização extra validada' : 'Despesa não autorizada', values.reason);
  return [null, request.approved ? 'Autorização extra validada' : 'Despesa não autorizada'];
}, (_, record) => !record.expense || record.expense.review || record.formalization ? 'A avaliação exige uma solicitação vigente sem decisão registrada.' : '');

addDependencyAction('formalizeDependency', ['AD'], (data, record, values, actor) => {
  requireRule(!Object.values(data.attempts).some(item => item.formalization?.reference === values.reference), 'Esta referência já está vinculada a uma formalização.');
  checkContact(data, values.date, record.created);
  requireRule(values.date >= isoDay(record.expense?.review?.date || record.choice.date || record.created),
    'A formalização deve seguir a seleção e a autorização aplicável.');
  checkDue(data, values.deadline, data.needs[record.need].deadline);
  record.formalization = { ...values, proposal: record.choice.proposal, recorded: data.time };
  if (values.result === 'Falha comprovada sem compromisso') {
    record.issue = { reason: 'Formalização não efetivada · ' + values.evidence };
  } else {
    record.state = 'Em atendimento';
    record.commitment = values.result === 'Envio confirmado' ? 'Existente' : 'Incerto';
    if (record.commitment === 'Incerto') record.issue = { reason: 'Envio da formalização incerto' };
  }
  dependencyCommitment(data, record);
  dependencyEvent(data, record, actor.id, dependencyProcess(record) + (isMaterial(record) ? '-A06 / M10-P' : '-A06 / M13-C'),
    isMaterial(record) ? 'Envio do pedido registrado' : 'Contratação condicionada à liberação', values.reference + ' · ' + values.result);
  return [null, values.reference + ' · ' + record.state];
}, formalizationGuard);

addDependencyAction('confirmDependencyOrder', ['AD'], (data, record, values, actor) => {
  const formalization = record.formalization;
  requireRule(values.reference === formalization.reference, 'Use a referência da formalização original.');
  checkContact(data, values.date, formalization.date);
  if (dependencyDay(data) > formalization.deadline || record.confirmation || record.state !== 'Em atendimento' || record.issue) {
    return registerLate(data, record, actor, 'Confirmação', values, isMaterial(record) ? 'M10-H' : 'M14-H');
  }
  if (values.result === 'Confirmada') {
    checkDue(data, values.agreed, data.needs[record.need].deadline);
    record.agreed = values.agreed;
  } else record.issue = { reason: 'Retorno da formalização: ' + values.result };
  record.confirmation = values;
  dependencyEvent(data, record, actor.id, isMaterial(record) ? 'P04-E04-M / M10-C' : 'P05-E04-M / M14-C',
    'Retorno da formalização registrado', values.result);
  return [null, 'Retorno registrado · ' + record.id];
}, (_, record) => record.formalization ? '' : 'Aguarde a formalização.', { terminal: true });

addDependencyAction('checkServiceSite', ['TE', 'CO'], (data, record, values, actor) => {
  record.siteCheck = { ...values, date: data.time, by: actor.id };
  if (values.material !== 'Suficiente' || values.safety !== 'Seguro' || values.access !== 'Liberado' || values.resources !== 'Disponíveis') {
    record.issue = { reason: values.material !== 'Suficiente' ? 'Material novo necessário · ' + values.evidence : values.evidence };
  }
  dependencyEvent(data, record, actor.id, 'P05-A07 / D05', 'Condições de execução externa registradas', values.evidence);
  return [null, 'Condições registradas · ' + record.id];
}, (_, record) => isMaterial(record) || record.confirmation?.result !== 'Confirmada' || record.issue
  ? 'A verificação exige contratação confirmada sem impedimento registrado.' : '');

addDependencyAction('releaseExternalStart', ['CO'], (data, record, values, actor) => {
  requireRule(values.agenda === record.agreed, 'Use a data acordada com o prestador.');
  record.launch = { ...values, by: actor.id, version: String((record.launches ??= []).length + 1), date: data.time };
  record.launches.push(record.launch);
  dependencyEvent(data, record, actor.id, 'P05-A07 / D05', 'Início autorizado pela coordenação', values.reason);
  return [null, 'Liberação expressa registrada · ' + record.id];
}, (data, record) => record.launch ? 'Já existe liberação registrada para esta etapa.' : serviceStartGuard(data, record));

addDependencyAction('sendExternalStart', ['AD'], (data, record, values, actor) => {
  const release = record.launch;
  requireRule(values.version === release.version && values.scope === selectedProposal(record).scope, 'Use a versão e o escopo da liberação vigente.');
  checkContact(data, values.date, release.date);
  requireRule(!Object.values(data.attempts).some(item => item.launches?.some(launch => launch.sent?.reference === values.reference)), 'A referência M17 já foi registrada.');
  release.sent = { ...values, recorded: data.time };
  if (values.result !== 'Envio confirmado') {
    record.commitment = 'Incerto';
    record.issue = { reason: 'Envio M17 incerto. Verificar disposição pela referência original.' };
  }
  dependencyCommitment(data, record);
  dependencyEvent(data, record, actor.id, 'P05-A15 / X-D15 / M17', 'Envio da liberação registrado', values.reference + ' · ' + values.result);
  return [null, values.result + ' · ' + record.id];
}, (data, record) => !record.launch ? 'Liberação expressa de início não registrada'
  : record.launch.sent ? 'O envio M17 já foi registrado.' : serviceStartGuard(data, record));

function receiveDependencyGuard(data, record) {
  if (record.state !== 'Em atendimento' || record.confirmation?.result !== 'Confirmada' || record.issue || record.apuration) return 'A entrega ou o relatório exige confirmação e espera vigente.';
  if (!isMaterial(record) && record.launch?.sent?.result !== 'Envio confirmado') return 'Liberação expressa de início não registrada ou M17 sem envio confirmado.';
  if (record.deliveries.length > (record.complement ? 1 : 0)) return 'O retorno desta etapa já está registrado.';
  const deadline = attemptNeed(data, record).deadline;
  if (dependencyDay(data) > deadline || ((!isMaterial(record) || !record.complement) && dependencyDay(data) > record.agreed)) {
    return 'O prazo terminou. Registre o retorno fora da espera e apure o compromisso.';
  }
  return '';
}

addDependencyAction('receiveDependency', ['AD'], (data, record, values, actor) => {
  const reference = isMaterial(record) ? record.formalization.reference : record.launch.sent.reference;
  requireRule(values.reference === reference, 'Use a referência correlacionada à entrega ou liberação.');
  checkContact(data, values.date, isMaterial(record) ? record.confirmation.date : record.launch.sent.date);
  if (!isMaterial(record)) requireRule(values.date >= record.agreed, 'O relatório deve corresponder à etapa na data acordada.');
  requireRule(!record.deliveries.some(item => item.document === values.document), 'Documento já registrado na tentativa.');
  const received = isMaterial(record) ? quantityInput(values.received) : null;
  record.deliveries.push({ ...values, received, by: actor.id });
  dependencyEvent(data, record, actor.id, isMaterial(record) ? 'P04-E05-M / M10-E' : 'P05-E05-M / M14-R',
    isMaterial(record) ? 'Documento de entrega registrado' : 'Relatório externo recebido', values.document);
  return [null, 'Documento disponível para conferência técnica'];
}, receiveDependencyGuard);

function dependencyBalance(data, record) {
  const need = attemptNeed(data, record);
  return isMaterial(record) ? Math.max(0, Math.round((need.quantity - record.conferences.reduce((sum, item) => sum + item.accepted, 0)) * 1000000) / 1000000) : null;
}

function dependencyConferenceGuard(_, record) {
  return record.deliveries.length === record.conferences.length || record.apuration
    ? 'Aguarde um documento ainda não conferido e sem apuração aberta.' : '';
}

addDependencyAction('checkDependencyDelivery', ['TE'], (data, record, values, actor) => {
  const delivery = latestItem(record.deliveries);
  let accepted;
  if (isMaterial(record)) {
    accepted = quantityInput(values.accepted);
    requireRule(accepted <= delivery.received && accepted <= dependencyBalance(data, record), 'Quantidade aceita acima da recebida ou do saldo necessário.');
    requireRule(values.adequate === 'Adequado' || accepted === 0, 'Material inadequado deve ter aceite zero.');
    requireRule(values.unit === data.needs[record.need].unit, 'Use a unidade da necessidade autorizada.');
  }
  const conference = { ...values, accepted, date: data.time, by: actor.id, document: delivery.document };
  record.conferences.push(conference);
  conference.balance = dependencyBalance(data, record);
  conference.integral = isMaterial(record) ? numbersMatch(conference.balance, 0)
    : values.adequate === 'Integral e adequado' && values.safety === 'Seguro';
  if (!conference.integral && values.residual) record.residual = values.residual;
  if (!isMaterial(record) && values.safety !== 'Seguro') record.issue = { reason: 'Estado residual requer tratamento · ' + values.evidence };
  dependencyEvent(data, record, actor.id, isMaterial(record) ? 'P04-A08 / D06' : 'P05-A09 / D06',
    conference.integral ? 'Retorno integral conferido' : 'Retorno insuficiente conferido', values.evidence);
  return [null, 'Conferência registrada · ' + record.id];
}, dependencyConferenceGuard);

addDependencyAction('requestDependencyComplement', ['AD'], (data, record, values, actor) => {
  record.complement = { ...values, date: data.time };
  if (!isMaterial(record)) delete record.launch;
  dependencyEvent(data, record, actor.id, isMaterial(record) ? 'P04-A09 / M10-K' : 'P05-A13 / M13-K', 'Complemento único solicitado', values.reason);
  return [null, 'Complemento registrado no prazo original · ' + record.id];
}, (data, record) => {
  if (record.complement) return 'Complemento já utilizado';
  const result = latestItem(record.conferences);
  if (!result || result.integral || record.issue || record.apuration || !record.agreed) return 'O complemento exige conferência insuficiente e compromisso em atendimento.';
  return dependencyDay(data) >= attemptNeed(data, record).deadline ? 'O prazo original não comporta complemento.' : '';
});

addDependencyAction('confirmDependencyComplement', ['AD'], (data, record, values, actor) => {
  requireRule(values.reference === record.formalization.reference, 'Use a referência original da contratação.');
  checkContact(data, values.date, record.complement.date);
  if (dependencyDay(data) > attemptNeed(data, record).deadline || dependencyTerminal.includes(record.state)) {
    return registerLate(data, record, actor, 'Complemento', values, 'M14-H');
  }
  record.complement.response = values;
  if (values.result === 'Confirmada') {
    checkDue(data, values.agreed, attemptNeed(data, record).deadline);
    record.initialAgreed ??= record.agreed;
    record.agreed = values.agreed;
  } else record.issue = { reason: 'Complemento não confirmado' };
  delete record.siteCheck;
  dependencyEvent(data, record, actor.id, 'P05-E08-M / M14-K', 'Retorno do complemento registrado', values.result);
  return [null, 'Retorno do complemento registrado'];
}, (_, record) => isMaterial(record) || !record.complement || record.complement.response ? 'Aguarde o retorno do complemento de serviço.' : '', { terminal: true });

addDependencyAction('recordDependencyIssue', ['AD'], (data, record, values, actor) => {
  record.issue = { ...values, withdrawal: values.type === 'Retirada expressa' };
  dependencyEvent(data, record, actor.id, dependencyProcess(record) + '-A10 / A12', 'Impedimento ou retirada registrada', values.reason + ' · ' + values.evidence);
  return [null, 'Ocorrência registrada · ' + record.id];
}, (_, record) => record.apuration || record.publicationIssue ? 'Há uma disposição em apuração ou reconciliação.' : '');

addDependencyAction('recordDependencyResidual', ['TE'], (data, record, values, actor) => {
  record.residual = values.condition + ' · ' + values.evidence;
  dependencyEvent(data, record, actor.id, dependencyProcess(record) + '-A10 / P03-A12', 'Condição residual informada pelo técnico', record.residual);
  return [null, 'Condição residual registrada · ' + record.id];
}, (_, record) => record.issue || record.apuration || blockingCommitment(record) ? '' : 'Não há condição residual em acompanhamento.');

function outstandingCommitment(record) {
  return blockingCommitment(record) && !record.apuration?.result;
}

addDependencyAction('openDependencyApuration', ['AD'], (data, record, values, actor) => {
  const reference = record.launch?.sent?.reference || record.formalization?.reference;
  requireRule(values.reference === reference, 'Apure pela referência do envio já registrado.');
  checkDue(data, values.deadline);
  record.apuration = { ...values, date: data.time };
  dependencyEvent(data, record, actor.id, isMaterial(record) ? 'P04-A10 / M10-A' : 'P05-A10 / M13-A', 'Apuração de compromisso iniciada', reference);
  return [null, 'Apuração registrada · ' + record.id];
}, (_, record) => !blockingCommitment(record) || record.apuration ? 'A apuração exige compromisso existente ou incerto ainda não apurado.' : '');

addDependencyAction('resolveDependencyApuration', ['AD'], (data, record, values, actor) => {
  const apuration = record.apuration;
  requireRule(values.reference === apuration.reference, 'Use a referência da apuração original.');
  checkContact(data, values.date, apuration.date);
  requireRule(commitmentOptions.includes(values.commitment), 'Informe a disposição do compromisso.');
  if (values.outcome === 'Falha de apuração' || data.demoFailures[record.id] === 'Falha da apuração') {
    delete data.demoFailures[record.id];
    record.reconciliation = { ...values, reference: apuration.reference };
    dependencyEvent(data, record, actor.id, dependencyProcess(record) + '-X-OC', 'Apuração encerrada para reconciliação', values.evidence);
    return [null, 'Apuração não confirmada · reconciliar mesma referência'];
  }
  requireRule(dependencyDay(data) <= apuration.deadline || values.outcome === 'Prazo encerrado com residual',
    'O prazo de apuração terminou. Registre a disposição residual demonstrada.');
  if (values.outcome === 'Prazo encerrado com residual') requireRule(dependencyDay(data) > apuration.deadline && ['Existente','Incerto'].includes(values.commitment), 'O registro por vencimento exige prazo encerrado e compromisso residual explícito.');
  apuration.result = { ...values, by: actor.id };
  record.commitment = values.commitment;
  dependencyCommitment(data, record);
  dependencyEvent(data, record, actor.id, isMaterial(record) ? 'P04-E07-M / M10-D' : 'P05-E07-M / M14-D', 'Disposição do compromisso registrada', values.commitment + ' · ' + values.evidence);
  return [null, 'Compromisso apurado · ' + record.id];
}, (_, record) => !record.apuration || record.apuration.result || record.reconciliation
  ? 'A disposição exige apuração aberta e referência vigente.' : '');

function publicationGuard(data, record, unsuccessful) {
  if (record.reconciliation) return 'Apuração não confirmada. Reconcilie a referência original antes de publicar.';
  if (record.publicationIssue) return 'Publicação não confirmada; reconciliar mesma referência';
  if (!unsuccessful) {
    if (record.issue || record.apuration || dependencyOrder(data, record).withdrawal) return 'Há impedimento a dispor antes da publicação.';
    return latestItem(record.conferences)?.integral || (isMaterial(record) && record.state === 'Aberta' && record.check?.integral)
      ? '' : 'O atendimento exige resultado integral conferido.';
  }
  if (outstandingCommitment(record)) return 'Compromisso anterior não esclarecido';
  const quotes = Object.values(record.proposals);
  const quoteWaitEnded = record.consultation && (dependencyDay(data) > record.consultation.deadline
    || record.consultation.partners.every(id => quotes.some(quote => quote.partner === id)));
  const noViableQuote = quoteWaitEnded && !record.choice && !quotes.some(quote => quote.viable === 'Viável'
    && quote.validity >= dependencyDay(data) && quote.delivery >= dependencyDay(data) && quote.delivery <= attemptNeed(data, record).deadline);
  if (record.issue || record.apuration?.result || dependencyDay(data) > data.needs[record.need].deadline
      || noViableQuote
      || (record.consultation && !record.choice && dependencyDay(data) > record.consultation.decisionBy)
      || (record.expense && !record.expense.approved && dependencyDay(data) > record.expense.decisionBy)
      || (record.choice && extraGuard(data, record) === 'Proposta vencida')) return '';
  return 'Registre o impedimento, a retirada ou a apuração antes de publicar a não realização.';
}

function publishDependency(data, record, values, actor, unsuccessful) {
  const order = dependencyOrder(data, record);
  const need = attemptNeed(data, record);
  const conference = latestItem(record.conferences);
  const scopes = [...new Set(record.conferences.map(item => item.executed).filter(Boolean))];
  const reportedTests = record.deliveries.slice(0, record.conferences.length)
    .map(item => item.document + ' · ' + item.content);
  const state = unsuccessful ? record.issue?.withdrawal ? 'Cancelada' : 'Não atendida' : 'Atendida';
  record.state = state;
  if (!unsuccessful && blockingCommitment(record)) record.commitment = 'Esclarecido';
  const balance = isMaterial(record) ? record.check?.integral && !unsuccessful ? 0 : dependencyBalance(data, record) : null;
  record.published = { state, reference: record.id + '/E06', date: data.time, reason: values.reason,
    balance, accepted: isMaterial(record) ? Math.round((need.quantity - balance) * 1000000) / 1000000 : null,
    document: conference?.document, executed: scopes.join('\n'), tests: reportedTests.join('\n'),
    evidence: conference?.evidence || record.check?.evidence || values.evidence,
    residual: record.residual, commitment: record.commitment };
  delete record.publicationIssue;
  dependencyCommitment(data, record);
  dependencyEvent(data, record, actor.id, dependencyProcess(record) + (unsuccessful ? '-A12 / E06' : '-A11 / E06'),
    'Resultado disponibilizado à OS ' + order.id, record.id + ' · ' + state);
  return ['ordens/' + order.id, 'Resultado disponibilizado à OS ' + order.id];
}

function tryDependencyPublication(data, record, values, actor, unsuccessful) {
  if (values.registration === 'Registro incerto') {
    record.publicationIssue = { ...values, unsuccessful, reference: record.id + '/E06' };
    dependencyEvent(data, record, actor.id, dependencyProcess(record) + '-X-OC', 'Publicação não confirmada', record.publicationIssue.reference);
    return [null, 'Publicação não confirmada; reconciliar mesma referência'];
  }
  return publishDependency(data, record, values, actor, unsuccessful);
}

addDependencyAction('publishDependencySuccess', ['AD'], (data, record, values, actor) => tryDependencyPublication(data, record, values, actor, false),
  (data, record) => publicationGuard(data, record, false));
addDependencyAction('publishDependencyFailure', ['AD'], (data, record, values, actor) => tryDependencyPublication(data, record, values, actor, true),
  (data, record) => publicationGuard(data, record, true));

addDependencyAction('reconcileDependencyPublication', ['AD'], (data, record, values, actor) => {
  const pending = record.publicationIssue;
  requireRule(pending.reference === values.reference, 'Reconcilie a mesma referência de resultado.');
  delete record.publicationIssue;
  const guard = publicationGuard(data, record, pending.unsuccessful);
  requireRule(!guard, guard);
  dependencyEvent(data, record, actor.id, dependencyProcess(record) + '-X-OC', 'Publicação reconciliada', values.evidence);
  return publishDependency(data, record, pending, actor, pending.unsuccessful);
}, (_, record) => record.publicationIssue ? '' : 'Não há publicação incerta para reconciliar.');

addDependencyAction('reconcileDependencyApuration', ['AD'], (data, record, values, actor) => {
  requireRule(record.reconciliation.reference === values.reference && commitmentOptions.includes(values.commitment),
    'Use a referência original e informe a disposição do compromisso.');
  record.apuration.result = { ...values, reconciled: true, date: data.time, by: actor.id };
  record.commitment = values.commitment;
  delete record.reconciliation;
  dependencyCommitment(data, record);
  dependencyEvent(data, record, actor.id, dependencyProcess(record) + '-X-OC / E07', 'Apuração reconciliada pela referência original', values.evidence);
  return [null, 'Disposição reconciliada · ' + record.id];
}, (_, record) => record.reconciliation ? '' : 'Nenhuma apuração a reconciliar.');

addDependencyAction('recordLateDependency', ['AD'], (data, record, values, actor) => {
  const references = [record.id, record.formalization?.reference, record.expense?.reference,
    ...(record.pastExpenses || []).map(expense => expense.reference), ...(record.launches || []).map(item => item.sent?.reference)].filter(Boolean);
  requireRule(references.includes(values.reference), 'Informe uma referência da tentativa original.');
  checkContact(data, values.date, record.created);
  const ref = values.type === 'Autorização' ? 'M09-H' : values.type === 'Proposta' ? isMaterial(record) ? 'M08-H' : 'M12-H'
    : isMaterial(record) ? 'M10-H' : 'M14-H';
  return registerLate(data, record, actor, values.type, values, ref);
}, null, { terminal: true });

addDependencyAction('reviewLateDependency', ['CO'], (data, record, values, actor) => {
  const order = dependencyOrder(data, record);
  const entry = record.late.find(item => item.key === values.item);
  requireRule(entry && !entry.review, 'Selecione um retorno ainda não revisado.');
  const usable = values.decision === 'Encaminhar para conferência P03';
  requireRule(!usable || (entry.type === 'Entrega ou relatório' && record.published && !record.verified?.sufficient && !blockingCommitment(record) && !order.withdrawal
    && contractValid(data, order) && order.state === 'Suspensa' && data.episodes[order.id]?.process !== 'P06'
    && data.needs[record.need].attempt === record.id), 'O retorno só pode seguir para conferência se estiver correlacionado, vigente e sem impedimento.');
  entry.review = { ...values, by: actor.id, date: data.time };
  if (usable) {
    delete record.verified;
    data.episodes[order.id] = { process: 'P03', active: true, waiting: record.id };
  }
  dependencyEvent(data, record, actor.id, 'RF28 / P03-A07/A13', 'Retorno fora da espera avaliado', values.reason);
  return [null, 'Revisão registrada · ' + record.id];
}, (_, record) => record.late.some(item => !item.review) ? '' : 'Nenhum retorno fora da espera por revisar.', { terminal: true });

function dependencyReturnGuard(data, record) {
  const order = dependencyOrder(data, record);
  if (!record.published) return 'Aguarde o resultado publicado pela área administrativa.';
  if (record.verified) return 'O retorno já foi conferido na OS.';
  if (data.needs[record.need].attempt !== record.id || order.state !== 'Suspensa' || order.withdrawal) return 'O retorno não corresponde ao checkpoint vigente da OS.';
  const episode = data.episodes[order.id];
  if (episode?.process !== 'P03' || !episode.active) return 'A coordenação deve retomar o episódio na mesma OS.';
  return '';
}

addDependencyAction('verifyDependencyReturn', ['TE'], (data, record, values, actor) => {
  const order = dependencyOrder(data, record);
  const need = data.needs[record.need];
  const late = record.late.filter(item => item.review?.decision === 'Encaminhar para conferência P03' && !item.checked).at(-1);
  const partial = isMaterial(record) ? record.published.accepted > 0 : Boolean(record.published.executed);
  const sufficient = values.result === 'Suficiente' && (record.state === 'Atendida' || partial || Boolean(late))
    && !order.commitment && contractValid(data, order) && values.access === 'Liberado' && values.safety === 'Seguro';
  if (values.result === 'Suficiente') requireRule(sufficient, 'Verifique resultado integral, segurança, acesso, contrato e compromisso.');
  if (late) late.checked = true;
  record.verified = { ...values, sufficient, by: actor.id, date: data.time };
  if (!sufficient) {
    data.episodes[order.id] = { process: 'P03', active: false, waiting: record.id };
    order.dependencyPending = { reason: values.evidence, attempt: record.id };
  } else {
    order.diagnosis.access = values.access;
    order.diagnosis.safety = values.safety;
    if (isMaterial(record)) order.diagnosis.resources = 'Disponíveis';
    else order.diagnosis.external = 'Não';
    if (!isMaterial(record) && need.exclusively === 'Sim' && dependencyReady(data, order)) {
      order.report = { version: (order.report?.version || 0) + 1, result: 'Terminado', materials: 'Recursos da etapa conferidos',
        work: record.published.executed || late?.content, tests: record.published.tests || late?.reference,
        evidence: values.evidence + ' · ' + (late?.evidence || record.published.evidence), external: true };
    }
    delete order.dependencyPending;
  }
  dependencyEvent(data, record, actor.id, isMaterial(record) ? 'P03-E02 / A07 / D10' : 'P03-E03 / A13 / D10/A11',
    sufficient ? 'Retorno conferido na OS' : 'Retorno insuficiente. OS suspensa', values.evidence);
  return ['ordens/' + order.id, order.id + (sufficient ? ' · Retorno conferido' : ' · Suspensa')];
}, dependencyReturnGuard, { terminal: true });

addDependencyAction('resumeDependencyEpisode', ['CO'], (data, record, values, actor) => {
  const order = dependencyOrder(data, record);
  requireRule(record.published && !order.commitment && !order.withdrawal && contractValid(data, order),
    'Verifique o resultado, o contrato e o compromisso antes de retomar.');
  data.episodes[order.id] = { process: 'P03', active: true, waiting: record.id };
  if (record.verified && !record.verified.sufficient) delete record.verified;
  dependencyEvent(data, record, actor.id, 'P03-E01 / RF28', 'Episódio da mesma OS retomado', values.reason);
  return ['ordens/' + order.id, order.id + ' · Episódio retomado'];
}, (data, record) => {
  const order = dependencyOrder(data, record);
  const episode = data.episodes[order.id];
  return !record.published || order.state !== 'Suspensa' || episode?.active || data.needs[record.need].attempt !== record.id
    ? 'A retomada exige resultado publicado e episódio suspenso na mesma OS.' : '';
}, { terminal: true });

function advanceDependencies(data, previous) {
  for (const record of Object.values(data.attempts)) {
    if (dependencyTerminal.includes(record.state)) continue;
    const due = data.needs[record.need]?.deadline;
    const episode = data.episodes[record.os];
    if (due && isoDay(previous) <= due && dependencyDay(data) > due && episode?.active && episode.process === 'P03'
        && data.needs[record.need]?.attempt === record.id) {
      data.episodes[record.os] = { ...episode, active: false };
      dependencyOrder(data, record).dependencyPending = { reason: 'Prazo da dependência atingido', attempt: record.id };
      dependencyEvent(data, record, 'SI', 'P03-A15 / RF28', 'Prazo da dependência atingido', record.id);
    }
  }
}
