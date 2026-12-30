// Agenda: o CNPJ do cliente lido da NF de remessa anexada no 📷 (agenda-nf-cnpj.js, com o pdf.js de
// verdade e o DANFE inventado do dados-nf.js). Sem o CNPJ, grava o da NF e avisa (o formulário
// abre com ele); com o mesmo, nada; com outro, pergunta (sim troca, não deixa); na coleta (sem a NF
// de remessa), não lê; a NF em foto ou o PDF que não abre: avisa para preencher no formulário.
// Banco simulado: nada aqui toca o Supabase de produção.
const { abrirPagina, dia, captura } = require("./apoio-agenda.js");
const { CNPJS_NF, pdfNf } = require("./dados-nf.js");

const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAQAAAADCAIAAAA7ljmRAAAAGElEQVR4nGM4YSN3IkXuRI/ciS1yDDg5AEESEGkPOdNJAAAAAElFTkSuQmCC", "base64");
const QUEBRADO = Buffer.from("%PDF-1.4\n1 0 obj << >> endobj\ntrailer << >>\n%%EOF\n");

// um CNPJ inventado que não está na NF
const OUTRO = "99.888.777/0001-00";

const base = { status: "Confirmado", data: dia(0), cliente: "Construtora Exemplo", proposta: "700301", periodo: "28 dias", transportadora: "Trans A",
    destino_endereco: "Rua das Flores, 100, Cidade Exemplo/SC", frete: 350, frete_conta: "cliente" };

const linhas = [
    { ...base, id: 1, tipo: "Entrega", horario: "07:00", plataforma: "WAE18R001" },
    { ...base, id: 2, tipo: "Entrega", horario: "08:00", plataforma: "WAE18R002", cnpj_faturamento: CNPJS_NF.cliente },
    { ...base, id: 3, tipo: "Entrega", horario: "09:00", plataforma: "WAE18R003", cnpj_faturamento: OUTRO },
    { ...base, id: 4, tipo: "Entrega", horario: "10:00", plataforma: "WAE18R004", cnpj_faturamento: OUTRO },
    { ...base, id: 5, tipo: "Coleta", horario: "11:00", plataforma: "WAE18R005" },
    { ...base, id: 6, tipo: "Entrega", horario: "12:00", plataforma: "WAE18R006" },
    { ...base, id: 7, tipo: "Entrega", horario: "13:00", plataforma: "WAE18R007" }
];

// (a CSP barra o waitForFunction: confere de tempo em tempo)
const esperar = async (pagina, teste, arg, tempo = 4000) => {
    const fim = Date.now() + tempo;
    while(Date.now() < fim){
        if(await pagina.evaluate(teste, arg).catch(() => false)) return true;
        await pagina.waitForTimeout(50);
    }
    return false;
};

abrirPagina("agenda.html", { agendamentos: linhas }, async ({ pagina, confere, dialogos, ultimoGravado, quantosGravados, linhaDe }) => {

    // quantas vezes a leitura terminou (o envio da NF chama pelo nome)
    await pagina.evaluate(() => {
        window.__lidas = 0;
        const original = window.cnpjDaNfAgenda;
        window.cnpjDaNfAgenda = async (...argumentos) => { try{ return await original(...argumentos); }finally{ window.__lidas++; } };
    });

    // põe a NF no 📷 da linha e espera a leitura: o aviso do fim e quantos agendamentos gravou
    const anexar = async (maquina, arquivo) => {
        const antes = { lidas: await pagina.evaluate(() => window.__lidas), gravados: await quantosGravados() };
        await linhaDe(maquina).locator(".btn-fotos").click();
        await pagina.waitForSelector("#modalFotos.aberto");
        await pagina.setInputFiles('#modalFotos input[data-tipo="nf"]', arquivo);
        await pagina.fill("#numeroNfEscolhida", "4521");
        await pagina.click('[data-clique="enviarNfAgenda"]');
        await esperar(pagina, (lidas) => window.__lidas > lidas, antes.lidas, 15000);
        const aviso = await pagina.innerText("#toast");
        if(maquina === "WAE18R001") await pagina.locator("#modalFotos .modal-fotos").screenshot({ path: captura("agenda-nf-cnpj.png") });
        await pagina.click('#modalFotos [data-clique="fecharFotosAgenda"]');
        return { aviso, gravou: (await quantosGravados()) - antes.gravados };
    };
    const nf = { name: "nf-remessa.pdf", mimeType: "application/pdf", buffer: pdfNf() };
    const cnpjDe = (id) => pagina.evaluate((numero) => agendamentos.find(item => item.id === numero).cnpjFaturamento || "", id);

    // ---------- sem o CNPJ: grava o da NF ----------
    const vazio = await anexar("WAE18R001", nf);
    const gravado = await ultimoGravado();
    confere("sem o CNPJ: grava o do destinatário da NF (não o de quem emitiu nem o da transportadora)", vazio.gravou === 1 &&
        gravado.modo === "update" && gravado.dados.cnpj_faturamento === CNPJS_NF.cliente, gravado);
    confere("avisa, junto do NF enviada", vazio.aviso === `NF enviada. CNPJ do cliente lido dela: ${CNPJS_NF.cliente}`, vazio.aviso);
    confere("o agendamento da tela fica com ele", (await cnpjDe(1)) === CNPJS_NF.cliente, await cnpjDe(1));

    // ---------- com o mesmo: nada ----------
    const mesmo = await anexar("WAE18R002", nf);
    confere("com o mesmo CNPJ: não grava nem pergunta (fica o NF enviada)", mesmo.gravou === 0 && mesmo.aviso === "NF enviada" && dialogos.length === 0, mesmo);

    // ---------- com outro: pergunta ----------
    const trocado = await anexar("WAE18R003", nf);
    confere("com outro: pergunta, dizendo os dois", dialogos.length === 1 && dialogos[0].includes(CNPJS_NF.cliente) && dialogos[0].includes(OUTRO) && dialogos[0].includes("Trocar"), dialogos);
    confere("sim: troca pelo da NF e avisa", trocado.gravou === 1 && (await ultimoGravado()).dados.cnpj_faturamento === CNPJS_NF.cliente &&
        trocado.aviso === `NF enviada. CNPJ do cliente trocado pelo dela: ${CNPJS_NF.cliente}` && (await cnpjDe(3)) === CNPJS_NF.cliente, trocado);
    await pagina.evaluate(() => { window.confirm = () => false; });
    const mantido = await anexar("WAE18R004", nf);
    confere("não: fica o que estava", mantido.gravou === 0 && mantido.aviso === "NF enviada" && (await cnpjDe(4)) === OUTRO, mantido);

    // ---------- não lê ----------
    const coleta = await anexar("WAE18R005", nf);
    confere("na coleta (sem a NF de remessa): não lê nem grava", coleta.gravou === 0 && coleta.aviso === "NF enviada" && (await cnpjDe(5)) === "", coleta);
    const foto = await anexar("WAE18R006", { name: "nf.png", mimeType: "image/png", buffer: PNG });
    const quebrado = await anexar("WAE18R007", { name: "nf.pdf", mimeType: "application/pdf", buffer: QUEBRADO });
    const naoLeu = "NF enviada, mas o CNPJ do cliente não foi lido dela: preencha no formulário do agendamento";
    confere("a NF em foto ou o PDF que não abre: avisa para preencher no formulário", foto.gravou === 0 && foto.aviso === naoLeu &&
        quebrado.gravou === 0 && quebrado.aviso === naoLeu, [foto, quebrado]);

    // ---------- o formulário ----------
    await pagina.evaluate(() => abrirModalAgenda(1));
    confere("o formulário abre com o CNPJ lido da NF; o campo diz de onde ele vem", (await pagina.inputValue("#agCnpj")) === CNPJS_NF.cliente &&
        (await pagina.getAttribute("#agCnpj", "title")).includes("NF de remessa"), await pagina.inputValue("#agCnpj"));
});
