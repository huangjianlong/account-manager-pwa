/**
 * 账号详情视图
 */
/* eslint-disable no-unused-vars */
var AccountDetailView = (function () {
  'use strict';

  var currentAccountId = null;
  var currentPassword = '';
  var passwordVisible = false;

  function formatDate(iso) {
    if (!iso) return '-';
    try {
      var d = new Date(iso);
      return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0') +
        ' ' + String(d.getHours()).padStart(2,'0') + ':' + String(d.getMinutes()).padStart(2,'0') + ':' + String(d.getSeconds()).padStart(2,'0');
    } catch (e) { return iso; }
  }

  function renderCategories(cats) {
    var c = document.getElementById('detail-categories'); if (!c) return; c.innerHTML = '';
    if (!cats || cats.length === 0) { c.textContent = '-'; return; }
    cats.forEach(function (cat) { var t = document.createElement('span'); t.className = 'category-tag'; t.textContent = cat; c.appendChild(t); });
  }

  function resetPasswordDisplay() {
    passwordVisible = false;
    var el = document.getElementById('detail-password');
    if (el) { el.textContent = '●●●●●●●●'; el.classList.add('password-masked'); }
    var btn = document.getElementById('btn-toggle-detail-password');
    if (btn) btn.textContent = '👁';
  }

  function togglePassword() {
    var el = document.getElementById('detail-password');
    var btn = document.getElementById('btn-toggle-detail-password');
    if (!el) return;
    passwordVisible = !passwordVisible;
    if (passwordVisible) { el.textContent = currentPassword; el.classList.remove('password-masked'); if (btn) btn.textContent = '🙈'; }
    else { el.textContent = '●●●●●●●●'; el.classList.add('password-masked'); if (btn) btn.textContent = '👁'; }
  }

  async function copyPassword() {
    if (!currentPassword) return;
    try { await navigator.clipboard.writeText(currentPassword); App.showMessage('密码已复制到剪贴板', 'success'); }
    catch (err) { App.showMessage('复制失败', 'error'); }
  }

  async function loadDetail(id) {
    currentAccountId = id; currentPassword = ''; resetPasswordDisplay();
    try {
      var account = await Store.getAccountDetail(id);
      document.getElementById('detail-platform').textContent = account.platform || '';
      document.getElementById('detail-username').textContent = account.username || '';
      document.getElementById('detail-notes').textContent = account.notes || '-';
      document.getElementById('detail-created').textContent = formatDate(account.createdAt);
      document.getElementById('detail-updated').textContent = formatDate(account.updatedAt);
      currentPassword = account.password || '';
      renderCategories(account.categories);
    } catch (err) { App.showMessage(err.message || '加载账号详情失败', 'error'); }
  }

  function handleEdit() {
    if (!currentAccountId) return;
    App.showView('account-form'); AccountFormView.loadForEdit(currentAccountId);
  }

  async function handleDelete() {
    if (!currentAccountId) return;
    if (!confirm('确定要删除这条账号记录吗？此操作不可撤销。')) return;
    try {
      await Store.deleteAccount(currentAccountId);
      App.showMessage('账号已删除', 'success');
      currentAccountId = null; currentPassword = '';
      App.showView('account-list'); AccountListView.loadAccounts();
    } catch (err) { App.showMessage(err.message || '删除失败', 'error'); }
  }

  document.addEventListener('DOMContentLoaded', function () {
    var tb = document.getElementById('btn-toggle-detail-password'); if (tb) tb.addEventListener('click', togglePassword);
    var cb = document.getElementById('btn-copy-password'); if (cb) cb.addEventListener('click', copyPassword);
    var eb = document.getElementById('btn-edit-account'); if (eb) eb.addEventListener('click', handleEdit);
    var db = document.getElementById('btn-delete-account'); if (db) db.addEventListener('click', handleDelete);
  });

  return { loadDetail: loadDetail };
})();
