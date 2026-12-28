// Atualiza o ARQUIVOS.md a partir dos arquivos do projeto: `npm run mapa`.
// Gera a ordem dos scripts de cada página e, de cada arquivo, a descrição (o primeiro
// parágrafo do comentário do cabeçalho, logo depois do título), as linhas e as funções,
// a lista dos arquivos grandes e a das decisões do site (o cadastro do configuracoes.js,
// com os arquivos que leem cada uma). As outras seções são escritas à mão.
const fs = require("fs");
const path = require("path");
const vm = require("vm");

// limite de tamanho de um arquivo: só as linhas com código (linha em branco e
// comentário não contam)
const LIMITE_LINHAS = 300;

const contarLinhas = (texto) => texto.split(/\r?\n/).length - (texto.endsWith("\n") ? 1 : 0);


// o que sobra numa linha depois do fim de um comentário /* */ conta como código
const temCodigoDepois = (linha) => {
    const resto = linha.slice(linha.indexOf("*/") + 2).trim();
    return resto !== "" && !resto.startsWith("//");
};


// linhas com código: sem as em branco e sem as só de comentário (// ou /* */)
const contarLinhasCodigo = (texto) => {

    let comentario = false;
    let codigo = 0;

    for(const linha of texto.split(/\r?\n/).map(l => l.trim())){

        if(comentario){
            if(linha.includes("*/")){
                comentario = false;
                if(temCodigoDepois(linha)) codigo++;
            }
            continue;
        }

        if(linha === "" || linha.startsWith("//")) continue;

        if(linha.startsWith("/*")){
            if(!linha.includes("*/")) comentario = true;
            else if(temCodigoDepois(linha)) codigo++;
            continue;
        }

        codigo++;
    }

    return codigo;
};


const lerScripts = (raiz) =>
    fs.readdirSync(path.join(raiz, "js"), { recursive: true })
        // js/vendor/: bibliotecas de terceiros (Supabase, SheetJS, pdf.js), não entram no mapa
        .filter(nome => nome.endsWith(".js") && !nome.split(/[\\/]/).includes("vendor"))
        .map(nome => {
            const texto = fs.readFileSync(path.join(raiz, "js", nome), "utf8");
            return { nome: path.basename(nome), texto };
        })
        .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));


// funções de primeiro nível, na ordem do arquivo
const funcoesDoScript = (texto) =>
    [...texto.matchAll(/^(?:async\s+function\s+|function\s+|const\s+)([A-Za-z_$][\w$]*)(\s*=\s*(?:async\s*)?\(|\s*\()/gm)]
        .map(achou => achou[1]);


// descrição do arquivo: o primeiro parágrafo do comentário logo depois do título
// (// ====== / // TÍTULO / // ======), até uma linha só com "//" ou o fim do
// comentário, com as linhas juntadas numa só. O que vem depois do "//" sozinho
// fica só no arquivo (detalhes que não precisam ir para o mapa).
const descricaoDoCabecalho = (texto) => {
    const linhas = texto.split(/\r?\n/);
    const titulo = linhas.findIndex((linha, i) => i > 0 && linha.startsWith("// ==="));
    const paragrafo = [];
    for(let i = titulo + 1; titulo > 0 && i < linhas.length; i++){
        const linha = linhas[i].trim();
        if(!linha.startsWith("//") || linha.startsWith("// ===")) break;
        const conteudo = linha.replace(/^\/\/\s*/, "");
        if(!conteudo) break;
        paragrafo.push(conteudo);
    }
    return paragrafo.join(" ").replace(/\s+/g, " ").trim() || "(sem descrição)";
};


const ordemDaPagina = (html, jsAtual) => {

    const css = [...html.matchAll(/<link[^>]+rel="stylesheet"[^>]+href="css\/([^"]+)\.css"/g)].map(a => a[1]);

    const js = [...html.matchAll(/<script[^>]+src="([^"]+)"/g)]
        .map(a => a[1])
        .filter(src => !src.includes("supabase-js") && !src.includes("vendor/supabase"))
        .map(src => {
            const sheet = src.match(/vendor\/xlsx-([\d.]+\d)/);
            if(sheet) return `[SheetJS ${sheet[1]}]`;
            if(src.startsWith("js/")) return path.basename(src, ".js");
            const xlsx = src.match(/xlsx\/([\d.]+)/);
            return xlsx ? `[SheetJS ${xlsx[1]}/CDN]` : `[${new URL(src).hostname}/CDN]`;
        });

    return { css: css.join(" → "), js: js.join(" → ") || jsAtual };
};


// ---------- as decisões do site (o cadastro do configuracoes.js) ----------
const TITULO_CONFIGURACOES = "## Configurações (as decisões do site)\n";

const INTRO_CONFIGURACOES =
    "Sai do `configuracoes.js` pelo `npm run mapa` (não edite à mão): cada decisão com o valor, o nome, " +
    "onde vale no banco (🗄️: mudar precisa de SQL também) e os arquivos que leem ela. Para mudar uma: o " +
    "valor no `configuracoes.js` (o porquê de cada uma está lá e na aba ⚙️ Configurações do Admin). A " +
    "marcada com ✏️ o admin muda na própria aba, sem SQL: o valor de agora fica na tabela " +
    "`configuracoes_mudadas`, e o do cadastro vale enquanto ninguém mudar.";

// [{ area, constante, nome, banco, texto (o valor por extenso), limites (a que o admin muda: "1 mês a
// 60 meses") }], na ordem do cadastro
const lerConfiguracoes = (raiz) => {
    const ctx = {};
    vm.createContext(ctx);
    vm.runInContext(fs.readFileSync(path.join(raiz, "js", "configuracoes.js"), "utf8"), ctx);
    return JSON.parse(vm.runInContext(
        "JSON.stringify(CONFIGURACOES_INFO.map(item => ({ ...item, texto: textoConfiguracao(item.constante), " +
        "limites: item.editavel ? [item.editavel.minimo, item.editavel.maximo].map(v => textoValorConfiguracao(v, item.unidade)).join(' a ') : '' })))", ctx
    ));
};

// os arquivos que leem cada decisão: configuracao("X"), textoConfiguracao("X") ou
// valorAtualConfiguracao("X") (a que o admin muda) nos scripts e
// data-configuracao="X" nas páginas
const textoConfiguracoes = (raiz, scripts) => {
    const paginas = fs.readdirSync(raiz).filter(nome => nome.endsWith(".html"))
        .map(nome => ({ nome, texto: fs.readFileSync(path.join(raiz, nome), "utf8") }));
    const usam = (constante) => [
        ...scripts.filter(({ nome, texto }) => nome !== "configuracoes.js" && texto.match(new RegExp(`[cC]onfiguracao\\("${constante}"\\)`))),
        ...paginas.filter(({ texto }) => texto.includes(`data-configuracao="${constante}"`))
    ].map(({ nome }) => `\`${nome}\``);
    const itens = lerConfiguracoes(raiz);
    const areas = [...new Set(itens.map(item => item.area))];
    return areas.map(area => [
        `**${area}**`,
        ...itens.filter(item => item.area === area).map(item => {
            const onde = usam(item.constante);
            return `- \`${item.constante}\` = ${item.texto}: ${item.nome}` +
                (item.banco ? `. 🗄️ ${item.banco}` : "") +
                (item.limites ? `. ✏️ o admin muda na aba ⚙️ Configurações (de ${item.limites})` : "") +
                (onde.length ? `. Em ${onde.join(", ")}` : "");
        })
    ].join("\n")).join("\n\n");
};


function gerarMapa(raiz, atual){

    const scripts = lerScripts(raiz);

    let mapa = atual.replace(/\r\n/g, "\n");

    // ---------- as decisões do site ----------
    if(mapa.includes(TITULO_CONFIGURACOES) && fs.existsSync(path.join(raiz, "js", "configuracoes.js"))){
        const inicio = mapa.indexOf(TITULO_CONFIGURACOES) + TITULO_CONFIGURACOES.length;
        const fim = mapa.indexOf("\n## ", inicio);
        const corpo = `\n${INTRO_CONFIGURACOES}\n\n${textoConfiguracoes(raiz, scripts)}\n`;
        mapa = mapa.slice(0, inicio) + corpo + (fim < 0 ? "" : mapa.slice(fim));
    }

    // ---------- ordem por página ----------
    mapa = mapa.replace(
        /(\*\*([^*\n]+\.html)\*\*[^\n]*\n)- CSS:[^\n]*\n- JS:[^\n]*(\n)/g,
        (tudo, titulo, pagina, fim) => {
            const arquivo = path.join(raiz, pagina);
            if(!fs.existsSync(arquivo)) return "";
            const ordem = ordemDaPagina(fs.readFileSync(arquivo, "utf8"), "");
            return `${titulo}- CSS: ${ordem.css}\n- JS: ${ordem.js}${fim}`;
        }
    );

    // página nova entra na lista para alguém descrever
    const novasPaginas =
        fs.readdirSync(raiz)
            .filter(nome => nome.endsWith(".html") && !mapa.includes(`**${nome}**`));

    novasPaginas.forEach(pagina => {
        const ordem = ordemDaPagina(fs.readFileSync(path.join(raiz, pagina), "utf8"), "");
        mapa = mapa.replace(
            "\n## Arquivos (responsabilidade e funções)",
            () => `\n**${pagina}** — (sem descrição)\n- CSS: ${ordem.css}\n- JS: ${ordem.js}\n\n## Arquivos (responsabilidade e funções)`
        );
    });

    // ---------- arquivos ----------
    const marcaInicio = "## Arquivos (responsabilidade e funções)\n";
    const inicio = mapa.indexOf(marcaInicio) + marcaInicio.length;
    const fim = mapa.indexOf("\n## CSS");

    // a descrição vem sempre do cabeçalho do arquivo (para mudar, edite o cabeçalho)
    const entradas = scripts.map(({ nome, texto }) => {
        const funcoes = funcoesDoScript(texto);
        const tamanho = `${contarLinhas(texto)} linhas, ${contarLinhasCodigo(texto)} de código`;
        return `- \`${nome}\` (${tamanho}): ${descricaoDoCabecalho(texto)}` + (funcoes.length ? `\n  - ${funcoes.join(", ")}` : "");
    });

    mapa = mapa.slice(0, inicio) + "\n" + entradas.join("\n") + "\n" + mapa.slice(fim);

    // ---------- arquivos grandes (só as linhas com código) ----------
    const grandes =
        scripts
            .map(({ nome, texto }) => ({ nome, linhas: contarLinhasCodigo(texto) }))
            .filter(item => item.linhas > LIMITE_LINHAS)
            .sort((a, b) => b.linhas - a.linhas)
            .map(item => `\`${item.nome}\` (${item.linhas})`);

    mapa = mapa.replace(
        /^- Arquivos acima de ~?300 linhas[^\n]*$/m,
        () => `- Arquivos acima de ${LIMITE_LINHAS} linhas de código (sem contar linhas em branco e comentários; sugerir divisão antes de crescerem): ${grandes.join(", ") || "nenhum"}.`
    );

    return mapa;
}


module.exports = { gerarMapa, lerScripts, contarLinhasCodigo, descricaoDoCabecalho };


if(require.main === module){

    const raiz = path.resolve(__dirname, "..");
    const caminho = path.join(raiz, "ARQUIVOS.md");
    const atual = fs.readFileSync(caminho, "utf8");
    // o site (páginas, css e js) fica em site/
    const novo = gerarMapa(path.join(raiz, "site"), atual);
    const final = atual.includes("\r\n") ? novo.replace(/\n/g, "\r\n") : novo;

    if(final === atual){

        console.log("ARQUIVOS.md já estava em dia.");

    }else{

        fs.writeFileSync(caminho, final);

        console.log("ARQUIVOS.md atualizado.");
    }

    const semDescricao = (novo.match(/\(sem descrição\)/g) || []).length;

    if(semDescricao) console.log(`Falta escrever ${semDescricao} descrição(ões): procure "(sem descrição)".`);
}
