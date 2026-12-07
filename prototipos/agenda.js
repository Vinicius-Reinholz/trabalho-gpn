'use strict';

const technicians = () => Object.entries(people).filter(([, person]) => person.role === 'TE').map(([id, person]) => [id, person.name]);
const equipment = () => Object.entries(places).filter(([id]) => id.startsWith('EQ-')).map(([id, place]) => [id, place.name]);
const planOccurrences = plan => Object.values(data.occurrences).filter(record => record.plan === plan.id);
const stampField = (name, label, value) => field(name, label, 'datetime-local', null, true, value ? minute(value) : '');
const numberField = (name, label, value) => field(name, label, 'number', null, true, value);
const preventiveOrders = record => record.os && canSee(user, data.orders[record.os], data)
  ? link('ordens/' + record.os, 'Ver OS ' + record.os) : '';

function displayedAgenda(record) {
  if (role() !== 'RC') return record;
  if (record.proposal?.sent && !record.proposal.response && !terminal.includes(record.state)) return record.proposal;
  return record.publicAgenda || (record.proposal?.sent ? record.proposal : {});
}

function preventiveTable(records, plans = false) {
  const internal = role() !== 'RC';
  const headers = plans ? ['Plano e equipamento', 'Escopo', 'Periodicidade', 'Estado', 'Ações']
    : ['Ocorrência e equipamento', 'Ciclo e escopo', 'Data original e agenda', 'Estado e acesso', 'Responsável e OS'];
  const rows = records.map(record => {
    const agenda = displayedAgenda(record);
    const place = places[record.place];
    const attributes = `data-record data-state="${html(record.state)}" data-org="${html(record.org)}" data-building="${html(place.building)}"
      data-place="${html(record.place)}" data-day="${html(isoDay(agenda.schedule || ''))}"
      data-search="${html([record.id, record.scope, place.name, record.cycle, record.os, internal ? record.plan : ''].join(' '))}"`;
    const first = `<td>${link(occurrenceRoute(record), record.id)}<br><small>${html(place.name)}</small></td>`;
    if (plans) return `<tr ${attributes}>${first}<td>${html(record.scope)}</td><td>${html(record.frequency + ' ' + record.unit.toLowerCase())}</td>
      <td>${badge(record.state)}</td><td>${link(occurrenceRoute(record) + '/historico', 'Histórico')}</td></tr>`;
    const access = internal ? accessStatus(record) : record.proposal?.sent ? record.proposal.response?.choice || 'Manifestação solicitada' : '';
    return `<tr ${attributes}>${first}<td><strong>${html(record.cycle)}</strong><br><small>${html(record.scope)}</small></td>
      <td><small>Original ${html(date(record.original))}</small><br>${html(agenda.schedule ? time(agenda.schedule) : 'Sem data definida')}</td>
      <td>${badge(record.state)}${access ? `<br><small>${html(access)}</small>` : ''}</td><td>${html(personName(agenda.assigned))}
      ${record.os ? '<br>' + preventiveOrders(record) : ''}<br>${link(occurrenceRoute(record) + '/historico', 'Histórico')}</td></tr>`;
  }).join('');
  return `<div class="table-wrap"><table><thead><tr>${headers.map(label => `<th scope="col">${label}</th>`).join('')}</tr></thead>
    <tbody>${rows}<tr id="empty-row" ${records.length ? 'hidden' : ''}><td colspan="5" class="empty">
    ${plans ? 'Nenhum plano para os filtros' : 'Nenhuma intervenção programada neste período'}</td></tr></tbody></table></div>`;
}

function preventiveList() {
  const internal = role() !== 'RC';
  const locations = [...new Map(Object.values(places).map(place => [place.building, place.name.split(' / ')[0]
    + (place.building === 'ED-03' ? ' / Anexo histórico' : '')]))];
  const all = records => Object.values(records).filter(record => preventiveVisible(data, user, record));
  const occurrences = all(data.occurrences).sort((a, b) => (displayedAgenda(a).schedule || a.original).localeCompare(displayedAgenda(b).schedule || b.original));
  const section = (records, plans = false) => `<section class="panel"><form class="filters" id="filters">
    ${filterField('Buscar por ID, local ou escopo', 'search')}
    ${internal ? filterField('Cliente', 'org', Object.entries(clients)) + filterField('Edificação', 'building', locations)
      + filterField('Equipamento', 'place', equipment()) : ''}
    ${plans ? '' : '<label>De <input type="date" name="from"></label><label>Até <input type="date" name="to"></label>'}
    ${filterField('Estado', 'state', plans ? ['Ativo', 'Desativado'] : occurrenceStates)}<button type="reset">Limpar</button></form>
    ${preventiveTable(records, plans)}</section>`;
  const notices = internal ? [] : data.events.filter(event => event.org === user.org && event.public && event.ref.includes('M05-F')).reverse();
  const faultNotices = notices.length ? panel('Falhas comunicadas', `<ol class="timeline">
    ${notices.map(event => `<li><strong>${html(placeName(data.occurrences[event.occurrence] || {}))}</strong>
      <br><small>${html(time(event.date))}</small><p>${html(event.detail)}</p></li>`).join('')}</ol>
    ${link('solicitacoes/nova', 'Registrar solicitação corretiva')}`) : '';
  return heading(menuTitle('preventiva'), internal ? 'Planos por equipamento e intervenções por data.' : 'Intervenções comunicadas para sua organização.',
    role() === 'CO' ? link('preventiva/novo', 'Novo plano', 'primary') : '')
    + (internal ? tabs([['Calendário', () => section(occurrences)], ['Planos', () => section(all(data.plans), true)]]) : faultNotices + section(occurrences));
}

function planEditor(plan = {}) {
  return form(plan.id ? 'Revisar plano' : 'Novo plano preventivo', 'savePreventivePlan', 'Salvar plano',
    select('place', 'Equipamento', equipment(), plan.place)
    + numberField('frequency', 'Frequência', plan.frequency)
    + select('unit', 'Unidade da frequência', ['Dias', 'Meses'], plan.unit)
    + field('reference', 'Data de referência', 'date', null, true, plan.reference)
    + numberField('tolerance', 'Tolerância (dias)', plan.tolerance)
    + numberField('duration', 'Duração (minutos)', plan.duration)
    + stampField('start', 'Início da janela do primeiro ciclo', plan.start)
    + stampField('end', 'Fim da janela do primeiro ciclo', plan.end)
    + long('scope', 'Escopo da intervenção', true, plan.scope)
    + long('reason', 'Fundamento técnico', true, plan.reason));
}

function planSummary(plan) {
  return panel('Periodicidade', facts([
    ['Frequência', plan.frequency + ' ' + plan.unit.toLowerCase()], ['Referência', date(plan.reference)],
    ['Primeiro ciclo calculado', date(cycleDate(plan, 1))], ['Tolerância', plan.tolerance + ' dias'],
    ['Duração', plan.duration + ' min'], ['Janela inicial', time(plan.start) + ' a ' + time(plan.end)],
    ['Escopo', plan.scope], ['Fundamento técnico', plan.reason], ['Motivo da desativação', plan.disposition]
  ]));
}

function planDetail(plan) {
  const coordinator = role() === 'CO';
  return recordHeader(plan, 'Plano preventivo', [['Equipamento', placeName(plan)], ['Contrato', places[plan.place].contract]],
    link('preventiva', 'Voltar à preventiva')) + tabs([
    ['Plano', () => planSummary(plan) + (coordinator ? planEditor(plan)
      + (plan.state === 'Ativo' ? form('Desativar plano', 'disablePreventivePlan', 'Desativar plano', long('reason', 'Justificativa')) : '') : '')],
    ['Ocorrência e agenda', () => {
      const occurrences = planOccurrences(plan).sort((a, b) => b.original.localeCompare(a.original));
      return panel('Ciclos do plano', preventiveTable(occurrences)) + (coordinator && plan.state === 'Ativo'
        ? form('Ciclo seguinte', 'nextPreventiveCycle', 'Calcular próximo ciclo') : '');
    }],
    ['Comunicação', () => timeline(plan, true)],
    ['Histórico', () => timeline(plan)]
  ]);
}

function preventiveAgendaControls(record) {
  if (terminal.includes(record.state)) return '';
  if (record.os) return notice('OS já vinculada — encaminhe ajuste')
    + form('Ajuste da intervenção liberada', 'forwardPreventiveAdjustment', 'Encaminhar ajuste à OS',
      select('change', 'Tipo de ajuste', ['Reprogramação', 'Cancelamento', 'Impedimento']) + long('reason', 'Motivo do ajuste'))
    + form('Liberação registrada', 'releasePreventive', 'Recuperar OS vinculada');
  const assigned = record.assigned || '';
  return form('Avaliar agenda', 'savePreventiveAgenda', 'Registrar condições de agenda',
    stampField('start', 'Início da janela', record.start) + stampField('end', 'Fim da janela', record.end)
    + stampField('schedule', 'Horário de execução', record.schedule || record.start)
    + select('assigned', 'Responsável técnico', technicians(), assigned)
    + select('coverage', 'Cobertura contratual', ['Confirmada', 'Impedida'], record.coverage)
    + select('access', 'Condição de acesso', accessModes, record.access)
    + long('reason', 'Motivo, obrigatório se alterar o horário ou a janela', false),
    'Qualquer mudança na agenda preserva o ciclo e a data original.')
    + (record.access === accessModes[1] && record.proposal?.key !== agreementKey(record)
      ? form('Propor acesso ao cliente', 'proposePreventiveAccess', 'Preparar proposta',
        stampField('deadline', 'Prazo da manifestação') + long('content', 'Mensagem da proposta')) : '')
    + `<div class="preventive-decisions">
      ${form('Programação futura', 'programPreventive', 'Programar')}
      ${form('Liberação da intervenção', 'releasePreventive', 'Liberar OS')}
    </div>`
    + `<details class="panel"><summary>Registrar impedimento ou cancelamento</summary>
      ${form('Impedimento temporário', 'holdPreventive', 'Registrar impedimento',
        long('reason', 'Causa da pendência') + long('resume', 'Condição para retomar'))}
      ${form('Impedimento definitivo ou retirada', 'cancelPreventive', 'Cancelar ocorrência', long('reason', 'Justificativa do cancelamento'))}
    </details>`;
}

function preventiveCommunication(record) {
  const client = role() === 'RC';
  const coordinator = role() === 'CO';
  const administrator = role() === 'AD';
  const proposal = record.proposal;
  let content = '';
  if (proposal && (proposal.sent || !client)) {
    const response = proposal.response;
    content += panel('Proposta de agenda e acesso', facts([
      ['Horário proposto', time(proposal.schedule)], ['Prazo original', time(proposal.deadline)],
      ['Mensagem', proposal.content], ['Comunicada em', proposal.sent ? time(proposal.sent) : 'Aguardando registro do administrativo'],
      ['Canal', proposal.channel], ['Evidência de envio', client ? '' : proposal.evidence],
      ['Resposta', response?.choice], ['Recebida em', response ? time(response.date) : ''],
      ['Representante', response ? personName(response.who) : ''], ['Conteúdo da manifestação', response?.content],
      ['Evidência da manifestação', client ? '' : response?.evidence]
    ]) + (proposal.sent && !response && minute(data.time) > proposal.deadline
      ? notice('O prazo original terminou. Uma manifestação tardia segue para reavaliação da coordenação.') : ''));
  }
  if (!terminal.includes(record.state)) {
    if (administrator && proposal && !proposal.sent) content += form('Comunicar proposta ao cliente',
      'sendPreventiveProposal', 'Registrar envio da proposta', field('channel', 'Canal') + field('evidence', 'Referência ou evidência do envio'));
    if ((client || administrator) && proposal?.sent && !actionBlock(data, 'answerPreventiveAccess', record, user)) {
      const representatives = Object.entries(people).filter(([, person]) => person.role === 'RC' && person.org === record.org);
      content += form('Manifestação sobre o acesso', 'answerPreventiveAccess', 'Registrar manifestação',
        (administrator ? select('who', 'Representante que respondeu', representatives.map(([id, person]) => [id, person.name])) : '')
        + select('choice', 'Resposta', accessResponses.filter(choice => choice !== proposal.response?.choice))
        + stampField('date', 'Data e hora da manifestação', data.time) + long('content', 'Conteúdo da manifestação')
        + field('evidence', 'Evidência do contato', 'text', null, administrator),
        'A manifestação fica associada à proposta e ao prazo original.');
    }
    if (administrator || coordinator) content += form('Falha corretiva identificada', 'recordPreventiveFault', 'Comunicar falha ao cliente',
      long('content', 'Descrição da falha') + field('evidence', 'Evidência da inspeção'));
  }
  const fault = client && data.events.some(event => event.occurrence === record.id && event.ref.includes('M05-F') && event.public);
  return content + timeline(record, true) + (fault ? link('solicitacoes/nova', 'Registrar solicitação corretiva', 'primary') : '');
}

function occurrenceDetail(record) {
  const plan = data.plans[record.plan];
  const internal = role() !== 'RC';
  const planning = ['CO', 'AD'].includes(role());
  const coordinator = role() === 'CO';
  const agenda = displayedAgenda(record);
  const details = [
    ['Equipamento', placeName(record)], ['Ciclo', record.cycle], ['Data original', date(record.original)],
    [internal || !['Pendente', 'Cancelada'].includes(record.state) ? 'Agenda atual' : 'Última agenda comunicada',
      agenda.schedule ? time(agenda.schedule) : 'Sem data definida'],
    ['Data de liberação', agenda.releaseDay ? date(agenda.releaseDay) : ''],
    ['Responsável', agenda.assigned ? personName(agenda.assigned) : ''],
    ['Contrato', internal ? places[record.place].contract : '']
  ];
  const headerLinks = (planning ? link(occurrenceRoute(plan), 'Ver plano ' + plan.id) : '') + preventiveOrders(record)
    + (role() === 'TE' ? link('ordens', 'Voltar às ordens') : link('preventiva', 'Voltar à preventiva'));
  const agendaView = () => panel('Intervenção', facts([
    ['Escopo', record.scope], ['Janela', agenda.start ? time(agenda.start) + ' a ' + time(agenda.end) : ''],
    ['Acesso', internal ? accessStatus(record) : record.proposal?.sent ? record.proposal.response?.choice || 'Manifestação solicitada' : ''],
    ['Cobertura', planning ? record.coverage : ''],
    ['Pendência', planning && (record.state === 'Pendente' || earlierOpen(data, record))
      ? earlierOpen(data, record) ? 'Ciclo anterior equivalente aberto' : record.pending?.reason : ''],
    ['Condição de retomada', planning ? record.pending?.resume : ''],
    ['Justificativa', planning ? record.cancellation : '']
  ])) + (coordinator ? preventiveAgendaControls(record) : '')
    + (role() === 'TE' && !terminal.includes(record.state) ? form('Subsídio técnico', 'technicalPreventiveNote', 'Registrar subsídio',
      long('content', 'Condição técnica observada') + field('evidence', 'Evidência da inspeção')) : '');
  const views = planning ? [['Plano', () => planSummary(plan)], ['Ocorrência e agenda', agendaView]] : [['Ocorrência e agenda', agendaView]];
  views.push(['Comunicação', () => preventiveCommunication(record)], ['Histórico', () => timeline(record)]);
  return recordHeader(record, 'Ocorrência preventiva', details, headerLinks) + tabs(views);
}

function preventivePending() {
  const candidates = Object.values(data.occurrences).filter(record => !terminal.includes(record.state)
    && (data.episodes[record.id]?.trigger === 'Manifestação registrada' || (!record.os
      && (record.state === 'Pendente' || (record.state === 'Programada' && record.releaseDay && isoDay(data.time) >= record.releaseDay)
      || (record.proposal?.sent && !record.proposal.response)))));
  const rows = candidates.map(record => {
    const episode = data.episodes[record.id]?.trigger;
    const reason = episode === 'Prazo de acesso vencido' ? episode
      : record.state === 'Programada' && record.releaseDay && isoDay(data.time) >= record.releaseDay ? 'Data de liberação atingida'
      : record.proposal?.response ? 'Manifestação a reavaliar' : record.proposal?.sent ? 'Aguardando manifestação'
      : record.pending?.reason || 'Agenda a avaliar';
    return `<tr><td>${link(occurrenceRoute(record), record.id)}</td><td>${html(placeName(record))}</td>
      <td>${badge(record.state)}</td><td>${html(reason)}</td><td>${html(date(record.releaseDay))}</td></tr>`;
  }).join('');
  return panel('Fila da preventiva', `<div class="table-wrap"><table><thead><tr><th scope="col">Ocorrência</th><th scope="col">Equipamento</th>
      <th scope="col">Estado</th><th scope="col">Próxima avaliação</th><th scope="col">Liberação</th></tr></thead><tbody>
      ${rows || '<tr><td colspan="5" class="empty">Nenhuma ocorrência para reavaliar</td></tr>'}</tbody></table></div>`) + dependencyPendingPanel()
    + (['CO', 'AD'].includes(role()) ? form('Relógio da demonstração', 'preventiveClock', 'Avançar relógio',
      stampField('now', 'Nova data e hora', minute(data.time) < releaseTestTime ? releaseTestTime : data.time),
      'Horário atual: ' + time(data.time) + '. O avanço disponibiliza a revisão, e a coordenação decide a liberação.')
      : panel('Relógio da demonstração', facts([['Horário atual', time(data.time)]])));
}
