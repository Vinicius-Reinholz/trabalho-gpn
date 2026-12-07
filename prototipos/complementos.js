'use strict';

const preOrderStates = ['Recebida', 'Aguardando complemento'];
const demoFailures = ['Gravação antes do desfecho', 'Comunicação após o desfecho', 'Falha da apuração'];
const outcomes = ['Confirmar resolução', 'Discordar', 'Retirar solicitação', 'Resposta ambígua'];
const activeRequest = (_, record) => record.os || !preOrderStates.includes(record.state) ? 'A solicitação já tem decisão ou ordem vinculada.' : '';
const orderLink = order => 'ordens/' + order.id;
const validationLink = order => 'validacao/' + order.id;
const complementDay = '2026-11-23T17:00';

function initComplements(data) {
  data.communications ??= {};
  data.demoFailures ??= {};
  if (data.complementsVersion) return;
  const versions = [
    ['040', 'EQ-04', 'Luminária apresenta falha intermitente', 'Aguardando validação técnica'],
    ['050', 'EQ-02', 'Ajuste de funcionamento na sala de bombas', 'Aguardando confirmação'],
    ['060', 'EQ-03', 'Intervenção no quadro para correção de falha', 'Suspensa']
  ];
  for (const [number, place, problem, state] of versions) {
    const id = 'OS-' + number;
    const source = 'SOL-' + number;
    if (data.orders[id] || data.requests[source]) continue;
    const order = {
      id, source, place, org: 'CL-01', assigned: 'TE-01', state, originType: 'Corretiva', priority: 'Normal',
      created: initialTime, release: { assigned: 'TE-01', scope: problem },
      diagnosis: { access: 'Liberado', safety: 'Seguro', resources: number === '060' ? 'Indisponíveis' : 'Disponíveis',
        external: 'Não', finding: problem }
    };
    data.requests[source] = { id: source, state: 'Em atendimento', place, org: order.org, requester: 'RC-01',
      created: initialTime, priority: 'Normal', os: id, problem };
    data.orders[id] = order;
    if (number === '060') {
      const need = { id: 'N-060', type: 'material', place, org: order.org, os: id, scope: 'Componente de reposição do quadro',
        quantity: 1, unit: 'un', available: 0, created: initialTime, source: 'Inspeção', location: 'Área técnica',
        date: initialTime.slice(0, 10), deadline: '2026-11-25', attempt: 'AQ-060',
        authorization: { by: 'CO-01', date: initialTime, reason: 'Reposição autorizada antes do pedido.' } };
      data.needs[need.id] = need;
      const attempt = makeAttempt(need, 'AQ-060', initialTime);
      Object.assign(attempt, { state: 'Em atendimento', commitment: 'Incerto', issue: { reason: 'Envio incerto do pedido PED-060' },
        formalization: { reference: 'PED-060', date: '2026-11-16', channel: 'E-mail simulado',
          evidence: 'Envio sem comprovação de recebimento', result: 'Envio incerto', deadline: '2026-11-23' } });
      data.attempts[attempt.id] = attempt;
      dependencyCommitment(data, attempt);
      data.episodes[id] = { process: 'P03', active: true, waiting: attempt.id };
      dependencyEvent(data, attempt, 'AD-01', 'P04-A06 / M10-P', 'Envio do pedido incerto', 'PED-060');
      continue;
    }
    order.report = { version: 1, work: number === '040' ? 'Ajuste dos contatos da luminária' : 'Ajuste do equipamento',
      tests: number === '040' ? 'Ensaio de funcionamento inconclusivo' : 'Teste funcional aprovado',
      evidence: number === '040' ? 'Oscilação permaneceu na medição' : 'Registro demonstrativo da verificação',
      materials: 'Recursos da equipe', result: number === '040' ? 'Inconclusivo avaliável' : 'Terminado' };
    data.episodes[id] = { process: 'P06', active: true };
    logEvent(data, order, 'TE-01', 'P03-A11', 'Relatório de execução registrado', order.report.tests, false, 1);
    logEvent(data, order, 'CO-01', 'P03-A14 / P06-E01', 'Relatório encaminhado à validação', '', true, 1);
    if (number === '050') {
      order.opinion = { version: 1, verdict: 'Favorável', reason: 'Teste e evidências verificados', date: initialTime };
      order.request = { version: 1, deadline: complementDay + ':00', sent: initialTime, content: 'Confirme o funcionamento do equipamento.', channel: 'E-mail simulado', evidence: 'CONF-050-v1' };
      logEvent(data, order, 'AD-01', 'P06-A04 / M15-P', 'Confirmação solicitada', order.request.content, true, 1);
    }
  }
  data.complementsVersion = 1;
}

function addComplementAction(name, roles, run, guard, unrestricted = false) {
  actions[name] = { complement: true, roles, run, guard, unrestricted };
}

function complementBlock(data, action, record, actor) {
  if (!action.unrestricted && !canSee(actor, record, data)) return 'Acesso não permitido a este registro';
  return action.guard?.(data, record) || '';
}

function nextDemonstrationDeadline(data) {
  return minute(data.time) < complementDay ? complementDay : addDays(isoDay(data.time), 2) + 'T17:00';
}

function complementDisposition(data, record, actor, state, ref, reason) {
  record.state = state;
  record.disposition = reason;
  data.episodes[record.id] = { process: 'P01', active: false };
  logEvent(data, record, actor.id, ref + ' / M04-D', 'Solicitação ' + state.toLowerCase(), reason, true);
  return [null, record.id + ' · ' + state];
}

addComplementAction('requestComplement', ['AD'], (data, record, values, actor) => {
  requireRule(validStamp(values.deadline) && minute(data.time) < values.deadline, 'Informe um prazo original posterior ao relógio.');
  record.complement = { ...values, sent: data.time, submissions: [] };
  record.state = 'Aguardando complemento';
  data.episodes[record.id] = { process: 'P01', active: true };
  logEvent(data, record, actor.id, 'P01-A04 / M02', 'Complemento solicitado', values.content, true);
  return [null, 'Complemento solicitado até ' + time(values.deadline)];
}, (data, record) => activeRequest(data, record) || (record.withdrawal || record.complement || record.assessment?.sufficient !== 'Não'
  ? 'O complemento exige uma insuficiência registrada e só pode ser solicitado uma vez.' : ''));

function requestRepresentative(record, values, actor) {
  const who = actor.role === 'RC' ? actor.id : values.who;
  requireRule(people[who]?.role === 'RC' && people[who].org === record.org, 'Identifique um representante da organização vinculada.');
  if (actor.role === 'AD') requireRule(values.evidence, 'Informe a evidência do contato identificado.');
  return who;
}

addComplementAction('submitComplement', ['RC', 'AD'], (data, record, values, actor) => {
  const who = requestRepresentative(record, values, actor);
  const request = record.complement;
  const date = actor.role === 'AD' ? values.date : minute(data.time);
  requireRule(validStamp(date) && date >= minute(request.sent) && date <= minute(data.time), 'Informe a data do contato, após a solicitação original.');
  const late = date > request.deadline || minute(data.time) > request.deadline || record.state !== 'Aguardando complemento';
  requireRule(!request.submissions.some(item => item.who === who && item.content === values.content), 'Essa evidência já foi registrada.');
  request.submissions.push({ ...values, who, date, late });
  logEvent(data, record, actor.id, late ? 'P01-E04 / M03-RC' : 'P01-E02-M / M03-C',
    late ? 'Complemento recebido fora da espera' : 'Complemento registrado', values.content, true);
  return [null, 'Evidência registrada em ' + record.id];
}, (_, record) => record.complement ? '' : 'Nenhum pedido de complemento vinculado.');

addComplementAction('reviewComplement', ['CO'], (data, record, values, actor) => {
  const request = record.complement;
  const pending = request.submissions.find(item => !item.review && !item.late);
  requireRule(pending, 'Não há resposta válida para consumo');
  pending.review = { ...values, by: actor.id, date: data.time };
  if (values.result === 'Suficiente') {
    record.state = 'Recebida';
    record.complement.accepted = true;
    delete record.assessment;
    data.episodes[record.id] = { process: 'P01', active: true };
  }
  logEvent(data, record, actor.id, 'P01-A03 / D01', 'Complemento avaliado', values.result + ' · ' + values.reason, true);
  return [null, record.id + ' · ' + record.state];
}, (_, record) => record.state !== 'Aguardando complemento' || record.withdrawal
  ? 'A avaliação exige solicitação em complemento.' : '');

addComplementAction('rejectRequest', ['CO'], (data, record, values, actor) =>
  complementDisposition(data, record, actor, 'Rejeitada', 'P01-A07', values.reason),
(data, record) => {
  const otherwise = activeRequest(data, record);
  if (otherwise || record.withdrawal) return otherwise || 'A retirada requer disposição própria.';
  if (record.state === 'Aguardando complemento') return minute(data.time) <= record.complement.deadline
    || record.complement.submissions.some(item => !item.review && !item.late) ? 'Aguarde o prazo ou avalie a resposta registrada.' : '';
  return (!contractValid(data, record) || record.assessment?.eligible === 'Não' || (record.complement?.accepted && record.assessment?.sufficient === 'Não'))
    ? '' : 'Registre o fundamento de inelegibilidade ou insuficiência final.';
});

addComplementAction('markDuplicate', ['CO'], (data, record, values, actor) => {
  const original = data.requests[values.original];
  requireRule(original && original.id !== record.id && original.org === record.org && original.place === record.place
    && !['Duplicada', 'Rejeitada', 'Cancelada'].includes(original.state), 'Selecione um protocolo principal compatível da mesma organização e local.');
  record.duplicateOf = original.id;
  return complementDisposition(data, record, actor, 'Duplicada', 'P01-A06 / A08', 'Vinculada a ' + original.id + ' · ' + values.reason);
}, (data, record) => activeRequest(data, record) || (record.state !== 'Recebida' || record.assessment?.duplicate !== 'Sim' || record.withdrawal
  ? 'Registre a duplicidade na triagem primeiro.' : ''));

addComplementAction('withdrawRequest', ['RC', 'AD'], (data, record, values, actor) => {
  const who = requestRepresentative(record, values, actor);
  record.withdrawal = { ...values, who, date: data.time };
  logEvent(data, record, actor.id, record.state === 'Aguardando complemento' ? 'P01-E02-R / M03-R' : 'P01-A10 / M03-RC',
    'Retirada registrada pelo representante', values.reason, true);
  return [null, 'Retirada registrada · ' + record.id];
}, (data, record) => activeRequest(data, record) || (record.withdrawal ? 'A retirada já foi registrada.' : ''));

addComplementAction('cancelRequest', ['CO'], (data, record, values, actor) =>
  complementDisposition(data, record, actor, 'Cancelada', 'P01-A10', values.reason),
(data, record) => activeRequest(data, record) || (!record.withdrawal ? 'Aguarde a retirada expressa do representante.' : ''));

function markRework(data, order, actor, reason) {
  order.state = 'Retrabalho';
  delete order.rework;
  const version = order.report?.version;
  order.invalidatedVersion = version;
  data.episodes[order.id] = { process: 'P06', active: false };
  logEvent(data, order, actor.id, 'P06-A03', 'Retrabalho necessário', reason, true, version);
}

addComplementAction('prepareRework', ['CO'], (data, order, values, actor) => {
  requireRule(people[values.assigned]?.role === 'TE', 'Defina um responsável técnico.');
  requireRule(!order.report || values.scope.trim() !== order.release?.scope || values.reason.trim() !== order.rework?.reason,
    'Informe um fato novo ou um plano revisto.');
  if (order.report) (order.versions ??= []).push({ report: order.report, opinion: order.opinion, request: order.request, response: order.response });
  delete order.report;
  delete order.opinion;
  delete order.request;
  delete order.response;
  delete order.resumption;
  delete order.diagnosis;
  order.assigned = values.assigned;
  order.release = { assigned: values.assigned, scope: values.scope, conditions: 'Plano revisto e liberado' };
  order.rework = { ...values, date: data.time };
  data.episodes[order.id] = { process: 'P03', active: true };
  logEvent(data, order, actor.id, 'P03-E01 / A01 / RF28', 'Plano revisto e etapa liberada', values.reason + ' · ' + values.scope);
  return [null, 'Plano de retrabalho liberado · ' + order.id];
}, (data, order) => order.state !== 'Retrabalho' || order.rework ? 'O plano revisto só pode ser liberado no início do retrabalho.'
  : !contractValid(data, order) || order.commitment || order.withdrawal ? 'Há impedimento a tratar antes de liberar a etapa.' : '');

function recordConfirmation(data, order, values, actor) {
  const request = order.request;
  const who = requestRepresentative(order, values, actor);
  const date = actor.role === 'AD' ? values.date : minute(data.time);
  requireRule(validStamp(date) && date >= minute(request.sent || order.created) && date <= minute(data.time), 'Informe a data do contato na mesma versão.');
  requireRule(outcomes.includes(values.choice) && (values.choice === 'Confirmar resolução' || values.reason), 'Informe o motivo da manifestação.');
  const version = actor.role === 'AD' ? Number(values.version) : request.version;
  requireRule(Number.isSafeInteger(version) && version > 0, 'Informe a versão de referência.');
  const id = values.id || uniqueDependencyId(data, 'COM', data.communications);
  requireRule(!Object.hasOwn(data.communications, id), 'Essa comunicação já foi registrada.');
  const stamp = date.length === 16 ? date + ':00' : date;
  const compatible = version === request.version && order.report?.version === version && order.invalidatedVersion !== version;
  const late = stamp > request.deadline || order.state === 'Pendente de confirmação';
  const response = { ...values, id, who, version, date: stamp, late };
  const usable = compatible && !order.withdrawal && !order.response && waitingConfirmation.includes(order.state);
  data.communications[id] = { ...response, ref: order.id, nature: !usable ? 'Somente histórico' : late ? 'Fora da espera' : 'Disponível para avaliação',
    type: late || !usable ? 'M16-H' : values.choice === 'Retirar solicitação' ? 'M16-R' : 'M16-M' };
  if (usable) {
    order.response = response;
    if (values.choice === 'Retirar solicitação') order.withdrawal = { who, date: stamp, reason: values.reason };
  }
  logEvent(data, order, actor.id, data.communications[id].type, usable ? 'Manifestação registrada' : 'Manifestação preservada no histórico',
    values.choice + (values.reason ? ' · ' + values.reason : ''), true, version);
  return [null, 'Evidência registrada na referência ' + order.id];
}

function canResumeConfirmation(data, order) {
  if (!waitingConfirmation.includes(order.state) || !order.response || !order.request) return 'Não há resposta válida para consumo';
  if (data.episodes[order.id]?.active) return 'Episódio já ativo';
  if (order.recovery?.blocking || order.commitment || order.preventiveAdjustment?.pending || !contractValid(data, order)
    || order.report?.version !== order.response.version || order.opinion?.version !== order.response.version
    || order.opinion.verdict !== 'Favorável' || order.invalidatedVersion === order.response.version
    || order.response.choice === 'Resposta ambígua') return 'Retomada impedida: falta condição comprovada';
  return '';
}

addComplementAction('reserveConfirmation', ['CO'], (data, order, values, actor) => {
  order.resumption = { responseId: order.response.id, version: order.response.version, date: data.time, reason: values.reason };
  data.episodes[order.id] = { process: 'P06', active: true, version: order.response.version };
  const communication = data.communications[order.response.id];
  if (communication) communication.nature = 'Vinculada à retomada';
  logEvent(data, order, actor.id, 'P06-E01 / RF28', 'Episódio de validação retomado', values.reason, false, order.response.version);
  return [validationLink(order), 'Episódio retomado · ' + order.id];
}, canResumeConfirmation);

function markConfirmationPending(data, order, actor, reason, preserveResponse = false) {
  order.state = 'Pendente de confirmação';
  order.confirmationPending = reason;
  data.episodes[order.id] = { process: 'P06', active: false, version: order.request?.version };
  if (!preserveResponse && order.response) {
    const communication = data.communications[order.response.id];
    if (communication) communication.nature = 'Preservada no histórico';
    delete order.response;
    delete order.resumption;
  }
  logEvent(data, order, actor, 'P06-A06 / M15-N', 'Pendente de confirmação', reason, true, order.request?.version);
}

function advanceComplements(data, previous) {
  for (const record of Object.values(data.requests)) {
    if (record.state === 'Aguardando complemento' && record.complement && minute(previous) <= record.complement.deadline
      && minute(data.time) > record.complement.deadline && !record.complement.submissions.some(item => !item.review && !item.late)) {
      data.episodes[record.id] = { process: 'P01', active: false };
      logEvent(data, record, 'SI', 'P01-E04', 'Prazo do complemento encerrado', 'Aguardando avaliação final da coordenação.', true);
    }
  }
  for (const order of Object.values(data.orders)) {
    if (order.state === 'Aguardando confirmação' && order.request && previous <= order.request.deadline
      && data.time > order.request.deadline && (!order.response || order.response.late) && !order.withdrawal) {
      markConfirmationPending(data, order, 'SI', 'Prazo encerrado sem confirmação válida registrada.', true);
    }
  }
}

const cancelEligible = (_, order) => terminal.includes(order.state) ? 'A ordem já possui desfecho confirmado.' : '';

addComplementAction('withdrawOrder', ['RC', 'AD'], (data, order, values, actor) => {
  const who = requestRepresentative(order, values, actor);
  order.withdrawal = { ...values, who, date: data.time };
  logEvent(data, order, actor.id, 'P03-A12 / M16-RC', 'Retirada solicitada na OS', values.reason, true);
  return [null, 'Retirada registrada para apuração na mesma OS'];
}, (data, order) => cancelEligible(data, order) || (order.withdrawal ? 'A retirada já foi registrada.' : ''));

addComplementAction('startCancellation', ['CO'], (data, order, values, actor) => {
  order.state = 'Suspensa';
  order.cancellation = { reason: values.reason, safetyPlan: values.safetyPlan, date: data.time, by: actor.id };
  data.episodes[order.id] = { process: 'P03', active: false };
  logEvent(data, order, actor.id, 'P03-A12 / D09 / A15', 'OS suspensa para apuração de retirada', values.reason, true);
  for (const record of orderAttempts(data, order).filter(item => !dependencyTerminal.includes(item.state))) {
    if (!record.issue?.withdrawal) record.issue = { withdrawal: true, reason: 'Retirada encaminhada pela OS ' + order.id };
    dependencyEvent(data, record, actor.id, dependencyProcess(record) + '-A10 / A12', 'Retirada encaminhada pela OS', order.id);
  }
  return [null, order.id + ' Suspensa para apuração'];
}, (data, order) => cancelEligible(data, order) || (!order.withdrawal || order.cancellation ? 'A apuração exige retirada registrada e ainda não avaliada.' : ''));

addComplementAction('checkCancellationResidual', ['TE'], (data, order, values, actor) => {
  order.cancellation.residual = { ...values, by: actor.id, date: data.time };
  logEvent(data, order, actor.id, 'P03-A12 / D09', 'Estado residual da OS registrado', values.condition + ' · ' + values.evidence);
  return [null, 'Estado residual registrado · ' + order.id];
}, (_, order) => order.state !== 'Suspensa' || !order.cancellation || order.cancellation.submitted
  ? 'Registre o residual na apuração da OS suspensa.' : '');

function cancellationBlock(data, order) {
  if (order.commitment || orderAttempts(data, order).some(blockingCommitment)) return 'Cancelamento impedido por compromisso residual';
  if (orderAttempts(data, order).some(record => !dependencyTerminal.includes(record.state))) return 'Aguarde a disposição das dependências ativas.';
  if (!order.cancellation?.reason || !order.cancellation.residual || order.cancellation.residual.execution !== 'Interrompida ou não iniciada') {
    return 'Retomada impedida: falta condição comprovada';
  }
  return '';
}

addComplementAction('submitCancellation', ['CO'], (data, order, values, actor) => {
  order.cancellation.submitted = { ...values, date: data.time };
  order.state = 'Aguardando validação técnica';
  data.episodes[order.id] = { process: 'P06', active: true };
  logEvent(data, order, actor.id, 'P03-E01 / A14 / P06-E01', 'Proposta de cancelamento apurada', values.reason);
  return [validationLink(order), 'Proposta de cancelamento encaminhada · ' + order.id];
}, (data, order) => order.state !== 'Suspensa' || !order.withdrawal || !order.cancellation || order.cancellation.submitted
  ? 'A ação exige uma OS em apuração.' : cancellationBlock(data, order));

addComplementAction('validateCancellation', ['CO'], (data, order, values, actor) => {
  const cancellation = order.cancellation;
  const valid = cancellation.residual.condition === 'Seguro' && values.result === 'Seguro e apurado';
  cancellation.opinion = { ...values, valid, by: actor.id, date: data.time };
  if (!valid) {
    markRework(data, order, actor, values.reason);
    return [orderLink(order), 'Estado residual exige retrabalho'];
  }
  logEvent(data, order, actor.id, 'P06-A08', 'Estado residual validado pela coordenação', values.reason);
  return [null, 'Parecer residual registrado · ' + order.id];
}, (data, order) => order.state !== 'Aguardando validação técnica' || !order.cancellation?.submitted || order.cancellation.opinion
  ? 'A validação exige proposta apurada sem parecer residual.' : cancellationBlock(data, order));

addComplementAction('communicateCancellation', ['AD'], (data, order, values, actor) => {
  order.cancellation.notice = { ...values, date: data.time, by: actor.id };
  logEvent(data, order, actor.id, 'P06-X-COM / M15-C', 'Proposta apurada comunicada ao cliente', values.content, true);
  return finalizeOrder(data, order, 'Cancelada');
}, (data, order) => {
  if (order.state !== 'Aguardando validação técnica' || !order.cancellation?.opinion?.valid || order.recovery?.blocking
      || !data.episodes[order.id]?.active || order.cancellation.notice) {
    return 'Aguarde a validação do estado residual.';
  }
  return cancellationBlock(data, order);
});

addComplementAction('finishReconciledCancellation', ['CO'], (data, order) => finalizeOrder(data, order, 'Cancelada'),
  (data, order) => order.state !== 'Aguardando validação técnica' || !order.cancellation?.opinion?.valid
    || !order.cancellation.notice || !order.recovery?.resumed || !data.episodes[order.id]?.active
    ? 'Aguarde a reconciliação da mesma proposta.' : cancellationBlock(data, order));

function finalizeOrder(data, order, state) {
  const simulated = data.demoFailures[order.id];
  const origin = data.requests[order.source] || data.occurrences[order.source];
  requireRule(origin?.os === order.id, 'Confira o vínculo com a origem da ordem.');
  if (simulated === demoFailures[0]) {
    delete data.demoFailures[order.id];
    order.recovery = { blocking: true, kind: 'Gravação do desfecho', state: order.state, evidence: 'Falha simulada antes da gravação em ' + order.id };
    data.episodes[order.id] = { process: 'P06', active: false };
    logEvent(data, order, 'SI', 'P06-A10 / X-OC', 'Resultado não gravado; último estado preservado', order.recovery.evidence);
    return ['pendencias/' + order.id, 'Resultado não gravado; último estado preservado'];
  }
  order.state = state;
  origin.state = state === 'Cancelada' ? state : order.originType === 'Preventiva' ? 'Concluída' : 'Resolvida';
  if (state === 'Cancelada') origin.disposition = order.cancellation.reason;
  data.episodes[order.id] = { process: 'P06', active: false };
  const communication = data.communications[order.response?.id];
  if (communication) communication.nature = 'Consumida';
  const committedRef = state === 'Cancelada' ? 'P06-D06 / A09 / A11' : 'P06-D05 / A07 / A11';
  const title = state === 'Cancelada' ? 'Atendimento cancelado — não representa resolução'
    : order.originType === 'Preventiva' ? 'OS e ocorrência preventiva concluídas' : 'OS Concluída e solicitação Resolvida';
  const localFailure = simulated === demoFailures[1];
  logEvent(data, order, 'SI', committedRef + (localFailure ? '' : ' / M15-F'),
    title, state === 'Cancelada' ? order.cancellation.reason : order.id + ' · ' + order.source, true, order.report?.version);
  if (localFailure) {
    delete data.demoFailures[order.id];
    order.recovery = { blocking: false, kind: 'Comunicação do desfecho', state, evidence: 'Falha simulada após gravação em ' + order.id };
    logEvent(data, order, 'SI', 'P06-X-OC', 'Comunicação não confirmada; estado confirmado preservado', order.recovery.evidence);
  }
  return [order.originType === 'Preventiva' && state === 'Concluída' ? null : 'historico', order.id + ' · ' + state];
}

addComplementAction('reconcileFinalization', ['AD'], (data, order, values, actor) => {
  requireRule(values.reference === order.id && order.state === order.recovery.state, 'Use a mesma referência e confira o último estado confirmado.');
  order.recovery.reconciled = { ...values, date: data.time, by: actor.id };
  const communication = order.recovery.kind === 'Comunicação do desfecho';
  order.recovery.blocking = false;
  logEvent(data, order, actor.id, communication ? 'P06-A11 / M15-F' : 'P06-X-OC / RF30', 'Estado confirmado preservado',
    communication ? 'Comunicação do desfecho reconciliada' : values.evidence, communication);
  return [null, 'Estado confirmado preservado · ' + order.id];
}, (_, order) => !order.recovery || order.recovery.reconciled ? 'Não há falha de desfecho a reconciliar.' : '');

addComplementAction('resumeValidation', ['CO'], (data, order, values, actor) => {
  const reason = order.cancellation?.opinion?.valid ? cancellationBlock(data, order)
    : !order.report || !contractValid(data, order) || order.commitment || order.withdrawal ? 'Retomada impedida: falta condição comprovada' : '';
  requireRule(!reason, reason);
  order.recovery.resumed = { ...values, date: data.time };
  data.episodes[order.id] = { process: 'P06', active: true, version: order.report?.version };
  if (order.originType === 'Preventiva') delete order.opinion;
  logEvent(data, order, actor.id, 'P06-E01 / RF30', 'Validação retomada após reconciliação', values.reason);
  return [validationLink(order), 'Validação retomada · ' + order.id];
}, (data, order) => order.state !== 'Aguardando validação técnica' || !order.recovery?.reconciled || data.episodes[order.id]?.active
  ? 'A retomada exige falha reconciliada e episódio encerrado.' : '');
