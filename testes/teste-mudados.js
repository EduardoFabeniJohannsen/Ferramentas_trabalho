// npm test -- --mudados: confere quais testes de navegador cada arquivo mudado chama
// (testes/mudados.js). Não abre o navegador.
const fs = require("fs");
const path = require("path");
const { escolhaDosMudados, testesDosMudados, abreNavegador, soMudouAVersao } = require("./mudados.js");

let falhas = 0;
const confere = (nome, ok, extra) => {
    if(!ok) falhas++;
    console.log(ok ? "ok   " : "FALHA", nome, extra !== undefined ? "-> " + JSON.stringify(extra) : "");
};

// os que abrem o navegador (o mesmo critério do rodar.js)
const doNavegador =
    fs.readdirSync(__dirname)
        .filter(nome => /^teste-.*[.]js$/.test(nome) && abreNavegador(nome))
        .sort();

const escolhe = (...arquivos) => testesDosMudados(doNavegador, arquivos);

const tem = (lista, ...nomes) => Array.isArray(lista) && nomes.every(nome => lista.includes(nome));

const agenda = escolhe("site/js/agenda/agenda-utils.js");
confere("script da agenda: testes da agenda", tem(agenda, "teste-agenda.js", "teste-conflitos.js", "teste-usar.js", "teste-paginas.js"), agenda);
confere("script da agenda: sem os de outras páginas", !tem(agenda, "teste-leads.js") && !tem(agenda, "teste-propostas.js"), agenda);
confere("script da agenda: sem os gerais", !tem(agenda, "teste-versao.js") && !tem(agenda, "teste-armazenamento.js"), agenda);

confere("CSS da agenda (carregado pela agenda.html)", tem(escolhe("site/css/agenda-modal.css"), "teste-agenda.js"));

const erros = escolhe("site/js/admin/admin-erros.js");
confere("assunto no nome: admin-erros.js chama teste-erros", tem(erros, "teste-erros.js", "teste-paginas.js"), erros);
confere("assunto no nome: agenda-conflitos.js chama teste-conflitos", tem(escolhe("site/js/agenda/formulario/agenda-conflitos.js"), "teste-conflitos.js"));

confere("admin.css: também a página que carrega ele (Propostas Zap)", tem(escolhe("site/css/admin.css"), "teste-propostas-copiadas.js"));

const leads = escolhe("site/js/leads/leads-cards.js");
confere("script de leads: teste-leads e teste-paginas", tem(leads, "teste-leads.js", "teste-paginas.js") && !tem(leads, "teste-agenda.js"), leads);

confere("arquivo de todas as páginas: roda tudo", escolhe("site/js/helpers.js") === null);
confere("style.css: roda tudo", escolhe("site/css/style.css") === null);
confere("biblioteca de terceiros: roda tudo", escolhe("site/js/vendor/supabase-2.45.0.js") === null);
confere("rodar.js, package.json ou GitHub: roda tudo", ["testes/rodar.js", "package.json", ".github/workflows/testes.yml"].every(arquivo => escolhe(arquivo) === null));

confere("teste mudado: roda ele", JSON.stringify(escolhe("testes/teste-leads.js")) === '["teste-leads.js"]', escolhe("testes/teste-leads.js"));
confere("ARQUIVOS.md: nenhum de navegador (o teste-mapa é rápido)", JSON.stringify(escolhe("ARQUIVOS.md")) === "[]");
confere("caminho com barra invertida (Windows)", tem(escolhe("site\\js\\leads\\leads-cards.js"), "teste-leads.js"));

// testes feitos com o apoio (testes/apoio-agenda.js): abrem o navegador sem citar o Chrome
const doApoio = ["teste-agenda-carga-veiculo.js", "teste-agenda-entrega-coleta.js", "teste-agenda-ficha-locacao.js", "teste-agenda-frete-frustrado.js", "teste-agenda-frete-local.js", "teste-agenda-patrimonio.js", "teste-agenda-transferencia-contrato.js", "teste-agenda-transferencia-obras.js", "teste-agenda-troca-contrato.js"];
confere("teste feito com o apoio conta como de navegador", tem(doNavegador, ...doApoio), doNavegador);
const apoio = escolhe("testes/apoio-agenda.js");
confere("apoio mudou: só os testes que usam ele", Array.isArray(apoio) && JSON.stringify(apoio) === JSON.stringify(doApoio), apoio);
confere("teste feito com o apoio: ligado à página que ele abre", tem(escolhe("site/js/agenda/agenda-utils.js"), ...doApoio));

// ---------- teste geral, assunto e link do menu ----------
const propostasZap = escolhe("site/propostas-copiadas.html", "site/css/propostas-copiadas.css", "site/js/propostas-copiadas/copiadas-dados.js");
confere("Propostas Zap: só o teste dela e o teste-paginas", JSON.stringify(propostasZap) === JSON.stringify(["teste-paginas.js", "teste-propostas-copiadas.js"]), propostasZap);
confere("teste geral (cita todas as páginas) não entra por citar o .html", !propostasZap.includes("teste-versao.js") && !propostasZap.includes("teste-erros.js"), propostasZap);
const cssCopiadas = escolhe("site/css/propostas-copiadas.css");
confere("assunto no nome: só o mais específico (propostas-copiadas, não propostas)", tem(cssCopiadas, "teste-propostas-copiadas.js") && !cssCopiadas.includes("teste-propostas.js"), cssCopiadas);
confere("link do menu (href=\"admin.html\") não é página que o teste abre", !erros.includes("teste-analise-fretes.js") && tem(erros, "teste-leads.js", "teste-uso.js"), erros);

// ---------- os testes que saíram do teste-paginas ----------
confere("login: teste-login, sem o teste-acessos", tem(escolhe("site/js/login/login-captcha.js"), "teste-login.js") && !escolhe("site/js/login/login-captcha.js").includes("teste-acessos.js"));
confere("trava de aparelhos do Admin: teste-acessos", tem(escolhe("site/js/admin/admin-aparelhos.js"), "teste-acessos.js"));
confere("título da WEG: teste-weg", tem(escolhe("site/js/weg/weg-titulo.js"), "teste-weg.js"));
confere("cache da Propostas: teste-armazenamento (só a página dela)", tem(escolhe("site/js/propostas/propostas-cache.js"), "teste-armazenamento.js"));
const doApoioPaginas = escolhe("testes/apoio-paginas.js");
confere("apoio das páginas mudou: os testes que usam ele", tem(doApoioPaginas, "teste-paginas.js", "teste-login.js", "teste-acessos.js", "teste-weg.js", "teste-erros.js", "teste-armazenamento.js"), doApoioPaginas);

// ---------- páginas para os testes (TESTE_PAGINAS) e quem roda inteiro ----------
const escolha = (...arquivos) => escolhaDosMudados(doNavegador, arquivos);
confere("as páginas ligadas ao que mudou vão para os testes", JSON.stringify(escolha("site/js/propostas-copiadas/copiadas-dados.js").paginas) === '["propostas-copiadas.html"]');
confere("o nome da página fica como o arquivo (WEG.html)", JSON.stringify(escolha("site/js/weg/weg-titulo.js").paginas) === '["WEG.html"]');
confere("arquivo de 2 páginas: as duas", JSON.stringify(escolha("site/js/analise-comum.js").paginas) === '["analise-fretes.html","analise-movimentacoes.html"]', escolha("site/js/analise-comum.js").paginas);
const testeMudou = escolha("testes/teste-paginas.js", "site/js/weg/weg-titulo.js");
confere("o teste que mudou roda inteiro; os outros, só as páginas", JSON.stringify(testeMudou.inteiros) === '["teste-paginas.js"]' && testeMudou.testes.includes("teste-weg.js"), testeMudou);
confere("o apoio mudou: quem usa ele roda inteiro", escolha("testes/apoio-paginas.js").inteiros.includes("teste-erros.js"));
confere("--explicar: o motivo de cada teste", escolha("site/js/weg/weg-titulo.js").motivos["teste-paginas.js"].includes("toda mudança no site") && escolha("site/js/weg/weg-titulo.js").motivos["teste-weg.js"].includes("cita weg-titulo.js"));
confere("rodar tudo diz o motivo", /helpers\.js é usado em \d+ páginas/.test(escolha("site/js/helpers.js").todos || ""), escolha("site/js/helpers.js").todos);

// helpers.js com só a versão nova (toda entrega) não faz rodar tudo
const diff = (...linhas) => ["diff --git a/site/js/helpers.js b/site/js/helpers.js", "--- a/site/js/helpers.js", "+++ b/site/js/helpers.js", "@@ -14 +14 @@", ...linhas];
confere("helpers.js: só a VERSAO_SISTEMA mudou", soMudouAVersao(diff('-const VERSAO_SISTEMA = "16.102.0";', '+const VERSAO_SISTEMA = "16.102.1";')));
confere("helpers.js: mudou a versão e mais alguma coisa (conta)", !soMudouAVersao(diff('-const VERSAO_SISTEMA = "16.102.0";', '+const VERSAO_SISTEMA = "16.102.1";', "+function nova(){}")));
confere("helpers.js: sem mudança nenhuma não é só a versão", !soMudouAVersao([]));

console.log(falhas ? `\n${falhas} falha(s)` : "\ntodos ok");
process.exit(falhas ? 1 : 0);
