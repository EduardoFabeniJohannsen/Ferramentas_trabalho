// Agenda: a pesquisa 🔍 da barra acha pelo nº da proposta (de todos os contratos da coleta), pelo
// nº do card e pela ficha de locação (agenda-busca.js), nos carregados e no banco (os antigos).
// Se o banco recusar a pesquisa com a proposta, o card e a ficha, pesquisa sem eles, sem avisar
// erro, e as próximas já vão sem.
const { abrirPagina, dia, captura } = require("./apoio-agenda.js");

const base = { status: "Confirmado", transportadora: "Trans A", horario: "08:00", frete_conta: "nossa", prazos_pagamento: [] };

const linhas = [
    { ...base, id: 1, tipo: "Entrega", data: dia(0), plataforma: "WAE18R001", cliente: "Alfa Obras", proposta: "712804", card: "55501", ficha_locacao: "4521", destino_endereco: "Rua A, Itajaí/SC" },
    { ...base, id: 2, tipo: "Coleta", data: dia(1), plataforma: "WTE12R002", cliente: "Beta", proposta: "800100", origem_endereco: "Rua B, Itajaí/SC",
        outros_contratos: [{ cliente: "Beta", proposta: "800200", periodo: "", ficha: "4600" }] },
    { ...base, id: 3, tipo: "Entrega", data: dia(2), plataforma: "WTE16R003", cliente: "Gama", proposta: "900", card: "77", destino_endereco: "Rua C, Itajaí/SC" }
];

abrirPagina("agenda.html", { agendamentos: linhas }, async ({ pagina, confere }) => {

    const esperar = async (condicao) => {
        for(let vez = 0; vez < 60; vez++){
            if(await pagina.evaluate(condicao)) return true;
            await pagina.waitForTimeout(50);
        }
        return false;
    };

    // ---------- nos carregados ----------
    const achados = (texto) => pagina.evaluate((texto) => {
        document.getElementById("buscaAgenda").value = texto;
        const ids = agendamentos.filter(itemCombinaBusca).map(item => item.id);
        document.getElementById("buscaAgenda").value = "";
        return ids;
    }, texto);

    const casos = {
        "712804": [1], "800200": [2], "55501": [1], "4521": [1], "4600": [2], "alfa 712804": [1], "gama 712804": []
    };
    for(const [texto, esperado] of Object.entries(casos)){
        const ids = await achados(texto);
        confere(`pesquisa "${texto}"`, JSON.stringify(ids) === JSON.stringify(esperado), ids);
    }

    // ---------- no banco: os antigos ----------
    // espia o filtro .or() da consulta e, com window.__recusar, o banco recusa a que tem o card
    await pagina.evaluate(() => {
        window.__ors = [];
        const original = supabaseClient.from.bind(supabaseClient);
        const espiar = (consulta, estado) => new Proxy(consulta, {
            get(alvo, nome){
                const valor = alvo[nome];
                if(nome === "then"){
                    if(window.__recusar && estado.or.includes("card.ilike")){
                        return (ok) => ok({ data: null, error: { code: "42883", message: "operator does not exist: bigint ~~* unknown" } });
                    }
                    return valor;
                }
                if(typeof valor !== "function") return valor;
                return (...argumentos) => {
                    if(nome === "or"){ estado.or = argumentos[0]; window.__ors.push(argumentos[0]); }
                    return espiar(valor(...argumentos), estado);
                };
            }
        });
        supabaseClient.from = (tabela) => tabela === "agendamentos" ? espiar(original(tabela), { or: "" }) : original(tabela);
    });

    await pagina.fill("#buscaAgenda", "712804");
    await esperar(() => window.__ors.length === 1);
    let ors = await pagina.evaluate(() => window.__ors);
    confere("os antigos: o banco procura também na proposta, no card e na ficha",
        ors.length === 1 && ["proposta", "card", "ficha_locacao", "cliente", "plataforma"].every(coluna => ors[0].includes(`${coluna}.ilike.%712804%`)), ors);
    confere("na tela, só o da proposta", (await pagina.locator("tr.ag-item").count()) === 1 && (await pagina.innerText("tr.ag-item")).includes("WAE18R001"));

    await pagina.fill("#buscaAgenda", "800200");
    await esperar(() => window.__ors.length === 2);
    confere("a proposta do outro contrato da coleta acha a coleta na tela", (await pagina.locator("tr.ag-item").count()) === 1 && (await pagina.innerText("tr.ag-item")).includes("WTE12R002"));

    // o banco recusa (a coluna é de outro tipo): pesquisa sem eles, sem avisar erro
    await pagina.evaluate(() => { window.__recusar = true; window.__ors = []; });
    await pagina.fill("#buscaAgenda", "713999");
    await esperar(() => window.__ors.length === 2);
    await pagina.waitForTimeout(100);
    ors = await pagina.evaluate(() => window.__ors);
    confere("banco recusou: pesquisa de novo sem a proposta, o card e a ficha", ors.length === 2 && ors[0].includes("card.ilike") && !ors[1].includes("card.ilike") && !ors[1].includes("proposta.ilike") && ors[1].includes("cliente.ilike"), ors);
    confere("banco recusou: sem o aviso de falha", !(await pagina.innerText("#toast")).includes("Falha ao pesquisar"), await pagina.innerText("#toast"));

    await pagina.evaluate(() => { window.__ors = []; });
    await pagina.fill("#buscaAgenda", "714000");
    await esperar(() => window.__ors.length === 1);
    await pagina.waitForTimeout(500);
    ors = await pagina.evaluate(() => window.__ors);
    confere("as próximas já vão sem eles (uma consulta só)", ors.length === 1 && !ors[0].includes("card.ilike"), ors);

    confere("a dica da pesquisa fala da proposta, do card e da ficha", (await pagina.getAttribute("#buscaAgenda", "placeholder")).includes("proposta, card, ficha") && (await pagina.getAttribute("#buscaAgenda", "title")).includes("patrimônio, nº da proposta, nº do card ou ficha"));
    await pagina.fill("#buscaAgenda", "");
    await pagina.locator("#buscaAgenda").screenshot({ path: captura("agenda-busca.png") });
});
