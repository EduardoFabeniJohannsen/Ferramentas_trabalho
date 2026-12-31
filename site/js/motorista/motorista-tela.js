// ======================================
// MINHAS ENTREGAS - TELA
// ======================================
// Desenha as entregas do motorista, simples para quem não tem costume com o celular. Ao abrir, o 📋 Hoje: as pendências de hoje (a concluída sai), na ordem do horário, mais as que ele carrega hoje na W Rental para entregar outro dia (o horário do topo é o do carregamento e o cartão diz o dia e a hora da entrega); a cancelada fica numa linha só, no fim, para ele saber. O 🕘 Anteriores mostra os fretes que já passaram (e os concluídos de hoje), por dia, o mais recente primeiro, para conferir e pôr o canhoto que faltou. O 📅 Próximos mostra os dias que vêm, o mais perto primeiro (para ver antes e passar para outro motorista); o 📥 Sem motorista fica no motorista-passar.js. Cada serviço é um cartão curto (hora, tipo, máquina, cliente e cidade e os passos marcados, motorista-passos.js) que abre na tela toda (motorista-servico.js) com: horário e tipo (o status só quando muda algo para ele: A confirmar, Concluído), máquina (e a que volta, na troca e na entrega/coleta), o carregamento em outro dia que ainda vai acontecer, cliente, onde buscar e para onde levar com o botão do mapa (o lado da W Rental não aparece), contato com Ligar e WhatsApp (que já abre com a mensagem para o cliente, motorista-zap.js), a observação de entrega e o Passo a passo: as fotos (motorista-fotos.js) e, nas do dia e nas de antes, o ✅ Concluir serviço (motorista-concluir.js). Os avisos: carregando, falha, falta o SQL, login sem motorista ligado e nenhuma entrega. Nada entra como HTML.


// cor do status (classe status-*)
const CLASSES_STATUS_MOTORISTA = {
    "A confirmar": "status-a-confirmar",
    "Confirmado": "status-confirmado",
    "Em rota": "status-em-rota",
    "Concluído": "status-concluido",
    "Cancelado": "status-cancelado"
};

// o status que não muda nada para o motorista não vira selo (o normal é estar confirmado)
const STATUS_SEM_SELO_MOTORISTA = ["Confirmado", "Em rota"];

// a lista: "hoje" (as pendências de hoje, sempre a que aparece ao abrir), "proximos" (os dias que
// vêm), "anteriores" ou "sem-motorista" (os da transportadora sem motorista, motorista-passar.js)
let vistaMotorista = "hoje";

const VISTAS_MOTORISTA = ["hoje", "proximos", "anteriores", "sem-motorista"];


function avisoMotorista(texto, classe = ""){

    return criar("p", `aviso-motorista ${classe}`.trim(), texto);
}


// link que abre fora (mapa, telefone, WhatsApp)
function linkMotorista(texto, endereco, classe){

    const link = criar("a", `link-motorista ${classe}`, texto);

    link.href = endereco;

    if(/^https?:/i.test(endereco)){

        link.target = "_blank";

        link.rel = "noopener noreferrer";
    }

    return link;
}


// "Buscar em" / "Levar para": nome, endereço e o botão do mapa
function blocoLocalMotorista(rotulo, local){

    const bloco = criar("div", "local-motorista");

    bloco.appendChild(criar("span", "rotulo-motorista", rotulo));

    bloco.appendChild(criar("strong", "nome-local-motorista", local.nome || "(sem nome)"));

    if(local.endereco) bloco.appendChild(criar("span", "endereco-motorista", local.endereco));

    if(local.mapa) bloco.appendChild(linkMotorista("📍 Abrir no mapa", local.mapa, "link-mapa"));

    return bloco;
}


// [rótulo, local] do cartão: a W Rental ele já conhece, então o lado dela só aparece quando o
// outro também é dela
function locaisDoCartaoMotorista(entrega){

    const lados = [["Buscar em", localMotorista(entrega, "origem")], ["Levar para", localMotorista(entrega, "destino")]];

    const doCliente = lados.filter(([, local]) => local.nome !== LOCAL_W_RENTAL_MOTORISTA);

    return doCliente.length ? doCliente : lados;
}


function linhaMotorista(rotulo, texto, classe = ""){

    const linha = criar("p", `linha-motorista ${classe}`.trim());

    linha.appendChild(criar("span", "rotulo-motorista", `${rotulo}: `));

    linha.appendChild(criar("span", "", texto));

    return linha;
}


// o 💬 WhatsApp já abre com a mensagem para o cliente (motorista-zap.js), montada de novo no
// toque (a saudação da hora)
function blocoContatoMotorista(entrega, contato){

    const bloco = criar("div", "contato-motorista");

    bloco.appendChild(linhaMotorista(contato.rotulo, contato.texto));

    const telefones = telefonesMotorista(contato.texto);

    if(telefones.length){

        const botoes = criar("div", "botoes-contato-motorista");

        telefones.forEach(telefone => {

            const sufixo = telefones.length > 1 ? ` ${telefone.texto}` : "";

            botoes.appendChild(linkMotorista(`📞 Ligar${sufixo}`, `tel:${telefone.tel}`, "link-ligar"));

            const zap = linkMotorista(`💬 WhatsApp${sufixo}`, linkZapMotorista(entrega, contato, telefone), "link-zap");

            zap.addEventListener("click", () => { zap.href = linkZapMotorista(entrega, contato, telefone); });

            botoes.appendChild(zap);
        });

        bloco.appendChild(botoes);
    }

    return bloco;
}


function diaDaEntregaMotorista(entrega){

    return String(entrega.data || "").slice(0, 10);
}


function statusMotorista(entrega){

    return String(entrega.status || "").trim();
}


// carrega hoje na W Rental para entregar outro dia (o carregamento só vale nos tipos de expedição)
function carregaHojeMotorista(entrega, hoje){

    return !!textoCarregamentoMotorista(entrega) && String(entrega.data_carregamento).slice(0, 10) === hoje;
}


// o 📋 Hoje: as de hoje e as que ele carrega hoje para entregar outro dia; a concluída sai (a
// cancelada fica, numa linha, para ele saber que não vai mais)
function entregasDeHojeMotorista(entregas, hoje){

    return entregas.filter(entrega =>
        statusMotorista(entrega) !== STATUS_CONCLUIDO &&
        (diaDaEntregaMotorista(entrega) === hoje || carregaHojeMotorista(entrega, hoje))
    );
}


// o 🕘 Anteriores: as dos dias que já passaram (até onde a função entregas_motorista devolve) e as
// concluídas de hoje
function entregasAnterioresMotorista(entregas, hoje){

    return entregas.filter(entrega => {

        const dia = diaDaEntregaMotorista(entrega);

        return dia < hoje || (dia === hoje && statusMotorista(entrega) === STATUS_CONCLUIDO);
    });
}


// a ordem do dia, a mesma dos pinos do 🗺️ Mapa: pelo horário (a que só carrega hoje, pelo do
// carregamento), sem horário no fim e a cancelada por último
function ordenarMotorista(entregas, hoje){

    const chave = (entrega) => {

        const carrega = diaDaEntregaMotorista(entrega) !== hoje && carregaHojeMotorista(entrega, hoje);

        return (statusMotorista(entrega) === "Cancelado" ? "1" : "0") + chaveHorarioMapa(carrega ? entrega.horario_carregamento : entrega.horario);
    };

    return [...entregas].sort((a, b) => chave(a).localeCompare(chave(b)) || (Number(a.id) || 0) - (Number(b.id) || 0));
}


// a cancelada numa linha só: ele fica sabendo que não vai mais, sem ocupar a tela
function cartaoCanceladoMotorista(entrega){

    const cartao = criar("article", "entrega-motorista cancelada");

    cartao.dataset.id = entrega.id;

    cartao.appendChild(criar("span", "selo-cancelado-motorista", "❌ Cancelado"));

    const partes = [horarioMotorista(entrega.horario), rotuloTipo(entrega.tipo), entrega.plataforma, entrega.cliente];

    cartao.appendChild(criar("span", "resumo-cancelado-motorista", partes.filter(Boolean).join(" · ")));

    return cartao;
}


// horário, tipo e o status que importa para ele, no cartão curto
function topoEntregaMotorista(entrega, horario){

    const status = statusMotorista(entrega);

    const topo = criar("span", "topo-entrega-motorista");

    topo.appendChild(criar("span", "horario-motorista", horarioMotorista(horario)));

    topo.appendChild(criar("span", "tipo-motorista", rotuloTipo(entrega.tipo)));

    if(status && !STATUS_SEM_SELO_MOTORISTA.includes(status)){

        topo.appendChild(criar("span", `status-motorista ${CLASSES_STATUS_MOTORISTA[status] || ""}`.trim(), status));
    }

    return topo;
}


// tudo do serviço, no serviço aberto: o que é, onde, com quem falar e o Passo a passo
function detalheServicoMotorista(entrega, hoje, carregaHoje){

    const detalhe = criar("div", "detalhe-servico");

    // o frete frustrado que ele registrou: o motivo e o ↩️ Desfazer (motorista-concluir.js)
    const frustrado = avisoFrustradoMotorista(entrega);

    if(frustrado) detalhe.appendChild(frustrado);

    if(carregaHoje){

        detalhe.appendChild(criar("p", "linha-motorista linha-carregamento", "📦 Hoje: carregar na W Rental"));

        detalhe.appendChild(linhaMotorista("📅 Entrega", `${tituloDiaMotorista(diaDaEntregaMotorista(entrega), hoje)} · ${horarioMotorista(entrega.horario)}`, "linha-dia-entrega"));
    }

    if(entrega.plataforma) detalhe.appendChild(linhaMotorista("🚜 Equipamento", entrega.plataforma, "linha-equipamento"));

    // troca e entrega/coleta: leva uma e traz a outra no mesmo local
    if(TIPOS_COM_RECOLHA.includes(entrega.tipo) && entrega.plataforma_recolha){

        detalhe.appendChild(linhaMotorista("🔁 Traz de volta", `${entrega.plataforma_recolha} (do mesmo local, para a W Rental)`));
    }

    // o carregamento em outro dia que ainda vai acontecer (o de hoje já está no topo; o que passou, ele já fez)
    const carregamento = textoCarregamentoMotorista(entrega);

    if(carregamento && !carregaHoje && String(entrega.data_carregamento).slice(0, 10) >= hoje){

        detalhe.appendChild(linhaMotorista("📦 Carrega na W Rental", carregamento, "linha-carregamento"));
    }

    if(entrega.cliente) detalhe.appendChild(linhaMotorista("🏢 Cliente", entrega.cliente));

    const locais = locaisDoCartaoMotorista(entrega);

    const blocoLocais = criar("div", `locais-motorista${locais.length === 1 ? " um-local" : ""}`);

    locais.forEach(([rotulo, local]) => blocoLocais.appendChild(blocoLocalMotorista(rotulo, local)));

    detalhe.appendChild(blocoLocais);

    contatosMotorista(entrega).forEach(contato => detalhe.appendChild(blocoContatoMotorista(entrega, contato)));

    const observacao = String(entrega.obs_entrega || "").trim();

    if(observacao) detalhe.appendChild(linhaMotorista("📝 Observação", observacao, "linha-observacao"));

    // um passo por foto da máquina e o do canhoto (motorista-fotos.js) e o ✅ Concluir, de qualquer
    // dia (motorista-concluir.js)
    detalhe.appendChild(criar("h4", "titulo-passos", "Passo a passo"));

    const passos = criar("div", "passos-servico");

    passos.appendChild(blocoFotosMotorista(entrega));

    const fechar = blocoFecharServico(entrega);

    if(fechar) passos.appendChild(fechar);

    detalhe.appendChild(passos);

    return detalhe;
}


// fechado, o cartão curto (motorista-passos.js); aberto, a tela toda: o topo, tudo do serviço e a
// barra de baixo com o próximo passo e o ⋯ (motorista-servico.js)
function cartaoEntregaMotorista(entrega, hoje){

    const cartao = criar("article", "entrega-motorista cartao-servico");

    cartao.dataset.id = entrega.id;

    // a de outro dia que ele carrega hoje: o que ele faz hoje é carregar (o horário do topo é o do
    // carregamento; a entrega vem embaixo, com o dia e a hora)
    const carregaHoje = diaDaEntregaMotorista(entrega) !== hoje && carregaHojeMotorista(entrega, hoje);

    cartao.append(
        resumoServicoMotorista(entrega, hoje, false),
        topoServicoMotorista(entrega, hoje),
        detalheServicoMotorista(entrega, hoje, carregaHoje),
        criar("div", "rodape-servico")
    );

    preencherRodapeServico(cartao, entrega, hoje);

    return cartao;
}


// desenharCartao: o cartão de cada uma (o dos sem motorista é outro, motorista-passar.js)
function secaoDiaMotorista(dia, entregas, hoje, desenharCartao = cartaoEntregaMotorista){

    const secao = criar("section", "dia-motorista");

    secao.classList.toggle("dia-hoje", dia === hoje);

    const fretes = entregas.filter(entrega => statusMotorista(entrega) !== "Cancelado").length;

    const titulo = criar("h3", "titulo-dia-motorista", tituloDiaMotorista(dia, hoje));

    titulo.appendChild(criar("span", "quantos-motorista", fretes === 1 ? "1 frete" : `${fretes} fretes`));

    secao.appendChild(titulo);

    entregas.forEach(entrega => secao.appendChild(
        statusMotorista(entrega) === "Cancelado" ? cartaoCanceladoMotorista(entrega) : desenharCartao(entrega, hoje)
    ));

    return secao;
}


function listaHojeMotorista(entregas, hoje){

    const deHoje = ordenarMotorista(entregasDeHojeMotorista(entregas, hoje), hoje);

    return [deHoje.length ? secaoDiaMotorista(hoje, deHoje, hoje) : avisoMotorista("Nenhuma entrega sua para hoje.")];
}


// uma seção por dia: o mais recente primeiro (maisRecente) ou o mais perto primeiro; vazio: o aviso
function listaPorDiaMotorista(entregas, hoje, { maisRecente = false, vazio, desenharCartao } = {}){

    const porDia = new Map();

    ordenarMotorista(entregas, hoje).forEach(entrega => {

        const dia = diaDaEntregaMotorista(entrega);

        porDia.set(dia, [...(porDia.get(dia) || []), entrega]);
    });

    const dias = [...porDia.keys()].sort();

    if(maisRecente) dias.reverse();

    if(!dias.length) return [avisoMotorista(vazio)];

    return dias.map(dia => secaoDiaMotorista(dia, porDia.get(dia), hoje, desenharCartao));
}


function listaAnterioresMotorista(entregas, hoje){

    return listaPorDiaMotorista(entregasAnterioresMotorista(entregas, hoje), hoje, {
        maisRecente: true,
        vazio: `Nenhum frete seu nos últimos ${textoConfiguracao("DIAS_ANTERIORES_MOTORISTA")}.`
    });
}


// o 📅 Próximos: os dias que vêm, o mais perto primeiro (para ver antes e passar para outro motorista)
function listaProximosMotorista(entregas, hoje){

    return listaPorDiaMotorista(entregas.filter(entrega => diaDaEntregaMotorista(entrega) > hoje), hoje, {
        vazio: "Nenhum frete seu nos próximos dias."
    });
}


// os botões 📋 Hoje, 📅 Próximos, 🕘 Anteriores e 📥 Sem motorista (a escolha vale até fechar a
// página: ao abrir, é o Hoje)
function verEntregasMotorista(vista){

    vistaMotorista = VISTAS_MOTORISTA.includes(vista) ? vista : "hoje";

    desenharMotorista();
}


function textoQuemMotorista(){

    const motorista = dadosMotorista?.motorista;

    if(!motorista) return "";

    return [motorista.nome, motorista.transportadora].filter(Boolean).join(" · ");
}


function desenharMotorista(){

    const lista = $("listaMotorista");

    $("motoristaQuem").innerText = textoQuemMotorista();

    // o 📥 Sem motorista só com algum serviço sem motorista; sem nenhum, volta ao Hoje (motorista-passar.js)
    atualizarBotaoSemMotorista();

    document.querySelectorAll(".vista-motorista").forEach(botao => botao.setAttribute("aria-pressed", String(botao.dataset.arg === vistaMotorista)));

    $("motoristaAtualizado").innerText =
        situacaoMotorista === "carregando"
            ? "Atualizando..."
            : ultimaCargaMotorista
                ? `Atualizado às ${new Date(ultimaCargaMotorista).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`
                : "";

    // o 📴 da lista guardada no celular (motorista-copia.js) e o das fotos salvas sem internet
    // (motorista-fotos-salvas.js)
    desenharAvisoSemInternet();

    desenharAvisoFotosSalvas();

    // digitando o motivo do frete frustrado, a lista nova espera ele sair do campo; o serviço aberto
    // abre de novo, na mesma rolagem (motorista-servico.js)
    if(esperarDigitacaoMotorista()) return;

    const aberto = guardarServicoAberto();

    lista.replaceChildren(...conteudoListaMotorista());

    // o serviço da vez e os passos de cada um (motorista-passos.js)
    atualizarResumosMotorista();

    voltarServicoAberto(aberto);
}


function conteudoListaMotorista(){

    if(situacaoMotorista === "sem-sql") return [avisoMotorista("Falta rodar no Supabase o SQL do login de motorista (função entregas_motorista).", "aviso-erro")];

    // falhou sem nada na tela; com uma lista, ela fica (o aviso vai no toast)
    if(!dadosMotorista){

        return [
            situacaoMotorista === "erro"
                ? avisoMotorista("Não deu para carregar as entregas. Confira a internet e toque em ↻ Atualizar.", "aviso-erro")
                : avisoMotorista("Carregando...")
        ];
    }

    if(!dadosMotorista.motorista){

        return [
            avisoMotorista(
                adminNaPaginaMotorista
                    ? "Escolha um motorista acima para ver as entregas dele."
                    : "Este login ainda não está ligado a um motorista. Peça ao administrador para escolher quem você é na página Admin."
            )
        ];
    }

    const desenhar = {
        proximos: listaProximosMotorista,
        anteriores: listaAnterioresMotorista,
        "sem-motorista": listaSemMotoristaMotorista
    }[vistaMotorista] || listaHojeMotorista;

    return desenhar(dadosMotorista.entregas, dataISO(0));
}
