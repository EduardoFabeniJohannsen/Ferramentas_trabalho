// ======================================
// AGENDA - ADMINISTRATIVO (botão 🗂️ Administrativo)
// ======================================
// Janela em que o administrativo marca o que já fez em cada entrega: 🧾 NF de remessa (pede o número, opcional, que é o mesmo do campo NF de remessa do agendamento e já vem preenchido no email de confirmação), 📝 checklist (enquanto o contrato não migrou fica ⏳, e o clique pede a ficha) e 📦 confirmação de entrega (o ✉️ ao lado abre o email); na coleta, só a 📸 confirmação de coleta (o ✉️ abre o email dela). O serviço concluído com a confirmação por marcar fica em destaque, com o ✅ Pronta para confirmar (o 🔔 do menu também avisa quando o motorista conclui: notificacoes.js). Pendentes (até o próximo dia útil) ou Todas, por dia, com a pesquisa e o resumo do que falta; ✅ Tudo feito marca o dia inteiro. Clicar numa tarefa feita desmarca (pergunta antes). Grava na coluna tarefas_adm, com quem e quando, só com internet; sem o SQL dela, avisa. Aberta, acompanha a agenda (renderizarAgenda). As contas ficam em agenda-administrativo-dados.js. Carregar depois dele.

// Pendentes (true) ou Todas
let soPendentesAdm = true;

// agendamentos gravando agora: os botões deles ficam parados
const gravandoAdm = new Set();


function abrirAdministrativo(){

    $("modalAdministrativo").classList.add("aberto");

    desenharAdministrativo();
}


function fecharAdministrativo(){

    $("modalAdministrativo").classList.remove("aberto");
}


// chamado por renderizarAgenda (agenda-render.js): aberta, a janela acompanha o
// que muda na agenda (outra pessoa marcou, a agenda recarregou)
function redesenharAdministrativoAberto(){

    if($("modalAdministrativo")?.classList.contains("aberto")) desenharAdministrativo();
}


// data-clique de Pendentes e Todas
function mostrarPendentesAdm(qual){

    soPendentesAdm = qual !== "todas";

    desenharAdministrativo();
}


function agendamentoAdm(id){

    return agendamentos.find(item => item.id === id);
}


// o banco já tem a coluna tarefas_adm (sem ela, o agendamento vem sem tarefasAdm: doBanco)
function temColunaTarefasAdm(){

    return agendamentos.some(item => item.tarefasAdm);
}


// o que impede de marcar agora ("" = nada)
function bloqueioAdm(){

    if(!temColunaTarefasAdm()) return "Falta rodar no Supabase o SQL do 🗂️ Administrativo (coluna tarefas_adm)";

    if(navigator.onLine === false) return "Sem internet: marque quando a conexão voltar";

    return "";
}


// salvo sem internet e ainda não subiu: não tem como marcar no banco
function soNoAparelhoAdm(item){

    return idSoDoAparelho(filaOffline.ids[item.id] ?? item.id);
}


function avisosAdm(){

    const avisos = [];

    if(agendamentos.length && !temColunaTarefasAdm()){

        avisos.push("Falta rodar no Supabase o SQL do 🗂️ Administrativo (coluna tarefas_adm): dá para ver as entregas, mas marcar só depois dele.");
    }

    if(navigator.onLine === false) avisos.push("Sem internet: dá para ver, mas marcar só com a conexão de volta.");

    return avisos;
}


// "Entrega, Coleta e Troca técnica"
function listaTiposAdm(tipos){

    const nomes = tipos.map(rotuloTipo);

    return nomes.length > 1 ? `${nomes.slice(0, -1).join(", ")} e ${nomes[nomes.length - 1]}` : nomes.join("");
}


// os tipos saem do cadastro (agendamento-comum.js)
function dicaAdm(){

    const coletas = TIPOS_ADM_COLETA.length ? `; ${listaTiposAdm(TIPOS_ADM_COLETA)} só com a 📸 confirmação de coleta` : "";

    const ate = soPendentesAdm ? ` Pendentes vai até ${dataBR(ultimoDiaPendentesAdm())}, o próximo dia útil.` : "";

    return `${listaTiposAdm(TIPOS_CONFIRMAM_ENTREGA)}${coletas}. Sem os cancelados, desde ${dataBR(dataISO(-DIAS_PASSADOS_AGENDA))} (o que a agenda carrega).${ate} ` +
        "Clique na tarefa quando fizer; clicar de novo desmarca.";
}


function textoVazioAdm(){

    if($("buscaAdm").value.trim()) return "Nenhuma entrega ou coleta com essa pesquisa.";

    return soPendentesAdm
        ? `Nada pendente até ${dataBR(ultimoDiaPendentesAdm())} ✅`
        : "Nenhuma entrega ou coleta nos dias carregados.";
}


function desenharAdministrativo(){

    document.querySelectorAll("#modalAdministrativo [data-clique='mostrarPendentesAdm']").forEach(botao => {

        botao.classList.toggle("ativo", (botao.dataset.arg === "todas") !== soPendentesAdm);
    });

    const lista = listaAdm(agendamentos, { soPendentes: soPendentesAdm, busca: $("buscaAdm").value });

    $("resumoAdm").textContent = resumoAdm(lista);

    $("dicaAdm").textContent = dicaAdm();

    $("avisosAdm").replaceChildren(...avisosAdm().map(texto => criar("p", "aviso-demanda", "⚠️ " + texto)));

    const area = $("listaAdm");

    if(!lista.length) return area.replaceChildren(criar("p", "agenda-vazia", textoVazioAdm()));

    area.replaceChildren(...diasAdm(lista).map(({ dia, itens }) => blocoDiaAdm(dia, itens)));
}


// ======================================
// DIAS E ENTREGAS
// ======================================

function blocoDiaAdm(dia, itens){

    const bloco = criar("section", "adm-dia");

    bloco.style.setProperty("--cor-dia", corDoDia(dia));

    const topo = criar("div", "adm-dia-topo");

    topo.append(
        criar("h4", "", tituloDoDia(dia)),
        criar("span", "adm-dia-conta", textoQuantosAdm(itens))
    );

    if(itens.some(item => tarefasParaMarcarAdm(item).length)){

        const tudo = criar("button", "btn-secundario adm-dia-tudo", "✅ Tudo feito");

        tudo.type = "button";

        tudo.title = "Marca como feitas as tarefas de todas as entregas e coletas do dia (o checklist das que ainda não migraram continua esperando)";

        tudo.disabled = itens.some(item => gravandoAdm.has(item.id));

        tudo.addEventListener("click", () => marcarDiaAdm(dia, itens.map(item => item.id)));

        topo.appendChild(tudo);
    }

    bloco.appendChild(topo);

    itens.forEach(item => bloco.appendChild(linhaAdm(item)));

    return bloco;
}


function detalhesAdm(item){

    const ficha = textoFichaLocacao(item);

    return [
        item.plataforma,
        item.proposta ? `Proposta ${item.proposta}` : "",
        ficha ? `Ficha ${ficha}` : "",
        item.horario,
        item.status
    ].filter(Boolean).join(" · ");
}


function linhaAdm(item){

    const tipo = criar("span", "tag", rotuloTipo(item.tipo));

    tipo.dataset.tipo = item.tipo;

    const titulo = criar("div", "adm-titulo");

    titulo.append(tipo, criar("strong", "", textoClientesAgendamento(item) || "(sem cliente)"));

    // concluído e a confirmação ainda não: o selo, a linha e o ✉️ em destaque
    const pronta = prontaParaConfirmarAdm(item);

    if(pronta) titulo.appendChild(criar("span", "adm-pronta", "✅ Pronta para confirmar"));

    const info = criar("div", "adm-info");

    info.append(titulo, criar("div", "adm-detalhes", detalhesAdm(item)));

    const tarefas = criar("div", "adm-tarefas");

    tarefasDoItemAdm(item).forEach(tarefa => tarefas.appendChild(botaoTarefaAdm(item, tarefa)));

    // a troca técnica tem um email só, o da troca (a entrega e a coleta: agenda-emails.js)
    const qual = coletaAdm(item) ? "coleta" : TIPOS_CONFIRMAM_TROCA.includes(item.tipo) ? "troca" : "entrega";

    const email = criar("button", `adm-email${pronta ? " pronta" : ""}`, "✉️");

    email.type = "button";

    email.title = qual === "coleta"
        ? "Abrir o email de confirmação de coleta"
        : `Abrir o email de confirmação de ${qual} (já com o nº da NF de remessa, se marcou com ele)`;

    email.setAttribute("aria-label", `Email de confirmação de ${qual}`);

    email.addEventListener("click", () => abrirConfirmacaoAgenda(agendamentoAdm(item.id) || item, qual));

    tarefas.appendChild(email);

    const linha = criar("div", `adm-item${pronta ? " pronta" : ""}`);

    linha.dataset.id = item.id;

    linha.append(info, tarefas);

    return linha;
}


function textoBotaoAdm(item, tarefa){

    const estado = estadoTarefaAdm(item, tarefa.id);

    if(estado === "aguardando") return `⏳ ${tarefa.botao}: não migrou`;

    if(estado === "pendente") return `${tarefa.icone} ${tarefa.botao}`;

    // a NF de remessa do agendamento (agenda-nf-cobranca.js)
    const numero = tarefa.id === "nf" ? nfRemessaDe(item) : "";

    return numero ? `✅ NF ${numero}` : `✅ ${tarefa.botao}`;
}


function tituloBotaoAdm(item, tarefa){

    const estado = estadoTarefaAdm(item, tarefa.id);

    if(estado === "feita"){

        return `${tarefa.rotulo}: feito ${quemFezAdm(tarefaFeitaAdm(item, tarefa.id))}. Clique para desmarcar.`;
    }

    if(estado === "aguardando"){

        return "O contrato ainda não migrou (ficha AGUARDANDO CSC): o checklist espera. Quando migrar, clique para informar a ficha.";
    }

    return {
        nf: "Clique quando enviar a NF de remessa (pede o número, opcional, que vai no email de confirmação)",
        checklist: "Clique quando enviar o checklist",
        confirmacao: "Clique quando enviar a confirmação de entrega (o ✉️ ao lado abre o email)",
        confirmacaoColeta: "Clique quando enviar a confirmação de coleta (o ✉️ ao lado abre o email)"
    }[tarefa.id];
}


function botaoTarefaAdm(item, tarefa){

    const estado = estadoTarefaAdm(item, tarefa.id);

    const botao = criar("button", `adm-tarefa adm-${estado}`, textoBotaoAdm(item, tarefa));

    botao.type = "button";

    botao.dataset.tarefa = tarefa.id;

    botao.title = tituloBotaoAdm(item, tarefa);

    botao.setAttribute("aria-pressed", String(estado === "feita"));

    botao.disabled = gravandoAdm.has(item.id);

    botao.addEventListener("click", () => clicarTarefaAdm(item.id, tarefa.id));

    return botao;
}


// ======================================
// MARCAR
// ======================================

// o e-mail do login (quem marcou); "" se não der para saber
async function emailDoLoginAdm(){

    try{

        const { data } = await comTempoLimite(supabaseClient.auth.getSession(), 3000);

        return data?.session?.user?.email || "";

    }catch(erro){

        return "";
    }
}


// grava as tarefas de um agendamento (os botões dele param antes de tudo: o
// segundo clique não grava de novo). mudar(agendamento de agora, { por }) -> as
// tarefas novas; outros: campos que vão junto (o nº da NF de remessa, na coluna
// dela: agenda-nf-cobranca.js; sem o SQL dela, fica só nas tarefas, como antes).
// true = gravou
async function gravarTarefasAdm(id, mudar, aviso, outros = {}){

    if(!agendamentoAdm(id) || gravandoAdm.has(id)) return false;

    gravandoAdm.add(id);

    desenharAdministrativo();

    try{

        const por = await emailDoLoginAdm();

        // a agenda pode ter recarregado nesse meio tempo: vale o agendamento de agora
        const item = agendamentoAdm(id);

        if(!item) throw new Error("Agendamento não encontrado (foi excluído?)");

        const idBanco = filaOffline.ids[id] ?? id;

        const tarefas = { tarefasAdm: mudar(item, por ? { por } : {}) };

        let linha;

        try{

            linha = await atualizarNoBanco(idBanco, { ...tarefas, ...outros });

        }catch(erro){

            if(!outros.nfRemessa || !String(erro?.message || "").includes("nf_remessa")) throw erro;

            linha = await atualizarNoBanco(idBanco, tarefas);
        }

        const gravado = doBanco(linha);

        const atual = agendamentoAdm(id) || item;

        atual.tarefasAdm = gravado.tarefasAdm || {};

        if("nf_remessa" in linha) atual.nfRemessa = gravado.nfRemessa;

        avisarMudancaNaAgenda();

        if(aviso) mostrarToast(aviso);

        return true;

    }catch(erro){

        console.error("[agenda] Administrativo: falha ao marcar:", detalhesErro(erro));

        mostrarToast(mensagemErroSalvar(erro), true);

        return false;

    }finally{

        gravandoAdm.delete(id);

        desenharAdministrativo();
    }
}


async function clicarTarefaAdm(id, tarefaId){

    const item = agendamentoAdm(id);

    if(!item || gravandoAdm.has(id)) return;

    const tarefa = tarefaAdm(tarefaId);

    const estado = estadoTarefaAdm(item, tarefaId);

    const nome = item.cliente || (coletaAdm(item) ? "esta coleta" : "esta entrega");

    if(estado === "aguardando") return informarFichaAdm(item);

    const bloqueio = bloqueioAdm() || (soNoAparelhoAdm(item) ? "Este agendamento ainda não subiu para a agenda (foi salvo sem internet): marque depois que ele subir" : "");

    if(bloqueio) return mostrarToast(bloqueio, true);

    if(estado === "feita"){

        const quem = quemFezAdm(tarefaFeitaAdm(item, tarefaId));

        if(!confirm(`Desmarcar ${tarefa.rotulo} de ${nome}?${quem ? `\n\nFoi marcado ${quem}.` : ""}`)) return;

        return gravarTarefasAdm(id, (atual) => tarefasMarcadasAdm(atual.tarefasAdm, tarefaId, false), `${tarefa.rotulo}: desmarcado`);
    }

    const extra = {};

    const outros = {};

    if(tarefaId === "nf"){

        // já vem com a do formulário (agenda-nf-cobranca.js)
        const numero = window.prompt(`Nº da NF de remessa de ${nome} (pode deixar em branco):`, nfRemessaDe(item));

        if(numero === null) return;

        if(numero.trim()) extra.numero = numero.trim();

        // o número vai também no campo NF de remessa do agendamento
        if(extra.numero && extra.numero !== item.nfRemessa) outros.nfRemessa = extra.numero;
    }

    await gravarTarefasAdm(id, (atual, quem) => tarefasMarcadasAdm(atual.tarefasAdm, tarefaId, true, { ...extra, ...quem }), `${tarefa.icone} ${tarefa.rotulo}: feito`, outros);
}


// ✅ Tudo feito: as tarefas que dá para marcar em cada entrega do dia
async function marcarDiaAdm(dia, ids){

    const bloqueio = bloqueioAdm();

    if(bloqueio) return mostrarToast(bloqueio, true);

    const itens = ids.map(agendamentoAdm).filter(item => item && !soNoAparelhoAdm(item) && tarefasParaMarcarAdm(item).length);

    if(!itens.length) return;

    const esperando = itens.some(item => estadoTarefaAdm(item, "checklist") === "aguardando");

    const quantas = itens.length === 1 ? `da ${coletaAdm(itens[0]) ? "coleta" : "entrega"}` : `das ${textoQuantosAdm(itens)}`;

    if(!confirm(`Marcar como feito tudo ${quantas} de ${dataBR(dia)}?${esperando ? "\n\nO checklist das que ainda não migraram continua esperando." : ""}`)) return;

    const marcarTodas = (atual, quem) =>
        tarefasParaMarcarAdm(atual).reduce((tarefas, tarefaId) => tarefasMarcadasAdm(tarefas, tarefaId, true, quem), atual.tarefasAdm);

    for(const item of itens){

        if(!await gravarTarefasAdm(item.id, marcarTodas, "")) return;
    }

    mostrarToast(`✅ Tudo feito ${quantas} de ${dataBR(dia)}`);
}


// checklist ⏳: o contrato migrou? A ficha informada libera o checklist
async function informarFichaAdm(item){

    const nome = item.cliente || "esta entrega";

    const resposta = window.prompt(`O contrato de ${nome} já migrou? Informe o nº da ficha de locação para liberar o checklist (em branco: continua aguardando o CSC).`, "");

    const ficha = fichaLocacaoNormalizada(resposta);

    if(!ficha || ficha === FICHA_AGUARDANDO_CSC) return;

    gravandoAdm.add(item.id);

    desenharAdministrativo();

    try{

        const salvo = await atualizarAgendamento(item.id, { fichaLocacao: ficha });

        Object.assign(agendamentoAdm(item.id) || item, salvo);

        mostrarToast(`Ficha ${ficha} informada: o checklist de ${nome} está liberado`);

    }catch(erro){

        console.error("[agenda] Administrativo: falha ao informar a ficha:", detalhesErro(erro));

        mostrarToast(mensagemErroSalvar(erro), true);

    }finally{

        gravandoAdm.delete(item.id);

        // a coluna Ficha da agenda muda também (e a janela, junto)
        renderizarAgenda();
    }
}
