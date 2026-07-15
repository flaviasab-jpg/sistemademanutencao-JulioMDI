import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { OWNER_ID } from './config.js';
const supabaseUrl = 'https://apqptaoowfgzrhrdfmao.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFwcHB0YW9vd2ZnenJocmRmbWFvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODQxMTgxOTEsImV4cCI6MjA5OTY5NDE5MX0.XqQFwuSKcDu-2gCgxM3Xjvo-IkrquLh8w3NYk_W7MWU';


const supabase = createClient(supabaseUrl, supabaseKey);

// Variáveis globais
let todasOS = [];
let todosClientes = [];
let osFiltradas = [];

// Exporta funções
window.aplicarFiltros = aplicarFiltros;
window.limparFiltros = limparFiltros;
window.verOS = verOS;
window.imprimirOS = imprimirOS;
window.editarOS = editarOS;
window.salvarEdicaoOS = salvarEdicaoOS;
window.excluirOS = excluirOS;
window.exportarOS = exportarOS;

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

// Carrega OS e Clientes
async function carregarDados() {
    // Carrega OS com dados do cliente
    const { data: os, error: erroOS } = await supabase
        .from('ordens_servico')
        .select(`
            *,
            clientes (nome, telefone, email)
        `)
        .order('data_entrada', { ascending: false });

    if (erroOS) {
        mostrarNotificacao('Erro ao carregar OS: ' + erroOS.message, 'error');
        return;
    }
    todasOS = os || [];
    osFiltradas = [...todasOS];

    // Carrega clientes (para o select de edição)
    const { data: clientes } = await supabase
        .from('clientes')
        .select('*')
        .order('nome', { ascending: true });
    todosClientes = clientes || [];

    renderizarTabela(osFiltradas);
    atualizarEstatisticas();
    preencherSelectClientes();
}

// Atualiza estatísticas
function atualizarEstatisticas() {
    const total = todasOS.length;
    const abertas = todasOS.filter(os => os.status === 'Aguardando').length;
    const reparo = todasOS.filter(os => os.status === 'Em Reparo' || os.status === 'Aguardando Peça').length;
    const concluidas = todasOS.filter(os => os.status === 'Concluído' || os.status === 'Entregue').length;

    const faturamento = todasOS
        .filter(os => os.status === 'Concluído' || os.status === 'Entregue')
        .reduce((sum, os) => sum + (parseFloat(os.valor) || 0), 0);

    const ticketMedio = concluidas > 0 ? faturamento / concluidas : 0;

    document.getElementById('statTotal').textContent = total;
    document.getElementById('statAbertas').textContent = abertas;
    document.getElementById('statReparo').textContent = reparo;
    document.getElementById('statConcluidas').textContent = concluidas;
    document.getElementById('statFaturamento').textContent = formatarMoeda(faturamento);
    document.getElementById('statTicketMedio').textContent = formatarMoeda(ticketMedio);
}

// Formata valor em reais
function formatarMoeda(valor) {
    return `R$ ${valor.toFixed(2).replace('.', ',')}`;
}

// Renderiza tabela
function renderizarTabela(osLista) {
    const tbody = document.getElementById('tabelaOSCompleta');
    tbody.innerHTML = '';

    document.getElementById('contadorResultados').textContent = osLista.length;

    if (osLista.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="8">
                    <div class="empty-state">
                        <i class="bi bi-inbox d-block mb-2"></i>
                        <p>Nenhuma ordem de serviço encontrada</p>
                    </div>
                </td>
            </tr>
        `;
        return;
    }

    osLista.forEach(os => {
        const dataFormatada = new Date(os.data_entrada).toLocaleDateString('pt-BR');
        const nomeCliente = os.clientes ? os.clientes.nome : 'Cliente não encontrado';
        const valorFormatado = os.valor ? formatarMoeda(parseFloat(os.valor)) : '-';
        const classeStatus = getStatusClass(os.status);
        const osIdCurto = os.id.substring(0, 8).toUpperCase();

        tbody.innerHTML += `
            <tr class="os-row">
                <td><span class="badge-os-id">#${osIdCurto}</span></td>
                <td class="small">${dataFormatada}</td>
                <td class="fw-bold">${nomeCliente}</td>
                <td class="small">${os.tipo_equipamento}<br><span class="text-gray">${os.marca_modelo}</span></td>
                <td class="small text-gray" style="max-width: 200px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;" title="${os.defeito_relatado}">
                    ${os.defeito_relatado}
                </td>
                <td class="valor-os">${valorFormatado}</td>
                <td><span class="badge-status ${classeStatus}">${os.status}</span></td>
                <td>
                    <button class="btn btn-action" onclick="verOS('${os.id}')" title="Ver Detalhes">
                        <i class="bi bi-eye"></i>
                    </button>
                    <button class="btn btn-action" onclick='editarOS(${JSON.stringify(os).replace(/'/g, "&#39;")})' title="Editar">
                        <i class="bi bi-pencil"></i>
                    </button>
                    <button class="btn btn-action" onclick="excluirOS('${os.id}')" title="Excluir" style="color: #ff6666;">
                        <i class="bi bi-trash"></i>
                    </button>
                </td>
            </tr>
        `;
    });
}

// Retorna classe CSS do status
function getStatusClass(status) {
    const map = {
        'Aguardando': 'status-aguardando',
        'Em Reparo': 'status-em-reparo',
        'Aguardando Peça': 'status-aguardando-peca',
        'Concluído': 'status-concluido',
        'Entregue': 'status-entregue'
    };
    return map[status] || 'status-aguardando';
}

// Aplica filtros
function aplicarFiltros() {
    const busca = document.getElementById('filtroBusca').value.toLowerCase().trim();
    const status = document.getElementById('filtroStatus').value;
    const tipo = document.getElementById('filtroTipo').value;
    const dataInicio = document.getElementById('filtroDataInicio').value;
    const dataFim = document.getElementById('filtroDataFim').value;

    osFiltradas = todasOS.filter(os => {
        // Filtro de busca textual
        if (busca) {
            const textoBusca = `${os.clientes?.nome || ''} ${os.marca_modelo} ${os.defeito_relatado}`.toLowerCase();
            if (!textoBusca.includes(busca)) return false;
        }

        // Filtro de status
        if (status && os.status !== status) return false;

        // Filtro de tipo de equipamento
        if (tipo && os.tipo_equipamento !== tipo) return false;

        // Filtro de período
        if (dataInicio) {
            const dataOS = new Date(os.data_entrada).toISOString().split('T')[0];
            if (dataOS < dataInicio) return false;
        }
        if (dataFim) {
            const dataOS = new Date(os.data_entrada).toISOString().split('T')[0];
            if (dataOS > dataFim) return false;
        }

        return true;
    });

    renderizarTabela(osFiltradas);
    atualizarInfoFiltros();
}

// Atualiza texto informativo dos filtros
function atualizarInfoFiltros() {
    const filtrosAtivos = [];
    const busca = document.getElementById('filtroBusca').value.trim();
    const status = document.getElementById('filtroStatus').value;
    const tipo = document.getElementById('filtroTipo').value;
    const dataInicio = document.getElementById('filtroDataInicio').value;
    const dataFim = document.getElementById('filtroDataFim').value;

    if (busca) filtrosAtivos.push(`Busca: "${busca}"`);
    if (status) filtrosAtivos.push(`Status: ${status}`);
    if (tipo) filtrosAtivos.push(`Tipo: ${tipo}`);
    if (dataInicio || dataFim) {
        const periodo = `${dataInicio || '...'} até ${dataFim || '...'}`;
        filtrosAtivos.push(`Período: ${periodo}`);
    }

    const info = document.getElementById('infoFiltros');
    if (filtrosAtivos.length === 0) {
        info.textContent = 'Mostrando todas as OS';
    } else {
        info.textContent = `Filtros ativos: ${filtrosAtivos.join(' | ')} — ${osFiltradas.length} resultado(s)`;
    }
}

// Limpa filtros
function limparFiltros() {
    document.getElementById('filtroBusca').value = '';
    document.getElementById('filtroStatus').value = '';
    document.getElementById('filtroTipo').value = '';
    document.getElementById('filtroDataInicio').value = '';
    document.getElementById('filtroDataFim').value = '';
    osFiltradas = [...todasOS];
    renderizarTabela(osFiltradas);
    atualizarInfoFiltros();
    mostrarNotificacao('Filtros limpos!', 'info');
}

// Ver detalhes da OS
function verOS(osId) {
    const os = todasOS.find(o => o.id === osId);
    if (!os) return;

    document.getElementById('viewOSId').textContent = `#${os.id.substring(0, 8).toUpperCase()}`;
    document.getElementById('viewDataEntrada').textContent = new Date(os.data_entrada).toLocaleString('pt-BR');
    document.getElementById('viewClienteNome').textContent = os.clientes?.nome || '-';
    document.getElementById('viewClienteTel').textContent = os.clientes?.telefone || '-';
    document.getElementById('viewClienteEmail').textContent = os.clientes?.email || '-';
    document.getElementById('viewTipo').textContent = os.tipo_equipamento;
    document.getElementById('viewModelo').textContent = os.marca_modelo;
    document.getElementById('viewDefeito').textContent = os.defeito_relatado;
    document.getElementById('viewDiagnostico').textContent = os.diagnostico || 'Sem diagnóstico registrado';
    document.getElementById('viewValor').textContent = os.valor ? formatarMoeda(parseFloat(os.valor)) : 'R$ 0,00';

    const statusEl = document.getElementById('viewStatus');
    statusEl.innerHTML = `<span class="badge-status ${getStatusClass(os.status)}">${os.status}</span>`;

    const modal = new bootstrap.Modal(document.getElementById('modalVerOS'));
    modal.show();
}

// Imprimir OS (abre diálogo de impressão do navegador)
function imprimirOS() {
    window.print();
}

// Preenche select de clientes no modal de edição
function preencherSelectClientes() {
    const select = document.getElementById('editSelectClienteOS');
    select.innerHTML = '<option value="">Selecione...</option>';
    todosClientes.forEach(c => {
        select.innerHTML += `<option value="${c.id}">${c.nome}</option>`;
    });
}

// Editar OS (abre modal)
function editarOS(os) {
    document.getElementById('editOSId').value = os.id;
    document.getElementById('editSelectClienteOS').value = os.cliente_id;
    document.getElementById('editTipoEquipamento').value = os.tipo_equipamento;
    document.getElementById('editStatusOS').value = os.status;
    document.getElementById('editModeloEquipamento').value = os.marca_modelo;
    document.getElementById('editValorOS').value = os.valor;
    document.getElementById('editDefeitoEquipamento').value = os.defeito_relatado;
    document.getElementById('editDiagnosticoOS').value = os.diagnostico || '';

    const modal = new bootstrap.Modal(document.getElementById('modalEditarOS'));
    modal.show();
}

// Salvar edição da OS
async function salvarEdicaoOS() {
    const id = document.getElementById('editOSId').value;
    const clienteId = document.getElementById('editSelectClienteOS').value;
    const tipo = document.getElementById('editTipoEquipamento').value;
    const modelo = document.getElementById('editModeloEquipamento').value.trim();
    const defeito = document.getElementById('editDefeitoEquipamento').value.trim();
    const diagnostico = document.getElementById('editDiagnosticoOS').value.trim();
    const status = document.getElementById('editStatusOS').value;
    const valor = document.getElementById('editValorOS').value || 0;

    if (!clienteId || !modelo || !defeito) {
        mostrarNotificacao('Preencha cliente, modelo e defeito.', 'error');
        return;
    }

    const { error } = await supabase
        .from('ordens_servico')
        .update({
            cliente_id: clienteId,
            tipo_equipamento: tipo,
            marca_modelo: modelo,
            defeito_relatado: defeito,
            diagnostico: diagnostico,
            status: status,
            valor: parseFloat(valor)
        })
        .eq('id', id);

    if (error) {
        mostrarNotificacao('Erro ao atualizar: ' + error.message, 'error');
        return;
    }

    bootstrap.Modal.getInstance(document.getElementById('modalEditarOS')).hide();
    mostrarNotificacao('OS atualizada com sucesso!', 'success');
    await carregarDados();
    aplicarFiltros(); // Mantém os filtros ativos
}

// Excluir OS
async function excluirOS(id) {
    if (!confirm('Tem certeza que deseja excluir esta OS? Esta ação não pode ser desfeita.')) return;

    const { error } = await supabase
        .from('ordens_servico')
        .delete()
        .eq('id', id);

    if (error) {
        mostrarNotificacao('Erro ao excluir: ' + error.message, 'error');
        return;
    }

    mostrarNotificacao('OS excluída!', 'success');
    await carregarDados();
    aplicarFiltros();
}

// Exportar OS para CSV
function exportarOS() {
    const lista = osFiltradas.length > 0 ? osFiltradas : todasOS;

    if (lista.length === 0) {
        mostrarNotificacao('Nenhuma OS para exportar.', 'error');
        return;
    }

    let csv = 'ID;Data;Cliente;Telefone;Tipo Equipamento;Marca/Modelo;Defeito;Diagnóstico;Status;Valor\n';

    lista.forEach(os => {
        const data = new Date(os.data_entrada).toLocaleDateString('pt-BR');
        const valor = os.valor ? parseFloat(os.valor).toFixed(2).replace('.', ',') : '0,00';
        csv += `"${os.id.substring(0, 8)}";"${data}";"${os.clientes?.nome || ''}";"${os.clientes?.telefone || ''}";"${os.tipo_equipamento}";"${os.marca_modelo}";"${os.defeito_relatado}";"${os.diagnostico || ''}";"${os.status}";"${valor}"\n`;
    });

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `os_juliomdi_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();

    mostrarNotificacao('Relatório exportado!', 'success');
}

// Notificação
function mostrarNotificacao(mensagem, tipo) {
    const notificacao = document.createElement('div');
    notificacao.className = `notificacao ${tipo}`;
    notificacao.textContent = mensagem;
    document.body.appendChild(notificacao);

    setTimeout(() => {
        notificacao.style.animation = 'slideIn 0.3s ease-out reverse';
        setTimeout(() => notificacao.remove(), 300);
    }, 3000);
}
// Exportar OS para Excel (CSV)
function exportarOSExcel() {
    const osId = document.getElementById('viewOSId').textContent.replace('#', '');
    const os = todasOS.find(o => o.id.includes(osId));
    if (!os) return;

    let csv = 'ORDEM DE SERVIÇO - JulioMDI\n\n';
    csv += 'DADOS DA OS\n';
    csv += `Número;${os.id.substring(0, 8).toUpperCase()}\n`;
    csv += `Data de Entrada;${new Date(os.data_entrada).toLocaleString('pt-BR')}\n`;
    csv += `Status;${os.status}\n\n`;

    csv += 'DADOS DO CLIENTE\n';
    csv += `Nome;${os.clientes?.nome || ''}\n`;
    csv += `Telefone;${os.clientes?.telefone || ''}\n`;
    csv += `Email;${os.clientes?.email || ''}\n\n`;

    csv += 'EQUIPAMENTO\n';
    csv += `Tipo;${os.tipo_equipamento}\n`;
    csv += `Marca/Modelo;${os.marca_modelo}\n\n`;

    csv += 'SERVIÇO\n';
    csv += `Defeito Relatado;${os.defeito_relatado}\n`;
    csv += `Diagnóstico;${os.diagnostico || ''}\n`;
    csv += `Valor;R$ ${(os.valor || 0).toFixed(2).replace('.', ',')}\n`;

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `OS_${os.id.substring(0, 8)}_${os.clientes?.nome || 'Cliente'}.csv`;
    link.click();

    mostrarNotificacao('OS exportada para Excel!', 'success');
}

// Exportar OS para PDF (usando impressão estilizada)
function exportarOSPDF() {
    const osId = document.getElementById('viewOSId').textContent.replace('#', '');
    const os = todasOS.find(o => o.id.includes(osId));
    if (!os) return;

    // Abre janela de impressão com layout específico
    const printWindow = window.open('', '_blank');
    const dataFormatada = new Date(os.data_entrada).toLocaleString('pt-BR');
    const valorFormatado = `R$ ${(os.valor || 0).toFixed(2).replace('.', ',')}`;

    printWindow.document.write(`
        <!DOCTYPE html>
        <html>
        <head>
            <title>OS ${os.id.substring(0, 8).toUpperCase()} - JulioMDI</title>
               <link rel="icon" type="image/svg+xml" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='%23e0e0e0'><path d='M22.7 19l-9.1-9.1c.9-2.3.4-5-1.5-6.9-2-2-5-2.4-7.4-1.3L9 6 6 9 1.6 4.7C.4 7.1.9 10.1 2.9 12.1c1.9 1.9 4.6 2.4 6.9 1.5l9.1 9.1c.4.4 1 .4 1.4 0l2.3-2.3c.5-.4.5-1.1.1-1.4z'/></svg>"> <style>
                @page { size: A4; margin: 2cm; }
                body {
                    font-family: Arial, sans-serif;
                    font-size: 12px;
                    line-height: 1.6;
                    color: #333;
                }
                .header {
                    text-align: center;
                    border-bottom: 3px solid #333;
                    padding-bottom: 15px;
                    margin-bottom: 30px;
                }
                .header h1 { margin: 0; font-size: 24px; }
                .header p { margin: 5px 0; color: #666; }
                .section {
                    margin-bottom: 25px;
                    border: 1px solid #ddd;
                    border-radius: 5px;
                    padding: 15px;
                }
                .section-title {
                    background-color: #333;
                    color: white;
                    padding: 8px 12px;
                    margin: -15px -15px 15px -15px;
                    border-radius: 5px 5px 0 0;
                    font-weight: bold;
                    text-transform: uppercase;
                }
                .field {
                    margin-bottom: 10px;
                    display: flex;
                }
                .field-label {
                    font-weight: bold;
                    width: 140px;
                    color: #555;
                }
                .field-value {
                    flex: 1;
                    border-bottom: 1px dotted #ccc;
                }
                .status-box {
                    display: inline-block;
                    padding: 8px 20px;
                    border: 2px solid #333;
                    border-radius: 5px;
                    font-weight: bold;
                    text-transform: uppercase;
                }
                .valor-total {
                    font-size: 24px;
                    font-weight: bold;
                    color: #333;
                    text-align: right;
                    margin-top: 20px;
                    padding: 15px;
                    border: 2px solid #333;
                    border-radius: 5px;
                }
                .footer {
                    margin-top: 50px;
                    text-align: center;
                    font-size: 10px;
                    color: #999;
                    border-top: 1px solid #ddd;
                    padding-top: 15px;
                }
                .assinatura {
                    margin-top: 40px;
                    display: flex;
                    justify-content: space-between;
                }
                .assinatura-line {
                    width: 45%;
                    border-top: 1px solid #333;
                    padding-top: 5px;
                    text-align: center;
                    font-size: 11px;
                }
            </style>
        </head>
        <body>
            <div class="header">
                <h1>SISTEMA DE MANUTENÇÃO | JulioMDI</h1>
                <p>Ordem de Serviço nº ${os.id.substring(0, 8).toUpperCase()}</p>
                <p>Emitida em: ${dataFormatada}</p>
            </div>

            <div class="section">
                <div class="section-title">Dados do Cliente</div>
                <div class="field">
                    <div class="field-label">Nome:</div>
                    <div class="field-value">${os.clientes?.nome || ''}</div>
                </div>
                <div class="field">
                    <div class="field-label">Telefone:</div>
                    <div class="field-value">${os.clientes?.telefone || ''}</div>
                </div>
                <div class="field">
                    <div class="field-label">E-mail:</div>
                    <div class="field-value">${os.clientes?.email || ''}</div>
                </div>
            </div>

            <div class="section">
                <div class="section-title">Equipamento</div>
                <div class="field">
                    <div class="field-label">Tipo:</div>
                    <div class="field-value">${os.tipo_equipamento}</div>
                </div>
                <div class="field">
                    <div class="field-label">Marca/Modelo:</div>
                    <div class="field-value">${os.marca_modelo}</div>
                </div>
            </div>

            <div class="section">
                <div class="section-title">Serviço Realizado</div>
                <div class="field">
                    <div class="field-label">Defeito Relatado:</div>
                </div>
                <div style="margin-bottom: 15px; padding: 10px; background-color: #f9f9f9; border-radius: 3px;">
                    ${os.defeito_relatado}
                </div>
                <div class="field">
                    <div class="field-label">Diagnóstico Técnico:</div>
                </div>
                <div style="padding: 10px; background-color: #f9f9f9; border-radius: 3px;">
                    ${os.diagnostico || 'Em análise...'}
                </div>
            </div>

            <div class="section">
                <div class="section-title">Status e Valores</div>
                <div class="field">
                    <div class="field-label">Status Atual:</div>
                    <div class="field-value">
                        <span class="status-box">${os.status}</span>
                    </div>
                </div>
                <div class="valor-total">
                    Valor Total: ${valorFormatado}
                </div>
            </div>

            <div class="assinatura">
                <div class="assinatura-line">
                    Técnico Responsável<br>
                    JulioMDI
                </div>
                <div class="assinatura-line">
                    Cliente<br>
                    ${os.clientes?.nome || ''}
                </div>
            </div>

            <div class="footer">
                <p>Sistema de Manutenção | JulioMDI</p>
                <p>Documento gerado em ${new Date().toLocaleString('pt-BR')}</p>
            </div>

            <script>
                window.onload = function() {
                    window.print();
                    window.onafterprint = function() {
                        window.close();
                    };
                };
            <\/script>
        </body>
        </html>
    `);

    printWindow.document.close();
}
// Inicia
init();