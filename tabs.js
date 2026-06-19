// ─── Состояние вкладок ───
let tabs = [];
let activeTabId = null;
let tabCounter = 0;
let savePending = null;

const editor = document.getElementById('editor');
const statusText = document.getElementById('status-text');

function getActiveTab() {
    return tabs.find(t => t.id === activeTabId) || null;
}

function extractFilename(path) {
    if (!path) return '';
    const parts = path.replace(/\\/g, '/').split('/');
    return parts[parts.length - 1] || '';
}

function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
}

// ─── Отрисовка панели вкладок ───
function renderTabs() {
    const bar = document.getElementById('tab-strip');
    if (!bar) return;
    bar.innerHTML = '';
    tabs.forEach(tab => {
        const el = document.createElement('div');
        el.className = 'tab' + (tab.id === activeTabId ? ' active' : '');
        el.addEventListener('click', () => {
            if (tab.id !== activeTabId) switchTab(tab.id);
        });
        el.addEventListener('mousedown', e => {
            if (e.button === 1) { e.preventDefault(); closeTab(tab.id); }
        });

        const name = extractFilename(tab.path) || 'Без названия';
        if (tab.dirty) {
            const marker = document.createElement('span');
            marker.className = 'dirty-marker';
            marker.textContent = '●';
            el.appendChild(marker);
        }
        const label = document.createElement('span');
        label.className = 'tab-label';
        label.textContent = name;
        el.appendChild(label);
        const close = document.createElement('span');
        close.className = 'tab-close';
        close.textContent = '×';
        close.addEventListener('click', e => {
            e.stopPropagation();
            closeTab(tab.id);
        });
        el.appendChild(close);

        bar.appendChild(el);
    });
}

// ─── Загрузка содержимого вкладки в редактор ───
function loadTabContent(tab) {
    editor.value = tab.content || '';
    updateStats();
}

// ─── Сохранение состояния вкладок в настройки ───
async function saveTabsState() {
    try {
        const state = {
            tabs: tabs.map(t => ({ id: t.id, path: t.path, content: t.content, dirty: t.dirty })),
            activeId: activeTabId,
            nextId: tabCounter,
        };
        await window.__TAURI__.core.invoke('save_settings', { content: JSON.stringify(state) });
    } catch (e) { /* ignore */ }
}

function scheduleTabsSave() {
    if (savePending) clearTimeout(savePending);
    savePending = setTimeout(() => {
        const tab = getActiveTab();
        if (tab) tab.content = editor.value;
        saveTabsState();
        savePending = null;
    }, 500);
}

// ─── Восстановление вкладок из настроек ───
async function restoreTabsState() {
    try {
        const raw = await window.__TAURI__.core.invoke('load_settings');
        const state = JSON.parse(raw);
        if (state.tabs && state.tabs.length > 0) {
            tabs = state.tabs.map(t => ({
                id: t.id, path: t.path || '', content: t.content || '', dirty: !!t.dirty,
            }));
            activeTabId = state.activeId;
            tabCounter = state.nextId || tabs.length;
            if (!tabs.find(t => t.id === activeTabId)) activeTabId = tabs[0].id;
            renderTabs();
            const active = getActiveTab();
            if (active) loadTabContent(active);
            return true;
        }
    } catch (e) { /* no saved state */ }
    return false;
}

// ─── CRUD вкладок ───
function createTab(path, content) {
    tabCounter++;
    const tab = { id: tabCounter, path: path || '', content: content || '', dirty: false };
    tabs.push(tab);
    activeTabId = tab.id;
    renderTabs();
    loadTabContent(tab);
    saveTabsState();
    return tab;
}

function switchTab(id) {
    const tab = tabs.find(t => t.id === id);
    if (!tab || tab.id === activeTabId) return;
    const current = getActiveTab();
    if (current) current.content = editor.value;
    activeTabId = id;
    renderTabs();
    loadTabContent(tab);
    saveTabsState();
}

function switchToNextTab() {
    if (tabs.length <= 1) return;
    const idx = tabs.findIndex(t => t.id === activeTabId);
    switchTab(tabs[(idx + 1) % tabs.length].id);
}

function closeTab(id) {
    const idx = tabs.findIndex(t => t.id === id);
    if (idx === -1) return;
    if (tabs.length <= 1) {
        tabs[0].path = '';
        tabs[0].content = '';
        tabs[0].dirty = false;
        editor.value = '';
        renderTabs();
        updateStats();
        saveTabsState();
        return;
    }
    tabs.splice(idx, 1);
    if (activeTabId === id) {
        const newIdx = Math.min(idx, tabs.length - 1);
        activeTabId = tabs[newIdx].id;
        loadTabContent(tabs[newIdx]);
    }
    renderTabs();
    saveTabsState();
}

function ensureOpenTab() {
    if (tabs.length === 0) createTab('', '');
}

// ─── Сохранение файла ───
async function saveCurrentTab() {
    const tab = getActiveTab();
    if (!tab) return;
    if (tab.path) {
        await window.__TAURI__.core.invoke('save_current_file', { path: tab.path, content: editor.value });
    } else {
        const path = await window.__TAURI__.core.invoke('save_file', { content: editor.value });
        if (path) tab.path = path;
    }
    tab.content = editor.value;
    tab.dirty = false;
    renderTabs();
    saveTabsState();
}

async function saveCurrentTabAs() {
    const tab = getActiveTab();
    if (!tab) return;
    const path = await window.__TAURI__.core.invoke('save_file', { content: editor.value });
    if (path) {
        tab.path = path;
        tab.content = editor.value;
        tab.dirty = false;
        renderTabs();
        saveTabsState();
    }
}

// ─── Редактор ───
function updateStats() {
    const text = editor.value;
    const words = text.split(/\s+/).filter(w => w).length;
    const chars = text.length;
    const lines = (text.match(/\n/g) || []).length + 1;
    statusText.textContent = `Слов: ${words} | Символов: ${chars} | Строк: ${lines}`;
}

function handleEditorInput() {
    const tab = getActiveTab();
    if (!tab) return;
    tab.dirty = true;
    renderTabs();
    updateStats();
    scheduleTabsSave();
}

editor.addEventListener('input', handleEditorInput);

// Скролл на панели вкладок переключает вкладки
document.getElementById('tab-strip').addEventListener('wheel', e => {
    if (e.deltaY === 0) return;
    e.preventDefault();
    const idx = tabs.findIndex(t => t.id === activeTabId);
    if (e.deltaY > 0 && idx < tabs.length - 1) switchTab(tabs[idx + 1].id);
    else if (e.deltaY < 0 && idx > 0) switchTab(tabs[idx - 1].id);
}, { passive: false });

// ─── Действия (вызывается из меню и горячих клавиш) ───
async function invokeAction(action) {
    try {
        switch (action) {
            case 'new':
                createTab('', '');
                break;
            case 'open': {
                const result = await window.__TAURI__.core.invoke('open_file');
                const current = getActiveTab();
                if (current && !current.content && !current.dirty && !current.path) {
                    current.path = result.path;
                    current.content = result.content;
                    current.dirty = false;
                    loadTabContent(current);
                    renderTabs();
                } else {
                    createTab(result.path, result.content);
                }
                updateStats();
                break;
            }
            case 'save':
                await saveCurrentTab();
                break;
            case 'save_as':
                await saveCurrentTabAs();
                break;
            case 'close':
                closeTab(activeTabId);
                break;
        }
    } catch (e) {
        if (e !== 'Отмена') console.error(e);
    }
}

// ─── Инициализация ───
async function initTabs() {
    const restored = await restoreTabsState();
    if (!restored) ensureOpenTab();
    updateStats();
    setInterval(updateStats, 250);
}
