// ======================================
// ADMIN - HISTÓRICO DE USO (APARELHOS)
// ======================================
// O filtro de aparelho do 📊 Histórico de uso, para separar quem usa o mesmo login: cada página aberta guarda o código do aparelho (o mesmo "Código A3F9C2" do 📱 Aparelhos; o banco tira do aparelho que mandou), e a caixa mostra o nome que o admin deu ali (sem nome, o tipo do aparelho) com o código. Com todos os usuários, a caixa lista os aparelhos com o login na frente, e escolher um abre a pessoa só com ele; a tabela diz quantos aparelhos cada login usou no período (os nomes ao parar o mouse). Num usuário, a tabela Por aparelho mostra o que foi feito em cada um (páginas abertas, tempo, cliques e o último uso) e clicar num aparelho filtra só ele (de novo, volta a todos); as páginas abertas antes de o histórico guardar o aparelho ficam em "Sem código do aparelho". O dia a dia mostra o aparelho de cada página aberta. O 📊 de cada aparelho no 📱 Aparelhos abre a pessoa só com ele, num período que chega ao último acesso dele. Sem a coluna no banco (SQL não rodado), a caixa fica desligada e avisa, e a tabela Por aparelho some.
//
// O valor da caixa é "usuário|código": o mesmo aparelho em dois logins são dois itens, como no
// 📱 Aparelhos, que dá um nome para cada um. "usuário|" é o Sem código. Os nomes vêm do
// aparelhosAdmin (admin-aparelhos.js), que chega depois do histórico e atualiza a cada 30 s:
// atualizarAparelhosUso desenha de novo só quando um nome ou código mudou.

const CAIXA_APARELHO_USO = "filtroUsoAparelho";

// o que o 📱 Aparelhos mostrou na última vez (null: ainda não chegou)
let marcaAparelhosUso = null;


function chaveAparelhoUso(visita){

    return `${visita.usuario}|${visita.codigoAparelho}`;
}


// "usuário|código" -> { usuario, codigo }
function partesAparelhoUso(valor){

    const texto = String(valor || "");

    const meio = texto.lastIndexOf("|");

    return meio < 0 ? { usuario: "", codigo: "" } : { usuario: texto.slice(0, meio), codigo: texto.slice(meio + 1) };
}


// "Celular do João · 3F2A1B": o nome do 📱 Aparelhos (sem nome, o tipo do aparelho) e o código
function nomeAparelhoUso(usuario, codigo){

    if(!codigo) return "Sem código do aparelho";

    const aparelho = aparelhosAdmin.find(item => item.usuario === usuario && codigoAparelhoAdmin(item) === codigo);

    return `${aparelho?.nome || aparelho?.aparelho || "Aparelho"} · ${codigo}`;
}


// o texto na caixa: com todos os usuários, o login na frente
function rotuloAparelhoUso(valor, email){

    const { usuario, codigo } = partesAparelhoUso(valor);

    const nome = nomeAparelhoUso(usuario, codigo);

    return $("filtroUsoUsuario").value ? nome : `${nomeUsuarioUso(usuario, email)} · ${nome}`;
}


// os aparelhos das páginas abertas: do usuário escolhido (com o Sem código) ou de todos (só os com código)
function opcoesAparelhosUso(visitas){

    const usuario = $("filtroUsoUsuario").value;

    const opcoes = new Map();

    visitas.forEach(visita => {

        if(usuario ? visita.usuario !== usuario : !visita.codigoAparelho) return;

        const valor = chaveAparelhoUso(visita);

        if(!opcoes.has(valor)) opcoes.set(valor, rotuloAparelhoUso(valor, visita.email));
    });

    return opcoes;
}


// pelo nome; o Sem código no fim. O escolhido continua na lista mesmo sem uso no período
function preencherAparelhosUso(){

    const caixa = $(CAIXA_APARELHO_USO);

    caixa.disabled = aparelhoUsoFaltando;

    if(aparelhoUsoFaltando){

        caixa.replaceChildren(new Option("Aparelho: falta o SQL no Supabase", ""));

        return;
    }

    const escolhida = caixa.value;

    const opcoes = opcoesAparelhosUso(usoSite);

    if(escolhida && !opcoes.has(escolhida)) opcoes.set(escolhida, rotuloAparelhoUso(escolhida));

    const semCodigo = (valor) => partesAparelhoUso(valor).codigo ? 0 : 1;

    const lista = [...opcoes].sort(([valorA, textoA], [valorB, textoB]) =>
        semCodigo(valorA) - semCodigo(valorB) || textoA.localeCompare(textoB, "pt-BR"));

    caixa.replaceChildren(new Option("Todos os aparelhos", ""), ...lista.map(([valor, texto]) => new Option(texto, valor)));

    caixa.value = escolhida;
}


// data-mudanca da caixa: com todos os usuários (ou outro), abre a pessoa do aparelho (busca tudo dela)
function trocarAparelhoUso(){

    const { usuario } = partesAparelhoUso($(CAIXA_APARELHO_USO).value);

    if(usuario && $("filtroUsoUsuario").value !== usuario){

        $("filtroUsoUsuario").value = usuario;

        carregarUsoSite();

        return;
    }

    desenharUsoSite();
}


// trocou o usuário: o aparelho de outro login sai do filtro
function conferirAparelhoDoUsuarioUso(){

    const caixa = $(CAIXA_APARELHO_USO);

    const { usuario } = partesAparelhoUso(caixa.value);

    if(usuario && usuario !== $("filtroUsoUsuario").value) caixa.value = "";
}


function visitasDoAparelhoUso(visitas){

    const aparelho = $(CAIXA_APARELHO_USO).value;

    return aparelho ? visitas.filter(visita => chaveAparelhoUso(visita) === aparelho) : visitas;
}


// " · Celular do João · 3F2A1B" (o aparelho escolhido, para o resumo da pessoa) ou ""
function textoAparelhoEscolhidoUso(){

    const { usuario, codigo } = partesAparelhoUso($(CAIXA_APARELHO_USO).value);

    return usuario ? ` · ${nomeAparelhoUso(usuario, codigo)}` : "";
}


// o aparelho no dia a dia: o nome e o código e, embaixo, o tipo e a cidade de quando abriu
// (página aberta antes de o histórico guardar o aparelho: só o tipo e a cidade)
function celulaAparelhoUso(visita){

    if(!visita.codigoAparelho) return criar("td", "uso-aparelho", visita.aparelho);

    const celula = criar("td", "uso-aparelho");

    celula.appendChild(criar("span", "uso-nome-aparelho", nomeAparelhoUso(visita.usuario, visita.codigoAparelho)));

    if(visita.aparelho) celula.append(visita.aparelho);

    return celula;
}


// ======================================
// QUANTOS E POR APARELHO
// ======================================

// os códigos das páginas abertas, do usado por último ao mais antigo (sem o Sem código)
function codigosAparelhosUso(visitas){

    return [...new Set(visitas.map(visita => visita.codigoAparelho).filter(Boolean))];
}


// a coluna Aparelhos de todos os usuários: quantos no período, com os nomes ao parar o mouse
function celulaQuantosAparelhosUso(item){

    const celula = criar("td", "", item.codigos.length ? String(item.codigos.length) : "—");

    if(item.codigos.length) celula.title = item.codigos.map(codigo => nomeAparelhoUso(item.id, codigo)).join("\n");

    return celula;
}


// um item por aparelho ("usuário|código"): mais tempo primeiro, o Sem código no fim
function usoPorAparelho(visitas){

    const semCodigo = (item) => item.codigo ? 0 : 1;

    return [...agruparUso(visitas, chaveAparelhoUso)]
        .map(([valor, delas]) => ({ valor, ...partesAparelhoUso(valor), ...somarUso(delas) }))
        .sort((a, b) => semCodigo(a) - semCodigo(b) || b.segundos - a.segundos || b.visitas - a.visitas);
}


function botaoAparelhoUso(item, escolhido){

    const botao = criar("button", "link-uso", nomeAparelhoUso(item.usuario, item.codigo));

    botao.type = "button";

    botao.dataset.clique = "escolherAparelhoUso";

    botao.dataset.arg = item.valor;

    botao.title = escolhido ? "Ver todos os aparelhos" : "Ver só o que foi feito neste aparelho";

    botao.setAttribute("aria-pressed", String(escolhido));

    return botao;
}


// a tabela Por aparelho da pessoa: todos os aparelhos dela no período e na página (o filtro de
// aparelho não vale aqui), com o escolhido marcado. Sem a coluna no banco, a tabela some
function desenharAparelhosDoUsuarioUso(visitas){

    $("usoPorAparelho").hidden = aparelhoUsoFaltando;

    const corpo = $("corpoUsoAparelhos");

    const aparelhos = usoPorAparelho(visitas);

    if(!aparelhos.length){

        linhaVaziaUso(corpo, 5, textoVazioUso("Nenhuma página aberta no período"));

        return;
    }

    const escolhido = $(CAIXA_APARELHO_USO).value;

    corpo.replaceChildren(...aparelhos.map(item => {

        const linha = criar("tr", item.valor === escolhido ? "aparelho-escolhido-uso" : "");

        const nome = criar("td", "col-usuario");

        nome.appendChild(botaoAparelhoUso(item, item.valor === escolhido));

        linha.append(
            nome,
            criar("td", "", item.visitas.toLocaleString("pt-BR")),
            criar("td", "", duracaoUso(item.segundos)),
            criar("td", "", item.cliques.toLocaleString("pt-BR")),
            criar("td", "", dataHoraBR(item.ultimo))
        );

        return linha;
    }));
}


// data-clique do aparelho na tabela Por aparelho: só ele; o escolhido de novo volta a todos
function escolherAparelhoUso(valor){

    const caixa = $(CAIXA_APARELHO_USO);

    caixa.value = caixa.value === valor ? "" : valor;

    desenharUsoSite();
}


// ======================================
// O 📊 DO 📱 APARELHOS
// ======================================

// o período escolhido, se já chega ao último acesso do aparelho; senão o menor que chega (os
// botões de período, do menor ao maior; nenhum chega: o maior)
function periodoQueChegaUso(ultimoAcesso){

    const ultimo = new Date(ultimoAcesso || "");

    if(Number.isNaN(ultimo.getTime())) return periodoUso;

    const chega = (periodo) => ultimo >= new Date(inicioPeriodoUso(periodo));

    if(chega(periodoUso)) return periodoUso;

    const periodos = [...document.querySelectorAll("[data-clique='escolherPeriodoUso']")].map(botao => String(botao.dataset.arg));

    return periodos.find(chega) || periodos[periodos.length - 1] || periodoUso;
}


// o 📊 de cada aparelho no 📱 Aparelhos: abre a pessoa no 📊 Histórico de uso só com ele (sem
// código ou sem a coluna no banco, a pessoa toda)
function verUsoDoAparelho(aparelho){

    const usuario = String(aparelho.usuario);

    const codigo = codigoAparelhoAdmin(aparelho);

    $("filtroUsoUsuario").value = usuario;

    if(!$("filtroUsoUsuario").value) return;

    const caixa = $(CAIXA_APARELHO_USO);

    const valor = `${usuario}|${codigo}`;

    if(codigo && !aparelhoUsoFaltando){

        if(![...caixa.options].some(opcao => opcao.value === valor)) caixa.add(new Option(nomeAparelhoUso(usuario, codigo), valor));

        caixa.value = valor;
    }

    periodoUso = periodoQueChegaUso(aparelho.ultimo_acesso);

    marcarPeriodoUso();

    verUsoDoUsuario(usuario);
}


// o 📱 Aparelhos chegou ou mudou (admin-aparelhos.js): os nomes na caixa e no dia a dia
function atualizarAparelhosUso(){

    const marca = aparelhosAdmin
        .map(item => [item.usuario, codigoAparelhoAdmin(item), item.nome || "", item.aparelho || ""].join("|"))
        .join("\n");

    if(marca === marcaAparelhosUso) return;

    marcaAparelhosUso = marca;

    desenharUsoSite();
}
