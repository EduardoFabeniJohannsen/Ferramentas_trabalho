// ======================================
// MINHAS ENTREGAS - ASSINATURA NA TELA
// ======================================
// O ✍️ Assinar na tela do cartão (nos tipos com NF de remessa, menos a cancelada), para quando não há caneta no local: o cliente confere a NF (o 📄 que o escritório pôs no 📷 da agenda aparece no painel, já com a assinatura no canhoto enquanto ele assina: motorista-nf-canhoto.js), escreve o nome e o CPF (os pontos e o traço entram sozinhos; se escrever, o CPF tem que estar certo) e assina com o dedo. Vira a NF com a assinatura, a data e a hora, o nome e o CPF carimbados no canhoto dela ou, sem a NF em PDF, um canhoto feito pelo site (motorista-canhoto.js), com o carimbo do dia, da hora e do local embaixo (motorista-carimbo.js: o GPS liga quando o painel abre, o painel diz se a localização está pronta e o Salvar espera por ela no máximo uns segundos), e entra nas fotos da entrega como 📝 Canhoto assinado. Sem internet, a imagem fica guardada no celular e sobe sozinha depois (motorista-pendentes.js). Feito para o celular: o topo e o Salvar ficam sempre à vista, com o teclado aberto também (o painel acompanha a parte da tela que sobra), o Enter do teclado passa para o próximo campo e encostar no quadro fecha o teclado.
//
// O número da NF: o das NFs anexadas (o escritório escreve ao pôr a NF); sem nenhuma com número,
// o do agendamento (nf_remessa, que a entregas_motorista manda depois do SQL da NF); sem nenhum,
// o motorista escreve o da nota que foi junto (obrigatório).


const QUALIDADE_CANHOTO = configuracao("QUALIDADE_CANHOTO");

// a entrega do painel aberto e os números da NF que o sistema sabe (vazio: o motorista escreve)
let entregaAssinatura = null;

let numerosNfAssinatura = [];

// quantos traços o cliente já fez (zero: não assinou)
let tracosAssinatura = 0;

let desenhandoAssinatura = false;

let salvandoAssinatura = false;

// a largura do quadro na tela (girou o celular: o quadro recomeça)
let larguraQuadroAssinatura = 0;

// a assinatura recortada e azul (motorista-canhoto.js), feita de novo a cada traço; null sem assinatura
let assinaturaRecortada = null;


function podeAssinarNaTela(entrega){

    return !!entrega && TIPOS_NF_REMESSA.includes(entrega.tipo) && String(entrega.status || "").trim() !== "Cancelado";
}


// os números das NFs anexadas; sem nenhuma com número, o do agendamento
function numerosNfDaEntrega(entrega){

    const anexadas = (fotosMotorista.get(Number(entrega.id)) || [])
        .filter(foto => foto.tipo === "nf")
        .map(foto => String(foto.numero || "").trim())
        .filter(Boolean);

    if(anexadas.length) return [...new Set(anexadas)];

    const doAgendamento = String(entrega.nf_remessa || "").trim();

    return doAgendamento ? [doAgendamento] : [];
}


// "da NF de remessa nº 4521" / "das NFs de remessa nº 4521 e 4522" (sem número ainda: ___)
function textoRecebimento(numeros){

    if(numeros.length > 1) return `Recebi os equipamentos abaixo, das NFs de remessa nº ${numeros.slice(0, -1).join(", ")} e ${numeros[numeros.length - 1]}.`;

    return `Recebi os equipamentos abaixo, da NF de remessa nº ${numeros[0] || "___"}.`;
}


// os do sistema ou o que o motorista escreveu
function numerosDoCanhoto(){

    if(numerosNfAssinatura.length) return numerosNfAssinatura;

    const escrito = $("numeroNfAssinatura").value.trim().replace(/\s+/g, " ");

    return escrito ? [escrito] : [];
}


function mostrarTextoAssinatura(){

    const entrega = entregaAssinatura;

    if(!entrega) return;

    $("textoAssinatura").replaceChildren(
        criar("strong", "", textoRecebimento(numerosDoCanhoto())),
        ...dadosEntregaAssinatura(entrega).map(([rotulo, valor]) => criar("span", "", `${rotulo}: ${valor}`))
    );
}


// [rótulo, valor] da entrega, no painel e no canhoto
function dadosEntregaAssinatura(entrega){

    const destino = localMotorista(entrega, "destino");

    return [
        ["Equipamento", entrega.plataforma],
        ["Cliente", entrega.cliente],
        ["Local", [destino.nome, destino.endereco].filter(Boolean).join(" · ")]
    ].filter(([, valor]) => String(valor || "").trim());
}


// o que vai no canhoto agora: { quando, nome, cpf, assinatura } (motorista-canhoto.js)
function dadosDoCanhoto(){

    return {
        quando: new Date(),
        nome: $("nomeAssinatura").value.trim(),
        cpf: $("cpfAssinatura").value.trim(),
        assinatura: assinaturaRecortada
    };
}


// a situação da localização, no painel
function mostrarLocalAssinatura(){

    $("localAssinatura").innerText = textoSituacaoLocalizacao();

    $("localAssinatura").classList.toggle("pronta", !!localizacaoRecente());
}


function avisoAssinatura(texto, erro = false){

    const aviso = $("avisoAssinatura");

    aviso.innerText = texto;

    aviso.classList.toggle("erro", erro);

    aviso.classList.remove("contagem-gps");
}


// a contagem até desistir do GPS, em destaque (a linha de baixo já diz que sem ela o canhoto sai sem o local)
function contagemGpsAssinatura(segundos){

    avisoAssinatura(`⏳ Pegando a localização... ${segundos} s`);

    $("avisoAssinatura").classList.add("contagem-gps");
}


// ======================================
// O PAINEL
// ======================================

function abrirAssinatura(id){

    const entrega = entregaDoMotorista(id);

    if(!entrega) return;

    entregaAssinatura = entrega;

    numerosNfAssinatura = numerosNfDaEntrega(entrega);

    $("numeroNfAssinatura").value = "";

    $("campoNumeroNf").hidden = numerosNfAssinatura.length > 0;

    mostrarTextoAssinatura();

    // o GPS liga já: a localização fica pronta enquanto o cliente assina
    ouvintesLocalizacao.add(mostrarLocalAssinatura);

    vigiarLocalizacao(true);

    mostrarLocalAssinatura();

    // e o Google Maps baixa, para o endereço do carimbo sair rápido
    prepararEnderecoCarimbo();

    // a NF que o escritório pôs, para o cliente conferir: no painel e no 📄 (o PDF inteiro)
    const notas = (fotosMotorista.get(Number(id)) || []).filter(foto => foto.tipo === "nf");

    mostrarPreviasNf(notas, numerosNfAssinatura);

    $("nfAssinatura").replaceChildren(...notas.map((nota, posicao) => {

        const nome = nota.numero ? `📄 Abrir a NF nº ${nota.numero}` : notas.length > 1 ? `📄 Abrir a NF ${posicao + 1}` : "📄 Abrir a NF de remessa";

        return botaoFoto(nome, "Baixar e abrir a NF (PDF)", () => baixarFotoEntrega(nota), "btn-nf-assinatura");
    }));

    $("nomeAssinatura").value = "";

    $("cpfAssinatura").value = "";

    avisoAssinatura("");

    $("painelAssinatura").hidden = false;

    document.body.classList.add("assinatura-aberta");

    ajustarPainelAoTeclado();

    $("painelAssinatura").querySelector(".assinatura-caixa").scrollTop = 0;

    // o quadro só tem tamanho depois de aparecer
    prepararQuadroAssinatura();
}


// o painel ocupa só a parte da tela que o teclado deixa (no iPhone, a página não encolhe sozinha)
function ajustarPainelAoTeclado(){

    const painel = $("painelAssinatura");

    const visivel = window.visualViewport;

    if(!visivel || painel.hidden) return;

    painel.style.height = `${Math.round(visivel.height)}px`;

    painel.style.top = `${Math.round(visivel.offsetTop)}px`;
}


// o Enter do teclado: o próximo campo; no último, fecha o teclado e mostra o quadro
function proximoCampoAssinatura(evento){

    if(evento.key !== "Enter") return;

    evento.preventDefault();

    const campos = ["numeroNfAssinatura", "nomeAssinatura", "cpfAssinatura"].map(id => $(id)).filter(campo => !campo.closest("[hidden]"));

    const proximo = campos[campos.indexOf(evento.target) + 1];

    if(proximo) return proximo.focus();

    evento.target.blur();

    $("quadroAssinatura").scrollIntoView({ block: "center", behavior: "smooth" });
}


function fecharAssinatura(){

    if(salvandoAssinatura) return;

    $("painelAssinatura").hidden = true;

    document.body.classList.remove("assinatura-aberta");

    entregaAssinatura = null;

    // o GPS desliga no tempo de sempre e a NF que ainda abria fica de fora
    ouvintesLocalizacao.delete(mostrarLocalAssinatura);

    soltarLocalizacao();

    esquecerNfsAssinatura();
}


// ======================================
// O QUADRO (ASSINAR COM O DEDO)
// ======================================

// limpa e acerta o tamanho (nítido na tela do celular, que tem mais pontos por pixel)
function prepararQuadroAssinatura(){

    const quadro = $("quadroAssinatura");

    const escala = window.devicePixelRatio || 1;

    const caixa = quadro.getBoundingClientRect();

    larguraQuadroAssinatura = caixa.width;

    quadro.width = Math.max(1, Math.round(caixa.width * escala));

    quadro.height = Math.max(1, Math.round(caixa.height * escala));

    const contexto = quadro.getContext("2d");

    contexto.setTransform(escala, 0, 0, escala, 0, 0);

    contexto.lineWidth = 2.5;

    contexto.lineCap = "round";

    contexto.lineJoin = "round";

    contexto.strokeStyle = "#0f172a";

    tracosAssinatura = 0;

    assinaturaRecortada = null;

    $("painelAssinatura").classList.remove("assinado");

    desenharPreviasNf();
}


function limparAssinatura(){

    prepararQuadroAssinatura();

    avisoAssinatura("");
}


function pontoAssinatura(evento){

    const caixa = $("quadroAssinatura").getBoundingClientRect();

    return [evento.clientX - caixa.left, evento.clientY - caixa.top];
}


function comecarTraco(evento){

    evento.preventDefault();

    // o preventDefault segura o foco no campo: o teclado ficaria aberto em cima do quadro
    if(document.activeElement?.matches?.("input, textarea")) document.activeElement.blur();

    const quadro = $("quadroAssinatura");

    quadro.setPointerCapture?.(evento.pointerId);

    const contexto = quadro.getContext("2d");

    const [x, y] = pontoAssinatura(evento);

    // um toque só já deixa um ponto
    contexto.beginPath();

    contexto.moveTo(x, y);

    contexto.lineTo(x + 0.1, y + 0.1);

    contexto.stroke();

    desenhandoAssinatura = true;

    tracosAssinatura++;

    $("painelAssinatura").classList.add("assinado");

    // o "Falta a assinatura" já foi resolvido
    if($("avisoAssinatura").classList.contains("erro")) avisoAssinatura("");
}


function continuarTraco(evento){

    if(!desenhandoAssinatura) return;

    evento.preventDefault();

    const contexto = $("quadroAssinatura").getContext("2d");

    // os pontos que o celular juntou num evento só: o traço fica liso
    const juntos = evento.getCoalescedEvents?.();

    const pontos = (juntos?.length ? juntos : [evento]).map(pontoAssinatura);

    pontos.forEach(([x, y]) => contexto.lineTo(x, y));

    contexto.stroke();

    const [x, y] = pontos[pontos.length - 1];

    contexto.beginPath();

    contexto.moveTo(x, y);
}


// acabou o traço: a NF do painel mostra a assinatura como vai ficar no canhoto
function terminarTraco(){

    if(!desenhandoAssinatura) return;

    desenhandoAssinatura = false;

    assinaturaRecortada = recorteAssinatura($("quadroAssinatura"));

    desenharPreviasNf();
}


async function salvarAssinatura(){

    const entrega = entregaAssinatura;

    if(!entrega || salvandoAssinatura) return;

    const nome = $("nomeAssinatura").value.trim();

    const cpf = $("cpfAssinatura").value.trim();

    const numeros = numerosDoCanhoto();

    if(!numeros.length){

        avisoAssinatura("Escreva o número da NF de remessa (está na nota que foi junto).", true);

        $("numeroNfAssinatura").focus();

        return;
    }

    if(!nome){

        avisoAssinatura("Escreva o nome de quem recebeu.", true);

        $("nomeAssinatura").focus();

        return;
    }

    if(cpf && !cpfValido(cpf)){

        avisoAssinatura("O CPF não confere: confira os números (ou deixe em branco).", true);

        $("cpfAssinatura").focus();

        return;
    }

    if(!tracosAssinatura) return avisoAssinatura("Falta a assinatura: o cliente assina com o dedo no quadro branco.", true);

    const id = Number(entrega.id);

    salvandoAssinatura = true;

    $("btnSalvarAssinatura").disabled = true;

    try{

        // a NF costuma estar aberta e a localização pronta (os dois começam quando o painel abre)
        avisoAssinatura("Preparando a NF...");

        const nfs = await nfsAssinatura;

        // sem a localização pronta: a contagem até desistir dela
        const posicao = await localizacaoAgora(contagemGpsAssinatura);

        // o Local aproximado do carimbo: a rua, o bairro e a cidade (motorista-endereco.js)
        if(!posicao.erro) avisoAssinatura("Procurando o endereço...");

        const local = await localComEndereco(posicao);

        const dados = dadosDoCanhoto();

        const imagens = [];

        for(const canvas of imagensDoCanhoto(entrega, numeros, dados, local, nfs)) imagens.push(await blobDoCanvas(canvas, "image/jpeg", QUALIDADE_CANHOTO));

        avisoAssinatura("Enviando...");

        // uma por NF: sem internet, todas ficam guardadas (o resultado é o da última)
        let resultado = "";

        for(const imagem of imagens) resultado = await enviarOuGuardarCanhoto(id, imagem);

        salvandoAssinatura = false;

        fecharAssinatura();

        mostrarToast(
            resultado === "guardada"
                ? "Sem internet: a assinatura ficou guardada no celular e sobe sozinha quando tiver sinal"
                : "Assinatura salva: está no 📝 Canhoto assinado",
            resultado === "guardada"
        );

    }catch(erro){

        console.error("[motorista] Falha ao salvar a assinatura:", erro);

        avisoAssinatura(mensagemErroFoto(erro), true);

    }finally{

        salvandoAssinatura = false;

        $("btnSalvarAssinatura").disabled = false;
    }
}


// o quadro, o Esc e o celular girado
(function prepararPainelAssinatura(){

    const quadro = $("quadroAssinatura");

    if(!quadro) return;

    quadro.addEventListener("pointerdown", comecarTraco);

    quadro.addEventListener("pointermove", continuarTraco);

    ["pointerup", "pointercancel", "pointerleave"].forEach(nome => quadro.addEventListener(nome, terminarTraco));

    document.addEventListener("keydown", evento => {

        if(evento.key === "Escape" && !$("painelAssinatura").hidden) fecharAssinatura();
    });

    // os pontos e o traço do CPF entram sozinhos (cpf.js)
    $("cpfAssinatura").addEventListener("input", mascararCampoCpf);

    ["numeroNfAssinatura", "nomeAssinatura", "cpfAssinatura"].forEach(id => {

        $(id).addEventListener("keydown", proximoCampoAssinatura);

        // escreveu: o aviso de erro já foi resolvido (ou vai ser de novo no Salvar); a NF do painel
        // mostra o nome e o CPF
        $(id).addEventListener("input", () => {

            if($("avisoAssinatura").classList.contains("erro")) avisoAssinatura("");

            desenharPreviasNf();
        });
    });

    // o número escrito aparece no texto do recebimento
    $("numeroNfAssinatura").addEventListener("input", mostrarTextoAssinatura);

    window.visualViewport?.addEventListener("resize", ajustarPainelAoTeclado);

    window.visualViewport?.addEventListener("scroll", ajustarPainelAoTeclado);

    // o teclado que abre só muda a altura: a largura mudou muito é porque girou (pouco é a barra de
    // rolagem do computador)
    window.addEventListener("resize", () => {

        if($("painelAssinatura").hidden || Math.abs(quadro.getBoundingClientRect().width - larguraQuadroAssinatura) < 40) return;

        const tinha = tracosAssinatura > 0;

        prepararQuadroAssinatura();

        if(tinha) avisoAssinatura("A tela girou: assine de novo.", true);
    });

})();
