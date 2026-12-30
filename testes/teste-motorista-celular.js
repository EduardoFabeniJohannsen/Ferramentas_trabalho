// Minhas entregas no celular (motorista.html, o Chrome fazendo de iPhone, 390 x 844), pensada para o
// motorista na rua: o topo numa linha (o nome e o Atualizado; o ↻ e o 🗺️ só com o ícone, de 48 px; o
// título fica para o leitor de tela) e o aviso da localização curto, para o 1º serviço começar alto;
// os botões e os links de 48 px, para o dedo, e as letras de 14 px ou mais, na lista e no serviço
// aberto (a tela toda, com o Passo a passo e a barra de baixo); o Sair cinza (sair sem
// querer obriga a digitar o usuário e a senha de novo). Deitado (844 x 390): o menu em cima, como em
// pé (a barra lateral comia 200 px dos 844). Banco simulado: nada aqui toca o Supabase de produção.
const { abrirPagina, dia, captura } = require("./apoio-agenda.js");

// a NF (o ✍️ Assinar e o ⬇️) e uma foto da máquina deste login (o ⬇️ e o 🗑️)
const fotos = [
    { id: 21, agendamento_id: 1, tipo: "nf", caminho: "1/nf-1.pdf", usuario: "u2", email: "fulana@exemplo.com.br", criado_em: `${dia(0)}T09:00:00Z`, numero: "4530" },
    { id: 22, agendamento_id: 1, tipo: "maquina", caminho: "1/maquina-carga-1.jpg", usuario: "u1", email: "t@t", criado_em: `${dia(0)}T08:10:00Z` }
];

const entregasMotorista = {
    motorista: { id: 7, nome: "João Silva", transportadora: "Trans A" },
    entregas: [
        { id: 1, data: dia(0), horario: "08:00", tipo: "Entrega", status: "Confirmado", plataforma: "WAE18R001", cliente: "Construtora Alfa",
            destino_nome: "Obra Alfa", destino_endereco: "Rua X, 10, Brusque/SC", link_destino: "https://maps.app.goo.gl/abc123",
            contato: "Carlos (47) 99999-1234", obs_entrega: "Portão 3" },
        { id: 2, data: dia(0), horario: "14:00", tipo: "Coleta", status: "Confirmado", plataforma: "WTE8C15", cliente: "Diagonal",
            origem_nome: "Diagonal Tecidos", origem_endereco: "Rua C, 10 - Centro, Gaspar - SC" }
    ]
};

// a localização ainda sem a permissão (o aviso curto do 📍 Ligar) e o GPS que não responde
const semPermissaoAinda = () => {
    const estado = new EventTarget();
    Object.defineProperty(estado, "state", { get: () => "prompt" });
    Object.defineProperty(navigator, "permissions", { configurable: true, value: { query: async () => estado } });
    Object.defineProperty(navigator, "geolocation", { configurable: true, value: { watchPosition: () => 1, clearWatch(){}, getCurrentPosition(){} } });
};

abrirPagina("motorista.html", { fotos_entregas: fotos, "rpc:entregas_motorista": entregasMotorista }, async ({ pagina, confere }) => {

    // onde e de que tamanho está cada parte (y: na página), os alvos do dedo pequenos (botões, campos de
    // escolher e links da página; o menu é do site todo) e as letras pequenas, na lista ou no serviço aberto
    const medir = (onde = ".card-motorista") => pagina.evaluate((onde) => {
        const caixa = (el) => {
            const r = el.getBoundingClientRect();
            return { y: Math.round(r.top + scrollY), largura: Math.round(r.width), altura: Math.round(r.height) };
        };
        const visivel = (el) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== "hidden";
        const cartao = document.querySelector(".card-motorista");
        const area = document.querySelector(onde);
        const alvos = [...area.querySelectorAll("button, select, a[href]")].filter(visivel)
            .map(el => ({ texto: (el.getAttribute("aria-label") || el.textContent).trim().slice(0, 30), ...caixa(el) }));
        const pequenas = [];
        const textos = document.createTreeWalker(area, NodeFilter.SHOW_TEXT);
        while(textos.nextNode()){
            const pai = textos.currentNode.parentElement;
            const tamanho = parseFloat(getComputedStyle(pai).fontSize);
            if(textos.currentNode.textContent.trim() && visivel(pai) && tamanho < 14) pequenas.push([textos.currentNode.textContent.trim().slice(0, 30), tamanho]);
        }
        const botaoTopo = (id) => {
            const botao = document.getElementById(id);
            return { ...caixa(botao), rotulo: botao.getAttribute("aria-label"), nomeAparece: visivel(botao.querySelector(".nome-botao-motorista")) };
        };
        const titulo = cartao.querySelector("h2");
        return {
            titulo: { texto: titulo.textContent, ...caixa(titulo) },
            quem: document.getElementById("motoristaQuem").innerText,
            topo: caixa(cartao.querySelector(".topo-motorista")),
            atualizar: botaoTopo("btnAtualizarMotorista"),
            mapa: botaoTopo("btnMapaMotorista"),
            aviso: caixa(document.getElementById("avisoLocalizacao")),
            primeiro: caixa(document.querySelector(".entrega-motorista")),
            alvosPequenos: alvos.filter(alvo => alvo.altura < 48 || alvo.largura < 48),
            quantosAlvos: alvos.length,
            pequenas,
            sair: getComputedStyle(document.querySelector('.topbar button[data-clique="fazerLogout"]')).backgroundColor
        };
    }, onde);

    confere("o celular de mentira: tela de toque (pointer: coarse)", await pagina.evaluate(() => matchMedia("(pointer:coarse)").matches));
    await pagina.waitForSelector('#avisoLocalizacao[data-situacao="ligar"]');
    const emPe = await medir();

    // ---------- o topo numa linha ----------
    confere("o título fica só para o leitor de tela (no celular, o menu já diz onde está)",
        emPe.titulo.texto === "🚛 Minhas entregas" && emPe.titulo.largura <= 1 && emPe.titulo.altura <= 1, emPe.titulo);
    confere("o nome do motorista e a transportadora no topo", emPe.quem === "João Silva · Trans A", emPe.quem);
    confere("o ↻ Atualizar e o 🗺️ Mapa só com o ícone, de 48 px, com o nome para o leitor de tela",
        [emPe.atualizar, emPe.mapa].every(b => b.largura === 48 && b.altura === 48 && !b.nomeAparece) &&
        emPe.atualizar.rotulo === "Atualizar" && emPe.mapa.rotulo === "Mapa", [emPe.atualizar, emPe.mapa]);
    confere("o topo numa linha só (o nome, o Atualizado e os dois botões)", emPe.topo.altura <= 56, emPe.topo);
    // (as medidas com folga: o emoji do Linux, no GitHub, é mais alto que o do Windows)
    confere("o aviso da localização curto", emPe.aviso.altura <= 100, emPe.aviso);
    // (era 413 px, quase metade da tela, e 760 com o aviso de como liberar aberto; aqui, uns 325)
    confere("o 1º serviço começa nos 45% de cima da tela", emPe.primeiro.y <= 844 * 0.45, emPe.primeiro);

    // ---------- o dedo e os olhos ----------
    // (a lista tem os cartões curtos: o resto dos botões fica no serviço aberto)
    confere("todos os botões e links da lista com 48 px ou mais (o dedo na rua, de luva)", emPe.quantosAlvos > 5 && emPe.alvosPequenos.length === 0,
        { quantos: emPe.quantosAlvos, pequenos: emPe.alvosPequenos });
    confere("nenhuma letra da lista com menos de 14 px (para ler no sol)", emPe.pequenas.length === 0, emPe.pequenas);

    // ---------- o serviço aberto (o da NF: o ✍️ Assinar, o ⬇️ e o 🗑️ das fotos, o 📞 e o 💬) ----------
    await pagina.click('.entrega-motorista[data-id="1"] .abrir-servico-motorista');
    await pagina.waitForSelector('.cartao-servico.aberto[data-id="1"]');
    const aberto = await medir('.cartao-servico.aberto');
    confere("o serviço aberto: todos os botões e links com 48 px ou mais", aberto.quantosAlvos > 10 && aberto.alvosPequenos.length === 0,
        { quantos: aberto.quantosAlvos, pequenos: aberto.alvosPequenos });
    confere("o serviço aberto: nenhuma letra com menos de 14 px", aberto.pequenas.length === 0, aberto.pequenas);
    await pagina.screenshot({ path: captura("motorista-celular-aberto.png") });
    await pagina.click(".cartao-servico.aberto .btn-voltar-servico");
    await pagina.waitForSelector(".cartao-servico.aberto", { state: "detached" });
    confere("o Sair cinza, sem chamar o dedo", emPe.sair === "rgb(51, 65, 85)", emPe.sair);
    await pagina.screenshot({ path: captura("motorista-celular-em-pe.png") });

    // ---------- deitado ----------
    await pagina.setViewportSize({ width: 844, height: 390 });
    await pagina.evaluate(() => window.dispatchEvent(new Event("orientationchange")));
    await pagina.waitForTimeout(300);
    const deitado = await pagina.evaluate(() => {
        const barra = document.querySelector(".topbar").getBoundingClientRect();
        return {
            barra: { largura: Math.round(barra.width), altura: Math.round(barra.height), topo: Math.round(barra.top) },
            espacoDaBarra: getComputedStyle(document.body).paddingLeft,
            menu: !!document.querySelector(".btn-menu-celular")?.offsetParent,
            titulo: Math.round(document.querySelector(".card-motorista h2").getBoundingClientRect().width),
            atualizar: Math.round(document.getElementById("btnAtualizarMotorista").getBoundingClientRect().width)
        };
    });
    confere("deitado: o menu em cima, de lado a lado, com o ☰ (a barra lateral comia 200 px)",
        deitado.barra.largura === 844 && deitado.barra.topo === 0 && deitado.barra.altura < 100 && deitado.espacoDaBarra === "0px" && deitado.menu, deitado);
    confere("deitado: o topo de celular (o título escondido e o ↻ só com o ícone)", deitado.titulo <= 1 && deitado.atualizar === 48, deitado);
    await pagina.screenshot({ path: captura("motorista-celular-deitado.png") });

}, { esperar: ".entrega-motorista", largura: 390, altura: 844, celular: true, antesDeAbrir: ({ pagina }) => pagina.addInitScript(semPermissaoAinda) });
