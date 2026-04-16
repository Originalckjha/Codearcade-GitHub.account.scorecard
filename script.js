/* ========================================================
   TalentScore Pro — HR ATS Scoring Engine
   ======================================================== */

/* ===== DOM References ===== */
const searchScreen  = document.getElementById('searchScreen');
const loadingScreen = document.getElementById('loadingScreen');
const dashboard     = document.getElementById('dashboard');
const usernameInput = document.getElementById('usernameInput');
const jobRoleSelect = document.getElementById('jobRoleSelect');
const requiredSkills = document.getElementById('requiredSkills');
const minScoreSelect = document.getElementById('minScore');
const analyzeBtn    = document.getElementById('analyzeBtn');
const backBtn       = document.getElementById('backBtn');
const errorMessage  = document.getElementById('errorMessage');
const errorText     = document.getElementById('errorText');
const progressBar   = document.getElementById('progressBar');

/* ===== Role → Required Skills Map ===== */
const ROLE_SKILLS = {
  general:   ['JavaScript', 'Python', 'Java', 'C++', 'Go', 'TypeScript', 'Rust'],
  frontend:  ['JavaScript', 'TypeScript', 'HTML', 'CSS', 'Vue', 'React', 'Svelte'],
  backend:   ['Python', 'Java', 'Go', 'PHP', 'Ruby', 'Rust', 'C#', 'Scala'],
  fullstack: ['JavaScript', 'TypeScript', 'Python', 'Go', 'Java', 'Ruby'],
  data:      ['Python', 'R', 'Julia', 'Scala', 'Jupyter Notebook'],
  devops:    ['Shell', 'Dockerfile', 'HCL', 'Go', 'Python'],
  mobile:    ['Swift', 'Kotlin', 'Dart', 'Java', 'Objective-C'],
  security:  ['Python', 'C', 'C++', 'Go', 'Ruby', 'Rust', 'Shell'],
};

/* ===== Roles for the fit matrix ===== */
const ALL_ROLES = [
  { label: 'Frontend Dev',  skills: ['JavaScript', 'TypeScript', 'HTML', 'CSS'] },
  { label: 'Backend Dev',   skills: ['Python', 'Java', 'Go', 'PHP', 'Ruby'] },
  { label: 'Data / ML',     skills: ['Python', 'R', 'Julia', 'Scala'] },
  { label: 'DevOps / SRE',  skills: ['Shell', 'Dockerfile', 'Go', 'Python'] },
  { label: 'Mobile Dev',    skills: ['Swift', 'Kotlin', 'Dart', 'Java'] },
  { label: 'Security Eng',  skills: ['Python', 'C', 'C++', 'Go', 'Rust'] },
];

/* ===== Language colour palette ===== */
const LANG_COLORS = {
  JavaScript: '#f1e05a', TypeScript: '#3178c6', Python: '#3572A5', Java: '#b07219',
  'C++': '#f34b7d', C: '#555555', 'C#': '#178600', Go: '#00ADD8', Rust: '#dea584',
  Ruby: '#701516', PHP: '#4F5D95', Swift: '#F05138', Kotlin: '#A97BFF', Dart: '#00B4AB',
  HTML: '#e34c26', CSS: '#563d7c', Shell: '#89e051', R: '#198CE7', Scala: '#c22d40',
  Dockerfile: '#384d54', HCL: '#844FBA', Vue: '#41b883', Svelte: '#ff3e00',
  Julia: '#a270ba', 'Jupyter Notebook': '#DA5B0B', Lua: '#000080', Haskell: '#5e5086',
};

/* ===== Event Listeners ===== */
analyzeBtn.addEventListener('click', runAnalysis);
usernameInput.addEventListener('keydown', e => { if (e.key === 'Enter') runAnalysis(); });
backBtn.addEventListener('click', resetToSearch);

/* ===== Analysis Flow ===== */
async function runAnalysis() {
  const username = usernameInput.value.trim();
  if (!username) {
    showError('Please enter a GitHub username.');
    return;
  }
  hideError();
  switchScreen(searchScreen, loadingScreen);
  setProgress(0);
  setStep(1, 'loading');

  try {
    const user = await fetchUser(username);
    setProgress(25); setStep(1, 'done'); setStep(2, 'loading');

    const repos = await fetchRepos(username);
    setProgress(55); setStep(2, 'done'); setStep(3, 'loading');

    const langs = buildLangMap(repos);
    const scores = calcATSScores(user, repos, langs);
    setProgress(82); setStep(3, 'done'); setStep(4, 'loading');

    await delay(600);
    setProgress(100); setStep(4, 'done');

    const minScore = parseInt(minScoreSelect.value, 10);
    if (minScore > 0 && scores.overall < minScore) {
      await delay(400);
      showError(`Candidate scored ${scores.overall}/100, below the minimum of ${minScore}.`);
      switchScreen(loadingScreen, searchScreen);
      return;
    }

    await delay(350);
    renderDashboard(user, repos, langs, scores);
    switchScreen(loadingScreen, dashboard);
  } catch (err) {
    setStep(1, 'error');
    await delay(1800);
    showError(err.message);
    switchScreen(loadingScreen, searchScreen);
  }
}

function resetToSearch() {
  /* destroy all Chart.js instances before clearing the DOM */
  if (typeof Chart !== 'undefined') {
    Object.values(Chart.instances || {}).forEach(c => c.destroy());
  }
  switchScreen(dashboard, searchScreen);
}

/* ===== Screen Helpers ===== */
function switchScreen(hide, show) {
  hide.classList.add('hidden');
  show.classList.remove('hidden');
}

function setProgress(pct) {
  progressBar.style.width = pct + '%';
}

function setStep(n, state) {
  const icons = { loading: '&#9203;', done: '&#9989;', error: '&#10060;' };
  const el = document.getElementById('si' + n);
  if (el) el.innerHTML = icons[state];
}

function showError(msg) {
  errorText.textContent = msg;
  errorMessage.classList.remove('hidden');
}
function hideError() {
  errorMessage.classList.add('hidden');
}

function delay(ms) {
  return new Promise(r => setTimeout(r, ms));
}

/* ===== GitHub API ===== */
async function fetchUser(u) {
  const r = await fetch(`https://api.github.com/users/${encodeURIComponent(u)}`);
  if (r.status === 404) throw new Error(`GitHub user "${u}" was not found.`);
  if (r.status === 403) throw new Error('GitHub API rate limit reached. Please wait a minute and try again.');
  if (!r.ok) throw new Error('Failed to fetch GitHub profile. Please try again.');
  return r.json();
}

async function fetchRepos(u) {
  const r = await fetch(`https://api.github.com/users/${encodeURIComponent(u)}/repos?per_page=100&sort=pushed`);
  if (!r.ok) throw new Error('Failed to fetch repositories.');
  return r.json();
}

function buildLangMap(repos) {
  const map = {};
  repos.forEach(r => {
    if (r.language) map[r.language] = (map[r.language] || 0) + 1;
  });
  return map;
}

/* ===== ATS Scoring Engine ===== */
function calcATSScores(user, repos, langs) {
  const role         = jobRoleSelect.value;
  const customRaw    = requiredSkills.value.trim();
  const customSkills = customRaw ? customRaw.split(',').map(s => s.trim()).filter(Boolean) : [];

  const ownRepos       = repos.filter(r => !r.fork);
  const now            = Date.now();
  const accountAgeDays = (now - new Date(user.created_at).getTime()) / 86400000;
  const accountAgeYrs  = accountAgeDays / 365;
  const userLangs      = Object.keys(langs).map(l => l.toLowerCase());

  /* ---- 1. Technical Skills (0-100) ---- */
  const roleSkills   = ROLE_SKILLS[role] || ROLE_SKILLS.general;
  const required     = customSkills.length ? customSkills : roleSkills;
  const matched      = required.filter(s => userLangs.some(l => l.includes(s.toLowerCase()))).length;
  const diversity    = Math.min(Object.keys(langs).length, 12);
  const technicalScore = clamp(Math.round(
    (matched / Math.max(required.length, 1)) * 50 +
    (diversity / 12) * 30 +
    (ownRepos.length >= 5 ? 20 : (ownRepos.length / 5) * 20)
  ));

  /* ---- 2. Code Quality (0-100) ---- */
  const totalStars  = repos.reduce((a, r) => a + (r.stargazers_count || 0), 0);
  const totalForks  = repos.reduce((a, r) => a + (r.forks_count || 0), 0);
  const avgStars    = ownRepos.length ? totalStars / ownRepos.length : 0;
  const descRatio   = ownRepos.length
    ? ownRepos.filter(r => r.description && r.description.length > 10).length / ownRepos.length
    : 0;
  const qualityScore = clamp(Math.round(
    Math.min(avgStars * 10, 40) +
    Math.min((totalForks / Math.max(ownRepos.length, 1)) * 8, 30) +
    descRatio * 30
  ));

  /* ---- 3. Activity Level (0-100) ---- */
  const oneYearAgo   = new Date(); oneYearAgo.setFullYear(oneYearAgo.getFullYear() - 1);
  const activeRepos  = ownRepos.filter(r => new Date(r.pushed_at) > oneYearAgo).length;
  const activeRatio  = ownRepos.length ? activeRepos / ownRepos.length : 0;
  const activityScore = clamp(Math.round(
    Math.min(accountAgeYrs * 10, 30) +
    Math.min(ownRepos.length * 2, 30) +
    activeRatio * 40
  ));

  /* ---- 4. Collaboration (0-100) ---- */
  const followers    = user.followers || 0;
  const following    = user.following  || 1;
  const followerScore  = Math.min(Math.log1p(followers) * 12, 40);
  const ratioScore     = Math.min((followers / following), 5) / 5 * 20;
  const forkScore      = Math.min(Math.log1p(totalForks) * 8, 30);
  const collaborationScore = clamp(Math.round(
    followerScore + ratioScore + forkScore + (user.company ? 10 : 0)
  ));

  /* ---- 5. Portfolio (0-100) ---- */
  const profileFields  = [user.bio, user.blog, user.company, user.location].filter(Boolean).length;
  const topicRepos     = ownRepos.filter(r => r.topics && r.topics.length > 0).length;
  const portfolioScore = clamp(Math.round(
    (profileFields / 4) * 30 +
    Math.min(ownRepos.length * 2.5, 40) +
    (ownRepos.length ? topicRepos / ownRepos.length : 0) * 20 +
    (totalStars > 0 ? 10 : 0)
  ));

  /* ---- Overall (weighted) ---- */
  const overall = clamp(Math.round(
    technicalScore     * 0.30 +
    qualityScore       * 0.25 +
    activityScore      * 0.20 +
    collaborationScore * 0.15 +
    portfolioScore     * 0.10
  ));

  /* ---- Tier & Recommendation ---- */
  const tier      = overall >= 85 ? 'Exceptional Candidate'
                  : overall >= 70 ? 'Strong Candidate'
                  : overall >= 55 ? 'Good Candidate'
                  : overall >= 40 ? 'Average Candidate'
                  : 'Below Requirements';

  const tierClass = overall >= 85 ? 'tier-exceptional'
                  : overall >= 70 ? 'tier-strong'
                  : overall >= 55 ? 'tier-good'
                  : overall >= 40 ? 'tier-average'
                  : 'tier-below';

  const hireRec   = overall >= 80 ? 'Strong Hire'
                  : overall >= 65 ? 'Hire'
                  : overall >= 50 ? 'Maybe'
                  : 'No Hire';

  const hireClass = overall >= 80 ? 'hire-strong-hire'
                  : overall >= 65 ? 'hire-hire'
                  : overall >= 50 ? 'hire-maybe'
                  : 'hire-no-hire';

  /* ---- Role Fit Matrix ---- */
  const roleMatches = ALL_ROLES.map(role => {
    const m = role.skills.filter(s => userLangs.some(l => l.includes(s.toLowerCase()))).length;
    return { label: role.label, pct: Math.round((m / role.skills.length) * 100) };
  });

  return {
    overall, tier, tierClass, hireRec, hireClass,
    technical: technicalScore,
    quality: qualityScore,
    activity: activityScore,
    collaboration: collaborationScore,
    portfolio: portfolioScore,
    totalStars, totalForks,
    ownReposCount: ownRepos.length,
    accountAgeYrs: accountAgeYrs.toFixed(1),
    roleMatches,
  };
}

function clamp(n) { return Math.max(0, Math.min(100, n)); }

/* ===== Render Dashboard ===== */
function renderDashboard(user, repos, langs, scores) {
  document.getElementById('dashTitle').textContent = `Report: ${user.name || user.login}`;
  renderStatsRow(user, scores);
  renderProfileCard(user, scores);
  renderATSScoreCard(scores);
  renderDimensionsCard(scores);
  renderSkillsChart(langs);
  renderRadarChart(scores);
  renderJobMatchCard(scores);
  renderTopReposCard(repos);
}

/* Stats Row */
function renderStatsRow(user, scores) {
  document.getElementById('statsRow').innerHTML = `
    <div class="stat-card">
      <div class="stat-val">${scores.overall}</div>
      <div class="stat-lbl">ATS Score</div>
    </div>
    <div class="stat-card">
      <div class="stat-val">${scores.totalStars.toLocaleString()}</div>
      <div class="stat-lbl">Total Stars</div>
    </div>
    <div class="stat-card">
      <div class="stat-val">${scores.ownReposCount}</div>
      <div class="stat-lbl">Own Repos</div>
    </div>
    <div class="stat-card">
      <div class="stat-val">${(user.followers || 0).toLocaleString()}</div>
      <div class="stat-lbl">Followers</div>
    </div>
  `;
}

/* Profile Card */
function renderProfileCard(user, scores) {
  const meta = [
    user.company  ? `<div class="meta-item"><span class="mi-icon">&#127970;</span>${esc(user.company)}</div>`   : '',
    user.location ? `<div class="meta-item"><span class="mi-icon">&#128205;</span>${esc(user.location)}</div>`  : '',
    user.blog     ? `<div class="meta-item"><span class="mi-icon">&#127758;</span><a href="${esc(user.blog)}" target="_blank" rel="noopener" style="color:var(--primary)">Portfolio / Website</a></div>` : '',
    `<div class="meta-item"><span class="mi-icon">&#128197;</span>GitHub since ${new Date(user.created_at).getFullYear()} &mdash; ${scores.accountAgeYrs}&thinsp;yrs</div>`,
    `<div class="meta-item"><span class="mi-icon">&#128101;</span>${(user.followers||0).toLocaleString()} followers &middot; ${(user.following||0).toLocaleString()} following</div>`,
  ].filter(Boolean).join('');

  document.getElementById('profileCard').innerHTML = `
    <div class="card-title">Candidate Profile</div>
    <img src="${esc(user.avatar_url)}" class="candidate-avatar" alt="avatar" />
    <div class="candidate-name">${esc(user.name || user.login)}</div>
    <div class="candidate-handle">@${esc(user.login)}</div>
    ${user.bio ? `<div class="candidate-bio">${esc(user.bio)}</div>` : ''}
    <div class="candidate-meta">${meta}</div>
    <div class="divider"></div>
    <a href="${esc(user.html_url)}" target="_blank" rel="noopener" class="btn-secondary">View GitHub Profile &rarr;</a>
  `;
}

/* ATS Score Card */
function renderATSScoreCard(scores) {
  const r   = 54;
  const circ = 2 * Math.PI * r;
  const offset = circ - (scores.overall / 100) * circ;
  const color  = scores.overall >= 80 ? '#0e9f6e'
               : scores.overall >= 65 ? '#1a56db'
               : scores.overall >= 50 ? '#c27803'
               : '#e02424';

  document.getElementById('atsScoreCard').innerHTML = `
    <div class="card-title">Overall ATS Score</div>
    <div class="ats-score-wrap">
      <div class="circular-score">
        <svg width="128" height="128" viewBox="0 0 128 128">
          <circle cx="64" cy="64" r="${r}" fill="none" stroke="var(--border)" stroke-width="10"/>
          <circle id="scoreCircle" cx="64" cy="64" r="${r}" fill="none"
            stroke="${color}" stroke-width="10"
            stroke-dasharray="${circ}" stroke-dashoffset="${circ}"
            stroke-linecap="round"
            style="transition:stroke-dashoffset 1.5s ease;transform-origin:center"/>
        </svg>
        <div class="score-text">
          <div class="score-num" id="animScore">0</div>
          <div class="score-max">/ 100</div>
        </div>
      </div>
      <div><span class="ats-tier ${scores.tierClass}">${scores.tier}</span></div>
      <div class="hire-rec ${scores.hireClass}">
        Recommendation: <strong>${scores.hireRec}</strong>
      </div>
    </div>
  `;

  setTimeout(() => {
    document.getElementById('scoreCircle').style.strokeDashoffset = offset;
    animateNumber(document.getElementById('animScore'), 0, scores.overall, 1500);
  }, 100);
}

/* Score Dimensions Card */
function renderDimensionsCard(scores) {
  const dims = [
    { key: 'technical',     label: 'Technical Skills', bar: 'bar-technical',     hint: 'Language match, stack breadth, repo coverage' },
    { key: 'quality',       label: 'Code Quality',     bar: 'bar-quality',       hint: 'Stars earned, forks received, documentation' },
    { key: 'activity',      label: 'Activity Level',   bar: 'bar-activity',      hint: 'Recent pushes, account age, consistency' },
    { key: 'collaboration', label: 'Collaboration',    bar: 'bar-collaboration', hint: 'Followers, community engagement, company affiliation' },
    { key: 'portfolio',     label: 'Portfolio',        bar: 'bar-portfolio',     hint: 'Profile completeness, project diversity, topics' },
  ];

  const rows = dims.map(d => `
    <div class="dim-row">
      <div class="dim-header">
        <span class="dim-label">${d.label}</span>
        <span class="dim-score">${scores[d.key]}/100</span>
      </div>
      <div class="dim-bar-wrap">
        <div class="dim-bar ${d.bar}" id="dbar-${d.key}"></div>
      </div>
      <div class="dim-hint">${d.hint}</div>
    </div>
  `).join('');

  document.getElementById('dimensionsCard').innerHTML = `
    <div class="card-title">Score Breakdown</div>
    <div class="dimension-list">${rows}</div>
  `;

  setTimeout(() => {
    dims.forEach(d => {
      const el = document.getElementById('dbar-' + d.key);
      if (el) el.style.width = scores[d.key] + '%';
    });
  }, 150);
}

/* Language Distribution Chart */
function renderSkillsChart(langs) {
  const sorted = Object.entries(langs).sort((a, b) => b[1] - a[1]).slice(0, 8);
  const labels = sorted.map(([l]) => l);
  const values = sorted.map(([, v]) => v);
  const colors = labels.map(l => LANG_COLORS[l] || '#6875f5');

  document.getElementById('skillsChartCard').innerHTML = `
    <div class="card-title">Language Distribution</div>
    <div class="chart-container"><canvas id="langChart"></canvas></div>
  `;

  new Chart(document.getElementById('langChart'), {
    type: 'doughnut',
    data: {
      labels,
      datasets: [{ data: values, backgroundColor: colors, borderWidth: 2, borderColor: '#fff' }],
    },
    options: {
      plugins: { legend: { position: 'bottom', labels: { font: { size: 10 }, padding: 8 } } },
      cutout: '62%',
      responsive: true,
      maintainAspectRatio: false,
    },
  });
}

/* Competency Radar Chart */
function renderRadarChart(scores) {
  document.getElementById('radarChartCard').innerHTML = `
    <div class="card-title">Competency Radar</div>
    <div class="chart-container"><canvas id="radarChart"></canvas></div>
  `;

  new Chart(document.getElementById('radarChart'), {
    type: 'radar',
    data: {
      labels: ['Technical', 'Quality', 'Activity', 'Collab', 'Portfolio'],
      datasets: [{
        label: 'Score',
        data: [scores.technical, scores.quality, scores.activity, scores.collaboration, scores.portfolio],
        backgroundColor: 'rgba(26,86,219,0.15)',
        borderColor: 'rgba(26,86,219,0.85)',
        pointBackgroundColor: '#1a56db',
        borderWidth: 2,
        pointRadius: 4,
      }],
    },
    options: {
      scales: {
        r: {
          beginAtZero: true,
          max: 100,
          ticks: { stepSize: 25, font: { size: 9 } },
          pointLabels: { font: { size: 10, weight: '600' } },
        },
      },
      plugins: { legend: { display: false } },
      responsive: true,
      maintainAspectRatio: false,
    },
  });
}

/* Role Fit Matrix */
function renderJobMatchCard(scores) {
  const items = scores.roleMatches.map(r => {
    const color = r.pct >= 70 ? '#0e9f6e' : r.pct >= 40 ? '#1a56db' : '#9ca3af';
    return `
      <div class="job-match-item">
        <div class="jm-role">${r.label}</div>
        <div class="jm-bar-wrap"><div class="jm-bar" style="width:${r.pct}%;background:${color}"></div></div>
        <div class="jm-pct">${r.pct}% match</div>
      </div>
    `;
  }).join('');

  document.getElementById('jobMatchCard').innerHTML = `
    <div class="card-title">Role Fit Matrix</div>
    <div class="job-match-grid">${items}</div>
  `;
}

/* Top Repositories */
function renderTopReposCard(repos) {
  const own = repos.filter(r => !r.fork);
  const top = [...own].sort((a, b) => b.stargazers_count - a.stargazers_count).slice(0, 5);

  const items = top.map(r => {
    const dotColor = LANG_COLORS[r.language] || '#9ca3af';
    return `
      <a class="repo-item" href="${esc(r.html_url)}" target="_blank" rel="noopener">
        <span class="repo-icon">&#128193;</span>
        <div class="repo-info">
          <div class="repo-name">${esc(r.name)}</div>
          <div class="repo-desc">${esc(r.description || 'No description provided')}</div>
          <div class="repo-stats">
            ${r.language ? `<span class="repo-stat"><span class="lang-dot" style="background:${dotColor}"></span>${esc(r.language)}</span>` : ''}
            <span class="repo-stat">&#11088; ${r.stargazers_count}</span>
            <span class="repo-stat">&#127860; ${r.forks_count}</span>
          </div>
        </div>
      </a>
    `;
  }).join('');

  document.getElementById('topReposCard').innerHTML = `
    <div class="card-title">Top Repositories</div>
    <div class="repo-list">${items || '<p style="color:var(--text-sm);font-size:0.85rem">No public repositories found.</p>'}</div>
  `;
}

/* ===== Utilities ===== */
function animateNumber(el, start, end, duration) {
  let startTime = null;
  function step(ts) {
    if (!startTime) startTime = ts;
    const p = Math.min((ts - startTime) / duration, 1);
    el.textContent = Math.floor(p * (end - start) + start);
    if (p < 1) requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
}

/* Simple HTML escape to prevent XSS when injecting user-supplied strings */
function esc(str) {
  if (str == null) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
