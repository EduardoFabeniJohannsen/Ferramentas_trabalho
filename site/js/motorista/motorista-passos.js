// ======================================
// MINHAS ENTREGAS - OS PASSOS DO SERVIÇO
// ======================================
// O que o motorista faz em cada serviço, na ordem: uma foto por momento da máquina (📷 Carregando na W Rental, 📷 Descarregando no cliente...: fotos-momentos.js), o canhoto assinado (nos tipos com NF de remessa) e o ✅ Concluir, também antes do dia do serviço (ele pode entregar antes). O cartão curto da lista diz hora, tipo, máquina, cliente e cidade e mostra os passos marcados (✓ Carregou · Descarregar · Canhoto); o serviço da vez (o 1º do 📋 Hoje que ainda tem o que fazer) ganha o botão grande do próximo passo, que já abre a câmera, a assinatura ou o concluir. Tocar no resto do cartão abre o serviço (motorista-servico.js), com o mesmo botão na barra de baixo. No serviço de outro dia, o botão chama só para o carregar, até ele fazer outro passo (começou a entrega antes do dia): carregado na véspera, fica o "✓ Feito por hoje", e os outros passos esperam no Passo a passo. Enquanto uma foto do serviço sobe, o "Enviando..." fica no lugar do botão (tocar de novo mandaria a mesma foto duas vezes).
//
// O canhoto assinado na tela e a foto tirada sem internet (guardados no celular, motorista-pendentes.js
// e motorista-fotos-salvas.js) ficam esperando: o passo conta como feito (não pede de novo) e o
// concluir espera eles subirem. Concluído, cancelado ou com frete frustrado, não tem próximo passo.


const NOME_PASSO_CANHOTO = "Canhoto assinado";


// "Carregar" ou, feito, "Carregou"; na troca técnica e na entrega/coleta, com a máquina ("Carregar a
// nova", "Descarregou a que volta")
function rotuloCurtoMomento(momento, tipo, feito){

    const base = MOMENTOS_FOTO_MAQUINA.find(item => item.marca === momento.marca);

    const descarrega = base?.acao === "Descarregando";

    const verbo = feito ? (descarrega ? "Descarregou" : "Carregou") : (descarrega ? "Descarregar" : "Carregar");

    const maquinas = maquinasDaFoto(tipo);

    return maquinas ? `${verbo} ${maquinas[base?.volta ? "volta" : "vai"].replace("máquina ", "")}` : verbo;
}


// os passos das fotos e do canhoto, na ordem: [{ tipo: "foto" | "canhoto", momento, nome, curto,
// feito, esperando, fotos, salvas (as tiradas sem internet, motorista-fotos-salvas.js) }]
function passosDoServico(entrega){

    if(!entrega) return [];

    const id = Number(entrega.id);

    const fotos = fotosMotorista.get(id) || [];

    const salvasDaEntrega = fotosSalvasDaEntrega(id);

    const passos = momentosDoAgendamento(entrega).map(momento => {

        const doMomento = fotos.filter(foto => foto.tipo === "maquina" && marcaDaFoto(foto) === momento.marca);

        const salvas = salvasDaEntrega.filter(salva => salva.tipo === "maquina" && salva.marca === momento.marca);

        const feito = doMomento.length > 0;

        return { tipo: "foto", momento, nome: momento.rotulo, curto: rotuloCurtoMomento(momento, entrega.tipo, feito || salvas.length > 0),
            feito, esperando: salvas.length > 0, fotos: doMomento, salvas };
    });

    if(podeAssinarNaTela(entrega)){

        const canhotos = fotos.filter(foto => foto.tipo === "canhoto");

        const salvas = salvasDaEntrega.filter(salva => salva.tipo === "canhoto");

        const feito = canhotos.length > 0;

        const esperando = salvas.length > 0 || (!feito && assinaturaNaTelaDaEntrega(id) === "guardado");

        passos.push({ tipo: "canhoto", momento: null, nome: NOME_PASSO_CANHOTO, curto: "Canhoto", feito, esperando, fotos: canhotos, salvas });
    }

    return passos;
}


// a 1ª foto da máquina (📷 Carregando...)
function ehPassoCarregar(passo){

    return passo?.tipo === "foto" && passo.momento?.marca === MOMENTOS_FOTO_MAQUINA[0].marca;
}


// o que ele faz agora: o 1º passo que falta (o que espera a internet, não) ou, com todos feitos, o
// ✅ Concluir; null = nada a fazer. No de outro dia, só o carregar, até ele fazer outro passo (aí
// está entregando antes do dia, e segue tudo)
function proximoPassoServico(entrega, hoje = dataISO(0), passos = passosDoServico(entrega)){

    if(!entrega) return null;

    const status = statusMotorista(entrega);

    if(status === STATUS_CONCLUIDO || status === "Cancelado" || motivoFrustrado(entrega)) return null;

    const falta = passos.find(passo => !passo.feito && !passo.esperando);

    const comecou = passos.some(passo => !ehPassoCarregar(passo) && (passo.feito || passo.esperando));

    if(diaDaEntregaMotorista(entrega) > hoje && !comecou) return ehPassoCarregar(falta) ? falta : null;

    if(falta) return falta;

    if(passos.some(passo => passo.esperando)) return null;

    return podeFecharServico(entrega) ? { tipo: "concluir" } : null;
}


function textoProximoPasso(entrega, passo){

    if(passo.tipo === "concluir") return "✅ Concluir serviço";

    if(passo.tipo === "canhoto") return temNfMotorista(entrega.id) ? "✍️ Assinar o canhoto na tela" : BOTAO_CANHOTO_MOTORISTA;

    const rotulo = passo.momento.rotulo;

    return `📷 Foto ${rotulo.charAt(0).toLowerCase()}${rotulo.slice(1)}`;
}


// o toque no botão do próximo passo: a câmera, a assinatura ou o concluir abrem na hora (o celular
// só abre a câmera no toque)
function fazerPassoMotorista(id){

    const entrega = entregaDoMotorista(id);

    const passo = proximoPassoServico(entrega);

    if(!passo) return;

    if(passo.tipo === "concluir") concluirServicoMotorista(entrega);

    else if(passo.tipo === "canhoto" && temNfMotorista(id)) abrirAssinatura(Number(id));

    else abrirFotoMotorista("camera", Number(id), passo.tipo === "canhoto" ? "canhoto" : "maquina", passo.momento);
}


function botaoProximoPasso(entrega, passo, classe){

    const botao = criar("button", `btn-proximo-passo ${classe}`, textoProximoPasso(entrega, passo));

    botao.type = "button";

    botao.addEventListener("click", () => fazerPassoMotorista(Number(entrega.id)));

    return botao;
}


// sem próximo passo: o porquê, no lugar do botão
function situacaoSemPasso(entrega, hoje = dataISO(0)){

    if(statusMotorista(entrega) === STATUS_CONCLUIDO) return "✅ Serviço concluído";

    if(motivoFrustrado(entrega)) return "🚫 Frete frustrado registrado";

    // "📴 Foto salva, esperando conexão para enviar" (motorista-fotos-salvas.js)
    const salvas = fotosSalvasDaEntrega(entrega.id).length;

    if(salvas) return textoFotosSalvas(salvas);

    if(passosDoServico(entrega).some(passo => passo.esperando)) return "⏳ O canhoto sobe quando tiver internet";

    return diaDaEntregaMotorista(entrega) > hoje ? "✓ Feito por hoje" : "✓ Tudo feito";
}


// ✓ Carregou · Descarregar · Canhoto: o feito com ✓, o da vez aceso
function passosCurtosMotorista(passos, proximo){

    const linha = criar("span", "passos-curto");

    passos.forEach(passo => {

        const chip = criar("span", "passo-curto", `${passo.feito ? "✓ " : passo.esperando ? "⏳ " : ""}${passo.curto}`);

        chip.classList.toggle("feito", passo.feito);

        chip.classList.toggle("esperando", passo.esperando);

        chip.classList.toggle("proximo", passo === proximo);

        linha.appendChild(chip);
    });

    return linha;
}


// o cliente (ou o local) e a cidade dos locais do cartão, sem repetir: "Diagonal · Gaspar",
// "Construtora Delta · Itajaí → Blumenau"
function ondeCurtoMotorista(entrega){

    const locais = locaisDoCartaoMotorista(entrega).map(([, local]) => local);

    const quem = String(entrega.cliente || "").trim() || locais.map(local => local.nome).find(nome => nome && nome !== LOCAL_W_RENTAL_MOTORISTA) || "";

    const cidades = [...new Set(locais.map(local => cidadeDoEndereco(local.endereco)).filter(Boolean))].join(" → ");

    return [quem, cidades].filter(Boolean).join(" · ");
}


// as linhas do cartão curto: a máquina (e a que volta), onde, o carregamento e o frete frustrado
function linhasCurtasMotorista(entrega, hoje){

    const dia = diaDaEntregaMotorista(entrega);

    const linhas = [];

    if(entrega.plataforma){

        const volta = TIPOS_COM_RECOLHA.includes(entrega.tipo) && entrega.plataforma_recolha ? ` · traz ${entrega.plataforma_recolha}` : "";

        linhas.push(["maquina-curto", `🚜 ${entrega.plataforma}${volta}`]);
    }

    const onde = ondeCurtoMotorista(entrega);

    if(onde) linhas.push(["onde-curto", `🏢 ${onde}`]);

    const carregamento = textoCarregamentoMotorista(entrega);

    if(dia !== hoje && carregaHojeMotorista(entrega, hoje)){

        linhas.push(["carrega-curto", `📦 Hoje: carregar na W Rental · Entrega: ${tituloDiaMotorista(dia, hoje).split(" · ")[0]}, ${horarioMotorista(entrega.horario)}`]);

    }else if(carregamento && String(entrega.data_carregamento).slice(0, 10) >= hoje){

        linhas.push(["carrega-curto", `📦 Carrega na W Rental: ${carregamento}`]);
    }

    if(motivoFrustrado(entrega)) linhas.push(["frustrado-curto", "🚫 Frete frustrado registrado"]);

    return linhas.map(([classe, texto]) => criar("span", `linha-curta ${classe}`, texto));
}


// o cartão curto da lista: o toque abre o serviço; o da vez ganha o botão do próximo passo embaixo
function resumoServicoMotorista(entrega, hoje, daVez){

    const id = Number(entrega.id);

    const dia = diaDaEntregaMotorista(entrega);

    const carregaHoje = dia !== hoje && carregaHojeMotorista(entrega, hoje);

    const abrir = criar("button", "abrir-servico-motorista");

    abrir.type = "button";

    abrir.setAttribute("aria-haspopup", "dialog");

    abrir.addEventListener("click", () => abrirServicoMotorista(id));

    const topo = topoEntregaMotorista(entrega, carregaHoje ? entrega.horario_carregamento : entrega.horario);

    const seta = criar("span", "seta-curto", "›");

    seta.setAttribute("aria-hidden", "true");

    topo.appendChild(seta);

    abrir.appendChild(topo);

    abrir.append(...linhasCurtasMotorista(entrega, hoje));

    const passos = passosDoServico(entrega);

    const proximo = proximoPassoServico(entrega, hoje, passos);

    // os de outro dia: só depois que ele começou (o carregar na véspera)
    if(passos.length && (dia <= hoje || carregaHoje || passos.some(passo => passo.feito))) abrir.appendChild(passosCurtosMotorista(passos, proximo));

    const resumo = criar("div", "resumo-servico");

    resumo.appendChild(abrir);

    const envio = enviosFotosMotorista.get(id);

    if(envio) resumo.appendChild(linhaEnvioMotorista(envio));

    else if(daVez && proximo) resumo.appendChild(botaoProximoPasso(entrega, proximo, "proximo-passo-lista"));

    return resumo;
}


// o serviço da vez: o 1º do 📋 Hoje (na ordem do horário) que ainda tem o que fazer
function idDaVezMotorista(hoje){

    if(vistaMotorista !== "hoje" || !dadosMotorista?.entregas) return null;

    const daVez = ordenarMotorista(entregasDeHojeMotorista(dadosMotorista.entregas, hoje), hoje).find(entrega => proximoPassoServico(entrega, hoje));

    return daVez ? Number(daVez.id) : null;
}


// o cartão curto e a barra do serviço aberto de cada serviço da lista, de novo (a lista é outra, uma
// foto subiu ou foi apagada)
function atualizarResumosMotorista(){

    const hoje = dataISO(0);

    const daVez = idDaVezMotorista(hoje);

    document.querySelectorAll("#listaMotorista .cartao-servico").forEach(cartao => {

        const entrega = entregaDoMotorista(cartao.dataset.id);

        if(!entrega) return;

        cartao.classList.toggle("da-vez", Number(entrega.id) === daVez);

        cartao.querySelector(".resumo-servico")?.replaceWith(resumoServicoMotorista(entrega, hoje, Number(entrega.id) === daVez));

        preencherRodapeServico(cartao, entrega, hoje);
    });
}
