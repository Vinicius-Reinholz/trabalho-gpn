# Mapa de navegação · SGMP da Integra

A entrada **T01 · Perfis** leva ao **T02 · Painel** do participante escolhido. **Trocar perfil** abre o painel do novo participante com os registros da sessão. **Perfis** retorna à seleção inicial.

```text
T01 Perfis → T02 Painel
├─ T03 Solicitações → T04 Solicitação ↔ T08 Ordem corretiva
├─ T05 Preventiva / Agenda preventiva → T06 Plano ou ocorrência ↔ T08 Ordem preventiva
├─ T07 Ordens de serviço / Meus atendimentos → T08 Ordem
│  ├─ Recursos ↔ T10 Tentativa
│  ├─ Ver validação ou confirmação ↔ T12 Validação do atendimento
│  ├─ Consultar vínculo do local → T14 Cadastro
│  └─ Ver pendência → T15 Pendências
├─ T09 Dependências → T10 Tentativa → T08 Ordem vinculada
├─ T11 Validação / Confirmações → T12 Validação do atendimento
├─ T13 Histórico → T04, T06 ou T08
├─ T14 Cadastros → detalhe do vínculo operacional
└─ T15 Pendências → detalhe ou registro de origem
```

| Perfil | Áreas do menu além do painel |
| --- | --- |
| Coordenação (CO) e Apoio administrativo (AD) | Solicitações, Preventiva, Ordens de serviço, Dependências, Validação, Histórico, Cadastros e Pendências |
| Técnico (TE) | Ordens de serviço, Dependências e Histórico |
| Cliente (RC) | Solicitações, Agenda preventiva, Meus atendimentos, Confirmações e Histórico |

Os caminhos aparecem conforme o vínculo, o estado e o perfil. O cliente vê os registros da sua organização. O técnico chega a origens, validações e cadastros pelos vínculos das ordens atribuídas.

## Telas e atividades

| Tela | Caminho e acesso | Atividade apoiada |
| --- | --- | --- |
| T01 · Perfis | Entrada ou **Perfis** no cabeçalho | Selecionar papel e participante. |
| T02 · Painel | Entrada após selecionar participante | Abrir filas disponíveis e iniciar solicitação por RC/AD. |
| T03 · Solicitações | CO/AD/RC → **Solicitações** | Buscar e acompanhar protocolos acessíveis. P01-A02/A11. |
| T04 · Solicitação | T03 → ID ou **Nova solicitação**. TE chega pela OS atribuída | Criar, triar, complementar, dispor e consultar OS vinculada. P01-A02/A03/A04/A07/A09/A10. |
| T05 · Preventiva | CO/AD → **Preventiva**. RC → **Agenda preventiva** | Consultar planos internos ou intervenções comunicadas. P02-A03/A05. |
| T06 · Plano e ocorrência | T05 → ID. TE chega pela OS atribuída | Planejar, comunicar acesso, programar, liberar e consultar histórico. P02-A01/A04/A05/A09/A11. |
| T07 · Ordens de serviço | **Ordens de serviço** ou **Meus atendimentos** | Consultar ordens acessíveis e próxima ação. P03-E01. |
| T08 · Ordem | T07 → ID. Também recebe links de T04/T06/T09/T10/T13/T15 | Liberar etapa, diagnosticar, autorizar dependências, conferir retornos, apurar retirada e registrar resultados. P03-A01/A02/A06/A09/A11/A12/A14. |
| T09 · Dependências | CO/AD/TE → **Dependências**, abas de materiais e serviços especializados | Localizar tentativas por ordem, prazo, estado e compromisso. P04/P05-A02/E06. |
| T10 · Tentativa | T09 → ID ou T08 → **Recursos** | Consultar e selecionar propostas, obter autorização, formalizar, conferir, apurar e publicar. P04/P05-A01–A12 e P05-A15/M17, conforme atividade. |
| T11 · Validação e confirmações | CO/AD → **Validação**. RC → **Confirmações** | Consultar pareceres, manifestações e resultados. P06-A04/A11. |
| T12 · Validação | T11 → ID ou T08 → **Ver validação**. TE vinculado consulta por link | Registrar parecer, confirmação ou validação residual e efetivar desfecho. P06-A02/A04/A07/A08/A09. |
| T13 · Histórico | Todos os perfis → **Histórico** → registro autorizado | Consultar a trilha na origem, na OS, no plano ou na ocorrência. P06-A11. |
| T14 · Cadastros | CO/AD → **Cadastros**. TE chega por vínculo da OS atribuída | AD mantém clientes, contratos, locais, participantes e parceiros. CO e TE vinculado consultam. RF01/RF02, HU01. |
| T15 · Pendências | CO/AD → **Pendências** ou link do registro | Revisar causa e episódio, registrar evidência, simular prazo/falha e reconciliar a mesma referência. RF28–RF30, HU24/HU25. |

As [capturas das telas](capturas/) acompanham este mapa. A matriz que relaciona histórias, atividades e telas está na seção 4.7 do [relatório](../../relatorio.pdf).
