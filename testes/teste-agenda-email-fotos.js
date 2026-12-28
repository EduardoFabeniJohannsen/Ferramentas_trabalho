// Agenda: as fotos que vão no email de confirmação (agenda-email-fotos.js). Na janela do ✉️, cada foto
// tem o ✉️ No email; já vêm marcadas a da máquina no cliente (entrega: descarregando; coleta:
// carregando; troca: as duas) e o canhoto (entrega e troca), quando tem uma só de cada; com mais de
// uma, nenhuma (o usuário marca). As marcadas aparecem na prévia e vão no 📋 Copiar email, embaixo
// do texto, dentro do próprio email (data:), no tamanho do cadastro; desmarcar tira. O canhoto
// assinado na tela com a NF (a página inteira) vai só a parte do canhoto, até a linha tracejada do
// corte; sem a linha, ou deitado, vai inteiro. Banco simulado: nada aqui toca o Supabase de produção.
const { abrirPagina, dia, captura } = require("./apoio-agenda.js");

const base = { status: "Concluído", data: dia(-1), horario: "08:00", transportadora: "Trans A", frete: 300, frete_conta: "nossa", periodo: "28 dias" };

const linhas = [
    { ...base, id: 1, tipo: "Entrega", plataforma: "WAE16L022", cliente: "Weg Tintas", destino_nome: "WEG", ficha_locacao: "5100" },
    { ...base, id: 2, tipo: "Coleta", plataforma: "WAE1501", cliente: "Construtora Beta", origem_nome: "Obra Beta" },
    { ...base, id: 3, tipo: "Troca técnica", plataforma: "WTE12C001", plataforma_recolha: "WTE12C002", cliente: "Delta Troca", destino_nome: "Obra Delta", ficha_locacao: "8001" }
];

const foto = (id, agendamento, tipo, nome) => ({ id, agendamento_id: agendamento, tipo, caminho: `${agendamento}/${nome}`, usuario: "u2", email: "joao@exemplo.com.br", criado_em: `${dia(-1)}T10:00:00Z` });

const fotos = [
    // a entrega: carregando na W Rental, descarregando no cliente, o canhoto e a NF (PDF, sem ✉️)
    foto(11, 1, "maquina", "maquina-carga-1735000000000-a1.jpg"),
    foto(12, 1, "maquina", "maquina-descarga-1735000000001-a2.jpg"),
    foto(13, 1, "canhoto", "canhoto-tela-1735000000002-a3.jpg"),
    foto(14, 1, "nf", "nf-1735000000003-a4.pdf"),
    // a coleta: duas carregando no cliente (o usuário escolhe)
    foto(21, 2, "maquina", "maquina-carga-1735000000000-b1.jpg"),
    foto(22, 2, "maquina", "maquina-carga-1735000000001-b2.jpg"),
    // a troca: a nova descarregando, a antiga carregando e o canhoto
    foto(31, 3, "maquina", "maquina-descarga-1735000000000-c1.jpg"),
    foto(32, 3, "maquina", "maquina-carga-volta-1735000000001-c2.jpg"),
    foto(33, 3, "canhoto", "canhoto-1735000000002-c3.jpg")
];

// o teste roda sem https, onde o navegador não tem o ClipboardItem (no site tem)
const areaFalsa = () => {
    window.ClipboardItem = class { constructor(itens){ this.itens = itens; } async getType(tipo){ return this.itens[tipo]; } };
    Object.defineProperty(navigator, "clipboard", { value: {
        write: async (itens) => { window.__copiadoHtml = await (await itens[0].getType("text/html")).text(); },
        writeText: async (texto) => { window.__copiado = texto; }
    } });
};

const esperar = async (pagina, teste, arg, tempo = 5000) => {
    const fim = Date.now() + tempo;
    while(Date.now() < fim){
        if(await pagina.evaluate(teste, arg).catch(() => false)) return true;
        await pagina.waitForTimeout(50);
    }
    return false;
};

abrirPagina("agenda.html", { agendamentos: linhas, fotos_entregas: fotos }, async ({ pagina, confere }) => {

    // o banco simulado devolve todas as fotos: aqui, só as do agendamento pedido
    await pagina.evaluate(() => {
        const todas = lerFotosEntregas;
        lerFotosEntregas = async (opcoes = {}) => (await todas(opcoes)).filter(f => !opcoes.ids || opcoes.ids.includes(f.agendamento_id));
    });

    const abrir = async (id, tipo) => {
        await pagina.evaluate(() => fecharConfirmacaoAgenda());
        await pagina.evaluate(([id, tipo]) => abrirConfirmacaoAgenda(agendamentos.find(a => a.id === id), tipo), [id, tipo]);
        await esperar(pagina, () => document.querySelectorAll("#fotosConfirmacao .marcar-foto-email").length > 0);
    };
    const marcadas = () => pagina.$$eval("#fotosConfirmacao .foto-entrega", l => l.filter(c => c.querySelector(".marcar-foto-email input")?.checked).map(c => Number(c.dataset.id)));
    const comCaixa = () => pagina.$$eval("#fotosConfirmacao .foto-entrega", l => l.filter(c => c.querySelector(".marcar-foto-email")).map(c => Number(c.dataset.id)));
    const naPrevia = (quantas) => esperar(pagina, (n) => [...document.querySelectorAll("#previaConfirmacao .fotos-previa-email img")].filter(i => i.src.startsWith("blob:")).length === n, quantas);
    const copiar = async () => {
        await pagina.evaluate(() => { window.__copiadoHtml = null; });
        await pagina.click("#btnCopiarEmailConfirmacao");
        await esperar(pagina, () => !!window.__copiadoHtml);
        return pagina.evaluate(() => ({ html: window.__copiadoHtml, toast: document.getElementById("toast").innerText }));
    };
    const imagens = (html) => [...html.matchAll(/<img src="data:image\/[a-z]+;base64,[^"]+" width="(\d+)" height="(\d+)"/g)].map(([, largura, altura]) => [Number(largura), Number(altura)]);

    // ---------- a entrega ----------
    await abrir(1, "entrega");
    confere("cada foto tem o ✉️ No email (o PDF da NF, não)", JSON.stringify(await comCaixa()) === "[11,12,13]", await comCaixa());
    confere("entrega: já vêm marcadas a descarregando no cliente e o canhoto (não a carregando na W Rental)", JSON.stringify(await marcadas()) === "[12,13]", await marcadas());
    confere("as marcadas aparecem na prévia, embaixo do texto", await naPrevia(2));
    let copia = await copiar();
    confere("📋 Copiar email: o texto e as duas fotos dentro do email, depois do texto", imagens(copia.html).length === 2 &&
        copia.html.indexOf("<img") > copia.html.indexOf("nota de remessa") && copia.html.trim().endsWith("</div>"), copia.html.slice(0, 300));
    confere("o aviso diz quantas fotos foram e o que falta (sem o \"cole as fotos\")", copia.toast === "Email copiado com 2 fotos: troque NOMECONTATO e NÚMERONF e anexe a NF de remessa no Outlook", copia.toast);
    await pagina.screenshot({ path: captura("agenda-email-fotos.png") });

    await pagina.click("#fotosConfirmacao .foto-entrega[data-id='13'] .marcar-foto-email input");
    await pagina.click("#fotosConfirmacao .foto-entrega[data-id='11'] .marcar-foto-email input");
    confere("desmarcar e marcar mudam a prévia", JSON.stringify(await marcadas()) === "[11,12]" && await naPrevia(2));
    await pagina.click("#fotosConfirmacao .foto-entrega[data-id='11'] .marcar-foto-email input");
    await pagina.click("#fotosConfirmacao .foto-entrega[data-id='12'] .marcar-foto-email input");
    copia = await copiar();
    confere("sem nenhuma marcada: o email sem foto e o aviso de antes", imagens(copia.html).length === 0 && await naPrevia(0) &&
        copia.toast === "Email copiado: troque NOMECONTATO e NÚMERONF, cole as fotos da entrega e anexe a NF de remessa no Outlook", copia.toast);

    // ---------- a coleta: duas da mesma, o usuário escolhe ----------
    await abrir(2, "coleta");
    confere("coleta com duas carregando no cliente: nenhuma marcada (o usuário escolhe)", JSON.stringify(await marcadas()) === "[]", await marcadas());
    await pagina.click("#fotosConfirmacao .foto-entrega[data-id='22'] .marcar-foto-email input");
    copia = await copiar();
    confere("marcou uma: vai só ela", imagens(copia.html).length === 1 && copia.toast === "Email copiado com 1 foto: troque NOMECONTATO no Outlook", copia.toast);

    // ---------- a troca: as duas máquinas e o canhoto ----------
    await abrir(3, "troca");
    confere("troca: a nova descarregando, a antiga carregando e o canhoto", JSON.stringify(await marcadas()) === "[31,32,33]", await marcadas());

    // ---------- o canhoto da NF inteira: só a parte dele ----------
    const recortes = await pagina.evaluate(() => {
        // a 1ª página de uma NF de mentira: o quadro do canhoto, a linha tracejada do corte e o resto
        const pagina = (comCorte) => {
            const canvas = document.createElement("canvas");
            canvas.width = 700; canvas.height = 990;
            const c = canvas.getContext("2d");
            c.fillStyle = "#fff"; c.fillRect(0, 0, 700, 990);
            c.strokeStyle = "#000"; c.fillStyle = "#000"; c.lineWidth = 2;
            c.strokeRect(10, 20, 680, 70);
            for(let x = 30; x < 680; x += 9) c.fillRect(x, 35, 6, 10);
            if(comCorte){ c.setLineDash([8, 6]); c.beginPath(); c.moveTo(10, 105); c.lineTo(690, 105); c.stroke(); c.setLineDash([]); }
            c.strokeRect(10, 120, 680, 850);
            for(let x = 30; x < 680; x += 9) c.fillRect(x, 140, 6, 10);
            return canvas;
        };
        const deitado = document.createElement("canvas");
        deitado.width = 700; deitado.height = 200;
        return { com: recorteDoCanhoto(pagina(true)), sem: recorteDoCanhoto(pagina(false)), deitado: recorteDoCanhoto(deitado) };
    });
    confere("a página da NF: do topo do quadro (com uma folga) até a linha do corte", recortes.com && recortes.com.topo >= 5 && recortes.com.topo <= 20 &&
        recortes.com.fundo >= 95 && recortes.com.fundo <= 106, recortes.com);
    confere("sem a linha do corte, ou o canhoto deitado (feito pelo site): inteiro", recortes.sem === null && recortes.deitado === null, recortes);

    // o canhoto da troca passa a ser a página inteira: no email, só a faixa dele, na largura do cadastro
    await pagina.evaluate(async () => {
        const canvas = document.createElement("canvas");
        canvas.width = 700; canvas.height = 990;
        const c = canvas.getContext("2d");
        c.fillStyle = "#fff"; c.fillRect(0, 0, 700, 990);
        c.strokeStyle = "#000"; c.lineWidth = 2;
        c.strokeRect(10, 20, 680, 70);
        c.setLineDash([8, 6]); c.beginPath(); c.moveTo(10, 105); c.lineTo(690, 105); c.stroke();
        const blob = await new Promise(ok => canvas.toBlob(ok, "image/jpeg", 0.9));
        arquivosFotos.set("3/canhoto-1735000000002-c3.jpg", Promise.resolve({ blob, url: URL.createObjectURL(blob) }));
        imagensEmail.clear();
        desenharConfirmacao();
    });
    copia = await copiar();
    const tamanhos = imagens(copia.html);
    confere("troca: as três no email; o canhoto só a faixa dele, na largura do cadastro (640)", tamanhos.length === 3 &&
        tamanhos[2][0] === 640 && tamanhos[2][1] > 60 && tamanhos[2][1] < 100, tamanhos);
    confere("e na prévia também", await naPrevia(3));
    await pagina.screenshot({ path: captura("agenda-email-fotos-troca.png") });

}, { antesDeAbrir: ({ pagina }) => pagina.addInitScript(areaFalsa) });
