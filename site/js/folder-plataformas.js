// ======================================
// FOLDER DAS PLATAFORMAS (ESTOQUE, AGENDA E VIAGENS)
// ======================================
// As máquinas do folder publicado no Estoque (tabela folder_plataformas): qual modelo do folder é
// um patrimônio, qual versão dele é a máquina (pela marca e pelo modelo de fábrica do estoque) e
// os números do jeito do folder (8,50 m e 12.000 kg). Usado pela ficha do patrimônio (estoque) e
// pela conta de se o veículo carrega (carga-veiculo.js: o aviso da agenda, o 🚚 Quem carrega do
// estoque e o 🚚 Equipamentos da tabela de fretes da Viagens).
//
// O modelo do folder sai do próprio patrimônio: o maior modelo do folder que começa o código
// (WTE8O079 -> WTE8O, WTE10N012 -> WTE10N, WAE16L022 -> WAE16; SUB e INUTI no começo não contam).

const TABELA_FOLDER = "folder_plataformas";

// nomes de fabricante e de modelo para comparar: só letras e números ("Z-45/25J" = "Z45/25J")
const chaveNomeFolder = (texto) => semAcento(String(texto || "")).toUpperCase().replace(/[^A-Z0-9]/g, "");

const textoMetros = (valor) =>
    valor.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const textoQuilos = (valor) => valor.toLocaleString("pt-BR");


// WTE8O079 -> WTE8O: o maior modelo do folder que começa o patrimônio
function codigoFolderDoPatrimonio(patrimonio, maquinas){

    const semPrefixo = String(patrimonio || "").replace(/^(SUB|INUTI)/, "");

    return [...new Set(maquinas.map(maquina => maquina.modelo))]
        .filter(codigo => semPrefixo.startsWith(codigo))
        .sort((a, b) => b.length - a.length)[0] || "";
}


const marcaCombina = (fabricante, marca) => {

    const a = chaveNomeFolder(fabricante);

    const b = chaveNomeFolder(marca);

    return !!a && !!b && (a.startsWith(b) || b.startsWith(a));
};


// item do estoque ({ p, m: marca, f: modelo de fábrica }) -> { codigo, versoes (do modelo),
// maquina (a versão dele) e como achou }
function versaoNoFolder(item, maquinas){

    const codigo = codigoFolderDoPatrimonio(item.p, maquinas);

    const versoes = maquinas.filter(maquina => maquina.modelo === codigo);

    const nome = chaveNomeFolder(item.f);

    const daMarca = (lista) => lista.filter(maquina => !item.m || marcaCombina(maquina.fabricante, item.m));

    if(nome){

        const exata =
            daMarca(versoes).find(maquina => chaveNomeFolder(maquina.modeloFabrica) === nome) ||
            daMarca(maquinas).find(maquina => chaveNomeFolder(maquina.modeloFabrica) === nome);

        if(exata) return { codigo: exata.modelo, versoes, maquina: exata, como: "modelo" };

        // "GS1930 E-DRIVE" no estoque, "GS1930" no folder: o nome mais comprido que encaixa
        const parecida = daMarca(versoes)
            .filter(maquina => {

                const outro = chaveNomeFolder(maquina.modeloFabrica);

                return outro && (nome.startsWith(outro) || outro.startsWith(nome));
            })
            .sort((a, b) => b.modeloFabrica.length - a.modeloFabrica.length)[0];

        if(parecida) return { codigo, versoes, maquina: parecida, como: "modelo" };
    }

    if(item.m){

        const daMesmaMarca = daMarca(versoes);

        // o modelo de fábrica não está no folder: a da marca sem nome é a que sobra
        const candidatas =
            daMesmaMarca.length > 1 && nome
                ? daMesmaMarca.filter(maquina => !maquina.modeloFabrica)
                : daMesmaMarca;

        if(candidatas.length === 1) return { codigo, versoes, maquina: candidatas[0], como: "marca" };
    }

    return { codigo, versoes, maquina: null, como: null };
}
