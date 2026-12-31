// ======================================
// MINHAS ENTREGAS - ASSINATURAS ESPERANDO INTERNET
// ======================================
// A assinatura do cliente feita sem internet (motorista-assinatura.js) não se perde: a imagem pronta (com o carimbo da hora e do local em que foi assinada) fica guardada no celular e sobe sozinha quando a internet volta (o aviso do navegador e cada carga das entregas). Enquanto espera, o cartão da entrega mostra o aviso, com o Enviar agora e o ⬇️ Baixar (para mandar pelo WhatsApp se nada der certo). O canhoto assinado na tela sobe com "tela" no nome do arquivo: com ele (ou com a assinatura guardada), o cartão não pede mais o canhoto (motorista-fotos.js).
//
// Fica no localStorage (uns 150 KB por assinatura). Não coube: a imagem baixa no celular,
// para mandar depois pelo 📝 Canhoto assinado. O Sair avisa quantas ainda esperam, e quantas fotos
// salvas sem internet (avisoAntesDeSair).


const CHAVE_ASSINATURAS_PENDENTES = "motoristaAssinaturasPendentes";

// no nome do arquivo do canhoto assinado na tela (1/canhoto-tela-...jpg): é assim que o cartão sabe
// que ele já foi assinado (a foto do canhoto de papel é 1/canhoto-...jpg)
const MARCA_ASSINADO_NA_TELA = "tela";

let enviandoPendentes = false;


function assinadoNaTela(foto){

    return foto?.tipo === "canhoto" && String(foto.caminho || "").includes(`/canhoto-${MARCA_ASSINADO_NA_TELA}-`);
}


// a entrega já tem o canhoto assinado na tela: "enviado" (no sistema), "guardado" (no celular,
// esperando a internet) ou "" (não)
function assinaturaNaTelaDaEntrega(id){

    if((fotosMotorista.get(Number(id)) || []).some(assinadoNaTela)) return "enviado";

    return pendentesDaEntrega(Number(id)).length ? "guardado" : "";
}


// [{ chave, agendamento, imagem (data:image/jpeg), criado }]
function assinaturasPendentes(){

    const lista = lerLocalJSON(CHAVE_ASSINATURAS_PENDENTES, []);

    return Array.isArray(lista) ? lista.filter(pendente => pendente?.agendamento && /^data:image\//.test(pendente.imagem || "")) : [];
}


function pendentesDaEntrega(id){

    return assinaturasPendentes().filter(pendente => Number(pendente.agendamento) === id);
}


// o que o Sair junta à pergunta (fazerLogout, auth-guard.js): a assinatura guardada e a foto salva
// (motorista-fotos-salvas.js) que ainda não subiram
function avisoAntesDeSair(){

    const quantas = assinaturasPendentes().length;

    const assinaturas = !quantas ? "" : quantas === 1
        ? "1 assinatura feita sem internet ainda não subiu: ela fica guardada neste celular e sobe quando você entrar de novo."
        : `${quantas} assinaturas feitas sem internet ainda não subiram: elas ficam guardadas neste celular e sobem quando você entrar de novo.`;

    return [assinaturas, avisoFotosSalvasAoSair()].filter(Boolean).join("\n\n");
}


function gravarPendentes(lista){

    if(lista.length) gravarLocalJSON(CHAVE_ASSINATURAS_PENDENTES, lista);

    else removerLocal(CHAVE_ASSINATURAS_PENDENTES);
}


function dataUrlDaImagem(imagem){

    return new Promise((ok, falha) => {

        const leitor = new FileReader();

        leitor.onload = () => ok(leitor.result);

        leitor.onerror = () => falha(leitor.error);

        leitor.readAsDataURL(imagem);
    });
}


async function imagemDaDataUrl(dataUrl){

    return (await fetch(dataUrl)).blob();
}


function baixarImagemCanhoto(imagem, id){

    const url = URL.createObjectURL(imagem);

    const link = criar("a");

    link.href = url;

    link.download = `canhoto-assinado-${id}-${Date.now()}.jpg`;

    document.body.appendChild(link);

    link.click();

    link.remove();

    setTimeout(() => URL.revokeObjectURL(url), 60000);
}


// sobe a imagem pronta e põe no cartão
async function enviarCanhotoDigital(id, imagem){

    const foto = await enviarFotoEntrega(id, "canhoto", imagem, { pronta: true, marca: MARCA_ASSINADO_NA_TELA });

    fotosMotorista.set(id, [...(fotosMotorista.get(id) || []), foto]);

    redesenharFotosMotorista(id);

    avisarAgendaMudou();

    return foto;
}


// "enviada" | "guardada" (sem internet: fica no celular); outro erro sobe para quem chamou
async function enviarOuGuardarCanhoto(id, imagem){

    if(navigator.onLine !== false){

        try{

            await enviarCanhotoDigital(id, imagem);

            return "enviada";

        }catch(erro){

            if(!erroDeInternet(erro)) throw erro;
        }
    }

    const pendente = { chave: `${id}-${Date.now()}`, agendamento: id, imagem: await dataUrlDaImagem(imagem), criado: new Date().toISOString() };

    gravarPendentes([...assinaturasPendentes(), pendente]);

    // não coube no celular: baixa a imagem, para não perder a assinatura
    if(!assinaturasPendentes().some(outra => outra.chave === pendente.chave)){

        baixarImagemCanhoto(imagem, id);

        throw new Error("sem internet e sem espaço para guardar: a imagem da assinatura foi baixada no celular, mande pelo 📝 Canhoto assinado quando tiver sinal");
    }

    redesenharFotosMotorista(id);

    return "guardada";
}


// as guardadas, uma de cada vez; parou na primeira que falhou (sem internet, tenta da próxima vez)
async function enviarAssinaturasPendentes(avisarErro = false){

    if(enviandoPendentes || !assinaturasPendentes().length) return;

    enviandoPendentes = true;

    let enviadas = 0;

    try{

        for(const pendente of assinaturasPendentes()){

            await enviarCanhotoDigital(Number(pendente.agendamento), await imagemDaDataUrl(pendente.imagem));

            // tira só esta: outra pode ter entrado enquanto subia
            gravarPendentes(assinaturasPendentes().filter(outra => outra.chave !== pendente.chave));

            enviadas++;

            redesenharFotosMotorista(Number(pendente.agendamento));
        }

    }catch(erro){

        console.warn("[motorista] A assinatura guardada ainda não subiu:", erro);

        if(avisarErro) mostrarToast(mensagemErroFoto(erro), true);

    }finally{

        enviandoPendentes = false;

        if(enviadas) mostrarToast(enviadas > 1 ? `${enviadas} assinaturas guardadas foram enviadas` : "A assinatura guardada foi enviada");
    }
}


// o aviso no cartão da entrega (motorista-fotos.js), ou null
function blocoPendentesMotorista(id){

    const pendentes = pendentesDaEntrega(id);

    if(!pendentes.length) return null;

    const bloco = criar("div", "pendentes-assinatura");

    bloco.appendChild(criar("p", "", pendentes.length > 1
        ? `✍️ ${pendentes.length} assinaturas guardadas no celular, esperando internet`
        : "✍️ Assinatura guardada no celular, esperando internet"));

    bloco.appendChild(botaoFoto("Enviar agora", "Tentar enviar de novo", () => enviarAssinaturasPendentes(true), "btn-enviar-pendente"));

    bloco.appendChild(botaoFoto("⬇️ Baixar", "Baixar a imagem da assinatura (para mandar pelo WhatsApp)", async () => {

        for(const pendente of pendentes) baixarImagemCanhoto(await imagemDaDataUrl(pendente.imagem), id);

    }, "btn-baixar-pendente"));

    return bloco;
}


window.addEventListener("online", () => enviarAssinaturasPendentes());
