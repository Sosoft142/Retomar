# Componentes comuns da suíte — referência Retomar

Os aplicativos mantêm sua identidade e seus modelos de dados. Esta pasta é a fonte de referência dos componentes distribuídos em cópias locais idênticas, sem CDN ou dependência de outro app em tempo de execução. Não substituir a implementação nativa de Retomar ou Silhuetta quando ela possui contratos de dados antigos.

- `suite-ui.css`: geometria de atalhos, nuvem, engrenagem, títulos de configurações e bandeira de estado.
- `suite-ui.js`: painel de instalação, estado visual derivado do indicador real, integração de histórico somente para os apps sem navegador próprio.
- `suite-sync.js`: AES-GCM 256, PBKDF2 SHA-256 (310 mil iterações), arquivo protegido independente, verificação após reler o Gist e checagem de mudança remota antes do envio. A migração é voluntária e cria outro Gist sem apagar o antigo.

Distribuir `suite-ui.*` nos quatro outros projetos e `suite-sync.js` em Concursos, Estante e Leituras. Cada app inclui os arquivos no shell offline e incrementa sua própria versão. Testar em 320, 360, 768 e 1440 px, em contexto isolado. O teste criptográfico usa somente dados e tokens fictícios.

A migração exige confirmar sincronização do aparelho, atualizar os demais dispositivos e reconectá-los ao backup protegido. Conteúdos históricos do Gist antigo continuam sem criptografia; remover o Gist antigo é uma decisão separada de quem o possui, após conferir todos os registros. Usar e guardar o token original para abrir a cópia protegida. Não armazenar tokens em arquivos ou testes reais.

Conflitos simultâneos são detectados antes de enviar e após reler; não prometer transação atômica em Gists nem mesclar automaticamente esquemas distintos. Manter a recuperação e confirmação de substituição de cada app.
