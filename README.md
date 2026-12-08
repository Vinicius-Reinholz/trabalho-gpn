# Sistema de Gestão de Manutenção Predial (SGMP)

**Instituição:** Instituto Federal do Espírito Santo (Ifes)  
**Curso:** Bacharelado em Sistemas de Informação  
**Disciplina:** Gerência de Processos de Negócio  
**Período:** Dezembro de 2026  
**Integrantes:** André Caillaux, Pedro Antunes de Brito e Vinicius Reinholz  
**Repositório oficial:** [https://github.com/Vinicius-Reinholz/trabalho-gpn](https://github.com/Vinicius-Reinholz/trabalho-gpn)

---

## 1. Contextualização do problema

A **Integra Manutenção Predial** é uma organização fictícia de pequeno porte que presta serviços continuados de manutenção elétrica, hidráulica, de equipamentos prediais e de conservação geral a empresas, condomínios comerciais e administradoras de edificações. No cenário estudado, solicitações corretivas, planos preventivos, ordens de serviço e dependências de materiais ou terceiros são acompanhados por planilhas, mensagens, ligações e registros dispersos, o que dificulta a priorização, o controle de prazos, a rastreabilidade das autorizações e a formação de histórico por edificação ou equipamento.

## 2. Objetivo e proposta de valor

O **SGMP** tem como objetivo centralizar e integrar o ciclo operacional de manutenção predial — do registro da solicitação corretiva ou programação preventiva até a validação técnica, confirmação do cliente e encerramento —, vinculando cada intervenção a uma **Ordem de Serviço (OS)** única com histórico preservado.

Como proposta de valor esperada (benefícios projetados no domínio, sem pesquisa de campo ou medição empírica), o sistema busca oferecer:

- **Visibilidade ao cliente** sobre o andamento das solicitações, agendamentos preventivos e resultados das intervenções;
- **Coordenação operacional e rastreabilidade** de responsáveis, prioridades, autorizações de despesas adicionais, materiais e serviços especializados;
- **Histórico consolidado** por edificação, ambiente e equipamento para apoiar decisões e prevenir falhas recorrentes.

Faturamento, processamento de pagamentos, controle avançado de estoque e integrações reais com sistemas externos ficam fora do recorte deste projeto.

## 3. Participantes do sistema

### Participantes internos (Integra Manutenção Predial)

| Sigla | Papel | Principais responsabilidades |
| :---: | --- | --- |
| **CO** | Coordenador de manutenção | Avaliar solicitações, definir prioridades, planejar preventivas, atribuir técnicos, autorizar necessidades operacionais e emitir parecer técnico. |
| **TE** | Técnico de manutenção | Diagnosticar falhas, executar intervenções internas, declarar necessidades de materiais/serviços, conferir retornos e registrar evidências e relatório técnico. |
| **AD** | Apoio administrativo | Manter cadastros operacionais, solicitar orçamentos, registrar autorizações adicionais, formalizar aquisições/contratações e mediar comunicações externas. |
| **SI** | SGMP (sistema) | Registrar protocolos e estados, verificar regras e prazos, emitir notificações e manter o histórico compartilhado. |

### Participantes externos

| Sigla | Papel | Principais responsabilidades |
| :---: | --- | --- |
| **RC** | Representante do cliente | Registrar solicitações corretivas, fornecer complementos, acompanhar atendimentos e confirmar ou discordar da resolução (possui perfil no protótipo). |
| **CC** | Cliente contratante | Contratar a manutenção e autorizar despesas adicionais não cobertas pelo contrato vigente. |
| **FM** | Fornecedor de materiais | Apresentar cotações, informar disponibilidade, confirmar pedidos e entregar materiais. |
| **PE** | Prestador de serviços especializados | Apresentar propostas, executar serviços autorizados após liberação expressa (`M17`) e enviar relatório de execução (`M14-R`). |

> No protótipo funcional, `RC`, `CO`, `TE` e `AD` possuem perfis interativos. As comunicações com `CC`, `FM` e `PE` são registradas e simuladas pelos perfis internos, sem portal externo ou integração real.

---

## 4. Visão geral dos processos de negócio

Os seis processos do SGMP integram-se por meio de registros compartilhados centrados na **Ordem de Serviço (OS)**, que possui origem exclusiva (corretiva em `P01` ou preventiva em `P02`), pode acionar dependências em `P04` e/ou `P05` quando necessário e segue para validação e encerramento em `P06`.

Cada processo é disponibilizado em dois níveis de abstração:

- **Nível de negócio (`negocio/`):** modelos de leitura executiva utilizados nas figuras 1 a 6 do relatório.
- **Nível detalhado (`detalhados/`):** modelos com eventos de borda, exceções, guardas e identificadores exatos utilizados na validação comportamental (seção 4.5) e na matriz de rastreabilidade (seção 4.7).

### Tabela de processos (editáveis e exportações)

| ID | Processo | Nível de negócio (Figuras 1–6) | Nível detalhado (Validação e rastreabilidade) |
| :---: | --- | --- | --- |
| **P01** | Atendimento de solicitações de manutenção | [BPMN](processos/editaveis/negocio/P01_Negocio.bpmn) · [PNG](processos/diagramas/negocio/P01_Negocio.png) · [SVG](processos/diagramas/negocio/P01_Negocio.svg) | [BPMN](processos/editaveis/detalhados/P01_Atendimento_de_Solicitacoes.bpmn) · [PNG](processos/diagramas/detalhados/P01_Atendimento_de_Solicitacoes.png) · [SVG](processos/diagramas/detalhados/P01_Atendimento_de_Solicitacoes.svg) |
| **P02** | Planejamento de manutenção preventiva | [BPMN](processos/editaveis/negocio/P02_Negocio.bpmn) · [PNG](processos/diagramas/negocio/P02_Negocio.png) · [SVG](processos/diagramas/negocio/P02_Negocio.svg) | [BPMN](processos/editaveis/detalhados/P02_Manutencao_Preventiva.bpmn) · [PNG](processos/diagramas/detalhados/P02_Manutencao_Preventiva.png) · [SVG](processos/diagramas/detalhados/P02_Manutencao_Preventiva.svg) |
| **P03** | Gestão e execução de ordens de serviço | [BPMN](processos/editaveis/negocio/P03_Negocio.bpmn) · [PNG](processos/diagramas/negocio/P03_Negocio.png) · [SVG](processos/diagramas/negocio/P03_Negocio.svg) | [BPMN](processos/editaveis/detalhados/P03_Execucao_de_Ordens_de_Servico.bpmn) · [PNG](processos/diagramas/detalhados/P03_Execucao_de_Ordens_de_Servico.png) · [SVG](processos/diagramas/detalhados/P03_Execucao_de_Ordens_de_Servico.svg) |
| **P04** | Aquisição de materiais | [BPMN](processos/editaveis/negocio/P04_Negocio.bpmn) · [PNG](processos/diagramas/negocio/P04_Negocio.png) · [SVG](processos/diagramas/negocio/P04_Negocio.svg) | [BPMN](processos/editaveis/detalhados/P04_Aquisicao_de_Materiais.bpmn) · [PNG](processos/diagramas/detalhados/P04_Aquisicao_de_Materiais.png) · [SVG](processos/diagramas/detalhados/P04_Aquisicao_de_Materiais.svg) |
| **P05** | Contratação de serviços especializados | [BPMN](processos/editaveis/negocio/P05_Negocio.bpmn) · [PNG](processos/diagramas/negocio/P05_Negocio.png) · [SVG](processos/diagramas/negocio/P05_Negocio.svg) | [BPMN](processos/editaveis/detalhados/P05_Contratacao_de_Servicos.bpmn) · [PNG](processos/diagramas/detalhados/P05_Contratacao_de_Servicos.png) · [SVG](processos/diagramas/detalhados/P05_Contratacao_de_Servicos.svg) |
| **P06** | Validação e encerramento | [BPMN](processos/editaveis/negocio/P06_Negocio.bpmn) · [PNG](processos/diagramas/negocio/P06_Negocio.png) · [SVG](processos/diagramas/negocio/P06_Negocio.svg) | [BPMN](processos/editaveis/detalhados/P06_Validacao_e_Encerramento.bpmn) · [PNG](processos/diagramas/detalhados/P06_Validacao_e_Encerramento.png) · [SVG](processos/diagramas/detalhados/P06_Validacao_e_Encerramento.svg) |

### Diagrama de colaboração

| ID | Colaboração | Arquivos |
| :---: | --- | --- |
| **COL01** | Colaboração Integra × Cliente na validação e confirmação de atendimento corretivo (Figura 7) | [BPMN](processos/colaboracao/COL01_Colaboracao_Validacao.bpmn) · [PNG](processos/colaboracao/COL01_Colaboracao_Validacao.png) · [SVG](processos/colaboracao/COL01_Colaboracao_Validacao.svg) |

> Para leitura ampliada de diagramas densos, recomenda-se abrir os arquivos vetoriais `.svg`.

---

## 5. Relatório final e materiais complementares

### Relatório acadêmico

- **Versão final para leitura (77 páginas):** [relatorio.pdf](relatorio.pdf)
- **Fonte editável (Word):** [documentacao/relatorio.docx](documentacao/relatorio.docx)

### Documentação complementar

| Material | Descrição | Link |
| --- | --- | --- |
| Especificação técnica de processos (v2) | Convenções, ciclo de vida, regras detalhadas e exceções de P01–P06 | [documentacao/processos-v2.md](documentacao/processos-v2.md) |
| Requisitos e histórias de usuário | 30 RF, 8 RNF, 25 histórias de usuário e critérios de aceitação | [documentacao/requisitos-e-historias.docx](documentacao/requisitos-e-historias.docx) |
| Matriz de rastreabilidade e arquitetura | Vínculo entre 25 HUs, 75 IDs BPMN, 15 telas e visão conceitual | [documentacao/rastreabilidade-e-arquitetura.md](documentacao/rastreabilidade-e-arquitetura.md) |
| Validação comportamental e traces | 12 traces válidos e 6 proibidos de P01–P06, 2 válidos e 1 proibido de COL01 e parecer | [documentacao/validacao/traces.md](documentacao/validacao/traces.md) |
| Resultado estrutural automatizado | Saída JSON da conferência estrutural dos 7 modelos detalhados (307 nós, 445 sequências, 59 mensagens) | [documentacao/validacao/resultado_estrutural.json](documentacao/validacao/resultado_estrutural.json) |

---

## 6. Protótipo funcional e instruções de execução

O protótipo navegável do SGMP implementa as telas **T01 a T15** em aplicação web estática local (HTML5, CSS3 e JavaScript puro), sem dependências externas, etapa de compilação ou servidor backend. Não há hospedagem pública externa configurada; a execução ocorre diretamente no navegador.

### Links do protótipo e documentação de apoio

- **Aplicação executável (entrada local):** [prototipos/index.html](prototipos/index.html)
- **Mapa de navegação (telas T01–T15 e perfis):** [prototipos/guia/MAPA_NAVEGACAO.md](prototipos/guia/MAPA_NAVEGACAO.md)
- **Instruções detalhadas de execução:** [prototipos/guia/INSTRUÇÃO_EXECUÇÃO.md](prototipos/guia/INSTRU%C3%87%C3%83O_EXECU%C3%87%C3%83O.md)
- **Roteiro de demonstração (S01 completo e S02–S09):** [prototipos/guia/ROTEIRO_DEMONSTRACAO.md](prototipos/guia/ROTEIRO_DEMONSTRACAO.md)
- **Checklist de testes realizados:** [prototipos/guia/CHECKLIST_TESTES.md](prototipos/guia/CHECKLIST_TESTES.md)
- **Capturas de tela (28 imagens):** [prototipos/guia/capturas/](prototipos/guia/capturas/)

### Como instalar e executar localmente

1. **Obter os arquivos:** baixe ou clone o repositório (`git clone https://github.com/Vinicius-Reinholz/trabalho-gpn.git`) ou extraia o pacote ZIP de entrega mantendo intacta a pasta `prototipos/` (HTML, CSS e os 10 módulos `.js` no mesmo diretório).
2. **Abrir a aplicação:** não é necessária instalação de pacotes nem servidor. Abra [prototipos/index.html](prototipos/index.html) diretamente em um navegador moderno com JavaScript habilitado (recomendado: Google Chrome).
3. **Selecionar perfil:** na tela inicial (**T01 · Escolha um perfil**), escolha o papel e o participante desejado e clique em **Entrar**:
   - **Coordenação (CO):** Marina
   - **Técnico (TE):** Rafael
   - **Apoio administrativo (AD):** Júlia
   - **Cliente (RC):** Camila (Edifício Aurora) ou Bruno (Edifício Horizonte)
4. **Conduzir a demonstração (S01):** siga o [roteiro de demonstração](prototipos/guia/ROTEIRO_DEMONSTRACAO.md) iniciando como **Camila Rocha (Cliente)** e utilize o botão **Trocar perfil** no cabeçalho, mantendo a mesma aba para preservar o estado no armazenamento local do navegador (`localStorage`).
5. **Reiniciar os dados:** para repetir a demonstração do estado inicial (relógio demonstrativo em **16/11/2026 às 09h**), acesse **Restaurar demonstração → Restaurar dados**.

---

## 7. Slides da apresentação

Os slides definitivos da apresentação (**20 slides**) estão disponíveis na pasta `apresentacao/`:

- **Versão final para apresentação e leitura (PDF, 20 páginas):** [apresentacao/SGMP_Apresentacao_v2.pdf](apresentacao/SGMP_Apresentacao_v2.pdf)
- **Fonte editável (PowerPoint `.pptx`):** [apresentacao/SGMP_Apresentacao_v2.pptx](apresentacao/SGMP_Apresentacao_v2.pptx)

A apresentação cobre contextualização e proposta de valor, participantes internos e externos, visão integrada dos seis processos em torno da Ordem de Serviço (`P01`–`P06`), colaboração `COL01`, regras de negócio em destaque, validação por traces válidos e proibidos, demonstração guiada `S01` com capturas do protótipo (`T01`, `T04`, `T07`, `T08`, `T11`, `T12` e `T13`), limites e conclusão.

---

## 8. Estrutura definitiva do repositório

```text
.
├── README.md                                  # Documentação principal e guia de navegação
├── relatorio.pdf                              # Relatório acadêmico final (77 páginas)
├── apresentacao/
│   ├── SGMP_Apresentacao_v2.pdf               # Slides definitivos da apresentação (20 slides, PDF)
│   └── SGMP_Apresentacao_v2.pptx              # Versão editável dos slides (PowerPoint)
├── documentacao/
│   ├── relatorio.docx                         # Fonte editável do relatório
│   ├── processos-v2.md                        # Especificação técnica detalhada dos processos
│   ├── requisitos-e-historias.docx            # Requisitos funcionais, não funcionais e histórias
│   ├── rastreabilidade-e-arquitetura.md       # Matriz de rastreabilidade e arquitetura conceitual
│   └── validacao/
│       ├── traces.md                          # Plano de validação, traces válidos/proibidos e parecer
│       └── resultado_estrutural.json          # Resultado da verificação estrutural dos BPMNs
├── processos/
│   ├── editaveis/
│   │   ├── negocio/                           # P01_Negocio.bpmn a P06_Negocio.bpmn
│   │   └── detalhados/                        # P01 a P06 detalhados (.bpmn)
│   ├── diagramas/
│   │   ├── negocio/                           # Exportações PNG e SVG (nível de negócio)
│   │   └── detalhados/                        # Exportações PNG e SVG (nível detalhado)
│   └── colaboracao/                           # COL01_Colaboracao_Validacao (.bpmn, .png, .svg)
└── prototipos/
    ├── index.html                             # Ponto de entrada do protótipo navegável
    ├── style.css                              # Folha de estilos da interface
    ├── *.js                                   # 10 módulos JS (dados, fluxo, preventiva, agenda, dependências, recursos, cadastros, complementos, pendências, app)
    └── guia/
        ├── INSTRUÇÃO_EXECUÇÃO.md              # Guia de execução local
        ├── MAPA_NAVEGACAO.md                  # Mapa das telas T01–T15 e perfis
        ├── ROTEIRO_DEMONSTRACAO.md            # Cenário S01 completo e S02–S09
        ├── CHECKLIST_TESTES.md                # Resultados e ressalvas de testes
        └── capturas/                          # 28 capturas de tela das interfaces
```

---

## 9. Ferramentas efetivamente utilizadas

| Finalidade | Ferramentas e tecnologias |
| --- | --- |
| Modelagem BPMN 2.0 | Padrão BPMN 2.0 XML, edição/exportação via **bpmn-js (demo.bpmn.io)** e exportações em PNG e SVG |
| Validação estrutural dos modelos | **Python 3** (verificação automatizada de XMLs BPMN 2.0 com saída em JSON) |
| Prototipação interativa | **HTML5, CSS3 e JavaScript** (execução local em navegador **Google Chrome / Chromium**) |
| Redação, diagramação e slides | **Microsoft Word / PowerPoint / LibreOffice** (`.docx`, `.pptx` e exportações `.pdf`) e **Markdown** |
| Controle de versão e publicação | **Git** e **GitHub** |
