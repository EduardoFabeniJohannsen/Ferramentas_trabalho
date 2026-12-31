// ======================================
// MINHAS ENTREGAS - FOTOS
// ======================================
// O Passo a passo do serviço aberto (menos o cancelado), um passo por linha, com o número (✓ quando feito), quantas fotos e a hora da última, e os botões ditos pelo que o motorista faz: um passo por momento da máquina (📷 Carregando na W Rental, 📷 Descarregando no cliente...: fotos-momentos.js), com o 📷 que abre a câmera direto e o 🖼️ da galeria do lado (motorista-fotos-envio.js), e, só nos tipos com NF de remessa (a coleta não tem canhoto), o do canhoto assinado: a 📄 NF de remessa que o escritório pôs (abre no leitor de PDF), o 📝 Foto do canhoto (o de papel, assinado; no sistema é o 📝 Canhoto assinado) e, só com a NF já anexada (o cliente confere a nota antes de assinar), o ✍️ Assinar na tela (motorista-assinatura.js). Assinado na tela, os dois somem: o canhoto já está no sistema (para assinar de novo, apaga-se o canhoto no 🗑️). Os passos são os mesmos antes do dia do serviço (a que ele carrega hoje para entregar outro dia também): ele pode entregar antes, e nenhum botão some. O passo com foto ganha o ✓ e o 📷 Tirar foto dele vira 📷 Mais uma foto. Cada foto sai com o carimbo do momento, do dia, da hora e do local (motorista-carimbo.js) e sobe na fila do motorista-fotos-envio.js, sem segurar os botões; as enviadas aparecem em miniatura no passo delas, com o 🗑️ nas que ele mesmo mandou (as de fora dos passos, no fim), e a tirada sem internet, com o "📴 Foto salva, esperando conexão para enviar" (motorista-fotos-salvas.js). Lê as fotos das entregas da lista a cada carga, sem a lista esperar (entram no cartão quando chegam; sem internet, as da cópia do aparelho, com as NF: motorista-copia.js), tenta de novo as assinaturas guardadas e as fotos salvas sem internet (motorista-pendentes.js e motorista-fotos-salvas.js) e avisa a agenda quando manda ou apaga uma (o 📷 da linha conta de novo). As fotos em si: fotos-entregas.js.


// o texto do botão do canhoto: o que o motorista faz, com as palavras dele (a agenda e as Viagens
// usam o nome do TIPOS_FOTO, fotos-entregas.js); os da máquina dizem o momento (fotos-momentos.js)
const BOTAO_CANHOTO_MOTORISTA = "📝 Foto do canhoto";

// id do agendamento -> [fotos] das entregas da lista
let fotosMotorista = new Map();

let semSqlFotosMotorista = false;

// id do agendamento -> "Enviando 1 de 2..." (enquanto sobe)
const enviosFotosMotorista = new Map();

// só a leitura mais nova vale (duas cargas seguidas: a primeira pode chegar depois)
let leituraFotosMotorista = 0;


// chamada a cada carga das entregas, sem esperar (motorista-dados.js); falhar não atrapalha a lista
async function atualizarFotosMotorista(entregas){

    const esta = ++leituraFotosMotorista;

    try{

        // sem internet, não pergunta quem está no login (o login vencido levaria até 30 s para
        // responder): sem isso, só some o 🗑️ das fotos dele, que volta com a internet
        if(navigator.onLine !== false) await prepararQuemFotos();

        // sem internet, as da cópia do aparelho (motorista-copia.js): o ✓ dos passos fica
        const { valor: lidas, copiaEm } =
            await lerComCopiaMotorista("fotos", () => lerFotosEntregas({ ids: entregas.map(entrega => entrega.id) }));

        // as NF de remessa no aparelho, para abrir sem internet (motorista-copia.js). Da cópia, as
        // fotos só entram depois de as NF voltarem para a memória das fotos (é só ler do aparelho: a
        // NF na tela não tenta baixar sem internet); com internet, a lista não espera baixar as novas
        const nfs = prepararNfsMotorista(entregas, lidas, !copiaEm);

        if(copiaEm) await nfs;

        if(esta !== leituraFotosMotorista) return;

        fotosMotorista = fotosPorAgendamento(lidas);

        semSqlFotosMotorista = false;

        // leu do banco: tem internet (as guardadas e as salvas sobem sem a lista esperar)
        if(!copiaEm){

            enviarAssinaturasPendentes();

            enviarFotosSalvasMotorista();
        }

    }catch(erro){

        if(esta !== leituraFotosMotorista) return;

        semSqlFotosMotorista = faltaSqlFotos(erro);

        if(!semSqlFotosMotorista) console.error("[motorista] Falha ao carregar as fotos:", erro);
    }

    redesenharTodasFotosMotorista();
}


// as fotos de todos os cartões de novo, e o que muda com elas: o que falta para concluir
// (motorista-concluir.js), os passos do cartão curto e da barra (motorista-passos.js) e o aviso das
// fotos salvas em cima da lista (motorista-fotos-salvas.js)
function redesenharTodasFotosMotorista(){

    document.querySelectorAll(".fotos-motorista").forEach(bloco => preencherFotosMotorista(bloco, Number(bloco.dataset.agendamento)));

    document.querySelectorAll(".fechar-servico").forEach(bloco => redesenharFecharServico(Number(bloco.dataset.agendamento)));

    atualizarResumosMotorista();

    desenharAvisoFotosSalvas();
}


// a entrega da lista (os dados da última carga)
function entregaDoMotorista(id){

    return (dadosMotorista?.entregas || []).find(entrega => Number(entrega.id) === Number(id)) || null;
}


// momento: o da máquina ({ marca, rotulo }), que o leitor de tela fala junto (o texto do botão é
// curto: o nome do momento está no passo). O botão abre a câmera; o 🖼️ grudado no canto dele, a
// galeria (motorista-fotos-envio.js)
function botaoEnviarFotoMotorista(id, tipo, texto, momento = null){

    const qual = momento?.marca ? momento.rotulo : texto.replace(/^\S+\s/, "");

    const camera = criar("button", `btn-foto-motorista foto-${tipo}`, texto);

    camera.type = "button";

    camera.title = `Abre a câmera (${qual})`;

    if(momento?.marca) camera.setAttribute("aria-label", `${texto} (${qual})`);

    camera.addEventListener("click", () => abrirFotoMotorista("camera", id, tipo, momento));

    const galeria = criar("button", `btn-galeria-motorista galeria-${tipo}`, "🖼️");

    galeria.type = "button";

    galeria.title = `Escolher da galeria (${qual})`;

    galeria.setAttribute("aria-label", galeria.title);

    galeria.addEventListener("click", () => abrirFotoMotorista("galeria", id, tipo, momento));

    if(momento) camera.dataset.marca = galeria.dataset.marca = momento.marca;

    const par = criar("div", "par-foto-motorista");

    par.append(camera, galeria);

    return par;
}


// "Enviando 1 de 2...", no cartão curto e na barra do serviço aberto (motorista-passos.js e
// motorista-servico.js); a contagem do GPS, em destaque (motorista-fotos-envio.js)
function linhaEnvioMotorista(texto){

    const linha = criar("p", "envio-fotos", texto);

    linha.classList.toggle("contagem-gps", texto.startsWith("⏳ Pegando a localização"));

    return linha;
}


// a NF de remessa que o escritório anexou (no 📷 da agenda): sem ela, não tem o ✍️ Assinar na tela
function temNfMotorista(id){

    return (fotosMotorista.get(Number(id)) || []).some(foto => foto.tipo === "nf");
}


// "2 fotos · 06:52" (a hora da última), e as salvas sem internet: "1 foto · 06:52 · 📴 1 salva no
// celular" ou "📴 1 foto salva no celular"; a assinatura guardada sem internet espera
function estadoPassoMotorista(passo){

    const salvas = passo.salvas?.length || 0;

    if(passo.esperando && !salvas) return "⏳ guardado no celular";

    const ultima = passo.fotos.map(foto => foto.criado_em).filter(Boolean).sort().pop();

    const hora = ultima ? new Date(ultima).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }) : "";

    const enviadas = passo.fotos.length ? [passo.fotos.length === 1 ? "1 foto" : `${passo.fotos.length} fotos`, hora] : [];

    const quantasSalvas = passo.fotos.length ? (salvas === 1 ? "1 salva" : `${salvas} salvas`) : (salvas === 1 ? "1 foto salva" : `${salvas} fotos salvas`);

    return [...enviadas, salvas ? `📴 ${quantasSalvas} no celular` : ""].filter(Boolean).join(" · ");
}


// a linha do passo, com a cabeça: o número (✓ feito, pelo CSS), o nome e quantas fotos
function linhaPassoMotorista(passo){

    const linha = criar("div", `passo-servico${passo.tipo === "canhoto" ? " passo-canhoto" : ""}`);

    linha.dataset.passo = passo.momento?.marca || passo.tipo;

    linha.classList.toggle("feito", passo.feito);

    linha.classList.toggle("esperando", passo.esperando);

    const cabeca = criar("div", "cabeca-passo");

    cabeca.append(criar("span", "numero-passo"), criar("span", "nome-passo", passo.nome));

    const estado = estadoPassoMotorista(passo);

    if(estado) cabeca.appendChild(criar("span", "estado-passo", estado));

    linha.appendChild(cabeca);

    return linha;
}


// o canhoto: a NF que o escritório pôs (o cliente confere), o 📝 e o ✍️ (já assinado na tela, não
// pede mais: o guardado no celular tem o aviso dele, blocoPendentesMotorista) e os canhotos que subiram
function passoCanhotoMotorista(id, passo, nfs, aoApagar){

    const linha = linhaPassoMotorista(passo);

    if(nfs.length) linha.appendChild(galeriaFotosEntrega(nfs, { aoApagar }));

    const assinado = assinaturaNaTelaDaEntrega(id);

    if(!assinado){

        const botoes = criar("div", "botoes-fotos-motorista");

        botoes.appendChild(botaoEnviarFotoMotorista(id, "canhoto", BOTAO_CANHOTO_MOTORISTA));

        // o ✍️ só com a NF: o cliente confere a nota antes de assinar (sem ela, fica o 📝, a foto do
        // canhoto de papel)
        if(nfs.length){

            const assinar = criar("button", "btn-foto-motorista foto-assinar", "✍️ Assinar na tela");

            assinar.type = "button";

            assinar.title = "O cliente assina com o dedo (sem caneta no local): vira o canhoto assinado";

            assinar.addEventListener("click", () => abrirAssinatura(id));

            botoes.appendChild(assinar);
        }

        linha.appendChild(botoes);
    }

    if(assinado === "enviado") linha.appendChild(criar("p", "canhoto-na-tela", "✅ Canhoto assinado na tela. Para assinar de novo, apague o canhoto (🗑️) embaixo."));

    const pendentes = blocoPendentesMotorista(id);

    if(pendentes) linha.appendChild(pendentes);

    if(passo.fotos.length) linha.appendChild(galeriaFotosEntrega(passo.fotos, { aoApagar }));

    // a foto do canhoto de papel tirada sem internet (motorista-fotos-salvas.js)
    if(passo.salvas.length) linha.appendChild(blocoFotosSalvasMotorista(passo.salvas));

    return linha;
}


// um passo por momento da máquina e o do canhoto (motorista-passos.js), com as fotos de cada um; as
// que não são de nenhum passo (a do frete frustrado, as de antes sem momento), no fim
function preencherFotosMotorista(bloco, id){

    const entrega = entregaDoMotorista(id);

    const fotos = fotosMotorista.get(id) || [];

    const aoApagar = foto => apagarFotoMotorista(foto);

    const partes = semSqlFotosMotorista ? [criar("p", "aviso-fotos", AVISO_SEM_SQL_FOTOS)] : [];

    const mostradas = new Set();

    passosDoServico(entrega).forEach(passo => {

        passo.fotos.forEach(foto => mostradas.add(foto));

        passo.salvas.forEach(salva => mostradas.add(salva));

        if(passo.tipo === "canhoto"){

            const nfs = fotos.filter(foto => foto.tipo === "nf");

            nfs.forEach(foto => mostradas.add(foto));

            partes.push(passoCanhotoMotorista(id, passo, nfs, aoApagar));

            return;
        }

        const linha = linhaPassoMotorista(passo);

        const botoes = criar("div", "botoes-fotos-motorista");

        botoes.appendChild(botaoEnviarFotoMotorista(id, "maquina", passo.feito || passo.salvas.length ? "📷 Mais uma foto" : "📷 Tirar foto", passo.momento));

        linha.appendChild(botoes);

        if(passo.fotos.length) linha.appendChild(galeriaFotosEntrega(passo.fotos, { aoApagar, momentos: [passo.momento] }));

        if(passo.salvas.length) linha.appendChild(blocoFotosSalvasMotorista(passo.salvas));

        partes.push(linha);
    });

    const outras = fotos.filter(foto => !mostradas.has(foto));

    if(outras.length) partes.push(galeriaFotosEntrega(outras, { aoApagar, momentos: momentosDoAgendamento(entrega) }));

    // as salvas de fora dos passos (a do frete frustrado)
    const outrasSalvas = fotosSalvasDaEntrega(id).filter(salva => !mostradas.has(salva));

    if(outrasSalvas.length) partes.push(blocoFotosSalvasMotorista(outrasSalvas));

    bloco.replaceChildren(...partes);
}


// o bloco das fotos no cartão da entrega (motorista-tela.js)
function blocoFotosMotorista(entrega){

    const bloco = criar("div", "fotos-motorista");

    bloco.dataset.agendamento = entrega.id;

    preencherFotosMotorista(bloco, Number(entrega.id));

    return bloco;
}


// só o bloco da entrega: a lista e a rolagem ficam como estão
function redesenharFotosMotorista(id){

    document.querySelectorAll(".fotos-motorista").forEach(bloco => {

        if(Number(bloco.dataset.agendamento) === id) preencherFotosMotorista(bloco, id);
    });

    // o que falta para concluir e a foto do frete frustrado (motorista-concluir.js), os passos do
    // cartão curto e da barra (motorista-passos.js) e o aviso das fotos salvas (motorista-fotos-salvas.js)
    redesenharFecharServico(id);

    atualizarResumosMotorista();

    desenharAvisoFotosSalvas();
}


async function apagarFotoMotorista(foto){

    if(!confirm("Apagar esta foto?")) return;

    const id = Number(foto.agendamento_id);

    try{

        await apagarFotoEntrega(foto);

        fotosMotorista.set(id, (fotosMotorista.get(id) || []).filter(outra => outra.id !== foto.id));

        redesenharFotosMotorista(id);

        mostrarToast("Foto apagada");

        avisarAgendaMudou();

    }catch(erro){

        console.error("[motorista] Falha ao apagar a foto:", erro);

        mostrarToast(erro?.message?.startsWith("Só quem") ? erro.message : "Não deu para apagar a foto: confira a internet", true);
    }
}
