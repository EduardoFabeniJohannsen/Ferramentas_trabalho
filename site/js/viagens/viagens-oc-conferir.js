// ======================================
// VIAGENS DA TRANSPORTADORA - CONFERIR A ORDEM DE COMPRA
// ======================================
// O painel da conferência, na aba 📄 Ordens de compra. Anexou o PDF: o site lê (viagens-oc-leitura.js),
// pergunta ao banco quais fretes são os de cada bloco e mostra um a um: ✅ certo (já marcado), ⚠️ para
// conferir, 🔒 já em outra OC, 🔁 repetido na OC ou ❌ não achado. A pessoa marca e desmarca, também entre
// os outros fretes sem OC, e a barra de baixo soma e compara com o total da OC. O número, a emissão e o
// total lidos podem ser corrigidos. Com diferença, o 💾 Salvar pergunta antes, e o 📋 Copiar diferença
// monta o texto para mandar à W Rental. A OC já salva abre no mesmo painel (✏️ Conferir), com os fretes
// dela marcados. Nada entra como HTML.


const SITUACOES_OC = {
    "certo": "✅ achado na agenda",
    "mais-de-um": "⚠️ tem mais de um frete igual nesse dia: confira qual é",
    "outro-dia": "⚠️ achado em outro dia: confira e marque se for este",
    "outra-oc": "🔒 este frete já está na OC",
    "repetido": "🔁 repetido: este mesmo frete já aparece nesta OC",
    "nao-achou": "❌ não achei este frete na agenda"
};

// por que o bloco ficou sem frete marcado (📋 Copiar diferença)
const FORA_DA_CONTA_OC = {
    "certo": "não marcado",
    "mais-de-um": "não marcado",
    "outro-dia": "não marcado: achado em outro dia",
    "repetido": "repetido",
    "nao-achou": "não achado"
};

// { oc (numero, emissao, total, nf e, na já salva, id e caminho), arquivo, itens (atribuirFretesOc),
// outros: [fretes], marcados: Set de ids }; null = painel fechado
let conferenciaOc = null;

let salvandoOc = false;


// tem conferência aberta (o "Ver como" e a atualização do sistema esperam)
function temConferenciaOc(){

    return !!conferenciaOc;
}


function fecharConferenciaOc(){

    conferenciaOc = null;

    $("conferenciaOc").hidden = true;

    $("conferenciaOc").replaceChildren();
}


function cancelarConferenciaOc(){

    if(confirm("Fechar a conferência sem salvar?")) fecharConferenciaOc();
}


// ======================================
// ABRIR
// ======================================

// 📎 Anexar OC (data-mudanca do campo de arquivo)
async function anexarOc(){

    const campo = $("arquivoOc");

    const arquivo = campo.files?.[0];

    // escolher o mesmo arquivo de novo também avisa
    campo.value = "";

    if(!arquivo || !ocsViagens) return;

    if(arquivo.type !== "application/pdf") return mostrarToast("Escolha o PDF da OC", true);

    if(arquivo.size > configuracao("LIMITE_PDF_BYTES")) return mostrarToast(`PDF maior que ${textoConfiguracao("LIMITE_PDF_BYTES")}`, true);

    if(conferenciaOc && !confirm("Já tem uma conferência aberta. Trocar por esta OC sem salvar a outra?")) return;

    const dela = ocsViagens;

    $("btnAnexarOc").classList.add("desligado");

    mostrarToast("Lendo a OC...");

    try{

        const lida = await lerPdfOc(arquivo);

        const itens = atribuirFretesOc(lida.blocos, await pedirSugestoesOc(lida.blocos));

        // o admin trocou de transportadora enquanto lia
        if(ocsViagens?.transportadora.id !== dela.transportadora.id) return;

        const jaTem = ocsViagens.ocs.find(oc => oc.numero === lida.numero);

        if(jaTem) return mostrarToast(`A OC ${jaTem.numero} já foi anexada: use o ✏️ Conferir dela`, true);

        abrirConferenciaOc({
            oc: { numero: lida.numero, emissao: lida.emissao, total: lida.total, nf: "" },
            arquivo,
            itens,
            marcados: new Set(itens.filter(marcarSozinhoOc).map(item => item.frete.id))
        });

        if(!lida.blocos.length) mostrarToast("Não achei os fretes no PDF: confira o número e o total e marque os fretes", true);

    }catch(erro){

        console.error("[viagens] Falha ao ler a OC:", erro);

        mostrarToast(erro?.message === ERRO_LEITOR_PDF || erroDeRede(erro) ? "Não deu para ler a OC: confira a internet" : "Não deu para ler este PDF: confira se é a OC", true);

    }finally{

        $("btnAnexarOc").classList.remove("desligado");
    }
}


// ✏️ Conferir: a já salva, com os fretes dela marcados
function conferirOcSalva(oc){

    if(conferenciaOc && !confirm("Já tem uma conferência aberta. Trocar por esta OC sem salvar a outra?")) return;

    abrirConferenciaOc({ oc: { ...oc }, arquivo: null, itens: [], daOc: oc.fretes, marcados: new Set(oc.fretes.map(frete => frete.id)) });
}


function abrirConferenciaOc({ oc, arquivo, itens, daOc = [], marcados }){

    const sugeridos = new Set(itens.map(item => item.frete?.id));

    conferenciaOc = { oc, arquivo, itens, marcados, outros: [...daOc, ...ocsViagens.semOc.filter(frete => !sugeridos.has(frete.id))] };

    desenharConferenciaOc();

    $("conferenciaOc").scrollIntoView({ block: "start" });
}


// ======================================
// O PAINEL
// ======================================

function caixaFreteOc(frete){

    const caixa = criar("input");

    caixa.type = "checkbox";

    caixa.dataset.frete = frete.id;

    caixa.checked = conferenciaOc.marcados.has(frete.id);

    caixa.addEventListener("change", () => {

        if(caixa.checked) conferenciaOc.marcados.add(frete.id);

        else conferenciaOc.marcados.delete(frete.id);

        atualizarContaOc();
    });

    return linhaFreteOc(frete, caixa);
}


function itemLidoOc(item){

    const caixa = criar("div", `item-oc situacao-${item.situacao}`);

    const { cliente, crm, ficha, data } = item.bloco;

    const lido = [cliente, data ? dataBR(data) : "sem data", crm ? `CRM ${crm}` : "", ficha ? `ficha ${ficha}` : ""].filter(Boolean).join(" · ");

    caixa.appendChild(criar("p", "lido-oc", lido));

    caixa.appendChild(criar("p", "situacao-oc", SITUACOES_OC[item.situacao] + (item.oc ? ` ${item.oc}` : "")));

    // o de outra OC aparece, mas não dá para marcar
    if(item.frete) caixa.appendChild(item.situacao === "outra-oc" ? linhaFreteOc(item.frete) : caixaFreteOc(item.frete));

    return caixa;
}


// um campo do que foi lido, para corrigir: muda a OC e a conta
function campoOc(rotulo, tipo, valor, aoMudar){

    const caixa = criar("label", "campo-oc", rotulo);

    const campo = criar("input");

    campo.type = tipo;

    campo.value = valor;

    campo.addEventListener("input", () => { aoMudar(campo.value); atualizarContaOc(); });

    caixa.appendChild(campo);

    return caixa;
}


function desenharConferenciaOc(){

    const { oc, itens, outros } = conferenciaOc;

    const painel = $("conferenciaOc");

    const campos = criar("div", "campos-oc");

    campos.append(
        campoOc("Número da OC", "text", oc.numero, valor => { oc.numero = valor.trim(); }),
        campoOc("Emissão", "date", oc.emissao || "", valor => { oc.emissao = valor; }),
        campoOc("Total (R$)", "text", oc.total ? formatarMoedaBR(oc.total) : "", valor => { oc.total = brToNumber(valor) || null; })
    );

    const partes = [criar("h3", "", oc.id ? `Conferir a OC ${oc.numero}` : "Conferir a OC"), campos];

    if(itens.length){

        const achados = itens.filter(marcarSozinhoOc).length;

        partes.push(criar("h4", "", `Fretes lidos da OC: ${itens.length} (${achados} achado${achados === 1 ? "" : "s"} na agenda)`), ...itens.map(itemLidoOc));
    }

    // os que a OC não diz: fechados quando a leitura achou os fretes
    const resto = criar("details", "outros-oc");

    resto.open = !itens.length;

    resto.appendChild(criar("summary", "", oc.id ? `Fretes desta OC e os sem OC (${outros.length})` : `Outros fretes sem OC (${outros.length})`));

    resto.append(...outros.map(caixaFreteOc));

    const barra = criar("div", "barra-conta-oc");

    const conta = criar("p", "texto-conta-oc");

    conta.id = "contaConferenciaOc";

    const salvar = botaoOc("💾 Salvar", salvarConferenciaOc, "salvar-oc");

    const copiarTexto = botaoOc("📋 Copiar diferença", () => copiar(textoDiferencaOc(), "Diferença copiada"));

    copiarTexto.id = "btnCopiarDiferencaOc";

    barra.append(conta, salvar, copiarTexto, botaoOc("Cancelar", cancelarConferenciaOc));

    painel.replaceChildren(...partes, resto, barra);

    painel.hidden = false;

    atualizarContaOc();
}


function fretesMarcadosOc(){

    return [...conferenciaOc.itens.map(item => item.frete), ...conferenciaOc.outros].filter(frete => frete && conferenciaOc.marcados.has(frete.id));
}


function atualizarContaOc(){

    const fretes = fretesMarcadosOc();

    const conta = contaDaOc(conferenciaOc.oc.total, fretes);

    const semValor = conta.semValor ? ` · ${conta.semValor} sem valor na agenda` : "";

    $("contaConferenciaOc").textContent = `${fretes.length === 1 ? "1 frete" : `${fretes.length} fretes`}: ${reaisViagem(conta.soma)}${semValor} · ${textoContaOc(conta)}`;

    $("conferenciaOc").classList.toggle("bate", conta.bate);

    $("btnCopiarDiferencaOc").hidden = conta.bate || conta.diferenca === null;
}


// o texto para a W Rental: a conta, o que a OC tem e não foi marcado, e os fretes marcados
function textoDiferencaOc(){

    const { oc, itens, marcados } = conferenciaOc;

    const fretes = fretesMarcadosOc();

    const conta = contaDaOc(oc.total, fretes);

    const fora = itens.filter(item => !item.frete || !marcados.has(item.frete.id));

    return [
        `OC ${oc.numero}: ${reaisViagem(oc.total)}`,
        `Fretes conferidos (${fretes.length}): ${reaisViagem(conta.soma)}`,
        `Diferença: ${reaisViagem(Math.abs(conta.diferenca))} a ${conta.diferenca > 0 ? "mais" : "menos"} na OC`,
        ...(fora.length ? ["", "Na OC e sem frete marcado:", ...fora.map(({ bloco, situacao, oc: outra }) =>
            `- ${[bloco.cliente, dataBR(bloco.data), bloco.crm && `CRM ${bloco.crm}`, bloco.ficha && `ficha ${bloco.ficha}`].filter(Boolean).join(", ")} (${situacao === "outra-oc" ? `já na OC ${outra}` : FORA_DA_CONTA_OC[situacao]})`)] : []),
        "", "Fretes conferidos:",
        ...fretes.map(frete => `- ${dataBR(frete.data)}, ${frete.cliente || ""}: ${frete.valor === null ? "sem valor" : reaisViagem(frete.valor)}`)
    ].join("\n");
}


async function salvarConferenciaOc(botao){

    if(salvandoOc) return;

    const { oc, arquivo } = conferenciaOc;

    if(!oc.numero || !(oc.total > 0)) return mostrarToast("Informe o número e o total da OC", true);

    const fretes = fretesMarcadosOc();

    if(!fretes.length) return mostrarToast("Marque os fretes desta OC", true);

    const conta = contaDaOc(oc.total, fretes);

    if(!conta.bate && !confirm(`${textoContaOc(conta)}. Salvar mesmo assim? Depois dá para corrigir no ✏️ Conferir.`)) return;

    salvandoOc = true;

    botao.disabled = true;

    try{

        await gravarOc(oc, fretes.map(frete => Number(frete.id)), arquivo);

        mostrarToast(`OC ${oc.numero} salva`);

        fecharConferenciaOc();

    }catch(erro){

        console.error("[viagens] Falha ao salvar a OC:", erro);

        botao.disabled = false;

        mostrarToast(mensagemErroOc(erro), true);

        return;

    }finally{

        salvandoOc = false;
    }

    await carregarOcsViagens();
}
