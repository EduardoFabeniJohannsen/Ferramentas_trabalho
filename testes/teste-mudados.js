// npm test -- --mudados: confere quais testes de navegador cada arquivo mudado chama
// (testes/mudados.js), com as regras de página (sem mapa de cobertura) e com os mapas
// (cobertura-funcoes.js: as funções do topo de cada script e o que mudou no diff).
// Mapas e mudanças aqui são de mentira: não depende do que está gravado nem do git.
// Não abre o navegador.
const fs = require("fs");
const path = require("path");
const { escolhaDosMudados, testesDosMudados, abreNavegador, soMudouAVersao, funcoesMudadasNoTexto, linhasDoDiff } = require("./mudados.js");
const { analisarScript, funcaoNaLinha } = require("./cobertura-funcoes.js");

// as regras de página: nenhum teste com mapa
const SEM_MAPA = { coberturas: {} };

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

const escolhe = (...arquivos) => testesDosMudados(doNavegador, arquivos, SEM_MAPA);

const tem = (lista, ...nomes) => Array.isArray(lista) && nomes.every(nome => lista.includes(nome));

const agenda = escolhe("site/js/agenda/agenda-utils.js");
confere("script da agenda: testes da agenda", tem(agenda, "teste-agenda.js", "teste-conflitos.js", "teste-usar.js", "teste-paginas.js"), agenda);
confere("script da agenda: sem os de outras páginas", !tem(agenda, "teste-leads.js") && !tem(agenda, "teste-propostas.js"), agenda);
confere("script da agenda: sem os gerais", !tem(agenda, "teste-versao.js") && !tem(agenda, "teste-armazenamento.js"), agenda);
// o teste-erros cita a agenda.html, mas abre todas as páginas do cadastro (PAGINAS_COLABORADOR)
confere("script da agenda: sem o geral pelo cadastro das páginas (teste-erros)", !tem(agenda, "teste-erros.js"), agenda);

confere("CSS da agenda (carregado pela agenda.html)", tem(escolhe("site/css/agenda-modal.css"), "teste-agenda.js"));

const erros = escolhe("site/js/admin/admin-erros.js");
// o teste-erros (o de todas as páginas) não entra: o teste-admin-erros é o mais específico
confere("assunto no nome: admin-erros.js chama teste-admin-erros", tem(erros, "teste-admin-erros.js", "teste-paginas.js") && !erros.includes("teste-erros.js"), erros);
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
confere("tempos de referência e lista das funções sem teste: nenhum de navegador (só os rápidos leem)",
    JSON.stringify(escolhe("testes/tempos-referencia.json")) === "[]" && JSON.stringify(escolhe("testes/cobertura-sem-teste.json")) === "[]");
confere("caminho com barra invertida (Windows)", tem(escolhe("site\\js\\leads\\leads-cards.js"), "teste-leads.js"));

// testes feitos com o apoio (testes/apoio-agenda.js): abrem o navegador sem citar o Chrome
const doApoio = ["teste-agenda-administrativo.js", "teste-agenda-botoes.js", "teste-agenda-busca.js", "teste-agenda-campos-usuario.js", "teste-agenda-campos.js", "teste-agenda-card.js", "teste-agenda-carga-veiculo.js", "teste-agenda-carregamento.js", "teste-agenda-clientes-cadastro.js", "teste-agenda-cnpj.js", "teste-agenda-dias-anteriores.js", "teste-agenda-email-fotos.js", "teste-agenda-entrega-coleta.js", "teste-agenda-estoque-situacoes.js", "teste-agenda-estoque.js", "teste-agenda-ficha-locacao.js", "teste-agenda-filtros.js", "teste-agenda-fotos-nf.js", "teste-agenda-fotos.js", "teste-agenda-frete-frustrado.js", "teste-agenda-frete-local.js", "teste-agenda-manutencao.js", "teste-agenda-nf-cnpj.js", "teste-agenda-nf-cobranca.js", "teste-agenda-patrimonio.js", "teste-agenda-preferencias.js", "teste-agenda-transferencia-contrato.js", "teste-agenda-transferencia-obras.js", "teste-agenda-troca-contrato.js", "teste-agenda-troca-tecnica.js", "teste-agenda-unidades.js", "teste-agenda.js", "teste-motorista-assinatura-giro.js", "teste-motorista-avisos.js", "teste-motorista-celular.js", "teste-motorista-concluir.js", "teste-motorista-em-rota.js", "teste-motorista-endereco.js", "teste-motorista-fotos-salvas.js", "teste-motorista-localizacao.js", "teste-motorista-nf-assinada.js", "teste-motorista-offline.js", "teste-motorista-passar.js", "teste-notificacoes.js", "teste-recarga-viva.js", "teste-viagens-faturamento.js", "teste-viagens-fretes.js", "teste-viagens-oc.js", "teste-viagens-so-o-que-mudou.js", "teste-viagens.js"];
confere("teste feito com o apoio conta como de navegador", tem(doNavegador, ...doApoio), doNavegador);
const apoio = escolhe("testes/apoio-agenda.js");
confere("apoio mudou: só os testes que usam ele", Array.isArray(apoio) && JSON.stringify(apoio) === JSON.stringify(doApoio), apoio);
// (os da agenda abrem a agenda.html; o teste-viagens, a viagens.html)
const doApoioAgenda = doApoio.filter(nome => nome.startsWith("teste-agenda-"));
const comAgendaUtils = escolhe("site/js/agenda/agenda-utils.js");
confere("teste feito com o apoio: ligado à página que ele abre",
    tem(comAgendaUtils, ...doApoioAgenda) && !tem(comAgendaUtils, "teste-viagens.js") && tem(escolhe("site/js/viagens/viagens-tela.js"), "teste-viagens.js"));

// ---------- teste geral, assunto e link do menu ----------
const propostasZap = escolhe("site/propostas-copiadas.html", "site/css/propostas-copiadas.css", "site/js/propostas-copiadas/copiadas-dados.js");
confere("Propostas Zap: só o teste dela e o teste-paginas", JSON.stringify(propostasZap) === JSON.stringify(["teste-paginas.js", "teste-propostas-copiadas.js"]), propostasZap);
confere("teste geral (cita todas as páginas) não entra por citar o .html", !propostasZap.includes("teste-versao.js") && !propostasZap.includes("teste-erros.js"), propostasZap);
const cssCopiadas = escolhe("site/css/propostas-copiadas.css");
confere("assunto no nome: só o mais específico (propostas-copiadas, não propostas)", tem(cssCopiadas, "teste-propostas-copiadas.js") && !cssCopiadas.includes("teste-propostas.js"), cssCopiadas);
// (o teste-leads-acesso abre o Admin de verdade: abrir("chefe", "admin.html"))
confere("link do menu (href=\"admin.html\") não é página que o teste abre", !erros.includes("teste-analise-fretes.js") && tem(erros, "teste-leads-acesso.js", "teste-uso.js"), erros);

// ---------- os testes que saíram do teste-paginas ----------
confere("login: teste-login, sem o teste-acessos", tem(escolhe("site/js/login/login-captcha.js"), "teste-login.js") && !escolhe("site/js/login/login-captcha.js").includes("teste-acessos.js"));
confere("trava de aparelhos do Admin: teste-acessos", tem(escolhe("site/js/admin/admin-aparelhos.js"), "teste-acessos.js"));
confere("título da WEG: teste-weg", tem(escolhe("site/js/weg/weg-titulo.js"), "teste-weg.js"));
confere("cache da Propostas: teste-armazenamento (só a página dela)", tem(escolhe("site/js/propostas/propostas-cache.js"), "teste-armazenamento.js"));
const doApoioPaginas = escolhe("testes/apoio-paginas.js");
confere("apoio das páginas mudou: os testes que usam ele", tem(doApoioPaginas, "teste-paginas.js", "teste-login.js", "teste-acessos.js", "teste-weg.js", "teste-erros.js", "teste-armazenamento.js", "teste-versao.js"), doApoioPaginas);

// ---------- páginas para os testes (TESTE_PAGINAS) e quem roda inteiro ----------
const escolha = (...arquivos) => escolhaDosMudados(doNavegador, arquivos, SEM_MAPA);
confere("as páginas ligadas ao que mudou vão para os testes", JSON.stringify(escolha("site/js/propostas-copiadas/copiadas-dados.js").paginas) === '["propostas-copiadas.html"]');
confere("o nome da página fica como o arquivo (WEG.html)", JSON.stringify(escolha("site/js/weg/weg-titulo.js").paginas) === '["WEG.html"]');
confere("arquivo de 2 páginas: as duas", JSON.stringify(escolha("site/js/analise-comum.js").paginas) === '["analise-fretes.html","analise-movimentacoes.html"]', escolha("site/js/analise-comum.js").paginas);
const testeMudou = escolha("testes/teste-paginas.js", "site/js/weg/weg-titulo.js");
confere("o teste que mudou roda inteiro; os outros, só as páginas", JSON.stringify(testeMudou.inteiros) === '["teste-paginas.js"]' && testeMudou.testes.includes("teste-weg.js"), testeMudou);
confere("o apoio mudou: quem usa ele roda inteiro", escolha("testes/apoio-paginas.js").inteiros.includes("teste-erros.js"));
// os dados de mentira do folder: o teste rápido da leitura (sempre roda) e o da página
const dadosFolder = escolha("testes/dados-folder.js");
confere("os dados de mentira mudaram (dados-folder.js): o teste de página que usa eles, inteiro",
    JSON.stringify(dadosFolder.testes) === '["teste-estoque-folder.js"]' && JSON.stringify(dadosFolder.inteiros) === '["teste-estoque-folder.js"]', dadosFolder);
confere("teste só com os dados de mentira, sem o apoio, é rápido", !doNavegador.includes("teste-estoque-folder-leitura.js") && doNavegador.includes("teste-estoque-folder.js"));
confere("--explicar: o motivo de cada teste", escolha("site/js/weg/weg-titulo.js").motivos["teste-paginas.js"].includes("toda mudança no site") && escolha("site/js/weg/weg-titulo.js").motivos["teste-weg.js"].includes("cita weg-titulo.js"));
confere("rodar tudo diz o motivo", /helpers\.js é usado em \d+ páginas/.test(escolha("site/js/helpers.js").todos || ""), escolha("site/js/helpers.js").todos);

// ---------- as funções do topo de um script (cobertura-funcoes.js) ----------
const SCRIPT = [
    "// cabeçalho do arquivo",                          // 1
    "const LIMITE = 5;",                                // 2
    "",                                                 // 3
    "function um(opcoes = {}){",                        // 4: chave no parâmetro não é o corpo
    "    const r = /\\{/;",                             // 5: chave dentro de regex
    "    return r.test(\"}\") ? 1 : 2;",                // 6: chave dentro de texto
    "}",                                                // 7
    "",                                                 // 8
    "/*",                                               // 9
    "function falsa(){",                                // 10: dentro de comentário
    "*/",                                               // 11
    "async function dois(item){",                       // 12
    "    return `Total: ${",                            // 13
    "    item.valor",                                   // 14
    "}",                                                // 15: fecha o ${ } na coluna 0
    "",                                                 // 16: linha vazia dentro do texto
    "* fim`;",                                          // 17
    "}",                                                // 18
    "",                                                 // 19
    "document.addEventListener(\"click\", () => um());" // 20
].join("\n");
const analise = analisarScript(SCRIPT);
confere("leitor: acha as funções do topo (comentário, regex, texto e ${} com } na coluna 0)", JSON.stringify(analise.funcoes.map(f => [f.nome, f.linhaInicio, f.linhaFim])) === JSON.stringify([["um", 4, 7], ["dois", 12, 18]]), analise.funcoes);
confere("leitor: linha dentro do texto com crase é da função; ouvinte solto é do topo", funcaoNaLinha(analise.funcoes, 15) === "dois" && funcaoNaLinha(analise.funcoes, 20) === "(topo)");
confere("leitor: comentário e linha em branco não têm código; linha vazia dentro do texto tem", !analise.linhasComCodigo.has(1) && !analise.linhasComCodigo.has(3) && !analise.linhasComCodigo.has(10) && analise.linhasComCodigo.has(16) && analise.linhasComCodigo.has(2));

// ---------- o que mudou, pelo diff ----------
confere("diff: linhas novas e apagadas", JSON.stringify(linhasDoDiff(["@@ -3,2 +3,0 @@", "@@ -10 +10,2 @@"])) === JSON.stringify({ novas: [10, 11], velhas: [3, 4, 10] }), linhasDoDiff(["@@ -3,2 +3,0 @@", "@@ -10 +10,2 @@"]));
const mudou = (diff, agora = SCRIPT) => { const r = funcoesMudadasNoTexto(agora, SCRIPT, diff); return { nomes: [...r.nomes].sort(), topo: r.topo }; };
confere("diff: linha dentro de uma função", JSON.stringify(mudou(["@@ -6 +6 @@"])) === '{"nomes":["um"],"topo":false}', mudou(["@@ -6 +6 @@"]));
confere("diff: só comentário não muda nada", JSON.stringify(mudou(["@@ -1 +1 @@", "@@ -10 +10 @@"])) === '{"nomes":[],"topo":false}', mudou(["@@ -1 +1 @@", "@@ -10 +10 @@"]));
confere("diff: constante ou ouvinte do topo", mudou(["@@ -2 +2 @@"]).topo && mudou(["@@ -20 +20 @@"]).topo);
confere("diff: linha vazia dentro do texto do Zap conta", JSON.stringify(mudou(["@@ -16 +16 @@"])) === '{"nomes":["dois"],"topo":false}');
const semUm = SCRIPT.split("\n").filter((_, i) => i < 3 || i > 7).join("\n");
confere("diff: função apagada é achada no texto do commit", JSON.stringify(mudou(["@@ -4,5 +3,0 @@"], semUm)) === '{"nomes":["um"],"topo":false}', mudou(["@@ -4,5 +3,0 @@"], semUm));

// ---------- escolha pela cobertura (mapas de mentira) ----------
const ZAP = "site/js/agenda/mensagens/agenda-zap.js";
const mapa = (arquivos) => ({ arquivos });
const MAPAS = {
    "teste-agenda.js": mapa({ [ZAP]: ["(topo)", "montarTextoZap", "referenciaZap"], "site/js/helpers.js": ["(topo)", "formatarMoedaBR"] }),
    "teste-agenda-ordem.js": mapa({ [ZAP]: ["(topo)"], "site/js/helpers.js": ["(topo)"] }),
    "teste-agenda-troca-contrato.js": mapa({ [ZAP]: ["(topo)", "montarTextoZap"] }),
    "teste-leads.js": mapa({ "site/js/helpers.js": ["(topo)", "formatarMoedaBR"] }),
    // geral (abre o site todo): passa pela agenda ao abrir
    "teste-erros.js": mapa({ [ZAP]: ["(topo)", "referenciaZap"], "site/js/helpers.js": ["(topo)", "formatarMoedaBR"] }),
    "teste-paginas.js": mapa({ [ZAP]: ["(topo)"] })
};
const pelaCobertura = (mudancas, ...arquivos) => escolhaDosMudados(doNavegador, arquivos, { coberturas: MAPAS, funcoesMudadas: () => mudancas });
const zap = pelaCobertura({ nomes: new Set(["referenciaZap"]), topo: false }, ZAP);
confere("cobertura: só quem executa a função que mudou (e o teste-paginas)", tem(zap.testes, "teste-agenda.js", "teste-paginas.js") && !zap.testes.includes("teste-agenda-ordem.js") && !zap.testes.includes("teste-agenda-troca-contrato.js"), zap.testes);
confere("cobertura: o motivo diz a função", zap.motivos["teste-agenda.js"].includes("executa referenciaZap() de agenda-zap.js"), zap.motivos["teste-agenda.js"]);
confere("cobertura: teste geral não entra por função de uma página só (o teste-paginas confere que ela abre)", !zap.testes.includes("teste-erros.js"), zap.testes);
confere("cobertura: teste sem mapa segue a regra da página", tem(zap.testes, "teste-agenda-demanda.js") && zap.motivos["teste-agenda-demanda.js"].some(m => m.includes("sem mapa de cobertura")), zap.motivos["teste-agenda-demanda.js"]);
const zapTopo = pelaCobertura({ nomes: new Set(), topo: true }, ZAP);
confere("cobertura: mudou fora das funções, todo teste que carrega o arquivo", tem(zapTopo.testes, "teste-agenda.js", "teste-agenda-ordem.js", "teste-agenda-troca-contrato.js"), zapTopo.testes);
const soComentario = pelaCobertura({ nomes: new Set(), topo: false }, ZAP);
confere("cobertura: só comentário, nenhum teste com mapa", !soComentario.testes.some(teste => MAPAS[teste] && teste !== "teste-paginas.js"), soComentario.testes);
const helpers = pelaCobertura({ nomes: new Set(["formatarMoedaBR"]), topo: false }, "site/js/helpers.js");
confere("cobertura: arquivo de todas as páginas não roda tudo: quem executa e quem não tem mapa", !helpers.todos && tem(helpers.testes, "teste-agenda.js", "teste-leads.js", "teste-uso.js") && !helpers.testes.includes("teste-agenda-ordem.js"), helpers.todos || helpers.testes);
confere("cobertura: no arquivo de todas as páginas, o teste geral entra se executa", helpers.testes.includes("teste-erros.js"), helpers.testes);
confere("cobertura: arquivo de todas as páginas mudou fora das funções: roda tudo", !!pelaCobertura({ nomes: new Set(), topo: true }, "site/js/helpers.js").todos);
const novo = pelaCobertura(null, ZAP);
confere("cobertura: arquivo novo (sem como comparar): regras de página para todos", tem(novo.testes, "teste-agenda-ordem.js", "teste-agenda-troca-contrato.js"), novo.testes);
const css = pelaCobertura({ nomes: new Set(["x"]), topo: false }, "site/css/agenda-modal.css");
confere("cobertura: CSS segue a regra da página", tem(css.testes, "teste-agenda-ordem.js", "teste-agenda.js"), css.testes);

// helpers.js com só a versão nova (toda entrega) não faz rodar tudo
const diff = (...linhas) => ["diff --git a/site/js/helpers.js b/site/js/helpers.js", "--- a/site/js/helpers.js", "+++ b/site/js/helpers.js", "@@ -14 +14 @@", ...linhas];
confere("helpers.js: só a VERSAO_SISTEMA mudou", soMudouAVersao(diff('-const VERSAO_SISTEMA = "16.102.0";', '+const VERSAO_SISTEMA = "16.102.1";')));
confere("helpers.js: mudou a versão e mais alguma coisa (conta)", !soMudouAVersao(diff('-const VERSAO_SISTEMA = "16.102.0";', '+const VERSAO_SISTEMA = "16.102.1";', "+function nova(){}")));
confere("helpers.js: sem mudança nenhuma não é só a versão", !soMudouAVersao([]));

console.log(falhas ? `\n${falhas} falha(s)` : "\ntodos ok");
process.exit(falhas ? 1 : 0);
