// ======================================
// ADMIN - ARMAZENAMENTO (DADOS E CONTAS)
// ======================================
// Busca os números do armazenamento pela função uso_armazenamento do banco (só o admin) e faz as contas, sem tela: o banco, os arquivos e o disco (banco + WAL) contra o limite do plano, a situação de cada um (✅ tranquilo, ⚠️ atenção a partir de 70%, 🔴 perto do limite a partir de 90%), as maiores tabelas, cada bucket, o registro de cada dia e a previsão de quando enche, no ritmo dos últimos 30 dias.
//
// Sem a função no banco (SQL não rodado), a aba avisa e não registra erro: é o esperado até o
// SQL rodar. Os tamanhos seguem as unidades do painel do Supabase (1 MB = 1.000.000 bytes). O
// banco é a soma de todos os bancos, a mesma conta que o Supabase usa para o limite do plano.

const FUNCAO_ARMAZENAMENTO = "uso_armazenamento";

// o que cada plano inclui, em bytes. Sem a função do egress (que diz o plano), vale o grátis.
// O disco do plano grátis é fixo (a 95% o banco fica só leitura); nos pagos ele cresce sozinho.
const LIMITES_PLANO_SUPABASE = {
    free: { nome: "grátis", banco: 500e6, arquivos: 1e9, disco: 2e9, egress: 5e9, egressCache: 5e9 },
    pro: { nome: "Pro", banco: 8e9, arquivos: 100e9, disco: null, egress: 250e9, egressCache: 250e9 },
    team: { nome: "Team", banco: 8e9, arquivos: 100e9, disco: null, egress: 250e9, egressCache: 250e9 }
};

const PLANO_PADRAO_SUPABASE = "free";

const LIMIAR_ATENCAO_ARMAZENAMENTO = configuracao("LIMIAR_ATENCAO_ARMAZENAMENTO");

const LIMIAR_CRITICO_ARMAZENAMENTO = configuracao("LIMIAR_CRITICO_ARMAZENAMENTO");

const LIMIAR_ABA_ARMAZENAMENTO = configuracao("LIMIAR_ABA_ARMAZENAMENTO");

const DIAS_PREVISAO_ARMAZENAMENTO = configuracao("DIAS_PREVISAO_ARMAZENAMENTO");

const MINIMO_DIAS_PREVISAO = configuracao("MINIMO_DIAS_PREVISAO");

const SITUACOES_ARMAZENAMENTO = {
    ok: "✅ Tranquilo",
    atencao: "⚠️ Atenção",
    critico: "🔴 Perto do limite"
};

const MESES_ARMAZENAMENTO = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

// a última leitura boa (uma leitura que falha não apaga a anterior)
let armazenamento = null;

let carregandoArmazenamento = true;

let falhaArmazenamento = "";


function funcaoArmazenamentoFaltando(erro){

    return erro?.code === "PGRST202" || erro?.code === "42883";
}


function mensagemFalhaArmazenamento(erro){

    if(funcaoArmazenamentoFaltando(erro)) return "Os números do armazenamento ainda não existem: rode o SQL do armazenamento no Supabase.";

    if(erro?.code === "42501") return "Só o admin vê o armazenamento. Confira o SQL do armazenamento no Supabase.";

    return "Não foi possível ler o armazenamento (verifique a conexão).";
}


// número que veio do banco (texto ou número); o que não é número, ou é negativo, vira 0
function numeroArmazenamento(valor){

    const numero = Number(valor);

    return Number.isFinite(numero) && numero > 0 ? numero : 0;
}


const numeroOuNadaArmazenamento = (valor) => valor === null || valor === undefined ? null : numeroArmazenamento(valor);

const listaArmazenamento = (valor) => Array.isArray(valor) ? valor : [];


// a resposta da função no formato da tela; null se não veio o que se esperava
function armazenamentoDaResposta(dados){

    if(!dados || typeof dados !== "object" || Array.isArray(dados)) return null;

    const banco = numeroArmazenamento(dados.banco_bytes);

    const wal = numeroOuNadaArmazenamento(dados.wal_bytes);

    return {
        medidoEm: typeof dados.medido_em === "string" ? dados.medido_em : "",
        banco,
        bancoProjeto: numeroArmazenamento(dados.banco_projeto_bytes) || banco,
        arquivos: numeroArmazenamento(dados.arquivos_bytes),
        wal,
        disco: wal === null ? null : banco + wal,
        tabelas: listaArmazenamento(dados.tabelas).map(item => ({
            esquema: String(item?.esquema || ""),
            tabela: String(item?.tabela || ""),
            bytes: numeroArmazenamento(item?.bytes),
            linhas: numeroArmazenamento(item?.linhas)
        })),
        buckets: listaArmazenamento(dados.buckets).map(item => ({
            bucket: String(item?.bucket || ""),
            arquivos: numeroArmazenamento(item?.arquivos),
            bytes: numeroArmazenamento(item?.bytes),
            maior: numeroArmazenamento(item?.maior)
        })),
        dias: listaArmazenamento(dados.dias)
            .filter(item => /^\d{4}-\d{2}-\d{2}$/.test(String(item?.dia || "")))
            .map(item => ({
                dia: item.dia,
                banco: numeroArmazenamento(item.banco_bytes),
                arquivos: numeroArmazenamento(item.arquivos_bytes),
                wal: numeroOuNadaArmazenamento(item.wal_bytes)
            }))
            .sort((a, b) => a.dia.localeCompare(b.dia))
    };
}


async function carregarNumerosArmazenamento(){

    carregandoArmazenamento = true;

    falhaArmazenamento = "";

    desenharArmazenamento();

    try{

        const { data, error } = await supabaseClient.rpc(FUNCAO_ARMAZENAMENTO);

        if(error) throw error;

        const lido = armazenamentoDaResposta(data);

        // respondeu outra coisa (o SQL de outra versão): avisa, sem registrar erro
        if(lido) armazenamento = lido;
        else falhaArmazenamento = "O banco não devolveu os números do armazenamento: rode de novo o SQL do armazenamento no Supabase.";

    }catch(erro){

        if(!funcaoArmazenamentoFaltando(erro)) console.error("[admin] Falha ao ler o armazenamento:", erro);

        falhaArmazenamento = mensagemFalhaArmazenamento(erro);
    }

    carregandoArmazenamento = false;

    desenharArmazenamento();
}


// os limites do plano que a função do egress disse (sem ela, o grátis)
function limitesDoPlano(){

    return LIMITES_PLANO_SUPABASE[egressProjeto?.plano?.id] || LIMITES_PLANO_SUPABASE[PLANO_PADRAO_SUPABASE];
}


// 35511093 -> "35,5 MB" (como o painel do Supabase: 1 MB = 1.000.000 bytes)
function formatarBytes(bytes){

    const valor = numeroArmazenamento(bytes);

    const [divisor, unidade] =
        [[1e9, "GB"], [1e6, "MB"], [1e3, "KB"]].find(([tamanho]) => valor >= tamanho) ||
        [1, valor === 1 ? "byte" : "bytes"];

    const numero = valor / divisor;

    const casas = divisor > 1 && numero < 100 ? 1 : 0;

    return `${numero.toLocaleString("pt-BR", { maximumFractionDigits: casas })} ${unidade}`;
}


function percentualArmazenamento(usado, limite){

    return limite > 0 ? numeroArmazenamento(usado) / limite * 100 : 0;
}


// "7,1%", "71%", "menos de 0,1%"
function textoPercentualArmazenamento(percentual){

    if(percentual > 0 && percentual < 0.1) return "menos de 0,1%";

    return `${percentual.toLocaleString("pt-BR", { maximumFractionDigits: percentual < 10 ? 1 : 0 })}%`;
}


function situacaoArmazenamento(percentual){

    if(percentual >= LIMIAR_CRITICO_ARMAZENAMENTO) return "critico";

    if(percentual >= LIMIAR_ATENCAO_ARMAZENAMENTO) return "atencao";

    return "ok";
}


// "2026-12-26" -> número do dia (sem fuso: só para a conta da distância entre os dias)
function numeroDoDiaArmazenamento(dia){

    const [ano, mes, numero] = dia.split("-").map(Number);

    return Date.UTC(ano, mes - 1, numero) / 86400000;
}


// os dias registrados nos últimos 30 dias (contando do último registro)
function diasRecentesArmazenamento(dias){

    if(!dias.length) return [];

    const ultimo = numeroDoDiaArmazenamento(dias[dias.length - 1].dia);

    return dias.filter(item => numeroDoDiaArmazenamento(item.dia) > ultimo - DIAS_PREVISAO_ARMAZENAMENTO);
}


// quanto cresce por dia (bytes): a reta que passa mais perto dos dias recentes. null com poucos dias
function crescimentoPorDia(dias, campo){

    const pontos =
        diasRecentesArmazenamento(dias)
            .map(item => ({ x: numeroDoDiaArmazenamento(item.dia), y: item[campo] }));

    if(pontos.length < MINIMO_DIAS_PREVISAO) return null;

    const mediaX = pontos.reduce((soma, ponto) => soma + ponto.x, 0) / pontos.length;

    const mediaY = pontos.reduce((soma, ponto) => soma + ponto.y, 0) / pontos.length;

    const variacao = pontos.reduce((soma, ponto) => soma + (ponto.x - mediaX) ** 2, 0);

    if(!variacao) return null;

    return pontos.reduce((soma, ponto) => soma + (ponto.x - mediaX) * (ponto.y - mediaY), 0) / variacao;
}


// { porDia, diasAteEncher } (diasAteEncher null quando não cresce) ou null (poucos dias registrados)
function previsaoArmazenamento(dias, campo, usado, limite){

    const porDia = crescimentoPorDia(dias, campo);

    if(porDia === null) return null;

    return {
        porDia,
        diasAteEncher: porDia > 0 && limite > 0 ? Math.max(0, (limite - usado) / porDia) : null
    };
}


const pluralArmazenamento = (numero, um, varios) => `${numero} ${numero === 1 ? um : varios}`;


// "em ≈ 12 dias (07/01/2027)", "em ≈ 5 meses (mai/2027)", "em ≈ 3 anos", "em mais de 10 anos"
function textoPrazoArmazenamento(dias, hoje = new Date()){

    if(dias < 1) return "em menos de 1 dia";

    const data = new Date(hoje.getTime() + dias * 86400000);

    if(dias < 60) return `em ≈ ${pluralArmazenamento(Math.round(dias), "dia", "dias")} (${formatarData(data)})`;

    if(dias < 730) return `em ≈ ${pluralArmazenamento(Math.round(dias / 30.44), "mês", "meses")} (${MESES_ARMAZENAMENTO[data.getMonth()]}/${data.getFullYear()})`;

    if(dias < 3650) return `em ≈ ${pluralArmazenamento(Math.round(dias / 365.25), "ano", "anos")}`;

    return "em mais de 10 anos";
}
