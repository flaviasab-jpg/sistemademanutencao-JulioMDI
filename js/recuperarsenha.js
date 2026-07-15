import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { OWNER_ID } from './config.js';
const supabaseUrl = 'https://apqptaoowfgzrhrdfmao.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFwcHB0YW9vd2ZnenJocmRmbWFvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODQxMTgxOTEsImV4cCI6MjA5OTY5NDE5MX0.XqQFwuSKcDu-2gCgxM3Xjvo-IkrquLh8w3NYk_W7MWU';

const supabase = createClient(supabaseUrl, supabaseKey);

// Exporta funções para o HTML
window.solicitarRecuperacao = solicitarRecuperacao;
window.definirNovaSenha = definirNovaSenha;
window.validarSenha = validarSenha;

// Ao carregar a página, verifica se há token de recuperação na URL
document.addEventListener('DOMContentLoaded', async () => {
    await detectarFase();
});

// Detecta em qual fase a página deve estar
async function detectarFase() {
    const hash = window.location.hash;
    const params = new URLSearchParams(hash.substring(1));

    const accessToken = params.get('access_token');
    const type = params.get('type');
    const error = params.get('error');
    const errorDescription = params.get('error_description');

    // Se veio com erro do Supabase
    if (error) {
        mostrarNotificacao(`Erro: ${errorDescription || error}`, 'error');
        return;
    }

    // Se tem token de recuperação na URL (usuário clicou no link do e-mail)
    if (accessToken && type === 'recovery') {
        // Troca o código pela sessão (necessário no Supabase moderno)
        const { data, error: sessionError } = await supabase.auth.exchangeCodeForSession(accessToken);

        // Se exchangeCodeForSession falhar (versões antigas), tenta getSessionFromUrl
        if (sessionError) {
            const { data: data2, error: err2 } = await supabase.auth.getSession();
            if (err2 || !data2.session) {
                mostrarNotificacao('Link de recuperação inválido ou expirado.', 'error');
                return;
            }
        }

        // Mostra a fase de nova senha
        mostrarFase('faseNovaSenha');
        atualizarIndicador(2);

        // Foca no campo de senha
        setTimeout(() => document.getElementById('novaSenha').focus(), 300);
    } else {
        // Fase inicial: solicitar e-mail
        mostrarFase('faseSolicitar');
        atualizarIndicador(1);
    }
}

// Mostra apenas a fase solicitada
function mostrarFase(faseId) {
    document.getElementById('faseSolicitar').classList.add('oculto');
    document.getElementById('faseNovaSenha').classList.add('oculto');
    document.getElementById('faseSucesso').classList.add('oculto');
    document.getElementById(faseId).classList.remove('oculto');
}

// Atualiza os pontinhos indicadores
function atualizarIndicador(etapa) {
    const ponto1 = document.getElementById('ponto1');
    const ponto2 = document.getElementById('ponto2');

    ponto1.classList.remove('ativo', 'concluido');
    ponto2.classList.remove('ativo', 'concluido');

    if (etapa === 1) {
        ponto1.classList.add('ativo');
    } else if (etapa === 2) {
        ponto1.classList.add('concluido');
        ponto2.classList.add('ativo');
    } else if (etapa === 3) {
        ponto1.classList.add('concluido');
        ponto2.classList.add('concluido');
    }
}

// FASE 1: Solicitar recuperação por e-mail
async function solicitarRecuperacao() {
    const email = document.getElementById('emailRecuperacao').value.trim();
    const btn = document.getElementById('btnSolicitar');

    if (!email) {
        mostrarNotificacao('Por favor, digite seu e-mail.', 'error');
        return;
    }

    // Desabilita botão durante o processo
    btn.disabled = true;
    btn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>ENVIANDO...';

    try {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
            redirectTo: window.location.origin + window.location.pathname
        });

        if (error) {
            mostrarNotificacao('Erro: ' + error.message, 'error');
            btn.disabled = false;
            btn.innerHTML = '<i class="bi bi-send me-2"></i>ENVIAR LINK DE RECUPERAÇÃO';
            return;
        }

        // Sucesso - mostra mensagem e volta para fase 1 com feedback
        mostrarNotificacao('E-mail de recuperação enviado! Verifique sua caixa de entrada.', 'success');

        // Limpa o campo
        document.getElementById('emailRecuperacao').value = '';

        btn.disabled = false;
        btn.innerHTML = '<i class="bi bi-send me-2"></i>ENVIAR LINK DE RECUPERAÇÃO';

    } catch (error) {
        mostrarNotificacao('Erro inesperado: ' + error.message, 'error');
        btn.disabled = false;
        btn.innerHTML = '<i class="bi bi-send me-2"></i>ENVIAR LINK DE RECUPERAÇÃO';
    }
}

// Validação em tempo real da senha
function validarSenha() {
    const novaSenha = document.getElementById('novaSenha').value;
    const confirmarSenha = document.getElementById('confirmarSenha').value;
    const btnSalvar = document.getElementById('btnSalvarSenha');

    const tamanhoOk = novaSenha.length >= 6;
    const igualOk = novaSenha === confirmarSenha && confirmarSenha.length > 0;

    // Atualiza visual dos requisitos
    const reqTamanho = document.getElementById('req-tamanho');
    const reqIgual = document.getElementById('req-igual');

    if (tamanhoOk) {
        reqTamanho.className = 'requisito-ok';
        reqTamanho.innerHTML = '<i class="bi bi-check-circle-fill"></i> Mínimo 6 caracteres';
    } else {
        reqTamanho.className = 'requisito-pendente';
        reqTamanho.innerHTML = '<i class="bi bi-circle"></i> Mínimo 6 caracteres';
    }

    if (igualOk) {
        reqIgual.className = 'requisito-ok';
        reqIgual.innerHTML = '<i class="bi bi-check-circle-fill"></i> Senhas devem ser iguais';
    } else {
        reqIgual.className = 'requisito-pendente';
        reqIgual.innerHTML = '<i class="bi bi-circle"></i> Senhas devem ser iguais';
    }

    // Habilita/desabilita botão
    btnSalvar.disabled = !(tamanhoOk && igualOk);
}

// FASE 2: Definir nova senha
async function definirNovaSenha() {
    const novaSenha = document.getElementById('novaSenha').value;
    const confirmarSenha = document.getElementById('confirmarSenha').value;
    const btn = document.getElementById('btnSalvarSenha');

    if (novaSenha.length < 6) {
        mostrarNotificacao('A senha deve ter pelo menos 6 caracteres.', 'error');
        return;
    }

    if (novaSenha !== confirmarSenha) {
        mostrarNotificacao('As senhas não coincidem.', 'error');
        return;
    }

    // Desabilita botão
    btn.disabled = true;
    btn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>SALVANDO...';

    try {
        const { error } = await supabase.auth.updateUser({
            password: novaSenha
        });

        if (error) {
            mostrarNotificacao('Erro ao salvar: ' + error.message, 'error');
            btn.disabled = false;
            btn.innerHTML = '<i class="bi bi-check-lg me-2"></i>SALVAR NOVA SENHA';
            return;
        }

        // Sucesso - mostra tela final
        mostrarFase('faseSucesso');
        atualizarIndicador(3);
        mostrarNotificacao('Senha alterada com sucesso!', 'success');

        // Limpa os campos por segurança
        document.getElementById('novaSenha').value = '';
        document.getElementById('confirmarSenha').value = '';

    } catch (error) {
        mostrarNotificacao('Erro inesperado: ' + error.message, 'error');
        btn.disabled = false;
        btn.innerHTML = '<i class="bi bi-check-lg me-2"></i>SALVAR NOVA SENHA';
    }
}

// Sistema de notificações
function mostrarNotificacao(mensagem, tipo) {
    // Remove notificação anterior se existir
    const existente = document.querySelector('.notificacao');
    if (existente) existente.remove();

    const notificacao = document.createElement('div');
    notificacao.className = `notificacao ${tipo}`;
    notificacao.textContent = mensagem;
    notificacao.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        padding: 15px 25px;
        border-radius: 4px;
        font-weight: 600;
        text-transform: uppercase;
        letter-spacing: 1px;
        z-index: 9999;
        animation: slideIn 0.3s ease-out;
        box-shadow: 0 4px 15px rgba(0, 0, 0, 0.5);
        border: 1px solid var(--silver-light);
        background-color: ${tipo === 'success' ? 'var(--silver-base)' : 'var(--silver-dark)'};
        color: ${tipo === 'success' ? '#66ff99' : '#ff6666'};
    `;

    document.body.appendChild(notificacao);

    setTimeout(() => {
        notificacao.style.opacity = '0';
        notificacao.style.transition = 'opacity 0.3s';
        setTimeout(() => notificacao.remove(), 300);
    }, 4000);
}