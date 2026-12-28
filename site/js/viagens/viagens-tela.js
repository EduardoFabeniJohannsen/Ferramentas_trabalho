// ======================================
// VIAGENS DA TRANSPORTADORA - TELA
// ======================================
// Desenha as viagens do mês por dia: o resumo em cima (quantas viagens, o frete por conta da W
// Rental, o por conta do cliente, quantas estão sem o canhoto e quantas sem o card), os motoristas
// dela (quem já tem login para pôr as fotos) e, em cada viagem: horário, tipo, status, o ⚠️ Sem
// canhoto, o frete e quem paga, o 💳 card (com o frete da W Rental ou dividido: o número, ou "ainda
// sem card"), máquina (e a que volta), carregamento em outro dia, cliente, motorista, saída e entrega
// com o mapa, contato com Ligar e WhatsApp, observação, NFs, referência e as fotos (viagens-fotos.js).
// Cancelada fica apagada e sem fotos. Os avisos: carregando, falha, falta o SQL, login sem
// transportadora ligada e nenhuma viagem. Nada entra como HTML.


// cor do status (classe status-*)
const CLASSES_STATUS_VIAGENS = {
    "A confirmar": "status-a-confirmar",
    "Confirmado": "status-confirmado",
    "Em rota": "status-em-rota",
    "Concluído": "status-concluido",
    "Cancelado": "status-cancelado"
};


function avisoViagens(texto, classe = ""){

    return criar("p", `aviso-viagens ${classe}`.trim(), texto);
}


// link que abre fora (mapa, telefone, WhatsApp)
function linkViagem(texto, endereco, classe){

    const link = criar("a", `link-viagem ${classe}`, texto);

    link.href = endereco;

    if(/^https?:/i.test(endereco)){

        link.target = "_blank";

        link.rel = "noopener noreferrer";
    }

    return link;
}


function linhaViagem(rotulo, texto, classe = ""){

    const linha = criar("p", `linha-viagem ${classe}`.trim());

    linha.appendChild(criar("span", "rotulo-viagem", `${rotulo}: `));

    linha.appendChild(criar("span", "", texto));

    return linha;
}


// "Saída" / "Entrega": nome, endereço e o mapa (os locais como no Zap, entregas-texto.js)
function blocoLocalViagem(rotulo, local){

    const bloco = criar("div", "local-viagem");

    bloco.appendChild(criar("span", "rotulo-viagem", rotulo));

    bloco.appendChild(criar("strong", "", local.nome || "(sem nome)"));

    if(local.endereco) bloco.appendChild(criar("span", "endereco-viagem", local.endereco));

    if(local.mapa) bloco.appendChild(linkViagem("📍 Mapa", local.mapa, "link-mapa-viagem"));

    return bloco;
}


function blocoContatoViagem(contato){

    const bloco = criar("div", "contato-viagem");

    bloco.appendChild(linhaViagem(contato.rotulo, contato.texto));

    const telefones = telefonesMotorista(contato.texto);

    if(telefones.length){

        const botoes = criar("div", "botoes-contato-viagem");

        telefones.forEach(telefone => {

            const sufixo = telefones.length > 1 ? ` ${telefone.texto}` : "";

            botoes.appendChild(linkViagem(`📞 Ligar${sufixo}`, `tel:${telefone.tel}`, "link-ligar-viagem"));

            botoes.appendChild(linkViagem(`💬 WhatsApp${sufixo}`, `https://wa.me/${telefone.zap}`, "link-zap-viagem"));
        });

        bloco.appendChild(botoes);
    }

    return bloco;
}


function cartaoViagem(viagem, hoje){

    const status = String(viagem.status || "").trim();

    const fotos = fotosViagens.get(Number(viagem.id)) || [];

    const semCanhoto = semCanhotoViagem(viagem, fotos, hoje);

    const cartao = criar("article", "viagem");

    cartao.dataset.id = viagem.id;

    cartao.classList.toggle("cancelada", status === "Cancelado");

    cartao.classList.toggle("concluida", status === STATUS_CONCLUIDO);

    cartao.classList.toggle("sem-canhoto", semCanhoto);

    cartao.classList.toggle("sem-card", semCardViagem(viagem));

    // horário, tipo, status e o frete
    const topo = criar("div", "topo-viagem");

    topo.appendChild(criar("span", "horario-viagem", horarioMotorista(viagem.horario)));

    topo.appendChild(criar("span", "tipo-viagem", rotuloTipo(viagem.tipo)));

    if(status) topo.appendChild(criar("span", `status-viagem ${CLASSES_STATUS_VIAGENS[status] || ""}`.trim(), status));

    if(semCanhoto) topo.appendChild(criar("span", "selo-sem-canhoto", "⚠️ Sem canhoto"));

    topo.appendChild(criar("span", "frete-viagem", textoFreteViagem(viagem)));

    cartao.appendChild(topo);

    // o card, só com o frete da W Rental (ou dividido) e o SQL do card rodado
    if(cardNaViagem(viagem) && precisaCardViagem(viagem)){

        cartao.appendChild(
            cardDaViagem(viagem)
                ? linhaViagem("💳 Card", cardDaViagem(viagem), "linha-card-viagem")
                : linhaViagem("💳 Card", "ainda sem card", "sem-card-viagem")
        );
    }

    if(viagem.plataforma) cartao.appendChild(linhaViagem("🚜 Equipamento", viagem.plataforma, "linha-equipamento-viagem"));

    if(TIPOS_COM_RECOLHA.includes(viagem.tipo) && viagem.plataforma_recolha){

        cartao.appendChild(linhaViagem("🔁 Traz de volta", `${viagem.plataforma_recolha} (do mesmo local, para a W Rental)`));
    }

    const carregamento = textoCarregamentoMotorista(viagem);

    if(carregamento) cartao.appendChild(linhaViagem("📦 Carrega na W Rental", carregamento));

    if(viagem.cliente) cartao.appendChild(linhaViagem("🏢 Cliente", viagem.cliente));

    cartao.appendChild(
        motoristaDaViagem(viagem)
            ? linhaViagem("👷 Motorista", motoristaDaViagem(viagem))
            : linhaViagem("👷 Motorista", "ainda sem motorista", "sem-motorista-viagem")
    );

    const locais = criar("div", "locais-viagem");

    locais.appendChild(blocoLocalViagem("Saída", localMotorista(viagem, "origem")));

    locais.appendChild(blocoLocalViagem("Entrega", localMotorista(viagem, "destino")));

    cartao.appendChild(locais);

    contatosMotorista(viagem).forEach(contato => cartao.appendChild(blocoContatoViagem(contato)));

    const observacao = String(viagem.obs_entrega || "").trim();

    if(observacao) cartao.appendChild(linhaViagem("📝 Observação", observacao, "linha-observacao-viagem"));

    const nfs = [
        viagem.nf_remessa ? `remessa ${viagem.nf_remessa}` : "",
        viagem.nf_retorno ? `retorno ${viagem.nf_retorno}` : ""
    ].filter(Boolean).join(" · ");

    if(nfs) cartao.appendChild(linhaViagem("🧾 NF", nfs));

    const referencias = [viagem.referencia_recolha, viagem.referencia].map(texto => String(texto || "").trim()).filter(Boolean);

    if(referencias.length) cartao.appendChild(linhaViagem("🔖 Referência", referencias.join("\n"), "linha-referencia-viagem"));

    // 📷 máquina, 📝 canhoto e 📄 NF (viagens-fotos.js)
    if(status !== "Cancelado") cartao.appendChild(blocoFotosViagem(viagem));

    return cartao;
}


// [[dia, [viagens]]] na ordem das datas
function viagensPorDia(viagens){

    const dias = new Map();

    viagens.forEach(viagem => {

        const dia = String(viagem.data || "").slice(0, 10);

        if(!dias.has(dia)) dias.set(dia, []);

        dias.get(dia).push(viagem);
    });

    return [...dias.entries()].sort(([a], [b]) => a.localeCompare(b));
}


function secaoDiaViagens(dia, viagens, hoje){

    const secao = criar("section", "dia-viagens");

    secao.classList.toggle("dia-hoje", dia === hoje);

    const quantas = viagens.length === 1 ? "1 viagem" : `${viagens.length} viagens`;

    const titulo = criar("h3", "titulo-dia-viagens", tituloDiaMotorista(dia, hoje));

    titulo.appendChild(criar("span", "quantas-viagens", quantas));

    secao.appendChild(titulo);

    viagens.forEach(viagem => secao.appendChild(cartaoViagem(viagem, hoje)));

    return secao;
}


function itemResumoViagens(rotulo, valor, classe = ""){

    const item = criar("div", `item-resumo-viagens ${classe}`.trim());

    item.appendChild(criar("span", "rotulo-resumo-viagens", rotulo));

    item.appendChild(criar("strong", "valor-resumo-viagens", valor));

    return item;
}


function desenharResumoViagens(viagens, hoje){

    const resumo = resumoViagens(viagens, fotosViagens, hoje);

    const caixa = $("resumoViagens");

    // as canceladas vão no rótulo: o número fica numa linha só
    const canceladas = resumo.canceladas ? ` (+ ${resumo.canceladas} cancelada${resumo.canceladas > 1 ? "s" : ""})` : "";

    caixa.replaceChildren(
        itemResumoViagens(`Viagens${canceladas}`, String(resumo.viagens)),
        itemResumoViagens("Por conta da W Rental", reaisViagem(resumo.wrental), "resumo-wrental"),
        itemResumoViagens("Por conta do cliente", reaisViagem(resumo.cliente), "resumo-cliente"),
        itemResumoViagens("Total dos fretes", reaisViagem(resumo.total)),
        itemResumoViagens("⚠️ Sem canhoto", String(resumo.semCanhoto), resumo.semCanhoto ? "resumo-alerta" : "")
    );

    if(resumo.comCardNoBanco){

        caixa.appendChild(itemResumoViagens("💳 Sem card", String(resumo.semCard), resumo.semCard ? "resumo-alerta" : ""));
    }

    if(resumo.semValor){

        caixa.appendChild(criar("p", "nota-resumo-viagens", `${resumo.semValor} viagem(ns) sem o valor do frete na agenda: fale com a W Rental.`));
    }
}


// quem dirige para ela e quem já tem login para pôr as fotos
function desenharMotoristasViagens(){

    const caixa = $("motoristasViagens");

    const motoristas = dadosViagens?.motoristas || [];

    if(!motoristas.length){

        caixa.replaceChildren();

        return;
    }

    caixa.replaceChildren(
        criar("span", "rotulo-viagem", "Motoristas: "),
        ...motoristas.map(motorista =>
            criar(
                "span",
                `motorista-viagens ${motorista.login ? "com-login" : "sem-login"}`,
                `${motorista.nome} ${motorista.login ? "🔑 tem login" : "· sem login"}`
            )
        )
    );
}


// a lista de motoristas do filtro (a escolha fica, se o motorista continua na lista)
function preencherFiltroMotoristaViagens(viagens){

    const select = $("viagensMotorista");

    const atual = select.value;

    const opcao = (texto, valor) => { const item = criar("option", "", texto); item.value = valor; return item; };

    select.replaceChildren(
        opcao("Todos os motoristas", ""),
        ...motoristasDasViagens(viagens, dadosViagens?.motoristas).map(nome => opcao(nome, nome)),
        opcao("(Sem motorista)", SEM_MOTORISTA_VIAGENS)
    );

    select.value = [...select.options].some(item => item.value === atual) ? atual : "";
}


function textoQuemViagens(){

    return dadosViagens?.transportadora?.nome || "";
}


function desenharViagens(){

    const lista = $("listaViagens");

    $("viagensQuem").innerText = textoQuemViagens();

    $("viagensAtualizado").innerText =
        situacaoViagens === "carregando"
            ? "Atualizando..."
            : ultimaCargaViagens
                ? `Atualizado às ${new Date(ultimaCargaViagens).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`
                : "";

    const limpar = () => { $("resumoViagens").replaceChildren(); $("motoristasViagens").replaceChildren(); };

    if(situacaoViagens === "sem-sql"){

        limpar();

        lista.replaceChildren(avisoViagens("Falta rodar no Supabase o SQL dos terceiros (função viagens_transportadora).", "aviso-erro"));

        return;
    }

    // falhou sem nada na tela; com uma lista, ela fica (o aviso vai no toast)
    if(!dadosViagens){

        limpar();

        lista.replaceChildren(
            situacaoViagens === "erro"
                ? avisoViagens("Não deu para carregar as viagens. Confira a internet e toque em ↻ Atualizar.", "aviso-erro")
                : avisoViagens("Carregando...")
        );

        return;
    }

    if(!dadosViagens.transportadora){

        limpar();

        lista.replaceChildren(
            avisoViagens(
                adminNaPaginaViagens
                    ? "Escolha uma transportadora acima para ver as viagens dela."
                    : "Este login ainda não está ligado a uma transportadora. Peça à W Rental para escolher a sua na página Admin."
            )
        );

        return;
    }

    const hoje = dataISO(0);

    const todas = dadosViagens.viagens;

    preencherFiltroMotoristaViagens(todas);

    const filtradas =
        viagensFiltradas(todas, {
            motorista: $("viagensMotorista").value,
            mostrar: $("viagensMostrar").value,
            fotos: fotosViagens,
            hoje
        });

    // o resumo segue os filtros (o motorista escolhido e o Mostrar)
    desenharResumoViagens(filtradas, hoje);

    desenharMotoristasViagens();

    const nomeMes = nomeDoMesViagens(dadosViagens.mes || mesViagens);

    if(!filtradas.length){

        lista.replaceChildren(avisoViagens(todas.length ? `Nenhuma viagem com esses filtros em ${nomeMes}.` : `Nenhuma viagem em ${nomeMes}.`));

        return;
    }

    lista.replaceChildren(...viagensPorDia(filtradas).map(([dia, doDia]) => secaoDiaViagens(dia, doDia, hoje)));
}
