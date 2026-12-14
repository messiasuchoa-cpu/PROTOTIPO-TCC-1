/* ==========================================================================
   TRIAGEMÁGIL — LÓGICA DA APLICAÇÃO E PROTOCOLO DE MANCHESTER (script.js)
   ========================================================================== */

document.addEventListener('DOMContentLoaded', () => {
  const PRIORIDADE_PESO = {
    vermelho: 5,
    laranja: 4,
    amarelo: 3,
    verde: 2,
    azul: 1
  };

  const SYMPTOM_LABELS = {
    dor_peito: 'Dor forte ou aperto no peito',
    falta_ar: 'Falta de ar intensa',
    desmaio_confusao: 'Desmaio / confusão mental',
    febre_alta: 'Febre alta (> 38,5 °C)',
    vomito_persistente: 'Vômitos persistentes / tontura',
    dor_abdominal: 'Dor abdominal moderada/forte',
    dor_garganta_coriza: 'Dor de garganta, tosse ou coriza',
    dor_cabeca_leve: 'Dor de cabeça leve / mal-estar',
    receita_orientacao: 'Renovação de receita / orientação'
  };

  const initialQueue = [
    {
      id: 'TA-1041',
      nome: 'Carlos Eduardo Santos',
      idade: 47,
      unidade: 'UPA 24h - Pronto Atendimento',
      risco: 'amarelo',
      riscoTitulo: 'AMARELO (URGENTE)',
      sintomas: ['Febre alta (> 38,5 °C)', 'Dor abdominal moderada/forte'],
      sinaisVitais: 'Temp: 38.9°C | SpO₂: 96% | PA: 130/85',
      dor: 7,
      descricao: 'Febre desde ontem à noite e dor no lado direito do abdômen.',
      hora: '10:18',
      receita: ''
    },
    {
      id: 'TA-1042',
      nome: 'Juliana Almeida Costa',
      idade: 26,
      unidade: 'UBS Central - Atendimento Municipal (SUS)',
      risco: 'verde',
      riscoTitulo: 'VERDE (POUCO URGENTE)',
      sintomas: ['Dor de garganta, tosse ou coriza'],
      sinaisVitais: 'Temp: 36.8°C | SpO₂: 99% | PA: 110/70',
      dor: 3,
      descricao: 'Garganta arranhando há 2 dias e coriza leve, sem falta de ar.',
      hora: '10:25',
      receita: ''
    }
  ];

  let state = {
    filaMedica: [...initialQueue],
    pacienteAtual: null,
    pacienteSelecionadoMedicoId: 'TA-1041',
    medicoAtivo: 'Dr. Rafael Mendes (CRM-BA 28.419)',
    totalTriagensHoje: 148,
    totalEmergenciasHoje: 7
  };

  const roleButtons = document.querySelectorAll('.role-btn');
  const viewSections = document.querySelectorAll('.view-section');

  const stepItems = [
    document.getElementById('step-1'),
    document.getElementById('step-2'),
    document.getElementById('step-3'),
    document.getElementById('step-4')
  ];
  const cardTriagem = document.getElementById('paciente-etapa-triagem');
  const cardResultado = document.getElementById('paciente-etapa-resultado');
  const cardTeleconsulta = document.getElementById('paciente-etapa-teleconsulta');

  const formTriagem = document.getElementById('form-triagem');
  const inputDor = document.getElementById('pac-dor');
  const valorDor = document.getElementById('valor-dor');

  const wristbandBanner = document.getElementById('wristband-banner');
  const riscoCorTitulo = document.getElementById('risco-cor-titulo');
  const riscoTempoAlvo = document.getElementById('risco-tempo-alvo');
  const riscoOrientacaoTexto = document.getElementById('risco-orientacao-texto');
  const alertaEmergenciaBox = document.getElementById('alerta-emergencia-box');
  const secaoMedicosDisponiveis = document.getElementById('secao-medicos-disponiveis');

  const formChatTele = document.getElementById('form-chat-tele');
  const inputChatTele = document.getElementById('input-chat-tele');
  const teleChatMessages = document.getElementById('tele-chat-messages');
  const textoReceitaPaciente = document.getElementById('texto-receita-paciente');

  const listaFilaMedica = document.getElementById('lista-fila-medica');
  const badgeFilaMedico = document.getElementById('badge-fila-medico');
  const detalhePacienteMedico = document.getElementById('detalhe-paciente-medico');
  const formCondutaMedica = document.getElementById('form-conduta-medica');
  const medicoPrescricaoInput = document.getElementById('medico-prescricao');
  const medicoStatusSelect = document.getElementById('medico-status-select');

  function switchView(viewId) {
    roleButtons.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.view === viewId);
    });

    viewSections.forEach((sec) => {
      sec.classList.toggle('hidden', sec.id !== viewId);
      sec.classList.toggle('active', sec.id === viewId);
    });

    if (viewId === 'view-medico') {
      renderFilaMedica();
    }
  }

  roleButtons.forEach((btn) => {
    btn.addEventListener('click', () => switchView(btn.dataset.view));
  });

  if (inputDor) {
    inputDor.addEventListener('input', () => {
      valorDor.textContent = inputDor.value;
    });
  }

  function setPacienteStep(activeStepNumber) {
    stepItems.forEach((stepEl, index) => {
      if (!stepEl) return;
      const stepNum = index + 1;
      stepEl.classList.remove('active', 'completed');
      if (stepNum < activeStepNumber) {
        stepEl.classList.add('completed');
      } else if (stepNum === activeStepNumber) {
        stepEl.classList.add('active');
      }
    });
  }

  // ========================================================================
  // MOTOR DE CLASSIFICAÇÃO DE RISCO (PROTOCOLO DE MANCHESTER - CORRIGIDO)
  // ========================================================================
  function calcularProtocoloManchester(dados) {
    let score = 0;

    // Tabela fixa de pesos (não depende de atributos HTML que podem falhar)
    const PESOS_SINTOMAS = {
      dor_peito: 100,
      falta_ar: 100,
      desmaio_confusao: 100,
      febre_alta: 45,
      vomito_persistente: 40,
      dor_abdominal: 40,
      dor_garganta_coriza: 15,
      dor_cabeca_leve: 15,
      receita_orientacao: 5
    };

    dados.sintomasKeys.forEach((key) => {
      score += Number(PESOS_SINTOMAS[key] || 10);
    });

    // Validação segura de Sinais Vitais (só pontua se estiver preenchido e válido)
    const tempStr = String(dados.temperatura || '').trim();
    if (tempStr !== '') {
      const temp = parseFloat(tempStr);
      if (!isNaN(temp) && temp >= 35 && temp <= 43) {
        if (temp >= 39.5) score += 50;
        else if (temp >= 38.5) score += 30;
      }
    }

    const spo2Str = String(dados.saturacao || '').trim();
    if (spo2Str !== '') {
      const spo2 = parseInt(spo2Str, 10);
      if (!isNaN(spo2) && spo2 >= 50 && spo2 <= 100) {
        if (spo2 < 90) score += 100;
        else if (spo2 <= 93) score += 65;
      }
    }

    const dor = parseInt(dados.dor, 10) || 0;
    if (dor >= 9) score += 65;
    else if (dor >= 7) score += 35;
    else if (dor >= 4) score += 15;

    if (dados.duracao === 'agora' && score >= 40) {
      score += 20;
    }

    if (score >= 100) {
      return {
        cor: 'vermelho',
        titulo: 'CLASSIFICAÇÃO: VERMELHO (EMERGÊNCIA)',
        tempoAlvo: 'Atendimento IMEDIATO (0 minutos)',
        orientacao:
          'Risco iminente detectado pelos seus sintomas ou sinais vitais. NÃO aguarde teleconsulta. Acione o SAMU (192) ou dirija-se imediatamente à Sala Vermelha da UPA/Hospital mais próximo.',
        emergencia: true
      };
    }

    if (score >= 70) {
      return {
        cor: 'laranja',
        titulo: 'CLASSIFICAÇÃO: LARANJA (MUITO URGENTE)',
        tempoAlvo: 'Tempo alvo de atendimento: até 10 minutos',
        orientacao:
          'Quadro agudo de alta prioridade. Recomendamos encaminhamento presencial rápido a um Pronto-Socorro / UPA 24h.',
        emergencia: true
      };
    }

    if (score >= 40) {
      return {
        cor: 'amarelo',
        titulo: 'CLASSIFICAÇÃO: AMARELO (URGENTE)',
        tempoAlvo: 'Tempo alvo de atendimento: até 50 minutos (Prioridade na Teleconsulta)',
        orientacao:
          'Seus sintomas exigem avaliação clínica breve, mas sem risco imediato de vida. Você recebeu prioridade na fila online para falar com um médico clínico em home office.',
        emergencia: false
      };
    }

    if (score >= 15) {
      return {
        cor: 'verde',
        titulo: 'CLASSIFICAÇÃO: VERDE (POUCO URGENTE)',
        tempoAlvo: 'Tempo alvo de atendimento: até 120 minutos',
        orientacao:
          'Quadro de baixa complexidade clínica. Ideal para resolução 100% online: escolha um médico clínico disponível abaixo para receber diagnóstico, orientações e receita digital sem sair de casa.',
        emergencia: false
      };
    }

    return {
      cor: 'azul',
      titulo: 'CLASSIFICAÇÃO: AZUL (NÃO URGENTE)',
      tempoAlvo: 'Tempo alvo de atendimento: até 240 minutos',
      orientacao:
        'Atendimento eletivo, renovação de receita ou orientação preventiva. Você pode iniciar uma teleconsulta tranquila com nossos clínicos gerais online.',
      emergencia: false
    };
  }

  formTriagem.addEventListener('submit', (e) => {
    e.preventDefault();

    const nome = document.getElementById('pac-nome').value.trim();
    const idade = document.getElementById('pac-idade').value;
    const unidade = document.getElementById('pac-unidade').value;
    const duracao = document.getElementById('pac-duracao').value;
    const temperatura = document.getElementById('pac-temp').value;
    const saturacao = document.getElementById('pac-saturacao').value;
    const pressao = document.getElementById('pac-pressao').value;
    const dor = document.getElementById('pac-dor').value;
    const descricao = document.getElementById('pac-descricao').value.trim();

    const checkedBoxes = Array.from(document.querySelectorAll('input[name="sintoma"]:checked'));
    if (checkedBoxes.length === 0) {
      alert('Por favor, selecione pelo menos um sintoma ou motivo de atendimento.');
      return;
    }

    const sintomasKeys = checkedBoxes.map((cb) => cb.value);
    const sintomasNomes = sintomasKeys.map((k) => SYMPTOM_LABELS[k] || k);

    const resultado = calcularProtocoloManchester({
      sintomasKeys,
      temperatura,
      saturacao,
      dor,
      duracao
    });

    const agora = new Date();
    const horaFormatada = agora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    const protocoloId = 'TA-' + Math.floor(2000 + Math.random() * 7999);

    const sinaisVitaisTexto = [
      temperatura ? `Temp: ${temperatura}°C` : null,
      saturacao ? `SpO₂: ${saturacao}%` : null,
      pressao ? `PA: ${pressao}` : null
    ]
      .filter(Boolean)
      .join(' | ') || 'Não aferidos em casa';

    const novoPaciente = {
      id: protocoloId,
      nome,
      idade,
      unidade,
      risco: resultado.cor,
      riscoTitulo: resultado.titulo.replace('CLASSIFICAÇÃO: ', ''),
      sintomas: sintomasNomes,
      sinaisVitais: sinaisVitaisTexto,
      dor: Number(dor),
      descricao: descricao || 'Sem observações adicionais relatadas.',
      hora: horaFormatada,
      receita: ''
    };

    state.pacienteAtual = novoPaciente;
    state.pacienteSelecionadoMedicoId = protocoloId;

    state.filaMedica = state.filaMedica.filter((p) => p.id !== protocoloId);
    state.filaMedica.push(novoPaciente);

    state.totalTriagensHoje += 1;
    document.getElementById('kpi-total-triagens').textContent = state.totalTriagensHoje;
    if (resultado.emergencia) {
      state.totalEmergenciasHoje += 1;
      document.getElementById('kpi-emergencias').textContent = state.totalEmergenciasHoje;
    }

    renderResultadoPaciente(novoPaciente, resultado);
    renderFilaMedica();
  });

  function renderResultadoPaciente(paciente, resultado) {
    wristbandBanner.className = `wristband-header wristband-${resultado.cor}`;
    riscoCorTitulo.textContent = resultado.titulo;
    riscoTempoAlvo.textContent = resultado.tempoAlvo;
    riscoOrientacaoTexto.textContent = resultado.orientacao;

    document.getElementById('ticket-id').textContent = paciente.id;
    document.getElementById('ticket-nome').textContent = paciente.nome;
    document.getElementById('ticket-idade').textContent = `${paciente.idade} anos`;
    document.getElementById('ticket-unidade').textContent = paciente.unidade;
    document.getElementById('ticket-sintomas').textContent = paciente.sintomas.join(', ');
    document.getElementById('ticket-dor').textContent = paciente.dor;

    if (resultado.emergencia) {
      alertaEmergenciaBox.classList.remove('hidden');
      secaoMedicosDisponiveis.classList.add('hidden');
    } else {
      alertaEmergenciaBox.classList.add('hidden');
      secaoMedicosDisponiveis.classList.remove('hidden');
    }

    cardTriagem.classList.add('hidden');
    cardTeleconsulta.classList.add('hidden');
    cardResultado.classList.remove('hidden');
    setPacienteStep(resultado.emergencia ? 2 : 3);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  document.getElementById('btn-refazer-triagem').addEventListener('click', () => {
    cardResultado.classList.add('hidden');
    cardTriagem.classList.remove('hidden');
    setPacienteStep(1);
  });

  const btnVerUpa = document.getElementById('btn-ver-upa');
  if (btnVerUpa) {
    btnVerUpa.addEventListener('click', () => {
      alert(
        '📍 UPA 24h Mais Próxima (1,8 km)\n' +
        'Status: Aberta • Sala Vermelha disponível\n' +
        'Sua ficha de pré-triagem já foi pré-notificada à recepção!'
      );
    });
  }

  document.querySelectorAll('.btn-iniciar-consulta').forEach((btn) => {
    btn.addEventListener('click', () => {
      const medicoEscolhido = btn.dataset.medico;
      state.medicoAtivo = medicoEscolhido;

      document.getElementById('tele-nome-medico').textContent = `Consulta com ${medicoEscolhido}`;
      document.getElementById('video-medico-label').textContent = `${medicoEscolhido} • Vídeo Criptografado (WebRTC / LGPD)`;

      const nomePac = state.pacienteAtual ? state.pacienteAtual.nome.split(' ')[0] : 'Paciente';
      const corPac = state.pacienteAtual ? state.pacienteAtual.risco.toUpperCase() : 'VERDE';

      teleChatMessages.innerHTML = `
        <div class="msg msg-system">
          Ficha #${state.pacienteAtual?.id || 'TA-2026'} (Pulseira ${corPac}) sincronizada com o prontuário do médico.
        </div>
        <div class="msg msg-doc">
          <strong>${medicoEscolhido.split(' (')[0]}:</strong> Olá, ${nomePac}! Já analisei sua triagem inicial (${state.pacienteAtual?.sintomas.join(', ')}). Pode me confirmar se já tomou algum medicamento hoje?
        </div>
      `;

      textoReceitaPaciente.textContent = 'Aguardando emissão do médico ao final do atendimento...';

      cardResultado.classList.add('hidden');
      cardTeleconsulta.classList.remove('hidden');
      setPacienteStep(4);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  });

  formChatTele.addEventListener('submit', (e) => {
    e.preventDefault();
    const texto = inputChatTele.value.trim();
    if (!texto) return;

    const userBubble = document.createElement('div');
    userBubble.className = 'msg msg-user';
    userBubble.textContent = texto;
    teleChatMessages.appendChild(userBubble);
    inputChatTele.value = '';
    teleChatMessages.scrollTop = teleChatMessages.scrollHeight;

    setTimeout(() => {
      const docBubble = document.createElement('div');
      docBubble.className = 'msg msg-doc';
      const nomeMedCurto = state.medicoAtivo.split(' (')[0];
      docBubble.innerHTML = `<strong>${nomeMedCurto}:</strong> Perfeito, anotei essa informação no seu prontuário. Vou emitir sua prescrição e orientações digitais agora mesmo.`;
      teleChatMessages.appendChild(docBubble);
      teleChatMessages.scrollTop = teleChatMessages.scrollHeight;
    }, 900);
  });

  document.querySelectorAll('.ctrl-btn').forEach((ctrl) => {
    ctrl.addEventListener('click', () => {
      ctrl.classList.toggle('active');
    });
  });

  document.getElementById('btn-encerrar-consulta').addEventListener('click', () => {
    alert('Teleconsulta encerrada com sucesso! O resumo clínico e a receita digital permanecem salvos no seu histórico.');
    cardTeleconsulta.classList.add('hidden');
    cardResultado.classList.remove('hidden');
    setPacienteStep(3);
  });

  function renderFilaMedica() {
    const filaOrdenada = [...state.filaMedica].sort(
      (a, b) => PRIORIDADE_PESO[b.risco] - PRIORIDADE_PESO[a.risco]
    );

    badgeFilaMedico.textContent = filaOrdenada.length;
    listaFilaMedica.innerHTML = '';

    filaOrdenada.forEach((pac) => {
      const li = document.createElement('li');
      li.className = `queue-item risk-${pac.risco} ${
        pac.id === state.pacienteSelecionadoMedicoId ? 'selected' : ''
      }`;
      li.innerHTML = `
        <div class="queue-item-top">
          <strong>${pac.nome} (${pac.idade}a)</strong>
          <span class="risk-pill ${pac.risco}">${pac.risco}</span>
        </div>
        <div style="font-size: 0.82rem; color: #475569;">
          ${pac.sintomas.slice(0, 2).join(', ')} • <em>${pac.hora}</em>
        </div>
      `;

      li.addEventListener('click', () => {
        state.pacienteSelecionadoMedicoId = pac.id;
        renderFilaMedica();
        renderDetalheMedico(pac);
      });

      listaFilaMedica.appendChild(li);
    });

    const selecionado =
      filaOrdenada.find((p) => p.id === state.pacienteSelecionadoMedicoId) || filaOrdenada[0];
    if (selecionado) {
      state.pacienteSelecionadoMedicoId = selecionado.id;
      renderDetalheMedico(selecionado);
    }
  }

  function renderDetalheMedico(pac) {
    detalhePacienteMedico.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
        <strong>Protocolo #${pac.id} — ${pac.nome} (${pac.idade} anos)</strong>
        <span class="risk-pill ${pac.risco}">${pac.riscoTitulo}</span>
      </div>
      <p><strong>Unidade de Origem:</strong> ${pac.unidade}</p>
      <p><strong>Sintomas Relatados:</strong> ${pac.sintomas.join(', ')}</p>
      <p><strong>Sinais Vitais:</strong> ${pac.sinaisVitais} | <strong>Dor:</strong> ${pac.dor}/10</p>
      <p style="margin-top:8px;"><strong>Relato do Paciente:</strong> "${pac.descricao}"</p>
    `;
    medicoPrescricaoInput.value = pac.receita || '';
  }

  formCondutaMedica.addEventListener('submit', (e) => {
    e.preventDefault();
    const textoReceita = medicoPrescricaoInput.value.trim();
    if (!textoReceita) {
      alert('Digite a prescrição ou orientação médica antes de assinar.');
      return;
    }

    const pacienteAlvo = state.filaMedica.find((p) => p.id === state.pacienteSelecionadoMedicoId);
    if (!pacienteAlvo) return;

    const carimboDigital = `\n\n--- Assinado Digitalmente (ICP-Brasil) ---\n${state.medicoAtivo} • ${new Date().toLocaleString('pt-BR')}`;
    pacienteAlvo.receita = textoReceita + carimboDigital;

    if (state.pacienteAtual && state.pacienteAtual.id === pacienteAlvo.id) {
      textoReceitaPaciente.textContent = pacienteAlvo.receita;
    }

    alert(`✅ Receita digital emitida e enviada para ${pacienteAlvo.nome} com sucesso!`);
  });

  medicoStatusSelect.addEventListener('change', () => {
    const statusMap = {
      online: 'Você está ONLINE e visível para pacientes na rede.',
      pausa: 'Você entrou em PAUSA temporária.',
      offline: 'Você está OFFLINE. Novos atendimentos suspensos.'
    };
    alert(statusMap[medicoStatusSelect.value]);
  });

  const PRESETS_BANCA = {
    verde: {
      nome: 'Mariana Souza Lima',
      idade: 29,
      unidade: 'UBS Central - Atendimento Municipal (SUS)',
      duracao: 'dias',
      temp: '36.9',
      spo2: '98',
      pressao: '115/75',
      dor: '2',
      sintomas: ['dor_garganta_coriza'],
      descricao: 'Dor de garganta leve desde ontem e coriza, sem febre ou falta de ar.'
    },
    amarelo: {
      nome: 'Roberto Carlos Nogueira',
      idade: 52,
      unidade: 'UPA 24h - Pronto Atendimento',
      duracao: 'hoje',
      temp: '38.8',
      spo2: '95',
      pressao: '140/90',
      dor: '7',
      sintomas: ['febre_alta', 'vomito_persistente'],
      descricao: 'Febre alta que começou hoje cedo acompanhada de tontura e enjoo.'
    },
    vermelho: {
      nome: 'Antônio José Ferreira',
      idade: 64,
      unidade: 'UPA 24h - Pronto Atendimento',
      duracao: 'agora',
      temp: '36.5',
      spo2: '88',
      pressao: '170/110',
      dor: '9',
      sintomas: ['dor_peito', 'falta_ar'],
      descricao: 'Dor forte em aperto no peito irradiando para o braço esquerdo há 20 minutos.'
    }
  };

  document.querySelectorAll('.sim-btn[data-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const preset = PRESETS_BANCA[btn.dataset.preset];
      if (!preset) return;

      switchView('view-paciente');

      document.getElementById('pac-nome').value = preset.nome;
      document.getElementById('pac-idade').value = preset.idade;
      document.getElementById('pac-unidade').value = preset.unidade;
      document.getElementById('pac-duracao').value = preset.duracao;
      document.getElementById('pac-temp').value = preset.temp;
      document.getElementById('pac-saturacao').value = preset.spo2;
      document.getElementById('pac-pressao').value = preset.pressao;
      document.getElementById('pac-dor').value = preset.dor;
      valorDor.textContent = preset.dor;
      document.getElementById('pac-descricao').value = preset.descricao;

      document.querySelectorAll('input[name="sintoma"]').forEach((cb) => {
        cb.checked = preset.sintomas.includes(cb.value);
      });

      formTriagem.dispatchEvent(new Event('submit'));
    });
  });

  document.getElementById('btn-resetar-sistema').addEventListener('click', () => {
    formTriagem.reset();
    valorDor.textContent = '2';
    state.pacienteAtual = null;
    switchView('view-paciente');
    cardResultado.classList.add('hidden');
    cardTeleconsulta.classList.add('hidden');
    cardTriagem.classList.remove('hidden');
    setPacienteStep(1);
  });

  renderFilaMedica();
});

