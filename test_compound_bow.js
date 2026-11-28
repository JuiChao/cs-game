/**
 * Test Suite: Compound Bow (复合弓) Verification
 */
const puppeteer = require('puppeteer');
const path = require('path');
const fs = require('fs');

(async () => {
    console.log("=== STARTING COMPOUND BOW (复合弓) TEST SUITE ===");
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

    // --- Phase 1: Static Code Contracts ---
    console.log("\n--- Phase 1: Static Code Contracts ---");
    const configCode = fs.readFileSync(path.join(__dirname, 'modules', 'config.js'), 'utf8');
    const combatCode = fs.readFileSync(path.join(__dirname, 'modules', 'combat.js'), 'utf8');
    const bulletsCode = fs.readFileSync(path.join(__dirname, 'modules', 'bullets.js'), 'utf8');
    const physicsCode = fs.readFileSync(path.join(__dirname, 'modules', 'physics.js'), 'utf8');
    const shopCode = fs.readFileSync(path.join(__dirname, 'modules', 'shop.js'), 'utf8');
    const soundCode = fs.readFileSync(path.join(__dirname, 'modules', 'sound.js'), 'utf8');

    assert(configCode.includes("compoundBow: {"), 'C1.1', 'WEAPONS contains compoundBow definition');
    assert(configCode.includes("damage: 105"), 'C1.2', 'compoundBow has high damage (105)');
    assert(configCode.includes("spread: 0.0003"), 'C1.3', 'compoundBow has extreme hip-fire accuracy (spread: 0.0003)');
    assert(configCode.includes("BOW_ALLOWED_BULLETS"), 'C1.4', 'BOW_ALLOWED_BULLETS restriction array is defined');
    assert(soundCode.includes("weaponId === 'compoundBow'"), 'C1.5', 'sound.js has dedicated compound bow whisper sound logic');
    assert(bulletsCode.includes("b.weapon.id === 'compoundBow'") && bulletsCode.includes("speed = 260"), 'C1.6', 'bullets.js has slower flight speed (260) for arrows');
    assert(physicsCode.includes("weapon.id === 'compoundBow'"), 'C1.7', 'physics.js excludes compound bow from jumping/walking spread multipliers');
    assert(shopCode.includes("w.id === 'compoundBow'") && shopCode.includes("BOW_ALLOWED_BULLETS"), 'C1.8', 'shop.js blocks unauthorized bullet purchases for compound bow');

    // --- Phase 2: Headless Browser Interactive Verification ---
    console.log("\n--- Phase 2: In-Game Interactive Verification ---");
    const browser = await puppeteer.launch({
        headless: 'new',
        args: ['--no-sandbox', '--disable-setuid-sandbox']
    });
    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 720 });
    page.on('pageerror', err => console.error('PAGE ERROR:', err.message));

    const fileUrl = 'file:///' + path.join(__dirname, 'index.html').replace(/\\/g, '/');
    await page.goto(fileUrl, { waitUntil: 'load' });

    // Test 1: Start game and buy Compound Bow
    console.log("\n--- Test Group 1: Acquisition & Telemetry ---");
    const buyResult = await page.evaluate(() => {
        startGame();
        playerCurrency = 10000;
        buyWeapon('compoundBow', 3600);
        const w = typeof getCurrentWeapon === 'function' ? getCurrentWeapon() : null;
        const clip = ammoState.primary.clip;
        const reserve = ammoState.primary.reserve;
        const hudName = document.getElementById('weapon-name') ? document.getElementById('weapon-name').innerText : '';
        return {
            weaponId: w ? w.id : null,
            damage: w ? w.damage : null,
            clip,
            reserve,
            hudName
        };
    });

    assert(buyResult.weaponId === 'compoundBow', 'T1.1', 'Compound Bow successfully equipped to primary slot');
    assert(buyResult.damage === 105, 'T1.2', 'Equipped Compound Bow damage is 105');
    assert(buyResult.clip === 1, 'T1.3', 'Compound Bow has 1 arrow nocked in clip');
    assert(buyResult.reserve === 40, 'T1.4', 'Compound Bow has 40 reserve arrows');
    assert(buyResult.hudName.includes('复合弓'), 'T1.5', 'HUD displays 复合弓');

    // Test 2: 3D Viewmodel structure
    console.log("\n--- Test Group 2: 3D Viewmodel & Arrow ---");
    const viewmodelTest = await page.evaluate(() => {
        const vm = playerState.viewModel;
        if (!vm) return { exists: false };
        let hasMag = false;
        let childCount = 0;
        vm.traverse(c => {
            childCount++;
            if (c.name === 'magazine') hasMag = true;
        });
        return {
            exists: true,
            hasMag,
            childCount,
            name: vm.name
        };
    });

    assert(viewmodelTest.exists, 'T2.1', 'Compound Bow 3D viewmodel is instantiated');
    assert(viewmodelTest.hasMag, 'T2.2', 'Viewmodel contains nocked arrow named "magazine" for reload compatibility');
    assert(viewmodelTest.childCount > 10, 'T2.3', 'Viewmodel contains detailed riser, limbs, cams, string and sight');

    // Test 3: Bullet Restriction Filtering
    console.log("\n--- Test Group 3: Bullet Restriction Enforcing ---");
    const bulletRestrictTest = await page.evaluate(() => {
        // Disallowed types
        const testTypes = ['tracking', 'dual', 'shock', 'ricochet', 'fragment'];
        const blockedResults = [];
        for (const t of testTypes) {
            playerCurrency = 10000;
            buyBulletType(t);
            const isEquipped = playerState.bulletType === t;
            blockedResults.push(!isEquipped);
        }

        // Allowed types
        const allowedTypes = ['proximity', 'incendiary', 'poison', 'freeze', 'light'];
        const allowedResults = [];
        for (const t of allowedTypes) {
            playerCurrency = 10000;
            buyBulletType(t);
            allowedResults.push(playerState.bulletType === t);
        }

        return { blockedResults, allowedResults };
    });

    assert(bulletRestrictTest.blockedResults.every(r => r === true), 'T3.1', 'All 5 unauthorized bullets (tracking, dual, shock, ricochet, fragment) are blocked');
    assert(bulletRestrictTest.allowedResults.every(r => r === true), 'T3.2', 'All 5 authorized bullets (proximity, incendiary, poison, freeze, light) can be bought and equipped');

    // Test 4: hasBulletType filter integrity on arrows
    const bulletFilterIntegrity = await page.evaluate(() => {
        const dummyArrow = {
            weapon: WEAPONS.compoundBow,
            bulletType: 'shock',
            bulletTypes: ['shock', 'tracking', 'poison']
        };
        const hasShock = hasBulletType(dummyArrow, 'shock');
        const hasTracking = hasBulletType(dummyArrow, 'tracking');
        const hasPoison = hasBulletType(dummyArrow, 'poison');
        return { hasShock, hasTracking, hasPoison };
    });

    assert(bulletFilterIntegrity.hasShock === false, 'T4.1', 'hasBulletType suppresses shock on compound bow');
    assert(bulletFilterIntegrity.hasTracking === false, 'T4.2', 'hasBulletType suppresses tracking on compound bow');
    assert(bulletFilterIntegrity.hasPoison === true, 'T4.3', 'hasBulletType allows poison on compound bow');

    // Test 5: Shooting, Arrow Speed & Auto-Nock
    console.log("\n--- Test Group 5: Ballistics, Speed & Auto-Nock ---");
    const shotTest = await page.evaluate(() => {
        playerState.bulletType = 'incendiary';
        playerState.lastShot = -999;
        ammoState.primary.clip = 1;
        ammoState.primary.reserve = 40;
        if (controls) controls.isLocked = true;
        isShooting = true;
        
        const countBefore = bullets.length;
        handleShooting(true);
        isShooting = false;
        const countAfter = bullets.length;
        const arrow = bullets[bullets.length - 1];

        return {
            spawned: countAfter > countBefore,
            hasArrow: Boolean(arrow),
            weaponId: arrow && arrow.weapon ? arrow.weapon.id : null,
            bulletType: arrow ? arrow.bulletType : null,
            clipAfterShot: ammoState.primary.clip
        };
    });

    assert(shotTest.spawned, 'T5.1', 'Shooting Compound Bow spawns arrow entity');
    assert(shotTest.weaponId === 'compoundBow', 'T5.2', 'Arrow is tagged with compoundBow weapon');
    assert(shotTest.bulletType === 'incendiary', 'T5.3', 'Arrow inherits authorized incendiary bullet type');
    assert(shotTest.clipAfterShot === 0, 'T5.4', 'Clip consumed from 1 to 0');

    // Wait 250ms for auto-nock reload to begin
    await new Promise(r => setTimeout(r, 250));
    const isNocking = await page.evaluate(() => isReloading);
    assert(isNocking, 'T5.5', 'Arrow auto-nock reload triggers automatically after shot');

    await browser.close();

    console.log(`\n=== RESULTS: ${passed} PASSED, ${failed} FAILED ===`);
    if (failed > 0) process.exit(1);
})();
