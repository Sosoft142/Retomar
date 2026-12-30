# Histórico

## 1.17.13

- Planejamento: utiliza o mesmo seletor integrado de data e horário do início/fim da Bicicleta, mantendo prazo só por data ou sem prazo.

## 1.17.12

- Planejamento: campos separados de horas e minutos, sem o seletor de horário do Chrome/Android.

## 1.17.11

- Silhuetta usa os scripts e estilos já instalados com a versão atual, sem aguardar a rede ao trocar de guia.

## 1.17.10

- Silhuetta aguarda os dois estilos antes de exibir os cartões e oferece nova tentativa se o carregamento falhar.

## 1.17.9

- Janelas e formulários de tarefas e áreas separados do controlador principal. A ordenação de subitens continua funcionando após atualizar a busca.

## 1.17.8

- Silhuetta com módulo próprio para datas e histórico de medidas. Planejamento com consulta de subitens e exibição de filtros separadas do controlador principal.

## 1.17.7

- Planejamento por área com menos varreduras da lista, índice de subitens sob demanda, categorias de configurações separadas e cabeçalho compacto da Academia em telas estreitas.

## 1.17.6

- Fundos animados em Worker com renderizador compartilhado, carregamento sob demanda do Silhuetta, busca e sincronização otimizadas.

## 1.17.5

- Remove código e estilos de navegação e aparência legada do Silhuetta independente, mantendo seus dados e a guia integrada.
- Preserva alterações de fundo feitas em janelas diferentes, reduz realocações do canvas e mantém pendências de sincronização durante a conferência.
- Remove importações e variáveis sem uso e adiciona testes de regressão.

## 1.17.4 — 27/12/2026
- Silhuetta: centralizar ajuda, datas e CSV nas configurações, remover atalhos redundantes e corrigir os seletores de registro. Cache v104.

## 1.17.3 — 27/12/2026
- Silhuetta: nuvem contextual única no topo, título principal sem duplicatas, painéis e superfícies internas com a transparência do Retomar. Planejamento: título no celular e seletor dimensionado para os quatro rótulos. Busca do Planejamento alinhada e tipografia dos cabeçalhos e cartões padronizada entre as quatro guias. Cache v103.

## 1.17.2 — 27/12/2026
- Silhuetta: botão Medir no cabeçalho do desktop e botão flutuante no celular, compartilhando o mesmo componente e comportamento compacto de Adicionar do Planejamento. Cache v102.

## 1.17.1 — 27/12/2026
- Silhuetta: ícone de traço fino do desenho original, lembrete compacto e ação de registro com o ícone do Retomar. Troca de posição com Academia; interface de nutrição retirada sem apagar dados legados dos backups. Cache v101.

## 1.17.0 — integração em revisão
- Nova guia Silhuetta: medidas, evolução, histórico, nutrição, rotina, metas e backups; motor existente isolado por componente. Aparência e fundos por guia do Retomar, histórico e Gist do Silhuetta preservados. Cache v100.

## 1.16.1 — 27/12/2026
- Bicicleta: semanas de domingo a sábado, com numeração consistente no histórico, metas, filtros, comparação e evolução; 27/12/2026 inicia S53. Sessões existentes preservadas. Cache v99.

## 1.15.20 — 27/12/2026
- Sincronização criptografada da Academia com histórico diário, treinos, exercícios, ordem, preferências e cores. Cache v93.

## 1.15.19 — 27/12/2026
- Desfoque atrás das janelas com prévia e quatro níveis por aparelho, independente da transparência dos painéis. Cache v92.

## 1.15.18 — 27/12/2026
- Aparência compartilhada e perfis sincronizados por campo em arquivo criptografado separado no Gist. Movimento reduzido segue o sistema de cada aparelho.
- Academia: engrenagem de configurações, backup no painel e cor da guia centralizada em Aparência. Cache v91.

## 1.15.17 — 27/12/2026
- 14 paletas fixas, independentes do ritmo e da intensidade. A seleção automática anterior passa a Originais ou Quentes conforme a intensidade salva.
- Quatro níveis de transparência com nova opção Alta transparência. Correção da opção Mais transparentes nos cartões de tarefas, pedais e treinos.
- Sombras dos painéis com novo nível Moderadas e intensidade progressiva nas três guias. Novo desfoque Leve de 6 px. Cache v90.

## 1.15.16 — 27/12/2026
- Oito novas cores de destaque e doze novas paletas de fundo. Ritmo rápido cerca de 18% mais veloz. Cache v89.

## 1.15.15 — 27/12/2026
- Aparência local compartilhada ou por guia (Planejamento, Bicicleta e Academia). Padronizar aplica o visual em edição e preserva os perfis individuais.
- Bicicleta: distâncias em km e velocidades em km/h, inclusive ao abrir perfis antigos em milhas.
- Bicicleta: indicador de semana ISO configurável no histórico, no pedal, na meta e no gráfico semanal. Revisão de espaçamento, tamanho das informações e controles de variação. Cache v88.

## 1.15.14 — 27/12/2026
- Bicicleta: IGP de referência fixa, esforço, resistência predominante e variação. Resumo e Evolução com períodos, médias, histórico e comparações. Cache v87.

## 1.15.13 — 26/12/2026
- Bicicleta: duração e pausas em horas, minutos e segundos digitáveis com teclado numérico; preserva os horários e segundos ao editar e finalizar. Exibe velocidade média e kcal/min de valores do console pelo tempo ativo, sem estimar dados ausentes. Cache v86.

## 1.15.12 — 26/12/2026
- Configurações: categorias mantêm a expansão entre atualizações e retornos; foco, descrições e área de toque revisados. Backup e motor de sincronização preservados. Cache v85.

## 1.15.11 — 26/12/2026
- Sincronização do planejamento por campo/grupo: alterações offline independentes na mesma tarefa são combinadas, preservando exclusões e vínculos. Conflitos no mesmo campo usam revisão lógica e desempate determinístico.
- Migração compatível com backups dos esquemas 1–4, proteção de formulários desatualizados e releitura antes do envio ao Gist. Atualize todos os dispositivos antes de sincronizar.

## 1.15.10 — 26/12/2026
- Cache offline isolado ao shell atual e ao escopo do Retomar; proteção reforçada no transporte compartilhado.

## 1.15.5 — 22/12/2026

- Bicicleta: títulos automáticos no histórico, detalhes e cronômetro por data, dia da semana e turno, com numeração cronológica quando repetidos. Sessões antigas são exibidas no novo padrão sem regravar os dados. Cartão Nova sessão. Cache v78.

## 1.15.4 — 22/12/2026

- Histórico da bicicleta sincronizado com o mesmo Gist criptografado: união de registros locais, revisão de edições, exclusões e confirmação por releitura. Cronômetro, agenda e preferências permanecem locais. Botão de engrenagem compacto integrado ao seletor.

## 1.15.3 — 21/12/2026

- Planejamento: alinhamento dos contadores de subitens e organização dos prazos atrasados, mantendo data e hora agrupadas e legíveis em telas estreitas. Cache v76.

## 1.15.2 — 19/12/2026

- Bicicleta: meta configurável por tempo, distância, calorias ou sem meta, no cartão de pedal livre e em Configurações. Progresso por tempo e resultado após registro manual das demais métricas. Cache v75.

## 1.15.1 — 19/12/2026

- Bicicleta: cartão compacto de pedal livre sem ilustração nem seleção de planos. Novos registros, inclusive por agendamento anterior, são de pedal livre; dados históricos, planos antigos e pedal em andamento são preservados. Cache v74.

## 1.15.0 — 19/12/2026

- Simplifica Bicicleta: duas abas, cronômetro direto, registro manual ou ao finalizar com tempo, distância e calorias do console; resumo por período, histórico editável e configurações compactas.
- Preserva armazenamento, sessões antigas, treinos, agendamentos existentes e backup. Cache v73.

## 1.14.3 — 19/12/2026

- Padroniza a apresentação de Configurações e o cartão de instalação com os demais aplicativos. Mantém a instalação nativa e o backup existentes. Cache v72.

## 1.14.2 — 17/12/2026

- Padroniza cabeçalhos, cartões, estados de seleção, botões e formulários entre Planejamento, Academia e Bicicleta.
- Aproveita melhor o cabeçalho da Academia e as ações da Bicicleta em telas estreitas; mantém o Planejamento compacto no celular.
- Atualiza a hierarquia dos estados e dos controles respeitando as preferências de Aparência. Cache v71.

## 1.14.1 — 16/12/2026

- Academia: cartões e seletor de treinos com acabamento coerente com as preferências de Aparência, progresso destacado e estado de conclusão mais nítido.
- Bicicleta: abas internas, cartões, gráficos e cronômetro refinados; a ilustração acompanha o destaque e a pausa tem indicação visual própria. Cache v70.

## 1.13.1 — 11/12/2026

- Bicicleta permite finalizar sem salvar desde o primeiro instante e também no formulário de finalização. O descarte pede confirmação e restaura o agendamento. Cache v57.

## 1.13.0 — 11/12/2026

- Nova aba Bicicleta com cronômetro, leituras manuais, planos por fases, metas, lembretes, histórico, comparação e calendário. Perfil, unidades e backup próprios. Cache v56.

## 1.12.1 — 05/12/2026

- Botão de som sempre visível no canto inferior esquerdo do vídeo, com estado e rótulo acessível atualizados pelo volume real.
- Fechar com ícone menor, preservando área de toque de 44 px. Cache v55.


## 1.12.0 — 05/12/2026

- Vídeo próprio no topo, autoplay sem som e botão de ocultar sem exclusão.
- Configurações de envio, repetição, controles, altura, enquadramento e páginas. MP4/WebM/Ogg até 5 MB.
- Armazenamento local no IndexedDB e sincronização criptografada em Gist separado vinculado ao Retomar; conferência, preservação em falhas e escolha de cópia em conflitos. Não faz parte do JSON de tarefas. Cache v54.


## 1.11.0 — 22/11/2026

- Personalizar Academia: cores da guia, treinos e exercícios; cartões/lista, tamanhos de miniatura e opções de descrição, progresso, caminhada, orientações e exercícios feitos.
- Preferências no backup da Academia, com migração compatível do formato anterior, proteção contra edição concorrente e restauração da aparência padrão.
- Deslize entre Planejamento/Academia e entre treinos, com retorno visual, movimento reduzido e proteção de rolagem, bordas, campos, links, alças e formulários.
- Marcar exercícios preserva os cartões, as miniaturas e as descrições abertas. Arraste atualiza destino durante a rolagem e mantém velocidade baseada em tempo; segundo dedo cancela.
- Revisão visual em PC e 360 px e testes automatizados de gestos, integração, migração e personalização. Cache offline v53.

## 1.10.1 — 22/11/2026

- Corrige cópia e restauração de dados vazios da Academia e apresenta erros de download sem liberar uma restauração insegura.
- Preserva outro rascunho quando um salvamento ou a leitura de arquivo termina depois de abrir outro formulário.
- Reconhece vídeos em links entre parênteses/Markdown, evita miniaturas duplicadas e permite tentar novamente após falhas de rede.
- Atualiza a Academia na virada do dia e mantém o foco após marcar exercícios, sem bloquear o relógio por uma caixa de seleção focada.
- Rejeita nomes invisíveis em backups e atualiza o cache offline para v52.


## 1.10.0 — 21/11/2026

- Academia integrada ao Retomar com quatro treinos do roteiro original e edição de exercícios, séries, repetições, descanso, carga, caminhada e orientações.
- Ordem personalizável e marcações de exercícios por dia.
- Miniaturas automáticas a partir de links de YouTube e Vimeo na descrição, prévia e imagem opcional.
- Backup próprio da Academia; planejamento e sincronização existentes preservados. Cache offline v51.

## 1.9.0 — Subitens diretos e organização

Botão + no cartão para criar etapas; expandir/recolher todos alterna na visualização atual. Organização separa formato, agrupamento e ordem de itens/subitens, com título, mais recentes e restauração do padrão. Filtros ativos podem ser removidos individualmente. Criação, filtros, arquivo, favoritas, seleção e Desfazer verificados em lista, cartões e quatro agrupamentos. Revisão visual em PC e 360 px. Cache v50.

## 1.8.1 — Subitens na tela inicial e atualização do app

Busca pelo item principal passa a manter suas etapas, mesmo com títulos diferentes. Quando apenas uma etapa corresponde aos filtros, seu principal continua como contexto. Filtros revelam famílias recolhidas, respeitando novo recolhimento na sessão; Mostrar subitens reabre etapas ocultas sem alterar tarefas. Entrada versionada e revalidação dos arquivos do app evitam reutilizar código HTTP antigo após a publicação; offline e notificações preservados. Cache v49.

## 1.8 — Planejamento com itens e subitens reunidos

Removidos Meu dia, suas opções, módulos e preferências. O Planejamento mostra subitens abaixo do principal, abertos por padrão, em Lista compacta, Cartões e todos os agrupamentos. Prazo e prioridade organizam famílias pela tarefa principal; os subitens conservam suas informações próprias. Arquivadas reúne famílias e mostra o principal ativo como contexto quando somente um subitem está arquivado. Busca, filtros, recolhimento, paginação, ações rápidas, seleção, Desfazer e sincronização preservados. Cache v48.

## 1.7 — remoção da integração externa da agenda

Meu dia passa a usar somente tarefas do Retomar, mantendo seus formatos, filtros, ações e navegação. Removidos SDK, OAuth, leitura de eventos, compartilhamento de configuração, serviço e ferramentas da integração. Preferências antigas são limpas sem alterar tarefas ou o pareamento do GitHub. Cache v47. O Worker inclui migração para excluir apenas o armazenamento da integração, preservando notificações e suas chaves.

[Limpeza manual das contas externas](docs/REMOVER-GOOGLE-AGENDA.md). As versões descontinuadas permanecem no histórico Git.

## 1.5 — Meu dia integrado ao Planejamento

Lista/Cartões em um ou sete dias, com criação na data escolhida, conclusão, gerenciamento, ações rápidas e Desfazer sobre as mesmas tarefas do Planejamento. Busca, área e prioridade compartilhadas; andamento de Meu dia e formato independentes, salvos no aparelho. Subitens usam seus próprios prazos e não são duplicados; sair da seleção para outra tela restaura controles normais. Busca preserva foco e cursor.

## 1.4.1 — consistência entre PC e celular

Seleção oculta Adicionar no cabeçalho do PC, como já ocorria no celular; o andamento conserva seu rótulo e posicionamento ao selecionar. Renderizações mantêm foco no controle equivalente; limpar seleção retorna a Selecionar exibidas. A identificação de foco distingue abas, arquivo e listas com Mostrar mais. Meu dia conserva o foco na data, período e navegação.

Verificação funcional em Node para oito larguras e lista/cartões, incluindo toque, teclado, edição, descarte, subitens, arquivo e lote. Arraste exercitado por eventos simulados. Sem acesso ao navegador; medidas e aparência reais continuam pendentes. [Relatório](docs/reports/2026-11-13-paridade-pc-celular.md).

## 1.3 — ações rápidas, seleção e visualizações favoritas

Prazo, prioridade e andamento abrem editores compactos ao toque. Desfazer reverte a última alteração da sessão com revisões novas e rejeita registros alterados depois; inclui área, organização, arquivamento, edição e exclusão. A seleção substitui o controle de conclusão temporariamente e permite editar tarefas em lote, com revisão de concorrência e preservação da hierarquia. Visualizações favoritas salvam área, busca, filtros, agrupamento e ordenação neste aparelho e permitem aplicar, renomear e remover.

Dados, esquema, Gist, gradientes e identidade PWA preservados. Novos módulos incluídos no cache offline. [Relatório e pendências](docs/reports/2026-11-10-acoes-e-visualizacoes.md).

## 1.2 — lista, cartões, gerenciamento e avisos

Conclui os itens 4–8 da avaliação de usabilidade: lista compacta com colunas no PC, cartões em grade adaptável, editor lateral e ações agrupadas por finalidade. Nomes de prioridade e indicadores da cor da área ficam visíveis. Notificações distinguem cálculo local, permissão e agendamento aceito pelo servidor; falhas preservam o registro anterior e explicam a atualização pendente. Gradientes, dados, Gist e identidade PWA preservados.

[Relatório](docs/reports/2026-11-10-melhorias-4-8.md).

## 0.10.0 — áreas, lembretes e leitura visual

Áreas passam a usar seletor compacto e acesso a Organizar áreas. Cartões de lembretes oferecem Gerenciar e Concluir; adiar e ocultar até amanhã ficam em Opções do aviso, com explicação. Gerenciar abre as ações completas da tarefa e preserva a central ao salvar/fechar. Configurações da central organizadas em três grupos, separadas de push e opções avançadas. Prioridade usa cores e rótulos; andamento usa aparência neutra e texto explícito. Espaçamento revisto em 320/390 px, incluindo correção de altura e corte nos seletores. Sem mudança no esquema de dados.

[Relatório](docs/reports/2026-11-05-areas-lembretes.md).

## 0.9.1 — simplificação visual e espaçamento

Gerenciar e Mover passam para uma linha própria, com rótulos visíveis no celular. Mais espaço interno e entre cartões, controles de toque de 44 px e cabeçalho com ícones separados. Fundos e sombras mais discretos. Dados e funções preservados. Revisão visual em 320 e 390 px; edição e movimentação pelo teclado verificadas.

## 0.9.0 — gerenciamento e arquivamento

Botão próprio para gerenciar cartões e subitens; títulos deixam de abrir a edição e alças ficam exclusivas para arraste. Arquivo reversível em todos os status, atalho nas concluídas, lote que respeita filtros e preserva pais com subitens não concluídos. Arquivadas saem do planejamento, cronograma ativo e lembretes. Migração dos dados para esquema 4 preserva identidade, conteúdo e sincronização criptografada.

[Relatório](docs/reports/2026-11-05-arquivamento.md).

## 0.8.3 — fluidez de uso

Corrigido retorno ao topo/perda de foco ao salvar tarefas; foco restaurado nos seletores rápidos. Reaproveitamento de filtros, índice de subitens, texto pesquisável e conversões de fuso; resultados idênticos não remontam os controles. Grade de áreas ampliada em telas maiores e regras móveis substituídas removidas. Sem mudança no esquema dos dados, Gist ou identidade PWA.

[Relatório de revisão](docs/reports/2026-11-03-fluidez.md).

## Manutenção do fluxo de desenvolvimento — sem nova versão do app

Orientação curta, mapa de leitura por tarefa, estado atual separado do histórico e ferramentas determinísticas de verificação/preparação de publicação. Sem alterações em `dist/`, servidor ou dados. A versão do app permanece 0.8.2.

[Histórico integral até 0.8.2](docs/history/CHANGELOG-ate-0.8.2.md).
