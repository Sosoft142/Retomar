# Onde procurar

Lista de melhorias acordadas e próximas etapas: [IMPROVEMENTS.md](IMPROVEMENTS.md).

| Objetivo | Fonte | Testes relacionados |
| --- | --- | --- |
| Bicicleta, sessões, agenda e gráficos | `dist/src/bike.js`, `bike-ui.js`, `bike-heart.js`, `bike-training.js`, `bike-insights.js`, `dist/bike.css`, `app.js`, `push*.js` | `bike`, `push`, `workflow-ui`, `service-worker` e navegador offline |
| Silhuetta, medidas, gráficos, nutrição e rotina | `dist/src/silhuetta-ui.js`, `dist/src/silhuetta/`, `dist/silhuetta/` | `silhuetta-integration`, `appearance-sync`, `background-sync`, auditoria no navegador |
| Academia, roteiro, edição, links e miniaturas | `dist/src/gym*.js`, `retomar.css` e integração em `app.js` | `gym`, `gym-ui-regressions`, `workflow-ui`; navegador em PC e 360 px |
| Personalização da Academia e gestos entre guias/treinos | `gym.js`, `gym-ui.js`, `swipe.js`, integração em `app.js`, `retomar.css` | `gym`, `gym-ui-regressions`, `swipe`, `workflow-ui`, `drag`; navegador em PC e 360 px |
| Itens e subitens reunidos, filtros, arquivo e paginação | `dist/src/app.js`, `domain.js`, `collections.js`, `retomar.css` | `subitems`, `workflow-ui`, `responsive-ui` |
| Limpeza local de recursos retirados | `dist/src/retired-preferences.js` | `integration-removal`, `workflow-ui` |
| Limpeza das contas da integração removida | `docs/REMOVER-GOOGLE-AGENDA.md`, migração de exclusão em `server/wrangler.jsonc` | `integration-removal`, `push`, `push-deployment` |
| Paridade PC/celular, lista/cartões e mouse/toque/teclado | `app.js`, `workflow-ui.js`, `forms.js`, `drag.js`, `retomar.css` | `responsive-ui`, `drag`, `fluency`; DOM Node, sem revisão visual real |
| Ações rápidas, seleção/lote, reversão e visualizações locais | `dist/src/workflows.js`, `workflow-ui.js`, integração em `app.js` | `workflows`, `workflow-ui`, `fluency`; revisão visual pendente em 1.3 |
| Renderização, ações e formulários do app | `dist/src/app.js`, `dist/src/rendering.js`, `dist/retomar.css` | `forms`, `fluency`, `extreme`; revisão visual |
| Validação, prioridades e hierarquia | `dist/src/domain.js` | `core`, `subitems`, `extreme`, `checkup` |
| Persistência e recuperação | `dist/src/repository.js` | `core`, `extreme`, `checkup` |
| Voltar, janelas e rolagem | `dist/src/navigation.js`, `dist/src/page-scroll.js`, `dist/retomar.css` | `navigation`, `qa/silhuetta-browser.mjs` |
| Arraste e listas extensas | `dist/src/drag.js`, `collections.js` | `drag`, `subitems`, `extreme` |
| Lembretes internos e fuso | `dist/src/planning.js`, `planning-ui.js` | `planning`, `planning-ui` |
| Preferências e diagnóstico push, vínculo entre aparelhos | `dist/src/sync/notices.js`, `dist/src/push.js`, `push-ui.js`, `dist/service-worker.js` | `push`, `push-status`, `push-customization`, `service-worker` |
| Envio e implantação push — endpoint publicado | `server/`, `server/deployment.mjs` | `push`, `push-customization`, `push-deployment` |
| Gist, criptografia, combinação e conexão (inclui histórico em `sync/bike-history.js` e preferências em `sync/bike-settings.js`) | `dist/src/sync/` (preferências complementares em `personalization.js`, isolamento em `companions.js`) | `sync`, `connection`, `transport`, `sync-ui` |
| Instalação e cache offline | `dist/src/pwa.js`, `dist/service-worker.js`, manifest | `pwa`, `service-worker`; verificar instalação quando alterada |
| Ferramentas de desenvolvimento | `scripts/`, `.github/workflows/pages.yml` | `workflow-tools`; `npm run verify` |

Os nomes da coluna de testes correspondem a `tests/NOME.test.mjs`. Localize o símbolo com `rg -n 'símbolo' CAMINHO`; leia o trecho e suas dependências, não todo o repositório. Para mudanças transversais, amplie o escopo antes de editar.
