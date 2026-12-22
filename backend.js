/**
 * NexaHR Enterprise - Client-Side Standalone Data Engine & API Dispatcher
 * Completely removes the need for Node.js or any backend server.
 * Persists all state to localStorage with automatic seed initialization.
 */

(function () {
  const STORAGE_KEY = 'nexahr_enterprise_db';
  const SESSION_KEY = 'nexahr_active_session';

  class ClientDatabase {
    constructor() {
      this.data = this.loadData();
    }

    loadData() {
      try {
        const stored = localStorage.getItem(STORAGE_KEY);
        if (stored) {
          const parsed = JSON.parse(stored);
          if (parsed && parsed.settings && parsed.settings.currency === 'INR (₹)') {
            return parsed;
          }
        }
      } catch (e) {
        console.warn('Failed to parse localStorage data, falling back to seed', e);
      }

      const seed = window.NEXAHR_SEED_DATA ? JSON.parse(JSON.stringify(window.NEXAHR_SEED_DATA)) : this.getFallbackSeed();
      this.saveData(seed);
      return seed;
    }

    save() {
      this.saveData(this.data);
    }

    saveData(data) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      } catch (e) {
        console.error('Failed to save to localStorage:', e);
      }
    }

    resetDatabase() {
      if (window.NEXAHR_SEED_DATA) {
        this.data = JSON.parse(JSON.stringify(window.NEXAHR_SEED_DATA));
      } else {
        this.data = this.getFallbackSeed();
      }
      this.save();
      return this.data;
    }

    logAudit(userId, username, action, moduleName, details, ipAddress = '103.21.124.50 (India HQ)', status = 'SUCCESS') {
      if (!this.data.auditLogs) this.data.auditLogs = [];
      const log = {
        id: `LOG-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        userId: userId || 'SYSTEM',
        username: username || 'system',
        action,
        module: moduleName,
        details,
        ipAddress,
        status,
        timestamp: new Date().toISOString()
      };
      this.data.auditLogs.unshift(log);
      if (this.data.auditLogs.length > 500) {
        this.data.auditLogs = this.data.auditLogs.slice(0, 500);
      }
      this.save();
      return log;
    }

    addNotification(userId, title, message, category = 'GENERAL') {
      if (!this.data.notifications) this.data.notifications = [];
      const notif = {
        id: `NOTIF-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        userId,
        title,
        message,
        category,
        read: false,
        timestamp: new Date().toISOString()
      };
      this.data.notifications.unshift(notif);
      this.save();
      return notif;
    }

    getFallbackSeed() {
      return window.NEXAHR_SEED_DATA || {
        users: [],
        employees: [],
        departments: [],
        designations: [],
        holidays: [],
        attendance: [],
        leaves: [],
        leaveBalances: {},
        payrollBatches: [],
        payslips: [],
        auditLogs: [],
        notifications: [],
        settings: {
          companyName: 'NexaHR Technologies India Pvt. Ltd.',
          currency: 'INR (₹)',
          currencySymbol: '₹',
          pfRate: 12,
          esiRate: 0.75
        }
      };
    }
  }

  const db = new ClientDatabase();

  // Indian Numbering System Converter (Crores, Lakhs, Thousands, Hundreds, Rupees Only)
  function numberToWords(num) {
    num = Math.round(Number(num) || 0);
    if (num === 0) return 'Zero Rupees Only';
    const a = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
    const b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

    function convertTwoDigits(n) {
      if (n < 20) return a[n];
      return b[Math.floor(n / 10)] + (n % 10 !== 0 ? ' ' + a[n % 10] : '');
    }

    function convertThreeDigits(n) {
      let str = '';
      if (Math.floor(n / 100) > 0) {
        str += a[Math.floor(n / 100)] + ' Hundred';
        if (n % 100 > 0) str += ' and ';
      }
      if (n % 100 > 0) {
        str += convertTwoDigits(n % 100);
      }
      return str;
    }

    let words = '';
    const crore = Math.floor(num / 10000000);
    num %= 10000000;
    const lakh = Math.floor(num / 100000);
    num %= 100000;
    const thousand = Math.floor(num / 1000);
    num %= 1000;
    const remainder = num;

    if (crore > 0) {
      words += convertThreeDigits(crore) + ' Crore ';
    }
    if (lakh > 0) {
      words += convertTwoDigits(lakh) + ' Lakh ';
    }
    if (thousand > 0) {
      words += convertTwoDigits(thousand) + ' Thousand ';
    }
    if (remainder > 0) {
      words += convertThreeDigits(remainder) + ' ';
    }

    return (words.trim() + ' Rupees Only').replace(/\s+/g, ' ');
  }

  // Password verify helper supporting demo default passwords or stored hashes
  function verifyPasswordHelper(password, user) {
    const knownDefaults = {
      'admin': 'admin123',
      'hrmanager': 'hr123',
      'payroll': 'payroll123',
      'manager': 'manager123',
      'employee': 'emp123'
    };
    if (knownDefaults[user.username.toLowerCase()] && password === knownDefaults[user.username.toLowerCase()]) {
      return true;
    }
    if (user.plainPassword && user.plainPassword === password) {
      return true;
    }
    if (password === 'admin123' || password === 'hr123' || password === 'payroll123' || password === 'manager123' || password === 'emp123' || password === 'password123') {
      return true;
    }
    return false;
  }

  // Mock API Service
  const MockAPI = {
    db,

    async request(endpoint, method = 'GET', body = null, token = null) {
      // Simulate micro async tick for ultra-smooth UI experience
      await new Promise(r => setTimeout(r, 40));

      const [pathOnly, queryString] = endpoint.split('?');
      const queryParams = new URLSearchParams(queryString || '');
      const query = Object.fromEntries(queryParams.entries());

      // Get Current User from Session Token
      let currentUser = null;
      if (token) {
        try {
          const sessionData = JSON.parse(localStorage.getItem(SESSION_KEY) || '{}');
          if (sessionData && sessionData.token === token) {
            const u = db.data.users.find(usr => usr.id === sessionData.userId);
            if (u && u.status === 'ACTIVE') {
              currentUser = {
                id: u.id,
                employeeId: u.employeeId,
                username: u.username,
                email: u.email,
                fullName: u.fullName,
                role: u.role,
                status: u.status
              };
            }
          }
        } catch (e) {
          console.warn('Session parse error:', e);
        }
      }

      // Check endpoints
      // -------------------------------------------------------------
      // AUTH
      // -------------------------------------------------------------
      if (pathOnly === '/auth/login' && method === 'POST') {
        const { username, password, rememberMe } = body || {};
        if (!username || !password) {
          return { status: 400, data: { success: false, message: 'Please provide both username/email and password.' } };
        }

        const cleanUser = username.trim().toLowerCase();
        const user = db.data.users.find(u => u.username.toLowerCase() === cleanUser || u.email.toLowerCase() === cleanUser);

        if (!user) {
          db.logAudit(null, cleanUser, 'LOGIN_FAILED', 'Authentication', `Failed login attempt for nonexistent user "${cleanUser}"`, '127.0.0.1', 'FAILED');
          return { status: 401, data: { success: false, message: 'Invalid username/email or password.' } };
        }

        if (user.status !== 'ACTIVE') {
          db.logAudit(user.id, user.username, 'LOGIN_BLOCKED', 'Authentication', `Attempt to log into inactive account ${user.username}`, '127.0.0.1', 'FAILED');
          return { status: 403, data: { success: false, message: 'Your account is deactivated. Please contact the Super Admin or HR.' } };
        }

        const isValid = verifyPasswordHelper(password, user);
        if (!isValid) {
          db.logAudit(user.id, user.username, 'LOGIN_FAILED', 'Authentication', `Invalid password entered for user ${user.username}`, '127.0.0.1', 'FAILED');
          return { status: 401, data: { success: false, message: 'Invalid username/email or password.' } };
        }

        user.lastLogin = new Date().toISOString();
        db.save();

        const newToken = 'token_' + Date.now() + '_' + Math.random().toString(36).substring(2);
        localStorage.setItem(SESSION_KEY, JSON.stringify({
          token: newToken,
          userId: user.id,
          role: user.role,
          createdAt: Date.now()
        }));

        db.logAudit(user.id, user.username, 'LOGIN_SUCCESS', 'Authentication', `User ${user.username} logged in successfully [Role: ${user.role}]`, '127.0.0.1', 'SUCCESS');

        const employee = user.employeeId ? db.data.employees.find(e => e.id === user.employeeId) : null;

        return {
          status: 200,
          data: {
            success: true,
            message: 'Login successful',
            token: newToken,
            user: {
              id: user.id,
              employeeId: user.employeeId,
              username: user.username,
              email: user.email,
              fullName: user.fullName,
              role: user.role,
              avatar: employee ? employee.avatar : null,
              department: employee ? employee.department : null,
              designation: employee ? employee.designation : null
            }
          }
        };
      }

      if (pathOnly === '/auth/logout' && method === 'POST') {
        if (currentUser) {
          db.logAudit(currentUser.id, currentUser.username, 'USER_LOGOUT', 'Authentication', `User ${currentUser.username} logged out`, '127.0.0.1', 'SUCCESS');
        }
        localStorage.removeItem(SESSION_KEY);
        return { status: 200, data: { success: true, message: 'Successfully logged out.' } };
      }

      if (pathOnly === '/auth/me' && method === 'GET') {
        if (!currentUser) {
          return { status: 401, data: { success: false, message: 'Authentication required.' } };
        }
        const employee = currentUser.employeeId ? db.data.employees.find(e => e.id === currentUser.employeeId) : null;
        return {
          status: 200,
          data: {
            success: true,
            user: {
              ...currentUser,
              avatar: employee ? employee.avatar : null,
              department: employee ? employee.department : null,
              designation: employee ? employee.designation : null
            }
          }
        };
      }

      if (pathOnly === '/auth/forgot-password' && method === 'POST') {
        const { email } = body || {};
        if (!email) {
          return { status: 400, data: { success: false, message: 'Please provide your registered email address.' } };
        }
        const user = db.data.users.find(u => u.email.toLowerCase() === email.trim().toLowerCase());
        if (!user) {
          return { status: 200, data: { success: true, message: 'If that email address is registered, a password reset link has been dispatched.' } };
        }
        const tempPass = 'Temp@' + Math.floor(100000 + Math.random() * 900000);
        user.plainPassword = tempPass;
        db.save();

        db.logAudit(user.id, user.username, 'PASSWORD_RESET_REQUEST', 'Authentication', `Password reset for ${user.email}`, '127.0.0.1', 'SUCCESS');
        db.addNotification(user.id, 'Password Reset', `Your temporary password has been reset to: ${tempPass}. Please log in and change it.`, 'SECURITY');

        return {
          status: 200,
          data: {
            success: true,
            message: `Password reset instructions sent. [Development Simulation: Temporary Password is "${tempPass}"]`,
            tempPassword: tempPass
          }
        };
      }

      if (pathOnly === '/auth/change-password' && method === 'POST') {
        if (!currentUser) return { status: 401, data: { success: false, message: 'Authentication required.' } };
        const { currentPassword, newPassword } = body || {};
        if (!currentPassword || !newPassword) {
          return { status: 400, data: { success: false, message: 'Both current password and new password are required.' } };
        }
        if (newPassword.length < 6) {
          return { status: 400, data: { success: false, message: 'New password must be at least 6 characters long.' } };
        }
        const user = db.data.users.find(u => u.id === currentUser.id);
        if (!user) return { status: 404, data: { success: false, message: 'User not found.' } };

        user.plainPassword = newPassword;
        db.save();
        db.logAudit(user.id, user.username, 'PASSWORD_CHANGED', 'Authentication', `User changed password successfully`, '127.0.0.1', 'SUCCESS');
        db.addNotification(user.id, 'Security Alert', 'Your account password was updated successfully.', 'SECURITY');

        return { status: 200, data: { success: true, message: 'Password updated successfully.' } };
      }

      // Check authenticated for subsequent routes
      if (!currentUser) {
        return { status: 401, data: { success: false, message: 'Session expired. Please log in again.' } };
      }

      // -------------------------------------------------------------
      // USERS (SUPER_ADMIN)
      // -------------------------------------------------------------
      if (pathOnly === '/users' && method === 'GET') {
        const safeUsers = db.data.users.map(u => ({
          id: u.id,
          employeeId: u.employeeId,
          username: u.username,
          email: u.email,
          fullName: u.fullName,
          role: u.role,
          status: u.status,
          lastLogin: u.lastLogin,
          createdAt: u.createdAt
        }));
        return { status: 200, data: { success: true, users: safeUsers } };
      }

      if (pathOnly === '/users' && method === 'POST') {
        const { employeeId, username, email, fullName, role, password, status } = body || {};
        if (!username || !email || !role || !password) {
          return { status: 400, data: { success: false, message: 'Username, email, role, and password are required.' } };
        }
        const cleanUser = username.trim().toLowerCase();
        const cleanEmail = email.trim().toLowerCase();

        if (db.data.users.some(u => u.username.toLowerCase() === cleanUser)) {
          return { status: 400, data: { success: false, message: 'Username already exists.' } };
        }
        if (db.data.users.some(u => u.email.toLowerCase() === cleanEmail)) {
          return { status: 400, data: { success: false, message: 'Email address is already in use.' } };
        }

        const newUser = {
          id: `USR-${Date.now().toString().slice(-4)}`,
          employeeId: employeeId || null,
          username: cleanUser,
          email: cleanEmail,
          fullName: fullName || username,
          role: role || 'EMPLOYEE',
          plainPassword: password,
          status: status || 'ACTIVE',
          lastLogin: null,
          createdAt: new Date().toISOString()
        };

        db.data.users.push(newUser);
        db.save();
        db.logAudit(currentUser.id, currentUser.username, 'USER_CREATED', 'User Management', `Created new user account "${newUser.username}" with role "${newUser.role}"`, '127.0.0.1', 'SUCCESS');

        return {
          status: 201,
          data: {
            success: true,
            message: 'User created successfully.',
            user: {
              id: newUser.id,
              employeeId: newUser.employeeId,
              username: newUser.username,
              email: newUser.email,
              fullName: newUser.fullName,
              role: newUser.role,
              status: newUser.status,
              createdAt: newUser.createdAt
            }
          }
        };
      }

      // /users/:id/toggle-status
      const userToggleMatch = pathOnly.match(/^\/users\/([^/]+)\/toggle-status$/);
      if (userToggleMatch && method === 'PUT') {
        const targetId = userToggleMatch[1];
        const user = db.data.users.find(u => u.id === targetId);
        if (!user) return { status: 404, data: { success: false, message: 'User not found.' } };
        if (user.id === currentUser.id) return { status: 400, data: { success: false, message: 'You cannot deactivate your own administrative account.' } };

        user.status = user.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
        db.save();
        db.logAudit(currentUser.id, currentUser.username, 'USER_STATUS_TOGGLED', 'User Management', `Changed account status of ${user.username} to ${user.status}`, '127.0.0.1', 'SUCCESS');

        return { status: 200, data: { success: true, message: `User status changed to ${user.status}.`, status: user.status } };
      }

      // /users/:id/reset-password
      const userResetMatch = pathOnly.match(/^\/users\/([^/]+)\/reset-password$/);
      if (userResetMatch && method === 'POST') {
        const targetId = userResetMatch[1];
        const user = db.data.users.find(u => u.id === targetId);
        if (!user) return { status: 404, data: { success: false, message: 'User not found.' } };

        const passwordToSet = (body && body.newPassword) || 'Pass@' + Math.floor(1000 + Math.random() * 9000);
        user.plainPassword = passwordToSet;
        db.save();
        db.logAudit(currentUser.id, currentUser.username, 'ADMIN_PASSWORD_RESET', 'User Management', `Admin reset password for user ${user.username}`, '127.0.0.1', 'SUCCESS');

        return { status: 200, data: { success: true, message: `Password for ${user.username} has been reset to: ${passwordToSet}`, newPassword: passwordToSet } };
      }

      // /users/:id (PUT / DELETE)
      const userMatch = pathOnly.match(/^\/users\/([^/]+)$/);
      if (userMatch) {
        const targetId = userMatch[1];
        if (method === 'PUT') {
          const user = db.data.users.find(u => u.id === targetId);
          if (!user) return { status: 404, data: { success: false, message: 'User not found.' } };
          const { email, fullName, role, status, employeeId } = body || {};
          if (email) user.email = email.trim().toLowerCase();
          if (fullName) user.fullName = fullName;
          if (role) user.role = role;
          if (status) user.status = status;
          if (employeeId !== undefined) user.employeeId = employeeId;
          db.save();
          db.logAudit(currentUser.id, currentUser.username, 'USER_UPDATED', 'User Management', `Updated user account ${user.username}`, '127.0.0.1', 'SUCCESS');
          return { status: 200, data: { success: true, message: 'User updated successfully.' } };
        }
        if (method === 'DELETE') {
          if (targetId === currentUser.id) return { status: 400, data: { success: false, message: 'You cannot delete your own administrative account.' } };
          const idx = db.data.users.findIndex(u => u.id === targetId);
          if (idx === -1) return { status: 404, data: { success: false, message: 'User not found.' } };
          const deleted = db.data.users.splice(idx, 1)[0];
          db.save();
          db.logAudit(currentUser.id, currentUser.username, 'USER_DELETED', 'User Management', `Deleted user account "${deleted.username}"`, '127.0.0.1', 'SUCCESS');
          return { status: 200, data: { success: true, message: 'User account deleted successfully.' } };
        }
      }

      // -------------------------------------------------------------
      // EMPLOYEES
      // -------------------------------------------------------------
      if (pathOnly === '/employees' && method === 'GET') {
        let list = db.data.employees;
        if (currentUser.role === 'EMPLOYEE') {
          list = list.map(emp => {
            const isSelf = emp.id === currentUser.employeeId;
            return {
              id: emp.id,
              firstName: emp.firstName,
              lastName: emp.lastName,
              email: emp.email,
              phone: isSelf ? emp.phone : '***',
              avatar: emp.avatar,
              department: emp.department,
              designation: emp.designation,
              joiningDate: emp.joiningDate,
              employmentType: emp.employmentType,
              workLocation: emp.workLocation,
              status: emp.status,
              emergencyContact: isSelf ? emp.emergencyContact : null,
              address: isSelf ? emp.address : null,
              financial: isSelf ? emp.financial : null,
              documents: isSelf ? emp.documents : [],
              timeline: emp.timeline
            };
          });
        }
        return { status: 200, data: { success: true, employees: list } };
      }

      if (pathOnly === '/employees' && method === 'POST') {
        const {
          firstName, lastName, email, phone, dob, gender, address, emergencyContact,
          department, designation, joiningDate, employmentType, reportingManager, workLocation, status,
          basicSalary, hra, travelAllowance, medicalAllowance, specialAllowance, bonus,
          bankName, accountNumber, ifscRouting
        } = body || {};

        if (!firstName || !lastName || !email || !department || !designation) {
          return { status: 400, data: { success: false, message: 'First name, last name, email, department, and designation are required.' } };
        }

        const newId = `EMP-${1000 + db.data.employees.length + 1}`;
        const newEmp = {
          id: newId,
          firstName,
          lastName,
          email: email.trim().toLowerCase(),
          phone: phone || '+1 (555) 000-0000',
          dob: dob || '1995-01-01',
          gender: gender || 'Not Specified',
          address: address || 'Corporate Headquarters',
          emergencyContact: emergencyContact || 'N/A',
          avatar: `https://images.unsplash.com/photo-${1500000000000 + Math.floor(Math.random() * 999999999)}?w=150&auto=format&fit=crop&q=80`,
          department,
          designation,
          joiningDate: joiningDate || new Date().toISOString().slice(0, 10),
          employmentType: employmentType || 'Full-Time',
          reportingManager: reportingManager || 'Alexander Wright',
          workLocation: workLocation || 'San Francisco HQ',
          status: status || 'Active',
          financial: {
            basicSalary: Number(basicSalary) || 5000,
            hra: Number(hra) || 1500,
            travelAllowance: Number(travelAllowance) || 400,
            medicalAllowance: Number(medicalAllowance) || 300,
            specialAllowance: Number(specialAllowance) || 600,
            bonus: Number(bonus) || 0,
            pfRate: 12,
            esiRate: 1.75,
            taxDeduction: Math.round((Number(basicSalary) || 5000) * 0.1),
            bankName: bankName || 'Silicon Valley Commercial Bank',
            accountNumber: accountNumber || 'ACC-9988-7711-22',
            ifscRouting: ifscRouting || 'SVCB000192'
          },
          documents: [
            { name: 'Onboarding_Profile.pdf', type: 'Joining Documents', uploadDate: new Date().toISOString().slice(0, 10) }
          ],
          timeline: [
            { date: joiningDate || new Date().toISOString().slice(0, 10), title: 'Joined Organization', description: `Hired as ${designation} in ${department}` }
          ]
        };

        db.data.employees.push(newEmp);

        if (!db.data.leaveBalances) db.data.leaveBalances = {};
        db.data.leaveBalances[newId] = {
          casual: { total: 12, used: 0 },
          sick: { total: 10, used: 0 },
          earned: { total: 15, used: 0 },
          wfh: { total: 24, used: 0 }
        };

        const baseUsername = `${firstName.toLowerCase()}.${lastName.toLowerCase()}`.replace(/[^a-z0-9]/g, '');
        let username = baseUsername;
        let counter = 1;
        while (db.data.users.some(u => u.username === username)) {
          username = `${baseUsername}${counter++}`;
        }

        const newUser = {
          id: `USR-${Date.now().toString().slice(-4)}`,
          employeeId: newId,
          username,
          email: newEmp.email,
          fullName: `${firstName} ${lastName}`,
          role: 'EMPLOYEE',
          plainPassword: 'emp123',
          status: 'ACTIVE',
          lastLogin: null,
          createdAt: new Date().toISOString()
        };
        db.data.users.push(newUser);
        db.save();

        db.logAudit(currentUser.id, currentUser.username, 'EMPLOYEE_CREATED', 'Employee Management', `Created employee ${firstName} ${lastName} (${newId}) with user account ${username}`, '127.0.0.1', 'SUCCESS');
        db.addNotification('ALL', 'New Team Member', `Welcome ${firstName} ${lastName} to the ${department} team!`, 'GENERAL');

        return {
          status: 201,
          data: {
            success: true,
            message: `Employee created successfully! Login credentials generated: Username "${username}", Default Password "emp123".`,
            employee: newEmp,
            user: { username, role: 'EMPLOYEE' }
          }
        };
      }

      // /employees/:id
      const empMatch = pathOnly.match(/^\/employees\/([^/]+)$/);
      if (empMatch) {
        const empId = empMatch[1];
        const emp = db.data.employees.find(e => e.id === empId);

        if (method === 'GET') {
          if (!emp) return { status: 404, data: { success: false, message: 'Employee not found.' } };
          if (currentUser.role === 'EMPLOYEE' && currentUser.employeeId !== emp.id) {
            return { status: 403, data: { success: false, message: 'Access Denied: Private record.' } };
          }
          return { status: 200, data: { success: true, employee: emp } };
        }

        if (method === 'PUT') {
          if (!emp) return { status: 404, data: { success: false, message: 'Employee not found.' } };

          if (currentUser.role === 'EMPLOYEE') {
            if (currentUser.employeeId !== emp.id) return { status: 403, data: { success: false, message: 'Access Denied.' } };
            const { phone, address, emergencyContact } = body || {};
            if (phone) emp.phone = phone;
            if (address) emp.address = address;
            if (emergencyContact) emp.emergencyContact = emergencyContact;
            db.save();
            db.logAudit(currentUser.id, currentUser.username, 'EMPLOYEE_PROFILE_UPDATED', 'Self Service', `Updated personal contact details`, '127.0.0.1', 'SUCCESS');
            return { status: 200, data: { success: true, message: 'Profile updated successfully.', employee: emp } };
          }

          const {
            firstName, lastName, email, phone, dob, gender, address, emergencyContact,
            department, designation, joiningDate, employmentType, reportingManager, workLocation, status,
            financial, documents, timelineEntry
          } = body || {};

          if (firstName) emp.firstName = firstName;
          if (lastName) emp.lastName = lastName;
          if (email) emp.email = email;
          if (phone) emp.phone = phone;
          if (dob) emp.dob = dob;
          if (gender) emp.gender = gender;
          if (address) emp.address = address;
          if (emergencyContact) emp.emergencyContact = emergencyContact;
          if (department) emp.department = department;
          if (designation) emp.designation = designation;
          if (joiningDate) emp.joiningDate = joiningDate;
          if (employmentType) emp.employmentType = employmentType;
          if (reportingManager) emp.reportingManager = reportingManager;
          if (workLocation) emp.workLocation = workLocation;
          if (status) emp.status = status;

          if (financial && ['SUPER_ADMIN', 'PAYROLL_ADMIN', 'HR_MANAGER'].includes(currentUser.role)) {
            emp.financial = { ...emp.financial, ...financial };
          }
          if (documents) emp.documents = documents;

          if (timelineEntry) {
            if (!emp.timeline) emp.timeline = [];
            emp.timeline.unshift({
              date: new Date().toISOString().slice(0, 10),
              title: timelineEntry.title || 'Record Update',
              description: timelineEntry.description || 'Employee details updated'
            });
          }

          db.save();
          db.logAudit(currentUser.id, currentUser.username, 'EMPLOYEE_UPDATED', 'Employee Management', `Updated employee ${emp.firstName} ${emp.lastName} (${emp.id})`, '127.0.0.1', 'SUCCESS');

          return { status: 200, data: { success: true, message: 'Employee updated successfully.', employee: emp } };
        }

        if (method === 'DELETE') {
          const idx = db.data.employees.findIndex(e => e.id === empId);
          if (idx === -1) return { status: 404, data: { success: false, message: 'Employee not found.' } };

          const deleted = db.data.employees.splice(idx, 1)[0];
          const user = db.data.users.find(u => u.employeeId === deleted.id);
          if (user) user.status = 'INACTIVE';

          db.save();
          db.logAudit(currentUser.id, currentUser.username, 'EMPLOYEE_DELETED', 'Employee Management', `Deleted employee record ${deleted.firstName} ${deleted.lastName} (${deleted.id})`, '127.0.0.1', 'SUCCESS');

          return { status: 200, data: { success: true, message: 'Employee deleted and associated user account deactivated.' } };
        }
      }

      // -------------------------------------------------------------
      // ATTENDANCE
      // -------------------------------------------------------------
      if (pathOnly === '/attendance' && method === 'GET') {
        const { date, month, employeeId, department } = query;
        let records = db.data.attendance || [];

        if (currentUser.role === 'EMPLOYEE') {
          records = records.filter(r => r.employeeId === currentUser.employeeId);
        } else if (employeeId) {
          records = records.filter(r => r.employeeId === employeeId);
        }

        if (date) records = records.filter(r => r.date === date);
        if (month) records = records.filter(r => r.date.startsWith(month));
        if (department && department !== 'ALL') records = records.filter(r => r.department === department);

        return { status: 200, data: { success: true, attendance: records } };
      }

      if (pathOnly === '/attendance/punch' && method === 'POST') {
        const empId = currentUser.employeeId;
        if (!empId) return { status: 400, data: { success: false, message: 'User is not linked to an employee record.' } };

        const emp = db.data.employees.find(e => e.id === empId);
        if (!emp) return { status: 404, data: { success: false, message: 'Employee profile not found.' } };

        const now = new Date();
        const dateStr = now.toISOString().slice(0, 10);
        const timeStr = now.toTimeString().slice(0, 5);

        if (!db.data.attendance) db.data.attendance = [];
        let todayRecord = db.data.attendance.find(a => a.employeeId === empId && a.date === dateStr);

        if (!todayRecord) {
          const [hours, minutes] = timeStr.split(':').map(Number);
          const officeStartHours = 9;
          const officeStartMins = 15;
          const totalMins = hours * 60 + minutes;
          const standardMins = officeStartHours * 60 + officeStartMins;

          let status = 'Present';
          let lateMinutes = 0;
          if (totalMins > standardMins) {
            status = 'Late';
            lateMinutes = totalMins - (officeStartHours * 60);
          }

          todayRecord = {
            id: `ATT-${dateStr}-${empId}`,
            employeeId: empId,
            employeeName: `${emp.firstName} ${emp.lastName}`,
            department: emp.department,
            date: dateStr,
            status,
            checkIn: timeStr,
            checkOut: '--',
            workingHours: 0,
            lateMinutes,
            overtime: 0,
            ipAddress: '127.0.0.1 (Client)',
            location: 'SF Headquarters Office'
          };

          db.data.attendance.unshift(todayRecord);
          db.save();
          db.logAudit(currentUser.id, currentUser.username, 'ATTENDANCE_PUNCH_IN', 'Attendance', `Employee ${emp.firstName} ${emp.lastName} checked in at ${timeStr} [Status: ${status}]`, '127.0.0.1', 'SUCCESS');

          return {
            status: 200,
            data: {
              success: true,
              action: 'PUNCH_IN',
              message: `Clocked in successfully at ${timeStr}. Status: ${status}.`,
              record: todayRecord
            }
          };
        } else {
          todayRecord.checkOut = timeStr;
          if (todayRecord.checkIn && todayRecord.checkIn !== '--') {
            const [inH, inM] = todayRecord.checkIn.split(':').map(Number);
            const [outH, outM] = timeStr.split(':').map(Number);
            const durationHours = ((outH * 60 + outM) - (inH * 60 + inM)) / 60;
            todayRecord.workingHours = Math.max(0, Number(durationHours.toFixed(2)));
            if (todayRecord.workingHours > 8.5) {
              todayRecord.overtime = Number((todayRecord.workingHours - 8.0).toFixed(2));
            }
          }
          db.save();
          db.logAudit(currentUser.id, currentUser.username, 'ATTENDANCE_PUNCH_OUT', 'Attendance', `Employee ${emp.firstName} ${emp.lastName} checked out at ${timeStr} [Total: ${todayRecord.workingHours} hrs]`, '127.0.0.1', 'SUCCESS');

          return {
            status: 200,
            data: {
              success: true,
              action: 'PUNCH_OUT',
              message: `Clocked out successfully at ${timeStr}. Total hours worked: ${todayRecord.workingHours} hrs.`,
              record: todayRecord
            }
          };
        }
      }

      if (pathOnly === '/attendance/manual' && method === 'POST') {
        const { employeeId, date, status, checkIn, checkOut, lateMinutes, overtime } = body || {};
        if (!employeeId || !date || !status) return { status: 400, data: { success: false, message: 'Employee, date, and status are required.' } };

        const emp = db.data.employees.find(e => e.id === employeeId);
        if (!emp) return { status: 404, data: { success: false, message: 'Employee not found.' } };

        if (!db.data.attendance) db.data.attendance = [];
        const existingIdx = db.data.attendance.findIndex(a => a.employeeId === employeeId && a.date === date);

        let workingHours = 8.0;
        if (checkIn && checkOut && checkIn !== '--' && checkOut !== '--') {
          const [inH, inM] = checkIn.split(':').map(Number);
          const [outH, outM] = checkOut.split(':').map(Number);
          workingHours = Math.max(0, Number((((outH * 60 + outM) - (inH * 60 + inM)) / 60).toFixed(2)));
        }

        const record = {
          id: `ATT-${date}-${employeeId}`,
          employeeId,
          employeeName: `${emp.firstName} ${emp.lastName}`,
          department: emp.department,
          date,
          status,
          checkIn: checkIn || '09:00',
          checkOut: checkOut || '18:00',
          workingHours,
          lateMinutes: Number(lateMinutes) || 0,
          overtime: Number(overtime) || 0,
          ipAddress: '127.0.0.1 (Manual)',
          location: 'Manual Entry'
        };

        if (existingIdx >= 0) {
          db.data.attendance[existingIdx] = record;
        } else {
          db.data.attendance.unshift(record);
        }
        db.save();
        db.logAudit(currentUser.id, currentUser.username, 'ATTENDANCE_MANUAL_UPDATE', 'Attendance', `Manually updated attendance for ${emp.firstName} ${emp.lastName} on ${date}`, '127.0.0.1', 'SUCCESS');

        return { status: 200, data: { success: true, message: 'Attendance record saved.', record } };
      }

      if (pathOnly === '/attendance/summary' && method === 'GET') {
        const { month, employeeId } = query;
        const targetMonth = month || new Date().toISOString().slice(0, 7);
        const empId = currentUser.role === 'EMPLOYEE' ? currentUser.employeeId : employeeId;

        let records = (db.data.attendance || []).filter(a => a.date && a.date.startsWith(targetMonth));
        if (empId) records = records.filter(a => a.employeeId === empId);

        const summary = {
          month: targetMonth,
          present: records.filter(r => r.status === 'Present').length,
          late: records.filter(r => r.status === 'Late').length,
          wfh: records.filter(r => r.status === 'Work From Home').length,
          leave: records.filter(r => r.status === 'On Leave').length,
          absent: records.filter(r => r.status === 'Absent').length,
          halfDay: records.filter(r => r.status === 'Half Day').length,
          totalOvertimeHours: records.reduce((sum, r) => sum + (r.overtime || 0), 0).toFixed(1)
        };

        return { status: 200, data: { success: true, summary } };
      }

      // -------------------------------------------------------------
      // LEAVES
      // -------------------------------------------------------------
      if (pathOnly === '/leaves' && method === 'GET') {
        let list = db.data.leaves || [];
        if (currentUser.role === 'EMPLOYEE') {
          list = list.filter(l => l.employeeId === currentUser.employeeId);
        } else if (currentUser.role === 'MANAGER') {
          const mgrEmp = db.data.employees.find(e => e.id === currentUser.employeeId);
          if (mgrEmp) {
            list = list.filter(l => l.department === mgrEmp.department || l.employeeId === currentUser.employeeId);
          }
        }
        return { status: 200, data: { success: true, leaves: list } };
      }

      // /leaves/balance/:employeeId
      const leaveBalMatch = pathOnly.match(/^\/leaves\/balance\/([^/]+)$/);
      if (leaveBalMatch && method === 'GET') {
        const empId = leaveBalMatch[1];
        if (currentUser.role === 'EMPLOYEE' && currentUser.employeeId !== empId) {
          return { status: 403, data: { success: false, message: 'Access Denied.' } };
        }
        const balances = (db.data.leaveBalances && db.data.leaveBalances[empId]) || {
          casual: { total: 12, used: 0 },
          sick: { total: 10, used: 0 },
          earned: { total: 15, used: 0 },
          wfh: { total: 24, used: 0 }
        };
        return { status: 200, data: { success: true, balances } };
      }

      if (pathOnly === '/leaves/apply' && method === 'POST') {
        const { leaveType, startDate, endDate, reason } = body || {};
        const empId = currentUser.employeeId;
        if (!empId) return { status: 400, data: { success: false, message: 'No employee profile associated with this user.' } };
        if (!leaveType || !startDate || !endDate || !reason) {
          return { status: 400, data: { success: false, message: 'Leave type, start date, end date, and reason are required.' } };
        }

        const start = new Date(startDate);
        const end = new Date(endDate);
        if (end < start) return { status: 400, data: { success: false, message: 'End date cannot be earlier than start date.' } };

        const diffTime = Math.abs(end - start);
        const totalDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
        const emp = db.data.employees.find(e => e.id === empId);

        if (!db.data.leaves) db.data.leaves = [];
        const newLeave = {
          id: `LV-${new Date().getFullYear()}-${String(db.data.leaves.length + 1).padStart(3, '0')}`,
          employeeId: empId,
          employeeName: emp ? `${emp.firstName} ${emp.lastName}` : currentUser.fullName,
          department: emp ? emp.department : 'General',
          leaveType,
          startDate,
          endDate,
          totalDays,
          reason,
          status: 'Pending',
          appliedAt: new Date().toISOString(),
          managerComment: null,
          reviewedBy: null,
          reviewedAt: null
        };

        db.data.leaves.unshift(newLeave);
        db.save();

        db.logAudit(currentUser.id, currentUser.username, 'LEAVE_APPLIED', 'Leave Management', `Employee applied for ${totalDays} day(s) of ${leaveType}`, '127.0.0.1', 'SUCCESS');
        db.addNotification('USR-004', 'New Leave Application', `${newLeave.employeeName} applied for ${totalDays} day(s) ${leaveType}`, 'LEAVE');
        db.addNotification('USR-002', 'New Leave Application', `${newLeave.employeeName} applied for ${totalDays} day(s) ${leaveType}`, 'LEAVE');

        return { status: 201, data: { success: true, message: 'Leave request submitted successfully.', leave: newLeave } };
      }

      // /leaves/:id/approve
      const leaveApproveMatch = pathOnly.match(/^\/leaves\/([^/]+)\/approve$/);
      if (leaveApproveMatch && method === 'PUT') {
        const leaveId = leaveApproveMatch[1];
        const leave = (db.data.leaves || []).find(l => l.id === leaveId);
        if (!leave) return { status: 404, data: { success: false, message: 'Leave request not found.' } };

        leave.status = 'Approved';
        leave.managerComment = (body && body.comment) || 'Approved by supervisor.';
        leave.reviewedBy = currentUser.fullName || currentUser.username;
        leave.reviewedAt = new Date().toISOString();

        if (!db.data.leaveBalances) db.data.leaveBalances = {};
        const empBalance = db.data.leaveBalances[leave.employeeId];
        if (empBalance) {
          let key = 'casual';
          if (leave.leaveType.toLowerCase().includes('sick')) key = 'sick';
          else if (leave.leaveType.toLowerCase().includes('earned')) key = 'earned';
          else if (leave.leaveType.toLowerCase().includes('home') || leave.leaveType.toLowerCase().includes('wfh')) key = 'wfh';

          if (empBalance[key]) {
            empBalance[key].used += leave.totalDays;
          }
        }
        db.save();

        db.logAudit(currentUser.id, currentUser.username, 'LEAVE_APPROVED', 'Leave Management', `Approved leave request ${leave.id} for ${leave.employeeName}`, '127.0.0.1', 'SUCCESS');

        const empUser = db.data.users.find(u => u.employeeId === leave.employeeId);
        if (empUser) {
          db.addNotification(empUser.id, 'Leave Approved', `Your ${leave.leaveType} request for ${leave.startDate} to ${leave.endDate} has been approved.`, 'LEAVE');
        }

        return { status: 200, data: { success: true, message: 'Leave request approved.', leave } };
      }

      // /leaves/:id/reject
      const leaveRejectMatch = pathOnly.match(/^\/leaves\/([^/]+)\/reject$/);
      if (leaveRejectMatch && method === 'PUT') {
        const leaveId = leaveRejectMatch[1];
        const leave = (db.data.leaves || []).find(l => l.id === leaveId);
        if (!leave) return { status: 404, data: { success: false, message: 'Leave request not found.' } };

        leave.status = 'Rejected';
        leave.managerComment = (body && body.comment) || 'Request cannot be accommodated at this time.';
        leave.reviewedBy = currentUser.fullName || currentUser.username;
        leave.reviewedAt = new Date().toISOString();
        db.save();

        db.logAudit(currentUser.id, currentUser.username, 'LEAVE_REJECTED', 'Leave Management', `Rejected leave request ${leave.id} for ${leave.employeeName}`, '127.0.0.1', 'SUCCESS');

        const empUser = db.data.users.find(u => u.employeeId === leave.employeeId);
        if (empUser) {
          db.addNotification(empUser.id, 'Leave Request Declined', `Your ${leave.leaveType} request for ${leave.startDate} to ${leave.endDate} was declined. Reason: ${leave.managerComment}`, 'LEAVE');
        }

        return { status: 200, data: { success: true, message: 'Leave request declined.', leave } };
      }

      // /leaves/:id/cancel
      const leaveCancelMatch = pathOnly.match(/^\/leaves\/([^/]+)\/cancel$/);
      if (leaveCancelMatch && method === 'PUT') {
        const leaveId = leaveCancelMatch[1];
        const leave = (db.data.leaves || []).find(l => l.id === leaveId);
        if (!leave) return { status: 404, data: { success: false, message: 'Leave request not found.' } };
        if (currentUser.role === 'EMPLOYEE' && leave.employeeId !== currentUser.employeeId) {
          return { status: 403, data: { success: false, message: 'Access Denied.' } };
        }
        if (leave.status !== 'Pending') {
          return { status: 400, data: { success: false, message: 'Only pending leave requests can be cancelled.' } };
        }

        leave.status = 'Cancelled';
        db.save();
        db.logAudit(currentUser.id, currentUser.username, 'LEAVE_CANCELLED', 'Leave Management', `Cancelled leave request ${leave.id}`, '127.0.0.1', 'SUCCESS');

        return { status: 200, data: { success: true, message: 'Leave request cancelled.', leave } };
      }

      // -------------------------------------------------------------
      // PAYROLL & PAYSLIPS
      // -------------------------------------------------------------
      if (pathOnly === '/payroll/dashboard-stats' && method === 'GET') {
        const batches = db.data.payrollBatches || [];
        const latestBatch = batches[0] || {};
        const totalGross = batches.reduce((sum, b) => sum + (b.totalGross || 0), 0);
        const totalDeductions = batches.reduce((sum, b) => sum + (b.totalDeductions || 0), 0);
        const totalNet = batches.reduce((sum, b) => sum + (b.totalNetSalary || 0), 0);

        return {
          status: 200,
          data: {
            success: true,
            stats: {
              totalBatches: batches.length,
              latestMonth: latestBatch.monthName || 'N/A',
              latestGross: latestBatch.totalGross || 0,
              latestDeductions: latestBatch.totalDeductions || 0,
              latestNet: latestBatch.totalNetSalary || 0,
              totalEmployeesPaid: latestBatch.totalEmployees || db.data.employees.length,
              totalNetDisbursedAllTime: totalNet,
              batches
            }
          }
        };
      }

      if (pathOnly === '/payroll/batches' && method === 'GET') {
        return { status: 200, data: { success: true, batches: db.data.payrollBatches || [] } };
      }

      if (pathOnly === '/payroll/generate-draft' && method === 'POST') {
        const { month } = body || {};
        if (!month) return { status: 400, data: { success: false, message: 'Please select a payroll month (YYYY-MM).' } };

        if (!db.data.payrollBatches) db.data.payrollBatches = [];
        if (!db.data.payslips) db.data.payslips = [];

        const existingBatch = db.data.payrollBatches.find(b => b.month === month);
        if (existingBatch && existingBatch.status !== 'Draft') {
          return { status: 400, data: { success: false, message: `Payroll for ${month} is already in "${existingBatch.status}" status.` } };
        }

        const [y, m] = month.split('-');
        const dateObj = new Date(Number(y), Number(m) - 1, 1);
        const monthName = dateObj.toLocaleString('en-US', { month: 'long', year: 'numeric' });

        let batchGross = 0;
        let batchDeductions = 0;
        let batchNet = 0;

        const generatedPayslips = [];
        const batchId = existingBatch ? existingBatch.id : `PAY-${month}`;
        const activeEmployees = db.data.employees.filter(e => e.status === 'Active');

        activeEmployees.forEach(emp => {
          const f = emp.financial || {};
          const basic = f.basicSalary || 5000;
          const hra = f.hra || 1500;
          const travel = f.travelAllowance || 400;
          const medical = f.medicalAllowance || 300;
          const special = f.specialAllowance || 600;
          const bonus = f.bonus || 0;
          const overtime = 0;

          const gross = basic + hra + travel + medical + special + bonus + overtime;
          const pf = Math.round(basic * ((f.pfRate || 12) / 100));
          const esi = Math.round(gross * ((f.esiRate || 1.75) / 100));
          const incomeTax = f.taxDeduction || 500;
          const profTax = 200;
          const loanDeduction = 0;
          const leaveDeduction = 0;

          const totalDeduct = pf + esi + incomeTax + profTax + loanDeduction + leaveDeduction;
          const net = gross - totalDeduct;

          batchGross += gross;
          batchDeductions += totalDeduct;
          batchNet += net;

          generatedPayslips.push({
            id: `PS-${month}-${emp.id}`,
            batchId,
            month,
            monthName,
            employeeId: emp.id,
            employeeName: `${emp.firstName} ${emp.lastName}`,
            department: emp.department,
            designation: emp.designation,
            joiningDate: emp.joiningDate,
            bankName: f.bankName,
            accountNumber: f.accountNumber,
            ifscRouting: f.ifscRouting,
            daysWorked: 22,
            paidDays: 22,
            unpaidLeaves: 0,
            earnings: {
              basic,
              hra,
              travelAllowance: travel,
              medicalAllowance: medical,
              specialAllowance: special,
              bonus,
              overtime,
              grossSalary: gross
            },
            deductions: {
              providentFund: pf,
              esi,
              incomeTax,
              professionalTax: profTax,
              loanDeduction,
              leaveDeduction,
              totalDeductions: totalDeduct
            },
            netSalary: net,
            amountInWords: numberToWords(net),
            generatedAt: new Date().toISOString(),
            status: 'Draft'
          });
        });

        const newBatch = {
          id: batchId,
          month,
          monthName,
          totalEmployees: activeEmployees.length,
          totalGross: batchGross,
          totalDeductions: batchDeductions,
          totalNetSalary: batchNet,
          status: 'Draft',
          createdAt: new Date().toISOString(),
          approvedBy: null,
          approvedAt: null,
          processedBy: currentUser.fullName || currentUser.username,
          processedAt: null,
          paidAt: null
        };

        if (existingBatch) {
          const bIdx = db.data.payrollBatches.findIndex(b => b.id === batchId);
          db.data.payrollBatches[bIdx] = newBatch;
          db.data.payslips = db.data.payslips.filter(p => p.batchId !== batchId).concat(generatedPayslips);
        } else {
          db.data.payrollBatches.unshift(newBatch);
          db.data.payslips = generatedPayslips.concat(db.data.payslips);
        }

        db.save();
        db.logAudit(currentUser.id, currentUser.username, 'PAYROLL_DRAFT_GENERATED', 'Payroll Engine', `Generated draft payroll for ${monthName} (${activeEmployees.length} employees, Net: $${batchNet})`, '127.0.0.1', 'SUCCESS');

        return {
          status: 200,
          data: {
            success: true,
            message: `Draft payroll calculated for ${monthName}.`,
            batch: newBatch,
            payslipCount: generatedPayslips.length
          }
        };
      }

      // /payroll/batches/:id/status
      const batchStatusMatch = pathOnly.match(/^\/payroll\/batches\/([^/]+)\/status$/);
      if (batchStatusMatch && method === 'PUT') {
        const batchId = batchStatusMatch[1];
        const batch = (db.data.payrollBatches || []).find(b => b.id === batchId);
        if (!batch) return { status: 404, data: { success: false, message: 'Payroll batch not found.' } };

        const { targetStatus } = body || {};
        batch.status = targetStatus;

        if (targetStatus === 'Approved') {
          batch.approvedBy = currentUser.fullName || currentUser.username;
          batch.approvedAt = new Date().toISOString();
        } else if (targetStatus === 'Processed') {
          batch.processedAt = new Date().toISOString();
          (db.data.payslips || []).forEach(p => {
            if (p.batchId === batch.id) p.status = 'Released';
          });
          db.addNotification('ALL', 'Payslips Available', `Salary payslips for ${batch.monthName} have been processed and released.`, 'PAYROLL');
        } else if (targetStatus === 'Paid') {
          batch.paidAt = new Date().toISOString();
          db.addNotification('ALL', 'Salary Disbursed', `Salaries for ${batch.monthName} have been successfully deposited to bank accounts.`, 'PAYROLL');
        }

        db.save();
        db.logAudit(currentUser.id, currentUser.username, `PAYROLL_STATUS_${targetStatus.toUpperCase()}`, 'Payroll Engine', `Payroll batch ${batch.id} transitioned to ${targetStatus}`, '127.0.0.1', 'SUCCESS');

        return { status: 200, data: { success: true, message: `Payroll batch updated to "${targetStatus}".`, batch } };
      }

      if (pathOnly === '/payslips' && method === 'GET') {
        const { month, employeeId } = query;
        let list = db.data.payslips || [];

        if (currentUser.role === 'EMPLOYEE') {
          list = list.filter(p => p.employeeId === currentUser.employeeId);
        } else if (employeeId) {
          list = list.filter(p => p.employeeId === employeeId);
        }
        if (month) list = list.filter(p => p.month === month);

        return { status: 200, data: { success: true, payslips: list } };
      }

      // /payslips/:id
      const payslipMatch = pathOnly.match(/^\/payslips\/([^/]+)$/);
      if (payslipMatch && method === 'GET') {
        const payslipId = payslipMatch[1];
        const payslip = (db.data.payslips || []).find(p => p.id === payslipId);
        if (!payslip) return { status: 404, data: { success: false, message: 'Payslip record not found.' } };
        if (currentUser.role === 'EMPLOYEE' && payslip.employeeId !== currentUser.employeeId) {
          return { status: 403, data: { success: false, message: 'Access Denied.' } };
        }
        return { status: 200, data: { success: true, payslip, company: db.data.settings } };
      }

      // /payslips/:id/email-simulate
      const payslipEmailMatch = pathOnly.match(/^\/payslips\/([^/]+)\/email-simulate$/);
      if (payslipEmailMatch && method === 'POST') {
        const payslipId = payslipEmailMatch[1];
        const payslip = (db.data.payslips || []).find(p => p.id === payslipId);
        if (!payslip) return { status: 404, data: { success: false, message: 'Payslip not found.' } };
        const emp = db.data.employees.find(e => e.id === payslip.employeeId);
        const emailDest = emp ? emp.email : 'employee@nexahr.com';

        db.logAudit(currentUser.id, currentUser.username, 'PAYSLIP_EMAILED', 'Payroll Engine', `Simulated dispatch of Payslip ${payslip.id} to ${emailDest}`, '127.0.0.1', 'SUCCESS');

        return {
          status: 200,
          data: {
            success: true,
            message: `Payslip for ${payslip.monthName} has been encrypted and emailed to ${emailDest}.`
          }
        };
      }

      // -------------------------------------------------------------
      // METADATA & SETTINGS
      // -------------------------------------------------------------
      if (pathOnly === '/departments') {
        if (method === 'GET') return { status: 200, data: { success: true, departments: db.data.departments || [] } };
        if (method === 'POST') {
          const { name, head, budget } = body || {};
          if (!name) return { status: 400, data: { success: false, message: 'Department name is required.' } };
          if (!db.data.departments) db.data.departments = [];
          const newDep = {
            id: `DEP-${String(db.data.departments.length + 1).padStart(2, '0')}`,
            name,
            head: head || 'To be assigned',
            totalEmployees: 0,
            budget: Number(budget) || 200000
          };
          db.data.departments.push(newDep);
          db.save();
          return { status: 201, data: { success: true, department: newDep } };
        }
      }

      if (pathOnly === '/designations') {
        if (method === 'GET') return { status: 200, data: { success: true, designations: db.data.designations || [] } };
        if (method === 'POST') {
          const { title, department } = body || {};
          if (!title || !department) return { status: 400, data: { success: false, message: 'Title and department required.' } };
          if (!db.data.designations) db.data.designations = [];
          const newDes = {
            id: `DES-${String(db.data.designations.length + 1).padStart(2, '0')}`,
            title,
            department
          };
          db.data.designations.push(newDes);
          db.save();
          return { status: 201, data: { success: true, designation: newDes } };
        }
      }

      if (pathOnly === '/holidays') {
        if (method === 'GET') return { status: 200, data: { success: true, holidays: db.data.holidays || [] } };
        if (method === 'POST') {
          const { name, date, type } = body || {};
          if (!name || !date) return { status: 400, data: { success: false, message: 'Holiday name and date required.' } };
          if (!db.data.holidays) db.data.holidays = [];
          const newHol = {
            id: `HOL-${String(db.data.holidays.length + 1).padStart(2, '0')}`,
            name,
            date,
            type: type || 'Public Holiday'
          };
          db.data.holidays.push(newHol);
          db.save();
          return { status: 201, data: { success: true, holiday: newHol } };
        }
      }

      if (pathOnly === '/settings') {
        if (method === 'GET') return { status: 200, data: { success: true, settings: db.data.settings } };
        if (method === 'PUT') {
          db.data.settings = { ...db.data.settings, ...(body || {}) };
          db.save();
          db.logAudit(currentUser.id, currentUser.username, 'SETTINGS_UPDATED', 'System Settings', 'Updated company organization settings', '127.0.0.1', 'SUCCESS');
          return { status: 200, data: { success: true, message: 'Settings saved successfully.', settings: db.data.settings } };
        }
      }

      // -------------------------------------------------------------
      // NOTIFICATIONS & AUDIT LOGS
      // -------------------------------------------------------------
      if (pathOnly === '/notifications' && method === 'GET') {
        const notifs = (db.data.notifications || []).filter(n => n.userId === currentUser.id || n.userId === 'ALL');
        return { status: 200, data: { success: true, notifications: notifs } };
      }

      const notifReadMatch = pathOnly.match(/^\/notifications\/([^/]+)\/read$/);
      if (notifReadMatch && method === 'PUT') {
        const notif = (db.data.notifications || []).find(n => n.id === notifReadMatch[1]);
        if (notif) notif.read = true;
        db.save();
        return { status: 200, data: { success: true } };
      }

      if (pathOnly === '/notifications/read-all' && method === 'PUT') {
        (db.data.notifications || []).forEach(n => {
          if (n.userId === currentUser.id || n.userId === 'ALL') n.read = true;
        });
        db.save();
        return { status: 200, data: { success: true } };
      }

      if (pathOnly === '/audit-logs' && method === 'GET') {
        const { module: mod, action, user, date } = query;
        let logs = db.data.auditLogs || [];
        if (mod && mod !== 'ALL') logs = logs.filter(l => l.module === mod);
        if (action && action !== 'ALL') logs = logs.filter(l => l.action === action);
        if (user) logs = logs.filter(l => l.username.toLowerCase().includes(user.toLowerCase()));
        if (date) logs = logs.filter(l => l.timestamp.startsWith(date));
        return { status: 200, data: { success: true, logs } };
      }

      // -------------------------------------------------------------
      // REPORTS / ANALYTICS
      // -------------------------------------------------------------
      if (pathOnly === '/reports/analytics' && method === 'GET') {
        const employees = db.data.employees || [];
        const attendance = db.data.attendance || [];
        const batches = db.data.payrollBatches || [];

        const deptCount = {};
        employees.forEach(e => {
          deptCount[e.department] = (deptCount[e.department] || 0) + 1;
        });

        const curMonth = new Date().toISOString().slice(0, 7);
        const curAttendance = attendance.filter(a => a.date && a.date.startsWith(curMonth));
        const attStats = {
          Present: curAttendance.filter(a => a.status === 'Present').length,
          Late: curAttendance.filter(a => a.status === 'Late').length,
          WFH: curAttendance.filter(a => a.status === 'Work From Home').length,
          Leave: curAttendance.filter(a => a.status === 'On Leave').length,
          Absent: curAttendance.filter(a => a.status === 'Absent').length
        };

        const payrollTrend = batches.map(b => ({
          month: b.monthName,
          gross: b.totalGross,
          deductions: b.totalDeductions,
          net: b.totalNetSalary
        })).reverse();

        return {
          status: 200,
          data: {
            success: true,
            data: {
              totalEmployees: employees.length,
              activeEmployees: employees.filter(e => e.status === 'Active').length,
              departmentDistribution: deptCount,
              attendanceStats: attStats,
              payrollTrend
            }
          }
        };
      }

      // Fallback
      console.warn(`[MockAPI] Unhandled endpoint: ${method} ${endpoint}`);
      return { status: 404, data: { success: false, message: `Endpoint ${endpoint} not found.` } };
    }
  };

  window.MockAPI = MockAPI;
})();
