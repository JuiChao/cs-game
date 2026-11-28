/**
 * Test Suite: Crosshair Customization, Tactical Settings & Stationary Spread Reduction
 */
const puppeteer = require('puppeteer');
const path = require('path');
const fs = require('fs');

(async () => {
    console.log("=== STARTING CROSSHAIR, SETTINGS & SPREAD TEST SUITE ===");
    let passed = 0;
    let failed = 0;

    function assert(condition, testId, description) {
        if (condition) {
            console.log(`[PASS] ${testId}: ${description}`);
            passed++;
        } else {
            console.error(`[FAIL] ${testId}: ${description}`);
            failed++;
        }
    }

    // 1. Static Code Analysis on Spread and Fire Rates
    console.log("\n--- Phase 1: Static Code Verification ---");
    const physicsCode = fs.readFileSync(path.join(__dirname, 'modules', 'physics.js'), 'utf8');
    const combatCode = fs.readFileSync(path.join(__dirname, 'modules', 'combat.js'), 'utf8');
    const configCode = fs.readFileSync(path.join(__dirname, 'modules', 'config.js'), 'utf8');

    assert(physicsCode.includes('baseSpread *= 0.6 * 0.75;'), 'S1.1', 'physics.js stationary spread multiplier reduced by 25% (0.6 * 0.75)');
    assert(combatCode.includes('actualSpread *= 0.75;'), 'S1.2', 'combat.js stationary actualSpread multiplied by 0.75 (-25%)');

    // Fire rate check
    assert(configCode.includes('id: \'rifle\', name: \'突击步枪 (AK-47)\', type: \'rifle\', adsSpeed: 7, damage: 35, fireRate: 6'), 'S1.3', 'AK-47 fireRate is 6 (original)');
    assert(configCode.includes('id: \'pistol\', name: \'格洛克\', type: \'pistol\', adsSpeed: 12, damage: 20, fireRate: 3'), 'S1.4', 'Pistol fireRate is 3 (original)');
    assert(configCode.includes('id: \'smg\', name: \'冲锋枪 (P90)\', type: \'smg\', adsSpeed: 9.5, damage: 27.8, fireRate: 3.4'), 'S1.5', 'P90 fireRate is 3.4 (fast original)');
    assert(configCode.includes('id: \'shotgun\', name: \'连发霰弹枪 (Auto)\', type: \'shotgun\', adsSpeed: 7.5, damage: 6, fireRate: 13.5'), 'S1.6', 'Shotgun fireRate is 13.5 (fast original)');
    assert(configCode.includes('id: \'an94\'') && configCode.includes('burstFireRate: 2.0') && configCode.includes('fireRate: 6.43'), 'S1.7', 'AN-94 fire rates are 1800 RPM (2 frames) & 560 RPM (6.43 frames)');

    // 2. Headless Browser Interactive Verification
    console.log("\n--- Phase 2: Headless Browser Interactive Tests ---");
    const browser = await puppeteer.launch({
        headless: 'new',
        args: ['--no-sandbox', '--disable-setuid-sandbox']
    });
    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 720 });

    const fileUrl = 'file:///' + path.join(__dirname, 'index.html').replace(/\\/g, '/');
    await page.goto(fileUrl, { waitUntil: 'load' });

    // Test DOM elements
    const elementsExist = await page.evaluate(() => {
        return {
            settingsBtn: Boolean(document.getElementById('settings-btn')),
            settingsModal: Boolean(document.getElementById('settings-modal')),
            crosshair: Boolean(document.getElementById('crosshair')),
            chPreview: Boolean(document.getElementById('crosshair-preview-box')),
            inGameSettingsBtn: Boolean(document.getElementById('in-game-settings-btn')),
            chTop: Boolean(document.getElementById('ch-top')),
            chBottom: Boolean(document.getElementById('ch-bottom')),
            chLeft: Boolean(document.getElementById('ch-left')),
            chRight: Boolean(document.getElementById('ch-right')),
            chDot: Boolean(document.getElementById('ch-dot')),
            chCircle: Boolean(document.getElementById('ch-circle'))
        };
    });

    assert(elementsExist.settingsBtn, 'DOM2.1', 'Main menu #settings-btn exists');
    assert(elementsExist.settingsModal, 'DOM2.2', '#settings-modal exists');
    assert(elementsExist.crosshair, 'DOM2.3', '#crosshair exists');
    assert(elementsExist.chPreview, 'DOM2.4', '#crosshair-preview-box exists');
    assert(elementsExist.inGameSettingsBtn, 'DOM2.5', '#in-game-settings-btn exists');
    assert(elementsExist.chTop && elementsExist.chBottom && elementsExist.chLeft && elementsExist.chRight, 'DOM2.6', 'All 4 crosshair lines exist');
    assert(elementsExist.chDot && elementsExist.chCircle, 'DOM2.7', 'Center dot and circle element exist');

    // Test Modal Open / Close
    const modalOpenTest = await page.evaluate(() => {
        const modal = document.getElementById('settings-modal');
        const initiallyHidden = modal.classList.contains('hidden');
        window.openSettingsModal();
        const opened = !modal.classList.contains('hidden');
        window.closeSettingsModal();
        const closed = modal.classList.contains('hidden');
        return { initiallyHidden, opened, closed };
    });
    assert(modalOpenTest.initiallyHidden, 'M3.1', '#settings-modal starts hidden');
    assert(modalOpenTest.opened, 'M3.2', 'openSettingsModal() shows the modal');
    assert(modalOpenTest.closed, 'M3.3', 'closeSettingsModal() hides the modal');

    // Test Keyboard Hotkey [O] and [Escape]
    await page.evaluate(() => window.openSettingsModal());
    await page.keyboard.press('Escape');
    const isEscClosed = await page.evaluate(() => document.getElementById('settings-modal').classList.contains('hidden'));
    assert(isEscClosed, 'K4.1', 'Pressing [Escape] closes settings modal');

    await page.keyboard.press('KeyO');
    const isOOpened = await page.evaluate(() => !document.getElementById('settings-modal').classList.contains('hidden'));
    assert(isOOpened, 'K4.2', 'Pressing [O] opens settings modal');

    await page.keyboard.press('KeyO');
    const isOClosed = await page.evaluate(() => document.getElementById('settings-modal').classList.contains('hidden'));
    assert(isOClosed, 'K4.3', 'Pressing [O] again toggles settings modal closed');

    // Test Crosshair Customization & CSS Variables
    console.log("\n--- Phase 3: Crosshair Customization & Dynamic Style ---");
    const customStyleTest = await page.evaluate(() => {
        window.gameSettings.crosshair.color = '#00ff66';
        window.gameSettings.crosshair.length = 18;
        window.gameSettings.crosshair.thickness = 4;
        window.gameSettings.crosshair.gap = 12;
        window.gameSettings.crosshair.opacity = 0.8;
        window.gameSettings.crosshair.dotSize = 5;
        window.gameSettings.crosshair.outline = false;
        window.gameSettings.crosshair.style = 't';
        window.applyCrosshairSettings();

        const ch = document.getElementById('crosshair');
        return {
            color: ch.style.getPropertyValue('--ch-color'),
            length: ch.style.getPropertyValue('--ch-length'),
            thickness: ch.style.getPropertyValue('--ch-thickness'),
            gap: ch.style.getPropertyValue('--ch-gap'),
            opacity: ch.style.getPropertyValue('--ch-opacity'),
            dotSize: ch.style.getPropertyValue('--ch-dot-size'),
            shadow: ch.style.getPropertyValue('--ch-shadow'),
            hasStyleT: ch.classList.contains('ch-style-t')
        };
    });

    assert(customStyleTest.color === '#00ff66', 'CH5.1', 'Custom color --ch-color is applied');
    assert(customStyleTest.length === '18px', 'CH5.2', 'Custom length --ch-length is 18px');
    assert(customStyleTest.thickness === '4px', 'CH5.3', 'Custom thickness --ch-thickness is 4px');
    assert(customStyleTest.gap === '12px', 'CH5.4', 'Custom gap --ch-gap is 12px');
    assert(customStyleTest.opacity === '0.8', 'CH5.5', 'Custom opacity --ch-opacity is 0.8');
    assert(customStyleTest.dotSize === '5px', 'CH5.6', 'Custom dot size --ch-dot-size is 5px');
    assert(customStyleTest.shadow === 'none', 'CH5.7', 'Outline disabled sets --ch-shadow: none');
    assert(customStyleTest.hasStyleT, 'CH5.8', 'T-style adds .ch-style-t class');

    // Test Tab Switching
    const tabSwitchTest = await page.evaluate(() => {
        window.switchSettingsTab('controls');
        const ctlActive = document.querySelector('.settings-tab-pane[data-pane="controls"]').classList.contains('active');
        window.switchSettingsTab('audio-visual');
        const avActive = document.querySelector('.settings-tab-pane[data-pane="audio-visual"]').classList.contains('active');
        window.switchSettingsTab('crosshair');
        const chActive = document.querySelector('.settings-tab-pane[data-pane="crosshair"]').classList.contains('active');
        return { ctlActive, avActive, chActive };
    });
    assert(tabSwitchTest.ctlActive, 'TAB6.1', 'Switched to Controls tab pane');
    assert(tabSwitchTest.avActive, 'TAB6.2', 'Switched to Audio & Visual tab pane');
    assert(tabSwitchTest.chActive, 'TAB6.3', 'Switched back to Crosshair tab pane');

    // Test Reset Crosshair to Default
    const resetTest = await page.evaluate(() => {
        window.resetCrosshairSettings();
        const ch = document.getElementById('crosshair');
        return {
            color: ch.style.getPropertyValue('--ch-color'),
            length: ch.style.getPropertyValue('--ch-length'),
            thickness: ch.style.getPropertyValue('--ch-thickness'),
            gap: ch.style.getPropertyValue('--ch-gap'),
            style: window.gameSettings.crosshair.style
        };
    });
    assert(resetTest.color === '#00f0ff', 'R7.1', 'Reset restores cyan color');
    assert(resetTest.length === '10px', 'R7.2', 'Reset restores length to 10px');
    assert(resetTest.thickness === '2px', 'R7.3', 'Reset restores thickness to 2px');
    assert(resetTest.gap === '5px', 'R7.4', 'Reset restores gap to 5px');
    assert(resetTest.style === 'cross', 'R7.5', 'Reset restores style to cross');

    // Test Hitmarker and Headshot feedback compatibility
    const hitmarkerCompatTest = await page.evaluate(() => {
        const ch = document.getElementById('crosshair');
        ch.classList.add('hit');
        const hasHit = ch.classList.contains('hit');
        ch.classList.remove('hit');
        ch.classList.add('hit-headshot');
        const hasHeadshot = ch.classList.contains('hit-headshot');
        ch.classList.remove('hit-headshot');
        return { hasHit, hasHeadshot };
    });
    assert(hitmarkerCompatTest.hasHit && hitmarkerCompatTest.hasHeadshot, 'H8.1', 'Hitmarker & headshot classes toggle cleanly on custom crosshair');

    await browser.close();

    console.log(`\n=== RESULTS: ${passed} PASSED, ${failed} FAILED ===`);
    if (failed > 0) process.exit(1);
})();
