'use strict';

function requireRule(condition, message) {
  if (!condition) throw new Error(message);
}

const actions = {
  create: {
    roles: ['RC', 'AD'],
    run(data, _, values, actor) {
      const requester = actor.role === 'RC' ? actor.id : values.requester;
      const person = people[requester];
      requireRule(person?.role === 'RC' && places[values.place]?.org === person.org, 'Selecione um local da organização do solicitante.');
      requireRule(actor.role === 'RC' || values.channel, 'Informe o canal e a evidência da solicitação.');
      const record = {
        id: nextId(data, 'sol'), org: person.org, place: values.place, requester,
        problem: values.problem, evidence: values.evidence, channel: values.channel,
        state: 'Recebida', created: data.time
      };
      data.requests[record.id] = record;
      logEvent(data, record, actor.id, 'P01-A02 / M01', 'Solicitação registrada', values.problem, true);
      return [`solicitacoes/${record.id}`, `${record.id} registrada como Recebida`];
    }
  },
  assess: {
    roles: ['CO'], state: 'Recebida', guard: (data, record) => activeRequest(data, record) || (record.withdrawal ? 'Trate a retirada registrada.' : ''),
    run(data, record, values, actor) {
      const priority = values.risk === 'Imediato' ? 'Emergencial' : values.impact === 'Grave' ? 'Alta' : 'Normal';
      requireRule(values.risk !== 'Imediato' || values.orientation, 'Informe a orientação de segurança para o risco imediato.');
      record.assessment = values;
      record.priority = priority;
      logEvent(data, record, actor.id, 'P01-A03 / D01', 'Avaliação registrada', `${priority} · ${values.reason}`);
      if (values.risk === 'Imediato') logEvent(data, record, actor.id, 'M04-S', 'Orientação de segurança', values.orientation, true);
      return [null, `${record.id} · Avaliação registrada`];
    }
  },
  approve: {
    roles: ['CO'], states: ['Recebida', 'Em atendimento'], guard: approvalGuard,
    run(data, record, _, actor) {
      if (record.os) return ['ordens/' + record.os, record.os + ' · Ordem vinculada recuperada'];
      const order = {
        id: nextId(data, 'os'), source: record.id, originType: 'Corretiva', org: record.org,
        place: record.place, assigned: record.assessment.assigned, state: 'Aberta',
        priority: record.priority, created: data.time
      };
      data.orders[order.id] = order;
      data.episodes[order.id] = { process: 'P03', active: true };
      record.os = order.id;
      record.state = 'Em atendimento';
      logEvent(data, record, actor.id, 'P01-A09 / M04-D', 'Solicitação aprovada e OS gerada', `${record.id} · ${order.id} Aberta`, true);
      return [null, `${order.id} Aberta · ${record.id} Em atendimento`];
    }
  },
  release: {
    roles: ['CO'], state: 'Aberta',
    guard: (data, record) => !contractValid(data, record) ? 'Contrato sem vigência para liberação'
      : record.withdrawal || record.commitment ? 'Verifique os impedimentos da ordem.' : '',
    run(data, order, values, actor) {
      requireRule(people[values.assigned]?.role === 'TE', 'Defina um responsável técnico.');
      order.assigned = values.assigned;
      order.release = values;
      logEvent(data, order, actor.id, 'P03-A01', 'Etapa liberada', values.scope);
      return [null, `${order.id} · Etapa liberada`];
    }
  },
  diagnose: {
    roles: ['TE'], states: ['Aberta', 'Retrabalho'],
    guard: (_, order) => !order.release || order.withdrawal || (order.state === 'Retrabalho' && !order.rework)
      ? 'A coordenação precisa liberar a etapa com um plano vigente.' : '',
    run(data, order, values, actor) {
      const unsafe = values.access !== 'Liberado' || values.safety !== 'Seguro';
      requireRule(unsafe ? values.orientation : values.finding, unsafe ? 'Informe a orientação de segurança.' : 'Informe o diagnóstico.');
      order.diagnosis = values;
      logEvent(data, order, actor.id, 'P03-A02', 'Inspeção e recursos registrados', values.finding);
      if (unsafe) {
        order.state = 'Suspensa';
        order.dependencyPending = { reason: values.orientation };
        data.episodes[order.id] = { process: 'P03', active: false };
        logEvent(data, order, actor.id, 'P03-A04 / A15 / M04-S', 'Etapa suspensa', values.orientation, true);
      }
      return [null, `${order.id} · ${unsafe ? 'Suspensa' : 'Diagnóstico registrado'}`];
    }
  },
  start: {
    roles: ['TE'], states: ['Aberta', 'Suspensa', 'Retrabalho'], guard: (data, order) => {
      if (order.state === 'Retrabalho' && !order.rework) return 'A coordenação precisa liberar um plano revisto de retrabalho.';
      if (order.state === 'Suspensa' && !dependencyReady(data, order)) return 'Confira o retorno da dependência na OS.';
      return order.report ? 'O resultado da etapa já está documentado.' : workGuard(data, order);
    },
    run(data, order, _, actor) {
      order.state = 'Em execução';
      logEvent(data, order, actor.id, 'P03-A11', 'Execução iniciada', '', true);
      return [null, `${order.id} · Em execução`];
    }
  },
  report: {
    roles: ['TE'], state: 'Em execução', guard: workGuard,
    run(data, order, values, actor) {
      requireRule(!order.report, 'O resultado já foi registrado para esta etapa.');
      const version = (order.versions?.at(-1)?.report.version || 0) + 1;
      order.report = { ...values, version };
      logEvent(data, order, actor.id, 'P03-A11 / D07', 'Relatório de execução registrado', values.evidence, false, version);
      return [null, `${order.id} · Relatório v${version} registrado`];
    }
  },
  submitReport: {
    roles: ['CO'], states: ['Em execução', 'Suspensa'],
    guard: (_, order) => !order.report || order.commitment || order.withdrawal || order.preventiveAdjustment?.pending
      || (order.state === 'Suspensa' && !order.report.external) ? 'É necessário um relatório íntegro e sem impedimentos.' : '',
    run(data, order, _, actor) {
      order.state = 'Aguardando validação técnica';
      data.episodes[order.id] = { process: 'P06', active: true };
      logEvent(data, order, actor.id, 'P03-A14 / P06-E01', 'Relatório encaminhado à validação', '', true, order.report.version);
      return [`validacao/${order.id}`, `${order.id} · Aguardando validação técnica`];
    }
  },
  opinion: {
    roles: ['CO'], state: 'Aguardando validação técnica',
    guard: (data, order) => !order.report || order.opinion || order.cancellation?.submitted
      || order.recovery?.blocking || order.withdrawal || order.commitment || !data.episodes[order.id]?.active
      ? 'É necessário um relatório vigente sem impedimento e sem parecer.' : '',
    run(data, order, values, actor) {
      const version = order.report.version;
      requireRule(values.verdict !== 'Favorável' || (values.checks === 'Verificados' && order.report.result === 'Terminado'
        && contractValid(data, order)), 'Um resultado favorável exige relatório íntegro, teste e condições vigentes.');
      order.opinion = { ...values, version, date: data.time };
      logEvent(data, order, actor.id, 'P06-A01 / A02', 'Parecer técnico registrado', `${values.verdict} · ${values.reason}`, false, version);
      if (values.verdict !== 'Favorável') {
        markRework(data, order, actor.id, values.reason);
      }
      if (order.originType === 'Preventiva' && values.verdict === 'Favorável') {
        const occurrence = data.occurrences[order.source];
        requireRule(occurrence?.os === order.id && occurrence.state === 'Liberada'
          && order.report.result === 'Terminado' && values.checks === 'Verificados'
          && !order.withdrawal && !order.commitment && !order.preventiveAdjustment?.pending,
        'Verifique o resultado, o vínculo e os impedimentos antes de concluir a preventiva.');
        return finalizeOrder(data, order, 'Concluída');
      }
      return [order.state === 'Retrabalho' ? `ordens/${order.id}` : null, `${order.id} · ${order.state === 'Retrabalho' ? 'Retrabalho' : 'Parecer favorável'}`];
    }
  },
  requestConfirmation: {
    roles: ['AD'], state: 'Aguardando validação técnica',
    guard: (_, order) => order.originType === 'Preventiva' || order.opinion?.verdict !== 'Favorável'
      || order.opinion.version !== order.report?.version || order.withdrawal || order.request?.version === order.report?.version
      ? 'Aguarde parecer favorável para a versão vigente da corretiva.' : '',
    run(data, order, values, actor) {
      const version = order.report.version;
      const deadline = values.deadline || nextDemonstrationDeadline(data);
      requireRule(validStamp(deadline) && deadline > minute(data.time), 'Informe o prazo original de confirmação.');
      order.request = { ...values, version, deadline: minute(deadline) + ':00', sent: data.time };
      order.state = 'Aguardando confirmação';
      logEvent(data, order, actor.id, 'P06-A04 / M15-P', 'Confirmação solicitada', values.content, true, version);
      return [null, `${order.id} · Aguardando confirmação`];
    }
  },
  respond: {
    roles: ['RC', 'AD'], states: waitingConfirmation,
    guard: (_, order) => !order.request || order.response || order.withdrawal ? 'A manifestação já foi registrada ou o pedido está indisponível.' : '',
    run: (...args) => recordConfirmation(...args)
  },
  review: {
    roles: ['CO'], states: waitingConfirmation,
    guard: (data, order) => !order.response || !data.episodes[order.id]?.active || order.recovery?.blocking
      ? 'Aguarde uma manifestação e o episódio vigente da validação.' : '',
    run(data, order, values, actor) {
      const version = order.report.version;
      logEvent(data, order, actor.id, 'P06-X-AV04 / D04', 'Manifestação avaliada', values.reason, false, version);
      if (order.withdrawal) {
        order.state = 'Suspensa';
        data.episodes[order.id] = { process: 'P06', active: false };
        logEvent(data, order, actor.id, 'P06-A10', 'Encaminhada para apuração de retirada', '', true, version);
        return [`ordens/${order.id}`, `${order.id} · Suspensa para apuração`];
      }
      const blocker = closeGuard(data, order);
      if (order.commitment || order.preventiveAdjustment?.pending || !contractValid(data, order)) {
        order.state = 'Suspensa';
        order.dependencyPending = { reason: 'Impedimento confirmado na validação' };
        data.episodes[order.id] = { process: 'P06', active: false };
        logEvent(data, order, actor.id, 'P06-A10', 'Validação suspensa para apuração', order.dependencyPending.reason, true);
        return [orderLink(order), order.id + ' · Suspensa'];
      }
      if (order.opinion?.version !== version || order.opinion?.verdict !== 'Favorável' || order.invalidatedVersion === version) {
        markRework(data, order, actor.id, 'Parecer da versão vigente inválido.');
        return [orderLink(order), order.id + ' · Retrabalho'];
      }
      if (blocker || values.checks !== 'Verificados' || order.response.choice === 'Resposta ambígua') {
        markConfirmationPending(data, order, actor.id, values.reason);
        return [null, order.id + ' · Pendente de confirmação'];
      }
      if (order.response.choice === 'Discordar') {
        markRework(data, order, actor.id, values.reason);
        return [`ordens/${order.id}`, `${order.id} · Retrabalho`];
      }
      requireRule(order.response.choice === 'Confirmar resolução', 'Confirmação expressa da versão vigente é necessária.');
      return finalizeOrder(data, order, 'Concluída');
    }
  }
};

function approvalGuard(data, record) {
  if (record.os) return data.orders[record.os]?.source === record.id ? '' : 'Verifique o vínculo da ordem de serviço.';
  if (record.state !== 'Recebida') return 'A avaliação deve ocorrer antes da aprovação.';
  if (!contractValid(data, record)) return 'O contrato não está vigente.';
  const value = record.assessment;
  if (record.withdrawal) return 'A retirada registrada precisa ser avaliada.';
  if (!value) return 'Registre a avaliação primeiro.';
  if (value.eligible !== 'Sim' || value.sufficient !== 'Sim' || value.duplicate !== 'Não') {
    return 'A avaliação indica impedimento, complemento ou duplicidade.';
  }
  if (people[value.assigned]?.role !== 'TE') return 'Defina um responsável técnico.';
  return '';
}

function actionBlock(data, name, record, actor) {
  const action = actions[name];
  if (!action?.roles.includes(actor.role)) return 'Ação indisponível para este perfil.';
  if (action.preventive) return preventiveActionBlock(data, name, record, actor);
  if (action.dependency) return dependencyActionBlock(data, action, record, actor);
  if (action.catalog) return catalogBlock(data, name, record, actor);
  if (action.complement) return complementBlock(data, action, record, actor);
  if (name === 'create') return '';
  if (!canSee(actor, record, data)) return 'Acesso não permitido a este registro';
  if (action.states ? !action.states.includes(record.state) : record.state !== action.state) return 'A ação está indisponível no estado atual.';
  return action.guard?.(data, record) || '';
}
