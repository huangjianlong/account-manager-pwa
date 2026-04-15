/**
 * 设置视图 - 修改密码、导出、导入、登出
 */
(function () {
  'use strict';

  var MIN_PASSWORD_LENGTH = 6;

  async function handleChangePassword(e) {
    e.preventDefault();
    var ci = document.getElementById('current-password');
    var ni = document.getElementById('new-password');
    var cfi = document.getElementById('new-password-confirm');
    var cp = ci ? ci.value : '';
    var np = ni ? ni.value : '';
    var cfp = cfi ? cfi.value : '';
    if (!cp) { App.showMessage('请输入当前密码', 'error'); return; }
    if (np.length < MIN_PASSWORD_LENGTH) { App.showMessage('新密码长度不能少于' + MIN_PASSWORD_LENGTH + '个字符', 'error'); return; }
    if (np !== cfp) { App.showMessage('两次输入的新密码不一致', 'error'); if (cfi) { cfi.value = ''; cfi.focus(); } return; }
    try {
      await Store.changePassword(cp, np);
      App.showMessage('主密码修改成功', 'success');
      if (ci) ci.value = ''; if (ni) ni.value = ''; if (cfi) cfi.value = '';
    } catch (err) { App.showMessage(err.message || '修改密码失败', 'error'); }
  }

  async function handleExport() {
    try { await Store.exportData(); App.showMessage('数据导出成功', 'success'); }
    catch (err) { App.showMessage(err.message || '导出失败', 'error'); }
  }

  async function handleImport() {
    var fileInput = document.getElementById('import-file');
    if (!fileInput || !fileInput.files || !fileInput.files[0]) {
      App.showMessage('请先选择导入文件', 'error'); return;
    }
    try {
      var result = await Store.importData(fileInput.files[0]);
      App.showMessage('成功导入 ' + result.imported + ' 条记录' + (result.skipped > 0 ? '，跳过 ' + result.skipped + ' 条重复' : ''), 'success');
      fileInput.value = '';
      if (typeof AccountListView !== 'undefined') AccountListView.loadAccounts();
    } catch (err) { App.showMessage(err.message || '导入失败', 'error'); }
  }

  function handleLogout() {
    Store.logout();
    App.showView('login');
    App.init();
  }

  document.addEventListener('DOMContentLoaded', function () {
    var fcp = document.getElementById('form-change-password'); if (fcp) fcp.addEventListener('submit', handleChangePassword);
    var be = document.getElementById('btn-export'); if (be) be.addEventListener('click', handleExport);
    var bi = document.getElementById('btn-import'); if (bi) bi.addEventListener('click', handleImport);
    var bl = document.getElementById('btn-logout'); if (bl) bl.addEventListener('click', handleLogout);
  });
})();
