// ======================================
// MINHAS ENTREGAS - FOTOS SALVAS SEM INTERNET
// ======================================
// A foto tirada sem sinal (na estrada, na obra) não se perde: sai pronta na hora (reduzida e com o carimbo do momento, do dia, da hora e do local em que foi tirada: motorista-fotos-envio.js), fica salva no celular e sobe sozinha quando a conexão volta (o aviso do navegador e cada carga das fotos com internet), na ordem em que foi tirada. O passo dela conta como feito (motorista-passos.js), com o "📴 Foto salva, esperando conexão para enviar", a miniatura com o ⬇️ (para mandar pelo WhatsApp se nada der certo) e o 🗑️, e o Enviar agora; o total fica em cima da lista, com as de serviço que saiu da lista do motorista (o banco não deixa subir: ele baixa e manda). O ✅ Concluir espera elas subirem (motorista-concluir.js). O Sair avisa e não apaga: elas sobem no próximo login do mesmo motorista neste celular (avisoAntesDeSair, motorista-pendentes.js). Sem o IndexedDB, a foto sem sinal dá o erro de sempre (tente de novo quando tiver sinal). Carregar antes de motorista-init.js.
//
// No banco do aparelho (dados-no-aparelho.js), uma chave por foto (foto-salva:<login>:<chave>, com o
// arquivo) e a lista das do login numa só (fotos-salvas:<login>), fora do copia-
// (PREFIXO_COPIA_APARELHO), que o Sair apaga. A lista fica também na memória (fotosSalvasMotorista),
// lida na abertura: os passos são desenhados sem esperar o aparelho. Na volta da conexão, a que falha
// por outro motivo (o serviço saiu da lista dele) fica, com o motivo, e as outras seguem.


const PREFIXO_FOTOS_SALVAS = "fotos-salvas:";

const PREFIXO_FOTO_SALVA = "foto-salva:";

// no lugar do caminho do bucket, na memória das fotos (arquivosFotos, fotos-entregas.js): a miniatura
// e o ⬇️ leem o arquivo do aparelho
const PREFIXO_CAMINHO_SALVA = "salva:";

// as do login, na ordem em que foram tiradas: [{ chave, agendamento_id, tipo, marca, tirada_em }]
let fotosSalvasMotorista = [];

// a leitura da lista do aparelho (uma vez, na abertura)
let leituraFotosSalvas = null;

// as mudanças da lista, uma de cada vez: a foto nova e a que subiu não se atropelam
let gravacaoFotosSalvas = Promise.resolve();

let enviandoFotosSalvas = false;

// chave -> o motivo de não ter subido (outro erro que não a falta de internet)
const errosFotosSalvas = new Map();

const AVISO_SALVAS_SEM_CONEXAO = "📴 Ainda sem conexão: as fotos continuam salvas e sobem sozinhas quando a conexão voltar";


function chaveListaFotosSalvas(usuario){

    return `${PREFIXO_FOTOS_SALVAS}${usuario}`;
}


function chaveFotoSalva(usuario, chave){

    return `${PREFIXO_FOTO_SALVA}${usuario}:${chave}`;
}


function fotosSalvasDaEntrega(id){

    return fotosSalvasMotorista.filter(salva => Number(salva.agendamento_id) === Number(id));
}


// lê a lista do login deste aparelho (deNovo: o login mudou) e redesenha as fotos
function carregarFotosSalvasMotorista(deNovo = false){

    if(!leituraFotosSalvas || deNovo){

        leituraFotosSalvas = (async () => {

            const usuario = await usuarioDaCopiaMotorista();

            const itens = usuario && await abrirBancoLocal() ? (await lerNoAparelho(chaveListaFotosSalvas(usuario)))?.itens : [];

            fotosSalvasMotorista = Array.isArray(itens) ? itens.filter(salva => salva?.chave && salva.agendamento_id) : [];

            redesenharTodasFotosMotorista();

        })().catch(erro => console.warn("[motorista] Não deu para ler as fotos salvas:", erro?.message || erro));
    }

    return leituraFotosSalvas;
}


// muda a lista do login, no aparelho e na memória. true = gravou
function mudarFotosSalvas(usuario, mudar){

    const vez = gravacaoFotosSalvas.then(async () => {

        const lista = mudar(fotosSalvasMotorista);

        if(!(await gravarNoAparelho(chaveListaFotosSalvas(usuario), lista.length ? { itens: lista } : null))) return false;

        fotosSalvasMotorista = lista;

        return true;
    });

    gravacaoFotosSalvas = vez.catch(() => false);

    return vez;
}


// a foto pronta (reduzida e com o carimbo) fica no celular. true = ficou (sem o IndexedDB, que guarda
// o arquivo, ou sem o login, não fica: quem chamou dá o erro de sempre)
async function salvarFotoMotorista(id, tipo, foto, momento){

    const usuario = await usuarioDaCopiaMotorista();

    if(!usuario || !(await abrirBancoLocal())) return false;

    await carregarFotosSalvasMotorista();

    const salva = {
        chave: `${id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        agendamento_id: Number(id), tipo, marca: momento?.marca || "", tirada_em: new Date().toISOString()
    };

    if(!(await gravarNoAparelho(chaveFotoSalva(usuario, salva.chave), { blob: foto }))) return false;

    if(await mudarFotosSalvas(usuario, lista => [...lista, salva])) return true;

    await gravarNoAparelho(chaveFotoSalva(usuario, salva.chave), null);

    return false;
}


// sobe a foto pronta (devolve a foto enviada); sem internet ou sem resposta, ela fica salva no
// celular (devolve null). Sem como salvar, o erro sobe para quem chamou (motorista-fotos-envio.js)
async function enviarOuSalvarFotoMotorista(id, tipo, pronta, momento){

    // sem internet, nem tenta subir
    if(navigator.onLine === false && await salvarFotoMotorista(id, tipo, pronta, momento)) return null;

    try{

        return await enviarFotoEntrega(id, tipo, pronta, { pronta: true, marca: momento?.marca });

    }catch(erro){

        if(semConexaoFotos(erro) && await salvarFotoMotorista(id, tipo, pronta, momento)) return null;

        throw erro;
    }
}


function semConexaoFotos(erro){

    return erroDeInternet(erro) || erroDeRede(erro);
}


// o arquivo da foto salva, pela memória das fotos (fotos-entregas.js): a miniatura, o ⬇️ e o envio
function arquivoFotoSalva(salva){

    const caminho = `${PREFIXO_CAMINHO_SALVA}${salva.chave}`;

    if(!arquivosFotos.has(caminho)){

        const promessa = (async () => {

            const guardada = await lerNoAparelho(chaveFotoSalva(await usuarioDaCopiaMotorista(), salva.chave));

            if(!(guardada?.blob instanceof Blob)) throw new Error("a foto salva não está mais no celular");

            return { blob: guardada.blob, url: URL.createObjectURL(guardada.blob) };
        })();

        // falhou: lê de novo da próxima vez
        promessa.catch(() => arquivosFotos.delete(caminho));

        arquivosFotos.set(caminho, promessa);
    }

    return arquivosFotos.get(caminho);
}


// subiu ou foi apagada: sai do aparelho, da lista e da memória das fotos
async function tirarFotoSalva(usuario, salva){

    await mudarFotosSalvas(usuario, lista => lista.filter(outra => outra.chave !== salva.chave));

    await gravarNoAparelho(chaveFotoSalva(usuario, salva.chave), null);

    errosFotosSalvas.delete(salva.chave);

    const caminho = `${PREFIXO_CAMINHO_SALVA}${salva.chave}`;

    arquivosFotos.get(caminho)?.then(({ url }) => URL.revokeObjectURL(url)).catch(() => {});

    arquivosFotos.delete(caminho);
}


// sem conexão, o aviso das salvas; outro erro, o de sempre (fotos-entregas.js)
function motivoFotoSalva(erro){

    return semConexaoFotos(erro) ? AVISO_SALVAS_SEM_CONEXAO : mensagemErroFoto(erro);
}


// sobe uma (a foto vai para o cartão; a de carregar põe o serviço Em rota, fotos-momentos.js)
async function enviarUmaFotoSalva(usuario, salva){

    const id = Number(salva.agendamento_id);

    const { blob } = await arquivoFotoSalva(salva);

    const foto = await enviarFotoEntrega(id, salva.tipo, blob, { pronta: true, marca: salva.marca });

    await tirarFotoSalva(usuario, salva);

    fotosMotorista.set(id, [...(fotosMotorista.get(id) || []), foto]);

    if(await ficarEmRotaPelaFoto(entregaDoMotorista(id), salva.marca)) desenharMotorista();
}


// as salvas do login, na ordem em que foram tiradas, uma de cada vez. Sem conexão, para (tenta da
// próxima vez); outro erro, ela fica com o motivo e as outras seguem. avisarErro: o toque no Enviar agora
async function enviarFotosSalvasMotorista(avisarErro = false){

    await carregarFotosSalvasMotorista();

    const usuario = await usuarioDaCopiaMotorista();

    if(enviandoFotosSalvas || !usuario || !fotosSalvasMotorista.length) return;

    if(navigator.onLine === false){

        if(avisarErro) mostrarToast(AVISO_SALVAS_SEM_CONEXAO, true);

        return;
    }

    enviandoFotosSalvas = true;

    let enviadas = 0;

    let falhou = null;

    try{

        // o "⏳ Enviando..." no lugar do aviso
        redesenharTodasFotosMotorista();

        for(const salva of [...fotosSalvasMotorista]){

            try{

                await enviarUmaFotoSalva(usuario, salva);

                enviadas++;

            }catch(erro){

                if(semConexaoFotos(erro)) throw erro;

                if(faltaSqlFotos(erro)) semSqlFotosMotorista = true;

                errosFotosSalvas.set(salva.chave, mensagemErroFoto(erro));

                falhou = erro;
            }
        }

    }catch(erro){

        falhou = erro;

    }finally{

        enviandoFotosSalvas = false;

        fimEnvioFotosSalvas(enviadas, falhou, avisarErro);
    }
}


// o toast, a agenda avisada e as fotos lidas de novo do banco (a leitura que já estava a caminho não
// tinha estas)
function fimEnvioFotosSalvas(enviadas, falhou, avisarErro){

    if(falhou) console.warn("[motorista] Foto salva que ainda não subiu:", falhou);

    const textos = [enviadas > 1 ? `${enviadas} fotos salvas foram enviadas` : enviadas ? "A foto salva foi enviada" : ""];

    if(falhou && (avisarErro || enviadas)) textos.push(motivoFotoSalva(falhou));

    if(textos.some(Boolean)) mostrarToast(textos.filter(Boolean).join(" · "), !!falhou);

    if(enviadas){

        avisarAgendaMudou();

        if(dadosMotorista?.entregas?.length) atualizarFotosMotorista(dadosMotorista.entregas);
    }

    redesenharTodasFotosMotorista();
}


async function apagarFotoSalvaMotorista(salva){

    if(enviandoFotosSalvas){

        mostrarToast("Espere o envio das fotos salvas terminar", true);

        return;
    }

    if(!confirm("Apagar esta foto salva? Ela ainda não foi enviada: sai do celular e não sobe mais.")) return;

    await tirarFotoSalva(await usuarioDaCopiaMotorista(), salva);

    redesenharFotosMotorista(Number(salva.agendamento_id));

    mostrarToast("Foto salva apagada");
}


// ======================================
// NA TELA
// ======================================

// "📴 Foto salva, esperando conexão para enviar" (subindo: "⏳ Enviando...")
function textoFotosSalvas(quantas){

    if(enviandoFotosSalvas) return quantas > 1 ? "⏳ Enviando as fotos salvas..." : "⏳ Enviando a foto salva...";

    return quantas > 1 ? `📴 ${quantas} fotos salvas, esperando conexão para enviar` : "📴 Foto salva, esperando conexão para enviar";
}


function botaoEnviarFotosSalvas(){

    return botaoFoto("Enviar agora", "Tentar enviar de novo", () => enviarFotosSalvasMotorista(true), "btn-enviar-salvas");
}


// a miniatura (do aparelho), com o ⬇️ e o 🗑️, e o motivo, se não subiu por outro erro
function cartaoFotoSalva(salva){

    arquivoFotoSalva(salva);

    const foto = { id: salva.chave, agendamento_id: salva.agendamento_id, tipo: salva.tipo, caminho: `${PREFIXO_CAMINHO_SALVA}${salva.chave}`, criado_em: salva.tirada_em };

    const cartao = cartaoFoto(foto, {});

    cartao.classList.add("foto-salva");

    cartao.querySelector(".botoes-foto").appendChild(botaoFoto("🗑️", "Apagar a foto salva (ela não sobe mais)", () => apagarFotoSalvaMotorista(salva), "btn-apagar-foto"));

    const erro = errosFotosSalvas.get(salva.chave);

    if(erro) cartao.appendChild(criar("p", "erro-foto-salva", `⚠️ Não subiu: ${erro}`));

    return cartao;
}


// no passo da foto (motorista-fotos.js): o aviso, as miniaturas e o Enviar agora
function blocoFotosSalvasMotorista(salvas){

    const bloco = criar("div", "fotos-salvas");

    const lista = criar("div", "lista-fotos");

    salvas.forEach(salva => lista.appendChild(cartaoFotoSalva(salva)));

    bloco.append(criar("p", "aviso-foto-salva", textoFotosSalvas(salvas.length)), lista, botaoEnviarFotosSalvas());

    return bloco;
}


// em cima da lista: quantas esperam, o Enviar agora e as de serviço que saiu da lista do motorista
function desenharAvisoFotosSalvas(){

    const aviso = $("avisoFotosSalvas");

    if(!aviso) return;

    const salvas = fotosSalvasMotorista;

    aviso.hidden = !salvas.length;

    if(!salvas.length) return aviso.replaceChildren();

    const quantas = salvas.length === 1 ? "1 foto salva" : `${salvas.length} fotos salvas`;

    const partes = [criar("p", "aviso-foto-salva", enviandoFotosSalvas ? textoFotosSalvas(salvas.length) : `📴 ${quantas} no celular, esperando conexão para enviar`)];

    const naLista = new Set((dadosMotorista?.entregas || []).map(entrega => Number(entrega.id)));

    const fora = dadosMotorista?.entregas ? salvas.filter(salva => !naLista.has(Number(salva.agendamento_id))) : [];

    if(fora.length){

        partes.push(criar("p", "fora-da-lista", `${fora.length === 1 ? "1 é de serviço que saiu" : `${fora.length} são de serviço que saiu`} da sua lista: baixe (⬇️) e mande pelo WhatsApp`));

        const lista = criar("div", "lista-fotos");

        fora.forEach(salva => lista.appendChild(cartaoFotoSalva(salva)));

        partes.push(lista);
    }

    partes.push(botaoEnviarFotosSalvas());

    aviso.replaceChildren(...partes);
}


// o que o Sair junta à pergunta (avisoAntesDeSair, motorista-pendentes.js): elas ficam
function avisoFotosSalvasAoSair(){

    const quantas = fotosSalvasMotorista.length;

    if(!quantas) return "";

    return quantas === 1
        ? "1 foto tirada sem internet ainda não subiu: ela fica salva neste celular e sobe quando você entrar de novo."
        : `${quantas} fotos tiradas sem internet ainda não subiram: elas ficam salvas neste celular e sobem quando você entrar de novo.`;
}


window.addEventListener("online", () => enviarFotosSalvasMotorista());
