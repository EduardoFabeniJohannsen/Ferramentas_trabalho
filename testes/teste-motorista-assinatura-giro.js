// Minhas entregas no celular (motorista.html, o Chrome fazendo de iPhone): o ✍️ Assinar na tela com o
// celular girado. O iPhone às vezes avisa um tamanho velho da tela (depois de girar ou de fechar o
// teclado) e o painel, que seguia esse tamanho, ficava mais alto que a tela ou mais para baixo: o
// Salvar sumia. Aqui o visualViewport é de mentira, para mandar esses tamanhos velhos: com o teclado
// (um campo com o foco) o painel acompanha a parte da tela que sobra e, sem ele, fica com a tela
// inteira, em pé e deitado. A assinatura feita deitado continua ao voltar em pé (do tamanho que cabe
// no quadro) e salva. Também: os campos com 16px no celular deitado (o iPhone dá zoom com menos), o
// ⬇️ das fotos do tamanho do dedo e o serviço aberto com o teclado no motivo do frete frustrado (na
// parte da tela que sobra, com o Registrar à vista). Banco simulado: nada aqui toca o Supabase de produção.
const { abrirPagina, dia, captura } = require("./apoio-agenda.js");

const fotos = [
    { id: 21, agendamento_id: 1, tipo: "nf", caminho: "1/nf-1.pdf", usuario: "u2", email: "fulana@exemplo.com.br", criado_em: `${dia(0)}T09:00:00Z`, numero: "4530" }
];

const entregasMotorista = {
    motorista: { id: 7, nome: "João Silva", transportadora: "Trans A" },
    entregas: [
        { id: 1, data: dia(0), horario: "08:00", tipo: "Entrega", status: "Confirmado", plataforma: "WAE18R001", cliente: "Construtora Alfa",
            destino_nome: "Obra Alfa", destino_endereco: "Rua X, 10, Brusque/SC",
            // (com o SQL do frete frustrado: o 🚫 no ⋯ do serviço aberto)
            frustrado_motivo: null, frustrado_em: null }
    ]
};

// o visualViewport de mentira: devolve o de verdade, menos o que estiver em window.__visual (o
// tamanho velho que o iPhone avisa); window.__avisarVisual(valores) manda o aviso com eles
const visualFalso = () => {
    const real = window.visualViewport;
    const falso = new EventTarget();
    window.__visual = {};
    ["width", "height", "offsetTop", "offsetLeft", "pageTop", "pageLeft", "scale"].forEach(nome =>
        Object.defineProperty(falso, nome, { get: () => nome in window.__visual ? window.__visual[nome] : real[nome] }));
    ["resize", "scroll"].forEach(nome => real.addEventListener(nome, () => falso.dispatchEvent(new Event(nome))));
    Object.defineProperty(window, "visualViewport", { configurable: true, get: () => falso });
    window.__avisarVisual = (valores) => { window.__visual = valores; falso.dispatchEvent(new Event("resize")); };
};

// (a CSP barra o waitForFunction: confere de tempo em tempo)
const esperar = async (pagina, teste, arg, tempo = 4000) => {
    const fim = Date.now() + tempo;
    while(Date.now() < fim){
        if(await pagina.evaluate(teste, arg).catch(() => false)) return true;
        await pagina.waitForTimeout(50);
    }
    return false;
};

abrirPagina("motorista.html", { fotos_entregas: fotos, "rpc:entregas_motorista": entregasMotorista }, async ({ pagina, confere }) => {

    // onde está o Salvar, se é ele que o dedo acerta no meio dele, e o tamanho do painel
    const tela = () => pagina.evaluate(() => {
        const botao = document.getElementById("btnSalvarAssinatura").getBoundingClientRect();
        const painel = document.getElementById("painelAssinatura");
        const meio = document.elementFromPoint(botao.left + botao.width / 2, botao.top + botao.height / 2);
        return { alturaTela: innerHeight, topoSalvar: Math.round(botao.top), fimSalvar: Math.round(botao.bottom), acerta: meio?.id === "btnSalvarAssinatura",
            alturaPainel: Math.round(painel.getBoundingClientRect().height), estilo: painel.style.height + "|" + painel.style.top };
    });
    const salvarNaTela = (t) => t.acerta && t.topoSalvar >= 0 && t.fimSalvar <= t.alturaTela;

    // a tinta do quadro: quantos pontos, a largura e a altura do desenho e a largura do quadro (na tela)
    const tinta = () => pagina.evaluate(() => {
        const quadro = document.getElementById("quadroAssinatura");
        const { width: largura, height: altura } = quadro;
        const dados = quadro.getContext("2d").getImageData(0, 0, largura, altura).data;
        let [esquerda, direita, topo, fundo, pontos] = [largura, -1, altura, -1, 0];
        for(let y = 0; y < altura; y += 2) for(let x = 0; x < largura; x += 2){
            if(dados[(y * largura + x) * 4 + 3] < 20) continue;
            pontos++;
            esquerda = Math.min(esquerda, x); direita = Math.max(direita, x); topo = Math.min(topo, y); fundo = Math.max(fundo, y);
        }
        const escala = window.devicePixelRatio || 1;
        return { pontos, esquerda: esquerda / escala, largura: (direita - esquerda) / escala, altura: (fundo - topo) / escala, larguraQuadro: largura / escala,
            alturaQuadro: altura / escala, tracos: tracosAssinatura, recorte: !!assinaturaRecortada };
    });

    confere("o celular de mentira: tela de toque (pointer: coarse)", await pagina.evaluate(() => matchMedia("(pointer:coarse)").matches));

    // o ⬇️ das fotos, do tamanho do dedo (as fotos e o ✍️ ficam no Passo a passo do serviço aberto)
    await pagina.click('.entrega-motorista[data-id="1"] .abrir-servico-motorista');
    const baixar = await pagina.locator('.fotos-motorista[data-agendamento="1"] .botoes-foto .btn-foto').first().boundingBox();
    confere("o ⬇️ das fotos no celular: do tamanho do dedo (48 px)", !!baixar && baixar.height >= 48 && baixar.width >= 48, baixar);

    await pagina.click('.entrega-motorista[data-id="1"] .foto-assinar');
    await pagina.waitForSelector("#painelAssinatura:not([hidden])");
    const aberto = await tela();
    confere("em pé: o painel na tela inteira e o Salvar à vista", salvarNaTela(aberto) && aberto.alturaPainel === 844 && aberto.estilo === "|", aberto);

    // ---------- o teclado: o painel acompanha a parte da tela que sobra ----------
    await pagina.fill("#nomeAssinatura", "Fulano de Tal");
    await pagina.evaluate(() => window.__avisarVisual({ height: 450, offsetTop: 0 }));
    const comTeclado = await tela();
    confere("com o teclado aberto: o painel do tamanho que sobra, o Salvar acima do teclado", comTeclado.alturaPainel === 450 && comTeclado.fimSalvar <= 450 && comTeclado.acerta, comTeclado);

    // fechou o teclado e o iPhone não avisou o tamanho novo (continua dizendo o velho, mais para baixo)
    await pagina.evaluate(() => { window.__visual = { height: 450, offsetTop: 200 }; document.activeElement.blur(); });
    const semTeclado = await esperar(pagina, () => document.getElementById("painelAssinatura").style.height === "");
    const fechou = await tela();
    confere("fechou o teclado sem aviso do tamanho: o painel volta à tela inteira e o Salvar aparece embaixo", semTeclado && salvarNaTela(fechou) && fechou.alturaPainel === 844 && fechou.fimSalvar > 780, fechou);

    // ---------- deitado: o iPhone ainda diz o tamanho de em pé ----------
    await pagina.evaluate(() => { window.__visual = { height: 844, offsetTop: 0 }; });
    await pagina.setViewportSize({ width: 844, height: 390 });
    await pagina.evaluate(() => window.dispatchEvent(new Event("orientationchange")));
    await pagina.waitForTimeout(900);
    const deitado = await tela();
    confere("deitado (com o tamanho velho de em pé): o painel na tela e o Salvar à vista", salvarNaTela(deitado) && deitado.alturaPainel === 390 && deitado.estilo === "|", deitado);

    const campoPequeno = await pagina.evaluate(() => {
        const campo = document.body.appendChild(Object.assign(document.createElement("input"), { style: "font-size:13px" }));
        const tamanho = getComputedStyle(campo).fontSize;
        campo.remove();
        return tamanho;
    });
    confere("deitado (mais de 700px de largura): os campos com 16px, senão o iPhone dá zoom ao tocar", campoPequeno === "16px", campoPequeno);

    // rola até o quadro, como quem assina; um rabisco e o Limpar apaga
    await pagina.locator("#quadroAssinatura").scrollIntoViewIfNeeded();
    const caixa = await pagina.locator("#quadroAssinatura").boundingBox();
    await pagina.mouse.click(caixa.x + 100, caixa.y + 100);
    const rabisco = await tinta();
    await pagina.click(".btn-limpar-assinatura");
    const limpo = await tinta();
    confere("o Limpar apaga o que foi feito (e o quadro fica pronto para assinar de novo)", rabisco.tracos === 1 && rabisco.pontos > 0 && limpo.tracos === 0 &&
        limpo.pontos === 0 && !limpo.recorte && !(await pagina.evaluate(() => document.getElementById("painelAssinatura").classList.contains("assinado"))), [rabisco.pontos, limpo]);

    // assina deitado
    await pagina.mouse.move(caixa.x + 40, caixa.y + 150);
    await pagina.mouse.down();
    for(const [x, y] of [[150, 60], [260, 170], [380, 70], [500, 160], [600, 90]]) await pagina.mouse.move(caixa.x + x, caixa.y + y, { steps: 5 });
    await pagina.mouse.up();
    const assinadoDeitado = await tinta();
    confere("deitado: o quadro mais largo e a assinatura nele", assinadoDeitado.larguraQuadro > 600 && assinadoDeitado.largura > 500 && assinadoDeitado.tracos === 1 && assinadoDeitado.recorte, assinadoDeitado);
    await pagina.evaluate(() => { window.__visual = {}; });
    await pagina.screenshot({ path: captura("motorista-assinatura-deitado.png") });

    // ---------- de volta em pé: o iPhone avisa o tamanho velho, mais para baixo ----------
    await pagina.evaluate(() => { window.__visual = { height: 844, offsetTop: 300 }; });
    await pagina.setViewportSize({ width: 390, height: 844 });
    await pagina.evaluate(() => window.dispatchEvent(new Event("orientationchange")));
    await pagina.waitForTimeout(900);
    const emPe = await tela();
    confere("de volta em pé (com o tamanho velho): o Salvar à vista, onde o dedo acerta", salvarNaTela(emPe) && emPe.alturaPainel === 844 && emPe.estilo === "|", emPe);
    const assinadoEmPe = await tinta();
    const proporcao = assinadoEmPe.largura / assinadoDeitado.largura;
    const quadroMenor = assinadoEmPe.larguraQuadro / assinadoDeitado.larguraQuadro;
    confere("a assinatura continua em pé: o mesmo traço, menor na proporção do quadro, inteira dentro dele",
        assinadoEmPe.tracos === 1 && assinadoEmPe.recorte && assinadoEmPe.pontos > 0 && Math.abs(proporcao - quadroMenor) < 0.03 &&
        assinadoEmPe.esquerda >= 0 && assinadoEmPe.esquerda + assinadoEmPe.largura <= assinadoEmPe.larguraQuadro, { ...assinadoEmPe, proporcao, quadroMenor });
    confere("sem o \"assine de novo\"", !(await pagina.innerText("#avisoAssinatura")).includes("assine"), await pagina.innerText("#avisoAssinatura"));
    // (o print do Playwright usa o visualViewport: sem o tamanho velho, para sair a tela de verdade)
    await pagina.evaluate(() => { window.__visual = {}; document.querySelector(".assinatura-caixa").scrollTop = 1e4; });
    await pagina.screenshot({ path: captura("motorista-assinatura-de-volta-em-pe.png") });

    // e salva
    await pagina.click("#btnSalvarAssinatura");
    const salvou = await esperar(pagina, () => document.getElementById("painelAssinatura").hidden, null, 8000);
    const subiu = await pagina.evaluate(() => window.__enviados.at(-1)?.caminho || "");
    confere("o Salvar em pé sobe o canhoto com a assinatura feita deitado", salvou && /^1\/canhoto-tela-/.test(subiu), subiu);

    // ---------- o serviço aberto com o teclado (o motivo do frete frustrado) ----------
    await pagina.click(".cartao-servico.aberto .btn-mais-servico");
    await pagina.click(".cartao-servico.aberto .menu-mais-servico .btn-frustrado-motorista");
    await pagina.focus(".cartao-servico.aberto .motivo-frustrado");
    await pagina.evaluate(() => window.__avisarVisual({ height: 420, offsetTop: 0 }));
    const medirServico = () => pagina.evaluate(() => {
        const cartao = document.querySelector('.cartao-servico[data-id="1"]');
        const registrar = cartao.querySelector(".btn-enviar-frustrado");
        registrar.scrollIntoView({ block: "nearest" });
        return { altura: Math.round(cartao.getBoundingClientRect().height), alturaNoCartao: cartao.style.height,
            registrar: Math.round(registrar.getBoundingClientRect().bottom), fimDoMeio: Math.round(cartao.querySelector(".detalhe-servico").getBoundingClientRect().bottom) };
    });
    const servicoComTeclado = await medirServico();
    confere("com o teclado aberto no motivo, o serviço fica na parte da tela que sobra, com o Registrar à vista (acima da barra)",
        servicoComTeclado.altura === 420 && servicoComTeclado.registrar <= servicoComTeclado.fimDoMeio && servicoComTeclado.fimDoMeio < 420, servicoComTeclado);
    await pagina.evaluate(() => { document.activeElement.blur(); window.__visual = {}; });
    const servicoSemTeclado = await esperar(pagina, () => document.querySelector('.cartao-servico[data-id="1"]').style.height === "", null, 2000);
    confere("fechou o teclado: a tela inteira de novo", servicoSemTeclado && (await medirServico()).altura === 844, await medirServico());
    await pagina.focus(".cartao-servico.aberto .motivo-frustrado");
    await pagina.evaluate(() => window.__avisarVisual({ height: 420, offsetTop: 0 }));
    await pagina.evaluate(() => fecharServicoMotorista());
    const fechado = await pagina.evaluate(() => document.querySelector('.cartao-servico[data-id="1"]').style.cssText);
    confere("fechou o serviço com o teclado aberto: o cartão da lista sem o tamanho do teclado", fechado === "", fechado);

}, { esperar: ".entrega-motorista", largura: 390, altura: 844, celular: true, antesDeAbrir: ({ pagina }) => pagina.addInitScript(visualFalso) });
