import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const supabaseUrl = 'https://apqptaoowfgzrhrdfmao.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFwcHB0YW9vd2ZnenJocmRmbWFvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODQxMTgxOTEsImV4cCI6MjA5OTY5NDE5MX0.XqQFwuSKcDu-2gCgxM3Xjvo-IkrquLh8w3NYk_W7MWU';
import { OWNER_ID } from './config.js';

const supabase = createClient(supabaseUrl, supabaseKey);

// Variáveis globais
let todasOS = [];
let todosClientes = [];
let charts = {};

// Exporta funções
window.atualizarDashboard = atualizarDashboard;
window.exportarRelatorio = exportarRelatorio;

// Verifica autenticação
async function verificarSessao() {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session || session.user.id !== OWNER_ID) {
        window.location.href = 'login.html';
        return false;
    }
    return true;
}

// Inicialização
async function init() {
    const autenticado = await verificarSessao();
    if (!autenticado) return;
    await carregarDados();
}

// Carrega todos os dados
async function carregarDados() {
    const { data: os, error: erroOS } = await supabase
        .from('ordens_servico')
        .select(`*, clientes (nome)`)
        .order('data_entrada', { ascending: false });

    if (erroOS) {
        mostrarNotificacao('Erro ao carregar OS: ' + erroOS.message, 'error');
        return;
    }
    todasOS = os || [];

    const { data: clientes } = await supabase.from('clientes').select('*');
    todosClientes = clientes || [];

    atualizarDashboard();
}

// Atualiza todo o dashboard
async function atualizarDashboard() {
    const dias = parseInt(document.getElementById('periodoFiltro').value);

    // Filtra OS pelo período
    let osPeriodo = [...todasOS];
    if (dias > 0) {
        const dataLimite = new Date();
        dataLimite.setDate(dataLimite.getDate() - dias);
        osPeriodo = todasOS.filter(os => new Date(os.data_entrada) >= dataLimite);
    }

    // Calcula período anterior para comparação
    let osPeriodoAnterior = [];
    if (dias > 0) {
        const dataFimAnterior = new Date();
        dataFimAnterior.setDate(dataFimAnterior.getDate() - dias);
        const dataInicioAnterior = new Date();
        dataInicioAnterior.setDate(dataInicioAnterior.getDate() - (dias * 2));
        osPeriodoAnterior = todasOS.filter(os => {
            const data = new Date(os.data_entrada);
            return data >= dataInicioAnterior && data < dataFimAnterior;
        });
    } else {
        osPeriodoAnterior = osPeriodo; // Sem variação se for "todo período"
    }

    // Atualiza KPIs
    atualizarKPIs(osPeriodo, osPeriodoAnterior);

    // Atualiza gráficos
    atualizarGraficos(osPeriodo);

    // Atualiza rankings
    atualizarRankings(osPeriodo);

    // Gera dicas para redes sociais
    gerarDicasRedesSociais(osPeriodo);

    // Atualiza tabela resumo
    atualizarTabelaResumo(osPeriodo, osPeriodoAnterior);
}

// Atualiza os 4 KPIs principais
function atualizarKPIs(osAtual, osAnterior) {
    const totalOS = osAtual.length;
    const faturamento = osAtual
        .filter(os => os.status === 'Concluído' || os.status === 'Entregue')
        .reduce((sum, os) => sum + (parseFloat(os.valor) || 0), 0);

    const clientesUnicos = new Set(osAtual.map(os => os.cliente_id)).size;
    const osFaturadas = osAtual.filter(os => os.status === 'Concluído' || os.status === 'Entregue').length;
    const ticketMedio = osFaturadas > 0 ? faturamento / osFaturadas : 0;

    // Valores do período anterior
    const totalOSAnt = osAnterior.length;
    const fatAnt = osAnterior
        .filter(os => os.status === 'Concluído' || os.status === 'Entregue')
        .reduce((sum, os) => sum + (parseFloat(os.valor) || 0), 0);
    const cliAnt = new Set(osAnterior.map(os => os.cliente_id)).size;
    const osFatAnt = osAnterior.filter(os => os.status === 'Concluído' || os.status === 'Entregue').length;
    const ticketAnt = osFatAnt > 0 ? fatAnt / osFatAnt : 0;

    // Atualiza DOM
    document.getElementById('kpiTotalOS').textContent = totalOS;
    document.getElementById('kpiFaturamento').textContent = formatarMoeda(faturamento);
    document.getElementById('kpiClientes').textContent = clientesUnicos;
    document.getElementById('kpiTicketMedio').textContent = formatarMoeda(ticketMedio);

    // Calcula variações
    atualizarVariacao('kpiVariacaoOS', totalOS, totalOSAnt);
    atualizarVariacao('kpiVariacaoFat', faturamento, fatAnt);
    atualizarVariacao('kpiVariacaoCli', clientesUnicos, cliAnt);
    atualizarVariacao('kpiVariacaoTicket', ticketMedio, ticketAnt);
}

// Atualiza indicador de variação
function atualizarVariacao(elementId, valorAtual, valorAnterior) {
    const el = document.getElementById(elementId);
    if (valorAnterior === 0) {
        el.className = 'kpi-variacao positivo';
        el.innerHTML = '<i class="bi bi-dash"></i> <span>Novo</span>';
        return;
    }
    const variacao = ((valorAtual - valorAnterior) / valorAnterior) * 100;
    const isPositivo = variacao >= 0;
    el.className = `kpi-variacao ${isPositivo ? 'positivo' : 'negativo'}`;
    el.innerHTML = `<i class="bi bi-arrow-${isPositivo ? 'up' : 'down'}"></i> <span>${Math.abs(variacao).toFixed(1)}%</span>`;
}

// Atualiza todos os gráficos
function atualizarGraficos(osPeriodo) {
    atualizarChartFaturamento(osPeriodo);
    atualizarChartStatus(osPeriodo);
    atualizarChartTipoEquip(osPeriodo);
}

// Gráfico de Faturamento (barras)
function atualizarChartFaturamento(osPeriodo) {
    const ctx = document.getElementById('chartFaturamento').getContext('2d');

    // Agrupa por dia (últimos 7 dias) ou por semana/mês conforme período
    const dias = parseInt(document.getElementById('periodoFiltro').value);
    let labels = [];
    let dados = [];

    if (dias <= 7) {
        // Agrupa por dia
        for (let i = dias - 1; i >= 0; i--) {
            const data = new Date();
            data.setDate(data.getDate() - i);
            const dataStr = data.toISOString().split('T')[0];
            const label = data.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
            labels.push(label);

            const total = osPeriodo
                .filter(os => os.data_entrada.startsWith(dataStr) && (os.status === 'Concluído' || os.status === 'Entregue'))
                .reduce((sum, os) => sum + (parseFloat(os.valor) || 0), 0);
            dados.push(total);
        }
    } else if (dias <= 90) {
        // Agrupa por semana
        const semanas = Math.ceil(dias / 7);
        for (let i = semanas - 1; i >= 0; i--) {
            const dataFim = new Date();
            dataFim.setDate(dataFim.getDate() - (i * 7));
            const dataInicio = new Date(dataFim);
            dataInicio.setDate(dataInicio.getDate() - 6);
            labels.push(`${dataInicio.toLocaleDateString('pt-BR', {day:'2-digit', month:'2-digit'})}`);

            const total = osPeriodo
                .filter(os => {
                    const dataOS = new Date(os.data_entrada);
                    return dataOS >= dataInicio && dataOS <= dataFim && (os.status === 'Concluído' || os.status === 'Entregue');
                })
                .reduce((sum, os) => sum + (parseFloat(os.valor) || 0), 0);
            dados.push(total);
        }
    } else {
        // Agrupa por mês
        const meses = new Set(osPeriodo.map(os => os.data_entrada.substring(0, 7)));
        const mesesOrdenados = Array.from(meses).sort();
        mesesOrdenados.forEach(mes => {
            const [ano, mesNum] = mes.split('-');
            const data = new Date(ano, mesNum - 1);
            labels.push(data.toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' }));

            const total = osPeriodo
                .filter(os => os.data_entrada.startsWith(mes) && (os.status === 'Concluído' || os.status === 'Entregue'))
                .reduce((sum, os) => sum + (parseFloat(os.valor) || 0), 0);
            dados.push(total);
        });
    }

    if (charts.faturamento) charts.faturamento.destroy();
    charts.faturamento = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: labels,
            datasets: [{
                label: 'Faturamento (R$)',
                data: dados,
                backgroundColor: 'rgba(110, 110, 110, 0.6)',
                borderColor: '#e0e0e0',
                borderWidth: 1,
                borderRadius: 4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    grid: { color: 'rgba(51, 51, 51, 0.5)' },
                    ticks: {
                        color: '#a0a0a0',
                        callback: (v) => 'R$ ' + v.toFixed(0)
                    }
                },
                x: {
                    grid: { display: false },
                    ticks: { color: '#a0a0a0' }
                }
            }
        }
    });
}

// Gráfico de Status (pizza)
function atualizarChartStatus(osPeriodo) {
    const ctx = document.getElementById('chartStatus').getContext('2d');
    const statusCount = {
        'Aguardando': 0,
        'Em Reparo': 0,
        'Aguardando Peça': 0,
        'Concluído': 0,
        'Entregue': 0
    };
    osPeriodo.forEach(os => {
        if (statusCount[os.status] !== undefined) statusCount[os.status]++;
    });

    if (charts.status) charts.status.destroy();
    charts.status = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: Object.keys(statusCount),
            datasets: [{
                data: Object.values(statusCount),
                backgroundColor: [
                    'rgba(255, 102, 102, 0.7)',
                    'rgba(255, 204, 102, 0.7)',
                    'rgba(255, 204, 102, 0.7)',
                    'rgba(102, 255, 153, 0.7)',
                    'rgba(200, 200, 200, 0.7)'
                ],
                borderColor: [
                    '#ff6666', '#ffcc66', '#ffcc66', '#66ff99', '#cccccc'
                ],
                borderWidth: 1
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: { color: '#a0a0a0', font: { size: 10 }, padding: 10 }
                }
            }
        }
    });
}

// Gráfico de Tipos de Equipamento
function atualizarChartTipoEquip(osPeriodo) {
    const ctx = document.getElementById('chartTipoEquip').getContext('2d');
    const tipos = { 'Notebook': 0, 'Computador': 0, 'Impressora': 0 };
    osPeriodo.forEach(os => {
        if (tipos[os.tipo_equipamento] !== undefined) tipos[os.tipo_equipamento]++;
    });

    if (charts.tipoEquip) charts.tipoEquip.destroy();
    charts.tipoEquip = new Chart(ctx, {
        type: 'pie',
        data: {
            labels: Object.keys(tipos),
            datasets: [{
                data: Object.values(tipos),
                backgroundColor: [
                    'rgba(110, 110, 110, 0.7)',
                    'rgba(160, 160, 160, 0.7)',
                    'rgba(200, 200, 200, 0.7)'
                ],
                borderColor: ['#e0e0e0', '#c0c0c0', '#a0a0a0'],
                borderWidth: 1
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: { color: '#a0a0a0', font: { size: 10 } }
                }
            }
        }
    });
}

// Atualiza rankings (Marcas e Defeitos)
function atualizarRankings(osPeriodo) {
    // Ranking de Marcas
    const marcasCount = {};
    osPeriodo.forEach(os => {
        const marca = os.marca_modelo.split(' ')[0] || 'Outra';
        marcasCount[marca] = (marcasCount[marca] || 0) + 1;
    });
    const marcasOrdenadas = Object.entries(marcasCount)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5);

    const containerMarcas = document.getElementById('rankingMarcas');
    if (marcasOrdenadas.length === 0) {
        containerMarcas.innerHTML = '<div class="empty-chart"><i class="bi bi-inbox d-block"></i>Sem dados</div>';
    } else {
        const max = marcasOrdenadas[0][1];
        containerMarcas.innerHTML = marcasOrdenadas.map(([marca, count], i) => `
            <div class="ranking-item">
                <div class="ranking-pos ${i === 0 ? 'top1' : i === 1 ? 'top2' : i === 2 ? 'top3' : ''}">${i + 1}</div>
                <div style="flex: 1;">
                    <div class="ranking-nome">${marca}</div>
                    <div class="ranking-barra" style="width: ${(count / max) * 100}%;"></div>
                </div>
                <div class="ranking-valor">${count}x</div>
            </div>
        `).join('');
    }

    // Ranking de Defeitos (extrai palavras-chave)
    const defeitosCount = {};
    const palavrasChave = ['tela', 'bateria', 'teclado', 'placa', 'memória', 'hd', 'ssd', 'impressão', 'papel', 'tinta', 'toner', 'lentidão', 'vírus', 'superaquecimento', 'não liga', 'barulho'];

    osPeriodo.forEach(os => {
        const texto = (os.defeito_relatado || '').toLowerCase();
        palavrasChave.forEach(palavra => {
            if (texto.includes(palavra)) {
                defeitosCount[palavra] = (defeitosCount[palavra] || 0) + 1;
            }
        });
    });

    const defeitosOrdenados = Object.entries(defeitosCount)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5);

    const containerDefeitos = document.getElementById('rankingDefeitos');
    if (defeitosOrdenados.length === 0) {
        containerDefeitos.innerHTML = '<div class="empty-chart"><i class="bi bi-inbox d-block"></i>Sem dados suficientes</div>';
    } else {
        const max = defeitosOrdenados[0][1];
        containerDefeitos.innerHTML = defeitosOrdenados.map(([defeito, count], i) => `
            <div class="ranking-item">
                <div class="ranking-pos ${i === 0 ? 'top1' : i === 1 ? 'top2' : i === 2 ? 'top3' : ''}">${i + 1}</div>
                <div style="flex: 1;">
                    <div class="ranking-nome">${defeito.charAt(0).toUpperCase() + defeito.slice(1)}</div>
                    <div class="ranking-barra" style="width: ${(count / max) * 100}%;"></div>
                </div>
                <div class="ranking-valor">${count}x</div>
            </div>
        `).join('');
    }
}

// Gera dicas automáticas para redes sociais
function gerarDicasRedesSociais(osPeriodo) {
    const container = document.getElementById('dicasContainer');
    const dicas = [];

    const totalOS = osPeriodo.length;
    const faturamento = osPeriodo
        .filter(os => os.status === 'Concluído' || os.status === 'Entregue')
        .reduce((sum, os) => sum + (parseFloat(os.valor) || 0), 0);
    const clientesUnicos = new Set(osPeriodo.map(os => os.cliente_id)).size;

    // Dica 1: Prova Social (se tiver OS concluídas)
    const osConcluidas = osPeriodo.filter(os => os.status === 'Concluído' || os.status === 'Entregue').length;
    if (osConcluidas > 0) {
        dicas.push({
            tipo: ' PROVA SOCIAL',
            titulo: `Post de Conquista: "${osConcluidas} equipamentos reparados!"`,
            texto: `Crie um post celebrando: "Mais ${osConcluidas} equipamentos devolvidos aos nossos clientes! Cada reparo é uma história de confiança. Obrigado por escolher a JulioMDI!" Use foto de uma bancada cheia de equipamentos prontos.`,
            hashtags: '#assistenciatecnica #manutencao #notebook #computador #julioMDI #tecnologia'
        });
    }

    // Dica 2: Marca mais comum
    const marcasCount = {};
    osPeriodo.forEach(os => {
        const marca = os.marca_modelo.split(' ')[0] || 'Outra';
        marcasCount[marca] = (marcasCount[marca] || 0) + 1;
    });
    const marcaTop = Object.entries(marcasCount).sort((a, b) => b[1] - a[1])[0];
    if (marcaTop && marcaTop[1] >= 2) {
        dicas.push({
            tipo: '🎯 ESPECIALIZAÇÃO',
            titulo: `Post de Autoridade: "Especialista em ${marcaTop[0]}"`,
            texto: `Você atendeu ${marcaTop[1]} equipamentos ${marcaTop[0]} nesse período! Crie um post: "Somos referência em manutenção de ${marcaTop[0]}! Conheço cada detalhe dessa marca e garanto o melhor reparo." Mostre um antes/depois de um reparo dessa marca.`,
            hashtags: `#${marcaTop[0].toLowerCase()} #especialista #manutencao #assistenciatecnica #julioMDI`
        });
    }

    // Dica 3: Defeito mais comum (dica técnica)
    const defeitosCount = {};
    const palavrasChave = ['tela', 'bateria', 'teclado', 'placa', 'memória', 'hd', 'ssd', 'lentidão', 'vírus', 'superaquecimento', 'não liga'];
    osPeriodo.forEach(os => {
        const texto = (os.defeito_relatado || '').toLowerCase();
        palavrasChave.forEach(p => { if (texto.includes(p)) defeitosCount[p] = (defeitosCount[p] || 0) + 1; });
    });
    const defeitoTop = Object.entries(defeitosCount).sort((a, b) => b[1] - a[1])[0];
    if (defeitoTop) {
        const dicasDefeito = {
            'tela': 'Dica: Evite pressionar a tampa do notebook com força. Use sempre pelas laterais!',
            'bateria': 'Dica: Não deixe o notebook sempre na tomada. Calibre a bateria a cada 3 meses!',
            'teclado': 'Dica: Não coma em cima do teclado! Migalhas são a principal causa de teclas presas.',
            'placa': 'Dica: Use nobreak para proteger seu computador de variações de energia.',
            'memória': 'Dica: Se o PC está lento, pode ser memória RAM insuficiente. Um upgrade resolve!',
            'hd': 'Dica: Faça backup regular! HDs podem falhar a qualquer momento.',
            'ssd': 'Dica: SSDs são mais rápidos e duráveis que HDs tradicionais. Vale o upgrade!',
            'lentidão': 'Dica: Mantenha apenas programas essenciais na inicialização do Windows.',
            'vírus': 'Dica: Use antivírus atualizado e não clique em links suspeitos de e-mail!',
            'superaquecimento': 'Dica: Limpe as saídas de ar do notebook a cada 6 meses. Superaquecimento mata placas!',
            'não liga': 'Dica: Antes de achar que queimou, teste outra fonte de energia e cabo.'
        };
        dicas.push({
            tipo: '💡 DICA TÉCNICA',
            titulo: `Post Educativo: "Cuidados com ${defeitoTop[0]}"`,
            texto: `O defeito mais comum que você viu foi "${defeitoTop[0]}" (${defeitoTop[1]} casos). Crie um post educativo: "${dicasDefeito[defeitoTop[0]] || 'Cuidado preventivo é sempre o melhor caminho!'}" Posts educativos geram muito engajamento e mostram sua autoridade.`,
            hashtags: `#dicatecnica #${defeitoTop[0]} #manutencao #preventiva #julioMDI #tecnologia`
        });
    }

    // Dica 4: Faturamento (motivação interna ou post de crescimento)
    if (faturamento > 0) {
        dicas.push({
            tipo: '📈 CRESCIMENTO',
            titulo: `Post de Bastidores: "Um dia na bancada"`,
            texto: `Seu faturamento no período foi ${formatarMoeda(faturamento)}. Crie um post de bastidores mostrando sua bancada de trabalho, ferramentas organizadas e um equipamento sendo reparado. Legenda: "Cada equipamento que passa por aqui recebe atenção especial. Trabalho feito com paixão!"`,
            hashtags: '#bastidores #bancada #tecnico #manutencao #workshop #julioMDI'
        });
    }

    // Dica 5: Clientes atendidos
    if (clientesUnicos >= 3) {
        dicas.push({
            tipo: '🤝 RELACIONAMENTO',
            titulo: `Post de Agradecimento: "${clientesUnicos} clientes confiam em nós"`,
            texto: `Atendeu ${clientesUnicos} clientes diferentes! Crie um post de agradecimento: "Obrigado aos ${clientesUnicos} clientes que confiaram seu equipamento aos nossos cuidados esse mês. Vocês são o motivo do nosso trabalho!" Marque clientes que autorizarem.`,
            hashtags: '#clientes #obrigado #confianca #assistenciatecnica #julioMDI'
        });
    }

    // Dica 6: Tipo de equipamento menos comum (oportunidade)
    const tiposCount = { 'Notebook': 0, 'Computador': 0, 'Impressora': 0 };
    osPeriodo.forEach(os => { if (tiposCount[os.tipo_equipamento] !== undefined) tiposCount[os.tipo_equipamento]++; });
    const tipoMenos = Object.entries(tiposCount).sort((a, b) => a[1] - b[1])[0];
    if (tipoMenos && tipoMenos[1] < osPeriodo.length / 3) {
        dicas.push({
            tipo: '🎯 OPORTUNIDADE',
            titulo: `Post Promocional: "Especialidade em ${tipoMenos[0]}s"`,
            texto: `Você atendeu poucas ${tipoMenos[0]}s (${tipoMenos[1]} no período). Que tal criar uma promoção para atrair esse público? Ex: "Semana da ${tipoMenos[0]}: 10% OFF em manutenção preventiva!" Posts promocionais funcionam bem no WhatsApp Status.`,
            hashtags: `#promocao #${tipoMenos[0].toLowerCase()} #desconto #manutencao #julioMDI`
        });
    }

    // Dica 7: Vídeo curto (Reels/TikTok)
    if (totalOS >= 5) {
        dicas.push({
            tipo: ' VÍDEO CURTO (Reels/TikTok)',
            titulo: `Timelapse de Reparo`,
            texto: `Grave um timelapse de 30-60 segundos mostrando um reparo completo (abertura, diagnóstico, troca de peça, fechamento). Use música trending. Legenda: "De quebrado a novo em ${Math.floor(Math.random() * 3 + 1)} horas! " Vídeos curtos têm o maior alcance orgânico hoje.`,
            hashtags: '#reels #tiktok #timelapse #reparo #satisfatorio #tecnologia #julioMDI'
        });
    }

    // Dica 8: Depoimento
    if (clientesUnicos >= 5) {
        dicas.push({
            tipo: '⭐ DEPOIMENTO',
            titulo: `Post de Prova Social: Depoimento de Cliente`,
            texto: `Peça para 2-3 clientes satisfeitos gravarem um vídeo curto de 15 segundos ou escreverem um texto sobre o serviço. Publique nos stories com a figurinha de "Depoimento". Depoimentos reais convertem 3x mais que propaganda.`,
            hashtags: '#depoimento #clientesatisfeito #avaliacao #5estrelas #julioMDI'
        });
    }

    // Renderiza as dicas
    if (dicas.length === 0) {
        container.innerHTML = '<div class="empty-chart"><i class="bi bi-lightbulb d-block"></i>Complete mais OS para gerar dicas personalizadas</div>';
    } else {
        container.innerHTML = dicas.map((dica, i) => `
            <div class="dica-social">
                <div class="dica-tipo">${dica.tipo}</div>
                <div class="dica-titulo">${dica.titulo}</div>
                <div class="dica-texto">${dica.texto}</div>
                <div class="dica-hashtags"><i class="bi bi-hash"></i>${dica.hashtags}</div>
                <button class="btn-copiar-dica" onclick="copiarDica(${i})">
                    <i class="bi bi-clipboard me-1"></i>Copiar texto
                </button>
            </div>
        `).join('');

        // Salva dicas globalmente para cópia
        window.dicasAtuais = dicas;
    }
}

// Copia dica para área de transferência
function copiarDica(index) {
    const dica = window.dicasAtuais[index];
    const texto = `${dica.titulo}\n\n${dica.texto}\n\n${dica.hashtags}`;
    navigator.clipboard.writeText(texto).then(() => {
        mostrarNotificacao('Texto copiado! Cole no Instagram/Facebook', 'success');
    }).catch(() => {
        mostrarNotificacao('Erro ao copiar', 'error');
    });
}

// Atualiza tabela resumo comparativa
function atualizarTabelaResumo(osAtual, osAnterior) {
    const totalAtual = osAtual.length;
    const totalAnt = osAnterior.length;
    const fatAtual = osAtual.filter(os => os.status === 'Concluído' || os.status === 'Entregue').reduce((s, o) => s + (parseFloat(o.valor) || 0), 0);
    const fatAnt = osAnterior.filter(os => os.status === 'Concluído' || os.status === 'Entregue').reduce((s, o) => s + (parseFloat(o.valor) || 0), 0);
    const cliAtual = new Set(osAtual.map(os => os.cliente_id)).size;
    const cliAnt = new Set(osAnterior.map(os => os.cliente_id)).size;
    const ticketAtual = totalAtual > 0 ? fatAtual / Math.max(1, osAtual.filter(o => o.status === 'Concluído' || o.status === 'Entregue').length) : 0;
    const ticketAnt = totalAnt > 0 ? fatAnt / Math.max(1, osAnterior.filter(o => o.status === 'Concluído' || o.status === 'Entregue').length) : 0;

    const linhas = [
        { metrica: 'Total de OS', atual: totalAtual, anterior: totalAnt },
        { metrica: 'Faturamento', atual: fatAtual, anterior: fatAnt, formato: 'moeda' },
        { metrica: 'Clientes Atendidos', atual: cliAtual, anterior: cliAnt },
        { metrica: 'Ticket Médio', atual: ticketAtual, anterior: ticketAnt, formato: 'moeda' }
    ];

    const tbody = document.getElementById('tabelaResumo');
    tbody.innerHTML = linhas.map(l => {
        const variacao = l.anterior === 0 ? 0 : ((l.atual - l.anterior) / l.anterior) * 100;
        const cor = variacao >= 0 ? '#66ff99' : '#ff6666';
        const seta = variacao >= 0 ? '↑' : '↓';
        const valorAtual = l.formato === 'moeda' ? formatarMoeda(l.atual) : l.atual;
        const valorAnterior = l.formato === 'moeda' ? formatarMoeda(l.anterior) : l.anterior;
        return `
            <tr>
                <td class="fw-bold">${l.metrica}</td>
                <td>${valorAnterior}</td>
                <td class="fw-bold">${valorAtual}</td>
                <td style="color: ${cor}; font-weight: 700;">${seta} ${Math.abs(variacao).toFixed(1)}%</td>
            </tr>
        `;
    }).join('');
}

// Exporta relatório em texto
function exportarRelatorio() {
    const dias = document.getElementById('periodoFiltro').value;
    const periodoTexto = dias === '0' ? 'Todo o período' : `Últimos ${dias} dias`;

    let texto = `RELATÓRIO - SISTEMA DE MANUTENÇÃO | JulioMDI\n`;
    texto += `Período: ${periodoTexto}\n`;
    texto += `Gerado em: ${new Date().toLocaleString('pt-BR')}\n`;
    texto += `${'='.repeat(50)}\n\n`;

    texto += `MÉTRICAS PRINCIPAIS:\n`;
    texto += `- Total de OS: ${document.getElementById('kpiTotalOS').textContent}\n`;
    texto += `- Faturamento: ${document.getElementById('kpiFaturamento').textContent}\n`;
    texto += `- Clientes Atendidos: ${document.getElementById('kpiClientes').textContent}\n`;
    texto += `- Ticket Médio: ${document.getElementById('kpiTicketMedio').textContent}\n\n`;

    texto += `TOP MARCAS ATENDIDAS:\n`;
    document.querySelectorAll('#rankingMarcas .ranking-nome').forEach((el, i) => {
        const count = document.querySelectorAll('#rankingMarcas .ranking-valor')[i].textContent;
        texto += `${i + 1}. ${el.textContent} - ${count}\n`;
    });

    texto += `\nTOP DEFEITOS:\n`;
    document.querySelectorAll('#rankingDefeitos .ranking-nome').forEach((el, i) => {
        const count = document.querySelectorAll('#rankingDefeitos .ranking-valor')[i].textContent;
        texto += `${i + 1}. ${el.textContent} - ${count}\n`;
    });

    const blob = new Blob([texto], { type: 'text/plain;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `relatorio_juliomdi_${new Date().toISOString().split('T')[0]}.txt`;
    link.click();

    mostrarNotificacao('Relatório exportado!', 'success');
}

// Utilitários
function formatarMoeda(valor) {
    return `R$ ${valor.toFixed(2).replace('.', ',')}`;
}

function mostrarNotificacao(mensagem, tipo) {
    const existente = document.querySelector('.notificacao');
    if (existente) existente.remove();

    const notificacao = document.createElement('div');
    notificacao.className = `notificacao ${tipo}`;
    notificacao.textContent = mensagem;
    notificacao.style.cssText = `
        position: fixed; top: 20px; right: 20px; padding: 15px 25px;
        border-radius: 4px; font-weight: 600; text-transform: uppercase;
        letter-spacing: 1px; z-index: 9999; animation: slideIn 0.3s ease-out;
        box-shadow: 0 4px 15px rgba(0, 0, 0, 0.5); border: 1px solid var(--silver-light);
        background-color: ${tipo === 'success' ? 'var(--silver-base)' : 'var(--silver-dark)'};
        color: ${tipo === 'success' ? '#66ff99' : '#ff6666'};
    `;
    document.body.appendChild(notificacao);
    setTimeout(() => {
        notificacao.style.opacity = '0';
        notificacao.style.transition = 'opacity 0.3s';
        setTimeout(() => notificacao.remove(), 300);
    }, 3000);
}

// Inicia
init();