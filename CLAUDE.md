# Guia para o Claude

Antes de mexer, leia o `ARQUIVOS.md`: o que cada arquivo faz, a ordem dos scripts de cada página, o Supabase e as Atenções.

## Regras do projeto

- Site estático (GitHub Pages, pasta `site/`), sem build e sem módulos. Os scripts são `defer` e globais, na ordem do `.html`, e o `*-init.js` é sempre o último. Script novo entra no `.html` na ordem certa.
- CSP: nada de `onclick` nem `<script>` com código dentro. Use `data-clique`, `data-mudanca` e `data-entrada` (`acoes.js`).
- Uma ligação feita ao carregar o script (IIFE) não pode citar direto uma função de script que carrega depois. Use `() => funcao()`.
- O repositório é público, então o SQL nunca entra nele. O SQL vai para um arquivo fora do repositório e o usuário roda no SQL Editor do Supabase.
- Código que depende de SQL novo precisa funcionar, ou avisar sem quebrar, antes de o SQL rodar. Uma coluna nova só vai no salvar se tiver valor ou se já tinha antes (o `naoVai` de `conferirFreteTroca`, em `agenda-troca-contrato-frete.js`).
- Toda mudança no site sobe a `VERSAO_SISTEMA` em `site/js/helpers.js`: feat sobe o 2º número e fix sobe o 3º. Mudança só de testes, ferramentas ou comentários não sobe.
- Tamanho: no máximo 300 linhas de código por arquivo (linhas em branco e comentários não contam). Passou disso, divida; a lista dos grandes fica no fim do `ARQUIVOS.md`.
- A descrição de cada `.js` fica no cabeçalho dele: o 1º parágrafo do comentário logo depois do título `// ====== / // TÍTULO / // ======`. Detalhes que não precisam ir para o mapa ficam depois de uma linha só com `//`. Mudou o que o arquivo faz? Atualize o cabeçalho. Nunca edite a lista de arquivos do `ARQUIVOS.md` à mão: rode `npm run mapa`.
- Texto com `\n` ou outra barra invertida: edite com a ferramenta Edit, não com Python ou sed dentro de heredoc (a barra vira quebra de linha de verdade).

## Antes de entregar

1. `npm run mapa`
2. `npm test -- --mudados`: os testes rápidos e os ligados ao que mudou. A rodada completa roda no GitHub a cada envio.
3. Confira a rodada do GitHub do último envio pela API pública (o `gh` não está instalado): `https://api.github.com/repos/EduardoFabeniJohannsen/Ferramentas_trabalho/actions/runs?per_page=1`.

Teste novo de página: use `testes/apoio-agenda.js` (exemplo curto: `testes/teste-agenda-frete-frustrado.js`).

## Onde mexer

### Tipo de agendamento novo
- `site/js/agendamento-comum.js`: a constante `TIPO_*`, a lista `TIPOS` (a ordem é a do formulário), `ROTULOS_TIPO` (nome na tela), `TIPOS_COM_RECOLHA` e `TIPOS_DOIS_LOCAIS_CLIENTE`.
- `agenda-config.js`: `TIPOS_EXPEDICAO` (sai da W Rental Itajaí), `TIPOS_CONTRATO_NOVO` (faturamento), `TIPOS_DUAS_REFERENCIAS`, `TIPOS_GERAM_COLETA` (↩️).
- `agenda-transferencia-obras.js`: `TIPOS_GERAM_TRANSFERENCIA` (🏗️).
- Estoque e demanda: `agenda-estoque-dados.js` (`TIPOS_RESERVAM_MAQUINA`) e `agenda-demanda-calculo.js` (`TIPOS_SAEM_DEMANDA`, `TIPOS_VOLTAM_DEMANDA`).
- Cor da etiqueta: `site/css/agenda-tabela.css` (`.tag[data-tipo="..."]`).
- Formulário:
  - `agenda-form-campos.js` (`atualizarCamposTipo`: os campos e nomes de cada tipo);
  - `agenda.html` (campos e dicas só do tipo);
  - `agenda-clientes-locais.js` (`ladosLocalCliente`: em que lado aparecem os locais do cliente).
- Zap: `agenda-zap.js` (título e locais).
- Outros: `agenda-emails.js` (emails de cada tipo), `agenda-ordem.js`, `agenda-coleta.js`.
- Outras páginas: `site/js/mapa-links.js` (mapa), `motorista/motorista-texto.js` (Minhas entregas, `TIPOS_CARREGAMENTO_MOTORISTA`), `analise-movimentacoes/movimentos-*.js` e `analise-movimentacoes.html`.
- Banco: o tipo entra na regra `agendamentos_tipo_check`, por SQL. Sem o SQL, `mensagemErroSalvar` (`agenda-banco.js`) avisa.
- Testes que listam os tipos: `teste-agenda.js`, `teste-agenda-tipos.js` e `teste-analise-movimentacoes.js`.

### Campo novo no formulário da agenda (coluna nova no banco)
- `agenda.html`: o campo.
- `agenda-form-campos.js`: em `CAMPOS_AGENDA` (`[campo, id do elemento]`). Texto de várias linhas também entra em `CAMPOS_VARIAS_LINHAS`. O rascunho e o 📆 Duplicar usam essa lista sozinhos.
- `agenda-banco.js`: em `CAMPOS_BANCO` (campo → coluna). Número ou data: `doBanco` e `paraBanco`.
- `agenda-salvar.js`: validação. Se a coluna depende de SQL novo, use o padrão `naoVai`.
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
- Testes que contam os botões: `teste-agenda.js` e `teste-agenda-celular.js`.
