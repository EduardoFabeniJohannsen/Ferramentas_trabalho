// ======================================
// MINHAS ENTREGAS - FOTOS
// ======================================
// No cartão de cada entrega (menos a cancelada), com os botões ditos pelo que o motorista faz: um 📷 por momento da máquina (📷 Carregando na W Rental, 📷 Descarregando no cliente...: fotos-momentos.js; na que ele só carrega hoje, só o de carregar), que abre a câmera ou a galeria do celular (sem sinal na obra, tira a foto normal e manda depois pela galeria), e, só nos tipos com NF de remessa (a coleta não tem canhoto) e a partir do dia da entrega (a que ele só carrega hoje, não), o 📝 Foto do canhoto (o de papel, assinado; no sistema é o 📝 Canhoto assinado) e o ✍️ Assinar na tela (motorista-assinatura.js). Assinado na tela, os dois somem: o canhoto já está no sistema (para assinar de novo, apaga-se o canhoto no 🗑️). O botão que já tem foto ganha o ✅. Cada foto sai com o carimbo do momento, do dia, da hora e do local (motorista-carimbo.js; o GPS é pego uma vez para as fotos da vez, com a contagem dos segundos que ele ainda pode levar). Sobem uma de cada vez, com o "Enviando...", e aparecem em miniatura embaixo, com o 🗑️ nas que ele mesmo mandou; a 📄 NF de remessa que o escritório pôs aparece junto (abre no leitor de PDF). Lê as fotos das entregas da lista a cada carga, sem a lista esperar (entram no cartão quando chegam), tenta de novo as assinaturas guardadas sem internet (motorista-pendentes.js) e avisa a agenda quando manda ou apaga uma (o 📷 da linha conta de novo). As fotos em si: fotos-entregas.js.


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

        await prepararQuemFotos();

        const fotos = fotosPorAgendamento(await lerFotosEntregas({ ids: entregas.map(entrega => entrega.id) }));

        if(esta !== leituraFotosMotorista) return;

        fotosMotorista = fotos;

        semSqlFotosMotorista = false;

        // leu: tem internet (as guardadas sobem sem a lista esperar)
        enviarAssinaturasPendentes();

    }catch(erro){

        if(esta !== leituraFotosMotorista) return;

        semSqlFotosMotorista = faltaSqlFotos(erro);

        if(!semSqlFotosMotorista) console.error("[motorista] Falha ao carregar as fotos:", erro);
    }

    document.querySelectorAll(".fotos-motorista").forEach(bloco => preencherFotosMotorista(bloco, Number(bloco.dataset.agendamento)));
}


// a entrega da lista (os dados da última carga)
function entregaDoMotorista(id){

    return (dadosMotorista?.entregas || []).find(entrega => Number(entrega.id) === Number(id)) || null;
}


// os momentos da máquina com botão: todos da viagem; na que ele só carrega hoje (a entrega é outro
// dia), só o de carregar
function momentosBotoesMotorista(entrega){

    const momentos = momentosDoAgendamento(entrega);

    return entrega && diaDaEntregaMotorista(entrega) > dataISO(0) ? momentos.filter(momento => momento.marca === "carga") : momentos;
}


// momento: o da máquina ({ marca, rotulo }); com foto já mandada, o ✅ no fim do texto
function botaoEnviarFotoMotorista(id, tipo, texto, momento = null){

    const enviando = enviosFotosMotorista.has(id);

    const temFoto = (fotosMotorista.get(id) || []).some(foto => foto.tipo === tipo && (!momento || marcaDaFoto(foto) === momento.marca));

    const botao = criar("label", `btn-foto-motorista foto-${tipo}`, texto + (temFoto ? " ✅" : ""));

    if(momento) botao.dataset.marca = momento.marca;

    botao.classList.toggle("desligado", enviando);

    const campo = document.createElement("input");

    campo.type = "file";

    campo.accept = "image/*";

    campo.multiple = true;

    campo.hidden = true;

    campo.disabled = enviando;

    campo.addEventListener("change", () => enviarFotosMotorista(id, tipo, [...campo.files], momento));

    botao.appendChild(campo);

    return botao;
}


function preencherFotosMotorista(bloco, id){

    const botoes = criar("div", "botoes-fotos-motorista");

    // o canhoto (a foto do de papel ou assinar na tela) só nos tipos com NF de remessa e a partir do
    // dia da entrega (a que ele só carrega hoje, não); já assinado na tela, não pede mais
    const entrega = entregaDoMotorista(id);

    const comCanhoto = podeAssinarNaTela(entrega) && diaDaEntregaMotorista(entrega) <= dataISO(0);

    const assinado = comCanhoto ? assinaturaNaTelaDaEntrega(id) : "";

    const pedeCanhoto = comCanhoto && !assinado;

    // a NF é o escritório que põe (no 📷 da agenda)
    momentosBotoesMotorista(entrega).forEach(momento => botoes.appendChild(botaoEnviarFotoMotorista(id, "maquina", `📷 ${momento.rotulo}`, momento)));

    if(pedeCanhoto) botoes.appendChild(botaoEnviarFotoMotorista(id, "canhoto", BOTAO_CANHOTO_MOTORISTA));

    if(pedeCanhoto){

        const assinar = criar("button", "btn-foto-motorista foto-assinar", "✍️ Assinar na tela");

        assinar.type = "button";

        assinar.title = "O cliente assina com o dedo (sem caneta no local): vira o canhoto assinado";

        assinar.addEventListener("click", () => abrirAssinatura(id));

        botoes.appendChild(assinar);
    }

    const partes = [botoes];

    // o guardado no celular já tem o aviso dele (blocoPendentesMotorista)
    if(assinado === "enviado") partes.push(criar("p", "canhoto-na-tela", "✅ Canhoto assinado na tela. Para assinar de novo, apague o canhoto (🗑️) embaixo."));

    const pendentes = blocoPendentesMotorista(id);

    if(pendentes) partes.push(pendentes);

    const envio = enviosFotosMotorista.get(id);

    if(envio) partes.push(criar("p", "envio-fotos", envio));

    if(semSqlFotosMotorista) partes.push(criar("p", "aviso-fotos", AVISO_SEM_SQL_FOTOS));

    const fotos = fotosMotorista.get(id) || [];

    if(fotos.length) partes.push(galeriaFotosEntrega(fotos, { aoApagar: foto => apagarFotoMotorista(foto), momentos: momentosDoAgendamento(entrega) }));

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
}


// a contagem até desistir do GPS, em destaque no lugar do "Enviando...": troca só o texto (muda a
// cada segundo, e redesenhar o bloco inteiro faria as fotos piscarem)
function contagemGpsFotosMotorista(id, segundos){

    const texto = `⏳ Pegando a localização... ${segundos} s (se não achar, a foto vai sem o local)`;

    enviosFotosMotorista.set(id, texto);

    const seletor = `.fotos-motorista[data-agendamento="${id}"] .envio-fotos`;

    if(!document.querySelector(seletor)) redesenharFotosMotorista(id);

    document.querySelectorAll(seletor).forEach(linha => {

        linha.innerText = texto;

        linha.classList.add("contagem-gps");
    });
}


// momento: o da máquina ({ marca, rotulo }), que vai no nome do arquivo e no topo do carimbo
async function enviarFotosMotorista(id, tipo, arquivos, momento = null){

    if(!arquivos.length) return;

    let enviadas = 0;

    let local = null;

    try{

        enviosFotosMotorista.set(id, "Pegando a localização...");

        redesenharFotosMotorista(id);

        local = await localizacaoAgora(segundos => contagemGpsFotosMotorista(id, segundos));

        for(const [posicao, arquivo] of arquivos.entries()){

            enviosFotosMotorista.set(id, arquivos.length > 1 ? `Enviando ${posicao + 1} de ${arquivos.length}...` : "Enviando a foto...");

            redesenharFotosMotorista(id);

            const foto = await enviarFotoEntrega(id, tipo, arquivo, { desenhar: await carimboDaFoto(arquivo, local, momento?.rotulo), marca: momento?.marca });

            fotosMotorista.set(id, [...(fotosMotorista.get(id) || []), foto]);

            enviadas++;
        }

        // sem o local, o carimbo diz o motivo; o motorista fica sabendo para ligar o GPS
        const semLocal = local?.erro ? ` (sem o local: ${local.erro})` : "";

        mostrarToast((enviadas > 1 ? `${enviadas} fotos enviadas` : "Foto enviada") + semLocal, !!semLocal);

    }catch(erro){

        console.error("[motorista] Falha ao enviar a foto:", erro);

        if(faltaSqlFotos(erro)) semSqlFotosMotorista = true;

        const antes = enviadas ? ` (${enviadas} de ${arquivos.length} já tinham ido)` : "";

        mostrarToast(mensagemErroFoto(erro) + antes, true);

    }finally{

        enviosFotosMotorista.delete(id);

        redesenharFotosMotorista(id);

        if(enviadas) avisarAgendaMudou();
    }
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
