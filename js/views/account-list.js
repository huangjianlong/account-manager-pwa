/**
 * 账号列表视图 - 分页、筛选、密码查看/复制
 */
/* eslint-disable no-unused-vars */
var AccountListView = (function () {
  'use strict';

  var debounceTimer = null;
  var DEBOUNCE_DELAY = 300;
  var allAccounts = [];
  var filteredAccounts = [];
  var PAGE_SIZE = 10;
  var currentPage = 1;
  var passwordCache = {};

  function getFilterParams() {
    var params = {};
    var kw = document.getElementById('search-keyword');
    var pf = document.getElementById('filter-platform');
    var ct = document.getElementById('filter-category');
    if (kw && kw.value.trim()) params.keyword = kw.value.trim();
    if (pf && pf.value) params.platform = pf.value;
    if (ct && ct.value) params.category = ct.value;
    return params;
  }

  async function togglePasswordInList(accountId, pwSpan, toggleBtn) {
    var isVisible = pwSpan.getAttribute('data-visible') === 'true';
    if (isVisible) {
      pwSpan.textContent = '●●●●●●●●'; pwSpan.classList.add('password-masked');
      pwSpan.setAttribute('data-visible', 'false'); toggleBtn.textContent = '👁'; return;
    }
    if (passwordCache[accountId]) {
      pwSpan.textContent = passwordCache[accountId]; pwSpan.classList.remove('password-masked');
      pwSpan.setAttribute('data-visible', 'true'); toggleBtn.textContent = '🙈'; return;
    }
    toggleBtn.textContent = '⏳';
    try {
      var detail = await Store.getAccountDetail(accountId);
      passwordCache[accountId] = detail.password;
      pwSpan.textContent = detail.password; pwSpan.classList.remove('password-masked');
      pwSpan.setAttribute('data-visible', 'true'); toggleBtn.textContent = '🙈';
    } catch (err) {
      toggleBtn.textContent = '👁'; App.showMessage('获取密码失败', 'error');
    }
  }

  async function copyPasswordInList(accountId, copyBtn) {
    var password = passwordCache[accountId];
    if (!password) {
      copyBtn.textContent = '⏳';
      try {
        var detail = await Store.getAccountDetail(accountId);
        password = detail.password; passwordCache[accountId] = password;
      } catch (err) { copyBtn.textContent = '📋'; App.showMessage('获取密码失败', 'error'); return; }
    }
    try {
      await navigator.clipboard.writeText(password);
      copyBtn.textContent = '✅'; App.showMessage('密码已复制到剪贴板', 'success');
      setTimeout(function () { copyBtn.textContent = '📋'; }, 1500);
    } catch (err) { copyBtn.textContent = '📋'; App.showMessage('复制失败', 'error'); }
  }

  function renderAccountItem(account) {
    var item = document.createElement('div');
    item.className = 'account-item';
    item.setAttribute('role', 'listitem');
    item.setAttribute('aria-label', account.platform + ' - ' + account.username);
    item.setAttribute('data-id', account.id);

    var left = document.createElement('div');
    left.className = 'account-item-left'; left.setAttribute('tabindex', '0');
    var info = document.createElement('div'); info.className = 'account-item-info';
    var platform = document.createElement('div'); platform.className = 'account-item-platform'; platform.textContent = account.platform;
    var usernameRow = document.createElement('div'); usernameRow.className = 'account-item-username-row';
    var username = document.createElement('span'); username.className = 'account-item-username'; username.textContent = account.username;
    var copyUserBtn = document.createElement('button'); copyUserBtn.type = 'button'; copyUserBtn.className = 'btn-copy-inline'; copyUserBtn.textContent = '📋'; copyUserBtn.setAttribute('aria-label', '复制用户名');
    copyUserBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      navigator.clipboard.writeText(account.username).then(function () {
        copyUserBtn.textContent = '✅'; App.showMessage('用户名已复制', 'success');
        setTimeout(function () { copyUserBtn.textContent = '📋'; }, 1500);
      }).catch(function () { App.showMessage('复制失败', 'error'); });
    });
    usernameRow.appendChild(username); usernameRow.appendChild(copyUserBtn);
    info.appendChild(platform); info.appendChild(usernameRow); left.appendChild(info);

    if (account.categories && account.categories.length > 0) {
      var categories = document.createElement('div'); categories.className = 'account-item-categories';
      account.categories.forEach(function (cat) {
        var tag = document.createElement('span'); tag.className = 'category-tag'; tag.textContent = cat; categories.appendChild(tag);
      });
      left.appendChild(categories);
    }
    var arrow = document.createElement('span'); arrow.className = 'account-item-arrow'; arrow.textContent = '›'; arrow.setAttribute('aria-hidden', 'true'); left.appendChild(arrow);

    function nav() { App.showView('account-detail'); AccountDetailView.loadDetail(account.id); }
    left.addEventListener('click', nav);
    left.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); nav(); } });
    item.appendChild(left);

    var right = document.createElement('div'); right.className = 'account-item-right';
    var pwSpan = document.createElement('span'); pwSpan.className = 'account-item-pw-value password-masked'; pwSpan.textContent = '●●●●●●●●'; pwSpan.setAttribute('data-visible', 'false');
    var pwActions = document.createElement('div'); pwActions.className = 'account-item-pw-actions';
    var toggleBtn = document.createElement('button'); toggleBtn.type = 'button'; toggleBtn.className = 'btn-toggle-password'; toggleBtn.textContent = '👁'; toggleBtn.setAttribute('aria-label', '查看密码');
    toggleBtn.addEventListener('click', function (e) { e.stopPropagation(); togglePasswordInList(account.id, pwSpan, toggleBtn); });
    var copyBtn = document.createElement('button'); copyBtn.type = 'button'; copyBtn.className = 'btn btn-ghost btn-copy'; copyBtn.textContent = '📋'; copyBtn.setAttribute('aria-label', '复制密码');
    copyBtn.addEventListener('click', function (e) { e.stopPropagation(); copyPasswordInList(account.id, copyBtn); });
    pwActions.appendChild(toggleBtn); pwActions.appendChild(copyBtn);
    right.appendChild(pwSpan); right.appendChild(pwActions); item.appendChild(right);
    return item;
  }

  function getTotalPages(total) { return Math.max(1, Math.ceil(total / PAGE_SIZE)); }

  function renderPagination(total) {
    var pg = document.getElementById('pagination');
    var info = document.getElementById('page-info');
    var prev = document.getElementById('btn-prev-page');
    var next = document.getElementById('btn-next-page');
    if (!pg) return;
    var tp = getTotalPages(total);
    if (total <= PAGE_SIZE) { pg.style.display = 'none'; return; }
    pg.style.display = '';
    if (info) info.textContent = '第 ' + currentPage + ' / ' + tp + ' 页（共 ' + total + ' 条）';
    if (prev) prev.disabled = currentPage <= 1;
    if (next) next.disabled = currentPage >= tp;
  }

  function getPageSlice(accounts) {
    var start = (currentPage - 1) * PAGE_SIZE;
    return accounts.slice(start, start + PAGE_SIZE);
  }

  function renderList(accounts) {
    var lc = document.getElementById('account-list');
    var es = document.getElementById('empty-state');
    if (!lc) return;
    lc.innerHTML = '';
    if (!accounts || accounts.length === 0) {
      lc.style.display = 'none'; if (es) es.style.display = ''; renderPagination(0); return;
    }
    lc.style.display = ''; if (es) es.style.display = 'none';
    getPageSlice(accounts).forEach(function (a) { lc.appendChild(renderAccountItem(a)); });
    renderPagination(accounts.length);
  }

  function updatePlatformFilter(accounts) {
    var sel = document.getElementById('filter-platform'); if (!sel) return;
    var cv = sel.value; var platforms = [];
    accounts.forEach(function (a) { if (a.platform && platforms.indexOf(a.platform) === -1) platforms.push(a.platform); });
    platforms.sort(); sel.innerHTML = '';
    var d = document.createElement('option'); d.value = ''; d.textContent = '所有平台'; sel.appendChild(d);
    platforms.forEach(function (p) { var o = document.createElement('option'); o.value = p; o.textContent = p; sel.appendChild(o); });
    if (cv && platforms.indexOf(cv) !== -1) sel.value = cv;
  }

  function updateCategoryFilter(accounts) {
    var sel = document.getElementById('filter-category'); if (!sel) return;
    var cv = sel.value; var cats = [];
    accounts.forEach(function (a) { if (a.categories) a.categories.forEach(function (c) { if (cats.indexOf(c) === -1) cats.push(c); }); });
    cats.sort(); sel.innerHTML = '';
    var d = document.createElement('option'); d.value = ''; d.textContent = '所有分类'; sel.appendChild(d);
    cats.forEach(function (c) { var o = document.createElement('option'); o.value = c; o.textContent = c; sel.appendChild(o); });
    if (cv && cats.indexOf(cv) !== -1) sel.value = cv;
  }

  async function loadAccounts(params) {
    try {
      var qp = params || getFilterParams();
      var accounts = await Store.listAccounts(qp);
      if (!qp.platform && !qp.category && !qp.keyword) {
        allAccounts = accounts; updatePlatformFilter(accounts); updateCategoryFilter(accounts);
      }
      filteredAccounts = accounts; currentPage = 1; passwordCache = {};
      renderList(filteredAccounts);
    } catch (err) { App.showMessage(err.message || '加载账号列表失败', 'error'); }
  }

  function handleSearchInput() {
    if (debounceTimer) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(function () { loadAccounts(); }, DEBOUNCE_DELAY);
  }

  function bindEvents() {
    var si = document.getElementById('search-keyword'); if (si) si.addEventListener('input', handleSearchInput);
    var pf = document.getElementById('filter-platform'); if (pf) pf.addEventListener('change', function () { loadAccounts(); });
    var ct = document.getElementById('filter-category'); if (ct) ct.addEventListener('change', function () { loadAccounts(); });
    var ba = document.getElementById('btn-add-account');
    if (ba) ba.addEventListener('click', function () { App.showView('account-form'); AccountFormView.resetForm(); });
    var bp = document.getElementById('btn-prev-page');
    if (bp) bp.addEventListener('click', function () { if (currentPage > 1) { currentPage--; renderList(filteredAccounts); } });
    var bn = document.getElementById('btn-next-page');
    if (bn) bn.addEventListener('click', function () { if (currentPage < getTotalPages(filteredAccounts.length)) { currentPage++; renderList(filteredAccounts); } });
  }

  document.addEventListener('DOMContentLoaded', bindEvents);
  return { loadAccounts: loadAccounts };
})();
