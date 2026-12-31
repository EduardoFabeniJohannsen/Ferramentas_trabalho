// Minhas entregas: a foto tirada sem internet fica salva no celular (motorista-fotos-salvas.js). Sem
// internet, ou com a conexão caindo no envio, a foto sai pronta na hora (reduzida, com o carimbo do
// momento) e fica no aparelho, com o "📴 Foto salva, esperando conexão para enviar" no passo e o total
// em cima da lista: o passo conta como feito (o próximo passo é o seguinte), o ✅ Concluir espera ela
// subir, o Sair avisa e não apaga, e outro login não vê. A conexão voltou: sobem sozinhas, na ordem em
// que foram tiradas (a de carregar põe o serviço Em rota), e saem do aparelho. O ⬇️ baixa, o 🗑️ apaga
// e o Enviar agora sem conexão avisa; a de serviço que saiu da lista não sobe (o banco não deixa):
// fica em cima da lista, com o motivo, e não segura as outras. Sem o IndexedDB, o erro de sempre.
// Banco simulado: nada aqui toca o Supabase de produção.
const { abrirPagina, dia, captura } = require("./apoio-agenda.js");

// uma foto qualquer (PNG 4 x 3)
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAQAAAADCAIAAAA7ljmRAAAAGElEQVR4nGM4YSN3IkXuRI/ciS1yDDg5AEESEGkPOdNJAAAAAElFTkSuQmCC", "base64");

const entrega = (id, horario) => ({ id, data: dia(0), horario, tipo: "Entrega", status: "Confirmado", plataforma: `WAE18R00${id}`, cliente: `Cliente ${id}`,
    destino_nome: `Obra ${id}`, frustrado_motivo: null, frustrado_em: null });

const RESPOSTA = { motorista: { id: 7, nome: "João Silva", transportadora: "Trans A" }, entregas: [entrega(1, "07:00"), entrega(2, "08:00")] };

const SEM_CONEXAO = "📴 Ainda sem conexão: as fotos continuam salvas e sobem sozinhas quando a conexão voltar";

// o GPS e a permissão de mentira (a foto sai com o local na hora) e o login do aparelho (lerSessao é
// do auth-guard.js, trocado pelo falso nos testes): o da sessão
const antesDeAbrir = ({ pagina }) => pagina.addInitScript(() => {
    Object.defineProperty(navigator, "geolocation", { configurable: true, value: {
        watchPosition(ok){ setTimeout(() => ok({ coords: { latitude: -26.91234, longitude: -48.66123, accuracy: 12.4 } }), 10); return 1; },
        clearWatch(){},
        getCurrentPosition(){}
    } });
    Object.defineProperty(navigator, "permissions", { configurable: true, value: { query: async () => Object.assign(new EventTarget(), { state: "granted" }) } });
    window.lerSessao = () => supabaseClient.auth.getSession();
});

abrirPagina("motorista.html", { fotos_entregas: [], "rpc:entregas_motorista": RESPOSTA, "rpc:servico_em_rota": { status: "Em rota", mudou: true } },
    async ({ pagina, contexto, confere, erros, dialogos }) => {

    // (a CSP barra o waitForFunction: confere de tempo em tempo)
    const esperar = async (teste, arg, tempo = 8000) => {
        const fim = Date.now() + tempo;
        while(Date.now() < fim){
            if(await pagina.evaluate(teste, arg).catch(() => false)) return true;
            await pagina.waitForTimeout(50);
        }
        return false;
    };

    // o banco de mentira: o storage não sabe da internet (sem ela, falha como o de verdade; em
    // __falhas, [começo do caminho, erro, só uma vez] falha mesmo com ela), a leitura das fotos
    // devolve também as que subiram e o carimbo de cada foto fica em __carimbos
    await pagina.evaluate(() => {
        window.__falhas = [];
        const deVerdade = supabaseClient.storage.from;
        supabaseClient.storage.from = (balde) => {
            const original = deVerdade(balde);
            return { ...original, upload: async (caminho, arquivo) => {
                if(!navigator.onLine) return { data: null, error: { message: "Failed to fetch" } };
                const falha = window.__falhas.find(([comeco]) => caminho.startsWith(comeco));
                if(!falha) return original.upload(caminho, arquivo);
                if(falha[2]) window.__falhas.splice(window.__falhas.indexOf(falha), 1);
                return { data: null, error: falha[1] };
            } };
        };
        const lerDoBanco = lerFotosEntregas;
        window.lerFotosEntregas = async (opcoes) => [...await lerDoBanco(opcoes), ...window.__gravados
            .filter(gravado => gravado.tabela === "fotos_entregas" && gravado.modo === "insert" && (!opcoes?.ids || opcoes.ids.includes(gravado.dados.agendamento_id)))
            .map((gravado, posicao) => ({ id: 900 + posicao, usuario: "u1", criado_em: new Date().toISOString(), ...gravado.dados }))];
        window.__carimbos = [];
        const carimbo = desenharCarimbo;
        window.desenharCarimbo = (canvas, linhas) => { window.__carimbos.push(linhas); return carimbo(canvas, linhas); };
    });

    const toast = () => pagina.innerText("#toast");
    const enviados = () => pagina.evaluate(() => window.__enviados.map(enviado => enviado.caminho));
    const salvas = () => pagina.evaluate(async () => ({
        memoria: fotosSalvasMotorista.map(salva => `${salva.agendamento_id}:${salva.tipo}:${salva.marca}`),
        noAparelho: (await lerNoAparelho("fotos-salvas:u1"))?.itens?.length || 0
    }));
    // tira a foto pelo botão do passo (no serviço aberto) e espera a fila acabar
    const tirar = async (id, botao) => {
        await pagina.evaluate(() => { document.getElementById("toast").innerText = ""; });
        await pagina.evaluate((id) => abrirServicoMotorista(id), id);
        const seletor = `.fotos-motorista[data-agendamento="${id}"] ${botao}`;
        await esperar((seletor) => !!document.querySelector(seletor), seletor);
        const [escolha] = await Promise.all([pagina.waitForEvent("filechooser"), pagina.click(seletor)]);
        await escolha.setFiles({ name: "foto.png", mimeType: "image/png", buffer: PNG });
        return esperar((id) => !filaFotosMotorista.length && !enviosFotosMotorista.has(id) && document.getElementById("toast").innerText !== "", id);
    };
    const passo = (id, marca) => pagina.evaluate(([id, marca]) => {
        const linha = document.querySelector(`.fotos-motorista[data-agendamento="${id}"] .passo-servico[data-passo="${marca}"]`);
        const bloco = linha?.querySelector(".fotos-salvas");
        return {
            feito: !!linha?.classList.contains("feito"), esperando: !!linha?.classList.contains("esperando"),
            estado: linha?.querySelector(".estado-passo")?.textContent || "", aviso: bloco?.querySelector(".aviso-foto-salva")?.textContent || "",
            botoes: [...(bloco?.querySelectorAll("button") || [])].map(botao => botao.textContent.trim()),
            camera: linha?.querySelector(".btn-foto-motorista")?.textContent || ""
        };
    }, [id, marca]);
    const topo = () => pagina.evaluate(() => ({ visivel: !$("avisoFotosSalvas").hidden, texto: $("avisoFotosSalvas").innerText }));
    const barra = (id) => pagina.evaluate((id) => document.querySelector(`.entrega-motorista[data-id="${id}"] .rodape-servico`)?.innerText.trim() || "", id);
    const chips = (id) => pagina.evaluate((id) => [...document.querySelectorAll(`.entrega-motorista[data-id="${id}"] .passo-curto`)].map(chip => chip.textContent), id);

    // ---------- sem internet: a foto fica salva no celular ----------
    await contexto.setOffline(true);
    await tirar(1, '.foto-maquina[data-marca="carga"]');
    confere("sem internet: a foto não sobe e o toast diz que ficou salva",
        (await toast()) === "📴 Foto salva, esperando conexão para enviar" && (await enviados()).length === 0, [await toast(), await enviados()]);
    const guardada = await pagina.evaluate(async () => {
        const [salva] = fotosSalvasMotorista;
        const arquivo = (await lerNoAparelho(`foto-salva:u1:${salva.chave}`))?.blob;
        return { salva, lista: (await lerNoAparelho("fotos-salvas:u1"))?.itens?.length, tipo: arquivo?.type, tamanho: arquivo?.size || 0, carimbo: window.__carimbos.at(-1) || [] };
    });
    confere("fica no aparelho pronta (o JPEG com o carimbo do momento, feito na hora), com o serviço e o momento",
        guardada.lista === 1 && guardada.salva.agendamento_id === 1 && guardada.salva.tipo === "maquina" && guardada.salva.marca === "carga" &&
        guardada.tipo === "image/jpeg" && guardada.tamanho > 0 && guardada.carimbo[0] === "Carregando na W Rental", guardada);
    confere("o passo conta como feito: o aviso, a miniatura (do aparelho), o ⬇️, o 🗑️ e o Enviar agora",
        await esperar(() => /^blob:/.test(document.querySelector('.fotos-motorista[data-agendamento="1"] .passo-servico[data-passo="carga"] .foto-salva img')?.src || "")) &&
        JSON.stringify(await passo(1, "carga")) === JSON.stringify({ feito: false, esperando: true, estado: "📴 1 foto salva no celular",
            aviso: "📴 Foto salva, esperando conexão para enviar", botoes: ["⬇️", "🗑️", "Enviar agora"], camera: "📷 Mais uma foto" }), await passo(1, "carga"));
    confere("em cima da lista: o total esperando a conexão, com o Enviar agora", await esperar(() => !$("avisoFotosSalvas").hidden) &&
        (await topo()).texto.includes("📴 1 foto salva no celular, esperando conexão para enviar") && (await topo()).texto.includes("Enviar agora"), await topo());
    confere("o próximo passo é o seguinte (o salvo não pede de novo) e o passo curto espera: ⏳ Carregou",
        (await barra(1)).startsWith("📷 Foto descarregando no cliente") && JSON.stringify(await chips(1)) === JSON.stringify(["⏳ Carregou", "Descarregar", "Canhoto"]),
        [await barra(1), await chips(1)]);
    await pagina.screenshot({ path: captura("motorista-foto-salva.png") });

    // as outras também ficam, na ordem; tudo salvo, o concluir espera
    await tirar(1, '.foto-maquina[data-marca="descarga"]');
    await tirar(1, ".foto-canhoto");
    confere("as outras também ficam, na ordem em que foram tiradas",
        JSON.stringify(await salvas()) === JSON.stringify({ memoria: ["1:maquina:carga", "1:maquina:descarga", "1:canhoto:"], noAparelho: 3 }), await salvas());
    confere("tudo salvo: sem próximo passo, a barra diz que esperam a conexão", (await barra(1)).startsWith("📴 3 fotos salvas, esperando conexão para enviar"), await barra(1));
    await pagina.click('.entrega-motorista[data-id="1"] .btn-concluir-motorista');
    const falta = await pagina.evaluate(() => document.querySelector('.entrega-motorista[data-id="1"] .falta-concluir')?.textContent || "");
    confere("o ✅ Concluir espera as fotos salvas subirem (e não chama o banco)",
        falta === "Para concluir, falta: ⏳ as fotos salvas no celular subirem (precisa de conexão)" &&
        !(await pagina.evaluate(() => (window.__rpcs || []).some(([nome]) => nome === "concluir_servico_motorista"))), falta);

    // ---------- o Sair e outro login ----------
    const aviso = await pagina.evaluate(() => avisoAntesDeSair());
    confere("o Sair avisa: as fotos ficam no celular e sobem no próximo login",
        aviso === "3 fotos tiradas sem internet ainda não subiram: elas ficam salvas neste celular e sobem quando você entrar de novo.", aviso);
    const depoisDoSair = await pagina.evaluate(async () => {
        await limparAparelhoAoSair("u1");
        aparelhoLimpo = false;
        const lista = (await lerNoAparelho("fotos-salvas:u1"))?.itens || [];
        const arquivos = await Promise.all(lista.map(salva => lerNoAparelho(`foto-salva:u1:${salva.chave}`)));
        return lista.length === 3 && arquivos.every(arquivo => arquivo?.blob instanceof Blob);
    });
    confere("o Sair não apaga as fotos salvas", depoisDoSair);
    const outro = await pagina.evaluate(async () => {
        usuarioCopiaMotorista = Promise.resolve("u9");
        await carregarFotosSalvasMotorista(true);
        const resultado = { salvas: fotosSalvasMotorista.length, topo: !$("avisoFotosSalvas").hidden, aviso: avisoAntesDeSair() };
        usuarioCopiaMotorista = null;
        await carregarFotosSalvasMotorista(true);
        return resultado;
    });
    confere("outro login neste celular não vê as fotos do outro (nem o Sair avisa delas)", outro.salvas === 0 && !outro.topo && outro.aviso === "", outro);

    // ---------- ⬇️, 🗑️ e o Enviar agora sem conexão ----------
    await pagina.evaluate(() => abrirServicoMotorista(1));
    const [baixada] = await Promise.all([pagina.waitForEvent("download"),
        pagina.click('.fotos-motorista[data-agendamento="1"] .passo-servico[data-passo="carga"] .foto-salva .btn-baixar-foto')]);
    confere("⬇️ baixa a foto salva (para mandar pelo WhatsApp)", /^foto-1-maquina-1-\d+-[a-z0-9]+\.jpg$/.test(baixada.suggestedFilename()), baixada.suggestedFilename());
    await tirar(1, '.foto-maquina[data-marca="carga"]');
    const apagada = await pagina.evaluate(() => fotosSalvasMotorista.at(-1).chave);
    await pagina.evaluate(() => { document.getElementById("toast").innerText = ""; });
    await pagina.click('.fotos-motorista[data-agendamento="1"] .passo-servico[data-passo="carga"] .foto-salva:last-child .btn-apagar-foto');
    confere("🗑️ apaga a foto salva (pergunta antes): sai do celular", await esperar(async (chave) =>
        fotosSalvasMotorista.length === 3 && (await lerNoAparelho("fotos-salvas:u1"))?.itens?.length === 3 && !(await lerNoAparelho(`foto-salva:u1:${chave}`)) &&
        document.getElementById("toast").innerText === "Foto salva apagada", apagada) && dialogos.some(texto => texto.startsWith("Apagar esta foto salva?")), await salvas());
    await pagina.click('.fotos-motorista[data-agendamento="1"] .passo-servico[data-passo="carga"] .btn-enviar-salvas');
    confere("Enviar agora sem conexão: avisa que elas continuam salvas", await esperar((texto) => document.getElementById("toast").innerText === texto, SEM_CONEXAO) &&
        (await enviados()).length === 0, await toast());

    // ---------- a conexão voltou: sobem sozinhas, na ordem ----------
    const chaves = await pagina.evaluate(() => fotosSalvasMotorista.map(salva => salva.chave));
    await contexto.setOffline(false);
    confere("a conexão voltou: sobem sozinhas, na ordem em que foram tiradas, prontas (JPEG)", await esperar(() => window.__enviados.length === 3 && !fotosSalvasMotorista.length, null, 10000) &&
        await pagina.evaluate(() => ["1/maquina-carga-", "1/maquina-descarga-", "1/canhoto-"].every((comeco, posicao) => window.__enviados[posicao].caminho.startsWith(comeco)) &&
            window.__enviados.every(enviado => enviado.tipo === "image/jpeg")), await enviados());
    confere("saem do aparelho", await esperar(async (chaves) => !(await lerNoAparelho("fotos-salvas:u1")) &&
        (await Promise.all(chaves.map(chave => lerNoAparelho(`foto-salva:u1:${chave}`)))).every(arquivo => !arquivo), chaves));
    confere("o toast diz quantas subiram e a de carregar pôs o serviço Em rota", await esperar(() => document.getElementById("toast").innerText === "3 fotos salvas foram enviadas") &&
        await pagina.evaluate(() => window.__rpcs.some(([nome, args]) => nome === "servico_em_rota" && args.p_agendamento_id === 1) && entregaDoMotorista(1).status === "Em rota"), await toast());
    confere("os passos ficam feitos (lidos de novo do banco), sem o aviso, e o próximo é o ✅ Concluir", await esperar(() =>
        ["carga", "descarga", "canhoto"].every(marca => document.querySelector(`.fotos-motorista[data-agendamento="1"] .passo-servico[data-passo="${marca}"]`)?.classList.contains("feito")) &&
        !document.querySelector(".fotos-salvas") && $("avisoFotosSalvas").hidden &&
        (document.querySelector('.entrega-motorista[data-id="1"] .rodape-servico')?.innerText || "").startsWith("✅ Concluir serviço")), [await passo(1, "carga"), await barra(1)]);

    // ---------- com internet, mas a conexão caiu no envio ----------
    await pagina.evaluate(() => window.__falhas.push(["2/", { message: "TypeError: Failed to fetch" }, true]));
    await tirar(2, '.foto-maquina[data-marca="carga"]');
    confere("com internet, mas a conexão caiu no envio: a foto fica salva",
        (await toast()) === "📴 Foto salva, esperando conexão para enviar" && JSON.stringify((await salvas()).memoria) === '["2:maquina:carga"]', [await toast(), await salvas()]);
    await pagina.click('.fotos-motorista[data-agendamento="2"] .passo-servico[data-passo="carga"] .btn-enviar-salvas');
    confere("Enviar agora: sobe", await esperar(() => !fotosSalvasMotorista.length && window.__enviados.some(enviado => enviado.caminho.startsWith("2/maquina-carga-")) &&
        document.getElementById("toast").innerText === "A foto salva foi enviada"), await toast());

    // ---------- a de serviço que saiu da lista não sobe e não segura as outras ----------
    await contexto.setOffline(true);
    await tirar(2, '.foto-maquina[data-marca="descarga"]');
    await tirar(1, '.foto-maquina[data-marca="carga"]');
    // o serviço 2 foi passado para outro motorista: some da lista e o banco não deixa pôr foto nele
    await pagina.evaluate((resposta) => {
        const deVerdade = supabaseClient.rpc;
        supabaseClient.rpc = async (nome, args) => nome === "entregas_motorista" ? ((window.__rpcs = window.__rpcs || []).push([nome, args]), { data: resposta, error: null }) : deVerdade(nome, args);
        window.__falhas.push(["2/", { statusCode: "403", message: "new row violates row-level security policy" }, false]);
        fecharServicoMotorista();
        document.getElementById("toast").innerText = "";
    }, { ...RESPOSTA, entregas: [RESPOSTA.entregas[0]] });
    await contexto.setOffline(false);
    confere("a que o banco recusa fica (com o motivo) e a seguinte sobe", await esperar(() => fotosSalvasMotorista.length === 1 && fotosSalvasMotorista[0].agendamento_id === 2 &&
        window.__enviados.filter(enviado => enviado.caminho.startsWith("1/maquina-carga-")).length === 2 &&
        document.getElementById("toast").innerText === "A foto salva foi enviada · Sem permissão para pôr foto neste agendamento."), [await toast(), await salvas()]);
    await pagina.evaluate(async () => { await carregarEntregasMotorista(); });
    // (a carga lê as fotos e tenta de novo a recusada: o 🗑️ espera esse envio acabar)
    await pagina.waitForTimeout(300);
    confere("a de serviço que saiu da lista fica em cima dela, com o motivo, o ⬇️ e o 🗑️", await esperar(() => {
        const texto = $("avisoFotosSalvas").innerText;
        return !enviandoFotosSalvas && !$("avisoFotosSalvas").hidden && texto.includes("📴 1 foto salva no celular, esperando conexão para enviar") &&
            texto.includes("1 é de serviço que saiu da sua lista: baixe (⬇️) e mande pelo WhatsApp") && texto.includes("⚠️ Não subiu: Sem permissão para pôr foto neste agendamento.") &&
            !!document.querySelector("#avisoFotosSalvas .foto-salva .btn-baixar-foto") && !!document.querySelector("#avisoFotosSalvas .foto-salva .btn-apagar-foto");
    }), await topo());
    await pagina.click("#avisoFotosSalvas .foto-salva .btn-apagar-foto");
    confere("e o 🗑️ dela tira o aviso", await esperar(() => !fotosSalvasMotorista.length && $("avisoFotosSalvas").hidden), await topo());

    // ---------- sem o IndexedDB: o erro de sempre ----------
    await pagina.evaluate(() => { window.__abrirBancoLocal = abrirBancoLocal; window.abrirBancoLocal = () => Promise.resolve(null); });
    await contexto.setOffline(true);
    await tirar(1, '.foto-maquina[data-marca="descarga"]');
    confere("sem o IndexedDB (que guarda o arquivo): o erro de sempre, e nada fica salvo",
        (await toast()) === "Sem internet: a foto não foi. Tente de novo quando tiver sinal (ela continua no aparelho)." && !(await salvas()).memoria.length, [await toast(), await salvas()]);
    await pagina.evaluate(() => { window.abrirBancoLocal = window.__abrirBancoLocal; });
    await contexto.setOffline(false);

    // (a foto sem como guardar vai para o console de propósito: não conta como erro da página)
    erros.splice(0, erros.length, ...erros.filter(texto => !texto.includes("[motorista] Falha ao enviar a foto")));

}, { esperar: ".entrega-motorista", largura: 420, altura: 900, antesDeAbrir });
