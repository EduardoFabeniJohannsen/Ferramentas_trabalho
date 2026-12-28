// O mapa de cobertura (cobertura.js, carregado antes de cada teste de navegador pelo
// rodar.js): um processo de mentira abre a página inicial pelo apoio-paginas.js, chama
// uma função do site e fecha; o mapa gravado tem o que rodou (e não o que não rodou).
// A recarga e o goto do teste não perdem o que rodou antes deles, e o gravador não desfaz
// o sem internet do teste. Também: teste que falha, que abriu só parte das páginas ou que
// deixa página aberta não grava.
// Os mapas vão para uma pasta temporária (não mexe nos de verdade).
const { spawnSync } = require("child_process");
const fs = require("fs");
const os = require("os");
const path = require("path");

const pasta = fs.mkdtempSync(path.join(os.tmpdir(), "cobertura-"));

let falhas = 0;
const confere = (nome, ok, extra) => {
    if(!ok) falhas++;
    console.log(ok ? "ok   " : "FALHA", nome, extra !== undefined ? "-> " + JSON.stringify(extra) : "");
};

// roda o corpo num processo com o cobertura.js carregado antes; devolve o mapa gravado (ou null)
const rodarComCobertura = (nome, corpo) => {

    const script = `
        const { abrirNavegador } = require("./apoio-paginas.js");
        (async () => {
            const { navegador, novoContexto, abrir } = await abrirNavegador();
            const { contexto } = await novoContexto({ admin: true });
            const { pagina } = await abrir(contexto, "index.html");
            ${corpo}
        })().catch(erro => { console.error(erro); process.exit(2); });`;

    const env = { ...process.env, TESTE_NOME: nome, TESTE_COBERTURA_PASTA: pasta };
    delete env.TESTE_PAGINAS;

    const resultado = spawnSync(process.execPath, ["--require", path.join(__dirname, "cobertura.js"), "-e", script], { cwd: __dirname, env, encoding: "utf8", timeout: 120000 });

    if(resultado.status === 2) console.log(resultado.stderr);

    try{ return JSON.parse(fs.readFileSync(path.join(pasta, nome.replace(/\.js$/, ".json")), "utf8")); }
    catch{ return null; }
};

const mapa = rodarComCobertura("teste-um.js", `
    await pagina.evaluate(() => semAcento("ação"));
    await navegador.close();`);

const helpers = mapa?.arquivos["site/js/helpers.js"] || [];
confere("grava o mapa do teste que passou", !!mapa && mapa.versao >= 1 && typeof mapa.assinatura === "string", mapa && Object.keys(mapa));
confere("a função chamada pelo teste está no mapa", helpers.includes("semAcento"), helpers);
confere("a que não rodou, não", !helpers.includes("dataHoraBR"), helpers);
confere("o código solto do arquivo (carregou) vale como (topo)", helpers.includes("(topo)"), helpers);
confere("só os scripts do site: nada de js/vendor nem de outra página", Object.keys(mapa?.arquivos || {}).every(arquivo => arquivo.startsWith("site/js/") && !arquivo.includes("/vendor/") && !arquivo.includes("/agenda/")), Object.keys(mapa?.arquivos || {}));

confere("teste que falhou não grava", rodarComCobertura("teste-falhou.js", `
    await navegador.close();
    process.exitCode = 1;`) === null);

confere("teste que abriu só parte das páginas não grava (o mapa ficaria pela metade)", rodarComCobertura("teste-parte.js", `
    global.__paginasFiltradas = true;
    await navegador.close();`) === null);

confere("página que ficou aberta (sem ler a cobertura) não grava", rodarComCobertura("teste-aberta.js", `
    process.exit(0);`) === null);

confere("fechar a página (e não o navegador) também lê a cobertura", rodarComCobertura("teste-fecha.js", `
    await pagina.evaluate(() => dataHoraBR("2026-12-14T12:00:00Z"));
    await pagina.close();
    await navegador.close();`)?.arquivos["site/js/helpers.js"]?.includes("dataHoraBR"));

// o Chrome joga fora o que rodou no documento que sai: o gravador lê antes de navegar. E
// recarrega sem desfazer o sem internet do teste (uma sessão a mais do Chrome na página,
// newCDPSession, desfaria o setOffline)
const recarregou = rodarComCobertura("teste-recarrega.js", `
    await pagina.evaluate(() => dataHoraBR("2026-12-14T12:00:00Z"));
    await contexto.setOffline(true);
    await pagina.reload();
    const online = String(await pagina.evaluate(() => navigator.onLine));
    require("fs").writeFileSync(require("path").join(process.env.TESTE_COBERTURA_PASTA, "online.txt"), online);
    await navegador.close();`);
confere("recarregar a página não perde o que rodou antes dela", recarregou?.arquivos["site/js/helpers.js"]?.includes("dataHoraBR"));

let online = "?";
try{ online = fs.readFileSync(path.join(pasta, "online.txt"), "utf8"); }catch{}
confere("e o gravador não desfaz o sem internet do teste quando a página recarrega", online === "false", online);

confere("nem ir para outra página com o goto", rodarComCobertura("teste-outra-pagina.js", `
    await pagina.evaluate(() => dataHoraBR("2026-12-14T12:00:00Z"));
    await pagina.goto("http://site.test/propostas.html");
    await navegador.close();`)?.arquivos["site/js/helpers.js"]?.includes("dataHoraBR"));

fs.rmSync(pasta, { recursive: true, force: true });

console.log(falhas ? `${falhas} falha(s)` : "todos ok");
process.exitCode = falhas ? 1 : 0;
