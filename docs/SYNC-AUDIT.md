# Auditoria de sincronização — 1.15.22

Revisão do código e testes com dois navegadores isolados e transporte Gist simulado; sem acesso a dados pessoais.

| Dados | Estado |
| --- | --- |
| Planejamento: tarefas, áreas, hierarquia, ordem manual, prioridades, prazos e arquivamento | Sincronizados no arquivo principal, revisão por campo/grupo. |
| Bicicleta: sessões finalizadas, edição, exclusão e IGP | Sincronização por sessão; exclusões por tombstone. |
| Bicicleta: meta padrão, meta semanal, gráfico, semana de domingo a sábado, resistência, perfil e planos legados | Sincronizados por campo/grupo. |
| Academia: treinos, exercícios, personalização e marcações | Sincronizados por campo e por dia. |
| Aparência compartilhada e por guia | Sincronizada; migração dos valores antigos, recuperação local e restauração com nova revisão. |
| Desfoque atrás das janelas | Sincronizado por guia e perfil compartilhado, preservando a compatibilidade do arquivo de aparência anterior. |
| Planejamento: agrupamento, ordenação das tarefas e dos subitens | Sincronizados por campo. |
| Planejamento: fuso e opções da central de lembretes | Sincronizados por campo. |
| Planejamento: subitens recolhidos, filtros ativos, pesquisa, seleção, paginação | Locais por natureza da navegação. A classe de visualizações salvas permanece apenas como legado de código, sem interface ativa. |
| Lembretes: adiamentos e dispensas | Locais, assim como inscrição, permissões e preferência push de cada aparelho. |
| Bicicleta: cronômetro aberto, meta específica da próxima sessão, agenda legada, tela ligada, aviso de inatividade | Locais ou temporários por desenho atual. |
| Conexão, token, permissões, cache, estado da navegação | Locais por segurança ou por natureza da interface. |
| Vídeo de topo | Recurso retirado. Arquivos antigos não são apagados automaticamente. |

## Proteções e limites

- Preferências antigas diferentes do padrão não perdem para padrões sem revisão. Alterações explícitas com revisão têm precedência; conflitos simultâneos no mesmo campo convergem deterministicamente. A cópia da aparência anterior é criada antes da substituição remota e pode ser restaurada pela configuração de aparência. Ela não recupera retroativamente dados já perdidos antes da atualização.
- O desfoque e demais preferências complementares usam arquivo criptografado separado, mantendo compatibilidade com o esquema anterior da aparência.
- As categorias independentes são conferidas mesmo quando outra falha. A nuvem permanece em erro parcial até todas serem verificadas; a conexão mostra a última conferência por categoria. Falha no arquivo principal, autenticação ou conexão ainda pode impedir a rodada.
- O Gist não oferece atualização condicional transacional conjunta. Releituras e combinação por revisão reduzem conflitos, mas escritas exatamente concorrentes podem precisar de nova rodada.
- A validação final em dispositivos físicos continua distinta dos testes automatizados.
