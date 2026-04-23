
function hashPassword(pass) {
  return pass.split('').reduce((a, b) => (((a << 5) - a) + b.charCodeAt(0)) | 0, 0).toString();
}


const DB = {
  USERS_KEY: 'smr_users',
  APPLICATIONS_KEY:'smr_applications',
  CURRENT_USER_KEY: 'smr_currentUser',

  updateAdminNote(id, note) {
    const apps = this.getApps();
    const app = apps.find(a => a.id === id);
    if (!app) return;
    app.adminNote = note;
    this._safeSet(this.APPLICATIONS_KEY, apps);
  },

  init() {
    if (!localStorage.getItem(this.USERS_KEY)) {
      const defaultUsers = [
        { id: 1, email: "admin@ucet-smr.ru", password: hashPassword("adminpass"), role: "admin", name: "Администратор" },
        { id: 2, email: "client@ucet-smr.ru", password: hashPassword("clientpass"), role: "client", name: "Иван Иванов" }
      ];
      localStorage.setItem(this.USERS_KEY, JSON.stringify(defaultUsers));
    }
    if (!localStorage.getItem(this.APPLICATIONS_KEY)) {
      localStorage.setItem(this.APPLICATIONS_KEY, JSON.stringify([]));
    }
  },

  _safeGet(key, defaultValue = []) {
    try {
      const data = localStorage.getItem(key);
      return data ? JSON.parse(data) : defaultValue;
    } catch (err) {
      console.error('Ошибка чтения localStorage:', err);
      return defaultValue;
    }
  },

  _safeSet(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (err) {
      console.error('Ошибка записи в localStorage:', err);
    }
  },

  getUsers() { return this._safeGet(this.USERS_KEY, []); },
  getApps() { return this._safeGet(this.APPLICATIONS_KEY, []); },
  getCurrentUser() { return this._safeGet(this.CURRENT_USER_KEY, null); },

  setCurrentUser(user) { if (user) this._safeSet(this.CURRENT_USER_KEY, user); },

  logout() {
    if (confirm('Выйти из системы?')) {
      localStorage.removeItem(this.CURRENT_USER_KEY);
      updateNav();
      showPage('page-home');
      editingAppId = null;
    }
  },

  login(email, password) {
    const users = this.getUsers();
    const hashedPass = hashPassword(password);
    const user = users.find(u => u.email === email && u.password === hashedPass);
    if (user) {
      this.setCurrentUser({ id: user.id, email: user.email, role: user.role, name: user.name });
      updateNav();
      return user;
    }
    return null;
  },

  register(name, email, password) {
    const users = this.getUsers();
    if (users.find(u => u.email === email)) return null;
    const maxId = users.length ? Math.max(...users.map(u => u.id)) : 0;
    const newUser = {
      id: maxId + 1,
      name,
      email,
      password: hashPassword(password),
      role: 'client'
    };
    users.push(newUser);
    this._safeSet(this.USERS_KEY, users);
    return newUser;
  },

  createApp(data) {
    const apps = this.getApps();
    const maxId = apps.length ? Math.max(...apps.map(a => a.id)) : 0;

    const newApp = {
      id: maxId + 1,
      clientId: data.clientId || 0,
      clientName: data.clientName || '—',
      adminNote: '',
      messages: [],
      files: data.files || [],
      type: data.type || 'Не указано',
      address: data.address || 'Не указано',
      area: data.area ? Number(data.area) : null,
      budget: data.budget ? Number(data.budget) : null,
      description: data.description || '',

      phone: data.phone || '',
      contactDate: data.contactDate || '',
      contactTime: data.contactTime || '',
      contactMethods: data.contactMethods || [],

      status: 'new',
      created: new Date().toISOString()
    };

    apps.push(newApp);
    this._safeSet(this.APPLICATIONS_KEY, apps);
    return newApp;
  },   

  getMyApps(clientId) {
    return this.getApps().filter(a => a.clientId === clientId);
  },


  getAllApps() { return this.getApps(); },

  updateAppStatus(id, newStatus) {
    let apps = this.getApps();
    const app = apps.find(a => a.id === id);
    if (app) {
      app.status = newStatus;
      app.updated = new Date().toISOString();
      this._safeSet(this.APPLICATIONS_KEY, apps);
      return true;
    }
    return false;
  },

  deleteApp(id) {
    let apps = this.getApps();
    const oldLength = apps.length;
    apps = apps.filter(a => a.id !== id);
    if (apps.length < oldLength) {
      this._safeSet(this.APPLICATIONS_KEY, apps);
      return true;
    }
    return false;
  },

  addMessage(appId, author, text) {
    const apps = this.getApps();
    const app = apps.find(a => a.id === appId);
    if (!app) return;

    app.messages.push({
      author,
      text,
      date: new Date().toISOString()
    });

    this._safeSet(this.APPLICATIONS_KEY, apps);
  }

};

DB.init();


function showPage(pageId) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.getElementById(pageId).classList.add('active');

  if (pageId === 'page-my-apps') loadMyApplications();
  if (pageId === 'page-admin') renderAdmin();
  
  if (pageId !== 'page-apply' && editingAppId) {
    editingAppId = null;
    const btn = document.querySelector('#appForm button[type="submit"]');
    if (btn) btn.textContent = 'Отправить заявку';
  }

  document.querySelectorAll('.nav-links a').forEach(a => {
  a.classList.remove('active');
  if (a.getAttribute('onclick')?.includes(pageId)) {
    a.classList.add('active');
  }
  });
}

function updateNav() {
  const user = DB.getCurrentUser();
  if (user && !user.role) {
    localStorage.removeItem(DB.CURRENT_USER_KEY);
    location.reload();
    return;
  }

  const nav = document.getElementById('navLinks');
  nav.innerHTML = '';

  if (user) {
    nav.innerHTML = `
      <a onclick="showPage('page-home')">Главная</a>
      <a onclick="showPage('page-apply')">Создать заявку</a>
      ${user.role === 'admin' 
        ? '<a onclick="showPage(\'page-admin\')" class="btn-zayavki">Все заявки</a>'
        : '<a onclick="showPage(\'page-my-apps\')" class="btn-zayavki">Мои заявки</a>'}
      <a onclick="showPage('page-projects')">Проекты</a>
      <a onclick="DB.logout()">Выйти</a>
    `;
  } else {
    nav.innerHTML = `
      <a onclick="showPage('page-home')">Главная</a>
      <a onclick="showPage('page-apply')">Создать заявку</a>
      <a onclick="showPage('page-projects')">Проекты</a>
      <a onclick="showPage('page-login')">Войти</a>
      <a onclick="showPage('page-register')">Регистрация</a>
    `;
  }

}


document.getElementById('theme-toggle')?.addEventListener('click', () => {
  const current = document.body.className;
  const next = current === 'dark' ? 'light' : 'dark';
  document.body.className = next;
  localStorage.setItem('theme', next);
  document.getElementById('theme-toggle').innerHTML = 
    next === 'dark' ? '<i class="fas fa-sun"></i>' : '<i class="fas fa-moon"></i>';
});


function showToast(message, type = 'success') {
  const toast = document.createElement('div');
  toast.className = `toast ${type} show`;
  toast.textContent = message;
  document.body.appendChild(toast);
  setTimeout(() => {
    toast.classList.remove('show');
    setTimeout(() => toast.remove(), 400);
  }, 3000);
}


function togglePassword(id) {
  const input = document.getElementById(id);
  if (!input) return;
  const icon = input.parentElement.querySelector('.toggle-password');
  if (input.type === 'password') {
    input.type = 'text';
    icon?.classList.replace('fa-eye', 'fa-eye-slash');
  } else {
    input.type = 'password';
    icon?.classList.replace('fa-eye-slash', 'fa-eye');
  }
}


const allowedEmailDomains = ['gmail.com', 'yandex.ru', 'ya.ru', 'mail.ru', 'outlook.com', 'icloud.com'];

function isAllowedEmail(email) {
  const domain = email.split('@')[1]?.toLowerCase();
  return domain && allowedEmailDomains.includes(domain);
}


function parseBudget(str) {
  if (!str) return null;
  return Number(str.replace(/\D/g, '')) || null;
}


function normalizePhone(phone) {
  return phone.replace(/\D/g, '');
}

function isValidPhone(phone) {
  const digits = normalizePhone(phone);


  if (digits.length === 11 && (digits.startsWith('7') || digits.startsWith('8'))) {
    return true;
  }

  return false;
}



function clearFilters(mode) {
  const prefix = mode === 'my' ? 'my' : 'admin';

  document.getElementById(`search-${prefix}`).value = '';
  document.getElementById(`status-filter-${prefix}`).value = '';

  if (prefix === 'admin') {
    const date = document.getElementById('date-filter-admin');
    const sort = document.getElementById('date-sort-admin');
    if (date) date.value = '';
    if (sort) sort.value = 'desc';
    renderAdmin();
  } else {
    loadMyApplications();
  }
}



function exportToCSV(mode) {
  const user = DB.getCurrentUser();
  let apps = mode === 'my' ? DB.getMyApps(user?.id) : DB.getAllApps();
  if (apps.length === 0) return showToast('Нет данных для экспорта', 'error');

  let csv = 'ID,Тип,Адрес,Площадь,Бюджет,Статус,Дата,Описание\n';
  apps.forEach(a => {
    csv += `${a.id},"${a.type.replace(/"/g,'""')}","${a.address.replace(/"/g,'""')}",${a.area || ''},${a.budget || ''},${a.status},${a.created},"${(a.description || '').replace(/"/g,'""')}"\n`;
  });

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = mode === 'my' ? 'moj-zayavki.csv' : 'vse-zayavki.csv';
  link.click();
}


document.getElementById('appForm')?.addEventListener('submit', e => {
  e.preventDefault();

  const user = DB.getCurrentUser();

  const phoneInput = document.getElementById('appPhone');
  const phone = phoneInput.value.trim();

  if (!phone) {
    showToast('Введите номер телефона', 'error');
    phoneInput.focus();
    return;
  }

  if (!isValidPhone(phone)) {
    showToast('Введите корректный номер телефона', 'error');
    phoneInput.focus();
    return;
  }

  const contactDate = document.getElementById('appContactDate').value;
  const contactTime = document.getElementById('appContactTime').value;

  const contactMethods = [...document.querySelectorAll('.contactMethod:checked')]
    .map(el => el.value);

  if (!contactMethods.length) {
    showToast('Выберите способ связи', 'error');
    return;
  }

  if (!user) {
    showToast('Для создания заявки нужно войти', 'error');
    return showPage('page-login');
  }

  const data = {
    clientName: user ? user.name : 'Гость',
    clientId: user ? user.id : 0,
    type: document.getElementById('type').value,
    address: document.getElementById('address').value,
    area: document.getElementById('area')?.value || null,
    budget: parseBudget(document.getElementById('budget')?.value),
    description: document.getElementById('description').value,
    phone: normalizePhone(phone).replace(/^8/, '7'),
    contactDate,
    contactTime,
    contactMethods,
    files: [],
  };

    const filesInput = document.getElementById('appFiles');

  if (filesInput?.files.length) {
    const readers = [];

    for (const file of filesInput.files) {
      readers.push(
        new Promise(resolve => {
          const reader = new FileReader();
          reader.onload = e => resolve(e.target.result);
          reader.readAsDataURL(file);
        })
      );
    }

    Promise.all(readers).then(results => {
      data.files = results;

      if (editingAppId) {
        const apps = DB.getApps();
        const app = apps.find(a => a.id === editingAppId);
        if (!app) return;

        app.type = data.type;
        app.address = data.address;
        app.area = data.area;
        app.budget = data.budget;
        app.description = data.description;
        app.phone = data.phone;
        app.contactDate = data.contactDate;
        app.contactTime = data.contactTime;
        app.contactMethods = data.contactMethods;

        
        if (data.files?.length) {
          app.files = data.files;
        }

        DB._safeSet(DB.APPLICATIONS_KEY, apps);

        showToast('Заявка обновлена', 'success');
        editingAppId = null;
      } else {
        DB.createApp(data);
        showToast('Заявка создана', 'success');
      }

      e.target.reset();
      document.querySelector('#appForm button[type="submit"]').textContent =
        'Отправить заявку';
      showPage(user ? 'page-my-apps' : 'page-login');
    });

    return;
  }

    
  if (editingAppId) {
    const apps = DB.getApps();
    const app = apps.find(a => a.id === editingAppId);
    if (!app) return;

    if (app) {
      app.type = data.type;
      app.address = data.address;
      app.area = data.area;
      app.budget = data.budget;
      app.description = data.description;
      app.phone = data.phone;
      app.contactDate = data.contactDate;
      app.contactTime = data.contactTime;
      app.contactMethods = data.contactMethods;

      DB._safeSet(DB.APPLICATIONS_KEY, apps);
      showToast('Заявка обновлена', 'success');
    }

    editingAppId = null;
  } else {
    DB.createApp(data);
    showToast('Заявка создана', 'success');
  }

  e.target.reset();
  document.querySelector('#appForm button[type="submit"]').textContent =
    'Отправить заявку';
  showPage(user ? 'page-my-apps' : 'page-login');

 
});



document.getElementById('budget')?.addEventListener('input', e => {
  let val = e.target.value.replace(/\D/g, '');
  e.target.value = val ? Number(val).toLocaleString('ru-RU') : '';
});


document.getElementById('description')?.addEventListener('input', e => {
  const len = e.target.value.length;
  const counter = document.getElementById('desc-counter');
  counter.textContent = `${len}/1500`;
  counter.style.color = len > 1400 ? '#ef4444' : '#6b7280';
});


document.getElementById('loginForm')?.addEventListener('submit', e => {
  e.preventDefault();
  const email = document.getElementById('email').value.trim();
  const pass = document.getElementById('password').value;
  const user = DB.login(email, pass);

  if (user) {
    showToast(`Добро пожаловать, ${user.name}!`, 'success');
    showPage(user.role === 'admin' ? 'page-admin' : 'page-my-apps');
  } else {
    showToast('Неверный email или пароль', 'error');
  }
  e.target.reset();
});


const nameInput = document.getElementById('name');

nameInput?.addEventListener('input', e => {
  let value = e.target.value;


  value = value.replace(/[^А-Яа-яЁё\s]/g, '');


  value = value.replace(/\s+/g, ' ').trimStart();

 
  value = value
    .split(' ')
    .map(word => {
      if (!word) return '';
      return word[0].toUpperCase() + word.slice(1);
    })
    .join(' ');

  e.target.value = value;
});





document.getElementById('registerForm')?.addEventListener('submit', e => {
  e.preventDefault();
  const name = document.getElementById('name').value.trim();
  const nameRegex = /^[А-ЯЁ][а-яё]+(\s[А-ЯЁ][а-яё]+)*$/

  if (!nameRegex.test(name)) {
    showToast('Имя должно быть на русском языке и начинаться с заглавной буквы\nПример: Иван Иванов', 'error')
    return
  }
  const email = document.getElementById('reg-email').value.trim();
  const pass1 = document.getElementById('reg-password').value;
  const pass2 = document.getElementById('reg-password2').value;

  if (!name) return showToast('Введите имя', 'error');
  if (!email.includes('@') || !isAllowedEmail(email)) {
    return showToast(`Почта должна быть на ${allowedEmailDomains.join(', ')}`, 'error');
  }
  if (pass1.length < 6) return showToast('Пароль минимум 6 символов', 'error');
  if (pass1 !== pass2) return showToast('Пароли не совпадают', 'error');

  const user = DB.register(name, email, pass1);
  if (user) {
    showToast('Регистрация успешна!', 'success');
    showPage('page-login');
  } else {
    showToast('Email уже занят', 'error');
  }
  e.target.reset();
});


function loadMyApplications() {
  const user = DB.getCurrentUser();
  if (!user) return showPage('page-login');

  document.getElementById('greeting').innerHTML = `Привет, <strong>${user.name}</strong>! (ID: ${user.id})`;

  let apps = DB.getMyApps(user.id);

  const search = document.getElementById('search-my')?.value.toLowerCase() || '';
  if (search) {
    apps = apps.filter(a => 
      a.type.toLowerCase().includes(search) ||
      a.address.toLowerCase().includes(search)
    );
  }

  const statusFilter = document.getElementById('status-filter-my')?.value || '';
  if (statusFilter) apps = apps.filter(a => a.status === statusFilter);

  apps.sort((a, b) => new Date(b.created) - new Date(a.created));

  const tbody = document.getElementById('tbody-my');
  const noApps = document.getElementById('noApps');
  const count = document.getElementById('found-count-my');
  const statusTooltip = {
    new: 'Заявка только что создана',
    in_work: 'Заявка обрабатывается администратором',
    done: 'Работы по заявке завершены'
  };
  tbody.innerHTML = '';
  count.textContent = `Найдено: ${apps.length}`;

  if (apps.length === 0) {
    noApps.style.display = 'block';
    return;
  }
  noApps.style.display = 'none';

  apps.forEach((app, i) => {
    const statusMap = {
      new: { text: 'Новая', icon: 'fa-clock', color: '#ca8a04' },
      in_work: { text: 'В работе', icon: 'fa-tools', color: '#065f46' },
      done: { text: 'Завершена', icon: 'fa-check-circle', color: '#15803d' }
    };
    const st = statusMap[app.status] || { text: app.status, icon: 'fa-question', color: '#6b7280' };

    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${i+1}</td>
      <td>${app.type}</td>
      <td>${app.address}</td>
      <td>${app.area ? app.area + ' м²' : '—'}</td>
      <td>${app.budget ? app.budget.toLocaleString('ru-RU') + ' ₽' : '—'}</td>
      <td>
        <span class="status status-${app.status}"
              data-tooltip="${statusTooltip[app.status] || app.status}">
          <i class="fas ${st.icon}"></i>
          ${st.text}
        </span>
      </td>
      <td>
        ${new Date(app.created).toLocaleString('ru-RU', {
          day: '2-digit',
          month: '2-digit',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit'
        })}
      </td>
      <td>
        

        <button onclick="openClientChat(${app.id})">
          <i class="fas fa-comments"></i>
        </button>

        ${app.status === 'new' ? `
          <button onclick="openEditApp(${app.id})">
            <i class="fas fa-pen"></i>
          </button>
        ` : ''}
      </td>

    `;
    tbody.appendChild(tr);
  });
}

document.getElementById('search-my')?.addEventListener('input', loadMyApplications);
document.getElementById('status-filter-my')?.addEventListener('change', loadMyApplications);

function openClientChat(appId) {
  const app = DB.getMyApps(DB.getCurrentUser().id)
    .find(a => a.id === appId);
  if (!app) return;

  const body = document.getElementById('adminModalBody');

  body.innerHTML = `
    <h3>Чат с администратором</h3>

    <div style="max-height:200px;overflow:auto;margin:10px 0;">
      ${(app.messages || []).map(m => `
        <div>
          <b>${m.author}:</b> ${m.text}
          <small>(${new Date(m.date).toLocaleString('ru-RU')})</small>
        </div>
      `).join('')}
    </div>

    <input id="clientChatInput" placeholder="Сообщение...">
    <button class="btn-small"
      onclick="
        const input = document.getElementById('clientChatInput');
        if (!input.value.trim()) return;
        DB.addMessage(${app.id}, '${DB.getCurrentUser().name}', input.value.trim());
        openClientChat(${app.id});
      ">
      Отправить
    </button>
  `;

  document.getElementById('adminModal').classList.remove('hidden');
}

document.getElementById('date-sort-admin')
?.addEventListener('change', renderAdmin);


function renderAdmin() {
  const user = DB.getCurrentUser();
  if (!user || user.role !== 'admin') {
    showToast('Доступ запрещён', 'error');
    return showPage('page-login');
  }

  let apps = [...DB.getAllApps()];
  const sortOrder = document.getElementById('date-sort-admin')?.value || 'desc';

  apps.sort((a, b) => {
    const da = new Date(a.created);
    const db = new Date(b.created);
    return sortOrder === 'asc' ? da - db : db - da;
  });

  const search = document.getElementById('search-admin')?.value.toLowerCase() || '';
  if (search) {
    apps = apps.filter(a => 
      a.type.toLowerCase().includes(search) ||
      a.address.toLowerCase().includes(search)
    );
  }

  const statusFilter = document.getElementById('status-filter-admin')?.value || '';
  if (statusFilter) apps = apps.filter(a => a.status === statusFilter);

  const dateFilter = document.getElementById('date-filter-admin')?.value;
  if (dateFilter) {
    const selected = new Date(dateFilter).toISOString().slice(0, 10);
    apps = apps.filter(a =>
      a.created.slice(0, 10) === selected
    );
  }
  const statusTooltip = {
    new: 'Заявка только что создана',
    in_work: 'Заявка обрабатывается администратором',
    done: 'Работы по заявке завершены'
  };
  const tbody = document.getElementById('tbody-admin');
  const count = document.getElementById('found-count-admin');

  tbody.innerHTML = '';
  count.textContent = `Найдено: ${apps.length}`;

  apps.forEach(app => {
    const statusMap = {
      new: { text: 'Новая', icon: 'fa-clock', color: '#ca8a04' },
      in_work: { text: 'В работе', icon: 'fa-tools', color: '#065f46' },
      done: { text: 'Завершена', icon: 'fa-check-circle', color: '#15803d' }
    };
    const st = statusMap[app.status] || { text: app.status, icon: 'fa-question', color: '#6b7280' };

    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${app.id}</td>

      <td>${app.clientName || '—'}</td>

      <td>${app.type}</td>

      <td>
        <span class="status status-${app.status}"
              data-tooltip="${statusTooltip[app.status] || app.status}">
          <i class="fas ${st.icon}"></i>
          ${st.text}
        </span>
      </td>

      <td>
        ${new Date(app.created).toLocaleString('ru-RU', {
          day: '2-digit',
          month: '2-digit',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit'
        })}
      </td>

      <td>
        <button class="btn-small" onclick="openAdminDetails(${app.id})">
          Подробнее
        </button>
        <button
          onclick="if(confirm('Удалить?')){DB.deleteApp(${app.id}); renderAdmin();}"
          style="color:#dc2626;background:none;border:none;cursor:pointer;">
          <i class="fas fa-trash"></i>
        </button>
      </td>
    `;


    tbody.appendChild(tr);
  });
}

document.getElementById('search-admin')?.addEventListener('input', renderAdmin);
document.getElementById('status-filter-admin')?.addEventListener('change', renderAdmin);


window.addEventListener('load', () => {
  updateNav();
  initTheme();
  const user = DB.getCurrentUser();
  if (user) {
    showPage(user.role === 'admin' ? 'page-admin' : 'page-my-apps');
  }
});


document.querySelectorAll('.filter-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');

    const type = btn.dataset.type;
    document.querySelectorAll('.project-card').forEach(card => {
      if (type === 'all' || card.dataset.type === type) {
        card.classList.remove('hidden-project');
      } else {
        card.classList.add('hidden-project');
      }
    });
  });
});


function showProjectDetail(title, description) {
  document.getElementById('modal-title').textContent = title;
  document.getElementById('modal-desc').textContent = description;
  document.getElementById('project-modal').classList.remove('hidden');
}

function closeModal() {
  document.getElementById('project-modal').classList.add('hidden');
}

document.getElementById('project-modal')?.addEventListener('click', e => {
  if (e.target === document.getElementById('project-modal')) closeModal();
});

function openAdminDetails(appId) {
  const app = DB.getAllApps().find(a => a.id === appId);
  if (!app) return;
  const user = DB.getCurrentUser();
  if (!user || user.role !== 'admin') {
    showToast('Недостаточно прав', 'error');
    return;
  }

  const body = document.getElementById('adminModalBody');

  const phoneClean = normalizePhone(app.phone || '');


  body.innerHTML = `
    <p><strong>Клиент:</strong> ${app.clientName || '—'}</p>
    <p><strong>Способы связи:</strong>
          ${(app.contactMethods || []).join(', ') || '—'}
    </p>

    <div style="margin:10px 0;">
      <strong>Связь:</strong><br>

      ${app.phone ? `
        📞 <a href="tel:${phoneClean}">${app.phone}</a><br>
        💬 <a href="https://wa.me/${phoneClean}" target="_blank">WhatsApp</a><br>
        ✉️ <a href="https://t.me/${phoneClean}" target="_blank">Telegram</a>
      ` : '—'}
    </div>

    <p><strong>Удобное время:</strong><br>
      📅 ${app.contactDate || '—'}  
      ⏰ ${app.contactTime || '—'}
    </p>

    <p><strong>Способы связи:</strong>
      ${(app.contactMethods || []).join(', ') || '—'}
    </p>

    ${(app.files || []).length ? `
      <div>
        <strong>Фото:</strong><br>
        ${app.files.map(f => `
          <img src="${f}" style="max-width:100%;margin:4px 0;">
        `).join('')}
      </div>
    ` : ''}

    <hr>
        
    <p><strong>Тип:</strong> ${app.type}</p>
    <p><strong>Адрес:</strong> ${app.address}</p>
    <p><strong>Площадь:</strong> ${app.area ? app.area + ' м²' : '—'}</p>
    <p><strong>Бюджет:</strong>
      ${app.budget ? app.budget.toLocaleString('ru-RU') + ' ₽' : '—'}
    </p>

    <p><strong>Описание:</strong><br>
      ${app.description || '—'}
    </p>
    <hr>
    <label><strong>Заметка администратора:</strong></label>
    <textarea id="adminNoteInput"
      style="width:100%;min-height:80px;">${app.adminNote || ''}
    </textarea>
    <button class="btn-small"
      onclick="DB.updateAdminNote(${app.id}, document.getElementById('adminNoteInput').value)">
      Сохранить заметку
    </button>
    <hr>
    
    <label><strong>Статус заявки:</strong></label>
    <select id="adminStatusSelect" style="width:100%;margin:6px 0;">
      <option value="new" ${app.status === 'new' ? 'selected' : ''}>Новая</option>
      <option value="in_work" ${app.status === 'in_work' ? 'selected' : ''}>В работе</option>
      <option value="done" ${app.status === 'done' ? 'selected' : ''}>Завершена</option>
    </select>

    <button class="btn-small"
      onclick="
        const status = document.getElementById('adminStatusSelect').value;
        DB.updateAppStatus(${app.id}, status);
        showToast('Статус обновлён', 'success');
        renderAdmin();
        openAdminDetails(${app.id});
      ">
      Сохранить статус
    </button>
    
    <div>
      <strong>Чат:</strong>
      <div id="chatBox" style="max-height:150px;overflow:auto;margin:8px 0;">
        ${(app.messages || []).map(m => `
          <div>
            <b>${m.author}:</b> ${m.text}
            <small style="color:#6b7280;">
              (${new Date(m.date).toLocaleString('ru-RU')})
            </small>
          </div>
        `).join('')}
      </div>

      <input id="chatInput" placeholder="Сообщение..." style="width:100%;">
      <button class="btn-small"
        onclick="
          const input = document.getElementById('chatInput');
          if (!input.value.trim()) return;
          DB.addMessage(${app.id}, 'Админ', input.value.trim());
          openAdminDetails(${app.id});
        ">
        Отправить
      </button>

    </div>
  `;

  document.getElementById('adminModal').classList.remove('hidden');
}


function closeAdminModal() {
  document.getElementById('adminModal').classList.add('hidden');
}

document.getElementById('adminModal')?.addEventListener('click', e => {
  if (e.target.id === 'adminModal') {
    closeAdminModal();
  }
});

document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    closeAdminModal();
  }
});

document.getElementById('date-filter-admin')
  ?.addEventListener('change', renderAdmin);



document.getElementById('appPhone')?.addEventListener('input', e => {
  let digits = e.target.value.replace(/\D/g, '');

  if (digits.startsWith('8')) digits = '7' + digits.slice(1);
  if (!digits.startsWith('7')) digits = '7' + digits;

  let result = '+7';

  if (digits.length > 1) result += ' ' + digits.slice(1, 4);
  if (digits.length >= 5) result += ' ' + digits.slice(4, 7);
  if (digits.length >= 8) result += '-' + digits.slice(7, 9);
  if (digits.length >= 10) result += '-' + digits.slice(9, 11);

  e.target.value = result;
});

let editingAppId = null;

function openEditApp(id) {
  const app = DB.getMyApps(DB.getCurrentUser().id)
    .find(a => a.id === id);

  if (!app || app.status !== 'new') return;

  editingAppId = id;

  document.getElementById('type').value = app.type;
  document.getElementById('address').value = app.address;
  document.getElementById('area').value = app.area || '';
  document.getElementById('budget').value = app.budget
    ? app.budget.toLocaleString('ru-RU')
    : '';
  document.getElementById('description').value = app.description;
  document.getElementById('appPhone').value = app.phone || '';
  document.getElementById('appContactDate').value = app.contactDate || '';
  document.getElementById('appContactTime').value = app.contactTime || '';

  document.querySelectorAll('.contactMethod').forEach(chk => {
    chk.checked = app.contactMethods?.includes(chk.value);
  });

  document.querySelector('#appForm button[type="submit"]').textContent =
    'Сохранить изменения';

  showPage('page-apply');
}




