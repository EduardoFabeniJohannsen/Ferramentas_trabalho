// Minhas entregas sem internet (motorista-copia.js; a página em si abre pelo sw-avisos.js, no
// teste-sw-avisos): com internet, a lista, as fotos e as NF de remessa dos serviços de hoje em diante
// (a do serviço que já passou, não) ficam no aparelho, uma cópia por login. Sem internet, a página
// que abre mostra a lista e o ✓ das fotos da cópia, com o 📴 Sem internet e a hora dela em cima (e no
// Atualizado às), e a NF abre pela cópia, sem baixar (a foto, que não fica no aparelho, diz que
// aparece quando a conexão voltar). A internet voltou: carrega sozinha e o aviso
// some. Outro erro (sem o SQL) não usa a cópia; a NF do serviço que saiu da lista sai do aparelho;
// a cópia de um login não vale para outro; o Sair apaga tudo. Banco simulado: nada aqui toca o
// Supabase de produção.
const { abrirPagina, dia, captura } = require("./apoio-agenda.js");

const entrega = (id, data, extra = {}) => ({ id, data, horario: "08:00", tipo: "Entrega", status: "Confirmado", plataforma: `WAE18R00${id}`, cliente: `Cliente ${id}`,
    destino_nome: `Obra ${id}`, frustrado_motivo: null, frustrado_em: null, ...extra });

const RESPOSTA = {
    motorista: { id: 7, nome: "João Silva", transportadora: "Trans A" },
    entregas: [entrega(1, dia(0)), entrega(2, dia(1)), entrega(3, dia(-2), { status: "Concluído" })]
};

const foto = (id, agendamento, tipo, nome, extra = {}) => ({ id, agendamento_id: agendamento, tipo, caminho: `${agendamento}/${nome}`, usuario: "u1",
    email: "joao@exemplo.com.br", criado_em: `${dia(0)}T10:00:00Z`, ...extra });

// a 1 (hoje) com a foto de carregar e a NF; a 3 (já passou), só a NF
const FOTOS = [
    foto(31, 1, "maquina", "maquina-carga-1735000000000-a1.jpg"),
    foto(32, 1, "nf", "nf-1735000000001-a2.pdf", { usuario: "u2", email: "escritorio@exemplo.com.br", numero: "4530" }),
    foto(33, 3, "nf", "nf-1735000000002-c1.pdf", { usuario: "u2", email: "escritorio@exemplo.com.br", numero: "4400" })
];

const NF_HOJE = "1/nf-1735000000001-a2.pdf";

const NF_PASSADA = "3/nf-1735000000002-c1.pdf";

// o login do aparelho (lerSessao é do auth-guard.js, trocado pelo falso nos testes): o da sessão
const comLogin = ({ pagina }) => pagina.addInitScript(() => { window.lerSessao = () => supabaseClient.auth.getSession(); });

abrirPagina("motorista.html", { fotos_entregas: FOTOS, "rpc:entregas_motorista": RESPOSTA }, async ({ pagina, contexto, confere, erros }) => {

    const esperar = async (teste, arg, tempo = 6000) => {
        const fim = Date.now() + tempo;
        while(Date.now() < fim){
            if(await pagina.evaluate(teste, arg).catch(() => false)) return true;
            await pagina.waitForTimeout(50);
        }
        return false;
    };
    const noAparelho = (chave) => pagina.evaluate((c) => lerNoAparelho(c), chave);
    const aviso = () => pagina.evaluate(() => ({ visivel: !$("avisoSemInternet").hidden, texto: $("avisoSemInternet").textContent, atualizado: $("motoristaAtualizado").innerText }));
    // o storage de mentira não sabe da internet: sem ela, o download falha como o de verdade. Conta os downloads
    await pagina.evaluate(() => {
        window.__baixados = [];
        const deVerdade = supabaseClient.storage.from;
        supabaseClient.storage.from = (balde) => {
            const original = deVerdade(balde);
            return { ...original, download: async (caminho) => {
                window.__baixados.push(caminho);
                return navigator.onLine ? original.download(caminho) : { data: null, error: { message: "TypeError: Failed to fetch" } };
            } };
        };
    });
    // a função do banco responde outra coisa (ou o original, com null)
    const bancoResponde = (resposta) => pagina.evaluate((r) => {
        window.__rpcOriginal = window.__rpcOriginal || supabaseClient.rpc;
        supabaseClient.rpc = r ? async (nome, args) => { (window.__rpcs = window.__rpcs || []).push([nome, args]); return r; } : window.__rpcOriginal;
    }, resposta);
    const carregar = () => pagina.evaluate(async () => { await carregarEntregasMotorista(); });

    // ---------- com internet: guarda a cópia ----------
    // a carga da abertura não tinha o storage que falha: carrega de novo, para as NF passarem por ele
    await pagina.evaluate(async () => { arquivosFotos.clear(); await gravarNoAparelho("copia-motorista-nfs:u1", null); });
    await carregar();
    confere("com internet: a lista, as fotos e a NF de hoje ficam no aparelho (a do serviço que já passou, não)", await esperar(async ([hoje, passada]) => {
        const lista = await lerNoAparelho("copia-motorista-entregas:u1:eu");
        const fotos = await lerNoAparelho("copia-motorista-fotos:u1:eu");
        const nfs = await lerNoAparelho("copia-motorista-nfs:u1");
        const nf = await lerNoAparelho(`copia-motorista-nf:u1:${hoje}`);
        return lista?.valor?.entregas?.length === 3 && fotos?.valor?.length === 3 && JSON.stringify(nfs?.caminhos) === JSON.stringify([hoje]) &&
            nf?.blob instanceof Blob && !(await lerNoAparelho(`copia-motorista-nf:u1:${passada}`));
    }, [NF_HOJE, NF_PASSADA]));
    confere("com internet: sem o aviso de sem internet", !(await aviso()).visivel, await aviso());
    const baixadas = await pagina.evaluate(() => window.__baixados.length);
    await carregar();
    await pagina.waitForTimeout(300);
    confere("a NF já guardada não é baixada de novo na próxima carga", (await pagina.evaluate(() => window.__baixados.length)) === baixadas, await pagina.evaluate(() => window.__baixados));

    // ---------- sem internet: a página abre com a cópia ----------
    const copiaEm = (await noAparelho("copia-motorista-entregas:u1:eu")).em;
    const hora = await pagina.evaluate((em) => new Date(em).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }), copiaEm);
    await contexto.setOffline(true);
    // como a página que abre sem internet: nada na memória
    await pagina.evaluate(() => { dadosMotorista = null; fotosMotorista = new Map(); arquivosFotos.clear(); window.__baixados = []; });
    await carregar();
    confere("sem internet: a lista da cópia aparece", await esperar(() => !!document.querySelector('.entrega-motorista[data-id="1"]') && dadosMotorista?.entregas?.length === 3));
    let estado = await aviso();
    confere("sem internet: o 📴 em cima diz de quando é a lista (e o Atualizado às também)",
        estado.visivel && estado.texto.startsWith(`📴 Sem internet: lista de hoje, ${hora}`) && estado.atualizado === `Atualizado às ${hora}`, { estado, hora });
    confere("sem internet: as fotos da cópia (o ✓ dos passos)", await esperar(() => fotosMotorista.get(1)?.length === 2));
    await pagina.evaluate(() => abrirServicoMotorista(1));
    confere("sem internet: a NF abre pela cópia, sem baixar", await esperar(() =>
        /^blob:/.test(document.querySelector('.entrega-motorista[data-id="1"] a.arquivo-pdf')?.href || "") && !window.__baixados.includes("1/nf-1735000000001-a2.pdf")));
    confere("sem internet: a foto que não fica no aparelho diz que aparece quando a conexão voltar", await esperar(() =>
        (document.querySelector('.entrega-motorista[data-id="1"] .foto-falhou img')?.alt || "").startsWith("📴 Sem internet")));
    await pagina.screenshot({ path: captura("motorista-sem-internet.png") });

    // ---------- a internet volta ----------
    const cargas = () => pagina.evaluate(() => (window.__rpcs || []).filter(([nome]) => nome === "entregas_motorista").length);
    const antes = await cargas();
    await contexto.setOffline(false);
    confere("a internet voltou: carrega sozinha e o aviso some", await esperar(([n]) => (window.__rpcs || []).filter(([nome]) => nome === "entregas_motorista").length > n && $("avisoSemInternet").hidden, [antes]));

    // ---------- o que não usa a cópia ----------
    await bancoResponde({ data: null, error: { code: "PGRST202", message: "Could not find the function public.entregas_motorista" } });
    await pagina.evaluate(() => { dadosMotorista = null; });
    await carregar();
    confere("outro erro (sem o SQL) não usa a cópia: avisa", await pagina.evaluate(() => situacaoMotorista === "sem-sql" && $("avisoSemInternet").hidden));

    // o serviço 1 saiu da lista: a NF dele sai do aparelho
    await bancoResponde({ data: { ...RESPOSTA, entregas: RESPOSTA.entregas.filter(item => item.id !== 1) }, error: null });
    await carregar();
    confere("a NF do serviço que saiu da lista sai do aparelho", await esperar(async (nf) =>
        JSON.stringify((await lerNoAparelho("copia-motorista-nfs:u1"))?.caminhos) === "[]" && !(await lerNoAparelho(`copia-motorista-nf:u1:${nf}`)), NF_HOJE));
    await bancoResponde(null);
    await carregar();

    // a cópia é do login: outro login neste aparelho, sem internet, não vê a lista dele
    await contexto.setOffline(true);
    await pagina.evaluate(async () => { usuarioCopiaMotorista = Promise.resolve("u9"); dadosMotorista = null; await carregarEntregasMotorista(); });
    confere("outro login, sem internet: a cópia do outro não aparece", await pagina.evaluate(() =>
        situacaoMotorista === "erro" && !dadosMotorista && $("avisoSemInternet").hidden && $("listaMotorista").innerText.includes("Não deu para carregar")));
    await pagina.evaluate(() => { usuarioCopiaMotorista = null; });
    await contexto.setOffline(false);

    // ---------- o Sair ----------
    await carregar();
    await esperar(async () => !!(await lerNoAparelho("copia-motorista-entregas:u1:eu")) && !!(await lerNoAparelho("copia-motorista-fotos:u1:eu")));
    await pagina.evaluate(async () => { await limparAparelhoAoSair("u1"); });
    const sobrou = await pagina.evaluate(async (nf) => {
        const chaves = ["copia-motorista-entregas:u1:eu", "copia-motorista-fotos:u1:eu", "copia-motorista-nfs:u1", `copia-motorista-nf:u1:${nf}`];
        return (await Promise.all(chaves.map(chave => lerNoAparelho(chave)))).map((valor, posicao) => valor ? chaves[posicao] : "").filter(Boolean);
    }, NF_HOJE);
    confere("o Sair apaga a cópia da lista, das fotos e das NF", sobrou.length === 0, sobrou);

    // (sem o SQL e o outro login sem cópia vão para o console de propósito: não contam como erro da página)
    erros.splice(0, erros.length, ...erros.filter(texto => !texto.includes("[motorista] Falha ao carregar as entregas")));

}, { esperar: ".entrega-motorista", largura: 420, altura: 900, antesDeAbrir: comLogin });
