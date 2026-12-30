# Guia para o Claude

Antes de mexer, leia o `ARQUIVOS.md`: o que cada arquivo faz, a ordem dos scripts de cada página, o Supabase e as Atenções.

## Regras do projeto

- Site estático (GitHub Pages, pasta `site/`), sem build e sem módulos. Os scripts são `defer` e globais, na ordem do `.html`, e o `*-init.js` é sempre o último. Script novo entra no `.html` na ordem certa.
- Script novo da agenda vai para a subpasta do assunto em `site/js/agenda/`: `tipos/`, `mensagens/`, `offline/`, `dados/`, `filtros/`, `tabela/`, `paineis/` ou `formulario/` (o que cada uma guarda está na frase das pastas do `ARQUIVOS.md`). Na raiz ficam só os 6 de base (config, utils, patrimonio, carregamento, tema e init), e o `teste-paginas.js` acusa arquivo solto ali. Assunto novo: crie a subpasta e explique-a nessa frase (o teste também confere).
- CSP: nada de `onclick` nem `<script>` com código dentro. Use `data-clique`, `data-mudanca` e `data-entrada` (`acoes.js`).
- Uma ligação feita ao carregar o script (IIFE) não pode citar direto uma função de script que carrega depois. Use `() => funcao()`.
- Leitura do banco: pelo `banco.js`. O que pode passar de 1000 linhas vai pelo `lerTodasAsLinhas`: o Supabase entrega no máximo 1000 por consulta, mesmo com `.limit()` maior, e o resto some sem erro. Consulta solta: `consultarBanco` (tempo limite e nova tentativa). Não escreva outro laço de `.range()` nem outro tempo limite. Na agenda, a leitura que precisa valer sem internet vai pelo `lerComCopia` (`agenda-offline-dados.js`); o Sair apaga a cópia sozinho. Cópia nova de dado do banco no `localStorage` (cache, rascunho) entra em `DADOS_APAGADOS_AO_SAIR` (`dados-no-aparelho.js`), para o Sair apagar.
- Decisão do site (quanto tempo guardar, quanto buscar do banco, de quanto em quanto atualizar, validade, tamanho, limiar, regra do negócio) fica no cadastro do `site/js/configuracoes.js`, com o valor, a unidade, o nome e o porquê, e o arquivo lê pelo nome: `const DIAS_PASSADOS_AGENDA = configuracao("DIAS_PASSADOS_AGENDA")`. Nunca escreva o número solto no arquivo nem no texto: o texto usa `textoConfiguracao("…")` e, no `.html`, o trecho que diz o valor leva `data-configuracao`. A que vale no banco (limpeza, função, bucket) entra também, com `banco` dizendo onde. O Admin mostra todas na aba ⚙️ Configurações e o `teste-configuracoes.js` acusa número solto no topo de um arquivo (o que é só mecânica, desenho ou conta vai para a lista `TECNICAS` dele). Informação comercial (preço ou termo de contrato) não entra no cadastro, que é público: vai para o banco (a regra de baixo).
- O repositório é público, então o SQL nunca entra nele, nem preço ou termo de contrato, dado real de cliente ou segredo: o dado fica numa tabela do banco, com a regra de quem lê (como a `precos_weg`, a `contrato_weg` e a `regras_comerciais`), e o teste usa dado inventado. O SQL vai para um arquivo fora do repositório e o usuário roda no SQL Editor do Supabase. Mudou uma regra (policy), um direito ou uma função de acesso no banco: rode também o `testes-banco.sql` (na mesma pasta do SQL, fora do repositório; desfaz tudo no fim) e, se a mudança é de propósito, ajuste o esperado dele; tabela nova entra na matriz dele.
- Código que depende de SQL novo precisa funcionar, ou avisar sem quebrar, antes de o SQL rodar. Uma coluna nova só vai no salvar se tiver valor ou se já tinha antes (o `naoVai` de `conferirFreteTroca`, em `agenda-troca-contrato-frete.js`).
- Toda mudança no site sobe a `VERSAO_SISTEMA` em `site/js/helpers.js`: feat sobe o 2º número e fix sobe o 3º. Mudança só de testes, ferramentas ou comentários não sobe.
- Tamanho: no máximo 300 linhas de código por arquivo (linhas em branco e comentários não contam). Passou disso, divida; a lista dos grandes fica no fim do `ARQUIVOS.md`.
- A descrição de cada `.js` fica no cabeçalho dele: o 1º parágrafo do comentário logo depois do título `// ====== / // TÍTULO / // ======`. Detalhes que não precisam ir para o mapa ficam depois de uma linha só com `//`. Mudou o que o arquivo faz? Atualize o cabeçalho. Nunca edite a lista de arquivos do `ARQUIVOS.md` à mão: rode `npm run mapa`.
- Texto com `\n` ou outra barra invertida: edite com a ferramenta Edit, não com Python ou sed dentro de heredoc (a barra vira quebra de linha de verdade).

## Antes de entregar

1. `npm run mapa`
2. `npm test -- --mudados`: os testes rápidos e os ligados ao que mudou. A rodada completa roda no GitHub a cada envio. Função nova que nenhum teste executa: o `teste-cobertura-sem-teste.js` acusa (`npm run cobertura` mostra o relatório). Escreva o teste; se não tem como, `npm run cobertura -- --guardar` põe a função na lista `testes/cobertura-sem-teste.json` e conte ao usuário quais entraram.
3. Confira a rodada dos **Testes** do último envio pela API pública (o `gh` não está instalado): `https://api.github.com/repos/EduardoFabeniJohannsen/Ferramentas_trabalho/actions/workflows/testes.yml/runs?per_page=1`. Use o endereço do `testes.yml`: a lista geral (`/actions/runs`) mistura o "Publicar site", que passa sempre. A rodada tem 4 jobs, um por parte dos testes (`testes/partes.js`), listados em `/actions/runs/<id da rodada>/jobs`. Se falhou, as anotações do job que falhou dizem qual teste e quais verificações: `/check-runs/<id do job>/annotations`. O registro inteiro pede login. Rodada verde também pode ter anotação amarela (veja a dos 4 jobs) de teste **instável** (passou só tentando de novo, `testes/rodar.js`): conte ao usuário e arrume a espera do teste.

Teste novo de página: use `testes/apoio-agenda.js` (exemplo curto: `testes/teste-agenda-frete-frustrado.js`).

## Onde mexer

### Tipo de agendamento novo
- `site/js/agendamento-comum.js`: a constante `TIPO_*` e um item em `TIPOS_INFO` (a ordem é a do formulário), com as marcas do que vale para o tipo: nome na tela, título do Zap, o lado do pátio (`patio`: o local vazio vira W Rental e o cliente fica do outro lado, na tabela, no Zap, no mapa, na Minhas entregas e nos locais do cliente), recolha, dois locais do cliente, expedição (e carregamento do motorista), contrato novo (faturamento), duas referências, ↩️, 🏗️, o mesmo contrato da entrega (proposta, ficha e BID seguem os dela: `agenda-transferencia-contrato.js`), sem proposta e frete sempre nosso (somem os campos do contrato e o "por conta de": `agenda-manutencao.js`), o 📦 Confirmação de entrega do ✉️ (e as tarefas do 🗂️ Administrativo: NF de remessa, checklist e confirmação), o 📸 Confirmação de coleta do ✉️, a 🔄 Confirmação de troca do ✉️ (a entrega e a coleta num email só, no lugar dos dois), a 📸 confirmação de coleta do 🗂️ Administrativo, os campos Nº NF de remessa e de retorno, estoque, demanda, a ordem na tabela e o que movimenta na Análise de movimentações. As listas `TIPOS_*`, `ROTULOS_TIPO`, `ORDEM_TIPOS_*` e `MOVIMENTOS_DO_TIPO` saem dele sozinhas; nunca digite uma lista de tipos à mão em outro arquivo, nem o nome do tipo: use as constantes `TIPO_*` (o `teste-tipos-agendamento.js` acusa `tipo === "Coleta"`).
- Cor da etiqueta: `site/css/agenda-tabela.css` (`.tag[data-tipo="..."]`).
- Formulário:
  - `agenda-form-campos.js` (`atualizarCamposTipo`: os campos e nomes de cada tipo);
  - `agenda.html` (campos e dicas só do tipo);
  - `agenda-clientes-locais.js` (`ladosLocalCliente`): só se o tipo não tem pátio (os dois lados são do cliente, como a transferência entre obras e a troca de contrato).
- Zap: `agenda-zap.js`, só se o tipo tem algo próprio (referência, frete em partes); título e locais saem do cadastro.
- Outros: `agenda-emails.js` (emails de cada tipo) e `agenda-coleta.js`.
- Outras páginas: `site/js/mapa-links.js` (mapa), `entregas-texto.js` (Minhas entregas e Viagens: os locais), o resumo da Análise de movimentações (`movimentos-calculo.js` e `analise-movimentacoes.html`).
- Banco: o tipo entra na regra `agendamentos_tipo_check`, por SQL. Sem o SQL, `mensagemErroSalvar` (`agenda-banco.js`) avisa. Com a confirmação do 🗂️ Administrativo, entra também na lista da função `concluir_servico_motorista` (a 🔔 confirmação pronta, tabela `notificacoes`).
- Testes que listam os tipos: `teste-tipos-agendamento.js` (as listas que saem do cadastro), `teste-agenda-unidades.js`, `teste-agenda-tipos.js` e `teste-analise-movimentacoes.js`.

### Campo novo no formulário da agenda (coluna nova no banco)
- `agenda.html`: o campo.
- `agenda-form-campos.js`: em `CAMPOS_AGENDA` (`[campo, id do elemento]`). Texto de várias linhas também entra em `CAMPOS_VARIAS_LINHAS`. Caixa de marcar também entra e vale true/false (como o Contrato BID; no `paraBanco`, como o `pedidoCompra`). O rascunho e o 📆 Duplicar usam essa lista sozinhos.
- `agenda-banco.js`: em `CAMPOS_BANCO` (campo → coluna). Número ou data: `doBanco` e `paraBanco`.
- `agenda-salvar.js`: validação. Se a coluna depende de SQL novo, use o padrão `naoVai`. O aviso de erro do campo diz qual é ele no 3º argumento do `avisoFormulario` (a chave do item do ⚙️ Campos), para o campo aparecer se o usuário o escondeu.
- `agenda-form-campos-usuario.js`: o campo entra num item de `ITENS_FORMULARIO` (o ⚙️ Campos: esconder e mudar a ordem), um item novo ou junto do campo a que ele pertence; dica ou aviso do campo vão no mesmo item. O `teste-agenda-campos-usuario.js` acusa pedaço das etapas fora dos itens.
- Rótulos: `agenda-offline-envio.js` (`ROTULOS_CAMPOS_OFFLINE`) e `agenda-historico-texto.js` (`CAMPOS_HISTORICO`, pelo nome da coluna).
- SQL da coluna fora do repositório.

### Coluna nova na tabela da agenda
- `agenda-config.js`: em `COLUNAS_EXPEDICAO` e/ou `COLUNAS_TRANSPORTADOR` (`oculta: true` = só aparece se o usuário ligar).
- `agenda-celulas.js`: o conteúdo (`celulas.<id>` em `criarCelulasAgenda`).
- Celular: os cartões usam as mesmas colunas (`teste-agenda-celular.js`).

### Mensagem do Zap (agendamento para a transportadora)
- `agenda-zap.js`: `montarTextoZap` (ordem das linhas, erros de campo faltando), `referenciaZap` e `linhasLocalZap`.
- Partes de fora:
  - contatos: `linhasContatoZap` (`agenda-transferencia-obras.js`);
  - referências de vários contratos: `referenciasZap` (`agenda-contratos.js`);
  - referência da coleta: `erroColetaZap` (`agenda-entrega-coleta.js`);
  - os dois blocos da troca de contrato: `agenda-troca-contrato-zap.js`.
- Os testes de cada tipo conferem o texto inteiro.

### Botão novo na linha do agendamento
- `agenda-config.js`: em `BOTOES_LINHA` (o usuário liga e desliga no 🔘 Botões).
- `agenda-linhas.js`: em `criarItemAgenda`. Nos tipos em que não vale, o botão fica invisível (`visibility: hidden`, `tabIndex = -1`) para alinhar; no celular some.
- `agenda-tabela.css`: a cor.
- Testes que contam os botões: `teste-agenda-botoes.js` e `teste-agenda-celular.js`.

### Decisão nova, ou mudar o valor de uma (prazo, limite, intervalo, tamanho, regra)
- `site/js/configuracoes.js`: o item na área dele (`constante`, `valor`, `unidade`, `nome`, `explica` e, se vale no banco, `banco`). Mudar o valor é só trocar ali (e o porquê, se mudou o motivo); o Admin e o mapa acompanham.
- Quem usa: `const NOME = configuracao("NOME")`, com o mesmo nome. Dois arquivos da mesma página não podem declarar a mesma constante: o segundo usa a do primeiro ou `configuracao("NOME")` direto. Texto com o valor: `textoConfiguracao("NOME")` ("30 dias", "5 MB", "7%").
- Página que diz o valor no texto: `<span data-configuracao="NOME">30 dias</span>` (o `teste-configuracoes.js` confere que o texto é o do cadastro).
- A do banco (`banco`): o SQL fora do repositório (a tarefa, a função ou o bucket) e o valor no cadastro, juntos, depois do OK do usuário.
- A que o admin muda sozinho na aba ⚙️ Configurações (`editavel: { minimo, maximo, aoDiminuir }`: a `MESES_FOTOS_MAQUINA`, que o banco lê, e as recargas sozinhas `RECARGA_MOTORISTA_MINUTOS` e `RECARGA_AGENDA_MINUTOS`, que a página lê): o valor de agora fica na tabela `configuracoes_mudadas`; o do cadastro é o de quando ninguém mudou. Na página, quem usa ou mostra o valor lê pelo `configuracoes-mudadas.js` (`valorAtualConfiguracao`, com o script na página), não pelo `configuracao`. Decisão nova assim: o `editavel` no cadastro e, por SQL, a constante na regra da tabela (e, a do banco, quem usa no banco lendo dela).

### Página nova
- `site/js/paginas.js`: uma linha em `PAGINAS_INFO` (a ordem é a do menu), com as marcas: o texto do link (`menu`), o nome na caixinha e nas listas do Admin (`nome`), a vez dela entre as páginas para onde vai quem abriu uma sem acesso (`destino`), só do admin (`soAdmin`) ou de terceiro (`terceiro`, com a `coluna` de quem é o login). O menu, a caixinha do Admin, os destinos, as páginas de terceiro e as listas de páginas dos testes saem dele sozinhos; nunca digite uma lista de páginas à mão em outro arquivo.
- O `.html`: a CSP e os scripts de base na ordem das outras páginas (o `paginas.js` antes do `auth-guard.js`); o `teste-paginas.js` confere.
- Banco: o acesso da página (o nome do arquivo sem .html, em minúsculas) nas policies com `tem_acesso`, por SQL. Página de terceiro também entra na lista do grupo terceiro dentro do `tem_acesso`.
