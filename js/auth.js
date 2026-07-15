import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const supabaseUrl = 'https://apqptaoowfgzrhrdfmao.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFwcXB0YW9vd2ZnenJocmRmbWFvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODQxMTgxOTEsImV4cCI6MjA5OTY5NDE5MX0.XqQFwuSKcDu-2gCgxM3Xjvo-IkrquLh8w3NYk_W7MWU';

// ⚠️ IMPORTANTE: Este ID DEVE ser idêntico ao "UID" que aparece no Supabase (Authentication > Users)
import { OWNER_ID } from './config.js';

const supabase = createClient(supabaseUrl, supabaseKey);

// Exporta funções para o HTML
window.fazerLogin = fazerLogin;
window.fazerLogout = fazerLogout;
window.toggleSenha = toggleSenha;

// Verifica autenticação ao carregar qualquer página
async function verificarAutenticacao() {
    const { data: { session } } = await supabase.auth.getSession();

    // Se está na página de login e já tem sessão válida, redireciona
    if (session && session.user.id === OWNER_ID && window.location.pathname.includes('login.html')) {
        window.location.href = 'index.html';
        return;
    }

    // Se não está na página de login e não tem sessão, redireciona para login
    if (!session && !window.location.pathname.includes('login.html') && !window.location.pathname.includes('recuperarsenha.html')) {
        window.location.href = 'login.html';
        return;
    }

    // Se tem sessão mas não é o proprietário, faz logout
    if (session && session.user.id !== OWNER_ID) {
        await supabase.auth.signOut();
        window.location.href = 'login.html';
        return;
    }
}

// Função de login
async function fazerLogin() {
    const email = document.getElementById('loginEmail').value.trim();
    const senha = document.getElementById('loginSenha').value;
    const btnLogin = document.getElementById('btnLogin');
    const btnTexto = document.getElementById('btnTexto');
    const alertaErro = document.getElementById('alertaErro');
    const mensagemErro = document.getElementById('mensagemErro');

    // Esconde alerta de erro anterior
    alertaErro.classList.remove('show');

    // Validação básica
    if (!email || !senha) {
        mensagemErro.textContent = 'Por favor, preencha e-mail e senha.';
        alertaErro.classList.add('show');
        return;
    }

    // Validação de formato de e-mail
    const regexEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!regexEmail.test(email)) {
        mensagemErro.textContent = 'Por favor, digite um e-mail válido.';
        alertaErro.classList.add('show');
        return;
    }

    // Desabilita botão e mostra loading
    btnLogin.disabled = true;
    btnTexto.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>AUTENTICANDO...';

    try {
        const { data, error } = await supabase.auth.signInWithPassword({
            email: email,
            password: senha
        });

        if (error) {
            console.error('Erro Supabase:', error); // Mostra o erro real no console (F12)
            mensagemErro.textContent = 'E-mail ou senha incorretos.';
            alertaErro.classList.add('show');

            btnLogin.disabled = false;
            btnTexto.innerHTML = '<i class="bi bi-box-arrow-in-right me-2"></i>ENTRAR NO SISTEMA';
            return;
        }

        // Verifica se é o proprietário
        if (data.user.id !== OWNER_ID) {
            await supabase.auth.signOut();
            mensagemErro.textContent = 'Acesso não autorizado. Somente o proprietário pode acessar.';
            alertaErro.classList.add('show');

            btnLogin.disabled = false;
            btnTexto.innerHTML = '<i class="bi bi-box-arrow-in-right me-2"></i>ENTRAR NO SISTEMA';
            return;
        }

        // Login bem-sucedido
        btnTexto.innerHTML = '<i class="bi bi-check-lg me-2"></i>SUCESSO!';
        btnLogin.style.background = 'linear-gradient(145deg, #1a3a1a, #0a2a0a)';
        btnLogin.style.borderColor = '#66ff99';

        setTimeout(() => {
            window.location.href = 'index.html';
        }, 800);

    } catch (error) {
        console.error('Erro no login:', error);
        mensagemErro.textContent = 'Erro de conexão. Tente novamente.';
        alertaErro.classList.add('show');

        btnLogin.disabled = false;
        btnTexto.innerHTML = '<i class="bi bi-box-arrow-in-right me-2"></i>ENTRAR NO SISTEMA';
    }
}

// Função de logout
async function fazerLogout() {
    await supabase.auth.signOut();
    window.location.href = 'login.html';
}

// Mostrar/Ocultar senha
function toggleSenha() {
    const inputSenha = document.getElementById('loginSenha');
    const iconeSenha = document.getElementById('iconeSenha');

    if (inputSenha.type === 'password') {
        inputSenha.type = 'text';
        iconeSenha.classList.remove('bi-eye');
        iconeSenha.classList.add('bi-eye-slash');
    } else {
        inputSenha.type = 'password';
        iconeSenha.classList.remove('bi-eye-slash');
        iconeSenha.classList.add('bi-eye');
    }
}

// Verifica autenticação ao carregar a página
verificarAutenticacao();

// Monitora mudanças de hash (para recuperação de senha)
window.addEventListener('hashchange', () => {
    if (window.location.pathname.includes('recuperarsenha.html')) {
        return;
    }
    verificarAutenticacao();
});