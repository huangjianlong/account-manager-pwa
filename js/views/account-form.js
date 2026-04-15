/**
 * 添加/编辑账号表单视图
 */
/* eslint-disable no-unused-vars */
var AccountFormView = (function () {
  'use strict';

  var formMode = 'add';

  function parseCategories(str) {
    if (!str || !str.trim()) return [];
    var seen = {}; var result = [];
    str.split(',').forEach(function (item) {
      var t = item.trim();
      if (t && !seen[t]) { seen[t] = true; result.push(t); }
    });
    return result;
  }

  function resetForm() {
    formMode = 'add';
    var title = document.getElementById('form-title'); if (title) title.textContent = '添加账号';
    var form = document.getElementById('form-account'); if (form) form.reset();
    var idField = document.getElementById('form-account-id'); if (idField) idField.value = '';
    var pw = document.getElementById('form-password');
    if (pw) { pw.required = true; pw.placeholder = '请输入密码'; }
  }

  async function loadForEdit(id) {
    formMode = 'edit';
    var title = document.getElementById('form-title'); if (title) title.textContent = '编辑账号';
    var idField = document.getElementById('form-account-id'); if (idField) idField.value = id;
    var pw = document.getElementById('form-password');
    if (pw) { pw.required = false; pw.placeholder = '留空则不修改密码'; }
    try {
      var account = await Store.getAccountDetail(id);
      var pf = document.getElementById('form-platform'); if (pf) pf.value = account.platform || '';
      var un = document.getElementById('form-username'); if (un) un.value = account.username || '';
      var ct = document.getElementById('form-categories'); if (ct) ct.value = (account.categories || []).join(', ');
      var nt = document.getElementById('form-notes'); if (nt) nt.value = account.notes || '';
    } catch (err) { App.showMessage(err.message || '加载账号数据失败', 'error'); }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    var platform = document.getElementById('form-platform').value.trim();
    var username = document.getElementById('form-username').value.trim();
    var password = document.getElementById('form-password').value;
    var categoriesStr = document.getElementById('form-categories').value;
    var notes = document.getElementById('form-notes').value.trim();
    var categories = parseCategories(categoriesStr);

    if (!platform) { App.showMessage('请输入平台名称', 'error'); return; }
    if (!username) { App.showMessage('请输入用户名', 'error'); return; }
    if (formMode === 'add' && !password) { App.showMessage('请输入密码', 'error'); return; }

    var btn = document.getElementById('btn-save-account'); if (btn) btn.disabled = true;
    try {
      if (formMode === 'add') {
        var dup = await Store.isDuplicate(platform, username);
        if (dup && !confirm('该平台和用户名已存在，是否继续添加？')) { if (btn) btn.disabled = false; return; }
        await Store.addAccount({ platform: platform, username: username, password: password, categories: categories, notes: notes });
        App.showMessage('账号添加成功', 'success');
      } else {
        var accountId = document.getElementById('form-account-id').value;
        var updateData = { platform: platform, username: username, categories: categories, notes: notes };
        if (password) updateData.password = password;
        await Store.updateAccount(accountId, updateData);
        App.showMessage('账号更新成功', 'success');
      }
      App.showView('account-list'); AccountListView.loadAccounts();
    } catch (err) { App.showMessage(err.message || '操作失败', 'error'); }
    finally { if (btn) btn.disabled = false; }
  }

  document.addEventListener('DOMContentLoaded', function () {
    var form = document.getElementById('form-account'); if (form) form.addEventListener('submit', handleSubmit);
    var cancel = document.getElementById('btn-cancel-form'); if (cancel) cancel.addEventListener('click', function () { App.goBack(); });
  });

  return { resetForm: resetForm, loadForEdit: loadForEdit };
})();
