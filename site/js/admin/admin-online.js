// ======================================
// ADMIN - ONLINE AGORA
// ======================================
// Painel "Online agora": quem está com o sistema aberto, em qual página e se está usando, parado ou
// em segundo plano, e embaixo o aparelho: o nome que o admin deu no 📱 Aparelhos com o código (mais
// de uma pessoa no mesmo login: diz quem é), o tipo (celular/tablet/computador, marca, navegador) e
// a cidade aproximada (o texto vem de textoAparelhoOnline, em presenca.js). O nome abre o Histórico
// de uso da pessoa (admin-uso.js).
//
// Painel com quem está com o sistema aberto, em qual página e se está usando
// (presenca.js manda esses dados). Atualiza sozinho. Quem não aparece está com o
// sistema fechado; o que cada um fez fica no Histórico de uso (uso-registro.js).

const TEXTO_ESTADO_ONLINE = {
    usando: "usando agora",
    parado: "parado",
    oculto: "em segundo plano"
};

// ordem na lista e na bolinha: quem está usando vem primeiro
const ORDEM_ESTADO_ONLINE = ["usando", "parado", "oculto"];


// o nome da página no cadastro (paginas.js), sem o " (ver)"
function nomePaginaOnline(pagina){

    const info = PAGINAS_INFO.find(item => item.acesso === pagina);

    return info ? info.nome.replace(" (ver)", "") : pagina;
}


// "há 12 min", "há 2 h". Quem está usando não precisa de tempo.
function tempoOnline(desde){

    const minutos = Math.floor(Math.max(0, Date.now() - desde) / 60000);

    if(minutos < 1) return "há menos de 1 min";

    if(minutos < 60) return `há ${minutos} min`;

    return `há ${Math.floor(minutos / 60)} h ${minutos % 60} min`;
}


function textoAbaOnline(aba){

    const estado = TEXTO_ESTADO_ONLINE[aba.estado] || aba.estado;

    return aba.estado === "usando"
        ? `${nomePaginaOnline(aba.pagina)}: ${estado}`
        : `${nomePaginaOnline(aba.pagina)}: ${estado} ${tempoOnline(aba.desde)}`;
}


// o aparelho de uma aba: o nome do 📱 Aparelhos (admin-aparelhos.js; sem nome, "Aparelho") e o
// código, na frente do tipo e da cidade. Aba de versão antiga (sem o código): só o tipo e a cidade
function textoAparelhoDaAbaOnline(id, aba){

    const texto = textoAparelhoOnline(aba);

    const codigo = String(aba.codigoAparelho || "");

    if(!codigo) return texto;

    const nome = aparelhosAdmin.find(item => item.usuario === id && codigoAparelhoAdmin(item) === codigo)?.nome;

    return [nome ? `${nome} · ${codigo}` : `Aparelho ${codigo}`, texto].filter(Boolean).join(" · ");
}


// [{ id, nome, estado, abas }], uma linha por pessoa (pode ter várias abas abertas
// ou estar em mais de um computador)
function pessoasOnline(){

    const estado = canalPresenca ? canalPresenca.presenceState() : {};

    const posicao = (aba) => ORDEM_ESTADO_ONLINE.indexOf(aba.estado);

    return Object.entries(estado)
        .map(([id, abas]) => {

            const ordenadas =
                abas.slice().sort((a, b) => posicao(a) - posicao(b));

            const perfil = perfisAdmin.find(item => item.id === id);

            return {
                id,
                perfil: !!perfil,
                nome: perfil ? (usuarioDoLogin(perfil.email) || id) : "Usuário não identificado",
                estado: ordenadas[0].estado,
                abas: ordenadas
            };
        })
        .sort((a, b) =>
            (
                ORDEM_ESTADO_ONLINE.indexOf(a.estado) -
                ORDEM_ESTADO_ONLINE.indexOf(b.estado)
            ) ||
            a.nome.localeCompare(b.nome)
        );
}


function desenharUsuariosOnline(){

    const pessoas = pessoasOnline();

    const usando =
        pessoas.filter(pessoa => pessoa.estado === "usando").length;

    $("tituloOnline").innerText =
        pessoas.length
            ? `Online agora: ${pessoas.length} (${usando} usando)`
            : "Online agora: conectando...";

    const lista = $("listaOnline");

    lista.innerHTML = "";

    pessoas.forEach(pessoa => {

        const linha = document.createElement("li");

        linha.className = `online-linha online-${pessoa.estado}`;

        // o nome abre o Histórico de uso da pessoa (admin-uso.js)
        const nome =
            pessoa.perfil
                ? botaoUsuarioUso(pessoa.id, pessoa.nome)
                : criar("strong", "", pessoa.nome);

        const abas = document.createElement("span");

        abas.textContent = pessoa.abas.map(textoAbaOnline).join(" · ");

        linha.append(nome, abas);

        // um por aparelho (várias abas no mesmo computador aparecem uma vez)
        const aparelhos =
            [...new Set(pessoa.abas.map(aba => textoAparelhoDaAbaOnline(pessoa.id, aba)).filter(Boolean))];

        if(aparelhos.length){

            linha.appendChild(criar("small", "online-aparelho", aparelhos.join(" | ")));
        }

        lista.appendChild(linha);
    });
}
