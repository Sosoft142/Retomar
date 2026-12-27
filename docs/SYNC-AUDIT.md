# Auditoria de sincronização — 1.15.21

Revisão do código, sem acesso aos dados pessoais nem ao Gist real.

| Dados | Estado |
| --- | --- |
| Planejamento: tarefas, áreas, hierarquia, ordem manual, prioridades, prazos e arquivamento | Sincronizados no arquivo principal, revisão por campo/grupo. |
| Bicicleta: sessões finalizadas, edição e exclusão | Arquivo separado, por sessão; exclusões por tombstone. |
| Bicicleta: meta padrão, meta semanal, gráfico, semana ISO, resistência, perfil e planos legados | Arquivo separado, revisão por campo/grupo; não sobrescreve cronômetro, agenda ou histórico. |
| Academia: treinos, exercícios, personalização e marcações | Arquivo separado, revisão por campo e por dia. |
| Aparência compartilhada e por guia | Arquivo separado, revisões por campo; falha real relatada anteriormente ainda não reproduzida. |
| Desfoque atrás das janelas | Local, inclusive por guia; não integra o esquema da aparência. |
| Planejamento: agrupamento, ordenação de visualização, subitens recolhidos, filtros e visualizações salvas | Locais ou temporários. |
| Lembretes: fuso, antecedência, adiamentos, avisos | Preferências locais; notificações push dependem da inscrição e permissão de cada aparelho. |
| Bicicleta: cronômetro aberto, meta específica da próxima sessão, agenda legada, tela ligada, aviso de inatividade | Locais ou temporários por desenho atual. |
| Conexão, token, permissões, cache, estado da navegação | Locais por segurança ou por natureza da interface. |
| Vídeo de topo | Recurso retirado. Arquivos antigos no Gist e armazenamento já existente não são apagados automaticamente. |

## Riscos e próximas etapas

- Aparência: uma preferência antiga sem revisão pode perder para o valor remoto no primeiro encontro, pois empates de revisão zero favorecem o remoto. Não é diagnóstico confirmado da perda relatada. Guardar uma cópia local recuperável e revisar a migração antes de reativar essa investigação.
- Desfoque das janelas está em chave separada; se desejado, incorporá-lo ao protocolo da aparência com migração cuidadosa.
- Arquivos companheiros são processados em sequência. Um arquivo com chave incompatível ou conteúdo incompleto pode impedir a confirmação global e atrasar os seguintes. Avaliar indicadores individuais e isolamento de falhas.
- O Gist não oferece atualização condicional transacional conjunta neste fluxo. A releitura, combinação por revisão e verificação reduzem conflitos, mas duas escritas exatamente concorrentes ainda podem precisar de nova rodada. Alterações ao mesmo campo são resolvidas por revisão e identificador; não são ambas mantidas como valores ativos.
- Confirmar com os dispositivos físicos as preferências de bicicleta após atualização e as notificações; a QA usa contextos isolados e transporte remoto simulado.
