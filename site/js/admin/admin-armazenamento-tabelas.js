// ======================================
// ADMIN - ARMAZENAMENTO (TABELAS)
// ======================================
// As tabelas da aba 💾 Armazenamento: o tráfego de saída do ciclo por serviço, as maiores tabelas do banco (com o nome de cada uma no sistema, a parte do banco e as linhas), os arquivos de cada bucket (quantos, o total, a média e o maior) e os números de cada dia (a mesma informação do gráfico do crescimento). Nada entra como HTML.

// o nome de cada tabela no sistema (as outras aparecem só com o nome do banco)
const NOMES_TABELAS_ARMAZENAMENTO = {
    "public.agendamentos": "Agendamentos",
    "public.agendamentos_log": "📜 Histórico da agenda",
    "public.propostas_copiadas": "Propostas Zap copiadas",
    "public.propostas_gerar": "Fila do Gerar no Zoho",
    "public.uso_site": "📊 Histórico de uso",
    "public.erros_site": "⚠️ Erros do sistema",
    "public.resumo_estoque": "Estoque das filiais",
    "public.tabela_precos": "Tabela de preços",
    "public.tabela_fretes": "Tabela de fretes",
    "public.ocs_transportadora": "📄 Ordens de compra (OCs)",
    "public.ocs_fretes": "Fretes de cada OC",
    "public.fretes_cobrados": "Fretes já cobrados do cliente",
    "public.leads": "Leads",
    "public.fotos_entregas": "Fotos das entregas (a lista)",
    "public.clientes_cadastro": "📇 Cadastro dos clientes",
    "public.dispositivos": "📱 Aparelhos",
    "public.perfis": "Usuários e acessos",
    "public.preferencias_usuario": "Preferências de cada usuário",
    "public.uso_armazenamento_dias": "💾 Armazenamento de cada dia",
    "auth.users": "Logins",
    "auth.refresh_tokens": "Renovação dos logins",
    "auth.sessions": "Sessões abertas",
    "auth.audit_log_entries": "Registro dos logins",
    "storage.objects": "Lista dos arquivos (Storage)",
    "cron.job_run_details": "Execuções do pg_cron"
};

const NOMES_BUCKETS_ARMAZENAMENTO = {
    "fotos-entregas": "📷 Fotos das entregas",
    "pedidos-compra": "🧾 Pedidos de compra",
    "docs-transportadoras": "🚚 Documentos das transportadoras",
    "ocs-transportadoras": "📄 Ordens de compra"
};


// o nome que a pessoa entende e, embaixo, o nome técnico
function celulaNomeArmazenamento(nome, tecnico){

    const celula = criar("td", "col-usuario", nome || tecnico);

    if(nome && tecnico) celula.appendChild(criar("span", "nome-tecnico-armazenamento", tecnico));

    return celula;
}


// a parte do todo: a barrinha e o número do lado
function celulaParteArmazenamento(parte, total){

    const percentual = total > 0 ? parte / total * 100 : 0;

    const celula = criar("td", "parte-armazenamento");

    const trilho = criar("span", "trilho-parte-armazenamento");

    const preenchido = criar("span", "preenchido-parte-armazenamento");

    preenchido.style.width = `${Math.min(100, percentual)}%`;

    trilho.appendChild(preenchido);

    celula.append(trilho, textoPercentualArmazenamento(percentual));

    return celula;
}


function linhaArmazenamento(celulas){

    const linha = criar("tr");

    celulas.forEach(celula => linha.appendChild(typeof celula === "string" ? criar("td", "", celula) : celula));

    return linha;
}


function linhaAvisoArmazenamento(texto, colunas){

    const celula = criar("td", "vazio-armazenamento", texto);

    celula.colSpan = colunas;

    return linhaArmazenamento([celula]);
}


// sem os números ainda: "Lendo..." ou o aviso do que falta
function textoSemNumerosArmazenamento(){

    return carregandoArmazenamento ? "Lendo os números do Supabase..." : (falhaArmazenamento || "Sem números.");
}


function desenharEgressArmazenamento(){

    const corpo = $("corpoEgressArmazenamento");

    const egress = egressProjeto;

    if(!egress){

        $("resumoEgressArmazenamento").textContent = "";

        corpo.replaceChildren(linhaAvisoArmazenamento(carregandoEgress ? "Lendo o tráfego no Supabase..." : (avisoEgress || "Sem números do tráfego."), 3));

        return;
    }

    const periodo = egress.ciclo ? `Ciclo de ${dataBR(egress.ciclo.inicio)} a ${dataBR(egress.ciclo.fim)}` : "Últimos 30 dias";

    $("resumoEgressArmazenamento").textContent =
        `${periodo}: ${formatarBytes(egress.semCache)} sem cache (de ${formatarBytes(limiteEgress())}) e ` +
        `${formatarBytes(egress.comCache)} com cache (de ${formatarBytes(limiteEgressCache())}).`;

    const total = egress.porServico.reduce((soma, item) => soma + item.bytes, 0);

    corpo.replaceChildren(
        ...(egress.porServico.length
            ? egress.porServico.map(item => linhaArmazenamento([
                celulaNomeArmazenamento(nomeServicoEgress(item.servico), item.servico),
                formatarBytes(item.bytes),
                celulaParteArmazenamento(item.bytes, total)
            ]))
            : [linhaAvisoArmazenamento("Nenhum tráfego no período.", 3)])
    );
}


function desenharTabelasBancoArmazenamento(){

    const corpo = $("corpoTabelasArmazenamento");

    if(!armazenamento){

        corpo.replaceChildren(linhaAvisoArmazenamento(textoSemNumerosArmazenamento(), 4));

        return;
    }

    const linhas = armazenamento.tabelas.map(item => {

        const tecnico = item.esquema === "public" ? item.tabela : `${item.esquema}.${item.tabela}`;

        return linhaArmazenamento([
            celulaNomeArmazenamento(NOMES_TABELAS_ARMAZENAMENTO[`${item.esquema}.${item.tabela}`], tecnico),
            formatarBytes(item.bytes),
            celulaParteArmazenamento(item.bytes, armazenamento.bancoProjeto),
            item.linhas.toLocaleString("pt-BR")
        ]);
    });

    corpo.replaceChildren(...(linhas.length ? linhas : [linhaAvisoArmazenamento("Nenhuma tabela.", 4)]));
}


function desenharBucketsArmazenamento(){

    const corpo = $("corpoBucketsArmazenamento");

    if(!armazenamento){

        corpo.replaceChildren(linhaAvisoArmazenamento(textoSemNumerosArmazenamento(), 5));

        return;
    }

    corpo.replaceChildren(
        ...(armazenamento.buckets.length
            ? armazenamento.buckets.map(item => linhaArmazenamento([
                celulaNomeArmazenamento(NOMES_BUCKETS_ARMAZENAMENTO[item.bucket], item.bucket),
                item.arquivos.toLocaleString("pt-BR"),
                formatarBytes(item.bytes),
                item.arquivos ? formatarBytes(item.bytes / item.arquivos) : "—",
                item.arquivos ? formatarBytes(item.maior) : "—"
            ]))
            : [linhaAvisoArmazenamento("Nenhum bucket.", 5)])
    );
}


// a tabela do gráfico: o dia mais recente primeiro
function desenharDiasArmazenamento(){

    const corpo = $("corpoDiasArmazenamento");

    if(!armazenamento){

        corpo.replaceChildren(linhaAvisoArmazenamento(textoSemNumerosArmazenamento(), 4));

        return;
    }

    const linhas = [...armazenamento.dias].reverse().map(item => linhaArmazenamento([
        dataLongaArmazenamento(item.dia),
        formatarBytes(item.banco),
        formatarBytes(item.arquivos),
        item.wal === null ? "—" : formatarBytes(item.wal)
    ]));

    corpo.replaceChildren(...(linhas.length ? linhas : [linhaAvisoArmazenamento("Nenhum dia registrado.", 4)]));
}


function desenharTabelasArmazenamento(){

    desenharEgressArmazenamento();

    desenharTabelasBancoArmazenamento();

    desenharBucketsArmazenamento();

    desenharDiasArmazenamento();
}
