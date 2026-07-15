import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const supabaseUrl = 'https://apqptaoowfgzrhrdfmao.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFwcHB0YW9vd2ZnenJocmRmbWFvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODQxMTgxOTEsImV4cCI6MjA5OTY5NDE5MX0.XqQFwuSKcDu-2gCgxM3Xjvo-IkrquLh8w3NYk_W7MWU';

import { OWNER_ID } from './config.js';


const supabase = createClient(supabaseUrl, supabaseKey);

window.exportarBackupCompleto = exportarBackupCompleto;
window.exportarApenas = exportarApenas;

// Verifica autenticação (COM PROTEÇÃO)
async function verificarSessao() {
    const { data: { session } } = await supabase.auth.getSession();

    if (!session || session.user.id !== OWNER_ID) {
        window.location.href = 'login.html';
        return false;
    }
    return true;
}
async function exportarBackupCompleto() {
    const autenticado = await verificarSessao();
    if (!autenticado) return;

    mostrarNotificacao('Gerando backup completo...', 'info');

    try {
        // Busca todos os dados (Clientes, OS e Transações)
        const [clientesRes, osRes, transacoesRes] = await Promise.all([
            supabase.from('clientes').select('*'),
            supabase.from('ordens_servico').select('*'),
            supabase.from('transacoes').select('*') // Removido o .maybeSingle() para pegar TODAS as transações
        ]);

        const backup = {
            metadata: {
                sistema: 'Sistema de Manutenção | JulioMDI',
                data_exportacao: new Date().toISOString(),
                versao: '1.0.0'
            },
            clientes: clientesRes.data || [],
            ordens_servico: osRes.data || [],
            // Se der erro na tabela transacoes (por não existir ainda), salva como array vazio
            transacoes: transacoesRes.data || []
        };

        const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = `backup_completo_juliomdi_${new Date().toISOString().split('T')[0]}.json`;
        link.click();

        const qtdTransacoes = transacoesRes.data ? transacoesRes.data.length : 0;
        mostrarNotificacao(`Backup gerado! ${clientesRes.data?.length || 0} clientes, ${osRes.data?.length || 0} OS, ${qtdTransacoes} transações.`, 'success');
    } catch (error) {
        console.error('Erro no backup:', error);
        // Se a tabela transacoes não existir, faz o backup mesmo assim sem ela
        if (error.message.includes('relation "transacoes" does not exist')) {
            try {
                const [clientesRes, osRes] = await Promise.all([
                    supabase.from('clientes').select('*'),
                    supabase.from('ordens_servico').select('*')
                ]);

                const backup = {
                    metadata: { sistema: 'Sistema de Manutenção | JulioMDI', data_exportacao: new Date().toISOString(), versao: '1.0.0' },
                    clientes: clientesRes.data || [],
                    ordens_servico: osRes.data || [],
                    transacoes: []
                };

                const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
                const link = document.createElement('a');
                link.href = URL.createObjectURL(blob);
                link.download = `backup_completo_juliomdi_${new Date().toISOString().split('T')[0]}.json`;
                link.click();

                mostrarNotificacao('Backup gerado (sem financeiro, pois a tabela ainda não foi criada).', 'success');
            } catch (e) {
                mostrarNotificacao('Erro ao gerar backup: ' + e.message, 'error');
            }
        } else {
            mostrarNotificacao('Erro ao gerar backup: ' + error.message, 'error');
        }
    }
}

async function exportarApenas(tipo) {
    const autenticado = await verificarSessao();
    if (!autenticado) return;

    mostrarNotificacao(`Exportando ${tipo}...`, 'info');

    try {
        let dados = [];
        let tabela = '';

        if (tipo === 'clientes') {
            const res = await supabase.from('clientes').select('*');
            dados = res.data || [];
            tabela = 'clientes';
        } else if (tipo === 'os') {
            const res = await supabase.from('ordens_servico').select('*');
            dados = res.data || [];
            tabela = 'ordens_servico';
        } else if (tipo === 'financeiro') {
            const res = await supabase.from('transacoes').select('*');
            dados = res.data || [];
            tabela = 'transacoes';
        }

        const blob = new Blob([JSON.stringify(dados, null, 2)], { type: 'application/json' });
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = `${tabela}_juliomdi_${new Date().toISOString().split('T')[0]}.json`;
        link.click();

        mostrarNotificacao(`${dados.length} registros exportados!`, 'success');
    } catch (error) {
        console.error('Erro na exportação:', error);
        mostrarNotificacao('Erro ao exportar: ' + error.message, 'error');
    }
}

function mostrarNotificacao(mensagem, tipo) {
    const notificacao = document.createElement('div');
    notificacao.className = `notificacao ${tipo}`;
    notificacao.textContent = mensagem;
    notificacao.style.cssText = `
        position: fixed; top: 20px; right: 20px; padding: 15px 25px;
        border-radius: 4px; font-weight: 600; z-index: 9999;
        background-color: ${tipo === 'success' ? '#1a3a1a' : tipo === 'info' ? '#2d2d2d' : '#3a1a1a'};
        color: ${tipo === 'success' ? '#66ff99' : tipo === 'info' ? '#e0e0e0' : '#ff6666'};
        border: 1px solid ${tipo === 'success' ? '#66ff99' : tipo === 'info' ? '#6e6e6e' : '#ff6666'};
    `;
    document.body.appendChild(notificacao);
    setTimeout(() => {
        notificacao.style.opacity = '0';
        notificacao.style.transition = 'opacity 0.3s';
        setTimeout(() => notificacao.remove(), 300);
    }, 3000);
}

// Inicializa a verificação ao carregar a página
(async () => {
    await verificarSessao();
})();