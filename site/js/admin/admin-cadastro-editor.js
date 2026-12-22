// ======================================
// ADMIN - CADASTRO DOS CLIENTES: O EDITOR
// ======================================
// O cadastro de um cliente na seção 📇 Cadastro dos clientes (admin-cadastro.js): os locais na
// ordem do formulário da agenda (os do cadastro e os do histórico; ▲ ▼ mudam a ordem, 🗑️ tira, ➕
// Adicionar local), cada um com o nome do local, o endereço, o link do Google Maps e o contato; os
// e-mails do faturamento e a forma e os prazos de pagamento (vazio = os do último agendamento, que
// aparecem de dica). 💾 Salvar grava tudo como está na tela (os locais do histórico entram no
// cadastro); o local tirado, ou com o endereço trocado, não volta pelo histórico (fica em
// "Tirados", com o ↩️ Voltar). 🗑️ Apagar o cadastro volta a usar só o histórico.

// as mesmas do formulário da agenda
const FORMAS_PAGAMENTO_CADASTRO = ["Depósito", "Boleto"];

// o que está na tela: { cliente, nome, locais: [{ nome, endereco, link, contato, original,
// doCadastro, usadoEm }], ocultos: [endereço], emails, forma, prazos (texto "28/35") }
let editandoCadastro = null;

let salvandoCadastro = false;


const limparCadastro = (texto) => String(texto || "").trim().replace(/[ \t]+/g, " ");

// várias linhas: sem espaço sobrando e sem linha vazia
const linhasCadastro = (texto) =>
    String(texto || "").split("\n").map(limparCadastro).filter(Boolean).join("\n");


function botaoCadastro(texto, titulo, acao){

    const botao = criar("button", "", texto);

    botao.type = "button";

    if(titulo) botao.title = titulo;

    botao.addEventListener("click", acao);

    return botao;
}


// um campo: o rótulo e a caixa, que grava em alvo[campo] a cada letra
function campoCadastro(rotulo, alvo, campo, opcoes = {}){

    const caixa = criar("label", opcoes.largo ? "campo-cadastro largo" : "campo-cadastro");

    caixa.appendChild(criar("span", "", rotulo));

    const entrada = criar(opcoes.linhas ? "textarea" : "input");

    if(opcoes.linhas) entrada.rows = opcoes.linhas;

    else entrada.type = "text";

    entrada.value = alvo[campo] || "";

    entrada.dataset.campo = campo;

    if(opcoes.dica) entrada.placeholder = opcoes.dica;

    entrada.addEventListener("input", () => { alvo[campo] = entrada.value; });

    caixa.appendChild(entrada);

    return caixa;
}


function abrirEditorCadastro(cliente){

    const cadastro = cliente.cadastro;

    editandoCadastro = {
        cliente,
        nome: cliente.nome,
        locais: locaisComCadastro(cliente.itens, cadastro).map(local => ({
            nome: local.nome || "",
            endereco: local.endereco || "",
            link: local.link || "",
            contato: local.contato || "",
            original: local.endereco || "",
            doCadastro: local.doCadastro,
            usadoEm: local.usadoEm
        })),
        ocultos: [...(cadastro?.ocultos || [])],
        emails: cadastro?.emails || "",
        forma: cadastro?.forma_pagamento || "",
        prazos: (cadastro?.prazos_pagamento || []).join("/")
    };

    $("listaCadastroTudo").hidden = true;

    $("editorCadastro").hidden = false;

    desenharEditorCadastro();
}


function fecharEditorCadastro(){

    editandoCadastro = null;

    $("editorCadastro").hidden = true;

    $("editorCadastro").innerHTML = "";

    $("listaCadastroTudo").hidden = false;
}


// "📇 do cadastro", "🕓 do histórico · usado em 18/12/2026" ou "➕ novo"
function seloLocalCadastro(local){

    if(local.doCadastro) return criar("span", "selo-cadastro", "📇 do cadastro");

    if(!local.original) return criar("span", "selo-novo", "➕ novo");

    return criar("span", "selo-historico", `🕓 do histórico${local.usadoEm ? ` · usado em ${dataBR(local.usadoEm)}` : ""}`);
}


function cartaoLocalCadastro(local, indice, total){

    const cartao = criar("div", "local-cadastro");

    const topo = criar("div", "local-cadastro-topo");

    const botoes = criar("span", "local-cadastro-botoes");

    [["▲", "Subir", -1], ["▼", "Descer", 1]].forEach(([texto, titulo, passo]) => {

        const botao = botaoCadastro(texto, titulo, () => moverLocalCadastro(indice, passo));

        botao.disabled = indice + passo < 0 || indice + passo >= total;

        botoes.appendChild(botao);
    });

    botoes.appendChild(botaoCadastro("🗑️", "Tirar este local", () => tirarLocalCadastro(indice)));

    topo.append(criar("strong", "", `📍 ${indice + 1}`), seloLocalCadastro(local), botoes);

    const campos = criar("div", "campos-cadastro");

    campos.append(
        campoCadastro("Nome do local", local, "nome", { dica: "Ex.: Obra Centro" }),
        campoCadastro("Endereço", local, "endereco", { dica: "Rua, número, bairro, cidade/UF" }),
        campoCadastro("Link do Google Maps", local, "link"),
        campoCadastro("Contato", local, "contato", { linhas: 2, dica: "Nome e telefone de quem recebe" })
    );

    cartao.append(topo, campos);

    return cartao;
}


function moverLocalCadastro(indice, passo){

    const locais = editandoCadastro.locais;

    [locais[indice], locais[indice + passo]] = [locais[indice + passo], locais[indice]];

    desenharEditorCadastro();
}


// o local tirado não volta pelo histórico (vai para os Tirados)
function tirarLocalCadastro(indice){

    const [local] = editandoCadastro.locais.splice(indice, 1);

    const chave = chaveEnderecoCliente(local.original);

    if(chave && !editandoCadastro.ocultos.some(endereco => chaveEnderecoCliente(endereco) === chave)){

        editandoCadastro.ocultos.push(local.original);
    }

    desenharEditorCadastro();
}


function adicionarLocalCadastro(){

    editandoCadastro.locais.push({ nome: "", endereco: "", link: "", contato: "", original: "", doCadastro: false, usadoEm: "" });

    desenharEditorCadastro();

    $("editorCadastro").querySelector(".local-cadastro:last-of-type input")?.focus();
}


// ↩️ volta a mostrar: o local volta como estava no histórico (se está em algum agendamento)
function voltarLocalCadastro(indice){

    const [endereco] = editandoCadastro.ocultos.splice(indice, 1);

    const chave = chaveEnderecoCliente(endereco);

    const doHistorico =
        locaisComCadastro(editandoCadastro.cliente.itens, null).find(local => chaveEnderecoCliente(local.endereco) === chave);

    const jaTem = editandoCadastro.locais.some(local => chaveEnderecoCliente(local.endereco) === chave);

    if(doHistorico && !jaTem){

        editandoCadastro.locais.push({
            nome: doHistorico.nome || "",
            endereco: doHistorico.endereco,
            link: doHistorico.link || "",
            contato: doHistorico.contato || "",
            original: doHistorico.endereco,
            doCadastro: false,
            usadoEm: doHistorico.usadoEm
        });
    }

    desenharEditorCadastro();
}


function blocoTiradosCadastro(){

    const bloco = criar("div", "tirados-cadastro");

    bloco.appendChild(
        criar("p", "", "Tirados: não aparecem no formulário da agenda, mesmo estando em agendamentos antigos.")
    );

    editandoCadastro.ocultos.forEach((endereco, indice) => {

        const linha = criar("div", "tirado-cadastro");

        linha.append(
            criar("span", "", endereco),
            botaoCadastro("↩️ Voltar", "Voltar a mostrar este local", () => voltarLocalCadastro(indice))
        );

        bloco.appendChild(linha);
    });

    return bloco;
}


// os e-mails e o pagamento; vazio = os do último agendamento (que aparecem de dica)
function blocoFaturamentoCadastro(){

    const itens = editandoCadastro.cliente.itens;

    const emails = emailsComCadastro(itens, null).emails.replace(/\s+/g, " ");

    const pagamento = pagamentoComCadastro(itens, null);

    const bloco = criar("div", "campos-cadastro faturamento-cadastro");

    const forma = criar("label", "campo-cadastro");

    const seletor = criar("select");

    seletor.dataset.campo = "forma";

    const opcoes = [
        ["", pagamento?.forma ? `Do último agendamento (${pagamento.forma})` : "Não informada"],
        ...[...new Set([...FORMAS_PAGAMENTO_CADASTRO, editandoCadastro.forma].filter(Boolean))].map(item => [item, item])
    ];

    opcoes.forEach(([valor, texto]) => {

        const opcao = criar("option", "", texto);

        opcao.value = valor;

        opcao.selected = valor === editandoCadastro.forma;

        seletor.appendChild(opcao);
    });

    seletor.addEventListener("change", () => { editandoCadastro.forma = seletor.value; });

    forma.append(criar("span", "", "Forma de pagamento (entrega)"), seletor);

    bloco.append(
        campoCadastro("E-mails do faturamento", editandoCadastro, "emails", {
            linhas: 3,
            largo: true,
            dica: emails ? `Vazio: os do último agendamento (${emails})` : "Um por linha"
        }),
        forma,
        campoCadastro("Prazos (dias)", editandoCadastro, "prazos", {
            dica: pagamento?.prazos.length ? `Vazio: ${pagamento.prazos.join("/")} (do último agendamento)` : "Ex.: 28/35/42"
        })
    );

    return bloco;
}


// "12 agendamentos · último em 18/12/2026 · 3 locais · cadastro salvo em 20/12/2026 10:00 por ana@x"
function resumoEditorCadastro(){

    const { cliente } = editandoCadastro;

    const cadastro = cliente.cadastro;

    const salvo = cadastro
        ? `cadastro salvo${cadastro.atualizado_em ? ` em ${dataHoraBR(cadastro.atualizado_em)}` : ""}${cadastro.atualizado_por ? ` por ${cadastro.atualizado_por}` : ""}`
        : "ainda sem cadastro";

    return `${resumoClienteCadastro(cliente)} · ${salvo}`;
}


function desenharEditorCadastro(){

    const editor = $("editorCadastro");

    editor.innerHTML = "";

    const { cliente } = editandoCadastro;

    editor.appendChild(botaoCadastro("← Voltar à lista", "", fecharEditorCadastro));

    editor.appendChild(
        cliente.novo
            ? campoCadastro("Nome do cliente", editandoCadastro, "nome", { dica: "Como vai aparecer na agenda", largo: true })
            : criar("h3", "", cliente.nome)
    );

    editor.appendChild(criar("p", "dica-admin", resumoEditorCadastro()));

    editor.appendChild(criar("h4", "", "📍 Locais"));

    editor.appendChild(
        criar("p", "dica-admin", "Na ordem em que aparecem no formulário da agenda. Os do histórico vêm dos agendamentos dele; ao salvar, entram no cadastro como estão aqui.")
    );

    const locais = criar("div", "locais-cadastro");

    editandoCadastro.locais.forEach((local, indice) => {

        locais.appendChild(cartaoLocalCadastro(local, indice, editandoCadastro.locais.length));
    });

    if(!editandoCadastro.locais.length) locais.appendChild(criar("p", "dica-admin", "Nenhum local ainda."));

    editor.append(locais, botaoCadastro("➕ Adicionar local", "", adicionarLocalCadastro));

    if(editandoCadastro.ocultos.length) editor.appendChild(blocoTiradosCadastro());

    editor.append(criar("h4", "", "✉️ Faturamento"), blocoFaturamentoCadastro());

    const acoes = criar("div", "acoes-cadastro");

    const salvar = botaoCadastro("💾 Salvar cadastro", "", salvarCadastroCliente);

    salvar.id = "btnSalvarCadastro";

    salvar.disabled = erroCadastroAdmin === "falta";

    acoes.appendChild(salvar);

    if(cliente.cadastro){

        const apagar = botaoCadastro("🗑️ Apagar o cadastro", "Volta a usar só os agendamentos anteriores", apagarCadastroCliente);

        apagar.classList.add("perigo-cadastro");

        acoes.appendChild(apagar);
    }

    acoes.appendChild(botaoCadastro("Cancelar", "", fecharEditorCadastro));

    editor.appendChild(acoes);

    if(erroCadastroAdmin === "falta") editor.appendChild(criar("p", "aviso-cadastro", textoErroCadastro()));
}
