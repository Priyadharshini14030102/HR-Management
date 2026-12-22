/**
 * NexaHR Enterprise Suite - Master Frontend Single Page Application Client
 */

class NexaHRApp {
  constructor() {
    this.apiBase = '/api';
    this.token = localStorage.getItem('nexahr_token') || null;
    this.currentUser = null;
    this.currentView = 'dashboard';
    this.employees = [];
    this.departments = [];
    this.designations = [];
    this.holidays = [];
    this.attendance = [];
    this.leaves = [];
    this.payrollBatches = [];
    this.payslips = [];
    this.auditLogs = [];
    this.notifications = [];
    this.activeChartInstances = {};

    this.init();
  }

  async init() {
    this.initClock();
    this.initTheme();
    
    if (this.token) {
      const valid = await this.fetchCurrentUser();
      if (valid) {
        this.renderApp();
      } else {
        this.showLogin();
      }
    } else {
      this.showLogin();
    }
  }

  // -------------------------------------------------------------
  // THEME & UTILITIES
  // -------------------------------------------------------------
  initTheme() {
    const saved = localStorage.getItem('nexahr_theme') || 'dark';
    document.documentElement.setAttribute('data-theme', saved);
    this.updateThemeIcon(saved);
  }

  toggleTheme() {
    const current = document.documentElement.getAttribute('data-theme') || 'dark';
    const next = current === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem('nexahr_theme', next);
    this.updateThemeIcon(next);
  }

  updateThemeIcon(theme) {
    document.querySelectorAll('#theme-toggle-icon, .theme-toggle-icon').forEach(icon => {
      icon.className = theme === 'dark' ? 'fa-solid fa-moon' : 'fa-solid fa-sun';
    });
  }

  initClock() {
    const clockEl = document.getElementById('live-clock-time');
    const update = () => {
      const now = new Date();
      if (clockEl) {
        clockEl.textContent = now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true });
      }
      const punchClock = document.getElementById('ess-live-clock');
      if (punchClock) {
        punchClock.textContent = now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true });
      }
    };
    update();
    setInterval(update, 1000);
  }

  showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;

    let icon = 'fa-info-circle';
    if (type === 'success') icon = 'fa-circle-check';
    if (type === 'error') icon = 'fa-triangle-exclamation';
    if (type === 'warning') icon = 'fa-bell';

    toast.innerHTML = `
      <i class="fa-solid ${icon}" style="font-size: 1.1rem;"></i>
      <div style="font-size: 0.88rem; flex: 1;">${message}</div>
    `;

    container.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transition = 'opacity 0.3s ease';
      setTimeout(() => toast.remove(), 300);
    }, 4000);
  }

  toggleSidebar() {
    const sidebar = document.getElementById('app-sidebar');
    const backdrop = document.getElementById('sidebar-backdrop');
    if (sidebar) sidebar.classList.toggle('mobile-open');
    if (backdrop) backdrop.classList.toggle('active');
  }

  closeMobileSidebar() {
    const sidebar = document.getElementById('app-sidebar');
    const backdrop = document.getElementById('sidebar-backdrop');
    if (sidebar) sidebar.classList.remove('mobile-open');
    if (backdrop) backdrop.classList.remove('active');
  }

  // -------------------------------------------------------------
  // API CLIENT HELPER
  // -------------------------------------------------------------
  async apiRequest(endpoint, method = 'GET', body = null) {
    try {
      if (!window.MockAPI) {
        throw new Error('Client database engine is not loaded.');
      }

      const res = await window.MockAPI.request(endpoint, method, body, this.token);
      const data = res.data;

      if (res.status === 401) {
        this.token = null;
        localStorage.removeItem('nexahr_token');
        sessionStorage.removeItem('nexahr_token');
        this.showToast('Session expired. Please log in again.', 'warning');
        this.showLogin();
        return null;
      }

      if (res.status >= 400 || (data && data.success === false)) {
        throw new Error((data && data.message) || 'Request failed');
      }

      return data;
    } catch (err) {
      console.error(`API Error [${endpoint}]:`, err);
      this.showToast(err.message, 'error');
      return null;
    }
  }

  // -------------------------------------------------------------
  // AUTHENTICATION FLOW
  // -------------------------------------------------------------
  async fetchCurrentUser() {
    const res = await this.apiRequest('/auth/me');
    if (res && res.success) {
      this.currentUser = res.user;
      return true;
    }
    return false;
  }

  showLogin() {
    document.getElementById('login-view').style.display = 'flex';
    document.getElementById('main-app').style.display = 'none';
    this.selectRoleProfile(this.selectedRoleKey || 'admin');
  }

  async handleLogin(e) {
    e.preventDefault();
    const username = document.getElementById('login-username').value;
    const password = document.getElementById('login-password').value;
    const rememberMe = document.getElementById('login-remember').checked;

    const res = await this.apiRequest('/auth/login', 'POST', { username, password, rememberMe });
    if (res && res.success) {
      this.token = res.token;
      this.currentUser = res.user;
      if (rememberMe) {
        localStorage.setItem('nexahr_token', this.token);
      } else {
        sessionStorage.setItem('nexahr_token', this.token);
      }
      this.showToast(`Welcome back, ${this.currentUser.fullName}!`, 'success');
      this.renderApp();
    }
  }

  demoProfiles = {
    admin: {
      username: 'admin',
      password: 'admin123',
      name: 'Rajesh Sharma (MD)',
      role: 'Super Admin',
      desc: 'Managing Director • Full Organization Control',
      avatar: 'RS',
      color: 'linear-gradient(135deg, #f59e0b, #d97706)'
    },
    hrmanager: {
      username: 'hrmanager',
      password: 'hr123',
      name: 'Priya Sundaram',
      role: 'HR VP',
      desc: 'VP Human Resources • Staffing & Compliance',
      avatar: 'PS',
      color: 'linear-gradient(135deg, #6366f1, #4f46e5)'
    },
    payroll: {
      username: 'payroll',
      password: 'payroll123',
      name: "Marcus D'Souza (Tax)",
      role: 'Payroll Head',
      desc: 'Taxation & Payroll Head • Indian Statutory Rules',
      avatar: 'MD',
      color: 'linear-gradient(135deg, #10b981, #059669)'
    },
    manager: {
      username: 'manager',
      password: 'manager123',
      name: 'Ananya Iyer',
      role: 'Engineering Lead',
      desc: 'Engineering Manager • Team Approvals & Attendance',
      avatar: 'AI',
      color: 'linear-gradient(135deg, #0284c7, #0369a1)'
    },
    employee: {
      username: 'employee',
      password: 'emp123',
      name: 'Rohan Verma (NRI)',
      role: 'NRI Specialist (ESS)',
      desc: 'Cloud Lead • Dubai NRI Hub (NRE Tax-Exempt Salary)',
      avatar: 'RV',
      color: 'linear-gradient(135deg, #8b5cf6, #7c3aed)'
    }
  };

  selectedRoleKey = 'admin';

  selectRoleProfile(roleKey) {
    const p = this.demoProfiles[roleKey];
    if (!p) return;
    this.selectedRoleKey = roleKey;

    // Update Pills
    document.querySelectorAll('.role-selector-pill').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.role === roleKey);
    });

    // Update Profile Banner
    const avatarEl = document.getElementById('prof-banner-avatar');
    const nameEl = document.getElementById('prof-banner-name');
    const descEl = document.getElementById('prof-banner-desc');
    if (avatarEl) {
      avatarEl.textContent = p.avatar;
      avatarEl.style.background = p.color;
    }
    if (nameEl) nameEl.textContent = p.name;
    if (descEl) descEl.textContent = p.desc;

    // Autofill Form Inputs
    const userInp = document.getElementById('login-username');
    const passInp = document.getElementById('login-password');
    if (userInp) userInp.value = p.username;
    if (passInp) passInp.value = p.password;
  }

  loginSelectedProfile() {
    const key = this.selectedRoleKey || 'admin';
    const p = this.demoProfiles[key];
    if (p) {
      this.quickLogin(p.username, p.password);
    }
  }

  toggleCredentialsDirectory() {
    const drawer = document.getElementById('credentials-drawer');
    const chevron = document.getElementById('creds-chevron-icon');
    if (drawer) {
      const isOpen = drawer.style.display === 'block';
      drawer.style.display = isOpen ? 'none' : 'block';
      if (chevron) {
        chevron.style.transform = isOpen ? 'rotate(0deg)' : 'rotate(180deg)';
      }
    }
  }

  fillLoginCredentials(username, password) {
    const userInp = document.getElementById('login-username');
    const passInp = document.getElementById('login-password');
    if (userInp) userInp.value = username;
    if (passInp) passInp.value = password;
    userInp?.focus();
    this.showToast(`Autofilled credentials for: ${username}`, 'info');
  }

  async quickLogin(username, password) {
    const res = await this.apiRequest('/auth/login', 'POST', { username, password, rememberMe: true });
    if (res && res.success) {
      this.token = res.token;
      this.currentUser = res.user;
      localStorage.setItem('nexahr_token', this.token);
      this.showToast(`Authenticated as: ${this.currentUser.fullName} (${this.currentUser.role})`, 'success');
      this.renderApp();
    }
  }

  async handleLogout() {
    await this.apiRequest('/auth/logout', 'POST');
    this.token = null;
    this.currentUser = null;
    localStorage.removeItem('nexahr_token');
    sessionStorage.removeItem('nexahr_token');
    this.showToast('Logged out successfully.', 'info');
    this.showLogin();
  }

  togglePasswordVisibility(inputId) {
    const input = document.getElementById(inputId);
    const eye = document.getElementById(inputId + '-eye');
    if (input.type === 'password') {
      input.type = 'text';
      eye.className = 'fa-solid fa-eye-slash';
    } else {
      input.type = 'password';
      eye.className = 'fa-solid fa-eye';
    }
  }

  openForgotPasswordModal() {
    this.openModal('modal-forgot-password');
  }

  async handleForgotPassword(e) {
    e.preventDefault();
    const email = document.getElementById('forgot-email').value;
    const res = await this.apiRequest('/auth/forgot-password', 'POST', { email });
    if (res && res.success) {
      this.closeModal('modal-forgot-password');
      this.showToast(res.message, 'success');
    }
  }

  openChangePasswordModal() {
    this.openModal('modal-change-password');
  }

  async handleChangePassword(e) {
    e.preventDefault();
    const currentPassword = document.getElementById('chg-curr-pass').value;
    const newPassword = document.getElementById('chg-new-pass').value;
    const confirmPassword = document.getElementById('chg-confirm-pass').value;

    if (newPassword !== confirmPassword) {
      return this.showToast('New passwords do not match.', 'error');
    }

    const res = await this.apiRequest('/auth/change-password', 'POST', { currentPassword, newPassword });
    if (res && res.success) {
      this.closeModal('modal-change-password');
      this.showToast('Password updated successfully.', 'success');
      document.getElementById('form-change-password').reset();
    }
  }

  // -------------------------------------------------------------
  // APP RENDERING & NAVIGATION
  // -------------------------------------------------------------
  renderApp() {
    document.getElementById('login-view').style.display = 'none';
    document.getElementById('main-app').style.display = 'flex';

    // Update Header Avatar & Role Badge
    const nameEl = document.getElementById('nav-user-name');
    const roleEl = document.getElementById('nav-user-role');
    const avatarEl = document.getElementById('nav-user-avatar');

    if (nameEl) nameEl.textContent = this.currentUser.fullName || this.currentUser.username;
    if (roleEl) roleEl.textContent = this.currentUser.role.replace('_', ' ');
    if (avatarEl && this.currentUser.avatar) avatarEl.src = this.currentUser.avatar;

    // Render Navigation based on Role
    this.renderSidebar();

    // Default redirect to role-specific dashboard
    let defaultView = 'dashboard';
    if (this.currentUser.role === 'EMPLOYEE') defaultView = 'ess_dashboard';
    else if (this.currentUser.role === 'HR_MANAGER') defaultView = 'hr_dashboard';
    else if (this.currentUser.role === 'PAYROLL_ADMIN') defaultView = 'payroll_dashboard';
    else if (this.currentUser.role === 'MANAGER') defaultView = 'manager_dashboard';

    this.navigateTo(defaultView);
    this.fetchNotifications();
  }

  renderSidebar() {
    const nav = document.getElementById('sidebar-navigation');
    if (!nav) return;

    const role = this.currentUser.role;
    let html = '';

    // Common/Role Based Dashboards
    html += `<div class="nav-section-title">Dashboards</div>`;
    if (role === 'SUPER_ADMIN') {
      html += `<div class="nav-item ${this.currentView === 'dashboard' ? 'active' : ''}" onclick="app.navigateTo('dashboard')"><i class="fa-solid fa-chart-line"></i> <span>Executive Overview</span></div>`;
    }
    if (role === 'SUPER_ADMIN' || role === 'HR_MANAGER') {
      html += `<div class="nav-item ${this.currentView === 'hr_dashboard' ? 'active' : ''}" onclick="app.navigateTo('hr_dashboard')"><i class="fa-solid fa-user-group"></i> <span>HR Analytics</span></div>`;
    }
    if (role === 'SUPER_ADMIN' || role === 'PAYROLL_ADMIN') {
      html += `<div class="nav-item ${this.currentView === 'payroll_dashboard' ? 'active' : ''}" onclick="app.navigateTo('payroll_dashboard')"><i class="fa-solid fa-vault"></i> <span>Payroll Hub</span></div>`;
    }
    if (role === 'SUPER_ADMIN' || role === 'MANAGER') {
      html += `<div class="nav-item ${this.currentView === 'manager_dashboard' ? 'active' : ''}" onclick="app.navigateTo('manager_dashboard')"><i class="fa-solid fa-people-roof"></i> <span>Team Dashboard</span></div>`;
    }
    if (role === 'EMPLOYEE') {
      html += `<div class="nav-item ${this.currentView === 'ess_dashboard' ? 'active' : ''}" onclick="app.navigateTo('ess_dashboard')"><i class="fa-solid fa-house-user"></i> <span>My Workspace</span></div>`;
    }

    // HR MODULES
    if (role === 'SUPER_ADMIN' || role === 'HR_MANAGER' || role === 'MANAGER') {
      html += `<div class="nav-section-title">People & HR</div>`;
      html += `<div class="nav-item ${this.currentView === 'employees' ? 'active' : ''}" onclick="app.navigateTo('employees')"><i class="fa-solid fa-address-book"></i> <span>Employee Directory</span></div>`;
      html += `<div class="nav-item ${this.currentView === 'attendance' ? 'active' : ''}" onclick="app.navigateTo('attendance')"><i class="fa-solid fa-clock"></i> <span>Attendance Center</span></div>`;
      html += `<div class="nav-item ${this.currentView === 'leaves' ? 'active' : ''}" onclick="app.navigateTo('leaves')"><i class="fa-solid fa-calendar-check"></i> <span>Leave Management</span></div>`;
      html += `<div class="nav-item ${this.currentView === 'departments' ? 'active' : ''}" onclick="app.navigateTo('departments')"><i class="fa-solid fa-sitemap"></i> <span>Org Structure</span></div>`;
    }

    // PAYROLL MODULES
    if (role === 'SUPER_ADMIN' || role === 'PAYROLL_ADMIN') {
      html += `<div class="nav-section-title">Payroll Engine</div>`;
      html += `<div class="nav-item ${this.currentView === 'payroll_process' ? 'active' : ''}" onclick="app.navigateTo('payroll_process')"><i class="fa-solid fa-calculator"></i> <span>Process Payroll</span></div>`;
      html += `<div class="nav-item ${this.currentView === 'payslips' ? 'active' : ''}" onclick="app.navigateTo('payslips')"><i class="fa-solid fa-receipt"></i> <span>Payslip Vault</span></div>`;
      html += `<div class="nav-item ${this.currentView === 'salary_structure' ? 'active' : ''}" onclick="app.navigateTo('salary_structure')"><i class="fa-solid fa-file-invoice-dollar"></i> <span>Salary Structures</span></div>`;
    }

    // EMPLOYEE SELF-SERVICE
    if (role === 'EMPLOYEE') {
      html += `<div class="nav-section-title">Self-Service</div>`;
      html += `<div class="nav-item ${this.currentView === 'ess_profile' ? 'active' : ''}" onclick="app.navigateTo('ess_profile')"><i class="fa-solid fa-id-badge"></i> <span>My Profile</span></div>`;
      html += `<div class="nav-item ${this.currentView === 'ess_attendance' ? 'active' : ''}" onclick="app.navigateTo('ess_attendance')"><i class="fa-solid fa-user-clock"></i> <span>My Attendance</span></div>`;
      html += `<div class="nav-item ${this.currentView === 'ess_leaves' ? 'active' : ''}" onclick="app.navigateTo('ess_leaves')"><i class="fa-solid fa-plane-departure"></i> <span>My Leaves & Apply</span></div>`;
      html += `<div class="nav-item ${this.currentView === 'ess_payslips' ? 'active' : ''}" onclick="app.navigateTo('ess_payslips')"><i class="fa-solid fa-file-invoice"></i> <span>My Payslips</span></div>`;
    }

    // ADMINISTRATION & SECURITY
    if (role === 'SUPER_ADMIN') {
      html += `<div class="nav-section-title">Administration</div>`;
      html += `<div class="nav-item ${this.currentView === 'users' ? 'active' : ''}" onclick="app.navigateTo('users')"><i class="fa-solid fa-users-gear"></i> <span>User Management</span></div>`;
      html += `<div class="nav-item ${this.currentView === 'permissions' ? 'active' : ''}" onclick="app.navigateTo('permissions')"><i class="fa-solid fa-shield-halved"></i> <span>Roles & Permissions</span></div>`;
      html += `<div class="nav-item ${this.currentView === 'audit_logs' ? 'active' : ''}" onclick="app.navigateTo('audit_logs')"><i class="fa-solid fa-list-check"></i> <span>Audit Trail</span></div>`;
      html += `<div class="nav-item ${this.currentView === 'reports' ? 'active' : ''}" onclick="app.navigateTo('reports')"><i class="fa-solid fa-chart-pie"></i> <span>Reports Hub</span></div>`;
      html += `<div class="nav-item ${this.currentView === 'settings' ? 'active' : ''}" onclick="app.navigateTo('settings')"><i class="fa-solid fa-sliders"></i> <span>System Settings</span></div>`;
    }

    nav.innerHTML = html;
  }

  async navigateTo(viewId) {
    this.currentView = viewId;
    this.closeMobileSidebar();
    this.renderSidebar();

    const container = document.getElementById('page-content-area');
    if (!container) return;

    container.innerHTML = `<div style="text-align: center; padding: 60px;"><i class="fa-solid fa-circle-notch fa-spin" style="font-size: 2rem; color: var(--primary);"></i><p style="margin-top: 12px; color: var(--text-secondary);">Loading module data...</p></div>`;

    // Role Route Guard
    const role = this.currentUser.role;
    const adminOnly = ['users', 'permissions', 'audit_logs', 'settings'];
    const hrAllowed = ['dashboard', 'hr_dashboard', 'employees', 'attendance', 'leaves', 'departments', 'reports'];
    const payrollAllowed = ['payroll_dashboard', 'payroll_process', 'payslips', 'salary_structure', 'reports'];
    const essAllowed = ['ess_dashboard', 'ess_profile', 'ess_attendance', 'ess_leaves', 'ess_payslips'];

    if (role === 'EMPLOYEE' && !essAllowed.includes(viewId)) {
      container.innerHTML = this.renderAccessDenied();
      return;
    }
    if (role === 'HR_MANAGER' && adminOnly.includes(viewId)) {
      container.innerHTML = this.renderAccessDenied();
      return;
    }

    // Fetch View Content
    switch (viewId) {
      case 'dashboard':
        await this.renderExecutiveDashboard(container);
        break;
      case 'hr_dashboard':
        await this.renderHRDashboard(container);
        break;
      case 'payroll_dashboard':
        await this.renderPayrollDashboard(container);
        break;
      case 'manager_dashboard':
        await this.renderManagerDashboard(container);
        break;
      case 'ess_dashboard':
        await this.renderESSDashboard(container);
        break;
      case 'employees':
        await this.renderEmployeesView(container);
        break;
      case 'attendance':
        await this.renderAttendanceView(container);
        break;
      case 'leaves':
        await this.renderLeavesView(container);
        break;
      case 'departments':
        await this.renderDepartmentsView(container);
        break;
      case 'payroll_process':
        await this.renderPayrollProcessView(container);
        break;
      case 'payslips':
        await this.renderPayslipsView(container);
        break;
      case 'salary_structure':
        await this.renderSalaryStructureView(container);
        break;
      case 'users':
        await this.renderUsersView(container);
        break;
      case 'permissions':
        await this.renderPermissionsView(container);
        break;
      case 'audit_logs':
        await this.renderAuditLogsView(container);
        break;
      case 'reports':
        await this.renderReportsView(container);
        break;
      case 'settings':
        await this.renderSettingsView(container);
        break;
      case 'ess_profile':
        await this.renderESSProfile(container);
        break;
      case 'ess_attendance':
        await this.renderESSAttendance(container);
        break;
      case 'ess_leaves':
        await this.renderESSLeaves(container);
        break;
      case 'ess_payslips':
        await this.renderESSPayslips(container);
        break;
      default:
        container.innerHTML = `<div class="card"><div class="card-body"><h3>View "${viewId}" is ready.</h3></div></div>`;
    }
  }

  renderAccessDenied() {
    return `
      <div class="card" style="text-align: center; padding: 60px 20px;">
        <i class="fa-solid fa-ban" style="font-size: 3.5rem; color: var(--danger); margin-bottom: 16px;"></i>
        <h2>Access Denied</h2>
        <p style="color: var(--text-secondary); max-width: 480px; margin: 8px auto 24px;">
          You do not have the necessary security authorization to access this administrative module.
        </p>
        <button class="btn btn-primary" onclick="app.navigateTo('ess_dashboard')">Return to Authorized Workspace</button>
      </div>
    `;
  }

  // -------------------------------------------------------------
  // 1. EXECUTIVE SUPER ADMIN DASHBOARD
  // -------------------------------------------------------------
  async renderExecutiveDashboard(container) {
    const empRes = await this.apiRequest('/employees');
    const attRes = await this.apiRequest('/attendance');
    const payRes = await this.apiRequest('/payroll/dashboard-stats');
    const leaveRes = await this.apiRequest('/leaves');

    const totalEmps = empRes?.employees?.length || 0;
    const today = new Date().toISOString().slice(0, 10);
    const todayAtt = attRes?.attendance?.filter(a => a.date === today) || [];
    const presentToday = todayAtt.filter(a => a.status === 'Present' || a.status === 'Late' || a.status === 'Work From Home').length;
    const pendingLeaves = leaveRes?.leaves?.filter(l => l.status === 'Pending').length || 0;
    const latestNet = payRes?.stats?.latestNet || 0;

    container.innerHTML = `
      <div class="page-header">
        <div class="page-title">
          <h1>Executive Operations Dashboard</h1>
          <p>Real-time enterprise overview across headcount, workforce attendance, and payroll spend.</p>
        </div>
        <div class="page-actions">
          <button class="btn btn-primary" onclick="app.openEmployeeModal()"><i class="fa-solid fa-user-plus"></i> New Hire</button>
          <button class="btn btn-secondary" onclick="app.openPayrollRunModal()"><i class="fa-solid fa-calculator"></i> Run Payroll</button>
        </div>
      </div>

      <div class="stat-grid">
        <div class="stat-card stat-info">
          <div class="stat-info">
            <h3>Total Headcount</h3>
            <div class="stat-value">${totalEmps}</div>
            <div class="stat-trend trend-up"><i class="fa-solid fa-arrow-up"></i> 100% Active Directory</div>
          </div>
          <div class="stat-icon icon-sky"><i class="fa-solid fa-users"></i></div>
        </div>

        <div class="stat-card stat-success">
          <div class="stat-info">
            <h3>Present Today</h3>
            <div class="stat-value">${presentToday} / ${totalEmps}</div>
            <div class="stat-trend trend-up"><i class="fa-solid fa-check"></i> ${Math.round((presentToday / (totalEmps || 1)) * 100)}% Attendance Rate</div>
          </div>
          <div class="stat-icon icon-emerald"><i class="fa-solid fa-calendar-check"></i></div>
        </div>

        <div class="stat-card stat-purple">
          <div class="stat-info">
            <h3>Monthly Payroll Spend</h3>
            <div class="stat-value">₹${latestNet.toLocaleString('en-IN')}</div>
            <div class="stat-trend trend-neutral"><i class="fa-solid fa-circle-check"></i> September Disbursed</div>
          </div>
          <div class="stat-icon icon-violet"><i class="fa-solid fa-vault"></i></div>
        </div>

        <div class="stat-card stat-warning">
          <div class="stat-info">
            <h3>Pending Approvals</h3>
            <div class="stat-value">${pendingLeaves}</div>
            <div class="stat-trend ${pendingLeaves > 0 ? 'trend-down' : 'trend-neutral'}"><i class="fa-solid fa-hourglass-half"></i> Leave requests pending</div>
          </div>
          <div class="stat-icon icon-amber"><i class="fa-solid fa-clock-rotate-left"></i></div>
        </div>
      </div>

      <div class="dashboard-grid-2">
        <div class="card">
          <div class="card-header">
            <h3><i class="fa-solid fa-chart-area"></i> Monthly Payroll & Statutory Trend</h3>
          </div>
          <div class="card-body">
            <canvas id="chart-exec-payroll" height="140"></canvas>
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <h3><i class="fa-solid fa-chart-pie"></i> Workforce Attendance Ratio</h3>
          </div>
          <div class="card-body">
            <canvas id="chart-exec-attendance" height="140"></canvas>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <h3><i class="fa-solid fa-bolt"></i> Recent High-Priority System Events</h3>
          <button class="btn btn-sm btn-outline" onclick="app.navigateTo('audit_logs')">View Complete Audit Trail</button>
        </div>
        <div class="card-body" style="padding: 0;">
          <div class="table-responsive">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Timestamp</th>
                  <th>Module</th>
                  <th>Action</th>
                  <th>Operator</th>
                  <th>Details</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody id="exec-audit-table">
                <!-- Injected below -->
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;

    // Render Charts
    this.renderExecutiveCharts(payRes?.stats?.batches || []);
    this.renderExecutiveAuditRows();
  }

  renderExecutiveCharts(batches) {
    // 1. Payroll Line Chart
    const ctx1 = document.getElementById('chart-exec-payroll');
    if (ctx1) {
      if (this.activeChartInstances['exec-payroll']) this.activeChartInstances['exec-payroll'].destroy();
      const labels = batches.map(b => b.monthName).reverse();
      const netValues = batches.map(b => b.totalNetSalary).reverse();
      const grossValues = batches.map(b => b.totalGross).reverse();

      this.activeChartInstances['exec-payroll'] = new Chart(ctx1, {
        type: 'line',
        data: {
          labels: labels.length ? labels : ['August 2026', 'September 2026', 'October 2026'],
          datasets: [
            {
              label: 'Gross Salary (₹)',
              data: grossValues.length ? grossValues : [1291900, 1291900, 1315000],
              borderColor: '#6366f1',
              backgroundColor: 'rgba(99, 102, 241, 0.15)',
              fill: true,
              tension: 0.4
            },
            {
              label: 'Net Disbursed (₹)',
              data: netValues.length ? netValues : [1148800, 1148800, 1170000],
              borderColor: '#10b981',
              backgroundColor: 'transparent',
              borderDash: [5, 5],
              tension: 0.4
            }
          ]
        },
        options: {
          responsive: true,
          plugins: { legend: { labels: { color: '#94a3b8' } } },
          scales: {
            x: { ticks: { color: '#94a3b8' }, grid: { color: 'rgba(255,255,255,0.05)' } },
            y: { ticks: { color: '#94a3b8' }, grid: { color: 'rgba(255,255,255,0.05)' } }
          }
        }
      });
    }

    // 2. Attendance Doughnut
    const ctx2 = document.getElementById('chart-exec-attendance');
    if (ctx2) {
      if (this.activeChartInstances['exec-attendance']) this.activeChartInstances['exec-attendance'].destroy();
      this.activeChartInstances['exec-attendance'] = new Chart(ctx2, {
        type: 'doughnut',
        data: {
          labels: ['Present (Office)', 'Work From Home / Remote', 'Late', 'On Leave'],
          datasets: [{
            data: [65, 20, 10, 5],
            backgroundColor: ['#10b981', '#0ea5e9', '#f59e0b', '#ec4899'],
            borderWidth: 0
          }]
        },
        options: {
          responsive: true,
          plugins: { legend: { position: 'bottom', labels: { color: '#94a3b8' } } }
        }
      });
    }
  }

  async renderExecutiveAuditRows() {
    const logsRes = await this.apiRequest('/audit-logs');
    const tbody = document.getElementById('exec-audit-table');
    if (!tbody || !logsRes?.logs) return;

    const top5 = logsRes.logs.slice(0, 5);
    tbody.innerHTML = top5.map(log => `
      <tr>
        <td><span style="font-family: var(--font-mono); font-size: 0.78rem;">${new Date(log.timestamp).toLocaleTimeString()}</span></td>
        <td><span class="badge badge-secondary">${log.module}</span></td>
        <td><strong>${log.action}</strong></td>
        <td>${log.username}</td>
        <td>${log.details}</td>
        <td><span class="badge badge-success">${log.status}</span></td>
      </tr>
    `).join('');
  }

  // -------------------------------------------------------------
  // 2. HR MANAGER DASHBOARD
  // -------------------------------------------------------------
  async renderHRDashboard(container) {
    const empRes = await this.apiRequest('/employees');
    const attRes = await this.apiRequest('/attendance');
    const leaveRes = await this.apiRequest('/leaves');
    const deptRes = await this.apiRequest('/departments');

    const emps = empRes?.employees || [];
    const today = new Date().toISOString().slice(0, 10);
    const todayAtt = attRes?.attendance?.filter(a => a.date === today) || [];
    const leaves = leaveRes?.leaves || [];

    const present = todayAtt.filter(a => a.status === 'Present').length;
    const late = todayAtt.filter(a => a.status === 'Late').length;
    const wfh = todayAtt.filter(a => a.status === 'Work From Home').length;
    const onLeave = leaves.filter(l => l.status === 'Approved' && l.startDate <= today && l.endDate >= today).length;

    container.innerHTML = `
      <div class="page-header">
        <div class="page-title">
          <h1>Human Resources & NRI Operations Hub</h1>
          <p>Workforce headcount, Indian & NRI compliance, and leave request operations.</p>
        </div>
        <div class="page-actions">
          <button class="btn btn-primary" onclick="app.openEmployeeModal()"><i class="fa-solid fa-user-plus"></i> Add Employee</button>
          <button class="btn btn-secondary" onclick="app.openManualAttendanceModal()"><i class="fa-solid fa-clock-rotate-left"></i> Record Attendance</button>
        </div>
      </div>

      <div class="stat-grid">
        <div class="stat-card stat-info">
          <div class="stat-info">
            <h3>Active Employees</h3>
            <div class="stat-value">${emps.length}</div>
            <div class="stat-trend trend-up"><i class="fa-solid fa-building"></i> Across ${deptRes?.departments?.length || 5} Departments</div>
          </div>
          <div class="stat-icon icon-sky"><i class="fa-solid fa-users"></i></div>
        </div>

        <div class="stat-card stat-success">
          <div class="stat-info">
            <h3>Present Today</h3>
            <div class="stat-value">${present}</div>
            <div class="stat-trend trend-up"><i class="fa-solid fa-building-user"></i> On-site in Bengaluru HQ</div>
          </div>
          <div class="stat-icon icon-emerald"><i class="fa-solid fa-user-check"></i></div>
        </div>

        <div class="stat-card stat-purple">
          <div class="stat-info">
            <h3>Remote / Global NRI</h3>
            <div class="stat-value">${wfh}</div>
            <div class="stat-trend trend-neutral"><i class="fa-solid fa-laptop-house"></i> Verified Remote & Overseas</div>
          </div>
          <div class="stat-icon icon-violet"><i class="fa-solid fa-house-laptop"></i></div>
        </div>

        <div class="stat-card stat-warning">
          <div class="stat-info">
            <h3>Late Arrivals</h3>
            <div class="stat-value">${late}</div>
            <div class="stat-trend trend-down"><i class="fa-solid fa-clock"></i> Logged past grace period</div>
          </div>
          <div class="stat-icon icon-amber"><i class="fa-solid fa-user-clock"></i></div>
        </div>
      </div>

      <div class="dashboard-grid-2">
        <div class="card">
          <div class="card-header">
            <h3><i class="fa-solid fa-sitemap"></i> Department Headcount Distribution</h3>
          </div>
          <div class="card-body">
            <canvas id="chart-hr-dept" height="140"></canvas>
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <h3><i class="fa-solid fa-envelope-open-text"></i> Pending Leave Approvals</h3>
          </div>
          <div class="card-body" style="padding: 0;">
            <div class="table-responsive">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Employee</th>
                    <th>Type</th>
                    <th>Duration</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  ${leaves.filter(l => l.status === 'Pending').map(l => `
                    <tr>
                      <td><strong>${l.employeeName}</strong><div style="font-size: 0.72rem; color: var(--text-muted);">${l.department}</div></td>
                      <td><span class="badge badge-info">${l.leaveType}</span></td>
                      <td>${l.totalDays} day(s)<div style="font-size: 0.72rem; color: var(--text-muted);">${l.startDate}</div></td>
                      <td>
                        <button class="btn btn-sm btn-primary" onclick="app.openReviewLeaveModal('${l.id}')"><i class="fa-solid fa-check"></i> Review</button>
                      </td>
                    </tr>
                  `).join('') || '<tr><td colspan="4" style="text-align: center; color: var(--text-muted);">No pending leave applications.</td></tr>'}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    `;

    // Render Department Bar Chart
    const ctx = document.getElementById('chart-hr-dept');
    if (ctx) {
      if (this.activeChartInstances['hr-dept']) this.activeChartInstances['hr-dept'].destroy();
      this.activeChartInstances['hr-dept'] = new Chart(ctx, {
        type: 'bar',
        data: {
          labels: ['Engineering & Cloud', 'Human Resources & Talent', 'Finance & Direct Tax', 'Product & NRI Solutions', 'Executive Management'],
          datasets: [{
            label: 'Headcount',
            data: [2, 1, 1, 1, 1],
            backgroundColor: '#6366f1',
            borderRadius: 6
          }]
        },
        options: {
          responsive: true,
          plugins: { legend: { display: false } },
          scales: {
            x: { ticks: { color: '#94a3b8' }, grid: { display: false } },
            y: { ticks: { color: '#94a3b8', stepSize: 1 }, grid: { color: 'rgba(255,255,255,0.05)' } }
          }
        }
      });
    }
  }

  // -------------------------------------------------------------
  // 3. PAYROLL DASHBOARD
  // -------------------------------------------------------------
  async renderPayrollDashboard(container) {
    const statsRes = await this.apiRequest('/payroll/dashboard-stats');
    const stats = statsRes?.stats || {};
    const batches = stats.batches || [];

    container.innerHTML = `
      <div class="page-header">
        <div class="page-title">
          <h1>Indian Payroll & Statutory Administration Hub</h1>
          <p>Monthly salary calculations, EPF, ESIC, Professional Tax, TDS Section 115BAC, and NRE/Domestic payouts.</p>
        </div>
        <div class="page-actions">
          <button class="btn btn-primary" onclick="app.openPayrollRunModal()"><i class="fa-solid fa-calculator"></i> Run Payroll Batch</button>
          <button class="btn btn-secondary" onclick="app.navigateTo('payslips')"><i class="fa-solid fa-receipt"></i> View All Payslips</button>
        </div>
      </div>

      <div class="stat-grid">
        <div class="stat-card stat-success">
          <div class="stat-info">
            <h3>Latest Gross Payroll</h3>
            <div class="stat-value">₹${(stats.latestGross || 1291900).toLocaleString('en-IN')}</div>
            <div class="stat-trend trend-neutral">September 2026 Batch</div>
          </div>
          <div class="stat-icon icon-emerald"><i class="fa-solid fa-money-bill-trend-up"></i></div>
        </div>

        <div class="stat-card stat-danger">
          <div class="stat-info">
            <h3>Total Tax & Statutory Deductions</h3>
            <div class="stat-value">₹${(stats.latestDeductions || 143100).toLocaleString('en-IN')}</div>
            <div class="stat-trend trend-down"><i class="fa-solid fa-percent"></i> EPF, ESIC, PT & TDS</div>
          </div>
          <div class="stat-icon icon-rose"><i class="fa-solid fa-hand-holding-dollar"></i></div>
        </div>

        <div class="stat-card stat-purple">
          <div class="stat-info">
            <h3>Net Disbursed Take-Home</h3>
            <div class="stat-value">₹${(stats.latestNet || 1148800).toLocaleString('en-IN')}</div>
            <div class="stat-trend trend-up"><i class="fa-solid fa-circle-check"></i> Disbursed to NRE/Domestic Accounts</div>
          </div>
          <div class="stat-icon icon-violet"><i class="fa-solid fa-vault"></i></div>
        </div>

        <div class="stat-card stat-info">
          <div class="stat-info">
            <h3>Disbursed Staff</h3>
            <div class="stat-value">${stats.totalEmployeesPaid || 6}</div>
            <div class="stat-trend trend-up">100% Statutory Compliant</div>
          </div>
          <div class="stat-icon icon-sky"><i class="fa-solid fa-users"></i></div>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <h3><i class="fa-solid fa-list-check"></i> Monthly Payroll Workflow & Processing Batches</h3>
        </div>
        <div class="card-body" style="padding: 0;">
          <div class="table-responsive">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Batch ID</th>
                  <th>Month</th>
                  <th>Employees</th>
                  <th>Total Gross</th>
                  <th>Deductions</th>
                  <th>Net Disbursal</th>
                  <th>Status</th>
                  <th>Workflow Actions</th>
                </tr>
              </thead>
              <tbody>
                ${batches.map(b => `
                  <tr>
                    <td><strong>${b.id}</strong></td>
                    <td>${b.monthName}</td>
                    <td>${b.totalEmployees} Staff</td>
                    <td><strong>₹${b.totalGross.toLocaleString('en-IN')}</strong></td>
                    <td><span style="color: var(--danger);">-₹${b.totalDeductions.toLocaleString('en-IN')}</span></td>
                    <td><strong style="color: var(--success);">₹${b.totalNetSalary.toLocaleString('en-IN')}</strong></td>
                    <td>
                      <span class="badge ${b.status === 'Paid' ? 'badge-success' : b.status === 'Draft' ? 'badge-warning' : 'badge-info'}">
                        ${b.status}
                      </span>
                    </td>
                    <td>
                      ${this.renderBatchWorkflowButtons(b)}
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }

  renderBatchWorkflowButtons(batch) {
    if (batch.status === 'Draft') {
      return `<button class="btn btn-sm btn-primary" onclick="app.transitionPayrollBatch('${batch.id}', 'Review')"><i class="fa-solid fa-magnifying-glass"></i> Submit for Review</button>`;
    }
    if (batch.status === 'Review') {
      return `<button class="btn btn-sm btn-success" onclick="app.transitionPayrollBatch('${batch.id}', 'Approved')"><i class="fa-solid fa-check-double"></i> Executive Approve</button>`;
    }
    if (batch.status === 'Approved') {
      return `<button class="btn btn-sm btn-purple" onclick="app.transitionPayrollBatch('${batch.id}', 'Processed')"><i class="fa-solid fa-bolt"></i> Release Payslips</button>`;
    }
    if (batch.status === 'Processed') {
      return `<button class="btn btn-sm btn-success" onclick="app.transitionPayrollBatch('${batch.id}', 'Paid')"><i class="fa-solid fa-check"></i> Mark Salary as Paid</button>`;
    }
    return `<button class="btn btn-sm btn-outline" onclick="app.navigateTo('payslips')"><i class="fa-solid fa-eye"></i> View Payslips</button>`;
  }

  async transitionPayrollBatch(batchId, targetStatus) {
    const res = await this.apiRequest(`/payroll/batches/${batchId}/status`, 'PUT', { targetStatus });
    if (res && res.success) {
      this.showToast(res.message, 'success');
      this.navigateTo(this.currentView);
    }
  }

  // -------------------------------------------------------------
  // 4. MANAGER DASHBOARD
  // -------------------------------------------------------------
  async renderManagerDashboard(container) {
    const empRes = await this.apiRequest('/employees');
    const leaveRes = await this.apiRequest('/leaves');
    const attRes = await this.apiRequest('/attendance');

    const emps = empRes?.employees || [];
    const leaves = leaveRes?.leaves || [];
    const pending = leaves.filter(l => l.status === 'Pending');

    container.innerHTML = `
      <div class="page-header">
        <div class="page-title">
          <h1>Engineering & Team Lead Dashboard</h1>
          <p>Manage your direct team's attendance records, work-from-home requests, and leave approvals.</p>
        </div>
        <div class="page-actions">
          <button class="btn btn-primary" onclick="app.openApplyLeaveModal()"><i class="fa-solid fa-calendar-plus"></i> Apply Leave</button>
        </div>
      </div>

      <div class="stat-grid">
        <div class="stat-card stat-info">
          <div class="stat-info">
            <h3>Team Size</h3>
            <div class="stat-value">${emps.length}</div>
            <div class="stat-trend trend-up">Engineering & NRI Tech Core</div>
          </div>
          <div class="stat-icon icon-sky"><i class="fa-solid fa-users"></i></div>
        </div>

        <div class="stat-card stat-warning">
          <div class="stat-info">
            <h3>Pending Approvals</h3>
            <div class="stat-value">${pending.length}</div>
            <div class="stat-trend trend-neutral">Awaiting Manager Review</div>
          </div>
          <div class="stat-icon icon-amber"><i class="fa-solid fa-clock"></i></div>
        </div>

        <div class="stat-card stat-success">
          <div class="stat-info">
            <h3>Team Attendance Today</h3>
            <div class="stat-value">100%</div>
            <div class="stat-trend trend-up">All members clocked in</div>
          </div>
          <div class="stat-icon icon-emerald"><i class="fa-solid fa-check-circle"></i></div>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <h3><i class="fa-solid fa-envelope-open-text"></i> Team Leave Requests & Approvals</h3>
        </div>
        <div class="card-body" style="padding: 0;">
          <div class="table-responsive">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Request ID</th>
                  <th>Employee</th>
                  <th>Leave Type</th>
                  <th>Dates</th>
                  <th>Total Days</th>
                  <th>Reason</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                ${leaves.map(l => `
                  <tr>
                    <td><strong>${l.id}</strong></td>
                    <td><strong>${l.employeeName}</strong></td>
                    <td><span class="badge badge-info">${l.leaveType}</span></td>
                    <td>${l.startDate} &rarr; ${l.endDate}</td>
                    <td><strong>${l.totalDays} day(s)</strong></td>
                    <td>${l.reason}</td>
                    <td>
                      <span class="badge ${l.status === 'Approved' ? 'badge-success' : l.status === 'Pending' ? 'badge-warning' : 'badge-danger'}">
                        ${l.status}
                      </span>
                    </td>
                    <td>
                      ${l.status === 'Pending' ? `
                        <button class="btn btn-sm btn-primary" onclick="app.openReviewLeaveModal('${l.id}')">
                          <i class="fa-solid fa-gavel"></i> Decide
                        </button>
                      ` : `<span style="font-size: 0.78rem; color: var(--text-muted);">${l.managerComment || 'Reviewed'}</span>`}
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }

  // -------------------------------------------------------------
  // 5. EMPLOYEE SELF-SERVICE (ESS) DASHBOARD
  // -------------------------------------------------------------
  async renderESSDashboard(container) {
    const empId = this.currentUser.employeeId;
    const attRes = await this.apiRequest('/attendance/summary');
    const balanceRes = await this.apiRequest(`/leaves/balance/${empId}`);
    const payslipsRes = await this.apiRequest('/payslips');
    const leavesRes = await this.apiRequest('/leaves');

    const summary = attRes?.summary || { present: 22, late: 1, wfh: 4, leave: 1 };
    const balances = balanceRes?.balances || { casual: { total: 12, used: 2 }, sick: { total: 10, used: 1 }, earned: { total: 15, used: 0 }, wfh: { total: 24, used: 4 } };
    const myPayslips = payslipsRes?.payslips || [];
    const myLeaves = leavesRes?.leaves || [];

    const todayStr = new Date().toLocaleDateString('en-IN', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });

    container.innerHTML = `
      <div class="punch-card-hero">
        <div class="punch-time-display">
          <span style="font-size: 0.82rem; text-transform: uppercase; letter-spacing: 0.1em; color: #a5b4fc; font-weight: 700;">
            <i class="fa-solid fa-fingerprint"></i> Biometric Attendance Punch Clock
          </span>
          <div class="punch-clock" id="ess-live-clock">12:00:00 PM</div>
          <div class="punch-date">${todayStr}</div>
        </div>
        <div class="punch-actions">
          <button class="btn btn-success btn-punch" onclick="app.punchAttendance()">
            <i class="fa-solid fa-right-to-bracket"></i> Punch In / Out Now
          </button>
          <span style="font-size: 0.78rem; color: #cbd5e1;"><i class="fa-solid fa-location-dot"></i> Verified Location: Bengaluru Tech Park / Global Remote (NRI)</span>
        </div>
      </div>

      <div class="stat-grid">
        <div class="stat-card stat-success">
          <div class="stat-info">
            <h3>Monthly Present Days</h3>
            <div class="stat-value">${summary.present} Days</div>
            <div class="stat-trend trend-up"><i class="fa-solid fa-check"></i> ${summary.wfh} Remote / WFH</div>
          </div>
          <div class="stat-icon icon-emerald"><i class="fa-solid fa-calendar-check"></i></div>
        </div>

        <div class="stat-card stat-info">
          <div class="stat-info">
            <h3>Casual Leave Balance</h3>
            <div class="stat-value">${balances.casual.total - balances.casual.used} / ${balances.casual.total}</div>
            <div class="stat-trend trend-neutral">Remaining Quota</div>
          </div>
          <div class="stat-icon icon-sky"><i class="fa-solid fa-umbrella-beach"></i></div>
        </div>

        <div class="stat-card stat-purple">
          <div class="stat-info">
            <h3>Sick & Earned Leave</h3>
            <div class="stat-value">${(balances.sick.total - balances.sick.used) + (balances.earned.total - balances.earned.used)} Days</div>
            <div class="stat-trend trend-up">Available for use</div>
          </div>
          <div class="stat-icon icon-violet"><i class="fa-solid fa-briefcase-medical"></i></div>
        </div>

        <div class="stat-card stat-warning">
          <div class="stat-info">
            <h3>Latest Net Salary</h3>
            <div class="stat-value">₹${(myPayslips[0]?.netSalary || 285800).toLocaleString('en-IN')}</div>
            <div class="stat-trend trend-neutral">${myPayslips[0]?.monthName || 'September 2026'} (NRE Account)</div>
          </div>
          <div class="stat-icon icon-amber"><i class="fa-solid fa-file-invoice-dollar"></i></div>
        </div>
      </div>

      <div class="dashboard-grid-2">
        <!-- MY RECENT PAYSLIPS -->
        <div class="card">
          <div class="card-header">
            <h3><i class="fa-solid fa-receipt"></i> My Confidential Payslips</h3>
            <button class="btn btn-sm btn-outline" onclick="app.navigateTo('ess_payslips')">All Payslips</button>
          </div>
          <div class="card-body" style="padding: 0;">
            <div class="table-responsive">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Month</th>
                    <th>Gross</th>
                    <th>Deductions</th>
                    <th>Net Take-Home</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  ${myPayslips.slice(0, 4).map(p => `
                    <tr>
                      <td><strong>${p.monthName}</strong></td>
                      <td>₹${p.earnings.grossSalary.toLocaleString('en-IN')}</td>
                      <td style="color: var(--danger);">-₹${p.deductions.totalDeductions.toLocaleString('en-IN')}</td>
                      <td><strong style="color: var(--success);">₹${p.netSalary.toLocaleString('en-IN')}</strong></td>
                      <td>
                        <button class="btn btn-sm btn-primary" onclick="app.viewPayslipModal('${p.id}')">
                          <i class="fa-solid fa-file-pdf"></i> View & Print
                        </button>
                      </td>
                    </tr>
                  `).join('') || '<tr><td colspan="5" style="text-align: center; color: var(--text-muted);">No payslips released yet.</td></tr>'}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <!-- MY RECENT LEAVE REQUESTS -->
        <div class="card">
          <div class="card-header">
            <h3><i class="fa-solid fa-plane-departure"></i> My Leave Applications</h3>
            <button class="btn btn-sm btn-primary" onclick="app.openApplyLeaveModal()"><i class="fa-solid fa-plus"></i> Apply</button>
          </div>
          <div class="card-body" style="padding: 0;">
            <div class="table-responsive">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Type</th>
                    <th>Dates</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  ${myLeaves.map(l => `
                    <tr>
                      <td><strong>${l.leaveType}</strong></td>
                      <td>${l.startDate} (${l.totalDays}d)</td>
                      <td>
                        <span class="badge ${l.status === 'Approved' ? 'badge-success' : l.status === 'Pending' ? 'badge-warning' : 'badge-danger'}">
                          ${l.status}
                        </span>
                      </td>
                    </tr>
                  `).join('') || '<tr><td colspan="3" style="text-align: center; color: var(--text-muted);">No recent leaves.</td></tr>'}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  // Attendance Punch action
  async punchAttendance() {
    const res = await this.apiRequest('/attendance/punch', 'POST');
    if (res && res.success) {
      this.showToast(res.message, 'success');
      this.navigateTo(this.currentView);
    }
  }

  // -------------------------------------------------------------
  // 6. EMPLOYEE DIRECTORY & PROFILE VIEW
  // -------------------------------------------------------------
  async renderEmployeesView(container) {
    const empRes = await this.apiRequest('/employees');
    this.employees = empRes?.employees || [];

    const canEdit = ['SUPER_ADMIN', 'HR_MANAGER'].includes(this.currentUser.role);

    container.innerHTML = `
      <div class="page-header">
        <div class="page-title">
          <h1>Enterprise Employee Directory</h1>
          <p>Indian corporate staff repository, NRI consultants, biographical profiles, and statutory mappings.</p>
        </div>
        <div class="page-actions">
          <input type="text" id="emp-filter-search" class="form-control" placeholder="Search by name, ID, PAN..." oninput="app.filterEmployeeDirectory(this.value)" style="width: 240px;">
          <select id="emp-filter-dept" class="form-control" onchange="app.filterEmployeeDirectory()" style="width: 200px;">
            <option value="ALL">All Departments</option>
            <option value="Engineering & Cloud">Engineering & Cloud</option>
            <option value="Human Resources & Talent">Human Resources & Talent</option>
            <option value="Finance & Direct Tax">Finance & Direct Tax</option>
            <option value="Product & NRI Solutions">Product & NRI Solutions</option>
            <option value="Executive Management">Executive Management</option>
          </select>
          ${canEdit ? `<button class="btn btn-primary" onclick="app.openEmployeeModal()"><i class="fa-solid fa-user-plus"></i> Add Employee</button>` : ''}
        </div>
      </div>

      <div class="card">
        <div class="card-body" style="padding: 0;">
          <div class="table-responsive">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>ID</th>
                  <th>Department</th>
                  <th>Designation</th>
                  <th>Residency & NRI Status</th>
                  <th>Location</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody id="employee-table-rows">
                ${this.renderEmployeeTableRows(this.employees, canEdit)}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }

  renderEmployeeTableRows(list, canEdit) {
    if (!list.length) {
      return `<tr><td colspan="8" style="text-align: center; color: var(--text-muted); padding: 40px;">No employees matching criteria.</td></tr>`;
    }

    return list.map(emp => `
      <tr>
        <td>
          <div style="display: flex; align-items: center; gap: 12px;">
            <img src="${emp.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150'}" alt="${emp.firstName}" style="width: 36px; height: 36px; border-radius: 50%; object-fit: cover;">
            <div>
              <strong style="color: var(--text-primary); cursor: pointer;" onclick="app.viewEmployee360('${emp.id}')">${emp.firstName} ${emp.lastName}</strong>
              <div style="font-size: 0.75rem; color: var(--text-muted);">${emp.email}</div>
            </div>
          </div>
        </td>
        <td><span style="font-family: var(--font-mono); font-size: 0.8rem;">${emp.id}</span></td>
        <td>${emp.department}</td>
        <td>${emp.designation}</td>
        <td>
          <span class="badge ${emp.nriStatus && emp.nriStatus.includes('NRI') ? 'badge-purple' : 'badge-info'}" style="font-size: 0.75rem;">
            ${emp.nriStatus || 'Resident Indian'}
          </span>
        </td>
        <td>${emp.workLocation}</td>
        <td><span class="badge badge-success">${emp.status}</span></td>
        <td>
          <div style="display: flex; gap: 6px;">
            <button class="btn btn-sm btn-outline" onclick="app.viewEmployee360('${emp.id}')" title="360 View">
              <i class="fa-solid fa-eye"></i>
            </button>
            ${canEdit ? `
              <button class="btn btn-sm btn-secondary" onclick="app.editEmployee('${emp.id}')" title="Edit">
                <i class="fa-solid fa-pen-to-square"></i>
              </button>
              ${this.currentUser.role === 'SUPER_ADMIN' ? `
                <button class="btn btn-sm btn-danger" onclick="app.deleteEmployee('${emp.id}')" title="Delete">
                  <i class="fa-solid fa-trash"></i>
                </button>
              ` : ''}
            ` : ''}
          </div>
        </td>
      </tr>
    `).join('');
  }

  filterEmployeeDirectory() {
    const search = document.getElementById('emp-filter-search')?.value.toLowerCase() || '';
    const dept = document.getElementById('emp-filter-dept')?.value || 'ALL';

    const filtered = this.employees.filter(emp => {
      const matchSearch = `${emp.firstName} ${emp.lastName} ${emp.id} ${emp.email} ${emp.designation} ${emp.panNumber || ''} ${emp.nriStatus || ''}`.toLowerCase().includes(search);
      const matchDept = dept === 'ALL' || emp.department === dept;
      return matchSearch && matchDept;
    });

    const tbody = document.getElementById('employee-table-rows');
    const canEdit = ['SUPER_ADMIN', 'HR_MANAGER'].includes(this.currentUser.role);
    if (tbody) tbody.innerHTML = this.renderEmployeeTableRows(filtered, canEdit);
  }

  // 360° Employee Details Modal View
  async viewEmployee360(empId) {
    const res = await this.apiRequest(`/employees/${empId}`);
    if (!res || !res.employee) return;
    const emp = res.employee;

    const modalBody = document.getElementById('emp-view-body');
    if (!modalBody) return;

    modalBody.innerHTML = `
      <div style="display: flex; gap: 24px; align-items: center; border-bottom: 1px solid var(--border-color); padding-bottom: 20px; margin-bottom: 20px;">
        <img src="${emp.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150'}" style="width: 80px; height: 80px; border-radius: 50%; object-fit: cover; border: 3px solid var(--primary);">
        <div>
          <h2>${emp.firstName} ${emp.lastName}</h2>
          <p style="color: var(--text-secondary);">${emp.designation} &bull; <span style="color: var(--primary); font-weight: 600;">${emp.department}</span></p>
          <div style="display: flex; gap: 8px; margin-top: 8px; flex-wrap: wrap;">
            <span class="badge badge-success">${emp.status}</span>
            <span class="badge ${emp.nriStatus && emp.nriStatus.includes('NRI') ? 'badge-purple' : 'badge-info'}">${emp.nriStatus || 'Resident Indian'}</span>
            <span class="badge badge-secondary"><i class="fa-solid fa-location-dot"></i> ${emp.workLocation}</span>
          </div>
        </div>
      </div>

      <div class="form-grid-2">
        <div class="card" style="padding: 16px;">
          <h4 style="margin-bottom: 12px; color: var(--primary);"><i class="fa-solid fa-user"></i> Personal & Statutory Identification</h4>
          <div class="meta-row"><span class="meta-label">Work Email:</span> <span class="meta-val">${emp.email}</span></div>
          <div class="meta-row"><span class="meta-label">Phone:</span> <span class="meta-val">${emp.phone}</span></div>
          <div class="meta-row"><span class="meta-label">Date of Birth:</span> <span class="meta-val">${emp.dob}</span></div>
          <div class="meta-row"><span class="meta-label">Gender:</span> <span class="meta-val">${emp.gender}</span></div>
          <div class="meta-row"><span class="meta-label">Income Tax PAN:</span> <span class="meta-val" style="font-family: var(--font-mono); font-weight: 700; color: var(--primary);">${emp.panNumber || 'N/A'}</span></div>
          <div class="meta-row"><span class="meta-label">EPF UAN:</span> <span class="meta-val" style="font-family: var(--font-mono);">${emp.uanNumber || 'N/A'}</span></div>
          <div class="meta-row"><span class="meta-label">Residency Status:</span> <span class="meta-val">${emp.nriStatus || 'Resident Indian'}</span></div>
          <div class="meta-row"><span class="meta-label">Address:</span> <span class="meta-val">${emp.address}</span></div>
          <div class="meta-row"><span class="meta-label">Emergency Contact:</span> <span class="meta-val">${emp.emergencyContact}</span></div>
        </div>

        <div class="card" style="padding: 16px;">
          <h4 style="margin-bottom: 12px; color: var(--success);"><i class="fa-solid fa-landmark"></i> Compensation & Banking (INR)</h4>
          ${emp.financial ? `
            <div class="meta-row"><span class="meta-label">Basic Salary:</span> <span class="meta-val">₹${(emp.financial.basicSalary || 0).toLocaleString('en-IN')}/mo</span></div>
            <div class="meta-row"><span class="meta-label">HRA Allowance:</span> <span class="meta-val">₹${(emp.financial.hra || 0).toLocaleString('en-IN')}/mo</span></div>
            <div class="meta-row"><span class="meta-label">Travel / LTA:</span> <span class="meta-val">₹${(emp.financial.travelAllowance || 0).toLocaleString('en-IN')}/mo</span></div>
            <div class="meta-row"><span class="meta-label">Special / NRI Allowance:</span> <span class="meta-val">₹${(emp.financial.specialAllowance || 0).toLocaleString('en-IN')}/mo</span></div>
            <div class="meta-row"><span class="meta-label">Disbursement Bank:</span> <span class="meta-val">${emp.financial.bankName}</span></div>
            <div class="meta-row"><span class="meta-label">Account No:</span> <span class="meta-val" style="font-family: var(--font-mono);">${emp.financial.accountNumber}</span></div>
            <div class="meta-row"><span class="meta-label">IFSC Code:</span> <span class="meta-val" style="font-family: var(--font-mono); font-weight: 700;">${emp.financial.ifscRouting}</span></div>
          ` : `<p style="color: var(--text-muted); font-size: 0.85rem;">Confidential Financial Data Restricted.</p>`}
        </div>
      </div>

      <div class="card" style="margin-top: 20px; padding: 16px;">
        <h4 style="margin-bottom: 8px; color: var(--purple);"><i class="fa-solid fa-timeline"></i> Career & Professional Timeline</h4>
        <div class="timeline">
          ${(emp.timeline || []).map(t => `
            <div class="timeline-item">
              <div class="timeline-dot"></div>
              <div class="timeline-date">${t.date}</div>
              <div class="timeline-title">${t.title}</div>
              <div class="timeline-desc">${t.description}</div>
            </div>
          `).join('')}
        </div>
      </div>
    `;

    this.openModal('modal-employee-view');
  }

  openEmployeeModal() {
    document.getElementById('form-employee').reset();
    document.getElementById('emp-edit-id').value = '';
    document.getElementById('modal-emp-title').innerHTML = `<i class="fa-solid fa-user-plus"></i> New Employee Registration`;
    this.openModal('modal-employee-form');
  }

  async editEmployee(empId) {
    const res = await this.apiRequest(`/employees/${empId}`);
    if (!res || !res.employee) return;
    const emp = res.employee;

    document.getElementById('emp-edit-id').value = emp.id;
    document.getElementById('modal-emp-title').innerHTML = `<i class="fa-solid fa-user-pen"></i> Edit Employee (${emp.id})`;

    document.getElementById('emp-firstname').value = emp.firstName;
    document.getElementById('emp-lastname').value = emp.lastName;
    document.getElementById('emp-email').value = emp.email;
    document.getElementById('emp-phone').value = emp.phone;
    document.getElementById('emp-dob').value = emp.dob;
    document.getElementById('emp-gender').value = emp.gender;
    if (document.getElementById('emp-nri-status')) document.getElementById('emp-nri-status').value = emp.nriStatus || 'Resident Indian';
    if (document.getElementById('emp-pan')) document.getElementById('emp-pan').value = emp.panNumber || '';
    if (document.getElementById('emp-uan')) document.getElementById('emp-uan').value = emp.uanNumber || '';
    document.getElementById('emp-address').value = emp.address;
    document.getElementById('emp-emergency').value = emp.emergencyContact;

    document.getElementById('emp-department').value = emp.department;
    document.getElementById('emp-designation').value = emp.designation;
    document.getElementById('emp-joining-date').value = emp.joiningDate;
    document.getElementById('emp-type').value = emp.employmentType;
    document.getElementById('emp-manager').value = emp.reportingManager;
    document.getElementById('emp-location').value = emp.workLocation;
    document.getElementById('emp-status').value = emp.status;

    if (emp.financial) {
      document.getElementById('emp-basic').value = emp.financial.basicSalary;
      document.getElementById('emp-hra').value = emp.financial.hra;
      document.getElementById('emp-travel').value = emp.financial.travelAllowance;
      document.getElementById('emp-medical').value = emp.financial.medicalAllowance;
      document.getElementById('emp-special').value = emp.financial.specialAllowance;
      document.getElementById('emp-bonus').value = emp.financial.bonus;
      document.getElementById('emp-bank').value = emp.financial.bankName;
      document.getElementById('emp-account').value = emp.financial.accountNumber;
      document.getElementById('emp-ifsc').value = emp.financial.ifscRouting;
    }

    this.openModal('modal-employee-form');
  }

  async saveEmployee(e) {
    e.preventDefault();
    const editId = document.getElementById('emp-edit-id').value;

    const payload = {
      firstName: document.getElementById('emp-firstname').value,
      lastName: document.getElementById('emp-lastname').value,
      email: document.getElementById('emp-email').value,
      phone: document.getElementById('emp-phone').value,
      dob: document.getElementById('emp-dob').value,
      gender: document.getElementById('emp-gender').value,
      nriStatus: document.getElementById('emp-nri-status')?.value || 'Resident Indian',
      panNumber: document.getElementById('emp-pan')?.value?.toUpperCase() || '',
      uanNumber: document.getElementById('emp-uan')?.value || '',
      address: document.getElementById('emp-address').value,
      emergencyContact: document.getElementById('emp-emergency').value,
      department: document.getElementById('emp-department').value,
      designation: document.getElementById('emp-designation').value,
      joiningDate: document.getElementById('emp-joining-date').value,
      employmentType: document.getElementById('emp-type').value,
      reportingManager: document.getElementById('emp-manager').value,
      workLocation: document.getElementById('emp-location').value,
      status: document.getElementById('emp-status').value,
      financial: {
        basicSalary: Number(document.getElementById('emp-basic').value),
        hra: Number(document.getElementById('emp-hra').value),
        travelAllowance: Number(document.getElementById('emp-travel').value),
        medicalAllowance: Number(document.getElementById('emp-medical').value),
        specialAllowance: Number(document.getElementById('emp-special').value),
        bonus: Number(document.getElementById('emp-bonus').value),
        bankName: document.getElementById('emp-bank').value,
        accountNumber: document.getElementById('emp-account').value,
        ifscRouting: document.getElementById('emp-ifsc').value
      }
    };

    let res;
    if (editId) {
      res = await this.apiRequest(`/employees/${editId}`, 'PUT', payload);
    } else {
      res = await this.apiRequest('/employees', 'POST', payload);
    }

    if (res && res.success) {
      this.closeModal('modal-employee-form');
      this.showToast(res.message, 'success');
      this.navigateTo('employees');
    }
  }

  async deleteEmployee(empId) {
    if (!confirm(`Are you sure you want to permanently delete employee ${empId}? This will also revoke their login credentials.`)) return;
    const res = await this.apiRequest(`/employees/${empId}`, 'DELETE');
    if (res && res.success) {
      this.showToast(res.message, 'success');
      this.navigateTo('employees');
    }
  }

  switchFormTab(tabId, btn) {
    document.querySelectorAll('.form-tab-content').forEach(el => el.style.display = 'none');
    document.querySelectorAll('.modal-tab-btn').forEach(b => b.classList.remove('active'));
    document.getElementById(tabId).style.display = 'block';
    btn.classList.add('active');
  }

  // -------------------------------------------------------------
  // 7. ATTENDANCE CENTER
  // -------------------------------------------------------------
  async renderAttendanceView(container) {
    const today = new Date().toISOString().slice(0, 10);
    const attRes = await this.apiRequest(`/attendance?date=${today}`);
    const summaryRes = await this.apiRequest('/attendance/summary');

    const records = attRes?.attendance || [];
    const sum = summaryRes?.summary || {};

    container.innerHTML = `
      <div class="page-header">
        <div class="page-title">
          <h1>Workforce Attendance Center</h1>
          <p>Daily digital attendance logs, punch-in tracking, and late arrival management.</p>
        </div>
        <div class="page-actions">
          <input type="date" id="att-date-picker" class="form-control" value="${today}" onchange="app.filterAttendanceByDate(this.value)" style="width: 160px;">
          <button class="btn btn-primary" onclick="app.openManualAttendanceModal()"><i class="fa-solid fa-plus"></i> Manual Entry</button>
        </div>
      </div>

      <div class="stat-grid">
        <div class="stat-card stat-success">
          <div class="stat-info">
            <h3>Present</h3>
            <div class="stat-value">${sum.present || records.filter(r => r.status === 'Present').length}</div>
            <div class="stat-trend trend-up">On-site attendance</div>
          </div>
          <div class="stat-icon icon-emerald"><i class="fa-solid fa-user-check"></i></div>
        </div>

        <div class="stat-card stat-warning">
          <div class="stat-info">
            <h3>Late Arrivals</h3>
            <div class="stat-value">${sum.late || records.filter(r => r.status === 'Late').length}</div>
            <div class="stat-trend trend-down">Past grace window</div>
          </div>
          <div class="stat-icon icon-amber"><i class="fa-solid fa-clock"></i></div>
        </div>

        <div class="stat-card stat-purple">
          <div class="stat-info">
            <h3>Work From Home</h3>
            <div class="stat-value">${sum.wfh || records.filter(r => r.status === 'Work From Home').length}</div>
            <div class="stat-trend trend-neutral">Remote IP verified</div>
          </div>
          <div class="stat-icon icon-violet"><i class="fa-solid fa-house-laptop"></i></div>
        </div>

        <div class="stat-card stat-danger">
          <div class="stat-info">
            <h3>On Leave</h3>
            <div class="stat-value">${sum.leave || 0}</div>
            <div class="stat-trend trend-neutral">Approved leaves</div>
          </div>
          <div class="stat-icon icon-rose"><i class="fa-solid fa-calendar-xmark"></i></div>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <h3><i class="fa-solid fa-clipboard-list"></i> Daily Attendance Records</h3>
        </div>
        <div class="card-body" style="padding: 0;">
          <div class="table-responsive">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Department</th>
                  <th>Date</th>
                  <th>Check In</th>
                  <th>Check Out</th>
                  <th>Working Hours</th>
                  <th>Overtime</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody id="att-table-rows">
                ${this.renderAttendanceTableRows(records)}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }

  renderAttendanceTableRows(records) {
    if (!records.length) {
      return `<tr><td colspan="8" style="text-align: center; color: var(--text-muted); padding: 30px;">No attendance recorded for this date.</td></tr>`;
    }

    return records.map(r => `
      <tr>
        <td><strong>${r.employeeName}</strong></td>
        <td>${r.department}</td>
        <td>${r.date}</td>
        <td><strong style="color: var(--primary);">${r.checkIn}</strong></td>
        <td>${r.checkOut}</td>
        <td>${r.workingHours} hrs</td>
        <td>${r.overtime ? `+${r.overtime} hrs` : '--'}</td>
        <td>
          <span class="badge ${r.status === 'Present' ? 'badge-success' : r.status === 'Late' ? 'badge-warning' : r.status === 'Work From Home' ? 'badge-purple' : 'badge-danger'}">
            ${r.status}
          </span>
        </td>
      </tr>
    `).join('');
  }

  async filterAttendanceByDate(date) {
    const res = await this.apiRequest(`/attendance?date=${date}`);
    const tbody = document.getElementById('att-table-rows');
    if (tbody && res?.attendance) {
      tbody.innerHTML = this.renderAttendanceTableRows(res.attendance);
    }
  }

  openManualAttendanceModal() {
    const select = document.getElementById('manual-att-emp');
    if (select && this.employees.length) {
      select.innerHTML = this.employees.map(e => `<option value="${e.id}">${e.firstName} ${e.lastName} (${e.department})</option>`).join('');
    }
    document.getElementById('manual-att-date').value = new Date().toISOString().slice(0, 10);
    this.openModal('modal-manual-attendance');
  }

  async saveManualAttendance(e) {
    e.preventDefault();
    const payload = {
      employeeId: document.getElementById('manual-att-emp').value,
      date: document.getElementById('manual-att-date').value,
      status: document.getElementById('manual-att-status').value,
      checkIn: document.getElementById('manual-att-in').value,
      checkOut: document.getElementById('manual-att-out').value
    };

    const res = await this.apiRequest('/attendance/manual', 'POST', payload);
    if (res && res.success) {
      this.closeModal('modal-manual-attendance');
      this.showToast('Attendance record saved.', 'success');
      this.navigateTo('attendance');
    }
  }

  // -------------------------------------------------------------
  // 8. LEAVE MANAGEMENT
  // -------------------------------------------------------------
  async renderLeavesView(container) {
    const res = await this.apiRequest('/leaves');
    this.leaves = res?.leaves || [];

    const canReview = ['SUPER_ADMIN', 'HR_MANAGER', 'MANAGER'].includes(this.currentUser.role);

    container.innerHTML = `
      <div class="page-header">
        <div class="page-title">
          <h1>Leave & Absence Management</h1>
          <p>Review leave applications, manage employee leave allowances, and track company vacations.</p>
        </div>
        <div class="page-actions">
          <button class="btn btn-primary" onclick="app.openApplyLeaveModal()"><i class="fa-solid fa-calendar-plus"></i> Apply for Leave</button>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <h3><i class="fa-solid fa-list-check"></i> Leave Applications & History</h3>
        </div>
        <div class="card-body" style="padding: 0;">
          <div class="table-responsive">
            <table class="data-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Employee</th>
                  <th>Department</th>
                  <th>Leave Type</th>
                  <th>Period</th>
                  <th>Days</th>
                  <th>Reason</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                ${this.leaves.map(l => `
                  <tr>
                    <td><strong>${l.id}</strong></td>
                    <td><strong>${l.employeeName}</strong></td>
                    <td>${l.department}</td>
                    <td><span class="badge badge-info">${l.leaveType}</span></td>
                    <td>${l.startDate} &rarr; ${l.endDate}</td>
                    <td><strong>${l.totalDays} day(s)</strong></td>
                    <td>${l.reason}</td>
                    <td>
                      <span class="badge ${l.status === 'Approved' ? 'badge-success' : l.status === 'Pending' ? 'badge-warning' : 'badge-danger'}">
                        ${l.status}
                      </span>
                    </td>
                    <td>
                      ${l.status === 'Pending' && canReview ? `
                        <button class="btn btn-sm btn-primary" onclick="app.openReviewLeaveModal('${l.id}')">
                          <i class="fa-solid fa-gavel"></i> Review
                        </button>
                      ` : l.status === 'Pending' && l.employeeId === this.currentUser.employeeId ? `
                        <button class="btn btn-sm btn-danger" onclick="app.cancelLeave('${l.id}')">
                          <i class="fa-solid fa-ban"></i> Cancel
                        </button>
                      ` : `<span style="font-size: 0.78rem; color: var(--text-muted);">${l.managerComment || '--'}</span>`}
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }

  openApplyLeaveModal() {
    const today = new Date().toISOString().slice(0, 10);
    document.getElementById('leave-start-date').value = today;
    document.getElementById('leave-end-date').value = today;
    this.openModal('modal-apply-leave');
  }

  async submitLeaveRequest(e) {
    e.preventDefault();
    const payload = {
      leaveType: document.getElementById('leave-type-select').value,
      startDate: document.getElementById('leave-start-date').value,
      endDate: document.getElementById('leave-end-date').value,
      reason: document.getElementById('leave-reason').value
    };

    const res = await this.apiRequest('/leaves/apply', 'POST', payload);
    if (res && res.success) {
      this.closeModal('modal-apply-leave');
      this.showToast('Leave request submitted.', 'success');
      this.navigateTo(this.currentView);
    }
  }

  openReviewLeaveModal(leaveId) {
    const leave = this.leaves.find(l => l.id === leaveId);
    if (!leave) return;

    this.selectedLeaveId = leaveId;
    const details = document.getElementById('review-leave-details');
    if (details) {
      details.innerHTML = `
        <div class="card" style="padding: 16px; background: var(--bg-tertiary);">
          <h4>${leave.employeeName} (${leave.department})</h4>
          <div class="meta-row" style="margin-top: 8px;"><span class="meta-label">Leave Type:</span> <span class="meta-val">${leave.leaveType}</span></div>
          <div class="meta-row"><span class="meta-label">Duration:</span> <span class="meta-val">${leave.startDate} to ${leave.endDate} (${leave.totalDays} day(s))</span></div>
          <div class="meta-row"><span class="meta-label">Reason:</span> <span class="meta-val">${leave.reason}</span></div>
        </div>
      `;
    }
    this.openModal('modal-review-leave');
  }

  async handleLeaveDecision(decision) {
    if (!this.selectedLeaveId) return;
    const comment = document.getElementById('review-leave-comment').value;
    const res = await this.apiRequest(`/leaves/${this.selectedLeaveId}/${decision}`, 'PUT', { comment });
    if (res && res.success) {
      this.closeModal('modal-review-leave');
      this.showToast(`Leave request ${decision}ed successfully.`, 'success');
      this.navigateTo(this.currentView);
    }
  }

  async cancelLeave(leaveId) {
    if (!confirm('Are you sure you want to cancel this pending leave request?')) return;
    const res = await this.apiRequest(`/leaves/${leaveId}/cancel`, 'PUT');
    if (res && res.success) {
      this.showToast('Leave request cancelled.', 'info');
      this.navigateTo(this.currentView);
    }
  }

  // -------------------------------------------------------------
  // 9. PAYROLL PROCESS ENGINE & PAYSLIP REPOSITORY
  // -------------------------------------------------------------
  async renderPayrollProcessView(container) {
    const batchesRes = await this.apiRequest('/payroll/batches');
    const batches = batchesRes?.batches || [];

    container.innerHTML = `
      <div class="page-header">
        <div class="page-title">
          <h1>Monthly Payroll Processing Wizard</h1>
          <p>Execute payroll generation engine, verify statutory deductions, and authorize payouts.</p>
        </div>
        <div class="page-actions">
          <button class="btn btn-primary" onclick="app.openPayrollRunModal()"><i class="fa-solid fa-calculator"></i> Run New Payroll Month</button>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <h3><i class="fa-solid fa-list-ol"></i> Payroll Processing Stages & Batches</h3>
        </div>
        <div class="card-body" style="padding: 0;">
          <div class="table-responsive">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Batch ID</th>
                  <th>Month</th>
                  <th>Staff Count</th>
                  <th>Total Gross</th>
                  <th>Total Deductions</th>
                  <th>Net Disbursed</th>
                  <th>Status</th>
                  <th>Workflow Action</th>
                </tr>
              </thead>
              <tbody>
                ${batches.map(b => `
                  <tr>
                    <td><strong>${b.id}</strong></td>
                    <td>${b.monthName}</td>
                    <td>${b.totalEmployees} Active Staff</td>
                    <td><strong>₹${b.totalGross.toLocaleString('en-IN')}</strong></td>
                    <td style="color: var(--danger);">-₹${b.totalDeductions.toLocaleString('en-IN')}</td>
                    <td><strong style="color: var(--success);">₹${b.totalNetSalary.toLocaleString('en-IN')}</strong></td>
                    <td>
                      <span class="badge ${b.status === 'Paid' ? 'badge-success' : b.status === 'Draft' ? 'badge-warning' : 'badge-info'}">
                        ${b.status}
                      </span>
                    </td>
                    <td>
                      ${this.renderBatchWorkflowButtons(b)}
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }

  openPayrollRunModal() {
    this.openModal('modal-process-payroll');
  }

  async executePayrollRun() {
    const month = document.getElementById('payroll-run-month').value;
    const res = await this.apiRequest('/payroll/generate-draft', 'POST', { month });
    if (res && res.success) {
      this.closeModal('modal-process-payroll');
      this.showToast(res.message, 'success');
      this.navigateTo('payroll_process');
    }
  }

  // Payslip Vault
  async renderPayslipsView(container) {
    const res = await this.apiRequest('/payslips');
    this.payslips = res?.payslips || [];

    container.innerHTML = `
      <div class="page-header">
        <div class="page-title">
          <h1>Enterprise Payslips Vault</h1>
          <p>Access, print, and audit all official Indian & NRI employee compensation and salary slips.</p>
        </div>
        <div class="page-actions">
          <input type="text" id="payslip-search" class="form-control" placeholder="Search by name, ID, month..." oninput="app.filterPayslips(this.value)" style="width: 220px;">
        </div>
      </div>

      <div class="card">
        <div class="card-body" style="padding: 0;">
          <div class="table-responsive">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Payslip ID</th>
                  <th>Employee</th>
                  <th>Department</th>
                  <th>Month</th>
                  <th>Gross Salary</th>
                  <th>Statutory Deductions</th>
                  <th>Net Disbursed</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody id="payslips-table-rows">
                ${this.renderPayslipRows(this.payslips)}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }

  renderPayslipRows(list) {
    if (!list.length) {
      return `<tr><td colspan="9" style="text-align: center; color: var(--text-muted); padding: 40px;">No payslips available.</td></tr>`;
    }

    return list.map(p => `
      <tr>
        <td><strong>${p.id}</strong></td>
        <td><strong>${p.employeeName}</strong></td>
        <td>${p.department}</td>
        <td>${p.monthName}</td>
        <td>₹${p.earnings.grossSalary.toLocaleString('en-IN')}</td>
        <td style="color: var(--danger);">-₹${p.deductions.totalDeductions.toLocaleString('en-IN')}</td>
        <td><strong style="color: var(--success);">₹${p.netSalary.toLocaleString('en-IN')}</strong></td>
        <td><span class="badge badge-success">${p.status}</span></td>
        <td>
          <button class="btn btn-sm btn-primary" onclick="app.viewPayslipModal('${p.id}')">
            <i class="fa-solid fa-file-pdf"></i> View & Print
          </button>
        </td>
      </tr>
    `).join('');
  }

  filterPayslips(search) {
    const term = search.toLowerCase();
    const filtered = this.payslips.filter(p => `${p.employeeName} ${p.id} ${p.monthName} ${p.department}`.toLowerCase().includes(term));
    const tbody = document.getElementById('payslips-table-rows');
    if (tbody) tbody.innerHTML = this.renderPayslipRows(filtered);
  }

  // High-Fidelity Printable Payslip Modal Viewer
  async viewPayslipModal(payslipId) {
    const res = await this.apiRequest(`/payslips/${payslipId}`);
    if (!res || !res.payslip) return;

    const p = res.payslip;
    const c = res.company || {};
    this.currentViewedPayslipId = payslipId;

    const content = document.getElementById('payslip-modal-content');
    if (!content) return;

    content.innerHTML = `
      <div class="payslip-container">
        <div class="payslip-watermark">OFFICIAL PAYSLIP</div>

        <!-- HEADER -->
        <div class="payslip-header">
          <div class="payslip-company">
            <h2>${c.companyName || 'NexaHR Technologies India Pvt. Ltd.'}</h2>
            <p>${c.address || 'Prestige Tech Park, Outer Ring Road, Marathahalli-Sarjapur, Bengaluru, Karnataka 560103'}</p>
            <p>Tax PAN: ${c.taxId || 'AAACN1234F'} | GSTIN: ${c.gstin || '29AAACN1234F1Z5'} | CIN: ${c.companyCode || 'U72200KA2026PTC158900'}</p>
          </div>
          <div class="payslip-title-badge">
            <h3>SALARY STATEMENT</h3>
            <p style="font-weight: 700; color: #0f172a;">${p.monthName}</p>
            <p style="font-size: 0.75rem; color: #64748b;">Ref ID: ${p.id}</p>
          </div>
        </div>

        <!-- EMPLOYEE METADATA -->
        <div class="payslip-meta-grid">
          <div>
            <div class="meta-row"><span class="meta-label">Employee Name:</span> <span class="meta-val">${p.employeeName}</span></div>
            <div class="meta-row"><span class="meta-label">Employee ID:</span> <span class="meta-val" style="font-family: var(--font-mono);">${p.employeeId}</span></div>
            <div class="meta-row"><span class="meta-label">Department:</span> <span class="meta-val">${p.department}</span></div>
            <div class="meta-row"><span class="meta-label">Designation:</span> <span class="meta-val">${p.designation}</span></div>
            <div class="meta-row"><span class="meta-label">Residency Status:</span> <span class="meta-val" style="font-weight: 600; color: #4338ca;">${p.nriStatus || 'Resident Indian'}</span></div>
          </div>
          <div>
            <div class="meta-row"><span class="meta-label">Income Tax PAN:</span> <span class="meta-val" style="font-family: var(--font-mono); font-weight: 700;">${p.panNumber || 'N/A'}</span></div>
            <div class="meta-row"><span class="meta-label">EPF UAN:</span> <span class="meta-val" style="font-family: var(--font-mono);">${p.uanNumber || 'N/A'}</span></div>
            <div class="meta-row"><span class="meta-label">Disbursement Bank:</span> <span class="meta-val">${p.bankName}</span></div>
            <div class="meta-row"><span class="meta-label">Account Number:</span> <span class="meta-val" style="font-family: var(--font-mono);">${p.accountNumber}</span></div>
            <div class="meta-row"><span class="meta-label">IFSC Code:</span> <span class="meta-val" style="font-family: var(--font-mono); font-weight: 700;">${p.ifscRouting}</span></div>
            <div class="meta-row"><span class="meta-label">Paid Working Days:</span> <span class="meta-val">${p.paidDays} Days</span></div>
          </div>
        </div>

        <!-- EARNINGS & DEDUCTIONS BREAKDOWN -->
        <div class="payslip-breakdown-grid">
          <!-- EARNINGS -->
          <div class="breakdown-box">
            <div class="breakdown-header earnings-header">
              <span>Earnings Component</span>
              <span>Amount (₹)</span>
            </div>
            <table class="breakdown-table">
              <tbody>
                <tr><td>Basic Salary</td><td class="amount-col">₹${p.earnings.basic.toLocaleString('en-IN')}</td></tr>
                <tr><td>House Rent Allowance (HRA)</td><td class="amount-col">₹${p.earnings.hra.toLocaleString('en-IN')}</td></tr>
                <tr><td>Travel / LTA Allowance</td><td class="amount-col">₹${p.earnings.travelAllowance.toLocaleString('en-IN')}</td></tr>
                <tr><td>Medical Allowance</td><td class="amount-col">₹${p.earnings.medicalAllowance.toLocaleString('en-IN')}</td></tr>
                <tr><td>Special / NRI Allowance</td><td class="amount-col">₹${p.earnings.specialAllowance.toLocaleString('en-IN')}</td></tr>
                <tr><td>Performance / Expat Bonus</td><td class="amount-col">₹${p.earnings.bonus.toLocaleString('en-IN')}</td></tr>
                <tr style="background: #f8fafc; font-weight: 700;">
                  <td><strong>Total Gross Earnings</strong></td>
                  <td class="amount-col" style="color: #059669;">₹${p.earnings.grossSalary.toLocaleString('en-IN')}</td>
                </tr>
              </tbody>
            </table>
          </div>

          <!-- DEDUCTIONS -->
          <div class="breakdown-box">
            <div class="breakdown-header deductions-header">
              <span>Statutory & Tax Deductions</span>
              <span>Amount (₹)</span>
            </div>
            <table class="breakdown-table">
              <tbody>
                <tr><td>Employee Provident Fund (EPF 12%)</td><td class="amount-col">₹${p.deductions.providentFund.toLocaleString('en-IN')}</td></tr>
                <tr><td>Employee State Insurance (ESIC)</td><td class="amount-col">₹${p.deductions.esi.toLocaleString('en-IN')}</td></tr>
                <tr><td>Income Tax / TDS (Sec 115BAC)</td><td class="amount-col">₹${p.deductions.incomeTax.toLocaleString('en-IN')}</td></tr>
                <tr><td>Professional Tax (PT)</td><td class="amount-col">₹${p.deductions.professionalTax.toLocaleString('en-IN')}</td></tr>
                <tr><td>Loan / Advance Recovery</td><td class="amount-col">₹${p.deductions.loanDeduction.toLocaleString('en-IN')}</td></tr>
                <tr><td>Unpaid Leave (LWP Deduction)</td><td class="amount-col">₹${p.deductions.leaveDeduction.toLocaleString('en-IN')}</td></tr>
                <tr style="background: #f8fafc; font-weight: 700;">
                  <td><strong>Total Deductions</strong></td>
                  <td class="amount-col" style="color: #dc2626;">-₹${p.deductions.totalDeductions.toLocaleString('en-IN')}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <!-- NET PAYABLE BOX -->
        <div class="payslip-net-box">
          <div>
            <div style="font-size: 0.82rem; font-weight: 700; color: #4338ca; text-transform: uppercase; letter-spacing: 0.05em;">Net Salary Disbursed (Take Home)</div>
            <div class="net-pay-val">₹${p.netSalary.toLocaleString('en-IN')}</div>
            <div class="net-pay-words">Amount in Words: <strong>${p.amountInWords}</strong></div>
          </div>
          <div style="text-align: right;">
            <span class="badge badge-success" style="padding: 8px 16px; font-size: 0.85rem;"><i class="fa-solid fa-circle-check"></i> Disbursed to Bank</span>
          </div>
        </div>

        <!-- FOOTER & SIGNATURES -->
        <div class="payslip-footer-signatures">
          <div class="sig-block">
            <div class="sig-line">Employee Signature</div>
          </div>
          <div class="sig-block">
            <div style="font-family: 'Brush Script MT', cursive; font-size: 1.4rem; color: #4338ca; margin-bottom: -30px;">Marcus D'Souza</div>
            <div class="sig-line">Authorized Signatory (Direct Tax & Payroll Lead)</div>
          </div>
        </div>
      </div>
    `;

    this.openModal('modal-payslip-viewer');
  }

  async simulateEmailPayslip() {
    if (!this.currentViewedPayslipId) return;
    const res = await this.apiRequest(`/payslips/${this.currentViewedPayslipId}/email-simulate`, 'POST');
    if (res && res.success) {
      this.showToast(res.message, 'success');
    }
  }

  // -------------------------------------------------------------
  // 10. USER MANAGEMENT & ROLES
  // -------------------------------------------------------------
  async renderUsersView(container) {
    const res = await this.apiRequest('/users');
    const users = res?.users || [];

    container.innerHTML = `
      <div class="page-header">
        <div class="page-title">
          <h1>System User Accounts & Credentials</h1>
          <p>Super Admin control over logins, role assignments, passwords, and security status.</p>
        </div>
        <div class="page-actions">
          <button class="btn btn-primary" onclick="app.openUserModal()"><i class="fa-solid fa-user-shield"></i> Add User Account</button>
        </div>
      </div>

      <div class="card">
        <div class="card-body" style="padding: 0;">
          <div class="table-responsive">
            <table class="data-table">
              <thead>
                <tr>
                  <th>User ID</th>
                  <th>Full Name</th>
                  <th>Username</th>
                  <th>Email</th>
                  <th>Assigned Role</th>
                  <th>Last Login</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                ${users.map(u => `
                  <tr>
                    <td><strong>${u.id}</strong></td>
                    <td><strong>${u.fullName}</strong></td>
                    <td><span style="font-family: var(--font-mono);">${u.username}</span></td>
                    <td>${u.email}</td>
                    <td><span class="badge badge-purple">${u.role.replace('_', ' ')}</span></td>
                    <td>${u.lastLogin ? new Date(u.lastLogin).toLocaleString() : 'Never'}</td>
                    <td>
                      <span class="badge ${u.status === 'ACTIVE' ? 'badge-success' : 'badge-danger'}">${u.status}</span>
                    </td>
                    <td>
                      <div style="display: flex; gap: 6px;">
                        <button class="btn btn-sm btn-secondary" onclick="app.toggleUserStatus('${u.id}')" title="Toggle Active">
                          <i class="fa-solid fa-power-off"></i>
                        </button>
                        <button class="btn btn-sm btn-outline" onclick="app.adminResetPassword('${u.id}')" title="Reset Password">
                          <i class="fa-solid fa-key"></i>
                        </button>
                        ${u.id !== this.currentUser.id ? `
                          <button class="btn btn-sm btn-danger" onclick="app.deleteUser('${u.id}')" title="Delete">
                            <i class="fa-solid fa-trash"></i>
                          </button>
                        ` : ''}
                      </div>
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }

  async openUserModal() {
    const empRes = await this.apiRequest('/employees');
    const emps = empRes?.employees || [];
    const select = document.getElementById('user-emp-select');
    if (select) {
      select.innerHTML = '<option value="">-- No Linked Employee (System User) --</option>' + emps.map(e => `<option value="${e.id}">${e.firstName} ${e.lastName} (${e.email})</option>`).join('');
    }
    this.openModal('modal-user-form');
  }

  handleUserEmployeeSelect(empId) {
    const emp = this.employees.find(e => e.id === empId);
    if (emp) {
      document.getElementById('user-fullname').value = `${emp.firstName} ${emp.lastName}`;
      document.getElementById('user-username').value = `${emp.firstName.toLowerCase()}.${emp.lastName.toLowerCase()}`;
      document.getElementById('user-email').value = emp.email;
    }
  }

  async saveUserAccount(e) {
    e.preventDefault();
    const payload = {
      employeeId: document.getElementById('user-emp-select').value || null,
      fullName: document.getElementById('user-fullname').value,
      username: document.getElementById('user-username').value,
      email: document.getElementById('user-email').value,
      role: document.getElementById('user-role').value,
      password: document.getElementById('user-password').value
    };

    const res = await this.apiRequest('/users', 'POST', payload);
    if (res && res.success) {
      this.closeModal('modal-user-form');
      this.showToast(res.message, 'success');
      this.navigateTo('users');
    }
  }

  async toggleUserStatus(userId) {
    const res = await this.apiRequest(`/users/${userId}/toggle-status`, 'PUT');
    if (res && res.success) {
      this.showToast(res.message, 'info');
      this.navigateTo('users');
    }
  }

  async adminResetPassword(userId) {
    if (!confirm('Reset password for this user?')) return;
    const res = await this.apiRequest(`/users/${userId}/reset-password`, 'POST', {});
    if (res && res.success) {
      alert(res.message);
      this.showToast('Password reset.', 'success');
    }
  }

  async deleteUser(userId) {
    if (!confirm('Are you sure you want to delete this user account?')) return;
    const res = await this.apiRequest(`/users/${userId}`, 'DELETE');
    if (res && res.success) {
      this.showToast(res.message, 'success');
      this.navigateTo('users');
    }
  }

  // -------------------------------------------------------------
  // 11. AUDIT LOGS TRAIL
  // -------------------------------------------------------------
  async renderAuditLogsView(container) {
    const res = await this.apiRequest('/audit-logs');
    const logs = res?.logs || [];

    container.innerHTML = `
      <div class="page-header">
        <div class="page-title">
          <h1>Enterprise Security Audit Trail</h1>
          <p>Real-time immutable logging of system authentication, payroll actions, and administrative changes.</p>
        </div>
      </div>

      <div class="card">
        <div class="card-body" style="padding: 0;">
          <div class="table-responsive">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Timestamp</th>
                  <th>User</th>
                  <th>Module</th>
                  <th>Action</th>
                  <th>Audit Details</th>
                  <th>IP Address</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                ${logs.map(l => `
                  <tr>
                    <td><span style="font-family: var(--font-mono); font-size: 0.78rem;">${new Date(l.timestamp).toLocaleString()}</span></td>
                    <td><strong>${l.username}</strong></td>
                    <td><span class="badge badge-secondary">${l.module}</span></td>
                    <td><strong>${l.action}</strong></td>
                    <td>${l.details}</td>
                    <td><span style="font-family: var(--font-mono); font-size: 0.78rem;">${l.ipAddress}</span></td>
                    <td><span class="badge badge-success">${l.status}</span></td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }

  // -------------------------------------------------------------
  // 12. REPORTS HUB
  // -------------------------------------------------------------
  async renderReportsView(container) {
    const res = await this.apiRequest('/reports/analytics');
    const data = res?.data || {};

    container.innerHTML = `
      <div class="page-header">
        <div class="page-title">
          <h1>Executive Reports & Analytics Hub</h1>
          <p>Export ready statements, headcount metrics, and payroll audit registers.</p>
        </div>
        <div class="page-actions">
          <button class="btn btn-primary" onclick="window.print()"><i class="fa-solid fa-print"></i> Print Executive Summary</button>
        </div>
      </div>

      <div class="dashboard-grid-3">
        <div class="card">
          <div class="card-body">
            <h4><i class="fa-solid fa-file-csv" style="color: var(--primary);"></i> Master Employee Register</h4>
            <p style="font-size: 0.82rem; color: var(--text-secondary); margin: 6px 0 16px;">Download complete personal, employment, and bank data.</p>
            <button class="btn btn-sm btn-outline" onclick="app.exportCSV('employees')"><i class="fa-solid fa-download"></i> Export CSV</button>
          </div>
        </div>

        <div class="card">
          <div class="card-body">
            <h4><i class="fa-solid fa-file-csv" style="color: var(--success);"></i> Payroll Register Statement</h4>
            <p style="font-size: 0.82rem; color: var(--text-secondary); margin: 6px 0 16px;">Itemized monthly earnings, deductions, and net payouts.</p>
            <button class="btn btn-sm btn-outline" onclick="app.exportCSV('payroll')"><i class="fa-solid fa-download"></i> Export CSV</button>
          </div>
        </div>

        <div class="card">
          <div class="card-body">
            <h4><i class="fa-solid fa-file-csv" style="color: var(--warning);"></i> Attendance Compliance Log</h4>
            <p style="font-size: 0.82rem; color: var(--text-secondary); margin: 6px 0 16px;">Monthly working hours, check-in timestamps, and late records.</p>
            <button class="btn btn-sm btn-outline" onclick="app.exportCSV('attendance')"><i class="fa-solid fa-download"></i> Export CSV</button>
          </div>
        </div>
      </div>
    `;
  }

  exportCSV(type) {
    let csvContent = 'data:text/csv;charset=utf-8,';
    if (type === 'employees') {
      csvContent += 'Employee ID,First Name,Last Name,Email,Department,Designation,Residency Status,PAN Number,Status\n';
      this.employees.forEach(e => {
        csvContent += `"${e.id}","${e.firstName}","${e.lastName}","${e.email}","${e.department}","${e.designation}","${e.nriStatus || 'Resident Indian'}","${e.panNumber || ''}","${e.status}"\n`;
      });
    } else if (type === 'payroll') {
      csvContent += 'Payslip ID,Month,Employee Name,Gross Salary (INR),Statutory Deductions (INR),Net Disbursed (INR)\n';
      this.payslips.forEach(p => {
        csvContent += `"${p.id}","${p.monthName}","${p.employeeName}",${p.earnings.grossSalary},${p.deductions.totalDeductions},${p.netSalary}\n`;
      });
    } else {
      csvContent += 'Attendance ID,Date,Employee Name,Department,Status,Check In,Check Out\n';
      this.attendance.forEach(a => {
        csvContent += `"${a.id}","${a.date}","${a.employeeName}","${a.department}","${a.status}","${a.checkIn}","${a.checkOut}"\n`;
      });
    }

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `NexaHR_${type}_export.csv`);
    document.body.appendChild(link);
    link.click();
    link.remove();
    this.showToast(`Exported ${type} report to CSV.`, 'success');
  }

  // -------------------------------------------------------------
  // 13. SETTINGS & ORG STRUCTURE
  // -------------------------------------------------------------
  async renderSettingsView(container) {
    const res = await this.apiRequest('/settings');
    const s = res?.settings || {};

    container.innerHTML = `
      <div class="page-header">
        <div class="page-title">
          <h1>Enterprise Organization Settings</h1>
          <p>Indian corporate metadata, PAN/GSTIN registration, working hours, and NRI payroll policies.</p>
        </div>
      </div>

      <div class="card" style="max-width: 800px;">
        <div class="card-body">
          <form onsubmit="app.saveSettings(event)">
            <div class="form-group">
              <label>Company Legal Name *</label>
              <input type="text" id="set-company-name" class="form-control" value="${s.companyName || 'NexaHR Technologies India Pvt. Ltd.'}" required>
            </div>
            <div class="form-grid-2">
              <div class="form-group">
                <label>Corporate Identity Number (CIN)</label>
                <input type="text" id="set-company-code" class="form-control" value="${s.companyCode || 'U72200KA2026PTC158900'}">
              </div>
              <div class="form-group">
                <label>Company PAN / Tax ID</label>
                <input type="text" id="set-tax-id" class="form-control" value="${s.taxId || 'AAACN1234F'}">
              </div>
            </div>
            <div class="form-group">
              <label>Official Registered Address</label>
              <input type="text" id="set-address" class="form-control" value="${s.address || 'Prestige Tech Park, Outer Ring Road, Bengaluru, Karnataka 560103'}">
            </div>
            <div class="form-grid-2">
              <div class="form-group">
                <label>Statutory Contact Email</label>
                <input type="email" id="set-email" class="form-control" value="${s.email || 'compliance@nexahr.in'}">
              </div>
              <div class="form-group">
                <label>Working Days Per Week</label>
                <input type="number" id="set-days-week" class="form-control" value="${s.workingDaysPerWeek || 5}">
              </div>
            </div>
            <div style="display: flex; gap: 12px; margin-top: 20px; flex-wrap: wrap; align-items: center;">
              <button type="submit" class="btn btn-primary"><i class="fa-solid fa-floppy-disk"></i> Save Global Settings</button>
              <button type="button" class="btn btn-outline" onclick="app.resetDemoDatabase()"><i class="fa-solid fa-rotate-left"></i> Reset Demo Database</button>
            </div>
          </form>
        </div>
      </div>
    `;
  }

  resetDemoDatabase() {
    if (confirm('Are you sure you want to reset all data back to the default seed dataset?')) {
      window.MockAPI.db.resetDatabase();
      this.showToast('Database reset to defaults successfully!', 'success');
      this.renderApp();
    }
  }

  async saveSettings(e) {
    e.preventDefault();
    const payload = {
      companyName: document.getElementById('set-company-name').value,
      companyCode: document.getElementById('set-company-code').value,
      taxId: document.getElementById('set-tax-id').value,
      address: document.getElementById('set-address').value,
      email: document.getElementById('set-email').value,
      workingDaysPerWeek: Number(document.getElementById('set-days-week').value)
    };

    const res = await this.apiRequest('/settings', 'PUT', payload);
    if (res && res.success) {
      this.showToast('Settings saved successfully.', 'success');
    }
  }

  // -------------------------------------------------------------
  // NOTIFICATIONS SYSTEM
  // -------------------------------------------------------------
  async fetchNotifications() {
    const res = await this.apiRequest('/notifications');
    if (!res || !res.notifications) return;
    this.notifications = res.notifications;

    const unread = this.notifications.filter(n => !n.read).length;
    const badge = document.getElementById('notif-unread-badge');
    if (badge) {
      badge.textContent = unread;
      badge.style.display = unread > 0 ? 'inline-block' : 'none';
    }

    const list = document.getElementById('notif-dropdown-list');
    if (list) {
      list.innerHTML = this.notifications.map(n => `
        <div class="notif-item ${!n.read ? 'unread' : ''}" onclick="app.markNotificationRead('${n.id}')">
          <div class="notif-icon icon-indigo"><i class="fa-solid fa-bell"></i></div>
          <div>
            <div style="font-weight: 700; font-size: 0.85rem;">${n.title}</div>
            <div style="font-size: 0.78rem; color: var(--text-secondary);">${n.message}</div>
            <div style="font-size: 0.7rem; color: var(--text-muted); margin-top: 2px;">${new Date(n.timestamp).toLocaleTimeString()}</div>
          </div>
        </div>
      `).join('') || '<div style="padding: 20px; text-align: center; color: var(--text-muted);">No notifications</div>';
    }
  }

  toggleNotificationsDropdown() {
    const menu = document.getElementById('notif-dropdown-menu');
    if (menu) menu.classList.toggle('active');
  }

  async markNotificationRead(id) {
    await this.apiRequest(`/notifications/${id}/read`, 'PUT');
    this.fetchNotifications();
  }

  async markAllNotificationsRead() {
    await this.apiRequest('/notifications/read-all', 'PUT');
    this.fetchNotifications();
  }

  // -------------------------------------------------------------
  // 14. ORG STRUCTURE & DEPARTMENTS
  // -------------------------------------------------------------
  async renderDepartmentsView(container) {
    const res = await this.apiRequest('/departments');
    const depts = res?.departments || [];

    container.innerHTML = `
      <div class="page-header">
        <div class="page-title">
          <h1>Organizational Structure & Departments</h1>
          <p>Indian corporate departmental hierarchy, leadership, budget allocation, and headcount.</p>
        </div>
      </div>

      <div class="dashboard-grid-3">
        ${depts.map(d => `
          <div class="card">
            <div class="card-header">
              <h3><i class="fa-solid fa-sitemap" style="color: var(--primary);"></i> ${d.name}</h3>
            </div>
            <div class="card-body">
              <div class="meta-row"><span class="meta-label">Department Head:</span> <span class="meta-val">${d.head}</span></div>
              <div class="meta-row"><span class="meta-label">Total Staff:</span> <span class="meta-val">${d.totalEmployees || 1} Member(s)</span></div>
              <div class="meta-row"><span class="meta-label">Annual Budget:</span> <span class="meta-val">₹${(d.budget || 5000000).toLocaleString('en-IN')}</span></div>
            </div>
          </div>
        `).join('')}
      </div>
    `;
  }

  // -------------------------------------------------------------
  // 15. SALARY STRUCTURE MANAGEMENT
  // -------------------------------------------------------------
  async renderSalaryStructureView(container) {
    const empRes = await this.apiRequest('/employees');
    const emps = empRes?.employees || [];

    container.innerHTML = `
      <div class="page-header">
        <div class="page-title">
          <h1>Employee Salary Structures & Indian Compliance</h1>
          <p>Configure base pay, statutory allowances (HRA, LTA, Medical, Special), and EPF/ESIC contribution formulas.</p>
        </div>
      </div>

      <div class="card">
        <div class="card-body" style="padding: 0;">
          <div class="table-responsive">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Department</th>
                  <th>Basic Salary</th>
                  <th>HRA Allowance</th>
                  <th>Travel / LTA</th>
                  <th>Special / NRI Allowance</th>
                  <th>Statutory Rates</th>
                  <th>Gross Monthly</th>
                </tr>
              </thead>
              <tbody>
                ${emps.map(e => {
                  const f = e.financial || { basicSalary: 120000, hra: 48000, travelAllowance: 15000, medicalAllowance: 10000, specialAllowance: 35000, pfRate: 12, esiRate: 0 };
                  const gross = (f.basicSalary || 0) + (f.hra || 0) + (f.travelAllowance || 0) + (f.medicalAllowance || 0) + (f.specialAllowance || 0);
                  return `
                    <tr>
                      <td><strong>${e.firstName} ${e.lastName}</strong><div style="font-size: 0.72rem; color: var(--text-muted);">${e.id} &bull; ${e.nriStatus || 'Resident Indian'}</div></td>
                      <td>${e.department}</td>
                      <td>₹${(f.basicSalary || 0).toLocaleString('en-IN')}</td>
                      <td>₹${(f.hra || 0).toLocaleString('en-IN')}</td>
                      <td>₹${((f.travelAllowance || 0) + (f.medicalAllowance || 0)).toLocaleString('en-IN')}</td>
                      <td>₹${(f.specialAllowance || 0).toLocaleString('en-IN')}</td>
                      <td><span class="badge badge-secondary">EPF ${f.pfRate || 12}% | PT ₹200</span></td>
                      <td><strong style="color: var(--success);">₹${gross.toLocaleString('en-IN')}</strong></td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }

  // -------------------------------------------------------------
  // 16. ROLES & PERMISSIONS MATRIX
  // -------------------------------------------------------------
  async renderPermissionsView(container) {
    const modules = [
      { name: 'Executive Dashboard', admin: true, hr: true, payroll: false, manager: false, emp: false },
      { name: 'Employee Directory & 360 Profile', admin: true, hr: true, payroll: false, manager: true, emp: false },
      { name: 'Attendance Punch & Logs', admin: true, hr: true, payroll: false, manager: true, emp: 'Self Only' },
      { name: 'Leave Approvals / Management', admin: true, hr: true, payroll: false, manager: true, emp: 'Self Only' },
      { name: 'Payroll Engine & Calculation', admin: true, hr: false, payroll: true, manager: false, emp: false },
      { name: 'Payslip Vault & Generation', admin: true, hr: false, payroll: true, manager: false, emp: 'Self Only' },
      { name: 'User Management & Role Assignment', admin: true, hr: false, payroll: false, manager: false, emp: false },
      { name: 'Security Audit Trail', admin: true, hr: false, payroll: false, manager: false, emp: false },
      { name: 'Executive Reports & CSV Exports', admin: true, hr: true, payroll: true, manager: true, emp: false },
      { name: 'System Settings & Company Config', admin: true, hr: false, payroll: false, manager: false, emp: false }
    ];

    container.innerHTML = `
      <div class="page-header">
        <div class="page-title">
          <h1>Role-Based Access Control (RBAC) Matrix</h1>
          <p>Granular access permissions, administrative rights, and module enforcement policy.</p>
        </div>
      </div>

      <div class="card">
        <div class="card-body" style="padding: 0;">
          <div class="table-responsive">
            <table class="data-table">
              <thead>
                <tr>
                  <th>System Module / Capability</th>
                  <th style="text-align: center;">SUPER ADMIN</th>
                  <th style="text-align: center;">HR MANAGER</th>
                  <th style="text-align: center;">PAYROLL ADMIN</th>
                  <th style="text-align: center;">TEAM MANAGER</th>
                  <th style="text-align: center;">EMPLOYEE (ESS)</th>
                </tr>
              </thead>
              <tbody>
                ${modules.map(m => `
                  <tr>
                    <td><strong>${m.name}</strong></td>
                    <td style="text-align: center;">${m.admin ? '<i class="fa-solid fa-circle-check" style="color: var(--success); font-size: 1.1rem;"></i>' : '<i class="fa-solid fa-circle-xmark" style="color: var(--text-muted);"></i>'}</td>
                    <td style="text-align: center;">${m.hr ? '<i class="fa-solid fa-circle-check" style="color: var(--success); font-size: 1.1rem;"></i>' : '<i class="fa-solid fa-circle-xmark" style="color: var(--text-muted);"></i>'}</td>
                    <td style="text-align: center;">${m.payroll ? '<i class="fa-solid fa-circle-check" style="color: var(--success); font-size: 1.1rem;"></i>' : '<i class="fa-solid fa-circle-xmark" style="color: var(--text-muted);"></i>'}</td>
                    <td style="text-align: center;">${m.manager ? '<i class="fa-solid fa-circle-check" style="color: var(--success); font-size: 1.1rem;"></i>' : '<i class="fa-solid fa-circle-xmark" style="color: var(--text-muted);"></i>'}</td>
                    <td style="text-align: center;">${m.emp === 'Self Only' ? '<span class="badge badge-info">Self Only</span>' : m.emp ? '<i class="fa-solid fa-circle-check" style="color: var(--success);"></i>' : '<i class="fa-solid fa-circle-xmark" style="color: var(--text-muted);"></i>'}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }

  // -------------------------------------------------------------
  // 17. EMPLOYEE SELF-SERVICE SUBPAGES
  // -------------------------------------------------------------
  async renderESSProfile(container) {
    const res = await this.apiRequest(`/employees/${this.currentUser.employeeId}`);
    const emp = res?.employee || {};

    container.innerHTML = `
      <div class="page-header">
        <div class="page-title">
          <h1>My Employee Profile</h1>
          <p>View your employment records and maintain your personal contact information.</p>
        </div>
      </div>

      <div class="card" style="max-width: 800px;">
        <div class="card-body">
          <form onsubmit="app.saveESSProfile(event)">
            <div class="form-grid-2">
              <div class="form-group">
                <label>Full Name</label>
                <input type="text" class="form-control" value="${emp.firstName || ''} ${emp.lastName || ''}" disabled>
              </div>
              <div class="form-group">
                <label>Work Email</label>
                <input type="email" class="form-control" value="${emp.email || ''}" disabled>
              </div>
            </div>
            <div class="form-grid-2">
              <div class="form-group">
                <label>Phone Number</label>
                <input type="text" id="ess-phone" class="form-control" value="${emp.phone || ''}">
              </div>
              <div class="form-group">
                <label>Emergency Contact</label>
                <input type="text" id="ess-emergency" class="form-control" value="${emp.emergencyContact || ''}">
              </div>
            </div>
            <div class="form-group">
              <label>Residential Address</label>
              <input type="text" id="ess-address" class="form-control" value="${emp.address || ''}">
            </div>
            <button type="submit" class="btn btn-primary" style="margin-top: 12px;"><i class="fa-solid fa-floppy-disk"></i> Update Contact Details</button>
          </form>
        </div>
      </div>
    `;
  }

  async saveESSProfile(e) {
    e.preventDefault();
    const payload = {
      phone: document.getElementById('ess-phone').value,
      emergencyContact: document.getElementById('ess-emergency').value,
      address: document.getElementById('ess-address').value
    };

    const res = await this.apiRequest(`/employees/${this.currentUser.employeeId}`, 'PUT', payload);
    if (res && res.success) {
      this.showToast('Profile contact details updated.', 'success');
    }
  }

  async renderESSAttendance(container) {
    const res = await this.apiRequest('/attendance');
    const records = res?.attendance || [];

    container.innerHTML = `
      <div class="page-header">
        <div class="page-title">
          <h1>My Attendance History</h1>
          <p>Complete record of your daily digital check-ins, check-outs, and overtime.</p>
        </div>
        <div class="page-actions">
          <button class="btn btn-success" onclick="app.punchAttendance()"><i class="fa-solid fa-fingerprint"></i> Quick Punch In/Out</button>
        </div>
      </div>

      <div class="card">
        <div class="card-body" style="padding: 0;">
          <div class="table-responsive">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Check In</th>
                  <th>Check Out</th>
                  <th>Working Hours</th>
                  <th>Overtime</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                ${records.map(r => `
                  <tr>
                    <td><strong>${r.date}</strong></td>
                    <td><strong style="color: var(--primary);">${r.checkIn}</strong></td>
                    <td>${r.checkOut}</td>
                    <td>${r.workingHours} hrs</td>
                    <td>${r.overtime ? `+${r.overtime} hrs` : '--'}</td>
                    <td>
                      <span class="badge ${r.status === 'Present' ? 'badge-success' : r.status === 'Late' ? 'badge-warning' : r.status === 'Work From Home' ? 'badge-purple' : 'badge-danger'}">
                        ${r.status}
                      </span>
                    </td>
                  </tr>
                `).join('') || '<tr><td colspan="6" style="text-align: center; color: var(--text-muted);">No records found.</td></tr>'}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }

  async renderESSLeaves(container) {
    return this.renderLeavesView(container);
  }

  async renderESSPayslips(container) {
    return this.renderPayslipsView(container);
  }

  // Global Search Handler
  handleGlobalSearch(query) {
    const term = query.toLowerCase().trim();
    if (!term) return;

    if (this.currentView === 'employees') {
      this.filterEmployeeDirectory();
    } else if (this.currentView === 'payslips') {
      this.filterPayslips(term);
    }
  }

  // Modal Helpers
  openModal(id) {
    const el = document.getElementById(id);
    if (el) {
      el.classList.add('active');
      document.body.style.overflow = 'hidden';
    }
  }

  closeModal(id) {
    const el = document.getElementById(id);
    if (el) {
      el.classList.remove('active');
      const anyActive = document.querySelector('.modal-overlay.active');
      if (!anyActive) {
        document.body.style.overflow = '';
      }
    }
  }
}

// Global App Instance
const app = new NexaHRApp();
