# Painel do Departamento de Marketing

Sistema centralizado do Marketing da **Litoral Verde Operadora**: gestão, criação, operação, comercial, comunicação interna e desenvolvimento de pessoas, num só lugar.
Construído com **Next.js 15 (App Router) + TypeScript + Tailwind CSS + Supabase** (Postgres, Auth, Storage, Realtime e RLS). Interface em **português (pt-BR)**.

- **Produção:** https://departamento-de-marketing-lv.vercel.app
- **Repositório:** https://github.com/thiagoleal1998/Departamento-de-Marketing
- **Versão atual:** a do campo `version` do `package.json` (aparece também no rodapé do menu lateral)

> **Regra de manutenção:** a cada versão publicada, atualize este README (módulos, migrations, variáveis, rotinas e **Histórico de versões**) e o `CLAUDE.md`. Veja [Convenções do projeto](#convenções-do-projeto).

---

## Módulos

### Área pública (sem login)
| Endereço | O que é |
|---|---|
| `/` | Portal: atalhos para a Central de Solicitações, Consulta de LPs e Contatos |
| `/central` · `/acompanhar` | Central de Solicitações: pedir arte, campanha, vídeo ou página e acompanhar cada pedido pelo número |
| `/consulta` | Consulta pública de landing pages |
| `/contatos` | Contatos do Marketing, ordenados pela hierarquia dos cargos |

### Área autenticada (menu lateral)
| Módulo | O que faz |
|---|---|
| **Dashboard** | Resumo do dia: agenda, alertas de destinos (notícias de risco), divulgação do dia, próximas folgas e férias do time (liderança), painel da liderança, calendário do mês e notícias do turismo/economia. Fotos do turismo ausentes no RSS são buscadas nos metadados da matéria. Cada bloco lento tem limite de tempo próprio |
| **Visão geral** | Resumo para o celular e aprovações da diretoria |
| **Chamados** | Abrir, triar, atribuir, comentar e acompanhar solicitações (SLA, histórico de status, conversão em tarefa) |
| **Feedbacks e Desenvolvimento** | Construtor de feedback guiado com IA e conversas 1:1 com campos de altura automática e colagem que preserva negrito, listas e tabelas; roteiro salvo e impressão com texto formatado; planos de ação (com objetivos, checklist, anexos e exclusão), histórico por colaborador |
| **Criação** | Gerador de peças (integração Canva) e catálogo de modelos |
| **Gestão** | Abas: **Indicadores** (chamados e escala de feriados), **Fluxos e processos**, **Perfis comportamentais**, **Férias**, **Folgas** (TRE, compensação, abono; justificativa privada e quem autorizou) e **Escala de feriados** |
| **Relatórios** | Abas: **Divulgação**, **RD Station** (Base de Leads e E-mails Enviados), **Evolução do operacional** (gráficos, leitura rápida, pontos de correção, quem solicita, motivos de adiamento) e **Acessos e atividade**. Cada aba tem o bloco "Como apuramos estes dados" |
| **Operacional** | **Tarefas** (kanban, duplicação de cards, solicitante, motivo ao adiar prazo, linha do tempo do card), Landing Pages, Conteúdos do site, Controle de conteúdo das LPs, **Calendário geral**, Divulgação diária e Senhas (cofre criptografado) |
| **Projetos** | Eventos, feiras, famtours, projetos de Marketing e VTs, com etapas, documentos, comparativos, capa e logo do parceiro; cada projeto também vira card em Tarefas |
| **Atas** | Reuniões de planejamento: pendências por responsável, prazos, adiamentos e frequência; botão **Falar no chat** em cada item |
| **Comercial** | Condições e disponibilidades dos produtos (lidas da planilha oficial), **Períodos sazonais** (Black November 2026), conferência com as LPs, LPs sem produto na planilha e **busca geral** em todas as abas |
| **Chat** | Salas e conversas diretas em tempo real: não lidas ao vivo, confirmação de leitura, reações, imagem e áudio, **prints colados com Ctrl+V** (prévia e legenda antes de enviar, no chat completo e flutuante), revisão de peças com marcações, falar sobre tarefa/tópico da ata, busca por termo ou data, links clicáveis, som de notificação |
| **Documentos · Estoque · Comunicados · Solicitações · Sugestões** | Planilhas e modelos; brindes, flyers e banners; avisos para o time; folga, férias e ajustes de horário; relatos, ideias e elogios |
| **Configurações · Perfil** | Usuários, papéis e áreas (gerente); perfil pessoal com foto, "como quero ser chamado(a)" e WhatsApp opcional com DDD/DDI, editável também pelo gerente |

**Papéis:** Gerente, Líder e Colaborador (RBAC na interface + RLS no banco).

**Novos cards de tarefa:** responsável, solicitante, prazo e prioridade (1 a 5) são obrigatórios no formulário e no servidor. Para duplicar um card, preencha e salve esses dados na origem.

---

## Integrações

| Serviço | Para quê |
|---|---|
| **Google Sheets** (leitura por exportação) | Planilha do Comercial, Divulgação diária e planilha da Black November |
| **Planilha de LPs** (leitura por exportação) | Status de patrocínio das LPs atuais, sincronizados junto com o Comercial; valores anteriores preservados no histórico |
| **RD Station Marketing** | Estatísticas de e-mails (relatório de e-mails) |
| **Canva Connect** | Peças da Área de Criação |
| **Google Gemini** (plano gratuito) | Assistente de feedback e leitura dos destinos das ofertas |
| **Web Push** | Notificações do navegador (chat, avisos) |
| **Resend** *(opcional)* | E-mail do resumo semanal da diretoria |
| **DISC RH** | Perfis comportamentais |

## Rotinas automáticas (crons da Vercel, em UTC → Brasília)

| Rotina | Quando (Brasília) |
|---|---|
| Resumo semanal da diretoria | segunda, 08h |
| Cobrança diária das atas | dias úteis, 08h |
| Sincronização do Comercial, status das LPs e Períodos sazonais | dias úteis, 10h30, 14h, 16h e 19h |
| Divulgação diária | todo dia, 10h30 |
| Treinamentos online no Calendário (também ao abrir o Calendário) | todo dia, 10h30 |
| E-mails do RD Station | todo dia, 08h |
| Lembretes de tarefas e do calendário | todo dia, 08h |

---

## Pré-requisitos

- Node.js 20+ (testado com 24)
- Uma conta no [Supabase](https://supabase.com) e uma conta na [Vercel](https://vercel.com)

## Configuração

### 1. Instalar dependências

```bash
npm install
```

### 2. Variáveis de ambiente

Copie `.env.local.example` para `.env.local` e preencha. **Nunca** versione o `.env.local` nem o `.env.vercel-novo`.

| Variável | Obrigatória | Uso |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | sim | Conexão com o Supabase |
| `SUPABASE_SERVICE_ROLE_KEY` | sim | Gravações administrativas **somente no servidor** |
| `SENHAS_CHAVE` | sim | Chave AES-256 (64 hex) do cofre de senhas — não pode mudar depois de usada |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` | sim | Notificações push |
| `CRON_SECRET` | sim | Autoriza as rotinas automáticas |
| `COMERCIAL_SYNC_SECRET` | sim | Aviso do Apps Script da planilha do Comercial |
| `GEMINI_API_KEY` | opcional | IA (sem ela, o assistente mostra um aviso) |
| `CANVA_CLIENT_ID`, `CANVA_CLIENT_SECRET` | opcional | Integração Canva |
| `DISCRH_API_KEY` | opcional | Perfis comportamentais |
| `RESEND_API_KEY`, `EMAIL_REMETENTE` | opcional | E-mail do resumo semanal |
| `LEADS_PLANILHA_ID`, `LEADS_PLANILHA_ABA` | opcional | Planilha de leads (Relatórios > RD Station) |
| `CONDICOES_PLANILHA_ID` | opcional | Planilha de condições exclusivas e corridas de vendas (Comercial) |

### 3. Banco de dados

No **SQL Editor** do Supabase, rode **em ordem numérica** todos os arquivos de `supabase/migrations/` (`0001_init.sql` até a mais recente) e, se for um ambiente novo, `supabase/seed.sql`.
As migrations podem ser repetidas sem problema. O código foi feito para **continuar funcionando se uma migration recente ainda não tiver sido rodada** (o recurso novo só mostra um aviso).

Migrations mais recentes:

Folgas: aplique manualmente `supabase/migrations/0090_folgas.sql` e depois `0091_folgas_retorno.sql` (sem a 0091 a folga salva, mas sem a data de retorno, e a tela avisa); antes disso a aba avisa que falta rodar a migration.

Modalidade na escala de feriados: aplique manualmente `supabase/migrations/0089_escala_modalidade.sql`; antes disso a escala salva normalmente e tudo vale como presencial (a tela avisa se houver home office não gravado).

WhatsApp nos perfis: aplique manualmente `supabase/migrations/0088_profile_whatsapp.sql` no SQL Editor do Supabase. Antes disso, os demais dados continuam salvando; ao preencher WhatsApp, a tela informa a pendência. O número não é publicado na página de contatos.

| Nº | O que cria |
|---|---|
| 0080 | Senhas: cada pessoa edita/exclui as que cadastrou |
| 0081 · 0082 | Chat: confirmação de leitura, revisão de peças; imagens e áudios (bucket `chat-anexos`) |
| 0083 | Comercial: Períodos sazonais (`comercial_sazonal`, `comercial_sazonal_sync`) |
| 0084 | Perfil: `nome_exibicao` ("como quero ser chamado(a)") |
| 0085 | Gestão: Fluxos e processos (`proc_*`) com os 7 macroprocessos e um processo de exemplo |
| 0086 | Tarefas: coluna `solicitante` |
| 0087 | Tarefas: histórico (`tarefa_historico`), base da linha do tempo e dos motivos de adiamento |
| 0088 | WhatsApp opcional no perfil, com validação de 10 a 15 dígitos |
| 0089 | `escala_feriados.modalidade` (presencial ou home office), padrão presencial |
| 0091 | `folgas.retorno`: data de retorno ao trabalho |
| 0095 | Área Liderança Operacional em `setores` e nova ordem |
| 0106 | `avisos_automaticos` (avisos de antecipação e cards automáticos) |
| 0105 | `comercial_corridas_avisos` (ganhador a divulgar quando a corrida encerra) |
| 0104 | `comercial_sazonal_sync.encerrado_em` e `encerrado_por` (encerrar campanha sazonal) |
| 0103 | `ponto_indicadores` (estrutura; os dados não ficam no repositório) |
| 0102 | `tarefa_recorrencias`, `tarefas.recorrencia_id` e `recorrencia_data` |
| 0101 | `rd_mensal_api` (funil e automações por mês) e `rd_meta` (meta de ativos e projeção de referência) |
| 0100 | `rd_leads_mensais` e `rd_base_posicoes` (base de leads do RD) com os números de set–nov/2026 |
| 0099 | `tarefas.colaboradores` e acesso de todos os colaboradores ao card |
| 0098 | `escala_feriados.jornada_inicio` e `jornada_fim` |
| 0097 | Status `suspensa` e `cancelada` das tarefas e `tarefas.status_motivo` |
| 0096 | `chat_solicitacoes.link_cta`: link do botão (CTA) nas solicitações do chat |
| 0094 | Linhas Diretoria, Gerência e Supervisão em `setores` |
| 0093 | `setores`: os três setores, descrição e pessoas (página inicial) |
| 0092 | `perfis_historico`: uma linha por pesquisa DISC concluída de cada pessoa (comparativo de evolução) |
| 0090 | `folgas` (tipo, período, justificativa, autorizações, aviso à equipe) com RLS: liderança tudo, colaborador só as próprias |

### 4. Rodar em desenvolvimento

```bash
npm run dev      # http://localhost:3000
```

Outros comandos: `npm run build` (valida tipos), `npx tsc --noEmit`, `npx next lint`.
No Windows, se o `.next` corromper (erro `routes-manifest.json`), pare o node, apague `.next` e rode de novo.

## Publicação (Vercel)

O deploy automático está **desligado**: publica-se pela CLI, depois do commit e do push, na conta `marketing-2073`:

```bash
npx tsc --noEmit && npx next lint
export VERCEL_TOKEN=$(grep '^VERCEL_TOKEN=' .env.vercel-novo | cut -d= -f2 | tr -d '\r')
npx vercel deploy --prod --yes --scope marketing-2073 --token "$VERCEL_TOKEN"
```

---

## Estrutura do projeto

```
src/
├── app/(auth)/        # login e telas públicas (central, acompanhar, consulta, contatos)
├── app/(app)/         # área autenticada (um diretório por módulo)
├── app/api/           # callbacks (Canva, RD) e rotinas automáticas (cron)
├── components/ui      # primitivos (Select, SeletorData/InputData, Avatar, zoom-pan…)
├── components/shared  # componentes compartilhados (ComLimite, Link, DataCard…)
├── components/layout  # menu lateral, barra superior, navegação móvel
├── features/<domínio> # lógica por domínio: chat, comercial, atas, operacional, relatorios, processos…
├── lib/               # supabase, permissões, navegação, utils (datas e fuso), config
└── types/             # tipos de domínio e do banco
supabase/
├── migrations/        # 0001 … mais recente
└── seed.sql
```

## Segurança

- **Dois níveis:** regras de acesso na interface (`src/lib/permissions.ts`) e **Row Level Security** em todas as tabelas (fonte da verdade).
- A **service role key** só existe no servidor (`src/lib/supabase/admin.ts`), nunca no navegador.
- Senhas do cofre são criptografadas (AES-256) com `SENHAS_CHAVE`.
- Segredos nunca entram no Git (`.env.local`, `.env.vercel-novo` no `.gitignore`).

## Convenções do projeto

1. **Commit e push** a cada conjunto de alterações; mensagem em português com a versão, terminando com a linha `Co-Authored-By`.
2. **Versão** em `package.json` a cada mudança: patch (correção), minor (funcionalidade), major (estrutural).
3. **README e CLAUDE.md atualizados a cada versão**: módulos novos, migrations, variáveis de ambiente, rotinas, regras do projeto e uma linha no Histórico de versões abaixo. Vão no mesmo commit da alteração.
4. Datas no fuso de Brasília; use `InputData`/`SeletorData` (nunca `<input type="date">`) e o componente `Select` (nunca `<select>` nativo).
5. As migrations são rodadas manualmente no Supabase; o código deve degradar sem erro enquanto uma migration não foi rodada.

Detalhes e regras de cada módulo ficam no [`CLAUDE.md`](CLAUDE.md).

---

## Histórico de versões

| Versão | O que mudou |
|---|---|
| **1.104.1** | Cards automáticos de eventos, famtours e treinamentos vencem 4 dias após o término (ou no dia útil seguinte) |
| **1.104.0** | **Antecipe-se**: aviso 7 dias antes de eventos, famtours, treinamentos, visitas, gravações, corridas e feriados; cards automáticos das entregas e card mensal do #TMJLV (migration 0106) |
| **1.103.0** | Corrida de vendas encerrada gera o card **Divulgar o ganhador** (prazo de 1 semana), com aviso e destaque no painel (migration 0105) |
| **1.102.0** | Comercial reorganizado em **Condições LPs**, Corrida de Vendas, Condições Exclusivas e Períodos Sazonais, com sub-abas em Condições LPs |
| **1.101.0** | Comercial > Corrida de vendas: cada corrida marcada como **ativa**, programada ou encerrada, com filtros |
| **1.100.0** | **Corridas de vendas** em andamento e futuras no painel inicial, com começo e fim marcados nos calendários |
| **1.99.0** | Comercial: abas **Corrida de vendas** e **Condições exclusivas** (planilha própria) e botão **Encerrar campanha** nos períodos sazonais (migration 0104) |
| **1.98.2** | Gestão > Equipe: o cartão não repete o nome quando o apelido é parte dele |
| **1.98.1** | Dashboard: a agenda de Jonas saiu do letreiro |
| **1.98.0** | Perfil do membro abre em um **Resumo** (atividades, comportamento, ponto e como proceder), com as seções Indicadores de ponto e Perfil comportamental |
| **1.97.0** | Gestão > Equipe: **perfil de cada membro** com os **indicadores de ponto** por período (migration 0103) |
| **1.96.1** | Relatórios: removido o botão Atualizar da base de leads; os leads ativos seguem informados à mão |
| **1.96.0** | Relatórios: botão **Atualizar** na base de leads (relê a planilha e consulta as contagens das segmentações do RD) |
| **1.95.0** | Relatórios: o **total da base** vem da planilha automaticamente; **leads ativos** são atualizados em um campo só, com aviso quando ficam de um dia para outro |
| **1.94.1** | Relatórios: coluna **Total geral** na tabela de leads por mês e ano; os 1.046 aparecem como “Antes de 2018” |
| **1.94.0** | Relatórios > RD Station: novos leads por mês e ano **direto da planilha de leads**, atualizados a cada abertura (variáveis `LEADS_PLANILHA_ID` e `LEADS_PLANILHA_ABA`) |
| **1.93.0** | Tarefas **recorrentes**: escolha as datas (repetição ou avulsas) e a antecedência; os cards são criados sozinhos (migration 0102) |
| **1.92.0** | Gestão: nova primeira aba **Equipe**, com **Membros** (um cartão por pessoa) e **Perfis comportamentais** |
| **1.91.2** | Tablet e celular: o letreiro da agenda não alarga mais a página |
| **1.91.1** | Tablet: barra superior compacta (sem sobreposição de textos) |
| **1.91.0** | Relatórios: a aba passa a se chamar **RD Station**, dividida em **Base de Leads** e **E-mails Enviados** |
| **1.90.2** | Relatórios: meses sem número informado usam os do **funil do RD**, identificados na tabela |
| **1.90.1** | Relatórios: a tabela e o gráfico de novos leads mostram **os 12 meses do ano**, com o botão de busca no RD junto |
| **1.90.0** | Relatórios (E-mails): **meta de 275 mil ativos** com projeção e acompanhamento mensal; histórico do ano com descadastros, spam e rejeitados buscados no RD (migration 0101) |
| **1.89.0** | Relatórios (E-mails): bloco **Base de leads** com novos cadastros por mês, total, ativos e uso da franquia do plano (migration 0100) |
| **1.88.1** | Alertas dos destinos: a **Defesa Civil** passa a ser consultada por uma rota própria (o arquivo é grande e estourava o tempo da tela) |
| **1.88.0** | Alertas dos destinos: inclui os **alertas oficiais do INMET e da Defesa Civil** (nacional, estaduais e municipais), conferidos pelo município de cada destino |
| **1.87.0** | Barra superior: toda a equipe vê **quem está ausente hoje** por férias e/ou folga, com período e retorno |
| **1.86.0** | Tarefas: **mais de um colaborador** por card (migration 0099) |
| **1.85.0** | Escala de feriados: **jornada de trabalho** de cada escalado (ex.: 9h às 19h), individual ou a mesma para todos (migration 0098) |
| **1.84.0** | Dashboard da liderança: **escala dos próximos feriados** junto das folgas e férias, com “Não definida” quando falta escalar |
| **1.83.0** | Escala de feriados: cada data mostra quem **já estará de férias ou de folga**, e o menu de escala avisa |
| **1.82.0** | Tarefas: quem escreveu pode **editar o comentário**; a linha do tempo mostra quando foi editado |
| **1.81.0** | Tarefas: **comentários** no card, exibidos na linha do tempo, com aviso para responsável e colaborador |
| **1.80.0** | Tarefas: status **Suspenso** e **Cancelado**, com motivo obrigatório e prova opcional de quem solicitou (migration 0097) |
| **1.79.0** | Calendário geral recebe sozinho os **treinamentos online para agências** da planilha (rotina diária e ao abrir o calendário), com a etiqueta **Treinamento Agentes** escrita no calendário |
| **1.78.1** | Data de volta de férias e folgas pula feriados (nacionais e os cadastrados); o quadro **Alertas dos destinos** explica quando não há destino, em vez de sumir |
| **1.78.0** | Detalhes da solicitação e descrição da tarefa **mantêm a formatação colada** (negrito, listas, títulos, links, tabelas), no campo e na exibição |
| **1.77.0** | Chat: **Fazer uma solicitação** (novo nome) com campo de **link do botão (CTA)** (migration 0096); listas de seleção não fecham mais sozinhas enquanto o chat carrega |
| **1.76.1** | Página inicial: a palavra que alterna no título fica sempre na segunda linha |
| **1.76.0** | Página inicial com **menu superior** fixo (Liderança e setores, Pedir ao marketing, Acompanhar pedido, Consulta, Contatos, Área do time) |
| **1.75.2** | Página inicial: chaves laterais separando **Lideranças** e **Setores** (no celular viram subtítulos) |
| **1.75.1** | Página inicial em organograma: Diretoria, Gerência e Supervisão; Liderança Operacional sozinha no centro; os três setores embaixo |
| **1.75.0** | Página inicial: **Liderança Operacional** como área própria (Gustavo saiu do cartão Operacional); liderança numa linha e os três setores em outra; migration 0095 |
| **1.74.0** | Página inicial: **Diretoria, Gerência e Supervisão** antes dos três setores, editáveis em Gestão → Setores; bloco passa a se chamar "Liderança e setores"; migration 0094 |
| **1.73.0** | Página inicial com os **setores** do departamento (Operacional, Criação, Mídias Digitais): o que cada um faz, quem está nele e o que cada pessoa faz; edição em Gestão → Setores (gerente); migration 0093 |
| **1.72.0** | Perfis comportamentais: cartões com "Posição dominante" e "Secundário" por extenso e data da pesquisa; histórico das pesquisas (migration 0092) e, no perfil, gráfico e tabela de **evolução entre pesquisas** (para comparar com a de janeiro) |
| **1.71.5** | Perfis comportamentais: Jessica Esteves removida (saiu da equipe); a sincronização com a DISC RH passa a ignorar e-mails de `EMAILS_FORA_DA_EQUIPE` |
| **1.71.4** | Relatórios: aba "SEO (Surfer)" retirada da tela (código em `relatorio-surfer.tsx` e `lib/surfer.ts` mantido) |
| **1.71.3** | Menu lateral: item "Criação" oculto (a rota `/criacao` continua existindo, só saiu do menu; para voltar, recoloque o item em `src/lib/navigation.ts`) |
| **1.71.2** | Notificações: a estrela da marca no ícone (colorida) e no ícone pequeno do Android (silhueta branca, rota `/marca-badge.png`), título por assunto ("Ausência no time", "Escala de feriados") com a frase no corpo, vibração e idioma |
| **1.71.1** | Dashboard: o quadro de próximas folgas e férias virou carrossel (folgas primeiro, depois férias, com setas e atalhos) e a etiqueta de quando começa ganhou mais espaço |
| **1.71.0** | Dashboard da liderança: quadro **Próximas folgas e férias** (agora e próximos 45 dias, com tipo, período e retorno) abaixo dos alertas de destino e da divulgação de hoje |
| **1.70.1** | Notificações: com o painel aberto e em foco o pop-up do navegador não era exibido (só o chat tinha aviso interno); agora todo aviso fora do chat aparece e o sino se atualiza sozinho |
| **1.70.0** | Folgas: **data de retorno** (sugerida no próximo dia útil, editável; vai no aviso do time) e RH com as pessoas Raquel Sampaio, Luiza Zanelatto e Rayane Gomes na autorização; migration 0091 |
| **1.69.0** | Nova aba **Gestão › Folgas**: registro de folga TRE e outros tipos, justificativa visível só à pessoa e à liderança, quem autorizou (Supervisão, Liderança operacional, Gerência, RH), aviso imediato à pessoa e botão "Avisar equipe" (sem justificativa); colaborador vê "Minhas folgas" e as ausências do time; migration 0090 |
| **1.68.2** | Solicitações de tarefa pelo chat: o print de prova passa a ser anexado ao card da tarefa (e acompanha a edição); o solicitante vai para o campo próprio do card |
| **1.68.1** | Notificações push: o clique abre sempre o endereço atual do painel (corrige a página 404 para quem ativou os avisos no domínio antigo) |
| **1.68.0** | Escala de feriados: cada pessoa escalada fica como Presencial ou Home office (etiqueta no chip, seletor no menu Escalar, aviso à pessoa); migration 0089 |
| **1.66.0** | Campo WhatsApp opcional em Meu perfil e na edição de usuários pelo gerente (migration 0088) |
| **1.65.0** | Feedbacks e 1:1: colagem preserva estrutura de negrito, listas e tabelas; roteiro salvo, resumo e impressão passam a exibir a formatação em vez dos marcadores literais |
| **1.64.2** | Feedbacks e conversas 1:1: campos de texto crescem automaticamente ao digitar, colar, receber resumo da IA ou trocar de etapa, sem barra de rolagem interna |
| **1.64.1** | Seletores: correção da lista que fechava ao abrir em formulários e modais; rolagem da opção ativa fica restrita à lista e foco não desloca a página |
| **1.64.0** | Novo card: responsável, solicitante, prazo válido e prioridade de 1 a 5 obrigatórios no formulário e no servidor; duplicação exige os mesmos dados preenchidos na origem |
| **1.63.0** | Status das LPs passam a espelhar a planilha de origem na sincronização do Comercial, com backup no histórico e aviso de falha; Excluir tarefa volta à posição anterior, com permissão calculada pelo responsável atual |
| **1.62.0** | Tarefas: botão Duplicar tarefa cria uma cópia dos dados salvos em Não iniciado, com novo código e histórico independente |
| **1.61.0** | Chat: colar prints com Ctrl+V abre a prévia de envio com legenda opcional, no chat completo e flutuante, usando o fluxo existente de anexos |
| **1.60.3** | Notícias do turismo: busca alternativa da foto de capa na página da matéria quando o RSS não contém imagem, com timeout de 5 s e cache de 15 min |
| **1.60.2** | Notícias: fotos editoriais também são extraídas do conteúdo completo do RSS, ignorando banners de publicidade; cache do turismo renovado |
| **1.60.1** | Documentação: README reescrito (módulos, integrações, rotinas, variáveis, migrations, publicação) e CLAUDE.md atualizado; passa a ser regra atualizar os dois a cada versão |
| **1.60** | Tarefas: motivo obrigatório ao adiar o prazo (lista), linha do tempo no card, adiamentos nos relatórios (migration 0087) |
| **1.59** | Solicitante: reuniões na lista; relatório "Quem solicita" com filtro e gráfico por mês |
| **1.58** | Relatórios: quem solicita por pessoa e por área |
| **1.57** | Tarefas: campo Solicitante com a lista do organograma (migration 0086) |
| **1.56** | Todos os campos de data usam o calendário do painel |
| **1.55** | Relatórios: bloco "Como apuramos estes dados" em cada aba; nome da marca sem corte |
| **1.54** | Desenvolvimento: excluir planos de ação; fotos nos cards; Gestão deixa claro que os indicadores são dos chamados; Marco e Jonas fora da estatística de feriados; Relatórios mostra de quem é cada aprovação |
| **1.53** | Comercial: busca geral em todas as abas; Chat: links clicáveis; Contatos: supervisor acima de líder |
| **1.52** | Gestão: aba **Fluxos e processos** (fase 1: painel, catálogo, macroprocessos, cadastro, editor visual, pendências e histórico, migration 0085); Projetos: salvar mostra o resultado e o motivo de falha; correção das datas puras (um dia a menos) e reparo de prazos |
| **1.51** | Relatórios: aba **Evolução do operacional** |
| **1.50** | Chat: troca instantânea de conversa |
| **1.49** | Perfil: "como quero ser chamado(a)" (migration 0084); chat com não lidas ao vivo; Tela inicial com limite de tempo por bloco e nova tentativa automática |
| **1.48** | Calendário: avisos explicados; Chat: abre no fim, busca e mensagens anteriores, foto dos usuários; Ata: escolher com quem falar |
| **1.47** | Comercial: LPs sem produto ganham card; prazos de todas as telas no mesmo dia (fuso de Brasília); som do chat uma vez por mensagem |
| **1.46** | Comercial: **Períodos sazonais** (Black November 2026) e condições da Black nos cards (migration 0083) |
| **1.44 – 1.45** | Chat e Ata/Calendário: falar no chat sobre tarefa, tópico da ata ou item do calendário |
| **1.43** | Chat: zoom e marcações na revisão de peças; som só ao receber; Contatos pela hierarquia dos cargos |
| **1.40 – 1.42** | Chat: revisão de peças, confirmação de leitura, imagem e áudio, caixa estilo WhatsApp (migrations 0081 e 0082); caixas de seleção modernas |
| **1.38 – 1.39** | Senhas: filtro por usuário, ativos/antigos, cada pessoa edita as suas (migration 0080) |
| **1.29 – 1.37** | Projetos com card em Tarefas (migration 0078), capa e logo (0079), calendário com projetos, painel com notícias do turismo e economia, página pública de contatos |
| **< 1.29** | Autenticação e perfis, Chamados, Feedbacks e Desenvolvimento, Operacional (kanban), Criação, Atas, Comercial, Estoque, Documentos, Comunicados, Solicitações, Relatórios de divulgação, Chat inicial, notificações push |

## Próximos passos

- **Fluxos e processos:** biblioteca de procedimentos e anexos (fase 2), perfis Administrador/Gestor/Editor/Leitor e aprovação de mudanças (fase 3), exportação PNG/PDF e modelos (fase 4).
- **Tarefas:** registrar a data de conclusão para medir o tempo real de entrega.
- **Comercial:** replicar o bloco "Como apuramos" e a busca geral nas demais telas de dados.
