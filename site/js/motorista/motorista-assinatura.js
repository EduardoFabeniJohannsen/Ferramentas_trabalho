// ======================================
// MINHAS ENTREGAS - ASSINATURA NA TELA
// ======================================
// O ✍️ Assinar na tela do cartão (nos tipos com NF de remessa, menos a cancelada), para quando não há caneta no local: o cliente confere a NF (o 📄 que o escritório pôs no 📷 da agenda aparece no painel, já com a assinatura no canhoto enquanto ele assina: motorista-nf-canhoto.js), escreve o nome e o CPF (os pontos e o traço entram sozinhos; se escrever, o CPF tem que estar certo) e assina com o dedo. Vira a NF com a assinatura, a data e a hora, o nome e o CPF carimbados no canhoto dela ou, sem a NF em PDF, um canhoto feito pelo site (motorista-canhoto.js), com o carimbo do dia, da hora e do local embaixo (motorista-carimbo.js: o GPS liga quando o painel abre, o painel diz se a localização está pronta e o Salvar espera por ela no máximo uns segundos), e entra nas fotos da entrega como 📝 Canhoto assinado. Sem internet, a imagem fica guardada no celular e sobe sozinha depois (motorista-pendentes.js). Feito para o celular: o topo e o Salvar ficam sempre à vista, com o teclado aberto também (enquanto um campo do painel está com o teclado, o painel acompanha a parte da tela que sobra; sem ele, fica com a tela inteira, também depois de girar o celular) e o Enter do teclado passa para o próximo campo. O quadro de assinar com o dedo, que guarda a assinatura quando o celular gira, fica no motorista-assinatura-quadro.js.
//
// O número da NF: o das NFs anexadas (o escritório escreve ao pôr a NF); sem nenhuma com número,
// o do agendamento (nf_remessa, que a entregas_motorista manda depois do SQL da NF); sem nenhum,
// o motorista escreve o da nota que foi junto (obrigatório).


const QUALIDADE_CANHOTO = configuracao("QUALIDADE_CANHOTO");

// a entrega do painel aberto e os números da NF que o sistema sabe (vazio: o motorista escreve)
let entregaAssinatura = null;

let numerosNfAssinatura = [];

let salvandoAssinatura = false;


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


// com o teclado aberto (um campo do painel com o foco), o painel ocupa só a parte da tela que ele
// deixa (no iPhone, a página não encolhe sozinha). Sem o teclado, o CSS dá a tela inteira: o
// tamanho que o iPhone avisa às vezes fica velho depois de girar o celular ou de fechar o teclado
// (o painel ficava mais alto que a tela ou mais para baixo, e o Salvar sumia)
function ajustarPainelAoTeclado(){

    const painel = $("painelAssinatura");

    if(painel.hidden) return;

    ajustarJanelaAoTeclado(painel, campoComTecladoNaAssinatura());
}


// a janela de tela cheia na parte da tela que o teclado deixa ou, sem ele, na tela inteira do CSS
// (o painel da assinatura e o serviço aberto, motorista-servico.js)
function ajustarJanelaAoTeclado(janela, teclado){

    const visivel = window.visualViewport;

    const comTeclado = teclado && !!visivel;

    // nunca passa do fim da tela (no meio do giro, o tamanho avisado pode ser o da tela deitada)
    const alturaTela = document.documentElement.clientHeight || window.innerHeight;

    const topo = comTeclado ? Math.max(0, Math.min(Math.round(visivel.offsetTop), alturaTela - 1)) : 0;

    janela.style.top = comTeclado ? `${topo}px` : "";

    janela.style.height = comTeclado ? `${Math.min(Math.round(visivel.height), alturaTela - topo)}px` : "";
}


// o foco está num campo do painel (no celular, com o teclado aberto)
function campoComTecladoNaAssinatura(){

    const campo = document.activeElement;

    return !!campo?.matches?.("input, textarea") && !!campo.closest("#painelAssinatura");
}


// girou o celular: o iPhone às vezes avisa antes de acabar de girar (e não avisa de novo), então
// confere outra vez depois
function ajustarPainelDepoisDoGiro(){

    ajustarPainelAoTeclado();

    [300, 800].forEach(espera => setTimeout(ajustarPainelAoTeclado, espera));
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


// o Esc, os campos, o teclado e o celular girado (o quadro: motorista-assinatura-quadro.js)
(function prepararPainelAssinatura(){

    const painel = $("painelAssinatura");

    if(!painel) return;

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

    // o teclado abre com o foco num campo e fecha quando ele sai: o painel confere na hora em que
    // entra e um pouco depois de sair (o aviso do tamanho, que vem quando o teclado acaba de fechar,
    // às vezes não vem no iPhone)
    painel.addEventListener("focusin", ajustarPainelAoTeclado);

    painel.addEventListener("focusout", () => setTimeout(ajustarPainelAoTeclado, 300));

    window.addEventListener("orientationchange", ajustarPainelDepoisDoGiro);

    screen.orientation?.addEventListener?.("change", ajustarPainelDepoisDoGiro);

})();
