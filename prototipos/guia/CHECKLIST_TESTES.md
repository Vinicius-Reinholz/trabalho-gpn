# Checklist dos testes realizados · SGMP da Integra

A tabela consolida os resultados registrados nas entregas dos módulos. As verificações anteriores foram feitas com Playwright no Chrome e usaram o arquivo local do protótipo. A numeração dos itens de aceitação foi preservada.

## Verificação desta entrega

| Teste | Resultado observado no Chrome com Playwright |
| --- | --- |
| Abertura local e perfis | **Aprovado.** O arquivo `prototipo/index.html` abriu a seleção com os quatro papéis. |
| Campo obrigatório | **Aprovado.** O envio sem relato sinalizou o campo e preservou o local selecionado. O envio corrigido gerou SOL-001 como **Recebida**. |
| S01 de ponta a ponta | **Aprovado.** Os quatro papéis percorreram a aprovação, a execução, o relatório v1, o parecer e a confirmação. A avaliação final levou ao histórico. OS-001 ficou **Concluída** e SOL-001 ficou **Resolvida**. |
| Isolamento, persistência e restauração | **Aprovado.** Bruno teve o acesso direto a SOL-001 recusado e consultou a própria OS-090. SOL-001 continuou resolvida após recarregar. A restauração voltou à seleção de perfis e removeu a solicitação criada no teste. |

## Checklist de aceitação consolidado

| Item | Verificação | Resultado registrado |
| --- | --- | --- |
| 1 | T01 possui quatro perfis; troca conserva dados; reset restaura cenário inicial; dois RC podem ser selecionados | Aprovado. Quatro papéis, dois clientes demonstrativos, troca com dados preservados e reset confirmado. |
| 2 | Navegação autorizada funciona por lista, detalhe, origem, dependência, validação e histórico; links indevidos negam acesso | Aprovado nas rotas percorridas. T04/T08/T10/T12/T14 com permissões verificadas. |
| 3 | AD cria cadastro vinculado; contrato vencido/vínculo inválido impede liberação/formalização | Parcial. Cadastro vinculado e aprovação bloqueada em local com CT-03 vencido. Combinações adicionais de formalização com contrato alterado ficaram sem teste. |
| 4 | Solicitação incompleta não é gravada; dados preservados; completa gera protocolo único | Aprovado. Relato ausente manteve o local selecionado e exibiu erro junto ao campo. Correção gerou protocolo. |
| 5 | CO avalia prioridade e responsável, aprova elegível; repetir recupera OS; duplicada/rejeitada/retirada corretas | Aprovado. Avaliação, geração e recuperação da mesma OS, duplicidade, rejeição por prazo e retirada antes da OS. |
| 6 | Complemento insuficiente antes do prazo mantém espera; suficiente volta Recebida; vencimento não aprova | Aprovado. Complemento insuficiente, suficiente e vencimento observados. |
| 7 | RC consulta somente registros próprios, estados distintos e duplicata por vínculo | Aprovado nas organizações de teste. Isolamento da agenda e das OS, vínculo da duplicata e estados distintos. |
| 8 | Plano/ciclo único, último dia de mês, ciclo anterior aberto impede duplicata | Aprovado. Último dia do mês, ciclo recuperado e bloqueio por ciclo anterior aberto. |
| 9 | Programada futura, reprogramação mantém ciclo/data original, sem acesso não libera; janela atual gera OS única | Aprovado. Reprogramação preservou ID/ciclo/data original, ausência de acesso bloqueou e a liberação recuperou a mesma OS. |
| 10 | CO libera etapa, TE vê atribuição; retrabalho sem avanço bloqueado | Aprovado. Liberação inicial e retrabalho bloqueado até a etapa revista. |
| 11 | Diagnóstico seguro, necessidade registrada sem autorização TE, risco bloqueia reparo | Parcial. Inspeção segura, declaração de necessidade e autorização por CO percorridas. Retomada após isolamento de risco ficou sem teste. |
| 12 | Dependência autorizada vincula tentativa e suspende OS; não duplica, prazo não cancela dependência automaticamente | Aprovado nos registros preparados. A tentativa autorizada ficou vinculada à OS suspensa e permaneceu aberta após o vencimento de P03. |
| 13 | Retorno conferido TE por quantidade/escopo e compromisso; não encerra OS | Aprovado. TE conferiu quantidade ou escopo e manteve os estados da OS coerentes com a etapa. |
| 14 | D10 antecede início, relatório/testes/evidência, TE não valida | Aprovado nas jornadas. Execução bloqueada antes da liberação, relatórios com teste e evidência e guarda de perfil na validação. |
| 15 | CO consolida versão íntegra, envia P06 sem episódio paralelo ou conclusão | Aprovado. Consolidação da versão e passagem de P03 a P06 sem concluir a OS. |
| 16 | Consulta até dois parceiros, opção CO; terceiro bloqueado, material disponível pode dispensar compra | Parcial. Duas respostas e seleção CO observadas, e material disponível dispensou compra. A lista oferece dois campos de parceiro, com teste do limite visível. |
| 17 | Extra só com autorização expressa vigente de CC; recusa/expiração impedem formalização | Aprovado. Autorização específica, recusa e vencimento bloquearam ou habilitaram a formalização conforme o caso. |
| 18 | Formalização com guarda válida, referência, sem repetir compromisso incerto | Aprovado. Referência única e bloqueio de repetição do pedido incerto. |
| 19 | Material conferido (incluindo zero/parcial), complemento único, resultado e saldo | Parcial. Entrega parcial, saldo e complemento único testados. Aceite de quantidade zero ficou sem execução no roteiro. |
| 20 | Contratação não libera início; M17 após D05; externo sem interface; complemento revalida | Aprovado. Contratação e M17 distintos, com liberação nova no complemento testado. |
| 21 | M14-R registrado, relatório conferido TE, publicação integral ou impedimento | Aprovado. Recepção M14-R, conferência técnica e publicação integral da contratação. |
| 22 | Compromisso apurado no mesmo ID; terminal único, falha de apuração sem publicação | Aprovado nos cenários de apuração. Compromisso residual explícito e falha X-OC com publicação bloqueada. |
| 23 | Parecer somente CO, preventiva sem RC, reprovação retorna mesma OS | Aprovado. Parecer só de CO, conclusão preventiva e retrabalho na mesma OS. |
| 24 | RC confirma/discorda/retira versão, CO avalia, silêncio Pendente de confirmação | Parcial. Confirmação expressa, resposta tardia, silêncio e retirada de atendimento percorridos. Discordância em T12 ficou sem execução. |
| 25 | Cancelamento apurado e residual validado, comunicação, sem resolução fictícia | Aprovado. Retirada, apuração, validação residual, comunicação e cancelamento conjunto. |
| 26 | Retorno tardio correlacionado, sem reabrir terminal, retomada única com fato novo | Aprovado nos casos percorridos. Identificação da comunicação, versão divergente apenas no histórico e uma reserva de P06 para o retorno tardio. |
| 27 | Histórico coerente, falha não cria terminal parcial, comunicação posterior não reverte estado | Aprovado nos casos percorridos. Falha anterior preservou estados; falha posterior preservou o desfecho e permitiu corrigir a mensagem. |
| 28 | Ações por perfil, isolamento, campos obrigatórios, contraste, estados textuais, evidência, recuperação simulada | Parcial. Foram conferidos guardas, foco, teclado em abas, erro inline, texto de estado, largura móvel e recuperação simulada. Acessibilidade integral e propriedades de produção permanecem conceituais. |
| 29 | S01 percorre criação até histórico com quatro perfis e sem P04/P05 obrigatório | Aprovado. S01 repetido de ponta a ponta pelos quatro papéis. |
| 30 | S02–S09 possuem dados preparados e instruções; nenhuma página fictícia de CC/FM/PE ou novo requisito | Aprovado para a base demonstrativa. S02–S09 com dados e roteiro, usando os quatro papéis existentes. |

## Evidências por jornada

| Jornada | Registros e evidências |
| --- | --- |
| S01 · Corretiva | SOL-001 e OS-001. [Relatório técnico](capturas/T08-relatorio-tecnico.png), [confirmação do cliente](capturas/T12-confirmacao-cliente.png) e [histórico](capturas/T13-historico-coordenacao.png). |
| S02 · Preventiva | PL-01 e OC-01. [Agenda](capturas/T05-calendario-preventiva.png), [liberação](capturas/T15-liberacao-preventiva.png) e [histórico da ocorrência](capturas/T06-historico-preventiva.png). |
| S03–S05 · Dependências | AQ-020 e CS-030. [Autorização](capturas/T10-autorizacao-material.png), [liberação do serviço](capturas/T10-servico-liberacao.png), [recusa do extra](capturas/T10-extra-recusado.png) e [retorno à OS](capturas/T08-retorno-dependencia.png). |
| S06–S08 · Retrabalho, atraso e retirada | OS-040, OS-050 e OS-060. [Relatório v2](capturas/T12-relatorio-v2-retrabalho.png), [retomada de confirmação](capturas/T15-retomada-confirmacao.png) e [proposta de cancelamento apurado](capturas/T12-cancelamento-apurado.png). |
| S09 · Complementos e falhas simuladas | [Cadastro vinculado](capturas/T14-cadastro-equipamento.png), [complemento com prazo](capturas/T04-complemento-prazo.png) e [reconciliação](capturas/T15-reconciliacao-desfecho.png). |

Os resultados abrangem o protótipo local e os dados demonstrativos. Autenticação real, integrações externas, acessibilidade integral, disponibilidade, calendário de dias úteis e concorrência de gravação continuam fora do escopo verificado.
