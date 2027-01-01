// ======================================
// VIAGENS DA TRANSPORTADORA - TABELA DE FRETES (EQUIPAMENTOS)
// ======================================
// O 🚚 Equipamentos da 💲 Tabela de fretes: quais máquinas aparecem na tabela, uma caixa para cada
// máquina das tabelas de todas as transportadoras (e as do ＋ Modelo). Sem escolha, vem ligada a que
// tem valor na tabela e desligada a que só tem NÃO CARREGA; a que não tem nada vem ligada se cabe em
// algum veículo da transportadora, pelas medidas de cada versão no folder (o modelo com uma versão
// que cabe, carrega), ou se não dá para saber (veículos sem as medidas no cadastro). Cada uma diz o
// que a conta deu (carrega, carrega 1 de 3 versões ou não carrega; em amarelo a que tem valor mas não
// cabe). Desligar põe NÃO CARREGA em todas as cidades (vai no 💾 Salvar, e as Propostas mostram que
// não carrega); ligar de novo volta ao valor do banco.
//
// A escolha fica na memória enquanto a página está aberta (o "Ver como" e o Descartar voltam ao
// padrão); no banco ficam só os NÃO CARREGA.


// as máquinas que podem entrar: as das tabelas de todas, as desta e as do ＋ Modelo
function candidatosFretes(){

    const tabela = fretesViagens.tabela;

    return ordenarModelosFrete([...tabela.sugestoesModelos, ...tabela.modelos, ...extrasFretes.modelos]);
}


function modeloLigadoFretes(modelo){

    return escolhasFretes.has(modelo)
        ? escolhasFretes.get(modelo)
        : padraoModeloFretes(fretesViagens.tabela, fretesViagens.carga, modelo);
}


// liga ou desliga, sem desenhar. Ligar: o NÃO CARREGA digitado sai (volta o valor do banco).
// Desligar: sai o que foi digitado e, se vinha ligada pelo banco, NÃO CARREGA nas cidades em que o
// banco ainda não diz isso (vai no 💾 Salvar). Devolve em quantas cidades pôs o NÃO CARREGA
function ligarModeloFretes(modelo, ligar){

    const { tabela, carga } = fretesViagens;

    // (o padrão sai do banco: a escolha de antes não conta)
    const padrao = padraoModeloFretes(tabela, carga, modelo);

    escolhasFretes.set(modelo, ligar);

    const comeco = `${modelo}|`;

    [...rascunhoFretes].forEach(([chave, texto]) => {

        if(chave.startsWith(comeco) && (!ligar || naoCarregaFrete(texto))) rascunhoFretes.delete(chave);
    });

    if(ligar || !padrao) return 0;

    const cidades = cidadesFretes().filter(cidade => !naoCarregaFrete(tabela.valores.get(chaveFrete(modelo, cidade))));

    cidades.forEach(cidade => rascunhoFretes.set(chaveFrete(modelo, cidade), NAO_CARREGA_FRETE));

    return cidades.length;
}


// a caixa tocada no painel
function mudarEquipamentoFretes(modelo, ligar){

    if(!fretesViagens?.transportadora) return;

    const cidades = ligarModeloFretes(modelo, ligar);

    desenharFretesViagens();

    if(cidades) mostrarToast(`${modelo} desligado: NÃO CARREGA em ${cidades === 1 ? "1 cidade" : `${cidades} cidades`}. Vale depois do 💾 Salvar`);
}


function alternarEquipamentosFretes(){

    const painel = $("painelEquipamentosFretes");

    painel.hidden = !painel.hidden;

    $("btnEquipamentosFretes").setAttribute("aria-expanded", String(!painel.hidden));

    desenharEquipamentosFretes();
}


function fecharEquipamentosFretes(){

    $("painelEquipamentosFretes").hidden = true;

    $("btnEquipamentosFretes").setAttribute("aria-expanded", "false");
}


// o botão (quantas ligadas) e, aberto, o painel (a caixa com o cursor continua com ele)
function desenharEquipamentosFretes(){

    if(!fretesViagens?.transportadora) return;

    const candidatos = candidatosFretes();

    const ligados = new Set(candidatos.filter(modeloLigadoFretes));

    $("btnEquipamentosFretes").textContent = `🚚 Equipamentos (${ligados.size} de ${candidatos.length}) ▾`;

    if($("painelEquipamentosFretes").hidden) return;

    const lista = $("listaEquipamentosFretes");

    const focado = lista.contains(document.activeElement) ? document.activeElement.dataset.modelo : "";

    $("notaEquipamentosFretes").textContent = notaEquipamentosFretes(candidatos, ligados);

    lista.replaceChildren(...candidatos.map(modelo => opcaoEquipamentoFretes(modelo, ligados.has(modelo))));

    if(focado) lista.querySelector(`input[data-modelo="${CSS.escape(focado)}"]`)?.focus();
}


// [caixa] o modelo e, embaixo, o que a conta dos veículos deu
function opcaoEquipamentoFretes(modelo, ligado){

    const conta = contaCargaFretes(fretesViagens.carga, modelo);

    // com valor na tabela, mas não cabe nos veículos: em amarelo (desligue, se ela não carrega)
    const confere = ligado && !!conta && !conta.cabem;

    const rotulo = criar("label", `opcao-equipamento-fretes${confere ? " confere-equipamento-fretes" : ""}`);

    const caixa = criar("input");

    caixa.type = "checkbox";

    caixa.checked = ligado;

    caixa.dataset.modelo = modelo;

    caixa.addEventListener("change", () => mudarEquipamentoFretes(modelo, caixa.checked));

    const textos = criar("span", "textos-equipamento-fretes");

    textos.appendChild(criar("span", "nome-equipamento-fretes", modelo));

    const dica = [textoCargaFretes(conta), soNaoCarregaFretes(modelo) ? "só NC na tabela" : ""].filter(Boolean).join(" · ");

    if(dica) textos.appendChild(criar("span", "dica-equipamento-fretes", dica));

    rotulo.append(caixa, textos);

    return rotulo;
}


// o banco tem o modelo, só com NÃO CARREGA
function soNaoCarregaFretes(modelo){

    const valores = valoresDoModeloFretes(fretesViagens.tabela, modelo);

    return valores.length > 0 && valores.every(naoCarregaFrete);
}


// o que o painel explica em cima: sem veículo ou sem as medidas, não dá para saber quem carrega; com
// só parte dos veículos medidos, a conta vai só com eles (quem cadastra é a W Rental, em Transportadoras)
function notaEquipamentosFretes(candidatos, ligados){

    const { transportadora, carga } = fretesViagens;

    const partes = ["Só as ligadas aparecem na tabela. Desligar põe NÃO CARREGA em todas as cidades (vale depois do 💾 Salvar)."];

    if(!carga) return partes[0];

    const cadastrar = (oQue) => adminNaPaginaViagens ? `Cadastre ${oQue} na página Transportadoras.` : `Peça à W Rental para cadastrar ${oQue}.`;

    const medidos = carga.veiculos.length;

    if(!carga.cadastrados){

        partes.push(`A ${transportadora.nome} não tem veículo no cadastro: não dá para saber quais máquinas ela carrega. ${cadastrar("os veículos e as medidas")}`);

    }else if(!medidos){

        partes.push(`Os veículos da ${transportadora.nome} estão sem as medidas no cadastro: não dá para saber quais máquinas ela carrega. ${cadastrar("as medidas")}`);

    }else{

        partes.push(`O 🚚 diz se a máquina cabe em algum veículo da ${transportadora.nome}, pelas medidas do folder.`);

        if(medidos < carga.cadastrados){

            const um = medidos === 1;

            partes.push(`Só ${medidos} dos ${carga.cadastrados} veículos ${um ? "tem" : "têm"} as medidas, e a conta vai só com ${um ? "ele" : "eles"}. ${cadastrar("as dos outros")}`);
        }

        if(candidatos.some(modelo => ligados.has(modelo) && contaCargaFretes(carga, modelo)?.cabem === 0)){

            partes.push("Em amarelo: tem valor na tabela, mas não cabe (desligue, se ela não carrega).");
        }
    }

    return partes.join(" ");
}
