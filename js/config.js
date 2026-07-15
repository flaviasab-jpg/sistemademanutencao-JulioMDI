// js/config.js
// Configurações do Sistema - JulioMDI
// Edite este arquivo ou use a página de Configurações
export const OWNER_ID = 'dc2b8a12-5dd2-47e2-9cf3-e1926a74bcda';

export const CONFIG = {
    // Dados da Empresa
    empresa: 'JulioMDI - Assistência Técnica',
    telefone: '(11) 99999-9999',
    email: 'juliomdi@gmail.com',
    endereco: '',

    // Dados de Pagamento
    chavePix: 'juliomdi@gmail.com',
    dadosBancarios: 'Banco do Brasil - Ag: 1234 - CC: 56789-0',
    obsPagamento: 'Pagamento em até 3 dias após conclusão.',

    // Configurações do Sistema
    diasAlertaOS: 7,
    valorDiagnostico: 50.00,

    // Mensagens WhatsApp
    msgSaudacao: 'Olá {cliente}! Aqui é o JulioMDI. Como posso ajudar?',
    msgOrcamento: 'Olá {cliente}!\n\nSegue o orçamento para {equipamento}:\n\nDefeito: {defeito}\nValor: R$ {valor}\n\nAguardo sua aprovação!',
    msgPagamento: 'Olá {cliente}!\n\nSeu serviço foi concluído!\n\nValor: R$ {valor}\n\nChave PIX: {chavePix}\n\n{dadosBancarios}\n\n{obsPagamento}'
};

// Função para carregar configurações salvas (localStorage)
export function carregarConfiguracoes() {
    const configSalva = localStorage.getItem('juliomdi_config');
    if (configSalva) {
        const configParse = JSON.parse(configSalva);
        return { ...CONFIG, ...configParse };
    }
    return CONFIG;
}

// Função para salvar configurações
export function salvarConfiguracoes(novaConfig) {
    localStorage.setItem('juliomdi_config', JSON.stringify(novaConfig));
}

// Função para resetar configurações
export function resetarConfiguracoes() {
    localStorage.removeItem('juliomdi_config');
    return CONFIG;
}