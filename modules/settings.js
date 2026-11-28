/**
 * Tactical Game Settings & Crosshair Customizer Module
 * Provides comprehensive options for crosshair styling, controls sensitivity,
 * audio volume, and visual preferences with realtime preview and localStorage persistence.
 */

const SETTINGS_STORAGE_KEY = 'game_tactical_settings_v1';

const DEFAULT_GAME_SETTINGS = {
    crosshair: {
        style: 'cross',       // 'cross', 'dot', 't', 'circle'
        color: '#00f0ff',
        length: 10,
        thickness: 2,
        gap: 5,
        opacity: 0.95,
        dot: true,
        dotSize: 3,
        outline: true,
        dynamic: true
    },
    controls: {
        mouseSensitivity: 1.0,
        adsSensitivityRatio: 0.8,
        invertY: false
    },
    audio: {
        masterVolume: 1.0
    },
    visual: {
        showDamageNumbers: true,
        damageNumberOpacity: 0.55
    }
};

// Global active settings instance
let gameSettings = loadGameSettings();

/**
 * Deep-clone an object
 */
function cloneSettings(obj) {
    return JSON.parse(JSON.stringify(obj));
}

/**
 * Load settings from localStorage with fallback to defaults
 */
function loadGameSettings() {
    let settings = cloneSettings(DEFAULT_GAME_SETTINGS);
    try {
        if (typeof localStorage !== 'undefined') {
            const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed && typeof parsed === 'object') {
                    if (parsed.crosshair) Object.assign(settings.crosshair, parsed.crosshair);
                    if (parsed.controls) Object.assign(settings.controls, parsed.controls);
                    if (parsed.audio) Object.assign(settings.audio, parsed.audio);
                    if (parsed.visual) Object.assign(settings.visual, parsed.visual);
                }
            }
        }
    } catch (e) {
        console.warn('Failed to load settings from localStorage:', e);
    }
    return settings;
}

/**
 * Save current settings to localStorage
 */
function saveGameSettings() {
    try {
        if (typeof localStorage !== 'undefined') {
            localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(gameSettings));
        }
    } catch (e) {
        console.warn('Failed to save settings to localStorage:', e);
    }
}

/**
 * Apply crosshair CSS variables and classes to target elements
 */
function applyCrosshairToElement(el, ch) {
    if (!el) return;
    const shadowVal = ch.outline ? '0 0 1px #000, 0 0 4px rgba(0,0,0,0.9)' : 'none';
    el.style.setProperty('--ch-color', ch.color);
    el.style.setProperty('--ch-length', `${ch.length}px`);
    el.style.setProperty('--ch-thickness', `${ch.thickness}px`);
    el.style.setProperty('--ch-gap', `${ch.gap}px`);
    el.style.setProperty('--ch-opacity', ch.opacity);
    el.style.setProperty('--ch-dot-size', `${ch.dotSize}px`);
    el.style.setProperty('--ch-shadow', shadowVal);

    el.classList.remove('ch-style-dot', 'ch-style-t', 'ch-style-circle', 'ch-no-dot');
    if (ch.style === 'dot') el.classList.add('ch-style-dot');
    else if (ch.style === 't') el.classList.add('ch-style-t');
    else if (ch.style === 'circle') el.classList.add('ch-style-circle');

    if (!ch.dot) el.classList.add('ch-no-dot');
}

/**
 * Apply all crosshair settings to in-game reticle and preview box
 */
function applyCrosshairSettings() {
    const ch = gameSettings.crosshair;
    const hudCh = document.getElementById('crosshair');
    if (hudCh) applyCrosshairToElement(hudCh, ch);

    const prevCh = document.getElementById('ch-preview-container');
    if (prevCh) {
        applyCrosshairToElement(prevCh, ch);
        // Explicitly position preview lines based on gap
        const prevTop = document.getElementById('ch-prev-top');
        const prevBottom = document.getElementById('ch-prev-bottom');
        const prevLeft = document.getElementById('ch-prev-left');
        const prevRight = document.getElementById('ch-prev-right');
        if (prevTop) prevTop.style.top = `calc(50% - ${ch.gap}px)`;
        if (prevBottom) prevBottom.style.top = `calc(50% + ${ch.gap}px)`;
        if (prevLeft) prevLeft.style.left = `calc(50% - ${ch.gap}px)`;
        if (prevRight) prevRight.style.left = `calc(50% + ${ch.gap}px)`;
    }
}

/**
 * Apply visual settings (e.g. damage number opacity & visibility)
 */
function applyVisualSettings() {
    const dmgContainer = document.getElementById('damage-numbers');
    if (dmgContainer) {
        dmgContainer.style.opacity = gameSettings.visual.damageNumberOpacity;
        dmgContainer.style.display = gameSettings.visual.showDamageNumbers ? 'block' : 'none';
    }
}

/**
 * Apply audio settings to global sound system
 */
function applyAudioSettings() {
    if (typeof window !== 'undefined') {
        window.masterVolume = gameSettings.audio.masterVolume;
    }
}

/**
 * Apply all settings across the game
 */
function applyAllSettings() {
    applyCrosshairSettings();
    applyVisualSettings();
    applyAudioSettings();
}

/**
 * Synchronize UI inputs inside the settings modal to match current gameSettings
 */
function syncSettingsUIFromState() {
    const ch = gameSettings.crosshair;
    const ctl = gameSettings.controls;
    const vis = gameSettings.visual;
    const aud = gameSettings.audio;

    // Crosshair style radio/chips
    document.querySelectorAll('.ch-style-btn').forEach(btn => {
        const style = btn.getAttribute('data-style');
        btn.classList.toggle('active', style === ch.style);
    });

    // Crosshair color
    const colorInput = document.getElementById('setting-ch-color');
    if (colorInput) colorInput.value = ch.color;
    document.querySelectorAll('.ch-color-preset').forEach(btn => {
        const c = btn.getAttribute('data-color');
        btn.classList.toggle('active', c && c.toLowerCase() === ch.color.toLowerCase());
    });

    // Sliders
    syncSlider('setting-ch-length', 'val-ch-length', ch.length, `${ch.length}px`);
    syncSlider('setting-ch-thickness', 'val-ch-thickness', ch.thickness, `${ch.thickness}px`);
    syncSlider('setting-ch-gap', 'val-ch-gap', ch.gap, `${ch.gap}px`);
    syncSlider('setting-ch-opacity', 'val-ch-opacity', Math.round(ch.opacity * 100), `${Math.round(ch.opacity * 100)}%`);
    syncSlider('setting-ch-dotsize', 'val-ch-dotsize', ch.dotSize, `${ch.dotSize}px`);

    // Toggles
    syncCheckbox('setting-ch-dot', ch.dot);
    syncCheckbox('setting-ch-outline', ch.outline);
    syncCheckbox('setting-ch-dynamic', ch.dynamic);

    // Controls
    syncSlider('setting-ctl-sens', 'val-ctl-sens', ctl.mouseSensitivity, `${ctl.mouseSensitivity.toFixed(2)}x`);
    syncSlider('setting-ctl-adssens', 'val-ctl-adssens', ctl.adsSensitivityRatio, `${ctl.adsSensitivityRatio.toFixed(2)}x`);
    syncCheckbox('setting-ctl-inverty', ctl.invertY);

    // Audio & Visual
    syncSlider('setting-aud-vol', 'val-aud-vol', Math.round(aud.masterVolume * 100), `${Math.round(aud.masterVolume * 100)}%`);
    syncCheckbox('setting-vis-dmg', vis.showDamageNumbers);
    syncSlider('setting-vis-dmg-opacity', 'val-vis-dmg-opacity', Math.round(vis.damageNumberOpacity * 100), `${Math.round(vis.damageNumberOpacity * 100)}%`);
}

function syncSlider(sliderId, labelId, value, displayStr) {
    const slider = document.getElementById(sliderId);
    if (slider) slider.value = value;
    const label = document.getElementById(labelId);
    if (label) label.textContent = displayStr;
}

function syncCheckbox(chkId, checked) {
    const chk = document.getElementById(chkId);
    if (chk) chk.checked = Boolean(checked);
}

/**
 * Open Settings Modal
 */
function openSettingsModal() {
    const modal = document.getElementById('settings-modal');
    if (!modal) return;
    syncSettingsUIFromState();
    applyCrosshairSettings();
    modal.classList.remove('hidden');
    modal.classList.add('active');

    // Exit pointer lock so user can interact with settings controls
    if (typeof controls !== 'undefined' && controls && controls.isLocked) {
        if (document.exitPointerLock) document.exitPointerLock();
    }
}

/**
 * Close Settings Modal
 */
function closeSettingsModal() {
    const modal = document.getElementById('settings-modal');
    if (!modal) return;
    saveGameSettings();
    modal.classList.add('hidden');
    modal.classList.remove('active');

    if (typeof updatePointerLockPrompt === 'function') {
        updatePointerLockPrompt();
    }
}

/**
 * Toggle Settings Modal
 */
function toggleSettingsModal() {
    const modal = document.getElementById('settings-modal');
    if (!modal) return;
    if (modal.classList.contains('hidden')) {
        openSettingsModal();
    } else {
        closeSettingsModal();
    }
}

/**
 * Reset Crosshair to default
 */
function resetCrosshairSettings() {
    gameSettings.crosshair = cloneSettings(DEFAULT_GAME_SETTINGS.crosshair);
    saveGameSettings();
    syncSettingsUIFromState();
    applyCrosshairSettings();
}

/**
 * Reset all settings to defaults
 */
function resetAllSettings() {
    gameSettings = cloneSettings(DEFAULT_GAME_SETTINGS);
    saveGameSettings();
    syncSettingsUIFromState();
    applyAllSettings();
}

/**
 * Switch Settings Tab
 */
function switchSettingsTab(tabName) {
    document.querySelectorAll('.settings-tab-btn').forEach(btn => {
        btn.classList.toggle('active', btn.getAttribute('data-tab') === tabName);
    });
    document.querySelectorAll('.settings-tab-pane').forEach(pane => {
        pane.classList.toggle('active', pane.getAttribute('data-pane') === tabName);
    });
}

/**
 * Setup Event Listeners for UI components
 */
function initSettingsEventListeners() {
    // Tab switching
    document.querySelectorAll('.settings-tab-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const tab = btn.getAttribute('data-tab');
            if (tab) switchSettingsTab(tab);
        });
    });

    // Crosshair style buttons
    document.querySelectorAll('.ch-style-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const style = btn.getAttribute('data-style');
            if (style) {
                gameSettings.crosshair.style = style;
                syncSettingsUIFromState();
                applyCrosshairSettings();
                saveGameSettings();
            }
        });
    });

    // Crosshair color presets
    document.querySelectorAll('.ch-color-preset').forEach(btn => {
        btn.addEventListener('click', () => {
            const color = btn.getAttribute('data-color');
            if (color) {
                gameSettings.crosshair.color = color;
                syncSettingsUIFromState();
                applyCrosshairSettings();
                saveGameSettings();
            }
        });
    });

    // Crosshair color picker input
    const colorInput = document.getElementById('setting-ch-color');
    if (colorInput) {
        colorInput.addEventListener('input', (e) => {
            gameSettings.crosshair.color = e.target.value;
            syncSettingsUIFromState();
            applyCrosshairSettings();
            saveGameSettings();
        });
    }

    // Crosshair sliders
    bindSlider('setting-ch-length', 'val-ch-length', (v) => {
        gameSettings.crosshair.length = parseInt(v, 10);
        return `${gameSettings.crosshair.length}px`;
    });
    bindSlider('setting-ch-thickness', 'val-ch-thickness', (v) => {
        gameSettings.crosshair.thickness = parseInt(v, 10);
        return `${gameSettings.crosshair.thickness}px`;
    });
    bindSlider('setting-ch-gap', 'val-ch-gap', (v) => {
        gameSettings.crosshair.gap = parseInt(v, 10);
        return `${gameSettings.crosshair.gap}px`;
    });
    bindSlider('setting-ch-opacity', 'val-ch-opacity', (v) => {
        gameSettings.crosshair.opacity = parseInt(v, 10) / 100;
        return `${parseInt(v, 10)}%`;
    });
    bindSlider('setting-ch-dotsize', 'val-ch-dotsize', (v) => {
        gameSettings.crosshair.dotSize = parseInt(v, 10);
        return `${gameSettings.crosshair.dotSize}px`;
    });

    // Crosshair toggles
    bindCheckbox('setting-ch-dot', (checked) => {
        gameSettings.crosshair.dot = checked;
        applyCrosshairSettings();
    });
    bindCheckbox('setting-ch-outline', (checked) => {
        gameSettings.crosshair.outline = checked;
        applyCrosshairSettings();
    });
    bindCheckbox('setting-ch-dynamic', (checked) => {
        gameSettings.crosshair.dynamic = checked;
        applyCrosshairSettings();
    });

    // Controls sliders & toggles
    bindSlider('setting-ctl-sens', 'val-ctl-sens', (v) => {
        gameSettings.controls.mouseSensitivity = parseFloat(v);
        return `${parseFloat(v).toFixed(2)}x`;
    });
    bindSlider('setting-ctl-adssens', 'val-ctl-adssens', (v) => {
        gameSettings.controls.adsSensitivityRatio = parseFloat(v);
        return `${parseFloat(v).toFixed(2)}x`;
    });
    bindCheckbox('setting-ctl-inverty', (checked) => {
        gameSettings.controls.invertY = checked;
    });

    // Audio & Visual
    bindSlider('setting-aud-vol', 'val-aud-vol', (v) => {
        gameSettings.audio.masterVolume = parseInt(v, 10) / 100;
        applyAudioSettings();
        return `${parseInt(v, 10)}%`;
    });
    bindCheckbox('setting-vis-dmg', (checked) => {
        gameSettings.visual.showDamageNumbers = checked;
        applyVisualSettings();
    });
    bindSlider('setting-vis-dmg-opacity', 'val-vis-dmg-opacity', (v) => {
        gameSettings.visual.damageNumberOpacity = parseInt(v, 10) / 100;
        applyVisualSettings();
        return `${parseInt(v, 10)}%`;
    });
}

function bindSlider(sliderId, labelId, onInput) {
    const slider = document.getElementById(sliderId);
    const label = document.getElementById(labelId);
    if (!slider) return;
    slider.addEventListener('input', (e) => {
        const text = onInput(e.target.value);
        if (label && text) label.textContent = text;
        applyCrosshairSettings();
        saveGameSettings();
    });
}

function bindCheckbox(chkId, onChange) {
    const chk = document.getElementById(chkId);
    if (!chk) return;
    chk.addEventListener('change', (e) => {
        onChange(e.target.checked);
        saveGameSettings();
    });
}

// Initialize on page load
if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => {
            applyAllSettings();
            initSettingsEventListeners();
        });
    } else {
        applyAllSettings();
        initSettingsEventListeners();
    }
}

// Global exports
if (typeof window !== 'undefined') {
    window.gameSettings = gameSettings;
    window.DEFAULT_GAME_SETTINGS = DEFAULT_GAME_SETTINGS;
    window.openSettingsModal = openSettingsModal;
    window.closeSettingsModal = closeSettingsModal;
    window.toggleSettingsModal = toggleSettingsModal;
    window.resetCrosshairSettings = resetCrosshairSettings;
    window.resetAllSettings = resetAllSettings;
    window.switchSettingsTab = switchSettingsTab;
    window.applyCrosshairSettings = applyCrosshairSettings;
}
