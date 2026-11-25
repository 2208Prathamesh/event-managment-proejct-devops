(() => {
  const state = {
    events: [],
    registrations: [],
    activeTab: 'events-view',
    searchQuery: '',
    categoryFilter: 'all',
    participantEventFilter: ''
  };

  // DOM References
  const tabButtons = document.querySelectorAll('.nav-tab');
  const views = document.querySelectorAll('.view-section');
  const alertBanner = document.getElementById('global-alert');
  const alertMessage = document.getElementById('alert-message');
  const alertCloseBtn = document.getElementById('alert-close-btn');

  const statEvents = document.getElementById('stat-total-events');
  const statRegistrations = document.getElementById('stat-total-registrations');
  const statCapacity = document.getElementById('stat-total-capacity');
  const statAvailable = document.getElementById('stat-available-seats');

  const eventsGrid = document.getElementById('events-grid');
  const eventsEmptyState = document.getElementById('events-empty-state');
  const searchInput = document.getElementById('event-search-input');
  const categorySelect = document.getElementById('event-category-filter');

  const regForm = document.getElementById('registration-form');
  const regEventSelect = document.getElementById('reg-event-id');
  const previewContent = document.getElementById('preview-content');
  const confirmationBox = document.getElementById('registration-confirmation-box');
  const confirmationDetails = document.getElementById('confirmation-details');

  const adminEventForm = document.getElementById('admin-event-form');
  const eventEditId = document.getElementById('event-edit-id');
  const eventFormTitle = document.getElementById('event-form-title');
  const cancelEditBtn = document.getElementById('ev-cancel-edit-btn');
  const adminEventsTbody = document.getElementById('admin-events-tbody');
  const adminParticipantsTbody = document.getElementById('admin-participants-tbody');
  const adminParticipantFilter = document.getElementById('admin-participant-filter');

  function escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function showAlert(message, type = 'success') {
    alertMessage.textContent = message;
    alertBanner.classList.remove('hidden', 'success', 'error');
    alertBanner.classList.add(type === 'error' ? 'error' : 'success');
  }

  function hideAlert() {
    alertBanner.classList.add('hidden');
  }

  function switchTab(targetTabId) {
    state.activeTab = targetTabId;
    tabButtons.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tab === targetTabId);
    });
    views.forEach((section) => {
      section.classList.toggle('hidden', section.id !== targetTabId);
      section.classList.toggle('active', section.id === targetTabId);
    });
  }

  async function checkHealth() {
    const dot = document.getElementById('api-status-dot');
    const text = document.getElementById('api-status-text');
    try {
      const res = await fetch('/api/health');
      const data = await res.json();
      if (res.ok && data.status === 'healthy') {
        dot.classList.remove('offline');
        text.textContent = 'SQLite connected';
      } else {
        dot.classList.add('offline');
        text.textContent = 'API degraded';
      }
    } catch (err) {
      dot.classList.add('offline');
      text.textContent = 'API offline';
    }
  }

  async function loadAllData() {
    try {
      const [eventsRes, regsRes, statsRes] = await Promise.all([
        fetch('/api/events'),
        fetch('/api/registrations'),
        fetch('/api/stats')
      ]);

      const eventsJson = await eventsRes.json();
      const regsJson = await regsRes.json();
      const statsJson = await statsRes.json();

      state.events = eventsJson.data || [];
      state.registrations = regsJson.data || [];

      if (statsJson.success && statsJson.data) {
        statEvents.textContent = statsJson.data.total_events;
        statRegistrations.textContent = statsJson.data.total_registrations;
        statCapacity.textContent = statsJson.data.total_capacity;
        statAvailable.textContent = statsJson.data.available_seats;
      }

      renderEventsGrid();
      populateEventDropdowns();
      renderAdminEventsTable();
      renderAdminParticipantsTable();
      updateSelectedEventPreview();
    } catch (err) {
      showAlert('Failed to synchronize data with server.', 'error');
    }
  }

  function renderEventsGrid() {
    const query = state.searchQuery.toLowerCase();
    const filtered = state.events.filter((ev) => {
      const matchesCategory = state.categoryFilter === 'all' || ev.category === state.categoryFilter;
      const matchesQuery =
        !query ||
        ev.title.toLowerCase().includes(query) ||
        ev.location.toLowerCase().includes(query) ||
        ev.description.toLowerCase().includes(query);
      return matchesCategory && matchesQuery;
    });

    if (state.events.length === 0) {
      eventsGrid.innerHTML = '';
      eventsEmptyState.classList.remove('hidden');
      return;
    }

    eventsEmptyState.classList.add('hidden');

    if (filtered.length === 0) {
      eventsGrid.innerHTML = `
        <div class="panel-card">
          <p class="muted-copy">No events match your current search or category filter.</p>
        </div>
      `;
      return;
    }

    eventsGrid.innerHTML = filtered
      .map((ev) => {
        const available = Math.max(0, ev.capacity - ev.registered_count);
        const isFull = available === 0;
        const statusBadge = isFull
          ? '<span class="badge badge-full">Capacity reached</span>'
          : `<span class="badge badge-open tabular">${available} seats open</span>`;
        const demoBadge = ev.is_demo ? '<span class="badge badge-demo">Demo data</span>' : '';

        return `
          <article class="event-card">
            <div class="event-card-top">
              <div class="event-badges">
                <span class="badge">${escapeHtml(ev.category)}</span>
                <div>
                  ${demoBadge}
                  ${statusBadge}
                </div>
              </div>
              <h2 class="event-title">${escapeHtml(ev.title)}</h2>
              <p class="event-desc">${escapeHtml(ev.description)}</p>
              <div class="event-meta">
                <div class="meta-row">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <rect width="18" height="18" x="3" y="4" rx="2" ry="2"></rect>
                    <line x1="16" x2="16" y1="2" y2="6"></line>
                    <line x1="8" x2="8" y1="2" y2="6"></line>
                    <line x1="3" x2="21" y1="10" y2="10"></line>
                  </svg>
                  <span class="meta-text tabular">${escapeHtml(ev.date)} at ${escapeHtml(ev.time)}</span>
                </div>
                <div class="meta-row">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"></path>
                    <circle cx="12" cy="10" r="3"></circle>
                  </svg>
                  <span class="meta-text">${escapeHtml(ev.location)}</span>
                </div>
              </div>
            </div>
            <div class="event-card-footer">
              <span class="seat-counter tabular">${ev.registered_count} / ${ev.capacity} registered</span>
              <button
                type="button"
                class="btn ${isFull ? 'btn-secondary' : 'btn-primary'} btn-sm js-register-event-btn"
                data-event-id="${ev.id}"
                ${isFull ? 'disabled' : ''}
              >
                ${isFull ? 'Closed' : 'Register'}
              </button>
            </div>
          </article>
        `;
      })
      .join('');
  }

  function populateEventDropdowns() {
    const currentRegSelection = regEventSelect.value;
    const currentFilterSelection = adminParticipantFilter.value;

    const regOptions = ['<option value="">Choose an available event...</option>'];
    const filterOptions = ['<option value="">All events</option>'];

    state.events.forEach((ev) => {
      const available = Math.max(0, ev.capacity - ev.registered_count);
      const disabledAttr = available === 0 ? 'disabled' : '';
      const suffix = available === 0 ? '(Full)' : `(${available} seats left)`;
      regOptions.push(
        `<option value="${ev.id}" ${disabledAttr}>${escapeHtml(ev.title)} — ${escapeHtml(ev.date)} ${suffix}</option>`
      );
      filterOptions.push(`<option value="${ev.id}">${escapeHtml(ev.title)}</option>`);
    });

    regEventSelect.innerHTML = regOptions.join('');
    adminParticipantFilter.innerHTML = filterOptions.join('');

    if (currentRegSelection) regEventSelect.value = currentRegSelection;
    if (currentFilterSelection) adminParticipantFilter.value = currentFilterSelection;
  }

  function updateSelectedEventPreview() {
    const selectedId = Number(regEventSelect.value);
    const ev = state.events.find((item) => item.id === selectedId);
    if (!ev) {
      previewContent.innerHTML =
        '<p class="muted-copy">Choose an event from the dropdown to inspect its schedule, venue, and remaining seat capacity.</p>';
      return;
    }

    const available = Math.max(0, ev.capacity - ev.registered_count);
    previewContent.innerHTML = `
      <div>
        <span class="badge">${escapeHtml(ev.category)}</span>
      </div>
      <h3 class="event-title">${escapeHtml(ev.title)}</h3>
      <p class="section-subtitle">${escapeHtml(ev.description)}</p>
      <dl class="confirmation-list">
        <dt>Date &amp; time</dt>
        <dd class="tabular">${escapeHtml(ev.date)} at ${escapeHtml(ev.time)}</dd>
        <dt>Venue</dt>
        <dd>${escapeHtml(ev.location)}</dd>
        <dt>Availability</dt>
        <dd class="tabular">${available} of ${ev.capacity} seats remaining</dd>
      </dl>
    `;
  }

  function renderAdminEventsTable() {
    if (state.events.length === 0) {
      adminEventsTbody.innerHTML = `
        <tr>
          <td colspan="4" class="muted-copy">No events created yet. Use the form on the left to add an event.</td>
        </tr>
      `;
      return;
    }

    adminEventsTbody.innerHTML = state.events
      .map((ev) => {
        return `
          <tr>
            <td>
              <strong>${escapeHtml(ev.title)}</strong>
              <div class="muted-copy">${escapeHtml(ev.category)} &middot; ${escapeHtml(ev.location)}</div>
            </td>
            <td class="tabular">${escapeHtml(ev.date)}<br/><span class="muted-copy">${escapeHtml(ev.time)}</span></td>
            <td class="num-col tabular">${ev.registered_count} / ${ev.capacity}</td>
            <td>
              <div class="table-actions">
                <button type="button" class="btn btn-secondary btn-sm js-edit-event" data-id="${ev.id}">Edit</button>
                <button type="button" class="btn btn-secondary btn-sm js-filter-participants" data-id="${ev.id}">Roster</button>
                <button type="button" class="btn btn-danger btn-sm js-delete-event" data-id="${ev.id}">Delete</button>
              </div>
            </td>
          </tr>
        `;
      })
      .join('');
  }

  function renderAdminParticipantsTable() {
    const filterId = state.participantEventFilter ? Number(state.participantEventFilter) : null;
    const list = filterId
      ? state.registrations.filter((r) => r.event_id === filterId)
      : state.registrations;

    if (list.length === 0) {
      adminParticipantsTbody.innerHTML = `
        <tr>
          <td colspan="7" class="muted-copy">No participant registrations found for the selected filter.</td>
        </tr>
      `;
      return;
    }

    adminParticipantsTbody.innerHTML = list
      .map((reg) => {
        return `
          <tr>
            <td class="mono-text tabular">#${reg.id}</td>
            <td><strong>${escapeHtml(reg.full_name)}</strong></td>
            <td>
              <div>${escapeHtml(reg.email)}</div>
              <div class="muted-copy tabular">${escapeHtml(reg.phone)}</div>
            </td>
            <td>
              <div>${escapeHtml(reg.department)}</div>
              <div class="muted-copy">${escapeHtml(reg.year_of_study)}</div>
            </td>
            <td>${escapeHtml(reg.event_title)}</td>
            <td class="tabular muted-copy">${escapeHtml(reg.registered_at)}</td>
            <td>
              <button type="button" class="btn btn-danger btn-sm js-delete-reg" data-id="${reg.id}">Remove</button>
            </td>
          </tr>
        `;
      })
      .join('');
  }

  // Event Listeners
  tabButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      switchTab(btn.dataset.tab);
    });
  });

  alertCloseBtn.addEventListener('click', hideAlert);

  searchInput.addEventListener('input', (e) => {
    state.searchQuery = e.target.value;
    renderEventsGrid();
  });

  categorySelect.addEventListener('change', (e) => {
    state.categoryFilter = e.target.value;
    renderEventsGrid();
  });

  regEventSelect.addEventListener('change', updateSelectedEventPreview);

  eventsGrid.addEventListener('click', (e) => {
    const btn = e.target.closest('.js-register-event-btn');
    if (!btn) return;
    const eventId = btn.dataset.eventId;
    switchTab('register-view');
    regEventSelect.value = eventId;
    updateSelectedEventPreview();
    document.getElementById('reg-full-name').focus();
  });

  // Handle participant registration form submit
  regForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    hideAlert();

    const payload = {
      event_id: Number(regEventSelect.value),
      full_name: document.getElementById('reg-full-name').value.trim(),
      email: document.getElementById('reg-email').value.trim(),
      phone: document.getElementById('reg-phone').value.trim(),
      department: document.getElementById('reg-department').value,
      year_of_study: document.getElementById('reg-year').value
    };

    try {
      const res = await fetch('/api/registrations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const json = await res.json();

      if (!res.ok) {
        showAlert(json.error || 'Registration failed.', 'error');
        return;
      }

      showAlert(json.message || 'Registration confirmed.', 'success');
      const reg = json.data;
      confirmationDetails.innerHTML = `
        <dt>Registration ID</dt>
        <dd class="mono-text tabular">#${reg.id}</dd>
        <dt>Participant</dt>
        <dd>${escapeHtml(reg.full_name)} (${escapeHtml(reg.email)})</dd>
        <dt>Event</dt>
        <dd>${escapeHtml(reg.event_title)}</dd>
        <dt>Schedule</dt>
        <dd class="tabular">${escapeHtml(reg.event_date)} at ${escapeHtml(reg.event_time)}</dd>
        <dt>Venue</dt>
        <dd>${escapeHtml(reg.event_location)}</dd>
      `;
      confirmationBox.classList.remove('hidden');
      regForm.reset();
      await loadAllData();
    } catch (err) {
      showAlert('Network error while submitting registration.', 'error');
    }
  });

  // Handle Admin Create / Update Event
  adminEventForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    hideAlert();

    const editId = eventEditId.value;
    const payload = {
      title: document.getElementById('ev-title').value.trim(),
      category: document.getElementById('ev-category').value,
      capacity: Number(document.getElementById('ev-capacity').value),
      date: document.getElementById('ev-date').value,
      time: document.getElementById('ev-time').value,
      location: document.getElementById('ev-location').value.trim(),
      description: document.getElementById('ev-description').value.trim()
    };

    const url = editId ? `/api/events/${editId}` : '/api/events';
    const method = editId ? 'PUT' : 'POST';

    try {
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const json = await res.json();

      if (!res.ok) {
        showAlert(json.error || 'Failed to save event.', 'error');
        return;
      }

      showAlert(json.message || 'Event saved.', 'success');
      resetAdminEventForm();
      await loadAllData();
    } catch (err) {
      showAlert('Network error while saving event.', 'error');
    }
  });

  function resetAdminEventForm() {
    adminEventForm.reset();
    eventEditId.value = '';
    eventFormTitle.textContent = 'Create new event';
    cancelEditBtn.classList.add('hidden');
  }

  cancelEditBtn.addEventListener('click', resetAdminEventForm);

  // Admin table actions (Edit / Roster / Delete)
  adminEventsTbody.addEventListener('click', async (e) => {
    const editBtn = e.target.closest('.js-edit-event');
    const rosterBtn = e.target.closest('.js-filter-participants');
    const deleteBtn = e.target.closest('.js-delete-event');

    if (editBtn) {
      const id = Number(editBtn.dataset.id);
      const ev = state.events.find((item) => item.id === id);
      if (!ev) return;

      eventEditId.value = ev.id;
      document.getElementById('ev-title').value = ev.title;
      document.getElementById('ev-category').value = ev.category;
      document.getElementById('ev-capacity').value = ev.capacity;
      document.getElementById('ev-date').value = ev.date;
      document.getElementById('ev-time').value = ev.time;
      document.getElementById('ev-location').value = ev.location;
      document.getElementById('ev-description').value = ev.description;

      eventFormTitle.textContent = `Edit event #${ev.id}`;
      cancelEditBtn.classList.remove('hidden');
      document.getElementById('ev-title').focus();
    }

    if (rosterBtn) {
      const id = rosterBtn.dataset.id;
      state.participantEventFilter = id;
      adminParticipantFilter.value = id;
      renderAdminParticipantsTable();
      adminParticipantFilter.scrollIntoView({ behavior: 'smooth' });
    }

    if (deleteBtn) {
      const id = Number(deleteBtn.dataset.id);
      try {
        const res = await fetch(`/api/events/${id}`, { method: 'DELETE' });
        const json = await res.json();
        if (!res.ok) {
          showAlert(json.error || 'Failed to delete event.', 'error');
          return;
        }
        showAlert(json.message || 'Event deleted.', 'success');
        if (Number(eventEditId.value) === id) resetAdminEventForm();
        await loadAllData();
      } catch (err) {
        showAlert('Failed to delete event.', 'error');
      }
    }
  });

  // Filter participants by event
  adminParticipantFilter.addEventListener('change', (e) => {
    state.participantEventFilter = e.target.value;
    renderAdminParticipantsTable();
  });

  // Remove participant registration
  adminParticipantsTbody.addEventListener('click', async (e) => {
    const btn = e.target.closest('.js-delete-reg');
    if (!btn) return;
    const id = Number(btn.dataset.id);
    try {
      const res = await fetch(`/api/registrations/${id}`, { method: 'DELETE' });
      const json = await res.json();
      if (!res.ok) {
        showAlert(json.error || 'Failed to remove registration.', 'error');
        return;
      }
      showAlert(json.message || 'Registration removed.', 'success');
      await loadAllData();
    } catch (err) {
      showAlert('Failed to remove participant registration.', 'error');
    }
  });

  // Demo data buttons
  async function handleSeedDemo() {
    try {
      const res = await fetch('/api/events/seed-demo', { method: 'POST' });
      const json = await res.json();
      if (res.ok) {
        showAlert(json.message, 'success');
        await loadAllData();
      } else {
        showAlert(json.error || 'Failed to seed demo events.', 'error');
      }
    } catch (err) {
      showAlert('Failed to load demonstration events.', 'error');
    }
  }

  async function handleClearDemo() {
    try {
      const res = await fetch('/api/events/seed-demo', { method: 'DELETE' });
      const json = await res.json();
      if (res.ok) {
        showAlert(json.message, 'success');
        await loadAllData();
      } else {
        showAlert(json.error || 'Failed to remove demo events.', 'error');
      }
    } catch (err) {
      showAlert('Failed to remove demonstration events.', 'error');
    }
  }

  document.getElementById('admin-seed-demo-btn').addEventListener('click', handleSeedDemo);
  document.getElementById('empty-seed-demo-btn').addEventListener('click', handleSeedDemo);
  document.getElementById('admin-clear-demo-btn').addEventListener('click', handleClearDemo);
  document.getElementById('empty-create-event-btn').addEventListener('click', () => {
    switchTab('admin-view');
    document.getElementById('ev-title').focus();
  });

  // Initialize
  checkHealth();
  loadAllData();
})();
