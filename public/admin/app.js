const TOKEN_KEY = 'kihlot_admin_token';

function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

function setToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

async function apiFetch(path, options = {}) {
  const token = getToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`/api/admin${path}`, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && path !== '/auth/login') {
      setToken(null);
      showLogin();
    }
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

function showLogin() {
  document.getElementById('login-view').classList.remove('hidden');
  document.getElementById('dashboard-view').classList.add('hidden');
}

function showDashboard(admin) {
  document.getElementById('login-view').classList.add('hidden');
  document.getElementById('dashboard-view').classList.remove('hidden');
  document.getElementById('admin-name').textContent = `${admin.fullName} (${admin.role})`;
}

async function loadOverview() {
  const [{ competition, stats }, { items: leaderboard }] = await Promise.all([
    apiFetch('/overview'),
    apiFetch('/leaderboard'),
  ]);

  document.getElementById('stat-total-participants').textContent = stats.totalParticipants;
  document.getElementById('stat-verified-participants').textContent = stats.verifiedParticipants;
  document.getElementById('stat-verified-referrals').textContent = stats.verifiedReferrals;
  document.getElementById('stat-pending-engagements').textContent = stats.pendingSubmissions;

  const badge = document.getElementById('comp-status-badge');
  const status = competition ? competition.status : 'NONE';
  badge.textContent = status;
  badge.className = `badge badge-${status}`;

  document.getElementById('progress-label').textContent =
    `${stats.verifiedReferrals} / ${stats.subscriberTarget} (${stats.progressPercent}%)`;
  document.getElementById('progress-fill').style.width = `${stats.progressPercent}%`;

  if (competition) {
    document.getElementById('setting-status').value = competition.status;
    document.getElementById('setting-target').value = competition.subscriberTarget;
    document.getElementById('setting-winners').value = competition.winnerCount;
    document.getElementById('setting-reg-open').checked = Boolean(competition.registrationOpen);
  }

  const tbody = document.getElementById('leaderboard-body');
  tbody.innerHTML = leaderboard
    .map(
      (r) => `
      <tr>
        <td>#${r.rank}</td>
        <td>${r.firstName || ''} ${r.username ? `(@${r.username})` : ''}</td>
        <td>${r.verifiedReferrals}</td>
        <td>${r.referralScore}</td>
        <td>${r.engagementScore}</td>
        <td><strong>${r.finalScore}</strong></td>
      </tr>`
    )
    .join('');
}

async function loadParticipants() {
  const search = document.getElementById('participant-search').value.trim();
  const { items } = await apiFetch(`/participants?search=${encodeURIComponent(search)}`);
  const tbody = document.getElementById('participants-body');
  tbody.innerHTML = items
    .map(
      (p) => `
      <tr>
        <td>${p.firstName || ''} ${p.username ? `(@${p.username})` : ''}</td>
        <td>${p.telegramId}</td>
        <td><code>${p.referralCode}</code></td>
        <td>${p.verifiedReferrals}</td>
        <td>${p.engagementPoints}</td>
        <td>${p.isVerified ? 'Yes' : 'No'}</td>
        <td>${p.isEligible ? 'Yes' : 'No'}</td>
        <td>
          <button class="btn btn-secondary btn-sm" onclick="toggleEligibility('${p.id}', ${!p.isEligible})">
            ${p.isEligible ? 'Disqualify' : 'Restore'}
          </button>
        </td>
      </tr>`
    )
    .join('');
}

window.toggleEligibility = async function (id, isEligible) {
  await apiFetch(`/participants/${id}/eligibility`, {
    method: 'PATCH',
    body: JSON.stringify({ isEligible }),
  });
  await loadParticipants();
};

async function loadEngagements() {
  const status = document.getElementById('engagement-status-filter').value;
  const { items } = await apiFetch(`/engagements?status=${encodeURIComponent(status)}`);
  const tbody = document.getElementById('engagements-body');
  tbody.innerHTML = items
    .map(
      (e) => `
      <tr>
        <td>${e.participant ? `${e.participant.firstName || ''} (@${e.participant.username || 'n/a'})` : 'Unknown'}</td>
        <td>${e.type}</td>
        <td>${e.content}</td>
        <td><span class="badge badge-${e.status}">${e.status}</span></td>
        <td>${e.score}</td>
        <td>
          ${
            e.status === 'PENDING'
              ? `<button class="btn btn-success btn-sm" onclick="reviewEngagement('${e.id}', 'APPROVED')">Approve</button>
                 <button class="btn btn-danger btn-sm" onclick="reviewEngagement('${e.id}', 'REJECTED')">Reject</button>`
              : '-'
          }
        </td>
      </tr>`
    )
    .join('');
}

window.reviewEngagement = async function (id, status) {
  let points = 0;
  if (status === 'APPROVED') {
    const input = prompt('Enter points to award (0 - 30):', '10');
    if (input === null) return;
    points = Number(input) || 0;
  }
  await apiFetch(`/engagements/${id}/review`, {
    method: 'POST',
    body: JSON.stringify({ status, points }),
  });
  await Promise.all([loadEngagements(), loadOverview()]);
};

async function loadAuditLogs() {
  const { items } = await apiFetch('/audit-logs');
  const tbody = document.getElementById('audit-body');
  tbody.innerHTML = items
    .map(
      (log) => `
      <tr>
        <td>${new Date(log.createdAt).toLocaleString()}</td>
        <td>${log.actor ? log.actor.email : 'System'}</td>
        <td>${log.action}</td>
        <td>${log.entityType} (${log.entityId || '-'})</td>
        <td><code>${JSON.stringify(log.metadata || {})}</code></td>
      </tr>`
    )
    .join('');
}

function setupTabs() {
  const tabs = document.querySelectorAll('.tab');
  const panels = document.querySelectorAll('.tab-panel');
  tabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      tabs.forEach((t) => t.classList.remove('active'));
      panels.forEach((p) => p.classList.add('hidden'));
      tab.classList.add('active');
      const target = tab.dataset.tab;
      document.getElementById(`tab-${target}`).classList.remove('hidden');

      if (target === 'overview') loadOverview();
      if (target === 'participants') loadParticipants();
      if (target === 'engagements') loadEngagements();
      if (target === 'audit') loadAuditLogs();
    });
  });
}

async function init() {
  setupTabs();

  document.getElementById('login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const errEl = document.getElementById('login-error');
    errEl.classList.add('hidden');
    try {
      const email = document.getElementById('login-email').value;
      const password = document.getElementById('login-password').value;
      const { token, admin } = await apiFetch('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      setToken(token);
      showDashboard(admin);
      await loadOverview();
    } catch (err) {
      errEl.textContent = err.message;
      errEl.classList.remove('hidden');
    }
  });

  document.getElementById('logout-btn').addEventListener('click', () => {
    setToken(null);
    showLogin();
  });

  document.getElementById('refresh-overview-btn').addEventListener('click', loadOverview);
  document.getElementById('participant-search-btn').addEventListener('click', loadParticipants);
  document.getElementById('refresh-engagements-btn').addEventListener('click', loadEngagements);
  document.getElementById('engagement-status-filter').addEventListener('change', loadEngagements);
  document.getElementById('refresh-audit-btn').addEventListener('click', loadAuditLogs);

  document.getElementById('settings-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const msgEl = document.getElementById('settings-msg');
    msgEl.classList.add('hidden');
    await apiFetch('/competition', {
      method: 'PATCH',
      body: JSON.stringify({
        status: document.getElementById('setting-status').value,
        subscriberTarget: Number(document.getElementById('setting-target').value),
        winnerCount: Number(document.getElementById('setting-winners').value),
        registrationOpen: document.getElementById('setting-reg-open').checked,
      }),
    });
    msgEl.textContent = 'Settings saved.';
    msgEl.classList.remove('hidden');
    await loadOverview();
  });

  document.getElementById('freeze-btn').addEventListener('click', async () => {
    if (!confirm('Freeze competition records now?')) return;
    await apiFetch('/competition', {
      method: 'PATCH',
      body: JSON.stringify({ freezeRecords: true }),
    });
    await loadOverview();
  });

  if (!getToken()) {
    showLogin();
    return;
  }

  try {
    const { admin } = await apiFetch('/auth/me');
    showDashboard(admin);
    await loadOverview();
  } catch {
    showLogin();
  }
}

init();
