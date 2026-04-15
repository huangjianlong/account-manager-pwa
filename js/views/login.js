/**
 * 登录与设置主密码视图
 */
(function () {
  'use strict';

  var MIN_PASSWORD_LENGTH = 6;

  async function handleLogin(e) {
    e.preventDefault();
    var input = document.getElementById('login-password');
    var password = input ? input.value : '';
    if (!password) { App.showMessage('请输入主密码', 'error'); return; }
    var btn = document.getElementById('btn-login');
    if (btn) btn.disabled = true;
    try {
      await Store.login(password);
      if (input) input.value = '';
      App.showView('account-list');
      if (typeof AccountListView !== 'undefined') AccountListView.loadAccounts();
    } catch (err) {
      App.showMessage('密码错误', 'error');
      if (input) { input.value = ''; input.focus(); }
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  async function handleSetup(e) {
    e.preventDefault();
    var pwInput = document.getElementById('setup-password');
    var cfInput = document.getElementById('setup-password-confirm');
    var pw = pwInput ? pwInput.value : '';
    var cf = cfInput ? cfInput.value : '';
    if (pw.length < MIN_PASSWORD_LENGTH) { App.showMessage('密码长度不能少于' + MIN_PASSWORD_LENGTH + '个字符', 'error'); return; }
    if (pw !== cf) { App.showMessage('两次输入的密码不一致', 'error'); if (cfInput) { cfInput.value = ''; cfInput.focus(); } return; }
    var btn = document.getElementById('btn-setup');
    if (btn) btn.disabled = true;
    try {
      await Store.setup(pw);
      if (pwInput) pwInput.value = '';
      if (cfInput) cfInput.value = '';
      App.showMessage('主密码设置成功', 'success');
      App.showView('account-list');
      if (typeof AccountListView !== 'undefined') AccountListView.loadAccounts();
    } catch (err) {
      App.showMessage(err.message || '设置主密码失败', 'error');
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  document.addEventListener('DOMContentLoaded', function () {
    var fl = document.getElementById('form-login');
    if (fl) fl.addEventListener('submit', handleLogin);
    var fs = document.getElementById('form-setup');
    if (fs) fs.addEventListener('submit', handleSetup);
  });
})();
