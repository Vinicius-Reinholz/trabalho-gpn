'use strict';

const depDateField = (name, label, value = '', required = true) => field(name, label, 'date', null, required, value);
const depText = (name, label, value = '', required = true) => field(name, label, 'text', null, required, value);
const partnerName = id => partners[id]?.name || '';
const partnerOptions = record => Object.entries(partners).filter(([, partner]) => partner.type === record.type)
  .map(([id, partner]) => [id, partner.name + ' · ' + partner.profile]);
const routeOrderLink = record => link('ordens/' + record.os, 'Ver OS ' + record.os);
const qualitative = ['Viável', 'Inviável'];
const depConfirmations = ['Confirmada', 'Recusada', 'Incerta'];
const depSends = ['Envio confirmado', 'Envio incerto'];

function dependencyStage(data, record) {
  if (record.reconciliation || record.publicationIssue) return 'Reconciliação';
  if (record.published) return record.verified ? 'Retorno conferido na OS' : 'Resultado disponibilizado à OS';
  if (record.apuration) return record.apuration.result ? 'Disposição registrada' : 'Apuração em andamento';
  if (record.issue) return 'Impedimento registrado';
  if (record.deliveries.length > record.conferences.length) return 'Conferência técnica';
  if (record.complement && !isMaterial(record) && !record.complement.response) return 'Confirmação do complemento';
  if (latestItem(record.conferences)?.integral || record.check?.integral) return 'Publicação do resultado';
  if (record.confirmation?.result === 'Confirmada') {
    if (isMaterial(record)) return 'Aguardando entrega';
    return record.launch?.sent ? 'Aguardando relatório externo' : record.launch ? 'Comunicar liberação M17' : 'Liberação expressa';
  }
  if (record.formalization) return 'Aguardando confirmação';
  if (record.expense?.approved) return 'Formalização';
  if (record.expense?.response) return 'Avaliar manifestação';
  if (record.expense) return 'Aguardando manifestação';
  if (record.choice) return record.choice.coverage === 'Coberto' ? 'Formalização' : 'Solicitar autorização';
  if (record.consultation) return 'Consulta e propostas';
  return record.check ? 'Consultar parceiros' : 'Conferir necessidade';
}

function displayDependencyDue(record) {
  return record.apuration?.deadline || record.agreed || record.formalization?.deadline || record.expense?.deadline
    || record.consultation?.deadline || attemptNeed(data, record).deadline;
}

function dependenciesList() {
  const internal = role() !== 'TE';
  const records = Object.values(data.attempts).filter(record => dependencyVisible(data, user, record));
  const section = type => {
    const rows = records.filter(record => record.type === type).map(record => {
      const need = attemptNeed(data, record);
      const order = dependencyOrder(data, record);
      const partner = internal ? partnerName(selectedProposal(record)?.partner) : '';
      const due = displayDependencyDue(record);
      const alert = blockingCommitment(record) && (record.published || record.issue || record.apuration)
        ? `<br>${badge('Compromisso ' + record.commitment.toLowerCase())}` : '';
      return `<tr data-record data-state="${html(record.state)}" data-org="${html(record.org)}" data-day="${html(due)}"
        data-commitment="${String(Boolean(blockingCommitment(record)))}"
        data-search="${html([record.id, record.need, order.id, placeName(record), need.scope, partner].join(' '))}">
        <td>${link(dependencyRoute(record), record.id)}<br><small>${html(record.need)} · ${html(need.scope)}</small></td>
        <td>${link('ordens/' + order.id, order.id)}<br><small>${html(placeName(record))}</small></td>
        <td>${badge(record.state)}${alert}<br><small>${html(dependencyStage(data, record))}</small></td>
        <td>${html(date(due))}</td><td>${html(personName(order.assigned))}${partner ? '<br><small>' + html(partner) + '</small>' : ''}</td></tr>`;
    }).join('');
    return `<section class="panel"><form class="filters" id="filters">${filterField('Buscar por ID ou OS', 'search')}
      ${filterField('Estado', 'state', dependencyStates)}
      <label>Prazo até <input name="to" type="date"></label>
      ${internal ? filterField('Cliente', 'org', Object.entries(clients)) : ''}
      ${filterField('Compromisso impeditivo', 'commitment', [['true', 'Sim'], ['false', 'Não']])}
      <button type="reset">Limpar</button></form>
      <div class="table-wrap"><table><thead><tr><th scope="col">Tentativa e necessidade</th><th scope="col">Ordem e local</th>
      <th scope="col">Estado e etapa</th><th scope="col">Prazo</th><th scope="col">Responsável${internal ? ' e parceiro' : ''}</th></tr></thead>
      <tbody>${rows}<tr id="empty-row" ${rows ? 'hidden' : ''}><td class="empty" colspan="5">Nenhuma dependência encontrada</td></tr></tbody></table></div></section>`;
  };
  return heading('Dependências', 'Acompanhe os recursos solicitados nas ordens de serviço.', internal ? link('pendencias', 'Ver pendências') : '')
    + tabs(Object.entries(dependencyTypes).map(([type, title]) => [title, () => section(type)]));
}

function dependencyNeedView(record) {
  const need = attemptNeed(data, record);
  const material = isMaterial(record);
  const check = record.check;
  const open = record.state === 'Aberta';
  return panel('Necessidade autorizada', facts([
    ['Escopo', need.scope], ['Quantidade necessária', material ? need.quantity + ' ' + need.unit : ''],
    ['Disponibilidade original', material ? need.available + ' ' + need.unit : ''], ['Fonte', need.source],
    ['Local da conferência', need.location], ['Data da conferência', need.date ? date(need.date) : ''],
    ['Insuficiência da equipe', need.reason], ['Qualificação exigida', need.qualification], ['Execução exclusivamente externa', need.exclusively],
    ['Autorização operacional', role() !== 'TE' ? need.authorization?.reason : 'Escopo autorizado pela coordenação']
  ])) + (check ? panel('Avaliação da necessidade', facts([
    ['Resultado', check.integral ? 'Disponível integralmente' : check.adequate],
    ['Quantidade disponível conferida', material ? check.available + ' ' + need.unit : ''],
    ['Fonte e local', material ? check.source + ' · ' + check.location : ''],
    ['Evidência', check.evidence || check.reason]
  ])) : '')
    + (material && role() === 'TE' && open ? form('Conferir disponibilidade', 'checkMaterialNeed', 'Registrar conferência da necessidade',
      depText('available', 'Quantidade disponível', need.available) + depText('source', 'Fonte', need.source)
      + depText('location', 'Local', need.location) + depDateField('date', 'Data da conferência', dependencyDay(data))
      + select('adequate', 'Adequação à especificação', ['Adequado', 'Inadequado']) + long('evidence', 'Evidência da conferência')) : '')
    + (!material && role() === 'CO' && open ? form('Avaliar capacidade interna', 'checkServiceNeed', 'Registrar avaliação da necessidade',
      select('adequate', 'Insuficiência para o escopo autorizado', ['Confirmada', 'Não demonstrada'])
      + long('reason', 'Fundamento técnico', true, need.reason)) : '');
}

function dependencyProposalsView(record) {
  const quotes = Object.values(record.proposals);
  const consultation = record.consultation;
  const material = isMaterial(record);
  const proposal = selectedProposal(record);
  const range = attemptNeed(data, record).deadline;
  const day = dependencyDay(data);
  let body = consultation ? panel('Consulta registrada', facts([
    ['Parceiros consultados', consultation.partners.map(partnerName).join(' e ')],
    ['Prazo de resposta', date(consultation.deadline)], ['Prazo de decisão', date(consultation.decisionBy)], ['Consulta e escopo', consultation.content]
  ])) : '';
  if (role() === 'AD' && record.state === 'Aberta') {
    body += form('Consultar parceiros', 'consultDependency', 'Registrar consulta',
      select('partner', 'Primeiro parceiro', partnerOptions(record)) + field('second', 'Segundo parceiro', 'select', partnerOptions(record), false)
      + depDateField('deadline', 'Prazo original de resposta', '2026-11-23' >= day && '2026-11-23' <= range ? '2026-11-23' : range)
      + depDateField('decisionBy', 'Prazo para decisão da coordenação', range)
      + long('content', 'Consulta e escopo', true, attemptNeed(data, record).scope));
  }
  if (quotes.length) {
    body += panel('Respostas dos parceiros', `<div class="table-wrap"><table><thead><tr><th scope="col">Proposta</th><th scope="col">Escopo e condição</th>
      <th scope="col">Valor</th><th scope="col">Validade e prazo</th></tr></thead><tbody>
      ${quotes.map(quote => `<tr><td><strong>${html(quote.reference)} · v${html(quote.version)}</strong><br><small>${html(partnerName(quote.partner))}</small></td>
        <td>${html(quote.scope)}<br><small>${html(quote.viable)} · ${html(quote.technical)} · ${html(quote.evidence)}</small></td>
        <td>${html(dependencyMoney(quote.amount))}</td><td>${html(date(quote.validity))}<br><small>Prazo ${html(date(quote.delivery))}</small></td></tr>`).join('')}
      </tbody></table></div>`);
  }
  if (proposal) body += panel('Seleção da coordenação', facts([
    ['Proposta', proposal.reference + ' · v' + proposal.version], ['Cobertura', record.choice.coverage], ['Fundamento', record.choice.reason]
  ]));
  if (role() === 'AD' && record.state === 'Em cotação' && consultation && !record.choice) {
    body += form('Registrar resposta do parceiro', 'recordDependencyProposal', 'Registrar proposta',
      select('partner', 'Parceiro consultado', consultation.partners.map(id => [id, partnerName(id)]))
      + depText('reference', 'Referência da proposta') + depText('version', 'Versão', '1')
      + depText('amount', 'Valor em reais') + depDateField('date', 'Data da resposta', day)
      + depDateField('validity', 'Validade da proposta', consultation.deadline) + depDateField('delivery', material ? 'Data de entrega proposta' : 'Data de execução proposta', range)
      + select('viable', 'Condição informada', qualitative) + depText('technical', material ? 'Disponibilidade e adequação' : 'Qualificação e disponibilidade')
      + depText('evidence', 'Evidência da proposta') + long('scope', 'Escopo da proposta', true, attemptNeed(data, record).scope),
    'A consulta mantém o prazo original enquanto as respostas são registradas.');
  }
  if (role() === 'CO' && ['Em cotação', 'Aguardando autorização'].includes(record.state) && !record.formalization) {
    body += form('Selecionar proposta', 'selectDependencyProposal', 'Registrar seleção',
      select('proposal', 'Proposta', quotes.map(item => [item.id, item.id + ' · ' + dependencyMoney(item.amount)]), proposal?.id)
      + select('coverage', 'Cobertura contratual', coverageOptions, record.choice?.coverage)
      + long('reason', 'Fundamento da seleção e da cobertura', true, record.choice?.reason));
  }
  return body || panel('Propostas', '<p>A tentativa ainda não possui consulta registrada.</p>');
}

function dependencyExpenseView(record) {
  const proposal = selectedProposal(record);
  if (!proposal) return panel('Autorização de despesa', '<p>Aguarde a seleção da proposta pela coordenação.</p>');
  if (record.choice.coverage === 'Coberto') return panel('Cobertura contratual', facts([
    ['Decisão', 'Coberto pelo contrato'], ['Fundamento', record.choice.reason]
  ]));
  const expense = record.expense;
  const authorizers = Object.entries(expenseAuthorizers).filter(([, entry]) => entry.org === record.org)
    .map(([id, entry]) => [id, entry.name + ' · ' + id]);
  const active = !dependencyTerminal.includes(record.state) && !record.formalization;
  const limit = [proposal.validity, attemptNeed(data, record).deadline].sort()[0];
  let body = panel('Despesa vinculada à proposta', facts([
    ['Proposta', proposal.reference + ' · v' + proposal.version], ['Escopo', proposal.scope], ['Valor', dependencyMoney(proposal.amount)],
    ['Validade', date(proposal.validity)], ['Cobertura', record.choice.coverage],
    ['Autorizador consultado', expenseAuthorizers[expense?.authorizer]?.name],
    ['Pedido de autorização', expense?.reference], ['Prazo original de resposta', expense ? date(expense.deadline) : ''],
    ['Prazo da coordenação', expense ? date(expense.decisionBy) : '']
  ]));
  if (expense?.response) {
    const response = expense.response;
    body += panel('Manifestação registrada', facts([
      ['Resposta', response.response], ['Autorizador', expenseAuthorizers[response.authorizer]?.name],
      ['Proposta declarada', response.reference + ' · v' + response.version], ['Escopo declarado', response.scope],
      ['Valor declarado', dependencyMoney(response.amount)], ['Validade declarada', date(response.validity)],
      ['Data da resposta', date(response.date)], ['Evidência', response.evidence],
      ['Decisão', expense.review ? expense.approved ? 'Autorização extra validada' : 'Despesa não autorizada' : 'Aguardando avaliação da coordenação'],
      ['Fundamento', expense.review?.reason]
    ]));
  }
  if (role() === 'AD' && active && !expense) body += form('Solicitar autorização externa', 'requestExpense', 'Solicitar autorização',
    select('authorizer', 'Autorizador vinculado ao contrato', authorizers) + depText('reference', 'Referência da solicitação')
    + depDateField('deadline', 'Prazo original da manifestação', limit) + depDateField('decisionBy', 'Prazo de avaliação', limit)
    + long('content', 'Comunicação do pedido', true, proposal.scope),
  'O pedido inclui a versão, o escopo, o valor e a validade da proposta selecionada.');
  if (role() === 'AD' && active && expense && !expense.response) body += form('Registrar manifestação externa', 'recordExpenseResponse', 'Registrar manifestação do autorizador',
    select('authorizer', 'Pessoa que respondeu', authorizers) + select('response', 'Manifestação', ['Autorização expressa', 'Recusa expressa', 'Insuficiente'])
    + depText('reference', 'Proposta citada na resposta', proposal.reference) + depText('version', 'Versão citada', proposal.version)
    + depText('amount', 'Valor citado em reais', (proposal.amount / 100).toFixed(2))
    + depDateField('validity', 'Validade indicada', proposal.validity) + depDateField('date', 'Data da manifestação', dependencyDay(data))
    + long('scope', 'Escopo indicado na manifestação', true, proposal.scope) + depText('evidence', 'Evidência da resposta'));
  if (role() === 'CO' && active && expense && !expense.review) body += form('Avaliar manifestação', 'reviewExpense', 'Registrar avaliação da despesa',
    select('checks', 'Identidade, escopo, valor e vigência', ['Verificados', 'Incompatíveis'])
    + long('reason', 'Fundamento da avaliação'));
  return body;
}

function dependencyOrderView(record) {
  const material = isMaterial(record);
  const formal = record.formalization;
  const confirmation = record.confirmation;
  const active = !dependencyTerminal.includes(record.state);
  const day = dependencyDay(data);
  const need = attemptNeed(data, record);
  let body = formal ? panel(material ? 'Pedido formalizado' : 'Contratação condicionada', facts([
    ['Referência', formal.reference], ['Data e canal', date(formal.date) + ' · ' + formal.channel], ['Evidência', formal.evidence],
    ['Resultado do envio', formal.result], ['Prazo de confirmação', date(formal.deadline)], ['Confirmação do parceiro', confirmation?.result],
    ['Data acordada', record.agreed ? date(record.agreed) : ''], ['Evidência da confirmação', confirmation?.evidence],
    ['Condição de início', material ? '' : 'O início exige decisão da coordenação e comunicação M17 confirmada.']
  ])) : '';
  if (role() === 'AD' && (active || formal)) body += form(material ? 'Formalizar pedido' : 'Formalizar contratação', 'formalizeDependency', 'Formalizar',
    !formal ? depText('reference', 'Referência única') + depDateField('date', 'Data do envio', day)
      + depText('channel', 'Canal') + depText('evidence', 'Evidência do envio')
      + depDateField('deadline', 'Prazo da confirmação', need.deadline)
      + select('result', 'Resultado do envio', [...depSends, 'Falha comprovada sem compromisso']) : '',
  material ? '' : 'A contratação fica condicionada à liberação expressa de início.');
  if (role() === 'AD' && active && formal && !confirmation && formal.result === 'Envio confirmado') {
    body += form('Registrar resposta do parceiro', 'confirmDependencyOrder', 'Registrar confirmação ou recusa',
      depText('reference', 'Referência original', formal.reference) + depDateField('date', 'Data da resposta', day)
      + select('result', 'Resposta do parceiro', depConfirmations)
      + depDateField('agreed', 'Data acordada, obrigatória se confirmada', selectedProposal(record)?.delivery, false)
      + depText('evidence', 'Evidência da resposta'));
  }
  return body || panel('Formalização', '<p>A formalização aguarda a seleção da proposta e as autorizações aplicáveis.</p>');
}

function serviceReleaseView(record) {
  if (record.confirmation?.result !== 'Confirmada') return panel('Liberação do serviço', '<p>Aguarde a confirmação da contratação.</p>');
  const check = record.siteCheck;
  const launch = record.launch;
  const active = !dependencyTerminal.includes(record.state);
  const techOrCoord = ['TE', 'CO'].includes(role());
  const canCheck = !record.deliveries.length || record.complement?.response?.result === 'Confirmada';
  let body = panel('Liberação expressa de início', facts([
    ['Data acordada', date(record.agreed)], ['Acesso', check?.access], ['Segurança', check?.safety],
    ['Recursos', check?.resources], ['Materiais', check?.material], ['Evidência das condições', check?.evidence],
    ['Decisão da coordenação', launch ? 'Liberação v' + launch.version : 'Aguardando liberação'],
    ['Registro M17', launch?.sent?.result || 'Aguardando comunicação'], ['Referência M17', launch?.sent?.reference]
  ]));
  if (active && techOrCoord && !record.issue && canCheck) {
    body += form('Conferir condições do serviço', 'checkServiceSite', 'Registrar condições da agenda',
      select('access', 'Acesso', ['Liberado', 'Impedido'], check?.access) + select('safety', 'Segurança', ['Seguro', 'Risco imediato'], check?.safety)
      + select('resources', 'Recursos da etapa', ['Disponíveis', 'Indisponíveis'], check?.resources)
      + select('material', 'Materiais conhecidos', ['Suficiente', 'Material novo necessário'], check?.material)
      + long('evidence', 'Evidência das condições atuais'));
  }
  if (active && role() === 'CO' && !launch) body += form('Autorizar início do fornecedor', 'releaseExternalStart', 'Registrar liberação expressa',
    depDateField('agenda', 'Data acordada', record.agreed) + long('reason', 'Fundamento da liberação'));
  if (active && role() === 'AD' && !launch?.sent) body += form('Comunicar liberação M17', 'sendExternalStart', 'Registrar envio M17',
    depText('reference', 'Referência M17') + depText('version', 'Versão da liberação', launch?.version)
    + depDateField('date', 'Data do envio', dependencyDay(data)) + select('result', 'Resultado do envio', depSends)
    + long('scope', 'Escopo liberado', true, selectedProposal(record)?.scope) + depText('evidence', 'Evidência do envio'));
  return body;
}

function dependencyReceivingView(record) {
  const material = isMaterial(record);
  const need = attemptNeed(data, record);
  const active = !dependencyTerminal.includes(record.state);
  const latest = latestItem(record.conferences);
  const ref = material ? record.formalization?.reference : record.launch?.sent?.reference;
  const nextDocument = record.deliveries.length === (record.complement ? 1 : 0);
  let body = material ? '' : serviceReleaseView(record);
  if (record.deliveries.length) body += record.deliveries.map((delivery, index) => {
    const conference = record.conferences[index];
    return panel(material ? 'Entrega ' + (index + 1) : 'Relatório externo ' + (index + 1), facts([
      ['Documento', delivery.document], ['Data de recepção', date(delivery.date)], ['Conteúdo', delivery.content], ['Evidência', delivery.evidence],
      ['Quantidade recebida', material ? delivery.received + ' ' + need.unit : ''],
      ['Quantidade aceita', material && conference ? conference.accepted + ' ' + need.unit : ''],
      ['Saldo após conferência', material && conference ? conference.balance + ' ' + need.unit : ''],
      ['Escopo executado', conference?.executed], ['Conferência técnica', conference?.adequate],
      ['Pendência ou condição residual', conference?.residual], ['Evidência da conferência', conference?.evidence]
    ]));
  }).join('');
  if (active && role() === 'AD' && nextDocument) body += form(material ? 'Registrar entrega' : 'Registrar relatório externo',
    'receiveDependency', material ? 'Registrar documento de entrega' : 'Registrar relatório recebido',
    depText('reference', material ? 'Referência do pedido' : 'Referência M17', ref)
    + depText('document', 'Referência do documento') + depDateField('date', 'Data da recepção', dependencyDay(data))
    + (material ? depText('received', 'Quantidade recebida') : '')
    + long('content', material ? 'Conteúdo do documento de entrega' : 'Relatório do prestador') + depText('evidence', 'Evidência da recepção'));
  if (active && role() === 'TE' && record.deliveries.length > record.conferences.length) {
    body += form('Conferência técnica do resultado', 'checkDependencyDelivery', 'Registrar conferência',
      (material ? depText('accepted', 'Quantidade aceita') + depText('unit', 'Unidade autorizada', need.unit)
        + select('adequate', 'Condição e adequação', ['Adequado', 'Inadequado'])
        : long('executed', 'Escopo efetivamente executado') + select('adequate', 'Adequação do escopo', ['Integral e adequado', 'Parcial ou inadequado'])
          + select('safety', 'Estado residual', ['Seguro', 'Requer tratamento']))
      + long('residual', 'Pendências ou resultado residual', false) + depText('evidence', 'Evidência da conferência'));
  }
  if (role() === 'AD' && active && (latest && !latest.integral || record.complement)) body += form('Complemento no prazo original',
    'requestDependencyComplement', 'Solicitar complemento',
    long('reason', 'Complemento viável, escopo e acordo') + depText('evidence', 'Evidência do acordo'),
    'O complemento mantém o escopo autorizado e o prazo original.');
  if (role() === 'AD' && active && !material && record.complement && !record.complement.response) body += form('Resposta ao pedido de complemento',
    'confirmDependencyComplement', 'Registrar resposta do complemento',
    depText('reference', 'Referência original da contratação', record.formalization.reference)
    + depDateField('date', 'Data da resposta', dependencyDay(data)) + select('result', 'Confirmação do prestador', depConfirmations)
    + depDateField('agreed', 'Data do complemento, obrigatória se confirmado', '', false)
    + depText('evidence', 'Evidência da resposta'));
  if (role() === 'AD' && active) body += form('Publicar atendimento', 'publishDependencySuccess', 'Publicar Atendida', publicationFields());
  return body || panel('Recebimento', '<p>Aguarde um documento de entrega ou relatório externo.</p>');
}

function publicationFields() {
  return select('registration', 'Resultado do registro', ['Registro confirmado', 'Registro incerto'], 'Registro confirmado')
    + depText('evidence', 'Evidência da publicação') + long('reason', 'Motivo ou observação', false);
}

function dependencyTrail(record) {
  const events = data.events.filter(event => event.dependency === record.id && (role() !== 'TE' || technicalDependencyEvent(event))).reverse();
  return panel('Histórico da tentativa', events.length ? `<ol class="timeline">${events.map(event => `<li><strong>${html(event.title)}</strong><br>
    <small>${html(time(event.date))} · ${html(personName(event.author))} · ${html(event.ref)}</small>${event.detail ? '<p>' + html(event.detail) + '</p>' : ''}</li>`).join('')}</ol>`
    : '<p>Nenhum evento disponível.</p>');
}

function dependencyApurationView(record) {
  const internal = role() !== 'TE';
  const active = !dependencyTerminal.includes(record.state);
  const admin = role() === 'AD';
  const apuration = record.apuration;
  const original = record.launch?.sent?.reference || record.formalization?.reference;
  let body = panel('Disposição da tentativa', facts([
    ['Motivo', record.issue?.reason], ['Compromisso', record.commitment], ['Referência original', internal ? original : ''],
    ['Prazo de apuração', apuration ? date(apuration.deadline) : ''], ['Disposição registrada', internal ? apuration?.result?.evidence : ''],
    ['Resultado efetivado', record.published?.state], ['Referência do resultado', record.published?.reference],
    ['Saldo', isMaterial(record) ? (record.published?.balance ?? dependencyBalance(data, record)) + ' ' + attemptNeed(data, record).unit : ''],
    ['Resultado residual', record.published?.residual || record.residual]
  ]));
  if (role() === 'TE' && active && (record.issue || record.apuration || blockingCommitment(record))) {
    body += form('Condição residual da etapa', 'recordDependencyResidual', 'Registrar condição residual',
      long('condition', 'Resultado parcial, segurança e pendências') + depText('evidence', 'Evidência técnica'));
  }
  if (admin && active) {
    body += form('Ocorrência impeditiva ou retirada', 'recordDependencyIssue', 'Registrar ocorrência',
      select('type', 'Tipo', ['Impedimento', 'Retirada expressa']) + long('reason', 'Motivo') + depText('evidence', 'Evidência identificada'));
    if (blockingCommitment(record) && !apuration) body += form('Apurar compromisso', 'openDependencyApuration', 'Registrar apuração',
      depText('reference', 'Referência original', original) + depDateField('deadline', 'Prazo único para a disposição')
      + long('content', 'Comunicação para esclarecimento ou interrupção segura') + depText('evidence', 'Evidência da comunicação'));
    if (apuration && !apuration.result && !record.reconciliation) body += form('Registrar disposição', 'resolveDependencyApuration', 'Registrar resultado da apuração',
      depText('reference', 'Referência original', apuration.reference) + depDateField('date', 'Data da disposição', dependencyDay(data))
      + select('outcome', 'Resultado', ['Disposição confirmada', 'Prazo encerrado com residual', 'Falha de apuração'])
      + select('commitment', 'Compromisso residual', commitmentOptions) + long('evidence', 'Disposição, condição segura e evidência'));
    if (record.reconciliation) body += form('Reconciliação da apuração', 'reconcileDependencyApuration', 'Reconciliar disposição',
      depText('reference', 'Referência a reconciliar', record.reconciliation.reference)
      + select('commitment', 'Compromisso residual', commitmentOptions) + long('evidence', 'Evidência da disposição confirmada'));
    if (record.publicationIssue) body += form('Reconciliação da publicação', 'reconcileDependencyPublication', 'Reconciliar publicação',
      depText('reference', 'Referência do resultado', record.publicationIssue.reference) + long('evidence', 'Evidência da reconciliação'));
    body += form('Publicar impedimento ou retirada', 'publishDependencyFailure', 'Publicar disposição à OS', publicationFields());
  }
  if (admin) body += form('Retorno fora da espera', 'recordLateDependency', 'Arquivar retorno',
    select('type', 'Tipo de retorno', ['Proposta', 'Autorização', 'Confirmação', 'Entrega ou relatório', 'Disposição'])
    + depText('reference', 'Referência original', original || record.id) + depDateField('date', 'Data do retorno', dependencyDay(data))
    + long('content', 'Conteúdo recebido') + depText('evidence', 'Evidência do retorno'));
  if (role() === 'CO' && record.late.some(item => !item.review)) body += form('Revisar retorno fora da espera', 'reviewLateDependency', 'Registrar revisão',
    select('item', 'Retorno', record.late.filter(item => !item.review).map(item => [item.key, item.reference + ' · ' + item.type + ' · ' + item.date]))
    + select('decision', 'Encaminhamento', ['Somente histórico', 'Encaminhar para conferência P03']) + long('reason', 'Fundamento da decisão'));
  if (role() === 'CO' && !active && record.state !== 'Atendida' && !record.issue?.withdrawal && data.needs[record.need].attempt === record.id) {
    body += form('Revisar necessidade após encerramento', 'retryDependency', 'Autorizar nova tentativa',
      (isMaterial(record) ? depText('quantity', 'Quantidade do saldo', record.published?.balance) : '')
      + depDateField('deadline', 'Prazo da dependência') + long('authorization', 'Fato novo e fundamento da autorização'));
  }
  return body + dependencyTrail(record);
}

function dependencyDetail(record) {
  const material = isMaterial(record);
  const internal = role() !== 'TE';
  const need = attemptNeed(data, record);
  const views = [['Necessidade', () => dependencyNeedView(record)]];
  if (internal) views.push(['Propostas', () => dependencyProposalsView(record)],
    ['Autorização', () => dependencyExpenseView(record)],
    [material ? 'Pedido' : 'Contratação', () => dependencyOrderView(record)]);
  views.push([material ? 'Recebimento' : 'Agenda e resultado', () => dependencyReceivingView(record)],
    ['Apuração e histórico', () => dependencyApurationView(record)]);
  return recordHeader(record, material ? 'Aquisição de material' : 'Contratação de serviço especializado', [
    ['Necessidade', need.id], ['Ordem de serviço', record.os], ['Local', placeName(record)],
    ['Prazo', date(displayDependencyDue(record))], ['Etapa', dependencyStage(data, record)]
  ], routeOrderLink(record) + link('dependencias', 'Voltar às dependências')
    + (internal ? link('pendencias', 'Pendências') : '') + link('historico', 'Consultar histórico geral')) + tabs(views);
}

function orderDependencyPanel(order) {
  const needs = orderNeeds(data, order);
  const attempts = orderAttempts(data, order);
  const tech = role() === 'TE';
  const coordinator = role() === 'CO';
  const usableState = ['Aberta', 'Suspensa', 'Retrabalho'].includes(order.state) && order.diagnosis && order.release;
  const needCards = needs.map(need => {
    const record = data.attempts[need.attempt];
    const result = record?.published;
    const late = record?.late.filter(item => item.review?.decision === 'Encaminhar para conferência P03' && !item.checked).at(-1);
    let content = panel(need.id + ' · ' + need.scope, facts([
      ['Tipo', dependencyTypes[need.type]], ['Prazo', need.deadline ? date(need.deadline) : ''],
      ['Situação', record?.state || 'Aguardando autorização operacional'],
      ['Retorno', result?.reference], ['Quantidade aceita', isMaterial(need) && result ? result.accepted + ' ' + need.unit : ''],
      ['Saldo', isMaterial(need) && result ? result.balance + ' ' + need.unit : ''], ['Escopo executado', result?.executed],
      ['Evidência', result?.evidence], ['Resultado residual', result?.residual], ['Compromisso', result?.commitment],
      ['Conferência na OS', record?.verified?.result], ['Retorno tardio em revisão', late?.content], ['Evidência tardia', late?.evidence]
    ]) + (record ? link(dependencyRoute(record), 'Abrir ' + record.id) : ''));
    if (result && tech && order.state === 'Suspensa' && !record.verified) content += form('Conferir retorno na OS',
      'verifyDependencyReturn', 'Registrar conferência na OS',
      select('result', 'Resultado para a etapa', ['Suficiente', 'Insuficiente'])
      + select('access', 'Acesso atual', ['Liberado', 'Impedido']) + select('safety', 'Segurança atual', ['Seguro', 'Risco imediato'])
      + long('evidence', 'Conferência do retorno e das condições'), '', record);
    if (result && coordinator && order.state === 'Suspensa' && !data.episodes[order.id]?.active) content += form(
      'Reavaliar episódio da OS', 'resumeDependencyEpisode', 'Retomar análise da OS', long('reason', 'Fato novo e fundamento'), '', record);
    return content;
  }).join('');
  const earlier = attempts.filter(record => !needs.some(need => need.attempt === record.id));
  const history = earlier.length ? panel('Tentativas anteriores', `<ul>${earlier.map(record => `<li>
    ${link(dependencyRoute(record), record.id)} · ${html(record.state)}</li>`).join('')}</ul>`) : '';
  const draft = needs.filter(need => isMaterial(need) && !need.attempt).map(need => [need.id, need.id + ' · ' + need.scope]);
  const declare = tech ? form('Necessidade de material', 'declareMaterialNeed', 'Registrar necessidade de material',
    long('scope', 'Especificação') + depText('unit', 'Unidade') + depText('quantity', 'Quantidade necessária')
    + depText('available', 'Quantidade disponível') + depText('source', 'Fonte') + depText('location', 'Local da conferência')
    + depDateField('date', 'Data da verificação', dependencyDay(data))) : '';
  const material = coordinator && draft.length ? form('Autorizar aquisição', 'authorizeMaterialNeed', 'Autorizar e abrir aquisição',
    select('need', 'Necessidade registrada', draft) + depDateField('deadline', 'Prazo da dependência') + long('authorization', 'Fundamento técnico')) : '';
  const service = coordinator && order.diagnosis?.external === 'Sim'
    ? form('Autorizar contratação', 'authorizeServiceNeed', 'Autorizar e abrir contratação',
      long('scope', 'Escopo técnico') + long('reason', 'Insuficiência interna') + depText('qualification', 'Qualificação necessária')
      + select('exclusively', 'Etapa exclusivamente externa', ['Sim', 'Não'])
      + depDateField('deadline', 'Prazo da dependência') + long('authorization', 'Fundamento da autorização')) : '';
  const registration = usableState && (declare || material || service) ? `<details class="panel"><summary>Registrar ou autorizar necessidade</summary>
    ${declare}${material}${service}</details>` : '';
  return needCards + history + registration;
}

function dependencyPendingPanel() {
  const records = Object.values(data.attempts).filter(record => dependencyVisible(data, user, record) &&
    (record.reconciliation || record.publicationIssue || record.issue && !record.published || record.apuration && !record.apuration.result
    || blockingCommitment(record) && record.published || record.late.some(item => !item.review)
    || !record.published && displayDependencyDue(record) < dependencyDay(data)
    || record.published && !record.verified && dependencyOrder(data, record).state === 'Suspensa'));
  return panel('Fila de materiais e serviços', records.length ? `<div class="table-wrap"><table><thead><tr>
    <th scope="col">Tentativa</th><th scope="col">Ordem de serviço</th><th scope="col">Etapa</th><th scope="col">Prazo</th></tr></thead><tbody>
    ${records.map(record => `<tr><td>${link(dependencyRoute(record), record.id)}</td><td>${routeOrderLink(record)}</td>
      <td>${html(dependencyStage(data, record))}</td><td>${html(date(displayDependencyDue(record)))}</td></tr>`).join('')}
    </tbody></table></div>` : '<p>Nenhuma dependência para revisar.</p>');
}
