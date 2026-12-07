'use strict';

const catalogGroups = [
  ['Clientes e contratos', ['CL', 'CT']],
  ['Edificações, ambientes e equipamentos', ['ED', 'AM', 'EQ']],
  ['Participantes', ['CO', 'TE', 'AD', 'RC', 'CC']],
  ['Parceiros', ['FM', 'PE']]
];
const catalogTypes = {
  CL: 'Cliente', CT: 'Contrato', ED: 'Edificação', AM: 'Ambiente', EQ: 'Equipamento',
  CO: 'Coordenação', TE: 'Técnico', AD: 'Administrativo', RC: 'Representante do cliente',
  CC: 'Autorizador designado', FM: 'Fornecedor de material', PE: 'Prestador especializado'
};
const catalogPrefix = id => id.split('-')[0];
const catalogDefaults = Object.fromEntries([
  ...Object.entries(clients).map(([id, name]) => [id, { name }]),
  ...Object.entries(contracts).map(([id, item]) => [id, { ...item, name: id, org: id === 'CT-02' ? 'CL-02' : 'CL-01' }]),
  ...Object.entries(people).map(([id, item]) => [id, { ...item, organization: item.org ? clients[item.org] : 'Integra' }]),
  ...Object.entries(expenseAuthorizers).map(([id, item]) => [id, { ...item, organization: clients[item.org], designation: 'Procurador operacional fictício do contrato' }]),
  ...Object.entries(partners).map(([id, item]) => [id, { ...item, contact: 'Contato demonstrativo · ' + id }]),
  ['ED-01', { name: 'Aurora', org: 'CL-01', contract: 'CT-01' }],
  ['ED-02', { name: 'Horizonte', org: 'CL-02', contract: 'CT-02' }],
  ['ED-03', { name: 'Aurora / Anexo histórico', org: 'CL-01', contract: 'CT-03' }],
  ...['Sanitário térreo', 'Sala de bombas', 'Área técnica', 'Corredor'].map((name, index) => [
    'AM-0' + (index + 1), { name, parent: 'ED-01' }
  ]),
  ...Object.entries(places).filter(([id]) => id.startsWith('EQ')).map(([id, place], index) => [
    id, { name: place.name.split(' / ').at(-1), parent: index === 4 ? 'ED-02' : 'AM-0' + (index + 1), specification: place.name.split(' / ').at(-1) }
  ])
]);

function initCatalog(data) {
  data.catalog ??= structuredClone(catalogDefaults);
}

function catalogLineage(catalog, id) {
  const item = catalog[id];
  if (!item) return [];
  return item.parent ? [...catalogLineage(catalog, item.parent), id] : [id];
}

function syncCatalog(data) {
  for (const target of [clients, contracts, people, places, expenseAuthorizers, partners]) {
    for (const id of Object.keys(target)) delete target[id];
  }
  for (const [id, item] of Object.entries(data.catalog)) {
    const type = catalogPrefix(id);
    if (type === 'CL') clients[id] = item.name;
    else if (type === 'CT') contracts[id] = item;
    else if (type === 'CC') expenseAuthorizers[id] = item;
    else if (type === 'FM' || type === 'PE') partners[id] = { ...item, type: type === 'FM' ? 'material' : 'service' };
    else if (Object.hasOwn(profiles, type)) people[id] = { ...item, role: type };
    else {
      const lineage = catalogLineage(data.catalog, id);
      const building = lineage[0];
      const { org, contract } = data.catalog[building];
      places[id] = { building, org, contract, name: lineage.map(key => data.catalog[key].name).join(' / ') };
    }
  }
}

function catalogVisible(data, actor, id) {
  if (!actor || !Object.hasOwn(data.catalog, id)) return false;
  if (['AD', 'CO'].includes(actor.role)) return true;
  return actor.role === 'TE' && Object.values(data.orders).some(order => order.assigned === actor.id && (
    catalogLineage(data.catalog, order.place).includes(id) || places[order.place]?.contract === id
  ));
}

function catalogBlock(_, action, __, actor) {
  return action === 'saveCatalog' && actor.role === 'AD' ? '' : 'Ação indisponível para este perfil.';
}

actions.saveCatalog = {
  roles: ['AD'], catalog: true,
  run(data, _, values, actor) {
    const { type, key, name, org, contract, parent, organization, designation, start, end, coverage, contact, profile, specification } = values;
    requireRule(Object.hasOwn(catalogTypes, type), 'Selecione um tipo de cadastro.');
    requireRule(!key || (Object.hasOwn(data.catalog, key) && catalogPrefix(key) === type), 'Vínculo inválido');
    const previous = data.catalog[key];
    const exists = (id, prefix) => Boolean(id && Object.hasOwn(data.catalog, id) && catalogPrefix(id) === prefix);
    const item = { name };
    if (type === 'CT') {
      requireRule(exists(org, 'CL'), 'Vínculo inválido');
      requireRule(validDepDay(start) && validDepDay(end), 'Informe datas válidas.');
      requireRule(start <= end, 'Data final anterior à inicial');
      requireRule(!previous || previous.org === org || !Object.values(data.catalog).some(entry => entry.contract === key), 'Vínculo inválido: contrato já associado à edificação.');
      Object.assign(item, { org, start, end, coverage });
    } else if (type === 'ED') {
      requireRule(exists(org, 'CL') && exists(contract, 'CT') && data.catalog[contract].org === org, 'Vínculo inválido');
      requireRule(!previous || previous.org === org, 'Vínculo inválido: preserve o cliente da edificação existente.');
      Object.assign(item, { org, contract });
    } else if (type === 'AM' || type === 'EQ') {
      requireRule(exists(parent, 'ED') || (type === 'EQ' && exists(parent, 'AM')), 'Vínculo inválido');
      requireRule(!previous || places[key]?.org === places[parent]?.org, 'Vínculo inválido: preserve o cliente do local existente.');
      Object.assign(item, { parent, specification });
    } else if (type === 'RC' || type === 'CC') {
      requireRule(exists(org, 'CL'), 'Vínculo inválido');
      requireRule(!previous || previous.org === org, 'Vínculo inválido: preserve o cliente do participante existente.');
      Object.assign(item, { org, organization, designation });
    } else if (Object.hasOwn(profiles, type)) {
      item.organization = organization;
    } else if (type === 'FM' || type === 'PE') {
      Object.assign(item, { contact, profile });
    }
    const id = key || uniqueDependencyId(data, type, data.catalog);
    data.catalog[id] = item;
    (data.catalogHistory ??= []).push({ id, date: data.time, actor: actor.id, action: key ? 'Cadastro atualizado' : 'Cadastro criado' });
    return ['cadastros/grupo-' + catalogGroups.findIndex(([, types]) => types.includes(type)), 'Cadastro salvo · ' + id];
  }
};

function catalogChoices(types) {
  return Object.entries(data.catalog).filter(([id]) => types.includes(catalogPrefix(id))).map(([id, item]) => [id, id + ' · ' + item.name]);
}

function catalogStatus(id, item) {
  if (catalogPrefix(id) !== 'CT') return '';
  const today = dependencyDay(data);
  return today > item.end ? 'Vencido' : today < item.start ? 'Vigência futura' : 'Vigente';
}

function catalogScreen() {
  return heading('Cadastros operacionais', 'Consulte os vínculos usados pelas solicitações, planos e ordens de serviço.')
    + tabs(catalogGroups.map(([title, types]) => [title, () => {
      const rows = catalogChoices(types).map(([id]) => {
        const item = data.catalog[id];
        const type = catalogPrefix(id);
        const association = item.parent || item.contract || item.org || item.organization || item.profile;
        return `<tr><td>${link('cadastros/' + id, id)}</td><td>${html(item.name)}</td>
          <td>${html(catalogTypes[type])}</td><td>${html(association || '—')}</td><td>${html(catalogStatus(id, item) || '—')}</td></tr>`;
      }).join('');
      return panel(title, (role() === 'AD' ? `<div class="actions compact">
        ${types.map(type => link('cadastros/novo-' + type, 'Novo ' + catalogTypes[type].toLocaleLowerCase('pt-BR'))).join('')}</div>` : '')
        + `<div class="table-wrap"><table><thead><tr><th scope="col">ID</th><th scope="col">Nome ou referência</th>
        <th scope="col">Tipo</th><th scope="col">Vínculo</th><th scope="col">Vigência</th></tr></thead><tbody>${rows}</tbody></table></div>`);
    }]));
}

function catalogEdit(type, id, item = {}) {
  let fields = `<input type="hidden" name="type" value="${html(type)}"><input type="hidden" name="key" value="${html(id ?? '')}">`
    + depText('name', type === 'CT' ? 'Referência do contrato' : 'Nome ou identificação', item.name);
  if (['CT', 'ED', 'RC', 'CC'].includes(type)) fields += select('org', 'Cliente vinculado', catalogChoices(['CL']), item.org);
  if (type === 'CT') fields += depDateField('start', 'Início da vigência', item.start)
    + depDateField('end', 'Fim da vigência', item.end) + long('coverage', 'Cobertura operacional', true, item.coverage);
  if (type === 'ED') fields += select('contract', 'Contrato', catalogChoices(['CT']), item.contract);
  if (type === 'AM' || type === 'EQ') fields += select('parent', type === 'AM' ? 'Edificação' : 'Ambiente ou área da edificação',
    catalogChoices(type === 'AM' ? ['ED'] : ['AM', 'ED']), item.parent);
  if (type === 'EQ') fields += depText('specification', 'Tipo e identificação do equipamento', item.specification);
  if (['CO', 'AD', 'TE', 'RC', 'CC'].includes(type)) fields += depText('organization', 'Organização', item.organization);
  if (type === 'CC') fields += long('designation', 'Evidência da designação', true, item.designation);
  if (type === 'FM' || type === 'PE') fields += depText('contact', 'Contato fictício', item.contact)
    + long('profile', 'Especialidade ou capacidade informada', true, item.profile);
  return form((id ? 'Editar ' : 'Novo cadastro · ') + catalogTypes[type], 'saveCatalog', 'Salvar cadastro', fields);
}

function catalogDetail(id) {
  if (id.startsWith('novo-')) {
    const type = id.slice(5);
    return role() === 'AD' && Object.hasOwn(catalogTypes, type) ? catalogEdit(type) : '';
  }
  if (!catalogVisible(data, user, id)) return '';
  const item = data.catalog[id];
  const type = catalogPrefix(id);
  const records = [item.parent, item.contract, item.org].filter(linked => linked && catalogVisible(data, user, linked));
  const history = (data.catalogHistory || []).filter(event => event.id === id).slice().reverse();
  return recordHeader({ id, state: catalogStatus(id, item) || catalogTypes[type] }, item.name, [
    ['Tipo', catalogTypes[type]], ['Organização', item.organization], ['Início', item.start ? date(item.start) : ''],
    ['Fim', item.end ? date(item.end) : ''], ['Cobertura', item.coverage], ['Designação', item.designation],
    ['Contato', item.contact], ['Capacidade informada', item.profile], ['Identificação', item.specification]
  ], records.map(key => link('cadastros/' + key, 'Consultar vínculo ' + key)).join('')
    + (role() === 'TE' ? link('ordens', 'Voltar às ordens') : link('cadastros', 'Voltar aos cadastros')))
    + (role() === 'AD' ? catalogEdit(type, id, item) : '')
    + (history.length && role() !== 'TE' ? panel('Histórico do cadastro', `<ol class="timeline">
      ${history.map(event => `<li>${html(event.action)} · ${html(personName(event.actor))} · ${html(time(event.date))}</li>`).join('')}</ol>`) : '');
}
