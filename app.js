// ===== CONFIGURAÇÃO SUPABASE =====
const SUPABASE_URL = 'https://rhfjbsjdyhqynhqvfpyu.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_2-UtbBEP8o210WKQFxuDaQ_CN06UOhf';
const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// Data de início do plano (Dia 1) — padrão 01/01/2027 (personalizável por usuário)
let PLAN_START = new Date(2027, 0, 1);

const state = {
  mode: 'login',
  user: null,
  profile: null,
  progress: {}, // { dia: { nota, status, data_conclusao } }
  calMonth: new Date(PLAN_START.getFullYear(), PLAN_START.getMonth(), 1),
  selectedDay: 1,
  quiz: { day: 1, questions: [], index: 0, score: 0, lastCorrectIdx: -1 }
};

let adminCache = { users: [], progress: [] };
let pendingDeleteUser = null;
let PLAN_CACHE_365 = null;

// ===== UTILITÁRIOS =====
const $ = (id) => document.getElementById(id);
const dateForDay = (day) => {
  const d = new Date(PLAN_START);
  d.setDate(d.getDate() + (day - 1));
  return d;
};
const dayForDate = (dateObj) => {
  const a = new Date(PLAN_START.getFullYear(), PLAN_START.getMonth(), PLAN_START.getDate());
  const b = new Date(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate());
  return Math.floor((b - a) / 86400000) + 1;
};
const daysUntilStart = () => {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const start = new Date(PLAN_START.getFullYear(), PLAN_START.getMonth(), PLAN_START.getDate());
  return Math.ceil((start - today) / 86400000);
};
const fmtDate = (d) => d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
const todayDay = () => Math.min(365, Math.max(1, dayForDate(new Date())));

function buildReadingPlan365() {
  if (PLAN_CACHE_365) return PLAN_CACHE_365;
  if (!Array.isArray(window.LIVROS_BIBLIA) || !window.LIVROS_BIBLIA.length) return null;

  const chapters = [];
  for (const book of window.LIVROS_BIBLIA) {
    const caps = Number(book?.caps || 0);
    if (!book?.nome || caps < 1) continue;
    for (let c = 1; c <= caps; c++) {
      chapters.push({ book: book.nome, cap: c });
    }
  }

  const totalCaps = chapters.length;
  if (!totalCaps) return null;

  const plan = [];
  let cursor = 0;

  for (let day = 1; day <= 365; day++) {
    const remainingDays = 365 - day + 1;
    const remainingCaps = totalCaps - cursor;
    if (remainingCaps <= 0) {
      plan.push(`Leitura do Dia ${day}`);
      continue;
    }

    const take = Math.max(1, Math.round(remainingCaps / remainingDays));
    const slice = chapters.slice(cursor, cursor + take);
    cursor += slice.length;

    const groups = [];
    for (const item of slice) {
      const last = groups[groups.length - 1];
      if (last && last.book === item.book && item.cap === last.end + 1) {
        last.end = item.cap;
      } else {
        groups.push({ book: item.book, start: item.cap, end: item.cap });
      }
    }

    const label = groups
      .map((g) => (g.start === g.end ? `${g.book} ${g.start}` : `${g.book} ${g.start}–${g.end}`))
      .join('; ');
    plan.push(label);
  }

  PLAN_CACHE_365 = plan;
  return plan;
}

function getPlanItem(day) {
  if (typeof PLANO_LEITURA !== 'undefined') {
    const item = PLANO_LEITURA[day - 1] || PLANO_LEITURA[day];
    if (item) {
      return typeof item === 'string'
        ? item
        : (item.titulo || item.referencia || item.capitulos || `Dia ${day}`);
    }
  }

  const generated = buildReadingPlan365();
  if (generated && generated[day - 1]) {
    return generated[day - 1];
  }

  return `Leitura do Dia ${day}`;
}

function getQuestionsForDay(day) {
  if (window.QUIZ_LIVROS) {
    for (const bookKey of Object.keys(window.QUIZ_LIVROS)) {
      const book = window.QUIZ_LIVROS[bookKey];
      if (book && book[day]) {
        return book[day];
      }
    }
  }
  return null;
}

// Embaralhamento com regra anti-repetição da mesma letra em sequência
function prepareOptions(q, lastCorrectIdx) {
  if (q.format === 'vf') {
    return { opcoes: q.opcoes, correta: q.correta };
  }
  let indexed = q.opcoes.map((txt, i) => ({ txt, ok: i === q.correta }));
  let attempt = 0;
  let newCorrectIdx = -1;
  do {
    for (let i = indexed.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [indexed[i], indexed[j]] = [indexed[j], indexed[i]];
    }
    newCorrectIdx = indexed.findIndex((o) => o.ok);
    attempt++;
  } while (newCorrectIdx === lastCorrectIdx && attempt < 12);

  return { opcoes: indexed.map((o) => o.txt), correta: newCorrectIdx };
}

// ===== MODAIS PADRONIZADOS (SEM ALERT DO NAVEGADOR) =====
function openNotice(title, message) {
  $('modal-notice-title').textContent = title;
  $('modal-notice-msg').textContent = message;
  $('modal-notice').classList.remove('hidden');
}
function closeModal(id) {
  $(id).classList.add('hidden');
}
// Fecha ao clicar fora do card
document.querySelectorAll('.modal-backdrop').forEach((el) => {
  el.addEventListener('click', (e) => {
    if (e.target === el) el.classList.add('hidden');
  });
});

// ===== OLHO DA SENHA (MOSTRA APENAS ENQUANTO PRESSIONA) =====
const passInput = $('auth-pass');
const eyeBtn = $('btn-toggle-pass');
if (passInput && eyeBtn) {
  const showPass = () => { passInput.type = 'text'; };
  const hidePass = () => { passInput.type = 'password'; };

  eyeBtn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    showPass();
  });
  eyeBtn.addEventListener('pointerup', hidePass);
  eyeBtn.addEventListener('pointerleave', hidePass);
  eyeBtn.addEventListener('pointercancel', hidePass);
}

// ===== NAVEGAÇÃO =====
function showPanel(name) {
  document.querySelectorAll('.panel').forEach((p) => p.classList.remove('active'));
  $(`view-${name}`).classList.add('active');
  document.querySelectorAll('.nav-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.view === name);
  });
  if (name === 'report') renderReport();
  if (name === 'admin') renderAdmin();
}

// ===== AUTENTICAÇÃO =====
$('tab-login').onclick = () => {
  state.mode = 'login';
  $('tab-login').classList.add('active');
  $('tab-signup').classList.remove('active');
  $('auth-submit').textContent = 'Entrar';
  $('auth-error').classList.add('hidden');
};
$('tab-signup').onclick = () => {
  state.mode = 'signup';
  $('tab-signup').classList.add('active');
  $('tab-login').classList.remove('active');
  $('auth-submit').textContent = 'Criar conta';
  $('auth-error').classList.add('hidden');
};

$('auth-form').onsubmit = async (e) => {
  e.preventDefault();
  const rawUser = $('auth-user').value.trim().toLowerCase().replace(/[^a-z0-9._-]/g, '');
  const password = $('auth-pass').value;
  const email = `${rawUser}@biblia.com`;
  const errBox = $('auth-error');
  errBox.classList.add('hidden');

  if (rawUser.length < 3) {
    errBox.textContent = 'Use pelo menos 3 caracteres no usuário.';
    errBox.classList.remove('hidden');
    return;
  }

  let res;
  if (state.mode === 'signup') {
    res = await sb.auth.signUp({ email, password, options: { data: { username: rawUser } } });
  } else {
    res = await sb.auth.signInWithPassword({ email, password });
  }

  if (res.error) {
    errBox.textContent = res.error.message;
    errBox.classList.remove('hidden');
    return;
  }
  await initSession(res.data.user);
};

$('btn-logout').onclick = async () => {
  await sb.auth.signOut();
  state.user = null;
  state.profile = null;
  state.progress = {};
  $('main-shell').classList.add('hidden');
  $('view-auth').classList.add('active');
};

async function initSession(user) {
  state.user = user;
  $('view-auth').classList.remove('active');
  $('main-shell').classList.remove('hidden');
  $('header-user').textContent = `@${(user.email || '').split('@')[0]}`;

  const { data: prof } = await sb.from('profiles').select('*').eq('id', user.id).single();
  state.profile = prof || null;

  if (prof && prof.data_inicio) {
    const [y, m, d] = prof.data_inicio.split('-').map(Number);
    PLAN_START = new Date(y, m - 1, d);
    state.calMonth = new Date(PLAN_START.getFullYear(), PLAN_START.getMonth(), 1);
  } else {
    PLAN_START = new Date(2027, 0, 1);
    state.calMonth = new Date(PLAN_START.getFullYear(), PLAN_START.getMonth(), 1);
  }

  $('btn-admin-nav').classList.toggle('hidden', !(prof && prof.role === 'admin'));

  await loadProgress();
  state.selectedDay = todayDay();
  renderCalendar();
  renderSelectedDay();
  showPanel('home');
}

async function loadProgress() {
  const { data } = await sb.from('progresso_usuario').select('*').eq('user_id', state.user.id);
  state.progress = {};
  (data || []).forEach((row) => {
    state.progress[row.dia] = row;
  });
}

// ===== CALENDÁRIO =====
function renderCalendar() {
  const y = state.calMonth.getFullYear();
  const m = state.calMonth.getMonth();
  $('cal-title').textContent = state.calMonth.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
  const container = $('cal-days');
  container.innerHTML = '';

  const firstWeekday = new Date(y, m, 1).getDay();
  const daysInMonth = new Date(y, m + 1, 0).getDate();
  for (let i = 0; i < firstWeekday; i++) {
    const empty = document.createElement('div');
    empty.className = 'cal-day empty';
    container.appendChild(empty);
  }

  const nowDay = todayDay();
  for (let d = 1; d <= daysInMonth; d++) {
    const curDate = new Date(y, m, d);
    const planDay = dayForDate(curDate);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'cal-day';
    btn.textContent = d;

    if (planDay < 1 || planDay > 365) {
      btn.disabled = true;
      btn.style.opacity = '0.28';
    } else {
      const prog = state.progress[planDay];
      if (prog) {
        btn.classList.add(prog.status === 'recuperado' ? 'yellow' : 'green');
      } else if (planDay < nowDay) {
        btn.classList.add('red');
      }
      if (planDay === state.selectedDay) btn.classList.add('selected');
      btn.onclick = () => {
        state.selectedDay = planDay;
        renderCalendar();
        renderSelectedDay();
      };
    }
    container.appendChild(btn);
  }
}

$('cal-prev').onclick = () => { state.calMonth.setMonth(state.calMonth.getMonth() - 1); renderCalendar(); };
$('cal-next').onclick = () => { state.calMonth.setMonth(state.calMonth.getMonth() + 1); renderCalendar(); };

function renderSelectedDay() {
  const day = state.selectedDay;
  const remaining = daysUntilStart();

  if (remaining > 0) {
    $('selected-day-pill').textContent = `Começa em ${remaining} ${remaining === 1 ? 'dia' : 'dias'}`;
  } else {
    $('selected-day-pill').textContent = `Dia ${day} de 365`;
  }

  $('selected-day-title').textContent = getPlanItem(day);
  $('selected-day-date').textContent =
    remaining > 0
      ? `Início oficial: ${fmtDate(PLAN_START)} (Dia ${day} — ${fmtDate(dateForDay(day))})`
      : fmtDate(dateForDay(day));

  const prog = state.progress[day];
  $('stat-score').textContent = prog ? `${prog.nota}/10` : '—';
  $('stat-done').textContent = `${Object.keys(state.progress).length}/365`;

  const qs = getQuestionsForDay(day);
  const isAdmin = state.profile && state.profile.role === 'admin';
  const canStart = !!qs && (remaining <= 0 || isAdmin);
  $('btn-start-quiz').disabled = !canStart;
  $('btn-start-quiz').textContent = (remaining > 0 && isAdmin)
    ? 'Testar Quiz (Modo Admin)'
    : 'Iniciar Quiz do Dia';
  $('quiz-unavailable').classList.toggle('hidden', !!qs);
}

// ===== DEFINIR DATA DE INÍCIO DO PLANO =====
$('btn-set-start').onclick = () => {
  const y = PLAN_START.getFullYear();
  const m = String(PLAN_START.getMonth() + 1).padStart(2, '0');
  const d = String(PLAN_START.getDate()).padStart(2, '0');
  $('input-start-date').value = `${y}-${m}-${d}`;
  $('modal-start-date').classList.remove('hidden');
};

$('btn-save-start-date').onclick = async () => {
  const val = $('input-start-date').value;
  if (!val) return;
  const { error } = await sb
    .from('profiles')
    .update({ data_inicio: val })
    .eq('id', state.user.id);

  if (error) {
    openNotice('Erro ao salvar', error.message);
    return;
  }

  const [y, m, d] = val.split('-').map(Number);
  PLAN_START = new Date(y, m - 1, d);
  if (state.profile) state.profile.data_inicio = val;
  state.calMonth = new Date(PLAN_START.getFullYear(), PLAN_START.getMonth(), 1);
  state.selectedDay = todayDay();

  closeModal('modal-start-date');
  renderCalendar();
  renderSelectedDay();
  openNotice('Data atualizada!', `Seu plano de 365 dias agora começa em ${fmtDate(PLAN_START)}.`);
};

// ===== QUIZ =====
$('btn-start-quiz').onclick = () => startQuiz(state.selectedDay);
$('btn-quiz-exit').onclick = () => showPanel('home');

function startQuiz(day) {
  const raw = getQuestionsForDay(day);
  if (!raw) return;
  state.quiz = { day, questions: raw, index: 0, score: 0, lastCorrectIdx: -1 };
  showPanel('quiz');
  renderQuestion();
}

function renderQuestion() {
  const q = state.quiz.questions[state.quiz.index];
  const prepared = prepareOptions(q, state.quiz.lastCorrectIdx);
  state.quiz.currentCorrect = prepared.correta;
  state.quiz.currentFeedback = q.feedbackErro;

  $('quiz-progress').textContent = `${state.quiz.index + 1} / ${state.quiz.questions.length}`;
  $('quiz-tag').textContent = q.tipo === 'curiosidade' ? 'Curiosidade' : 'Central';
  $('quiz-bar-fill').style.width = `${(state.quiz.index / state.quiz.questions.length) * 100}%`;
  $('quiz-question').textContent = q.pergunta;
  $('quiz-feedback').classList.add('hidden');
  $('btn-quiz-next').classList.add('hidden');

  const optsDiv = $('quiz-options');
  optsDiv.innerHTML = '';
  const letters = ['A', 'B', 'C', 'D'];
  prepared.opcoes.forEach((txt, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'opt-btn';
    btn.innerHTML = `<span class="opt-letter">${q.format === 'vf' ? '•' : letters[idx]}</span><span>${txt}</span>`;
    btn.onclick = () => answerQuestion(idx, btn);
    optsDiv.appendChild(btn);
  });
}

function answerQuestion(idx, clickedBtn) {
  const all = document.querySelectorAll('.opt-btn');
  all.forEach((b) => (b.disabled = true));
  const correctIdx = state.quiz.currentCorrect;
  state.quiz.lastCorrectIdx = correctIdx;

  if (idx === correctIdx) {
    clickedBtn.classList.add('correct');
    state.quiz.score++;
  } else {
    clickedBtn.classList.add('wrong');
    all[correctIdx].classList.add('correct');
    const fb = $('quiz-feedback');
    fb.textContent = state.quiz.currentFeedback;
    fb.classList.remove('hidden');
  }
  $('btn-quiz-next').textContent = state.quiz.index + 1 < state.quiz.questions.length ? 'Próxima' : 'Ver Resultado';
  $('btn-quiz-next').classList.remove('hidden');
}

$('btn-quiz-next').onclick = async () => {
  state.quiz.index++;
  if (state.quiz.index < state.quiz.questions.length) {
    renderQuestion();
  } else {
    await finishQuiz();
  }
};

async function finishQuiz() {
  const { day, score } = state.quiz;

  if (daysUntilStart() > 0) {
    $('result-score').textContent = `${score} / ${state.quiz.questions.length}`;
    $('result-best').textContent = 'Modo teste: esta tentativa não foi salva no banco.';
    showPanel('result');
    return;
  }

  const existing = state.progress[day];
  const bestNota = existing ? Math.max(existing.nota, score) : score;
  const status = existing ? existing.status : (day < todayDay() ? 'recuperado' : 'concluido');

  const { error } = await sb.from('progresso_usuario').upsert({
    user_id: state.user.id,
    dia: day,
    nota: bestNota,
    status: status,
    data_conclusao: new Date().toISOString()
  }, { onConflict: 'user_id,dia' });

  if (error) {
    openNotice('Erro ao salvar no banco', `Não foi possível registrar sua nota: ${error.message}`);
    console.error('Erro upsert progresso_usuario:', error);
    return;
  }

  await loadProgress();
  renderCalendar();
  renderSelectedDay();

  $('result-score').textContent = `${score} / ${state.quiz.questions.length}`;
  $('result-best').textContent = `Melhor nota registrada no Dia ${day}: ${bestNota}/10`;
  showPanel('result');
}

$('btn-result-retry').onclick = () => startQuiz(state.quiz.day);
$('btn-result-home').onclick = () => showPanel('home');

// ===== RELATÓRIO =====
function renderReport() {
  const values = Object.values(state.progress);
  const green = values.filter((v) => v.status === 'concluido').length;
  const yellow = values.filter((v) => v.status === 'recuperado').length;
  const nowDay = todayDay();
  let red = 0;
  for (let d = 1; d < nowDay; d++) if (!state.progress[d]) red++;
  const avg = values.length ? (values.reduce((s, v) => s + v.nota, 0) / values.length).toFixed(1) : '0.0';
  const pct = ((values.length / 365) * 100).toFixed(1);

  $('rep-green').textContent = green;
  $('rep-yellow').textContent = yellow;
  $('rep-red').textContent = red;
  $('rep-avg').textContent = avg;
  $('rep-bar-fill').style.width = `${pct}%`;
  $('rep-pct').textContent = `${pct}% concluído (${values.length} de 365 dias)`;

  const list = $('rep-list');
  list.innerHTML = '';
  values.sort((a, b) => b.dia - a.dia).forEach((v) => {
    const row = document.createElement('div');
    row.className = 'rep-item';
    const dot = v.status === 'recuperado' ? '🟡' : '🟢';
    row.innerHTML = `<span>${dot} Dia ${v.dia} — ${getPlanItem(v.dia)}</span><strong>${v.nota}/10</strong>`;
    list.appendChild(row);
  });
}

// ===== PAINEL ADMIN =====
function switchAdminTab(tab) {
  const isUsers = tab === 'users';
  $('admin-tab-users').classList.toggle('active', isUsers);
  $('admin-tab-reports').classList.toggle('active', !isUsers);
  $('admin-pane-users').classList.toggle('hidden', !isUsers);
  $('admin-pane-reports').classList.toggle('hidden', isUsers);
}

$('admin-tab-users').onclick = () => switchAdminTab('users');
$('admin-tab-reports').onclick = () => switchAdminTab('reports');
$('btn-admin-back').onclick = () => showPanel('home');

function openDeleteUserModal(userId, label) {
  pendingDeleteUser = { id: userId, label };
  $('del-user-name').textContent = `@${label}`;
  $('del-user-error').classList.add('hidden');
  $('modal-delete-user').classList.remove('hidden');
}

$('btn-confirm-delete').onclick = async () => {
  if (!pendingDeleteUser) return;
  const btn = $('btn-confirm-delete');
  const errBox = $('del-user-error');

  btn.disabled = true;
  btn.textContent = 'Excluindo...';
  errBox.classList.add('hidden');

  const { error } = await sb.rpc('admin_delete_user', {
    target_user_id: pendingDeleteUser.id
  });

  btn.disabled = false;
  btn.textContent = 'Excluir';

  if (error) {
    errBox.textContent = error.message || 'Erro ao excluir usuário.';
    errBox.classList.remove('hidden');
    return;
  }

  pendingDeleteUser = null;
  closeModal('modal-delete-user');
  await renderAdmin();
  openNotice('Usuário excluído', 'A conta e o progresso foram removidos com sucesso.');
};

function calcPeriodAvg(rows, daysBack) {
  const now = new Date();
  const limit = new Date(now.getTime() - daysBack * 86400000);
  const filtered = rows.filter((r) => r.data_conclusao && new Date(r.data_conclusao) >= limit);
  if (!filtered.length) return '0.0';
  const sum = filtered.reduce((acc, r) => acc + Number(r.nota || 0), 0);
  return (sum / filtered.length).toFixed(1);
}

function renderAdminIndividual(userId) {
  const box = $('admin-individual-box');
  if (!userId) {
    box.classList.add('hidden');
    return;
  }
  const rows = adminCache.progress
    .filter((p) => p.user_id === userId)
    .sort((a, b) => b.dia - a.dia);

  const green = rows.filter((r) => r.status === 'concluido').length;
  const yellow = rows.filter((r) => r.status === 'recuperado').length;
  const avg = rows.length
    ? (rows.reduce((s, r) => s + Number(r.nota || 0), 0) / rows.length).toFixed(1)
    : '0.0';

  $('adm-ind-done').textContent = rows.length;
  $('adm-ind-avg').textContent = avg;
  $('adm-ind-green').textContent = green;
  $('adm-ind-yellow').textContent = yellow;

  const list = $('admin-ind-list');
  list.innerHTML = '';
  if (!rows.length) {
    list.innerHTML = '<div class="muted small">Nenhum quiz concluído por este usuário ainda.</div>';
  } else {
    rows.forEach((v) => {
      const row = document.createElement('div');
      row.className = 'rep-item';
      const dot = v.status === 'recuperado' ? '🟡' : '🟢';
      row.innerHTML = `<span>${dot} Dia ${v.dia} — ${getPlanItem(v.dia)}</span><strong>${v.nota}/10</strong>`;
      list.appendChild(row);
    });
  }
  box.classList.remove('hidden');
}

$('admin-user-select').onchange = (e) => renderAdminIndividual(e.target.value);

async function renderAdmin() {
  switchAdminTab('users');
  const list = $('admin-list');
  list.innerHTML = '<div class="muted small">Carregando...</div>';

  const [{ data: users, error: uErr }, { data: progress }] = await Promise.all([
    sb.rpc('admin_list_users'),
    sb.from('progresso_usuario').select('user_id, dia, nota, status, data_conclusao')
  ]);

  if (uErr) {
    list.innerHTML = `<div class="msg-error">Erro ao carregar usuários: ${uErr.message}</div>`;
    return;
  }

  adminCache.users = users || [];
  adminCache.progress = progress || [];

  // KPIs
  $('adm-total-users').textContent = adminCache.users.length;
  $('adm-total-done').textContent = adminCache.progress.length;

  // Médias gerais (7, 30, 180 e 365 dias)
  $('adm-avg-week').textContent = calcPeriodAvg(adminCache.progress, 7);
  $('adm-avg-month').textContent = calcPeriodAvg(adminCache.progress, 30);
  $('adm-avg-sem').textContent = calcPeriodAvg(adminCache.progress, 180);
  $('adm-avg-year').textContent = calcPeriodAvg(adminCache.progress, 365);

  // Lista de usuários
  list.innerHTML = '';
  const select = $('admin-user-select');
  select.innerHTML = '<option value="">Selecione um usuário...</option>';

  adminCache.users.forEach((u) => {
    const label = (u.email || u.id).split('@')[0];
    const doneCount = adminCache.progress.filter((p) => p.user_id === u.id).length;
    const created = u.created_at ? new Date(u.created_at).toLocaleDateString('pt-BR') : '';
    const isSelf = state.user && u.id === state.user.id;

    // Opção no select de relatórios
    const opt = document.createElement('option');
    opt.value = u.id;
    opt.textContent = `@${label} (${doneCount} dias)`;
    select.appendChild(opt);

    // Card na aba Usuários
    const row = document.createElement('div');
    row.className = 'admin-user-item';
    row.innerHTML = `
      <div class="admin-user-meta">
        <strong>@${label}</strong>
        <small>${u.role} · ${doneCount} dias · criado em ${created}</small>
      </div>
      <div class="admin-user-actions">
        <button type="button" class="mini-btn btn-rep-user">Relatório</button>
        ${!isSelf ? '<button type="button" class="mini-btn btn-del-user" style="border-color: rgba(234,57,67,0.55); color: #ff8a90; background: rgba(234,57,67,0.12);">Excluir</button>' : ''}
      </div>
    `;
    row.querySelector('.btn-rep-user').onclick = () => {
      switchAdminTab('reports');
      select.value = u.id;
      renderAdminIndividual(u.id);
    };
    const delBtn = row.querySelector('.btn-del-user');
    if (delBtn) {
      delBtn.onclick = () => openDeleteUserModal(u.id, label);
    }
    list.appendChild(row);
  });

  renderAdminIndividual(select.value);
}

document.querySelectorAll('.nav-btn').forEach((b) => {
  b.onclick = () => showPanel(b.dataset.view);
});
$('btn-admin-nav').onclick = () => showPanel('admin');

// ===== INSTALAÇÃO PWA (ANDROID DIRETO + iOS MODAL) =====
let deferredInstallPrompt = null;

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredInstallPrompt = e;
});

window.addEventListener('appinstalled', () => {
  deferredInstallPrompt = null;
  openNotice('Aplicativo instalado!', 'O Bíblia Viva foi adicionado à sua tela inicial.');
});

const btnAndroid = $('btn-install-android');
if (btnAndroid) {
  btnAndroid.onclick = async () => {
    if (deferredInstallPrompt) {
      deferredInstallPrompt.prompt();
      await deferredInstallPrompt.userChoice;
      deferredInstallPrompt = null;
    } else {
      openNotice(
        'Instalar no Android',
        'Se o app ainda não estiver instalado, toque no menu do Chrome (⋮) e selecione "Instalar aplicativo" ou "Adicionar à tela inicial".'
      );
    }
  };
}

const btnIos = $('btn-install-ios');
if (btnIos) {
  btnIos.onclick = () => {
    $('modal-ios').classList.remove('hidden');
  };
}

// Service Worker
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

// Auto-login
sb.auth.getSession().then(({ data }) => {
  if (data.session?.user) initSession(data.session.user);
});
