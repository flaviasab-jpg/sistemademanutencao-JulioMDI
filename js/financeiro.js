import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { OWNER_ID } from './config.js';
const supabaseUrl = 'https://apqptaoowfgzrhrdfmao.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFwcHB0YW9vd2ZnenJocmRmbWFvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODQxMTgxOTEsImV4cCI6MjA5OTY5NDE5MX0.XqQFwuSKcDu-2gCgxM3Xjvo-IkrquLh8w3NYk_W7MWU';


const supabase = createClient(supabaseUrl, supabaseKey);

// Variáveis globais
let todasOS = [];
let transacoes = [];
let charts = {};

// Exporta funções
window.atualizarFinanceiro = atualizarFinanceiro;
window.toggleCamposTransacao = toggleCamposTransacao;
window.salvarTransacao = salvarTransacao;
window.exportarFinanceiro = exportarFinanceiro;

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

// Carrega OS e transações
async function carregarDados() {
    // Carrega todas as OS
    const { data: os, error: erroOS } = await supabase
        .from('ordens_servico')
        .select(`*, clientes (nome)`)
        .order('data_entrada', { ascending: false });

    if (erroOS) {
        mostrarNotificacao('Erro ao carregar OS: ' + erroOS.message, 'error');
        return;
    }
    todasOS = os || [];

    // Carrega transações manuais (se houver tabela)
    const { data: trans, error: erroTrans } = await supabase
        .from('transacoes')
        .select('*')
        .order('data', { ascending: false });

    if (!erroTrans && trans) {
        transacoes = trans;
    } else {
        transacoes = [];
    }

    atualizarFinanceiro();
}

// Atualiza todo o dashboard financeiro
async function atualizarFinanceiro() {
    const dias = parseInt(document.getElementById('filtroPeriodo').value);

    // Filtra OS pelo período
    let osPeriodo = [...todasOS];
    if (dias > 0) {
        const dataLimite = new Date();
        dataLimite.setDate(dataLimite.getDate() - dias);
        osPeriodo = todasOS.filter(os => new Date(os.data_entrada) >= dataLimite);
    }

    // Calcula métricas
    const receitas = calcularReceitas(osPeriodo);
    const despesas = await calcularDespesas(osPeriodo);
    const pendente = calcularPendente(osPeriodo);
    const lucro = receitas.recebido - despesas.total;

    // Atualiza KPIs
    document.getElementById('kpiReceitas').textContent = formatarMoeda(receitas.recebido);
    document.getElementById('kpiDespesas').textContent = formatarMoeda(despesas.total);
    document.getElementById('kpiLucro').textContent = formatarMoeda(lucro);
    document.getElementById('kpiLucro').style.color = lucro >= 0 ? '#66ff99' : '#ff6666';
    document.getElementById('kpiPendente').textContent = formatarMoeda(pendente);

    // Atualiza gráficos
    atualizarChartFluxoCaixa(osPeriodo);
    atualizarChartCategorias(receitas, despesas);

    // Atualiza listas
    atualizarListaTransacoes(osPeriodo);
    atualizarOSPendentes(osPeriodo);
    atualizarResumoCategorias(receitas, despesas);
    atualizarProjecao(receitas, dias);
}

// Calcula receitas (OS concluídas/entregues)
function calcularReceitas(osPeriodo) {
    const osConcluidas = osPeriodo.filter(os =>
        os.status === 'Concluído' || os.status === 'Entregue'
    );

    const recebido = osConcluidas.reduce((sum, os) => sum + (parseFloat(os.valor) || 0), 0);
    const aReceber = osPeriodo
        .filter(os => os.status !== 'Concluído' && os.status !== 'Entregue')
        .reduce((sum, os) => sum + (parseFloat(os.valor) || 0), 0);

    return { recebido, aReceber, osConcluidas };
}

// Calcula despesas (custos com peças, etc)
async function calcularDespesas(osPeriodo) {
    // Aqui você pode adicionar lógica para buscar custos reais
    // Por enquanto, estimamos 30% do valor das OS como custo
    const totalOS = osPeriodo.reduce((sum, os) => sum + (parseFloat(os.valor) || 0), 0);
    const custoEstimado = totalOS * 0.3; // 30% de custo

    // Se tiver transações de despesa cadastradas
    const despesasManuais = transacoes
        .filter(t => t.tipo === 'despesa' && t.status === 'pago')
        .reduce((sum, t) => sum + parseFloat(t.valor), 0);

    return { total: custoEstimado + despesasManuais, estimado: custoEstimado, manuais: despesasManuais };
}

// Calcula valor pendente
function calcularPendente(osPeriodo) {
    return osPeriodo
        .filter(os => os.status !== 'Concluído' && os.status !== 'Entregue')
        .reduce((sum, os) => sum + (parseFloat(os.valor) || 0), 0);
}

// Gráfico de Fluxo de Caixa
function atualizarChartFluxoCaixa(osPeriodo) {
    const ctx = document.getElementById('chartFluxoCaixa').getContext('2d');
    const dias = parseInt(document.getElementById('filtroPeriodo').value) || 30;

    const labels = [];
    const receitasData = [];
    const despesasData = [];

    for (let i = dias - 1; i >= 0; i--) {
        const data = new Date();
        data.setDate(data.getDate() - i);
        const dataStr = data.toISOString().split('T')[0];
        const label = data.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
        labels.push(label);

        const receitaDia = osPeriodo
            .filter(os => os.data_entrada.startsWith(dataStr) && (os.status === 'Concluído' || os.status === 'Entregue'))
            .reduce((sum, os) => sum + (parseFloat(os.valor) || 0), 0);

        receitasData.push(receitaDia);
        despesasData.push(receitaDia * 0.3); // Estimativa de 30%
    }

    if (charts.fluxoCaixa) charts.fluxoCaixa.destroy();
    charts.fluxoCaixa = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: labels,
            datasets: [
                {
                    label: 'Receitas',
                    data: receitasData,
                    backgroundColor: 'rgba(102, 255, 153, 0.7)',
                    borderColor: '#66ff99',
                    borderWidth: 1
                },
                {
                    label: 'Despesas',
                    data: despesasData,
                    backgroundColor: 'rgba(255, 102, 102, 0.7)',
                    borderColor: '#ff6666',
                    borderWidth: 1
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    labels: { color: '#a0a0a0' }
                }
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

// Gráfico de Categorias
function atualizarChartCategorias(receitas, despesas) {
    const ctx = document.getElementById('chartCategorias').getContext('2d');

    if (charts.categorias) charts.categorias.destroy();
    charts.categorias = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: ['Receitas', 'Despesas', 'Lucro'],
            datasets: [{
                data: [receitas.recebido, despesas.total, Math.max(0, receitas.recebido - despesas.total)],
                backgroundColor: [
                    'rgba(102, 255, 153, 0.7)',
                    'rgba(255, 102, 102, 0.7)',
                    'rgba(102, 204, 255, 0.7)'
                ],
                borderColor: ['#66ff99', '#ff6666', '#66ccff'],
                borderWidth: 1
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: { color: '#a0a0a0', padding: 10 }
                }
            }
        }
    });
}

// Atualiza lista de transações
function atualizarListaTransacoes(osPeriodo) {
    const container = document.getElementById('listaTransacoes');

    // Combina OS concluídas (receitas) com transações manuais
    const todasTransacoes = [
        ...osPeriodo
            .filter(os => os.status === 'Concluído' || os.status === 'Entregue')
            .map(os => ({
                tipo: 'receita',
                descricao: `OS: ${os.clientes?.nome || 'Cliente'} - ${os.marca_modelo}`,
                valor: parseFloat(os.valor) || 0,
                data: os.data_entrada,
                categoria: 'servico',
                status: 'pago'
            })),
        ...transacoes.map(t => ({
            tipo: t.tipo,
            descricao: t.descricao,
            valor: parseFloat(t.valor),
            data: t.data,
            categoria: t.categoria,
            status: t.status
        }))
    ].sort((a, b) => new Date(b.data) - new Date(a.data));

    document.getElementById('totalTransacoes').textContent = `${todasTransacoes.length} transações`;

    if (todasTransacoes.length === 0) {
        container.innerHTML = '<div class="p-4 text-center text-gray">Nenhuma transação no período</div>';
        return;
    }

    container.innerHTML = todasTransacoes.slice(0, 10).map(t => {
        const dataFormatada = new Date(t.data).toLocaleDateString('pt-BR');
        const classeValor = t.tipo === 'receita' ? 'receita' : 'despesa';
        const sinal = t.tipo === 'receita' ? '+' : '-';
        const badgeClass = t.categoria === 'servico' ? 'badge-servico' : t.categoria === 'peca' ? 'badge-peca' : 'badge-outro';
        const categoriaNome = t.categoria.charAt(0).toUpperCase() + t.categoria.slice(1);

        return `
            <div class="transacao-item">
                <div class="transacao-info">
                    <div class="transacao-titulo">
                        ${t.descricao}
                        <span class="badge-categoria ${badgeClass}">${categoriaNome}</span>
                    </div>
                    <div class="transacao-data">${dataFormatada}</div>
                </div>
                <div class="transacao-valor ${classeValor}">
                    ${sinal} ${formatarMoeda(t.valor)}
                </div>
            </div>
        `;
    }).join('');
}

// Atualiza lista de OS pendentes
function atualizarOSPendentes(osPeriodo) {
    const container = document.getElementById('listaOSPendentes');
    const pendentes = osPeriodo.filter(os =>
        os.status !== 'Concluído' && os.status !== 'Entregue'
    ).slice(0, 5);

    if (pendentes.length === 0) {
        container.innerHTML = '<div class="p-3 text-center text-gray small">Nenhuma OS pendente</div>';
        return;
    }

    container.innerHTML = pendentes.map(os => {
        const dataFormatada = new Date(os.data_entrada).toLocaleDateString('pt-BR');
        return `
            <div class="transacao-item">
                <div class="transacao-info">
                    <div class="transacao-titulo">${os.clientes?.nome || 'Cliente'}</div>
                    <div class="transacao-data">${os.marca_modelo} - ${dataFormatada}</div>
                </div>
                <div class="transacao-valor pendente">
                    ${formatarMoeda(parseFloat(os.valor) || 0)}
                </div>
            </div>
        `;
    }).join('');
}

// Atualiza resumo por categoria
function atualizarResumoCategorias(receitas, despesas) {
    const container = document.getElementById('resumoCategorias');
    container.innerHTML = `
        <div class="d-flex justify-content-between mb-2">
            <span class="text-gray">Serviços:</span>
            <span class="text-white">${formatarMoeda(receitas.recebido)}</span>
        </div>
        <div class="d-flex justify-content-between mb-2">
            <span class="text-gray">Peças/Custos:</span>
            <span class="text-white">${formatarMoeda(despesas.estimado)}</span>
        </div>
        <div class="d-flex justify-content-between mb-2">
            <span class="text-gray">Outras Despesas:</span>
            <span class="text-white">${formatarMoeda(despesas.manuais)}</span>
        </div>
        <hr style="border-color: var(--border-color);">
        <div class="d-flex justify-content-between">
            <span class="text-gray fw-bold">Total:</span>
            <span class="text-white fw-bold">${formatarMoeda(receitas.recebido - despesas.total)}</span>
        </div>
    `;
}

// Atualiza projeção
function atualizarProjecao(receitas, dias) {
    const mediaDiaria = receitas.recebido / (dias || 30);
    const projecao30 = mediaDiaria * 30;
    const meta = 5000;

    document.getElementById('projecaoMedia').textContent = formatarMoeda(mediaDiaria);
    document.getElementById('projecao30dias').textContent = formatarMoeda(projecao30);
    document.getElementById('projecaoMeta').textContent = formatarMoeda(meta);

    const elMeta = document.getElementById('projecaoMeta');
    if (projecao30 >= meta) {
        elMeta.style.color = '#66ff99';
    } else {
        elMeta.style.color = '#ffcc66';
    }
}

// Toggle campos do modal
function toggleCamposTransacao() {
    // Pode adicionar lógica específica se necessário
}

// Salvar nova transação
async function salvarTransacao() {
    const tipo = document.getElementById('transacaoTipo').value;
    const categoria = document.getElementById('transacaoCategoria').value;
    const descricao = document.getElementById('transacaoDescricao').value;
    const valor = document.getElementById('transacaoValor').value;
    const data = document.getElementById('transacaoData').value;
    const status = document.getElementById('transacaoStatus').value;
    const obs = document.getElementById('transacaoObs').value;

    if (!descricao || !valor || !data) {
        mostrarNotificacao('Preencha todos os campos obrigatórios.', 'error');
        return;
    }

    const novaTransacao = {
        tipo,
        categoria,
        descricao,
        valor: parseFloat(valor),
        data,
        status,
        observacoes: obs,
        created_at: new Date().toISOString()
    };

    // Salva no Supabase (crie a tabela transacoes se necessário)
    const { error } = await supabase.from('transacoes').insert([novaTransacao]);

    if (error) {
        mostrarNotificacao('Erro ao salvar: ' + error.message, 'error');
        return;
    }

    transacoes.unshift(novaTransacao);
    bootstrap.Modal.getInstance(document.getElementById('modalNovaTransacao')).hide();
    document.getElementById('formNovaTransacao').reset();
    document.getElementById('transacaoData').value = new Date().toISOString().split('T')[0];

    mostrarNotificacao('Transação salva com sucesso!', 'success');
    atualizarFinanceiro();
}

// Exportar relatório financeiro
function exportarFinanceiro() {
    const dias = document.getElementById('filtroPeriodo').value;
    const periodoTexto = dias === '0' ? 'Todo o período' : `Últimos ${dias} dias`;

    let texto = `RELATÓRIO FINANCEIRO - SISTEMA DE MANUTENÇÃO | JulioMDI\n`;
    texto += `Período: ${periodoTexto}\n`;
    texto += `Gerado em: ${new Date().toLocaleString('pt-BR')}\n`;
    texto += `${'='.repeat(50)}\n\n`;

    texto += `RESUMO:\n`;
    texto += `- Receitas: ${document.getElementById('kpiReceitas').textContent}\n`;
    texto += `- Despesas: ${document.getElementById('kpiDespesas').textContent}\n`;
    texto += `- Lucro: ${document.getElementById('kpiLucro').textContent}\n`;
    texto += `- Pendente: ${document.getElementById('kpiPendente').textContent}\n\n`;

    texto += `PROJEÇÃO:\n`;
    texto += `- Média diária: ${document.getElementById('projecaoMedia').textContent}\n`;
    texto += `- Projeção 30 dias: ${document.getElementById('projecao30dias').textContent}\n`;

    const blob = new Blob([texto], { type: 'text/plain;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `financeiro_juliomdi_${new Date().toISOString().split('T')[0]}.txt`;
    link.click();

    mostrarNotificacao('Relatório exportado!', 'success');
}

// Utilitários
function formatarMoeda(valor) {
    return `R$ ${valor.toFixed(2).replace('.', ',')}`;
}

function mostrarNotificacao(mensagem, tipo) {
    const notificacao = document.createElement('div');
    notificacao.className = `notificacao ${tipo}`;
    notificacao.textContent = mensagem;
    notificacao.style.cssText = `
        position: fixed; top: 20px; right: 20px; padding: 15px 25px;
        border-radius: 4px; font-weight: 600; z-index: 9999;
        background-color: ${tipo === 'success' ? 'var(--silver-base)' : 'var(--silver-dark)'};
        color: ${tipo === 'success' ? '#66ff99' : '#ff6666'};
        border: 1px solid var(--silver-light);
    `;
    document.body.appendChild(notificacao);
    setTimeout(() => notificacao.remove(), 3000);
}

// Inicializa
init();

// Define data padrão no modal
document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('transacaoData').value = new Date().toISOString().split('T')[0];
});