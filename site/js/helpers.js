// ======================================
// HELPERS GERAIS
// ======================================
// Versão do sistema (VERSAO_SISTEMA), $, criar() (cria elemento com classe e texto), semAcento()
// (tira só o acento), dataBR(), dataHoraBR(), dataISO(), lerLocal() e gravarLocal() (preferências
// salvas no navegador), canal de avisos da agenda (canalAgenda, avisarAgendaMudou e quem escuta,
// ouvirAgendaMudou), a fila de propostas para gerar no Zoho (tabela, canal de avisos com
// ouvirPropostasGerar e contarPropostasParaGerar, para o menu), se a tabela ainda não existe no
// banco (faltaTabelaNoBanco), formatadores, copiar(), mostrarToast() e quem quer saber de cada gravação
// no navegador (ouvirGravarLocal). Ler do Supabase (tempo limite, nova tentativa e a tabela inteira
// de 1000 em 1000): banco.js.

// ======================================
// VERSÃO DO SISTEMA
// ======================================
// Só precisa trocar aqui — aparece sozinho nas duas páginas.

const VERSAO_SISTEMA = "16.208.0";

document.querySelectorAll(".versao").forEach(elemento => {
    elemento.innerText = "v" + VERSAO_SISTEMA;
});


// ======================================
// HELPERS
// ======================================

const $ = (id) => document.getElementById(id);


// cria um elemento com classe e texto (texto nunca vira HTML)
function criar(tag, classe, texto){

    const elemento =
        document.createElement(tag);

    if(classe) elemento.className = classe;

    if(texto !== undefined && texto !== null){

        elemento.textContent = texto;
    }

    return elemento;
}


// tira só o acento: maiúsculas, minúsculas e espaços ficam a cargo de quem chama
function semAcento(texto){

    return String(texto ?? "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "");
}


// Canal de avisos da agenda (agenda-tempo-real.js escuta). Fica aqui porque
// outras páginas também mudam agendamentos (ex: renomear motorista). O aviso
// não leva dado nenhum, e sem conexão aberta o Supabase envia por uma requisição.
const EVENTO_AGENDA_MUDOU = "mudou";

let canalAgendaAberto = null;

const canalAgenda = () => {

    if(!canalAgendaAberto){

        canalAgendaAberto = supabaseClient.channel("agenda-mudancas");
    }

    return canalAgendaAberto;
};


// Quem quer saber de cada aviso da agenda (a recarga das páginas, recarga-viva.js, e o 🔔 do menu,
// notificacoes.js) se inscreve aqui: o canal só pode ser assinado uma vez por página. funcao() a
// cada aviso de outra tela e quando o canal volta depois de cair (pode ter perdido avisos); daqui:
// também a cada aviso que esta página manda (o Supabase não devolve o aviso a quem mandou)
const ouvintesAgendaMudou = [];

function ouvirAgendaMudou(funcao, { daqui = false } = {}){

    ouvintesAgendaMudou.push({ funcao, daqui });

    if(ouvintesAgendaMudou.length > 1) return;

    const avisarTodos = () => ouvintesAgendaMudou.forEach(ouvinte => ouvinte.funcao());

    let jaConectou = false;

    canalAgenda()
        .on("broadcast", { event: EVENTO_AGENDA_MUDOU }, avisarTodos)
        .subscribe(estado => {

            if(estado !== "SUBSCRIBED") return;

            if(jaConectou) avisarTodos();

            jaConectou = true;
        });
}


// falhar aqui não pode atrapalhar quem salvou: a gravação já deu certo
const avisarAgendaMudou = async () => {

    ouvintesAgendaMudou.filter(ouvinte => ouvinte.daqui).forEach(ouvinte => ouvinte.funcao());

    try{

        await canalAgenda().send({
            type: "broadcast",
            event: EVENTO_AGENDA_MUDOU,
            payload: {}
        });

    }catch(erro){

        console.error("Erro ao avisar a mudança na agenda:", erro);
    }
};


// Fila de propostas para gerar no Zoho: propostas.html manda (propostas-gerar.js),
// gerar-propostas.html mostra e o menu conta as pendentes no link. Avisos sem
// dado nenhum, como os da agenda: cada um lê do banco o que pode ver. self: quem
// manda também recebe (o contador do menu da própria tela atualiza).
const TABELA_PROPOSTAS_GERAR = "propostas_gerar";

const EVENTO_PROPOSTAS_GERAR = "mudou";

let canalPropostasGerarAberto = null;

const canalPropostasGerar = () => {

    if(!canalPropostasGerarAberto){

        canalPropostasGerarAberto =
            supabaseClient.channel("propostas-gerar", { config: { broadcast: { self: true } } });
    }

    return canalPropostasGerarAberto;
};


const avisarPropostasGerarMudou = async () => {

    try{

        await canalPropostasGerar().send({
            type: "broadcast",
            event: EVENTO_PROPOSTAS_GERAR,
            payload: {}
        });

    }catch(erro){

        console.error("Erro ao avisar a fila de propostas:", erro);
    }
};


// Quem quer saber de cada mudança na fila (o menu, a fila e as Minhas mandadas da
// tela de propostas) se inscreve aqui: o canal só pode ser assinado uma vez por
// página. Ao reconectar, avisa todos (pode ter perdido avisos enquanto estava fora).
const ouvintesPropostasGerar = [];

function ouvirPropostasGerar(funcao){

    ouvintesPropostasGerar.push(funcao);

    if(ouvintesPropostasGerar.length > 1) return;

    const avisarTodos = () => ouvintesPropostasGerar.forEach(ouvinte => ouvinte());

    let jaConectou = false;

    canalPropostasGerar()
        .on("broadcast", { event: EVENTO_PROPOSTAS_GERAR }, avisarTodos)
        .subscribe(estado => {

            if(estado !== "SUBSCRIBED") return;

            if(jaConectou) avisarTodos();

            jaConectou = true;
        });
}


// quantas faltam gerar (0 sem a tabela, antes do SQL, ou sem acesso)
async function contarPropostasParaGerar(){

    try{

        const { count, error } =
            await supabaseClient
                .from(TABELA_PROPOSTAS_GERAR)
                .select("id", { count: "exact", head: true })
                .is("gerada_em", null);

        return error ? 0 : (count || 0);

    }catch(erro){

        return 0;
    }
}


// a tabela ainda não existe no banco (o SQL dela não rodou): quem chama segue sem ela
function faltaTabelaNoBanco(erro, tabela){

    const mensagem = String(erro?.message || "");

    return ["PGRST205", "42P01"].includes(erro?.code) ||
        (mensagem.includes(tabela) && /exist|find|schema cache/i.test(mensagem));
}


const formatarData = (data) => {

    const dia =
        String(data.getDate()).padStart(2, "0");

    const mes =
        String(data.getMonth() + 1).padStart(2, "0");

    const ano =
        data.getFullYear();

    return `${dia}/${mes}/${ano}`;
};


// "2026-10-31" -> "31/10/2026" (sem passar por Date, pra não mudar o dia por fuso)
function dataBR(iso){

    const [ano, mes, dia] = String(iso || "").slice(0, 10).split("-");

    return dia ? `${dia}/${mes}/${ano}` : "";
}


// data e hora gravadas pelo banco -> "31/10/2026 14:30" no horário do computador
function dataHoraBR(iso){

    const data = new Date(iso);

    if(isNaN(data)) return "";

    const hora = String(data.getHours()).padStart(2, "0");

    const minuto = String(data.getMinutes()).padStart(2, "0");

    return `${formatarData(data)} ${hora}:${minuto}`;
}


// data de hoje + deslocamento, no formato do input date (AAAA-MM-DD)
function dataISO(deslocamentoDias){

    const data = new Date();

    data.setDate(data.getDate() + deslocamentoDias);

    const ano = data.getFullYear();

    const mes =
        String(data.getMonth() + 1).padStart(2, "0");

    const dia =
        String(data.getDate()).padStart(2, "0");

    return `${ano}-${mes}-${dia}`;
}


const brToNumber = (valor) => {

    if (
        valor === null ||
        valor === undefined ||
        valor === ""
    ) {
        return 0;
    }

    valor = String(valor).trim();

    if (!valor) return 0;

    // Tira "R$", espaços e qualquer coisa que não seja número
    valor = valor.replace(/[^\d.,-]/g, "");

    // Sem nenhum dígito (ex: "abc") = valor inválido
    if (!/\d/.test(valor)) return NaN;

    // Formato brasileiro:
    // 1.234,56
    if (valor.includes(",")) {

        valor =
            valor
                .replace(/\./g, "")
                .replace(",", ".");

    }else if (/^-?\d{1,3}(\.\d{3})+$/.test(valor)) {

        // Sem vírgula, mas no padrão de milhar:
        // 1.234 ou 1.234.567 (100.50 continua decimal)
        valor =
            valor.replace(/\./g, "");
    }

    return Number(valor);
};


// o mesmo texto do toLocaleString("pt-BR", 2 casas), com o formato criado uma vez só: criar
// um a cada valor pesava na tabela da agenda (dezenas de valores por linha)
const FORMATO_MOEDA_BR =
    new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const formatarMoedaBR = (valor) => {

    return FORMATO_MOEDA_BR.format(Number(valor));
};


// formato do Zoho: "2160.00" (sem o ponto do milhar, ponto nos centavos).
// Sai do texto de formatarMoedaBR, então os centavos batem com os da tela.
const formatarNumeroPonto = (valor) => {

    return formatarMoedaBR(valor).replace(/\./g, "").replace(",", ".");
};


// Copia pro clipboard e já mostra o toast (sucesso ou erro).
// Se o navegador bloquear o clipboard (ex: fora de HTTPS/localhost),
// tenta o método antigo com textarea antes de desistir.
const copiar = async (texto, mensagem) => {

    let copiou = false;

    try {

        await navigator.clipboard.writeText(texto);

        copiou = true;

    } catch (erro) {

        try {

            const area = document.createElement("textarea");

            area.value = texto;

            area.style.position = "fixed";

            area.style.opacity = "0";

            document.body.appendChild(area);

            area.select();

            copiou = document.execCommand("copy");

            document.body.removeChild(area);

        } catch (erro2) {

            console.error("Erro ao copiar:", erro2);
        }
    }

    if (mensagem) {

        if (copiou) {

            mostrarToast(mensagem);

        } else {

            mostrarToast("Não foi possível copiar", true);
        }
    }

    return copiou;
};


// Copia com formatação (negrito, cores): colando no Outlook/Gmail sai
// formatado; num bloco de notas ou no Zap sai o texto simples. Navegador
// sem suporte a HTML no clipboard: copia só o texto. O html pode ser uma
// promessa (as fotos do email que ainda preparam): o navegador guarda o clique.
const copiarFormatado = async (html, texto, mensagem) => {

    try {

        if (typeof ClipboardItem === "undefined" || !navigator.clipboard?.write) {

            throw new Error("sem suporte a HTML no clipboard");
        }

        await navigator.clipboard.write([
            new ClipboardItem({
                "text/html": Promise.resolve(html).then(conteudo => new Blob([conteudo], { type: "text/html" })),
                "text/plain": new Blob([texto], { type: "text/plain" })
            })
        ]);

        if (mensagem) mostrarToast(mensagem);

        return true;

    } catch (erro) {

        return copiar(texto, mensagem);
    }
};


let toastTimer;


// erro = true deixa o toast vermelho e um pouco mais na tela; texto longo
// também fica mais, pra dar tempo de ler
const mostrarToast = (msg, erro = false) => {

    const toast = $("toast");

    if (!toast) return;

    toast.innerText = msg;

    toast.classList.toggle("erro", erro);

    toast.classList.add("show");

    clearTimeout(toastTimer);

    toastTimer = setTimeout(() => {

        toast.classList.remove("show");

    }, erro ? Math.max(4000, msg.length * 70) : Math.max(2000, msg.length * 50));
};


// ======================================
// PREFERÊNCIAS SALVAS NO NAVEGADOR
// ======================================
// O navegador pode bloquear o armazenamento ou guardar algo corrompido: aqui
// isso vira "não tem nada salvo" e a página segue. (O auth-guard.js carrega
// antes deste arquivo e tem o próprio tratamento.) Cada gravação avisa quem pediu
// (ouvirGravarLocal: a agenda sobe as preferências do perfil, agenda-preferencias.js).

const ouvintesGravarLocal = [];

function ouvirGravarLocal(funcao){

    ouvintesGravarLocal.push(funcao);
}


// um erro de quem ouve não atrapalha a gravação
function avisarGravouLocal(chave){

    ouvintesGravarLocal.forEach(funcao => {

        try{

            funcao(chave);

        }catch(erro){

            console.error(`[${chave}] Erro ao avisar a gravação:`, erro);
        }
    });
}


function lerLocal(chave){

    try{

        return localStorage.getItem(chave);

    }catch(erro){

        console.error(`[${chave}] Erro ao ler:`, erro);

        return null;
    }
}


function lerLocalJSON(chave, padrao = null){

    const salvo = lerLocal(chave);

    if(!salvo) return padrao;

    try{

        return JSON.parse(salvo);

    }catch(erro){

        console.error(`[${chave}] Valor salvo inválido, ignorando:`, erro);

        return padrao;
    }
}


function gravarLocal(chave, valor){

    try{

        localStorage.setItem(chave, valor);

    }catch(erro){

        console.error(`[${chave}] Erro ao salvar:`, erro);

        return;
    }

    avisarGravouLocal(chave);
}


function gravarLocalJSON(chave, dados){

    gravarLocal(chave, JSON.stringify(dados));
}


function removerLocal(chave){

    try{

        localStorage.removeItem(chave);

    }catch(erro){

        console.error(`[${chave}] Erro ao apagar:`, erro);

        return;
    }

    avisarGravouLocal(chave);
}
