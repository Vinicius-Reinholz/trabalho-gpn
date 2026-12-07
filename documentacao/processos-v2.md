# 4.3 Inventário e descrição dos processos de negócio — revisão 2

Integra Manutenção Predial — Sistema de Gestão de Manutenção Predial (SGMP). Base técnica revisada conforme orientações da arquitetura e seções 3 e 4.3 do trabalho de GPN do Ifes. Modelo de negócio e RN01–RN18 preservados.

## 4.3.1 Convenções operacionais

CO = coordenador de manutenção; TE = técnico de manutenção; AD = apoio administrativo; RC = representante do cliente; CC = pessoa autorizada pelo cliente contratante; FM = fornecedor de materiais; PE = prestador especializado; SI = SGMP. CO, TE e AD são papéis da Integra; RC e CC pertencem ao mesmo cliente. FM e PE são organizações independentes. SI executa registros e verificações, não aprova decisões humanas.

H = atividade humana interna; AU = automatizada; envio = interação de mensagem com outro participante; externa = atividade no pool externo; XOR = decisão exclusiva. Os identificadores locais herdam o prefixo do processo. As alternativas são avaliadas na ordem indicada; a primeira condição satisfeita determina a saída. Eventos de mensagem e tempo são alternativas concorrentes de espera, não aprovações. As transições entre P01–P06 são condições internas sobre registros compartilhados, não mensagens entre raias; o episódio predecessor termina antes de o sucessor P03/P06 assumir a OS. P04/P05 permanecem independentes da espera de P03. Somente P05-A08 está explicitamente detalhada como atividade externa; as demais ações externas são descritas pelas mensagens correspondentes.

**Prazo único (DC01):** cinco dias úteis por resposta externa, limitado à validade da proposta quando aplicável, sem lembrete obrigatório ou extensão automática. Entrega/execução usa data acordada; eventual complemento deve caber no prazo remanescente. CO registra prazo de dependência em P03 (compatível com as datas de P04/P05); seu vencimento encerra P03 como pendente, sem cancelar automaticamente a dependência. Decisão interna deve ocorrer até dois dias úteis (imediatamente em emergência); vencida, segue a saída pendente/não atendida abaixo, sem aprovação automática. Em emergência, CO define prazo menor. São valores operacionais propostos, não SLA. Se coincidirem resposta e prazo, vale a resposta válida registrada até o vencimento; após este, aplica-se a regra de resposta tardia.

| Exceção transversal | Saída obrigatória no fluxo |
| --- | --- |
| Decisão interna vencida antes de efeito irreversível | P01-E04; P02-A09; P03-A15; P04-A12/P05-A12 se não formalizado, P04-A10/P05-A10 se houver compromisso; P06-A06 se apenas confirmação pendente, demais P06-A10. SI registra vencimento e responsável; não exige nova decisão para terminar episódio. |
| Retirada/cancelamento recebido em checkpoint antes de nova ação | P01-A10 se sem OS; P02-A07 se sem OS, senão A08; P03-A12; P04/P05-A12 se sem formalização, A10 se formalizada ou incerta; P06-A10 para P03 apurar, salvo proposta já apurada. Durante trabalho, interromper em condição segura, registrar o que ocorreu e seguir a mesma disposição. |
| Falha de gravação | Não repetir ato físico nem envio incerto; preservar estado anterior e evidência, reconciliar pelo mesmo ID. P01-E04; P02-A09; P03-A15; P04/P05-A12 se sem compromisso, A10 se houver ou for incerto; P06-A10. Se o próprio registro de pendência falhar, preservar último estado confirmado e registrar ocorrência operacional para correção; não publicar resultado terminal. |
| Mudança de risco, contrato, escopo ou autorização antes de ação irreversível | Bloquear ação; P03-A04/A15, P04/P05-D04 antes da formalização (após formalização: A10), P05-D05 antes do início, P06-D05/D06 antes de concluir/cancelar. Alteração de extra exige nova autorização prévia; nunca retroativa. |

**Retomada e respostas tardias (DC08/DC09/DC12):** cada episódio P03 ou P06 tem identificador e versão da OS; somente um deles pode estar ativo por OS. P04/P05 podem permanecer ativos enquanto P03 está pendente, mas apenas uma tentativa por necessidade pode estar ativa. Mensagem/retorno é correlacionado ao ID do registro, tentativa, proposta ou versão do relatório e identificador da comunicação. AD registra uma vez. Se o episódio correto estiver ativo e a resposta estiver no prazo, consome-se a espera uma vez. Caso contrário, anexa-se ao registro original; não altera estado terminal nem dispara fluxo automaticamente. CO verifica pertinência, vigência, compromisso, versão e existência de episódio ativo (a reserva de um novo episódio e o consumo do retorno são registrados em conjunto, de modo indivisível): se ativo, disponibiliza a informação nele para o próximo checkpoint, sem criar outro; se nenhum ativo e houver fato novo válido, autoriza um único episódio P03 ou P06. Caso a resposta chegue durante a apuração de cancelamento, não liberar novo trabalho: usá-la apenas para apurar a disposição. Se resposta incompatível, duplicada ou obsoleta, apenas histórico. Para confirmação corretiva tardia, retomar P06 somente se parecer vigente e manifestação referir-se à versão; se houver nova intervenção, não aproveitar confirmação antiga. Entrega/relatório tardio pode servir como evidência em P03 após conferência, sem mudar a solicitação terminal original. Autorização tardia não libera proposta expirada nem reativa tentativa terminal; nova tentativa requer análise CO e autorização vigente vinculada à proposta. Pedidos/contratações incertos ou não esclarecidos bloqueiam formalização equivalente e cancelamento terminal até apuração. Após qualquer fim pendente não há token aguardando indefinidamente: CO mantém causa, responsável e condição de retomada, sem revisão automática periódica. Retrabalho exige plano revisto ou fato novo; sem avanço, suspender. A ausência de resposta nunca significa aprovação.

## 4.3.2 Inventário de processos

| Identificador e nome | Objetivo e resultado esperado | Responsável e participantes | Início e vínculos |
| --- | --- | --- | --- |
| P01 — Atendimento de solicitações de manutenção | Qualificar a demanda corretiva. Resultado: solicitação aprovada com OS, rejeitada, vinculada como duplicada ou cancelada antes da OS. | Principal: CO. RC, AD, SI; TE quando necessário. | Solicitação do RC. Encaminha a P03; consulta P06 e histórico para duplicidade. |
| P02 — Planejamento de manutenção preventiva | Organizar a programação e liberar intervenções viáveis. Resultado: ocorrência preventiva programada/liberada com OS, reprogramada ou cancelada. | Principal: CO. TE, AD, RC, SI. | Revisão de programação, nova necessidade periódica ou proximidade da data. Encaminha a P03; recebe de P06 o desfecho. |
| P03 — Gestão e execução de ordens de serviço | Coordenar e realizar a intervenção. Resultado: registro de execução para validação ou disposição fundamentada de impedimento/cancelamento. | Principal: CO. TE, AD, RC, SI; PE via P05. | OS liberada por P01/P02 ou retorno de P06/retomada. Aciona P04/P05 se necessário e encaminha a P06. |
| P04 — Aquisição de materiais | Obter materiais autorizados necessários à OS. Resultado: materiais recebidos e conferidos ou necessidade não atendida/cancelada. | Principal: AD. CO, TE, CC, FM, SI. | Necessidade autorizada em P03. Retorna disponibilidade, recebimento ou impedimento a P03. |
| P05 — Contratação de serviços especializados | Viabilizar serviço externo além da capacidade interna. Resultado: serviço externo registrado como executado ou necessidade não atendida/cancelada. | Principal: AD. CO, TE, CC, PE, SI. | Necessidade especializada autorizada em P03. Retorna resultado externo ou impedimento a P03. |
| P06 — Validação e encerramento de atendimentos | Verificar o resultado e decidir a disposição do atendimento. Resultado: resolução confirmada (corretiva), conclusão técnica (preventiva), retorno, pendência ou cancelamento justificado. | Principal: CO. TE, RC, AD, SI. | Resultado ou proposta de disposição remetida por P03; resposta válida de RC a pendência. Devolve a P03 ou atualiza origem P01/P02. |

P01 decide se uma demanda corretiva será atendida; P02 estabelece quando e em que condições uma intervenção preventiva deve ocorrer. P03 realiza a intervenção e responde por seu resultado operacional. P04 e P05 obtêm recursos de naturezas diferentes, com resultados próprios e comunicação com parceiros distintos. P06 verifica e decide a disposição final, sem confundir execução e validação. Uma manutenção pode percorrer apenas P01, P03 e P06, ou P02, P03 e P06; P04 e P05 são condicionais e podem ser utilizados de forma independente.


## 4.3.3 P01 — Atendimento de solicitações de manutenção

**Objetivo e resultado:** Qualificar demanda corretiva e encaminhar atendimento aprovado; rejeitar, vincular duplicidade ou cancelar antes da OS.

**Início e entradas:** RC apresenta ocorrência; contrato, local, problema, histórico, evidência e prioridade.

**Saídas e documentos:** Protocolo e decisão justificada; OS única se aprovada.

**Participantes:** CO avalia; RC informa; AD registra mensagens; SI controla vínculo; TE subsidia.

**Pré-condições e pós-condições:** Dados mínimos para registro; contrato vigente e responsável para liberar OS. Ao fim, decisão registrada ou protocolo pendente; P06 atualiza origem.

**Regras aplicáveis:** RN01–RN08, RN17, RN18

**Funcionalidades e telas preliminares:** Registro e acompanhamento (RC/AD); avaliação, prioridade e responsável (CO); complemento e decisão; histórico.

**Dependências:** P03 recebe OS; P06 atualiza origem. Consulta histórico e demandas abertas.

### Fluxo detalhado

| Identificador e responsável | Ação, dados e resultado | Continuidade e condições |
| --- | --- | --- |
| P01-E01 — Integra / mensagem de início | Receber demanda do RC com identificação, local e problema. | A02 |
| P01-A02 — SI / AU | Registrar protocolo único Recebida, recuperar contrato e possíveis duplicidades. RC informa dados; AD transcreve contatos externos identificados. Sem dados mínimos não há submissão. | A03; falha de registro: E04 |
| P01-A03 — CO / H | Avaliar cobertura, suficiência, duplicidade confirmada, pertinência, prioridade e responsável. TE subsidia se necessário. Se complemento suficiente, voltar a Recebida. Risco imediato: orientar RC a afastar pessoas e isolar área com segurança; nenhuma intervenção sem OS. | D01 |
| P01-D01 — CO / XOR | Classificar resultado da avaliação, na ordem indicada. | Retirada antes da OS: A10; inelegível comprovada ou improcedente: A07; insuficiente e complemento ainda não solicitado: A04; insuficiente após prazo: A07; mesma falha aberta: A08; demais elegíveis e pertinentes, com responsável: A09; decisão interna não obtida: E04 |
| P01-A04 — AD / H, envio | Solicitar complemento ao RC e registrar Aguardando complemento com prazo único. | E02 |
| P01-E02 — Integra / mensagem ou tempo | Receber complemento suficiente, retirada ou vencimento; AD registra conteúdo. Complemento insuficiente não renova prazo. | Complemento ou vencimento: A03 (avaliação final); retirada: A10 |
| P01-A07 — CO / H | Registrar avaliação e justificativa de rejeição, inclusive insuficiência final. | A11 |
| P01-A08 — CO / H | Confirmar mesma demanda ainda não resolvida, vincular à principal, marcar Duplicada; sem nova OS. | A11 |
| P01-A09 — SI / AU | Sob aprovação CO, criar ou recuperar OS única, com origem, prioridade e responsável; só então marcar Em atendimento. | Sucesso: A11 e liberar P03-E01; falha: E04 |
| P01-A10 — CO / H | Registrar retirada e justificativa, marcar Cancelada somente se não houver OS. | Sem OS: A11; com OS: encaminhar pedido a P03 e E03 |
| P01-A11 — SI / AU, envio | Disponibilizar decisão registrada ao RC; AD registra comunicação complementar, se usada. | E03 |
| P01-E03 — Integra / fim | Demanda encaminhada, rejeitada, duplicada ou cancelada. | P03 apenas para OS liberada ou pedido sobre OS existente |
| P01-E04 — Integra / fim pendente | Preservar registro e motivo do impedimento (inclusive decisão vencida ou gravação falha); sem aprovação tácita. | Retomada do mesmo protocolo pelo CO após condição comprovada |

Os eventos finais acima delimitam o encerramento da instância. As exceções transversais da seção 4.3.1 são aplicáveis a todos os checkpoints do processo.

## 4.3.4 P02 — Planejamento de manutenção preventiva

**Objetivo e resultado:** Organizar intervenções periódicas e liberar ocorrências viáveis, sem executar a manutenção.

**Início e entradas:** Revisão do plano ou data de liberação; contrato, equipamento, histórico, periodicidade, agenda, acesso.

**Saídas e documentos:** Plano/ocorrência programada, liberada com OS, pendente ou cancelada; data e justificativa.

**Participantes:** CO planeja; TE subsidia; AD registra respostas; RC informa acesso; SI calcula e registra.

**Pré-condições e pós-condições:** Contrato e equipamento válidos para liberação; uma ocorrência por ciclo; fim com programação, disposição ou OS única.

**Regras aplicáveis:** RN01, RN04–RN08, RN12, RN17, RN18

**Funcionalidades e telas preliminares:** Plano preventivo, calendário, detalhe de ocorrência, liberação e acompanhamento (CO/AD/RC).

**Dependências:** P03 recebe OS e trata reprogramações posteriores; P06 devolve desfecho. Falha corretiva detectada: informar RC para P01, sem duplicar trabalho.

### Fluxo detalhado

| Identificador e responsável | Ação, dados e resultado | Continuidade e condições |
| --- | --- | --- |
| P02-E01 — Integra / início por condição ou tempo | Revisão de plano, ocorrência ou data de liberação alcançada. | A01 |
| P02-A01 — CO / H | Consultar contrato, histórico, equipamento, plano e ocorrência; TE fornece subsídio técnico. Identificar OS já existente e ciclo anterior equivalente aberto. | D01 |
| P02-D01 — CO / XOR | Classificar situação em ordem. | Ocorrência com OS: A08; sem OS e inelegível: A07; ciclo equivalente anterior aberto: A09; plano inexistente ou revisão necessária: A02; demais: A03 |
| P02-A02 — CO / H | Definir escopo, periodicidade, referência, tolerância, janela e duração com fundamento técnico. | A03 |
| P02-A03 — SI / AU | Calcular ou recuperar ocorrência por plano+ciclo, preservando data original. | Se OS já vinculada: A08; se falha: A09; demais: A04 |
| P02-A04 — CO / H, envio | Avaliar agenda, cobertura, responsável, acesso e data; se acesso depender de manifestação ainda não obtida, comunicar proposta ao RC. AD registra a comunicação. | Acesso já pactuado ou resposta disponível: D03; resposta necessária: E04 |
| P02-E04 — Integra / mensagem ou tempo | Receber resposta de acesso ou vencimento do prazo único; AD registra. Sem resposta indispensável, não liberar. | D03; retirada: A07 |
| P02-D03 — CO / XOR | Decidir programação e liberação, nesta ordem. | Impedimento definitivo/retirada: A07; impedimento temporário sem data viável: A09; nova data viável necessária: A06; condições satisfeitas e janela futura: A05; condições satisfeitas e janela atual: A11 |
| P02-A06 — CO / H | Registrar nova data e motivo na mesma ocorrência, sem novo ciclo. | A05 (data futura); se data atual viável: A11 |
| P02-A05 — SI / AU | Gravar Programada e data de liberação. | Sucesso: E02; falha: A09 |
| P02-A07 — CO / H | Justificar cancelamento de ocorrência sem OS ou não programação; desativar plano se inelegível para ciclos futuros; comunicar RC. | E03 |
| P02-A08 — CO / H | Encaminhar alteração ou pedido de cancelamento à OS existente; sem criar outra. | E03; P03 trata a alteração |
| P02-A09 — SI / AU | Registrar Pendente, motivo e condição de retomada; CO responsável pela revisão. Se ocorrência ainda não criada, manter pendência do plano; comunicar RC se agenda afetada. | E03 |
| P02-A11 — SI / AU | Criar/recuperar OS preventiva única somente após liberação CO com cobertura, acesso, data e responsável válidos; marcar Liberada e comunicar programação ao RC. | Sucesso: E03 e P03-E01; falha: A09 |
| P02-E02 — Integra / fim programado | Ocorrência Programada; sem espera ativa. | Novo E01 na data de liberação |
| P02-E03 — Integra / fim | Liberada, pendente, cancelada, não programada ou ajuste encaminhado. | P03 quando houver OS; pendência só retoma com condição comprovada |

Os eventos finais acima delimitam o encerramento da instância. As exceções transversais da seção 4.3.1 são aplicáveis a todos os checkpoints do processo.

## 4.3.5 P03 — Gestão e execução de ordens de serviço

**Objetivo e resultado:** Coordenar e executar intervenção, entregando resultado operacional ou impedimento fundamentado.

**Início e entradas:** OS liberada ou retomada; origem, contrato, diagnóstico, recursos, autorizações, relatórios e pendências.

**Saídas e documentos:** Relatório para P06 ou OS Suspensa com condição de retomada.

**Participantes:** CO coordena; TE diagnostica e executa; AD acompanha dependências; RC facilita acesso; SI registra. PE atua apenas via P05.

**Pré-condições e pós-condições:** OS única com responsável; contrato, segurança e autorização antes de executar. Fim operacional não fecha OS.

**Regras aplicáveis:** RN01, RN04–RN14, RN16–RN18

**Funcionalidades e telas preliminares:** Fila e detalhe da OS, diagnóstico, recursos, autorização de necessidade, execução/relatório, pendências e agenda (CO/TE/AD); acompanhamento RC.

**Dependências:** P01/P02 originam; P04/P05 condicionais; P06 valida e devolve pendências. Etapas tecnicamente viáveis permitem dependência inversa sem repetir solicitação.

### Fluxo detalhado

| Identificador e responsável | Ação, dados e resultado | Continuidade e condições |
| --- | --- | --- |
| P03-E01 — Integra / início por condição | OS liberada, retorno de P06, retomada autorizada ou pedido de cancelamento. | A01 |
| P03-A01 — CO / H | Conferir origem, contrato, escopo, responsável, agenda, histórico e pendências; atribuir TE. Verificar compromissos e pedido de cancelamento. Em retrabalho, exigir plano corretivo revisto ou fato novo que permita avanço; sem isso, suspender. Autorizar etapa viável. | D01 |
| P03-D01 — CO / XOR | Classificar situação, em ordem. | Pedido de cancelamento ou impedimento definitivo: A12; impedimento temporário ou decisão vencida: A15; liberada: A02 |
| P03-A02 — TE / H | Inspecionar acesso e segurança sem exposição ao risco; somente diagnóstico não invasivo em condição segura. Registrar diagnóstico possível, materiais disponíveis, necessidade especializada e etapa viável. Não executar reparo. | D02 |
| P03-D02 — TE / XOR | Avaliar condições de inspeção e intervenção. | Inseguras ou sem acesso: A04; seguras: D03 |
| P03-A04 — TE / H, envio | Interromper trabalho inseguro, orientar RC e isolar se seguro e autorizado; registrar risco residual. | A15 |
| P03-D03 — TE / XOR | Verificar material necessário à etapa. | Falta: A05; suficiente ou não necessário: D05 |
| P03-A05 — CO / H | Avaliar e autorizar aquisição necessária ou definir alternativa técnica segura. | D04 |
| P03-D04 — CO / XOR | Classificar decisão operacional. | Autorizada: A06; alternativa segura comprovada: A15 (novo episódio com plano revisto); recusada ou prazo vencido: A15 |
| P03-A06 — SI / AU | Criar/recuperar solicitação por necessidade autorizada e OS, sem duplicar pedido ou tentativa; marcar Suspensa. | Nova: iniciar P04-E01 e E02; ativa: E02; resultado terminal disponível: A07; compromisso impeditivo sem resultado útil ou falha: A15 |
| P03-E02 — Integra / condição interna ou tempo | Resultado de P04 disponível ou vencimento do prazo acordado para a dependência. | Resultado no prazo: A07; retirada: A12; prazo sem resultado: A15 |
| P03-A07 — TE / H | Conferir quantidade efetivamente disponível e condições de uso, inclusive resultado parcial; registrar. | Suficiente e sem compromisso impeditivo à etapa: D05; demais: A15 |
| P03-D05 — TE / XOR | Verificar necessidade especializada ainda não atendida na etapa. | Sim: A08; não: D10 |
| P03-A08 — CO / H | Avaliar insuficiência interna, autorizar escopo externo e responsável interno pelo acompanhamento. | D06 |
| P03-D06 — CO / XOR | Classificar decisão operacional. | Autorizada: A09; alternativa interna segura comprovada: A15 (plano revisto); recusada ou prazo vencido: A15 |
| P03-A09 — SI / AU | Criar/recuperar contratação por necessidade autorizada e OS; marcar Suspensa, sem duplicidade. | Nova: iniciar P05-E01 e E03; ativa: E03; resultado terminal disponível: A13; compromisso impeditivo sem resultado útil ou falha: A15 |
| P03-E03 — Integra / condição interna ou tempo | Resultado de P05 disponível ou vencimento do prazo acordado para dependência. | Resultado no prazo: A13; retirada: A12; prazo sem resultado: A15 |
| P03-A13 — TE / H | Incorporar relatório externo e verificar escopo efetivamente realizado, pendências e evidências. | Etapa externa satisfeita: D10; demais: A15 |
| P03-D10 — TE / XOR | Antes da intervenção, conferir liberação CO vigente, contrato, recursos, acesso, segurança, ausência de cancelamento e de compromisso impeditivo. | Cancelamento: A12; risco/acesso inseguro: A04; outro requisito faltante: A15; todos satisfeitos: A11 |
| P03-A11 — TE / H | Marcar Em execução; executar etapa interna autorizada ou conferir resultado exclusivamente externo; registrar atividades, materiais, testes e evidências. Interromper se condições mudarem. | D07 |
| P03-D07 — TE / XOR | Classificar resultado operacional, sem validação técnica. | Cancelamento: A12; insegurança: A04; nova dependência/etapa não concluída: A15; trabalho terminado ou tentativa inconclusiva passível de avaliação: A14 |
| P03-A12 — CO / H | Preparar proposta justificada de cancelamento e bloquear novas ações; TE informa estado residual e atividade em curso. AD encaminha retirada à dependência ativa (P04/P05-A10); se tentativa terminal tiver compromisso residual, apura pela mesma referência, sem novo episódio de aquisição/contratação. CO usa apenas informações já registradas na apuração; se ainda não houver disposição, segue D09 como impedimento. | D09 |
| P03-D09 — CO / XOR | Avaliar possibilidade de enviar cancelamento à validação. | Execução em curso ou compromisso impeditivo ou apuração incompleta: A15; demais: A14 (finalidade cancelamento) |
| P03-A14 — CO / H | Consolidar relatório do TE e retornos externos, finalidade e evidências; só encaminhar se não houver atividade em curso ou dependência impeditiva e registro íntegro. A tentativa inconclusiva avaliável pode ser encaminhada, sem ser tratada como conclusão. | Condições satisfeitas: registrar Aguardando validação técnica, E04 e P06-E01; demais: A15 |
| P03-A15 — SI / AU | Registrar Suspensa e desfecho pendente, causa, condição de retomada e CO responsável; preservar resultados e compromissos. | E05 |
| P03-E04 — Integra / fim operacional | Relatório ou proposta de cancelamento disponível. | P06-E01 |
| P03-E05 — Integra / fim pendente | OS não encerrada, sem espera ativa. | Novo E01 somente por decisão CO e fato novo ou plano revisto |

Os eventos finais acima delimitam o encerramento da instância. As exceções transversais da seção 4.3.1 são aplicáveis a todos os checkpoints do processo.

## 4.3.6 P04 — Aquisição de materiais

**Objetivo e resultado:** Obter materiais adequados para necessidade autorizada ou informar impedimento.

**Início e entradas:** Necessidade vinculada à OS, especificação, quantidade, disponibilidade, cotação, cobertura e autorização adicional.

**Saídas e documentos:** Quantidade conferida, saldo, pedido, evidência e resultado Atendida, Não atendida ou Cancelada.

**Participantes:** AD consulta, formaliza e acompanha; CO decide opção; TE confere; CC autoriza extra; FM entrega; SI registra.

**Pré-condições e pós-condições:** Necessidade autorizada; sem pedido equivalente ativo/impeditivo. Fim com resultado publicado e compromisso residual registrado.

**Regras aplicáveis:** RN01, RN05, RN09, RN11, RN12, RN17, RN18

**Funcionalidades e telas preliminares:** Fila de aquisição, cotações, autorização, pedido, recebimento e pendências (AD/CO/TE).

**Dependências:** P03 autoriza e recebe resultado; recebimento não executa manutenção.

### Fluxo detalhado

| Identificador e responsável | Ação, dados e resultado | Continuidade e condições |
| --- | --- | --- |
| P04-E01 — Integra / início por condição | Necessidade de material autorizada e solicitação Aberta. | A01 |
| P04-A01 — TE / H | Confirmar especificação, quantidade e disponibilidade real; AD fornece registro da necessidade e autorização CO. | D01 |
| P04-D01 — CO / XOR | Classificar necessidade em ordem. | Retirada: A12 (Cancelada); autorização/contrato inválido: A12 (Não atendida); material suficiente conferido: A11; demais: A02 |
| P04-A02 — AD / H, envio | Consultar até dois fornecedores; informar especificação e prazo; marcar Em cotação. | E02 |
| P04-E02 — Integra / mensagem ou tempo | Receber orçamentos até prazo único ou resposta de todos; AD registra respostas. | A03; retirada: A12 (Cancelada) |
| P04-A03 — CO / H | Selecionar opção adequada, verificar disponibilidade, preço, validade e cobertura; AD disponibiliza propostas. | D02 |
| P04-D02 — CO / XOR | Classificar opção. | Nenhuma viável ou decisão vencida: A12 (Não atendida); integralmente coberta: D04; extra/cobertura incerta: A04 |
| P04-A04 — AD / H, envio | Solicitar ao CC autorização específica de valor, escopo, proposta e validade; marcar Aguardando autorização. | E03 |
| P04-E03 — Integra / mensagem ou tempo | Receber manifestação expressa ou vencer prazo limitado à validade da proposta; AD registra evidência. | D03; retirada: A12 (Cancelada) |
| P04-D03 — CO / XOR | Avaliar autorização do CC. | Válida e suficiente: D04; recusa, insuficiência, expiração, silêncio ou decisão interna vencida: A12 (Não atendida) |
| P04-D04 — AD / XOR | Antes de formalizar, verificar contrato, autorização operacional, cobertura ou extra autorizado, proposta vigente, ausência de retirada e de pedido equivalente. | Retirada: A12 (Cancelada); requisito faltante ou escopo/valor alterado: A12 (Não atendida); todos satisfeitos: A06 |
| P04-A06 — AD / H, envio | Formalizar pedido autorizado ao FM, registrar referência e marcar Em atendimento. Se envio incerto, não repetir pedido. | Envio confirmado: E04; envio incerto: A10; falha comprovada sem compromisso: A12 (Não atendida) |
| P04-E04 — Integra / mensagem ou tempo | Receber confirmação do FM com data de entrega, recusa ou vencimento do prazo; AD registra. | Confirmado: E05; demais ou retirada: A10 |
| P04-E05 — Integra / mensagem ou tempo | Receber entrega, impedimento ou vencimento da data acordada; AD registra documento e itens recebidos. | A08; retirada: A10 |
| P04-A08 — TE / H | Conferir quantidade, especificação e condição dos itens efetivamente recebidos; registrar aceitos e saldo, inclusive zero. | D06 |
| P04-D06 — TE / XOR | Classificar recebimento. | Integral e adequado: A11; insuficiente com complemento acordado dentro do prazo e ainda não solicitado: A09; demais: A10 |
| P04-A09 — AD / H, envio | Solicitar um complemento dentro do prazo acordado, sem novo extra ou pedido equivalente. | E05 |
| P04-A10 — AD / H, envio | AD solicita esclarecimento, interrupção segura ou disposição ao FM, registrando referência do pedido/contratação e prazo único; bloqueia novas formalizações equivalentes. | E07 |
| P04-E07 — Integra / mensagem ou tempo | Receber disposição de FM ou vencimento do prazo único; AD registra resultado parcial e compromisso residual se não esclarecido. | A12 (Cancelada se retirada expressa; senão Não atendida) |
| P04-A11 — AD / H | Registrar material conferido integralmente, inclusive disponibilidade sem compra; marcar Atendida e publicar resultado único à OS. | E06 |
| P04-A12 — AD / H | Registrar justificativa e resultado parcial, saldo e compromisso residual; marcar Cancelada por retirada expressa ou Não atendida nos demais impedimentos; publicar resultado único. | E06 |
| P04-E06 — Integra / fim | Resultado disponível a P03; compromisso residual continua bloqueando nova compra equivalente. | P03-E02 se episódio ativo; senão revisão CO |

Os eventos finais acima delimitam o encerramento da instância. As exceções transversais da seção 4.3.1 são aplicáveis a todos os checkpoints do processo.

## 4.3.7 P05 — Contratação de serviços especializados

**Objetivo e resultado:** Viabilizar intervenção especializada além da capacidade interna e obter seu resultado ou impedimento.

**Início e entradas:** Necessidade autorizada, OS, escopo, qualificação, proposta, cobertura, autorização, agenda, recursos e relatório externo.

**Saídas e documentos:** Resultado Atendida, Não atendida ou Cancelada, evidências e compromisso residual.

**Participantes:** AD formaliza e comunica; CO decide opção e libera início; TE acompanha e confere; CC autoriza extra; PE executa; SI registra.

**Pré-condições e pós-condições:** Insuficiência interna demonstrada, necessidade autorizada e sem compromisso equivalente. Fim com resultado publicado, sem validação final.

**Regras aplicáveis:** RN01, RN05, RN07, RN10–RN14, RN17, RN18

**Funcionalidades e telas preliminares:** Fila de contratação, propostas, autorização, agenda/liberação, relatório e pendências (AD/CO/TE).

**Dependências:** P03 abre e recebe resultado; material da Integra provido via P03/P04 antes do início externo; P06 valida relatório consolidado.

### Fluxo detalhado

| Identificador e responsável | Ação, dados e resultado | Continuidade e condições |
| --- | --- | --- |
| P05-E01 — Integra / início por condição | Necessidade especializada autorizada e contratação Aberta. | A01 |
| P05-A01 — CO / H | Confirmar necessidade, insuficiência interna, escopo autorizado, qualificação e dependências de material. | D01 |
| P05-D01 — CO / XOR | Classificar necessidade. | Retirada: A12 (Cancelada); inválida ou decisão vencida: A12 (Não atendida); válida: A02 |
| P05-A02 — AD / H, envio | Consultar até dois prestadores adequados, com escopo, recursos e condições de acesso; marcar Em cotação. | E02 |
| P05-E02 — Integra / mensagem ou tempo | Receber propostas até prazo único ou resposta de todos; AD registra. | A03; retirada: A12 (Cancelada) |
| P05-A03 — CO / H | Selecionar proposta tecnicamente adequada, verificar preço, validade, prazo e cobertura; AD fornece propostas. | D02 |
| P05-D02 — CO / XOR | Classificar proposta. | Nenhuma viável ou decisão vencida: A12 (Não atendida); coberta: D04; extra/cobertura incerta: A04 |
| P05-A04 — AD / H, envio | Solicitar autorização específica ao CC, indicando escopo, valor, proposta e validade; marcar Aguardando autorização. | E03 |
| P05-E03 — Integra / mensagem ou tempo | Receber manifestação expressa ou vencer prazo limitado à validade da proposta; AD registra evidência. | D03; retirada: A12 (Cancelada) |
| P05-D03 — CO / XOR | Avaliar autorização do CC. | Válida e suficiente: D04; recusa, insuficiência, expiração, silêncio ou decisão interna vencida: A12 (Não atendida) |
| P05-D04 — AD / XOR | Antes da contratação, verificar contrato, autorização operacional, cobertura ou extra autorizado, validade, ausência de retirada e de compromisso equivalente. | Retirada: A12 (Cancelada); requisito faltante ou escopo/valor alterado: A12 (Não atendida); todos satisfeitos: A06 |
| P05-A06 — AD / H, envio | Formalizar contratação condicionada à liberação de início; registrar Em atendimento e comunicar PE. Não autoriza execução. | Envio confirmado: E04; envio incerto: A10; falha comprovada sem compromisso: A12 (Não atendida) |
| P05-E04 — Integra / mensagem ou tempo | Receber confirmação do PE, recusa ou prazo vencido; AD registra. | Confirmado: A07; demais ou retirada: A10 |
| P05-A07 — CO / H | Definir agenda e autorização de início; TE informa segurança, acesso, material disponível e condições do local; AD informa confirmação e vigência da contratação. | D05 |
| P05-D05 — CO / XOR | Verificar condições antes de autorizar início ou complemento. | Confirmado, seguro, acesso e recursos disponíveis, autorizações vigentes e sem retirada: A15; qualquer condição faltante, retirada ou decisão vencida: A10 |
| P05-A15 — AD / H, envio | Comunicar liberação expressa CO ao PE, com referência da contratação, escopo e data acordada; registrar envio. Não executar o serviço. | Envio confirmado: E05; incerto ou impedido: A10. Mensagem M17 inicia A08 no pool PE |
| P05-A08 — PE / externa | Após receber M17 válido, verificar segurança local e ausência de interrupção comunicada, executar somente escopo liberado; interromper se risco ou impedimento; enviar M14 com relatório, resultado ou motivo de interrupção. TE acompanha pela Integra sem executar o escopo externo. | Fim do trecho externo após envio M14; sem fluxo de sequência para E05 |
| P05-E05 — Integra / mensagem ou tempo | Aguardar comunicação M14 de resultado/impedimento ou vencimento da data acordada; AD registra recebimento. Não pressupõe que PE tenha terminado. | Mensagem ou prazo: A09; retirada: A10 |
| P05-A09 — TE / H | Conferir relatório e evidências, escopo efetivamente realizado, condições observadas e pendências; não emitir validação técnica final. | D06 |
| P05-D06 — TE / XOR | Classificar resultado externo. | Integral e sem impedimento: A11; complemento seguro possível no prazo, dentro do escopo autorizado e ainda não solicitado: A13; demais, inclusive silêncio, risco ou execução parcial sem correção: A10 |
| P05-A13 — AD / H, envio | Solicitar um complemento ao PE, sem autorizar início nem novo extra; usar prazo remanescente. | E08 |
| P05-E08 — Integra / mensagem ou tempo | Receber confirmação do complemento ou vencer prazo restante; AD registra. | Confirmado: A07; demais: A10 |
| P05-A10 — AD / H, envio | AD solicita esclarecimento, interrupção segura ou disposição ao PE, registrando referência do pedido/contratação e prazo único; bloqueia novas formalizações equivalentes. | E07 |
| P05-E07 — Integra / mensagem ou tempo | Receber disposição de PE ou vencimento do prazo único; AD registra resultado parcial e compromisso residual se não esclarecido. | A12 (Cancelada se retirada expressa; senão Não atendida) |
| P05-A11 — AD / H | Registrar escopo externo integral entregue e evidências conferidas; marcar Atendida e publicar resultado único à OS. | E06 |
| P05-A12 — AD / H | Registrar motivo, resultado parcial e compromisso residual; marcar Cancelada por retirada expressa ou Não atendida nos demais impedimentos; publicar resultado único. | E06 |
| P05-E06 — Integra / fim | Resultado externo disponível; não equivale a validação técnica da OS. | P03-E03 se episódio ativo; senão revisão CO |

Os eventos finais acima delimitam o encerramento da instância. As exceções transversais da seção 4.3.1 são aplicáveis a todos os checkpoints do processo.

## 4.3.8 P06 — Validação e encerramento de atendimentos

**Objetivo e resultado:** Validar resultado e decidir disposição: resolução confirmada, conclusão preventiva, retorno, pendência ou cancelamento.

**Início e entradas:** Relatório/proposta de P03 ou confirmação pendente; versão, testes, parecer, manifestações, compromissos e estado residual.

**Saídas e documentos:** Parecer e desfecho, confirmação quando aplicável, atualização da origem e histórico.

**Participantes:** CO valida e decide; TE executa e esclarece; RC confirma ou discorda; AD registra mensagens; SI efetiva registros.

**Pré-condições e pós-condições:** Relatório ou proposta apurada; parecer vigente e confirmação corretiva antes de concluir; cancelamento exige justificativa e validação residual.

**Regras aplicáveis:** RN05, RN13–RN18

**Funcionalidades e telas preliminares:** Fila de validação, parecer, confirmação RC, pendências, cancelamento e histórico (CO/AD/RC).

**Dependências:** P03 envia resultados e recebe retrabalho; P01/P02 têm origem atualizada sem nova execução.

### Fluxo detalhado

| Identificador e responsável | Ação, dados e resultado | Continuidade e condições |
| --- | --- | --- |
| P06-E01 — Integra / início por condição | Relatório de P03, proposta de cancelamento ou manifestação válida relativa à confirmação pendente. | A01 |
| P06-A01 — CO / H | Conferir finalidade, versão, parecer anterior, manifestação RC e impedimentos; definir modalidade de análise. | D01 |
| P06-D01 — CO / XOR | Classificar em ordem. | Pedido de cancelamento ainda não apurado: A10 (P03 apura); proposta de cancelamento apurada: A08; manifestação sobre parecer vigente sem nova intervenção: D04; demais: A02 |
| P06-A02 — CO / H | Se reavaliar parecer anterior, registrar Aguardando validação técnica; validar escopo, testes, segurança, evidências e resultado; registrar parecer da versão atual. TE fornece relatório, não valida. | D02 |
| P06-D02 — CO / XOR | Avaliar parecer. | Reprovada/inconclusiva: A03; aprovada: D03; decisão não obtida no prazo: A10 |
| P06-D03 — SI / XOR | Identificar origem exclusiva da OS. | Preventiva: D05; corretiva: A04 |
| P06-A03 — CO / H | Registrar motivo de não resolução ou reprovação; invalidar parecer/aceite afetado, marcar Retrabalho e encaminhar mesma OS. | E04; P03-E01 |
| P06-A04 — AD / H, envio | Comunicar parecer favorável ao RC, solicitar confirmação expressa da versão e marcar Aguardando confirmação. | E02 |
| P06-E02 — Integra / mensagem ou tempo | Receber confirmação, discordância, retirada ou vencer prazo único; AD registra manifestação identificada. | Confirmação, discordância ou prazo: D04; retirada: A10 (P03 apura) |
| P06-D04 — CO / XOR | Avaliar manifestação do RC e sua validade quanto à versão. | Discordância válida: A03; confirmação válida: D05; silêncio, resposta ambígua/inválida ou decisão vencida: A06 |
| P06-D05 — SI / XOR | Antes de concluir, verificar parecer vigente, relatório íntegro, ausência de execução/compromisso impeditivo ou cancelamento e confirmação RC válida se corretiva. | Parecer inválido/reprovação: A03; cancelamento ou outro impedimento: A10; confirmação ausente na corretiva: A06; todos satisfeitos: A07 |
| P06-A07 — SI / AU | Registrar atomicamente OS Concluída, origem Resolvida ou ocorrência Concluída e histórico, com parecer e confirmação quando aplicável. | Sucesso: A11; falha de gravação: A10 (sem estado terminal) |
| P06-A06 — SI / AU | Registrar Pendente de confirmação, motivo, versão e CO responsável; comunicar RC que não houve resolução confirmada. | E05 |
| P06-A08 — CO / H | Validar estado físico residual e medidas seguras, verificar justificativa e disposição de compromissos; AD comunica a proposta de cancelamento ao RC e registra o envio; CO registra parecer de cancelamento, não aprovação do reparo. | D06 |
| P06-D06 — CO / XOR | Avaliar admissibilidade antes de cancelar, com parecer residual válido, justificativa, ausência de execução/compromisso impeditivo e comunicação ao cliente registrada (sem exigir que o cliente declare resolução). | Estado residual inseguro ou tecnicamente inconclusivo: A03; justificativa ausente, compromisso/execução impeditiva ou decisão vencida: A10; todos satisfeitos: A09 |
| P06-A09 — SI / AU | Sob parecer residual e decisão CO, registrar atomicamente OS e origem Cancelada com justificativa e histórico, sem indicar resolução. | Sucesso: A11; falha: A10 (sem estado terminal) |
| P06-A10 — SI / AU | Registrar Suspensa com motivo, condição de retomada e CO responsável; se cancelamento não apurado, encaminhar a P03; não alterar estado terminal. | E05; P03-E01 quando necessário apurar cancelamento |
| P06-A11 — SI / AU, envio | Disponibilizar desfecho ao RC; AD registra comunicação complementar se utilizada. | E03 |
| P06-E03 — Integra / fim | OS Concluída ou Cancelada, origem e histórico atualizados. | Sem reabertura automática |
| P06-E04 — Integra / fim com retorno | OS Retrabalho, não encerrada. | P03-E01 |
| P06-E05 — Integra / fim pendente | OS Suspensa ou Pendente de confirmação; sem espera ativa. | P06-E01 para manifestação válida ou retomada de validação; P03-E01 para intervenção/disposição |

Os eventos finais acima delimitam o encerramento da instância. As exceções transversais da seção 4.3.1 são aplicáveis a todos os checkpoints do processo.

## 4.3.9 Integração e informações compartilhadas

| Origem e destino | Condição e dados | Resultado |
| --- | --- | --- |
| P01-A09 / P03-E01 | Solicitação aprovada, contrato vigente, prioridade, local, responsável e origem única. | OS Aberta, solicitação Em atendimento. |
| P02-A11 / P03-E01 | Ocorrência liberada, plano+ciclo, escopo, data, contrato, prioridade e responsável. | OS Aberta, ocorrência Liberada. |
| P03-A06 / P04-E01 | Material indisponível, especificação e quantidade autorizadas, ID OS/necessidade, sem compromisso equivalente. | Aquisição Aberta, OS Suspensa; chamada condicional. |
| P04-A11/A12 / P03-E02 | Resultado publicado, quantidade conferida, saldo, pedido e compromisso. | P03-A07 avalia uso; se episódio acabou, revisão CO conforme DC12. |
| P03-A09 / P05-E01 | Incapacidade interna, escopo autorizado, ID OS/necessidade, responsável de acompanhamento. | Contratação Aberta, OS Suspensa; chamada condicional. |
| P05-A11/A12 / P03-E03 | Resultado publicado, relatório, escopo executado, pendência e compromisso. | P03-A13 verifica etapa; se episódio acabou, revisão CO conforme DC12. |
| P03-A14 / P06-E01 | Relatório íntegro, versão, recursos, testes, evidências ou proposta justificada de cancelamento, sem execução/compromisso impeditivo. | OS Aguardando validação técnica. |
| P06-A03 / P03-E01 | Parecer desfavorável, estado residual inseguro ou discordância válida, versão e motivo. | OS Retrabalho, mesma origem e ID. |
| P06-A07/A09 / origem | Critérios de D05/D06 satisfeitos, parecer, confirmação quando aplicável, justificativa se cancelamento. | Atualização de OS, solicitação/ocorrência e histórico conjuntamente; sem novo P01/P02. |
| P06-A06/A10 / P06 ou P03 | Pendência, causa, versão e condição objetiva; manifestação válida ou fato novo. | Retomada única conforme DC12; pedido de cancelamento não apurado encaminhado a P03. |

Uma solicitação aprovada ou ocorrência liberada origina exatamente uma OS, de origem exclusiva e imutável. Duplicata confirmada aponta à solicitação principal; não cria OS. Plano+ciclo identifica ocorrência; reprogramar mantém data original e ID. Se ciclo anterior equivalente estiver aberto, o próximo fica pendente; CO decide pertinência após disposição do anterior. Não gerar ciclos atrasados em massa. Uma nova falha após resolução é nova demanda, não reabertura da OS terminal. Solicitação rejeitada somente reapresentada com novas informações e vínculo histórico. Cada necessidade tem identificador único por OS, tipo e etapa; tentativa anterior terminal não é reutilizada como nova formalização. CO autoriza nova tentativa somente se necessidade persistir, fato novo existir e compromisso anterior estiver esclarecido. Resultados e mensagens são publicados/consumidos uma vez por referência; gravação incerta é reconciliada, não repetida como ato externo.

| Informação | Conteúdo essencial e autoridade |
| --- | --- |
| Cliente, contrato, edificação, ambiente e equipamento | ID, vigência, cobertura, representantes/autorizadores, local; AD mantém cadastro, CO avalia e TE consulta. |
| Solicitação, plano e ocorrência | Protocolo, relato, vínculo principal, prioridade, decisão; plano+ciclo, frequência, datas, escopo e situação. RC informa demanda; CO avalia/planeja; SI registra. |
| OS, necessidade e disponibilidade | ID, origem, etapa, escopo, responsável, estado, diagnóstico, quantidade, fonte e data; TE identifica, CO autoriza, SI mantém vínculo. |
| Aquisição/contratação e autorização | ID necessidade/tentativa, proposta e versão, escopo, valor/validade, cobertura, CC identificado, decisão, pedido, agenda, comunicação, quantidade/resultado, compromisso residual. AD registra, CC autoriza extra, CO aprova necessidade/opção, TE confere. |
| Relatório, parecer, confirmação e histórico | Versão, testes, evidência, atividades e recursos, estado residual, parecer CO, manifestação RC identificada, data e referência; TE registra execução, AD registra comunicações, SI preserva histórico. |
| Episódio e pendência | ID do episódio, OS/registro, versão, causa, responsável, vencimento, condição de retomada, referência de mensagem/retorno e disposição. SI registra sob decisão autorizada; CO coordena. |

## 4.3.10 Interações externas e suporte ao processo

| Mensagem | Origem e destino | Conteúdo e referência |
| --- | --- | --- |
| M01 | Cliente RC para Integra | Demanda identificada, P01-E01/A02. |
| M02 | Integra AD para RC | Pedido de complemento, P01-A04. |
| M03 | RC para Integra | Complemento ou retirada, P01-E02; retirada também nos checkpoints. |
| M04 | Integra para RC | Decisão P01-A11 e orientação emergencial P01-A03/P03-A04. |
| M05 | Integra CO para RC | Proposta de agenda/acesso, alteração e programação, P02-A04/A07/A11. |
| M06 | RC para Integra | Acesso, resposta de agenda, P02-E04. |
| M07 | Integra AD para FM | Consulta de orçamento P04-A02. |
| M08 | FM para Integra | Orçamento e disponibilidade P04-E02. |
| M09 | Integra AD para CC; CC para Integra (duas mensagens) | Pedido de autorização extra e manifestação P04/P05-A04/E03. |
| M10 | Integra AD para FM; FM para Integra (mensagens distintas) | Pedido, confirmação, entrega, complemento, disposição P04-A06/E04/E05/A09/A10/E07. |
| M11 | Integra AD para PE | Consulta de proposta P05-A02. |
| M12 | PE para Integra | Proposta, capacidade, prazo P05-E02. |
| M13 | Integra AD para PE | Contratação condicionada, agenda, solicitação de complemento/disposição P05-A06/A13/A10. |
| M14 | PE para Integra | Confirmação de contratação P05-E04, relatório/impedimento P05-E05, esclarecimento P05-E07/E08. |
| M15 | Integra AD/SI para RC | Pedido de confirmação do resultado, pendência ou desfecho P06-A04/A06/A11; comunicação de proposta de cancelamento P06-A08. |
| M16 | RC para Integra | Confirmação expressa, discordância ou retirada P06-E02 e checkpoints P03/P06. |
| M17 | Integra AD para PE | Liberação expressa CO de início/complemento, P05-A15; referência da contratação, versão, escopo e data. |

P05: dentro da Integra, D05 segue para A15 e E05; no pool PE, a recepção de M17 inicia A08, que termina enviando M14. Não há fluxo de sequência de A08 para E05. O evento E05 pode ocorrer por prazo sem que o prestador tenha concluído. A confirmação de contratação (E04) não autoriza início. O complemento de A13 retorna à autorização de início A07/D05. O FM realiza entrega externamente; AD registra mensagem/documento e TE confere o material. Mensagens de ida e volta são distintas, correlacionadas ao registro e tentativa. O cliente é um pool, com RC e CC como papéis; os parceiros não precisam acessar o SGMP. As telas preliminares são indicadas por processo, sem integração externa real.

## 4.3.11 Ciclo de vida dos registros

A autoridade indicada decide ou registra o fato correspondente; SI efetiva a mudança sem substituir decisão humana. Estados terminais não reabrem por resposta tardia. Pendência encerra episódio, mas não encerra necessariamente registro. Falha de gravação mantém o último estado confirmado; as disposições e a reconciliação seguem as exceções transversais.

### Solicitação de manutenção

| Transição | Autoridade e condição |
| --- | --- |
| Inexistente → Recebida | SI sob submissão RC ou registro AD identificado; dados mínimos, P01-A02. |
| Recebida → Aguardando complemento | CO identifica insuficiência; AD solicita, P01-A04. |
| Aguardando complemento → Recebida | CO avalia complemento suficiente, P01-A03. |
| Recebida/Aguardando complemento → Rejeitada | CO avalia e justifica, P01-A07. |
| Recebida → Duplicada | CO confirma falha aberta e vincula principal, P01-A08. |
| Recebida → Em atendimento | CO aprova, SI cria/recupera OS única, P01-A09. |
| Recebida/Aguardando complemento → Cancelada | CO justifica retirada antes da OS, P01-A10. |
| Em atendimento → Resolvida | CO valida, RC confirma versão vigente, SI conclui, P06-A07. |
| Em atendimento → Cancelada | CO valida residual e justifica cancelamento, P06-A09. |

Resolvida, Rejeitada, Duplicada e Cancelada são terminais. Duplicada consulta a principal por referência. Protocolo pendente conserva estado não terminal e motivo; não existe aprovação sem OS.

### Ordem de serviço

| Transição | Autoridade e condição |
| --- | --- |
| Inexistente → Aberta | CO libera; SI cria OS com origem única e responsável, P01-A09/P02-A11. |
| Aberta/Suspensa/Retrabalho → Em execução | TE após liberação CO e todas as condições de P03-D10; P03-A11. |
| Aberta/Em execução/Retrabalho/Suspensa → Suspensa | SI registra impedimento/necessidade autorizada, P03-A06/A09/A15; sem nova ação insegura. |
| Aberta/Em execução/Suspensa/Retrabalho → Aguardando validação técnica | CO encaminha relatório ou proposta apurada, P03-A14. |
| Aguardando validação técnica → Aguardando confirmação | CO aprova tecnicamente corretiva, AD solicita confirmação, P06-A04. |
| Aguardando confirmação → Pendente de confirmação | SI registra ausência de resposta/decisão válida, P06-A06. |
| Pendente de confirmação → Pendente de confirmação | CO revisa sem novo fato, sem nova espera, DC09. |
| Aguardando confirmação/Pendente de confirmação → Aguardando validação técnica | CO reavalia parecer inválido sem nova intervenção, P06-A02. |
| Aguardando validação técnica/Aguardando confirmação/Pendente de confirmação → Retrabalho | CO identifica reprovação/inconclusão ou discordância, P06-A03. |
| Aguardando validação técnica/Aguardando confirmação/Pendente de confirmação → Suspensa | SI registra pendência, prazo interno vencido ou apuração de cancelamento, P06-A10 ou P03-A15. |
| Aguardando validação técnica → Concluída | CO valida preventiva; SI verifica D05 e grava A07. |
| Aguardando confirmação/Pendente de confirmação → Concluída | CO valida e RC confirma versão vigente da corretiva; SI verifica D05 e grava A07. |
| Aguardando validação técnica → Cancelada | CO valida estado residual e justifica; D06 e A09, sem execução/compromisso impeditivo. |

Concluída e Cancelada são terminais distintos. Diagnóstico não invasivo pode ocorrer antes de Em execução; reparo só após D10. Pendente de confirmação não significa resolução; suspensão preserva causa e condição de retomada. P06-A02 registra Aguardando validação técnica quando reavaliar parecer; se aprovar corretiva, A04 solicita nova confirmação. Se confirmação tardia já válida com parecer vigente, D04/D05 levam diretamente à conclusão.

### Solicitações de aquisição e de contratação

| Transição | Autoridade e condição |
| --- | --- |
| Inexistente → Aberta | CO autoriza necessidade; SI cria P03-A06/A09. |
| Aberta → Em cotação | AD consulta parceiro, P04/P05-A02. |
| Aberta → Atendida (somente aquisição) | TE confirma disponibilidade integral, AD registra P04-A11 sem pedido. |
| Em cotação → Aguardando autorização | AD solicita extra, P04/P05-A04. |
| Em cotação/Aguardando autorização → Em atendimento | AD formaliza após D04, A06; contratação não autoriza início externo. |
| Em atendimento → Atendida | TE confere integralmente; AD publica P04/P05-A11. |
| Aberta/Em cotação/Aguardando autorização/Em atendimento → Não atendida | AD registra impedimento, recusa, prazo ou resultado insuficiente; A12, após A10 se compromisso existente/incerto. |
| Aberta/Em cotação/Aguardando autorização/Em atendimento → Cancelada | Retirada expressa registrada pelo AD, A12; após A10 se compromisso existente/incerto. |

Atendida, Não atendida e Cancelada são terminais. Compromisso residual é atributo impeditivo da tentativa, não aprovação, pagamento ou estado ativo de espera. Recebimento parcial ou execução parcial é preservado. Solicitação terminal não é reaberta por resposta tardia; nova tentativa depende de DC07/DC12.

### Plano e ocorrência preventiva

Plano ativo ou desativado sob decisão CO. Ocorrência Programada quando data viável (P02-A05), Pendente quando impedimento (A09), Liberada quando vinculada a OS (A11), Cancelada quando retirada/inelegível sem OS (A07) ou OS cancelada (P06-A09), Concluída quando OS preventiva concluída (P06-A07). Programada e Pendente podem ser reprogramadas na mesma ocorrência; Liberada mantém vínculo e reprograma por P03. Concluída e Cancelada são terminais. Próximo ciclo tem chave própria; não depende de criar outra OS para a mesma ocorrência.

## 4.3.12 Decisões complementares revisadas

| Código | Definição | Situação |
| --- | --- | --- |
| DC01 | Prazo único de resposta, sem lembrete ou extensão automática; data acordada para entrega/execução; decisão interna vencida encerra episódio sem aprovação. | Simplificada; valores de cinco e dois dias úteis mantidos como proposta. |
| DC02 | CO verifica cobertura; CC identificado autoriza adicional específico antes de formalizar; cobertura incerta exige autorização; mudanças exigem nova autorização. | Mantida, com verificação anterior à formalização. |
| DC03 | Uma OS por origem; duplicata vinculada, reprogramação/retrabalho preservam ID. | Mantida. |
| DC04 | Emergencial: risco imediato; Alta: comprometimento grave/interrupção importante sem risco imediato; Normal: demais. Orientação de segurança na triagem, intervenção só com OS e aprovação. | Mantida. |
| DC05 | CO define frequência em dias/meses, referência, tolerância, janela; mês sem dia correspondente usa último dia. Reprogramar mantém ciclo; atraso não gera duplicatas. | Mantida; verificação consolidada em P02. |
| DC06 | Disponibilidade informada por quantidade, local, fonte, data; TE confere. Sem estoque avançado. | Mantida. |
| DC07 | Até dois parceiros por tentativa; um prazo por resposta, um complemento no prazo restante. Nova tentativa exige autorização e compromisso anterior esclarecido. | Simplificada; sem extensão automática. |
| DC08 | Pendência encerra episódio; CO retoma com fato novo/plano revisto. Sem revisão automática periódica, contador de devoluções ou repetição do mesmo reparo sem avanço. | Adotada conforme arquitetura; substitui mecanismo de checkpoints repetidos. |
| DC09 | Confirmação expressa de RC para versão vigente; silêncio não resolve. Resposta tardia segue correlação DC12. | Adotada conforme arquitetura, RN15 intacta. |
| DC10 | Cancelamento administrativo distinto de resolução; justificar e validar estado residual, apurar compromissos e comunicar RC; silêncio isolado não é motivo. | Adotada pela arquitetura, sem alterar RN14/RN15/RN17. |
| DC11 | CO valida, TE executa; não se cria substituto de CO. AD registra, não autoriza pelo cliente. RC acessa apenas sua organização; CC pode acumular RC se designado. | Adotada conforme arquitetura; mantém permissões do modelo. |
| DC12 | Integração interna por registros, P04/P05 condicionais. Um episódio P03/P06 ativo por OS, uma tentativa por necessidade; resposta correlacionada e consumida uma vez. | Precisão técnica acrescentada para impedir duplicidade. |

As orientações explícitas da arquitetura são adotadas nesta revisão. Os parâmetros de prazo, escolha de até dois parceiros e complemento único são convenções operacionais propostas; a periodicidade concreta e a forma de identificação de autorizadores dependem de dados do contrato/plano. A distribuição entre integrantes não é definida. A regra de exclusividade do episódio e a correlação de respostas detalham DC12 sem introduzir integração externa.

### Regras de negócio de referência (redação preservada)

| Código | Regra de negócio |
| --- | --- |
| RN01 | Os atendimentos devem estar vinculados a uma edificação atendida por contrato de manutenção vigente. |
| RN02 | Toda solicitação deve identificar o solicitante, o local da ocorrência e o problema apresentado. |
| RN03 | As solicitações devem ser avaliadas pelo coordenador de manutenção antes da aprovação ou rejeição do atendimento. |
| RN04 | A prioridade deve considerar os riscos à segurança, o comprometimento das instalações e o impacto sobre as atividades do cliente. |
| RN05 | Toda intervenção de manutenção deve estar vinculada a uma ordem de serviço. |
| RN06 | Uma ordem de serviço pode ser originada por uma solicitação corretiva ou por uma manutenção preventiva programada. |
| RN07 | Toda ordem de serviço deve possuir um responsável definido pela organização. |
| RN08 | Situações de risco imediato à segurança devem receber prioridade emergencial, podendo envolver o isolamento da área afetada. |
| RN09 | A aquisição de materiais deve estar associada a uma necessidade de manutenção identificada e autorizada pelo coordenador. |
| RN10 | Serviços especializados devem ser contratados quando a equipe interna não possuir capacidade técnica, recursos ou equipamentos adequados. |
| RN11 | Despesas adicionais não contempladas pelo contrato dependem de autorização do cliente antes da formalização da aquisição ou contratação. |
| RN12 | A execução pode ser suspensa quando depender de materiais, autorizações, condições de segurança ou serviços externos ainda indisponíveis. |
| RN13 | A conclusão de uma intervenção deve ser acompanhada de registro das atividades realizadas e dos resultados obtidos. |
| RN14 | O encerramento da ordem de serviço depende da validação técnica do coordenador de manutenção. |
| RN15 | O encerramento definitivo de um atendimento corretivo também depende da confirmação da resolução pelo representante do cliente. |
| RN16 | Se a intervenção não resolver o problema ou não for aprovada tecnicamente, a ordem de serviço deve retornar para tratamento das pendências. |
| RN17 | Solicitações rejeitadas e atendimentos cancelados devem possuir justificativa registrada. |
| RN18 | As informações das manutenções realizadas devem permanecer disponíveis no histórico da edificação ou do equipamento correspondente. |

## 4.3.13 Correspondência de identificadores e revisão

Identificadores não listados como removidos permanecem válidos, embora sua redação ou responsabilidade possa ter sido ajustada. Os códigos retirados não devem ser reutilizados.

| Anterior | Revisado | Tratamento |
| --- | --- | --- |
| P01-A01 | P01-E01, P01-A02 | Agrupamento ou substituição funcional |
| P01-A05 | P01-A03 | Agrupamento ou substituição funcional |
| P01-A06 | P01-A03 | Agrupamento ou substituição funcional |
| P01-D02 | P01-D01 | Agrupamento ou substituição funcional |
| P01-D03 | P01-D01 | Agrupamento ou substituição funcional |
| P01-D04 | P01-D01 | Agrupamento ou substituição funcional |
| P02-D02 | P02-A03 | Agrupamento ou substituição funcional |
| P02-D04 | P02-D03 | Agrupamento ou substituição funcional |
| P02-A10 | P02-A04, P02-D03 | Agrupamento ou substituição funcional |
| P02-D05 | P02-D03 | Agrupamento ou substituição funcional |
| P02-A12 | P02-A11 | Agrupamento ou substituição funcional |
| P03-A03 | P03-A02 | Agrupamento ou substituição funcional |
| P03-A10 | P03-A15 | Agrupamento ou substituição funcional |
| P03-D08 | P03-A15, P03-E05 | Agrupamento ou substituição funcional |
| P04-A05 | P04-E03, P04-D03 | Agrupamento ou substituição funcional |
| P04-A07 | P04-E04 | Agrupamento ou substituição funcional |
| P04-D05 | P04-E04 | Agrupamento ou substituição funcional |
| P04-A13 | P04-A11, P04-A12 | Agrupamento ou substituição funcional |
| P05-A05 | P05-E03, P05-D03 | Agrupamento ou substituição funcional |
| P05-A14 | P05-A11, P05-A12 | Agrupamento ou substituição funcional |
| P06-A05 | P06-E02, P06-D04 | Agrupamento ou substituição funcional |

Novos identificadores: P01-E04 (fim pendente); P02-E04 (resposta de acesso ou prazo); P03-D10 (guarda antes da execução); P05-A15 (envio de liberação de início); P04-E07 e P05-E07 (retorno de disposição ou prazo); P05-E08 (confirmação de complemento ou prazo). P05-A08 é mantida como atividade externa, sem sequência entre pools. P04/P05-D04 e P06-D05 agora antecedem os atos irreversíveis.

### Revisão de consistência

Seis processos, objetivos distintos e OS central; P04/P05 permanecem opcionais. As tabelas incluem alternativas de recusa, atraso, falha de registro, retirada, segurança, indisponibilidade, retorno técnico e ausência de confirmação. As decisões vencidas têm saída explícita pela tabela transversal; nenhuma espera é aprovação. A revisão de referências locais e correspondência de identificadores não substitui a futura validação comportamental de BPMN. Não são incluídos modelos, requisitos formais, protótipos ou traces.

Fontes internas: trabalho_gpn-1(1).pdf, seções 3 e 4.3; 01_Modelo_de_Negocio(2).docx; 01_Base_de_Conhecimento(2).md; versão anterior de 02_Base_de_Processos.md e 02_Especificacao_de_Processos.docx; orientações de revisão da arquitetura. A base anterior ainda indica contexto em revisão; prevalece a aprovação informada pelo grupo.
