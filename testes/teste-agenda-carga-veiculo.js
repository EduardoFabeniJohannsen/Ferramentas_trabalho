// Agenda: embaixo do Motorista, se o veículo dele (escolhido em Transportadoras) carrega as
// máquinas, pelo folder das plataformas: o peso somado contra a capacidade, a largura, o
// comprimento (as estreitas lado a lado) e a altura da prancha mais a altura retraída até 4,40 m. A
// máquina de recolha vai na volta. Sem o veículo do motorista: quem carrega, ou que nenhum veículo
// carrega. Com o patrimônio no pátio, a versão dele; só o modelo, a maior ("até"). Sempre que a
// transportadora tem veículo com medidas, o 📐 Desenho da carga do veículo escolhido na caixa (o do
// motorista; sem ele, o primeiro que carrega): visto de cima (as máquinas na prancha, as estreitas lado a lado)
// e de lado (a altura com a linha dos 4,40 m), com as medidas; o que não cabe em vermelho. Só
// avisa: salvar continua livre. Banco simulado: nada aqui toca o Supabase de produção.
const { abrirPagina, dia, captura } = require("./apoio-agenda.js");

const agendamentos = [
    { id: 1, tipo: "Entrega", status: "Confirmado", data: dia(1), horario: "08:00", plataforma: "WAD44012", cliente: "Gama", proposta: "713500",
        destino_endereco: "Rua Z, Itajaí/SC", transportadora: "Trans A", motorista: "João", frete: 300, frete_conta: "nossa", prazos_pagamento: [] }
];

const transportadoras = [{ id: 1, nome: "Trans A" }, { id: 2, nome: "Trans B" }];

const motoristas = [
    { id: 1, transportadora: "Trans A", nome: "João", veiculo_id: 1 },
    { id: 2, transportadora: "Trans A", nome: "Pedro", veiculo_id: 2 },
    { id: 3, transportadora: "Trans A", nome: "Zé", veiculo_id: null },
    { id: 4, transportadora: "Trans B", nome: "Bia", veiculo_id: 3 }
];

const veiculos = [
    // 12 t, 8,50 x 2,50 m, o piso da prancha a 1,40 m com a patola (1,20 m sem)
    { id: 1, transportadora: "Trans A", tipo: "Prancha", placa: "AAA1A11", capacidade_carga: 12000, comprimento: 8.5, largura: 2.5,
        altura_com_patola: 1.4, altura_sem_patola: 1.2 },
    { id: 2, transportadora: "Trans A", tipo: "Carreta", placa: "BBB2B22", placa2: "CCC3C33", capacidade_carga: 30000, comprimento: 14, largura: 2.6,
        altura_com_patola: 1, altura_sem_patola: 0.9 },
    // sem medidas: não entra na conta
    { id: 3, transportadora: "Trans B", tipo: "Prancha", placa: "DDD4D44" }
];

const maquinas = [
    { modelo: "WAD44", fabricante: "ZOOMLION", modeloFabrica: "Z A42J", peso: 23200, comprimento: 12.6, largura: 2.49, alturaRetraida: 3.1 },
    { modelo: "WTE8O", fabricante: "GENIE", modeloFabrica: "GS1930", peso: 1226, comprimento: 1.83, largura: 0.76, alturaRetraida: 2 },
    { modelo: "WTE8O", fabricante: "LGMG", modeloFabrica: "", peso: 1610, comprimento: 1.86, largura: 0.79, alturaRetraida: 2.1 },
    { modelo: "WAE12", fabricante: "GENIE", modeloFabrica: "Z33/18", peso: 3665, comprimento: 4.2, largura: 1.5, alturaRetraida: 2 },
    { modelo: "WAE12", fabricante: "JLG", modeloFabrica: "E300A JP", peso: 6985, comprimento: 5.3, largura: 1.22, alturaRetraida: 2.01 },
    { modelo: "WAD16", fabricante: "GENIE", modeloFabrica: "Z45/25J", peso: 6800, comprimento: 6.8, largura: 2.3, alturaRetraida: 2.4 }
];

// o pátio (função estoque_disponiveis): o WTE8O079 é o Genie GS-1930
const patio = [{ filial_id: 1, atualizado_em: "2026-12-01T09:00:00Z", disponiveis: { WTE8: [{ p: "WTE8O079", m: "GENIE", f: "GS-1930" }] }, manutencao: null }];

const tabelas = {
    agendamentos, transportadoras, motoristas, veiculos,
    folder_plataformas: [{ id: 1, dados: { maquinas } }],
    "rpc:estoque_disponiveis": patio
};

abrirPagina("agenda.html", tabelas, async ({ pagina, confere, visivel, salvar, ultimoGravado }) => {

    const esperar = () => pagina.waitForTimeout(150);

    // só as linhas do aviso (o desenho fica de fora)
    const aviso = async () => (await visivel("#avisoCargaVeiculo"))
        ? pagina.$$eval("#avisoCargaVeiculo > span", lista => lista.map(linha => linha.innerText).join("\n"))
        : "";

    // o desenho: as caixas das máquinas (texto, se passa e a posição na tela), as medidas e a legenda
    const desenho = () => pagina.evaluate(() => {
        const caixa = document.querySelector("#avisoCargaVeiculo .carga-desenho");
        if(!caixa) return null;
        const textos = (seletor) => [...caixa.querySelectorAll(seletor)].map(item => ({ texto: item.textContent.trim(), passa: item.classList.contains("carga-passa") }));
        const lugar = (item) => { const r = item.getBoundingClientRect(); return { x: Math.round(r.left), fim: Math.round(r.right), y: Math.round(r.top), largura: r.width, altura: r.height }; };
        return {
            aberto: caixa.open,
            escolha: [...caixa.querySelectorAll(".carga-escolha option")].map(opcao => [opcao.textContent, opcao.selected]),
            viagens: [...caixa.querySelectorAll(".carga-viagem > strong")].map(item => item.textContent),
            deCima: [...caixa.querySelectorAll(".carga-planta .carga-maquina")].map(item => ({ texto: item.textContent, passa: item.classList.contains("carga-passa"), ...lugar(item) })),
            prancha: [...caixa.querySelectorAll(".carga-planta .carga-prancha")].map(lugar),
            deLado: textos(".carga-lado .carga-maquina"),
            piso: textos(".carga-lado .carga-prancha").map(item => item.texto),
            altura: textos(".carga-altura"),
            limite: textos(".carga-limite").map(item => item.texto),
            cotas: textos(".carga-cota"),
            legenda: textos(".carga-legenda span")
        };
    });

    const maquinasDoFormulario = async (texto) => {
        await pagina.evaluate((valor) => { $("agPlataforma").value = valor; desenharPlataformas(); sincronizarPlataformas(); }, texto);
        await esperar();
    };

    const motorista = async (nome) => { await pagina.selectOption("#agMotorista", nome); await esperar(); };

    const carreta = "Pedro (carreta BBB2B22 + CCC3C33)";

    // ---------- o veículo do motorista não carrega ----------
    await pagina.evaluate(() => abrirModalAgenda(1));
    await pagina.waitForSelector(".modal-overlay.aberto");
    // os veículos e o folder chegam depois de abrir: espera o desenho (um tempo fixo não basta
    // numa máquina lenta, como a do GitHub)
    await pagina.waitForSelector("#avisoCargaVeiculo .carga-desenho", { timeout: 10000 });
    let texto = await aviso();
    confere("a prancha do João não carrega o WAD44: o peso, o comprimento e a altura (a largura cabe)",
        texto.includes(
            "⚠️ A prancha AAA1A11, de João, não carrega o WAD44012: pesa 23.200 kg (a prancha carrega 12.000 kg), " +
            "tem 12,60 m de comprimento (a prancha tem 8,50 m) e fica com 4,50 m de altura em cima da prancha (o limite da estrada é 4,40 m)."
        ) && !texto.includes("largura"), texto);
    confere("diz quem da transportadora carrega", texto.includes(`Carregam: ${carreta}.`), texto);

    // ---------- o desenho da carga ----------
    let d = await desenho();
    confere("o desenho aparece aberto embaixo do aviso", d?.aberto === true, d);
    confere("a caixa Veículo: os da transportadora, se carregam, começando no do motorista",
        JSON.stringify(d.escolha) === JSON.stringify([
            ["Prancha AAA1A11 (João) · ⚠️ não carrega", true],
            ["Carreta BBB2B22 + CCC3C33 (Pedro) · ✅ carrega", false]
        ]), d.escolha);
    confere("visto de cima: a máquina número 1, em vermelho (passa do comprimento)", d.deCima.length === 1 && d.deCima[0].texto === "1" && d.deCima[0].passa, d.deCima);
    const [prancha] = d.prancha;
    confere("visto de cima: a máquina começa junto com a prancha e passa do fim dela",
        Math.abs(d.deCima[0].x - prancha.x) <= 1 && d.deCima[0].fim > prancha.fim + 20, { maquina: d.deCima[0], prancha });
    confere("visto de cima: na escala (12,60 m de máquina numa prancha de 8,50 m)",
        Math.abs(d.deCima[0].largura / prancha.largura - 12.6 / 8.5) < 0.02 && Math.abs(d.deCima[0].altura / prancha.altura - 2.49 / 2.5) < 0.03, { maquina: d.deCima[0], prancha });
    confere("as medidas: a da prancha e a das máquinas (em vermelho)",
        JSON.stringify(d.cotas) === JSON.stringify([{ texto: "Prancha: 8,50 × 2,50 m", passa: false }, { texto: "Máquinas: 12,60 × 2,49 m", passa: true }]), d.cotas);
    confere("visto de lado: o piso, a máquina em vermelho, a altura total e o limite",
        d.piso[0] === "piso a 1,40 m" && d.deLado.length === 1 && d.deLado[0].passa &&
        d.altura[0]?.texto === "4,50 m" && d.altura[0].passa && d.limite[0] === "limite da estrada: 4,40 m", d);
    confere("a legenda: o número, as medidas e o peso (em vermelho)",
        JSON.stringify(d.legenda) === JSON.stringify([
            { texto: "1 · WAD44012 · 12,60 × 2,49 m · 3,10 m de altura · 23.200 kg", passa: false },
            { texto: "Peso: 23.200 de 12.000 kg", passa: true }
        ]), d.legenda);
    await pagina.locator("#avisoCargaVeiculo").scrollIntoViewIfNeeded();
    await pagina.screenshot({ path: captura("agenda-carga-veiculo.png") });
    await pagina.locator("#avisoCargaVeiculo").screenshot({ path: captura("agenda-carga-desenho.png") });

    // ---------- só avisa: salva igual ----------
    await salvar();
    const gravado = await ultimoGravado();
    confere("o aviso não impede salvar", gravado?.modo === "update" && gravado.dados.motorista === "João" && gravado.dados.plataforma === "WAD44012", gravado?.dados);

    await pagina.evaluate(() => abrirModalAgenda(1));
    await esperar();

    // ---------- outro motorista ----------
    await motorista("Pedro");
    texto = await aviso();
    confere("a carreta do Pedro carrega: o peso e a capacidade", texto === "✅ A carreta BBB2B22 + CCC3C33, de Pedro, carrega (23.200 de 30.000 kg).", texto);
    d = await desenho();
    confere("na carreta cabe: nada em vermelho", d.deCima.length === 1 && !d.deCima[0].passa && !d.deLado[0].passa && !d.altura[0].passa &&
        d.altura[0].texto === "4,10 m" && d.cotas[0].texto === "Carreta: 14,00 × 2,60 m" && !d.cotas[1].passa && !d.legenda[1].passa, d);

    // fechar o desenho: continua fechado quando o aviso muda
    await pagina.click("#avisoCargaVeiculo .carga-desenho summary");
    await motorista("João");
    await motorista("Pedro");
    confere("fechou o desenho: fica fechado", (await desenho())?.aberto === false);
    await pagina.click("#avisoCargaVeiculo .carga-desenho summary");
    confere("abre de novo", (await desenho())?.aberto === true);
    // o clique vale na hora: o navegador avisa que fechou (toggle) depois, e o aviso pode ter sido
    // redesenhado nesse meio tempo
    await pagina.evaluate(() => { document.querySelector("#avisoCargaVeiculo .carga-desenho summary").click(); atualizarCargaVeiculo(); });
    await esperar();
    confere("fechou e o aviso redesenhou logo em seguida: continua fechado", (await desenho())?.aberto === false);
    await pagina.click("#avisoCargaVeiculo .carga-desenho summary");
    confere("e abre de novo", (await desenho())?.aberto === true);

    await motorista("Zé");
    texto = await aviso();
    confere("motorista sem veículo: quem carrega", texto === `🚚 Carregam: ${carreta}.`, texto);
    d = await desenho();
    confere("motorista sem veículo: o desenho do primeiro que carrega (a carreta)",
        d?.escolha.find(opcao => opcao[1])?.[0] === "Carreta BBB2B22 + CCC3C33 (Pedro) · ✅ carrega" && d.cotas[0].texto === "Carreta: 14,00 × 2,60 m", d);

    // escolher outro veículo na caixa: redesenha, sem marcar o formulário como alterado
    await pagina.evaluate(() => { formularioAlterado = false; });
    await pagina.selectOption("#avisoCargaVeiculo .carga-escolha select", { index: 0 });
    await esperar();
    d = await desenho();
    confere("escolheu a prancha: o desenho dela, com a máquina em vermelho",
        d.escolha[0][1] && d.cotas[0].texto === "Prancha: 8,50 × 2,50 m" && d.deCima[0].passa, d);
    confere("escolher o veículo não conta como alteração do agendamento", (await pagina.evaluate(() => formularioAlterado)) === false);
    await pagina.locator("#avisoCargaVeiculo").screenshot({ path: captura("agenda-carga-desenho-escolha.png") });
    await motorista("Pedro");
    confere("trocou o motorista: volta para o veículo dele", (await desenho())?.escolha.find(opcao => opcao[1])?.[0].startsWith("Carreta"));
    await motorista("Zé");

    await motorista("");
    texto = await aviso();
    confere("sem motorista: quem carrega", texto === `🚚 Carregam: ${carreta}.`, texto);

    // ---------- várias máquinas ----------
    await maquinasDoFormulario("2x WAD44");
    texto = await aviso();
    confere("duas WAD44: nenhum veículo carrega, com o peso somado",
        texto === "⚠️ Nenhum veículo cadastrado da Trans A carrega as 2 máquinas (46.400 kg juntas).", texto);

    await motorista("Pedro");
    texto = await aviso();
    confere("duas WAD44 na carreta: o peso somado e o comprimento em fila (não cabem lado a lado)",
        texto.includes("não carrega as 2 máquinas: pesam juntas 46.400 kg (a carreta carrega 30.000 kg) e precisam de 25,20 m de comprimento (a carreta tem 14,00 m).") &&
        texto.includes("Nenhum outro veículo da Trans A carrega."), texto);

    await maquinasDoFormulario("4x WTE8o079 + WAD16");
    texto = await aviso();
    confere("quatro tesouras estreitas e uma WAD16 na carreta: as tesouras lado a lado, cabe",
        texto === "✅ A carreta BBB2B22 + CCC3C33, de Pedro, carrega (11.704 de 30.000 kg).", texto);
    d = await desenho();
    const filas = [...new Set(d.deCima.map(caixa => caixa.x))];
    const tesourasJuntas = d.deCima.filter(caixa => caixa.x === filas[1]).map(caixa => caixa.texto);
    confere("o desenho: a WAD16 na frente, três tesouras lado a lado e a quarta atrás",
        d.deCima.length === 5 && filas.length === 3 && d.deCima.find(caixa => caixa.x === filas[0]).texto === "5" &&
        JSON.stringify(tesourasJuntas) === '["1","2","3"]' && new Set(d.deCima.filter(caixa => caixa.x === filas[1]).map(caixa => caixa.y)).size === 3 &&
        d.deCima.filter(caixa => caixa.x === filas[2]).map(caixa => caixa.texto).join() === "4" && d.deCima.every(caixa => !caixa.passa), d.deCima);
    confere("a legenda junta as iguais (1 a 4) e o peso cabe",
        JSON.stringify(d.legenda.map(item => item.texto)) === JSON.stringify([
            "1 a 4 · WTE8o079 · 1,83 × 0,76 m · 2,00 m de altura · 1.226 kg",
            "5 · WAD16 · 6,80 × 2,30 m · 2,40 m de altura · 6.800 kg",
            "Peso: 11.704 de 30.000 kg"
        ]), d.legenda);
    confere("as medidas: as máquinas ocupam 10,46 m (6,80 + 1,83 + 1,83) da carreta", d.cotas[1]?.texto === "Máquinas: 10,46 × 2,30 m" && !d.cotas[1].passa, d.cotas);
    await pagina.locator("#avisoCargaVeiculo").screenshot({ path: captura("agenda-carga-desenho-varias.png") });
    await pagina.evaluate(() => document.body.classList.add("tema-claro"));
    await pagina.locator("#avisoCargaVeiculo").screenshot({ path: captura("agenda-carga-desenho-claro.png") });
    await pagina.evaluate(() => document.body.classList.remove("tema-claro"));

    // ---------- a versão da máquina ----------
    await motorista("João");
    await maquinasDoFormulario("WTE8o079");
    texto = await aviso();
    confere("patrimônio no pátio: a versão dele (Genie GS-1930, 1.226 kg)", texto === "✅ A prancha AAA1A11, de João, carrega (1.226 de 12.000 kg).", texto);

    await maquinasDoFormulario("WAE12");
    texto = await aviso();
    confere("só o modelo: a versão mais pesada (até)", texto === "✅ A prancha AAA1A11, de João, carrega (até 6.985 de 12.000 kg).", texto);
    d = await desenho();
    confere("só o modelo: o desenho com as maiores medidas (até)",
        d.legenda[0]?.texto === "1 · WAE12 · até 5,30 × 1,50 m · até 2,01 m de altura · até 6.985 kg" && d.altura[0]?.texto === "até 3,41 m", d);

    await maquinasDoFormulario("WTE8o079 + WZZ10001");
    texto = await aviso();
    confere("máquina fora do folder: avisa que ficou de fora da conta",
        texto.includes("carrega (1.226 de 12.000 kg).") && texto.includes("Sem as medidas no folder: WZZ10001."), texto);

    await maquinasDoFormulario("WZZ10001");
    confere("nenhuma máquina no folder: sem aviso", (await aviso()) === "");

    // ---------- a recolha vai na volta ----------
    await pagina.selectOption("#agTipo", "Troca técnica");
    await maquinasDoFormulario("WTE8o079");
    await pagina.fill("#agPlataformaRecolha", "WAD44");
    await esperar();
    texto = await aviso();
    confere("troca técnica: a máquina que volta conta à parte",
        texto.startsWith("⚠️ Na volta, a prancha AAA1A11, de João, não carrega o WAD44: pesa 23.200 kg") &&
        !texto.includes("WTE8") && texto.includes(`Carregam: ${carreta}.`), texto);
    d = await desenho();
    confere("troca técnica: um desenho da ida e outro da volta", JSON.stringify(d.viagens) === '["Ida","Volta"]' && d.deCima.length === 2 && !d.deCima[0].passa && d.deCima[1].passa, d);

    // ---------- sem dados para a conta ----------
    await pagina.selectOption("#agTransportadora", "Trans B");
    await esperar();
    confere("transportadora sem veículo com medidas: sem aviso", (await aviso()) === "");

    await pagina.selectOption("#agTransportadora", "Trans A");
    await motorista("João");
    confere("de volta na Trans A, o aviso volta", (await aviso()).includes("Na volta, a prancha AAA1A11"));

    await pagina.evaluate(() => { maquinasFolderAgenda = []; atualizarCargaVeiculo(); });
    confere("sem o folder publicado: sem aviso", (await aviso()) === "");

    await pagina.evaluate(() => { veiculosCadastrados = []; atualizarCargaVeiculo(); });
    confere("sem os veículos (antes do SQL): sem aviso", (await aviso()) === "");
});
