// ======================================
// AGENDA - FOTOS DA ENTREGA (📷)
// ======================================
// O 📷 da linha abre a janela com as fotos do agendamento: as do motorista (Minhas entregas, com o carimbo do dia, da hora e do local, e o canhoto assinado na tela) e as que o escritório põe aqui (as que chegaram pelo WhatsApp, por exemplo), em blocos (📷 máquina, um por momento: carregando e descarregando, fotos-momentos.js, e as sem momento, como as que se põem aqui; 📝 canhoto e 📄 NF de remessa, que só o escritório põe: PDF ou foto, uma de cada vez e com o número dela, sugerido pelo nome do arquivo ou pelo do agendamento, que vai no canhoto assinado na tela; o motorista abre a NF para o cliente conferir antes de assinar), para ver, copiar para o Outlook, baixar e apagar (só quem enviou e o admin). O número no 📷 diz quantos arquivos o agendamento tem: lidas a cada recarga da agenda, sem a lista esperar por elas (as criadas desde uma semana antes do 1º dia carregado; o número muda no lugar quando chegam; a janela sempre lê de novo as do agendamento). O aviso de quanto tempo as 📷 fotos da máquina ficam diz o prazo de agora (o admin muda na aba ⚙️ Configurações: configuracoes-mudadas.js). A janela do ✉️ (confirmação de entrega e de coleta) mostra as mesmas fotos com o 📋 Copiar. Sem o SQL das fotos, a janela avisa e a agenda segue sem elas. As fotos em si: fotos-entregas.js.


// fotos criadas até tantos dias antes do 1º dia da agenda (carregamento na véspera)
const DIAS_FOTOS_ANTES_AGENDA = 7;

// id do agendamento -> [fotos], lido com a agenda
let fotosAgenda = new Map();

let semSqlFotosAgenda = false;

// o agendamento da janela aberta
let itemFotosAgenda = null;

// a NF escolhida no 📄, esperando o número
let nfEscolhidaAgenda = null;

// só a leitura mais nova vale (duas recargas seguidas: a primeira pode chegar depois)
let leituraFotosAgenda = 0;


// chamada a cada recarga da agenda, sem esperar (agenda-banco.js): a lista não espera as
// fotos (sem internet, a leitura demora); sem internet, fica o que tinha
async function carregarFotosAgenda(){

    const esta = ++leituraFotosAgenda;

    try{

        await prepararQuemFotos();

        const desde = dataISO(-(DIAS_PASSADOS_AGENDA + DIAS_FOTOS_ANTES_AGENDA));

        const fotos = fotosPorAgendamento(await lerFotosEntregas({ desde }));

        if(esta !== leituraFotosAgenda) return;

        fotosAgenda = fotos;

        semSqlFotosAgenda = false;

    }catch(erro){

        if(esta !== leituraFotosAgenda) return;

        semSqlFotosAgenda = faltaSqlFotos(erro);

        if(!semSqlFotosAgenda) console.warn("[agenda] Falha ao carregar as fotos:", erro);
    }

    atualizarBotoesFotos();
}


// o número de arquivos no canto do 📷 (data-fotos) e o title ("2 fotos e a NF")
function marcarQuantasFotos(botao, id){

    const arquivos = fotosAgenda.get(id) || [];

    const quantas = arquivos.length;

    const notas = arquivos.filter(foto => foto.tipo === "nf").length;

    const fotos = quantas - notas;

    const partes = [fotos === 1 ? "1 foto" : fotos ? `${fotos} fotos` : "", notas === 1 ? "a NF" : notas ? `${notas} NFs` : ""].filter(Boolean);

    botao.title = quantas
        ? `Fotos da entrega: ${partes.join(" e ")} (ver, copiar para o Outlook, pôr mais)`
        : "Fotos da entrega: pôr as fotos da máquina e do canhoto (as que chegaram pelo WhatsApp) e a NF de remessa";

    if(quantas) botao.dataset.fotos = String(quantas);

    else delete botao.dataset.fotos;
}


// os 📷 que já estão na tela, sem redesenhar a lista
function atualizarBotoesFotos(){

    document.querySelectorAll(".ag-botoes .btn-fotos[data-agendamento]").forEach(botao => {

        marcarQuantasFotos(botao, Number(botao.dataset.agendamento));
    });
}


// o 📷 da linha (agenda-linhas.js)
function prepararBotaoFotos(botao, item){

    botao.dataset.agendamento = item.id;

    marcarQuantasFotos(botao, Number(item.id));

    botao.addEventListener("click", () => abrirFotosAgenda(item));
}


// as fotos do agendamento lidas agora do banco (null = não deu: sem SQL ou sem internet)
async function lerFotosDoAgendamento(item){

    try{

        await prepararQuemFotos();

        const fotos = await lerFotosEntregas({ ids: [Number(item.id)] });

        fotosAgenda.set(Number(item.id), fotos);

        semSqlFotosAgenda = false;

        return fotos;

    }catch(erro){

        semSqlFotosAgenda = faltaSqlFotos(erro);

        if(!semSqlFotosAgenda) console.warn("[agenda] Falha ao ler as fotos do agendamento:", erro);

        return null;
    }
}


function avisoFotos(texto, classe = "fotos-dica"){

    return criar("p", classe, texto);
}


// ======================================
// A JANELA DO 📷
// ======================================

async function abrirFotosAgenda(item){

    itemFotosAgenda = item;

    $("resumoFotos").innerText = [item.cliente, item.plataforma, dataBR(item.data)].filter(Boolean).join(" · ");

    $("envioFotos").innerText = "";

    cancelarNfAgenda();

    $("galeriaFotosAgenda").replaceChildren(avisoFotos("Carregando as fotos..."));

    $("modalFotos").classList.add("aberto");

    mostrarGuardaFotosAgenda();

    await lerFotosDoAgendamento(item);

    if(itemFotosAgenda === item) desenharFotosAgenda();
}


// o aviso de quanto tempo as 📷 fotos da máquina ficam: o prazo que o admin pôs, lido do banco na
// 1ª vez que a janela abre (sem ele, sem internet ou sem o SQL, fica o do cadastro)
async function mostrarGuardaFotosAgenda(){

    if(configuracoesMudadas === null) await lerConfiguracoesMudadas();

    mostrarValoresAtuaisConfiguracao($("modalFotos"));
}


function fecharFotosAgenda(){

    $("modalFotos")?.classList.remove("aberto");

    itemFotosAgenda = null;

    cancelarNfAgenda();

    // pôs ou tirou foto: o número do 📷 da linha
    atualizarBotoesFotos();
}


function desenharFotosAgenda(){

    const item = itemFotosAgenda;

    if(!item) return;

    const caixa = $("galeriaFotosAgenda");

    const enviando = !!$("envioFotos").innerText;

    document.querySelectorAll("#modalFotos .btn-foto-agenda").forEach(botao => botao.classList.toggle("desligado", enviando || semSqlFotosAgenda));

    document.querySelectorAll("#modalFotos .btn-foto-agenda input").forEach(campo => { campo.disabled = enviando || semSqlFotosAgenda; });

    if(semSqlFotosAgenda){

        caixa.replaceChildren(avisoFotos(AVISO_SEM_SQL_FOTOS, "fotos-aviso"));

        return;
    }

    const fotos = fotosAgenda.get(Number(item.id)) || [];

    caixa.replaceChildren(
        fotos.length
            ? galeriaFotosEntrega(fotos, { copiar: true, aoApagar: foto => apagarFotoAgenda(foto), momentos: momentosDoAgendamento(item) })
            : avisoFotos("Nenhuma foto ainda. O motorista põe pela Minhas entregas; aqui dá para pôr as que chegaram pelo WhatsApp e a NF de remessa (o motorista abre para o cliente conferir antes de assinar na tela).")
    );
}


// o campo de arquivo da janela (data-elemento): data-tipo diz se é máquina, canhoto ou NF (a NF
// espera o número antes de subir)
function adicionarFotosAgenda(campo){

    const item = itemFotosAgenda;

    const arquivos = [...(campo.files || [])];

    const tipo = campo.dataset.tipo;

    campo.value = "";

    if(!item || !arquivos.length || !TIPOS_FOTO[tipo]) return;

    if(tipo === "nf") escolherNfAgenda(item, arquivos[0]);

    else enviarArquivosAgenda(item, tipo, arquivos);
}


// ======================================
// A NF E O NÚMERO DELA
// ======================================

// pelo nome do arquivo (a chave de acesso de 44 dígitos ou "NF 4521"), senão o do agendamento
// (o campo NF de remessa ou o do 🗂️ Administrativo), se nenhuma NF anexada já tem ele
function numeroNfSugerido(item, nome){

    const chave = /\d{44}/.exec(String(nome).replace(/[\s.-]/g, ""));

    // chave: UF, ano e mês, CNPJ, modelo e série; o número vem depois (9 dígitos)
    if(chave) return String(Number(chave[0].slice(25, 34)));

    const escrito = /(?:nfe?|nota)\D{0,4}(\d{1,9})(?!\d)/i.exec(String(nome));

    if(escrito) return String(Number(escrito[1]));

    const doAgendamento = nfRemessaDe(item);

    const anexadas = (fotosAgenda.get(Number(item.id)) || []).filter(foto => foto.tipo === "nf").map(foto => String(foto.numero || ""));

    return anexadas.includes(doAgendamento) ? "" : doAgendamento;
}


function escolherNfAgenda(item, arquivo){

    nfEscolhidaAgenda = arquivo;

    $("nomeNfEscolhida").innerText = `📄 ${arquivo.name}`;

    $("numeroNfEscolhida").value = numeroNfSugerido(item, arquivo.name);

    $("nfEscolhida").hidden = false;

    $("numeroNfEscolhida").focus();

    $("numeroNfEscolhida").select();
}


function cancelarNfAgenda(){

    nfEscolhidaAgenda = null;

    if($("nfEscolhida")) $("nfEscolhida").hidden = true;
}


// o número é obrigatório: vai no canhoto que o cliente assina na tela
async function enviarNfAgenda(){

    const item = itemFotosAgenda;

    const arquivo = nfEscolhidaAgenda;

    const numero = $("numeroNfEscolhida").value.trim().replace(/\s+/g, " ");

    if(!item || !arquivo) return cancelarNfAgenda();

    if(!numero){

        mostrarToast("Escreva o número da NF: ele vai no canhoto que o cliente assina na tela", true);

        $("numeroNfEscolhida").focus();

        return;
    }

    cancelarNfAgenda();

    await enviarArquivosAgenda(item, "nf", [arquivo], { numero });
}


// as fotos (ou a NF) uma de cada vez, com o "Enviando..."
async function enviarArquivosAgenda(item, tipo, arquivos, opcoes = {}){

    const id = Number(item.id);

    let enviadas = 0;

    try{

        for(const [posicao, arquivo] of arquivos.entries()){

            $("envioFotos").innerText = arquivos.length > 1 ? `Enviando ${posicao + 1} de ${arquivos.length}...` : "Enviando...";

            desenharFotosAgenda();

            const foto = await enviarFotoEntrega(id, tipo, arquivo, opcoes);

            fotosAgenda.set(id, [...(fotosAgenda.get(id) || []), foto]);

            enviadas++;
        }

        const nome = tipo === "nf" ? ["NF enviada", "NFs enviadas"] : ["Foto enviada", "fotos enviadas"];

        mostrarToast(enviadas > 1 ? `${enviadas} ${nome[1]}` : nome[0]);

    }catch(erro){

        console.error("[agenda] Falha ao enviar a foto:", erro);

        if(faltaSqlFotos(erro)) semSqlFotosAgenda = true;

        const antes = enviadas ? ` (${enviadas} de ${arquivos.length} já tinham ido)` : "";

        mostrarToast(mensagemErroFoto(erro) + antes, true);

    }finally{

        $("envioFotos").innerText = "";

        if(enviadas) avisarMudancaNaAgenda();

        if(itemFotosAgenda === item) desenharFotosAgenda();
    }
}


async function apagarFotoAgenda(foto){

    if(!confirm(`Apagar ${foto.tipo === "nf" ? "esta NF" : "esta foto"}? Ela sai do sistema para todos.`)) return;

    const id = Number(foto.agendamento_id);

    try{

        await apagarFotoEntrega(foto);

        fotosAgenda.set(id, (fotosAgenda.get(id) || []).filter(outra => outra.id !== foto.id));

        avisarMudancaNaAgenda();

        mostrarToast(foto.tipo === "nf" ? "NF apagada" : "Foto apagada");

    }catch(erro){

        console.error("[agenda] Falha ao apagar a foto:", erro);

        mostrarToast(erro?.message?.startsWith("Só quem") ? erro.message : "Não deu para apagar a foto: confira a internet", true);
    }

    if(itemFotosAgenda) desenharFotosAgenda();

    if(itemConfirmacao && Number(itemConfirmacao.id) === id) mostrarFotosConfirmacao(itemConfirmacao);
}


// ======================================
// NA JANELA DO ✉️ (CONFIRMAÇÃO DE ENTREGA E DE COLETA)
// ======================================

// chamada ao abrir a confirmação (agenda-email-confirmacao.js)
async function mostrarFotosConfirmacao(item){

    const caixa = $("fotosConfirmacao");

    caixa.replaceChildren(avisoFotos("Carregando as fotos do sistema..."));

    const fotos = await lerFotosDoAgendamento(item);

    // a janela fechou ou mudou de agendamento enquanto lia
    if(itemConfirmacao !== item) return;

    if(semSqlFotosAgenda){

        caixa.replaceChildren(avisoFotos(AVISO_SEM_SQL_FOTOS, "fotos-aviso"));

        return;
    }

    if(!fotos){

        caixa.replaceChildren(avisoFotos("Não deu para ler as fotos do sistema: confira a internet.", "fotos-aviso"));

        return;
    }

    caixa.replaceChildren(
        ...(fotos.length
            ? [
                avisoFotos("Fotos do sistema: marque ✉️ No email nas que vão junto no 📋 Copiar email (do canhoto, só a parte dele). O 📋 Copiar de cada uma é para colar à parte."),
                galeriaFotosEntrega(fotos, { copiar: true, aoApagar: foto => apagarFotoAgenda(foto), momentos: momentosDoAgendamento(item) })
            ]
            : [avisoFotos("Nenhuma foto no sistema para este agendamento (o 📷 da linha põe as que chegaram pelo WhatsApp).")])
    );

    // o ✉️ No email em cada uma e as que já vêm marcadas (agenda-email-fotos.js)
    prepararFotosEmail(item, fotos, caixa.querySelector(".galeria-fotos"));
}


// Enter no número da NF envia
$("numeroNfEscolhida")?.addEventListener("keydown", evento => {

    if(evento.key !== "Enter") return;

    evento.preventDefault();

    enviarNfAgenda();
});
