# Painel do Departamento de Marketing

Sistema centralizado de marketing (gestão, criação, operação e desenvolvimento de pessoas).
**Stack:** Next.js 15 (App Router, TypeScript) · Tailwind CSS · Supabase (Postgres, Auth, Storage, RLS).
Interface em **português (pt-BR)**, com tom acolhedor nos módulos de feedback/1:1.

## Convenções obrigatórias

### 1. Atualizar o GitHub automaticamente
Ao concluir **qualquer alteração de código**, sempre publicar no GitHub sem precisar pedir:

```
git add -A
git commit -m "<mensagem clara do que mudou (vX.Y.Z)>

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
git push origin main
```

- Repositório: `https://github.com/thiagoleal1998/Departamento-de-Marketing.git` (branch `main`).
- **NUNCA** commitar segredos: `.env.local` e `.env.vercel-novo` ficam fora do versionamento (`.gitignore`). Apenas `.env.local.example` (com placeholders) é versionado.
- Mensagens de commit em português, descrevendo o que mudou. A linha `Co-Authored-By` usa o modelo em uso (hoje, Claude Sonnet 5.5).

### 2. Subir a versão do sistema a cada atualização
A cada conjunto de mudanças, **incrementar a versão** em `package.json` (campo `version`), seguindo semver:

- **patch** (0.0.x): correções e ajustes pequenos;
- **minor** (0.x.0): novas funcionalidades;
- **major** (x.0.0): mudanças estruturais/incompatíveis.

A versão é fonte única em `package.json`, exposta via `NEXT_PUBLIC_APP_VERSION` (definido em `next.config.mjs`) e exibida no **rodapé da barra lateral**. Sempre incluir o bump de versão no mesmo commit da alteração.

#### Documentação junto com a versão (obrigatório, em TODA versão)
Toda vez que a versão sobe, **atualize `README.md` e `CLAUDE.md` no mesmo commit**. Os dois não podem ficar para trás:

1. **README.md**: acrescente a linha da versão em "Histórico de versões" (agrupe patches da mesma série); se mudou módulo, tela, migration, variável de ambiente, rotina automática ou forma de publicar, atualize as tabelas correspondentes (Módulos, Migrations mais recentes, Variáveis, Rotinas).
2. **CLAUDE.md**: registre regras novas, decisões, módulos novos ou alterados (seção "Módulos com regras próprias"), armadilhas encontradas e a migration nova (número e o que cria).
3. Antes do `git commit`, confira com `git status` que `README.md` e `CLAUDE.md` estão entre os arquivos alterados. Se uma versão for só um ajuste mínimo, ao menos a linha no Histórico de versões do README entra.
4. Ao terminar, diga ao usuário que a documentação foi atualizada.

### 3. Publicar (deploy) na Vercel
O painel roda na conta **`marketing-2073`** (Hobby, pessoal) → https://departamento-de-marketing-lv.vercel.app. O push no GitHub **não** publica (deploy automático desligado em `vercel.json`): é preciso publicar pela CLI, depois de commitar e dar push:

```
export VERCEL_TOKEN=$(grep '^VERCEL_TOKEN=' .env.vercel-novo | cut -d= -f2 | tr -d '\r')
npx vercel deploy --prod --yes --scope marketing-2073 --token "$VERCEL_TOKEN"
```

- **Nunca** usar o escopo antigo `people-and-growth` (nem mexer no projeto `people-growth`, que não é deste painel).
- Antes de publicar: `npx tsc --noEmit` e `npx next lint` precisam passar.
- Publicar em lote (uma vez por conjunto de mudanças): o plano Hobby tem limite de CPU. Links internos usam `@/components/shared/link` (prefetch desligado).
- Telas com trabalho lento no servidor (IA, notícias, planilhas) precisam de **limite de tempo por bloco** (`ComLimite`, `src/components/shared/com-limite.tsx`): a função da Vercel morre aos 60 s e o navegador mostra "Connection closed" na tela inteira. Para ver erros de produção: `npx vercel logs --deployment departamento-de-marketing-lv.vercel.app --scope marketing-2073 --token "$VERCEL_TOKEN" --since 10m --query 'level:error'` (o Hobby só guarda logs recentes).
- Se aparecer erro estranho de tela logo após publicar (ex.: `e[o] is not a function`), pode ser cache de build: publicar de novo com `--force`.

### 4. Interface sempre moderna e consistente
- `Select` (v1.77.0): a lista só fecha por rolagem se o botão **mudar de lugar**. Não voltar a fechar em qualquer evento de scroll: o chat rola sozinho ao carregar e fechava a lista dentro das janelas.
- `Select` (v1.64.1): não usar `scrollIntoView` para mostrar a opção ativa de listas em portal: ele pode rolar os ancestrais e acionar o fechamento por scroll externo. Usar `rolarOpcaoNaLista` (altera apenas `scrollTop` do listbox) e `focus({ preventScroll: true })` na busca e ao devolver foco ao botão.
- **Nunca** usar `<select>` nativo: usar sempre o componente `Select` (`src/components/ui/select.tsx`).
- Datas de formulário com o seletor de data do projeto quando já existir (`SeletorData`); botões, cards e modais seguem o visual dos módulos existentes (nada "feito nas coxas").

### 5. Datas, prazos e fuso (Brasília)
Todo o painel trabalha no **horário de Brasília (America/Sao_Paulo)**. Regras para não dar prazo diferente em telas diferentes:

- Campo de data (`aaaa-mm-dd`) → ao gravar em coluna `timestamptz` (ex.: `tarefas.prazo`, `chamados.prazo_sla`), usar `prazoParaGravar()` de `src/lib/utils.ts` (grava **meio-dia em Brasília**). Nunca gravar a data pura: o banco usa meia-noite UTC e o prazo "volta" um dia em Brasília.
- Para preencher um campo de data a partir de um valor do banco, usar `diaBrasilia()`; **nunca** `.slice(0, 10)` num timestamp.
- Para mostrar datas, usar `formatarData()` / `formatarDataHora()` (já fixam o fuso, evitando diferença entre servidor e navegador).
- Qualquer `toLocale*String` novo precisa de `timeZone: "America/Sao_Paulo"`.

### 6. Migrations e dados
- O usuário **roda as migrations manualmente** no SQL Editor do Supabase. Ao criar uma migration (próximo número em `supabase/migrations/`), avisar claramente que ela precisa ser rodada e deixar o código **degradar sem erro** enquanto a tabela/coluna não existir (códigos `42P01`, `42703`, `PGRST204`, `PGRST205`).
- Ajustes de dados em massa só com **backup** dos valores originais (arquivo no scratchpad) e dizendo ao usuário o que foi alterado.
- Verificar dados do banco com a service role (REST) a partir do `.env.local`; a service role **nunca** vai para o client.

## Comandos

- `npm run dev` — desenvolvimento (http://localhost:3000)
- `npm run build` — build de produção (valida tipos)
- `npx tsc --noEmit` — checagem rápida de tipos
- `npx next lint` — lint

> No Windows, se o `.next` corromper (erro `routes-manifest.json`), pare o node, apague `.next` e rode `npm run dev` de novo.
> Não há Python no computador: scripts de apoio em Node (`.mjs`/`tsx`) no scratchpad.
> Ao editar código por script Node, **nunca** coloque expressões regulares dentro de template literal sem `String.raw` (as barras de `\d` e `\s` somem em silêncio e o código compila do mesmo jeito). Prefira a ferramenta de edição de arquivo e, depois, teste a função com `npx tsx`.

## Migrations recentes (o usuário roda no SQL Editor)
| Nº | O que cria |
|---|---|
| 0106 | `avisos_automaticos` (o que já foi avisado ou gerou card) |
| 0105 | `comercial_corridas_avisos` (card do ganhador da corrida) |
| 0104 | `comercial_sazonal_sync.encerrado_em`/`encerrado_por` (encerrar período sazonal) |
| 0080 | Senhas: edição/exclusão pelo criador |
| 0081 · 0082 | Chat: leitura e revisão de peças; imagens e áudios (bucket `chat-anexos`) |
| 0083 | `comercial_sazonal`, `comercial_sazonal_sync` |
| 0084 | `profiles.nome_exibicao` |
| 0085 | `proc_macroprocessos`, `proc_processos`, `proc_fluxos`, `proc_historico` + 7 macroprocessos e o processo de exemplo |
| 0086 | `tarefas.solicitante` |
| 0087 | `tarefa_historico` |
| 0088 | `profiles.whatsapp`, opcional, somente dígitos (10 a 15) |
| 0089 | `escala_feriados.modalidade` (`presencial`/`home_office`, padrão presencial) |
| 0091 | `folgas.retorno` (date): dia em que a pessoa volta |
| 0103 | `ponto_indicadores` (indicadores de ponto; dados fora do repositório) |
| 0102 | `tarefa_recorrencias`, `tarefas.recorrencia_id`/`recorrencia_data` (tarefas recorrentes) |
| 0101 | `rd_mensal_api`, `rd_meta` (histórico mensal do RD e meta de ativos) |
| 0100 | `rd_leads_mensais`, `rd_base_posicoes` (base de leads, com os valores informados em 03/12/2026) |
| 0099 | `tarefas.colaboradores` (uuid[]) e políticas de leitura/edição para todos os colaboradores |
| 0098 | `escala_feriados.jornada_inicio` e `jornada_fim` (time, opcionais) |
| 0097 | `tarefa_status` ganha `suspensa` e `cancelada`; `tarefas.status_motivo` |
| 0096 | `chat_solicitacoes.link_cta` (link do botão das solicitações) |
| 0095 | Liderança Operacional em `setores` |
| 0094 | Diretoria, Gerência e Supervisão em `setores` |
| 0093 | `setores` (setores da página inicial) |
| 0092 | `perfis_historico`: histórico das pesquisas DISC por pessoa |
| 0090 | `folgas` (`tipo`, `inicio`/`fim`, `justificativa`, `autorizacoes` jsonb, `equipe_avisada_em`); RLS: liderança tudo, colaborador lê só as próprias |

## Banco de dados (Supabase)

- Schema versionado em `supabase/migrations/` + `supabase/seed.sql`.
- Segurança em dois níveis: **RLS no banco** (fonte da verdade) + RBAC na UI (`src/lib/permissions.ts`).
- A **service role key** só pode ser usada no servidor (`src/lib/supabase/admin.ts`) — nunca no client.
- Arquivos: buckets públicos `referencias` (peças em revisão) e `chat-anexos` (imagens/áudios do chat).

## Organização

- `src/app/(app)/…` — área autenticada; `src/app/(auth)/login` — login; `src/app/page.tsx` — portal público; `src/app/(auth)/contatos` — contatos públicos (ordem pela hierarquia de cargos).
- `src/features/<domínio>/` — lógica por domínio (chamados, chat, comercial, atas, calendario, operacional, desenvolvimento, criacao, configuracoes, perfil, portal…).
- `src/lib/` — supabase, permissões, config (marca), navegação, utils (datas/fuso).
- Arquivos `"use server"` exportam **só funções assíncronas**: tipos e constantes ficam em arquivos separados.
- Arquitetura modular e preparada para expansão.

## Módulos com regras próprias

### Comercial (`src/features/comercial/`)
- **Encerrar período sazonal** (v1.99.0, migration 0104, `sazonal-actions.ts`): `comercial_sazonal_sync.encerrado_em`; encerrado some dos cards, da busca e do selo, e não é mais lido (página e cron). Só liderança; reativável.
- **Corrida de vendas e Condições exclusivas** (v1.99.0, `condicoes*.ts(x)`): planilha própria, ID **só** em `CONDICOES_PLANILHA_ID` (repositório público). Aba “Campanhas” = corridas; as demais abas visíveis = condições exclusivas. Linhas, colunas e abas ocultas não entram. Sem banco: cache de 10 min, renovado pelo “Sincronizar agora”.
- **Corridas no painel e no calendário** (v1.100.0, `corridas.ts`, `corridas-calendario.ts`, `dashboard/corridas-vendas.tsx`): só em andamento ou futuras, pelo período de vendas (BW). A planilha não traz o ano: vale o que deixa o fim mais perto de hoje. Itens virtuais (não gravados em `calendario_conteudo`); começo e fim em destaque, dias do meio com `discreto: true` (marca fina, fora das contagens). Período ilegível é avisado no painel, não descartado em silêncio.
- **Situação das corridas** (v1.101.0, `situacaoCorrida`): ativa, programada, encerrada ou sem período, pelo BW; a mesma leitura de datas do painel e do calendário.
- **Abas** (v1.102.0): quatro principais (Condições LPs, Corrida de vendas, Condições exclusivas, Períodos sazonais). Condições LPs tem sub-abas: Produtos ativos, as seções (ordem `ORDEM_SECOES`) e Conferência com as LPs. O endereço continua `?aba=<seção>`.
- **Ganhador da corrida** (v1.103.0, migration 0105, `corridas-ganhador.ts`): no cron de lembretes, corrida com fim anterior a hoje (e a partir de 04/12/2026) gera um card: solicitante Thiago Leal, responsável Gustavo, colaboradora Shayene, prazo +7 dias, prioridade 3; avisa os três. A chave (hotel + período) impede repetir; card excluído não é recriado. Nomes e prazo são constantes no topo do arquivo. O painel mostra “Falta divulgar o ganhador” enquanto o card estiver aberto. Como a planilha não traz o ano, uma linha antiga deixada por quase um ano pode ser lida como nova.
- **Status das LPs** (v1.63.0): a planilha `1ghnypK1Pyaz3c-eEClk3FC9xfb-tIKb1P0hivodzf3g` não era sincronizada depois da importação inicial (causa do Tauá João Pessoa inativo). `lps-planilha.ts` lê Novas/B2C/V4/Feriados; `lps-sync.ts` atualiza só `status_patrocinio` das LPs existentes, por grupo + URL normalizada ou nome exato. Não aproxima hotéis, não altera linhas ausentes/conflitantes, não cria/exclui LPs nem muda outros campos. Roda junto com o Comercial (manual, webhook e crons); backup do valor anterior no histórico antes da gravação, atualização condicional para evitar concorrência, lote de 4. Falhas de LPs aparecem no resultado/botão e em `comercial_sync.erro` sem interromper os produtos comerciais. Requer histórico 0057/0058; sem ele a LP não é alterada. Sem migration nova.
- Fonte: planilha do Comercial (Google Sheets, `PLANILHA_ID` em `tipos.ts`), lida como `.xlsx`. **Linhas e colunas ocultas na planilha são ignoradas de propósito** (produto oculto = fora do sistema).
- Sincroniza por: botão "Sincronizar agora", crons (dias úteis, ver `vercel.json`) e aviso do Apps Script da planilha (`/api/comercial/sync`).
- **Períodos sazonais** (aba "Períodos sazonais"): uma planilha por campanha, listada em `PERIODOS_SAZONAIS` (`sazonal-tipos.ts`). Hoje: **Black November 2026**. Lida junto com a sincronização do Comercial e também ao abrir a tela (se a última leitura tem mais de 10 min). Tabelas `comercial_sazonal` e `comercial_sazonal_sync` (migration 0083). Hotel que muda ganha destaque e aviso no sino. As condições da campanha também aparecem nos **cards normais** dos produtos (ligação pelo nome do hotel, `hotelCombina`).
- **LPs sem produto na planilha** (cadastro em Operacional > Landing Pages, grupos novas/b2c/v4) ganham card próprio na aba do seu destino/situação (ex.: LP nacional inativa → NACIONAL INATIVAS), com a faixa "Só no cadastro de LPs". Epic Pages, antigas e a aba "Controle Feriados" da planilha de LPs **não** entram.
- Conferência com as LPs compara a planilha com `landing_pages.status_patrocinio`.
- **Busca geral** (`busca-geral.tsx`): caixa acima das abas que procura em **todas** as abas (produtos, cadastro de LPs e hotéis dos períodos sazonais), por nome e pelo conteúdo das condições; ao escolher, abre a aba e o card (`?aba=…&abrir=<chave>`).

### Chat (`src/features/chat/`)
- **Prints por Ctrl+V** (v1.61.0): `colagem.ts` extrai imagens reais da área de transferência; os campos de mensagem dos chats completo e flutuante chamam `AnexoEnvio.colarImagem`, que abre a prévia existente (legenda e envio manual). Colagem de texto segue normal; não baixar imagens de HTML copiado. Mesmos formatos, redução e limite de 15 MB do envio por arquivo. Não substitui anexo enquanto envia ou grava áudio. Chat flutuante reinicia o anexo ao mudar de conversa. Sem migration nova (usa 0082).
- Mensagens em tempo real (Supabase Realtime), reações, confirmação de leitura (`chat_leituras`), envio de imagem/áudio, caixa estilo WhatsApp.
- **Revisão de peças**: menu "Revisão" → Solicitar revisão / Revisar peça (marcações sobre a imagem, com zoom/mover).
- **Falar sobre algo**: menu do clipe → "Tarefa ou tópico da ata"; Ata e item do Calendário têm o botão "Falar no chat" (abre conversa com o responsável, sem redirecionar). Vínculo com estoque/tarefa/projeto continua em "Estoque ou tarefa".
- **Troca instantânea de conversa** (`chat-agora.tsx`): a página do Chat carrega uma vez e cada clique só busca as mensagens da conversa (ação `mensagensDaConversa`), com cache e pré-busca ao passar o mouse; o endereço muda por `history.replaceState`. Não use redirecionamento de servidor para abrir conversa (causou erro de tela). `marcarConversaLida` **não** faz `revalidatePath`.
- **Não lidas ao vivo** (`contagem-chat.ts`, `ouvinte-chat.tsx`): um "quadro" no navegador mantém o total e o número por conversa; o menu, o ícone do topo e a lista do chat leem dele e se atualizam quando chega mensagem.
- **Busca na conversa** (`busca-actions.ts`) por trecho e/ou dia, "Ver mensagens anteriores", abre direto na última mensagem. **Links** nas mensagens ficam clicáveis (`texto-com-links.tsx`).
- **Nome de exibição**: cada pessoa define "como quer ser chamado(a)" no perfil (`profiles.nome_exibicao`, migration 0084); o chat usa esse nome (`features/equipe/exibicao.ts`). Foto de perfil na lista e no cabeçalho.
- **Som de notificação** (`som.ts`): toca **uma vez por mensagem recebida** (nunca ao enviar), deduplicado por id da mensagem; sem intervalo mínimo que descarte mensagens. O aviso do navegador sai em silêncio quando o painel está aberto (o próprio painel toca `public/sons/notificacao.mp3`).

### Fluxos e processos (Gestão > aba "Fluxos e processos", `src/features/processos/`)
- Hierarquia: Departamento → Macroprocessos (`proc_macroprocessos`, editáveis) → Processos (`proc_processos`, código MKT-<SIGLA>-001) → Fluxos (`proc_fluxos`: JSON `{nodes, edges}`; `dados` = rascunho de trabalho, `publicado` = última versão em vigor) → Etapas (nós do fluxo). Histórico em `proc_historico`. Migration 0085.
- **Processo ≠ tarefa**: o processo é o modelo permanente; as tarefas do quadro são execuções. Não misturar.
- Editor visual com React Flow (`@xyflow/react`, `editor-fluxo.tsx`): blocos Início/Atividade/Decisão/Aprovação/Documento/Processo vinculado/Fim, ligações com "Sim/Não", desfazer/refazer, salvamento automático, painel da etapa. Visões do mesmo dado: fluxograma, lista de etapas, por responsável. Fluxo **atual** × **proposto** (melhorias ainda não implantadas).
- Regras de qualidade (`validacao.ts`): para **publicar**, o processo tem objetivo, entrega final e dono; toda atividade tem responsável; toda aprovação tem critério; toda decisão tem ≥2 caminhos com nome; o fluxo tem Início e Fim. **Rascunhos incompletos podem ser salvos.** Editar um processo publicado o põe "em revisão" e a versão publicada continua a vigente. Revisão periódica a cada 6 meses.
- Escrita só da liderança (RLS `eh_lideranca()`); leitura para todo usuário logado (quem só lê vê a versão publicada). Fases futuras: biblioteca de procedimentos e anexos (2), permissões Administrador/Gestor/Editor/Leitor e aprovação de mudanças (3), exportação PNG/PDF, modelos e relatórios (4).

### Relatórios (`src/features/relatorios/`)
- v1.91.0: a aba **RD Station** (`?aba=rd`) tem as seções **Base de Leads** (padrão: base, meta e ano) e **E-mails Enviados** (`&sub=emails`; filtros e retorno da conexão caem nela).
- Abas: Divulgação, E-mails (RD Station), **Evolução do operacional** e Acessos e atividade. Em **toda aba** há o bloco "Como apuramos estes dados" (`como-apuramos.tsx`): **ao criar ou mudar um número de relatório, atualize o texto de fontes e fórmulas dessa aba**.
- Evolução do operacional (`operacional.ts`, `relatorio-operacional.tsx`): tarefas do quadro + atas. Gráficos próprios em SVG (`graficos.tsx`, sem biblioteca; paleta de dados validada). Seções: leitura rápida, indicadores, evolução, **quem solicita** (filtro de mês, `quem-solicita.tsx`), pontos de correção (aprovação de quem, motivos de adiamento das atas e das tarefas, atrasadas por pessoa).
- Limite conhecido: as tarefas guardam a data de criação, **não** a de conclusão; o tempo real de entrega por tarefa ainda não é medido.

- **Base de leads** (v1.89.0, migration 0100, `base-leads*.ts(x)`): na aba E-mails (RD), mesmo sem o RD conectado. `rd_leads_mensais` (um por mês) e `rd_base_posicoes` (retrato por data, com plano e limite de ativos). Valores **manuais**, só liderança (RLS); não há leitura automática do RD para esses números. Sem a migration, mostra o aviso para rodá-la.
- **Meta e histórico do ano** (v1.90.0, migration 0101, `meta-leads.tsx`, `projecao.ts`, `rd-ano-*`): a meta (275.000) é de **ativos**. `rd_meta` guarda a projeção de referência (não recalcular sozinha). “Buscar o ano” importa um mês por vez (e-mails em `rd_emails`; automações e funil em `rd_mensal_api`), respeitando o limite de ~60 consultas/hora. v1.90.2 (decisão do usuário): meses sem número informado usam o **funil do RD**, marcado “funil”; o informado tem prioridade. O funil ficou 10% a 49% acima do informado em set–nov/2026: não calcular variação entre as duas fontes. As chaves do RD existem só em produção. v1.90.1: tabela e gráfico de novos leads mostram os 12 meses do ano (mês sem número fica “—”, nunca zero); o botão de busca fica nesse bloco.

- **Planilha de leads** (v1.94.0, `leads-planilha*.ts`): fonte oficial dos novos leads por mês/ano (decisão do usuário), acima do informado e do funil. A planilha tem **dados pessoais** (colunas A a D): pedir **somente** a faixa da tabela dinâmica (F em diante), nunca baixar o arquivo inteiro. ID e gid só em variável de ambiente (`LEADS_PLANILHA_ID`, `LEADS_PLANILHA_ABA`): **o repositório é público**, não escrever o link em código ou documentação. O leitor confere as somas (por ano e o total geral) e falha em vez de mostrar número errado. A coluna sem ano da tabela é “Menor que 2018” (não é “sem data”). v1.95.0: o total da base = total geral da planilha. **Leads ativos não têm API no RD** (índice da documentação conferido em 04/12/2026): continuam informados à mão (`AtualizarAtivos`, grava a posição do dia); não estimar nem apresentar como automático.
- v1.96.1: o usuário decidiu **deixar os leads ativos manuais**. O botão Atualizar e a consulta por segmentação (v1.96.0) foram removidos sem serem testados; não recriar sem ele pedir.

### Gestão (`src/app/(app)/gestao/`)
- Abas (`gestao-abas.tsx`): **Equipe** (primeira; `/gestao` redireciona para ela), Indicadores (`/gestao/indicadores`), Fluxos e processos, Férias, Folgas, Escala de feriados, Setores.
- **Perfil do membro** (v1.98.0): `?aba=` resumo (padrão), `ponto`, `perfil` (`RelatorioDisc`, o mesmo de `/gestao/perfis/[id]`). O resumo usa regras fixas (`equipe/analise.ts`, limites em `LIMITES`, explicados na tela). **Não enviar ponto, atestado ou perfil comportamental para IA externa**; atestado não gera alerta; tom acolhedor.
- **Ponto** (v1.97.0, migration 0103, `features/equipe/ponto.tsx`, `/gestao/equipe/[id]`): só pessoal de Marketing. Dados pessoais e o **repositório é público**: nunca pôr números de ponto, atestado ou saldo em código, migration ou documentação; cargas ficam em `supabase/private/` (ignorada pelo Git). RLS: gerente vê todos; líder, o próprio e o de colaboradores. Colaborador não vê.
- **Equipe** (v1.92.0): seções `equipe-abas.tsx`: Membros (`/gestao/equipe`, um cartão por perfil ativo: cargo, contatos, ausência de hoje e perfil DISC) e Perfis comportamentais (continua em `/gestao/perfis`). Ordem por cargo em `features/equipe/hierarquia.ts` (a mesma dos contatos públicos).
- **Indicadores** são dos **chamados** (Central de Solicitações) e a tela diz isso; o tempo médio de resolução usa a data real da conclusão (histórico) e informa quantos chamados entram.
- **Escala de feriados**: diretoria e gerência (cargo com "Diretor" ou "Gerente") ficam fora da estatística (`features/feriados/participantes.ts`).
- **Modalidade na escala** (v1.68.0): cada escalado é Presencial ou Home office (`features/feriados/modalidade.ts`, coluna da migration 0089). `definirEscala(data, nome, ItemEscala[])` grava, atualiza modalidade de quem continua e avisa quem entra ou muda. Sem a migration, lê/grava sem a coluna (tudo presencial) e devolve `aviso`; a página `gestao/feriados` tenta o select com `modalidade` e cai para o sem ela.

- **Jornada na escala** (v1.85.0, migration 0098): `jornada_inicio`/`jornada_fim` opcionais (os dois ou nenhum, saída depois da entrada), escolhidos no menu Escalar com o `Select` (de meia em meia hora, `HORARIOS` em `modalidade.ts`) e mostrados com `textoJornada` na escala, no dashboard e no aviso. Gravada à parte; sem a 0098 a escala salva e avisa. Menus que fecham ao clicar fora e contêm `Select` precisam ignorar cliques em `[data-select-lista]`.
- **Ausentes na escala** (v1.83.0): cada feriado mostra “Já ausentes” (férias e folgas cujo `inicio`–`fim` cobre a data, só perfis ativos) e o menu Escalar/chips avisam quem está de férias ou de folga. A página lê de `folgas` só período e tipo, nunca a justificativa. Sem migration (sem a 0090 mostra só férias).
- **Folgas** (v1.69.0, `src/features/folgas/`, página `gestao/folgas`, migration 0090): tipos em `tipos.ts` (Folga TRE, compensação, abono, outro); autorizações = uma pessoa por função (Supervisão, Liderança operacional, Gerência, RH) em jsonb. **Privacidade:** `justificativa` e `autorizacoes` só a liderança e a própria pessoa veem (RLS). O time **nunca** recebe isso: o aviso (`avisarEquipeFolga`, manual pelo botão) leva só nome, período e tipo, e a lista "Ausências do time" do colaborador é lida com a chave de serviço **sem** essas colunas. Registrar avisa só a pessoa (com quem autorizou); mudar período/tipo/pessoa de folga já avisada ao time zera `equipe_avisada_em` para o botão voltar. Colaborador acessa por "Minhas folgas" (menu `soColaborador`). Notificação tipo `folga`.
  - v1.70.0: **retorno** (`folgas.retorno`, migration 0091): sugerido por `proximoDiaUtil` (pula fim de semana, não conhece feriado) e editável; entra no aviso do time e na lista de ausências. Sem a 0091, grava/lê sem a coluna e avisa. **RH** (`PESSOAS_RH` em `tipos.ts`: Raquel Sampaio, Luiza Zanelatto, Rayane Gomes) não são usuárias do painel: a autorização do RH guarda o `nome`, as demais funções guardam `profile_id` (`Autorizacao` aceita os dois). Para mudar a equipe do RH, edite `PESSOAS_RH`.

- **Ausentes hoje** (v1.87.0, `ausentes-hoje.tsx`): selo na barra superior para **todos os membros**, com quem está de férias e/ou folga na data (clique abre nomes, período e retorno); some quando não há ninguém e no celular (abaixo de `sm`). Lê com a chave de serviço só pessoa e período (e `retorno`): **nunca** justificativa, autorizações nem o tipo da folga. Aparece sem depender do botão de avisar a equipe. Sem migration.

### Notificações push (`src/lib/push.ts`, `public/sw.js`)
- v1.70.1: o service worker antes **engolia todo push se o painel estivesse em foco** (supunha aviso interno, que só existe no chat) — caso real: aviso de folga não chegou ao Jonas. Agora só o chat com o painel em foco é suprimido; os demais sempre mostram o pop-up e mandam `postMessage({tipo:"notificacao"})` às janelas, e `bell.tsx` faz `router.refresh()` para atualizar o sino. Ao criar notificações de outros tipos, não conte com aviso interno. Sem migration.
- v1.71.2: ícones da notificação: `icone` = `/marca-icone.png` (estrela colorida) e `badge` = `/marca-badge.png` (`src/app/marca-badge.png/route.ts`, `sharp`: silhueta branca/transparente gerada da logo, porque o Android pinta o ícone pequeno só pelo alfa; colorida vira quadrado). O push leva as duas URLs absolutas; o `sw.js` as usa, com título por assunto (`ASSUNTOS` por tag: folga, escala-feriado) e a frase no corpo. **Limite:** quem ainda tem o service worker do domínio antigo (`departamento-de-marketing.vercel.app`) continua com o visual antigo (letra "D" no lugar da estrela) e cliques que falham; a saída é desativar e ativar os avisos no domínio atual. `sharp` é dependência declarada (precisa constar no `package.json` para a Vercel incluí-lo).
- v1.68.1: o payload leva a **URL absoluta** do painel atual (`NEXT_PUBLIC_SITE_URL` ou `https://departamento-de-marketing-lv.vercel.app`). Quem ativou os avisos no domínio antigo `departamento-de-marketing.vercel.app` (conta antiga, hoje 404 `DEPLOYMENT_NOT_FOUND`) ainda tem assinatura no banco; com URL relativa o clique abria o domínio morto. O service worker só reaproveita aba do mesmo endereço do destino. Sem migration.

### Perfis comportamentais (Gestão, `src/features/perfis/`)
- v1.72.0: cartões mostram "Posição dominante" e "Secundário" por extenso (nome + letra) e a data da pesquisa, no lugar da etiqueta "S / D". **Histórico** em `perfis_historico` (migration 0092; `unique(perfil_id, participante_id)`): a sincronização com a DISC RH grava **todas** as pesquisas concluídas de cada e-mail (o perfil principal continua sendo a mais recente). O perfil individual tem "Evolução entre pesquisas" (`grafico-evolucao.tsx`: SVG, escala fixa -24..+24, 4 linhas D/I/S/C, tabela e diferenças da anterior para a mais recente). Sem a 0092 ou sem registros, mostra só a pesquisa atual; a sincronização avisa que falta a migration. A nova pesquisa (janeiro) aparece depois de **Sincronizar com a DISC RH**.

### Setores (página inicial, `src/features/setores/`)
- v1.73.0: tabela `setores` (migration 0093; `membros` jsonb `{profile_id, funcao}`; semente: Operacional, Criação, Mídias Digitais). Edição em Gestão → Setores: liderança vê, **só o gerente** grava (RLS `eh_gerente()`). A página pública (`src/app/page.tsx`, `SetoresPublicos`) lê com a chave de serviço, mostra só perfis ativos (nome, foto, função) e **some** enquanto não houver texto nem pessoa, ou sem a migration. O conteúdo é público: nada interno.
- v1.74.0: seis áreas, na ordem Diretoria, Gerência, Supervisão (primeira linha) e Operacional, Criação, Mídias Digitais (segunda). Novas áreas entram como linhas em `setores` (id, nome, ordem), sem mudar código. Migration 0094.
- v1.75.0/1.75.1: **Liderança Operacional** é área própria (`lideranca-operacional`, migration 0095): quem lidera fica nela, não no cartão Operacional. Organograma em 3 linhas (`setores-publicos.tsx`): `TOPO` (Diretoria, Gerência, Supervisão), `MEIO` (Liderança Operacional, na coluna central) e os demais (setores) embaixo. v1.75.2: chaves laterais (`Chave`, SVG que estica com o grupo) rotulam Lideranças (topo + meio) e Setores; abaixo de `lg` viram subtítulos.

### Barra superior
- v1.91.1: **abaixo de `xl` (1280 px) é compacta** (tablet): online e ausentes só com número, sem nome/cargo/papel e sem textos nos botões. Ao pôr algo novo na barra, siga a mesma regra e use `whitespace-nowrap`.

### Página inicial
- v1.76.0: menu superior fixo em `src/features/portal/menu-superior.tsx` (itens em `ITENS`). A raiz da página usa `overflow-clip` (com `overflow-hidden` o `sticky` não funciona). Sem migration.
- v1.76.1: a palavra rotativa do título (`TextoRotativo`) é `block`: fica sempre na linha de baixo, qualquer que seja o tamanho.

### Menu lateral
- v1.71.5 (Perfis comportamentais): quem sai da equipe tem o perfil apagado **e** o e-mail incluído em `EMAILS_FORA_DA_EQUIPE` (`src/features/perfis/tipos.ts`), senão a sincronização com a DISC RH recria a linha. Jessica Esteves (social.media@litoralverde.com.br) foi removida; backup da linha no scratchpad. Sem migration.
- v1.71.4: a aba **SEO (Surfer)** saiu de Relatórios (`relatorios/page.tsx`; `?aba=surfer` agora cai em Divulgação). `relatorio-surfer.tsx`, `lib/surfer.ts` e o texto em `como-apuramos.tsx` ficam no projeto; para reativar, recoloque a aba e o ramo `aba === "surfer"`. Sem migration.
- v1.71.3: o item **Criação** foi removido de `NAVEGACAO` (`src/lib/navigation.ts`) a pedido do usuário ("não está servindo pra nada"). A rota `/criacao` e o código de `src/features/criacao/` continuam no projeto; para reativar, recoloque o item (href `/criacao`, ícone `Palette`, gradiente `from-fuchsia-500 to-purple-600`). Sem migration.

### Antecipação e cards automáticos (`src/features/antecipacao/`, v1.104.0, migration 0106)
- Roda no cron de lembretes (diário, 8h). 7 dias antes (`DIAS_ANTES`): aviso no sino e push para **todos os ativos** e bloco “Antecipe-se” no painel. Fontes: projetos Eventos/Feiras/Famtour; calendário (Treinamento Agentes, Visita, Gravação); começo de corrida; feriados.
- Cards (um por entrega, decisão do usuário): evento/feira/famtour = Matéria, E-mail, Vídeo; treinamento = Lâmina de agradecimento, Lâmina do campeão do sorteio (se houver), E-mail. **Prazo = 4 dias após o término** (`DIAS_APOS_TERMINO`; fim de semana ou feriado vai para o dia útil seguinte), v1.104.1. Visita, gravação, corrida e feriado só avisam.
- #TMJLV: um card por mês na primeira semana, prazo dia 7 (ou dia útil anterior).
- Solicitante/responsável/colaboradora e prioridade em `card.ts` (usado também pelo ganhador da corrida). A chave não leva a data no card: se a data do evento mudar, avisa de novo mas **não** recria nem move o prazo; card excluído não volta.

### Dashboard
- v1.91.2: toda grade que contém o letreiro (ou outro texto em linha única) precisa de `grid-cols-1` no tamanho base; sem isso a coluna cresce até o `w-max` e a página rola para os lados no tablet.
- v1.78.1: `proximoDiaUtil(iso, extras)` pula fim de semana, feriados **nacionais** (`features/feriados/calendario.ts`) e `feriados_extras`; pontos facultativos não são pulados. `AlertasDestinos` nunca retorna `null`: sem destino (planilha sem a semana ou só “TODOS”) mostra `SemDestinos` com o motivo. Sem migration.
- v1.84.0: o mesmo quadro mostra a **escala dos próximos feriados** (`escala-proximos.tsx`): feriados nacionais, facultativos e extras dos próximos 45 dias (sem nenhum, o próximo). Com escalados, nomes e modalidade; sem escalados e com `escala_avisos` na data, “Todos de folga”; senão, “Não definida”. Sem migration.
- v1.71.1: o quadro é um carrossel (`carrossel-ausencias.tsx`, client): folgas primeiro, férias depois; setas, rolagem por toque e atalhos "Folgas"/"Férias". O servidor monta os itens (textos e cores prontos) e só passa dados simples ao client.
- v1.71.0: `ProximasAusencias` (`features/dashboard/proximas-ausencias.tsx`, só gerente e líder, abaixo de alertas de destinos + divulgação, com `ComLimite` de 15 s): férias e folgas em andamento ou que começam em até 45 dias (`DIAS_A_FRENTE`). Mostra só nome, tipo, período e retorno, **nunca** a justificativa. Sem a migration 0090 mostra só férias; sem a 0091 lê sem `retorno`. Férias mostram retorno = próximo dia útil. Sem migration nova.
- Notícias (`noticias/rss.ts`): procurar fotos no resumo e em `content:encoded` do RSS; ignorar banners publicitários (`al-banner`) e scripts antes de extrair imagens. A Revista Hotéis envia fotos editoriais no conteúdo completo. Correção v1.60.2, sem migration.
- Turismo (v1.60.3): algumas matérias, como a de Pomerode/Família Lima, não trazem foto nem em `content:encoded`. Após selecionar as notícias, `completarImagens` busca as capas ausentes na página (`og:image`, Twitter ou `wp-post-image`), em paralelo, com timeout de 5 s por página, dentro do cache de 15 min. Não buscar páginas de todos os itens do feed nem usar a primeira imagem arbitrária do HTML (pode ser publicidade). Sem migration.
- Blocos lentos (agenda, alertas de destinos, divulgação, painel da liderança, calendário, notícias) usam `ComLimite` (limite de tempo) e, ao estourar, tentam de novo sozinhos até 3 vezes (`AvisoDemora`). Os dias dos alertas de destinos são lidos em paralelo.

- **Alertas oficiais** (v1.88.0, `noticias/oficiais*.ts`, `bloco-oficiais.tsx`): INMET (`apiprevmet3.inmet.gov.br/avisos/ativos`; derruba a conexão sem User-Agent com cara de navegador) e Defesa Civil via feed CAP do IDAP (`idapfile.mdr.gov.br/idap/api/rss/cap`, ~30 MB: guardar só a lista resumida, nunca no cache de fetch). Cruzamento pelo **código IBGE** do município (a IA informa o `municipio` de cada lugar; homônimo sem estado não é ligado). Mensagens sem código usam o `areaDesc`; área estadual aparece com ressalva e não conta no selo de alerta. Fonte que falhar é dita na tela: **nunca** mostrar “sem alerta” sem ter consultado. Destino no exterior não é coberto. Cache de 15 min; falhas vão para o log como `[alertas oficiais]`. Sem migration.
  - v1.88.1: o IDAP não baixa em 30 s no servidor da Vercel (sem Range nem gzip). A Defesa Civil é lida pela rota pública `/api/alertas/defesa-civil` (`maxDuration` 300, cache de CDN; só dados públicos) e buscada pelo navegador (`defesa-civil-contexto.tsx`). **Não** voltar a baixá-la dentro da renderização da tela.

### Desenvolvimento e Contatos
- v1.66.0: WhatsApp opcional em Meu perfil e Configurações/usuários. `normalizarWhatsapp` aceita máscara, DDD e DDI e salva só dígitos; vazio remove o contato. Migration 0088 aplicada manualmente pelo usuário, sem alterar RLS nem publicar o número nos contatos públicos. Gravação separada para não bloquear outros dados sem a coluna: informa a migration pendente se houver número preenchido; não acusa sucesso do WhatsApp não salvo.
- v1.65.0: `TextareaFormatada` nos roteiros de feedback/resumo/1:1 converte a estrutura HTML colada em Markdown (Turndown + GFM), sem inserir HTML; texto comum mantém a colagem nativa. Tabelas sem cabeçalho mantêm todos os dados, com cabeçalho vazio. Tabulações reais podem virar tabela; nunca inferir colunas por espaços ou reescrever conteúdo antigo. `TextoFormatado` (react-markdown + remark-gfm, sem HTML bruto/imagens) exibe os roteiros salvos/resumos e a impressão, inclusive Markdown já existente. Conteúdo continua string no schema atual. Tabelas antigas já gravadas sem delimitadores precisam ser coladas novamente da fonte. Sem migration.
- v1.64.2: textareas dos roteiros de feedback, resumo e conversas 1:1 usam `autoAjustar` do componente `Textarea`. A altura acompanha input e valores controlados; `ResizeObserver` recalcula ao revelar etapas ocultas ou mudar a largura. Respeita `rows`/altura mínima e preserva refs/eventos. Uso opcional para manter os limites próprios das caixas do chat.
- Planos de ação podem ser **excluídos** pelo gerente ou por quem os criou (`excluirPlano`; sem regra de exclusão no banco, a permissão é conferida no servidor).
- Contatos públicos: ordem pela hierarquia do cargo (Diretor → Gerente → Coordenador → Supervisor → Líder → Analista → Assistente → Auxiliar → Estagiário).
- Marca (`nome-marca.tsx`): "DEPARTAMENTO DE MARKETING" em destaque e "Litoral Verde Operadora" abaixo, sem corte.

### Tarefas (Operacional)
- **Obrigatórios na criação manual** (v1.64.0): `validacao-criacao.ts` exige responsável, solicitante não vazio, prazo com data real e prioridade inteira entre 1 e 5 no Novo card e na Server Action. Solicitante é gravado junto com a tarefa (sem fallback que criava sem ele; ausência da migration 0086 mostra aviso). Responsável precisa estar ativo. Duplicação só cria cópia se a origem tiver esses dados; completar e salvar a origem antes. Não há alteração retroativa de tarefas antigas nem mudança nos fluxos automáticos de chamados/atas/projetos/chat. Sem migration nova.
- v1.63.0: manter **Excluir tarefa** à esquerda no rodapé, ao lado das demais ações, e calcular sua visibilidade por `lideranca || responsavel_id === usuarioId` no quadro, acompanhando o responsável atual. Duplicar não substitui Excluir.
- **Duplicar tarefa** (v1.62.0): botão no detalhe copia os campos salvos e conteúdo para uma tarefa independente em `a_fazer`, título com `(cópia)`, novo código/data/histórico. Exige salvar edições antes. Origem lida sob RLS; liderança mantém o responsável, demais usuários ficam responsáveis pela cópia (mesma regra de criação de cards). Preserva prazo como timestamp e copia apenas colunas opcionais presentes. Não copia anexos, conversas, estoque ou vínculos de chamado/projeto/etapa/ata/Notion. Abre a cópia no quadro. Sem migration.
- **Solicitante**: campo de lista (nomes do organograma da Litoral Verde, em `src/features/operacional/solicitantes.ts`) no card e no novo card. Para atualizar o organograma (entradas, saídas, cargos), edite essa lista. Coluna `tarefas.solicitante` (migration 0086).
- **Linha do tempo do card** (`tarefa_historico`, migration 0087): status, prazo, responsável, colaborador, solicitante, prioridade e título geram registros (`src/features/operacional/historico.ts`). **Adiar o prazo** de uma tarefa que já tinha prazo exige **motivo** da lista (`MOTIVOS_PRAZO`, os mesmos das atas) e uma observação opcional; a validação é no servidor (`salvarTarefa`). Os adiamentos e motivos alimentam Relatórios → Evolução do operacional. Mudanças de prazo feitas por outros caminhos (ex.: sincronização com a ata) ainda não são registradas.
- **Solicitante** inclui as reuniões (de vendas, de Marketing, V4, MKT <> Grupos/Inter/COM) no topo da lista; elas formam a área "Reuniões" nos relatórios.
- Campos de data usam sempre `InputData` / `SeletorData` (calendário do painel), nunca `<input type="date">`.

- **Recorrência** (v1.93.0, migration 0102, `recorrencia*.ts(x)`): lista explícita de datas (até 60; a repetição só preenche a lista), cada uma é o **prazo** de um card criado `antecedencia` dias antes. Gera no cron de lembretes e ao abrir `/operacional`; índice único (série, data) + `geradas` impedem duplicar ou recriar card excluído. Os novos copiam o **card de origem** (`recorrencia_data` nula) como está salvo, ou `modelo` se ele sumiu. Só liderança ou responsável define; parar não apaga cards. A tabela só é acessada pelo servidor.
- **Vários colaboradores** (v1.86.0, migration 0099): `tarefas.colaboradores` (uuid[]) guarda todos e `colaborador_id` repete o primeiro. Ler sempre com `colaboradoresDe()` (`colaboradores.ts`) e gravar as duas colunas (`gravarColaboradores`). RLS de leitura/edição inclui `auth.uid() = any(colaboradores)`. Sem a 0099 grava só o primeiro e avisa. Máximo 10; o responsável não entra na lista.
- **Comentários** (v1.81.0): ficam em `tarefa_historico` (`campo = "comentario"`, texto em `detalhe`, até 2000), sem migration nova (usa a 0087). `comentarTarefa` confere o acesso pela RLS, grava com a chave de serviço e avisa responsável e colaborador (sino e push). Só o autor edita (v1.82.0, `editarComentario`; a hora da edição fica em `para`, sem guardar o texto anterior e sem novo aviso); não há exclusão. É diferente da “Conversa sobre este card”, que vai para o chat. Consultas ao histórico para relatórios devem filtrar por `campo`.
- **Suspenso e Cancelado** (v1.80.0, migration 0097): motivo obrigatório (validado em `moverTarefa`, `salvarTarefa` e no quadro por `DialogoParada`), gravado em `tarefas.status_motivo` e na linha do tempo; prova opcional vai para os anexos do card (“Prova - <status> - arquivo”). Não contam como pendentes nem atrasadas: para filtrar tarefas em aberto no banco, use `STATUS_ATIVOS`, nunca `neq("status","concluida")`. A ata não reativa card parado ao concluir a reunião. Card novo não nasce parado.

### Solicitações pelo chat (`src/features/chat/solicitacoes-actions.ts`)
- v1.68.2: toda informação da solicitação tem de chegar ao card: título, descrição (detalhes, link, solicitante), prazo, link, `tarefas.solicitante` (com fallback se faltar a 0086) e o **print de prova**, copiado do bucket `chat-solicitacoes` para `tarefa-anexos` + linha em `tarefa_anexos` (caminho `<tarefa>/sol-<arquivo>`, ver `copiarProvaParaCard`). Ao editar a solicitação, o anexo do card é trocado/removido junto. Falha ao anexar não impede a criação da tarefa. Tarefas criadas antes da 1.68.2 não receberam o print (sem backfill). Sem migration nova.

- v1.77.0: o menu do clipe se chama **Fazer uma solicitação**. Campo opcional **Link do botão (CTA)** (`chat_solicitacoes.link_cta`, migration 0096): aparece no cartão e na descrição da tarefa. Sem a 0096, o link é gravado dentro dos detalhes.

- v1.78.0: **Detalhes** da solicitação e **Descrição** da tarefa usam `EditorFormatado` (`components/shared/editor-formatado.tsx`, contentEditable que grava Markdown; conversão em `lib/markdown-editor.tsx`). Exibir com `TextoFormatado`; em resumos e busca, `textoPlano()` (`lib/texto-plano.ts`). Nunca inserir HTML colado direto. Sem migration.

### Treinamentos no Calendário (`src/features/calendario/treinamentos-*.ts`)
- v1.79.0: planilha `1NIS3gUwt1VkXHmOpE-dmSTTji2vCCtI8ptUX_NvZAy4` (DATA, Destino, Produto, Observações) → `calendario_conteudo` tipo “Treinamento Agentes”. Roda no cron da divulgação e ao abrir o Calendário (30 min). Chave em `notion_id` (`treino-inter:<destino-produto>:<vez>`). A planilha manda na data e no “Ocorrido” (→ Concluído); nome, responsáveis, lembretes e canais do painel são preservados; item lançado à mão na mesma data é ligado, não duplicado. Nada é excluído: item apagado no painel volta enquanto a linha existir. Sem ano na célula, o ano é inferido. Itens do tipo “Treinamento Agentes” mostram a etiqueta escrita (`etiquetaDe`, em `lista-calendario.tsx`) no calendário geral, na lista e no do dashboard. **Armadilha:** a data é lida pelo texto exibido na célula, porque o valor interno de algumas tem dia e mês trocados. Sem migration.

### Atas (`src/features/atas/`)
- Pendências vêm da última ata, com o andamento real da tarefa ligada (`vivo.ts`). Itens têm "Falar no chat".

### Senhas (Operacional)
- Cada pessoa edita/exclui as senhas que cadastrou; o gerente mexe em todas. Filtro: ativos/antigos → usuário (Redes sociais e Outras não são usuários).

## Memória do projeto
Decisões duradouras (IA = Google Gemini grátis; conta Vercel nova; UI moderna) ficam na memória do Claude Code do projeto, não aqui.
