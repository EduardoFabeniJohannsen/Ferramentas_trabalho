// Viagens (viagens.html), para a transportadora faturar: com o frete por conta do cliente, o 🧾
// Faturar o frete para o cliente (o CNPJ e os e-mails do financeiro, cada um com o 📋 Copiar; vazio,
// "ainda não informado"); na troca de contrato, o cliente novo (a entrega) e os e-mails do de antes
// (a coleta); a W Rental pagando, a cancelada e a viagem de antes do SQL (sem as marcas) ficam sem
// o bloco. Sem o CNPJ no agendamento, o da NF de remessa anexada (o DANFE inventado do dados-nf.js,
// lido com o pdf.js de verdade: "lendo a NF anexada..." até lá, depois o "lido da NF", o 📋 e o 📥
// Excel com ele; a NF que não abre deixa o "ainda não informado"). A linha 🧾 NF com um 📄 para
// baixar cada NF anexada, as duas colunas novas do 📥 Excel e o texto de fora que nunca vira HTML.
// Dados inventados; banco simulado: nada aqui toca o Supabase de produção.
const { abrirPagina, dia, captura } = require("./apoio-agenda.js");
const { CNPJS_NF, pdfNf } = require("./dados-nf.js");

const base = { data: dia(0), horario: "08:00", status: "Confirmado", motorista: "João Silva", frete: 500 };

const VIAGENS = [
    // o cliente paga: o CNPJ, os e-mails e a NF de remessa anexada (com o número)
    { ...base, id: 1, tipo: "Entrega", plataforma: "WAE18R001", cliente: "Construtora Ficticia", frete_conta: "cliente", nf_remessa: "4567",
        fatura_cliente: true, fatura_cliente_de_antes: false, cnpj_faturamento: "11.222.333/0001-81", emails_faturamento: "financeiro@ficticia.test; nf@ficticia.test" },
    // o cliente paga, mas o escritório ainda não pôs o CNPJ nem os e-mails; a NF anexada sem o número
    { ...base, id: 2, tipo: "Entrega", plataforma: "WAE18R002", cliente: "Mercado Inventado", frete_conta: "cliente",
        fatura_cliente: true, fatura_cliente_de_antes: false, cnpj_faturamento: null, emails_faturamento: null },
    // a W Rental paga: nada de faturamento (o banco nem manda o CNPJ)
    { ...base, id: 3, tipo: "Coleta", plataforma: "WAE18R003", cliente: "Obra Qualquer", frete_conta: "nossa", card: "C-1",
        fatura_cliente: false, fatura_cliente_de_antes: false },
    // troca de contrato: o cliente novo paga a entrega e o de antes, a coleta; o CNPJ novo, com letras
    { ...base, id: 4, tipo: "Troca de contrato", plataforma: "WAE18R004", cliente: "Cliente Novo Exemplo", frete: 800, frete_conta: "cliente",
        frete_coleta: 300, frete_coleta_conta: "cliente", fatura_cliente: true, fatura_cliente_de_antes: true,
        cnpj_faturamento: "12.ABC.345/01DE-35", emails_faturamento: "contas@novo.test", emails_coleta_faturamento: "contas@antigo.test" },
    // cancelada: não se fatura
    { ...base, id: 5, tipo: "Entrega", status: "Cancelado", plataforma: "WAE18R005", cliente: "Desistiu", frete_conta: "cliente",
        fatura_cliente: true, cnpj_faturamento: "11.222.333/0001-81", emails_faturamento: "x@desistiu.test" },
    // antes do SQL: sem as marcas, sem o bloco; o texto de fora nunca vira HTML
    { ...base, id: 6, tipo: "Entrega", plataforma: "WAE18R006", cliente: "Antiga", frete_conta: "cliente", cnpj_faturamento: "<img src=x onerror=window.__xss=1>" },
    // a troca só com o cliente de antes pagando (a coleta): só os e-mails dele
    { ...base, id: 7, tipo: "Troca de contrato", plataforma: "WAE18R007", cliente: "Outro Novo", frete: 600, frete_conta: "nossa", card: "C-2",
        frete_coleta: 200, frete_coleta_conta: "cliente", fatura_cliente: false, fatura_cliente_de_antes: true, emails_coleta_faturamento: "<b>velho</b>@antigo.test" }
];

const RESPOSTA = { transportadora: { id: 1, nome: "Trans A" }, motoristas: [{ id: 7, nome: "João Silva", login: true }], viagens: VIAGENS };

// a NF que o escritório anexou: com o número na 1, sem na 2; a 3 (W Rental) não tem
const FOTOS = [
    { id: 31, agendamento_id: 1, tipo: "nf", caminho: "1/nf-31.pdf", numero: "4567", usuario: "u9", email: "escritorio@wrental.test", criado_em: `${dia(0)}T10:00:00Z` },
    { id: 32, agendamento_id: 2, tipo: "nf", caminho: "2/nf-32.pdf", usuario: "u9", email: "escritorio@wrental.test", criado_em: `${dia(0)}T10:05:00Z` },
    { id: 33, agendamento_id: 2, tipo: "maquina", caminho: "2/maquina-33.jpg", usuario: "u1", email: "t@t", criado_em: `${dia(0)}T11:00:00Z` }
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

abrirPagina("viagens.html", { "rpc:viagens_transportadora": RESPOSTA, fotos_entregas: FOTOS }, async ({ pagina, confere }) => {

    const cartao = (id) => pagina.locator(`.viagem[data-id="${id}"]`);
    const linhas = (id) => cartao(id).locator(".linha-faturamento-viagem").evaluateAll(l => l.map(linha => linha.innerText.replace(/\s+/g, " ").trim()));

    await esperar(pagina, () => document.querySelectorAll(".viagem").length === 7);

    // ---------- 🧾 só com o frete do cliente ----------
    const comBloco = await pagina.$$eval(".viagem", cartoes => cartoes.filter(c => c.querySelector(".faturamento-viagem")).map(c => c.dataset.id));
    confere("🧾 só com o frete do cliente (a W Rental pagando, a cancelada e a de antes do SQL ficam sem)", JSON.stringify(comBloco) === '["1","2","4","7"]', comBloco);
    confere("o título do bloco", (await cartao(1).locator(".titulo-faturamento-viagem").innerText()) === "🧾 Faturar o frete para o cliente");

    const linhas1 = await linhas(1);
    confere("o CNPJ e os e-mails do financeiro, cada um com o 📋 Copiar", JSON.stringify(linhas1) === JSON.stringify([
        "CNPJ: 11.222.333/0001-81 📋 Copiar", "E-mails do financeiro: financeiro@ficticia.test; nf@ficticia.test 📋 Copiar"
    ]), linhas1);

    // a NF anexada da 2 (o download de mentira devolve uma imagem): não abre
    await esperar(pagina, () => !document.querySelector('.viagem[data-id="2"] .faturamento-viagem').innerText.includes("lendo"), undefined, 15000);
    const linhas2 = await linhas(2);
    confere("ainda sem o CNPJ e os e-mails (e a NF anexada não abre): o aviso no lugar do 📋", JSON.stringify(linhas2) === JSON.stringify([
        "CNPJ: ainda não informado pela W Rental", "E-mails do financeiro: ainda não informados pela W Rental"
    ]) && (await cartao(2).locator(".btn-copiar-faturamento").count()) === 0, linhas2);

    const linhas4 = await linhas(4);
    confere("troca de contrato: o CNPJ e os e-mails do cliente novo (a entrega) e os do de antes (a coleta)", JSON.stringify(linhas4) === JSON.stringify([
        "CNPJ do cliente novo (frete da entrega): 12.ABC.345/01DE-35 📋 Copiar", "E-mails do cliente novo: contas@novo.test 📋 Copiar",
        "E-mails do cliente de antes (frete da coleta): contas@antigo.test 📋 Copiar"
    ]), linhas4);

    const linhas7 = await linhas(7);
    confere("troca com só o de antes pagando: só os e-mails dele", JSON.stringify(linhas7) === JSON.stringify([
        "E-mails do cliente de antes (frete da coleta): <b>velho</b>@antigo.test 📋 Copiar"
    ]), linhas7);

    confere("o texto de fora nunca vira HTML", await pagina.evaluate(() => !window.__xss && !document.querySelector(".viagem img, .faturamento-viagem b")));

    // ---------- 📋 Copiar (o http do teste não tem a área de transferência: a de mentira guarda) ----------
    await pagina.evaluate(() => {
        window.__copiados = [];
        Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async (texto) => { window.__copiados.push(texto); } } });
    });
    await cartao(1).locator(".btn-copiar-faturamento").nth(0).click();
    await esperar(pagina, () => window.__copiados.length === 1);
    confere("📋 Copiar o CNPJ: só ele, e o aviso", JSON.stringify(await pagina.evaluate(() => window.__copiados)) === '["11.222.333/0001-81"]' &&
        (await pagina.innerText("#toast")).includes("CNPJ copiado"), await pagina.evaluate(() => window.__copiados));
    await cartao(1).locator(".btn-copiar-faturamento").nth(1).click();
    await esperar(pagina, () => window.__copiados.length === 2);
    confere("📋 Copiar os e-mails: todos juntos, e o aviso", (await pagina.evaluate(() => window.__copiados[1])) === "financeiro@ficticia.test; nf@ficticia.test" &&
        (await pagina.innerText("#toast")).includes("E-mails copiados"));

    // ---------- 🧾 NF: os números e um 📄 por NF anexada ----------
    await esperar(pagina, () => document.querySelectorAll(".btn-nf-viagem").length === 2);
    const nfs = await pagina.$$eval(".viagem", cartoes => cartoes.map(c => [c.dataset.id, c.querySelector(".linha-nf-viagem")?.innerText.replace(/\s+/g, " ").trim() || ""]));
    confere("🧾 NF: o número e o 📄 da anexada; só anexada, sem número; sem nenhuma, sem a linha", JSON.stringify(nfs) === JSON.stringify([
        ["1", "🧾 NF: remessa 4567 📄 Abrir a NF nº 4567"], ["2", "🧾 NF: anexada 📄 Abrir a NF"], ["3", ""], ["4", ""], ["5", ""], ["6", ""], ["7", ""]
    ]), nfs);
    await pagina.evaluate(() => { window.__baixadas = []; window.baixarFotoEntrega = (foto) => window.__baixadas.push(foto.id); });
    await cartao(1).locator(".btn-nf-viagem").click();
    await cartao(2).locator(".btn-nf-viagem").click();
    confere("o 📄 baixa a NF daquela viagem (a mesma da galeria)", JSON.stringify(await pagina.evaluate(() => window.__baixadas)) === "[31,32]", await pagina.evaluate(() => window.__baixadas));

    // ---------- sem o CNPJ: o da NF de remessa anexada ----------
    await pagina.evaluate((base64) => {
        const bytes = Uint8Array.from(atob(base64), letra => letra.charCodeAt(0));
        window.__nfsBaixadas = [];
        window.arquivoDaFoto = (caminho) => {
            window.__nfsBaixadas.push(caminho);
            return new Promise(pronto => { window.__soltarNf = () => pronto({ blob: new Blob([bytes], { type: "application/pdf" }) }); });
        };
        cnpjsDasNfsViagens.clear();
        desenharViagens();
    }, pdfNf().toString("base64"));
    const lendo = await linhas(2);
    confere("enquanto baixa e lê a NF: lendo a NF anexada...", lendo[0] === "CNPJ: lendo a NF anexada...", lendo);
    confere("só baixa a NF de quem paga e não tem o CNPJ (a 2)", JSON.stringify(await pagina.evaluate(() => window.__nfsBaixadas)) === '["2/nf-32.pdf"]', await pagina.evaluate(() => window.__nfsBaixadas));
    await pagina.evaluate(() => window.__soltarNf());
    await esperar(pagina, () => !document.querySelector('.viagem[data-id="2"] .faturamento-viagem').innerText.includes("lendo"), undefined, 15000);
    const daNf = await linhas(2);
    confere("leu: o CNPJ do cliente (não o de quem emitiu), com o lido da NF e o 📋", daNf[0] === `CNPJ: ${CNPJS_NF.cliente} lido da NF 📋 Copiar`, daNf);
    await cartao(2).locator(".btn-copiar-faturamento").click();
    await esperar(pagina, () => window.__copiados.length === 3);
    confere("📋 Copiar o CNPJ lido da NF: só ele", (await pagina.evaluate(() => window.__copiados[2])) === CNPJS_NF.cliente, await pagina.evaluate(() => window.__copiados));
    await pagina.evaluate(() => desenharViagens());
    confere("lê uma vez: o cartão desenhado de novo usa o que leu", (await pagina.evaluate(() => window.__nfsBaixadas.length)) === 1 &&
        (await linhas(2))[0] === `CNPJ: ${CNPJS_NF.cliente} lido da NF 📋 Copiar`, await linhas(2));

    await cartao(1).scrollIntoViewIfNeeded();
    await pagina.screenshot({ path: captura("viagens-faturamento.png") });

    // ---------- 📥 Excel: o CNPJ e os e-mails de quem paga ----------
    const excel = await pagina.evaluate((viagens) => linhasExcelViagens(viagens, dataISO(0)), VIAGENS);
    const linhaExcel = (maquina) => excel.find(linha => linha["Equipamento"] === maquina) || {};
    const colunas = (maquina) => [linhaExcel(maquina)["CNPJ do cliente"], linhaExcel(maquina)["E-mails do financeiro"]];
    confere("📥 Excel: o CNPJ e os e-mails com o frete do cliente", JSON.stringify(colunas("WAE18R001")) === JSON.stringify(["11.222.333/0001-81", "financeiro@ficticia.test; nf@ficticia.test"]), colunas("WAE18R001"));
    confere("📥 Excel: sem o CNPJ no agendamento, o que leu da NF", JSON.stringify(colunas("WAE18R002")) === JSON.stringify([CNPJS_NF.cliente, ""]), colunas("WAE18R002"));
    confere("📥 Excel: a troca leva os e-mails da coleta junto", JSON.stringify(colunas("WAE18R004")) === JSON.stringify(["12.ABC.345/01DE-35", "contas@novo.test / coleta: contas@antigo.test"]) &&
        JSON.stringify(colunas("WAE18R007")) === JSON.stringify(["", "coleta: <b>velho</b>@antigo.test"]), [colunas("WAE18R004"), colunas("WAE18R007")]);
    confere("📥 Excel: a W Rental pagando, a cancelada e a de antes do SQL, vazios", ["WAE18R003", "WAE18R005", "WAE18R006"].every(maquina => colunas(maquina).join("") === ""),
        ["WAE18R003", "WAE18R005", "WAE18R006"].map(colunas));
});
