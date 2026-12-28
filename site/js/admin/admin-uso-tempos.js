// ======================================
// ADMIN - HISTÓRICO DE USO (TEMPO PARA ABRIR)
// ======================================
// A tabela ⏱️ Tempo para abrir do Histórico de uso: por página, quanto ela leva, do clique no link, para aparecer (com o login conferido e, se o aparelho ainda não estava liberado neste navegador, ele também) e para os dados estarem na tela, na metade das vezes (mediana) e em 9 de cada 10 vezes, com ✅ até 2,5 s, ⚠️ até 4 s e 🔴 acima disso. Segue o período, o usuário e a página escolhidos. Quem mede é o uso-registro.js; as contas ficam no admin-uso-dados.js.
//
// As faixas são as do Google para a página carregada (LCP): até 2,5 s é bom, até
// 4 s precisa melhorar, acima disso é ruim. A marca vem junto do número (não
// depende da cor).

const TEMPO_BOM_MS = configuracao("TEMPO_BOM_MS");

const TEMPO_LENTO_MS = configuracao("TEMPO_LENTO_MS");

const COLUNAS_TEMPOS_USO = 6;


// "✅ 1,2 s", "🔴 12 s" (uma casa abaixo de 10 s); sem medida: "—"
function textoTempoUso(ms){

    if(!ms) return "—";

    const segundos = ms / 1000;

    const casas = segundos < 10 ? 1 : 0;

    const numero = segundos.toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });

    const marca = ms <= TEMPO_BOM_MS ? "✅" : ms <= TEMPO_LENTO_MS ? "⚠️" : "🔴";

    return `${marca} ${numero} s`;
}


// chamada por desenharUsoSite (admin-uso.js), com as visitas já filtradas
function desenharTemposUso(visitas){

    const corpo = $("corpoUsoTempos");

    if(temposUsoFaltando && !carregandoUso){

        linhaVaziaUso(corpo, COLUNAS_TEMPOS_USO, "O tempo para abrir ainda não existe no banco: rode o SQL no Supabase.");

        return;
    }

    const paginas = temposAberturaPorPagina(visitas);

    if(!paginas.length){

        linhaVaziaUso(corpo, COLUNAS_TEMPOS_USO, textoVazioUso("Nenhuma página medida no período"));

        return;
    }

    corpo.replaceChildren(...paginas.map(item => {

        const linha = criar("tr");

        linha.append(
            criar("td", "col-usuario", nomePaginaOnline(item.pagina)),
            criar("td", "", item.medidas.toLocaleString("pt-BR")),
            criar("td", "", textoTempoUso(item.mostrou?.mediana)),
            criar("td", "", textoTempoUso(item.mostrou?.noventa)),
            criar("td", "", textoTempoUso(item.pronta?.mediana)),
            criar("td", "", textoTempoUso(item.pronta?.noventa))
        );

        return linha;
    }));
}
