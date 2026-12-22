# Componentes comuns da suíte — referência Retomar

Os aplicativos mantêm sua identidade e seus modelos de dados. Esta pasta é a fonte de referência dos componentes distribuídos em cópias locais idênticas, sem CDN ou dependência de outro app em tempo de execução. Não substituir a implementação nativa de Retomar ou Silhuetta quando ela possui contratos de dados antigos.

- `suite-ui.css`: geometria de atalhos, nuvem, engrenagem, títulos de configurações e bandeira de estado.
- `suite-ui.js`: painel de instalação, estado visual derivado do indicador real, integração de histórico somente para os apps sem navegador próprio.
- `suite-sync.js`: AES-GCM 256, PBKDF2 SHA-256 (310 mil iterações), arquivo protegido independente, verificação após reler o Gist e checagem de mudança remota antes do envio. A migração é voluntária e cria outro Gist sem apagar o antigo.

Distribuir `suite-ui.*` nos quatro outros projetos e `suite-sync.js` em Concursos, Estante e Leituras. Cada app inclui os arquivos no shell offline e incrementa sua própria versão. Testar em 320, 360, 768 e 1440 px, em contexto isolado. O teste criptográfico usa somente dados e tokens fictícios.

A migração exige confirmar sincronização do aparelho, atualizar os demais dispositivos e reconectá-los ao backup protegido. Conteúdos históricos do Gist antigo continuam sem criptografia; remover o Gist antigo é uma decisão separada de quem o possui, após conferir todos os registros. Usar e guardar o token original para abrir a cópia protegida. Não armazenar tokens em arquivos ou testes reais.

Conflitos simultâneos são detectados antes de enviar e após reler; não prometer transação atômica em Gists nem mesclar automaticamente esquemas distintos. Manter a recuperação e confirmação de substituição de cada app.

## Etapa 2 — componentes de edição (1.1)

Atributo opt-in `data-suite-components` no HTML: `estante`, `leituras`, `concursos` ou `silhuetta`. A mesma folha define medidas, foco, feedback de botões, campos, menus, títulos e superfícies de janelas e avisos breves. Ajustes seguem o Retomar 1.15.3 (46 px para ações principais, raio de 12 px e diálogo de 20 px). Os temas, controles compactos, posição original dos overlays, ações de desfazer, confirmações críticas e modelos de dados continuam locais. O Silhuetta preserva a distância do aviso à barra inferior. `RetomarSuite.notify` é somente para avisos transitórios sem ação, usado em Concursos após a confirmação da cópia pelo navegador.

Não carregar a camada opt-in no Retomar: ele continua sendo a referência nativa.

### Etapa 3 — superfícies e hierarquia (CSS 1.2.0)

Painéis de 16 px, linhas/cartões de 13 px, espaçamento entre seções de 14 px e
entre itens de 8 px, com sombra discreta derivada do tema. As configurações de
aparência agrupam os controles existentes. O CSS não altera dados nem handlers;
preserva tabelas no desktop, cores semânticas, fontes próprias, temas locais,
estante sem rolagem interna e anatomia do Silhuetta. Retomar continua nativo.

## Revisão da etapa 3 (1.3)

Corrige alinhamento e contraste em Leituras, navegação Voltar em preferências salvas automaticamente, dimensões de instalação, estados duplicados e avisos. A busca de Gists percorre todas as páginas e recusa cópias ambíguas. Para trocar o token, use o novo token de acesso e informe a chave original separadamente. A chave fica local, nunca integra a cópia de segurança. Retomar mantém sua própria recuperação nativa. Se a chave original foi perdida, é necessário restaurar um backup local; não se cria uma nova cópia durante uma recuperação malsucedida.

## Etapa 4 — foco, teclado e fechamento (1.4)

O componente de interação reúne a ordem dos alvos de Tab, ciclos do foco,
nome acessível da janela e devolução de foco ao controle equivalente após
uma renderização. Respeita elementos desabilitados, ocultos, radiogrupos e
`details` recolhidos. As janelas de sincronização começam no controle de
fechar ou na própria janela, sem abrir o teclado automaticamente. Campos de
credenciais em edição recebem confirmação antes do descarte; não são
transferidos para o histórico. Cada aplicativo conserva seu coordenador de
navegação, confirmações de dados, identidade PWA e formato de armazenamento.
Retomar conserva sua implementação nativa de referência.

## Etapa 5 — listas, pesquisas e filtros (1.5)

Os controles optativos `suite-list-*` seguem as alturas de 44 px, os cantos
de 12 px e a hierarquia de foco do Planejamento. Seleções mantêm as cores
locais; filtros ativos mostram a contagem e uma ação de restauração.
`normalizeSearch`, `resultCount` e `setResultCount` permitem a mesma
comparação sem acentos e a mesma linguagem de contagem, sem modificar dados.
O X limpa somente a pesquisa. Limpar filtros restaura a lista completa,
mantendo a ordenação e as opções de apresentação. O histórico do Silhuetta
mantém paginação, filtro de região e rascunhos, sem introduzir uma busca
desnecessária. O Retomar conserva sua implementação nativa.

## Etapas 6–8 — formulários, navegação e acabamento (1.6)

Erros de edição ficam vinculados ao campo (rótulo, mensagem, foco e correção),
sem substituir as validações de negócio. A confirmação de descarte dos
editores de Leituras usa uma fotografia apenas em memória dos campos e
seleções; Voltar, Escape, X, Cancelar e fundo consultam o mesmo estado.
Configurações salvas automaticamente mantêm seu comportamento.
As setas/Home/End percorrem os seletores de visão de Estante e Leituras.
Concursos e Silhuetta conservam seus gestos existentes, protegendo controles,
rolagens horizontais, seleção de texto e cancelamentos. A transição breve
de Leituras é exclusiva da troca de visão e respeita movimento reduzido.
Cantos, foco, hierarquia de formulário e dimensões se aproximam da
referência Retomar sem trocar cores, fontes, ícones de marca ou dados.
