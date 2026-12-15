# Planeta Locações: documentação do sistema

**Referência:** análise dos arquivos locais em 5 de dezembro de 2026. Este documento é um retrato do código, não uma garantia de que todas as funções foram testadas em produção. Quando o sistema mudar, compare as informações com o código e atualize esta documentação.

## 1. Objetivo e alcance

O Planeta Locações organiza produtos para eventos, clientes, reservas, contratos e informações financeiras. Foi pensado principalmente para uso no iPhone, como aplicativo web progressivo (PWA), mas também abre no navegador do computador.

O site publicado é [Planeta Locações](https://gv8407940-arch.github.io/Planeta-locacoes/). O GitHub Pages entrega os arquivos da aplicação; ele não é o banco de dados dos pedidos. A utilização offline depende de a versão necessária ter sido carregada e armazenada anteriormente no aparelho.

**Não há sincronização automática entre aparelhos.** Os dados do PWA instalado, do Safari e de outros navegadores ou aparelhos podem ficar em armazenamentos distintos. Mudar o endereço, a origem ou o modo de acesso não transfere os dados. Para levar informações a outro ambiente, use um backup e verifique sua importação.

## 2. Mapa dos arquivos

| Arquivo | Responsabilidade |
| --- | --- |
| `index.html` | Estrutura das telas, formulários, navegação e carregamento dos scripts. |
| `style.css` | Apresentação, responsividade e estilos de impressão. |
| `app.js` | Estado em memória, eventos, regras de interface, cálculos, relatórios, contratos e integração com o banco. |
| `db.js` | Abertura e operações do IndexedDB, exportação, importação e mesclagem. |
| `disponibilidade.js` | Regra de disponibilidade por período (dia de maior uso), sem dependências; usada pelo app (`window.PlanetaDisponibilidade`) e pelos testes. |
| `testes/disponibilidade.test.js` | Testes automatizados da regra de disponibilidade, com dados fictícios (`node --test`). |
| `manifest.json` | Identidade, ícones, escopo e modo de abertura do PWA. |
| `service-worker.js` | Instalação do cache e tratamento de requisições offline. |
| `contrato_aluguel_planeta_locacoes_template.html` | Modelo visual HTML do contrato. |
| `jspdf.umd.min.js` | Biblioteca local usada para gerar o PDF vetorial. |
| `icon.svg`, `icon-180.png`, `icon-192.png`, `icon-512.png` | Ícones referenciados pelo aplicativo. |
| `servidor-local.js`, `abrir-site.cmd`, `abrir-site.bat` | Apoio à abertura e ao teste local no Windows. Não são um servidor de dados compartilhado. |
| `README.md` | Apresentação resumida do projeto. |
| `INSTALAR_IPHONE_SEM_COMPUTADOR.md` | Orientações de instalação; confira versões e caminhos, pois contém exemplos históricos. |
| `LEIA_ANTES_ANALISE.md` | Resumo anterior para análise do projeto. |

`app.js` usa uma função imediatamente executada e estado interno (`state`), sem framework ou módulos ES. `init` liga eventos, carrega dados e atualiza as telas. `refreshAll` atualiza visões a partir do estado carregado; `showView` controla a navegação.

## 3. Guia das telas

1. **Início:** resumo, acesso à nova locação, agenda e lembretes para os próximos três dias, incluindo hoje. Os eventos são construídos a partir das datas e do estado das locações. Acima dos números aparecem avisos (`renderNotices`): locação não salva (rascunho) e lembrete de backup quando não há backup guardado ou o último tem 7 dias ou mais (`BACKUP_REMINDER_DAYS`).
2. **Estoque:** cadastro e edição de produtos; consulta de disponibilidade por data ou período; apresentação simples ou detalhada; entradas e vendas. Nos detalhes há informações e históricos relacionados ao item.
3. **Conjuntos:** cadastra componentes e quantidades de cada kit. Na locação, um kit gera linhas dos produtos individuais; ele não é um produto físico extra.
4. **Clientes:** cadastro, pesquisa e edição. Documento é opcional; CPF/CNPJ informado deve passar pela validação matemática. Evite compartilhar dados reais em exemplos.
5. **Nova locação:** cliente, datas de saída e de volta, produtos avulsos ou conjuntos, valores, desconto, frete, sinal, forma de pagamento e observações. Ação principal "Confirmar reserva"; "Salvar orçamento" e "Gerar contrato" são secundárias. "Salvar com outro status" (recolhido) serve para registrar pedidos antigos já entregues, devolvidos ou cancelados. Ao editar um pedido que não é orçamento, aparece só "Salvar alterações", que mantém o status atual.
6. **Locações:** lista e detalhes de pedidos. O detalhe mostra primeiro uma ação principal conforme o status (orçamento → confirmar reserva; reservado → marcar como entregue; entregue → registrar devolução; devolvido com saldo → registrar recebimento), depois itens, datas e local, observações, cliente, valores e histórico. As demais ações ficam em "Outras ações" e "Excluir pedido" fica separado no fim.
7. **A Receber:** lista pendências de locações elegíveis e dá acesso a detalhes e ações de recebimento. Não confundir com uma lista universal de todas as vendas a prazo.
8. **Gastos:** lançamentos de despesas, investimentos e parcelas, com histórico de pagamentos e abatimentos quando aplicável.
9. **Revisar pagamentos:** oferece revisão e migração de registros históricos. Datas sugeridas não são prova da data efetiva do pagamento.
10. **Relatório Financeiro:** duas formas de contar os meses — "pelo dia do pagamento" (caixa: quando o dinheiro entrou ou saiu) e "pelo dia do evento" (aluguel no mês em que acontece); filtros por mês ou períodos predefinidos, indicadores, movimentos e gráficos. Os valores dependem dos dados e filtros selecionados.
11. **Backup:** exporta e importa dados. A importação pode mesclar ou substituir informações; leia os avisos antes de confirmar. O backup só é registrado como feito depois que a pessoa toca "Já guardei o arquivo".

## 4. Estoque e disponibilidade

Um produto contém, entre outros dados, `id`, `name`, `totalQty`, `unavailableQty` e `defaultPrice`. Os detalhes reais e campos opcionais devem ser conferidos em `saveItemFromForm` antes de uma migração. Entradas e vendas geram registros em `stockMovements`.

- Os status ativos para disponibilidade são `reserved` e `delivered`. Orçamentos, devolvidos e cancelados não entram nessa lista.
- O confronto de datas é inclusivo: `inicioExistente <= fimConsultado && fimExistente >= inicioConsultado`.
- A regra fica em `disponibilidade.js`. `getPeriodConflicts` seleciona locações ativas que tocam o período e soma as linhas do item em cada uma. `getPeakUsage` calcula o **dia de maior uso** dentro do período: só pedidos ativos no mesmo dia disputam as mesmas unidades. Ocupado, reservado e entregue referem-se a esse dia (`peakDate`); em empate, vale o dia mais cedo. Disponível = total − indisponível − ocupado no pico.
- As datas inicial e final de cada pedido contam como dias ocupados: um pedido que termina no dia 11 e outro que começa no dia 11 somam no dia 11. O sistema não registra horários de entrega e devolução.
- Em `app.js`, `getItemAvailabilityForPeriod`, `getAvailableForPeriod` e `getItemPeriodConflicts` apenas delegam a `disponibilidade.js`, passando `state.rentals`. A validação ao salvar (`checkRentalAvailability`, `getCurrentRentalShortages`) usa `getItemShortageMessage`, que cita os pedidos do dia de maior uso.
- Até a v42 o sistema somava todos os pedidos do período, mesmo em dias diferentes, e podia bloquear reservas válidas (ex.: 39 mesas, 30 no dia 10 e 30 no dia 12 resultavam em "disponível 0" para 10 a 12, quando havia 9 livres). Os testes em `testes/disponibilidade.test.js` cobrem esse caso e falham se a soma antiga voltar.
- Para venda e proteção contra redução do total, `getMaximumCommittedQuantity` examina datas relevantes de locações ativas e `getSafeSaleAvailability` desconta o comprometimento máximo e as unidades indisponíveis.
- Uma entrada soma ao total existente. Ao editar ou remover entrada, a rotina verifica o total mínimo necessário para compromissos. Venda reduz o total e pode gerar recebimento, pendência ou abatimento; cancelar busca restaurar estoque e efeito financeiro.
- `renderAvailabilityConflictText` apresenta todos os pedidos que tocam o período, e `renderPeriodUsageBlock` acrescenta o dia de maior uso e um aviso quando a soma da lista é maior que esse uso (pedidos que não acontecem ao mesmo tempo). A lista pode ser percorrida verticalmente.
- A disponibilidade de conjuntos é derivada dos componentes; confira `getKitAvailabilityForPeriod`, `addCurrentRentalKit` e `checkRentalAvailability` ao alterar essa área.

### Devoluções e manutenção

O fluxo de devolução está em `openReturnModal` e `confirmReturn`; a manutenção e seus detalhes estão associados à tela do item. Mudanças nessa área precisam ser testadas com produtos individuais e componentes de conjuntos, incluindo quantidades indisponíveis e reservas futuras. Não presuma que os nomes dos rótulos da interface sejam nomes de campos do banco.

## 5. Locações e clientes

Os status internos são `quote` (orçamento), `reserved` (reservado), `delivered` (entregue/alugado), `returned` (devolvido) e `cancelled` (cancelado). O pagamento da locação usa `unpaid`, `partial` e `paid`.

`buildRentalFromForm` constrói os dados; `saveRental` valida disponibilidade, cria ou atualiza cliente e grava a locação. O nome, datas coerentes e ao menos uma linha de item são necessários. Um orçamento pode ser salvo apesar de falta de estoque após confirmação; uma reserva ou entrega com falta é bloqueada. Produtos de kits são gravados em linhas individuais com informações opcionais de origem.

- Não existe mais seletor de status do pagamento no formulário: em pedido novo, `paymentStatus` vem do "Sinal já recebido" (0 → `unpaid`, parcial → `partial`, igual ao total → `paid`); em pedido existente vem de `getRentalSettlement`. Enter no formulário não salva; só os botões salvam (`syncRentalFormMode` decide quais aparecem).
- Rascunho: enquanto uma locação nova não é salva, o formulário é guardado em `localStorage` (`RENTAL_DRAFT_KEY`) a cada alteração e quando o app vai para segundo plano. Ele é apagado ao salvar o pedido, ao descartar o aviso ou em "Limpar formulário". Edições de pedidos existentes não geram rascunho.

O documento opcional é normalizado e validado por `formatDocument`, `isValidCpf`, `isValidCnpj` e `isValidDocument`; a localização e prevenção de duplicidade passam por `findClientByDocumentDigits` e `ensureRentalClient`. No formulário, o nome tem sugestões dos clientes cadastrados; nome igual a um único cadastro ou telefone igual (últimos 9 dígitos) mostra "Usar este cadastro", e o vínculo só acontece com esse toque (`updateRentalClientMatch`). Clientes antigos podem conter estruturas anteriores: ao alterar, teste dados sem documento, CPF e CNPJ.

`calculateTotals` calcula subtotal, desconto, frete, total, sinal e restante; diárias opcionais têm funções próprias. Consulte também `getRentalSettlement`: o saldo financeiro deve considerar pagamentos registrados e a compatibilidade com sinais legados, sem duplicar recebimentos.

## 6. Financeiro

- Registros em `payments` ligam-se a uma locação ou despesa por `recordType` e `recordId`. Há tipos para recebimentos, pagamentos e compensações; alguns registros também referenciam movimentações de estoque.
- `getRentalSettlement` calcula recebido, restante e estado da locação. Contém heurísticas de compatibilidade para sinais antigos; elas precisam ser testadas com dados históricos variados.
- `getExpenseSettlement` separa pagamentos financeiros de `supplier-offset-sale`, calcula saldo e status. Abatimento não é entrada ou saída de caixa.
- `getFinanceMovements` constrói os movimentos exibidos; `renderFinance`, `renderFinanceCharts` e filtros apresentam os resultados. Para vendas vinculadas a abatimentos, a deduplicação entre venda e pagamento vinculado é especialmente importante.
- Uma venda pode ser recebida em caixa/conta, ficar a receber ou compensar dívida de fornecedor. Antes de alterar ou excluir uma venda, teste seus efeitos em estoque, pagamento vinculado e dívida.
- `parseMoneyValue`, `toNumber`, `roundMoney` e `formatMoney` tratam interpretação, conversão, arredondamento e apresentação. Verifique cada entrada financeira antes de introduzir novos formatos.
- Os filtros incluem mês específico, 30 dias, 3, 6 e 12 meses. Verifique o uso das datas de cada movimento ao modificar o relatório.
- O relatório tem duas bases (`state.financeBasis`, começa sempre em `cash`). **Pelo dia do pagamento** (`cash`) é a visão original, feita por `getFinanceMovements`: cada recebimento ou pagamento conta na data em que aconteceu. **Pelo dia do evento** (`event`) é feita por `getEventFinanceRecords` e `renderFinanceByEvent`: cada locação conta uma única vez, com o valor total, no mês da data de início (`startDate`, ou `orderDate` se faltar), mostrando quanto já foi recebido e quanto falta; gastos contam pela data de vencimento (`getExpenseDate`) com o valor total; vendas pela data da venda. Locações que atravessam a virada do mês contam inteiras no mês de início. Nessa visão o filtro "Tipo" fica oculto; o de categoria continua valendo.

Não use indicadores do relatório como substituto de conferência contábil ou de extrato bancário. Dados antigos, datas sugeridas e lançamentos manuais precisam de revisão pelo usuário.

## 7. Dados e IndexedDB

Banco: `planeta-locacoes`; versão declarada em `db.js`: **7** nesta análise. Stores:

| Store | Conteúdo principal | Índices declarados |
| --- | --- | --- |
| `items` | Produtos de estoque | `name`, `category`, `color` |
| `stockMovements` | Movimentações como entradas e vendas | `itemId`, `type`, `date` |
| `clients` | Clientes | `name`, `phone` |
| `rentals` | Pedidos e linhas alugadas | `orderNumber`, `clientId`, `status`, `paymentStatus`, `startDate`, `endDate` |
| `expenses` | Gastos, investimentos e parcelas | `kind`, `category`, `status`, `date`, `dueDate`, `seriesId` |
| `payments` | Pagamentos, recebimentos e compensações | `recordType`, `recordId`, `recordKey`, `kind`, `date` |
| `kits` | Conjuntos e componentes | `name` |
| `meta` | Preferências e metadados | chave `key` |

As stores, exceto `meta`, usam `id` autoincremental. Referências de locação a cliente e item, pagamentos a registro, e componentes de kits a itens são mantidas pela aplicação: IndexedDB não impõe chaves estrangeiras automaticamente.

`PlanetaDB.add`, `put`, `remove` e outras operações aguardam a conclusão da sua transação individual. **Operações de negócio compostas podem usar várias transações separadas**. Por exemplo, criar cliente, locação e pagamento não é necessariamente uma única operação atômica. Falhas ou interrupções entre etapas podem produzir estado parcial. Isso é um risco a ser tratado ao desenvolver sincronização ou outras alterações de alto impacto.

Não diminua a versão do banco, não elimine stores e não renomeie campos sem plano de compatibilidade e migração testada em cópias. A versão do banco é diferente da versão do cache do PWA.

## 8. Backup e dados legados

`exportData` reúne stores em JSON; `importData` e `mergeData` implementam importação e mesclagem, incluindo remapeamento e chaves de comparação. Confira o código e a confirmação da interface antes de substituir ou mesclar dados: mesclagem não é garantia de identificar todos os duplicados ou resolver conflitos.

Na interface, `exportBackup` baixa o arquivo (`downloadBackupFile`) e pergunta se ele foi guardado; só então grava `lastBackupAt` e `lastBackupFile` (nome e tamanho) em `meta`. Na importação com SUBSTITUIR, o app compara as contagens atuais com as do arquivo e baixa uma cópia de segurança (`...-antes-de-substituir.json`) antes de apagar. As confirmações digitadas (MESCLAR, SUBSTITUIR, ESTOQUE, APAGAR) aceitam letras maiúsculas ou minúsculas.

1. Exporte o backup no aparelho que contém os dados desejados.
2. Guarde uma cópia privada fora do repositório e, preferencialmente, outra cópia em local seguro separado.
3. Antes de uma migração ou importação, exporte também os dados atuais do destino.
4. Teste restauração com uma cópia fictícia ou ambiente separado. Confira contagens e vínculos antes de depender do resultado.
5. Não publique backups, CPF/CNPJ, contratos ou dados reais em repositórios públicos, logs, capturas de tela ou prompts.

Há rotinas de limpeza de dados de demonstração e de compatibilidade financeira. Não execute limpezas nem reimporte backups reais como teste. Nunca presuma que a troca de cache apaga o IndexedDB; por outro lado, alterações de origem, remoção de dados do site, exclusão do aplicativo ou problemas no aparelho podem tornar dados inacessíveis ou apagá-los.

## 9. Contratos e PDF

O modelo HTML e as funções `renderOfficialContractHtml`, `buildContractData` e `applyContractDensity` participam da prévia. A geração PDF também possui implementação vetorial própria em `createOfficialContractPdf` e funções `drawPdf...` com jsPDF. Portanto, mudar apenas o HTML pode não mudar o PDF, e vice-versa.

Teste ambos os caminhos com poucos e muitos itens, observações longas, dados ausentes, frete e CPF/CNPJ. No iPhone, teste o PWA instalado e o Safari separadamente, incluindo compartilhar/salvar e visualização do PDF. Confira todas as páginas, avisos, assinaturas e ausência de páginas em branco. Não substitua o nome da loja, textos contratuais ou identidade visual sem solicitação.

## 10. PWA, cache e publicação

Nesta versão, o cache declarado é `planeta-locacoes-v45`; `app.js` e `style.css` são carregados com `?v=45`, `disponibilidade.js` com `?v=43`, e outros recursos conservam versões próprias. O `index.html` usa `viewport-fit=cover`; a barra superior é fixa e respeita a área segura do iPhone (`env(safe-area-inset-*)`). O manifest usa `./index.html?v=39` como início. Esses valores são independentes e podem mudar; confira os arquivos antes de publicar.

O service worker pré-armazena recursos em `APP_ASSETS`, usa rede primeiro para documentos com fallback em cache e cache primeiro para outros recursos da mesma origem. A instalação pode falhar se algum recurso obrigatório de `cache.addAll` não puder ser obtido. Uma resposta HTTP de erro não equivale necessariamente a uma falha de rede. O navegador pode remover dados de cache ou armazenamento; não prometa disponibilidade offline absoluta.

Ao modificar recursos essenciais, atualize a versão do cache e os parâmetros relevantes em `index.html` e `APP_ASSETS`; mantenha caminhos relativos compatíveis com o subdiretório do GitHub Pages. Verifique o manifesto e os recursos do contrato. Após publicação, teste online, feche e reabra o aplicativo instalado e depois teste offline. A atualização pode depender do ciclo de vida do service worker e não é instantânea em todos os aparelhos.

## 11. Desenvolvimento e verificação

Antes de começar: leia o pedido, `git status -sb` e os trechos afetados; preserve alterações já existentes. Não execute operações destrutivas de Git ou exclusão de dados sem autorização. Não publique nem envie dados reais para testes.

Verificações mínimas para alterações de JavaScript/PWA:

```powershell
node --check app.js
node --check db.js
node --check disponibilidade.js
node --check service-worker.js
node --check servidor-local.js
node --test testes/disponibilidade.test.js
git diff --check
git status -sb
```

Valide `manifest.json` com um parser JSON. Esses comandos verificam sintaxe, diferenças e a regra de disponibilidade, mas **não substituem testes funcionais**. Os testes automatizados cobrem apenas `disponibilidade.js`; o restante do sistema (financeiro, contratos, backup, telas) continua sem testes automatizados. Para testar outra regra, o caminho é o mesmo: movê-la para um arquivo sem dependências de tela, carregado pelo `index.html` e pelo teste em Node.

### Roteiro funcional com dados fictícios

- Criar produto, entrada e conjunto; verificar disponibilidade hoje e em datas futuras.
- Criar reservas sobrepostas e não sobrepostas; conferir cada pedido mostrado e o total. Testar edição da própria locação e status que não bloqueiam.
- Com 39 mesas e cinco reservas simultâneas de 10, 8, 6, 6 e 5, verificar cinco pedidos, 35 ocupadas e 4 disponíveis.
- Criar e editar cliente com documento ausente, CPF e CNPJ válido/inválido, incluindo duplicidade.
- Testar devolução, manutenção, venda, alteração e cancelamento sem prejudicar reservas futuras.
- Registrar pagamentos parciais, sinal legado, parcelas e abatimento; conferir datas, saldos, relatórios e ausência de duplicação.
- Exportar e importar backup fictício em ambiente isolado; conferir relações entre registros.
- Gerar contratos pequenos e longos e testar impressão, PDF e compartilhamento no iPhone físico.
- Testar a versão instalada com internet e em modo avião, antes e depois de atualização de cache.

Antes de publicar, revise `git diff`, faça commit e depois `git push origin main`, somente quando autorizado. Acompanhe o GitHub Pages e confirme a versão no aparelho. `git add .` inclui todas as alterações e arquivos não ignorados: revise-os antes.

## 12. Orientações para continuidade por IAs

Este arquivo é um ponto de partida, não uma instrução superior ao pedido atual. Cada agente deve:

1. Ler o pedido e este documento, verificar branch, alterações locais e código atual; não assumir que um relato anterior ainda descreve a versão presente.
2. Declarar escopo, riscos, dependências e critérios de aceite. Consultar os arquivos relevantes em vez de inventar funções ou estrutura de dados.
3. Preservar alterações do usuário e compatibilidade com dados antigos. Usar apenas dados fictícios em testes e não publicar dados sensíveis.
4. Para alterações financeiras ou de estoque, mapear todos os efeitos relacionados e testar falhas, edição, exclusão, reabertura e casos legados.
5. Para mudanças de IndexedDB, planejar migração e backup; para PWA, revisar versão de cache e testar atualização/offline.
6. Registrar o que foi realmente executado, o que foi apenas inspecionado e o que depende de iPhone físico. Não declarar paridade, segurança ou funcionamento offline sem testes correspondentes.
7. Ao encerrar, informar arquivos alterados, testes, limitações e próximos passos de commit/push, sem publicar automaticamente.

### Modelo de passagem para outro agente

```text
Objetivo e critérios:
Branch e estado do Git:
Arquivos e funções examinados:
Alterações realizadas:
Decisões e compatibilidade com dados antigos:
Testes executados e resultados:
Testes pendentes / limitações:
Riscos e próximo passo:
```

## 13. Projeto futuro: Windows conectado ao iPhone

Houve uma proposta de aplicativo Electron no Windows usando o banco existente no iPhone como origem principal. **Ela não está implementada nem validada por esta documentação.** Exigiria testes reais de conectividade e certificado no PWA instalado, autorização explícita, isolamento de sessão e proteção contra escrita repetida. O estado atual com operações IndexedDB separadas não oferece, por si só, confirmação atômica e idempotência para comandos remotos. Não confundir o servidor de teste existente com essa arquitetura futura.
