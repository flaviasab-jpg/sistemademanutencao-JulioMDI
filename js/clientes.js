import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const supabaseUrl = 'https://apqptaoowfgzrhrdfmao.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFwcHB0YW9vd2ZnenJocmRmbWFvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODQxMTgxOTEsImV4cCI6MjA5OTY5NDE5MX0.XqQFwuSKcDu-2gCgxM3Xjvo-IkrquLh8w3NYk_W7MWU';
import { OWNER_ID } from './config.js';

const supabase = createClient(supabaseUrl, supabaseKey);

// Verifica autenticação
async function verificarSessao() {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session || session.user.id !== OWNER_ID) {
        window.location.href = 'login.html';
        return false;
    }
    return true;
}

// Variáveis globais
let todosClientes = [];
let todasOS = [];

// Exporta funções para o HTML
window.salvarClienteRapido = salvarClienteRapido;
window.filtrarClientes = filtrarClientes;
window.editarCliente = editarCliente;
window.salvarEdicaoCliente = salvarEdicaoCliente;
window.verHistoricoOS = verHistoricoOS;
window.excluirCliente = excluirCliente;
window.exportarClientes = exportarClientes;

// Inicialização
async function init() {
    const autenticado = await verificarSessao();
    if (!autenticado) return;

    await carregarDados();
}

// Carrega clientes e OS
async function carregarDados() {
    // Carrega clientes
    const { data: clientes, error: erroCli } = await supabase
        .from('clientes')
        .select('*')
        .order('nome', { ascending: true });

    if (erroCli) {
        mostrarNotificacao('Erro ao carregar clientes: ' + erroCli.message, 'error');
        return;
    }
    todosClientes = clientes || [];

    // Carrega todas as OS
    const { data: os, error: erroOS } = await supabase
        .from('ordens_servico')
        .select('*');

    if (erroOS) {
        mostrarNotificacao('Erro ao carregar OS: ' + erroOS.message, 'error');
        return;
    }
    todasOS = os || [];

    renderizarTabela(todosClientes);
    atualizarEstatisticas();
}

// Renderiza a tabela de clientes
function renderizarTabela(clientes) {
    const tbody = document.getElementById('tabelaClientesCompleta');
    tbody.innerHTML = '';

    if (clientes.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="6" class="text-center text-gray py-4">
                    <i class="bi bi-inbox fs-1 d-block mb-2"></i>
                    Nenhum cliente encontrado
                </td>
            </tr>
        `;
        return;
    }

    clientes.forEach(cliente => {
        // Conta quantas OS esse cliente tem
        const osDoCliente = todasOS.filter(os => os.cliente_id === cliente.id);
        const totalOS = osDoCliente.length;
        const osAbertas = osDoCliente.filter(os => os.status !== 'Entregue').length;

        const dataCadastro = new Date(cliente.created_at).toLocaleDateString('pt-BR');

        tbody.innerHTML += `
            <tr class="cliente-row">
                <td class="fw-bold">${cliente.nome}</td>
                <td>${cliente.telefone}</td>
                <td class="text-gray">${cliente.email || '-'}</td>
                <td>
                    <span class="badge-os-count">${totalOS} OS</span>
                    ${osAbertas > 0 ? `<span class="badge-os-count" style="background-color: var(--rock-red, #e60000); margin-left: 5px;">${osAbertas} abertas</span>` : ''}
                </td>
                <td class="text-gray small">${dataCadastro}</td>
                <td>
                    <button class="btn btn-action" onclick="verHistoricoOS('${cliente.id}')" title="Ver Histórico de OS">
                        <i class="bi bi-clock-history"></i>
                    </button>
                    <button class="btn btn-action" onclick="editarCliente('${cliente.id}', '${cliente.nome}', '${cliente.telefone}', '${cliente.email || ''}')" title="Editar">
                        <i class="bi bi-pencil"></i>
                    </button>
                    <button class="btn btn-action" onclick="excluirCliente('${cliente.id}', '${cliente.nome}')" title="Excluir" style="color: #ff6666;">
                        <i class="bi bi-trash"></i>
                    </button>
                </td>
            </tr>
        `;
    });
}

// Atualiza os cards de estatísticas
function atualizarEstatisticas() {
    document.getElementById('totalClientes').textContent = todosClientes.length;
    document.getElementById('totalOSGeral').textContent = todasOS.length;

    // Clientes com OS em aberto
    const clientesComOSAberta = new Set();
    todasOS.forEach(os => {
        if (os.status !== 'Entregue') {
            clientesComOSAberta.add(os.cliente_id);
        }
    });
    document.getElementById('clientesAtivos').textContent = clientesComOSAberta.size;
}

// Cadastro rápido
async function salvarClienteRapido() {
    const nome = document.getElementById('nomeCliente').value.trim();
    const telefone = document.getElementById('telefoneCliente').value.trim();
    const email = document.getElementById('emailCliente').value.trim();

    if (!nome || !telefone) {
        mostrarNotificacao('Preencha nome e telefone.', 'error');
        return;
    }

    const { error } = await supabase
        .from('clientes')
        .insert([{ nome, telefone, email }]);

    if (error) {
        mostrarNotificacao('Erro ao salvar: ' + error.message, 'error');
        return;
    }

    document.getElementById('nomeCliente').value = '';
    document.getElementById('telefoneCliente').value = '';
    document.getElementById('emailCliente').value = '';

    mostrarNotificacao('Cliente cadastrado com sucesso!', 'success');
    await carregarDados();
}

// Busca/Filtro
function filtrarClientes() {
    const termo = document.getElementById('campoBusca').value.toLowerCase().trim();
    const resultadoLabel = document.getElementById('resultadoBusca');

    if (!termo) {
        renderizarTabela(todosClientes);
        resultadoLabel.textContent = 'Mostrando todos';
        return;
    }

    const filtrados = todosClientes.filter(c =>
        c.nome.toLowerCase().includes(termo) ||
        c.telefone.includes(termo) ||
        (c.email && c.email.toLowerCase().includes(termo))
    );

    renderizarTabela(filtrados);
    resultadoLabel.textContent = `${filtrados.length} resultado(s) encontrado(s)`;
}

// Editar cliente (abre modal)
function editarCliente(id, nome, telefone, email) {
    document.getElementById('editClienteId').value = id;
    document.getElementById('editNomeCliente').value = nome;
    document.getElementById('editTelefoneCliente').value = telefone;
    document.getElementById('editEmailCliente').value = email;

    const modal = new bootstrap.Modal(document.getElementById('modalEditarCliente'));
    modal.show();
}

// Salvar edição
async function salvarEdicaoCliente() {
    const id = document.getElementById('editClienteId').value;
    const nome = document.getElementById('editNomeCliente').value.trim();
    const telefone = document.getElementById('editTelefoneCliente').value.trim();
    const email = document.getElementById('editEmailCliente').value.trim();

    if (!nome || !telefone) {
        mostrarNotificacao('Preencha nome e telefone.', 'error');
        return;
    }

    const { error } = await supabase
        .from('clientes')
        .update({ nome, telefone, email })
        .eq('id', id);

    if (error) {
        mostrarNotificacao('Erro ao atualizar: ' + error.message, 'error');
        return;
    }

    bootstrap.Modal.getInstance(document.getElementById('modalEditarCliente')).hide();
    mostrarNotificacao('Cliente atualizado!', 'success');
    await carregarDados();
}

// Ver histórico de OS do cliente
async function verHistoricoOS(clienteId) {
    const cliente = todosClientes.find(c => c.id === clienteId);
    if (!cliente) return;

    document.getElementById('tituloHistorico').textContent = `Cliente: ${cliente.nome}`;

    const osDoCliente = todasOS
        .filter(os => os.cliente_id === clienteId)
        .sort((a, b) => new Date(b.data_entrada) - new Date(a.data_entrada));

    const tbody = document.getElementById('tabelaHistoricoOS');
    tbody.innerHTML = '';

    if (osDoCliente.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="5" class="text-center text-gray py-3">
                    Nenhuma OS registrada para este cliente
                </td>
            </tr>
        `;
    } else {
        osDoCliente.forEach(os => {
            const data = new Date(os.data_entrada).toLocaleDateString('pt-BR');
            const valor = os.valor ? `R$ ${parseFloat(os.valor).toFixed(2).replace('.', ',')}` : '-';

            let statusClass = 'status-aguardando';
            if (os.status === 'Em Reparo' || os.status === 'Aguardando Peça') statusClass = 'status-em-reparo';
            if (os.status === 'Concluído') statusClass = 'status-concluido';
            if (os.status === 'Entregue') statusClass = 'status-entregue';

            tbody.innerHTML += `
                <tr>
                    <td class="small">${data}</td>
                    <td class="small">${os.tipo_equipamento} - ${os.marca_modelo}</td>
                    <td class="small text-gray">${os.defeito_relatado}</td>
                    <td class="small">${valor}</td>
                    <td><span class="badge-status ${statusClass}">${os.status}</span></td>
                </tr>
            `;
        });
    }

    const modal = new bootstrap.Modal(document.getElementById('modalHistoricoOS'));
    modal.show();
}

// Excluir cliente
async function excluirCliente(id, nome) {
    // Verifica se tem OS vinculadas
    const osVinculadas = todasOS.filter(os => os.cliente_id === id).length;

    let mensagem = `Tem certeza que deseja excluir o cliente "${nome}"?`;
    if (osVinculadas > 0) {
        mensagem += `\n\n⚠️ ATENÇÃO: Este cliente possui ${osVinculadas} OS vinculada(s). A exclusão removerá também todas as OS associadas.`;
    }

    if (!confirm(mensagem)) return;

    const { error } = await supabase
        .from('clientes')
        .delete()
        .eq('id', id);

    if (error) {
        mostrarNotificacao('Erro ao excluir: ' + error.message, 'error');
        return;
    }

    mostrarNotificacao('Cliente excluído!', 'success');
    await carregarDados();
}

// Exportar clientes (CSV simples)
function exportarClientes() {
    if (todosClientes.length === 0) {
        mostrarNotificacao('Nenhum cliente para exportar.', 'error');
        return;
    }

    let csv = 'Nome;Telefone;Email;Data Cadastro;Total OS\n';

    todosClientes.forEach(c => {
        const osCount = todasOS.filter(os => os.cliente_id === c.id).length;
        const data = new Date(c.created_at).toLocaleDateString('pt-BR');
        csv += `"${c.nome}";"${c.telefone}";"${c.email || ''}";"${data}";${osCount}\n`;
    });

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `clientes_juliomdi_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();

    mostrarNotificacao('Lista exportada com sucesso!', 'success');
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

// Inicia
init();