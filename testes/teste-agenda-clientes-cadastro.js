// Agenda: o 📇 cadastro dos clientes (que o admin edita no Admin) no formulário. Os locais do
// cadastro vêm antes dos do histórico, os tirados pelo admin somem, os e-mails e o pagamento do
// cadastro passam na frente dos do último agendamento (vazio no cadastro: os do histórico), o
// cliente só do cadastro aparece nas sugestões e o aviso diz o que veio de onde. Sem a tabela no
// banco, segue só com o histórico; sem internet, usa a cópia do aparelho; com outro erro do banco,
// fica o cadastro que já tinha (sem a cópia).
// Banco simulado: nada aqui toca o Supabase de produção.
const { abrirPagina, dia, captura } = require("./apoio-agenda.js");

const base = { horario: "08:00", status: "Confirmado", transportadora: "Trans A", periodo: "3 dias", frete: 500, frete_conta: "nossa", prazos_pagamento: [] };

const linhas = [
    { ...base, id: 1, data: dia(0), tipo: "Entrega", plataforma: "WAE18R001", cliente: "Construtora Alfa Ltda",
        destino_nome: "Obra Centro", destino_endereco: "Rua B, 200, Centro, Brusque/SC", contato: "João 47 9999",
        emails: "fin@alfa.com", forma_pagamento: "Boleto", prazos_pagamento: ["28", "56"] },
    { ...base, id: 2, data: dia(-3), tipo: "Coleta", plataforma: "WAE18R002", cliente: "Construtora Alfa Ltda",
        origem_nome: "Obra Norte", origem_endereco: "Rua C, 5, Itajaí/SC", contato: "Pedro" },
    { ...base, id: 3, data: dia(-5), tipo: "Entrega", plataforma: "WAE18R003", cliente: "Mercado Beta",
        destino_nome: "Loja", destino_endereco: "Av D, 9, Blumenau/SC", contato: "Ana", emails: "beta@x.com" }
];

const cadastro = [
    // dois locais (o do cadastro e o do histórico que ficou), a Obra Norte tirada
    { chave: "CONSTRUTORA ALFA", nome: "Construtora Alfa Ltda",
        locais: [{ nome: "Depósito", endereco: "Rua E, 7, Brusque/SC", link: "https://maps/e", contato: "Zé 47 1234" }],
        ocultos: ["rua c, 5, itajaí/sc"], emails: "nf@alfa.com", forma_pagamento: "Depósito", prazos_pagamento: [30, 60] },
    // um local só (a loja do histórico foi tirada), sem e-mails nem pagamento
    { chave: "MERCADO BETA", nome: "Mercado Beta",
        locais: [{ nome: "Loja Nova", endereco: "Av Nova, 1, Blumenau/SC", link: "", contato: "Ana 47 5555" }],
        ocultos: ["Av D, 9, Blumenau/SC"], emails: "", forma_pagamento: "", prazos_pagamento: [] },
    // só no cadastro (nenhum agendamento)
    { chave: "DELTA MONTAGENS", nome: "Delta Montagens",
        locais: [{ nome: "Pátio", endereco: "Rua M, 8, Navegantes/SC", link: "", contato: "Rui" }],
        ocultos: [], emails: "delta@x.com", forma_pagamento: "Boleto", prazos_pagamento: [28] }
];

abrirPagina("agenda.html", { agendamentos: linhas, clientes_cadastro: cadastro }, async ({ pagina, confere }) => {

    // formulário novo, limpo, no tipo pedido, com o histórico e o cadastro lidos
    const novo = async (tipo = "Entrega") => {
        await pagina.evaluate((tipo) => {
            encerrarModalAgenda();
            removerRascunho("novo");
            abrirModalAgenda(null);
            $("agTipo").value = tipo;
            $("agTipo").dispatchEvent(new Event("change", { bubbles: true }));
        }, tipo);
        await pagina.waitForFunction(() => historicoClientesEm > 0 && !cargaHistoricoClientes && !cargaCadastroClientes);
    };
    // escolher na lista do navegador
    const escolher = (id, valor) => pagina.evaluate(([id, valor]) => {
        $(id).value = valor;
        $(id).dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "insertReplacementText" }));
    }, [id, valor]);
    const valor = (id) => pagina.inputValue("#" + id);
    const opcoes = (id) => pagina.$$eval(`#${id} option`, l => l.map(o => [o.value, o.label]));
    const botoesLocais = () => pagina.$$eval("#chipsLocaisCliente .chip-local", l => l.map(b => b.innerText.replace(/\s*\n\s*/g, " | ")));
    const toast = () => pagina.innerText("#toast");
    const pagamento = () => pagina.evaluate(() => [$("agFormaPagamento").value, prazosFormulario]);

    // ---------- sugestões ----------
    await novo();
    let clientes = await opcoes("listaClientesAgenda");
    confere("o cliente só do cadastro aparece nas sugestões, com o local dele",
        JSON.stringify(clientes) === JSON.stringify([
            ["Construtora Alfa Ltda", "2 locais · Depósito · Brusque/SC"],
            ["Delta Montagens", "Pátio · Navegantes/SC"],
            ["Mercado Beta", "Loja Nova · Blumenau/SC"]
        ]), clientes);

    // ---------- dois locais: o do cadastro primeiro, o tirado some ----------
    await escolher("agCliente", "Construtora Alfa Ltda");
    confere("com dois locais, o endereço espera a escolha", (await valor("agDestinoEndereco")) === "");
    confere("os botões: o do cadastro primeiro, depois o do histórico; o tirado (Obra Norte) não aparece",
        JSON.stringify(await botoesLocais()) === JSON.stringify(["Depósito | Brusque/SC", "Obra Centro | Brusque/SC"]), await botoesLocais());
    confere("o título diz que o cliente tem os locais (não só que já usou)", (await pagina.innerText("#tituloLocaisCliente")).includes("Construtora Alfa Ltda tem 2 locais"), await pagina.innerText("#tituloLocaisCliente"));
    const locais = await opcoes("listaLocaisCliente");
    confere("a lista do endereço também sem o tirado", JSON.stringify(locais.map(l => l[0])) === JSON.stringify(["Rua E, 7, Brusque/SC", "Rua B, 200, Centro, Brusque/SC"]), locais);
    confere("os e-mails e o pagamento do cadastro (não os do último agendamento)",
        (await valor("agEmails")) === "nf@alfa.com" && JSON.stringify(await pagamento()) === JSON.stringify(["Depósito", ["30", "60"]]), [await valor("agEmails"), await pagamento()]);
    confere("o aviso diz que veio do cadastro", (await toast()).startsWith("Do cadastro de Construtora Alfa Ltda: e-mails, pagamento.") && (await toast()).includes("Escolha um dos 2 locais"), await toast());
    await pagina.click("#chipsLocaisCliente .chip-local >> nth=0");
    confere("o botão do local do cadastro preenche endereço, nome, link e contato dele",
        (await valor("agDestinoEndereco")) === "Rua E, 7, Brusque/SC" && (await valor("agDestinoNome")) === "Depósito" && (await valor("agLinkDestino")) === "https://maps/e" && (await valor("agContato")) === "Zé 47 1234",
        [await valor("agDestinoEndereco"), await valor("agDestinoNome"), await valor("agLinkDestino"), await valor("agContato")]);
    await pagina.locator("#modalAgenda .modal-conteudo, #modalAgenda").first().screenshot({ path: captura("agenda-clientes-cadastro.png") });

    // ---------- um local só no cadastro; e-mails vazios no cadastro = os do histórico ----------
    await novo();
    await escolher("agCliente", "Mercado Beta");
    confere("um local só (o do cadastro): já vem preenchido; a loja tirada não volta",
        (await valor("agDestinoEndereco")) === "Av Nova, 1, Blumenau/SC" && (await valor("agContato")) === "Ana 47 5555", [await valor("agDestinoEndereco"), await valor("agContato")]);
    confere("e-mails vazios no cadastro: os do último agendamento", (await valor("agEmails")) === "beta@x.com");
    confere("o aviso separa o que veio do cadastro e do último agendamento",
        (await toast()) === "Do cadastro de Mercado Beta: endereço, contato. Do último agendamento: e-mails. Confira antes de salvar.", await toast());

    // ---------- cliente só do cadastro ----------
    await novo();
    await escolher("agCliente", "Delta Montagens");
    confere("cliente só do cadastro: local, contato, e-mails e pagamento dele",
        (await valor("agDestinoEndereco")) === "Rua M, 8, Navegantes/SC" && (await valor("agContato")) === "Rui" && (await valor("agEmails")) === "delta@x.com" &&
        JSON.stringify(await pagamento()) === JSON.stringify(["Boleto", ["28"]]), [await valor("agDestinoEndereco"), await valor("agEmails"), await pagamento()]);
    confere("o aviso: tudo do cadastro", (await toast()) === "Do cadastro de Delta Montagens: endereço, contato, e-mails, pagamento. Confira antes de salvar.", await toast());

    // ---------- a cópia do aparelho ----------
    const copia = await pagina.evaluate(async () => (await lerCopiaOffline("cadastro-clientes"))?.valor.map(linha => linha.nome));
    confere("o cadastro fica guardado no aparelho (para usar sem internet)", JSON.stringify(copia) === JSON.stringify(["Construtora Alfa Ltda", "Mercado Beta", "Delta Montagens"]), copia);

    // o cadastro lido com outra resposta do banco (a consulta de 1000 em 1000: select, order e range,
    // lerTodasAsLinhas, banco.js). apagar: sem o que já tinha lido
    const recarregar = (erro, apagar = true) => pagina.evaluate(async ([erro, apagar]) => {
        if(apagar) cadastroClientesAgenda = new Map();
        const original = supabaseClient.from;
        const consulta = new Proxy({}, { get: (_, nome) => nome === "then"
            ? (ok, falha) => Promise.resolve({ data: null, error: erro }).then(ok, falha)
            : () => consulta });
        supabaseClient.from = (tabela) => tabela === TABELA_CADASTRO_CLIENTES ? consulta : original.call(supabaseClient, tabela);
        try{ await carregarCadastroClientesAgenda(); }finally{ supabaseClient.from = original; }
        return [...$("listaClientesAgenda").options].map(opcao => [opcao.value, opcao.label]);
    }, [erro, apagar]);

    // outro erro do banco (não a falta de rede): fica o cadastro que já tinha, e a cópia do aparelho não entra
    const semPermissao = { code: "42501", message: "permission denied for table clientes_cadastro" };
    clientes = await recarregar(semPermissao, false);
    confere("outro erro do banco: fica o cadastro que já tinha", clientes.some(c => c[0] === "Delta Montagens"), clientes);
    clientes = await recarregar(semPermissao);
    confere("outro erro do banco: a cópia do aparelho não entra (só sem internet)", !clientes.some(c => c[0] === "Delta Montagens"), clientes);

    // sem internet: a cópia do aparelho
    clientes = await recarregar({ message: "TypeError: Failed to fetch" });
    confere("sem internet: segue com o cadastro da cópia do aparelho", clientes.some(c => c[0] === "Delta Montagens") && clientes[0][1] === "2 locais · Depósito · Brusque/SC", clientes);

    // sem a tabela no banco (o SQL ainda não rodou): só o histórico, sem erro (e o que já tinha sai)
    clientes = await recarregar({ code: "PGRST205", message: "Could not find the table 'public.clientes_cadastro' in the schema cache" }, false);
    confere("sem a tabela: só o histórico (sem o cliente só do cadastro, com a Obra Norte de volta)",
        JSON.stringify(clientes) === JSON.stringify([
            ["Construtora Alfa Ltda", "2 locais · último: Obra Centro · Brusque/SC"],
            ["Mercado Beta", "Loja · Blumenau/SC"]
        ]), clientes);
    await novo();
    await pagina.waitForFunction(() => cadastroClientesAgenda.size === 3);
    await escolher("agCliente", "Construtora Alfa Ltda");
    confere("o formulário aberto de novo lê o cadastro outra vez", (await valor("agEmails")) === "nf@alfa.com", await valor("agEmails"));
});
