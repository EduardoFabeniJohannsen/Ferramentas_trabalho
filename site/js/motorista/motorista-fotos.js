// ======================================
// MINHAS ENTREGAS - FOTOS
// ======================================
// No cartão de cada entrega (menos a cancelada): 📷 Fotos da máquina e 📝 Canhoto assinado abrem a câmera ou a galeria do celular (sem sinal na obra, tira a foto normal e manda depois pela galeria). Sobem uma de cada vez, com o "Enviando...", e aparecem em miniatura embaixo, com o 🗑️ nas que ele mesmo mandou. Lê as fotos das entregas da lista a cada carga, sem a lista esperar (entram no cartão quando chegam), e avisa a agenda quando manda ou apaga uma (o 📷 da linha conta de novo). As fotos em si: fotos-entregas.js.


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

    }catch(erro){

        if(esta !== leituraFotosMotorista) return;

        semSqlFotosMotorista = faltaSqlFotos(erro);

        if(!semSqlFotosMotorista) console.error("[motorista] Falha ao carregar as fotos:", erro);
    }

    document.querySelectorAll(".fotos-motorista").forEach(bloco => preencherFotosMotorista(bloco, Number(bloco.dataset.agendamento)));
}


function botaoEnviarFotoMotorista(id, tipo, info){

    const enviando = enviosFotosMotorista.has(id);

    const botao = criar("label", `btn-foto-motorista foto-${tipo}`, `${info.icone} ${info.rotulo}`);

    botao.classList.toggle("desligado", enviando);

    const campo = document.createElement("input");

    campo.type = "file";

    campo.accept = "image/*";

    campo.multiple = true;

    campo.hidden = true;

    campo.disabled = enviando;

    campo.addEventListener("change", () => enviarFotosMotorista(id, tipo, [...campo.files]));

    botao.appendChild(campo);

    return botao;
}


function preencherFotosMotorista(bloco, id){

    const botoes = criar("div", "botoes-fotos-motorista");

    Object.entries(TIPOS_FOTO).forEach(([tipo, info]) => botoes.appendChild(botaoEnviarFotoMotorista(id, tipo, info)));

    const partes = [botoes];

    const envio = enviosFotosMotorista.get(id);

    if(envio) partes.push(criar("p", "envio-fotos", envio));

    if(semSqlFotosMotorista) partes.push(criar("p", "aviso-fotos", AVISO_SEM_SQL_FOTOS));

    const fotos = fotosMotorista.get(id) || [];

    if(fotos.length) partes.push(galeriaFotosEntrega(fotos, { aoApagar: foto => apagarFotoMotorista(foto) }));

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


async function enviarFotosMotorista(id, tipo, arquivos){

    if(!arquivos.length) return;

    let enviadas = 0;

    try{

        for(const [posicao, arquivo] of arquivos.entries()){

            enviosFotosMotorista.set(id, arquivos.length > 1 ? `Enviando ${posicao + 1} de ${arquivos.length}...` : "Enviando a foto...");

            redesenharFotosMotorista(id);

            const foto = await enviarFotoEntrega(id, tipo, arquivo);

            fotosMotorista.set(id, [...(fotosMotorista.get(id) || []), foto]);

            enviadas++;
        }

        mostrarToast(enviadas > 1 ? `${enviadas} fotos enviadas` : "Foto enviada");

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
