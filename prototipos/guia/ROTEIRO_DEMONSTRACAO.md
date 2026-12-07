# Roteiro de demonstração · SGMP da Integra

Abra o protótipo conforme as [instruções de execução](INSTRUÇÃO_EXECUÇÃO.md#como-executar). Use **Restaurar demonstração → Restaurar dados** antes de S01 e entre cenários que reutilizam registros ou alteram o relógio. Na troca de perfil, reabra o mesmo ID pelo menu do novo participante.

Apresente S01 de ponta a ponta. Para complementar, S02 mostra a preventiva com liberação agendada e S08 mostra como a equipe apura uma retirada antes do cancelamento. Acompanhe os mesmos IDs até o histórico.

## S01 · Jornada corretiva completa

Na base restaurada, a nova solicitação gera SOL-001 e a aprovação vincula OS-001.

| Passo | Perfil e tela | Dados e ação | Resultado esperado |
| --- | --- | --- | --- |
| 1 | Camila · T01/T02/T04 | Entre como cliente do Centro Comercial Aurora. Em **Nova solicitação**, escolha o sanitário térreo, torneira T-01, e digite “Torneira do sanitário térreo gotejando”. Envie. | SOL-001 **Recebida**. |
| 2 | Marina · T03/T04 | Abra SOL-001 e a aba **Avaliação**. Marque demanda pertinente e coberta, dados suficientes, sem duplicidade, sem risco imediato e impacto leve. Selecione Rafael e fundamente com o contrato vigente e o relato. Clique em **Registrar avaliação**. | Avaliação registrada e prioridade **Normal**. |
| 3 | Marina · T04 | Use **Aprovar e gerar OS**, depois **Confirmar aprovação**. | OS-001 **Aberta** e SOL-001 **Em atendimento**. |
| 4 | Marina · T08 | Abra a ordem vinculada. Verifique o contrato e os impedimentos, confirme Rafael e informe o escopo “Ajustar a vedação e testar a estanqueidade”. Libere a etapa. | Mesma OS **Aberta**, com etapa liberada. |
| 5 | Rafael · T07/T08 | Abra a ordem e a aba **Diagnóstico**. Informe acesso liberado, segurança verificada, material disponível, sem serviço especializado. Registre uma vedação do kit e o diagnóstico de gotejamento leve. | Diagnóstico e recursos registrados. |
| 6 | Rafael · T08 | Em **Execução e relatório**, inicie a etapa. Registre resultado Terminado, ajuste da vedação, uma vedação usada, teste de estanqueidade e evidência “Teste sem gotejamento”. | OS **Em execução** com relatório v1. |
| 7 | Marina · T08/T12 | Em **Execução e relatório**, clique em **Consolidar e encaminhar** para abrir a validação. Em **Relatório e parecer**, selecione Favorável, verifique escopo, testes, evidência e segurança e registre o fundamento. | **Aguardando validação técnica**, com parecer favorável v1. |
| 8 | Júlia · T11/T12 | Abra a OS em **Validação**. Em **Confirmação**, informe canal “E-mail simulado”, referência “Envio demonstrativo 01” e mensagem pedindo confirmação da resolução. | **Aguardando confirmação**, com pedido vinculado à v1. |
| 9 | Camila · T11/T12 | Abra **Confirmações** e selecione **Confirmar resolução** para a v1. Registre a manifestação. | Manifestação registrada. A OS continua **Aguardando confirmação**. |
| 10 | Marina · T11/T12 | Abra **Confirmação**, selecione **Verificados**, registre o fundamento, clique em **Registrar avaliação da manifestação** e depois em **Confirmar avaliação**. | O sistema abre o **Histórico**. A OS fica **Concluída**, a solicitação fica **Resolvida** e o evento de encerramento é registrado. |
| 11 | Marina e Camila · T13/T08/T04 | Consulte os mesmos IDs no histórico e na solicitação. Para observar o isolamento, selecione Bruno e tente abrir os IDs do Aurora. | Estados coerentes nas vistas. Bruno só consulta os registros da própria organização. |

## S02 · Manutenção preventiva

Use a base inicial da demonstração. Em cada troca de perfil, volte ao ID indicado pelo menu correspondente.

| Passo | Perfil e tela | Ação e resultado esperado |
| --- | --- | --- |
| 1 | Marina · T05/T06 | Em **Planos**, abra **PL-01** e salve os parâmetros iniciais. A referência de 31/10 e a frequência mensal recuperam **OC-01**, de 30/11/2026. |
| 2 | Marina · T06 | Em **Ocorrência e agenda**, marque **Indispensável, requer manifestação** e registre as condições. Prepare uma proposta com prazo em 23/11/2026 às 17h. Programação e liberação ficam bloqueadas enquanto o acesso não estiver confirmado. |
| 3 | Júlia · T06 | Em **Comunicação** da OC-01, registre o envio da proposta com canal e referência. |
| 4 | Camila · T06 | Em **Agenda preventiva → OC-01 → Comunicação**, responda **Disponível** e registre o conteúdo. |
| 5 | Marina · T06 | Volte à OC-01, confira a manifestação e selecione **Programar**. A ocorrência fica **Programada**, com data de liberação em 30/11 e o episódio de programação encerrado. |
| 6 | Marina · T15/T06 | Em **Pendências**, avance para 30/11/2026 às 08h. Abra OC-01, registre novamente as condições de agenda e selecione **Liberar OS**. A mesma ocorrência fica **Liberada** e recebe uma única OS **Aberta**. Voltar à OC-01 e usar **Recuperar OS vinculada** abre a mesma ordem. |
| 7 | Rafael · T08 | Registre diagnóstico com acesso liberado, condição segura, recursos disponíveis e sem necessidade de serviço especializado. Inicie a etapa e registre resultado **Terminado**, atividades, testes e evidência. |
| 8 | Marina · T08/T12 | Consolide o relatório, selecione **Favorável**, marque as verificações e fundamente o parecer. A OS e a OC-01 ficam **Concluídas**. Confira os eventos no histórico. |

Para testar a reprogramação, altere início, fim e horário da OC-01 para 01/12 às 08h–12h antes da liberação, informe o motivo e programe. O ID, o ciclo 2026-11 e a data original 30/11 permanecem. Para testar o ciclo anterior aberto, entre em **PL-02 → Ocorrência e agenda → Calcular próximo ciclo**. A nova ocorrência fica **Pendente** enquanto OC-02 estiver aberta.

## S03 · Aquisição com extra autorizado

| Passo | Perfil | Dados e ação |
| --- | --- | --- |
| 1 | Rafael | Abra **Dependências → Materiais → AQ-020**. Em **Necessidade**, confirme que nenhuma das duas vedações está disponível e registre a evidência. |
| 2 | Júlia | Em **Propostas**, consulte FM-01 e FM-02, com resposta até 23/11/2026 e decisão até 25/11. Registre as propostas **PROP-1**, R$ 80,00, e **PROP-2**, R$ 100,00, ambas na versão 1, viáveis, válidas até 23/11 e com entrega em 25/11. Mantenha o escopo da necessidade. |
| 3 | Marina | Selecione **PROP-1**, marque cobertura **Extra** e registre o fundamento. |
| 4 | Júlia | Em **Autorização**, solicite ao CC-01, Helena Nunes, referência **AUT-001** e prazo 23/11. Registre **Autorização expressa** com a referência, versão, escopo e valor da PROP-1, validade 23/11 e evidência do contato. |
| 5 | Marina e Júlia | Marina avalia a manifestação com as verificações marcadas. Júlia abre **Pedido**, formaliza **PED-020** com **Envio confirmado** e registra a confirmação, com entrega acordada para 25/11. |
| 6 | Marina e Júlia | Marina avança o relógio em **Pendências** para 25/11 às 08h. Em **Recebimento**, Júlia registra o documento de entrega relativo a PED-020, com duas unidades. |
| 7 | Rafael e Júlia | Rafael confere duas unidades adequadas, em **un**, com evidência. Júlia publica **Atendida**. O resultado aparece na **OS-020 → Recursos**. |
| 8 | Rafael | Na OS-020, confira o retorno como **Suficiente**, com acesso liberado e segurança verificada. Em **Execução e relatório**, inicie a etapa. A ordem passa a **Em execução**. |

## S04 · Serviço especializado com liberação expressa

1. Abra **Dependências → Serviços especializados → CS-030**. Marina confirma a insuficiência interna em **Necessidade**.
2. Júlia consulta PE-01 e PE-02 até 23/11 e registra duas propostas viáveis para 25/11, válidas até 23/11. Use **PROP-1** por R$ 350,00 e **PROP-2** por R$ 420,00. Marina seleciona PROP-1 como **Extra**. Júlia solicita e registra a autorização expressa de CC-01, e Marina avalia.
3. Júlia formaliza **CTR-030** na aba **Contratação** e registra confirmação para 25/11. Em **Agenda e resultado**, o recebimento do relatório ainda está bloqueado.
4. Ainda com o relógio em 16/11, Marina registra acesso liberado, segurança, recursos disponíveis e material suficiente. Registra a liberação expressa v1 para a data acordada. Júlia registra **M17-030** com **Envio confirmado**, versão 1, escopo e evidência.
5. Marina avança o relógio para 25/11 às 08h. Júlia registra o relatório externo correlacionado a M17-030. Rafael confere o escopo integral, a condição segura e a evidência. Júlia publica **Atendida**.
6. Rafael confere o retorno em **OS-030 → Recursos**. Como a etapa é exclusivamente externa, a OS recebe o relatório a partir da conferência. Marina consolida e encaminha para **Aguardando validação técnica**.

## S05 · Recusa de extra

Repita o S03 até **Aguardando autorização**. Júlia registra **Recusa expressa** de CC-01 com evidência. Marina avalia a manifestação. Em **Pedido**, Júlia encontra **Formalizar** desabilitado e a mensagem **Despesa não autorizada**. Na aba **Apuração e histórico**, publica a disposição. A aquisição fica **Não atendida**, e a OS-020 permanece **Suspensa** após a conferência de retorno insuficiente.

## S06 · Retrabalho na OS-040

1. Marina abre **Validação → OS-040**. Em **Relatório e parecer**, registra **Reprovado** com o fundamento de que o teste v1 foi inconclusivo.
2. Rafael abre **Ordens → OS-040 → Execução e relatório** e verifica o bloqueio de **Iniciar etapa**. Marina volta à aba **Coordenação** e libera o plano revisto com fato novo, escopo e responsável.
3. Rafael refaz o diagnóstico, inicia a etapa e registra **Terminado** com teste e evidência. A ordem recebe relatório **v2**, com v1 preservada.
4. Marina consolida o relatório e emite parecer favorável. Júlia solicita confirmação da v2. Camila confirma a resolução e Marina avalia. A **OS-040** fica **Concluída** e **SOL-040**, **Resolvida**.

## S07 · Confirmação tardia na OS-050

1. Como Marina, em **Pendências**, avance o relógio para **23/11/2026 às 17h01**. A OS-050 fica **Pendente de confirmação** e SOL-050 permanece **Em atendimento**.
2. Camila abre **Confirmações → OS-050** e confirma a resolução da v1. Como alternativa, Júlia pode registrar o contato externo identificado em **Pendências** com tipo **M16-H**, versão **1** e representante **RC-01**.
3. Marina abre **Pendências → OS-050**, fundamenta a compatibilidade de versão, vigência e pertinência e usa **Reservar episódio e avaliar**. Analisa a manifestação em T12. O desfecho usa a mesma OS e o mesmo protocolo.

## S08 · Retirada e cancelamento na OS-060

1. Camila registra retirada em **Meus atendimentos → OS-060**. Marina abre a ordem, usa **Suspender e apurar retirada** e registra a condição de segurança. Rafael registra o estado residual como **Seguro** e a execução como **Interrompida ou não iniciada**.
2. Júlia abre **Dependências → Materiais → AQ-060 → Apuração e histórico**. Registra a apuração pela referência **PED-060**, com prazo e evidência. Confirma a disposição com compromisso **Esclarecido** e publica a disposição à OS. Antes disso, o compromisso incerto bloqueia o encaminhamento ao cancelamento.
3. Marina abre **Pendências → OS-060**, retoma e encaminha a proposta apurada e registra **Seguro e apurado** em T12. Júlia registra a comunicação do cancelamento. A OS-060 e SOL-060 ficam **Canceladas**.

## S09 · Cadastros, complementos e falhas

| Subcaso | Ação e resultado esperado |
| --- | --- |
| Cadastro e permissão | AD cria equipamento no vínculo ED-03. CT-03 aparece vencido. RC registra solicitação para o novo equipamento, mas a guarda contratual bloqueia a aprovação pelo CO. TE consulta apenas locais ou contratos vinculados às suas ordens. |
| Complemento | RC tenta enviar uma solicitação sem relato. Corrige o erro junto ao campo e envia. CO registra dados insuficientes, AD solicita complemento uma vez, com prazo. RC envia informação insuficiente e CO mantém a espera. RC completa dentro do prazo e CO recupera **Recebida**. Em teste independente, avance o relógio após o prazo e registre a rejeição motivada. |
| Duplicidade ou retirada | CO vincula uma solicitação duplicada a um protocolo do mesmo cliente e local. Em outra solicitação, RC registra retirada antes da OS e CO registra **Cancelada** com justificativa. |
| Falha de gravação | Camila confirma a v1 da OS-050. Em T15, prepare **Gravação antes do desfecho** para OS-050. Marina avalia em T12. OS e origem preservam os estados. Júlia reconcilia a mesma referência e Marina retoma e avalia novamente. |
| Falha de comunicação | Com a base restaurada, confirme a OS-050 e prepare **Comunicação após o desfecho**. Marina avalia. OS e origem guardam o desfecho confirmado. Júlia reconcilia a comunicação em T15. |
| Falha de apuração | Em T15, prepare **Falha da apuração** na AQ-060. Júlia registra a tentativa de disposição em T10. O último estado permanece visível, com publicação bloqueada até a reconciliação. |
