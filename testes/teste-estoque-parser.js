const fs = require("fs");
const vm = require("vm");
const path = require("path");
const raiz = path.resolve(__dirname, "..", "site");

let falhas = 0;
const confere = (nome, ok, extra) => {
    if(!ok) falhas++;
    console.log(ok ? "ok   " : "FALHA", nome, extra !== undefined ? "-> " + JSON.stringify(extra) : "");
};

(async () => {

    const ctx = { document: { querySelectorAll: () => [] } };
    vm.createContext(ctx);
    for(const f of ["helpers.js", "unidades-wrental.js", "estoque/estoque-config.js", "estoque/estoque-filiais.js", "estoque/estoque-parser.js"]){
        vm.runInContext(fs.readFileSync(path.join(raiz, "js", f), "utf8"), ctx);
    }
    const resumir = (linhas) => { ctx.__l = linhas; return vm.runInContext("resumirEstoque(__l, 'x.xlsx')", ctx); };

    const comMarca = resumir([
        ["Patrimônio", "Status", "Localização", "Equipamento", "Marca", "Modelo", "Previsão Retorno"],
        ["WAE18R001", "Disponível", "Pátio", "ARTICULADA 18M", "GENIE", "Z45", ""],
        ["WTE14046", "Locado - Locação", "Cliente X", "TESOURA 14M", "JLG", "4069LE", "2026-11-05"]
    ]);
    const a = comMarca.status.disponivel.WAE18[0];
    confere("guarda marca, modelo e equipamento", a.m === "GENIE" && a.f === "Z45" && a.e === "ARTICULADA 18M", a);
    confere("continua guardando o resto", a.p === "WAE18R001" && a.c === "Pátio", a);
    confere("sem aviso com a coluna Marca", !comMarca.avisos.some(t => t.includes("Marca")), comMarca.avisos);
    confere("previsão continua", comMarca.status.locado.WTE14[0].r === "05/11/2026");

    const anos = resumir([
        ["Patrimônio", "Status", "Anotações", "Ano de Fabricação"],
        ["WAE18R001", "Disponível", "1999", 2019],
        ["WAE18R002", "Disponível", "", "2020"],
        ["WAE18R003", "Disponível", "", 43555],
        ["WAE18R004", "Disponível", "", "15/03/2018"],
        ["WAE18R005", "Disponível", "", "sem informação"],
        ["WAE18R006", "Disponível", "", ""]
    ]);
    confere(
        "ano: número, texto, data e vazio",
        anos.status.disponivel.WAE18.map(m => m.a || "").join() === "2019,2020,2019,2018,,",
        anos.status.disponivel.WAE18.map(m => m.a)
    );
    confere("com a coluna de ano não avisa", !anos.avisos.some(t => t.includes("ano de fabricação")), anos.avisos);
    confere("sem a coluna de ano: avisa e não guarda", comMarca.avisos.some(t => t.includes("ano de fabricação")) && !("a" in a), comMarca.avisos);
    const soAno = resumir([["Patrimônio", "Status", "Ano"], ["WAE18R001", "Disponível", 2021]]);
    confere("aceita coluna Ano", soAno.status.disponivel.WAE18[0].a === "2021");
    const fabricacao = resumir([["Patrimônio", "Status", "Fabricação"], ["WAE18R001", "Disponível", 2017]]);
    confere("aceita coluna Fabricação", fabricacao.status.disponivel.WAE18[0].a === "2017");
    const modeloFab = resumir([["Patrimônio", "Status", "Modelo de Fabricação"], ["WAE18R001", "Disponível", "Z45 2015"]]);
    confere("modelo de fabricação não vira ano", modeloFab.status.disponivel.WAE18[0].f === "Z45 2015" && !("a" in modeloFab.status.disponivel.WAE18[0]));

    const fabricante = resumir([
        ["PATRIMONIO", "STATUS", "Fabricante"],
        ["WAE18R001", "Disponível", "HAULOTTE"]
    ]);
    confere("aceita coluna Fabricante", fabricante.status.disponivel.WAE18[0].m === "HAULOTTE");

    const semMarca = resumir([
        ["Patrimônio", "Status", "Equipamento"],
        ["WAE18R001", "Disponível", "ARTICULADA 18M GENIE"]
    ]);
    confere("sem coluna Marca: guarda equipamento e avisa", semMarca.status.disponivel.WAE18[0].e === "ARTICULADA 18M GENIE" && semMarca.avisos.some(t => t.includes("Marca")), semMarca.avisos);

    const quebrada = resumir([
        ["Patrimônio", "Status", "Localização", "Equipamento", "Marca"],
        ["WAE18R001", "", "Cliente Y", "", ""],
        ["", "x", "Disponível", "ARTICULADA 18M", ""]
    ]);
    confere("linha quebrada ainda funciona", quebrada.status.disponivel.WAE18[0].e === "ARTICULADA 18M", quebrada.status.disponivel);

    const repetidos = resumir([
        ["Patrimônio", "Status"],
        ["WAE18R001", "Disponível"],
        ["WTE14046", "Disponível"],
        ["WAE18R001", "Disponível"],
        ["WTE14046", "Disponível"],
        ["WTE14046", "Disponível"]
    ]);
    const avisoRepetidos = repetidos.avisos.find(t => t.includes("repetido")) || "";
    confere("repetidos contados uma vez", repetidos.totais.disponivel === 2, repetidos.totais);
    confere("aviso diz quais e em que linhas", avisoRepetidos.includes("2 patrimônio(s)") && avisoRepetidos.includes("WAE18R001 (linhas 2 e 4)") && avisoRepetidos.includes("WTE14046 (linhas 3, 5 e 6)"), avisoRepetidos);

    ctx.__l = [["Patrimônio", "Status"], ["WAE18R001", "Disponível"], ["WAE18R001", "Disponível"]];
    const deslocado = vm.runInContext("resumirEstoque(__l, 'x.xlsx', 4)", ctx);
    confere("planilha que começa mais abaixo aponta a linha do Excel", deslocado.avisos.some(t => t.includes("WAE18R001 (linhas 5 e 6)")), deslocado.avisos);

    // 📍 Nos clientes: obra, endereço, referência, nome fantasia e última movimentação
    const obras = resumir([
        ["Patrimônio", "Status", "Localização / cliente / equipamento", "Nome da obra", "Referência", "Endereço da obra", "Nome fantasia", "Última Mov.", "Previsão retorno"],
        ["WTE14046", "Locado - Locação", "CONSTRUTORA ALFA LTDA", "Residencial   Mar Azul", "12345/1", " Rua das Flores, 100 - *  CENTRO ITAJAI SC ", "Alfa", "2026-11-20", "2026-12-20"],
        ["WTE14047", "Locado - Locação", "CONSTRUTORA ALFA LTDA", "", "", "   ", "", 46000, ""]
    ]);
    const [comObra, semObra] = obras.status.locado.WTE14;
    confere(
        "guarda obra, endereço, referência, fantasia e desde (espaços juntados)",
        comObra.o === "Residencial Mar Azul" && comObra.en === "Rua das Flores, 100 - * CENTRO ITAJAI SC" &&
            comObra.ct === "12345/1" && comObra.nf === "Alfa" && comObra.d === "20/11/2026" && comObra.c === "CONSTRUTORA ALFA LTDA",
        comObra
    );
    confere("vazio não é guardado; última mov. em número vira data", !["o", "en", "ct", "nf"].some(campo => campo in semObra) && semObra.d === "09/12/2025", semObra);
    confere("sem as colunas, nada de obra", !["o", "en", "ct", "nf", "d"].some(campo => campo in a), a);
    const outrosNomes = resumir([["Patrimônio", "Status", "Obra", "Contrato", "Endereço"], ["WTE14046", "Locado - Locação", "Galpão", "999", "Rua A, 1 - CENTRO JOINVILLE SC"]]);
    const outro = outrosNomes.status.locado.WTE14[0];
    confere("aceita Obra, Contrato e Endereço", outro.o === "Galpão" && outro.ct === "999" && outro.en === "Rua A, 1 - CENTRO JOINVILLE SC", outro);

    // ---------- a planilha com todas as filiais ----------
    const nomes = vm.runInContext(`["W RENTAL ITAJAI", "Filial Joinville - SC", "W Rental Içara", "CURITIBA/PR", "Ponta Grossa", "ELDORADO DO SUL",
        "Eldorado", "Ijuí", "INDAIATUBA", "Vale do Paraíba", "JACAREI", "Porto Alegre", "", "Itajaíba",
        "P.GROSSA", "V. PARAÍBA", "CAXIAS", "Caxias do Sul"].map(filialDoTexto)`, ctx);
    confere("filial pelo nome: com ou sem acento, no meio do texto, os apelidos (os do relatório geral também); outro nome não",
        JSON.stringify(nomes) === JSON.stringify(["ITAJAI", "JOINVILLE", "ICARA", "CURITIBA", "PONTA_GROSSA", "ELDORADO_DO_SUL", "ELDORADO_DO_SUL", "IJUI", "INDAIATUBA", "JACAREI", "JACAREI", "", "", "",
            "PONTA_GROSSA", "JACAREI", "CAXIAS_DO_SUL", "CAXIAS_DO_SUL"]), nomes);
    confere("Caxias do Sul é filial do estoque (id 10), mas não unidade da agenda (sem endereço)",
        vm.runInContext("FILIAIS.CAXIAS_DO_SUL.id === 10 && FILIAIS.CAXIAS_DO_SUL.nome === 'Caxias do Sul' && !UNIDADES_WRENTAL.some(u => u.filial === 'CAXIAS_DO_SUL')", ctx));
    const todas = resumir([
        ["Patrimônio", "Status", "Localização", "Empresa", "Filial"],
        ["WAE18R001", "Disponível", "Pátio", "W RENTAL LOCACAO", "W RENTAL ITAJAI"],
        ["WTE14046", "Locado - Locação", "CLIENTE X", "W RENTAL LOCACAO", "W RENTAL CURITIBA"],
        ["WTE14047", "Disponível", "", "W RENTAL LOCACAO", "Curitiba"],
        ["WTE14048", "Disponível", "", "W RENTAL LOCACAO", "FILIAL PORTO ALEGRE"],
        ["WAD16001", "Manutenção", "", "W RENTAL LOCACAO", "Joinville"]
    ]);
    confere("acha a coluna da filial (a Empresa não é: não traz o nome das filiais) e marca cada máquina",
        todas.comFilial && todas.status.disponivel.WAE18[0].fi === "ITAJAI" && todas.status.locado.WTE14[0].fi === "CURITIBA" && todas.status.manutencao.WAD16[0].fi === "JOINVILLE", todas.status);
    confere("filial que o site não conhece: fica de fora, com o aviso dizendo qual",
        todas.totais.disponivel === 2 && todas.avisos.some(t => t === "1 máquina(s) de filial que o site não conhece ficaram de fora: FILIAL PORTO ALEGRE"), todas.avisos);
    confere("planilha de uma filial só: sem filial nas máquinas", !comMarca.comFilial && !("fi" in a));
    const unidade = resumir([["Patrimônio", "Status", "Unidade"], ["WAE18R001", "Disponível", "Itajaí"], ["WAE18R002", "Disponível", "Itajaí"], ["WAE18R003", "Disponível", "outra"]]);
    confere("coluna Unidade também; a maioria precisa ser filial", unidade.comFilial && unidade.totais.disponivel === 2);
    const poucas = resumir([["Patrimônio", "Status", "Base"], ["WAE18R001", "Disponível", "Itajaí"], ["WAE18R002", "Disponível", "x"], ["WAE18R003", "Disponível", "y"]]);
    confere("coluna que quase nunca traz filial não é a da filial", !poucas.comFilial && poucas.totais.disponivel === 3);

    ctx.__todas = todas;
    const separado = vm.runInContext("separarPorFilial(__todas)", ctx);
    confere("separa por filial, na ordem das filiais, sem a filial nas máquinas e com os avisos da planilha",
        JSON.stringify(Object.keys(separado)) === '["ITAJAI","JOINVILLE","CURITIBA"]' && separado.CURITIBA.totais.locado === 1 && separado.CURITIBA.totais.disponivel === 1 &&
        separado.ITAJAI.totais.disponivel === 1 && separado.ITAJAI.totais.locado === 0 && !("fi" in separado.CURITIBA.status.locado.WTE14[0]) &&
        separado.JOINVILLE.avisos.length === todas.avisos.length && separado.CURITIBA.arquivo === "x.xlsx", separado);
    const junto = vm.runInContext("juntarFiliais([['CURITIBA', separarPorFilial(__todas).CURITIBA], ['ITAJAI', { status: { disponivel: { WAE18: [{ p: 'WAE18R009' }] } }, totais: { disponivel: 1 }, avisos: ['só de Itajaí'] }]])", ctx);
    confere("junta as filiais: cada máquina com a dela, os totais somados, o mesmo aviso uma vez só",
        junto.totais.disponivel === 2 && junto.totais.locado === 1 && junto.status.disponivel.WAE18[0].fi === "ITAJAI" && junto.status.disponivel.WTE14[0].fi === "CURITIBA" &&
        junto.avisos.includes("Itajaí: só de Itajaí") && junto.avisos.filter(t => t.includes("PORTO ALEGRE")).length === 1, junto);

    // ---------- o relatório geral: Inspeção, Vendido e o que não é máquina ----------
    const geral = resumir([
        ["Patrimônio", "Status", "Empresa", "Equipamento", "Grupo"],
        ["WTE14001", "Inspeção", "ITAJAÍ", "TESOURA ELÉTRICA 14M", "TESOURAS ELÉTRICAS"],
        ["WAD16001", "Vendido", "CAXIAS", "ARTICULADA DIESEL 16M", "ARTICULADAS DIESEL"],
        ["WMS050001", "Locado - Locação", "CURITIBA", "MASTRO SELECIONADOR DE ESTOQUE", "MASTROS ELÉTRICOS"],
        ["WCEL001", "Disponível", "ITAJAÍ", "CELULAR LG", "03 - FERRAMENTARIA"],
        ["WCEL032", "Disponível", "ELDORADO", "CELULAR/SMARTPHONE", "04 - MOBILIARIO"],
        ["WCEL001R", "Disponível", "ELDORADO", "CELULAR MOTOROLA", "DIVERSOS"],
        ["TQ03", "Disponível", "ELDORADO", "TORQUÍMETRO", "03 - FERRAMENTARIA"],
        ["GOL2020", "Vendido", "P.GROSSA", "GOL 1.0", "CARROS"],
        ["WMOD001", "Em análise", "PORTO ALEGRE", "MODEM", "MATERIAL DE EQUIPAMENTO"],
        ["WSRV1", "Disponível", "ELDORADO", "SERVIDOR", "SERVIÇO SEM RETENÇÃO INSS"],
        ["WTE14002", "Disponível", "V. PARAÍBA", "TESOURA ELÉTRICA 14M", "TESOURAS ELÉTRICAS"],
        ["WTE14003", "Disponível", "P.GROSSA", "TESOURA ELÉTRICA 14M", ""]
    ]);
    confere("Inspeção e Vendido entram, cada um no seu",
        geral.totais.inspecao === 1 && geral.status.inspecao.WTE14[0].fi === "ITAJAI" &&
            geral.totais.vendido === 1 && geral.status.vendido.WAD16[0].fi === "CAXIAS_DO_SUL", geral.totais);
    confere("o que não é máquina (pelo grupo) fica de fora, sem aviso, nem de status nem de filial",
        geral.totais.disponivel === 2 && geral.totais.locado === 1 && !geral.ignoradas && !geral.avisos.some(t => /status|filial/.test(t)), geral);
    confere("máquina de grupo sem nome continua; as das filiais do relatório geral também",
        geral.status.disponivel.WTE14.map(m => m.fi).join() === "JACAREI,PONTA_GROSSA", geral.status.disponivel);
    confere("sem a coluna Grupo, nada sai por ela", resumir([["Patrimônio", "Status"], ["WCEL001", "Disponível"]]).totais.disponivel === 1);

    console.log(falhas ? `${falhas} falha(s)` : "todos ok");
process.exitCode = falhas ? 1 : 0;

})().catch(e => { console.error(e); process.exit(1); });
