// ===== CONFIG =====
const API_BASE = (location.hostname === '127.0.0.1' || location.hostname === 'localhost')
  ? 'http://127.0.0.1:8001/api/'
  : 'https://vps67288.publiccloud.com.br/diario-bordo/api/';

// ===== AUTENTICAÇÃO (mock) =====
const usuario = sessionStorage.getItem('db_usuario');
if(!usuario){
  window.location.href = 'index.html';
}
const usuarioLabel = sessionStorage.getItem('db_usuario_label') || usuario;
const usuarioEmpresa = sessionStorage.getItem('db_usuario_empresa') || '';
const usuarioFuncao = sessionStorage.getItem('db_usuario_funcao') || 'Colaborador em turno';
// ===== PERMISSÕES POR EQUIPE =====
const ehGestao = (usuarioEmpresa || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase() === 'GESTAO';
const VIEWS_PERMITIDAS = ehGestao ? ['painel', 'historico'] : ['novo', 'historico'];
document.querySelectorAll('.nav-item[data-view]').forEach(b=>{
  if(!VIEWS_PERMITIDAS.includes(b.dataset.view)) b.style.display = 'none';
}); 

document.getElementById('userName').textContent = usuarioLabel || '—';
document.querySelector('.user-chip .who span').textContent = usuarioFuncao;
const initials = (usuarioLabel || '--').split(' ').map(p=>p[0]).slice(0,2).join('').toUpperCase();
document.getElementById('avatarInitials').textContent = initials;
document.getElementById('avatarInitialsMobile').textContent = initials;

document.getElementById('logoutBtn').addEventListener('click', ()=>{
  sessionStorage.clear();
  window.location.href = 'index.html';
});

// ===== TEMA CLARO/ESCURO =====
function applyTheme(theme){
  document.documentElement.setAttribute('data-theme', theme);
  localStorage.setItem('db_theme', theme);
}
function toggleTheme(){
  const atual = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
  applyTheme(atual === 'dark' ? 'light' : 'dark');
}
document.getElementById('themeToggle').addEventListener('click', toggleTheme);
document.getElementById('themeToggleMobile').addEventListener('click', toggleTheme);

// ===== TOAST =====
function showToast(msg, isError){
  const toast = document.getElementById('toast');
  document.getElementById('toastMsg').textContent = msg;
  toast.querySelector('.tdot').style.background = isError ? '#C0402D' : '#5C7A56';
  toast.classList.add('show');
  setTimeout(()=> toast.classList.remove('show'), 2600);
}

// ===== DATA/HORA =====

function hojeLocalISO(){
  const d = new Date();
  const ano = d.getFullYear();
  const mes = String(d.getMonth() + 1).padStart(2, '0');
  const dia = String(d.getDate()).padStart(2, '0');
  return `${ano}-${mes}-${dia}`;
}

const hoje = new Date();
document.getElementById('topDate').textContent = hoje.toLocaleDateString('pt-BR', {
  weekday:'long', day:'2-digit', month:'long'
});
function formatDateBR(iso){
  const [y,m,d] = iso.split('-');
  return `${d}/${m}/${y}`;
}
function formatarHoraCurta(iso){
  if(!iso) return '';
  return new Date(iso).toLocaleTimeString('pt-BR', {hour:'2-digit', minute:'2-digit'});
}

// ===== MÓDULOS: metadados =====
const MODULOS = [
  { key:'dds', label:'DDS', hint:'Diálogo Diário de Segurança' },
  { key:'ronda', label:'Ronda', hint:'Verificação das bombas' },
  { key:'vtr', label:'VTR', hint:'Viatura em uso' },
  { key:'emergencia', label:'Emergência', hint:'Ocorrências e APH' },
  { key:'avaliacao', label:'Avaliação', hint:'Espaço confinado / trab. a quente' },
  { key:'glp', label:'Batedor de GLP', hint:'Entrada / saída' },
  { key:'fonte_radioativa', label:'Fonte Radioativa', hint:'Bloqueio / desbloqueio / monitoramento' },
  { key:'inspecao_mensal', label:'Inspeção', hint:'Cronograma de inspeções' },
  { key:'trabalho_quente', label:'Trab. a Quente', hint:'Acompanhamento' },
  { key:'treinamento', label:'Treinamento / DDS Diferenciado', hint:'Registro de treinamento' },
  { key:'simulado', label:'Simulado', hint:'Exercício simulado' },
  { key:'caminhoes_combate', label:'Caminhões', hint:'ABT / AAR' }
];

const TEMPLATE_ID = {
  fonte_radioativa: 'tpl-fonteRadioativa',
  inspecao_mensal: 'tpl-inspecaoMensal',
  trabalho_quente: 'tpl-trabalhoQuente',
  caminhoes_combate: 'tpl-caminhoesCombate'
};
function templateIdPara(key){
  return TEMPLATE_ID[key] || ('tpl-' + key);
}

// ===== ESTADO DO DIÁRIO ATUAL =====
let diarioAtual = null;   // { id, data, nome, equipe, finalizado_em }
let ocorrenciasAtuais = []; // lista vinda do backend

// ===== EQUIPE (select do turno) =====
const turnoPeriodo = document.getElementById('turnoPeriodo');
const turnoSalvo = sessionStorage.getItem('db_turno');
if(turnoSalvo) turnoPeriodo.value = turnoSalvo;
turnoPeriodo.addEventListener('change', ()=> sessionStorage.setItem('db_turno', turnoPeriodo.value));
turnoPeriodo.addEventListener('change', ()=>{ if(turnoEquipe.value) abrirOuCarregarDiario(); });
MODULOS; // no-op, mantém ordem de leitura
if(typeof EQUIPES !== 'undefined'){
  EQUIPES.forEach(eq=>{
    const opt = document.createElement('option');
    opt.value = eq;
    opt.textContent = eq;
    turnoEquipe.appendChild(opt);
  });
}
function preSelecionarEquipe(){
  if(typeof EQUIPES !== 'undefined' && EQUIPES.includes(usuarioEmpresa)){
    turnoEquipe.value = usuarioEmpresa;
    if(turnoPeriodo.value) abrirOuCarregarDiario();
  }
}

// ===== FETCH HELPERS =====
let apiGet = async function(path){
  const res = await fetch(API_BASE + path);
  if(!res.ok) throw new Error('Erro na API: ' + res.status);
  return res.json();
}
let apiPost = async function(path, body){
  const res = await fetch(API_BASE + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  if(!res.ok){
    const erro = await res.json().catch(()=>({}));
    throw new Error(erro.erro || ('Erro na API: ' + res.status));
  }
  return res.json();
}

let apiPostForm = async function(path, formData){
  const res = await fetch(API_BASE + path, {
    method: 'POST',
    body: formData
  });
  if(!res.ok){
    const erro = await res.json().catch(()=>({}));
    throw new Error(erro.erro || ('Erro na API: ' + res.status));
  }
  return res.json();
}

function equipeSemAcento(valor){
  return (valor || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().trim();
}
function nomeNormalizado(valor){
  return equipeSemAcento(valor).replace(/\s+/g, ' ');
}
function nomeBonito(valor){
  return String(valor || '').trim().split(/\s+/).map(p => p.charAt(0).toUpperCase() + p.slice(1).toLowerCase()).join(' ');
}

// ===== ABRIR / CARREGAR DIÁRIO DO DIA =====
async function abrirOuCarregarDiario(trocarEquipe = false){
  const equipe = turnoEquipe.value;
  if(!equipe){
    document.getElementById('turnoData').textContent = '—';
    return;
  }
  try{
    const resp = await apiGet('diario-atual/?nome=' + encodeURIComponent(usuarioLabel) + '&equipe=' + encodeURIComponent(equipe) + '&turno=' + encodeURIComponent(turnoPeriodo.value) + (trocarEquipe ? '&trocar_equipe=1' : ''));
    diarioAtual = resp.diario;
    turnoEquipe.value = diarioAtual.equipe;
    const pendente = resp.pendente;
    document.getElementById('turnoData').textContent = formatDateBR(diarioAtual.data);
    document.getElementById('turnoNome').textContent = diarioAtual.nome;
        if(diarioAtual.turno) turnoPeriodo.value = diarioAtual.turno;
    atualizarBadgeStatusDiario(diarioAtual);
    atualizarAvisoPendente(pendente, diarioAtual.data);
    await carregarOcorrencias();
    await atualizarContadorRondasTurno();
  }catch(err){
    showToast('Erro ao abrir diário: ' + err.message, true);
  }
}
turnoEquipe.addEventListener('change', ()=> abrirOuCarregarDiario(true));

function atualizarBadgeStatusDiario(diario){
  const concluido = !!diario.finalizado_em;
  document.getElementById('btnFinalizarDiario').disabled = concluido;
  document.getElementById('btnFinalizarDiario').style.opacity = concluido ? '.5' : '1';
}

function atualizarAvisoPendente(pendente, data){
  const card = document.getElementById('avisoPendenteCard');
  card.style.display = pendente ? 'flex' : 'none';
  if(pendente){
    document.getElementById('avisoPendenteData').textContent = formatDateBR(data);
  }
  document.querySelectorAll('.modulo-btn').forEach(btn=>{
    btn.disabled = !!pendente;
    btn.style.opacity = pendente ? '.5' : '1';
    btn.style.cursor = pendente ? 'not-allowed' : 'pointer';
  });
}

// ===== CONTADOR COLETIVO DE RONDAS =====
async function atualizarContadorRondasTurno(){
  if(!diarioAtual) return;
  try{
    const resp = await apiGet('rondas-contador/?data=' + diarioAtual.data);
    const texto = 'Rondas do turno: ' + resp.rondas_realizadas + '/' + resp.meta + ' concluídas';
    document.getElementById('statusStripText').textContent = texto;
    const strip = document.getElementById('statusStrip');
    strip.classList.remove('warn','danger');
    if(resp.rondas_realizadas === 0) strip.classList.add('danger');
    else if(resp.rondas_realizadas < resp.meta) strip.classList.add('warn');
  }catch(err){
    // silencioso — não crítico pra experiência
  }
}

// ===== CARRINHO (lista de ocorrências do diário atual) =====
async function carregarOcorrencias(){
  if(!diarioAtual) return;
  try{
    const resp = await apiGet('ocorrencias/?diario_id=' + diarioAtual.id);
    ocorrenciasAtuais = resp.ocorrencias;
    renderCarrinho();
    renderContagemModulos();
  }catch(err){
    showToast('Erro ao carregar registros: ' + err.message, true);
  }
}

function atualizarTempoTotalTurno(){
  const el = document.getElementById('tempoTotalTurno');
  if(el) el.textContent = somarDuracao(ocorrenciasAtuais.map(oc => (oc.dados || {}).duracao));
}

function renderContagemModulos(){
  const wrap = document.getElementById('contagemModulosWrap');
  const grade = 'display:grid;grid-template-columns:1fr 110px 90px;align-items:center;gap:8px;';
  const cabecalho = `
    <div class="activity-row" style="${grade}font-weight:600;opacity:.65;font-size:12px;text-transform:uppercase;letter-spacing:.04em;">
      <span>Módulo</span>
      <span style="text-align:right;">Quantidade</span>
      <span style="text-align:right;">Duração</span>
    </div>`;
  const linhas = MODULOS.map(m=>{
    const doModulo = ocorrenciasAtuais.filter(oc => oc.modulo === m.key);
    const dur = somarDuracao(doModulo.map(oc => (oc.dados || {}).duracao));
    return `
      <div class="activity-row" style="${grade}">
        <span>${m.label}</span>
        <span class="ar-count" style="text-align:right;">${doModulo.length}</span>
        <span class="ar-count" style="text-align:right;">${doModulo.length && dur !== '00:00' ? dur : '—'}</span>
      </div>`;
  }).join('');
  atualizarTempoTotalTurno();
  wrap.innerHTML = cabecalho + linhas;
}

function atualizarTempoTotalTurno(){
  const el = document.getElementById('tempoTotalTurno');
  if(el) el.textContent = somarDuracao(ocorrenciasAtuais.map(oc => (oc.dados || {}).duracao));
}

function renderCarrinho(){
  // Card "Registros deste diário" removido — contagem por módulo continua em renderContagemModulos()
}

// ===== BOTÕES DE MÓDULO =====
function renderBotoesModulo(){
  const wrap = document.getElementById('modulosBotoesWrap');
  wrap.innerHTML = MODULOS.map(m=>`
    <button type="button" class="modulo-btn" data-modulo="${m.key}">
      <span class="mb-label">${m.label}</span>
      <span class="mb-hint">${m.hint}</span>
    </button>
  `).join('');
  wrap.querySelectorAll('.modulo-btn').forEach(btn=>{
    btn.addEventListener('click', ()=> abrirModalModulo(btn.dataset.modulo));
  });
}
renderBotoesModulo();

// ===== MODAL GENÉRICO =====
const modal = document.getElementById('moduloModal');
const modalTitulo = document.getElementById('moduloModalTitulo');
const modalSub = document.getElementById('moduloModalSub');
const modalCorpo = document.getElementById('moduloModalCorpo');
const modalConfirmar = document.getElementById('moduloModalConfirmar');
const modalCancelar = document.getElementById('moduloModalCancelar');

let moduloAtualKey = null;
let coletarDadosAtual = null; // função que devolve o objeto "dados" pra enviar

// fechar modal clicando fora
modal.addEventListener('click', (e)=>{
  if(e.target === modal){
    fecharModal();
  }
});

function fecharModal(){
  modal.classList.remove('show');
  modalCorpo.innerHTML = '';
  moduloAtualKey = null;
  coletarDadosAtual = null;
  evidenciaDepoisArquivoAtual = null;
  document.body.style.overflow = '';
}
modalCancelar.addEventListener('click', fecharModal);

function abrirModalModulo(key){
  if(!diarioAtual){
    showToast('Selecione a equipe antes de adicionar registros.', true);
    return;
  }
  if(diarioAtual.finalizado_em){
    showToast('Este diário já foi finalizado.', true);
    return;
  }
  if(diarioAtual.expirado){
    showToast('O turno deste diário já terminou. Finalize o diário pendente antes de adicionar novos registros.', true);
    return;
  }
  if(!turnoPeriodo.value){
    showToast('Selecione o turno (Diurno ou Noturno) antes de adicionar registros.', true);
    return;
  }
  const meta = MODULOS.find(m => m.key === key);
  moduloAtualKey = key;
  modalTitulo.textContent = meta.label;
  modalSub.textContent = meta.hint;

  document.body.style.overflow = 'hidden';

  const tpl = document.getElementById(templateIdPara(key));
  modalCorpo.innerHTML = '';
  modalCorpo.appendChild(tpl.content.cloneNode(true));

  coletarDadosAtual = montarModulo(key, modalCorpo);

  modal.classList.add('show');
}

modalConfirmar.addEventListener('click', async (e)=>{
  e.preventDefault();
  if(!coletarDadosAtual) return;
  if(modalConfirmar.disabled) return;
  const dados = coletarDadosAtual();
  const arquivo = evidenciaArquivoAtual;
  const arquivoDepois = evidenciaDepoisArquivoAtual;
  if(moduloAtualKey === 'inspecao_mensal' && TIPOS_INSPECAO_ANTES_DEPOIS.includes(dados.tipoInspecao) && (!arquivo || !arquivoDepois)){
    showToast('Envie a foto de antes e a foto de depois.', true);
    modalConfirmar.disabled = false;
    return;
  }
  if(moduloAtualKey === 'emergencia' && dados.eventoAmbiental && (!arquivo || !arquivoDepois)){
    showToast('Envie a foto de antes e a foto de depois do evento ambiental.', true);
    modalConfirmar.disabled = false;
    return;
  }
  const horasObrig = [];
  if('inicio' in dados) horasObrig.push(dados.inicio);
  if('termino' in dados) horasObrig.push(dados.termino);
  if('saida' in dados) horasObrig.push(dados.saida);
  if(horasObrig.some(v => !v)){
    marcarCamposVazios();
    avisarHorario();
    return;
  }
  modalConfirmar.disabled = true;
  const modulo = moduloAtualKey;
  modalConfirmar.disabled = true;

  try{
    if(arquivo){
      const fd = new FormData();
      fd.append('diario_id', diarioAtual.id);
      fd.append('modulo', modulo);
      fd.append('dados', JSON.stringify(dados));
      if(arquivo) fd.append('evidencia', arquivo);
      if(arquivoDepois) fd.append('evidencia_depois', arquivoDepois);
      if(arquivo) fd.append('evidencia', arquivo);
      if(arquivoDepois) fd.append('evidencia_depois', arquivoDepois);
      await apiPostForm('ocorrencias/', fd);
    }else{
      await apiPost('ocorrencias/', {
        diario_id: diarioAtual.id,
        modulo: modulo,
        dados: dados
      });
    }
    fecharModal();
    showToast('Registro adicionado.');
    await carregarOcorrencias();
    if(modulo === 'ronda'){
      await atualizarContadorRondasTurno();
    }
  }catch(err){
    showToast('Erro ao salvar: ' + err.message, true);
  }finally{
    modalConfirmar.disabled = false;
  }
});

// ===== HELPERS DE MONTAGEM DE CADA MÓDULO =====
// Cada função recebe o container (modalCorpo, já com o template inserido)
// e devolve uma função "coletar()" que lê os campos e monta o objeto "dados".

function wireChipGroup(container, groupName, onChange){
  const group = container.querySelector('.status-toggle[data-group="'+groupName+'"]');
  if(!group) return { get:()=>null };
  const tones = (group.dataset.tones || '').split(',');
  let valor = null;
  group.querySelectorAll('.chip').forEach((chip,i)=>{
    chip.addEventListener('click', ()=>{
      group.querySelectorAll('.chip').forEach(c=>{ c.classList.remove('selected'); c.removeAttribute('data-tone'); });
      chip.classList.add('selected');
      if(tones[i]) chip.setAttribute('data-tone', tones[i]);
      valor = chip.dataset.value;
      if(onChange) onChange(valor);
    });
  });
  return { get:()=>valor };
}

function wireAlterBox(container, boxId, mostrarSe){
  const box = container.querySelector('#' + boxId);
  return {
    toggle:(valorAtual)=>{
      if(box) box.classList.toggle('show', mostrarSe(valorAtual));
    }
  };
}

function popularSelect(selectEl, opcoes){
  if(!selectEl || typeof opcoes === 'undefined') return;
  opcoes.forEach(o=>{
    const opt = document.createElement('option');
    opt.value = o;
    opt.textContent = o;
    selectEl.appendChild(opt);
  });
}

let evidenciaArquivoAtual = null;
let evidenciaDepoisArquivoAtual = null;

function wireEvidencia(container, inputId, labelId, aoArquivo = (f)=>{ evidenciaArquivoAtual = f; }){
  const input = container.querySelector('#' + inputId); // galeria (sem capture)
  const label = container.querySelector('#' + labelId);
  let nome = null;
  aoArquivo(null);
  if(!input) return { get:()=>nome };

  const botaoGaleria = input.closest('label') || (label && label.closest('label')) || (label && label.parentElement);
  if(!botaoGaleria) return { get:()=>nome };

  // linha com os dois botões lado a lado
  const linha = document.createElement('div');
  linha.style.cssText = 'display:flex;gap:10px;';
  botaoGaleria.parentNode.insertBefore(linha, botaoGaleria);
  linha.appendChild(botaoGaleria);
  botaoGaleria.style.flex = '1 1 0';
  botaoGaleria.style.minWidth = '0';
  if(label) label.textContent = 'Galeria';

  // botão da câmera: mesma aparência do da galeria
  const cam = document.createElement('input');
  cam.type = 'file';
  cam.accept = 'image/*';
  cam.setAttribute('capture', 'environment');
  cam.style.display = 'none';

  const botaoCam = botaoGaleria.cloneNode(false);
  botaoCam.removeAttribute('for');
  botaoCam.removeAttribute('id');
  const svgOrig = botaoGaleria.querySelector('svg');
  let icone = '';
  if(svgOrig){
    const s = svgOrig.cloneNode(false);
    s.innerHTML = '<path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/>';
    icone = s.outerHTML;
  }
  botaoCam.innerHTML = icone + '<span>Tirar foto</span>';
  botaoCam.addEventListener('click', ()=> cam.click());
  linha.appendChild(botaoCam);
  linha.appendChild(cam);

  // prévia da foto escolhida (aparece no lugar dos botões)
  const previa = document.createElement('div');
  previa.style.cssText = 'display:none;align-items:center;gap:12px;padding:10px 12px;border:1.5px solid var(--border);border-radius:var(--radius-sm);';
  const miniatura = document.createElement('img');
  miniatura.alt = 'Foto escolhida';
  miniatura.style.cssText = 'width:56px;height:56px;object-fit:cover;border-radius:8px;flex:none;';
  const textoPrevia = document.createElement('span');
  textoPrevia.style.cssText = 'flex:1;min-width:0;font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;';
  const btnRemover = document.createElement('button');
  btnRemover.type = 'button';
  btnRemover.className = 'btn btn-ghost btn-sm';
  btnRemover.textContent = 'Remover';
  previa.appendChild(miniatura);
  previa.appendChild(textoPrevia);
  previa.appendChild(btnRemover);
  linha.insertAdjacentElement('afterend', previa);

  let urlPrevia = null;

  function escolher(file){
    nome = file.name;
    aoArquivo(file);
    if(urlPrevia) URL.revokeObjectURL(urlPrevia);
    urlPrevia = URL.createObjectURL(file);
    miniatura.src = urlPrevia;
    textoPrevia.textContent = nome;
    linha.style.display = 'none';
    previa.style.display = 'flex';
  }

  function limpar(){
    input.value = '';
    cam.value = '';
    nome = null;
    aoArquivo(null);
    if(urlPrevia){ URL.revokeObjectURL(urlPrevia); urlPrevia = null; }
    previa.style.display = 'none';
    linha.style.display = 'flex';
  }

  [input, cam].forEach(el=>{
    el.addEventListener('change', (e)=>{
      const file = e.target.files[0];
      if(file) escolher(file);
    });
  });
  btnRemover.addEventListener('click', limpar);

  return { get:()=>nome };
}

function montarModulo(key, c){
  if(key === 'dds'){
    const ev = wireEvidencia(c, 'm-fDdsEvidencia', 'm-fDdsEvidenciaLabel');
    const hor = wireHorario(c, 'm-fDdsInicio', 'm-fDdsTermino', 'm-fDdsDuracao');
    return ()=>({
      ...hor(),
      tema: c.querySelector('#m-fDdsTema').value,
      evidenciaNome: ev.get()
    });
  }

  if(key === 'ronda'){
    const bombaGrid = c.querySelector('#m-bombaGrid');
    const bombasState = {};
    BOMBAS.forEach(nomeBomba=>{
      const row = document.createElement('div');
      row.className = 'bomba-row';
      row.innerHTML = `
        <span class="br-label">Bomba ${nomeBomba}</span>
        <div class="status-toggle" data-tones="ok,warn,danger">
          <button type="button" class="chip" data-value="Automático">Auto</button>
          <button type="button" class="chip" data-value="Manual">Manual</button>
          <button type="button" class="chip" data-value="Inoperante">Inop.</button>
        </div>
      `;
      bombaGrid.appendChild(row);
      const group = row.querySelector('.status-toggle');
      const tones = ['ok','warn','danger'];
      group.querySelectorAll('.chip').forEach((chip,i)=>{
        chip.addEventListener('click', ()=>{
          group.querySelectorAll('.chip').forEach(cc=>{ cc.classList.remove('selected'); cc.removeAttribute('data-tone'); });
          chip.classList.add('selected');
          chip.setAttribute('data-tone', tones[i]);
          bombasState[nomeBomba] = chip.dataset.value;
        });
      });
    });
    const slider = c.querySelector('#m-fRti');
    const label = c.querySelector('#m-valRti');
    slider.addEventListener('input', ()=>{ label.textContent = slider.value + '%'; });
    const ev = wireEvidencia(c, 'm-fEvidenciaRonda', 'm-fEvidenciaRondaLabel');
    const hor = wireHorario(c, 'm-fRondaInicio', 'm-fRondaTermino', 'm-fRondaDuracao');

    return ()=>({
      ...hor(),
      rti: Number(slider.value),
      bombas: bombasState,
      evidenciaNome: ev.get(),
      comentario: c.querySelector('#m-fComentarioRonda').value
    });
  }

  if(key === 'vtr'){
    const abastecimento = wireChipGroup(c, 'vtrAbastecimento', (valor)=>{
      const mostrar = valor === 'Sim';
      c.querySelector('#m-vtrLitrosWrap').style.display = mostrar ? 'block' : 'none';
      c.querySelector('#m-vtrLocalWrap').style.display = mostrar ? 'block' : 'none';
    });
    const ev = wireEvidencia(c, 'm-fVtrEvidencia', 'm-fVtrEvidenciaLabel');
    const hor = wireHorario(c, 'm-fVtrInicio', 'm-fVtrTermino', 'm-fVtrDuracao');
    return ()=>({
      ...hor(),
      tag: c.querySelector('#m-fVtrTag').value,
      placa: c.querySelector('#m-fVtrPlaca').value,
      abastecimento: abastecimento.get(),
      litros: c.querySelector('#m-fVtrLitros').value,
      local: c.querySelector('#m-fVtrLocal').value,
      evidenciaNome: ev.get()
    });
  }

  if(key === 'emergencia'){
    popularSelect(c.querySelector('#m-fEmerResgateAnimal'), OPCOES_RESGATE_ANIMAL);
    popularSelect(c.querySelector('#m-fEmerEventoAmbiental'), OPCOES_EVENTO_AMBIENTAL);
    popularSelect(c.querySelector('#m-fEmerIncendio'), OPCOES_INCENDIO);
    popularSelect(c.querySelector('#m-fEmerDanosMateriais'), OPCOES_DANOS_MATERIAIS);

    const trauma = wireAlterBox(c, 'm-emerTraumaBox', v => v === 'Trauma');
    const aph = wireChipGroup(c, 'emerAph', v => trauma.toggle(v));
    const resgateStatus = wireChipGroup(c, 'emerResgateStatus');
    wireEvidencia(c, 'm-fEmerEventoAntes', 'm-fEmerEventoAntesLabel', f => { evidenciaArquivoAtual = f; });
    wireEvidencia(c, 'm-fEmerEventoDepois', 'm-fEmerEventoDepoisLabel', f => { evidenciaDepoisArquivoAtual = f; });
    const selEvento = c.querySelector('#m-fEmerEventoAmbiental');
    const blocoEvento = c.querySelector('#m-emerEventoFotosWrap');
    const atualizarFotosEvento = ()=>{ blocoEvento.style.display = selEvento.value ? 'block' : 'none'; };
    selEvento.addEventListener('change', atualizarFotosEvento);
    atualizarFotosEvento();
    const hor = wireHorario(c, 'm-fEmerChegada', 'm-fEmerSaida', 'm-fEmerDuracao');

    const resgateOutro = wireAlterBox(c, 'm-emerResgateOutroBox', v => v === 'Outro');
    c.querySelector('#m-fEmerResgateAnimal').addEventListener('change', e => resgateOutro.toggle(e.target.value));
    const eventoOutro = wireAlterBox(c, 'm-emerEventoOutroBox', v => v === 'Outro');
    c.querySelector('#m-fEmerEventoAmbiental').addEventListener('change', e => eventoOutro.toggle(e.target.value));
    const incendioOutro = wireAlterBox(c, 'm-emerIncendioOutroBox', v => v === 'Outro');
    c.querySelector('#m-fEmerIncendio').addEventListener('change', e => incendioOutro.toggle(e.target.value));

    return ()=>({
      chegada: c.querySelector('#m-fEmerChegada').value,
      saida: c.querySelector('#m-fEmerSaida').value,
      duracao: hor().duracao,
      duracao: hor().duracao,
      local: c.querySelector('#m-fEmerLocal').value,
      aph: aph.get(),
      traumaMembro: c.querySelector('#m-fEmerTraumaMembro').value,
      resgateAnimal: c.querySelector('#m-fEmerResgateAnimal').value,
      resgateAnimalOutro: c.querySelector('#m-fEmerResgateOutro').value,
      resgateStatus: resgateStatus.get(),
      eventoAmbiental: c.querySelector('#m-fEmerEventoAmbiental').value,
      eventoAmbientalOutro: c.querySelector('#m-fEmerEventoOutro').value,
      incendio: c.querySelector('#m-fEmerIncendio').value,
      incendioOutro: c.querySelector('#m-fEmerIncendioOutro').value,
      danosMateriais: c.querySelector('#m-fEmerDanosMateriais').value,
      comentario: c.querySelector('#m-fEmerComentario').value
    });
  }

  if(key === 'avaliacao'){
    const tiposState = [];
    c.querySelectorAll('#m-avaliacaoTipos .chip').forEach(chip=>{
      chip.addEventListener('click', ()=>{
        chip.classList.toggle('selected');
        const v = chip.dataset.value;
        const idx = tiposState.indexOf(v);
        if(chip.classList.contains('selected') && idx === -1) tiposState.push(v);
        if(!chip.classList.contains('selected') && idx > -1) tiposState.splice(idx,1);
      });
    });
    const alterado = wireAlterBox(c, 'm-avaliacaoAlteradoBox', v => v === 'Alterado');
    const status = wireChipGroup(c, 'avaliacaoStatus', v => alterado.toggle(v));
    const hor = wireHorario(c, 'm-fAvaliacaoInicio', 'm-fAvaliacaoTermino', 'm-fAvaliacaoDuracao');

    return ()=>({
      ...hor(),
      tipos: tiposState.slice(),
      local: c.querySelector('#m-fAvaliacaoLocal').value,
      status: status.get(),
      desc: c.querySelector('#m-fAvaliacaoDesc').value
    });
  }

  if(key === 'glp'){
    const acao = wireChipGroup(c, 'glpAcao');
    const hor = wireHorario(c, 'm-fGlpInicio', 'm-fGlpTermino', 'm-fGlpDuracao');
    return ()=>({
      acao: acao.get(),
      tag: c.querySelector('#m-fGlpTag').value,
      ...hor()
    });
  }

  if(key === 'fonte_radioativa'){
    const acao = wireChipGroup(c, 'fonteAcao');
    const hor = wireHorario(c, 'm-fFonteInicio', 'm-fFonteTermino', 'm-fFonteDuracao');
    return ()=>({
      acao: acao.get(),
      tag: c.querySelector('#m-fFonteTag').value,
      ...hor(),
      local: c.querySelector('#m-fFonteLocal').value
    });
  }

  if(key === 'inspecao_mensal'){
    popularSelect(c.querySelector('#m-fInspecaoTipo'), OPCOES_INSPECAO_MENSAL);
    const area = c.querySelector('#m-fInspecaoArea');
    const depto = c.querySelector('#m-fInspecaoDepartamento');
    popularSelect(area, OPCOES_AREAS);
        area.addEventListener('change', ()=>{
      const lista = DEPARTAMENTOS_POR_AREA[area.value] || [];
      depto.innerHTML = '<option value="">Selecione</option>';
      popularSelect(depto, lista);
      depto.disabled = lista.length === 0;
    });
    const ev = wireEvidencia(c, 'm-fInspecaoEvidencia', 'm-fInspecaoEvidenciaLabel');
    const evDepois = wireEvidencia(c, 'm-fInspecaoEvidenciaDepois', 'm-fInspecaoEvidenciaDepoisLabel',
      f => { evidenciaDepoisArquivoAtual = f; });
    const tipoSel = c.querySelector('#m-fInspecaoTipo');
    const blocoDepois = c.querySelector('#m-inspecaoDepoisWrap');
    const atualizarFotos = ()=>{
      const exige = TIPOS_INSPECAO_ANTES_DEPOIS.includes(tipoSel.value);
      blocoDepois.style.display = exige ? 'block' : 'none';
      c.querySelector('#m-fInspecaoEvidenciaLabel').textContent =
        exige ? 'Foto antes' : 'Tirar foto ou anexar da galeria';
    };
    tipoSel.addEventListener('change', atualizarFotos);
    atualizarFotos();
    const hor = wireHorario(c, 'm-fInspecaoInicio', 'm-fInspecaoTermino', 'm-fInspecaoDuracao');
    return ()=>({
      tipoInspecao: c.querySelector('#m-fInspecaoTipo').value,
      area: area.value,
      departamento: depto.value,
      localTexto: c.querySelector('#m-fInspecaoLocalTexto').value,
      ...hor(),
      comentario: c.querySelector('#m-fInspecaoComentario').value,
      evidenciaNome: ev.get()
    });
  }

  if(key === 'trabalho_quente'){
    const hor = wireHorario(c, 'm-fTaqInicio', 'm-fTaqTermino', 'm-fTaqDuracao');
    return ()=>({
      ...hor(),
      tag: c.querySelector('#m-fTaqTag').value,
      local: c.querySelector('#m-fTaqLocal').value
    });
  }

  if(key === 'treinamento'){
    const tipo = wireChipGroup(c, 'treinamentoTipo');
    c.querySelector('.status-toggle[data-group="treinamentoTipo"] .chip').click();
    const ev = wireEvidencia(c, 'm-fTreinamentoEvidencia', 'm-fTreinamentoEvidenciaLabel');
    const hor = wireHorario(c, 'm-fTreinamentoInicio', 'm-fTreinamentoTermino', 'm-fTreinamentoDuracao');
    return ()=>({
      tipo: tipo.get(),
      tema: c.querySelector('#m-fTreinamentoTema').value,
      ...hor(),
      evidenciaNome: ev.get()
    });
  }

  if(key === 'simulado'){
    popularSelect(c.querySelector('#m-fSimuladoArea'), OPCOES_AREAS);
    const ini = c.querySelector('#m-fSimuladoInicio');
    const fim = c.querySelector('#m-fSimuladoTermino');
    const dur = c.querySelector('#m-fSimuladoDuracao');
    const calcularDuracao = ()=>{
      if(!ini.value || !fim.value){ dur.value = ''; return; }
      const [h1, m1] = ini.value.split(':').map(Number);
      const [h2, m2] = fim.value.split(':').map(Number);
      let min = (h2 * 60 + m2) - (h1 * 60 + m1);
      if(min < 0) min += 24 * 60; // passou da meia-noite
      dur.value = String(Math.floor(min / 60)).padStart(2, '0') + ':' + String(min % 60).padStart(2, '0');
    };
    ini.addEventListener('input', calcularDuracao);
    fim.addEventListener('input', calcularDuracao);
    const ev = wireEvidencia(c, 'm-fSimuladoEvidencia', 'm-fSimuladoEvidenciaLabel');
    return ()=>({
      area: c.querySelector('#m-fSimuladoArea').value,
      cenario: c.querySelector('#m-fSimuladoCenario').value,
      inicio: ini.value,
      termino: fim.value,
      duracao: dur.value,
      evidenciaNome: ev.get()
    });
  }

  if(key === 'caminhoes_combate'){
    const abtDesc = wireAlterBox(c, 'm-abtDescBox', v => v === 'Não Conformidade');
    const abt = wireChipGroup(c, 'abtStatus', v => abtDesc.toggle(v));
    const aarDesc = wireAlterBox(c, 'm-aarDescBox', v => v === 'Não Conformidade');
    const aar = wireChipGroup(c, 'aarStatus', v => aarDesc.toggle(v));
    const hor = wireHorario(c, 'm-fCaminhoesInicio', 'm-fCaminhoesTermino', 'm-fCaminhoesDuracao');

    const aguaSlider = c.querySelector('#m-fCcAgua');
    const aguaLabel = c.querySelector('#m-valCcAgua');
    aguaSlider.addEventListener('input', ()=>{ aguaLabel.textContent = aguaSlider.value + '%'; });
    const combSlider = c.querySelector('#m-fCcComb');
    const combLabel = c.querySelector('#m-valCcComb');
    combSlider.addEventListener('input', ()=>{ combLabel.textContent = combSlider.value + '%'; });
    const aarCombSlider = c.querySelector('#m-fCcAarComb');
    const aarCombLabel = c.querySelector('#m-valCcAarComb');
    aarCombSlider.addEventListener('input', ()=>{ aarCombLabel.textContent = aarCombSlider.value + '%'; });

    return ()=>({
      ...hor(),
      abt: abt.get(),
      abtDesc: c.querySelector('#m-fAbtDesc').value,
      agua: Number(aguaSlider.value),
      combustivel: Number(combSlider.value),
      aar: aar.get(),
      aarDesc: c.querySelector('#m-fAarDesc').value,
      aarCombustivel: Number(aarCombSlider.value)
    });
  }

  return ()=>({});
}

// ===== FINALIZAR DIÁRIO =====
let finalizandoDiario = false;
const btnFinalizarDiario = document.getElementById('btnFinalizarDiario');

function popularDuplaEquipes(){
  const sel = document.getElementById('duplaEquipeSelect');
  const equipes = [...new Set(STAFF.map(p => p.empresa))]
    .filter(e => !['ADM', 'GESTAO'].includes(equipeSemAcento(e)))
    .sort();
  sel.innerHTML = '<option value="">Selecione</option>' +
    equipes.map(e => `<option value="${painelEsc(e)}">${painelEsc(e)}</option>`).join('');
  document.getElementById('duplaSelect').innerHTML = '<option value="">Selecione a equipe primeiro</option>';
}
document.getElementById('duplaEquipeSelect').addEventListener('change', ()=>{
  const eq = document.getElementById('duplaEquipeSelect').value;
  const sel = document.getElementById('duplaSelect');
  const pessoas = eq
    ? STAFF.filter(p => p.empresa === eq && nomeNormalizado(p.nome) !== nomeNormalizado(usuario))
    : [];
  sel.innerHTML = '<option value="">Selecione</option>' +
    pessoas.map(p => `<option value="${painelEsc(p.nome)}">${painelEsc(p.nome)}</option>`).join('');
});

function abrirModalDupla(){
  document.getElementById('duplaSelectWrap').style.display = 'none';
  document.getElementById('duplaNao').classList.add('selected');
  document.getElementById('duplaSim').classList.remove('selected');
  popularDuplaEquipes();
  document.getElementById('modalDupla').style.display = 'flex';
}
function fecharModalDupla(){
  document.getElementById('modalDupla').style.display = 'none';
}

btnFinalizarDiario.addEventListener('click', ()=>{
  if(finalizandoDiario) return;
  if(!diarioAtual){
    showToast('Nenhum diário aberto. Selecione a equipe do turno.', true);
    return;
  }
  if(diarioAtual.finalizado_em){
    showToast('Este diário já foi finalizado.', true);
    return;
  }
  if(!turnoPeriodo.value){
    showToast('Selecione o turno (Diurno ou Noturno) antes de finalizar.', true);
    return;
  }
  abrirModalDupla();
});

document.getElementById('duplaNao').addEventListener('click', ()=>{
  document.getElementById('duplaNao').classList.add('selected');
  document.getElementById('duplaSim').classList.remove('selected');
  document.getElementById('duplaSelectWrap').style.display = 'none';
});
document.getElementById('duplaSim').addEventListener('click', ()=>{
  document.getElementById('duplaSim').classList.add('selected');
  document.getElementById('duplaNao').classList.remove('selected');
  document.getElementById('duplaSelectWrap').style.display = 'block';
});
document.getElementById('duplaCancelar').addEventListener('click', fecharModalDupla);

document.getElementById('duplaConfirmar').addEventListener('click', async ()=>{
  const emDupla = document.getElementById('duplaSim').classList.contains('selected');
  const dupla = emDupla ? document.getElementById('duplaSelect').value : '';
  if(emDupla && !dupla){
    showToast('Escolha o colaborador da dupla.', true);
    return;
  }
  fecharModalDupla();
  await finalizarDiario(dupla);
});

async function finalizarDiario(dupla){
  if(finalizandoDiario) return;
  finalizandoDiario = true;
  btnFinalizarDiario.disabled = true;
  const textoOriginal = btnFinalizarDiario.textContent;
  btnFinalizarDiario.textContent = 'Finalizando...';
  const avisoDemora = setTimeout(()=>mostrarCarregando('Finalizando diário...'), 500);
  try{
    const resp = await apiPost('diario/' + diarioAtual.id + '/finalizar/', { dupla: dupla });
    diarioAtual = resp.diario;
    turnoEquipe.value = diarioAtual.equipe;
    atualizarBadgeStatusDiario(diarioAtual);
    showToast('Diário finalizado com sucesso.');
  }catch(err){
    showToast('Erro ao finalizar: ' + err.message, true);
  }finally{
    clearTimeout(avisoDemora);
    esconderCarregando();
    finalizandoDiario = false;
    btnFinalizarDiario.textContent = textoOriginal;
    if(diarioAtual) atualizarBadgeStatusDiario(diarioAtual);
    else btnFinalizarDiario.disabled = false;
  }
}

// ===== NAVEGAÇÃO ENTRE VIEWS =====
const views = { painel:'view-painel', novo:'view-novo', historico:'view-historico' };
const titles = {
  painel: ['Painel geral', 'Visão consolidada da prontidão da unidade'],
  novo: ['Novo diário', 'Registro de turno — ' + (usuarioLabel || '')],
  historico: ['Histórico', 'Diários registrados para consulta e auditoria']
};

function goTo(view){
  if(!VIEWS_PERMITIDAS.includes(view)) view = VIEWS_PERMITIDAS[0];
  Object.values(views).forEach(id => document.getElementById(id).classList.remove('active'));
  document.getElementById(views[view]).classList.add('active');
  document.querySelectorAll('.nav-item[data-view]').forEach(b=>b.classList.remove('active'));
  document.querySelectorAll('.nav-item[data-view="'+view+'"]').forEach(b=>b.classList.add('active'));
  document.getElementById('pageTitle').textContent = titles[view][0];
  const sub = document.getElementById('pageSubtitle');
  if(view === 'novo'){
        sub.innerHTML = painelEsc(titles[view][1]) +
      '<br><span style="display:inline-flex;align-items:center;gap:8px;margin-top:8px;padding:6px 16px;border-radius:8px;background:var(--tint-amber-bg, rgba(255,140,60,.15));border-left:3px solid var(--tint-amber-text, #ff9a4d);font-size:18px;font-weight:700;">Duração do bombeiro em atividade: <b id="tempoTotalTurno" style="font-variant-numeric:tabular-nums;">00:00:00</b></span>';
  }else{
    sub.textContent = titles[view][1];
  }
  if(view === 'novo') abrirOuCarregarDiario();
  if(view === 'historico') carregarHistorico();
  if(view === 'painel') iniciarPainel();
}
document.querySelectorAll('.nav-item[data-view]').forEach(btn=>{
  btn.addEventListener('click', ()=> goTo(btn.dataset.view));
});

// ===== HISTÓRICO (via API) =====
let diariosHistorico = [];

async function carregarHistorico(){
  try{
    const resp = await apiGet('diarios/?nome=' + encodeURIComponent(usuario) + '&equipe=' + encodeURIComponent(usuarioEmpresa));
    diariosHistorico = resp.diarios;
    renderHistorico();
  }catch(err){
    showToast('Erro ao carregar histórico: ' + err.message, true);
  }
}

function rondasDoDiario(diario){
  return diario.ocorrencias.filter(o => o.modulo === 'ronda');
}

function rondasColetivasDoDia(dataISO){
  return diariosHistorico
    .filter(d => d.data === dataISO)
    .reduce((total, d) => total + rondasDoDiario(d).length, 0);
}

function rtiMedioDoDiario(diario){
  const rtis = rondasDoDiario(diario).map(o => o.dados.rti).filter(v => typeof v === 'number');
  if(!rtis.length) return 0;
  return Math.round(rtis.reduce((a,b)=>a+b,0) / rtis.length);
}

function bombasComAtencaoDoDiario(diario){
  let count = 0;
  rondasDoDiario(diario).forEach(o=>{
    Object.values(o.dados.bombas || {}).forEach(status=>{
      if(status && status !== 'Automático') count++;
    });
  });
  return count;
}

function duracaoEmSegundos(txt){
  if(!txt) return 0;
  const partes = String(txt).split(':').map(Number);
  if(partes.some(isNaN)) return 0;
  const [h=0, m=0, s=0] = partes;
  return h*3600 + m*60 + s;
}

function formatarDuracao(seg, comSegundos=false){
  const h = Math.floor(seg/3600), m = Math.floor((seg%3600)/60), s = seg%60;
  const base = String(h).padStart(2,'0') + ':' + String(m).padStart(2,'0');
  return comSegundos ? base + ':' + String(s).padStart(2,'0') : base;
}

function duracaoHumana(seg){
  const h = Math.floor(seg / 3600), m = Math.floor((seg % 3600) / 60);
  const partes = [];
  if(h) partes.push(h + (h === 1 ? ' hora' : ' horas'));
  if(m || !h) partes.push(m + (m === 1 ? ' minuto' : ' minutos'));
  return partes.join(' e ');
}

function somarDuracao(lista, comSegundos=false){
  return formatarDuracao(lista.reduce((t,x)=>t+duracaoEmSegundos(x),0), comSegundos);
}

function atividadesDoDiario(diario){
  const contagem = {};
  const duracoes = {};
  diario.ocorrencias.forEach(o=>{
    contagem[o.modulo] = (contagem[o.modulo] || 0) + 1;
    (duracoes[o.modulo] = duracoes[o.modulo] || []).push((o.dados || {}).duracao);
  });
  return MODULOS
    .filter(m => contagem[m.key])
    .map(m => {
      const qtd = contagem[m.key] > 1 ? ' ×' + contagem[m.key] : '';
      const total = somarDuracao(duracoes[m.key], true);
      const dur = total !== '00:00' ? ' · ' + total : '';
      return m.label + qtd + dur;
    });
}

['historicoFiltroData','historicoFiltroNome'].forEach(id=>{ const el=document.getElementById(id); if(el) el.addEventListener('input', renderHistorico); });
 document.getElementById('historicoLimparFiltros').addEventListener('click', ()=>{ document.getElementById('historicoFiltroData').value=''; document.getElementById('historicoFiltroNome').value=''; renderHistorico(); });
if(!ehGestao){ const campoNome = document.getElementById('historicoFiltroNome'); if(campoNome) campoNome.closest('div').style.display = 'none'; }

function marcarCamposVazios(){
  document.querySelectorAll('#moduloModalCorpo input[type="time"]').forEach(el=>{
    if(!el.value){
      el.style.border = '2px solid #e5484d';
      el.style.outline = 'none';
      el.addEventListener('input', ()=>{ el.style.border = ''; }, { once: true });
    }
  });
}

function avisarHorario(){
  if(document.getElementById('avisoHorario')) return;
  document.body.insertAdjacentHTML('beforeend', ` 
    <div id="avisoHorario" style="position:fixed;inset:0;z-index:10000;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.55);">
      <div class="card" style="width:min(400px,90vw);margin:0;text-align:center;">
        <div style="font-size:40px;line-height:1;margin-bottom:10px;">⏰</div>
        <h2 style="margin:0 0 8px;">Faltam horários</h2>
        <p class="card-sub" style="margin:0 0 18px;">Preencha o <b>início</b> e o <b>término</b> do módulo antes de confirmar.</p>
        <button type="button" class="btn btn-primary" onclick="document.getElementById('avisoHorario').remove()">Entendi</button>
      </div>
    </div>`);
}

function renderHistorico(){
  const body = document.getElementById('historicoBody');
  const empty = document.getElementById('historicoEmpty');
  body.innerHTML = '';

  const filtroData = (document.getElementById('historicoFiltroData') || {}).value || '';
  const filtroNome = ((document.getElementById('historicoFiltroNome') || {}).value || '').trim();
  const listaFiltrada = diariosHistorico.filter(d =>
    (!filtroData || d.data === filtroData) &&
    (!filtroNome || nomeNormalizado(d.nome).includes(nomeNormalizado(filtroNome)) || nomeNormalizado(d.dupla).includes(nomeNormalizado(filtroNome)))
  );
  if(!listaFiltrada.length){
    empty.style.display = 'block';
    return;
  }
  empty.style.display = 'none';

  const diariosExibidos = [];
  listaFiltrada.forEach(d=>{
    diariosExibidos.push({ d, comoDupla: false });

  });
  diariosExibidos.forEach(({ d, comoDupla })=>{
    const totalColetivo = (d.rondas_dia !== undefined) ? d.rondas_dia : rondasColetivasDoDia(d.data);
    const rondaClasse = totalColetivo >= 3 ? 'badge-ok' : 'badge-warn';
    const atividades = atividadesDoDiario(d);
    const emDupla = !!d.dupla;
    const nomeExibido = comoDupla ? d.dupla : ((emDupla && nomeNormalizado(d.dupla) === nomeNormalizado(usuario)) ? usuario : d.nome);
    body.insertAdjacentHTML('beforeend', `
      <tr>
        <td>${formatDateBR(d.data)}</td>
        <td>${painelEsc(nomeBonito(nomeExibido))}${emDupla ? (ehGestao ? ' <span class="badge badge-ok">Em dupla</span>' : ' <span class="badge badge-ok">Em dupla</span>') : ''}</td>
        <td>${painelEsc(d.equipe)}</td>
        <td style="text-align:center">${somarDuracao(d.ocorrencias.map(o => (o.dados || {}).duracao))}</td>
        <td>${bombasComAtencaoDoDiario(d)}</td>
        <td>${atividades.join(', ') || '—'}</td>
        <td><button type="button" class="expand-toggle" data-expand-id="${d.id}${comoDupla ? '_d' : ''}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 9l6 6 6-6"/></svg></button></td>
        <td><button type="button" class="row-delete" title="Excluir diário" onclick="excluirDiarioHistorico(${d.id})"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m3 0l-1 14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2L4 6h16z"/></svg></button></td>
      </tr>
      <tr class="detail-row" id="detailRow_${d.id}${comoDupla ? '_d' : ''}">
        <td colspan="8"><div class="detail-wrap">${renderDetalheOcorrencias(d)}</div></td>
      </tr>
    `);
  });

  body.querySelectorAll('[data-expand-id]').forEach(btn=>{
    btn.addEventListener('click', ()=>{
      const row = document.getElementById('detailRow_' + btn.dataset.expandId);
      row.classList.toggle('show');
      btn.classList.toggle('open');
    });
  });
}

const CAMPO_LABELS = {
  tema: 'Tema',
  evidenciaNome: 'Evidência',
  local: 'Local',
  comentario: 'Comentário',
  inicio: 'Início',
  termino: 'Término',
  tag: 'Tag',
  placa: 'Placa',
  litros: 'Litros',
  checklist: 'Checklist',
  abastecimento: 'Abasteceu?',
  rti: 'Nível da R.T.I',
  horario: 'Horário',
  chegada: 'Horário de chegada',
  saida: 'Horário de saída',
  aph: 'APH',
  traumaMembro: 'Membro do trauma',
  resgateAnimal: 'Espécie (resgate)',
  resgateAnimalOutro: 'Espécie (outro)',
  resgateStatus: 'Situação do resgate',
  eventoAmbiental: 'Evento ambiental',
  eventoAmbientalOutro: 'Evento ambiental (outro)',
  incendio: 'Incêndio',
  incendioOutro: 'Incêndio (outro)',
  danosMateriais: 'Danos materiais',
  tipos: 'Tipos de avaliação',
  status: 'Status',
  desc: 'Descrição',
  acao: 'Ação',
  abt: 'ABT',
  abtDesc: 'Não conformidade (ABT)',
  aar: 'AAR',
  aarDesc: 'Não conformidade (AAR)',
  agua: 'Nível da água',
  combustivel: 'Combustível',
  tipo: 'Tipo',
  tipoInspecao: 'Tipo de inspeção',
  area: 'Área',
  localTexto: 'Local',
  cenario: 'Cenário',
  duracao: 'Duração',
  departamento: 'Departamento',
  aarCombustivel: 'Combustível (AAR)',
};

function formatarValorCampo(v){
  if(Array.isArray(v)) return v.join(', ');
  if(v === true) return 'Sim';
  if(v === false) return 'Não';
  return v;
}

function bombasAlteradasTexto(bombas){
  if(!bombas) return null;
  const alteradas = Object.entries(bombas).filter(([,st]) => st && st !== 'Automático');
  if(!alteradas.length) return null;
  return alteradas.map(([nome, st]) => nome + ' (' + st + ')').join(', ');
}

function urlEvidencia(caminho){
  if(!caminho) return null;
  if(/^https?:\/\//.test(caminho)) return caminho;
  const base = API_BASE.replace(/api\/?$/, '');
  return base + caminho.replace(/^\//, '');
}

function renderDetalheOcorrencias(diario){
  if(!diario.ocorrencias.length){
    return '<p class="detail-empty">Nenhum módulo registrado neste diário.</p>';
  }
  const resumoDupla = diario.dupla
    ? '<div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin:0 0 14px;padding:12px 16px;border-radius:12px;background:rgba(229,83,61,.12);border:1px solid rgba(229,83,61,.45);border-left:4px solid #e5533d;font-size:14px;"><span style="text-transform:uppercase;letter-spacing:.06em;font-size:11px;font-weight:700;opacity:.7;">Em dupla com</span><b style="font-size:15px;">' + painelEsc(nomeBonito(diario.dupla)) + '</b><span style="margin-left:auto;display:inline-flex;align-items:center;gap:6px;padding:5px 14px;border-radius:999px;background:#e5533d;color:#fff;font-weight:700;font-variant-numeric:tabular-nums;font-size:14px;">Duração total ' + somarDuracao(diario.ocorrencias.map(o => (o.dados || {}).duracao)) + '</span></div>'
    : '';

  const cards = diario.ocorrencias.map(o=>{
    const linhas = [];
    const ORDEM_CAMPOS = ['inicio','chegada','termino','saida','duracao'];
    Object.entries(o.dados)
      .sort(([a],[b])=>{ const ia=ORDEM_CAMPOS.indexOf(a), ib=ORDEM_CAMPOS.indexOf(b); return (ia<0?99:ia)-(ib<0?99:ib); })
      .forEach(([k, v])=>{
      if(k === 'evidenciaNome' && o.evidencia_url) return;
      if(k === 'bombas'){
        const texto = bombasAlteradasTexto(v);
        linhas.push('<div class="dm-row"><b>Bombas alteradas:</b> ' + painelEsc(texto || 'Nenhuma') + '</div>');
        return;
      }
      if(v === null || v === undefined || v === '') return;
      const label = CAMPO_LABELS[k] || k;
      linhas.push('<div class="dm-row"><b>' + painelEsc(label) + ':</b> ' + painelEsc(formatarValorCampo(v)) + '</div>');
    });
    const urlEv = urlEvidencia(o.evidencia_url);
    if(urlEv){
      const urlSegura = painelEsc(urlEv);
      linhas.push('<div class="dm-row"><a href="' + urlSegura + '" target="_blank" rel="noopener"><img class="dm-thumb" src="' + urlSegura + '" alt="Evidência" loading="lazy"></a></div>');
    }
    const urlEvDepois = urlEvidencia(o.evidencia_depois_url);
    if(urlEvDepois){
      const u = painelEsc(urlEvDepois);
      linhas.push('<div class="dm-row"><b>Depois:</b> <a href="' + u + '" target="_blank" rel="noopener"><img class="dm-thumb" src="' + u + '" alt="Evidência depois" loading="lazy"></a></div>');
    }
    return '<div class="detail-mod"><h4>' + painelEsc(o.modulo_label) + ' · ' + formatarHoraCurta(o.criado_em) + '</h4>' + (linhas.join('') || '<div class="dm-row">—</div>') + '</div>';
  }).join('');
  return resumoDupla + '<div class="detail-grid">' + cards + '</div>';
}

async function excluirDiarioHistorico(id){
  if(!confirm('Excluir este diário e todos os registros dele? Essa ação não pode ser desfeita.')) return;
  try{
    await apiPost('diario/' + id + '/excluir/', {});
    showToast('Diário excluído.');
    carregarHistorico();
  }catch(err){
    showToast('Erro ao excluir: ' + err.message, true);
  }
}

// ===== PAINEL GERAL (estatísticas por período) =====
const PAINEL_EQUIPES = ['ADM','ALPHA', 'BRAVO', 'CHARLIE', 'DELTA', 'ESTRUTURA'];

const PAINEL_MODULOS = [
  {key:'dds', rotulo:'DDS', icone:'<path d="M12 3l7 3v5c0 5-3.5 8-7 10-3.5-2-7-5-7-10V6z"/>'},
  {key:'ronda', rotulo:'Ronda', icone:'<circle cx="12" cy="5" r="2"/><path d="M12 8v6l-3 6M12 14l3 6M8 11l4-3 4 3"/>'},
  {key:'vtr', rotulo:'VTR', icone:'<path d="M3 7h11v9H3zM14 10h4l3 3v3h-7"/><circle cx="7" cy="18" r="1.5"/><circle cx="17" cy="18" r="1.5"/>'},
  {key:'emergencia', rotulo:'Emergência', icone:'<path d="M12 3l9 16H3z"/><path d="M12 10v4M12 17h.01"/>'},
  {key:'avaliacao', rotulo:'Avaliação', icone:'<rect x="6" y="4" width="12" height="17" rx="2"/><path d="M9 4h6v3H9zM9 13l2 2 4-4"/>'},
  {key:'glp', rotulo:'Batedor GLP', icone:'<path d="M12 3c1 4 5 5 5 10a5 5 0 01-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-6 1-9z"/>'},
  {key:'fonte_radioativa', rotulo:'Fonte radioativa', icone:'<circle cx="12" cy="12" r="2"/><path d="M12 3a9 9 0 019 9M12 3a9 9 0 00-9 9M12 21a9 9 0 009-9M12 21a9 9 0 01-9-9"/>'},
  {key:'inspecao_mensal', rotulo:'Inspeção', icone:'<rect x="4" y="5" width="16" height="16" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>'},
  {key:'trabalho_quente', rotulo:'Trab. a quente', icone:'<path d="M10 14V5a2 2 0 014 0v9a4 4 0 11-4 0z"/>'},
  {key:'treinamento', rotulo:'Treinamento', icone:'<path d="M2 9l10-5 10 5-10 5zM6 11v5c3 2 9 2 12 0v-5"/>'},
  {key:'simulado', rotulo:'Simulado', icone:'<path d="M5 21V4M5 4h12l-2 4 2 4H5"/>'},
  {key:'caminhoes_combate', rotulo:'Caminhões', icone:'<path d="M3 7h11v9H3zM14 10h4l3 3v3h-7"/><circle cx="7" cy="18" r="1.5"/><circle cx="17" cy="18" r="1.5"/>'}
];

let painelDados = null;
let painelEquipeSel = null;

function painelEsc(t){
  return String(t).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}

function painelNomeEquipe(eq){
  return eq.charAt(0) + eq.slice(1).toLowerCase();
}

function painelNomeColab(nome){
  return (typeof nomeParaLabel === 'function') ? nomeParaLabel(nome) : nome;
}

function painelEscala(max){
  if(!max) return {passo: 1, seg: 4};
  const alvo = max * 1.15;
  for(let p = 1; ; p *= 10){
    for(const m of [1, 2, 5]){
      const passo = p * m;
      const seg = Math.ceil(alvo / passo);
      if(seg <= 5) return {passo: passo, seg: Math.max(seg, 2)};
    }
  }
}

function painelBarrasHtml(itens, opts){
  opts = opts || {};
  if(!itens.length) return '<div class="barra-vazio">Sem registros no período.</div>';
  const max = Math.max.apply(null, itens.map(i => i.valor));
  const esc = painelEscala(max);
  const topo = esc.passo * esc.seg;

  const linhas = itens.map(i=>{
    const pct = (i.valor / topo) * 100;
    let cls = 'barra-linha';
    if(opts.clicavel) cls += ' clicavel';
    if(opts.selecionada) cls += (i.chave === opts.selecionada) ? ' ativa' : ' apagada';
    return `
      <div class="${cls}" data-chave="${painelEsc(i.chave || '')}" title="${painelEsc(i.titulo || i.rotulo)}">
        <span class="barra-nome">${painelEsc(i.rotulo)}</span>
        <span class="barra-area" style="--seg:${esc.seg}">
          <span class="barra-fill" style="width:${pct}%"></span>
          <span class="barra-valor">${i.valor}</span>
        </span>
      </div>`;
  }).join('');

  let marcas = '';
  for(let k = 0; k <= esc.seg; k++){
    marcas += `<span style="left:${(k / esc.seg) * 100}%">${k * esc.passo}</span>`;
  }

  return `
    <div class="grafico ${opts.tom ? 'tom-' + opts.tom : ''}">
      ${linhas}
      <div class="eixo-linha">
        <span class="barra-nome"></span>
        <span class="eixo-marcas">${marcas}</span>
      </div>
    </div>`;
}

function painelColunasHtml(itens, opts){
  opts = opts || {};
  if(!itens.length) return '<div class="barra-vazio">Sem registros no período.</div>';
  const max = Math.max.apply(null, itens.map(i => i.valor));
  const esc = painelEscala(max);
  const topo = esc.passo * esc.seg;

  let grade = '';
  for(let k = 0; k <= esc.seg; k++){
    grade += `<span class="gv-tick" style="bottom:${(k / esc.seg) * 100}%"><i>${k * esc.passo}</i></span>`;
  }

  const colunas = itens.map(i=>{
    const pct = (i.valor / topo) * 100;
    let cls = 'gv-col';
    if(opts.clicavel) cls += ' clicavel';
    if(opts.selecionada) cls += (i.chave === opts.selecionada) ? ' ativa' : ' apagada';
    return `
      <div class="${cls}" data-chave="${painelEsc(i.chave || '')}" title="${painelEsc(i.titulo || i.rotulo)}">
        <div class="gv-area">
          <span class="gv-valor">${i.valor}</span>
          <span class="gv-barra" style="height:${pct}%"></span>
        </div>
        <span class="gv-rotulo">${painelEsc(i.rotulo)}</span>
      </div>`;
  }).join('');

  const extra = (opts.tom ? ' tom-' + opts.tom : '') + (opts.rolar ? ' gv-rolar' : '');
  return `
    <div class="gv${extra}">
      <div class="gv-grade">${grade}</div>
      <div class="gv-colunas">${colunas}</div>
    </div>`;
}

function painelPorEquipe(lista){
  const mapa = {};
  lista.forEach(x => { mapa[x.equipe] = x.total; });
  return PAINEL_EQUIPES.map(eq => ({
    chave: eq,
    rotulo: painelNomeEquipe(eq),
    valor: mapa[eq] || 0
  }));
}

function painelColabItens(){
  const lista = painelDados.diarios_por_colaborador;
  let itens;
  if(painelEquipeSel){
    itens = lista
      .filter(c => c.equipe === painelEquipeSel)
      .map(c => ({rotulo: painelNomeColab(c.nome), titulo: c.nome, valor: c.total}));
  } else {
    const soma = {};
    lista.forEach(c => { soma[c.nome] = (soma[c.nome] || 0) + c.total; });
    itens = Object.keys(soma).map(n => ({rotulo: painelNomeColab(n), titulo: n, valor: soma[n]}));
  }
  return itens.sort((a, b) => b.valor - a.valor);
}

function desenharPainelModulos(){
  document.getElementById('painelModulos').innerHTML = PAINEL_MODULOS.map(m => `
    <div class="pm-item">
      <span class="pm-icone">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${m.icone}</svg>
      </span>
      <div class="pm-valor">${painelDados.modulos[m.key] || 0}</div>
      <div class="pm-nome">${m.rotulo}</div>
    </div>`).join('');
}

function desenharPainelEquipes(){
  document.getElementById('graficoEquipes').innerHTML = painelColunasHtml(
    painelPorEquipe(painelDados.diarios_por_equipe),
    {clicavel: true, selecionada: painelEquipeSel}
  );
}

function desenharPainelColab(){
  document.getElementById('colabTitulo').textContent = painelEquipeSel
    ? 'Diários por colaborador — equipe ' + painelNomeEquipe(painelEquipeSel)
    : 'Diários por colaborador — todas as equipes';
  document.getElementById('painelLimparEquipe').hidden = !painelEquipeSel;
  document.getElementById('graficoColab').innerHTML = painelColunasHtml(painelColabItens(), {rolar: true});
}

function desenharPainelRondas(){
  document.getElementById('graficoRondas').innerHTML = painelColunasHtml(
    painelPorEquipe(painelDados.rondas_por_equipe),
    {tom: 'moss'}
  );
}
function desenharPainel(){
  desenharPainelModulos();
  desenharPainelEquipes();
  desenharPainelColab();
  desenharPainelRondas();
}

async function carregarPainel(){
  const ini = document.getElementById('painelInicio').value;
  const fim = document.getElementById('painelFim').value;
  if(!ini || !fim){
    showToast('Informe a data inicial e a final.', true);
    return;
  }
  if(ini > fim){
    showToast('A data inicial não pode ser maior que a final.', true);
    return;
  }
  try{
    painelDados = await apiGet('estatisticas/?inicio=' + encodeURIComponent(ini) + '&fim=' + encodeURIComponent(fim));
    painelEquipeSel = null;
    desenharPainel();
    localStorage.setItem('db_painel_data_inicio', ini);
    localStorage.setItem('db_painel_data_fim', fim);
  }catch(err){
    showToast('Erro ao carregar o painel: ' + err.message, true);
  }
}

function iniciarPainel(){
  const ini = document.getElementById('painelInicio');
  const fim = document.getElementById('painelFim');
  const salvoIni = localStorage.getItem('db_painel_data_inicio');
  const salvoFim = localStorage.getItem('db_painel_data_fim');
  const hoje = hojeLocalISO();
  if(!ini.value) ini.value = salvoIni || hoje;
  if(!fim.value) fim.value = salvoFim || hoje;
  carregarPainel();
  verificarDicaFiltroEquipe();
}

function verificarDicaFiltroEquipe(){
  const chave = 'db_dica_equipe_vista_' + usuarioLabel;
  const dica = document.getElementById('dicaFiltroEquipe');
  if(!dica) return;
  dica.style.display = localStorage.getItem(chave) ? 'none' : 'flex';
}

document.getElementById('btnFecharDicaEquipe').addEventListener('click', ()=>{
  localStorage.setItem('db_dica_equipe_vista_' + usuarioLabel, '1');
  document.getElementById('dicaFiltroEquipe').style.display = 'none';
});

document.getElementById('painelAplicar').addEventListener('click', carregarPainel);

document.getElementById('painelLimparEquipe').addEventListener('click', ()=>{
  painelEquipeSel = null;
  desenharPainelEquipes();
  desenharPainelColab();
});

document.getElementById('graficoEquipes').addEventListener('click', e=>{
  const linha = e.target.closest('[data-chave]');
  if(!linha || !painelDados) return;
  const eq = linha.dataset.chave;
  painelEquipeSel = (painelEquipeSel === eq) ? null : eq;
  desenharPainelEquipes();
  desenharPainelColab();
});

// ===== INICIALIZAÇÃO =====
goTo('novo');

preSelecionarEquipe();

function wireHorario(c, idInicio, idTermino, idDuracao){
  const ini = c.querySelector('#' + idInicio);
  const fim = c.querySelector('#' + idTermino);
  const dur = c.querySelector('#' + idDuracao);
  const calcular = ()=>{
    if(!ini.value || !fim.value){ dur.value = ''; return; }
    const [h1, m1] = ini.value.split(':').map(Number);
    const [h2, m2] = fim.value.split(':').map(Number);
    let min = (h2 * 60 + m2) - (h1 * 60 + m1);
    if(min < 0) min += 24 * 60; // passou da meia-noite
    dur.value = String(Math.floor(min / 60)).padStart(2, '0') + ':' + String(min % 60).padStart(2, '0');
  };
  ini.addEventListener('input', calcular);
  fim.addEventListener('input', calcular);
  return {
    dados: ()=>({ inicio: ini.value, termino: fim.value, duracao: dur.value }),
    erro: ()=> !fim.value ? 'Informe o horário de término.' : null
  };
}
function wireHorario(c, idInicio, idTermino, idDuracao){
  const ini = c.querySelector('#' + idInicio);
  const fim = c.querySelector('#' + idTermino);
  const dur = c.querySelector('#' + idDuracao);
  const calcular = ()=>{
    if(!ini.value || !fim.value){ dur.value = ''; return; }
    const [h1, m1] = ini.value.split(':').map(Number);
    const [h2, m2] = fim.value.split(':').map(Number);
    let min = (h2 * 60 + m2) - (h1 * 60 + m1);
    if(min < 0) min += 24 * 60; // passou da meia-noite
    dur.value = String(Math.floor(min / 60)).padStart(2, '0') + ':' + String(min % 60).padStart(2, '0');
  };
  ini.addEventListener('input', calcular);
  fim.addEventListener('input', calcular);
  return ()=>({ inicio: ini.value, termino: fim.value, duracao: dur.value });
}
function mostrarCarregando(texto = 'Finalizando diário...'){
  if(document.getElementById('carregandoOverlay')) return;
  document.body.insertAdjacentHTML('beforeend', `
    <div id="carregandoOverlay" style="position:fixed;inset:0;z-index:9999;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;background:rgba(0,0,0,.6);backdrop-filter:blur(2px);color:#fff;font-weight:600;">
      <div style="width:42px;height:42px;border-radius:50%;border:4px solid rgba(255,255,255,.25);border-top-color:#fff;animation:carregandoGiro .8s linear infinite;"></div>
      <span>${painelEsc(texto)}</span>
      <style>@keyframes carregandoGiro{to{transform:rotate(360deg)}}</style>
    </div>`);
}

function esconderCarregando(){
  const el = document.getElementById('carregandoOverlay');
  if(el) el.remove();
}
// ===== CARREGAMENTO GLOBAL =====
function mostrarCarregando(texto = 'Carregando...'){
  if(document.getElementById('carregandoOverlay')) return;
  document.body.insertAdjacentHTML('beforeend', `
    <div id="carregandoOverlay" style="position:fixed;inset:0;z-index:9999;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;background:rgba(0,0,0,.6);backdrop-filter:blur(2px);color:#fff;font-weight:600;">
      <div style="width:42px;height:42px;border-radius:50%;border:4px solid rgba(255,255,255,.25);border-top-color:#fff;animation:carregandoGiro .8s linear infinite;"></div>
      <span>${painelEsc(texto)}</span>
      <style>@keyframes carregandoGiro{to{transform:rotate(360deg)}}</style>
    </div>`);
}
function esconderCarregando(){
  const el = document.getElementById('carregandoOverlay');
  if(el) el.remove();
}
let _reqPendentes = 0, _reqTimer = null;
function _reqInicio(){
  _reqPendentes++;
  if(_reqPendentes === 1) _reqTimer = setTimeout(()=>mostrarCarregando('Carregando...'), 400);
}
function _reqFim(){
  _reqPendentes = Math.max(0, _reqPendentes - 1);
  if(_reqPendentes === 0){
    clearTimeout(_reqTimer); _reqTimer = null;
    esconderCarregando();
  }
}
const _apiGetBase = apiGet;
apiGet = async (path)=>{ _reqInicio(); try{ return await _apiGetBase(path); } finally { _reqFim(); } };
const _apiPostBase = apiPost;
apiPost = async (path, corpo)=>{ _reqInicio(); try{ return await _apiPostBase(path, corpo); } finally { _reqFim(); } };
const _apiPostFormBase = apiPostForm;
apiPostForm = async (path, form)=>{ _reqInicio(); try{ return await _apiPostFormBase(path, form); } finally { _reqFim(); } };
function mostrarCarregandoAnimada(){}
function mostrarCarregando(texto = 'Carregando...'){
  if(document.getElementById('carregandoOverlay')) return;
  document.body.insertAdjacentHTML('beforeend', `
    <div id="carregandoOverlay" style="position:fixed;inset:0;z-index:9999;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:20px;background:rgba(10,10,10,.72);backdrop-filter:blur(6px);color:#fff;">
      <style>
        @keyframes dbGiro{to{transform:rotate(360deg)}}
        @keyframes dbPulso{0%,100%{transform:scale(1)}50%{transform:scale(1.08)}}
        @keyframes dbBarra{0%{transform:translateX(-100%)}100%{transform:translateX(350%)}}
        @keyframes dbPonto{0%,80%,100%{opacity:.25}40%{opacity:1}}
      </style>
      <div style="position:relative;width:86px;height:86px;display:flex;align-items:center;justify-content:center;">
        <div style="position:absolute;inset:0;border-radius:50%;border:3px solid rgba(255,255,255,.12);border-top-color:#e5533d;border-right-color:#e5533d;animation:dbGiro 1s cubic-bezier(.4,.1,.3,1) infinite;"></div>
        <div style="position:absolute;inset:12px;border-radius:50%;border:2px solid rgba(255,255,255,.08);border-bottom-color:rgba(255,255,255,.5);animation:dbGiro 1.6s linear infinite reverse;"></div>
        <div style="width:40px;height:40px;border-radius:10px;background:#e5533d;display:flex;align-items:center;justify-content:center;font-weight:800;animation:dbPulso 1.8s ease-in-out infinite;">DB</div>
      </div>
      <div style="font-weight:600;font-size:15px;display:flex;align-items:center;">
        <span>${painelEsc(texto)}</span>
        <span style="display:inline-flex;gap:3px;margin-left:6px;">
          <i style="width:4px;height:4px;border-radius:50%;background:#fff;animation:dbPonto 1.2s infinite;"></i>
          <i style="width:4px;height:4px;border-radius:50%;background:#fff;animation:dbPonto 1.2s .2s infinite;"></i>
          <i style="width:4px;height:4px;border-radius:50%;background:#fff;animation:dbPonto 1.2s .4s infinite;"></i>
        </span>
      </div>
      <div style="width:180px;height:3px;border-radius:3px;overflow:hidden;background:rgba(255,255,255,.12);">
        <div style="width:40%;height:100%;border-radius:3px;background:linear-gradient(90deg,transparent,#e5533d,transparent);animation:dbBarra 1.4s ease-in-out infinite;"></div>
      </div>
    </div>`);
}