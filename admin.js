/* ==========================================================================
   IPTI ADMIN PORTAL — CLIENT LOGIC & CRM ENGINE
   Handles Authentication, Stats, Lead Filtering, Live Updates & CSV Export
   ========================================================================== */

(function cleanBrowserUrl() {
  if (typeof window === 'undefined' || !window.history || !window.history.replaceState) return;
  const p = window.location.pathname;
  const s = window.location.search && window.location.search !== '?' ? window.location.search : '';
  if (p.endsWith('.html')) {
    window.history.replaceState(null, '', p.replace(/\.html$/, '') + s + window.location.hash);
  } else if (window.location.search === '?') {
    window.history.replaceState(null, '', p + window.location.hash);
  }
})();

let currentToken = localStorage.getItem('ipti_admin_token') || '';
let currentEnquiryId = null;
let allEnquiriesCache = [];
let allProgramsCache = [];
let allCategoriesCache = [];
let allCertificatesCache = [];
let isCandidatesUnlocked = sessionStorage.getItem('ipti_candidates_unlocked') === '1';

function formatDateTimeUpper(dateInput, opts) {
  return new Date(dateInput).toLocaleString('en-IN', opts).replace(/\b(am|pm)\b/gi, m => m.toUpperCase());
}

document.addEventListener('DOMContentLoaded', () => {
  initAuth();
  initDashboardControls();
  initViewTabs();
  initCandidateManagement();
  initProgramManagement();
  initCertificateManagement();
});

/* --------------------------------------------------------------------------
   01. AUTHENTICATION & SESSION MANAGEMENT
   -------------------------------------------------------------------------- */
function initAuth() {
  const loginOverlay = document.getElementById('loginOverlay');
  const adminApp = document.getElementById('adminApp');
  const loginForm = document.getElementById('adminLoginForm');
  const togglePassBtn = document.getElementById('togglePasswordBtn');
  const passwordInput = document.getElementById('adminPassword');
  const logoutBtn = document.getElementById('adminLogoutBtn');

  // Check existing session
  if (currentToken) {
    verifySession();
  } else {
    showLogin();
  }

  // Toggle password visibility
  if (togglePassBtn && passwordInput) {
    togglePassBtn.addEventListener('click', () => {
      const type = passwordInput.getAttribute('type') === 'password' ? 'text' : 'password';
      passwordInput.setAttribute('type', type);
      const icon = document.getElementById('passwordEyeIcon');
      if (icon) {
        icon.className = type === 'password' ? 'fa-solid fa-eye' : 'fa-solid fa-eye-slash';
      }
    });
  }

  // Login submission
  if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const username = document.getElementById('adminUsername').value.trim();
      const password = document.getElementById('adminPassword').value;
      const submitBtn = document.getElementById('loginBtn');
      const originalText = submitBtn.innerHTML;

      try {
        submitBtn.disabled = true;
        submitBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Authenticating...';

        const res = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username, password })
        });

        const data = await res.json();

        if (data.success && data.token) {
          currentToken = data.token;
          localStorage.setItem('ipti_admin_token', data.token);
          if (data.user && data.user.username) {
            localStorage.setItem('ipti_admin_user', data.user.username);
            document.getElementById('currentAdminName').innerText = data.user.username;
          }
          showApp();
          loadDashboardData();
        } else {
          alert('Authentication Failed: ' + (data.error || 'Invalid credentials'));
        }
      } catch (err) {
        console.error('Login error:', err);
        // Fallback for standalone preview if server isn't on same port
        if (username === 'admin' && password === 'ipti@admin2026') {
          currentToken = 'demo_token';
          localStorage.setItem('ipti_admin_token', 'demo_token');
          showApp();
          loadDashboardData();
        } else {
          alert('Could not connect to auth server: ' + err.message);
        }
      } finally {
        submitBtn.disabled = false;
        submitBtn.innerHTML = originalText;
      }
    });
  }

  // Logout
  if (logoutBtn) {
    logoutBtn.addEventListener('click', () => {
      if (confirm('Are you sure you want to log out of the IPTI Admin Portal?')) {
        localStorage.removeItem('ipti_admin_token');
        localStorage.removeItem('ipti_admin_user');
        sessionStorage.removeItem('ipti_candidates_unlocked');
        isCandidatesUnlocked = false;
        currentToken = '';
        showLogin();
      }
    });
  }
}

async function verifySession() {
  try {
    const res = await fetch('/api/auth/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: currentToken })
    });
    const data = await res.json();
    if (data.success && data.valid) {
      showApp();
      loadDashboardData();
    } else {
      showLogin();
    }
  } catch (e) {
    // If backend isn't responding or offline, accept stored token
    showApp();
    loadDashboardData();
  }
}

function showLogin() {
  document.getElementById('loginOverlay').classList.remove('hidden');
  document.getElementById('adminApp').classList.add('hidden');
}

function showApp() {
  document.getElementById('loginOverlay').classList.add('hidden');
  document.getElementById('adminApp').classList.remove('hidden');
  const storedUser = localStorage.getItem('ipti_admin_user') || 'Administrator';
  document.getElementById('currentAdminName').innerText = storedUser;
}

/* --------------------------------------------------------------------------
   02. DASHBOARD DATA LOADING & STATS
   -------------------------------------------------------------------------- */
async function loadDashboardData() {
  const tasks = [
    fetchStats(),
    fetchEnquiries(),
    fetchPrograms(),
    fetchProgramAnalytics(),
    fetchCertificates(),
    fetchCertificateStats()
  ];
  if (isCandidatesUnlocked) {
    tasks.push(fetchCandidates(), fetchCandidateStats());
  }
  await Promise.all(tasks);
}

async function fetchStats() {
  try {
    const res = await fetch('/api/enquiries/stats', {
      headers: { 'Authorization': `Bearer ${currentToken}` }
    });
    if (!res.ok) return;
    const data = await res.json();

    if (data.success && data.stats) {
      const s = data.stats;
      const statTotalEl = document.getElementById('statTotal');
      const statTodayEl = document.getElementById('statToday');
      const statProgramsEl = document.getElementById('statPrograms');
      const statInterestedEl = document.getElementById('statInterested');
      const statConvertedEl = document.getElementById('statConverted');
      const statNotInterestedEl = document.getElementById('statNotInterested');

      if (statTotalEl) statTotalEl.innerText = s.total || 0;
      if (statTodayEl) statTodayEl.innerText = s.today || 0;
      if (statProgramsEl && Array.isArray(allProgramsCache) && allProgramsCache.length > 0) {
        statProgramsEl.innerText = allProgramsCache.length;
      }
      if (statInterestedEl) statInterestedEl.innerText = s.interested || 0;
      if (statConvertedEl) statConvertedEl.innerText = s.converted || 0;
      if (statNotInterestedEl) statNotInterestedEl.innerText = s.notInterested || 0;

      // Update lead status tab count badges in Enquiries CRM
      const tabCountAll = document.getElementById('tabCountAll');
      const tabCountInterested = document.getElementById('tabCountInterested');
      const tabCountConverted = document.getElementById('tabCountConverted');
      const tabCountNotInterested = document.getElementById('tabCountNotInterested');
      const tabCountPending = document.getElementById('tabCountPending');
      const navInterestedPill = document.getElementById('navInterestedPill');

      if (tabCountAll) tabCountAll.innerText = s.total || 0;
      if (tabCountInterested) tabCountInterested.innerText = s.interested || 0;
      if (tabCountConverted) tabCountConverted.innerText = s.converted || 0;
      if (tabCountNotInterested) tabCountNotInterested.innerText = s.notInterested || 0;
      if (tabCountPending) tabCountPending.innerText = s.pending || 0;
      if (navInterestedPill) navInterestedPill.innerText = s.interested || 0;
    }
  } catch (err) {
    console.warn('Could not fetch stats from backend:', err);
  }
}

async function fetchEnquiries() {
  const tableBody = document.getElementById('enquiriesTableBody');
  const search = document.getElementById('searchInput').value.trim();
  const course = document.getElementById('courseFilter').value;
  const interest = document.getElementById('interestFilter') ? document.getElementById('interestFilter').value : 'All';

  try {
    let url = `/api/enquiries?course=${encodeURIComponent(course)}`;
    if (interest && interest !== 'All') url += `&interest=${encodeURIComponent(interest)}`;
    if (search) url += `&search=${encodeURIComponent(search)}`;

    const res = await fetch(url, {
      headers: { 'Authorization': `Bearer ${currentToken}` }
    });

    if (!res.ok) {
      throw new Error(`Server returned HTTP ${res.status}`);
    }

    const data = await res.json();
    if (data.success && Array.isArray(data.data)) {
      allEnquiriesCache = data.data;
      renderTable(data.data);
    } else {
      renderEmptyTable('No enquiry records found matching your filters.');
    }
  } catch (err) {
    console.error('Error fetching enquiries:', err);
    renderEmptyTable(`Could not load records: ${err.message}. Click Refresh to try again.`);
  }
}

/* --------------------------------------------------------------------------
   03. RENDER TABLE & DATA ROWS
   -------------------------------------------------------------------------- */
function renderTable(list) {
  const tableBody = document.getElementById('enquiriesTableBody');
  if (!list || list.length === 0) {
    renderEmptyTable('No enquiries registered yet.');
    return;
  }

  tableBody.innerHTML = list.map(item => {
    const dateFormatted = formatDateTimeUpper(item.createdAt, {
      day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true
    });

    const cleanPhone = (item.phone || '').replace(/[^0-9]/g, '');
    const waUrl = `https://wa.me/${cleanPhone}?text=Hello%20${encodeURIComponent(item.fullName)},%20Greetings%20from%20IPTI%20(Institute%20of%20Professional%20Training%20%26%20Innovation).%20We%20received%20your%20enquiry%20regarding%20${encodeURIComponent(item.course)}%20(Ref:%20${encodeURIComponent(item.trackingId)}).`;

    const interest = item.interest || 'Pending';
    const interestClass = interest.toLowerCase().replace(/\s+/g, '-');

    return `
      <tr data-id="${item.id}">
        <td>
          <div class="candidate-cell">
            <span class="candidate-name">${escapeHtml(item.fullName)}</span>
            <div class="candidate-contact">
              <span><i class="fa-solid fa-envelope"></i> ${escapeHtml(item.email)}</span>
              <span>•</span>
              <span><i class="fa-solid fa-phone"></i> ${escapeHtml(item.phone)}</span>
            </div>
          </div>
        </td>

        <td class="course-cell">
          <span class="course-name">${escapeHtml(item.course || 'General Training')}</span>
        </td>

        <td>
          <select class="interest-pill-select ${interestClass}" onchange="updateLeadInterest('${item.id}', this.value, event)" title="Change candidate lead status">
            <option value="Pending" ${interest === 'Pending' ? 'selected' : ''}>Pending</option>
            <option value="Interested" ${interest === 'Interested' ? 'selected' : ''}>Interested</option>
            <option value="Not Interested" ${interest === 'Not Interested' ? 'selected' : ''}>Not Interested</option>
            <option value="Converted" ${interest === 'Converted' ? 'selected' : ''}>Converted</option>
          </select>
        </td>

        <td>
          <span class="tracking-cell">${escapeHtml(item.trackingId)}</span>
          <span class="tracking-date">${dateFormatted}</span>
        </td>

        <td>
          <div class="table-actions">
            <a href="${waUrl}" target="_blank" class="action-icon-btn whatsapp" title="Chat on WhatsApp">
              <i class="fa-brands fa-whatsapp"></i>
            </a>
            <a href="tel:${cleanPhone}" class="action-icon-btn call" title="Call Candidate">
              <i class="fa-solid fa-phone"></i>
            </a>
            <a href="mailto:${encodeURIComponent(item.email)}" class="action-icon-btn" title="Send Email">
              <i class="fa-solid fa-envelope"></i>
            </a>
          </div>
        </td>

        <td>
          <div class="table-actions">
            <button class="action-icon-btn" onclick="openDetailModal('${item.id}')" title="View Full Dossier & Notes">
              <i class="fa-solid fa-file-pen"></i>
            </button>
            <button class="action-icon-btn" style="color: #0d9488;" onclick="openConvertLeadModal('${item.id}')" title="Convert Lead to Enrolled Candidate">
              <i class="fa-solid fa-user-plus"></i>
            </button>
            <button class="action-icon-btn delete" onclick="deleteEnquiry('${item.id}', '${escapeHtml(item.fullName)}')" title="Delete Record">
              <i class="fa-solid fa-trash-can"></i>
            </button>
          </div>
        </td>
      </tr>
    `;
  }).join('');
}

window.updateLeadInterest = async function(id, newInterest, event) {
  try {
    const res = await fetch(`/api/enquiries/${id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${currentToken}`
      },
      body: JSON.stringify({ interest: newInterest })
    });

    const data = await res.json();
    if (data.success) {
      const item = allEnquiriesCache.find(e => e.id === id);
      if (item) item.interest = newInterest;

      if (event && event.target) {
        event.target.className = `interest-pill-select ${newInterest.toLowerCase().replace(/\s+/g, '-')}`;
      }

      // Re-fetch stats immediately to update KPI numbers and lead tab badges live
      fetchStats();
    } else {
      alert('Could not update interest status: ' + (data.error || 'Server error'));
    }
  } catch (err) {
    alert('Network error updating interest: ' + err.message);
  }
};

function renderEmptyTable(message) {
  const tableBody = document.getElementById('enquiriesTableBody');
  tableBody.innerHTML = `
    <tr>
      <td colspan="5">
        <div class="empty-state">
          <i class="fa-solid fa-inbox"></i>
          <p>${message}</p>
        </div>
      </td>
    </tr>
  `;
}

function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/* --------------------------------------------------------------------------
   04. CONTROLS TOOLBAR & EXPORT
   -------------------------------------------------------------------------- */
function initDashboardControls() {
  const searchInput = document.getElementById('searchInput');
  const courseFilter = document.getElementById('courseFilter');
  const interestFilter = document.getElementById('interestFilter');
  const refreshBtn = document.getElementById('refreshBtn');
  const exportCsvBtn = document.getElementById('exportCsvBtn');

  let debounceTimer;
  if (searchInput) {
    searchInput.addEventListener('input', () => {
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(fetchEnquiries, 300);
    });
  }

  if (courseFilter) courseFilter.addEventListener('change', fetchEnquiries);

  // Lead Interest Status Filter Tabs
  const leadTabs = document.querySelectorAll('#leadStatusTabs .lead-tab-btn');
  leadTabs.forEach(btn => {
    btn.addEventListener('click', () => {
      leadTabs.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const val = btn.dataset.interest || 'All';
      if (interestFilter) {
        interestFilter.value = val;
      }
      fetchEnquiries();
    });
  });

  if (interestFilter) {
    interestFilter.addEventListener('change', () => {
      const targetVal = interestFilter.value || 'All';
      const matchingTab = document.querySelector(`#leadStatusTabs .lead-tab-btn[data-interest="${targetVal}"]`);
      if (matchingTab) {
        leadTabs.forEach(b => b.classList.remove('active'));
        matchingTab.classList.add('active');
      }
      fetchEnquiries();
    });
  }

  if (refreshBtn) {
    refreshBtn.addEventListener('click', () => {
      refreshBtn.innerHTML = '<i class="fa-solid fa-rotate fa-spin"></i> Loading...';
      loadDashboardData().finally(() => {
        refreshBtn.innerHTML = '<i class="fa-solid fa-rotate"></i> <span>Refresh</span>';
      });
    });
  }

  if (exportCsvBtn) {
    exportCsvBtn.addEventListener('click', () => {
      // Trigger CSV download with token parameter
      const rawUrl = `/api/enquiries/export/csv?token=${encodeURIComponent(currentToken)}`;
      window.open(window.iptiResolveUrl ? window.iptiResolveUrl(rawUrl) : rawUrl, '_blank');
    });
  }

  initDetailModalHandlers();
}

/* --------------------------------------------------------------------------
   05. ENQUIRY DOSSIER & NOTES MODAL
   -------------------------------------------------------------------------- */
function initDetailModalHandlers() {
  const modal = document.getElementById('detailModal');
  const closeBtn = document.getElementById('closeDetailModalBtn');
  const closeBottomBtn = document.getElementById('closeModalBottomBtn');
  const addNoteForm = document.getElementById('addNoteForm');
  const deleteBtn = document.getElementById('deleteEnquiryFromModalBtn');

  function closeModal() {
    modal.classList.remove('open');
    currentEnquiryId = null;
  }

  if (closeBtn) closeBtn.addEventListener('click', closeModal);
  if (closeBottomBtn) closeBottomBtn.addEventListener('click', closeModal);

  modal.addEventListener('click', (e) => {
    if (e.target === modal) closeModal();
  });

  // Add internal note
  if (addNoteForm) {
    addNoteForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const input = document.getElementById('newNoteInput');
      const noteText = input.value.trim();
      if (!noteText || !currentEnquiryId) return;

      try {
        const res = await fetch(`/api/enquiries/${currentEnquiryId}`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${currentToken}`
          },
          body: JSON.stringify({ newNote: noteText })
        });

        const data = await res.json();
        if (data.success && data.data) {
          input.value = '';
          renderNotes(data.data.notes || []);
        } else {
          alert('Could not add note: ' + (data.error || 'Unknown error'));
        }
      } catch (err) {
        alert('Error adding note: ' + err.message);
      }
    });
  }

  // Delete lead from modal
  if (deleteBtn) {
    deleteBtn.addEventListener('click', () => {
      if (!currentEnquiryId) return;
      const candidateName = document.getElementById('modalCandidateName').innerText;
      deleteEnquiry(currentEnquiryId, candidateName, () => {
        closeModal();
      });
    });
  }
}

window.openDetailModal = function(id) {
  const item = allEnquiriesCache.find(x => x.id === id);
  if (!item) return;

  currentEnquiryId = id;
  const modal = document.getElementById('detailModal');

  document.getElementById('modalCandidateName').innerText = item.fullName;
  document.getElementById('modalTrackingId').innerText = item.trackingId;
  document.getElementById('modalEmail').innerText = item.email;
  document.getElementById('modalPhone').innerText = item.phone + (item.whatsapp ? ` (WA: ${item.whatsapp})` : '');
  document.getElementById('modalCourse').innerText = item.course || 'N/A';
  document.getElementById('modalExperience').innerText = item.experience || 'Not specified';
  document.getElementById('modalSource').innerText = item.source || 'Website Form';
  document.getElementById('modalMessage').innerText = item.message || 'No specific requirements submitted.';

  const modalInterestSelect = document.getElementById('modalInterestSelect');
  if (modalInterestSelect) {
    modalInterestSelect.value = item.interest || 'Pending';
  }

  const updateInterestBtn = document.getElementById('updateModalInterestBtn');
  if (updateInterestBtn) {
    updateInterestBtn.onclick = async () => {
      if (!currentEnquiryId || !modalInterestSelect) return;
      const newInterest = modalInterestSelect.value;
      await updateLeadInterest(currentEnquiryId, newInterest);
      alert(`Candidate interest status updated to "${newInterest}".`);
      fetchEnquiries();
    };
  }

  renderNotes(item.notes || []);

  modal.classList.add('open');
};

function renderNotes(notes) {
  const container = document.getElementById('notesContainer');
  if (!notes || notes.length === 0) {
    container.innerHTML = '<p style="font-size: 0.8rem; color: var(--text-dim); font-style: italic;">No activity or counselor notes recorded yet.</p>';
    return;
  }

  container.innerHTML = notes.map(n => `
    <div class="note-bubble">
      <div>${escapeHtml(n.note)}</div>
      <div class="note-meta">
        <span>By: <strong>${escapeHtml(n.author || 'Admin')}</strong></span>
        <span>${formatDateTimeUpper(n.timestamp, { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true })}</span>
      </div>
    </div>
  `).join('');
}

window.deleteEnquiry = async function(id, name, onSuccess) {
  if (!confirm(`Are you sure you want to permanently delete the lead record for "${name}"?`)) {
    return;
  }

  try {
    const res = await fetch(`/api/enquiries/${id}`, {
      method: 'DELETE',
      headers: { 'Authorization': `Bearer ${currentToken}` }
    });

    const data = await res.json();
    if (data.success) {
      alert(`Lead record for "${name}" deleted.`);
      fetchStats();
      fetchEnquiries();
      if (typeof onSuccess === 'function') onSuccess();
    } else {
      alert('Delete failed: ' + (data.error || 'Server error'));
    }
  } catch (err) {
    alert('Error deleting enquiry: ' + err.message);
  }
};


/* ==========================================================================
   06. TABS NAVIGATION & PROGRAM MANAGEMENT ENGINE
   ========================================================================== */

function initViewTabs() {
  const tabEnquiries = document.getElementById('tabNavEnquiries');
  const tabCandidates = document.getElementById('tabNavCandidates');
  const tabPrograms = document.getElementById('tabNavPrograms');
  const tabCertificates = document.getElementById('tabNavCertificates');
  const viewEnquiries = document.getElementById('viewEnquiries');
  const viewCandidates = document.getElementById('viewCandidates');
  const viewPrograms = document.getElementById('viewPrograms');
  const viewCertificates = document.getElementById('viewCertificates');
  const statCardPrograms = document.getElementById('statCardPrograms');
  const statCardConverted = document.getElementById('statCardConverted');

  if (!tabEnquiries || !tabPrograms) return;

  function showEnquiriesView() {
    tabEnquiries.classList.add('active');
    if (tabCandidates) tabCandidates.classList.remove('active');
    tabPrograms.classList.remove('active');
    if (tabCertificates) tabCertificates.classList.remove('active');

    viewEnquiries.classList.remove('hidden');
    if (viewCandidates) viewCandidates.classList.add('hidden');
    viewPrograms.classList.add('hidden');
    if (viewCertificates) viewCertificates.classList.add('hidden');

    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function renderCandidatesAccessState() {
    const lockSec = document.getElementById('candidatesLockSection');
    const unlockedSec = document.getElementById('candidatesUnlockedContent');
    if (isCandidatesUnlocked) {
      if (lockSec) lockSec.classList.add('hidden');
      if (unlockedSec) unlockedSec.classList.remove('hidden');
      fetchCandidates();
      fetchCandidateStats();
    } else {
      if (lockSec) lockSec.classList.remove('hidden');
      if (unlockedSec) unlockedSec.classList.add('hidden');
      const passInput = document.getElementById('candidatesLockPassword');
      const errEl = document.getElementById('candidatesLockError');
      if (errEl) { errEl.style.display = 'none'; errEl.innerText = ''; }
      if (passInput) {
        passInput.value = '';
        setTimeout(() => passInput.focus(), 50);
      }
    }
  }

  const lockForm = document.getElementById('candidatesLockForm');
  const toggleLockPassBtn = document.getElementById('toggleCandidatesLockPassBtn');
  if (toggleLockPassBtn) {
    toggleLockPassBtn.addEventListener('click', () => {
      const inp = document.getElementById('candidatesLockPassword');
      if (!inp) return;
      const isPass = inp.type === 'password';
      inp.type = isPass ? 'text' : 'password';
      const icon = toggleLockPassBtn.querySelector('i');
      if (icon) icon.className = isPass ? 'fa-regular fa-eye-slash' : 'fa-regular fa-eye';
    });
  }

  if (lockForm) {
    lockForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const passInput = document.getElementById('candidatesLockPassword');
      const errEl = document.getElementById('candidatesLockError');
      const submitBtn = document.getElementById('candidatesLockSubmitBtn');
      const password = passInput ? passInput.value : '';
      if (!password) return;

      if (errEl) { errEl.style.display = 'none'; errEl.innerText = ''; }
      const origHtml = submitBtn ? submitBtn.innerHTML : '';
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> <span>Verifying...</span>';
      }

      try {
        const res = await fetch('/api/admin/verify-candidates-password', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${currentToken}`
          },
          body: JSON.stringify({ password })
        });
        const data = await res.json();
        if (res.ok && data.success) {
          isCandidatesUnlocked = true;
          sessionStorage.setItem('ipti_candidates_unlocked', '1');
          renderCandidatesAccessState();
        } else {
          if (errEl) {
            errEl.innerText = data.error || 'Incorrect access password.';
            errEl.style.display = 'block';
          }
        }
      } catch (err) {
        if (errEl) {
          errEl.innerText = 'Verification error: ' + err.message;
          errEl.style.display = 'block';
        }
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.innerHTML = origHtml;
        }
      }
    });
  }

  function showCandidatesView() {
    if (tabCandidates) tabCandidates.classList.add('active');
    tabEnquiries.classList.remove('active');
    tabPrograms.classList.remove('active');
    if (tabCertificates) tabCertificates.classList.remove('active');

    if (viewCandidates) viewCandidates.classList.remove('hidden');
    viewEnquiries.classList.add('hidden');
    viewPrograms.classList.add('hidden');
    if (viewCertificates) viewCertificates.classList.add('hidden');

    renderCandidatesAccessState();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function showProgramsView(scrollToAnalytics = true) {
    tabPrograms.classList.add('active');
    tabEnquiries.classList.remove('active');
    if (tabCandidates) tabCandidates.classList.remove('active');
    if (tabCertificates) tabCertificates.classList.remove('active');

    viewPrograms.classList.remove('hidden');
    viewEnquiries.classList.add('hidden');
    if (viewCandidates) viewCandidates.classList.add('hidden');
    if (viewCertificates) viewCertificates.classList.add('hidden');
    
    // Refresh latest programs
    fetchPrograms();

    setTimeout(() => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }, 60);
  }

  function showCertificatesView() {
    if (tabCertificates) tabCertificates.classList.add('active');
    tabEnquiries.classList.remove('active');
    if (tabCandidates) tabCandidates.classList.remove('active');
    tabPrograms.classList.remove('active');

    if (viewCertificates) viewCertificates.classList.remove('hidden');
    viewEnquiries.classList.add('hidden');
    if (viewCandidates) viewCandidates.classList.add('hidden');
    viewPrograms.classList.add('hidden');

    fetchCertificates();
    fetchCertificateStats();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  tabEnquiries.addEventListener('click', showEnquiriesView);
  if (tabCandidates) tabCandidates.addEventListener('click', showCandidatesView);
  tabPrograms.addEventListener('click', () => showProgramsView(true));
  if (tabCertificates) tabCertificates.addEventListener('click', showCertificatesView);

  if (statCardPrograms) {
    statCardPrograms.addEventListener('click', () => showProgramsView(true));
  }
  if (statCardConverted) {
    statCardConverted.addEventListener('click', showCandidatesView);
  }

  // Support direct hash routing
  if (window.location.hash === '#candidates' || window.location.hash === '#students') {
    showCandidatesView();
  } else if (window.location.hash === '#programs' || window.location.hash === '#analytics') {
    showProgramsView(true);
  } else if (window.location.hash === '#certificates' || window.location.hash === '#certifications') {
    showCertificatesView();
  }

  window.addEventListener('hashchange', () => {
    if (window.location.hash === '#candidates' || window.location.hash === '#students') {
      showCandidatesView();
    } else if (window.location.hash === '#programs' || window.location.hash === '#analytics') {
      showProgramsView(true);
    } else if (window.location.hash === '#certificates' || window.location.hash === '#certifications') {
      showCertificatesView();
    } else if (window.location.hash === '#enquiries') {
      showEnquiriesView();
    }
  });
}

/* --------------------------------------------------------------------------
   07. FETCH & RENDER PROGRAMS (ADMIN DESK)
   -------------------------------------------------------------------------- */
async function fetchPrograms() {
  const grid = document.getElementById('adminProgramsGrid');
  const badge = document.getElementById('activeProgramsCountBadge');
  const statPrograms = document.getElementById('statPrograms');

  try {
    const res = await fetch('/api/programs?all=true');
    const data = await res.json();

    if (data.success && Array.isArray(data.data)) {
      allProgramsCache = data.data;
      if (badge) badge.innerText = `${data.data.length} Active Courses`;
      if (statPrograms) statPrograms.innerText = data.data.length;
      renderAdminPrograms(data.data);
      fetchCategories();

      const certProgSelect = document.getElementById('certFormProgram');
      if (certProgSelect && data.data.length > 0) {
        const curVal = certProgSelect.value;
        certProgSelect.innerHTML = data.data
          .map(p => `<option value="${escapeHtml(p.title)}">${escapeHtml(p.title)}</option>`)
          .join('');
        if (curVal && data.data.some(p => p.title === curVal)) {
          certProgSelect.value = curVal;
        }
      }
    } else {
      if (grid) grid.innerHTML = '<p style="color: var(--text-muted);">No programs configured.</p>';
    }
  } catch (err) {
    console.error('Error fetching programs:', err);
    if (grid) grid.innerHTML = `<p style="color: #dc2626;">Error loading programs: ${err.message}</p>`;
  }
}

function renderAdminPrograms(programs) {
  const grid = document.getElementById('adminProgramsGrid');
  if (!grid) return;

  if (programs.length === 0) {
    grid.innerHTML = '<div style="grid-column: 1/-1; text-align: center; padding: 30px; color: var(--text-muted);"><p>No training programs found. Click "Add New Training Program" above to create one.</p></div>';
    return;
  }

  grid.innerHTML = programs.map(p => {
    const tags = Array.isArray(p.techTags) ? p.techTags : [];
    return `
      <div class="admin-program-card" data-id="${p.id}">
        <div class="admin-program-card-header">
          <span class="admin-prog-badge">
            <i class="fa-solid ${p.icon || 'fa-graduation-cap'}"></i>
            ${escapeHtml(p.badge || 'Specialized Track')}
          </span>
          <div class="admin-prog-actions">
            <button class="action-icon-btn" onclick="editProgram('${p.id}')" title="Edit Course Details">
              <i class="fa-solid fa-pen"></i>
            </button>
            <button class="action-icon-btn delete" onclick="deleteProgram('${p.id}', '${escapeHtml(p.title)}')" title="Delete Course">
              <i class="fa-solid fa-trash-can"></i>
            </button>
          </div>
        </div>

        <h3>${escapeHtml(p.title)}</h3>
        <p>${escapeHtml(p.description)}</p>

        <div class="admin-prog-specs">
          <div>Duration: <strong>${escapeHtml(p.duration || '3-4 Months')}</strong></div>
          <div>Practical: <strong>${escapeHtml(p.labHours || '100+ Hrs')}</strong></div>
          <div>Standard: <strong>${escapeHtml(p.credentials || 'Certified')}</strong></div>
        </div>

        <div class="admin-prog-tags">
          ${tags.map(t => `<span class="tech-tag">${escapeHtml(t)}</span>`).join('')}
        </div>

        ${p.syllabusUrl ? `
        <div class="admin-prog-syllabus">
          <div class="admin-prog-syllabus-name" title="${escapeHtml(p.syllabusFilename || 'Syllabus Attached')}">
            <i class="fa-solid fa-file-pdf" style="color: #dc2626; flex-shrink: 0;"></i>
            <span>${escapeHtml(p.syllabusFilename || 'Syllabus Attached')}</span>
          </div>
          <a href="${(window.iptiResolveUrl ? window.iptiResolveUrl(p.syllabusUrl) : p.syllabusUrl)}${p.syllabusUrl.includes('?') ? '&' : '?'}download=1" target="_blank" rel="noopener" download class="admin-prog-syllabus-dl">
            <i class="fa-solid fa-download"></i> Download
          </a>
        </div>
        ` : `
        <div class="admin-prog-syllabus-empty">
          No syllabus uploaded yet
        </div>
        `}
      </div>
    `;
  }).join('');
}

/* --------------------------------------------------------------------------
   08. PROGRAM LEAD DEMAND ANALYTICS ENGINE
   -------------------------------------------------------------------------- */
async function fetchProgramAnalytics() {
  // Program analytics card removed from UI
  return;
}

function computeLocalAnalytics() {
  return;

  const programs = allProgramsCache && allProgramsCache.length > 0 ? allProgramsCache : [
    { title: "Industrial Automation & Robotics (PLC/SCADA)", category: "automation" },
    { title: "Embedded Systems & IoT Engineering", category: "embedded" },
    { title: "CAD/CAM & Mechanical Product Design", category: "mechanical" },
    { title: "Full-Stack Software Engineering", category: "software" },
    { title: "AI, Machine Learning & Vision Systems", category: "software" },
    { title: "Electric Vehicle (EV) Systems & BMS", category: "mechanical" }
  ];

  const enquiries = Array.isArray(allEnquiriesCache) ? allEnquiriesCache : [];
  const total = enquiries.length;

  const breakdown = programs.map(p => {
    const pTitle = (p.title || '').toLowerCase();
    const matching = enquiries.filter(e => {
      const c = (e.course || '').toLowerCase();
      return c.includes(pTitle) || pTitle.includes(c) ||
             (pTitle.includes('automation') && c.includes('automation')) ||
             (pTitle.includes('embedded') && c.includes('embedded')) ||
             (pTitle.includes('cad') && (c.includes('cad') || c.includes('mechanical'))) ||
             (pTitle.includes('full-stack') && (c.includes('full-stack') || c.includes('software'))) ||
             (pTitle.includes('ai') && (c.includes('ai') || c.includes('machine learning'))) ||
             (pTitle.includes('electric vehicle') && (c.includes('electric') || c.includes('ev')));
    });

    const count = matching.length;
    const share = total > 0 ? Math.round((count / total) * 100) : 0;
    const modes = {
      classroom: matching.filter(e => (e.learningMode || '').toLowerCase().includes('classroom')).length,
      online: matching.filter(e => (e.learningMode || '').toLowerCase().includes('online')).length,
      hybrid: matching.filter(e => (e.learningMode || '').toLowerCase().includes('hybrid') || (e.learningMode || '').toLowerCase().includes('weekend')).length
    };

    return {
      title: p.title,
      category: p.category,
      enquiriesCount: count,
      sharePercentage: share,
      modes
    };
  });

  breakdown.sort((a, b) => b.enquiriesCount - a.enquiriesCount);

  if (summaryTag && breakdown[0] && breakdown[0].enquiriesCount > 0) {
    summaryTag.innerText = `Top Demand: ${breakdown[0].title} (${breakdown[0].enquiriesCount} leads)`;
  } else if (summaryTag) {
    summaryTag.innerText = `${programs.length} Courses Tracked`;
  }

  renderProgramAnalytics(breakdown, total);
}

function renderProgramAnalytics(breakdown, total) {
  return;

  if (breakdown.length === 0) {
    container.innerHTML = '<p style="color: var(--text-muted); font-size: 0.85rem;">No leads recorded yet for analytics.</p>';
    return;
  }

  container.innerHTML = breakdown.map(item => {
    const percent = item.sharePercentage || 0;
    const count = item.enquiriesCount || 0;
    const m = item.modes || { classroom: 0, online: 0, hybrid: 0 };

    return `
      <div class="analytics-prog-row">
        <div class="analytics-prog-header">
          <span>${escapeHtml(item.title)}</span>
          <span style="font-family: var(--font-mono); font-size: 0.88rem; color: var(--primary);">
            ${count} leads (${percent}%)
          </span>
        </div>

        <div class="analytics-prog-bar-track">
          <div class="analytics-prog-bar-fill" style="width: ${Math.max(percent, count > 0 ? 8 : 0)}%;"></div>
        </div>

        <div class="prog-modes-badge-row">
          <span style="text-transform: capitalize; font-weight: 600; color: var(--text-dim);">
            Track: ${escapeHtml(item.category)}
          </span>
          <div style="display: flex; gap: 6px;">
            <span class="prog-mode-pill">Classroom: ${m.classroom}</span>
            <span class="prog-mode-pill">Online: ${m.online}</span>
            <span class="prog-mode-pill">Hybrid: ${m.hybrid}</span>
          </div>
        </div>
      </div>
    `;
  }).join('');
}

/* --------------------------------------------------------------------------
   09. PROGRAM MODAL & CRUD LOGIC
   -------------------------------------------------------------------------- */
async function fetchCategories() {
  try {
    const res = await fetch('/api/categories');
    const data = await res.json();
    if (data.success && Array.isArray(data.data)) {
      allCategoriesCache = data.data;
      populateCategoryDropdown();
      renderCategoryManagerList();
    }
  } catch (err) {
    console.error('Error fetching categories:', err);
  }
}

function populateCategoryDropdown(selectedSlug) {
  const select = document.getElementById('progFormCategory');
  if (!select) return;
  const currentVal = selectedSlug !== undefined ? selectedSlug : select.value;
  const cats = allCategoriesCache.length > 0 ? allCategoriesCache : [
    { slug: 'automation', name: 'Automation & Robotics' },
    { slug: 'embedded', name: 'Embedded & IoT' },
    { slug: 'mechanical', name: 'Mechanical CAD/CAM' },
    { slug: 'software', name: 'Software & AI' }
  ];
  select.innerHTML = cats.map(c => `<option value="${escapeHtml(c.slug)}">${escapeHtml(c.name)}</option>`).join('');
  if (currentVal && cats.some(c => c.slug === currentVal)) {
    select.value = currentVal;
  }
}

function renderCategoryManagerList() {
  const container = document.getElementById('categoryListContainer');
  if (!container) return;
  if (!allCategoriesCache || allCategoriesCache.length === 0) {
    container.innerHTML = '<p style="font-size: 0.82rem; color: var(--text-muted);">No categories found.</p>';
    return;
  }
  container.innerHTML = allCategoriesCache.map(cat => `
    <div style="display: flex; align-items: center; justify-content: space-between; padding: 9px 12px; background: var(--bg-recessed); border: 1px solid var(--border-medium); border-radius: var(--radius-sm);">
      <div>
        <strong style="font-size: 0.86rem; color: var(--primary);">${escapeHtml(cat.name)}</strong>
        <span style="font-size: 0.72rem; color: var(--text-muted); margin-left: 8px; font-family: var(--font-mono);">${escapeHtml(cat.slug)}</span>
      </div>
      <button type="button" class="action-icon-btn delete" onclick="deleteTrainingCategory('${escapeHtml(cat.id)}', '${escapeHtml(cat.name)}')" title="Remove category"><i class="fa-solid fa-trash-can"></i></button>
    </div>
  `).join('');
}

async function createTrainingCategory(rawName) {
  const name = String(rawName || '').trim();
  if (!name) return null;
  const res = await fetch('/api/categories', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${currentToken}`
    },
    body: JSON.stringify({ name })
  });
  const data = await res.json();
  if (!res.ok || !data.success) {
    throw new Error(data.error || 'Could not add category');
  }
  await fetchCategories();
  return data.data;
}

window.deleteTrainingCategory = async function(id, name) {
  if (!confirm(`Remove training category "${name}"? Existing programs will remain intact.`)) return;
  try {
    const res = await fetch(`/api/categories/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: { 'Authorization': `Bearer ${currentToken}` }
    });
    const data = await res.json();
    if (!data.success) {
      alert('Error: ' + (data.error || 'Could not delete category'));
      return;
    }
    fetchCategories();
  } catch (err) {
    alert('Error deleting category: ' + err.message);
  }
};

function initProgramManagement() {
  const openAddBtn = document.getElementById('openAddProgramBtn');
  const modal = document.getElementById('programModal');
  const closeBtn = document.getElementById('closeProgramModalBtn');
  const cancelBtn = document.getElementById('cancelProgramModalBtn');
  const form = document.getElementById('programForm');

  // Category Manager & Inline Quick-Add Controls
  const openAddCategoryBtn = document.getElementById('openAddCategoryBtn');
  const categoryModal = document.getElementById('categoryModal');
  const closeCatModalBtn = document.getElementById('closeCategoryModalBtn');
  const cancelCatModalBtn = document.getElementById('cancelCategoryModalBtn');
  const categoryForm = document.getElementById('categoryForm');
  const toggleInlineCatBtn = document.getElementById('toggleInlineCatBtn');
  const inlineCatRow = document.getElementById('inlineCatRow');
  const inlineCatInput = document.getElementById('inlineCatNameInput');
  const saveInlineCatBtn = document.getElementById('saveInlineCatBtn');

  function openCategoryModal() {
    if (categoryModal) {
      categoryModal.style.display = 'flex';
      document.body.style.overflow = 'hidden';
      fetchCategories();
    }
  }
  function closeCategoryModal() {
    if (categoryModal) {
      categoryModal.style.display = 'none';
      document.body.style.overflow = '';
    }
  }

  if (openAddCategoryBtn) openAddCategoryBtn.addEventListener('click', openCategoryModal);
  if (closeCatModalBtn) closeCatModalBtn.addEventListener('click', closeCategoryModal);
  if (cancelCatModalBtn) cancelCatModalBtn.addEventListener('click', closeCategoryModal);
  if (categoryModal) {
    categoryModal.addEventListener('click', (e) => {
      if (e.target === categoryModal) closeCategoryModal();
    });
  }

  if (categoryForm) {
    categoryForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const input = document.getElementById('newCategoryNameInput');
      const submitBtn = document.getElementById('saveCategorySubmitBtn');
      if (!input || !input.value.trim()) return;
      submitBtn.disabled = true;
      try {
        await createTrainingCategory(input.value);
        input.value = '';
      } catch (err) {
        alert(err.message);
      } finally {
        submitBtn.disabled = false;
      }
    });
  }

  if (toggleInlineCatBtn && inlineCatRow) {
    toggleInlineCatBtn.addEventListener('click', () => {
      const hidden = inlineCatRow.style.display === 'none' || !inlineCatRow.style.display;
      inlineCatRow.style.display = hidden ? 'flex' : 'none';
      if (hidden && inlineCatInput) inlineCatInput.focus();
    });
  }

  if (saveInlineCatBtn && inlineCatInput) {
    saveInlineCatBtn.addEventListener('click', async () => {
      const name = inlineCatInput.value.trim();
      if (!name) return;
      saveInlineCatBtn.disabled = true;
      try {
        const created = await createTrainingCategory(name);
        if (created && created.slug) {
          populateCategoryDropdown(created.slug);
        }
        inlineCatInput.value = '';
        if (inlineCatRow) inlineCatRow.style.display = 'none';
      } catch (err) {
        alert(err.message);
      } finally {
        saveInlineCatBtn.disabled = false;
      }
    });
  }

  fetchCategories();

  function openModal(isEdit = false) {
    if (modal) {
      modal.classList.add('open');
      document.body.style.overflow = 'hidden';
      if (!isEdit && form) {
        form.reset();
        document.getElementById('progFormId').value = '';
        document.getElementById('programModalHeading').innerText = 'Add New Training Program';
        
        // Reset syllabus fields
        const sylUrl = document.getElementById('progFormSyllabusUrl');
        const sylFile = document.getElementById('progFormSyllabusFilename');
        const sylDisplay = document.getElementById('progFormSyllabusNameDisplay');
        const sylPreview = document.getElementById('progFormSyllabusPreviewLink');
        const sylBadge = document.getElementById('progFormSyllabusBadge');
        if (sylUrl) sylUrl.value = '';
        if (sylFile) sylFile.value = '';
        if (sylDisplay) sylDisplay.innerText = 'No file selected';
        if (sylPreview) { sylPreview.style.display = 'none'; sylPreview.href = '#'; }
        if (sylBadge) { sylBadge.innerText = 'Optional'; sylBadge.style.color = 'var(--text-muted)'; }
      }
    }
  }

  function closeModal() {
    if (modal) {
      modal.classList.remove('open');
      document.body.style.overflow = '';
    }
  }

  if (openAddBtn) openAddBtn.addEventListener('click', () => openModal(false));
  if (closeBtn) closeBtn.addEventListener('click', closeModal);
  if (cancelBtn) cancelBtn.addEventListener('click', closeModal);

  if (modal) {
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeModal();
    });
  }

  // Syllabus File Upload Trigger & Handler
  const triggerSylBtn = document.getElementById('triggerSyllabusUploadBtn');
  const sylFileInput = document.getElementById('progFormSyllabusFile');
  if (triggerSylBtn && sylFileInput) {
    triggerSylBtn.addEventListener('click', () => sylFileInput.click());

    sylFileInput.addEventListener('change', async () => {
      const file = sylFileInput.files[0];
      if (!file) return;

      const sylDisplay = document.getElementById('progFormSyllabusNameDisplay');
      const sylBadge = document.getElementById('progFormSyllabusBadge');
      const sylUrlInput = document.getElementById('progFormSyllabusUrl');
      const sylFilenameInput = document.getElementById('progFormSyllabusFilename');
      const sylPreview = document.getElementById('progFormSyllabusPreviewLink');

      if (sylDisplay) sylDisplay.innerText = `Uploading "${file.name}"...`;
      if (sylBadge) { sylBadge.innerText = 'Uploading...'; sylBadge.style.color = 'var(--accent-gold)'; }

      const reader = new FileReader();
      reader.onload = async () => {
        try {
          const res = await fetch('/api/programs/upload-syllabus', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${currentToken}`
            },
            body: JSON.stringify({
              filename: file.name,
              fileData: reader.result
            })
          });

          const data = await res.json();
          if (data.success && data.url) {
            if (sylUrlInput) sylUrlInput.value = data.url;
            if (sylFilenameInput) sylFilenameInput.value = data.filename || file.name;
            if (sylDisplay) sylDisplay.innerText = file.name;
            if (sylBadge) { sylBadge.innerText = 'Uploaded'; sylBadge.style.color = '#059669'; }
            if (sylPreview) {
              sylPreview.style.display = 'inline-flex';
              sylPreview.href = data.url;
            }
          } else {
            alert('Syllabus upload error: ' + (data.error || 'Failed to upload'));
            if (sylDisplay) sylDisplay.innerText = 'Upload failed';
          }
        } catch (err) {
          alert('Error uploading syllabus file: ' + err.message);
          if (sylDisplay) sylDisplay.innerText = 'Upload failed';
        }
      };
      reader.readAsDataURL(file);
    });
  }

  // Handle Form Submit
  if (form) {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const submitBtn = document.getElementById('saveProgramSubmitBtn');
      const origText = submitBtn.innerHTML;

      const progId = document.getElementById('progFormId').value;
      const isEdit = Boolean(progId);

      const sylUrlInput = document.getElementById('progFormSyllabusUrl');
      const sylFilenameInput = document.getElementById('progFormSyllabusFilename');

      const payload = {
        title: document.getElementById('progFormTitle').value.trim(),
        category: document.getElementById('progFormCategory').value,
        badge: document.getElementById('progFormBadge').value.trim() || 'Core Track',
        duration: document.getElementById('progFormDuration').value.trim() || '4 Months',
        labHours: document.getElementById('progFormLabHours').value.trim() || '120+ Hrs Practical',
        mode: 'Online',
        credentials: document.getElementById('progFormCredentials').value.trim() || 'Industry Certification',
        description: document.getElementById('progFormDesc').value.trim(),
        techTags: document.getElementById('progFormTags').value.trim(),
        syllabusUrl: sylUrlInput ? sylUrlInput.value.trim() : '',
        syllabusFilename: sylFilenameInput ? sylFilenameInput.value.trim() : ''
      };

      try {
        submitBtn.disabled = true;
        submitBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Saving to site...';

        const endpoint = isEdit ? `/api/programs/${progId}` : '/api/programs';
        const method = isEdit ? 'PUT' : 'POST';

        const res = await fetch(endpoint, {
          method,
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${currentToken}`
          },
          body: JSON.stringify(payload)
        });

        const data = await res.json();

        if (data.success) {
          alert(`Program "${payload.title}" has been ${isEdit ? 'updated' : 'added'} successfully and is now LIVE on the website!`);
          closeModal();
          fetchPrograms();
          fetchProgramAnalytics();
        } else {
          alert('Error: ' + (data.error || 'Failed to save program'));
        }
      } catch (err) {
        alert('Server error saving program: ' + err.message);
      } finally {
        submitBtn.disabled = false;
        submitBtn.innerHTML = origText;
      }
    });
  }

  window.editProgram = function(id) {
    const item = allProgramsCache.find(p => p.id === id);
    if (!item) return;

    document.getElementById('progFormId').value = item.id;
    document.getElementById('programModalHeading').innerText = 'Edit Training Program';
    document.getElementById('progFormTitle').value = item.title || '';
    const editCatSlug = (item.category || 'automation').toLowerCase();
    populateCategoryDropdown(editCatSlug);
    document.getElementById('progFormCategory').value = editCatSlug;
    document.getElementById('progFormBadge').value = item.badge || '';
    document.getElementById('progFormDuration').value = item.duration || '';
    document.getElementById('progFormLabHours').value = item.labHours || '';
    document.getElementById('progFormCredentials').value = item.credentials || '';
    document.getElementById('progFormDesc').value = item.description || '';
    document.getElementById('progFormTags').value = Array.isArray(item.techTags) ? item.techTags.join(', ') : '';

    // Populate syllabus data
    const sylUrlInput = document.getElementById('progFormSyllabusUrl');
    const sylFilenameInput = document.getElementById('progFormSyllabusFilename');
    const sylDisplay = document.getElementById('progFormSyllabusNameDisplay');
    const sylPreview = document.getElementById('progFormSyllabusPreviewLink');
    const sylBadge = document.getElementById('progFormSyllabusBadge');

    if (item.syllabusUrl) {
      if (sylUrlInput) sylUrlInput.value = item.syllabusUrl;
      if (sylFilenameInput) sylFilenameInput.value = item.syllabusFilename || '';
      if (sylDisplay) sylDisplay.innerText = item.syllabusFilename ? item.syllabusFilename : 'Syllabus Attached';
      if (sylPreview) {
        sylPreview.style.display = 'inline-flex';
        sylPreview.href = window.iptiResolveUrl ? window.iptiResolveUrl(item.syllabusUrl) : item.syllabusUrl;
      }
      if (sylBadge) {
        sylBadge.innerText = 'Uploaded';
        sylBadge.style.color = '#059669';
      }
    } else {
      if (sylUrlInput) sylUrlInput.value = '';
      if (sylFilenameInput) sylFilenameInput.value = '';
      if (sylDisplay) sylDisplay.innerText = 'No file selected';
      if (sylPreview) {
        sylPreview.style.display = 'none';
        sylPreview.href = '#';
      }
      if (sylBadge) {
        sylBadge.innerText = 'Optional';
        sylBadge.style.color = 'var(--text-muted)';
      }
    }

    openModal(true);
  };

  window.deleteProgram = async function(id, title) {
    if (!confirm(`Are you sure you want to remove "${title}"? It will no longer appear on the website.`)) {
      return;
    }

    try {
      const res = await fetch(`/api/programs/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${currentToken}` }
      });

      const data = await res.json();
      if (data.success) {
        alert(`Program "${title}" removed successfully.`);
        fetchPrograms();
        fetchProgramAnalytics();
      } else {
        alert('Could not delete program: ' + (data.error || 'Server error'));
      }
    } catch (err) {
      alert('Delete error: ' + err.message);
    }
  };
}

/* ==========================================================================
   10. STUDENT CERTIFICATES & CREDENTIAL LEDGER ENGINE
   ========================================================================== */
async function fetchCertificates() {
  const tableBody = document.getElementById('certificatesTableBody');
  const search = document.getElementById('certSearchInput') ? document.getElementById('certSearchInput').value.trim() : '';
  const program = document.getElementById('certProgramFilter') ? document.getElementById('certProgramFilter').value : 'All';

  try {
    let url = `/api/certificates?program=${encodeURIComponent(program)}`;
    if (search) url += `&search=${encodeURIComponent(search)}`;

    const res = await fetch(url, {
      headers: { 'Authorization': `Bearer ${currentToken}` }
    });

    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    const data = await res.json();
    if (data.success && Array.isArray(data.data)) {
      allCertificatesCache = data.data;
      renderCertificatesTable(data.data);
    } else {
      renderEmptyCertTable('No student certificates found matching your criteria.');
    }
  } catch (err) {
    console.error('Error fetching certificates:', err);
    renderEmptyCertTable(`Could not load certificates: ${err.message}.`);
  }
}

async function fetchCertificateStats() {
  try {
    const res = await fetch('/api/certificates/stats', {
      headers: { 'Authorization': `Bearer ${currentToken}` }
    });
    if (!res.ok) return;
    const data = await res.json();
    if (data.success && data.stats) {
      const s = data.stats;
      const elTotal = document.getElementById('statCertTotal');
      const elVerified = document.getElementById('statCertVerified');
      const navCertificatesPill = document.getElementById('navCertificatesPill');
      if (elTotal) elTotal.innerText = s.total || 0;
      if (elVerified) elVerified.innerText = `${s.verified || 0} Active`;
      if (navCertificatesPill) navCertificatesPill.innerText = s.total || 0;
    }
  } catch (err) {
    console.warn('Could not fetch certificate stats:', err);
  }
}

function renderCertificatesTable(list) {
  const tableBody = document.getElementById('certificatesTableBody');
  if (!tableBody) return;

  if (!list || list.length === 0) {
    renderEmptyCertTable('No certificates issued yet. Click "+ Issue New Certificate" above.');
    return;
  }

  tableBody.innerHTML = list.map(cert => {
    const dateFormatted = new Date(cert.issueDate || cert.createdAt).toLocaleDateString('en-IN', {
      day: '2-digit', month: 'short', year: 'numeric'
    });

    return `
      <tr data-id="${cert.id}">
        <td>
          <div style="display: flex; flex-direction: column; gap: 4px;">
            <span style="font-family: var(--font-mono); font-weight: 750; color: var(--primary); font-size: 0.88rem;">${escapeHtml(cert.studentId)}</span>
            <span style="font-size: 0.72rem; color: var(--text-dim);"><i class="fa-solid fa-stamp" style="color: var(--accent-gold);"></i> Officially Verified</span>
          </div>
        </td>

        <td>
          <div class="candidate-cell">
            <span class="candidate-name">${escapeHtml(cert.studentName)}</span>
            <div class="candidate-contact">
              <span><i class="fa-solid fa-envelope"></i> ${escapeHtml(cert.studentEmail || 'No email')}</span>
              <span>•</span>
              <span><i class="fa-solid fa-phone"></i> ${escapeHtml(cert.studentPhone || 'No phone')}</span>
            </div>
          </div>
        </td>

        <td class="course-cell">
          <span class="course-name">${escapeHtml(cert.program)}</span>
          <span class="course-mode"><i class="fa-solid fa-award"></i> ${escapeHtml(cert.standard || 'IPTI Certified')}</span>
        </td>

        <td>
          <div style="display: flex; flex-direction: column;">
            <span style="font-family: var(--font-mono); font-weight: 750; color: var(--primary); font-size: 0.86rem;">Ref: ${escapeHtml(cert.referenceId || 'Pending')}</span>
            <span style="font-size: 0.74rem; color: var(--text-muted);">${dateFormatted}</span>
          </div>
        </td>

        <td>
          <span style="display: inline-flex; align-items: center; gap: 5px; background: #ecfdf5; color: #059669; font-size: 0.74rem; font-weight: 750; padding: 3px 10px; border-radius: var(--radius-full); border: 1px solid #a7f3d0;">
            <i class="fa-solid fa-circle-check"></i> Verified
          </span>
        </td>

        <td>
          <div class="table-actions">
            <a href="/verify?id=${encodeURIComponent(cert.studentId)}" target="_blank" class="action-icon-btn" title="Open Public Verification Page" style="text-decoration: none; display: inline-flex; align-items: center; justify-content: center;">
              <i class="fa-solid fa-shield-halved" style="color: var(--accent-gold);"></i>
            </a>
            <button class="action-icon-btn" onclick="previewCertificate('${cert.id}')" title="Preview Digital Certificate">
              <i class="fa-solid fa-eye"></i>
            </button>
            <button class="action-icon-btn" onclick="editCertificate('${cert.id}')" title="Edit Certificate">
              <i class="fa-solid fa-pen"></i>
            </button>
            <button class="action-icon-btn delete" onclick="deleteCertificate('${cert.id}', '${escapeHtml(cert.studentName)}')" title="Revoke Certificate">
              <i class="fa-solid fa-trash-can"></i>
            </button>
          </div>
        </td>
      </tr>
    `;
  }).join('');
}

function renderEmptyCertTable(msg) {
  const tableBody = document.getElementById('certificatesTableBody');
  if (tableBody) {
    tableBody.innerHTML = `
      <tr>
        <td colspan="6">
          <div class="empty-state">
            <i class="fa-solid fa-award"></i>
            <p>${escapeHtml(msg)}</p>
          </div>
        </td>
      </tr>
    `;
  }
}

function initCertificateManagement() {
  const openAddBtn = document.getElementById('openAddCertBtn');
  const modal = document.getElementById('certModal');
  const closeBtn = document.getElementById('closeCertModalBtn');
  const cancelBtn = document.getElementById('cancelCertModalBtn');
  const form = document.getElementById('certForm');

  const previewModal = document.getElementById('certPreviewModal');
  const closePreviewBtn = document.getElementById('closeCertPreviewBtn');
  const printBtn = document.getElementById('printCertBtn');

  const certSearchInput = document.getElementById('certSearchInput');
  const certProgramFilter = document.getElementById('certProgramFilter');
  const refreshCertBtn = document.getElementById('refreshCertBtn');

  if (certSearchInput) certSearchInput.addEventListener('input', fetchCertificates);
  if (certProgramFilter) certProgramFilter.addEventListener('change', fetchCertificates);
  if (refreshCertBtn) refreshCertBtn.addEventListener('click', () => { fetchCertificates(); fetchCertificateStats(); });

  function setCertStudentIdLocked(locked) {
    const sidInput = document.getElementById('certFormStudentId');
    if (!sidInput) return;
    sidInput.readOnly = Boolean(locked);
    sidInput.disabled = Boolean(locked);
    sidInput.style.background = locked ? '#f1f5f9' : '#ffffff';
    sidInput.style.color = locked ? '#475569' : '';
    sidInput.style.cursor = locked ? 'not-allowed' : '';
  }

  const MAX_CERT_DESC_WORDS = typeof window.IPTI_CERT_MAX_WORDS === 'number' ? window.IPTI_CERT_MAX_WORDS : 65;

  function countDescWords(text) {
    const clean = String(text || '').trim();
    return clean ? clean.split(/\s+/).filter(Boolean).length : 0;
  }

  function updateCertDescCounter() {
    const descEl = document.getElementById('certFormDescription');
    const counterEl = document.getElementById('certDescWordCount');
    if (!descEl || !counterEl) return 0;
    const words = countDescWords(descEl.value);
    counterEl.innerText = `${words} / ${MAX_CERT_DESC_WORDS} words`;
    if (words > MAX_CERT_DESC_WORDS) {
      counterEl.style.color = '#dc2626';
      descEl.style.borderColor = '#dc2626';
    } else {
      counterEl.style.color = words >= MAX_CERT_DESC_WORDS - 8 ? '#d97706' : 'var(--text-muted)';
      descEl.style.borderColor = 'var(--border-medium)';
    }
    return words;
  }

  function getCertDefaultTemplate(programName) {
    if (typeof window.buildDefaultCertDescription === 'function') {
      return window.buildDefaultCertDescription(programName);
    }
    const prog = programName || 'Professional Training Program';
    return `Has completed the required coursework and training in ${prog}. Conducted by the Institute of Professional Training & Innovation (IPTI). This Certificate confirms intensive practical training and project-based learning in ${prog}. This achievement demonstrates commitment and professionalism in the field of ${prog}.`;
  }

  const descTextarea = document.getElementById('certFormDescription');
  const fillTemplateBtn = document.getElementById('fillCertDescTemplateBtn');
  if (descTextarea) {
    descTextarea.addEventListener('input', updateCertDescCounter);
  }
  if (fillTemplateBtn) {
    fillTemplateBtn.addEventListener('click', () => {
      const progVal = document.getElementById('certFormProgram')?.value || 'Professional Training Program';
      if (descTextarea) {
        descTextarea.value = getCertDefaultTemplate(progVal);
        updateCertDescCounter();
      }
    });
  }

  function openModal(isEdit = false) {
    if (modal) {
      modal.classList.add('open');
      document.body.style.overflow = 'hidden';
      setCertStudentIdLocked(isEdit);
      if (!isEdit && form) {
        form.reset();
        document.getElementById('certFormInternalId').value = '';
        document.getElementById('certModalHeading').innerText = 'Issue New Student Certificate';
        document.getElementById('certFormDate').value = new Date().toISOString().slice(0, 10);
        const refInput = document.getElementById('certFormReferenceId');
        if (refInput) refInput.value = 'Auto-generated 10-digit ID';
        const progVal = document.getElementById('certFormProgram')?.value || '';
        if (descTextarea) descTextarea.value = getCertDefaultTemplate(progVal);
      }
      updateCertDescCounter();
    }
  }

  function closeModal() {
    if (modal) {
      modal.classList.remove('open');
      document.body.style.overflow = '';
    }
  }

  if (openAddBtn) openAddBtn.addEventListener('click', () => openModal(false));
  if (closeBtn) closeBtn.addEventListener('click', closeModal);
  if (cancelBtn) cancelBtn.addEventListener('click', closeModal);

  if (modal) {
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeModal();
    });
  }

  // Handle Form Submit
  if (form) {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const submitBtn = document.getElementById('saveCertSubmitBtn');
      const origText = submitBtn.innerHTML;

      const certInternalId = document.getElementById('certFormInternalId').value;
      const isEdit = Boolean(certInternalId);
      const descriptionVal = document.getElementById('certFormDescription').value.trim();
      const wordCount = countDescWords(descriptionVal);

      if (wordCount > MAX_CERT_DESC_WORDS) {
        alert(`Certificate paragraph must not exceed ${MAX_CERT_DESC_WORDS} words (currently ${wordCount} words). Please shorten it.`);
        return;
      }

      const payload = {
        studentName: document.getElementById('certFormName').value.trim(),
        studentEmail: document.getElementById('certFormEmail').value.trim(),
        studentPhone: document.getElementById('certFormPhone').value.trim(),
        program: document.getElementById('certFormProgram').value,
        issueDate: document.getElementById('certFormDate').value,
        description: descriptionVal,
        notes: descriptionVal
      };
      if (!isEdit) {
        payload.studentId = document.getElementById('certFormStudentId').value.trim();
      }

      try {
        submitBtn.disabled = true;
        submitBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Saving...';

        const endpoint = isEdit ? `/api/certificates/${certInternalId}` : '/api/certificates';
        const method = isEdit ? 'PUT' : 'POST';

        const res = await fetch(endpoint, {
          method,
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${currentToken}`
          },
          body: JSON.stringify(payload)
        });

        const data = await res.json();
        if (data.success) {
          alert(`Certificate for "${payload.studentName}" ${isEdit ? 'updated' : 'issued'} successfully!`);
          closeModal();
          fetchCertificates();
          fetchCertificateStats();
          if (typeof fetchCandidates === 'function') fetchCandidates();
          if (typeof fetchCandidateStats === 'function') fetchCandidateStats();
        } else {
          alert('Error: ' + (data.error || 'Failed to save certificate'));
        }
      } catch (err) {
        alert('Server error saving certificate: ' + err.message);
      } finally {
        submitBtn.disabled = false;
        submitBtn.innerHTML = origText;
      }
    });
  }

  // Preview & Print
  if (closePreviewBtn && previewModal) {
    closePreviewBtn.addEventListener('click', () => {
      previewModal.classList.remove('open');
      document.body.style.overflow = '';
    });
    previewModal.addEventListener('click', (e) => {
      if (e.target === previewModal) {
        previewModal.classList.remove('open');
        document.body.style.overflow = '';
      }
    });
  }

  let currentPreviewStudentId = '';
  const nativePrintCertBtn = document.getElementById('nativePrintCertBtn');

  if (printBtn) {
    printBtn.addEventListener('click', () => {
      if (typeof window.downloadOfficialCertificatePDF === 'function') {
        window.downloadOfficialCertificatePDF(printBtn, currentPreviewStudentId);
      } else {
        window.print();
      }
    });
  }

  if (nativePrintCertBtn) {
    nativePrintCertBtn.addEventListener('click', () => {
      window.print();
    });
  }

  window.previewCertificate = function(id) {
    const cert = allCertificatesCache.find(c => c.id === id);
    const previewContainer = document.getElementById('diplomaPrintArea');
    if (!cert || !previewModal || !previewContainer) return;

    currentPreviewStudentId = cert.studentId || '';
    if (typeof window.renderOfficialCertificateHTML === 'function') {
      previewContainer.innerHTML = window.renderOfficialCertificateHTML(cert);
    }

    previewModal.classList.add('open');
    document.body.style.overflow = 'hidden';
  };

  window.editCertificate = function(id) {
    const cert = allCertificatesCache.find(c => c.id === id);
    if (!cert) return;

    document.getElementById('certFormInternalId').value = cert.id;
    document.getElementById('certModalHeading').innerText = 'Edit Student Certificate';
    document.getElementById('certFormName').value = cert.studentName || '';
    document.getElementById('certFormEmail').value = cert.studentEmail || '';
    document.getElementById('certFormPhone').value = cert.studentPhone || '';
    const progSelect = document.getElementById('certFormProgram');
    if (progSelect && cert.program) {
      const hasOpt = Array.from(progSelect.options).some(opt => opt.value === cert.program);
      if (!hasOpt) {
        const opt = document.createElement('option');
        opt.value = cert.program;
        opt.textContent = cert.program;
        progSelect.appendChild(opt);
      }
      progSelect.value = cert.program;
    }
    document.getElementById('certFormDate').value = (cert.issueDate || '').slice(0, 10);
    const refInput = document.getElementById('certFormReferenceId');
    if (refInput) refInput.value = cert.referenceId || 'Auto-generated 10-digit ID';
    document.getElementById('certFormStudentId').value = cert.studentId || '';
    document.getElementById('certFormDescription').value = cert.description || cert.notes || getCertDefaultTemplate(cert.program);

    openModal(true);
  };

  window.deleteCertificate = async function(id, name) {
    if (!confirm(`Are you sure you want to permanently revoke certificate for "${name}"?`)) {
      return;
    }

    try {
      const res = await fetch(`/api/certificates/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${currentToken}` }
      });

      const data = await res.json();
      if (data.success) {
        alert(`Certificate revoked successfully.`);
        fetchCertificates();
        fetchCertificateStats();
        if (typeof fetchCandidates === 'function') fetchCandidates();
        if (typeof fetchCandidateStats === 'function') fetchCandidateStats();
      } else {
        alert('Could not revoke certificate: ' + (data.error || 'Server error'));
      }
    } catch (err) {
      alert('Delete error: ' + err.message);
    }
  };
}

/* ==========================================================================
   08. CONVERTED CANDIDATES & LMS DATABASE ENGINE
   ========================================================================== */
let allCandidatesCache = [];

function initCandidateManagement() {
  const searchInput = document.getElementById('candSearchInput');
  const courseFilter = document.getElementById('candCourseFilter');
  const paymentFilter = document.getElementById('candPaymentFilter');
  const eligibleFilter = document.getElementById('candEligibleFilter');
  const refreshBtn = document.getElementById('refreshCandBtn');
  const exportCsvBtn = document.getElementById('exportCandCsvBtn');

  const openAddBtn = document.getElementById('openAddCandidateBtn');
  const candModal = document.getElementById('candidateModal');
  const closeCandBtn = document.getElementById('closeCandidateModalBtn');
  const cancelCandBtn = document.getElementById('cancelCandidateModalBtn');
  const candForm = document.getElementById('candidateForm');

  const payModal = document.getElementById('paymentRecordModal');
  const closePayBtn = document.getElementById('closePaymentModalBtn');
  const cancelPayBtn = document.getElementById('cancelPaymentModalBtn');
  const payForm = document.getElementById('paymentRecordForm');

  const convertModal = document.getElementById('convertLeadModal');
  const closeConvertBtn = document.getElementById('closeConvertLeadModalBtn');
  const cancelConvertBtn = document.getElementById('cancelConvertLeadModalBtn');
  const convertForm = document.getElementById('convertLeadForm');

  // Search input with debounce
  let candDebounceTimer;
  if (searchInput) {
    searchInput.addEventListener('input', () => {
      clearTimeout(candDebounceTimer);
      candDebounceTimer = setTimeout(fetchCandidates, 300);
    });
  }

  if (courseFilter) courseFilter.addEventListener('change', fetchCandidates);
  if (paymentFilter) paymentFilter.addEventListener('change', fetchCandidates);
  if (eligibleFilter) eligibleFilter.addEventListener('change', fetchCandidates);

  if (refreshBtn) {
    refreshBtn.addEventListener('click', () => {
      refreshBtn.innerHTML = '<i class="fa-solid fa-rotate fa-spin"></i> Loading...';
      Promise.all([fetchCandidates(), fetchCandidateStats()]).finally(() => {
        refreshBtn.innerHTML = '<i class="fa-solid fa-rotate"></i> <span>Refresh</span>';
      });
    });
  }

  if (exportCsvBtn) {
    exportCsvBtn.addEventListener('click', () => {
      const rawUrl = `/api/candidates/export/csv?token=${encodeURIComponent(currentToken)}`;
      window.open(window.iptiResolveUrl ? window.iptiResolveUrl(rawUrl) : rawUrl, '_blank');
    });
  }

  // Candidate Modal Controls
  if (openAddBtn) openAddBtn.addEventListener('click', () => openAddCandidateModal());
  if (closeCandBtn) closeCandBtn.addEventListener('click', closeCandidateModal);
  if (cancelCandBtn) cancelCandBtn.addEventListener('click', closeCandidateModal);

  function openCandidateModal() {
    if (candModal) {
      candModal.classList.add('open');
      document.body.style.overflow = 'hidden';
    }
  }

  function closeCandidateModal() {
    if (candModal) {
      candModal.classList.remove('open');
      document.body.style.overflow = '';
    }
  }

  // Save / Update Candidate Form
  if (candForm) {
    candForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const submitBtn = document.getElementById('saveCandidateSubmitBtn');
      const origText = submitBtn.innerHTML;
      submitBtn.disabled = true;
      submitBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Saving...';

      const id = document.getElementById('candFormId').value;
      const isEdit = Boolean(id);

      const payload = {
        fullName: document.getElementById('candFormFullName').value.trim(),
        email: document.getElementById('candFormEmail').value.trim(),
        phone: document.getElementById('candFormPhone').value.trim(),
        whatsapp: document.getElementById('candFormWhatsapp').value.trim(),
        program: document.getElementById('candFormProgram').value,
        batch: document.getElementById('candFormBatch').value,
        admissionDate: document.getElementById('candFormAdmissionDate').value,
        totalFees: Number(document.getElementById('candFormTotalFees').value) || 0,
        paidFees: Number(document.getElementById('candFormPaidFees').value) || 0,
        learningMode: 'Online',
        attendance: Number(document.getElementById('candFormAttendance').value) || 90,
        eligibleForCertificate: document.getElementById('candFormEligibleCert').checked,
        notes: document.getElementById('candFormNotes').value.trim()
      };

      try {
        const url = isEdit ? `/api/candidates/${id}` : '/api/candidates';
        const method = isEdit ? 'PATCH' : 'POST';

        const res = await fetch(url, {
          method,
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${currentToken}`
          },
          body: JSON.stringify(payload)
        });

        const data = await res.json();
        if (data.success) {
          closeCandidateModal();
          if (!isEdit && data.data && data.data.studentId) {
            alert(`Student enrolled successfully! Auto-assigned Student ID: ${data.data.studentId}`);
          }
          fetchCandidates();
          fetchCandidateStats();
        } else {
          alert('Error saving candidate: ' + (data.error || 'Server error'));
        }
      } catch (err) {
        alert('Server error: ' + err.message);
      } finally {
        submitBtn.disabled = false;
        submitBtn.innerHTML = origText;
      }
    });
  }

  // Payment Modal Controls
  if (closePayBtn) closePayBtn.addEventListener('click', closePaymentModal);
  if (cancelPayBtn) cancelPayBtn.addEventListener('click', closePaymentModal);

  function openPaymentModal() {
    if (payModal) {
      payModal.classList.add('open');
      document.body.style.overflow = 'hidden';
    }
  }

  function closePaymentModal() {
    if (payModal) {
      payModal.classList.remove('open');
      document.body.style.overflow = '';
    }
  }

  if (payForm) {
    payForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const submitBtn = document.getElementById('savePaymentSubmitBtn');
      const origText = submitBtn.innerHTML;
      submitBtn.disabled = true;
      submitBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Recording...';

      const candId = document.getElementById('payCandidateId').value;
      const payload = {
        amount: Number(document.getElementById('payAmount').value) || 0,
        method: document.getElementById('payMethod').value,
        date: document.getElementById('payDate').value,
        receiptNo: document.getElementById('payReceiptNo').value.trim(),
        notes: document.getElementById('payNotes').value.trim()
      };

      try {
        const res = await fetch(`/api/candidates/${candId}/payments`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${currentToken}`
          },
          body: JSON.stringify(payload)
        });

        const data = await res.json();
        if (data.success) {
          closePaymentModal();
          fetchCandidates();
          fetchCandidateStats();
        } else {
          alert('Error recording payment: ' + (data.error || 'Server error'));
        }
      } catch (err) {
        alert('Server error: ' + err.message);
      } finally {
        submitBtn.disabled = false;
        submitBtn.innerHTML = origText;
      }
    });
  }

  // Convert Lead Modal Controls
  if (closeConvertBtn) closeConvertBtn.addEventListener('click', closeConvertModal);
  if (cancelConvertBtn) cancelConvertBtn.addEventListener('click', closeConvertModal);

  function openConvertModal() {
    if (convertModal) {
      convertModal.classList.add('open');
      document.body.style.overflow = 'hidden';
    }
  }

  function closeConvertModal() {
    if (convertModal) {
      convertModal.classList.remove('open');
      document.body.style.overflow = '';
    }
  }

  if (convertForm) {
    convertForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const submitBtn = document.getElementById('saveConvertLeadSubmitBtn');
      const origText = submitBtn.innerHTML;
      submitBtn.disabled = true;
      submitBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Converting...';

      const enqId = document.getElementById('convertEnquiryId').value;
      const payload = {
        totalFees: Number(document.getElementById('convertTotalFees').value) || 35000,
        paidFees: Number(document.getElementById('convertPaidFees').value) || 0,
        batch: document.getElementById('convertBatch').value,
        notes: document.getElementById('convertNotes').value.trim()
      };

      try {
        const res = await fetch(`/api/enquiries/${enqId}/convert`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${currentToken}`
          },
          body: JSON.stringify(payload)
        });

        const data = await res.json();
        if (data.success) {
          closeConvertModal();
          // Close detail modal if open
          const detailModal = document.getElementById('detailModal');
          if (detailModal) detailModal.classList.remove('open');

          alert(data.message || 'Lead converted successfully to registered student candidate!');
          fetchEnquiries();
          fetchStats();
          fetchCandidates();
          fetchCandidateStats();
        } else {
          alert('Error converting lead: ' + (data.error || 'Server error'));
        }
      } catch (err) {
        alert('Server error: ' + err.message);
      } finally {
        submitBtn.disabled = false;
        submitBtn.innerHTML = origText;
      }
    });
  }

  // Expose global window actions
  window.openAddCandidateModal = function() {
    if (candForm) {
      candForm.reset();
      document.getElementById('candFormId').value = '';
      const sidInput = document.getElementById('candFormStudentId');
      if (sidInput) {
        sidInput.value = '';
        sidInput.disabled = true;
        sidInput.readOnly = true;
      }
      document.getElementById('candidateModalHeading').innerText = 'Enroll Converted Candidate';
      document.getElementById('candFormAdmissionDate').value = new Date().toISOString().slice(0, 10);
      document.getElementById('candFormEligibleCert').checked = false;
    }
    openCandidateModal();
  };

  window.openEditCandidateModal = function(id) {
    const cand = allCandidatesCache.find(c => c.id === id || c.studentId === id);
    if (!cand) return;

    document.getElementById('candFormId').value = cand.id;
    const sidInput = document.getElementById('candFormStudentId');
    if (sidInput) {
      sidInput.value = cand.studentId || '';
      sidInput.disabled = true;
      sidInput.readOnly = true;
    }
    document.getElementById('candidateModalHeading').innerText = `Edit Candidate: ${cand.fullName}`;
    document.getElementById('candFormFullName').value = cand.fullName || '';
    document.getElementById('candFormEmail').value = cand.email || '';
    document.getElementById('candFormPhone').value = cand.phone || '';
    document.getElementById('candFormWhatsapp').value = cand.whatsapp || '';
    document.getElementById('candFormProgram').value = cand.program || '';
    document.getElementById('candFormBatch').value = cand.batch || '';
    document.getElementById('candFormAdmissionDate').value = (cand.admissionDate || '').slice(0, 10);
    document.getElementById('candFormTotalFees').value = cand.totalFees || 0;
    document.getElementById('candFormPaidFees').value = cand.paidFees || 0;
    document.getElementById('candFormAttendance').value = cand.attendance || 90;
    document.getElementById('candFormEligibleCert').checked = Boolean(cand.eligibleForCertificate);
    document.getElementById('candFormNotes').value = cand.notes || '';

    openCandidateModal();
  };

  window.openRecordPaymentModal = function(id) {
    const cand = allCandidatesCache.find(c => c.id === id || c.studentId === id);
    if (!cand) return;

    document.getElementById('payCandidateId').value = cand.id;
    const balance = Math.max(0, (Number(cand.totalFees) || 0) - (Number(cand.paidFees) || 0));
    document.getElementById('paymentModalSub').innerText = `Student: ${cand.fullName} (${cand.studentId}) • Total: ₹${Number(cand.totalFees).toLocaleString('en-IN')} | Remaining Due: ₹${balance.toLocaleString('en-IN')}`;
    document.getElementById('payAmount').value = balance > 0 ? balance : '';
    document.getElementById('payDate').value = new Date().toISOString().slice(0, 10);
    document.getElementById('payReceiptNo').value = `REC-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`;
    document.getElementById('payNotes').value = '';

    openPaymentModal();
  };

  window.openConvertLeadModal = function(id) {
    const enq = allEnquiriesCache.find(e => e.id === id || e.trackingId === id);
    if (!enq) return;

    document.getElementById('convertEnquiryId').value = enq.id;
    document.getElementById('convertLeadName').innerText = enq.fullName;
    document.getElementById('convertLeadMeta').innerText = `${enq.email} • ${enq.phone} • ${enq.course || 'Training Program'}`;
    document.getElementById('convertTotalFees').value = 35000;
    document.getElementById('convertPaidFees').value = 15000;
    document.getElementById('convertNotes').value = `Converted from enquiry (${enq.trackingId}).`;

    openConvertModal();
  };

  // Toggle Certificate Eligibility
  window.toggleCandidateEligibility = async function(id) {
    try {
      const res = await fetch(`/api/candidates/${id}/toggle-eligibility`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${currentToken}`
        }
      });

      const data = await res.json();
      if (data.success) {
        const item = allCandidatesCache.find(c => c.id === id || c.studentId === id);
        if (item) {
          item.eligibleForCertificate = data.eligible;
        }
        renderCandidatesTable(allCandidatesCache);
        fetchCandidateStats();
      } else {
        alert('Could not toggle eligibility: ' + (data.error || 'Server error'));
      }
    } catch (err) {
      alert('Network error: ' + err.message);
    }
  };

  // Direct bridge from Candidate to Certificate Issuer
  window.directIssueCertificate = function(candidateId) {
    const cand = allCandidatesCache.find(c => c.id === candidateId || c.studentId === candidateId);
    if (!cand) return;

    // Switch to certificates tab or open cert modal
    const certModal = document.getElementById('certModal');
    if (certModal) {
      document.getElementById('certFormInternalId').value = '';
      document.getElementById('certModalHeading').innerText = `Issue Certificate for: ${cand.fullName}`;
      document.getElementById('certFormName').value = cand.fullName;
      document.getElementById('certFormEmail').value = cand.email;
      document.getElementById('certFormPhone').value = cand.phone;

      const progSelect = document.getElementById('certFormProgram');
      if (progSelect && cand.program) {
        const hasOpt = Array.from(progSelect.options).some(opt => opt.value === cand.program);
        if (!hasOpt) {
          const opt = document.createElement('option');
          opt.value = cand.program;
          opt.textContent = cand.program;
          progSelect.appendChild(opt);
        }
        progSelect.value = cand.program;
      }

      document.getElementById('certFormDate').value = new Date().toISOString().slice(0, 10);
      const refInput = document.getElementById('certFormReferenceId');
      if (refInput) refInput.value = 'Auto-generated 10-digit ID';
      const sidInput = document.getElementById('certFormStudentId');
      if (sidInput) {
        sidInput.value = cand.studentId || '';
        const hasSid = Boolean(cand.studentId && cand.studentId.trim());
        sidInput.readOnly = hasSid;
        sidInput.disabled = hasSid;
        sidInput.style.background = hasSid ? '#f1f5f9' : '#ffffff';
        sidInput.style.color = hasSid ? '#475569' : '';
        sidInput.style.cursor = hasSid ? 'not-allowed' : '';
      }
      const descInput = document.getElementById('certFormDescription');
      if (descInput) {
        const defaultText = typeof window.buildDefaultCertDescription === 'function'
          ? window.buildDefaultCertDescription(cand.program)
          : `Has completed the required coursework and training in ${cand.program}. Conducted by IPTI, confirming practical training and project-based learning.`;
        descInput.value = defaultText;
        descInput.dispatchEvent(new Event('input'));
      }

      certModal.classList.add('open');
      document.body.style.overflow = 'hidden';
    }
  };

  window.previewCertificateByStudentId = function(studentId) {
    const cert = allCertificatesCache.find(c => c.studentId && c.studentId.toUpperCase() === String(studentId).toUpperCase());
    if (cert && typeof window.previewCertificate === 'function') {
      window.previewCertificate(cert.id);
    } else {
      alert(`Certificate for Student ID: ${studentId}`);
    }
  };

  window.deleteCandidate = async function(id, name) {
    if (!confirm(`Are you sure you want to permanently remove candidate record for "${name}"?`)) {
      return;
    }

    try {
      const res = await fetch(`/api/candidates/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${currentToken}` }
      });

      const data = await res.json();
      if (data.success) {
        fetchCandidates();
        fetchCandidateStats();
      } else {
        alert('Delete failed: ' + (data.error || 'Server error'));
      }
    } catch (err) {
      alert('Error deleting candidate: ' + err.message);
    }
  };
}

// Fetch Candidates
async function fetchCandidates() {
  const tableBody = document.getElementById('candidatesTableBody');
  const search = document.getElementById('candSearchInput') ? document.getElementById('candSearchInput').value.trim() : '';
  const course = document.getElementById('candCourseFilter') ? document.getElementById('candCourseFilter').value : 'All';
  const paymentStatus = document.getElementById('candPaymentFilter') ? document.getElementById('candPaymentFilter').value : 'All';
  const eligible = document.getElementById('candEligibleFilter') ? document.getElementById('candEligibleFilter').value : 'All';

  try {
    let url = `/api/candidates?program=${encodeURIComponent(course)}&paymentStatus=${encodeURIComponent(paymentStatus)}&eligible=${encodeURIComponent(eligible)}`;
    if (search) url += `&search=${encodeURIComponent(search)}`;

    const res = await fetch(url, {
      headers: { 'Authorization': `Bearer ${currentToken}` }
    });

    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    const data = await res.json();
    if (data.success && Array.isArray(data.data)) {
      allCandidatesCache = data.data;
      renderCandidatesTable(data.data);
    } else {
      renderEmptyCandidatesTable('No candidate records found matching filters.');
    }
  } catch (err) {
    console.error('Error fetching candidates:', err);
    renderEmptyCandidatesTable(`Could not load candidates: ${err.message}.`);
  }
}

// Fetch Candidate Stats & Financial Overview
async function fetchCandidateStats() {
  try {
    const res = await fetch('/api/candidates/stats', {
      headers: { 'Authorization': `Bearer ${currentToken}` }
    });
    if (!res.ok) return;
    const data = await res.json();

    if (data.success && data.stats) {
      const s = data.stats;
      const elTotal = document.getElementById('statCandTotal');
      const elCollected = document.getElementById('statCandFeesCollected');
      const elPending = document.getElementById('statCandFeesPending');
      const elEligible = document.getElementById('statCandEligible');
      const elPill = document.getElementById('navCandidatesPill');

      if (elTotal) elTotal.innerText = s.total || 0;
      if (elCollected) elCollected.innerText = `₹${(s.feesCollected || 0).toLocaleString('en-IN')}`;
      if (elPending) elPending.innerText = `₹${(s.feesPending || 0).toLocaleString('en-IN')}`;
      if (elEligible) elEligible.innerText = `${s.eligibleForCertificate || 0} / ${s.total || 0}`;
      if (elPill) elPill.innerText = s.total || 0;
    }
  } catch (err) {
    console.warn('Could not fetch candidate stats:', err);
  }
}

// Render Candidates Table
function renderCandidatesTable(list) {
  const tableBody = document.getElementById('candidatesTableBody');
  if (!tableBody) return;

  if (!list || list.length === 0) {
    renderEmptyCandidatesTable('No candidate records enrolled yet. Click "+ Enroll New Candidate" above.');
    return;
  }

  tableBody.innerHTML = list.map(item => {
    const dateFormatted = new Date(item.admissionDate || item.createdAt).toLocaleDateString('en-IN', {
      day: '2-digit', month: 'short', year: 'numeric'
    });

    const cleanPhone = (item.phone || '').replace(/[^0-9]/g, '');
    const waUrl = `https://wa.me/${cleanPhone}?text=Hello%20${encodeURIComponent(item.fullName)},%20Greetings%20from%20IPTI%20Academic%20Desk%20(Ref:%20${encodeURIComponent(item.studentId)}).`;

    const totalF = Number(item.totalFees) || 0;
    const paidF = Number(item.paidFees) || 0;
    const balanceF = Math.max(0, totalF - paidF);
    const pStatus = (item.paymentStatus || 'Pending').toLowerCase();

    return `
      <tr data-cand-id="${item.id}">
        <td>
          <div class="candidate-cell">
            <span class="candidate-name">${escapeHtml(item.fullName)}</span>
            <span class="candidate-id-badge"><i class="fa-solid fa-id-card"></i> ${escapeHtml(item.studentId)}</span>
            <div class="candidate-contact" style="margin-top: 4px;">
              <span><i class="fa-solid fa-envelope"></i> ${escapeHtml(item.email)}</span>
              <span>•</span>
              <span><i class="fa-solid fa-phone"></i> ${escapeHtml(item.phone)}</span>
            </div>
          </div>
        </td>

        <td class="course-cell">
          <span class="course-name">${escapeHtml(item.program || 'Industrial Automation')}</span>
          <span class="course-mode"><i class="fa-solid fa-clock"></i> ${escapeHtml(item.batch || 'Morning Cohort')}</span>
          <span style="font-size: 0.72rem; color: var(--text-dim); display: block; margin-top: 3px;">
            <i class="fa-solid fa-calendar-check"></i> Admitted: ${dateFormatted}
          </span>
        </td>

        <td>
          <div class="fee-breakdown-cell">
            <div class="fee-figures">
              <span>₹${paidF.toLocaleString('en-IN')}</span>
              <span style="color: var(--text-dim); font-weight: 500;"> / ₹${totalF.toLocaleString('en-IN')}</span>
            </div>
            ${balanceF > 0 ? `<span class="fee-figures due">Due: ₹${balanceF.toLocaleString('en-IN')}</span>` : ''}
            <span class="fee-pill ${pStatus}">
              <i class="fa-solid ${pStatus === 'paid' ? 'fa-circle-check' : pStatus === 'partial' ? 'fa-hourglass-half' : 'fa-circle-exclamation'}"></i>
              ${pStatus === 'paid' ? 'Fully Paid' : pStatus === 'partial' ? 'Partial Due' : 'Payment Due'}
            </span>
            <button class="btn-add-payment" onclick="openRecordPaymentModal('${item.id}')">
              <i class="fa-solid fa-plus-circle"></i> Record Installment
            </button>
          </div>
        </td>

        <td>
          <div style="display: flex; flex-direction: column; gap: 6px; align-items: flex-start;">
            <button class="btn-eligibility-toggle ${item.eligibleForCertificate ? 'eligible' : 'not-eligible'}" onclick="toggleCandidateEligibility('${item.id}')" title="Click to toggle certificate qualification">
              <i class="fa-solid ${item.eligibleForCertificate ? 'fa-circle-check' : 'fa-clock'}"></i>
              <span>${item.eligibleForCertificate ? 'Eligible for Certificate' : 'Make Eligible'}</span>
            </button>

            ${item.eligibleForCertificate && !item.certificateIssued ? `
              <button class="btn-action-small" onclick="directIssueCertificate('${item.id}')" style="color: var(--accent-gold); border-color: var(--accent-gold-border);">
                <i class="fa-solid fa-award"></i> Issue Credential
              </button>
            ` : ''}

            ${item.certificateIssued ? `
              <span class="badge-cert-issued" onclick="previewCertificateByStudentId('${escapeHtml(item.studentId)}')" title="View Digital Diploma">
                <i class="fa-solid fa-award"></i> Certificate Issued ↗
              </span>
            ` : ''}
          </div>
        </td>

        <td>
          <div style="display: flex; flex-direction: column; gap: 4px;">
            <div style="display: flex; align-items: center; gap: 6px;">
              <span style="font-size: 0.82rem; font-weight: 750; color: ${item.attendance >= 90 ? '#059669' : '#d97706'};">
                <i class="fa-solid fa-user-check"></i> ${item.attendance || 90}% Practical Attendance
              </span>
            </div>
          </div>
        </td>

        <td>
          <div class="table-actions">
            <a href="${waUrl}" target="_blank" class="action-icon-btn whatsapp" title="Chat on WhatsApp">
              <i class="fa-brands fa-whatsapp"></i>
            </a>
            <button class="action-icon-btn" onclick="openEditCandidateModal('${item.id}')" title="Edit Candidate & Fees">
              <i class="fa-solid fa-user-pen"></i>
            </button>
            <button class="action-icon-btn delete" onclick="deleteCandidate('${item.id}', '${escapeHtml(item.fullName)}')" title="Delete Student Record">
              <i class="fa-solid fa-trash-can"></i>
            </button>
          </div>
        </td>
      </tr>
    `;
  }).join('');
}

function renderEmptyCandidatesTable(message) {
  const tableBody = document.getElementById('candidatesTableBody');
  if (tableBody) {
    tableBody.innerHTML = `
      <tr>
        <td colspan="6">
          <div class="empty-state">
            <i class="fa-solid fa-user-graduate"></i>
            <p>${message}</p>
          </div>
        </td>
      </tr>
    `;
  }
}
