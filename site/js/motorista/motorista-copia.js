// ======================================
// MINHAS ENTREGAS - SEM INTERNET
// ======================================
// A Minhas entregas abre e mostra a lista sem internet (o motorista na estrada, sem sinal). A página abre pela cópia do sw-avisos.js (registrado a cada abertura com internet, depois da 1ª carga: prepararPaginaSemInternet), e a última carga boa fica no aparelho (dados-no-aparelho.js), uma cópia por login (e, no "Ver como" do admin, por motorista): a lista da entregas_motorista, as fotos dela (o ✓ dos passos) e as NF de remessa dos serviços de hoje em diante (o cliente confere antes de assinar). Sem internet ou sem resposta (erroDeRede, banco.js), a lista e as fotos saem da cópia, com o aviso "📴 Sem internet: lista de hoje, 07:42" em cima, e a NF abre pela cópia; a internet voltou (o evento online): carrega de novo. O Sair apaga as cópias (PREFIXO_COPIA_APARELHO). Carregar antes de motorista-init.js.
//
// A NF fica inteira no aparelho, uma chave para cada (só no IndexedDB: o localStorage não guarda
// arquivo), e a lista das guardadas numa chave só: a NF do serviço que saiu da lista (ou que já
// passou) sai do aparelho na próxima carga com internet.


// a hora da cópia que está na tela (0 = a lista veio do servidor)
let listaMotoristaDaCopiaEm = 0;

// o login deste aparelho (usuarioDoAparelho, dispositivo.js), lido uma vez (as fotos salvas sem
// internet também são dele: motorista-fotos-salvas.js)
let usuarioCopiaMotorista = null;

// as NF são guardadas uma leva por vez (duas cargas seguidas não baixam a mesma NF duas vezes)
let nfsMotoristaAndando = Promise.resolve();


function usuarioDaCopiaMotorista(){

    if(!usuarioCopiaMotorista) usuarioCopiaMotorista = usuarioDoAparelho();

    return usuarioCopiaMotorista;
}


// copia-motorista-<nome>:<login>:<o motorista do "Ver como", ou "eu">; "" sem o login
async function chaveCopiaMotorista(nome){

    const usuario = await usuarioDaCopiaMotorista();

    return usuario ? `${PREFIXO_COPIA_APARELHO}motorista-${nome}:${usuario}:${verComoMotorista() || "eu"}` : "";
}


// depois do Sair (aparelhoLimpo, dados-no-aparelho.js), não guarda mais
async function guardarCopiaMotorista(nome, valor){

    const chave = await chaveCopiaMotorista(nome);

    if(!chave || aparelhoLimpo) return false;

    return gravarNoAparelho(chave, { em: Date.now(), valor });
}


// { em, valor } ou null
async function lerCopiaMotorista(nome){

    const chave = await chaveCopiaMotorista(nome);

    const copia = chave ? await lerNoAparelho(chave) : null;

    return copia && copia.valor != null ? copia : null;
}


// lê do banco e guarda a cópia (nome: "entregas" ou "fotos"); sem internet ou sem resposta
// (erroDeRede), a cópia guardada. ler() devolve a promessa do valor e joga o erro. { valor, copiaEm:
// 0 } do banco ou { valor, copiaEm: a hora da cópia }; outro erro, ou sem cópia, é jogado (throw)
async function lerComCopiaMotorista(nome, ler){

    try{

        const valor = await ler();

        guardarCopiaMotorista(nome, valor);

        return { valor, copiaEm: 0 };

    }catch(erro){

        const copia = erroDeRede(erro) ? await lerCopiaMotorista(nome) : null;

        if(!copia) throw erro;

        return { valor: copia.valor, copiaEm: copia.em };
    }
}


// ======================================
// AS NF DE REMESSA
// ======================================

function chaveNfMotorista(usuario, caminho){

    return `${PREFIXO_COPIA_APARELHO}motorista-nf:${usuario}:${caminho}`;
}


// true = a NF ficou no aparelho (sem IndexedDB, não guarda: o localStorage não guarda arquivo)
async function guardarNfMotorista(usuario, caminho){

    try{

        if(!(await abrirBancoLocal())) return false;

        const { blob } = await arquivoDaFoto(caminho);

        return !aparelhoLimpo && await gravarNoAparelho(chaveNfMotorista(usuario, caminho), { blob });

    }catch(erro){

        // sem internet: fica para a próxima carga
        return false;
    }
}


// as NF dos serviços de hoje em diante. comInternet (as fotos vieram do banco): guarda as que
// faltam e tira as que saíram da lista. Com ou sem, põe as guardadas na memória das fotos
// (arquivosFotos, fotos-entregas.js): a NF abre sem internet
function prepararNfsMotorista(entregas, fotos, comInternet){

    nfsMotoristaAndando = nfsMotoristaAndando.then(async () => {

        const usuario = await usuarioDaCopiaMotorista();

        if(!usuario || aparelhoLimpo) return;

        const chaveLista = `${PREFIXO_COPIA_APARELHO}motorista-nfs:${usuario}`;

        const guardadas = (await lerNoAparelho(chaveLista))?.caminhos || [];

        let caminhos = guardadas;

        if(comInternet){

            const hoje = dataISO(0);

            const deHojeEmDiante = new Set(entregas.filter(entrega => String(entrega.data || "") >= hoje).map(entrega => Number(entrega.id)));

            const querem = fotos.filter(foto => foto.tipo === "nf" && deHojeEmDiante.has(Number(foto.agendamento_id))).map(foto => foto.caminho);

            for(const caminho of guardadas.filter(caminho => !querem.includes(caminho))){

                await gravarNoAparelho(chaveNfMotorista(usuario, caminho), null);
            }

            caminhos = [];

            for(const caminho of querem){

                if(guardadas.includes(caminho) || await guardarNfMotorista(usuario, caminho)) caminhos.push(caminho);
            }

            if(aparelhoLimpo) return;

            await gravarNoAparelho(chaveLista, { caminhos });
        }

        for(const caminho of caminhos){

            if(arquivosFotos.has(caminho)) continue;

            const guardada = await lerNoAparelho(chaveNfMotorista(usuario, caminho));

            if(guardada?.blob instanceof Blob) arquivosFotos.set(caminho, Promise.resolve({ blob: guardada.blob, url: URL.createObjectURL(guardada.blob) }));
        }

    }).catch(erro => console.warn("[motorista] Não deu para guardar as NF no aparelho:", erro?.message || erro));

    return nfsMotoristaAndando;
}


// ======================================
// O AVISO E A VOLTA DA INTERNET
// ======================================

// "hoje, 07:42", "ontem, 18:10" ou "29/12, 18:10"
function quandoDaCopiaMotorista(em){

    const data = new Date(em);

    const hora = data.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

    const ontem = new Date();

    ontem.setDate(ontem.getDate() - 1);

    if(data.toDateString() === new Date().toDateString()) return `hoje, ${hora}`;

    if(data.toDateString() === ontem.toDateString()) return `ontem, ${hora}`;

    return `${String(data.getDate()).padStart(2, "0")}/${String(data.getMonth() + 1).padStart(2, "0")}, ${hora}`;
}


// em cima da lista, só com a lista da cópia na tela
function desenharAvisoSemInternet(){

    const aviso = $("avisoSemInternet");

    if(!aviso) return;

    aviso.hidden = !listaMotoristaDaCopiaEm;

    aviso.textContent =
        listaMotoristaDaCopiaEm
            ? `📴 Sem internet: lista de ${quandoDaCopiaMotorista(listaMotoristaDaCopiaEm)}. Atualiza sozinha quando a conexão voltar.`
            : "";
}


// a página passa a abrir sem internet (a cópia do sw-avisos.js, que também mostra os 🔔 avisos). Só
// em https (ou no próprio computador)
function prepararPaginaSemInternet(){

    try{

        if(!window.isSecureContext || !("serviceWorker" in navigator)) return;

        navigator.serviceWorker
            .register(SW_AVISOS, { scope: ESCOPO_AVISOS })
            .catch(erro => console.warn("[motorista] Não deu para preparar a página sem internet:", erro?.message || erro));

        // pede para o navegador não apagar a cópia quando faltar espaço
        navigator.storage?.persist?.().catch(() => {});

    }catch(erro){

        console.warn("[motorista] Não deu para preparar a página sem internet:", erro?.message || erro);
    }
}


// a internet voltou com a lista da cópia na tela: carrega de novo
window.addEventListener("online", () => {

    if(listaMotoristaDaCopiaEm) carregarEntregasMotorista();
});
