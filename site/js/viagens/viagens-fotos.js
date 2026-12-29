// ======================================
// VIAGENS DA TRANSPORTADORA - FOTOS
// ======================================
// No cartão de cada viagem (menos a cancelada): quantas fotos ela tem (📷 máquina, 📝 canhoto e 📄 NF
// de remessa) e o 📷 Ver fotos, que abre a galeria só daquela viagem: as imagens só baixam ao abrir,
// porque o mês inteiro de uma vez gastaria o tráfego do plano grátis do Supabase. Aberta, a
// transportadora põe as da máquina, um 📷 por momento (📷 Carregando na W Rental, 📷 Descarregando no
// cliente...: fotos-momentos.js), e o 📝 Canhoto assinado (as que o motorista mandou pelo WhatsApp,
// por exemplo; o canhoto só nos tipos com NF de remessa, a coleta não tem), vê, baixa e apaga só as que ela mesma enviou (o banco também só deixa
// apagar quem enviou). A de carregar, no dia do serviço, põe a viagem Em rota (fotos-momentos.js).
// Avisa a agenda quando manda ou apaga uma (o 📷 da linha conta de novo). As fotos em si:
// fotos-entregas.js.


// as viagens com a galeria aberta (continuam abertas quando a lista redesenha)
const fotosAbertasViagens = new Set();

// id do agendamento -> "Enviando 1 de 2..." (enquanto sobe)
const enviosFotosViagens = new Map();


// "📷 2 · 📝 1" (as que a viagem tem); vazio = nenhuma
function contagemFotosViagem(fotos){

    return Object.entries(TIPOS_FOTO)
        .map(([tipo, info]) => {

            const quantas = fotos.filter(foto => foto.tipo === tipo).length;

            return quantas ? `${info.icone} ${quantas}` : "";
        })
        .filter(Boolean)
        .join(" · ");
}


// momento: o da máquina ({ marca, rotulo }), que vai no nome do arquivo
function botaoEnviarFotoViagem(id, tipo, texto, momento = null){

    const enviando = enviosFotosViagens.has(id);

    const botao = criar("label", `btn-foto-viagem foto-${tipo}`, texto);

    if(momento) botao.dataset.marca = momento.marca;

    botao.classList.toggle("desligado", enviando);

    const campo = document.createElement("input");

    campo.type = "file";

    campo.accept = "image/*";

    campo.multiple = true;

    campo.hidden = true;

    campo.disabled = enviando;

    campo.addEventListener("change", () => enviarFotosViagem(id, tipo, [...campo.files], momento));

    botao.appendChild(campo);

    return botao;
}


function preencherFotosViagem(bloco, id){

    const fotos = fotosViagens.get(id) || [];

    const aberta = fotosAbertasViagens.has(id);

    const topo = criar("div", "topo-fotos-viagem");

    topo.appendChild(criar("span", "contagem-fotos-viagem", contagemFotosViagem(fotos) || "Nenhuma foto ainda"));

    const alternar = criar("button", "btn-ver-fotos-viagem", aberta ? "Fechar as fotos" : "📷 Ver e pôr fotos");

    alternar.type = "button";

    alternar.setAttribute("aria-expanded", String(aberta));

    alternar.addEventListener("click", () => alternarFotosViagem(id));

    topo.appendChild(alternar);

    const partes = [topo];

    if(aberta){

        const botoes = criar("div", "botoes-fotos-viagem");

        // a NF é o escritório que põe (no 📷 da agenda); o canhoto, só nos tipos que têm (a coleta não)
        const viagem = (dadosViagens?.viagens || []).find(outra => Number(outra.id) === id);

        momentosDoAgendamento(viagem).forEach(momento => botoes.appendChild(botaoEnviarFotoViagem(id, "maquina", `${TIPOS_FOTO.maquina.icone} ${momento.rotulo}`, momento)));

        if(temCanhotoViagem(viagem)) botoes.appendChild(botaoEnviarFotoViagem(id, "canhoto", `${TIPOS_FOTO.canhoto.icone} ${TIPOS_FOTO.canhoto.rotulo}`));

        partes.push(botoes);

        const envio = enviosFotosViagens.get(id);

        if(envio) partes.push(criar("p", "envio-fotos", envio));

        if(semSqlFotosViagens) partes.push(criar("p", "aviso-fotos", AVISO_SEM_SQL_FOTOS));

        if(fotos.length) partes.push(galeriaFotosEntrega(fotos, { aoApagar: foto => apagarFotoViagem(foto), momentos: momentosDoAgendamento(viagem) }));
    }

    bloco.replaceChildren(...partes);
}


// o bloco das fotos no cartão da viagem (viagens-tela.js)
function blocoFotosViagem(viagem){

    const bloco = criar("div", "fotos-viagem");

    bloco.dataset.agendamento = viagem.id;

    preencherFotosViagem(bloco, Number(viagem.id));

    return bloco;
}


// só o bloco da viagem: a lista e a rolagem ficam como estão
function redesenharFotosViagem(id){

    document.querySelectorAll(".fotos-viagem").forEach(bloco => {

        if(Number(bloco.dataset.agendamento) === id) preencherFotosViagem(bloco, id);
    });
}


function alternarFotosViagem(id){

    if(fotosAbertasViagens.has(id)) fotosAbertasViagens.delete(id);

    else fotosAbertasViagens.add(id);

    redesenharFotosViagem(id);
}


async function enviarFotosViagem(id, tipo, arquivos, momento = null){

    if(!arquivos.length) return;

    let enviadas = 0;

    try{

        for(const [posicao, arquivo] of arquivos.entries()){

            enviosFotosViagens.set(id, arquivos.length > 1 ? `Enviando ${posicao + 1} de ${arquivos.length}...` : "Enviando a foto...");

            redesenharFotosViagem(id);

            const foto = await enviarFotoEntrega(id, tipo, arquivo, { marca: momento?.marca });

            fotosViagens.set(id, [...(fotosViagens.get(id) || []), foto]);

            enviadas++;
        }

        // a de carregar, no dia do serviço, põe a viagem Em rota (fotos-momentos.js); o desenho do
        // fim mostra o status novo
        const viagem = (dadosViagens?.viagens || []).find(outra => Number(outra.id) === id);

        const emRota = await ficarEmRotaPelaFoto(viagem, momento?.marca);

        mostrarToast((enviadas > 1 ? `${enviadas} fotos enviadas` : "Foto enviada") + (emRota ? " · 🚚 viagem Em rota" : ""));

    }catch(erro){

        if(faltaSqlFotos(erro)) semSqlFotosViagens = true;

        else console.error("[viagens] Falha ao enviar a foto:", erro);

        const antes = enviadas ? ` (${enviadas} de ${arquivos.length} já tinham ido)` : "";

        mostrarToast(mensagemErroFoto(erro) + antes, true);

    }finally{

        enviosFotosViagens.delete(id);

        // o ⚠️ Sem canhoto e o resumo podem ter mudado
        if(enviadas){

            desenharViagens();

            avisarAgendaMudou();

        }else{

            redesenharFotosViagem(id);
        }
    }
}


async function apagarFotoViagem(foto){

    if(!confirm("Apagar esta foto?")) return;

    const id = Number(foto.agendamento_id);

    try{

        await apagarFotoEntrega(foto);

        fotosViagens.set(id, (fotosViagens.get(id) || []).filter(outra => outra.id !== foto.id));

        desenharViagens();

        mostrarToast("Foto apagada");

        avisarAgendaMudou();

    }catch(erro){

        console.error("[viagens] Falha ao apagar a foto:", erro);

        mostrarToast(erro?.message?.startsWith("Só quem") ? erro.message : "Não deu para apagar a foto: confira a internet", true);
    }
}
