// Agenda sem internet (agenda-offline-dados/fila/tela.js e site/sw.js, com o sw-copia.js): a página abre sem
// internet pelo service worker, mostra a cópia guardada no aparelho (a leitura que falhou não tenta
// de novo antes: a agenda, os motoristas, as transportadoras, as preferências, as sugestões de
// cliente e o cadastro), guarda numa fila o que foi salvo, trocado e excluído, e sobe tudo quando a
// internet volta: sem gravar duas vezes o mesmo agendamento (id_local) e sem passar por cima do que
// outra pessoa mudou no mesmo campo. Com internet, os arquivos vêm direto, sem passar pelo service
// worker, e a cópia só é renovada com versão nova (a VERSAO_SISTEMA que o servidor manda), aberta
// qualquer página; sem internet, tudo sai da cópia, também o arquivo pedido depois de a internet
// cair. E o login vencido sem internet, com o auth-guard de verdade. A fila com a internet ruim (a
// resposta perdida, o navegador sem rede, o banco que recusa, o banco sem a coluna id_local) e o
// Sair com a fila ficam no teste-agenda-offline-fila. Servidor de verdade em 127.0.0.1 com o
// "Supabase" simulado nele (apoio-agenda-offline): derrubar o servidor é ficar sem internet. Nada
// aqui sai para a internet.
const { abrirAgendaOffline, banco, carimbo, rede } = require("./apoio-agenda-offline.js");

abrirAgendaOffline(async ({ confere, contexto, pagina, endereco, dialogos, responder, esperar, aviso, avisoMostra, toast, fila, naTela, filaVazia, captura }) => {

    // ---------- 1. com internet: abre, guarda a cópia e prepara o site sem internet ----------
    await pagina.goto(endereco);
    await pagina.waitForSelector("tr.ag-item");
    confere("com internet: sem aviso de conexão", (await aviso()) === "", await aviso());

    const controlada = await esperar(() => !!navigator.serviceWorker.controller, null, 15000);
    confere("o service worker (sw.js) assume a página", controlada);
    const guardados = await esperar(async () => {
        const chaves = (await (await caches.open("site-offline-v1")).keys()).map(r => new URL(r.url).pathname);
        return ["/agenda.html", "/js/helpers.js", "/js/agenda/agenda-init.js", "/js/vendor/supabase-2.45.0.js", "/css/agenda-celular.css", "/icon.png", "/fonts/inter-latin-wght-normal.woff2"].every(c => chaves.includes(c));
    }, null, 15000);
    confere("ao instalar, guarda a agenda.html e os arquivos dela (scripts, CSS, ícone e fonte)", guardados);
    confere("guarda no aparelho a cópia da agenda, dos motoristas e das transportadoras", await esperar(async () =>
        (await lerCopiaOffline("agenda"))?.valor.length === 3 && (await lerCopiaOffline("motoristas"))?.valor.length === 1 && (await lerCopiaOffline("transportadoras"))?.valor.length === 1));

    // ---------- 1b. com internet, já com o service worker ----------
    // os arquivos vêm do navegador direto (passar pelo service worker deixava a página mais lenta)
    // e a cópia só é renovada com versão nova: o agenda-tema.js muda no servidor, sem versão nova
    const peloServiceWorker = (lista) => (resposta) => { if(/\.(js|css)$/.test(new URL(resposta.url()).pathname)) lista.push(resposta.fromServiceWorker()); };
    rede.marcaArquivo = "1";
    const comInternet = [];
    const contarComInternet = peloServiceWorker(comInternet);
    pagina.on("response", contarComInternet);
    await pagina.reload();
    await pagina.waitForSelector("tr.ag-item");
    pagina.off("response", contarComInternet);
    confere("com internet: os arquivos vêm direto, sem passar pelo service worker", comInternet.length > 100 && comInternet.every(veio => !veio), { arquivos: comInternet.length, peloServiceWorker: comInternet.filter(Boolean).length });
    confere("com internet: a página usa o arquivo novo do servidor", await pagina.evaluate(() => window.__arquivoMudou === "1"));
    // outra página aberta com internet entra na cópia, com os arquivos dela
    const outra = await contexto.newPage();
    await outra.goto(endereco.replace("agenda.html", "index.html"));
    const copia = () => pagina.evaluate(async () => {
        const cache = await caches.open("site-offline-v1");
        const ler = async (caminho) => (await cache.match(new URL(caminho, location.href).href))?.text() || "";
        return { tema: await ler("js/agenda/agenda-tema.js"), index: (await ler("index.html")).length, status: (await ler("js/status.js")).length, versoes: JSON.parse((await ler("__versoes-da-copia.json")) || "{}") };
    });
    const outraEntrou = (c) => c.index > 0 && c.status > 0 && Object.keys(c.versoes).some(e => e.endsWith("/index.html"));
    // sem versão nova, nada é regravado: dá o tempo de a renovação acontecer (ela começa 3 s depois
    // de a página abrir) e o arquivo mudado continua o de antes na cópia
    await pagina.waitForTimeout(4500);
    const semVersao = await copia();
    // a outra página entra na cópia, com os arquivos dela: espera ela chegar
    let naCopia = semVersao;
    for(const fim = Date.now() + 10000; !outraEntrou(naCopia) && Date.now() < fim; naCopia = await copia()) await pagina.waitForTimeout(200);
    await outra.close();
    confere("sem versão nova, a cópia não é regravada a cada abertura (o arquivo mudado fica o de antes)", semVersao.tema.length > 0 && !semVersao.tema.includes("__arquivoMudou"), semVersao.tema.length);
    confere("outra página aberta com internet entra na cópia com os arquivos dela", outraEntrou(naCopia), { index: naCopia.index, status: naCopia.status, versoes: naCopia.versoes });
    // a internet cai com a página já aberta pela rede (fora da janela da cópia): o arquivo pedido
    // depois sai da cópia (o do servidor tem a marca; o da cópia, não). O sem rede leva um instante
    // para chegar ao service worker: tenta até ele chegar
    rede.fora = true;
    await contexto.setOffline(true);
    const daCopia = await esperar(async () => {
        try{ const r = await fetch("js/agenda/agenda-tema.js"); return r.ok && (await r.text()).includes("function"); }catch(erro){ return false; }
    }, null, 3000);
    const caiu = await pagina.evaluate(async () => { try{ return await (await fetch("js/agenda/agenda-tema.js")).text(); }catch(erro){ return "erro: " + erro.message; } });
    await contexto.setOffline(false);
    rede.fora = false;
    confere("a internet caiu com a página aberta: o arquivo pedido depois sai da cópia", daCopia && !caiu.includes("__arquivoMudou"), caiu.slice(0, 40));

    // ---------- 2. sem internet: a página abre pela cópia ----------
    rede.fora = true;
    const semInternet = [];
    const contarSemInternet = peloServiceWorker(semInternet);
    pagina.on("response", contarSemInternet);
    await pagina.reload();
    await pagina.waitForSelector("tr.ag-item", { timeout: 15000 }).catch(() => {});
    pagina.off("response", contarSemInternet);
    const semRede = await naTela();
    confere("sem internet: a página abre (arquivos do service worker)", await pagina.evaluate(() => typeof iniciarOffline === "function"));
    confere("sem internet: os arquivos saem da cópia, todos pelo service worker (e o mudado, o da cópia)", semInternet.length > 100 && semInternet.every(Boolean) && (await pagina.evaluate(() => window.__arquivoMudou)) === undefined, { arquivos: semInternet.length, peloServiceWorker: semInternet.filter(Boolean).length });
    confere("sem internet: a agenda mostra a cópia do aparelho", semRede.length === 3, semRede);
    // sem resposta, a cópia aparece logo: nenhuma leitura que a tela espera tenta de novo (tentar:
    // false, banco.js), nem a da agenda, dos motoristas, das transportadoras e das preferências
    const repetidas = (lista) => lista.filter((pedido, i) => lista.indexOf(pedido) !== i);
    const falhouAbrindo = await pagina.evaluate(() => (window.__falharam || []).filter(pedido => pedido.includes('"acao":"select"')));
    const lidasAbrindo = ["agendamentos", "motoristas", "transportadoras", "preferencias_usuario"].filter(tabela => falhouAbrindo.some(pedido => pedido.includes(`"tabela":"${tabela}"`)));
    confere("sem internet: cada leitura ao abrir vai uma vez só (a agenda, os motoristas, as transportadoras e as preferências não tentam de novo antes da cópia)", lidasAbrindo.length === 4 && repetidas(falhouAbrindo).length === 0, { lidasAbrindo, repetidas: repetidas(falhouAbrindo) });
    confere("sem internet: o aviso diz de quando são os dados", /Sem conexão · dados de \d\d:\d\d/.test(await aviso()), await aviso());
    confere("sem internet: não aparece erro de carregar a agenda", !(await pagina.innerText("#listaAgenda")).includes("Não foi possível carregar"));
    confere("sem internet: a transportadora vem da cópia", await pagina.evaluate(() => TRANSPORTADORAS.includes("Trans A")));

    // ---------- 3. sem internet: novo agendamento pelo formulário ----------
    const chamadasAntes = banco.chamadas.length;
    await pagina.evaluate(() => abrirModalAgenda());
    await pagina.selectOption("#agTipo", "Coleta");
    await pagina.locator("#listaPlataformas .ag-plataforma-item").first().fill("WAE18R050");
    await pagina.fill("#agCliente", "Cliente Novo");
    await pagina.fill("#agProposta", "777");
    await pagina.fill("#agPeriodo", "28");
    await pagina.click("#btnSalvarAgenda");
    await esperar(() => !$("modalAgenda").classList.contains("aberto"));
    confere("salvar sem internet: avisa que ficou no aparelho", (await toast()).includes("Agendamento salvo neste aparelho: sobe quando a internet voltar"), await toast());
    // as sugestões de cliente e o 📇 cadastro também não tentam de novo: vale logo a cópia
    await esperar(() => !cargaHistoricoClientes && !cargaCadastroClientes);
    const falhouClientes = await pagina.evaluate(() => (window.__falharam || []).filter(pedido => pedido.includes('["neq",["cliente",""]]') || pedido.includes('"tabela":"clientes_cadastro"')));
    confere("sem internet: as sugestões de cliente e o cadastro vão uma vez só (não tentam de novo antes da cópia)", falhouClientes.length === 2, falhouClientes);
    let f = await fila();
    confere("salvar sem internet: entra na fila com o id_local", f.length === 1 && f[0].acao === "inserir" && f[0].id === `local-${f[0].idLocal}` && f[0].dados.cliente === "Cliente Novo", f);
    confere("salvar sem internet: aparece na lista com a marca ⏳", await pagina.locator("tr.ag-offline .ag-offline-marca").first().innerText().then(t => t.includes("só neste aparelho")).catch(() => false));
    confere("o aviso conta o que falta subir", await avisoMostra("1 para enviar"), await aviso());
    await pagina.screenshot({ path: captura("agenda-offline.png"), fullPage: true });

    // mexeu de novo no criado sem internet: continua uma entrada só
    await pagina.evaluate(async (id) => { const item = agendamentos.find(a => a.id === id); Object.assign(item, await atualizarAgendamento(id, { cliente: "Cliente Novo 2" })); }, f[0].id);
    f = await fila();
    confere("editar o criado sem internet: junta na mesma entrada", f.length === 1 && f[0].acao === "inserir" && f[0].dados.cliente === "Cliente Novo 2", f);

    // trocar status pela etiqueta, mudar o horário e excluir, tudo sem internet
    await pagina.locator("tr.ag-item", { hasText: "Beta Ltda" }).locator('td[data-coluna="status"] select').selectOption("A confirmar");
    await esperar(() => filaOffline.itens.length === 2);
    await pagina.evaluate(async () => { const item = agendamentos.find(a => a.id === 3); Object.assign(item, await atualizarAgendamento(3, { horario: "16:00", obsEntrega: "portão verde" })); });
    responder(true);
    await pagina.evaluate(() => excluirAgendamento(1));
    confere("excluir sem internet: avisa que vai para a lixeira depois", (await toast()).includes("Excluído neste aparelho"), await toast());
    f = await fila();
    confere("a alteração guarda só os campos que mudaram, com o valor de antes", JSON.stringify(f.find(e => e.id === 3)) === JSON.stringify({ acao: "atualizar", id: 3, dados: { horario: "16:00", obsEntrega: "portão verde" }, antes: { horario: "14:00", obsEntrega: "portão azul" }, erro: "" }), f.find(e => e.id === 3));
    confere("fila: novo, status, horário e exclusão", JSON.stringify(f.map(e => [e.acao, e.id])) === JSON.stringify([["inserir", f[0].id], ["atualizar", 2], ["atualizar", 3], ["lixeira", 1]]), f.map(e => [e.acao, e.id]));
    confere("sem internet, nada foi tentado no servidor", banco.chamadas.length === chamadasAntes);

    // ---------- 4. recarregar sem internet: a fila continua por cima da cópia ----------
    await pagina.reload();
    await pagina.waitForSelector("tr.ag-item", { timeout: 15000 }).catch(() => {});
    await esperar(() => agendamentos.length === 3);
    const depois = await naTela();
    confere("recarregou sem internet: o novo continua, o excluído some e o status trocado fica", depois.some(a => a.cliente === "Cliente Novo 2" && a.pendente) && !depois.some(a => a.id === 1) && depois.find(a => a.id === 2)?.status === "A confirmar" && depois.find(a => a.id === 3)?.horario === "16:00", depois);
    confere("recarregou sem internet: o aviso continua contando", await avisoMostra("4 para enviar"), await aviso());

    // ---------- 5. a internet volta: sobe tudo ----------
    // enquanto isso, outra pessoa mudou o horário do 3 (e não mexeu na observação)
    Object.assign(banco.agendamentos.find(l => l.id === 3), { horario: "15:00", updated_at: carimbo() });
    rede.fora = false;
    dialogos.length = 0;
    await pagina.evaluate(() => window.dispatchEvent(new Event("online")));
    confere("internet voltou: a fila esvazia sozinha", await filaVazia(), await fila());
    const novo = banco.agendamentos.filter(l => l.plataforma === "WAE18R050");
    confere("o novo chegou ao banco uma vez só, com o id_local e a edição", novo.length === 1 && novo[0].cliente === "Cliente Novo 2" && /^[0-9a-f-]{32,36}$/.test(novo[0].id_local || ""), novo);
    confere("o status trocado chegou", banco.agendamentos.find(l => l.id === 2).status === "A confirmar");
    confere("o excluído foi para a lixeira", !!banco.agendamentos.find(l => l.id === 1).excluido_em);
    const tres = banco.agendamentos.find(l => l.id === 3);
    confere("mesmo campo mudado por outra pessoa: fica o dela; o outro campo sobe", tres.horario === "15:00" && tres.obs_entrega === "portão verde", tres);
    confere("e avisa quem estava sem internet", dialogos.some(t => t.includes("outra pessoa mudou os mesmos dados") && t.includes("Horário ficou \"15:00\" (o seu era \"16:00\")")), dialogos);
    await esperar(() => !agendamentos.some(a => idSoDoAparelho(a.id)) && !document.querySelector("tr.ag-offline"));
    const novoNaTela = await pagina.evaluate((id) => agendamentos.find(a => a.id === id), novo[0]?.id);
    confere("na tela, o novo ganhou o id do banco e perdeu a marca ⏳", !!novoNaTela && !novoNaTela.pendenteOffline && !(await pagina.$("tr.ag-offline")), novoNaTela);
    confere("internet voltou: some o aviso", await esperar(() => $("btnOffline").style.display === "none"), await aviso());

    // o teste-agenda-offline-fila (que vinha aqui) terminava saindo do login, que apaga a fila e as
    // cópias do aparelho: o auth-guard de verdade guarda a cópia de novo
    await pagina.evaluate(async () => { if(await confirmarFilaAoSair(usuarioAgenda)) await limparAparelhoAoSair(usuarioAgenda); });

    // ---------- 11. login vencido e sem internet: o auth-guard e a trava de aparelho de verdade ----------
    // sem internet, o supabase-js fica até 30 s tentando renovar o login vencido; a página não espera
    rede.authReal = true;
    // a troca chega como num envio de verdade: com versão nova (a cópia só renova assim)
    rede.versaoPublicada = "99.0.0";
    await pagina.evaluate(() => {
        localStorage.setItem("sb-teste-auth-token", JSON.stringify({ user: { id: "u1", email: "t@t", app_metadata: {} } }));
    });
    await pagina.reload();
    await pagina.waitForSelector("tr.ag-item", { timeout: 15000 }).catch(() => {});
    confere("auth-guard de verdade: abre com internet", await pagina.evaluate(() => document.documentElement.style.visibility !== "hidden" && typeof lerSessao === "function"));
    confere("e guarda de novo a cópia e o auth-guard de verdade", await esperar(async () =>
        !!(await lerCopiaOffline("agenda")) && (await (await (await caches.open("site-offline-v1")).match(new URL("js/auth-guard.js", location.href).href))?.text() || "").includes("lerSessao")));
    confere("versão nova publicada: a cópia é renovada (também o arquivo que tinha mudado sem versão)", await esperar(async () =>
        ((await (await (await caches.open("site-offline-v1")).match(new URL("js/agenda/agenda-tema.js", location.href).href))?.text()) || "").includes('__arquivoMudou = "1"')));
    // outra versão nova, e só outra página aberta: a cópia da agenda também é renovada. A agenda
    // sai antes (aberta, ela mesma se recarregaria ao ver a versão nova, e renovaria a cópia)
    rede.versaoPublicada = "99.0.1";
    rede.marcaArquivo = "2";
    await pagina.goto("about:blank");
    const soOutra = await contexto.newPage();
    await soOutra.goto(endereco.replace("agenda.html", "index.html"));
    // a renovação começa 3 s depois de a página abrir: espera ela chegar ao arquivo
    let temaRenovado = "";
    for(const fim = Date.now() + 10000; !temaRenovado.includes('__arquivoMudou = "2"') && Date.now() < fim; ){
        await soOutra.waitForTimeout(200);
        temaRenovado = await soOutra.evaluate(async () => (await (await (await caches.open("site-offline-v1")).match(new URL("js/agenda/agenda-tema.js", location.href).href))?.text()) || "").catch(() => "");
    }
    const ficouNaOutra = new URL(soOutra.url()).pathname.endsWith("/index.html");
    await soOutra.close();
    confere("versão nova, aberta só outra página: a cópia da agenda também é renovada", ficouNaOutra && temaRenovado.includes('__arquivoMudou = "2"'), { ficouNaOutra, tema: temaRenovado.slice(-40) });
    await pagina.goto(endereco);
    await pagina.waitForSelector("tr.ag-item", { timeout: 15000 }).catch(() => {});
    rede.fora = true;
    await contexto.setOffline(true);
    await pagina.evaluate(() => localStorage.setItem("__loginVencido", "1"));
    const abriuEm = Date.now();
    await pagina.reload();
    // (o waitForFunction não roda com a CSP da página: o esperar usa o evaluate)
    const abriu = await esperar(() => document.documentElement.style.visibility !== "hidden" && !!document.querySelector("tr.ag-item"), null, 25000);
    const tempoAbrir = Date.now() - abriuEm;
    confere("login vencido e sem internet: a agenda aparece em poucos segundos (não espera os 30 s)", abriu && tempoAbrir < 6000, tempoAbrir);
    confere("com o usuário do login salvo e a cópia do aparelho", await pagina.evaluate(() => usuarioAgenda === "u1" && agendamentos.length > 0 && $("btnOffline").textContent.includes("Sem conexão")), await aviso());
    await pagina.evaluate(() => localStorage.removeItem("__loginVencido"));
    await contexto.setOffline(false);
    rede.fora = false;

});
