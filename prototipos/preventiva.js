'use strict';

const occurrenceStates = ['Programada', 'Pendente', 'Liberada', 'Cancelada', 'Concluída'];
const accessModes = ['Pactuado ou dispensável', 'Indispensável, requer manifestação'];
const accessResponses = ['Disponível', 'Indisponível', 'Retirada'];
const releaseTestTime = '2026-11-30T08:00';
const isoDay = value => value.slice(0, 10);
const calendarDate = day => new Date(day + 'T00:00:00Z');
const addDays = (day, count) => new Date(+calendarDate(day) + count * 86400000).toISOString().slice(0, 10);
const validStamp = value => /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?$/.test(value || '') && Number.isFinite(Date.parse(value));
const minute = stamp => stamp.slice(0, 16);

function cycleDate(plan, index) {
  if (plan.unit === 'Dias') return addDays(plan.reference, plan.frequency * index);
  const reference = calendarDate(plan.reference);
  const month = reference.getUTCMonth() + plan.frequency * index;
  const lastDay = new Date(Date.UTC(reference.getUTCFullYear(), month + 1, 0)).getUTCDate();
  return new Date(Date.UTC(reference.getUTCFullYear(), month, Math.min(reference.getUTCDate(), lastDay))).toISOString().slice(0, 10);
}

function initPreventive(data) {
  if (data.preventiveVersion) return;
  const first = {
    id: 'PL-01', kind: 'plan', place: 'EQ-02', org: 'CL-01', state: 'Ativo', created: initialTime,
    scope: 'Inspeção periódica de funcionamento e vazamento', frequency: 1, unit: 'Meses', reference: '2026-10-31',
    tolerance: 2, duration: 60, start: releaseTestTime, end: '2026-11-30T12:00',
    reason: 'Inspeção periódica de funcionamento e vazamento'
  };
  const second = {
    ...first, id: 'PL-02', place: 'EQ-03', scope: 'Inspeção preventiva do quadro elétrico',
    reference: '2026-09-30', start: '2026-10-30T08:00', end: '2026-10-30T12:00',
    reason: 'Verificação periódica do quadro'
  };
  const scheduled = {
    id: 'OC-01', kind: 'occurrence', plan: first.id, place: first.place, org: first.org, scope: first.scope,
    state: 'Programada', created: initialTime, original: '2026-11-30', cycle: '2026-11', tolerance: 2, duration: 60,
    schedule: first.start, start: first.start, end: first.end, releaseDay: '2026-11-30',
    assigned: 'TE-01', coverage: 'Confirmada', access: accessModes[0]
  };
  scheduled.publicAgenda = publicSchedule(scheduled);
  const previous = {
    ...scheduled, id: 'OC-02', plan: second.id, place: second.place, scope: second.scope,
    original: '2026-10-30', cycle: '2026-10', state: 'Pendente', schedule: '', start: '2026-10-30T08:00',
    end: '2026-10-30T12:00', releaseDay: '', publicAgenda: null, access: '',
    pending: { reason: 'Quadro indisponível para inspeção', resume: 'Confirmar disponibilidade com o cliente' }
  };
  data.plans = { [first.id]: first, [second.id]: second, ...data.plans };
  data.occurrences = { [scheduled.id]: scheduled, [previous.id]: previous, ...data.occurrences };
  data.sequence.plan = data.sequence.occurrence = 1;
  data.episodes[scheduled.id] = { process: 'P02', active: false };
  data.episodes[previous.id] = { process: 'P02', active: false };
  logEvent(data, scheduled, 'CO-01', 'P02-A05 / M05-G', 'Intervenção programada', '30/11/2026, às 08:00.', true);
  logEvent(data, previous, 'CO-01', 'P02-A09', 'Ocorrência pendente', previous.pending.reason);
  data.preventiveVersion = 1;
}

function publicSchedule(record) {
  const { schedule, start, end, releaseDay, assigned } = record;
  return { schedule, start, end, releaseDay, assigned };
}

function preventiveKey(data, kind) {
  const records = kind === 'plan' ? data.plans : data.occurrences;
  const prefix = kind === 'plan' ? 'PL' : 'OC';
  let id;
  do {
    id = prefix + '-' + String(data.sequence[kind]++).padStart(2, '0');
  } while (records[id]);
  return id;
}

function preventiveVisible(data, actor, record) {
  if (!record || !canSee(actor, record, data)) return false;
  if (actor.role === 'RC') return record.kind === 'occurrence' && Boolean(record.publicAgenda || record.proposal?.sent);
  if (actor.role === 'TE') return record.kind === 'occurrence' && Boolean(record.os);
  return true;
}

function earlierOpen(data, record) {
  return Object.values(data.occurrences).some(other => other.plan === record.plan
    && other.original < record.original && !terminal.includes(other.state));
}

function calculateOccurrence(data, plan, actor, index) {
  const original = cycleDate(plan, index);
  const cycle = plan.unit === 'Meses' ? original.slice(0, 7) : original;
  const existing = Object.values(data.occurrences).find(record => record.plan === plan.id && (record.cycle === cycle || record.original === original));
  if (existing) return existing;
  const shift = (+calendarDate(original) - +calendarDate(cycleDate(plan, 1))) / 86400000;
  const shiftWindow = stamp => addDays(isoDay(stamp), shift) + stamp.slice(10);
  const record = {
    id: preventiveKey(data, 'occurrence'), kind: 'occurrence', plan: plan.id, place: plan.place,
    org: plan.org, scope: plan.scope, original, cycle, state: 'Pendente', created: data.time,
    tolerance: plan.tolerance, duration: plan.duration, start: shiftWindow(plan.start), end: shiftWindow(plan.end)
  };
  record.pending = earlierOpen(data, record)
    ? { reason: 'Ciclo anterior equivalente aberto', resume: 'Dispor a ocorrência anterior antes de programar este ciclo.' }
    : { reason: 'Agenda a avaliar', resume: 'Confirmar cobertura, janela, responsável e acesso.' };
  data.occurrences[record.id] = record;
  data.episodes[record.id] = { process: 'P02', active: false };
  logEvent(data, record, actor.id, 'P02-A03 / A09', 'Ciclo calculado', record.pending.reason);
  return record;
}

function agreementKey(record) {
  return [record.schedule, record.start, record.end].join('|');
}

function accessStatus(record) {
  if (!record.access) return 'Acesso a verificar';
  if (record.proposal?.response?.choice === 'Retirada' && record.proposal.key === agreementKey(record)) return 'Retirada registrada';
  if (record.access === accessModes[0]) return 'Pactuado ou dispensável';
  if (record.proposal?.key !== agreementKey(record)) return 'Acesso indispensável não confirmado';
  const response = record.proposal?.response;
  return response?.choice === 'Disponível' ? 'Disponível' : response?.choice === 'Indisponível'
    ? 'Indisponível' : 'Acesso indispensável não confirmado';
}

function windowValid(values, record) {
  if (![values.start, values.end, values.schedule].every(validStamp)) return false;
  const { start, end, schedule } = values;
  const withinTolerance = stamp => isoDay(stamp) >= addDays(record.original, -record.tolerance)
    && isoDay(stamp) <= addDays(record.original, record.tolerance);
  return start < end && schedule >= start && schedule < end && withinTolerance(start) && withinTolerance(end)
    && +new Date(schedule) + record.duration * 60000 <= +new Date(end);
}

function agendaGuard(data, record) {
  if (earlierOpen(data, record)) return 'Ciclo anterior equivalente aberto';
  if (!places[record.place] || !contractValid(data, record) || record.coverage !== 'Confirmada') return 'Verifique o equipamento, a vigência e a cobertura do contrato.';
  const contract = contracts[places[record.place].contract];
  if (!windowValid(record, record) || isoDay(record.start) < contract.start || isoDay(record.end) > contract.end
      || people[record.assigned]?.role !== 'TE') return 'Confirme uma janela válida e o responsável.';
  if (!['Disponível', 'Pactuado ou dispensável'].includes(accessStatus(record))) return 'Acesso indispensável não confirmado';
  return '';
}

function releaseGuard(data, record) {
  const error = agendaGuard(data, record);
  if (error) return error;
  const now = minute(data.time);
  if (now < record.start || now >= record.end || now < record.schedule
      || +new Date(now) + record.duration * 60000 > +new Date(record.end)) {
    return 'A liberação exige horário agendado, janela atual e tempo para executar a intervenção.';
  }
  if (!record.reviewedAt || isoDay(record.reviewedAt) !== isoDay(data.time) || minute(record.reviewedAt) < record.start) {
    return 'Reavalie e registre as condições de agenda dentro da janela atual.';
  }
  return '';
}

function preventiveEpisodes(data, previousTime) {
  for (const record of Object.values(data.occurrences)) {
    if (terminal.includes(record.state) || record.os) continue;
    const proposal = record.proposal;
    if (proposal?.sent && !proposal.response && proposal.key === agreementKey(record)
        && minute(previousTime) <= proposal.deadline && minute(data.time) > proposal.deadline) {
      data.episodes[record.id] = { process: 'P02', active: false, trigger: 'Prazo de acesso vencido' };
      logEvent(data, record, 'SI', 'P02-E04 / A09', 'Prazo de acesso vencido', 'Coordenação deve reavaliar a ocorrência.');
    }
    if (record.state === 'Programada' && record.releaseDay && isoDay(previousTime) < record.releaseDay
        && isoDay(data.time) >= record.releaseDay) {
      data.episodes[record.id] = { process: 'P02', active: true, trigger: 'Liberação atingida' };
      logEvent(data, record, 'SI', 'P02-X-I-T / E01', 'Data de liberação atingida');
    }
  }
}

function preventiveActionBlock(data, name, record, actor) {
  if (name === 'preventiveClock' || (name === 'savePreventivePlan' && !record)) return '';
  if (!preventiveVisible(data, actor, record)) return 'Acesso não permitido a este registro';
  if (record.kind === 'plan') {
    if (!['savePreventivePlan', 'nextPreventiveCycle', 'disablePreventivePlan'].includes(name)) return 'Ação indisponível para este plano.';
    return name !== 'savePreventivePlan' && record.state !== 'Ativo' ? 'O plano está desativado.' : '';
  }
  if (record.kind !== 'occurrence') return 'A ação exige uma ocorrência.';
  if (name === 'releasePreventive' && record.os) return '';
  if (terminal.includes(record.state)) return 'A ocorrência está encerrada.';
  if (name === 'recordPreventiveFault') return '';
  if (name === 'technicalPreventiveNote') return record.os ? '' : 'A ocorrência ainda não tem OS atribuída.';
  if (name === 'forwardPreventiveAdjustment') return record.os ? '' : 'A ocorrência ainda não tem OS vinculada.';
  if (name === 'answerPreventiveAccess') {
    return record.proposal?.sent
      ? '' : 'Não há proposta aberta para manifestação.';
  }
  if (record.os) return 'OS já vinculada — encaminhe ajuste';
  if (name === 'sendPreventiveProposal') return record.proposal && !record.proposal.sent && record.proposal.key === agreementKey(record)
    ? '' : 'Não há proposta de acesso para comunicar.';
  if (name === 'proposePreventiveAccess') {
    if (earlierOpen(data, record)) return 'Ciclo anterior equivalente aberto';
    if (!windowValid(record, record) || record.access !== accessModes[1]) return 'Registre a agenda e indique acesso indispensável.';
    return record.proposal?.key === agreementKey(record) ? 'Já existe uma proposta para esta agenda.' : '';
  }
  if (name === 'programPreventive') {
    return agendaGuard(data, record) || (minute(data.time) >= record.start ? 'A programação exige janela futura. Reavalie a liberação.' : '');
  }
  if (name === 'releasePreventive') return releaseGuard(data, record);
  return '';
}

function addPreventiveAction(name, roles, run) {
  actions[name] = { roles, run, preventive: true };
}

const occurrenceRoute = record => 'preventiva/' + record.id;

addPreventiveAction('savePreventivePlan', ['CO'], (data, record, values, actor) => {
  requireRule(places[values.place] && values.place.startsWith('EQ-'), 'Selecione um equipamento válido.');
  requireRule(['Dias', 'Meses'].includes(values.unit) && Number.isInteger(+values.frequency) && +values.frequency > 0
    && +values.frequency <= (values.unit === 'Dias' ? 365000 : 12000) && Number.isInteger(+values.tolerance) && +values.tolerance >= 0
    && Number.isInteger(+values.duration) && +values.duration > 0, 'Informe frequência e duração inteiras positivas e tolerância não negativa.');
  requireRule(/^\d{4}-\d{2}-\d{2}$/.test(values.reference) && Number.isFinite(+calendarDate(values.reference))
    && validStamp(values.start) && validStamp(values.end) && values.end > values.start,
  'Informe a referência e uma janela de início e fim válidas.');
  requireRule(!record || record.kind === 'plan', 'Selecione um plano válido.');
  const plan = {
    id: record?.id || preventiveKey(data, 'plan'), kind: 'plan', created: record?.created || data.time,
    state: record?.state || 'Ativo', ...values, org: places[values.place].org,
    frequency: +values.frequency, tolerance: +values.tolerance, duration: +values.duration
  };
  requireRule(!record || record.place === plan.place || !Object.values(data.occurrences).some(oc => oc.plan === plan.id && !terminal.includes(oc.state)),
    'Para trocar o equipamento, disponha as ocorrências abertas do plano.');
  requireRule(windowValid({ ...plan, schedule: plan.start }, { ...plan, original: cycleDate(plan, 1) }),
    'A janela deve caber na tolerância do primeiro ciclo e comportar a duração.');
  data.plans[plan.id] = plan;
  logEvent(data, plan, actor.id, 'P02-A01 / A02', record ? 'Plano revisado' : 'Plano registrado', plan.reason);
  if (plan.state !== 'Ativo') return [null, plan.id + ' revisado'];
  const occurrence = calculateOccurrence(data, plan, actor, 1);
  if (!occurrence.os && !terminal.includes(occurrence.state)) {
    occurrence.scope = plan.scope;
    occurrence.tolerance = plan.tolerance;
    occurrence.duration = plan.duration;
  }
  return [occurrenceRoute(occurrence), plan.id + ' salvo · ' + occurrence.id + ' ' + occurrence.state];
});

addPreventiveAction('nextPreventiveCycle', ['CO'], (data, plan, _, actor) => {
  const latest = Object.values(data.occurrences).filter(oc => oc.plan === plan.id && terminal.includes(oc.state))
    .reduce((day, oc) => oc.original > day ? oc.original : day, plan.reference);
  let index = 1;
  const threshold = isoDay(data.time) > latest ? isoDay(data.time) : addDays(latest, 1);
  while (cycleDate(plan, index) < threshold) index++;
  const occurrence = calculateOccurrence(data, plan, actor, index);
  return [occurrenceRoute(occurrence), occurrence.id + ' · ' + occurrence.state];
});

addPreventiveAction('disablePreventivePlan', ['CO'], (data, plan, values, actor) => {
  plan.state = 'Desativado';
  plan.disposition = values.reason;
  logEvent(data, plan, actor.id, 'P02-A07', 'Plano desativado e não programado para ciclos futuros', values.reason);
  return [null, plan.id + ' Desativado'];
});

addPreventiveAction('savePreventiveAgenda', ['CO'], (data, record, values, actor) => {
  requireRule(windowValid(values, record), 'A agenda deve caber na janela, na tolerância do ciclo e comportar a duração.');
  requireRule(people[values.assigned]?.role === 'TE' && accessModes.includes(values.access)
    && ['Confirmada', 'Impedida'].includes(values.coverage), 'Confira responsável, acesso e cobertura.');
  const changed = Boolean(record.schedule) && agreementKey(record) !== agreementKey(values);
  requireRule(!changed || values.reason, 'Informe o motivo da reprogramação.');
  requireRule(!changed || values.end > minute(data.time), 'Escolha uma janela que ainda possa ser executada.');
  requireRule(record.proposal?.key !== agreementKey(values) || values.access === accessModes[1],
    'Reavalie a manifestação vinculada ou registre uma nova agenda.');
  Object.assign(record, {
    schedule: values.schedule, start: values.start, end: values.end, assigned: values.assigned,
    coverage: values.coverage, access: values.access, reviewedAt: data.time
  });
  data.episodes[record.id] = { process: 'P02', active: true, trigger: 'Reavaliação' };
  logEvent(data, record, actor.id, changed ? 'P02-A06 / A04' : 'P02-A04', changed ? 'Reprogramação avaliada' : 'Condições de agenda verificadas', values.reason);
  return [null, 'Agenda avaliada · ' + record.id];
});

addPreventiveAction('proposePreventiveAccess', ['CO'], (data, record, values, actor) => {
  requireRule(validStamp(values.deadline) && minute(data.time) < values.deadline && values.deadline < record.schedule,
    'O prazo da resposta deve ser futuro e anterior ao horário proposto.');
  const previous = record.proposal;
  if (previous) (record.previousProposals ??= []).push(previous);
  record.proposal = { ...publicSchedule(record), key: agreementKey(record), deadline: values.deadline, content: values.content };
  data.episodes[record.id] = { process: 'P02', active: true, trigger: 'Acesso' };
  logEvent(data, record, actor.id, 'P02-A04', 'Proposta de acesso preparada', values.content);
  return [null, 'Proposta preparada para comunicação pelo administrativo'];
});

addPreventiveAction('sendPreventiveProposal', ['AD'], (data, record, values, actor) => {
  requireRule(minute(data.time) <= record.proposal.deadline, 'O prazo original desta proposta venceu.');
  Object.assign(record.proposal, { sent: data.time, channel: values.channel, evidence: values.evidence });
  data.episodes[record.id] = { process: 'P02', active: true, trigger: 'Acesso' };
  logEvent(data, record, actor.id, 'P02-MF-001 / M05-P', 'Proposta de agenda comunicada', record.proposal.content, true);
  return [null, 'Proposta comunicada · ' + record.id];
});

addPreventiveAction('answerPreventiveAccess', ['RC', 'AD'], (data, record, values, actor) => {
  const who = actor.role === 'RC' ? actor.id : values.who;
  const proposal = record.proposal;
  requireRule(people[who]?.role === 'RC' && people[who]?.org === record.org && accessResponses.includes(values.choice),
    'Identifique o representante da organização e a manifestação.');
  requireRule(validStamp(values.date) && values.date >= minute(proposal.sent) && values.date <= minute(data.time)
    && (!proposal.response || values.date >= proposal.response.date),
    'A data deve estar entre o contato anterior ou envio da proposta e o relógio da demonstração.');
  requireRule(actor.role === 'RC' || values.evidence, 'Informe a evidência do contato registrado.');
  requireRule(!proposal.response || proposal.response.choice !== values.choice, 'Essa manifestação já foi registrada.');
  const late = minute(data.time) > proposal.deadline || Boolean(proposal.response)
    || proposal.key !== agreementKey(record) || Boolean(record.os);
  const response = { ...values, who };
  (proposal.responses ??= []).push(response);
  proposal.response = response;
  data.episodes[record.id] = { process: 'P02', active: true, trigger: 'Manifestação registrada' };
  logEvent(data, record, actor.id, late ? 'P02-MF-009 / M06-RC' : values.choice === 'Retirada' ? 'P02-E04-R / M06-R' : 'P02-E04-M / M06-A',
    late ? 'Manifestação para reavaliação' : 'Manifestação de acesso registrada', personName(who) + ' · ' + values.choice + ' · ' + values.content, true);
  return [null, 'Manifestação registrada · ' + record.id];
});

addPreventiveAction('programPreventive', ['CO'], (data, record, _, actor) => {
  const prior = record.publicAgenda;
  const changed = !prior || ['schedule', 'start', 'end', 'assigned'].some(key => record[key] !== prior[key]) || record.state !== 'Programada';
  record.state = 'Programada';
  record.releaseDay = isoDay(record.schedule);
  record.publicAgenda = publicSchedule(record);
  delete record.pending;
  data.episodes[record.id] = { process: 'P02', active: false };
  logEvent(data, record, actor.id, changed ? 'P02-A05 / M05-G' : 'P02-A05', 'Agenda preventiva programada', time(record.schedule), changed);
  return ['preventiva', record.id + ' Programada'];
});

addPreventiveAction('releasePreventive', ['CO'], (data, record, _, actor) => {
  if (record.os) return ['ordens/' + record.os, 'Ocorrência liberada: ' + record.os];
  const id = nextId(data, 'os');
  const order = {
    id, source: record.id, originType: 'Preventiva', org: record.org, place: record.place, assigned: record.assigned,
    state: 'Aberta', priority: 'Normal', created: data.time,
    release: { assigned: record.assigned, scope: record.scope, schedule: record.schedule }
  };
  data.orders[id] = order;
  record.os = id;
  record.state = 'Liberada';
  record.releaseDay = isoDay(data.time);
  record.publicAgenda = publicSchedule(record);
  delete record.pending;
  data.episodes[record.id] = { process: 'P02', active: false };
  data.episodes[id] = { process: 'P03', active: true };
  logEvent(data, record, actor.id, 'P02-A11 / M05-L / P03-E01', 'Ocorrência liberada', id + ' Aberta', true);
  return ['ordens/' + id, 'Ocorrência liberada: ' + id];
});

addPreventiveAction('holdPreventive', ['CO'], (data, record, values, actor) => {
  record.state = 'Pendente';
  record.pending = values;
  data.episodes[record.id] = { process: 'P02', active: false };
  const communicated = Boolean(record.publicAgenda || record.proposal?.sent);
  logEvent(data, record, actor.id, 'P02-A09', 'Ocorrência pendente', values.reason + ' · Retomada: ' + values.resume);
  if (communicated) logEvent(data, record, actor.id, 'P02-MF-005 / M05-N', 'Agenda em reavaliação',
    'A intervenção aguarda nova avaliação de agenda.', true);
  return [null, record.id + ' Pendente'];
});

addPreventiveAction('cancelPreventive', ['CO'], (data, record, values, actor) => {
  record.state = 'Cancelada';
  record.cancellation = values.reason;
  delete record.pending;
  data.episodes[record.id] = { process: 'P02', active: false };
  const communicated = Boolean(record.publicAgenda || record.proposal?.sent);
  logEvent(data, record, actor.id, communicated ? 'P02-A07 / M05-C' : 'P02-A07',
    'Ocorrência cancelada', values.reason, communicated);
  return [null, record.id + ' Cancelada'];
});

addPreventiveAction('forwardPreventiveAdjustment', ['CO'], (data, record, values, actor) => {
  const order = data.orders[record.os];
  requireRule(order && !terminal.includes(order.state), 'A OS vinculada está encerrada.');
  order.preventiveAdjustment = { ...values, date: data.time, pending: true };
  data.episodes[record.id] = { process: 'P02', active: false };
  logEvent(data, order, actor.id, 'P02-A08 / P03', 'Ajuste encaminhado à coordenação da OS', values.reason);
  return ['ordens/' + order.id, 'Ajuste encaminhado · ' + order.id];
});

addPreventiveAction('recordPreventiveFault', ['CO', 'AD'], (data, record, values, actor) => {
  logEvent(data, record, actor.id, 'P02-A01 / M05-F', 'Falha corretiva informada ao cliente',
    values.content + ' · Evidência: ' + values.evidence, true);
  return [null, 'Falha comunicada · ' + record.id];
});

addPreventiveAction('technicalPreventiveNote', ['TE'], (data, record, values, actor) => {
  logEvent(data, record, actor.id, 'P02-A01 / P03-A01', 'Subsídio técnico registrado', values.content + ' · ' + values.evidence);
  return [null, 'Subsídio registrado · ' + record.id];
});

addPreventiveAction('preventiveClock', ['CO', 'AD'], (data, _, values) => {
  requireRule(validStamp(values.now) && values.now > minute(data.time), 'Informe um horário posterior ao relógio atual.');
  const previous = data.time;
  data.time = minute(values.now) + ':00';
  preventiveEpisodes(data, previous);
  advanceDependencies(data, previous);
  advanceComplements(data, previous);
  return [null, 'Relógio atualizado · ' + time(data.time)];
});
