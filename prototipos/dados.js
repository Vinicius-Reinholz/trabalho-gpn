'use strict';

const profiles = {
  CO: 'Coordenador de manutenção', TE: 'Técnico de manutenção',
  AD: 'Apoio administrativo', RC: 'Cliente'
};
const people = {
  'CO-01': { role: 'CO', name: 'Marina Alves' },
  'TE-01': { role: 'TE', name: 'Rafael Lima' },
  'AD-01': { role: 'AD', name: 'Júlia Costa' },
  'RC-01': { role: 'RC', name: 'Camila Rocha', org: 'CL-01' },
  'RC-02': { role: 'RC', name: 'Bruno Matos', org: 'CL-02' }
};
const clients = { 'CL-01': 'Centro Comercial Aurora', 'CL-02': 'Edifício Horizonte Empresarial' };
const places = {
  'EQ-01': { org: 'CL-01', building: 'ED-01', contract: 'CT-01', name: 'Aurora / Sanitário térreo / Torneira T-01' },
  'EQ-02': { org: 'CL-01', building: 'ED-01', contract: 'CT-01', name: 'Aurora / Sala de bombas / Bomba B-02' },
  'EQ-03': { org: 'CL-01', building: 'ED-01', contract: 'CT-01', name: 'Aurora / Área técnica / Quadro Q-03' },
  'EQ-04': { org: 'CL-01', building: 'ED-01', contract: 'CT-01', name: 'Aurora / Corredor / Luminária L-04' },
  'EQ-05': { org: 'CL-02', building: 'ED-02', contract: 'CT-02', name: 'Horizonte / Porta técnica' },
  'ED-03': { org: 'CL-01', building: 'ED-03', contract: 'CT-03', name: 'Aurora / Anexo histórico' }
};
const contracts = {
  'CT-01': { start: '2026-01-01', end: '2026-12-31', coverage: 'Manutenção elétrica e hidráulica rotineira e inspeção preventiva' },
  'CT-02': { start: '2026-01-01', end: '2026-12-31', coverage: 'Manutenção predial rotineira' },
  'CT-03': { start: '2026-01-01', end: '2026-10-31', coverage: 'Contrato histórico' }
};
const initialTime = '2026-11-16T09:00:00';
const validationStates = ['Aguardando validação técnica', 'Aguardando confirmação', 'Pendente de confirmação', 'Concluída', 'Cancelada'];
const waitingConfirmation = ['Aguardando confirmação', 'Pendente de confirmação'];
const priorities = ['Normal', 'Alta', 'Emergencial'];
const terminal = ['Concluída', 'Cancelada'];

function seed() {
  const sol = {
    id: 'SOL-090', org: 'CL-02', place: 'EQ-05', requester: 'RC-02',
    state: 'Resolvida', problem: 'Porta técnica não fechava corretamente',
    created: initialTime, priority: 'Normal', os: 'OS-090'
  };
  const version = 1;
  const os = {
    id: 'OS-090', source: sol.id, originType: 'Corretiva', org: sol.org, place: sol.place,
    assigned: 'TE-01', state: 'Concluída', priority: 'Normal', created: initialTime,
    report: { version, work: 'Ajuste do fecho', tests: 'Teste de abertura e fechamento', evidence: 'Fecho funcionando', materials: 'Sem consumo', result: 'Terminado' },
    opinion: { version, verdict: 'Favorável', reason: 'Funcionamento verificado' },
    request: { version, deadline: '2026-11-23T17:00:00', content: 'Confirme o funcionamento da porta técnica.' },
    response: { version, choice: 'Confirmar resolução', who: 'RC-02', date: '2026-11-16T10:40:00' }
  };
  const data = {
    time: initialTime, sequence: { sol: 1, os: 1, event: 1 },
    requests: { [sol.id]: sol }, orders: { [os.id]: os }, events: [],
    plans: {}, occurrences: {}, needs: {}, attempts: {}, episodes: {}
  };
  const trail = [
    ['RC-02', 'P01-A02', 'Solicitação registrada', '09:00'],
    ['CO-01', 'P01-A09', 'Solicitação aprovada e OS gerada', '09:10'],
    ['TE-01', 'P03-A11', 'Relatório de execução registrado', '10:00'],
    ['CO-01', 'P03-A14', 'Relatório encaminhado à validação', '10:10'],
    ['CO-01', 'P06-A02', 'Parecer técnico favorável', '10:20'],
    ['AD-01', 'M15-P', 'Confirmação solicitada', '10:30'],
    ['RC-02', 'M16-M', 'Resolução confirmada pelo cliente', '10:40'],
    ['SI', 'P06-A07 / M15-F', 'OS Concluída e solicitação Resolvida', '10:50']
  ];
  for (const [author, ref, title, hour] of trail) {
    data.events.push({ id: 'EV-H' + data.events.length, sol: sol.id, os: os.id, org: sol.org,
      author, ref, title, date: '2026-11-13T' + hour + ':00', public: true });
  }
  sol.created = os.created = '2026-11-13T09:00:00';
  os.response.date = '2026-11-13T10:40:00';
  initPreventive(data);
  initDependencies(data);
  initCatalog(data);
  initComplements(data);
  return data;
}

function canSee(user, record, data) {
  if (!user || !record) return false;
  if (user.role === 'RC') return user.org === record.org;
  if (user.role === 'TE') {
    const order = record.source ? record : data.orders[record.os];
    return order?.assigned === user.id;
  }
  return true;
}

function contractValid(data, record) {
  const contract = contracts[places[record.place]?.contract];
  const day = data.time.slice(0, 10);
  return contract && contract.start <= day && day <= contract.end;
}

function nextId(data, type) {
  const records = type === 'sol' ? data.requests : data.orders;
  let id;
  do {
    id = type.toUpperCase() + '-' + String(data.sequence[type]++).padStart(3, '0');
  } while (records[id]);
  return id;
}

function logEvent(data, record, author, ref, title, detail = '', publicEvent = false, version, dependency) {
  const order = record.source ? record : data.orders[record.os];
  const occurrence = record.kind === 'occurrence' ? record : data.occurrences[order?.source];
  data.events.push({
    id: 'EV-' + data.sequence.event++, sol: occurrence || record.kind === 'plan' ? undefined : order?.source || record.id,
    os: order?.id, occurrence: occurrence?.id, plan: occurrence?.plan || (record.kind === 'plan' ? record.id : undefined),
    org: record.org, author, date: data.time, ref, title, detail, public: publicEvent, version, dependency
  });
}

function workGuard(data, order) {
  if (!contractValid(data, order)) return 'O contrato não está vigente.';
  if (!order.release) return 'A etapa precisa ser liberada pela coordenação.';
  if (!order.diagnosis) return 'Registre o diagnóstico e confira os recursos.';
  if (order.diagnosis.access !== 'Liberado' || order.diagnosis.safety !== 'Seguro') return 'Verifique acesso e segurança.';
  if (order.diagnosis.resources !== 'Disponíveis' || order.diagnosis.external !== 'Não') return 'Há recursos ou serviço externo pendentes.';
  if (orderNeeds(data, order).some(need => !data.attempts[need.attempt]?.verified?.sufficient)) return 'Confira os retornos das necessidades registradas.';
  if (order.withdrawal || order.commitment || order.preventiveAdjustment?.pending) return 'Há um impedimento a avaliar na coordenação.';
  return '';
}

function closeGuard(data, order) {
  const response = order.response;
  const version = order.report?.version;
  if (!version || order.opinion?.version !== version || order.opinion?.verdict !== 'Favorável') return 'O parecer da versão vigente precisa ser favorável.';
  if (order.withdrawal || order.commitment || order.preventiveAdjustment?.pending || order.recovery?.blocking
      || !['Aguardando confirmação', 'Pendente de confirmação'].includes(order.state)) return 'Há um impedimento para o encerramento.';
  if (!response || order.request?.version !== version || response.version !== version || people[response.who]?.org !== order.org
      || ((order.state === 'Pendente de confirmação' || response.date > order.request.deadline) && order.resumption?.responseId !== response.id)
      || data.episodes[order.id]?.process !== 'P06' || !data.episodes[order.id]?.active) {
    return 'Confirmação expressa da versão vigente é necessária.';
  }
  if (data.requests[order.source]?.os !== order.id || data.requests[order.source]?.state !== 'Em atendimento') return 'Verifique o vínculo com a solicitação.';
  return '';
}
