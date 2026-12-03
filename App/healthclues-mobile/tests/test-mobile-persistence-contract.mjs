import assert from "node:assert/strict";
import fs from "node:fs";

const world = fs.readFileSync(new URL("../src/hooks/useWorld.ts", import.meta.url), "utf8");
const service = fs.readFileSync(new URL("../src/services/healthclues.ts", import.meta.url), "utf8");
const toolkit = fs.readFileSync(new URL("../src/services/toolkitStorage.ts", import.meta.url), "utf8");
const detective = fs.readFileSync(new URL("../src/modules/detective/detectiveService.ts", import.meta.url), "utf8");
const onboarding = fs.readFileSync(new URL("../src/services/onboarding.ts", import.meta.url), "utf8");
const herbal = fs.readFileSync(new URL("../src/modules/herbal/HerbalGardenModal.tsx", import.meta.url), "utf8");
const roadmap = fs.readFileSync(new URL("../src/modules/roadmap/PostTourRoadmapModal.tsx", import.meta.url), "utf8");
const layout = fs.readFileSync(new URL("../app/(game)/_layout.tsx", import.meta.url), "utf8");
const villageTutorial = fs.readFileSync(new URL("../src/modules/mascot/VillageTutorialModal.tsx", import.meta.url), "utf8");
const houseGift = fs.readFileSync(new URL("../src/modules/mascot/HouseGiftCelebration.tsx", import.meta.url), "utf8");
const interactiveTour = fs.readFileSync(new URL("../src/modules/tour/InteractiveTourCard.tsx", import.meta.url), "utf8");
const cinematicTour = fs.readFileSync(new URL("../src/modules/tour/VillageCinematicTourModal.tsx", import.meta.url), "utf8");
const villageTourService = fs.readFileSync(new URL("../src/modules/tour/villageTourService.ts", import.meta.url), "utf8");
const mascotHelper = fs.readFileSync(new URL("../src/modules/mascot/PermanentMascotHelper.tsx", import.meta.url), "utf8");
const economy = fs.readFileSync(new URL("../src/modules/economy/economyStorage.ts", import.meta.url), "utf8");
const auth = fs.readFileSync(new URL("../src/services/auth.ts", import.meta.url), "utf8");
const adapter = fs.readFileSync(new URL("../Gametrinhtham/dataAdapter.ts", import.meta.url), "utf8");
const component = fs.readFileSync(new URL("../Gametrinhtham/MobileDetectiveGame.tsx", import.meta.url), "utf8");
const solveRoute = fs.readFileSync(new URL("../../../src/app/api/healthclues/mobile-detective/solve/route.ts", import.meta.url), "utf8");
const route = fs.readFileSync(new URL("../../../src/app/api/healthclues/mobile-progress/route.ts", import.meta.url), "utf8");
const worldRoute = fs.readFileSync(new URL("../../../src/app/api/healthclues/world/route.ts", import.meta.url), "utf8");

assert.doesNotMatch(world, /AsyncStorage|localStorage/);
assert.match(world, /fetchMobileProgress/);
assert.match(world, /saveMobileGoals/);
assert.match(world, /saveMobileCheckin/);
assert.match(service, /mobile-progress/);
assert.match(toolkit, /mobile-toolkit/);
assert.doesNotMatch(detective, /AsyncStorage|localStorage/);
assert.doesNotMatch(economy, /AsyncStorage|COINS_STORAGE_KEY|TOTAL_EXP_STORAGE_KEY/);
assert.doesNotMatch(auth, /demo-jwt-token|dev-fallback-token|demo-refresh-token|dev-fallback-refresh/);
assert.match(adapter, /getStoredSession/);
assert.match(component, /onPress=\{\(\) => setMode\("scene"\)\}/);
assert.match(solveRoute, /selectedConclusionIds/);
assert.match(solveRoute, /wrongConclusionAttempts/);
assert.match(solveRoute, /puzzleStates/);
for (const source of [onboarding, herbal, roadmap, layout, economy]) {
  assert.doesNotMatch(source, /healthclues-user-goals|healthclues-total-exp|healthclues-checkin-|healthclues_solved_cases_v1/);
}
assert.match(detective, /mobile-detective\/(campaign|solve)/);
assert.match(route, /requireUser/);
assert.match(route, /healthclues_profiles/);
assert.match(route, /healthclues_xp_ledger/);
const walletActions = route.slice(route.indexOf('if (action === "add_coins")'), route.indexOf('if (action !== "save_goals"'));
assert.match(walletActions, /if \(action === "add_coins"\)\s*\{\s*return NextResponse\.json\([^\n]+status: 403/);
assert.match(walletActions, /if \(action === "spend_coins"\)[\s\S]+userRpc<number \| null>\("healthclues_adjust_mobile_wallet_v1",\s*\{\s*p_user_id: auth\.id,\s*p_delta: -amount,/);

// Tour transitions use local completion only. Detective solve owns its rewards.
for (const source of [villageTutorial, houseGift, interactiveTour, cinematicTour, villageTourService, layout, mascotHelper]) {
  assert.doesNotMatch(source, /\b(?:addCoins|add_coins)\b/);
}
for (const source of [villageTutorial, houseGift, interactiveTour]) {
  assert.doesNotMatch(source, /\+\s*50\s*(?:Xu|(?:starter\s+)?(?:bonus\s+)?coins)\b/i);
}
assert.match(villageTutorial, /handleCompleteTutorial = async \(\) => \{[^}]+AsyncStorage\.setItem\(VILLAGE_TUTORIAL_COMPLETED_KEY, "true"\);\s*onFinish\(\);/);
assert.match(interactiveTour, /currentStep === "detective_modal" \|\| currentStep === "detective"\) \{[^}]+completeVillageTour\(\);/);
assert.match(interactiveTour, /handleSkip = \(\) => \{[^}]+completeVillageTour\(\);/);
assert.match(layout, /setShowDetectiveModal\(false\);\s*if \(tourStep === "detective_modal"[^}]+completeVillageTour\(\);/);
assert.match(mascotHelper, /startVillageTour\(\);/);
assert.match(cinematicTour, /const handleComplete = \(\) => \{\s*setStepIndex\(0\);/);
assert.match(houseGift, /handleContinue = \(\) => \{[^}]+onClose\(\);/);
assert.match(houseGift, /1x 3D Chalet Haven.*1x Biệt thự Chalet 3D/);

assert.match(worldRoute, /mobileJourneyGoals/);
console.log("PASS mobile DB persistence contract");
