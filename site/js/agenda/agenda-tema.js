// ======================================
// AGENDA - TEMA CLARO/ESCURO
// ======================================
// aplicarTema() e alternarTema() (fundo claro opcional; escuro é o padrão).

// fundo claro (opcional): "claro" ou "escuro" (padrão)
function aplicarTema(tema){

    const claro = tema === "claro";

    document.body.classList.toggle("tema-claro", claro);

    $("btnTema").innerText =
        claro ? "🌙 Fundo escuro" : "☀️ Fundo claro";
}


function alternarTema(){

    const claro =
        !document.body.classList.contains("tema-claro");

    gravarLocal(CHAVE_AGENDA_TEMA, claro ? "claro" : "escuro");

    aplicarTema(claro ? "claro" : "escuro");
}
