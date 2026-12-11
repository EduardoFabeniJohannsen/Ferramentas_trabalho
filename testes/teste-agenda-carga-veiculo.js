// Agenda: embaixo do Motorista, se o veículo dele (escolhido em Transportadoras) carrega as
// máquinas, pelo folder das plataformas: o peso somado contra a capacidade, a largura, o
// comprimento (as estreitas lado a lado) e a altura da prancha mais a altura retraída até 4,40 m. A
// máquina de recolha vai na volta. Sem o veículo do motorista: quem carrega, ou que nenhum veículo
// carrega. Com o patrimônio no pátio, a versão dele; só o modelo, a maior ("até"). Só avisa:
// salvar continua livre. Banco simulado: nada aqui toca o Supabase de produção.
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

    const aviso = async () => (await visivel("#avisoCargaVeiculo")) ? pagina.innerText("#avisoCargaVeiculo") : "";

    const maquinasDoFormulario = async (texto) => {
        await pagina.evaluate((valor) => { $("agPlataforma").value = valor; desenharPlataformas(); sincronizarPlataformas(); }, texto);
        await esperar();
    };

    const motorista = async (nome) => { await pagina.selectOption("#agMotorista", nome); await esperar(); };

    const carreta = "Pedro (carreta BBB2B22 + CCC3C33)";

    // ---------- o veículo do motorista não carrega ----------
    await pagina.evaluate(() => abrirModalAgenda(1));
    await pagina.waitForSelector(".modal-overlay.aberto");
    await esperar();
    let texto = await aviso();
    confere("a prancha do João não carrega o WAD44: o peso, o comprimento e a altura (a largura cabe)",
        texto.includes(
            "⚠️ A prancha AAA1A11, de João, não carrega o WAD44012: pesa 23.200 kg (a prancha carrega 12.000 kg), " +
            "tem 12,60 m de comprimento (a prancha tem 8,50 m) e fica com 4,50 m de altura em cima da prancha (o limite da estrada é 4,40 m)."
        ) && !texto.includes("largura"), texto);
    confere("diz quem da transportadora carrega", texto.includes(`Carregam: ${carreta}.`), texto);
    await pagina.locator("#avisoCargaVeiculo").scrollIntoViewIfNeeded();
    await pagina.screenshot({ path: captura("agenda-carga-veiculo.png") });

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

    await motorista("Zé");
    texto = await aviso();
    confere("motorista sem veículo: quem carrega", texto === `🚚 Carregam: ${carreta}.`, texto);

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

    // ---------- a versão da máquina ----------
    await motorista("João");
    await maquinasDoFormulario("WTE8o079");
    texto = await aviso();
    confere("patrimônio no pátio: a versão dele (Genie GS-1930, 1.226 kg)", texto === "✅ A prancha AAA1A11, de João, carrega (1.226 de 12.000 kg).", texto);

    await maquinasDoFormulario("WAE12");
    texto = await aviso();
    confere("só o modelo: a versão mais pesada (até)", texto === "✅ A prancha AAA1A11, de João, carrega (até 6.985 de 12.000 kg).", texto);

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
