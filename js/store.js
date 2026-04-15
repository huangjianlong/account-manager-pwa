/**
 * IndexedDB 存储层
 * 替代 Node.js 的 JSON 文件存储，数据持久化在浏览器中
 */
/* eslint-disable no-unused-vars */
var Store = (function () {
  'use strict';

  var DB_NAME = 'AccountManagerDB';
  var DB_VERSION = 1;
  var STORE_ACCOUNTS = 'accounts';
  var STORE_META = 'meta';
  var db = null;

  /** 会话状态 */
  var session = {
    masterPassword: null,
    isAuthenticated: false,
  };

  function open() {
    return new Promise(function (resolve, reject) {
      if (db) { resolve(db); return; }
      var req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = function (e) {
        var d = e.target.result;
        if (!d.objectStoreNames.contains(STORE_ACCOUNTS)) {
          d.createObjectStore(STORE_ACCOUNTS, { keyPath: 'id' });
        }
        if (!d.objectStoreNames.contains(STORE_META)) {
          d.createObjectStore(STORE_META, { keyPath: 'key' });
        }
      };
      req.onsuccess = function (e) { db = e.target.result; resolve(db); };
      req.onerror = function () { reject(new Error('无法打开数据库')); };
    });
  }

  function tx(storeName, mode) {
    return db.transaction(storeName, mode).objectStore(storeName);
  }

  function reqToPromise(req) {
    return new Promise(function (resolve, reject) {
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error); };
    });
  }

  // ---- Meta ----
  async function getMeta(key) {
    await open();
    return reqToPromise(tx(STORE_META, 'readonly').get(key));
  }

  async function setMeta(key, value) {
    await open();
    return reqToPromise(tx(STORE_META, 'readwrite').put({ key: key, value: value }));
  }

  // ---- Auth ----
  async function isInitialized() {
    var row = await getMeta('masterPasswordHash');
    return !!row;
  }

  async function setup(masterPassword) {
    if (await isInitialized()) throw new Error('主密码已设置');
    var hashed = await Crypto.hashPassword(masterPassword);
    await setMeta('masterPasswordHash', hashed);
    session.masterPassword = masterPassword;
    session.isAuthenticated = true;
  }

  async function login(masterPassword) {
    var row = await getMeta('masterPasswordHash');
    if (!row) throw new Error('未初始化');
    var ok = await Crypto.verifyPassword(masterPassword, row.value);
    if (!ok) throw new Error('密码错误');
    session.masterPassword = masterPassword;
    session.isAuthenticated = true;
  }

  function logout() {
    session.masterPassword = null;
    session.isAuthenticated = false;
  }

  function requireAuth() {
    if (!session.isAuthenticated) throw new Error('未登录');
  }

  // ---- Accounts CRUD ----
  async function getAllAccounts() {
    await open();
    return reqToPromise(tx(STORE_ACCOUNTS, 'readonly').getAll());
  }

  async function getAccount(id) {
    await open();
    return reqToPromise(tx(STORE_ACCOUNTS, 'readonly').get(id));
  }

  async function putAccount(account) {
    await open();
    return reqToPromise(tx(STORE_ACCOUNTS, 'readwrite').put(account));
  }

  async function deleteAccountById(id) {
    await open();
    return reqToPromise(tx(STORE_ACCOUNTS, 'readwrite').delete(id));
  }

  function generateId() {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
      var r = Math.random() * 16 | 0;
      return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
    });
  }

  // ---- 业务接口 ----
  async function listAccounts(params) {
    requireAuth();
    var all = await getAllAccounts();
    var accounts = all.map(function (a) {
      return { id: a.id, platform: a.platform, username: a.username, categories: a.categories };
    });
    if (params && params.platform) {
      accounts = accounts.filter(function (a) { return a.platform === params.platform; });
    }
    if (params && params.category) {
      accounts = accounts.filter(function (a) { return a.categories && a.categories.indexOf(params.category) !== -1; });
    }
    if (params && params.keyword) {
      var kw = params.keyword.toLowerCase();
      accounts = accounts.filter(function (a) {
        return (a.platform && a.platform.toLowerCase().indexOf(kw) !== -1) ||
               (a.username && a.username.toLowerCase().indexOf(kw) !== -1);
      });
    }
    return accounts;
  }

  async function getAccountDetail(id) {
    requireAuth();
    var account = await getAccount(id);
    if (!account) throw new Error('账号不存在');
    var password = await Crypto.decrypt(account.encryptedPassword, session.masterPassword);
    return {
      id: account.id,
      platform: account.platform,
      username: account.username,
      password: password,
      categories: account.categories,
      notes: account.notes,
      createdAt: account.createdAt,
      updatedAt: account.updatedAt,
    };
  }

  async function addAccount(data) {
    requireAuth();
    var now = new Date().toISOString();
    var encrypted = await Crypto.encrypt(data.password, session.masterPassword);
    var account = {
      id: generateId(),
      platform: data.platform,
      username: data.username,
      encryptedPassword: encrypted,
      categories: data.categories || [],
      notes: data.notes || '',
      createdAt: now,
      updatedAt: now,
    };
    await putAccount(account);
    return account;
  }

  async function updateAccount(id, data) {
    requireAuth();
    var account = await getAccount(id);
    if (!account) throw new Error('账号不存在');
    account.platform = data.platform || account.platform;
    account.username = data.username || account.username;
    account.categories = data.categories !== undefined ? data.categories : account.categories;
    account.notes = data.notes !== undefined ? data.notes : account.notes;
    if (data.password) {
      account.encryptedPassword = await Crypto.encrypt(data.password, session.masterPassword);
    }
    account.updatedAt = new Date().toISOString();
    await putAccount(account);
    return account;
  }

  async function deleteAccount(id) {
    requireAuth();
    var account = await getAccount(id);
    if (!account) throw new Error('账号不存在');
    await deleteAccountById(id);
  }

  async function isDuplicate(platform, username) {
    var all = await getAllAccounts();
    return all.some(function (a) { return a.platform === platform && a.username === username; });
  }

  // ---- 修改主密码 ----
  async function changePassword(currentPassword, newPassword) {
    requireAuth();
    var row = await getMeta('masterPasswordHash');
    var ok = await Crypto.verifyPassword(currentPassword, row.value);
    if (!ok) throw new Error('当前密码错误');
    var all = await getAllAccounts();
    for (var i = 0; i < all.length; i++) {
      var a = all[i];
      var plain = await Crypto.decrypt(a.encryptedPassword, currentPassword);
      a.encryptedPassword = await Crypto.encrypt(plain, newPassword);
      a.updatedAt = new Date().toISOString();
      await putAccount(a);
    }
    var newHash = await Crypto.hashPassword(newPassword);
    await setMeta('masterPasswordHash', newHash);
    session.masterPassword = newPassword;
  }

  // ---- 导出/导入 ----
  async function exportData() {
    requireAuth();
    var all = await getAllAccounts();
    var blob = new Blob([JSON.stringify({ accounts: all, exportedAt: new Date().toISOString() }, null, 2)], { type: 'application/json' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'accounts-export-' + new Date().toISOString().slice(0, 10) + '.json';
    a.click();
    URL.revokeObjectURL(url);
  }

  async function importData(file) {
    requireAuth();
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = async function (e) {
        try {
          var data = JSON.parse(e.target.result);
          var importAccounts = data.accounts || [];
          var imported = 0;
          var skipped = 0;
          for (var i = 0; i < importAccounts.length; i++) {
            var a = importAccounts[i];
            var existing = await getAccount(a.id);
            if (existing) {
              skipped++;
            } else {
              await putAccount(a);
              imported++;
            }
          }
          resolve({ imported: imported, skipped: skipped });
        } catch (err) {
          reject(new Error('导入文件格式错误'));
        }
      };
      reader.onerror = function () { reject(new Error('读取文件失败')); };
      reader.readAsText(file);
    });
  }

  return {
    isInitialized: isInitialized,
    setup: setup,
    login: login,
    logout: logout,
    listAccounts: listAccounts,
    getAccountDetail: getAccountDetail,
    addAccount: addAccount,
    updateAccount: updateAccount,
    deleteAccount: deleteAccount,
    isDuplicate: isDuplicate,
    changePassword: changePassword,
    exportData: exportData,
    importData: importData,
    getSession: function () { return session; },
  };
})();
