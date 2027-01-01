// ======================================
// VIAGENS DA TRANSPORTADORA - TABELA DE FRETES (TELA)
// ======================================
// As três abas da Viagens (🛣️ Viagens do mês, 📄 Ordens de compra e 💲 Tabela de fretes; o #ocs e o
// #fretes no endereço abrem nas delas) e a tabela de fretes da transportadora: as máquinas nas linhas (só as ligadas no 🚚
// Equipamentos, viagens-fretes-equipamentos.js), as cidades nas colunas (o cabeçalho e a 1ª coluna
// ficam parados ao rolar) e cada valor num campo. Digitar muda (350, 350,50 ou
// R$ 1.234,5; NC = não carrega; vazio tira o valor): o que mudou fica amarelo, com o valor de antes no
// título, e o inválido, vermelho; Enter e as setas para cima e para baixo andam entre as máquinas. A
// Cidade mostra uma só (no celular abre na 1ª), com o botão NC em cada máquina (o teclado de número do
// celular não tem letra). Embaixo, a barra do 💾 Salvar (quantos mudaram) com o Descartar. Os avisos:
// carregando, falha, falta o SQL, login sem transportadora, admin sem escolher, nenhuma máquina
// ligada e a tabela ainda vazia.
// Nada entra como HTML.


// aba (o data-arg do botão) -> a parte da página
const PARTES_ABAS_VIAGENS = { viagens: "parteViagens", ocs: "parteOcs", fretes: "parteFretes" };

// "viagens" | "ocs" | "fretes"
let abaViagens = "viagens";

// a cidade da Cidade ("" = todas); null = ainda não escolheu (o celular abre na 1ª)
let cidadeFretes = null;


function mostrarAbaViagens(aba){

    abaViagens = PARTES_ABAS_VIAGENS[aba] ? aba : "viagens";

    Object.entries(PARTES_ABAS_VIAGENS).forEach(([qual, parte]) => { $(parte).hidden = qual !== abaViagens; });

    document.querySelectorAll(".aba-viagens").forEach(botao => {

        const ativa = botao.dataset.arg === abaViagens;

        botao.classList.toggle("ativa", ativa);

        botao.setAttribute("aria-pressed", String(ativa));
    });

    // o endereço lembra a aba: recarregar a página volta nela
    history.replaceState(null, "", abaViagens !== "viagens" ? `#${abaViagens}` : location.pathname + location.search);

    // as OCs vêm junto com as viagens: aqui, só de novo depois de uma falha
    if(abaViagens === "ocs" && situacaoOcs === "erro") carregarOcsViagens();

    // a 1ª vez (ou de novo, depois de uma falha)
    if(abaViagens === "fretes" && !fretesViagens && situacaoFretes !== "carregando") carregarFretesViagens();

    else desenharFretesViagens();
}


function cidadesFretes(){

    return ordenarCidadesFrete([...fretesViagens.tabela.cidades, ...extrasFretes.cidades]);
}


// as máquinas da tabela: as ligadas no 🚚 Equipamentos
function modelosFretes(){

    return candidatosFretes().filter(modeloLigadoFretes);
}


function cidadesNaTelaFretes(){

    return cidadeFretes ? [cidadeFretes] : cidadesFretes();
}


// o aviso no lugar da tabela ([texto, classe]) ou null
function avisoFretes(){

    if(situacaoFretes === "sem-sql"){

        return ["Falta rodar no Supabase o SQL da tabela de fretes da transportadora (funções fretes_da_transportadora e salvar_fretes_transportadora).", "aviso-erro"];
    }

    if(!fretesViagens){

        return situacaoFretes === "erro"
            ? ["Não deu para carregar a tabela de fretes. Confira a internet e toque em 💲 Tabela de fretes de novo.", "aviso-erro"]
            : ["Carregando a tabela de fretes...", ""];
    }

    if(!fretesViagens.transportadora){

        return [
            adminNaPaginaViagens
                ? "Escolha uma transportadora acima para ver a tabela de fretes dela."
                : "Este login ainda não está ligado a uma transportadora. Peça à W Rental para escolher a sua na página Admin.",
            ""
        ];
    }

    const nome = fretesViagens.transportadora.nome;

    if(!modelosFretes().length){

        return [
            candidatosFretes().length
                ? `Nenhuma máquina ligada: ligue no 🚚 Equipamentos as que a ${nome} carrega.`
                : "Nenhuma máquina na tabela ainda: ponha com ＋ Modelo.",
            "aviso-vazia-fretes"
        ];
    }

    if(fretesViagens.tabela.vazia){

        const pelosVeiculos = !!fretesViagens.carga?.veiculos.length;

        return [
            `A tabela de fretes da ${nome} ainda está vazia: preencha o valor de cada máquina para cada cidade e toque em 💾 Salvar. ${pelosVeiculos ? "As cidades são as das tabelas das outras transportadoras, e as máquinas, as que cabem nos veículos dela" : "As máquinas e as cidades são as das tabelas das outras transportadoras"} (o 🚚 Equipamentos liga e desliga as máquinas; ＋ Cidade e ＋ Modelo põem outras).`,
            "aviso-vazia-fretes"
        ];
    }

    return null;
}


function desenharFretesViagens(){

    if(abaViagens !== "fretes") return;

    const aviso = avisoFretes();

    $("avisoFretes").replaceChildren(...(aviso ? [avisoViagens(...aviso)] : []));

    const pronta = !!fretesViagens?.transportadora;

    $("barraFretes").hidden = !pronta;

    $("rolaFretes").hidden = !pronta;

    if(!pronta){

        fecharFormFretes();

        fecharEquipamentosFretes();

        $("tabelaFretes").replaceChildren();

    }else{

        desenharCidadesFretes();

        desenharTabelaFretes();

        desenharEquipamentosFretes();
    }

    desenharBarraSalvarFretes();
}


function desenharCidadesFretes(){

    const cidades = cidadesFretes();

    if(cidadeFretes === null) cidadeFretes = window.matchMedia(TELA_CELULAR_VIAGENS).matches ? (cidades[0] || "") : "";

    if(cidadeFretes && !cidades.includes(cidadeFretes)) cidadeFretes = "";

    const todas = criar("option", "", `Todas (${cidades.length})`);

    todas.value = "";

    $("cidadeFretes").replaceChildren(todas, ...cidades.map(cidade => {

        const opcao = criar("option", "", cidade);

        opcao.value = cidade;

        return opcao;
    }));

    $("cidadeFretes").value = cidadeFretes;
}


function desenharTabelaFretes(){

    const cidades = cidadesNaTelaFretes();

    // uma cidade só: o botão NC em cada máquina
    const uma = !!cidadeFretes;

    const tabela = $("tabelaFretes");

    tabela.classList.toggle("uma-cidade", uma);

    const cabecalho = criar("tr");

    [["Máquina", "canto-fretes"], ...cidades.map(cidade => [cidade, "cidade-fretes"])].forEach(([texto, classe]) => {

        const titulo = criar("th", classe, texto);

        titulo.scope = "col";

        cabecalho.appendChild(titulo);
    });

    const corpo = criar("tbody");

    modelosFretes().forEach(modelo => {

        const linha = criar("tr");

        const titulo = criar("th", "modelo-fretes", modelo);

        titulo.scope = "row";

        linha.appendChild(titulo);

        cidades.forEach(cidade => linha.appendChild(celulaFretes(modelo, cidade, uma)));

        corpo.appendChild(linha);
    });

    const cabeca = criar("thead");

    cabeca.appendChild(cabecalho);

    tabela.replaceChildren(cabeca, corpo);
}


function celulaFretes(modelo, cidade, comBotaoNc){

    const chave = chaveFrete(modelo, cidade);

    const celula = criar("td", "celula-fretes");

    const campo = criar("input", "valor-fretes");

    campo.type = "text";

    campo.inputMode = "decimal";

    campo.autocomplete = "off";

    campo.dataset.chave = chave;

    campo.setAttribute("aria-label", `${modelo} em ${cidade}`);

    campo.value = textoCelulaFrete(valorAtualFrete(fretesViagens.tabela, rascunhoFretes, chave));

    celula.appendChild(campo);

    if(comBotaoNc){

        const botao = criar("button", "nc-fretes", SIGLA_NAO_CARREGA);

        botao.type = "button";

        botao.dataset.chave = chave;

        botao.title = "Não carrega";

        botao.setAttribute("aria-label", `${modelo} em ${cidade}: não carrega`);

        celula.appendChild(botao);
    }

    marcarCelulaFretes(campo);

    return celula;
}


// amarelo o que mudou (o de antes no título), vermelho o inválido, cinza o NÃO CARREGA
function marcarCelulaFretes(campo){

    const chave = campo.dataset.chave;

    const original = fretesViagens.tabela.valores.get(chave) || "";

    const lido = lerValorFrete(valorAtualFrete(fretesViagens.tabela, rascunhoFretes, chave));

    const mudou = !lido.erro && lido.valor !== original;

    const celula = campo.parentElement;

    celula.classList.toggle("mudou", mudou);

    celula.classList.toggle("invalido", !!lido.erro);

    celula.classList.toggle("nao-carrega", lido.valor === NAO_CARREGA_FRETE);

    campo.setAttribute("aria-invalid", String(!!lido.erro));

    campo.title = lido.erro
        ? "Valor inválido: só o número (350 ou 350,50), NC para não carrega ou vazio para tirar"
        : mudou ? `Antes: ${textoValorFrete(original)}` : "";

    celula.querySelector(".nc-fretes")?.setAttribute("aria-pressed", String(lido.valor === NAO_CARREGA_FRETE));
}


function campoFretes(chave){

    return $("tabelaFretes").querySelector(`.valor-fretes[data-chave="${CSS.escape(chave)}"]`);
}


// a cada letra: o rascunho (o que voltou a ser o do banco sai dele), a célula e a barra
function digitarFretes(campo){

    const chave = campo.dataset.chave;

    const lido = lerValorFrete(campo.value);

    if(!lido.erro && lido.valor === (fretesViagens.tabela.valores.get(chave) || "")) rascunhoFretes.delete(chave);

    else rascunhoFretes.set(chave, campo.value);

    marcarCelulaFretes(campo);

    desenharBarraSalvarFretes();
}


// ao sair do campo: o valor como vai para o banco ("nc" vira NC, "R$ 1.234,5" vira 1234,50)
function arrumarCampoFretes(campo){

    const lido = lerValorFrete(campo.value);

    if(lido.erro) return;

    campo.value = textoCelulaFrete(lido.valor);

    if(rascunhoFretes.has(campo.dataset.chave)) rascunhoFretes.set(campo.dataset.chave, lido.valor);

    marcarCelulaFretes(campo);
}


// Enter e ↓ descem para a máquina de baixo, Shift+Enter e ↑ sobem (na mesma cidade)
function andarFretes(campo, evento){

    const passo =
        evento.key === "ArrowDown" || (evento.key === "Enter" && !evento.shiftKey) ? 1
            : evento.key === "ArrowUp" || (evento.key === "Enter" && evento.shiftKey) ? -1 : 0;

    if(!passo) return;

    evento.preventDefault();

    const celula = campo.parentElement;

    const linha = celula.parentElement;

    const outra = passo > 0 ? linha.nextElementSibling : linha.previousElementSibling;

    const destino = outra?.children[[...linha.children].indexOf(celula)]?.querySelector(".valor-fretes");

    if(!destino) return;

    destino.focus();

    destino.select();
}


// o botão NC: liga o NÃO CARREGA ou volta ao valor do banco (vazio, se lá também não carrega)
function alternarNaoCarregaFretes(chave){

    const campo = campoFretes(chave);

    if(!campo) return;

    const original = fretesViagens.tabela.valores.get(chave) || "";

    campo.value = lerValorFrete(campo.value).valor === NAO_CARREGA_FRETE
        ? (original === NAO_CARREGA_FRETE ? "" : original)
        : SIGLA_NAO_CARREGA;

    digitarFretes(campo);

    arrumarCampoFretes(campo);
}


// quantos mudaram e quantos estão errados; some sem nada para salvar
function desenharBarraSalvarFretes(){

    const barra = $("salvarFretes");

    if(abaViagens !== "fretes" || !fretesViagens?.transportadora){

        barra.hidden = true;

        return;
    }

    const { mudancas, invalidas } = mudancasFretes(fretesViagens.tabela, rascunhoFretes);

    barra.hidden = !mudancas.length && !invalidas.length;

    const partes = [];

    if(mudancas.length) partes.push(`${textoQuantosValoresFretes(mudancas.length)} ainda sem salvar`);

    if(invalidas.length) partes.push(`⚠️ ${invalidas.length === 1 ? "1 inválido" : `${invalidas.length} inválidos`}`);

    $("textoSalvarFretes").textContent = partes.join(" · ");

    $("btnSalvarFretes").disabled = salvandoFretes;

    $("btnSalvarFretes").textContent = salvandoFretes ? "Salvando..." : "💾 Salvar";
}


// as escutas da tabela e do formulário da barra (chamada pelo viagens-init.js, com tudo carregado) e a
// aba do endereço
function prepararFretesViagens(){

    const tabela = $("tabelaFretes");

    // (tirar da tela o campo com o cursor dispara o change: sem a tabela, não há o que fazer)
    const campoDe = (evento) => fretesViagens?.transportadora ? evento.target.closest?.(".valor-fretes") : null;

    tabela.addEventListener("input", evento => { if(campoDe(evento)) digitarFretes(campoDe(evento)); });

    tabela.addEventListener("change", evento => { if(campoDe(evento)) arrumarCampoFretes(campoDe(evento)); });

    tabela.addEventListener("keydown", evento => { if(campoDe(evento)) andarFretes(campoDe(evento), evento); });

    tabela.addEventListener("click", evento => {

        const botao = evento.target.closest?.(".nc-fretes");

        if(botao && fretesViagens?.transportadora) alternarNaoCarregaFretes(botao.dataset.chave);
    });

    $("campoFormFretes").addEventListener("keydown", evento => {

        if(evento.key === "Enter"){

            evento.preventDefault();

            confirmarFormFretes();
        }

        if(evento.key === "Escape") fecharFormFretes();
    });

    // sair ou recarregar a página com valor não salvo ou conferindo uma OC: o navegador pergunta
    window.addEventListener("beforeunload", evento => {

        if(!temMudancasFretes() && !temConferenciaOc()) return;

        evento.preventDefault();

        evento.returnValue = "";
    });

    if(["#fretes", "#ocs"].includes(location.hash)) mostrarAbaViagens(location.hash.slice(1));
}
