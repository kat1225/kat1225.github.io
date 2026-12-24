/* ============================================================
 * 项目档案 · 交互逻辑
 * 纯静态实现：不依赖任何框架、后端或数据库。
 * 内容优先级：分享链接(#d=) > 本机浏览器(localStorage) > data.js 示例
 * ============================================================ */
(function () {
  'use strict';

  var STORAGE_KEY = 'project_archive_data_v1';
  var THEME_KEY = 'project_archive_theme';
  var PALETTE = ['#b4472e', '#3c6e63', '#4a5b8c', '#8a6234', '#a3496b', '#5b5a86', '#2f6f7e', '#8a4f2c'];

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  var state = {
    data: null,
    source: 'default',      // default | local | share
    edit: false,
    view: 'grid',
    q: '',
    tag: '__all__'
  };

  /* ---------------------- 工具函数 ---------------------- */
  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function safeUrl(u) {
    var s = String(u == null ? '' : u).trim();
    if (!s) return '';
    if (/^(https?:\/\/|mailto:)/i.test(s)) return s;
    return '';
  }

  function validColor(c) { return typeof c === 'string' && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(c.trim()); }

  function str(v, def, max) {
    if (typeof v === 'string') return v.slice(0, max);
    if (typeof v === 'number') return String(v).slice(0, max);
    return def;
  }

  /* 把任何来源的数据规整成安全、可渲染的结构 */
  function normalize(raw) {
    var d = (raw && typeof raw === 'object') ? raw : {};
    var pr = (d.profile && typeof d.profile === 'object') ? d.profile : {};
    var profile = {
      name: str(pr.name, '你的名字', 80),
      eyebrow: str(pr.eyebrow, 'PERSONAL PROJECT ARCHIVE', 120),
      tagline: str(pr.tagline, '', 200),
      intro: str(pr.intro, '', 1500),
      contacts: Array.isArray(pr.contacts) ? pr.contacts.slice(0, 12).map(function (c) {
        c = (c && typeof c === 'object') ? c : {};
        return { label: str(c.label, '', 40), value: str(c.value, '', 120), url: safeUrl(c.url) };
      }).filter(function (c) { return c.label || c.value; }) : []
    };
    var projects = (Array.isArray(d.projects) ? d.projects : []).slice(0, 100).map(function (p) {
      p = (p && typeof p === 'object') ? p : {};
      return {
        title: str(p.title, '未命名项目', 120),
        year: str(p.year, '', 20),
        category: str(p.category, '', 40),
        role: str(p.role, '', 60),
        summary: str(p.summary, '', 1500),
        tags: Array.isArray(p.tags) ? p.tags.slice(0, 20).map(function (t) { return str(t, '', 40); }).filter(Boolean) : [],
        highlights: Array.isArray(p.highlights) ? p.highlights.slice(0, 12).map(function (t) { return str(t, '', 400); }).filter(Boolean) : [],
        link: safeUrl(p.link),
        color: validColor(p.color) ? p.color.trim() : ''
      };
    });
    return { profile: profile, projects: projects };
  }

  function encodeData(obj) {
    var bytes = new TextEncoder().encode(JSON.stringify(obj));
    var bin = '';
    for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function decodeData(s) {
    s = s.replace(/-/g, '+').replace(/_/g, '/');
    while (s.length % 4) s += '=';
    var bin = atob(s);
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return JSON.parse(new TextDecoder().decode(bytes));
  }

  function saveLocal(data) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); return true; }
    catch (e) { return false; }
  }

  function readLocal() {
    try { var raw = localStorage.getItem(STORAGE_KEY); return raw ? JSON.parse(raw) : null; }
    catch (e) { return null; }
  }

  var toastTimer = null;
  function toast(msg) {
    var el = $('#toast');
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.hidden = true; }, 3200);
  }

  function countMap(list) {
    var m = {};
    list.forEach(function (x) { if (x) m[x] = (m[x] || 0) + 1; });
    return m;
  }

  /* ---------------------- 数据载入 ---------------------- */
  function loadData() {
    var m = location.hash.match(/^#d=(.+)$/);
    if (m) {
      try { return { data: normalize(decodeData(m[1])), source: 'share' }; }
      catch (e) { console.warn('分享数据解析失败', e); }
    }
    var local = readLocal();
    if (local) return { data: normalize(local), source: 'local' };
    return { data: normalize(clone(window.DEFAULT_DATA || {})), source: 'default' };
  }

  /* ---------------------- 渲染 ---------------------- */
  function renderProfile() {
    var p = state.data.profile;
    document.title = p.name + ' · 项目档案';
    $('#heroEyebrow').textContent = p.eyebrow;
    $('#heroName').textContent = p.name;
    $('#heroTagline').textContent = p.tagline;
    $('#heroIntro').textContent = p.intro;
    $('#footerName').textContent = p.name;
    $('#footerYear').textContent = '© ' + new Date().getFullYear();

    $('#contacts').innerHTML = p.contacts.map(function (c) {
      var inner = (c.label ? '<b>' + esc(c.label) + '</b>' : '') + '<span>' + esc(c.value) + '</span>';
      return c.url
        ? '<a class="contact-chip" href="' + esc(c.url) + '" target="_blank" rel="noopener noreferrer">' + inner + '</a>'
        : '<span class="contact-chip">' + inner + '</span>';
    }).join('');
  }

  function renderStats() {
    var ps = state.data.projects;
    var years = ps.map(function (p) { return parseInt(String(p.year).match(/\d{4}/)?.[0], 10) || 0; }).filter(function (y) { return y > 1900 && y < 2200; });
    var span = years.length ? (Math.min.apply(null, years) === Math.max.apply(null, years)
      ? String(years[0]) : Math.min.apply(null, years) + '–' + Math.max.apply(null, years)) : '—';
    var cats = Object.keys(countMap(ps.map(function (p) { return p.category; }))).length;
    var tags = Object.keys(countMap([].concat.apply([], ps.map(function (p) { return p.tags; })))).length;
    var items = [
      { n: ps.length, l: '个项目' },
      { n: span, l: '年份跨度' },
      { n: cats, l: '个领域' },
      { n: tags, l: '项技术 / 工具' }
    ];
    $('#stats').innerHTML = items.map(function (i) {
      return '<div class="stat"><span class="stat-num">' + esc(i.n) + '</span><span class="stat-label">' + esc(i.l) + '</span></div>';
    }).join('');
  }

  function filterOptions() {
    var ps = state.data.projects;
    var cats = countMap(ps.map(function (p) { return p.category; }));
    var tags = countMap([].concat.apply([], ps.map(function (p) { return p.tags; })));
    var merged = {};
    Object.keys(cats).forEach(function (k) { merged[k] = cats[k] + 2; });
    Object.keys(tags).forEach(function (k) { merged[k] = Math.max(merged[k] || 0, tags[k]); });
    return Object.keys(merged).sort(function (a, b) { return merged[b] - merged[a] || a.localeCompare(b, 'zh'); }).slice(0, 11);
  }

  function renderFilters() {
    var opts = filterOptions();
    var html = '<button type="button" class="filter' + (state.tag === '__all__' ? ' active' : '') +
      '" data-action="filter" data-value="__all__" aria-pressed="' + (state.tag === '__all__') + '">全部</button>';
    html += opts.map(function (t) {
      var on = state.tag === t;
      return '<button type="button" class="filter' + (on ? ' active' : '') + '" data-action="filter" data-value="' +
        esc(t) + '" aria-pressed="' + on + '">' + esc(t) + '</button>';
    }).join('');
    $('#filters').innerHTML = html;
  }

  function matches(item, q, tag) {
    var p = item;
    if (tag !== '__all__' && p.category !== tag && p.tags.indexOf(tag) === -1) return false;
    if (!q) return true;
    var hay = [p.title, p.year, p.category, p.role, p.summary, p.tags.join(' '), p.highlights.join(' ')].join(' ').toLowerCase();
    return hay.indexOf(q) !== -1;
  }

  function renderProjects() {
    var q = state.q.trim().toLowerCase();
    var list = state.data.projects.map(function (p, i) { return { p: p, i: i }; })
      .filter(function (x) { return matches(x.p, q, state.tag); })
      .sort(function (a, b) {
        var ya = parseInt(String(a.p.year).match(/\d{4}/)?.[0], 10) || 0;
        var yb = parseInt(String(b.p.year).match(/\d{4}/)?.[0], 10) || 0;
        return yb - ya || a.i - b.i;
      });

    $('#projectCount').textContent = '共 ' + state.data.projects.length + ' 项';
    var root = $('#projectList');
    root.className = 'project-list ' + state.view;
    $('#emptyState').hidden = list.length > 0;

    root.innerHTML = list.map(function (x, idx) {
      var p = x.p;
      var color = p.color || PALETTE[x.i % PALETTE.length];
      var link = p.link
        ? '<a class="card-link" href="' + esc(p.link) + '" target="_blank" rel="noopener noreferrer">查看项目 ↗</a>'
        : '<span class="card-link is-empty">暂未公开链接</span>';
      var tools = state.edit
        ? '<div class="card-tools"><button type="button" class="mini-btn" data-action="edit-project" data-index="' + x.i + '">编辑</button>' +
          '<button type="button" class="mini-btn danger" data-action="delete-project" data-index="' + x.i + '">删除</button></div>'
        : '';
      return '<article class="card" style="--card-accent:' + color + ';animation-delay:' + Math.min(idx * 45, 360) + 'ms">' +
        '<div class="card-top"><span class="year">' + esc(p.year || '—') + '</span>' +
          (p.category ? '<span class="category">' + esc(p.category) + '</span>' : '') + '</div>' +
        '<h3>' + esc(p.title) + '</h3>' +
        (p.role ? '<p class="role">' + esc(p.role) + '</p>' : '') +
        (p.summary ? '<p class="summary">' + esc(p.summary) + '</p>' : '') +
        (p.highlights.length ? '<ul class="highlights">' + p.highlights.map(function (h) { return '<li>' + esc(h) + '</li>'; }).join('') + '</ul>' : '') +
        (p.tags.length ? '<div class="tags">' + p.tags.map(function (t) { return '<span class="tag">' + esc(t) + '</span>'; }).join('') + '</div>' : '') +
        '<div class="card-foot">' + link + tools + '</div>' +
      '</article>';
    }).join('');
  }

  function renderSkills() {
    var tags = countMap([].concat.apply([], state.data.projects.map(function (p) { return p.tags; })));
    var keys = Object.keys(tags).sort(function (a, b) { return tags[b] - tags[a] || a.localeCompare(b, 'zh'); }).slice(0, 26);
    $('#skillCloud').innerHTML = keys.length
      ? keys.map(function (k) {
          var size = 16 + Math.min(tags[k], 5) * 3;
          return '<span class="skill" style="font-size:' + size + 'px">' + esc(k) + '<i>×' + tags[k] + '</i></span>';
        }).join('')
      : '<span class="section-note">还没有技术标签，编辑项目时填上就会出现在这里。</span>';
  }

  function renderFootnote() {
    var el = $('#footnote');
    if (state.source === 'share') {
      el.innerHTML = '这份档案来自分享链接，内容由分享者填写。 ' +
        '<a href="#" data-action="adopt-share">以此为基础编辑 →</a>';
    } else if (state.source === 'default') {
      el.innerHTML = '当前展示的是示例内容 · <a href="#" data-action="start-edit">点这里开始编辑</a>，' +
        '填好项目后点「生成分享链接」即可发给别人；也可以把项目清单直接发我，由我更新站点文件（分享链接不变）。';
    } else {
      el.innerHTML = '内容保存在你当前浏览器里 · 点右上角「编辑内容」可继续修改，改完记得点「生成分享链接」再分享出去。';
    }
  }

  function renderAll() {
    renderProfile();
    renderStats();
    renderFilters();
    renderProjects();
    renderSkills();
    renderFootnote();
  }

  /* ---------------------- 主题 ---------------------- */
  function loadTheme() {
    try { return localStorage.getItem(THEME_KEY) || 'light'; } catch (e) { return 'light'; }
  }
  function applyTheme(t) {
    document.documentElement.setAttribute('data-theme', t);
    var meta = $('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', t === 'dark' ? '#151512' : '#f7f5f0');
  }

  /* ---------------------- 编辑模式 ---------------------- */
  function syncEditUI() {
    document.body.classList.toggle('editing', state.edit);
    $('#editBar').hidden = !state.edit;
    $('#editToggle').textContent = state.edit ? '退出编辑' : '编辑内容';
  }

  function enterEdit(skipRender) {
    if (state.source === 'share') {
      saveLocal(state.data);
      state.source = 'local';
      history.replaceState(null, '', location.pathname + location.search);
    }
    state.edit = true;
    var u = new URL(location.href);
    u.searchParams.set('edit', '1');
    history.replaceState(null, '', u.pathname + u.search + u.hash);
    syncEditUI();
    if (!skipRender) renderAll();
  }

  function exitEdit() {
    state.edit = false;
    var u = new URL(location.href);
    u.searchParams.delete('edit');
    history.replaceState(null, '', u.pathname + (u.search || '') + u.hash);
    syncEditUI();
    renderAll();
  }

  function commit() {
    saveLocal(state.data);
    state.source = 'local';
    renderAll();
  }

  /* ---------------------- 弹层 ---------------------- */
  function openModal(title, body, foot) {
    $('#modalTitle').textContent = title;
    $('#modalBody').innerHTML = body;
    $('#modalFoot').innerHTML = foot || '';
    $('#modal').hidden = false;
    document.body.classList.add('modal-open');
    var first = $('#modalBody input, #modalBody textarea');
    if (first) setTimeout(function () { first.focus(); }, 60);
  }
  function closeModal() {
    $('#modal').hidden = true;
    document.body.classList.remove('modal-open');
  }

  function field(label, id, value, placeholder, tip) {
    return '<div class="field"><label for="' + id + '">' + esc(label) +
      (tip ? '<span class="tip">' + esc(tip) + '</span>' : '') + '</label>' +
      '<input id="' + id + '" type="text" value="' + esc(value) + '" placeholder="' + esc(placeholder || '') + '"></div>';
  }
  function area(label, id, value, placeholder, tip) {
    return '<div class="field"><label for="' + id + '">' + esc(label) +
      (tip ? '<span class="tip">' + esc(tip) + '</span>' : '') + '</label>' +
      '<textarea id="' + id + '" placeholder="' + esc(placeholder || '') + '">' + esc(value) + '</textarea></div>';
  }
  function val(id) { var el = $('#' + id); return el ? el.value.trim() : ''; }
  function lines(v) { return v.split(/\r?\n/).map(function (s) { return s.trim(); }).filter(Boolean); }

  function openProjectForm(index) {
    var isNew = index == null;
    var p = isNew ? { title: '', year: String(new Date().getFullYear()), category: '', role: '', summary: '', tags: [], highlights: [], link: '', color: '' } : state.data.projects[index];
    var body =
      field('项目名称 *', 'f_title', p.title, '例如：智能数据看板') +
      '<div class="field-row-3">' +
        field('年份', 'f_year', p.year, '2025') +
        field('分类', 'f_category', p.category, '数据可视化') +
        field('角色', 'f_role', p.role, '独立开发') +
      '</div>' +
      area('一句话简介', 'f_summary', p.summary, '这个项目是什么，解决了什么问题？') +
      field('技术 / 标签', 'f_tags', p.tags.join('、'), 'React、Python、GitHub Actions', '用逗号或顿号分隔') +
      area('亮点 / 成果', 'f_highlights', p.highlights.join('\n'), '每行一条，建议 2–3 条', '每行一条') +
      '<div class="field-row">' +
        field('项目链接', 'f_link', p.link, 'https://…', '可留空，仅支持 http/https') +
        field('主题色', 'f_color', p.color, '#b4472e', '填 #6 位色值，留空自动分配') +
      '</div>';
    var foot = '<button type="button" class="btn" data-action="close-modal">取消</button>' +
      '<button type="button" class="btn btn-primary" data-action="save-project" data-index="' + (isNew ? '' : index) + '">保存项目</button>';
    openModal(isNew ? '新增项目' : '编辑项目', body, foot);
  }

  function saveProject(index) {
    var title = val('f_title');
    if (!title) { toast('请先填写项目名称'); return; }
    var color = val('f_color');
    var item = normalize({
      profile: state.data.profile,
      projects: [{
        title: title,
        year: val('f_year'),
        category: val('f_category'),
        role: val('f_role'),
        summary: val('f_summary'),
        tags: val('f_tags').split(/[、,，;；\n]+/).map(function (s) { return s.trim(); }).filter(Boolean),
        highlights: lines(val('f_highlights')),
        link: val('f_link'),
        color: color
      }]
    }).projects[0];
    if (index === '' || index == null) state.data.projects.unshift(item);
    else state.data.projects[Number(index)] = item;
    closeModal();
    commit();
    toast('项目已保存');
  }

  function openProfileForm() {
    var p = state.data.profile;
    var body =
      field('名字 / 站名 *', 'p_name', p.name, '你的名字') +
      field('顶部小标题', 'p_eyebrow', p.eyebrow, 'PERSONAL PROJECT ARCHIVE') +
      field('一句话签名', 'p_tagline', p.tagline, '把做过的事，认真记下来。') +
      area('自我介绍', 'p_intro', p.intro, '简单介绍一下自己和这些项目') +
      area('联系方式', 'p_contacts', p.contacts.map(function (c) {
        return [c.label, c.value, c.url].join(' | ');
      }).join('\n'), '邮箱 | hello@example.com | mailto:hello@example.com', '每行一条，格式：标签 | 显示文本 | 链接（链接可留空）');
    var foot = '<button type="button" class="btn" data-action="close-modal">取消</button>' +
      '<button type="button" class="btn btn-primary" data-action="save-profile">保存信息</button>';
    openModal('编辑个人信息', body, foot);
  }

  function saveProfile() {
    var name = val('p_name');
    if (!name) { toast('请填写名字或站名'); return; }
    var contacts = lines(val('p_contacts')).map(function (line) {
      var parts = line.split('|').map(function (s) { return s.trim(); });
      return { label: parts[0] || '', value: parts[1] || '', url: parts[2] || '' };
    });
    state.data.profile = normalize({ profile: {
      name: name, eyebrow: val('p_eyebrow'), tagline: val('p_tagline'),
      intro: val('p_intro'), contacts: contacts
    }, projects: [] }).profile;
    closeModal();
    commit();
    toast('个人信息已保存');
  }

  function deleteProject(index) {
    var p = state.data.projects[Number(index)];
    if (!p) return;
    if (!window.confirm('确定删除「' + p.title + '」吗？')) return;
    state.data.projects.splice(Number(index), 1);
    commit();
    toast('已删除');
  }

  function openImport() {
    var body = '<div class="hint-box">把项目清单的 JSON 粘贴进来，会<b>覆盖</b>当前所有内容。' +
      '也可以直接把项目清单用自然语言发给我，我帮你整理成网站内容并重新发布。</div>' +
      area('JSON 内容', 'json_in', '', '{"profile": {...}, "projects": [...]}');
    var foot = '<button type="button" class="btn" data-action="close-modal">取消</button>' +
      '<button type="button" class="btn btn-primary" data-action="do-import">导入并覆盖</button>';
    openModal('导入 JSON', body, foot);
  }

  function doImport() {
    try {
      var parsed = JSON.parse(val('json_in'));
      var d = normalize(parsed);
      if (!d.projects.length) { toast('没有读到项目，请检查 JSON 格式'); return; }
      state.data = d;
      closeModal();
      commit();
      toast('已导入 ' + d.projects.length + ' 个项目');
    } catch (e) { toast('JSON 格式有误：' + e.message); }
  }

  function openExport() {
    var text = JSON.stringify(state.data, null, 2);
    var body = '<div class="hint-box">这是当前全部内容。复制保存一份，之后换电脑或换浏览器也能随时导回来。</div>' +
      '<textarea id="json_out" class="copy-area" readonly>' + esc(text) + '</textarea>';
    var foot = '<button type="button" class="btn" data-action="close-modal">关闭</button>' +
      '<button type="button" class="btn" data-action="download-json">下载文件</button>' +
      '<button type="button" class="btn btn-primary" data-action="copy-text" data-target="json_out">复制内容</button>';
    openModal('导出 JSON', body, foot);
  }

  function downloadJson() {
    var blob = new Blob([JSON.stringify(state.data, null, 2)], { type: 'application/json;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = '项目档案.json';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    toast('文件已下载');
  }

  function openShare() {
    var u = new URL(location.href);
    u.searchParams.delete('edit');
    u.hash = 'd=' + encodeData(state.data);
    var link = u.toString();
    var long = link.length > 7500;
    var body = '<div class="hint-box">把这个链接发给任何人，打开就能看到<b>你当前填写的内容</b>（内容已编码在链接里，不依赖你的浏览器）。' +
      '以后改动内容，需要重新生成并发送新链接。<br>若希望链接固定不变，把项目清单发我，我更新站点文件后重新发布即可。</div>' +
      (long ? '<div class="hint-box">⚠️ 内容较多，链接偏长，部分聊天软件可能截断。建议改由我更新站点文件后重新发布。</div>' : '') +
      '<textarea id="share_out" class="copy-area" readonly>' + esc(link) + '</textarea>';
    var foot = '<button type="button" class="btn" data-action="close-modal">关闭</button>' +
      '<button type="button" class="btn btn-primary" data-action="copy-text" data-target="share_out">复制分享链接</button>';
    openModal('生成分享链接', body, foot);
  }

  function copyText(id) {
    var el = $('#' + id);
    if (!el) return;
    el.select();
    el.setSelectionRange(0, el.value.length);
    var done = function () { toast('已复制，可以直接粘贴发送'); };
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(el.value).then(done, function () {
        try { document.execCommand('copy'); done(); } catch (e) { toast('请手动复制文本框里的内容'); }
      });
    } else {
      try { document.execCommand('copy'); done(); } catch (e) { toast('请手动复制文本框里的内容'); }
    }
  }

  /* ---------------------- 事件 ---------------------- */
  function handleAction(action, el) {
    switch (action) {
      case 'view':
        state.view = el.dataset.value === 'timeline' ? 'timeline' : 'grid';
        $$('.view-switch button').forEach(function (b) {
          var on = b.dataset.value === state.view;
          b.classList.toggle('active', on);
          b.setAttribute('aria-pressed', String(on));
        });
        renderProjects();
        break;
      case 'filter':
        state.tag = el.dataset.value;
        renderFilters();
        renderProjects();
        break;
      case 'start-edit':
      case 'adopt-share':
        enterEdit();
        break;
      case 'add-project': openProjectForm(null); break;
      case 'edit-project': openProjectForm(el.dataset.index); break;
      case 'save-project': saveProject(el.dataset.index); break;
      case 'delete-project': deleteProject(el.dataset.index); break;
      case 'edit-profile': openProfileForm(); break;
      case 'save-profile': saveProfile(); break;
      case 'import-json': openImport(); break;
      case 'do-import': doImport(); break;
      case 'export-json': openExport(); break;
      case 'download-json': downloadJson(); break;
      case 'share-link': openShare(); break;
      case 'copy-text': copyText(el.dataset.target); break;
      case 'close-modal': closeModal(); break;
      case 'exit-edit': exitEdit(); break;
      default: break;
    }
  }

  function bind() {
    document.addEventListener('click', function (e) {
      var el = e.target.closest('[data-action]');
      if (!el) return;
      var action = el.dataset.action;
      if (el.tagName === 'A' && (action === 'start-edit' || action === 'adopt-share')) e.preventDefault();
      handleAction(action, el);
    });

    $('#themeToggle').addEventListener('click', function () {
      var next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      applyTheme(next);
      try { localStorage.setItem(THEME_KEY, next); } catch (err) { /* 忽略 */ }
    });

    $('#editToggle').addEventListener('click', function () {
      if (state.edit) exitEdit(); else enterEdit();
    });

    $('#search').addEventListener('input', function (e) {
      state.q = e.target.value;
      renderProjects();
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !$('#modal').hidden) closeModal();
      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && state.edit) {
        var save = $('[data-action="save-project"], [data-action="save-profile"]');
        if (save && !$('#modal').hidden) save.click();
      }
    });
  }

  /* ---------------------- 启动 ---------------------- */
  function init() {
    applyTheme(loadTheme());
    var loaded = loadData();
    state.data = loaded.data;
    state.source = loaded.source;
    if (new URLSearchParams(location.search).get('edit') === '1') enterEdit(true);
    syncEditUI();
    bind();
    renderAll();
  }

  init();
})();
