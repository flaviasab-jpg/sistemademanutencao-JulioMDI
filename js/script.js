import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { carregarConfiguracoes } from './config.js';

const supabaseUrl = 'https://apqptaoowfgzrhrdfmao.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFwcHB0YW9vd2ZnenJocmRmbWFvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODQxMTgxOTEsImV4cCI6MjA5OTY5NDE5MX0.XqQFwuSKcDu-2gCgxM3Xjvo-IkrquLh8w3NYk_W7MWU';
import { OWNER_ID } from './config.js';

const supabase = createClient(supabaseUrl, supabaseKey);

// Exporta funções para o HTML
window.salvarCliente = salvarCliente;
window.salvarOS = salvarOS;
window.editarCliente = editarCliente;
window.salvarEdicaoCliente = salvarEdicaoCliente;
window.editarOS = editarOS;
window.salvarEdicaoOS = salvarEdicaoOS;
window.excluirOS = excluirOS;
window.enviarOrcamentoWhatsApp = enviarOrcamentoWhatsApp;
window.abrirModalPagamento = abrirModalPagamento;
window.enviarPagamentoWhatsApp = enviarPagamentoWhatsApp;
window.verOSPendentes = verOSPendentes;

let todasOS = []; // Variável global para verificar OS pendentes


// Verifica autenticação
async function verificarSessao() {
    const { data: { session } } = await supabase.auth.getSession();

    if (!session || session.user.id !== OWNER_ID) {
        window.location.href = 'login.html';
        return false;
    }

    // Preenche o email no dropdown
    const elEmailDrop = document.getElementById('userEmailDropdown');
    if (elEmailDrop) {
        elEmailDrop.textContent = session.user.email;
    }

    // Mostra o avatar na navbar (usando flex para alinhar corretamente)
    const elNavbar = document.getElementById('userNavbar');
    if (elNavbar) {
        elNavbar.style.display = 'flex';
        elNavbar.style.alignItems = 'center';
    }

    // Esconde o botão de login
    const elBtnLogin = document.getElementById('btnLoginNav');
    if (elBtnLogin) {
        elBtnLogin.style.display = 'none';
    }

    return true;
}

// --- FUNÇÃO 1: CARREGAR DADOS AO ABRIR A PÁGINA ---
async function carregarDadosIniciais() {
    await carregarTabelaClientes();
    await carregarTabelaOS();
    verificarOSPendentesAntigas();
}

// --- FUNÇÃO 2: SALVAR CLIENTE ---
async function salvarCliente() {
    const nome = document.getElementById('nomeCliente').value.trim();
    const telefone = document.getElementById('telefoneCliente').value.trim();
    const email = document.getElementById('emailCliente').value.trim();

    if (!nome || !telefone) {
        mostrarNotificacao("Por favor, preencha pelo menos o Nome e o Telefone.", "error");
        return;
    }

    const { error } = await supabase.from('clientes').insert([{ nome, telefone, email }]);
    if (error) {
        mostrarNotificacao("Erro ao salvar: " + error.message, "error");
    } else {
        document.getElementById('nomeCliente').value = '';
        document.getElementById('telefoneCliente').value = '';
        document.getElementById('emailCliente').value = '';
        await carregarDadosIniciais();
        mostrarNotificacao('Cliente cadastrado com sucesso!', 'success');
    }
}

// --- FUNÇÃO 3: CARREGAR CLIENTES ---
async function carregarTabelaClientes() {
    const { data, error } = await supabase.from('clientes').select('*').order('nome', { ascending: true });
    if (error) return;

    const tbody = document.querySelector('#tabelaClientes tbody');
    const select = document.getElementById('selectClienteOS');
    const editSelect = document.getElementById('editSelectClienteOS');

    tbody.innerHTML = '';
    select.innerHTML = '<option value="">Selecione...</option>';
    if (editSelect) editSelect.innerHTML = '<option value="">Selecione...</option>';

    data.forEach(cliente => {
        tbody.innerHTML += `
            <tr class="fade-in">
                <td>${cliente.nome}</td>
                <td>${cliente.telefone}</td>
                <td>
                    <button class="btn btn-action btn-edit" onclick="editarCliente('${cliente.id}', '${cliente.nome}', '${cliente.telefone}', '${cliente.email || ''}')" title="Editar">
                        <i class="bi bi-pencil"></i>
                    </button>
                </td>
            </tr>`;
        select.innerHTML += `<option value="${cliente.id}">${cliente.nome}</option>`;
        if (editSelect) editSelect.innerHTML += `<option value="${cliente.id}">${cliente.nome}</option>`;
    });
}

// --- FUNÇÃO 4: EDITAR CLIENTE ---
function editarCliente(id, nome, telefone, email) {
    document.getElementById('editClienteId').value = id;
    document.getElementById('editNomeCliente').value = nome;
    document.getElementById('editTelefoneCliente').value = telefone;
    document.getElementById('editEmailCliente').value = email;
    const modal = new bootstrap.Modal(document.getElementById('modalEditarCliente'));
    modal.show();
}

async function salvarEdicaoCliente() {
    const id = document.getElementById('editClienteId').value;
    const nome = document.getElementById('editNomeCliente').value.trim();
    const telefone = document.getElementById('editTelefoneCliente').value.trim();
    const email = document.getElementById('editEmailCliente').value.trim();

    const { error } = await supabase.from('clientes').update({ nome, telefone, email }).eq('id', id);
    if (error) {
        mostrarNotificacao("Erro ao atualizar: " + error.message, "error");
    } else {
        bootstrap.Modal.getInstance(document.getElementById('modalEditarCliente')).hide();
        await carregarDadosIniciais();
        mostrarNotificacao('Cliente atualizado com sucesso!', 'success');
    }
}

// --- FUNÇÃO 5: SALVAR OS ---
async function salvarOS() {
    const clienteId = document.getElementById('selectClienteOS').value;
    const tipo = document.getElementById('tipoEquipamento').value;
    const modelo = document.getElementById('modeloEquipamento').value.trim();
    const defeito = document.getElementById('defeitoEquipamento').value.trim();
    const diagnostico = document.getElementById('diagnosticoOS').value.trim();
    const status = document.getElementById('statusOS').value;
    const valor = document.getElementById('valorOS').value || 0;

    if (!clienteId || !modelo || !defeito) {
        mostrarNotificacao("Por favor, selecione o cliente e preencha o modelo e o defeito.", "error");
        return;
    }

    const { error } = await supabase.from('ordens_servico').insert([{
        cliente_id: clienteId, tipo_equipamento: tipo, marca_modelo: modelo,
        defeito_relatado: defeito, diagnostico: diagnostico, status: status, valor: parseFloat(valor)
    }]);

    if (error) {
        mostrarNotificacao("Erro ao salvar OS: " + error.message, "error");
    } else {
        document.getElementById('modeloEquipamento').value = '';
        document.getElementById('defeitoEquipamento').value = '';
        document.getElementById('diagnosticoOS').value = '';
        document.getElementById('valorOS').value = '';
        await carregarTabelaOS();
        mostrarNotificacao('Ordem de Serviço aberta com sucesso!', 'success');
    }
}

// --- FUNÇÃO 6: CARREGAR OS ---
async function carregarTabelaOS() {
    const { data, error } = await supabase.from('ordens_servico').select(`
        id, data_entrada, tipo_equipamento, marca_modelo, status, valor, defeito_relatado, diagnostico, clientes (nome, telefone)
    `).order('data_entrada', { ascending: false }).limit(20);

    if (error) return;
    todasOS = data || [];

    const tbody = document.querySelector('#tabelaOS tbody');
    const totalOS = document.getElementById('totalOS');
    tbody.innerHTML = '';

    const osAbertas = todasOS.filter(os => os.status !== 'Entregue').length;
    totalOS.textContent = `${osAbertas} OS Abertas`;

    todasOS.forEach(os => {
        const dataFormatada = new Date(os.data_entrada).toLocaleDateString('pt-BR');
        const nomeCliente = os.clientes ? os.clientes.nome : 'Cliente não encontrado';
        const telefoneCliente = os.clientes ? os.clientes.telefone : '';
        const valorFormatado = os.valor ? `R$ ${parseFloat(os.valor).toFixed(2).replace('.', ',')}` : '-';
        const classeStatus = getStatusClass(os.status);

        tbody.innerHTML += `
            <tr class="fade-in">
                <td>${dataFormatada}</td>
                <td>${nomeCliente}</td>
                <td>${os.tipo_equipamento}<br><small class="text-gray">${os.marca_modelo}</small></td>
                <td class="valor-os">${valorFormatado}</td>
                <td><span class="badge-status ${classeStatus}">${os.status}</span></td>
                <td>
                    <button class="btn btn-whatsapp btn-sm-custom" onclick="enviarOrcamentoWhatsApp('${os.id}', '${nomeCliente}', '${telefoneCliente}', '${os.tipo_equipamento}', '${os.marca_modelo}', '${os.defeito_relatado}', '${os.diagnostico || ''}', '${os.valor || 0}')" title="Enviar Orçamento">
                        <i class="bi bi-whatsapp"></i>
                    </button>
                    <button class="btn btn-payment btn-sm-custom" onclick="abrirModalPagamento('${os.id}', '${nomeCliente}', '${telefoneCliente}', '${os.valor || 0}')" title="Enviar Pagamento">
                        <i class="bi bi-credit-card"></i>
                    </button>
                    <button class="btn btn-action btn-edit" onclick='editarOS(${JSON.stringify(os).replace(/'/g, "&#39;")})' title="Editar OS">
                        <i class="bi bi-pencil"></i>
                    </button>
                    <button class="btn btn-action btn-delete" onclick="excluirOS('${os.id}')" title="Excluir">
                        <i class="bi bi-trash"></i>
                    </button>
                </td>
            </tr>`;
    });
}

function getStatusClass(status) {
    const map = { 'Aguardando': 'status-aguardando', 'Em Reparo': 'status-em-reparo', 'Aguardando Peça': 'status-aguardando-peca', 'Concluído': 'status-concluido', 'Entregue': 'status-entregue' };
    return map[status] || 'status-aguardando';
}

// --- FUNÇÃO 7: EDITAR OS ---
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

async function salvarEdicaoOS() {
    const id = document.getElementById('editOSId').value;
    const clienteId = document.getElementById('editSelectClienteOS').value;
    const tipo = document.getElementById('editTipoEquipamento').value;
    const modelo = document.getElementById('editModeloEquipamento').value.trim();
    const defeito = document.getElementById('editDefeitoEquipamento').value.trim();
    const diagnostico = document.getElementById('editDiagnosticoOS').value.trim();
    const status = document.getElementById('editStatusOS').value;
    const valor = document.getElementById('editValorOS').value || 0;

    const { error } = await supabase.from('ordens_servico').update({
        cliente_id: clienteId, tipo_equipamento: tipo, marca_modelo: modelo,
        defeito_relatado: defeito, diagnostico: diagnostico, status: status, valor: parseFloat(valor)
    }).eq('id', id);

    if (error) {
        mostrarNotificacao("Erro ao atualizar: " + error.message, "error");
    } else {
        bootstrap.Modal.getInstance(document.getElementById('modalEditarOS')).hide();
        await carregarTabelaOS();
        mostrarNotificacao('OS atualizada com sucesso!', 'success');
    }
}

async function excluirOS(id) {
    if (confirm("Tem certeza que deseja excluir esta OS?")) {
        const { error } = await supabase.from('ordens_servico').delete().eq('id', id);
        if (error) mostrarNotificacao("Erro ao excluir: " + error.message, "error");
        else {
            await carregarTabelaOS();
            mostrarNotificacao('OS excluída!', 'success');
        }
    }
}

// --- FUNÇÃO 8: WHATSAPP (Usando config.js) ---
function enviarOrcamentoWhatsApp(id, nomeCliente, telefone, tipoEquipamento, marcaModelo, defeito, diagnostico, valor) {
    const config = carregarConfiguracoes();
    const telefoneLimpo = telefone.replace(/\D/g, '');
    const valorFormatado = valor ? `R$ ${parseFloat(valor).toFixed(2).replace('.', ',')}` : 'A definir';

    let mensagem = `*ORÇAMENTO - ${config.empresa}*\n\n`;
    mensagem += `Olá ${nomeCliente}!\n\nSegue o orçamento para o serviço:\n\n`;
    mensagem += `*Equipamento:* ${tipoEquipamento} - ${marcaModelo}\n`;
    mensagem += `*Defeito Relatado:* ${defeito}\n`;
    if (diagnostico) mensagem += `*Diagnóstico Técnico:* ${diagnostico}\n`;
    mensagem += `\n*Valor do Serviço:* ${valorFormatado}\n\nAguardo sua aprovação!`;

    window.open(`https://wa.me/55${telefoneLimpo}?text=${encodeURIComponent(mensagem)}`, '_blank');
    mostrarNotificacao('Orçamento enviado via WhatsApp!', 'success');
}

let osAtualPagamento = null;
function abrirModalPagamento(id, nomeCliente, telefone, valor) {
    osAtualPagamento = { id, nomeCliente, telefone, valor };
    const modal = new bootstrap.Modal(document.getElementById('modalPagamento'));
    modal.show();
}

function enviarPagamentoWhatsApp() {
    if (!osAtualPagamento) return;
    const config = carregarConfiguracoes();
    const { nomeCliente, telefone, valor } = osAtualPagamento;
    const telefoneLimpo = telefone.replace(/\D/g, '');
    const valorFormatado = valor ? `R$ ${parseFloat(valor).toFixed(2).replace('.', ',')}` : 'A definir';

    let mensagem = `*INFORMAÇÕES DE PAGAMENTO - ${config.empresa}*\n\n`;
    mensagem += `Olá ${nomeCliente}!\n\nSeu serviço foi concluído!\n\n*Valor Total:* ${valorFormatado}\n\n`;
    mensagem += `*Chave PIX:* ${config.chavePix}\n\n*Transferência:* ${config.dadosBancarios}\n\n`;
    if (config.obsPagamento) mensagem += `*Obs:* ${config.obsPagamento}\n\n`;
    mensagem += `Envie o comprovante para confirmarmos a retirada. Obrigado!`;

    window.open(`https://wa.me/55${telefoneLimpo}?text=${encodeURIComponent(mensagem)}`, '_blank');
    bootstrap.Modal.getInstance(document.getElementById('modalPagamento')).hide();
    mostrarNotificacao('Informações de pagamento enviadas!', 'success');
}

// --- FUNÇÃO 9: ALERTA DE OS PENDENTES ---
function verificarOSPendentesAntigas() {
    const hoje = new Date();
    const config = carregarConfiguracoes();
    const diasLimite = config.diasAlertaOS || 7;

    const osMuitoAntigas = todasOS.filter(os => {
        if (os.status === 'Concluído' || os.status === 'Entregue') return false;
        const diasDecorridos = Math.floor((hoje - new Date(os.data_entrada)) / (1000 * 60 * 60 * 24));
        return diasDecorridos > diasLimite;
    });

    const alerta = document.getElementById('alertaOSPendentes');
    if (alerta) {
        if (osMuitoAntigas.length > 0) {
            document.getElementById('qtdOSPendentes').textContent = osMuitoAntigas.length;
            alerta.style.display = 'block';
            window.osPendentesAntigas = osMuitoAntigas;
        } else {
            alerta.style.display = 'none';
        }
    }
}

function verOSPendentes() {
    if (window.osPendentesAntigas && window.osPendentesAntigas.length > 0) {
        let msg = 'OS PENDENTES HÁ MAIS DE 7 DIAS:\n\n';
        window.osPendentesAntigas.forEach((os, i) => {
            const dias = Math.floor((new Date() - new Date(os.data_entrada)) / (1000 * 60 * 60 * 24));
            msg += `${i + 1}. ${os.clientes?.nome || 'Cliente'} - ${os.marca_modelo}\n   Status: ${os.status} | Dias: ${dias}\n\n`;
        });
        alert(msg);
    }
}

// --- UTILITÁRIOS ---
function mostrarNotificacao(mensagem, tipo) {
    const notificacao = document.createElement('div');
    notificacao.className = `notificacao ${tipo}`;
    notificacao.textContent = mensagem;
    document.body.appendChild(notificacao);
    setTimeout(() => {
        notificacao.style.opacity = '0';
        notificacao.style.transition = 'opacity 0.3s';
        setTimeout(() => notificacao.remove(), 300);
    }, 3000);
}

// INICIALIZAÇÃO
(async () => {
    const autenticado = await verificarSessao();
    if (autenticado) {
        carregarDadosIniciais();
    }
})();