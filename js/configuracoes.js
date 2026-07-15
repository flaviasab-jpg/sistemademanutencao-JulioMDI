import { carregarConfiguracoes, salvarConfiguracoes, resetarConfiguracoes } from './config.js';
import { OWNER_ID } from './config.js';
window.salvarConfig = salvarConfig;
window.resetarConfig = resetarConfig;

// Carrega configurações ao iniciar
document.addEventListener('DOMContentLoaded', () => {
    const config = carregarConfiguracoes();

    // Preenche os campos
    document.getElementById('configEmpresa').value = config.empresa;
    document.getElementById('configTelefone').value = config.telefone;
    document.getElementById('configEmail').value = config.email;
    document.getElementById('configEndereco').value = config.endereco;
    document.getElementById('configChavePix').value = config.chavePix;
    document.getElementById('configDadosBancarios').value = config.dadosBancarios;
    document.getElementById('configObsPagamento').value = config.obsPagamento;
    document.getElementById('configDiasAlerta').value = config.diasAlertaOS;
    document.getElementById('configValorDiagnostico').value = config.valorDiagnostico;
});

function salvarConfig() {
    const config = {
        empresa: document.getElementById('configEmpresa').value,
        telefone: document.getElementById('configTelefone').value,
        email: document.getElementById('configEmail').value,
        endereco: document.getElementById('configEndereco').value,
        chavePix: document.getElementById('configChavePix').value,
        dadosBancarios: document.getElementById('configDadosBancarios').value,
        obsPagamento: document.getElementById('configObsPagamento').value,
        diasAlertaOS: parseInt(document.getElementById('configDiasAlerta').value),
        valorDiagnostico: parseFloat(document.getElementById('configValorDiagnostico').value)
    };

    salvarConfiguracoes(config);

    // Feedback visual
    const btn = document.querySelector('.btn-salvar');
    const textoOriginal = btn.innerHTML;
    btn.innerHTML = '<i class="bi bi-check-lg me-2"></i>SALVO!';
    btn.style.background = 'linear-gradient(145deg, #1a3a1a, #0a2a0a)';
    btn.style.borderColor = '#66ff99';

    setTimeout(() => {
        btn.innerHTML = textoOriginal;
        btn.style.background = '';
        btn.style.borderColor = '';
    }, 2000);
}

function resetarConfig() {
    if (confirm('Tem certeza que deseja restaurar as configurações padrão?')) {
        resetarConfiguracoes();
        location.reload();
    }
}