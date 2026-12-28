// ======================================
// CONFIGURAÇÕES QUE O ADMIN MUDA (no banco)
// ======================================
// As decisões do cadastro (configuracoes.js) marcadas com `editavel`, que o admin muda na aba ⚙️
// Configurações sem mexer no código: o valor novo fica na tabela configuracoes_mudadas, que o banco
// também lê (a limpeza das 📷 fotos da máquina tira os meses de lá), e o banco anota quem mudou e
// quando. Sem linha na tabela, vale o do cadastro. A página lê uma vez (lerConfiguracoesMudadas) e
// os textos marcados com data-configuracao passam a dizer o valor de agora
// (mostrarValoresAtuaisConfiguracao). Sem o SQL da tabela, fica o valor do cadastro, sem aviso, e
// salvar avisa que falta o SQL (também quando a regra da tabela ainda não aceita a decisão). No
// Admin, na agenda (o aviso da guarda na janela do 📷) e nas páginas que se atualizam sozinhas (o
// intervalo da recarga-viva.js: Agenda, Minhas entregas e Viagens).


const TABELA_CONFIGURACOES_MUDADAS = "configuracoes_mudadas";

// constante -> { constante, valor, mudado_por, mudado_em }; null até a 1ª leitura
let configuracoesMudadas = null;

// a última leitura falhou: "sql" (a tabela ainda não existe), "rede" ou ""
let erroConfiguracoesMudadas = "";


// lê as mudadas no Admin (só as do cadastro que podem mudar); com falha, fica com o que tinha
async function lerConfiguracoesMudadas(){

    try{

        const { data, error } =
            await consultarBanco(() =>
                supabaseClient
                    .from(TABELA_CONFIGURACOES_MUDADAS)
                    .select("constante, valor, mudado_por, mudado_em")
            );

        if(error) throw error;

        configuracoesMudadas = new Map(
            (data || [])
                .filter(linha => CONFIGURACOES_POR_NOME.get(linha.constante)?.editavel && Number(linha.valor) > 0)
                .map(linha => [linha.constante, linha])
        );

        erroConfiguracoesMudadas = "";

    }catch(erro){

        erroConfiguracoesMudadas = faltaTabelaNoBanco(erro, TABELA_CONFIGURACOES_MUDADAS) ? "sql" : "rede";

        configuracoesMudadas = configuracoesMudadas || new Map();
    }

    return configuracoesMudadas;
}


// a linha da mudança feita no Admin (ou null: vale o do cadastro)
function mudancaConfiguracao(constante){

    return itemConfiguracao(constante).editavel ? configuracoesMudadas?.get(constante) || null : null;
}


// o valor que vale agora: o mudado no Admin ou, sem ele, o do cadastro
function valorAtualConfiguracao(constante){

    const mudanca = mudancaConfiguracao(constante);

    return mudanca ? Number(mudanca.valor) : itemConfiguracao(constante).valor;
}


function textoAtualConfiguracao(constante){

    return textoValorConfiguracao(valorAtualConfiguracao(constante), itemConfiguracao(constante).unidade);
}


// os textos marcados com data-configuracao das que o admin muda passam a dizer o valor de agora
function mostrarValoresAtuaisConfiguracao(raiz = document){

    raiz.querySelectorAll("[data-configuracao]").forEach(elemento => {

        const item = CONFIGURACOES_POR_NOME.get(elemento.dataset.configuracao);

        if(item?.editavel) elemento.textContent = textoAtualConfiguracao(item.constante);
    });
}


// o valor que o admin escreveu: inteiro, entre o mínimo e o máximo da decisão ("" = pode)
function erroValorConfiguracao(constante, valor){

    const item = itemConfiguracao(constante);

    if(!item.editavel) return `${item.nome}: muda só no código (peça pelo nome ${constante}).`;

    const { minimo, maximo } = item.editavel;

    if(!Number.isInteger(valor) || valor < minimo || valor > maximo){

        return `Escreva um número inteiro de ${textoValorConfiguracao(minimo, item.unidade)} a ${textoValorConfiguracao(maximo, item.unidade)}.`;
    }

    return "";
}


// grava o valor novo (quem e quando, o banco anota); devolve o erro em texto, ou "" se gravou
async function salvarConfiguracaoMudada(constante, valor){

    const invalido = erroValorConfiguracao(constante, valor);

    if(invalido) return invalido;

    try{

        // com o tempo limite, sem tentar de novo (o admin vê o erro e tenta)
        const { data, error } =
            await consultarBanco(() =>
                supabaseClient
                    .from(TABELA_CONFIGURACOES_MUDADAS)
                    .upsert({ constante, valor }, { onConflict: "constante" })
                    .select("constante, valor, mudado_por, mudado_em"),
                { tentar: false }
            );

        if(error) throw error;

        const linha = (Array.isArray(data) ? data[0] : data) || { constante, valor };

        configuracoesMudadas = configuracoesMudadas || new Map();

        configuracoesMudadas.set(constante, linha);

        erroConfiguracoesMudadas = "";

        return "";

    }catch(erro){

        if(faltaTabelaNoBanco(erro, TABELA_CONFIGURACOES_MUDADAS)){

            erroConfiguracoesMudadas = "sql";

            return "Falta rodar no Supabase o SQL da tabela configuracoes_mudadas (fica fora do repositório): o valor não mudou.";
        }

        if(erro?.code === "42501") return "Só o admin muda as configurações: o valor não mudou.";

        // a regra da tabela ainda não aceita esta decisão (a que passou a mudar pelo Admin)
        if(erro?.code === "23514") return `Falta rodar no Supabase o SQL que deixa o admin mudar a ${constante} (fica fora do repositório): o valor não mudou.`;

        return `Não deu para salvar (${erroDeRede(erro) ? "sem internet?" : erro?.message || erro}): o valor não mudou.`;
    }
}
