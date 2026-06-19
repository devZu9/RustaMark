// ─── Загрузка темы ───
const DEFAULT_THEME = 'default_dark_theme';

async function loadJSON(url) {
    try {
        const res = await fetch(url);
        return await res.json();
    } catch {
        return null;
    }
}

async function applyTheme(themeName) {
    // Base theme
    let theme = await loadJSON(`resources/${themeName}.json`);
    if (!theme) theme = await loadJSON(`resources/${DEFAULT_THEME}.json`);
    if (!theme) return;

    // CSS vars
    const cssVars = document.getElementById('theme-vars');
    if (!cssVars) return;
    let vars = ':root {\n';
    for (const [key, val] of Object.entries(theme.colors || {})) {
        vars += `  --${key}: ${val};\n`;
    }
    if (theme.fonts) {
        vars += `  --font-ui: ${theme.fonts.ui || "'Segoe UI', sans-serif"};\n`;
        vars += `  --font-editor: ${theme.fonts.editor || "'Cascadia Code', monospace"};\n`;
    }
    vars += '}';
    cssVars.textContent = vars;

    // Custom CSS (только если тема явно указала css)
    const cssEl = document.getElementById('theme-css');
    if (cssEl && theme.css) {
        cssEl.textContent = theme.css;
    }
}

// ─── Меню ───
const menuData = [{
    label: 'Файл',
    children: [
        { label: 'Новая вкладка', action: 'new' },
        { label: 'Новое окно', action: 'new_window' },
        { label: 'Открыть', action: 'open' },
        { label: 'Сохранить', action: 'save' },
        { label: 'Сохранить как', action: 'save_as' },
        { label: 'Закрыть вкладку', action: 'close' },
    ]
}, {
    label: 'Редактор',
    children: [
        { label: 'Отменить', action: 'undo' },
        { label: 'Возвратить', action: 'redo' },
        { label: 'Копировать', action: 'copy' },
        { label: 'Вырезать', action: 'cut' },
        { label: 'Вставить', action: 'paste' },
    ]
}];

function renderMenu(items, level) {
    const panel = document.createElement('div');
    panel.className = 'menu-panel';
    panel.dataset.level = level || 0;

    items.forEach(item => {
        const hasChildren = item.children && item.children.length > 0;
        const div = document.createElement('div');
        div.className = 'menu-item' + (hasChildren ? ' has-children' : ' leaf');
        const labelSpan = document.createElement('span');
        labelSpan.className = 'label';
        labelSpan.textContent = item.label;
        div.appendChild(labelSpan);
        if (hasChildren) {
            const arrowSpan = document.createElement('span');
            arrowSpan.className = 'arrow';
            arrowSpan.textContent = '›';
            div.appendChild(arrowSpan);
            const wrapper = document.createElement('div');
            wrapper.className = 'sub-menu-wrapper';
            wrapper.appendChild(renderMenu(item.children, (level || 0) + 1));
            div.appendChild(wrapper);
        }
        div.addEventListener('click', e => {
            e.stopPropagation();
            if (item.action) invokeAction(item.action);
            if (!hasChildren) closeMenu();
            div.style.background = '#3f3f46';
            setTimeout(() => div.style.background = '', 180);
        });
        panel.appendChild(div);
    });
    return panel;
}

const menuSystem = document.getElementById('menu-system');
const hamburger = document.getElementById('hamburger');
let mainMenuPanel = null;
let isMenuOpen = false;
let closeTimer = null;
let justOpened = false;
const CLOSE_DELAY = 500;

function buildMainMenu() {
    const old = menuSystem.querySelector('.menu-panel.main-menu');
    if (old) old.remove();
    const panel = renderMenu(menuData, 0);
    panel.className += ' main-menu';
    panel.style.position = 'absolute';
    panel.style.top = '0px';
    panel.style.left = '0px';
    menuSystem.appendChild(panel);
    mainMenuPanel = panel;
}

function positionMenu(clientX, clientY) {
    const panel = mainMenuPanel;
    let top = clientY + 3;
    let left = clientX + 3;
    panel.style.display = 'block';
    panel.style.opacity = '0';
    panel.style.transform = 'scale(0.96)';
    panel.style.pointerEvents = 'none';
    void panel.offsetHeight;

    const pw = panel.offsetWidth || 220;
    const ph = panel.offsetHeight || 300;

    if (left + pw + 20 > window.innerWidth) left = window.innerWidth - pw - 20;
    if (top + ph + 20 > window.innerHeight) top = window.innerHeight - ph - 20;
    if (top < 10) top = 10;
    if (left < 10) left = 10;

    panel.style.top = top + 'px';
    panel.style.left = left + 'px';
    panel.style.display = '';
    panel.style.opacity = '';
    panel.style.transform = '';
    panel.style.pointerEvents = '';
}

function openMenu(clientX, clientY) {
    if (!mainMenuPanel) buildMainMenu();
    if (isMenuOpen) return;
    positionMenu(clientX, clientY);
    mainMenuPanel.classList.add('open');
    isMenuOpen = true;
    menuSystem.classList.add('active');
    cancelCloseTimer();
    justOpened = true;
    setTimeout(() => { justOpened = false; }, 200);
}

function closeMenu() {
    if (!isMenuOpen) return;
    if (mainMenuPanel) {
        mainMenuPanel.classList.remove('open');
        mainMenuPanel.style.display = '';
        mainMenuPanel.style.opacity = '';
        mainMenuPanel.style.transform = '';
        mainMenuPanel.style.pointerEvents = '';
    }
    isMenuOpen = false;
    menuSystem.classList.remove('active');
    cancelCloseTimer();
    justOpened = false;
}

function startCloseTimer() {
    if (justOpened) return;
    if (closeTimer) clearTimeout(closeTimer);
    closeTimer = setTimeout(() => { closeMenu(); closeTimer = null; }, CLOSE_DELAY);
}

function cancelCloseTimer() {
    if (closeTimer) { clearTimeout(closeTimer); closeTimer = null; }
}

function isRelatedToMenu(related) {
    if (!related) return false;
    return related.closest('.menu-panel') || related.closest('.sub-menu-wrapper')
        || related === hamburger || related.closest('#hamburger');
}

hamburger.addEventListener('click', e => {
    e.stopPropagation();
    if (isMenuOpen) return;
    openMenu(e.clientX, e.clientY);
});

hamburger.addEventListener('mouseenter', () => { if (isMenuOpen) cancelCloseTimer(); });
hamburger.addEventListener('mouseleave', e => {
    if (!isMenuOpen) return;
    isRelatedToMenu(e.relatedTarget) ? cancelCloseTimer() : startCloseTimer();
});

menuSystem.addEventListener('mouseenter', e => {
    if (e.target.closest('.menu-panel')) cancelCloseTimer();
}, true);

menuSystem.addEventListener('mouseleave', e => {
    if (!isMenuOpen) return;
    isRelatedToMenu(e.relatedTarget) ? cancelCloseTimer() : startCloseTimer();
}, true);

document.addEventListener('keydown', e => {
    if (isMenuOpen) {
        if (e.code === 'Escape') closeMenu();
        return;
    }
    const ctrl = e.ctrlKey || e.metaKey;
    if (!ctrl) return;
    switch (e.code) {
        case 'KeyN': e.preventDefault(); invokeAction('new'); break;
        case 'KeyO': e.preventDefault(); invokeAction('open'); break;
        case 'KeyS':
            e.preventDefault();
            invokeAction(e.shiftKey ? 'save_as' : 'save');
            break;
        case 'KeyW': e.preventDefault(); invokeAction('close'); break;
        case 'Tab': e.preventDefault(); switchToNextTab(); break;
    }
});

// ─── Инициализация ───
applyTheme(DEFAULT_THEME);
buildMainMenu();
initTabs();
