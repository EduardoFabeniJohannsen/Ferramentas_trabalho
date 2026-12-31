// ======================================
// MINHAS ENTREGAS - TIRAR E ENVIAR AS FOTOS
// ======================================
// O 📷 de cada botão abre a câmera direto (o flash fica na própria câmera do celular) e o 🖼️ do
// lado, a galeria (várias de uma vez; sem sinal na obra, tira a foto normal e manda depois por
// ela). As fotos entram numa fila e sobem uma de cada vez, sem segurar os botões: o motorista tira
// a próxima enquanto a de antes espera o GPS ou sobe, e o cartão diz quantas esperam a vez. Cada
// vez pega o GPS uma vez (com a contagem dos segundos que ele ainda pode levar) e cada foto sai
// pronta na hora, reduzida e com o carimbo (motorista-carimbo.js): sem internet (ou sem resposta),
// ela fica salva no celular e sobe quando a conexão voltar (motorista-fotos-salvas.js). A de
// carregar, em qualquer dia, põe o serviço Em rota (fotos-momentos.js). Carregar antes de
// motorista-init.js.
//
// Os dois campos de arquivo ficam fixos na página, fora dos cartões: o redesenho da lista (a
// recarga, o fim do envio de outra foto) não perde a foto que o motorista está tirando.


// os campos da câmera e da galeria (criados no 1º toque) e para onde vai a foto da vez
const camposFotoMotorista = {};

let alvoFotoMotorista = null;

// as fotos esperando a vez, na ordem em que vieram: { id, tipo, arquivos, momento }
const filaFotosMotorista = [];

let filaFotosAndando = false;


// jeito: "camera" (abre a câmera direto) ou "galeria" (escolhe da galeria, várias de uma vez)
function campoFotoMotorista(jeito){

    if(camposFotoMotorista[jeito]) return camposFotoMotorista[jeito];

    const campo = document.createElement("input");

    campo.type = "file";

    campo.accept = "image/*";

    if(jeito === "camera") campo.setAttribute("capture", "environment");

    else campo.multiple = true;

    campo.className = "campo-foto-motorista";

    campo.dataset.jeito = jeito;

    campo.tabIndex = -1;

    campo.setAttribute("aria-hidden", "true");

    campo.addEventListener("change", () => {

        const arquivos = [...campo.files];

        // a mesma foto de novo também conta como escolhida
        campo.value = "";

        if(alvoFotoMotorista) enviarFotosMotorista(alvoFotoMotorista.id, alvoFotoMotorista.tipo, arquivos, alvoFotoMotorista.momento);
    });

    document.body.appendChild(campo);

    camposFotoMotorista[jeito] = campo;

    return campo;
}


// o toque no 📷 ou no 🖼️ de um botão (motorista-fotos.js)
function abrirFotoMotorista(jeito, id, tipo, momento = null){

    alvoFotoMotorista = { id, tipo, momento };

    // com a permissão, o GPS procura enquanto ele tira a foto; sem ela, o celular perguntaria por
    // cima da câmera (quem pergunta é o 📍 Ligar a localização, motorista-localizacao.js)
    if(localizacaoLiberada()) vigiarLocalizacao();

    // e o Google Maps baixa, para o endereço do carimbo sair rápido
    prepararEnderecoCarimbo();

    campoFotoMotorista(jeito).click();
}


// "⏳ 2 fotos esperando a vez de subir" (as da entrega que ainda estão na fila)
function textoFilaFotosMotorista(id){

    const quantas = filaFotosMotorista
        .filter(vez => vez.id === id)
        .reduce((soma, vez) => soma + vez.arquivos.length, 0);

    return `⏳ ${quantas === 1 ? "1 foto esperando" : `${quantas} fotos esperando`} a vez de subir`;
}


// momento: o da máquina ({ marca, rotulo }), que vai no nome do arquivo e no topo do carimbo. Entra
// na fila e sobe quando chegar a vez (devolve quando a fila acabar)
function enviarFotosMotorista(id, tipo, arquivos, momento = null){

    if(!arquivos.length) return Promise.resolve();

    // o GPS já começa a procurar (sem a permissão, aqui o celular pergunta)
    vigiarLocalizacao();

    filaFotosMotorista.push({ id, tipo, arquivos, momento });

    // a entrega que já está subindo mostra a vez dela; a outra, que tem foto esperando
    if(!enviosFotosMotorista.has(id)) enviosFotosMotorista.set(id, textoFilaFotosMotorista(id));

    redesenharFotosMotorista(id);

    return andarFilaFotosMotorista();
}


async function andarFilaFotosMotorista(){

    if(filaFotosAndando) return;

    filaFotosAndando = true;

    try{

        while(filaFotosMotorista.length) await subirFotosMotorista(filaFotosMotorista.shift());

    }finally{

        filaFotosAndando = false;
    }
}


// a contagem até desistir do GPS, em destaque no lugar do "Enviando...": troca só o texto (muda a
// cada segundo, e redesenhar o bloco inteiro faria as fotos piscarem)
function contagemGpsFotosMotorista(id, segundos){

    const texto = `⏳ Pegando a localização... ${segundos} s (se não achar, a foto vai sem o local)`;

    enviosFotosMotorista.set(id, texto);

    const seletor = `.entrega-motorista[data-id="${id}"] .envio-fotos`;

    if(!document.querySelector(seletor)) redesenharFotosMotorista(id);

    document.querySelectorAll(seletor).forEach(linha => {

        linha.innerText = texto;

        linha.classList.add("contagem-gps");
    });
}


// "Foto enviada", "📴 Foto salva, esperando conexão para enviar" ou, as duas, "Foto enviada · 📴 1
// salva, esperando conexão para enviar"
function textoFotosDaVez(enviadas, salvas){

    const foram = enviadas > 1 ? `${enviadas} fotos enviadas` : enviadas ? "Foto enviada" : "";

    if(!salvas) return foram;

    const ficaram = foram ? (salvas > 1 ? `${salvas} salvas` : "1 salva") : (salvas > 1 ? `${salvas} fotos salvas` : "Foto salva");

    return [foram, `📴 ${ficaram}, esperando conexão para enviar`].filter(Boolean).join(" · ");
}


// uma vez da fila: o GPS uma vez para as fotos dela e cada foto, uma de cada vez
async function subirFotosMotorista({ id, tipo, arquivos, momento }){

    let enviadas = 0;

    let salvas = 0;

    try{

        enviosFotosMotorista.set(id, "Pegando a localização...");

        redesenharFotosMotorista(id);

        const posicao = await localizacaoAgora(segundos => contagemGpsFotosMotorista(id, segundos));

        // o Local aproximado do carimbo: a rua, o bairro e a cidade (motorista-endereco.js)
        if(!posicao.erro){

            enviosFotosMotorista.set(id, "Procurando o endereço...");

            redesenharFotosMotorista(id);
        }

        const local = await localComEndereco(posicao);

        for(const [posicao, arquivo] of arquivos.entries()){

            enviosFotosMotorista.set(id, arquivos.length > 1 ? `Enviando ${posicao + 1} de ${arquivos.length}...` : "Enviando a foto...");

            redesenharFotosMotorista(id);

            // pronta na hora (reduzida, com o carimbo de agora): sem internet, é ela que fica salva
            const pronta = await reduzirFoto(arquivo, await carimboDaFoto(arquivo, local, momento?.rotulo), TIPOS_FOTO[tipo]?.papel === true);

            const foto = await enviarOuSalvarFotoMotorista(id, tipo, pronta, momento);

            if(foto){

                fotosMotorista.set(id, [...(fotosMotorista.get(id) || []), foto]);

                enviadas++;

            }else{

                salvas++;
            }
        }

        // a de carregar, em qualquer dia, põe o serviço Em rota (fotos-momentos.js): o selo do
        // A confirmar sai do cartão (a salva no celular, quando subir)
        const emRota = enviadas ? await ficarEmRotaPelaFoto(entregaDoMotorista(id), momento?.marca) : false;

        if(emRota) desenharMotorista();

        // sem o local, o carimbo diz o motivo; o motorista fica sabendo para ligar o GPS
        const semLocal = local?.erro ? ` (sem o local: ${local.erro})` : "";

        mostrarToast(textoFotosDaVez(enviadas, salvas) + (emRota ? " · 🚚 serviço Em rota" : "") + semLocal, !!semLocal);

    }catch(erro){

        console.error("[motorista] Falha ao enviar a foto:", erro);

        if(faltaSqlFotos(erro)) semSqlFotosMotorista = true;

        const ficaram = [
            enviadas ? `${enviadas} de ${arquivos.length} já tinham ido` : "",
            salvas > 1 ? `${salvas} ficaram salvas no celular` : salvas ? "1 ficou salva no celular" : ""
        ].filter(Boolean).join(", ");

        mostrarToast(mensagemErroFoto(erro) + (ficaram ? ` (${ficaram})` : ""), true);

    }finally{

        // ainda tem foto desta entrega na fila: o cartão diz quantas
        if(filaFotosMotorista.some(vez => vez.id === id)) enviosFotosMotorista.set(id, textoFilaFotosMotorista(id));

        else enviosFotosMotorista.delete(id);

        redesenharFotosMotorista(id);

        if(enviadas) avisarAgendaMudou();
    }
}
