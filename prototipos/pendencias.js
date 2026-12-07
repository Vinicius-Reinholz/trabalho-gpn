'use strict';

function pendingRecord(data, id) {
  for (const records of [data.orders, data.requests, data.occurrences, data.attempts]) {
    if (Object.hasOwn(records, id)) return records[id];
  }
  return undefined;
}

function pendingDestination(record) {
  if (record.kind === 'attempt') return dependencyRoute(record);
  if (record.kind === 'occurrence') return occurrenceRoute(record);
  if (record.source) return waitingConfirmation.includes(record.state) || record.state === 'Aguardando validação técnica'
    ? validationLink(record) : orderLink(record);
  return 'solicitacoes/' + record.id;
}

function pendingCause(data, record) {
  if (record.recovery && !record.recovery.reconciled) return record.recovery.kind;
  if (record.recovery?.reconciled && !record.recovery.resumed && !data.episodes[record.id]?.active && !terminal.includes(record.state)) return 'Aguardando retomada após reconciliação';
  if (pendingCommunications(record.id).some(entry => !entry.review && ['Somente histórico', 'Fora da espera', 'Correlacionada'].includes(entry.nature))) return 'Retorno para avaliação';
  if (record.withdrawal && !terminal.includes(record.state)) return 'Retirada e apuração';
  if (record.state === 'Pendente de confirmação') return record.confirmationPending || 'Manifestação pendente';
  if (record.state === 'Aguardando complemento') return 'Complemento da solicitação';
  if (record.state === 'Retrabalho') return 'Plano de retrabalho';
  return record.dependencyPending?.reason || '';
}

const pendingCommunications = id => Object.values(data.communications).filter(item => item.ref === id);

addComplementAction('registerCommunication', ['AD'], (data, _, values, actor) => {
  const record = pendingRecord(data, values.ref);
  requireRule(record && validStamp(values.date) && values.date >= minute(record.created) && values.date <= minute(data.time),
    'Verifique a referência original e a data do retorno.');
  requireRule(/^[A-Za-z0-9][A-Za-z0-9_.:/-]{0,79}$/.test(values.id), 'Informe um ID de comunicação válido.');
  requireRule(!Object.hasOwn(data.communications, values.id), 'Esse ID de comunicação já consta do histórico.');
  if (record.source && record.request && values.type.startsWith('M16') && values.choice && !terminal.includes(record.state)) {
    const result = recordConfirmation(data, record, { ...values, who: values.from, reason: values.content }, actor);
    return ['pendencias/' + record.id, result[1]];
  }
  const versionMatches = !record.source || !record.report || Number(values.version) === record.report.version;
  const proposalMatches = record.kind !== 'occurrence' || !record.proposal || values.version === record.proposal.evidence;
  const attemptMatches = record.kind !== 'attempt' || values.version === record.id || values.version === record.formalization?.reference;
  const timeLimit = record.request?.deadline || record.complement?.deadline || record.proposal?.deadline;
  const hasOpenCheckpoint = data.episodes[record.id]?.active || (record.kind === 'attempt' && record.state === 'Em atendimento');
  const outOfTime = timeLimit && (minute(values.date) > minute(timeLimit) || minute(data.time) > minute(timeLimit));
  const compatible = versionMatches && proposalMatches && attemptMatches && hasOpenCheckpoint && !outOfTime
    && !record.withdrawal && values.observed === 'Recebida';
  const duplicate = Object.values(data.communications).some(entry =>
    entry.ref === record.id && entry.type === values.type && entry.from === values.from && entry.version === values.version && entry.content === values.content);
  data.communications[values.id] = { ...values, recorded: data.time,
    nature: duplicate ? 'Duplicada no histórico' : compatible ? 'Correlacionada' : 'Somente histórico' };
  if (record.kind === 'attempt') dependencyEvent(data, record, actor.id, values.type, 'Evidência registrada na referência ' + record.id, values.evidence);
  else logEvent(data, record, actor.id, values.type, 'Evidência registrada na referência ' + record.id, values.evidence);
  return ['pendencias/' + record.id, 'Evidência registrada na referência ' + record.id];
}, null, true);

addComplementAction('reviewCommunication', ['CO'], (data, record, values, actor) => {
  const entry = data.communications[values.id];
  requireRule(entry?.ref === record.id && entry.id !== record.response?.id && !entry.review && entry.nature !== 'Duplicada no histórico',
    'Selecione uma comunicação pendente na referência correta.');
  const keep = values.decision === 'Manter histórico';
  requireRule(keep || (entry.nature === 'Correlacionada' && !record.withdrawal && !record.commitment
    && contractValid(data, record) && !terminal.includes(record.state)), 'Não há resposta válida para consumo');
  entry.review = { ...values, date: data.time, by: actor.id };
  entry.nature = keep ? 'Preservada no histórico' : 'Disponível no próximo checkpoint';
  if (record.kind === 'attempt') dependencyEvent(data, record, actor.id, 'RF28', 'Comunicação avaliada', values.reason);
  else logEvent(data, record, actor.id, 'RF28', 'Comunicação avaliada', values.reason);
  return [keep ? null : pendingDestination(record), 'Comunicação avaliada · ' + record.id];
}, null, true);

addComplementAction('simulateCheckpoint', ['CO', 'AD'], (data, _, values) => {
  const record = pendingRecord(data, values.reference);
  requireRule(record && demoFailures.includes(values.mode) && !data.demoFailures[record.id], 'Selecione um cenário e um ponto de falha disponível.');
  if (values.mode === demoFailures[2]) {
    requireRule(record.kind === 'attempt' && !dependencyTerminal.includes(record.state), 'A falha de apuração requer uma tentativa em andamento.');
  } else {
    requireRule(record.source && !terminal.includes(record.state), 'O ponto de falha exige OS sem desfecho confirmado.');
  }
  data.demoFailures[record.id] = values.mode;
  return ['pendencias/' + record.id, 'Simulação preparada · ' + record.id];
}, null, true);

function confirmationIdentityFields(order, version = true) {
  if (role() !== 'AD') return '';
  const contacts = Object.entries(people).filter(([, item]) => item.role === 'RC' && item.org === order.org).map(([id, item]) => [id, item.name]);
  return select('who', 'Representante identificado', contacts) + depText('evidence', 'Evidência do contato')
    + (version ? depText('version', 'Versão da manifestação', order.request?.version) : '');
}

function requestAlternatives(record) {
  const request = record.complement;
  const active = !activeRequest(data, record);
  const submissions = request?.submissions || [];
  const co = role() === 'CO';
  const ad = role() === 'AD';
  const manifestation = ad || role() === 'RC';
  let body = '';
  if (request) {
    body += panel('Complemento da solicitação', `<p>${html(request.content)}</p>` + facts([
      ['Prazo original', time(request.deadline)], ['Referência', request.reference],
      ['Situação', request.accepted ? 'Complemento aceito' : minute(data.time) > request.deadline ? 'Prazo encerrado' : 'Informações em avaliação']
    ]) + (submissions.length ? `<ol class="timeline">${submissions.map(item => `<li><strong>${html(personName(item.who))}</strong>
      <br><small>${html(time(item.date))} · ${html(item.review?.result || (item.late ? 'Fora da espera' : 'Aguardando avaliação'))}</small><p>${html(item.content)}</p></li>`).join('')}</ol>` : ''));
  }
  if (ad && active && !request && record.assessment?.sufficient === 'Não') {
    body += form('Solicitar complemento ao cliente', 'requestComplement', 'Solicitar complemento',
      depText('reference', 'Referência da comunicação') + stampField('deadline', 'Prazo original', nextDemonstrationDeadline(data))
      + long('content', 'Informação necessária') + depText('evidence', 'Evidência do envio'));
  }
  if (manifestation && request && !request.accepted && !record.withdrawal && (active || ad)) {
    body += form('Enviar informações complementares', 'submitComplement', 'Registrar complemento',
      confirmationIdentityFields(record, false) + (ad ? stampField('date', 'Data do contato', data.time) : '')
      + long('content', 'Informações solicitadas'));
  }
  if (co && record.state === 'Aguardando complemento' && submissions.some(item => !item.review && !item.late)) {
    body += form('Avaliar próximo complemento', 'reviewComplement', 'Registrar avaliação do complemento',
      select('result', 'Suficiência da informação', ['Suficiente', 'Insuficiente']) + long('reason', 'Fundamento da avaliação'));
  }
  if (record.disposition || record.withdrawal) body += panel('Disposição da solicitação', facts([
    ['Retirada registrada', record.withdrawal?.reason], ['Motivo da decisão', record.disposition]
  ]) + (record.duplicateOf && canSee(user, data.requests[record.duplicateOf], data)
    ? link('solicitacoes/' + record.duplicateOf, 'Consultar protocolo principal ' + record.duplicateOf) : ''));
  if (active && co && record.withdrawal) body += form('Cancelar solicitação retirada', 'cancelRequest', 'Registrar cancelamento da solicitação',
    long('reason', 'Justificativa da retirada', true, record.withdrawal.reason));
  if (active && co && !record.withdrawal) {
    if (record.assessment?.duplicate === 'Sim' && record.state === 'Recebida') {
      const originals = Object.values(data.requests).filter(item => item.id !== record.id && item.org === record.org
        && item.place === record.place && !['Duplicada', 'Rejeitada', 'Cancelada'].includes(item.state));
      body += form('Vincular solicitação duplicada', 'markDuplicate', 'Registrar duplicidade',
        select('original', 'Protocolo principal', originals.map(item => [item.id, item.id + ' · ' + item.problem]))
        + long('reason', 'Fundamento da duplicidade'));
    }
    if (record.assessment?.eligible === 'Não' || !contractValid(data, record) || (request && minute(data.time) > request.deadline)) {
      body += form('Rejeitar solicitação', 'rejectRequest', 'Registrar rejeição', long('reason', 'Justificativa'));
    }
  }
  if (manifestation && active && !record.withdrawal) {
    body += form('Retirada da solicitação', 'withdrawRequest', 'Registrar retirada',
      confirmationIdentityFields(record, false) + long('reason', 'Motivo da retirada'));
  }
  return body;
}

function orderAlternatives(order) {
  const cancellation = order.cancellation;
  let body = '';
  if (order.withdrawal || cancellation || order.dependencyPending) {
    body += panel('Situação da ordem', facts([
      ['Retirada registrada', order.withdrawal?.reason || (order.withdrawal ? 'Manifestação de retirada' : '')],
      ['Motivo da suspensão', cancellation?.reason || order.dependencyPending?.reason],
      ['Próxima condição', role() === 'RC' ? '' : cancellation?.safetyPlan],
      ['Compromisso impeditivo', role() === 'RC' ? '' : order.commitment],
      ['Estado residual', role() === 'RC' ? '' : cancellation?.residual?.condition]
    ]));
  }
  if (['RC', 'AD'].includes(role()) && !terminal.includes(order.state) && !order.withdrawal && order.originType === 'Corretiva') {
    body += form('Retirada do atendimento', 'withdrawOrder', 'Registrar retirada na OS',
      confirmationIdentityFields(order, false) + long('reason', 'Motivo da retirada'));
  }
  if (role() === 'CO' && !terminal.includes(order.state) && order.withdrawal && !cancellation) {
    body += form('Apurar retirada', 'startCancellation', 'Suspender e apurar retirada',
      long('reason', 'Justificativa da apuração') + long('safetyPlan', 'Medida segura e condição de retomada'));
  }
  if (role() === 'TE' && order.state === 'Suspensa' && cancellation && !cancellation.submitted) {
    body += form('Conferir estado residual', 'checkCancellationResidual', 'Registrar estado residual da OS',
      select('condition', 'Condição', ['Seguro', 'Inseguro ou inconclusivo'])
      + select('execution', 'Situação da execução', ['Interrompida ou não iniciada', 'Em execução'])
      + long('evidence', 'Condições verificadas e evidência'));
  }
  if (role() === 'CO' && order.state === 'Retrabalho' && !order.rework && !order.withdrawal) {
    body += form('Liberar plano revisto', 'prepareRework', 'Liberar etapa de retrabalho',
      select('assigned', 'Responsável técnico', technicians(), order.assigned)
      + long('scope', 'Escopo revisto') + long('reason', 'Fato novo e fundamento'));
  }
  return body;
}

function cancellationValidation(order) {
  const cancellation = order.cancellation;
  let body = panel('Proposta apurada de cancelamento', facts([
    ['Justificativa', cancellation.reason], ['Estado residual', cancellation.residual?.condition],
    ['Evidência', role() !== 'RC' ? cancellation.residual?.evidence : ''],
    ['Parecer residual', cancellation.opinion ? cancellation.opinion.valid ? 'Seguro e apurado' : 'Requer retrabalho' : 'Aguardando avaliação'],
    ['Comunicação', cancellation.notice?.content], ['Resultado', terminal.includes(order.state) ? order.state : '']
  ]));
  if (role() === 'CO' && !cancellation.opinion && order.state === 'Aguardando validação técnica') {
    body += form('Validar estado residual', 'validateCancellation', 'Registrar parecer residual',
      select('result', 'Avaliação residual', ['Seguro e apurado', 'Inseguro ou inconclusivo'])
      + long('reason', 'Fundamento do parecer residual'));
  }
  if (role() === 'AD' && cancellation.opinion?.valid && !cancellation.notice) {
    body += form('Comunicar proposta apurada', 'communicateCancellation', 'Registrar comunicação do cancelamento',
      depText('channel', 'Canal') + depText('evidence', 'Referência do envio') + long('content', 'Mensagem ao representante'));
  }
  if (role() === 'CO' && cancellation.notice && order.recovery?.resumed && !terminal.includes(order.state)) {
    body += form('Efetivar disposição reconciliada', 'finishReconciledCancellation', 'Efetivar cancelamento');
  }
  return body;
}

function managementPending() {
  const records = [...Object.values(data.requests), ...Object.values(data.orders),
    ...Object.values(data.occurrences), ...Object.values(data.attempts)];
  const rows = records.map(record => [record, pendingCause(data, record)]).filter(([, cause]) => cause).map(([record, cause]) => {
    const episode = data.episodes[record.id];
    const owner = people[record.assigned]?.name || people['CO-01'].name;
    return `<tr><td>${link('pendencias/' + record.id, record.id)}</td><td>${badge(record.state)}</td><td>${html(cause)}</td>
      <td>${html(owner)}</td><td>${episode ? html(episode.process + (episode.active ? ' ativo' : ' encerrado')) : '—'}</td></tr>`;
  }).join('');
  const capture = role() === 'AD' ? form('Registrar retorno ou ocorrência operacional', 'registerCommunication', 'Registrar evidência',
    select('ref', 'Referência original', records.map(record => [record.id, record.id + ' · ' + record.state]))
    + depText('id', 'ID único da comunicação') + select('type', 'Tipo de mensagem', ['M03-C', 'M03-RC', 'M06-A', 'M06-RC', 'M08-H', 'M09-H', 'M10-H', 'M12-H', 'M14-H', 'M15-F', 'M16-H', 'M16-RC', 'M17'])
    + depText('from', 'ID da origem ou do manifestante') + stampField('date', 'Data da comunicação', data.time)
    + depText('version', 'Versão, tentativa ou referência da proposta', '', false)
    + select('observed', 'Evento observado', ['Recebida', 'Envio incerto', 'Falha observada'])
    + field('choice', 'Manifestação da confirmação, se aplicável', 'select', outcomes, false)
    + long('content', 'Conteúdo') + depText('evidence', 'Evidência')) : '';
  const simulations = [...Object.values(data.orders).filter(record => !terminal.includes(record.state)),
    ...Object.values(data.attempts).filter(record => !dependencyTerminal.includes(record.state))];
  return heading('Pendências', 'Revise retornos, impedimentos e falhas na referência em que foram registrados.')
    + panel('Casos para avaliação', `<div class="table-wrap"><table><thead><tr>
      <th scope="col">Registro</th><th scope="col">Estado confirmado</th><th scope="col">Causa</th>
      <th scope="col">Responsável</th><th scope="col">Episódio</th></tr></thead><tbody>
      ${rows || '<tr><td class="empty" colspan="5">Nenhum caso para avaliação</td></tr>'}</tbody></table></div>`)
    + preventivePending() + capture
    + `<details class="panel"><summary>Demonstração · simular falha de checkpoint</summary>
      ${form('Preparar falha localizada', 'simulateCheckpoint', 'Preparar simulação',
        select('reference', 'Registro do cenário', simulations.map(record => [record.id, record.id + ' · ' + record.state]))
        + select('mode', 'Ponto de falha', demoFailures),
      'A falha será aplicada quando o checkpoint correspondente for executado na referência selecionada.')}</details>`;
}

function pendingDetail(record) {
  const entries = pendingCommunications(record.id);
  const co = role() === 'CO';
  const recovery = record.recovery;
  const episode = data.episodes[record.id];
  const reviews = entries.filter(entry => !entry.review && entry.id !== record.response?.id
    && ['Somente histórico', 'Fora da espera', 'Correlacionada'].includes(entry.nature));
  return recordHeader(record, 'Acompanhamento da pendência', [
    ['Causa', pendingCause(data, record)], ['Episódio', episode ? episode.process + (episode.active ? ' ativo' : ' encerrado') : ''],
    ['Versão', record.report ? 'v' + record.report.version : ''], ['Prazo', record.request?.deadline ? time(record.request.deadline) : ''],
    ['Condição de retomada', record.cancellation?.safetyPlan || record.pending?.resume],
    ['Compromisso', record.commitment], ['Simulação preparada', data.demoFailures[record.id]]
  ], link(pendingDestination(record), 'Abrir registro original') + link('pendencias', 'Voltar às pendências'))
    + (recovery ? panel('Último estado confirmado', facts([
      ['Estado', recovery.state], ['Falha observada', recovery.evidence], ['Reconciliação', recovery.reconciled?.evidence]
    ])) : '')
    + (role() === 'AD' && recovery && !recovery.reconciled ? form('Reconciliação na mesma referência', 'reconcileFinalization',
      'Registrar reconciliação', depText('reference', 'Referência original', record.id) + long('evidence', 'Evidência e resultado da reconciliação')) : '')
    + (co && waitingConfirmation.includes(record.state) && !episode?.active && record.response
      ? form('Retomar confirmação', 'reserveConfirmation', 'Reservar episódio e avaliar',
        long('reason', 'Fato novo e verificação de vigência, versão e pertinência')) : '')
    + (co && record.state === 'Aguardando validação técnica' && recovery?.reconciled && !episode?.active
      ? form('Retomar validação', 'resumeValidation', 'Retomar validação na mesma OS', long('reason', 'Condição comprovada e fundamento')) : '')
    + (co && record.state === 'Suspensa' && record.cancellation && !record.cancellation.submitted
      ? form('Encaminhar proposta apurada', 'submitCancellation', 'Retomar e encaminhar para validação',
        long('reason', 'Fato novo e evidência de disposição e segurança')) : '')
    + (co && reviews.length ? form('Avaliar evidência', 'reviewCommunication', 'Registrar avaliação do retorno',
      select('id', 'Comunicação', reviews.map(entry => [entry.id, entry.id + ' · ' + entry.type]))
      + select('decision', 'Disponibilidade', ['Manter histórico', 'Disponibilizar ao checkpoint'])
      + long('reason', 'Vigência, pertinência, versão e compromisso')) : '')
    + panel('Comunicações vinculadas', entries.length ? `<ol class="timeline">${entries.map(entry => `<li><strong>${html(entry.id)} · ${html(entry.type)}</strong>
      <br><small>${html(time(entry.date))} · ${html(entry.nature)}</small><p>${html(entry.content || entry.reason || entry.choice)}</p></li>`).join('')}</ol>` : '<p>Nenhum retorno registrado nesta referência.</p>')
    + (record.kind === 'attempt' ? dependencyTrail(record) : timeline(record));
}
