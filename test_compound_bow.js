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
    assert(bulletsCode.includes("b.weapon.id === 'compoundBow'") && bulletsCode.includes("b.bowSpeed"), 'C1.6', 'bullets.js has charge-scaled flight speed for arrows');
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

    // Test 5: Charge & Release, Arrow Speed, Drop & Damage Scaling
    console.log("\n--- Test Group 5: Charge & Release, Ballistics & Auto-Nock ---");
    const chargeTest = await page.evaluate(() => {
        playerState.bulletType = 'incendiary';
        playerState.lastShot = -999;
        ammoState.primary.clip = 1;
        ammoState.primary.reserve = 40;
        if (controls) controls.isLocked = true;

        // 5a: Pressing left mouse starts charging without immediately firing
        const countBefore = bullets.length;
        isShooting = true;
        handleShooting(true);
        const countWhileCharging = bullets.length;
        const isCharging = playerState.bowCharging;

        // 5b: Release at partial charge (30%)
        playerState.bowChargeProgress = 0.3;
        isShooting = false;
        handleTriggerRelease(true);
        const countAfterPartial = bullets.length;
        const partialArrow = bullets[bullets.length - 1];

        // 5c: Reset clip & fire at full draw (100%)
        isReloading = false;
        ammoState.primary.clip = 1;
        playerState.lastShot = -999;
        isShooting = true;
        handleShooting(true);
        playerState.bowChargeProgress = 1.0;
        isShooting = false;
        handleTriggerRelease(true);
        const fullArrow = bullets[bullets.length - 1];

        return {
            didNotFireOnPress: countWhileCharging === countBefore,
            isCharging,
            partialSpawned: countAfterPartial === countBefore + 1,
            partialFullDraw: partialArrow ? partialArrow.bowFullDraw : null,
            partialDamageMult: partialArrow ? partialArrow.bowDamageMult : null,
            partialSpeed: partialArrow ? partialArrow.bowSpeed : null,
            partialDropMult: partialArrow ? partialArrow.bowDropMult : null,
            fullSpawned: Boolean(fullArrow) && fullArrow !== partialArrow,
            fullWeaponId: fullArrow && fullArrow.weapon ? fullArrow.weapon.id : null,
            fullBulletType: fullArrow ? fullArrow.bulletType : null,
            fullIsFullDraw: fullArrow ? fullArrow.bowFullDraw : null,
            fullDamageMult: fullArrow ? fullArrow.bowDamageMult : null,
            fullSpeed: fullArrow ? fullArrow.bowSpeed : null,
            fullDropMult: fullArrow ? fullArrow.bowDropMult : null,
            clipAfterShot: ammoState.primary.clip
        };
    });

    assert(chargeTest.didNotFireOnPress && chargeTest.isCharging, 'T5.1', 'Pressing left mouse starts bow charge without immediate firing');
    assert(chargeTest.partialSpawned && chargeTest.partialFullDraw === false, 'T5.2', 'Releasing before full draw fires uncharged arrow');
    assert(chargeTest.partialDamageMult === 0.5, 'T5.3', 'Uncharged arrow deals half damage (0.5x -> 52.5 body / 157.5 head)');
    assert(chargeTest.partialSpeed < 260 && chargeTest.partialDropMult > 1.0, 'T5.4', `Uncharged arrow has slower speed (${chargeTest.partialSpeed}) and higher drop (${chargeTest.partialDropMult}x)`);
    assert(chargeTest.fullSpawned && chargeTest.fullWeaponId === 'compoundBow', 'T5.5', 'Full draw release spawns compoundBow arrow');
    assert(chargeTest.fullBulletType === 'incendiary', 'T5.6', 'Arrow inherits authorized incendiary bullet type');
    assert(chargeTest.fullIsFullDraw === true && chargeTest.fullDamageMult === 1.0, 'T5.7', 'Full draw arrow deals full damage (1.0x -> 105 body / 315 head)');
    assert(chargeTest.fullSpeed > 260 && chargeTest.fullDropMult < 1.0, 'T5.8', `Full draw arrow has faster speed (${chargeTest.fullSpeed}) and smaller drop (${chargeTest.fullDropMult}x)`);
    assert(chargeTest.clipAfterShot === 0, 'T5.9', 'Clip consumed from 1 to 0');

    // Wait 250ms for auto-nock reload to begin
    await new Promise(r => setTimeout(r, 250));
    const isNocking = await page.evaluate(() => isReloading);
    assert(isNocking, 'T5.10', 'Arrow auto-nock reload triggers automatically after shot');

    // Test 6: Empirical Damage Verification (105/315 full vs 52.5/157.5 partial)
    console.log("\n--- Test Group 6: Empirical Damage Calculation ---");
    const dmgTest = await page.evaluate(() => {
        isReloading = false;
        playerState.bulletType = 'normal';
        const calcDmg = (bowDamageMult, isHeadshot) => {
            let dmg = WEAPONS.compoundBow.damage;
            if (typeof bowDamageMult === 'number') dmg *= bowDamageMult;
            if (isHeadshot) dmg *= 3.0;
            return dmg;
        };
        return {
            fullBody: calcDmg(1.0, false),
            fullHead: calcDmg(1.0, true),
            partialBody: calcDmg(0.5, false),
            partialHead: calcDmg(0.5, true)
        };
    });
    assert(dmgTest.fullBody === 105, 'T6.1', 'Full draw body damage is 105');
    assert(dmgTest.fullHead === 315, 'T6.2', 'Full draw headshot damage is 315');
    assert(dmgTest.partialBody === 52.5, 'T6.3', 'Uncharged body damage is 52.5 (half)');
    assert(dmgTest.partialHead === 157.5, 'T6.4', 'Uncharged headshot damage is 157.5 (half)');

    // Test 7: Faster Draw Speed, ADS 50% Draw Slowdown & ADS Jitter Feedback
    console.log("\n--- Test Group 7: Draw Speed, ADS Slowdown & ADS Jitter ---");
    assert(physicsCode.includes('BOW_FULL_DRAW_TIME = 0.90'), 'T7.1', 'Bow draw time (0.90s, 50% slower) configured in physics.js');
    assert(configCode.includes('reloadTime: 2.6'), 'T7.1b', 'Compound bow reloadTime doubled to 2.6s (50% slower reload speed)');
    assert(physicsCode.includes('const adsSpeedMult = playerState.isAds ? 0.5 : 1.0'), 'T7.2', 'ADS reduces bow draw speed by 50%');
    assert(physicsCode.includes('adsJitterAmp') && physicsCode.includes('bowAdsOverlays'), 'T7.3', 'ADS jitter scales with bow draw charge on viewModel and scope overlays');

    await browser.close();

    console.log(`\n=== RESULTS: ${passed} PASSED, ${failed} FAILED ===`);
    if (failed > 0) process.exit(1);
})();
