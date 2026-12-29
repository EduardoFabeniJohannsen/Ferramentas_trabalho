// ======================================
// AGENDA - ADMINISTRATIVO: AS CONTAS
// ======================================
// Só contas, sem tela, para o 🗂️ Administrativo (agenda-administrativo.js): as tarefas do administrativo em cada entrega (🧾 NF de remessa, 📝 checklist e 📦 confirmação de entrega) e em cada coleta (só a 📸 confirmação de coleta), quais agendamentos entram (os tipos que têm alguma tarefa, do cadastro, com data e sem os cancelados), o estado de cada tarefa (o checklist espera enquanto o contrato não migrou: ficha AGUARDANDO CSC), a pronta para confirmar (o serviço concluído e a confirmação ainda não), os pendentes até o próximo dia útil, a pesquisa, os dias, o resumo do que falta e o texto do 📜 Histórico.
//
// Coluna tarefas_adm (jsonb, SQL fora do repositório), só com as feitas:
// { nf: { em, por, numero }, checklist: { em, por }, confirmacao: { em, por },
//   confirmacaoColeta: { em, por } }
// (em = quando marcou, por = o e-mail do login, numero = o da NF, opcional).
// Carregar depois de agenda-ficha-locacao.js e agenda-demanda-calculo.js (isoDoDia).

// a ordem é a dos botões de cada agendamento. tipos: os que têm a tarefa (do
// cadastro, agendamento-comum.js: confirmaEntrega e admColeta); confirma: a do
// email de confirmação (o ✉️ ao lado), que fica pronta quando o serviço é concluído
const TAREFAS_ADM = [
    { id: "nf", icone: "🧾", rotulo: "NF de remessa", botao: "NF de remessa", tipos: TIPOS_CONFIRMAM_ENTREGA },
    { id: "checklist", icone: "📝", rotulo: "Checklist", botao: "Checklist", tipos: TIPOS_CONFIRMAM_ENTREGA },
    { id: "confirmacao", icone: "📦", rotulo: "Confirmação de entrega", botao: "Confirmação", tipos: TIPOS_CONFIRMAM_ENTREGA, confirma: true },
    { id: "confirmacaoColeta", icone: "📸", rotulo: "Confirmação de coleta", botao: "Confirmação", tipos: TIPOS_ADM_COLETA, confirma: true }
];


function tarefaAdm(id){

    return TAREFAS_ADM.find(tarefa => tarefa.id === id);
}


// as tarefas do tipo do agendamento (a coleta só tem a confirmação de coleta)
function tarefasDoItemAdm(item){

    return TAREFAS_ADM.filter(tarefa => tarefa.tipos.includes(item?.tipo));
}


function coletaAdm(item){

    return TIPOS_ADM_COLETA.includes(item?.tipo);
}


const pluralAdm = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;


// "2 entregas e 1 coleta"
function textoQuantosAdm(itens){

    const coletas = itens.filter(coletaAdm).length;

    const entregas = itens.length - coletas;

    return [
        entregas ? pluralAdm(entregas, "entrega", "entregas") : "",
        coletas ? pluralAdm(coletas, "coleta", "coletas") : ""
    ].filter(Boolean).join(" e ");
}


// a tarefa feita ({ em, por, numero }); null = ainda não
function tarefaFeitaAdm(item, id){

    const feita = item?.tarefasAdm?.[id];

    return feita && typeof feita === "object" ? feita : null;
}


// "feita", "aguardando" (o checklist enquanto o contrato não migrou) ou "pendente"
function estadoTarefaAdm(item, id){

    if(tarefaFeitaAdm(item, id)) return "feita";

    if(id === "checklist" && fichaAguardandoCsc(item)) return "aguardando";

    return "pendente";
}


function pendenteAdm(item){

    return tarefasDoItemAdm(item).some(tarefa => estadoTarefaAdm(item, tarefa.id) !== "feita");
}


// ✅ Pronta para confirmar: o serviço foi concluído (pelo motorista, na Minhas entregas, ou na agenda)
// e a confirmação dele ainda não foi marcada
function prontaParaConfirmarAdm(item){

    return item?.status === STATUS_CONCLUIDO &&
        tarefasDoItemAdm(item).some(tarefa => tarefa.confirma && estadoTarefaAdm(item, tarefa.id) === "pendente");
}


// as que dá para marcar agora (o ✅ Tudo feito do dia): o checklist que espera a
// migração fica de fora
function tarefasParaMarcarAdm(item){

    return tarefasDoItemAdm(item)
        .map(tarefa => tarefa.id)
        .filter(id => estadoTarefaAdm(item, id) === "pendente");
}


// as entregas e coletas do painel: com data e sem os cancelados (as de pesquisas
// antigas, fora dos dias carregados, também não)
function entraNoAdm(item){

    return tarefasDoItemAdm(item).length > 0 &&
        !!item.data &&
        item.status !== "Cancelado" &&
        !item.antigo;
}


// os pendentes vão até o próximo dia útil (a NF sai antes do caminhão): na
// sexta, até segunda
function ultimoDiaPendentesAdm(hoje = new Date()){

    const dia = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() + 1);

    while(dia.getDay() === 0 || dia.getDay() === 6) dia.setDate(dia.getDate() + 1);

    return isoDoDia(dia);
}


// o dia em que a máquina sai do pátio: o do carregamento, se carrega antes (a
// coleta: o dia dela)
function diaSaidaAdm(item){

    return item.dataCarregamento && item.dataCarregamento < item.data
        ? item.dataCarregamento
        : item.data;
}


// todas as palavras em algum campo: cliente, proposta, máquina, ficha ou nº da NF
function combinaBuscaAdm(item, palavras){

    const texto =
        semAcentoMinusculo(
            [
                textoClientesAgendamento(item),
                item.proposta,
                item.plataforma,
                textoBuscaFicha(item),
                nfRemessaDe(item)
            ].join(" ")
        );

    return palavras.every(palavra => texto.includes(palavra));
}


// as entregas e coletas do painel, por data e horário. soPendentes: as que falta alguma
// tarefa, até o próximo dia útil
function listaAdm(lista, { soPendentes = true, busca = "", hoje = new Date() } = {}){

    const ate = ultimoDiaPendentesAdm(hoje);

    const palavras = semAcentoMinusculo(busca).split(/\s+/).filter(Boolean);

    return lista
        .filter(item => entraNoAdm(item))
        .filter(item => !soPendentes || (pendenteAdm(item) && diaSaidaAdm(item) <= ate))
        .filter(item => combinaBuscaAdm(item, palavras))
        .sort((a, b) =>
            a.data.localeCompare(b.data) ||
            String(a.horario || "").localeCompare(String(b.horario || ""))
        );
}


// [{ dia, itens }], na ordem da lista
function diasAdm(lista){

    const dias = [];

    lista.forEach(item => {

        const ultimo = dias[dias.length - 1];

        if(ultimo && ultimo.dia === item.data) ultimo.itens.push(item);

        else dias.push({ dia: item.data, itens: [item] });
    });

    return dias;
}


// quanto falta de cada tarefa, e quantos checklists esperam a migração
function contagemAdm(lista){

    const conta = { nf: 0, checklist: 0, confirmacao: 0, confirmacaoColeta: 0, aguardando: 0 };

    lista.forEach(item => tarefasDoItemAdm(item).forEach(tarefa => {

        const estado = estadoTarefaAdm(item, tarefa.id);

        if(estado !== "feita") conta[tarefa.id]++;

        if(estado === "aguardando") conta.aguardando++;
    }));

    return conta;
}


// "3 entregas e 1 coleta · faltam 🧾 1 NF · 📝 2 checklists (1 sem migrar) · 📦 3 confirmações
// · 📸 1 confirmação de coleta"
function resumoAdm(lista){

    if(!lista.length) return "";

    const conta = contagemAdm(lista);

    const faltam = [
        conta.nf ? `🧾 ${pluralAdm(conta.nf, "NF", "NFs")}` : "",
        conta.checklist
            ? `📝 ${pluralAdm(conta.checklist, "checklist", "checklists")}` +
                (conta.aguardando ? ` (${conta.aguardando} sem migrar)` : "")
            : "",
        conta.confirmacao ? `📦 ${pluralAdm(conta.confirmacao, "confirmação", "confirmações")}` : "",
        conta.confirmacaoColeta
            ? `📸 ${pluralAdm(conta.confirmacaoColeta, "confirmação de coleta", "confirmações de coleta")}`
            : ""
    ].filter(Boolean);

    const quantos = textoQuantosAdm(lista);

    return faltam.length
        ? `${quantos} · faltam ${faltam.join(" · ")}`
        : `${quantos} · tudo feito ✅`;
}


// as tarefas com uma marcada (extra: por, numero) ou desmarcada
function tarefasMarcadasAdm(atuais, id, feita, extra = {}){

    const tarefas = { ...(atuais || {}) };

    if(feita) tarefas[id] = { em: new Date().toISOString(), ...extra };

    else delete tarefas[id];

    return tarefas;
}


// "por fulano@empresa.com em 14/12/2026 10:32"
function quemFezAdm(feita){

    return [
        feita?.por ? `por ${feita.por}` : "",
        feita?.em ? `em ${dataHoraBR(feita.em)}` : ""
    ].filter(Boolean).join(" ");
}


// o valor da coluna no 📜 Histórico: "🧾 NF de remessa (nº 4521), 📝 Checklist"
function textoTarefasAdm(tarefas){

    const feitas =
        TAREFAS_ADM
            .filter(tarefa => tarefas?.[tarefa.id])
            .map(tarefa => {

                const numero = tarefa.id === "nf" && tarefas.nf.numero ? ` (nº ${tarefas.nf.numero})` : "";

                return `${tarefa.icone} ${tarefa.rotulo}${numero}`;
            });

    return feitas.length ? feitas.join(", ") : "nenhuma feita";
}
