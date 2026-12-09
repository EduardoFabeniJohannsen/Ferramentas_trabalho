// Agenda: patrimônio ainda não definido (só o modelo) na coluna da máquina. Com várias máquinas no
// mesmo agendamento, só a parte sem patrimônio fica em destaque (amarela), com um aviso "definir
// patrimônio" só; as que já têm patrimônio ficam normais. Tudo com patrimônio: sem destaque e sem
// aviso. Banco simulado: nada aqui toca o Supabase de produção.
const { abrirPagina, dia, captura } = require("./apoio-agenda.js");

const linha = (id, plataforma, cliente) =>
    ({ id, tipo: "Entrega", status: "Confirmado", data: dia(0), horario: "08:00", plataforma, cliente });

const linhas = [
    // 8 máquinas, faltando o patrimônio de 3
    linha(1, "WTE14L015 + WTE14L039 + WTE14L060 + WTE14L070 + WTE16004 + 3x WTE14", "Newell Brands Brasil"),
    linha(2, "8x WTE12", "KW Fitness"),
    linha(3, "WAE18R001 / WAE18R002", "Construtora Alfa"),
    linha(4, "2x WAD16 + WTE12L001 + WTE12", "Beta Ltda")
];

abrirPagina("agenda.html", { agendamentos: linhas }, async ({ pagina, confere, linhaDe }) => {

    // [texto inteiro, partes em destaque, quantos avisos] da máquina da linha
    const maquina = (texto) => linhaDe(texto).locator(".ag-maquina").first().evaluate(m => [
        m.querySelector(".ag-patrimonio").textContent,
        [...m.querySelectorAll(".ag-patr-incompleto")].map(parte => parte.textContent),
        m.querySelectorAll(".ag-patr-aviso").length
    ]);

    confere("8 máquinas, 3 sem patrimônio: só o '3x WTE14' em destaque, com um aviso",
        JSON.stringify(await maquina("WTE14L015")) === JSON.stringify(["WTE14L015 + WTE14L039 + WTE14L060 + WTE14L070 + WTE16004 + 3x WTE14", ["3x WTE14"], 1]),
        await maquina("WTE14L015"));
    const cores = await linhaDe("WTE14L015").locator(".ag-maquina").first().evaluate(m => [
        getComputedStyle(m.querySelector(".ag-patrimonio")).backgroundColor,
        getComputedStyle(m.querySelector(".ag-patr-incompleto")).backgroundColor
    ]);
    confere("as que já têm patrimônio ficam sem o amarelo", JSON.stringify(cores) === JSON.stringify(["rgba(0, 0, 0, 0)", "rgb(250, 204, 21)"]), cores);
    confere("só o modelo: tudo em destaque, como antes", JSON.stringify(await maquina("8x WTE12")) === JSON.stringify(["8x WTE12", ["8x WTE12"], 1]), await maquina("8x WTE12"));
    confere("faltando em duas partes: as duas em destaque, um aviso só", JSON.stringify(await maquina("2x WAD16")) === JSON.stringify(["2x WAD16 + WTE12L001 + WTE12", ["2x WAD16", "WTE12"], 1]), await maquina("2x WAD16"));
    // a agenda já carrega a "/" como " + " (plataformasFormatadas)
    confere("todas com patrimônio: sem destaque e sem aviso", JSON.stringify(await maquina("WAE18R001")) === JSON.stringify(["WAE18R001 + WAE18R002", [], 0]), await maquina("WAE18R001"));

    await linhaDe("WTE14L015").screenshot({ path: captura("agenda-patrimonio-parcial.png") });
});
