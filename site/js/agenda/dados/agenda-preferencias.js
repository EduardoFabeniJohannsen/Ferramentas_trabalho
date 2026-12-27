// ======================================
// AGENDA - PREFERÊNCIAS NO PERFIL
// ======================================
// As escolhas de cada usuário na agenda ficam também no banco (tabela preferencias_usuario, uma
// linha por login) e valem em qualquer aparelho: as 👁️ Colunas e a ordem delas, os 🔘 Botões, os
// filtros de status, tipos e motoristas, as etapas recolhidas, o ⚙️ Campos e a coluna que ordena.
// Ao abrir, o que está no banco passa para o navegador antes de a agenda ler; cada mudança sobe
// sozinha, um segundo depois. Ficam só no navegador a largura das colunas (depende da tela), o
// tema, o modo, a ordem da lista, a 🔍 consulta ao estoque, o rascunho e as cópias sem internet.
// Sem a tabela no banco (antes do SQL) ou sem internet, tudo segue só no navegador, como antes.
//
// A mudança que não subiu (sem internet, ou a página fechou antes) fica marcada no navegador e,
// na próxima vez que a agenda abrir, o navegador vale sobre o banco e sobe. A escolha que o banco
// ainda não tem (nunca mexida em outro aparelho, ou uma preferência nova) fica a do navegador e
// sobe junto. Quem avisa cada gravação no navegador é o helpers.js (ouvirGravarLocal). O SQL da
// tabela não fica neste repositório.

const TABELA_PREFERENCIAS = "preferencias_usuario";

// espera do banco ao abrir: passou disso, a agenda abre com as do navegador
const TEMPO_LIMITE_PREFERENCIAS_MS = 3000;

// junta as mudanças seguidas (arrastar colunas, marcar vários filtros) numa gravação só
const ESPERA_SUBIR_PREFERENCIAS_MS = 1000;

// "1" = este navegador tem mudança que ainda não subiu (por usuário)
const CHAVE_PREFERENCIAS_PENDENTES = "agendaPreferenciasPendentes";

// as que vão para o perfil: as salvas por usuário ("agendaColunas:<usuário>"), menos a largura
// das colunas. Função, e não lista, porque a da coluna que ordena é de um script que carrega depois
const chavesNoPerfil = () => [
    CHAVE_AGENDA_COLUNAS, CHAVE_AGENDA_COLUNAS_VISIVEIS, CHAVE_AGENDA_BOTOES, CHAVE_AGENDA_STATUS,
    CHAVE_AGENDA_TIPOS, CHAVE_AGENDA_MOTORISTAS, CHAVE_AGENDA_ETAPAS, CHAVE_AGENDA_CAMPOS_FORM,
    CHAVE_AGENDA_ORDEM_COLUNA
];

// o banco ainda não tem a tabela: não tenta mais até recarregar a página
let semTabelaPreferencias = false;

// gravando no navegador o que veio do banco: não sobe de volta
let aplicandoPreferencias = false;

let timerPreferencias = null;


const chavePreferenciasPendentes = () => `${CHAVE_PREFERENCIAS_PENDENTES}:${usuarioAgenda}`;


// "agendaColunas:<usuário logado>" -> "agendaColunas"; outra chave (ou de outro usuário) -> ""
function preferenciaDaChave(chave){

    const separador = String(chave).lastIndexOf(":");

    const base = String(chave).slice(0, separador);

    return separador > 0 && chave.slice(separador + 1) === usuarioAgenda && chavesNoPerfil().includes(base) ? base : "";
}


// as do perfil que estão neste navegador: { agendaColunas: {...}, ... }
function preferenciasDoNavegador(){

    const dados = {};

    chavesNoPerfil().forEach(base => {

        const valor = lerLocalJSON(`${base}:${usuarioAgenda}`, null);

        if(valor !== null) dados[base] = valor;
    });

    return dados;
}


function avisarFalhaPreferencias(erro, quando){

    if(faltaTabelaNoBanco(erro, TABELA_PREFERENCIAS)){

        semTabelaPreferencias = true;

        return;
    }

    console.warn(`[preferências] ${quando}:`, erro?.message || erro);
}


// grava no banco as do navegador (todas: o navegador já tem as do banco, que vieram ao abrir)
async function subirPreferenciasAgenda(){

    clearTimeout(timerPreferencias);

    timerPreferencias = null;

    if(!usuarioAgenda || semTabelaPreferencias) return;

    try{

        const { error } =
            await comTempoLimite(
                supabaseClient
                    .from(TABELA_PREFERENCIAS)
                    .upsert({ usuario: usuarioAgenda, dados: preferenciasDoNavegador() }, { onConflict: "usuario" }),
                TEMPO_LIMITE_GRAVAR_MS
            );

        if(error) throw error;

        // mexeu de novo enquanto subia: a marca fica para a próxima gravação
        if(!timerPreferencias) removerLocal(chavePreferenciasPendentes());

    }catch(erro){

        avisarFalhaPreferencias(erro, "Não subiram agora (sobem na próxima vez que a agenda abrir)");
    }
}


// mudou uma do perfil no navegador: marca e sobe daqui a pouco
function mudouPreferenciaLocal(chave){

    if(aplicandoPreferencias || !usuarioAgenda || !preferenciaDaChave(chave)) return;

    gravarLocal(chavePreferenciasPendentes(), "1");

    if(semTabelaPreferencias) return;

    clearTimeout(timerPreferencias);

    timerPreferencias = setTimeout(subirPreferenciasAgenda, ESPERA_SUBIR_PREFERENCIAS_MS);
}


// ao abrir a agenda (agenda-init.js), antes de ler as preferências: as do banco passam para o
// navegador. Com mudança que não subiu, o navegador vale e sobe; sem linha no banco (a 1ª vez),
// as do navegador sobem
async function baixarPreferenciasAgenda(){

    if(!usuarioAgenda) return;

    if(lerLocal(chavePreferenciasPendentes())){

        subirPreferenciasAgenda();

        return;
    }

    try{

        // sem tentar de novo: sem resposta, valem as do navegador (consultarBanco, banco.js)
        const { data, error } =
            await consultarBanco(
                () =>
                    supabaseClient
                        .from(TABELA_PREFERENCIAS)
                        .select("dados")
                        .eq("usuario", usuarioAgenda)
                        .limit(1),
                { tentar: false, tempoLimite: TEMPO_LIMITE_PREFERENCIAS_MS }
            );

        if(error) throw error;

        const doBanco = data?.[0]?.dados;

        if(!doBanco || typeof doBanco !== "object"){

            subirPreferenciasAgenda();

            return;
        }

        const soNoNavegador = Object.keys(preferenciasDoNavegador()).filter(base => !(base in doBanco));

        aplicandoPreferencias = true;

        try{

            chavesNoPerfil()
                .filter(base => base in doBanco)
                .forEach(base => gravarLocalJSON(`${base}:${usuarioAgenda}`, doBanco[base]));

        }finally{

            aplicandoPreferencias = false;
        }

        if(soNoNavegador.length) subirPreferenciasAgenda();

    }catch(erro){

        avisarFalhaPreferencias(erro, "Sem as do perfil agora (vale o que está neste navegador)");
    }
}


ouvirGravarLocal(mudouPreferenciaLocal);

// saindo da página (ou trocando de aplicativo no celular) com mudança esperando: sobe já
document.addEventListener("visibilitychange", () => {

    if(document.visibilityState === "hidden" && timerPreferencias) subirPreferenciasAgenda();
});
