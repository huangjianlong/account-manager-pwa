/**
 * 应用入口 - 视图路由、消息提示、初始化
 */
/* eslint-disable no-unused-vars */
var App = (function () {
  'use strict';

  var VIEW_NAMES = ['login', 'account-list', 'account-detail', 'account-form', 'settings'];
  var VIEWS_WITH_HEADER = ['account-list', 'account-detail', 'account-form', 'settings'];
  var VIEWS_WITH_BACK = ['account-detail', 'account-form', 'settings'];
  var currentView = null;
  var viewHistory = [];

  function showView(viewName) {
    if (VIEW_NAMES.indexOf(viewName) === -1) return;
    if (currentView && currentView !== viewName) viewHistory.push(currentView);
    VIEW_NAMES.forEach(function (name) {
      var el = document.getElementById('view-' + name);
      if (!el) return;
      if (name === viewName) { el.classList.remove('view-hidden'); el.classList.add('view-active'); }
      else { el.classList.remove('view-active'); el.classList.add('view-hidden'); }
    });
    currentView = viewName;
    var header = document.getElementById('app-header');
    if (header) header.style.display = VIEWS_WITH_HEADER.indexOf(viewName) !== -1 ? '' : 'none';
    var btnBack = document.getElementById('btn-back');
    if (btnBack) btnBack.style.display = VIEWS_WITH_BACK.indexOf(viewName) !== -1 ? '' : 'none';
  }

  function goBack() {
    var prev = viewHistory.pop();
    if (prev) { currentView = null; showView(prev); }
    else showView('account-list');
  }

  function showMessage(text, type) {
    type = type || 'error';
    var container = document.getElementById('message-container');
    if (!container) return;
    var msg = document.createElement('div');
    msg.className = 'message message-' + type;
    msg.setAttribute('role', 'alert');
    var span = document.createElement('span');
    span.textContent = text;
    msg.appendChild(span);
    var closeBtn = document.createElement('button');
    closeBtn.className = 'message-close';
    closeBtn.setAttribute('aria-label', '关闭提示');
    closeBtn.textContent = '×';
    closeBtn.addEventListener('click', function () { if (msg.parentNode) msg.parentNode.removeChild(msg); });
    msg.appendChild(closeBtn);
    container.appendChild(msg);
    setTimeout(function () { if (msg.parentNode) msg.parentNode.removeChild(msg); }, 3000);
  }

  async function init() {
    try {
      var initialized = await Store.isInitialized();
      if (!initialized) {
        var fl = document.getElementById('form-login');
        var fs = document.getElementById('form-setup');
        var lt = document.getElementById('login-title');
        var ls = document.getElementById('login-subtitle');
        if (fl) fl.style.display = 'none';
        if (fs) fs.style.display = '';
        if (lt) lt.textContent = '🔐 欢迎使用账号管理器';
        if (ls) ls.textContent = '请设置一个主密码来保护您的数据';
        showView('login');
      } else {
        var fl2 = document.getElementById('form-login');
        var fs2 = document.getElementById('form-setup');
        var lt2 = document.getElementById('login-title');
        var ls2 = document.getElementById('login-subtitle');
        if (fl2) fl2.style.display = '';
        if (fs2) fs2.style.display = 'none';
        if (lt2) lt2.textContent = '🔐 账号管理器';
        if (ls2) ls2.textContent = '请输入主密码以解锁';
        showView('login');
      }
    } catch (err) {
      showMessage('初始化失败: ' + err.message, 'error');
      showView('login');
    }
  }

  function bindGlobalNav() {
    var btnBack = document.getElementById('btn-back');
    if (btnBack) btnBack.addEventListener('click', goBack);
    var btnSettings = document.getElementById('btn-settings');
    if (btnSettings) btnSettings.addEventListener('click', function () { showView('settings'); });
    document.addEventListener('click', function (e) {
      var toggle = e.target.closest('.btn-toggle-password');
      if (!toggle) return;
      var targetId = toggle.getAttribute('data-target');
      if (!targetId) return;
      var input = document.getElementById(targetId);
      if (!input) return;
      if (input.type === 'password') { input.type = 'text'; toggle.textContent = '🙈'; }
      else { input.type = 'password'; toggle.textContent = '👁'; }
    });
  }

  document.addEventListener('DOMContentLoaded', function () { bindGlobalNav(); init(); });

  return {
    showView: showView,
    showMessage: showMessage,
    init: init,
    goBack: goBack,
    getCurrentView: function () { return currentView; },
  };
})();
