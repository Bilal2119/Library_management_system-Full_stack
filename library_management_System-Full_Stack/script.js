
// Application State
let state = {
  books: [],
  members: [],
  transactions: [],
  reservations: []
};

let txFilter = 'all';

// ==========================================
// API Integration Helpers
// ==========================================

async function fetchAPI(action, payload = null) {
  try {
    const options = {
      method: payload ? 'POST' : 'GET',
      headers: { 'Content-Type': 'application/json' }
    };
    if (payload) {
      options.body = JSON.stringify(payload);
    }

    const response = await fetch(`api.php?action=${action}`, options);
    const result = await response.json();

    if (result.status === 'error') {
      toast(result.message || 'An error occurred.', 'error');
      return null;
    }
    return result;
  } catch (err) {
    toast('Server connection error.', 'error');
    return null;
  }
}

async function loadDataFromDatabase() {
  const result = await fetchAPI('get_all');
  if (result && result.data) {
    state = result.data;
    render();
  }
}

// ==========================================
// Utility & Helper Functions
// ==========================================

const $ = (id) => document.getElementById(id);

const esc = (s) => String(s ?? '')
  .replaceAll('&', '&amp;')
  .replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;')
  .replaceAll("'", '&#039;');

const getBookById = (id) => state.books.find((b) => b.id == id);
const getMemberById = (id) => state.members.find((m) => m.id == id);

const today = () => new Date().toISOString().slice(0, 10);

const formatDate = (dateStr) => {
  return dateStr 
    ? new Date(dateStr + 'T00:00:00').toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' })
    : '—';
};

function plusDays(dateStr, days) {
  const date = new Date(dateStr + 'T00:00:00');
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
}

function calculateLateDays(dueDate) {
  return Math.max(0, Math.floor((new Date() - new Date(dueDate + 'T23:59:59')) / 86400000));
}

function calculateFine(transaction) {
  return transaction.returned ? +(transaction.fine || 0) : calculateLateDays(transaction.dueDate) * 10;
}

function toast(msg, type = 'success') {
  const element = document.createElement('div');
  element.className = `toast ${type}`;
  element.innerHTML = `<span>${type === 'success' ? '✓' : type === 'error' ? '!' : 'i'}</span>${esc(msg)}`;
  
  $('toast-container').append(element);
  
  setTimeout(() => element.classList.add('show'), 10);
  setTimeout(() => {
    element.classList.remove('show');
    setTimeout(() => element.remove(), 250);
  }, 2700);
}

function renderPill(status) {
  let cssClass = status.toLowerCase();
  cssClass = cssClass === 'available' ? 'available' 
    : cssClass === 'issued' ? 'issued' 
    : cssClass === 'returned' ? 'returned' 
    : cssClass === 'overdue' ? 'overdue' 
    : 'active';
  return `<span class="pill ${cssClass}">${status}</span>`;
}

function renderEmptyRow(colspan, icon, message) {
  return `
    <tr>
      <td colspan="${colspan}">
        <div style="text-align:center; padding:28px; color:var(--muted)">
          <div style="font-size:28px">${icon}</div>
          <p style="font-size:10px">${message}</p>
        </div>
      </td>
    </tr>
  `;
}

function getStats() {
  const total = state.books.length;
  const available = state.books.filter((x) => x.available).length;
  const active = state.transactions.filter((x) => !x.returned).length;
  const totalFine = state.transactions.reduce((sum, x) => sum + calculateFine(x), 0);

  return {
    total,
    a: available,
    issued: total - available,
    active,
    returned: state.transactions.filter((x) => x.returned).length,
    overdue: state.transactions.filter((x) => !x.returned && calculateLateDays(x.dueDate) > 0).length,
    f: totalFine,
    members: state.members.length
  };
}

function renderStatCard(icon, label, value, sub, cls, trend = 'Stable') {
  return `
    <div class="stat-card">
      <div class="left">
        <div class="stat-icon ${cls}">${icon}</div>
        <div>
          <strong>${value}</strong>
          <small>${label} • ${sub}</small>
        </div>
      </div>
      <span class="trend ${trend === 'Watch' ? 'warn' : ''}">${trend}</span>
    </div>
  `;
}

function getCategoryCounts() {
  const counts = {};
  state.books.forEach((b) => counts[b.category] = (counts[b.category] || 0) + 1);
  return Object.entries(counts).sort((a, b) => b[1] - a[1]);
}

function renderCategoryBars(containerId) {
  const element = $(containerId);
  const list = getCategoryCounts();
  const max = Math.max(...list.map((x) => x[1]), 1);
  const fillColors = ['', 'green', 'orange', 'blue'];

  element.innerHTML = list.map(([name, count], index) => `
    <div class="bar-row">
      <div class="bar-label">
        <span>${esc(name)}</span>
        <span>${count}</span>
      </div>
      <div class="bar-track">
        <div class="bar-fill ${fillColors[index % 4]}" style="width:${Math.max(10, (count / max) * 100)}%"></div>
      </div>
    </div>
  `).join('') || '<p style="color:var(--muted);font-size:10px">No data.</p>';
}

// ==========================================
// Page Renderers
// ==========================================

function renderDashboard() {
  const s = getStats();
  
  $('dashboard-stats').innerHTML = 
    renderStatCard('📚', 'Total Books', s.total, 'Collection', 'purple', 'Live') +
    renderStatCard('✓', 'Available', s.a, 'Ready to issue', 'blue', 'Live') +
    renderStatCard('↗', 'Active Loans', s.active, 'Currently issued', 'green', s.overdue ? 'Watch' : 'Live') +
    renderStatCard('Rs', 'Total Fines', `Rs. ${s.f.toLocaleString()}`, 'Generated / pending', 'orange', s.overdue ? 'Watch' : 'Stable');

  $('donut-total').textContent = s.total;
  const percentage = s.total ? Math.round((s.a / s.total) * 100) : 0;
  $('donut').style.background = `conic-gradient(var(--primary) 0 ${percentage}%, var(--orange) ${percentage}% 100%)`;
  
  $('donut-legend').innerHTML = `
    <div class="legend-row">
      <span class="dot purple"></span>
      <div><b>Available: ${s.a}</b><small>${percentage}% of collection</small></div>
    </div>
    <div class="legend-row">
      <span class="dot orange"></span>
      <div><b>Issued: ${s.issued}</b><small>${100 - percentage}% of collection</small></div>
    </div>
  `;

  const recentTransactions = [...state.transactions]
    .sort((a, b) => b.transactionId - a.transactionId)
    .slice(0, 5);

  $('recent-transactions').innerHTML = recentTransactions.map((t) => `
    <tr>
      <td><b>${esc(getBookById(t.bookId)?.title || 'Unknown')}</b></td>
      <td>${esc(getMemberById(t.memberId)?.name || 'Unknown')}</td>
      <td>${renderPill(t.returned ? 'Returned' : calculateLateDays(t.dueDate) > 0 ? 'Overdue' : 'Issued')}</td>
    </tr>
  `).join('') || renderEmptyRow(3, '📋', 'No transactions yet.');

  renderCategoryBars('category-bars');
}

function renderBooks() {
  const query = ($('book-search').value || '').toLowerCase();
  const statusFilter = $('book-status-filter').value;
  const categoryFilter = $('book-category-filter').value;

  const categories = [...new Set(state.books.map((x) => x.category))].sort();
  const previousCategory = categoryFilter;

  $('book-category-filter').innerHTML = '<option value="all">All categories</option>' + 
    categories.map((cat) => `<option value="${esc(cat)}">${esc(cat)}</option>`).join('');

  if (categories.includes(previousCategory)) {
    $('book-category-filter').value = previousCategory;
  }

  const filteredBooks = state.books.filter((b) => {
    const matchesQuery = !query || `${b.title} ${b.author} ${b.category} ${b.isbn}`.toLowerCase().includes(query);
    const matchesStatus = statusFilter === 'all' || (statusFilter === 'available' ? b.available : !b.available);
    const matchesCategory = categoryFilter === 'all' || b.category === categoryFilter;
    return matchesQuery && matchesStatus && matchesCategory;
  });

  $('book-count').textContent = `${filteredBooks.length} book${filteredBooks.length !== 1 ? 's' : ''}`;
  
  $('books-table').innerHTML = filteredBooks.map((b) => `
    <tr>
      <td>#${b.id}</td>
      <td>
        <div class="book-cell">
          <div class="book-cover ${['', 'green', 'orange', 'blue'][b.id % 4]}">📖</div>
          <div><b>${esc(b.title)}</b><small>Library collection</small></div>
        </div>
      </td>
      <td>${esc(b.author)}</td>
      <td>${esc(b.category)}</td>
      <td>${esc(b.isbn)}</td>
      <td>${renderPill(b.available ? 'Available' : 'Issued')}</td>
      <td>
        <div class="table-actions">
          <button class="table-action primary" data-edit-book="${b.id}">Edit</button>
          <button class="table-action danger" data-delete-book="${b.id}">Delete</button>
        </div>
      </td>
    </tr>
  `).join('') || renderEmptyRow(7, '📚', 'No books match your filters.');
}

function renderMembers() {
  const query = ($('member-search').value || '').toLowerCase();
  const filteredMembers = state.members.filter((m) => `${m.name} ${m.phone} ${m.email}`.toLowerCase().includes(query));

  $('member-count').textContent = `${filteredMembers.length} member${filteredMembers.length !== 1 ? 's' : ''}`;
  
  $('members-table').innerHTML = filteredMembers.map((m) => `
    <tr>
      <td>#${m.id}</td>
      <td>
        <div class="book-cell">
          <div class="avatar">${esc(m.name[0].toUpperCase())}</div>
          <div><b>${esc(m.name)}</b><small>Library member</small></div>
        </div>
      </td>
      <td>${esc(m.phone)}</td>
      <td>${esc(m.email)}</td>
      <td>${state.transactions.filter((t) => t.memberId === m.id && !t.returned).length}</td>
      <td>
        <div class="table-actions">
          <button class="table-action primary" data-edit-member="${m.id}">Edit</button>
          <button class="table-action danger" data-delete-member="${m.id}">Delete</button>
        </div>
      </td>
    </tr>
  `).join('') || renderEmptyRow(6, '👥', 'No members match your search.');
}

function renderCirculation() {
  const s = getStats();
  $('active-loans').textContent = s.active;
  $('overdue-loans').textContent = s.overdue;
  $('returned-loans').textContent = s.returned;
  $('fine-total').textContent = `Rs. ${s.f.toLocaleString()}`;

  let transactions = [...state.transactions].sort((a, b) => b.transactionId - a.transactionId);
  if (txFilter === 'active') transactions = transactions.filter((t) => !t.returned);
  if (txFilter === 'returned') transactions = transactions.filter((t) => t.returned);

  $('transactions-table').innerHTML = transactions.map((t) => {
    const isOverdue = !t.returned && calculateLateDays(t.dueDate) > 0;
    return `
      <tr>
        <td>#${t.transactionId}</td>
        <td>${esc(getBookById(t.bookId)?.title || 'Unknown')}</td>
        <td>${esc(getMemberById(t.memberId)?.name || 'Unknown')}</td>
        <td>${formatDate(t.issueDate)}</td>
        <td>${formatDate(t.dueDate)}</td>
        <td>${formatDate(t.returnDate)}</td>
        <td>Rs. ${calculateFine(t).toLocaleString()}</td>
        <td>${renderPill(t.returned ? 'Returned' : isOverdue ? 'Overdue' : 'Issued')}</td>
        <td>${t.returned ? '—' : `<button class="table-action primary" data-return="${t.transactionId}">Return</button>`}</td>
      </tr>
    `;
  }).join('') || renderEmptyRow(9, '↔', 'No transactions in this filter.');
}

function renderReservations() {
  const activeCount = state.reservations.filter((x) => x.active).length;
  $('active-reservations').textContent = activeCount;
  $('completed-reservations').textContent = state.reservations.length - activeCount;

  $('reservations-table').innerHTML = [...state.reservations].reverse().map((r) => `
    <tr>
      <td>#${r.reservationId}</td>
      <td>${esc(getBookById(r.bookId)?.title || 'Unknown')}</td>
      <td>${esc(getMemberById(r.memberId)?.name || 'Unknown')}</td>
      <td>${formatDate(r.reservationDate)}</td>
      <td>${renderPill(r.active ? 'Active' : 'Completed')}</td>
      <td>${r.active ? `<button class="table-action danger" data-cancel="${r.reservationId}">Cancel</button>` : '—'}</td>
    </tr>
  `).join('') || renderEmptyRow(6, '🔖', 'No reservations yet.');
}

function renderReports() {
  const s = getStats();
  const totalTx = state.transactions.length || 1;

  $('report-stats').innerHTML = 
    renderStatCard('📚', 'Total Books', s.total, 'Collection', 'purple', 'Live') +
    renderStatCard('👥', 'Members', s.members, 'Registered', 'blue', 'Live') +
    renderStatCard('↗', 'Transactions', state.transactions.length, 'All-time', 'green', 'Live') +
    renderStatCard('Rs', 'Fines', `Rs. ${s.f.toLocaleString()}`, 'Generated', 'orange', s.overdue ? 'Watch' : 'Stable');

  renderCategoryBars('report-category-bars');

  const activePct = (s.active / totalTx) * 100;
  const returnedPct = ((s.active + s.returned) / totalTx) * 100;

  $('report-ring').style.background = `conic-gradient(var(--primary) 0 ${activePct}%, var(--green) ${activePct}% ${returnedPct}%, var(--orange) ${returnedPct}% 100%)`;
  $('ring-value').textContent = state.transactions.length;
  $('ring-active').textContent = s.active;
  $('ring-returned').textContent = s.returned;
  $('ring-overdue').textContent = s.overdue;

  const summaryData = [
    ['Available Books', s.a],
    ['Issued Books', s.issued],
    ['Active Reservations', state.reservations.filter((r) => r.active).length],
    ['Average Fine / Transaction', `Rs. ${state.transactions.length ? Math.round(s.f / state.transactions.length) : 0}`],
    ['Collection Utilization', `${s.total ? Math.round((s.issued / s.total) * 100) : 0}%`],
    ['Overdue Rate', `${s.active ? Math.round((s.overdue / s.active) * 100) : 0}%`]
  ];

  $('summary-list').innerHTML = summaryData.map((x) => `
    <div class="summary-item">
      <span>${x[0]}</span>
      <b>${x[1]}</b>
    </div>
  `).join('');
}

function render() {
  renderDashboard();
  renderBooks();
  renderMembers();
  renderCirculation();
  renderReservations();
  renderReports();
}

function switchPage(pageName) {
  document.querySelectorAll('.page').forEach((x) => x.classList.remove('active'));
  $(`page-${pageName}`).classList.add('active');

  document.querySelectorAll('[data-page]').forEach((x) => {
    x.classList.toggle('active', x.dataset.page === pageName);
  });

  const pageTitles = {
    dashboard: ['Dashboard', 'Welcome back, Admin'],
    books: ['Books', 'Manage your library collection and availability.'],
    members: ['Members', 'Register and manage library users.'],
    circulation: ['Issue & Return', 'Track circulation, due dates and overdue fines.'],
    reservations: ['Reservations', 'Manage reserved books and waiting requests.'],
    reports: ['Reports & Analytics', 'Monitor collection, circulation and fines.']
  };

  const titleInfo = pageTitles[pageName];
  $('page-title').textContent = titleInfo[0];
  $('page-subtitle').textContent = titleInfo[1];$('sidebar').classList.remove('open');
  render();
}

// ==========================================
// Modal Controllers
// ==========================================

const modalBackdrop = $('modal-backdrop');

function openModal(title, kicker, htmlContent) {
  $('modal-title').textContent = title;
  $('modal-kicker').textContent = kicker;
  $('modal-body').innerHTML = htmlContent;
  modalBackdrop.classList.remove('hidden');
}

function closeModal() {
  modalBackdrop.classList.add('hidden');
  $('modal-body').innerHTML = '';
}

function showBookModal(bookId = null) {
  const currentBook = bookId ? getBookById(bookId) : null;
  openModal(
    currentBook ? 'Edit Book' : 'Add New Book',
    'BOOK MANAGEMENT',
    `<form id="book-form">
      <div class="form-grid">
        <div class="field full">
          <label>Book Title</label>
          <input name="title" required value="${esc(currentBook?.title || '')}" placeholder="e.g. Clean Code">
        </div>
        <div class="field">
          <label>Author</label>
          <input name="author" required value="${esc(currentBook?.author || '')}" placeholder="Author name">
        </div>
        <div class="field">
          <label>Category</label>
          <input name="category" required value="${esc(currentBook?.category || '')}" placeholder="Programming">
        </div>
        <div class="field">
          <label>ISBN</label>
          <input name="isbn" required value="${esc(currentBook?.isbn || '')}" placeholder="ISBN number">
        </div>
        <div class="field">
          <label>Status</label>
          <select name="available">
            <option value="true" ${currentBook?.available !== false ? 'selected' : ''}>Available</option>
            <option value="false" ${currentBook?.available === false ? 'selected' : ''}>Issued</option>
          </select>
        </div>
      </div>
      <div class="info-box">Supports catalog, search, availability and circulation requirements.</div>
      <div class="form-actions">
        <button type="button" class="btn btn-outline" data-close>Cancel</button>
        <button class="btn btn-primary">${currentBook ? 'Update Book' : 'Add Book'}</button>
      </div>
    </form>`
  );

  $('book-form').onsubmit = async (e) => {
    e.preventDefault();
    const formData = new FormData(e.target);
    const payload = {
      id: currentBook ? currentBook.id : null,
      title: formData.get('title').trim(),
      author: formData.get('author').trim(),
      category: formData.get('category').trim(),
      isbn: formData.get('isbn').trim(),
      available: formData.get('available') === 'true'
    };

    const res = await fetchAPI('save_book', payload);
    if (res) {
      await loadDataFromDatabase();
      closeModal();
      toast(currentBook ? 'Book updated successfully.' : 'Book added successfully.');
    }
  };
}

function showMemberModal(memberId = null) {
  const currentMember = memberId ? getMemberById(memberId) : null;
  openModal(
    currentMember ? 'Edit Member' : 'Register Member',
    'MEMBER MANAGEMENT',
    `<form id="member-form">
      <div class="form-grid">
        <div class="field full">
          <label>Full Name</label>
          <input name="name" required value="${esc(currentMember?.name || '')}" placeholder="e.g. Muhammad Bilal">
        </div>
        <div class="field">
          <label>Phone</label>
          <input name="phone" required value="${esc(currentMember?.phone || '')}" placeholder="03xx-xxxxxxx">
        </div>
        <div class="field">
          <label>Email</label>
          <input name="email" type="email" required value="${esc(currentMember?.email || '')}" placeholder="name@example.com">
        </div>
      </div>
      <div class="form-actions">
        <button type="button" class="btn btn-outline" data-close>Cancel</button>
        <button class="btn btn-primary">${currentMember ? 'Update Member' : 'Register Member'}</button>
      </div>
    </form>`
  );

  $('member-form').onsubmit = async (e) => {
    e.preventDefault();
    const formData = new FormData(e.target);
    const payload = {
      id: currentMember ? currentMember.id : null,
      name: formData.get('name').trim(),
      phone: formData.get('phone').trim(),
      email: formData.get('email').trim()
    };

    const res = await fetchAPI('save_member', payload);
    if (res) {
      await loadDataFromDatabase();
      closeModal();
      toast(currentMember ? 'Member updated successfully.' : 'Member registered successfully.');
    }
  };
}

function showIssueModal() {
  const availableBooks = state.books.filter((b) => b.available);
  if (!availableBooks.length) {
    toast('No available books to issue.', 'info');
    return;
  }

  openModal(
    'Issue a Book',
    'CIRCULATION',
    `<form id="issue-form">
      <div class="form-grid">
        <div class="field full">
          <label>Book</label>
          <select name="bookId">
            ${availableBooks.map((b) => `<option value="${b.id}">${esc(b.title)} —${esc(b.author)}</option>`).join('')}
          </select>
        </div>
        <div class="field">
          <label>Member</label>
          <select name="memberId">
            ${state.members.map((m) => `<option value="${m.id}">${esc(m.name)}</option>`).join('')}
          </select>
        </div>
        <div class="field">
          <label>Issue Date</label>
          <input name="date" type="date" value="${today()}">
        </div>
      </div>
      <div class="info-box">Loan period: <b>14 days</b> • Fine: <b>Rs. 10 per late day</b>.</div>
      <div class="form-actions">
        <button type="button" class="btn btn-outline" data-close>Cancel</button>
        <button class="btn btn-primary">Issue Book</button>
      </div>
    </form>`
  );

  $('issue-form').onsubmit = async (e) => {
    e.preventDefault();
    const formData = new FormData(e.target);
    const issueDateVal = formData.get('date');

    const payload = {
      bookId: +formData.get('bookId'),
      memberId: +formData.get('memberId'),
      issueDate: issueDateVal,
      dueDate: plusDays(issueDateVal, 14)
    };

    const res = await fetchAPI('issue_book', payload);
    if (res) {
      await loadDataFromDatabase();
      closeModal();
      toast('Book issued successfully.');
    }
  };
}

function showReserveModal() {
  const issuedBooks = state.books.filter((b) => !b.available);
  if (!issuedBooks.length) {
    toast('No issued books are available for reservation.', 'info');
    return;
  }

  openModal(
    'New Reservation',
    'RESERVATION MANAGEMENT',
    `<form id="reserve-form">
      <div class="form-grid">
        <div class="field full">
          <label>Book</label>
          <select name="bookId">
            ${issuedBooks.map((b) => `<option value="${b.id}">${esc(b.title)}</option>`).join('')}
          </select>
        </div>
        <div class="field">
          <label>Member</label>
          <select name="memberId">
            ${state.members.map((m) => `<option value="${m.id}">${esc(m.name)}</option>`).join('')}
          </select>
        </div>
        <div class="field">
          <label>Date</label>
          <input name="date" type="date" value="${today()}">
        </div>
      </div>
      <div class="form-actions">
        <button type="button" class="btn btn-outline" data-close>Cancel</button>
        <button class="btn btn-primary">Create Reservation</button>
      </div>
    </form>`
  );

  $('reserve-form').onsubmit = async (e) => {
    e.preventDefault();
    const formData = new FormData(e.target);
    const bookId = +formData.get('bookId');
    const memberId = +formData.get('memberId');

    const hasActiveReservation = state.reservations.some(
      (r) => r.active && r.bookId === bookId && r.memberId === memberId
    );

    if (hasActiveReservation) {
      toast('This member already has an active reservation.', 'error');
      return;
    }

    const payload = {
      bookId,
      memberId,
      reservationDate: formData.get('date')
    };

    const res = await fetchAPI('save_reservation', payload);
    if (res) {
      await loadDataFromDatabase();
      closeModal();
      toast('Reservation created successfully.');
    }
  };
}

function deleteBook(bookId) {
  const targetBook = getBookById(bookId);
  if (!targetBook) return;

  if (!targetBook.available) {
    toast('Issued books cannot be deleted.', 'error');
    return;
  }

  openModal(
    'Delete Book',
    'CONFIRM ACTION',
    `<div class="confirm-box">
      <div class="big-icon">🗑️</div>
      <h3>Delete “${esc(targetBook.title)}”?</h3>
      <p>This will remove the book from database records.</p>
      <div class="form-actions">
        <button class="btn btn-outline" data-close>Cancel</button>
        <button class="btn btn-danger" id="yes-del-book">Delete Book</button>
      </div>
    </div>`
  );

  $('yes-del-book').onclick = async () => {
    const res = await fetchAPI('delete_book', { id: bookId });
    if (res) {
      await loadDataFromDatabase();
      closeModal();
      toast('Book deleted.');
    }
  };
}

function deleteMember(memberId) {
  const hasActiveLoan = state.transactions.some((t) => t.memberId === memberId && !t.returned);
  if (hasActiveLoan) {
    toast('A member with an active loan cannot be deleted.', 'error');
    return;
  }

  const targetMember = getMemberById(memberId);
  openModal(
    'Delete Member',
    'CONFIRM ACTION',
    `<div class="confirm-box">
      <div class="big-icon">🗑️</div>
      <h3>Delete “${esc(targetMember.name)}”?</h3>
      <p>The member record will be removed.</p>
      <div class="form-actions">
        <button class="btn btn-outline" data-close>Cancel</button>
        <button class="btn btn-danger" id="yes-del-member">Delete Member</button>
      </div>
    </div>`
  );

  $('yes-del-member').onclick = async () => {
    const res = await fetchAPI('delete_member', { id: memberId });
    if (res) {
      await loadDataFromDatabase();
      closeModal();
      toast('Member deleted.');
    }
  };
}

function returnBookTransaction(transactionId) {
  const transaction = state.transactions.find((x) => x.transactionId === transactionId);
  const targetBook = getBookById(transaction.bookId);
  const fineAmount = calculateLateDays(transaction.dueDate) * 10;

  openModal(
    'Return Book',
    'CIRCULATION',
    `<div class="confirm-box">
      <div class="big-icon">↩️</div>
      <h3>${esc(targetBook.title)}</h3>
      <p>Return this book and finalize the transaction?</p>
      <div class="info-box">Current estimated fine: <b>Rs. ${fineAmount}</b></div>
      <div class="form-actions">
        <button class="btn btn-outline" data-close>Cancel</button>
        <button class="btn btn-success" id="yes-return">Confirm Return</button>
      </div>
    </div>`
  );

  $('yes-return').onclick = async () => {
    const payload = {
      transactionId,
      returnDate: today(),
      fine: fineAmount
    };

    const res = await fetchAPI('return_book', payload);
    if (res) {
      await loadDataFromDatabase();
      closeModal();
      toast('Book returned successfully.');
    }
  };
}

// ==========================================
// Event Listeners & Delegation
// ==========================================

document.addEventListener('click', async (e) => {
  const pageNav = e.target.closest('[data-page]');
  if (pageNav) switchPage(pageNav.dataset.page);

  const pageLink = e.target.closest('[data-page-link]');
  if (pageLink) switchPage(pageLink.dataset.pageLink);

  const actionBtn = e.target.closest('[data-action]');
  if (actionBtn) {
    const actionMap = {
      'add-book': showBookModal,
      'add-member': showMemberModal,
      'issue-book': showIssueModal,
      'reserve-book': showReserveModal
    };
    const action = actionMap[actionBtn.dataset.action];
    if (action) action();
  }

  const editBookBtn = e.target.closest('[data-edit-book]');
  if (editBookBtn) showBookModal(+editBookBtn.dataset.editBook);

  const deleteBookBtn = e.target.closest('[data-delete-book]');
  if (deleteBookBtn) deleteBook(+deleteBookBtn.dataset.deleteBook);

  const editMemberBtn = e.target.closest('[data-edit-member]');
  if (editMemberBtn) showMemberModal(+editMemberBtn.dataset.editMember);

  const deleteMemberBtn = e.target.closest('[data-delete-member]');
  if (deleteMemberBtn) deleteMember(+deleteMemberBtn.dataset.deleteMember);

  const returnBtn = e.target.closest('[data-return]');
  if (returnBtn) returnBookTransaction(+returnBtn.dataset.return);

  const cancelReservationBtn = e.target.closest('[data-cancel]');
  if (cancelReservationBtn) {
    const resId = +cancelReservationBtn.dataset.cancel;
    const res = await fetchAPI('cancel_reservation', { reservationId: resId });
    if (res) {
      await loadDataFromDatabase();
      toast('Reservation cancelled.', 'info');
    }
  }

  if (e.target.matches('[data-close]')) closeModal();
});

// Modal Close Triggers
$('modal-close').onclick = closeModal;
modalBackdrop.onclick = (e) => {
  if (e.target === modalBackdrop) closeModal();
};

// Authentication Listeners
$('login-form').onsubmit = async (e) => {
  e.preventDefault();
  const username = $('login-username').value.trim();
  const password = $('login-password').value;

  const res = await fetchAPI('login', { username, password });
  if (res && res.status === 'success') {
    $('login-screen').classList.add('hidden');$('app').classList.remove('hidden');
    await loadDataFromDatabase();
    switchPage('dashboard');
    toast(`Welcome back, ${res.user.username}!`);
  }
};

document.querySelector('.password-toggle').onclick = () => {
  const passwordInput = $('login-password');
  passwordInput.type = passwordInput.type === 'password' ? 'text' : 'password';
};

$('logout-btn').onclick = () => {$('app').classList.add('hidden');
  $('login-screen').classList.remove('hidden');$('login-form').reset();
  toast('You have been logged out.', 'info');
};

// UI Controls
$('mobile-menu').onclick = () =>$('sidebar').classList.toggle('open');

$('theme-toggle').onclick = () => {
  document.body.classList.toggle('dark');
  localStorage.setItem('library_theme', document.body.classList.contains('dark') ? 'dark' : 'light');
};

if (localStorage.getItem('library_theme') === 'dark') {
  document.body.classList.add('dark');
}

// Search & Filter Triggers
$('book-search').oninput = renderBooks;
$('book-status-filter').onchange = renderBooks;
$('book-category-filter').onchange = renderBooks;
$('member-search').oninput = renderMembers;

$('transaction-filter').onclick = (e) => {
  const button = e.target.closest('button');
  if (!button) return;

  txFilter = button.dataset.filter;
  document.querySelectorAll('#transaction-filter button').forEach((x) => {
    x.classList.toggle('active', x === button);
  });
  renderCirculation();
};

// Live Clock
const updateClock = () => {
  $('live-clock').textContent = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
};
setInterval(updateClock, 1000);
updateClock();

// CSV Export
$('export-report').onclick = () => {
  const s = getStats();
  const rows = [
    ['Metric', 'Value'],
    ['Total Books', s.total],
    ['Available Books', s.a],
    ['Issued Books', s.issued],
    ['Members', s.members],
    ['Transactions', state.transactions.length],
    ['Active Loans', s.active],
    ['Overdue Loans', s.overdue],
    ['Total Fines', s.f]
  ];

  const csvContent = rows
    .map((row) => row.map((val) => `"${String(val).replaceAll('"', '""')}"`).join(','))
    .join('\n');

  const downloadLink = document.createElement('a');
  downloadLink.href = URL.createObjectURL(new Blob([csvContent], { type: 'text/csv' }));
  downloadLink.download = 'library-report.csv';
  downloadLink.click();

  toast('Report exported as CSV.');
};