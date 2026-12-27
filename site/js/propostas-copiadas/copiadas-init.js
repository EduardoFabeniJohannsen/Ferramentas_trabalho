// ======================================
// PROPOSTAS ZAP COPIADAS - INIT
// ======================================
// Ligações iniciais e a primeira carga. Sempre o ÚLTIMO script da página. Quem não é admin já foi
// mandado embora pelo auth-guard.js.

(function init(){

    // busca, selects, desconto e datas: todos avisam pelo "input"
    IDS_FILTROS_PROPOSTAS.forEach(id => {

        $(id).addEventListener("input", desenharPropostasAdmin);
    });

    // filtro estilo Excel nos títulos da tabela (copiadas-filtro-colunas.js)
    prepararCabecalhoFiltros();

    // o painel do filtro fecha clicando fora ou com Esc
    document.addEventListener("click", fecharPainelFiltroColuna);

    document.addEventListener("keydown", (evento) => {

        if(evento.key === "Escape") fecharPainelFiltroColuna();
    });

    // com a lista na tela: o tempo para abrir do Histórico de uso (uso-registro.js)
    carregarPropostasAdmin().then(() => marcarPaginaPronta());

})();
