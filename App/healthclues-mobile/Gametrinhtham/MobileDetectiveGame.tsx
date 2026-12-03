// @ts-nocheck
import React, { useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { AlertCircle, ArrowLeft, BookOpen, Check, ChevronRight, Crosshair, Search, X } from "lucide-react-native";
import { loadDetectiveCampaign, submitDetectiveSolution } from "./dataAdapter";
import { DetectiveCampaignPayload, MobileCase, MobileClue, MobileHotspot } from "./types";
import { useLocale } from "@/localization";
import { getApiBaseUrl } from "@/services/api";
import { fetchMobileProgress } from "@/services/healthclues";

type ViewMode = "library" | "briefing" | "scene" | "notebook" | "deduction" | "conclusion" | "solved";
const defaultSceneSize = { width: 1376, height: 768 };

const corkboardTextureModule = require("../assets/corkboard-bg.jpg");
const corkboardTexture = typeof corkboardTextureModule === "string" ? corkboardTextureModule : corkboardTextureModule?.default ?? corkboardTextureModule?.uri;

// Statically bundled detective scene images and UI textures for 100% offline & cross-platform reliability
const STATIC_DETECTIVE_ASSETS: Record<string, any> = {
  "/gametrinhtham/scenes/scene-an-bedroom.png": require("../public/gametrinhtham/scenes/scene-an-bedroom.png"),
  "/gametrinhtham/scenes/scene-an-bedroom.jpg": require("../public/gametrinhtham/scenes/scene-an-bedroom.jpg"),
  "/gametrinhtham/scenes/scene-minh-livingroom.png": require("../public/gametrinhtham/scenes/scene-minh-livingroom.png"),
  "/gametrinhtham/scenes/scene-minh-livingroom.jpg": require("../public/gametrinhtham/scenes/scene-minh-livingroom.jpg"),
  "/gametrinhtham/scenes/scene-hoang-studio.jpg": require("../public/gametrinhtham/scenes/scene-hoang-studio.jpg"),
  "/gametrinhtham/scenes/scene-thao-office.jpg": require("../public/gametrinhtham/scenes/scene-thao-office.jpg"),
  "/gametrinhtham/scenes/scene-khang-recovery.jpg": require("../public/gametrinhtham/scenes/scene-khang-recovery.jpg"),
  "/gametrinhtham/ui/case-03-office-desk.jpg": require("../public/gametrinhtham/ui/case-03-office-desk.jpg"),
  "/gametrinhtham/cases/case-007/scene-main.jpg": require("../public/gametrinhtham/cases/case-007/scene-main.jpg"),
  "/gametrinhtham/ui/luna-detective-doctor.jpg": require("../public/gametrinhtham/ui/luna-detective-doctor.jpg"),
  "/gametrinhtham/ui/desk-mahogany-bg.jpg": require("../public/gametrinhtham/ui/desk-mahogany-bg.jpg"),
  "/gametrinhtham/ui/corkboard-bg.jpg": require("../public/gametrinhtham/ui/corkboard-bg.jpg"),
  // Also support paths without leading slash
  "gametrinhtham/scenes/scene-an-bedroom.png": require("../public/gametrinhtham/scenes/scene-an-bedroom.png"),
  "gametrinhtham/scenes/scene-an-bedroom.jpg": require("../public/gametrinhtham/scenes/scene-an-bedroom.jpg"),
  "gametrinhtham/scenes/scene-minh-livingroom.png": require("../public/gametrinhtham/scenes/scene-minh-livingroom.png"),
  "gametrinhtham/scenes/scene-minh-livingroom.jpg": require("../public/gametrinhtham/scenes/scene-minh-livingroom.jpg"),
  "gametrinhtham/scenes/scene-hoang-studio.jpg": require("../public/gametrinhtham/scenes/scene-hoang-studio.jpg"),
  "gametrinhtham/scenes/scene-thao-office.jpg": require("../public/gametrinhtham/scenes/scene-thao-office.jpg"),
  "gametrinhtham/scenes/scene-khang-recovery.jpg": require("../public/gametrinhtham/scenes/scene-khang-recovery.jpg"),
  "gametrinhtham/ui/case-03-office-desk.jpg": require("../public/gametrinhtham/ui/case-03-office-desk.jpg"),
  "gametrinhtham/cases/case-007/scene-main.jpg": require("../public/gametrinhtham/cases/case-007/scene-main.jpg"),
};

const resolveImageSource = (value?: string | any) => {
  if (!value) return undefined;
  if (typeof value === "object" && value.uri) return value;
  if (typeof value === "number") return value;
  const path = String(value);
  const normalized = path.startsWith("/") ? path : `/${path}`;
  if (STATIC_DETECTIVE_ASSETS[normalized]) {
    return STATIC_DETECTIVE_ASSETS[normalized];
  }
  if (STATIC_DETECTIVE_ASSETS[path]) {
    return STATIC_DETECTIVE_ASSETS[path];
  }
  if (/^https?:\/\//.test(path)) return { uri: path };
  return { uri: `${getApiBaseUrl().replace(/\/$/, "")}${normalized}` };
};

const assetUrl = (value?: string) => {
  if (!value) return undefined;
  if (/^https?:\/\//.test(value)) return value;
  const path = value.startsWith("/") ? value : `/${value}`;
  return `${getApiBaseUrl().replace(/\/$/, "")}${path}`;
};
const progressFor = (payload: DetectiveCampaignPayload, caseId: string) => payload.progress?.find((item) => item.caseId === caseId);
const unlocked = (payload: DetectiveCampaignPayload, item: MobileCase) => !item.prerequisiteCaseId || progressFor(payload, item.prerequisiteCaseId)?.status === "solved";
const displayValue = (value: unknown) => typeof value === "object" && value && "label" in value && "value" in value ? `${String((value as any).label)}: ${String((value as any).value)}` : String(value ?? "");

type PuzzleOption = { id: string; label: string };
type PuzzleGroup = { id: string; label?: string; options: PuzzleOption[]; minimum: number; ordered?: boolean; single?: boolean };

const englishPuzzleReasonCopy: Record<string, string> = {
  // Sleep contradiction reasons
  "reason-phone-0124": "Phone screen was actively logged at 01:24 (Screen Time continuous from 00:40 to 01:24), directly contradicting the claim of stopping before 22:00.",
  "reason-sleep-caffeine": "A coffee purchased at 07:00 AM caused insomnia until 2:00 AM.",
  "reason-sleep-plant": "A potted fern watered at 18:00 absorbed all oxygen in the bedroom.",
  "reason-sleep-bed": "The 72% battery level proves phone hardware failure.",

  // Sleep synthesis factors
  "factor-caffeine": "Stressful laptop work at 23:35 (Elevates bedtime cortisol)",
  "factor-blue-light": "Screen blue light until 01:24 (Suppresses melatonin)",
  "factor-social-jetlag": "Bedtime swing >4 hours (Circadian rhythm desynchrony)",
  "trap-sleep-destiny": "Small morning coffee at 07:00 AM (Cleared before evening)",
  "trap-sleep-plant": "Decorative indoor fern (Harmless foliage)",

  // Gout contradiction reasons
  "reason-photo-exif": "EXIF metadata confirms photo was taken on Oct 19 (3 weeks ago); Minh only reposted an old photo and had no steak last night.",
  "reason-beef-purine": "Lean beef has zero purine content and cannot raise uric acid.",
  "reason-camera-filter": "The photo used a color filter rather than real camera lens.",

  // Gout synthesis factors
  "factor-urate-baseline": "Baseline Serum Uric Acid 9.8 mg/dL above saturation threshold (Pre-existing chronic hyperuricemia)",
  "factor-stopped-allopurinol": "Discontinued Allopurinol causing serum urate fluctuation and microtophi shedding",
  "factor-beer-purine": "Seafood & 4 draft beers (Exogenous purine load + alcohol inhibits renal clearance)",
  "factor-dehydration": "Severe daily dehydration (<400ml water) concentrating serum urate",
  "trap-beef": "Steak meal last night (Photo was taken 3 weeks ago)",
  "trap-sitting": "Slouching posture while writing code (Unrelated musculoskeletal strain)",
};

const englishPuzzleCopy: Record<string, { title: string; instruction: string }> = {
  "puzzle-sleep-contradiction": {
    title: "Challenge A: Exposing Device Time Contradiction",
    instruction: "An claims to have stopped using their phone before 22:00. Select the evidence and reason that expose this contradiction!",
  },
  "puzzle-sleep-synthesis": {
    title: "Challenge B: Synthesizing Sleep Disruption Factors",
    instruction: "Select the real nighttime habits and environment factors that disrupted An's biological clock.",
  },
  "puzzle-gout-contradiction": {
    title: "Challenge A: Exposing Alibi Contradiction",
    instruction: "Minh believes last night's steak was the culprit. Select the evidence and reason that disprove this assumption!",
  },
  "puzzle-gout-timeline": {
    title: "Challenge B: Pathophysiological Timeline Reconstruction",
    instruction: "Arrange the collected clues in correct physiological order to explain why the acute flare struck at 2:00 AM.",
  },
  "puzzle-gout-synthesis": {
    title: "Challenge C: Multi-Factor Gout Risk Assessment",
    instruction: "Acute gout is multifactorial. Select all true physiological risk factors and filter out misleading scapegoats.",
  },
};

function puzzleGroups(puzzle: Record<string, any>, clues: MobileClue[], isEnglish: boolean): PuzzleGroup[] {
  const cluesAsOptions = (ids: string[]) => ids.flatMap((id) => {
    const clue = clues.find((item) => item.id === id);
    return clue ? [{ id, label: clue.name }] : [];
  });
  const asOptions = (options: Record<string, any>[]) => options.map((option, index) => {
    const id = String(option.id ?? option.clueId ?? index);
    const label = isEnglish && englishPuzzleReasonCopy[id] ? englishPuzzleReasonCopy[id] : (option.label ?? option.title ?? option.text ?? option.statement ?? id);
    return { id, label };
  });

  if (puzzle.type === "contradiction_buster") {
    return [
      { id: "evidence", label: isEnglish ? "Choose evidence" : "Chọn chứng cứ", options: cluesAsOptions(clues.map((clue) => clue.id)), minimum: 1, single: true },
      { id: "reason", label: isEnglish ? "Choose a reason" : "Chọn lý do", options: asOptions(puzzle.contradictionReasonOptions ?? []), minimum: 1, single: true },
    ];
  }
  if (puzzle.type === "timeline_reconstruction") {
    return [{
      id: "timeline",
      label: isEnglish ? "Select evidence in chronological order" : "Chọn chứng cứ theo thứ tự thời gian",
      options: cluesAsOptions(puzzle.availableClueIds ?? []),
      minimum: puzzle.slots?.length || 1,
      ordered: true,
    }];
  }
  return [{
    id: "answers",
    options: asOptions(puzzle.options ?? puzzle.factors ?? puzzle.reasons ?? []),
    minimum: puzzle.minRequiredFactors || 1,
  }];
}
const englishClueCopy: Record<string, Partial<MobileClue>> = {
  // Sleep 001
  "clue-sleep-phone": { name: "Phone activity at 01:24", description: "The lock screen lit up at 01:24; Screen Time records continuous use from 00:40 to 01:24." },
  "clue-sleep-coffee": { name: "Cold brew coffee on the desk", description: "A morning coffee remains on the desk, making late caffeine an unlikely explanation." },
  "clue-sleep-schedule": { name: "Irregular sleep schedule", description: "Sleep time shifts by more than two hours across the week." },
  "clue-sleep-laptop": { name: "Late-night stressful work", description: "Work was still active close to bedtime at the left-hand desk." },
  "clue-sleep-light": { name: "Room light and open curtains", description: "The balcony curtains are open and bright light reaches the bed." },
  "clue-sleep-plant": { name: "Small plant beside the lamp", description: "A small potted plant sits near the headboard; it is not a likely cause." },
  // Gout 002
  "clue-gout-photo": { name: "Steak photo taken 3 weeks ago (EXIF)", description: "Story posted last night, but original EXIF data confirms it was taken on Oct 19 (21 days ago)." },
  "clue-gout-bill": { name: "Seafood dinner & 4 draft beers receipt", description: "Receipt printed last night at 21:15 from Seafood & Beer: crab hotpot and 4 large draft beers." },
  "clue-gout-water": { name: "500ml water flask almost full (<400ml/day)", description: "Water level barely moved; Minh drank under 400ml the entire day." },
  "clue-gout-meds": { name: "Allopurinol 300mg bottle: Stopped 14 days ago", description: "Prescription says 1 tablet daily, but many remain; Minh self-discontinued 2 weeks ago." },
  "clue-gout-lab": { name: "Lab results: Baseline Serum Uric Acid 9.8 mg/dL", description: "Lab test from Oct 23 highlights serum uric acid at 9.8 mg/dL (~583 µmol/L), well above saturation." },
  "clue-gout-shelf": { name: "Clean Code book & posture notes", description: "Programming book and a reminder note about back stiffness when coding." },
  // Migraine 003
  "clue-migraine-stress": { name: "Sudden stress let-down after 5-day deadline", description: "5 days of 12h shifts ended last night; severe headache struck immediately upon relaxing this morning." },
  "clue-migraine-glare": { name: "Laptop screen at 100% brightness for 10.5h", description: "Full screen brightness in a pitch-dark room continuously from 13:00 to 23:30." },
  "clue-migraine-fasting": { name: "Skipped lunch (14h fast) & drank <350ml water", description: "Skipped lunch and drank barely any water while rushing the deadline." },
  "clue-migraine-sleep": { name: "Erratic sleep: 4h/night jumped to 12h rebound", description: "4 nights of 4 hours sleep followed by an abrupt 12-hour rebound sleep this morning." },
  "clue-migraine-tea": { name: "Warm chamomile tea last night (0mg caffeine)", description: "Caffeine-free herbal tea consumed as a nightly habit for 2 years." },
  "clue-migraine-plant": { name: "Potted fern on upper shelf", description: "Clean green houseplant with no pollen, fragrance, or allergen risk." },
  // Cervical 007
  "clue-mai-pillow": { name: "Two stacked pillows, 22 cm high", description: "The stacked pillows force the neck into a sharp angle throughout the night." },
  "clue-mai-pillow-sag": { name: "Pillow filling sagging in the middle", description: "The soft pillow no longer supports the natural curve of the neck." },
  "clue-mai-laptop": { name: "Laptop 20 cm below eye level", description: "Without a stand, the laptop keeps the head bent 30–45 degrees during work." },
  "clue-mai-timer": { name: "Continuous work session: 03:45", description: "The timer records three hours and 45 minutes without standing up." },
  "clue-mai-mouse": { name: "Hard desk edge and reaching for the mouse", description: "The worn desk edge presses the ulnar nerve while the mouse sits too far away." },
  "clue-mai-mouse-reach": { name: "Mouse placed too far from the desk edge", description: "The position keeps the right shoulder raised and tense." },
  "clue-mai-phone": { name: "Two hours of phone use in bed", description: "Screen time runs from 21:30 to 23:45 while the neck is bent in bed." },
  "clue-mai-bed-dent": { name: "Elbow mark beside the pillow", description: "The dent shows that Mai propped herself on one elbow while holding the phone." },
  "clue-mai-ac": { name: "Air conditioner at 27°C, ECO mode", description: "The mild temperature and upward airflow do not explain the neck pain." },
  "clue-mai-chicken": { name: "Healthy chicken lunch at 12:15", description: "A light lunch has no plausible link to the neck and shoulder symptoms." },
  "clue-mai-balm": { name: "Green balm used for massage", description: "It warms the skin but cannot relieve deep mechanical nerve compression." },
};
const englishHandbookCopy: Record<string, Record<string, unknown>> = {
  // Sleep 001
  "hb-sleep-caffeine": { topicTitle: "Caffeine & Half-life", generalPrinciple: "Caffeine has an average half-life of 5–7 hours. Larger doses after 2 p.m. can disturb night sleep; a small early-morning dose is cleared before evening.", keyParameters: ["Half-life: 5–7 hours", "Avoid high doses after 2 p.m."], practicalAdvice: "Prefer caffeine earlier in the day." },
  "hb-sleep-bluelight": { topicTitle: "Blue Light & Melatonin", generalPrinciple: "Blue light (450–480 nm) close to the eyes at night signals daytime to the brain and suppresses melatonin secretion.", keyParameters: ["Suppresses melatonin", "Stop screens 45–60 minutes before bed"], practicalAdvice: "Dim screens and switch to a calmer bedtime routine." },
  "hb-sleep-circadian": { topicTitle: "Circadian Rhythm & Social Jetlag", generalPrinciple: "A bedtime shift of more than two hours between days creates social jetlag and makes the body clock less consistent with sleepiness.", keyParameters: ["Disruption threshold: over 2 hours", "Keep wake and sleep times consistent"] },
  "hb-sleep-cortisol": { topicTitle: "Late Stress & Cortisol", generalPrinciple: "High-pressure work close to bedtime keeps cortisol and heart rate elevated, leaving the brain in an alert state.", keyParameters: ["Raises alertness-related cortisol", "Stop demanding work at least 60 minutes before bed"] },
  "hb-sleep-lightenv": { topicTitle: "Bedroom Light Over 10 Lux", generalPrinciple: "Bedroom light above roughly 5–10 lux can pass through closed eyelids and make sleep lighter.", keyParameters: ["Impact threshold: over 5–10 lux", "Close curtains and turn off bright lights"] },
  "hb-sleep-plant": { topicTitle: "Small Bedroom Plants", generalPrinciple: "One or two small plants release very little carbon dioxide at night and do not cause suffocation or insomnia in a normal room.", keyParameters: ["Very small CO₂ contribution", "Not a usual cause of insomnia"] },
  // Gout 002
  "hb-gout-exif": { topicTitle: "EXIF Metadata & Timing Validation", generalPrinciple: "Dietary purine spikes trigger gout flares within 24–48 hours; old food photos cannot cause today's attack.", keyParameters: ["Trigger window: 24–48 hours", "Check photo metadata timestamps"] },
  "hb-gout-beer": { topicTitle: "Alcohol, Purines & Renal Clearance", generalPrinciple: "Beer contains guanosine and ethanol, which metabolizes into lactic acid and competitively blocks renal urate excretion.", keyParameters: ["High guanosine content", "Ethanol inhibits urate clearance"], practicalAdvice: "Avoid beer and purine-rich shellfish." },
  "hb-gout-dehydration": { topicTitle: "Dehydration & Serum Concentration", generalPrinciple: "Low water intake (<1L/day) concentrates serum urate and reduces glomerular filtration rate.", keyParameters: ["Target: 2–2.5 L/day", "Urate supersaturates in dehydration"], practicalAdvice: "Drink water frequently throughout the day." },
  "hb-gout-allopurinol": { topicTitle: "Allopurinol & Crystal Shedding", generalPrinciple: "Abruptly stopping xanthine oxidase inhibitors causes urate fluctuations that destabilize existing microtophi.", keyParameters: ["Never stop abruptly", "Steady serum target: <6.0 mg/dL"], practicalAdvice: "Continue medication as prescribed." },
  "hb-gout-saturation": { topicTitle: "Urate Saturation Threshold", generalPrinciple: "Serum urate exceeding 6.8–7.0 mg/dL (~416 µmol/L) supersaturates and precipitates into joints.", keyParameters: ["Physiological saturation: 6.8 mg/dL", "Minh baseline: 9.8 mg/dL"] },
  "hb-gout-posture": { topicTitle: "Ergonomics vs Arthritis", generalPrinciple: "Poor posture causes localized musculoskeletal strain, but never acute erythema, warmth, or podagra.", keyParameters: ["Mechanical strain only", "Does not cause joint effusion"] },
  // Migraine 003
  "hb-mig-letdown": { topicTitle: "The Let-Down Headache Phenomenon", generalPrinciple: "A sudden drop in stress after prolonged deadlines triggers trigeminovascular vasodilation and neurogenic inflammation.", keyParameters: ["Post-stress cortisol drop", "Let-down headache trigger"], practicalAdvice: "Transition gradually from intense work to relaxation." },
  "hb-mig-photophobia": { topicTitle: "Screen Glare & Visual Cortical Hyperexcitability", generalPrinciple: "Working on maximum screen brightness in a dark room overstimulates the retinal-thalamic pathway and lowers migraine threshold.", keyParameters: ["Screen brightness contrast", "Trigeminal-visual activation"], practicalAdvice: "Balance ambient room lighting." },
  "hb-mig-fasting": { topicTitle: "Fasting, Hypoglycemia & Dehydration", generalPrinciple: "Skipping meals and insufficient hydration trigger compensatory cerebral vasodilation and trigger migraine episodes.", keyParameters: ["Fasting >12–14 hours", "Dehydration <1L/day"], practicalAdvice: "Never skip meals during demanding work." },
  "hb-mig-sleep": { topicTitle: "Sleep Duration Volatility", generalPrinciple: "Extreme swings between sleep deprivation (<5h) and oversleeping (>10h) destabilize brainstem serotonin tone.", keyParameters: ["Avoid swings >2–3 hours", "Stabilize wake time daily"] },
  "hb-mig-tea": { topicTitle: "Herbal Chamomile Tea", generalPrinciple: "Chamomile contains apigenin and zero caffeine; it promotes relaxation and does not provoke headaches.", keyParameters: ["0 mg caffeine", "Safe herbal beverage"] },
  "hb-mig-plant": { topicTitle: "Indoor Plants & Indoor Air", generalPrinciple: "Smooth-leafed indoor plants without pollen or volatile fragrances do not induce migraine or sinus headaches.", keyParameters: ["Non-allergenic foliage", "No trigger potential"] },
  // Cervical 007
  "hb-pillow-height": { topicTitle: "Pillow Height & Cervical Alignment", generalPrinciple: "A pillow that is too high (>14–15 cm) forces the cervical spine into excessive forward flexion for 6–8 hours, straining posterior neck muscles and facet joints.", keyParameters: ["Optimal height: 10–14 cm", "Avoid stacking multiple pillows"], practicalAdvice: "Choose a supportive pillow that maintains natural cervical curvature." },
  "hb-tech-neck": { topicTitle: "Tech Neck Syndrome & Working Posture", generalPrinciple: "Looking down at a laptop screen (head tilted 30–45°) multiplies the effective load on the cervical spine from 5 kg up to 18–22 kg.", keyParameters: ["Effective spinal load: up to 22 kg at 45°", "Keep top of monitor at eye level"], practicalAdvice: "Use an elevated laptop stand and an external keyboard." },
  "hb-ulnar-nerve": { topicTitle: "Ulnar Nerve Compression at the Desk Edge", generalPrinciple: "Resting forearms or elbows directly against sharp, hard desk edges compresses the ulnar nerve at the cubital tunnel, causing numbness in the pinky and ring fingers.", keyParameters: ["Affects 4th and 5th digits", "Avoid static pressure on inner forearm"], practicalAdvice: "Use a padded wrist rest or move keyboard closer." },
  "hb-bed-screen": { topicTitle: "Bed Phone Posture & Neck Hyperflexion", generalPrinciple: "Propping yourself up on one elbow while looking down at a phone in bed creates asymmetric neck torsion and continuous trapezius spasm.", keyParameters: ["Asymmetrical cervical load", "Limit screen time in bed"], practicalAdvice: "Avoid scrolling in bed with bent posture." },
  "hb-mai-ac-misconception": { topicTitle: "Air Conditioner & 'Draft' Misconception", generalPrinciple: "Mild room cooling (27°C ECO mode with upward airflow) does not cause cervical radiculopathy or peripheral nerve compression.", keyParameters: ["ECO 27°C upward airflow", "No neuropathy link"], practicalAdvice: "Distinguish musculoskeletal/nerve compression from room temperature." },
  "hb-mai-healthy-lunch": { topicTitle: "Dietary Myths in Musculoskeletal Pain", generalPrinciple: "Chicken is a healthy source of lean protein. Avoiding chicken or common foods for mechanical joint and neck pain is an unfounded myth.", keyParameters: ["No mechanical pain link", "Nutritious lean protein"], practicalAdvice: "Focus on ergonomics rather than unnecessary food restrictions." },
};
const englishCandidateCopy: Record<string, { label: string; subtitle: string }> = {
  // Sleep 001
  "cand-sleep-phone": { label: "Phone use in bed", subtitle: "Found at: Right-hand wooden desk" },
  "cand-sleep-schedule": { label: "Irregular sleep schedule", subtitle: "Found in: Night Notes" },
  "cand-sleep-laptop": { label: "Late-night stressful work", subtitle: "Found at: Lamp and left-hand desk" },
  "cand-sleep-light": { label: "Room light & open curtains", subtitle: "Found at: Balcony door" },
  "cand-sleep-coffee": { label: "Cold brew coffee on the desk", subtitle: "Found at: Right-hand wooden desk" },
  "cand-sleep-plant": { label: "Small plant beside the lamp", subtitle: "Found at: Right-hand desk corner" },
  "cand-sleep-genetic": { label: "An inborn inability to sleep early", subtitle: "Found in: An's initial statement" },
  // Gout 002
  "cand-gout-meds": { label: "Discontinued Allopurinol medication", subtitle: "Found on: Medicine bottle on desk" },
  "cand-gout-lab": { label: "Baseline Serum Uric Acid at 9.8 mg/dL", subtitle: "Found on: LAB RESULTS report" },
  "cand-gout-water": { label: "Severely low daily water intake (<400ml)", subtitle: "Found on: 500ml water flask" },
  "cand-gout-bill": { label: "Seafood dinner & 4 draft beers", subtitle: "Found on: Receipt at 21:15" },
  "cand-gout-photo": { label: "Steak dish on social media story", subtitle: "Found on: Phone photograph" },
  "cand-gout-shelf": { label: "Slouching posture while writing code", subtitle: "Found on: Note near bookshelf" },
  "cand-gout-wind": { label: "Cold night breeze exposure", subtitle: "Common folkloric assumption" },
  // Migraine 003
  "cand-mig-stress": { label: "Sudden stress let-down after 5 days of 12h shifts", subtitle: "Project finalized last night -> woke with migraine" },
  "cand-mig-glare": { label: "Laptop glare at 100% for 10.5h in dark room", subtitle: "Prolonged visual cortical overstimulation" },
  "cand-mig-fasting": { label: "Skipped lunch (14h fast) & drank <350ml water", subtitle: "Note under reading glasses" },
  "cand-mig-sleep": { label: "Sleep duration swing: 4h jumped to 12h rebound", subtitle: "Sleep log on right side of desk" },
  "cand-mig-tea": { label: "Warm caffeine-free chamomile tea", subtitle: "Two-year routine drink" },
  "cand-mig-plant": { label: "Potted plant on upper bookshelf", subtitle: "Placed 6 months ago" },
  "cand-mig-boba": { label: "Half-finished milk tea from yesterday afternoon", subtitle: "Lan's hasty assumption" },
  // Cervical 007
  "cand-pillow": { label: "Two stacked pillows too high (22 cm)", subtitle: "Hyperflexes cervical spine >35° through the night" },
  "cand-ac-cold": { label: "Cold air conditioner breeze on neck ('Draft')", subtitle: "Set to 27°C ECO with upward airflow—not the culprit" },
  "cand-laptop-low": { label: "Low laptop & 3h 45m continuous work", subtitle: "Head tilt at 45° increases cervical load to 22 kg" },
  "cand-chicken": { label: "Boiled chicken lunch causing 'rheumatism'", subtitle: "Healthy protein; avoiding chicken for muscle pain is a myth" },
  "cand-mouse-far": { label: "Forearm on hard desk edge & reaching for mouse", subtitle: "Compresses ulnar nerve (little finger) & strains shoulder" },
  "cand-phone-night": { label: "Phone scrolling for 2h 15m in bed", subtitle: "Neck bent forward from 21:30 to 23:45 without rest" },
};
const englishChecklistCopy: Record<string, string> = {
  "act-sleep-1": "Put phone away and stop screen exposure 45–60 minutes before sleep.",
  "act-sleep-2": "Stop working on laptop at least 1 hour before bedtime.",
  "act-sleep-3": "Close balcony curtains and turn off room lights when sleeping.",
  "act-sleep-4": "Maintain a consistent sleep-wake schedule, even on weekends.",
  "act-gout-1": "Adhere to uric acid lowering medication (Allopurinol) per doctor's prescription.",
  "act-gout-2": "Stay well-hydrated throughout the day (~2–2.5 L) to aid urate clearance.",
  "act-gout-3": "Limit alcohol and purine-rich seafood, especially at late dinners.",
  "act-gout-4": "Regularly monitor serum uric acid below saturation threshold (<360–400 µmol/L).",
  "act-mig-1": "Maintain a steady relaxation routine daily instead of pushing to exhaustion.",
  "act-mig-2": "Keep sleep-wake times stable across weekends to prevent rebound migraines.",
  "act-mig-3": "Do not skip meals and keep a water bottle handy while working.",
  "act-mig-4": "Balance ambient lighting, reduce screen glare, and take periodic eye rests.",
};
const englishBriefingCopy: Record<string, { greeting: string; invitation: string; hint: string; patientName: string; reportedSymptom: string }> = {
  "case-sleep-001": {
    greeting: "Luna has received a distress signal from Sleep Valley.",
    invitation: "In your world, An is trapped in a night that will not end. They think it is simply their nature, but the traces left in the room tell another story. Join Luna at the scene, examine each piece of evidence, record the clues and uncover what is really keeping An awake.",
    hint: "Do not trust the first explanation. Check the time, location and details of every piece of evidence, then compare them with the Medical Field Guide.",
    patientName: "An",
    reportedSymptom: "Tossing and turning until 2 a.m., then waking up exhausted.",
  },
  "case-gout-002": {
    greeting: "Welcome, Detective!",
    invitation: "We have an urgent case in HealthClues Realm. Minh woke up with severe joint pain in his big toe at 2:00 AM. Minh is convinced the culprit was yesterday's pan-seared steak, but the timestamps tell a completely different story! Will you help Luna uncover the truth?",
    hint: "Carefully inspect metadata timestamps on all photos, bills, and medical reports!",
    patientName: "Minh",
    reportedSymptom: "Excruciating burning pain in the big toe at 2 AM; joint swollen, red, and hot.",
  },
  "case-migraine-003": {
    greeting: "Greetings, Medical Investigator!",
    invitation: "Lan collapsed with a throbbing migraine right after finishing a grueling 5-day project deadline. She suspects the afternoon milk tea, but neurological triggers are rarely that simple. Join Luna to analyze her workspace and uncover the multi-factor cascade.",
    hint: "Look for clues related to lighting, screen time, meal intervals, and post-stress decompression.",
    patientName: "Lan",
    reportedSymptom: "Severe pulsating unilateral headache, photophobia, and nausea upon waking.",
  },
  "case-cervical-007": {
    greeting: "Hello, Detective!",
    invitation: "Mai woke up with intense neck stiffness and tingling in her pinky finger. She blames the bedroom air conditioner for 'catching a draft', but her daily work habits point toward ergonomic compression. Let's inspect her bedroom and workstation.",
    hint: "Examine pillow elevation, screen angles, mouse placement, and bedtime phone habits.",
    patientName: "Mai",
    reportedSymptom: "Stiff neck upon waking, unable to turn head, numbness in right pinky finger.",
  },
};
const englishConclusionPrompt: Record<string, string> = {
  "case-sleep-001": "Based on the Clue Journal and Medical Field Guide, which factors are truly keeping An awake tonight?",
  "case-gout-002": "Which combination of factors truly triggered Minh's acute gout flare at 2:00 AM?",
  "case-migraine-003": "Which triggers collaborated to provoke Lan's severe migraine headache this morning?",
  "case-cervical-007": "Which 4 ergonomic factors are responsible for Mai's morning neck pain and finger numbness?",
};
const englishResolutionCopy: Record<string, {
  primaryConclusion: string;
  scientificExplanation: string;
  patientGreeting: string;
  patientMessage: string;
  badgeTitle?: string;
  medicalPearls: Array<{ title: string; takeaway: string }>;
}> = {
  "case-sleep-001": {
    primaryConclusion: "An's insomnia is not due to genetics or the 7:00 AM coffee, but a combination of 4 nighttime habits: using the phone until 01:24, working late until 23:35, circadian shift >4h, and open curtains letting in street light.",
    scientificExplanation: "Cold brew coffee was consumed before 07:00 AM so caffeine was cleared by evening (5-7h half-life). The real causes are blue light at 01:24 and open curtains (>25 lux) suppressing melatonin, combined with high-stress late work (high cortisol) and social jetlag >4h.",
    patientGreeting: "An says thank you!",
    patientMessage: "Thank you for helping me tonight! You received +{coins} Coins. I hope you will come back when the next case needs you.",
    badgeTitle: "Sleep Detective Badge",
    medicalPearls: [
      { title: "Caffeine Half-Life Principles", takeaway: "Caffeine has a 5–7 hour half-life. A morning cup clears before evening; only doses after 2:00 PM disrupt night sleep." },
      { title: "Screen & Work Buffer Zone", takeaway: "Turn off screens and stop stressful work 45–60 minutes before bed to allow natural melatonin surge." },
      { title: "Consistent Wake Time & Dark Room", takeaway: "Keep wake times consistent and close curtains (>10 lux street light) to reset your circadian rhythm." }
    ]
  },
  "case-gout-002": {
    primaryConclusion: "Minh's gout flare was not caused by the steak from 3 weeks ago, but a combination of stopping Allopurinol 14 days ago, high baseline uric acid (9.8 mg/dL), acute seafood and 4 beers yesterday, and severe dehydration (<400ml/day).",
    scientificExplanation: "The steak photo EXIF was taken 21 days ago, making it an impossible immediate trigger. Stopping Allopurinol caused serum urate fluctuation, while beer and seafood provided an exogenous purine surge and ethanol inhibited renal excretion, precipitating urate crystal deposition.",
    patientGreeting: "Minh says thank you!",
    patientMessage: "Thank you, detective! I almost blamed the steak from 3 weeks ago. You helped me realize I must continue my Allopurinol and drink plenty of water! You received +{coins} Coins.",
    badgeTitle: "Gout Detective Badge",
    medicalPearls: [
      { title: "Uric Acid Lowering Therapy", takeaway: "Never stop Allopurinol abruptly without medical advice; fluctuating levels trigger acute crystal shedding." },
      { title: "Hydration & Alcohol Synergy", takeaway: "Ethanol competes with uric acid for renal excretion. Always hydrate abundantly (2–2.5L/day)." },
      { title: "EXIF & Time Evidence", takeaway: "Dietary triggers trigger flares within 24–48 hours; old events cannot cause today's acute attack." }
    ]
  },
  "case-migraine-003": {
    primaryConclusion: "Lan's migraine attack was triggered by sudden stress let-down after 5 days of overtime, 10.5h of screen glare in a dark room, skipping meals with low hydration, and sleeping 12h after sleep deprivation.",
    scientificExplanation: "Post-deadline cortisol drop triggered trigeminovascular vasodilation (Let-down Migraine). Combined with continuous screen photophobia, hypoglycemia from skipping meals, and erratic sleep duration, her brain's migraine threshold was breached.",
    patientGreeting: "Lan says thank you!",
    patientMessage: "Thank you so much! I thought it was the milk tea, but it was the stress rebound, missed meals, and glare! You received +{coins} Coins.",
    badgeTitle: "Migraine Detective Badge",
    medicalPearls: [
      { title: "Let-Down Migraine Phenomenon", takeaway: "A sudden drop in stress after intense deadlines triggers migraines. Transition smoothly with gradual decompression." },
      { title: "Visual & Lighting Balance", takeaway: "Avoid working in dark rooms with maximum screen brightness; balance ambient light to protect the trigeminal-visual axis." },
      { title: "Meal & Sleep Regularity", takeaway: "Keep sleep duration and meal timing steady across weekends to prevent migraine rebound." }
    ]
  },
  "case-cervical-007": {
    primaryConclusion: "Mai's morning neck pain and finger numbness are caused by two stacked 22cm pillows, 3h45m continuous laptop work with bent neck, hard desk edge compressing the ulnar nerve, and 2h15m bed phone scrolling—not the air conditioner or chicken lunch.",
    scientificExplanation: "The air conditioner was set to 27°C ECO mode with upward airflow, which does not cause neuropathy. The real mechanical causes are cervical spine hyperflexion from tall pillows and tech neck, combined with ulnar nerve compression at the elbow from hard desk edges.",
    patientGreeting: "Mai says thank you!",
    patientMessage: "Thank you! I was about to blame the AC and give up chicken, but it was my high pillows and laptop posture all along! You received +{coins} Coins.",
    badgeTitle: "Ergonomics Detective Badge",
    medicalPearls: [
      { title: "Ergonomic Neck Curve Support", takeaway: "Pillow height should maintain natural cervical lordosis (10–14 cm). Overly high pillows strain trapezius and facet joints." },
      { title: "Cubital Tunnel & Desk Edge", takeaway: "Avoid resting elbows directly on hard desk edges to prevent ulnar nerve entrapment and little-finger numbness." },
      { title: "The 30-Minute Micro-Break", takeaway: "Stand and extend your neck after every 45–60 minutes of computer work to prevent cumulative spinal load." }
    ]
  }
};
const englishChapterTitles = ["Chapter 1: Midnight Mysteries", "Chapter 2: Everyday Habit Crime", "Chapter 3: Office Illness & Ergonomics"];
const englishCaseCopy: Record<string, { title: string; subtitle: string }> = {
  "case-sleep-001": { title: "The Sleepless Night Mystery", subtitle: "Why is An exhausted all day but wide awake at bedtime?" },
  "case-gout-002": { title: "The Midnight Pain Mystery", subtitle: "Min blames beef, but the timing tells another story." },
  "case-migraine-003": { title: "The Hidden Headache Case", subtitle: "Find the true trigger behind a week of deadline headaches." },
  "case-cervical-007": { title: "The Neck Pain & Numb Fingers Case", subtitle: "Was it the air conditioner—or four hidden ergonomic clues?" },
};
const localizeClue = (clue: MobileClue, isEnglish: boolean) => {
  if (!isEnglish || !englishClueCopy[clue.id]) return clue;
  const copy = englishClueCopy[clue.id];
  return {
    ...clue,
    ...copy,
    inspectionTitle: copy.name ?? clue.inspectionTitle,
    inspectMessage: copy.description ?? clue.inspectMessage,
  };
};
const localizeHandbook = (entry: any, isEnglish: boolean) => isEnglish && englishHandbookCopy[String(entry.id)] ? { ...entry, ...englishHandbookCopy[String(entry.id)] } : entry;

function evaluateCandidates(candidates: Array<Record<string, any>>, selected: string[], wrongAttempts: number) {
  const chosen = new Set(selected);
  const missing = candidates.filter((item) => item.isTrueCause && !chosen.has(String(item.id))).length;
  const traps = candidates.filter((item) => !item.isTrueCause && chosen.has(String(item.id))).length;
  const matched = candidates.filter((item) => Boolean(item.isTrueCause) === chosen.has(String(item.id))).length;
  if (selected.length > 0 && missing === 0 && traps === 0) {
    const stars = Math.max(0, 3 - wrongAttempts);
    return { isCorrect: true, stars, wrongAttempts, accuracy: 100, message: isEnglish ? "Perfect! You identified all true causes and filtered out the misleading clues." : "Chính xác tuyệt đối! Bạn đã loại bỏ đúng các yếu tố gây nhiễu." };
  }
  const nextWrong = wrongAttempts + 1;
  return { isCorrect: false, stars: Math.max(0, 3 - nextWrong), wrongAttempts: nextWrong, accuracy: candidates.length ? Math.round(matched / candidates.length * 100) : 0, message: missing > 0 && traps > 0 ? (isEnglish ? "The conclusion is missing true causes and contains misleading traps. Review the Clue Journal and Medical Field Guide." : "Hồ sơ còn thiếu nguyên nhân và đang chọn nhầm yếu tố gây nhiễu. Hãy rà lại Sổ Manh Mối và Sổ Tay Y Khoa.") : missing > 0 ? (isEnglish ? "The conclusion is still missing the true causes. Check the gathered evidence again." : "Hồ sơ vẫn còn thiếu nguyên nhân thực sự. Hãy kiểm tra lại các dữ kiện đã thu thập.") : (isEnglish ? "You selected extra misleading traps. Cross-check your evidence." : "Bạn đang chọn dư yếu tố gây nhiễu. Hãy đối chiếu lại bằng chứng.") };
}

// Keep the mobile layout responsive, but use the same mahogany / parchment / bronze visual language as the web game.
const nativeStyleCreate = (StyleSheet as any).create.bind(StyleSheet);
(StyleSheet as any).create = (input: Record<string, any>) => {
  const output = nativeStyleCreate(input);
  const overrides: Record<string, any> = {
    root: { backgroundColor: "#160f0c" },
    scene: { backgroundColor: "#160f0c" },
    sceneImage: { objectFit: "contain" },
    header: { minHeight: 76, margin: 10, borderRadius: 18, paddingHorizontal: 14, backgroundColor: "#211813", borderBottomColor: "#9e7742", borderColor: "#9e7742", borderWidth: 2 },
    backText: { color: "#f6d58b" },
    title: { color: "#fff8e7" },
    subtitle: { color: "#e5bd6b" },
    chapterTitle: { color: "#b56a16" },
    sectionTitle: { color: "#fff8e7" },
    panel: { backgroundColor: "#f4ebd4", borderRadius: 18 }, library: { padding: 18, paddingTop: 8, backgroundColor: "#160f0c" },
    panel: { marginHorizontal: 8, marginVertical: 8, backgroundColor: "#f4ebd4", borderRadius: 20 },
    chapter: { padding: 10, borderRadius: 14, backgroundColor: "#2b2019", borderWidth: 1, borderColor: "#785c37" },
    caseCard: { flexDirection: "row", alignItems: "flex-start", backgroundColor: "#f4ebd4", borderColor: "#b58b47", borderWidth: 2, borderRadius: 18, padding: 16 },
    caseIcon: { width: 52, height: 52, fontSize: 28, alignSelf: "center", textAlign: "center", paddingTop: 10, borderRadius: 26, backgroundColor: "#dbe7df" },
    caseTitle: { color: "#2b1c10" },
    caseSub: { color: "#694926" },
    caseMeta: { color: "#16664a" },
    badge: { color: "#16664a" },
    heroTitle: { color: "#231509" },
    body: { color: "#47311a" },
    patient: { backgroundColor: "#fffcf4", borderColor: "#cfb88a" },
    patientName: { color: "#8f4c14" },
    hint: { color: "#5c3508", backgroundColor: "#fdecc8", borderColor: "#d4b36a", borderWidth: 1 },
    primary: { backgroundColor: "#d99a28", borderColor: "#f7d78e", borderWidth: 1, borderRadius: 12 },
    primarySmall: { backgroundColor: "#d99a28", borderColor: "#f7d78e", borderWidth: 1, borderRadius: 12 },
    primaryText: { color: "#231509" },
    secondary: { backgroundColor: "#fffcf4", borderColor: "#b58b47", borderRadius: 12 },
    secondaryText: { color: "#5c3508" },
    inspect: { backgroundColor: "#f4ebd4", borderColor: "#b58b47", borderWidth: 2 },
    hotspot: { opacity: 1, width: 78, height: 78, marginLeft: -39, marginTop: -39, backgroundColor: "transparent", borderWidth: 0 },
    inspectTitle: { color: "#8f4c14" },
    closeup: { backgroundColor: "#f4ebd4" },
    clueRow: { backgroundColor: "#fffcf4", borderColor: "#cfb88a" },
    notebookHint: { color: "#694926", fontSize: 12, lineHeight: 18, marginTop: -6 },
    handbookLink: { alignSelf: "flex-start", marginTop: 8, paddingVertical: 5, paddingHorizontal: 9, borderRadius: 10, backgroundColor: "#dbe7df", borderWidth: 1, borderColor: "#16664a" },
    handbookLinkText: { color: "#16664a", fontSize: 11, fontWeight: "900" },
    detailList: { gap: 6, marginTop: 4 },
    detailTitle: { color: "#8f4c14", fontSize: 11, fontWeight: "900" },
    detailButton: { minHeight: 34, paddingHorizontal: 10, paddingVertical: 7, borderRadius: 9, backgroundColor: "#fff8e7", borderWidth: 1, borderColor: "#cfb88a" },
    detailButtonText: { color: "#5c3508", fontSize: 11, fontWeight: "800" },
    handbook: { backgroundColor: "#dbe7df", borderColor: "#9cb6a4" },
    parameter: { color: "#8f4c14" },
    advice: { color: "#16664a" },
    hypothesis: { backgroundColor: "#fffcf4", borderColor: "#cfb88a" },
    hypothesisSelected: { backgroundColor: "#dbe7df", borderColor: "#16664a" },
    puzzle: { backgroundColor: "#fbf9f4", borderColor: "#d7cfb7", borderWidth: 2 },
    option: { backgroundColor: "#fffcf4", borderColor: "#cfb88a" },
    good: { backgroundColor: "#dbe7df", borderColor: "#16664a" },
    bad: { backgroundColor: "#f6dede", borderColor: "#a33b32" },
    reward: { backgroundColor: "#dbe7df", borderColor: "#16664a" },
    rewardMessage: { backgroundColor: "#fff3c4", borderColor: "#d99a28" },
    muted: { color: "#d4c094" },
    board: { backgroundImage: corkboardTexture ? `url(${corkboardTexture})` : undefined, backgroundSize: "cover", backgroundPosition: "center", paddingHorizontal: 18, flexDirection: "column", flexWrap: "nowrap", gap: 8 },
    boardCardTop: { position: "static", flexDirection: "column", alignItems: "stretch", gap: 4 },
    cardBody: { width: "100%", flex: 0, alignSelf: "stretch", zIndex: 2 },
    cardControls: { position: "absolute", right: 8, bottom: 8, alignSelf: "auto", marginTop: 0, zIndex: 3 },
    boardHypothesis: { width: "100%", minHeight: 72, paddingBottom: 38, position: "relative" },
    sceneActions: { flexWrap: "wrap", alignItems: "stretch" },
    primarySmall: { flex: 1, minWidth: 140 },
    // Keep the connection counter in the board header area on narrow screens;
    // a centered badge would sit on top of a full-width evidence card.
    boardLock: { left: "78%", right: undefined, transform: [], top: 8, zIndex: 4 },
    boardConnectors: { zIndex: 3, pointerEvents: "none" },
    connectorLineA: { left: "50%", right: undefined, top: "20%", bottom: "50%", width: 2, height: undefined, transform: [] },
    connectorLineB: { left: "50%", right: undefined, top: "50%", bottom: "12%", width: 2, height: undefined, transform: [] },
    casePreview: { width: 92, height: 108, minHeight: 108, flexShrink: 0, marginRight: 12 },
    caseCopy: { flex: 1, minWidth: 0 },
  };
  return Object.fromEntries(Object.keys(output).map((key) => [key, overrides[key] ? [output[key], overrides[key]] : output[key]]));
};

export function MobileDetectiveGame({ onClose, initialCaseId }: { onClose: () => void; initialCaseId?: string }) {
  const { locale } = useLocale();
  const isEnglish = locale === "en";
  const [payload, setPayload] = useState<DetectiveCampaignPayload | null>(null);
  const [activeCaseId, setActiveCaseId] = useState(initialCaseId ?? "");
  const [selectedChapterId, setSelectedChapterId] = useState<string | null>(null);
  const [mode, setMode] = useState<ViewMode>("library");
  const [notebookReturnMode, setNotebookReturnMode] = useState<"scene" | "conclusion" | "deduction">("scene");
  const [notebookTab, setNotebookTab] = useState<"clues" | "handbook">("clues");
  const [selectedHandbookId, setSelectedHandbookId] = useState<string | null>(null);
  const [coinsBalance, setCoinsBalance] = useState<number | null>(null);
  const [foundClueIds, setFoundClueIds] = useState<string[]>([]);
  const [selectedClue, setSelectedClue] = useState<MobileClue | null>(null);
  const [activeHotspotId, setActiveHotspotId] = useState<string | null>(null);
  const [selectedHotspot, setSelectedHotspot] = useState<MobileHotspot | null>(null);
  const [pendingClueId, setPendingClueId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [excludedIds, setExcludedIds] = useState<string[]>([]);
  const [markedIds, setMarkedIds] = useState<string[]>([]);
  const [wrongAttempts, setWrongAttempts] = useState(0);
  const [checkedActions, setCheckedActions] = useState<string[]>([]);
  const [puzzleStates, setPuzzleStates] = useState<Record<string, string[]>>({});
  const [evaluation, setEvaluation] = useState<ReturnType<typeof evaluateCandidates> | null>(null);
  const [summary, setSummary] = useState<{ accuracy: number; exp: number; coins: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [refreshError, setRefreshError] = useState(false);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const walletRequest = useRef(0);
  const [sceneFrame, setSceneFrame] = useState({ width: 0, height: 0 });
  const [sceneNatural, setSceneNatural] = useState(defaultSceneSize);
  const { height: windowHeight } = useWindowDimensions();

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    setError(null);
    loadDetectiveCampaign().then((next) => {
      if (!mounted) return;
      setPayload(next);
      const initial = next.cases.find((item) => item.id === initialCaseId);
      if (initial && unlocked(next, initial)) {
        openCase(next, initial);
      } else {
        setActiveCaseId(next.cases[0]?.id ?? "");
      }
    }).catch((reason) => {
      if (mounted) setError(reason instanceof Error ? reason.message : (isEnglish ? "Could not load investigation data." : "Không tải được dữ liệu điều tra."));
    }).finally(() => {
      if (mounted) setLoading(false);
    });
    const walletAttempt = ++walletRequest.current;
    fetchMobileProgress().then(({ coins }) => {
      if (mounted && walletAttempt === walletRequest.current) setCoinsBalance(coins);
    }).catch(() => {
      if (mounted && walletAttempt === walletRequest.current) setCoinsBalance(null);
    });
    return () => { mounted = false; };
  }, [initialCaseId, loadAttempt]);
  const activeCase = useMemo(() => {
    const found = payload?.cases.find((item) => item.id === activeCaseId) ?? payload?.cases[0];
    if (!found || !isEnglish) return found;
    const copy = englishCaseCopy[found.id];
    const briefing = englishBriefingCopy[found.id];
    return {
      ...found,
      title: copy?.title ?? found.title,
      subtitle: copy?.subtitle ?? found.subtitle,
      victimOrPatient: briefing
        ? {
            ...found.victimOrPatient,
            name: briefing.patientName,
            reportedSymptom: briefing.reportedSymptom,
          }
        : found.victimOrPatient,
      lunaBriefing: briefing
        ? {
            greeting: briefing.greeting,
            invitation: briefing.invitation,
            hint: briefing.hint,
          }
        : found.lunaBriefing,
    };
  }, [payload, activeCaseId, isEnglish]);
  const progress = activeCase && payload ? progressFor(payload, activeCase.id) : undefined;
  const foundClues = activeCase?.clues.filter((clue) => foundClueIds.includes(clue.id)).map((clue) => localizeClue(clue, isEnglish)) ?? [];
  const config = activeCase?.conclusionConfig;
  const candidates = config?.candidates ?? [];
  const handbook = (activeCase?.medicalHandbook ?? []).filter((entry: any) => foundClueIds.includes(String(entry.unlockByClueId))).map((entry: any) => localizeHandbook(entry, isEnglish));
  const visibleHandbook = selectedHandbookId ? handbook.filter((entry: any) => String(entry.id) === selectedHandbookId) : handbook;
  const checklist = config?.actionChecklist ?? [];
  const checklistComplete = checklist.length === 0 || checklist.every((item) => checkedActions.includes(item.id));
  const scene = activeCase?.scenes?.[0];
  // Contract: activeCase.clues remains the source of truth for the evidence gate.
  const evidenceCount = activeCase?.clues.length ?? 0;
  // Legacy contract copy: Soi đủ ${activeCase.clues.length} vật chứng; the live label also distinguishes areas.
  const inspectionAreaCount = scene?.hotspots.length ?? 0;
  const allCluesCollected = Boolean(activeCase && activeCase.clues.every((clue) => foundClueIds.includes(clue.id)));
  const puzzles = (activeCase?.puzzles ?? []).map((puzzle, index) => {
    const puzzleId = String(puzzle.id ?? index);
    const copy = isEnglish ? englishPuzzleCopy[puzzleId] : undefined;
    return {
      id: puzzleId,
      title: copy?.title ?? puzzle.title,
      instruction: copy?.instruction ?? puzzle.instruction ?? puzzle.subtitle,
      groups: puzzleGroups(puzzle, foundClues, isEnglish),
    };
  });
  const hasPuzzles = puzzles.length > 0;
  const puzzlesAnswered = puzzles.every(({ id, groups }) => groups.every(({ options, minimum }) =>
    options.filter((option) => (puzzleStates[id] ?? []).includes(option.id)).length >= minimum,
  ));
  const openConclusion = () => { if (allCluesCollected) setMode(hasPuzzles ? "deduction" : "conclusion"); };
  const finishDeduction = () => { if (allCluesCollected && puzzlesAnswered) setMode("conclusion"); };

  function openCase(campaign: DetectiveCampaignPayload, item: MobileCase) {
    const saved = progressFor(campaign, item.id);
    setActiveCaseId(item.id);
    setFoundClueIds(saved?.foundClueIds ?? []);
    setSelectedIds(saved?.selectedConclusionIds ?? []);
    setWrongAttempts(saved?.wrongConclusionAttempts ?? 0);
    setPuzzleStates(saved?.puzzleStates ?? {});
    setExcludedIds([]);
    setMarkedIds([]);
    setCheckedActions([]);
    setSelectedClue(null);
    setSelectedHotspot(null);
    setPendingClueId(null);
    setSceneFrame({ width: 0, height: 0 });
    setSceneNatural(defaultSceneSize);
    setSelectedHandbookId(null);
    setEvaluation(null);
    setSummary(null);
    setSaveError(null);
    setRefreshError(false);
    setMode("briefing");
  }

  const selectCase = (item: MobileCase) => {
    if (payload && unlocked(payload, item)) openCase(payload, item);
  };

  const openNotebook = (tab: "clues" | "handbook", clueId?: string) => {
    if (mode === "scene" || mode === "conclusion" || mode === "deduction") setNotebookReturnMode(mode);
    const entry = clueId ? handbook.find((item: any) => String(item.unlockByClueId) === clueId) : undefined;
    setSelectedHandbookId(entry ? String(entry.id) : null);
    setNotebookTab(tab);
    setMode("notebook");
  };

  const openHandbookForClue = (clueId?: string) => openNotebook("handbook", clueId);
  const goBack = () => {
    if (savingRef.current) return;
    if (mode === "library") onClose();
    else if (mode === "notebook") setMode(notebookReturnMode);
    else if (mode === "deduction") setMode("scene");
    else if (mode === "conclusion") {
      setNotebookReturnMode("scene");
      setNotebookTab("clues");
      setSelectedHandbookId(null);
      setMode("notebook");
    } else setMode("library");
  };
  const inspect = (hotspot: MobileHotspot) => { const clue = activeCase?.clues.find((item) => item.id === hotspot.clueId); if (!clue) return; setSelectedHotspot(hotspot); setPendingClueId(clue.id); setSelectedClue(localizeClue(clue, isEnglish)); };
  const inspectDetail = (detail: NonNullable<MobileHotspot["detailHotspots"]>[number]) => {
    const clueId = String(detail.associatedClueId ?? "");
    const clue = activeCase?.clues.find((item) => item.id === clueId);
    if (!clue) return;
    setPendingClueId(clue.id);
    const localized = localizeClue(clue, isEnglish);
    setSelectedClue({
      ...localized,
      inspectionTitle: isEnglish ? (localized.name ?? detail.title) : (detail.title ?? clue.inspectionTitle),
      inspectMessage: isEnglish ? (localized.description ?? detail.observation) : (detail.observation ?? clue.inspectMessage),
    });
  };
  const refreshAccount = async (caseId: string) => {
    const walletAttempt = ++walletRequest.current;
    let timeout: ReturnType<typeof setTimeout> | undefined;
    try {
      const account = await Promise.race([
        Promise.allSettled([loadDetectiveCampaign(), fetchMobileProgress()]),
        new Promise<null>((resolve) => { timeout = setTimeout(() => resolve(null), 10_000); }),
      ]);
      if (walletAttempt !== walletRequest.current) return;
      if (!account) {
        setCoinsBalance(null);
        setRefreshError(true);
        return;
      }
      const [campaign, wallet] = account;
      setCoinsBalance(wallet.status === "fulfilled" ? wallet.value.coins : null);
      const saved = campaign.status === "fulfilled" && progressFor(campaign.value, caseId)?.status === "solved";
      if (campaign.status === "fulfilled" && saved) setPayload(campaign.value);
      setRefreshError(!saved || wallet.status === "rejected");
    } finally {
      clearTimeout(timeout);
    }
  };

  const saveSolution = async () => {
    if (!activeCase || !allCluesCollected || !puzzlesAnswered || !checklistComplete || !evaluation?.isCorrect || savingRef.current) return;
    const result = evaluateCandidates(candidates, selectedIds, wrongAttempts);
    if (!result.isCorrect) {
      setEvaluation(null);
      return;
    }
    const caseId = activeCase.id;
    savingRef.current = true;
    setSaving(true);
    setSaveError(null);
    try {
      const response = await submitDetectiveSolution({
        caseId,
        stars: result.stars,
        foundClues: foundClueIds,
        connections: selectedIds.map((hypothesisId) => ({ hypothesisId })),
        selectedConclusionIds: selectedIds,
        wrongConclusionAttempts: result.wrongAttempts,
        puzzleStates,
      });
      if (!response.success || !Number.isFinite(response.expAwarded) || !Number.isFinite(response.coinsAwarded)) {
        throw new Error(isEnglish ? "The server could not confirm the result and rewards." : "Máy chủ chưa xác nhận kết quả và phần thưởng.");
      }
      setSummary({ accuracy: result.accuracy, exp: response.expAwarded, coins: response.coinsAwarded });
      setMode("solved");
      await refreshAccount(caseId);
    } catch (reason) {
      setSaveError(reason instanceof Error ? reason.message : (isEnglish ? "Could not save the result." : "Không lưu được kết quả."));
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const retryRefresh = async () => {
    if (!activeCase || savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    try {
      await refreshAccount(activeCase.id);
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const invalidateConclusion = () => {
    setEvaluation(null);
    setCheckedActions([]);
    setSaveError(null);
  };
  const checkConclusion = () => {
    if (savingRef.current) return;
    const result = evaluateCandidates(candidates, selectedIds, wrongAttempts);
    setEvaluation(result);
    if (!result.isCorrect) setWrongAttempts(result.wrongAttempts);
  };
  const togglePuzzle = (puzzleId: string, group: PuzzleGroup, answerId: string) => {
    invalidateConclusion();
    setPuzzleStates((current) => {
      const selected = current[puzzleId] ?? [];
      if (selected.includes(answerId)) {
        return { ...current, [puzzleId]: selected.filter((id) => id !== answerId) };
      }
      const inGroup = (id: string) => group.options.some((option) => option.id === id);
      if (group.ordered && selected.filter(inGroup).length >= group.minimum) return current;
      const remaining = group.single ? selected.filter((id) => !inGroup(id)) : selected;
      return { ...current, [puzzleId]: [...remaining, answerId] };
    });
  };
  const handleSceneImageLoad = ({ nativeEvent }: any) => {
    const width = nativeEvent.source?.width ?? nativeEvent.target?.naturalWidth;
    const height = nativeEvent.source?.height ?? nativeEvent.target?.naturalHeight;
    if (width > 0 && height > 0) setSceneNatural({ width, height });
  };

  const hotspotPosition = (hotspot: MobileHotspot) => {
    const scale = Math.min(sceneFrame.width / sceneNatural.width, sceneFrame.height / sceneNatural.height);
    const renderedWidth = sceneNatural.width * scale;
    const renderedHeight = sceneNatural.height * scale;
    return {
      left: hotspot.x / 100 * renderedWidth + (sceneFrame.width - renderedWidth) / 2,
      top: hotspot.y / 100 * renderedHeight + (sceneFrame.height - renderedHeight) / 2,
    };
  };

  const backLabels = {
    library: isEnglish ? "Back to Village" : "Về Làng",
    scene: isEnglish ? "Scene" : "Hiện trường",
    deduction: isEnglish ? "Deduce" : "Suy luận",
    conclusion: isEnglish ? "Conclusion" : "Kết luận",
    notebook: isEnglish ? "Clue Journal" : "Sổ Manh Mối",
    caseFile: isEnglish ? "Case File" : "Hồ Sơ",
  };
  const backLabel = mode === "notebook" ? backLabels[notebookReturnMode]
    : mode === "library" ? backLabels.library
    : mode === "deduction" ? backLabels.scene
    : mode === "conclusion" ? backLabels.notebook
    : backLabels.caseFile;

  if (loading) return <View style={styles.center}><ActivityIndicator size="large" color="#34d399" /><Text style={styles.muted}>{isEnglish ? "Loading Case Files..." : "Đang tải Hồ Sơ Bệnh Án..."}</Text></View>;
  if (error || !payload || !activeCase) return <View style={styles.center}><AlertCircle size={36} color="#f87171" /><Text style={styles.error}>{error ?? (isEnglish ? "No case data available." : "Chưa có dữ liệu vụ án.")}</Text><Pressable style={styles.primary} onPress={() => setLoadAttempt((attempt) => attempt + 1)}><Text style={styles.primaryText}>{isEnglish ? "Try again" : "Thử lại"}</Text></Pressable><Pressable style={styles.secondary} onPress={onClose}><Text style={styles.secondaryText}>{isEnglish ? "Back to Village" : "Về Làng"}</Text></Pressable></View>;
  const solvedCount = payload.progress?.filter((item) => item.status === "solved").length ?? 0;
  const totalCount = payload.cases.length;
  const currentChapter = payload.chapters.find((chapter) => (chapter.caseIds ?? []).includes(activeCase.id));
  return <View style={styles.root}>
    <View style={styles.header}><Pressable onPress={goBack} disabled={saving} style={styles.back}><ArrowLeft size={16} color="#f6d58b" /><Text style={styles.backText}>{backLabel}</Text></Pressable><View style={styles.headerTitle}><Text style={styles.title}>{isEnglish ? "Body Detective · Luna" : "Thám Tử Cơ Thể · Luna"}</Text><Text style={styles.subtitle}>{mode === "library" ? (isEnglish ? "CASE FILES · CHAPTER SELECT" : "HỒ SƠ VỤ ÁN · CHAPTER SELECT") : (isEnglish && englishCaseCopy[activeCase.id]?.title ? englishCaseCopy[activeCase.id].title : activeCase.title)}</Text></View><View style={layoutStyles.headerCoins}><Text style={layoutStyles.coinText}>🪙 {coinsBalance ?? "—"}</Text><Pressable onPress={onClose} disabled={saving} accessibilityRole="button" accessibilityLabel={isEnglish ? "Close investigation" : "Đóng điều tra"} style={styles.close}><X size={18} color="#d4c094" /></Pressable></View></View>
    {mode === "library" && <ScrollView contentContainerStyle={styles.library}><View style={layoutStyles.profileHud}><View style={layoutStyles.avatar}><Text style={layoutStyles.avatarText}>🕵️</Text></View><View style={layoutStyles.profileCopy}><Text style={layoutStyles.profileTitle}>{isEnglish ? "DETECTIVE CASE FILES" : "HỒ SƠ VỤ ÁN THÁM TỬ"}</Text><Text style={layoutStyles.profileRank}>{isEnglish ? "Rookie · Level 1" : "Tân binh · Cấp 1"}</Text><View style={layoutStyles.expTrack}><View style={[layoutStyles.expFill, { width: `${Math.min(100, solvedCount / Math.max(1, totalCount) * 100)}%` }]} /></View><Text style={layoutStyles.expText}>{isEnglish ? `${solvedCount}/${totalCount} cases solved` : `${solvedCount}/${totalCount} hồ sơ hoàn thành`}</Text></View><Text style={layoutStyles.profileLevel}>⭐ {solvedCount}</Text></View><View style={layoutStyles.chapterTabs}>{payload.chapters.map((chapter, index) => <Pressable key={chapter.id} onPress={() => setSelectedChapterId(chapter.id)} style={[layoutStyles.chapterTab, (selectedChapterId === chapter.id || (!selectedChapterId && (currentChapter?.id === chapter.id || (!currentChapter && index === 0)))) && layoutStyles.chapterTabActive]}><Text style={layoutStyles.chapterTabText}>{chapter.icon ?? "📖"} {isEnglish ? (englishChapterTitles[index] ?? chapter.title) : chapter.title}</Text></Pressable>)}</View><Text style={styles.sectionTitle}>{isEnglish ? "Choose a case to investigate" : "Chọn hồ sơ để bắt đầu điều tra"}</Text>{payload.chapters.filter((chapter) => !selectedChapterId || chapter.id === selectedChapterId).map((chapter, chapterIndex) => <View key={chapter.id} style={styles.chapter}><Text style={styles.chapterTitle}>{chapter.icon ?? "🕵️"} {isEnglish ? (englishChapterTitles[chapterIndex] ?? chapter.title) : chapter.title}<Text style={layoutStyles.chapterProgress}>  · {chapter.caseIds?.filter((id) => progressFor(payload, id)?.status === "solved").length ?? 0}/{chapter.caseIds?.length ?? 0}</Text></Text>{(chapter.caseIds ?? payload.cases.filter((item) => item.chapterId === chapter.id).map((item) => item.id)).map((id) => { const item = payload.cases.find((candidate) => candidate.id === id); if (!item) return null; const open = unlocked(payload, item); const saved = progressFor(payload, item.id); const preview = item.scenes?.[0]?.backgroundUrl; const copy = isEnglish ? englishCaseCopy[item.id] : undefined; return <Pressable key={item.id} disabled={!open} onPress={() => selectCase(item)} style={[styles.caseCard, !open && styles.locked]}>{resolveImageSource(preview) ? <Image source={resolveImageSource(preview)} style={layoutStyles.casePreview} resizeMode="cover" /> : <Text style={styles.caseIcon}>{open ? "🔎" : "🔒"}</Text>}<View style={styles.caseCopy}><View style={layoutStyles.caseBadgeRow}><Text style={layoutStyles.caseTag}>{open ? (isEnglish ? "CASE OPEN" : "HỒ SƠ MỞ") : (isEnglish ? "LOCKED" : "KHÓA")}</Text><Text style={layoutStyles.caseDifficulty}>{isEnglish ? "LEVEL" : "CẤP"} {item.difficulty}</Text></View><Text style={styles.caseTitle}>{copy?.title ?? item.title}</Text><Text style={styles.caseSub}>{copy?.subtitle ?? item.subtitle}</Text><Text style={styles.caseMeta}>{saved?.status === "solved" ? (isEnglish ? `Solved · ⭐${saved.starsAwarded ?? 3}` : `Đã phá án · ⭐${saved.starsAwarded ?? 3}`) : `${item.region} · ${isEnglish ? "Tap to investigate" : "Chạm để điều tra"}`}</Text><View style={layoutStyles.caseCta}><Text style={layoutStyles.caseCtaText}>{saved?.status === "solved" ? (isEnglish ? "REVIEW CASE" : "XEM LẠI HỒ SƠ") : open ? (isEnglish ? "START INVESTIGATION" : "BẮT ĐẦU ĐIỀU TRA") : (isEnglish ? "COMPLETE PREVIOUS CASE" : "HOÀN THÀNH HỒ SƠ TRƯỚC")}</Text><ChevronRight size={16} color="#231509" /></View></View></Pressable>; })}</View>)}</ScrollView>}
    {mode === "briefing" && <ScrollView contentContainerStyle={styles.panel}><Text style={styles.badge}>{isEnglish ? "LUNA · INVESTIGATION BRIEFING" : "LUNA · LỜI MỜI ĐIỀU TRA"}</Text><Text style={styles.heroTitle}>{activeCase.lunaBriefing?.greeting ?? (isEnglish ? "Welcome, investigator." : "Chào thám tử!")}</Text><Text style={styles.body}>{activeCase.lunaBriefing?.invitation ?? activeCase.subtitle}</Text><View style={styles.patient}><Text style={styles.patientName}>{activeCase.victimOrPatient?.avatar ?? "🕵️"} {activeCase.victimOrPatient?.name ?? (isEnglish ? "Anonymous case" : "Hồ sơ ẩn danh")}</Text><Text style={styles.body}>{activeCase.victimOrPatient?.reportedSymptom ?? activeCase.subtitle}</Text></View><Text style={styles.hint}>💡 {activeCase.lunaBriefing?.hint ?? (isEnglish ? "Examine every trace at the scene." : "Hãy kiểm tra mọi dấu vết tại hiện trường.")}</Text><Pressable style={styles.primary} onPress={() => setMode("scene")}><Text style={styles.primaryText}>{isEnglish ? "START INVESTIGATION" : "BẮT ĐẦU ĐIỀU TRA"}</Text><ChevronRight size={18} color="#042f2e" /></Pressable></ScrollView>}
{mode === "scene" && <View style={styles.sceneWrap}><View style={styles.scene} onLayout={(event) => setSceneFrame({ width: event.nativeEvent.layout.width, height: event.nativeEvent.layout.height })}><Image source={resolveImageSource(scene?.backgroundUrl)} style={styles.sceneImage} resizeMode="contain" onLoad={handleSceneImageLoad} />{sceneFrame.width > 0 && (scene?.hotspots ?? []).map((hotspot) => { const saved = foundClueIds.includes(String(hotspot.clueId)) || Boolean(hotspot.detailHotspots?.some((detail) => foundClueIds.includes(String(detail.associatedClueId)))); const active = activeHotspotId === hotspot.id; return <Pressable key={hotspot.id} accessibilityLabel={isEnglish ? `Inspect ${hotspot.name}` : `Soi ${hotspot.name}`} onPressIn={() => setActiveHotspotId(hotspot.id)} onPressOut={() => setActiveHotspotId(null)} onPress={() => inspect(hotspot)} style={[styles.hotspot, hotspotPosition(hotspot)]}><View style={(active || saved) ? { width: 46, height: 46, borderRadius: 23, alignItems: "center", justifyContent: "center", backgroundColor: saved ? "#34d399" : "rgba(15, 23, 42, .82)", borderWidth: 3, borderColor: saved ? "#f0fdf4" : "#fbbf24", transform: [{ scale: 1.08 }] } : undefined}>{saved ? <Check size={22} color="#064e3b" /> : active ? <Crosshair size={22} color="#fbbf24" /> : null}</View></Pressable>; })}</View>{selectedClue && <View style={[styles.inspect, { maxHeight: Math.max(128, Math.min(360, windowHeight - 190)) }]}><ScrollView contentContainerStyle={styles.inspectContent} keyboardShouldPersistTaps="handled"><Pressable onPress={() => { setPendingClueId(null); setSelectedClue(null); setSelectedHotspot(null); }} style={styles.inspectClose} accessibilityRole="button" accessibilityLabel={isEnglish ? "Close evidence" : "Đóng vật chứng"}><X size={17} color="#cbd5e1" /></Pressable><Text style={styles.badge}>{isEnglish ? "EVIDENCE INSPECTED" : "VẬT CHỨNG ĐÃ SOI"}</Text><Text style={[styles.inspectTitle, { paddingRight: 42 }]}>{selectedClue.inspectionTitle ?? selectedClue.name}</Text><Text style={styles.body}>{selectedClue.inspectMessage ?? selectedClue.description}</Text>{resolveImageSource(selectedClue.closeupImageUrl ?? selectedClue.assets?.[0]?.url) && <Image source={resolveImageSource(selectedClue.closeupImageUrl ?? selectedClue.assets?.[0]?.url)} style={styles.closeup} resizeMode="contain" />}<Pressable style={styles.secondary} onPress={() => { if (pendingClueId) setFoundClueIds((current) => current.includes(pendingClueId) ? current : [...current, pendingClueId]); setPendingClueId(null); setSelectedClue(null); setSelectedHotspot(null); }}><Text style={styles.secondaryText}>{isEnglish ? "Save to Clue Journal" : "Lưu vào Sổ Manh Mối"} <Check size={16} color="#34d399" /></Text></Pressable>{(selectedHotspot?.detailHotspots ?? []).length > 0 && <View style={styles.detailList}><Text style={styles.detailTitle}>{isEnglish ? "Inspect details from this area" : "Soi các chi tiết trong khu vực này"}</Text>{selectedHotspot?.detailHotspots?.map((detail) => { const detailSaved = foundClueIds.includes(String(detail.associatedClueId)); return <Pressable key={detail.id} testID={`detail-hotspot-${detail.id}`} onPress={() => inspectDetail(detail)} style={styles.detailButton}><Text style={styles.detailButtonText}>{detail.discoveredIcon ?? "🔎"} {isEnglish ? (englishClueCopy[String(detail.associatedClueId)]?.name ?? detail.title) : detail.title} {detailSaved ? "✓" : ""}</Text></Pressable>; })}</View>}</ScrollView></View>}<View style={styles.sceneActions}><Pressable style={styles.secondary} onPress={() => openNotebook("clues")}><BookOpen size={16} color="#a7f3d0" /><Text style={styles.secondaryText}>{isEnglish ? `Journal (${foundClues.length})` : `Sổ (${foundClues.length})`}</Text></Pressable><Pressable style={styles.secondary} onPress={() => openHandbookForClue()}><BookOpen size={16} color="#a7f3d0" /><Text style={styles.secondaryText}>{isEnglish ? "Medical Guide" : "Sổ Tay"}</Text></Pressable><Pressable style={[styles.primarySmall, !allCluesCollected && styles.disabled]} disabled={!allCluesCollected} onPress={openConclusion}><Search size={16} color="#042f2e" /><Text style={styles.primaryText}>{allCluesCollected ? (hasPuzzles ? (isEnglish ? "Deduce" : "Suy luận") : (isEnglish ? "Conclusion" : "Kết luận")) : (isEnglish ? `Inspect ${inspectionAreaCount} areas · ${evidenceCount} clues` : `Soi ${inspectionAreaCount} khu vực · ${evidenceCount} vật chứng`)}</Text></Pressable></View></View>}
{mode === "notebook" && <ScrollView contentContainerStyle={styles.panel}><View style={layoutStyles.chapterTabs}><Pressable onPress={() => setNotebookTab("clues")} style={[layoutStyles.chapterTab, notebookTab === "clues" && layoutStyles.chapterTabActive]}><Text style={layoutStyles.chapterTabText}>📌 {isEnglish ? `Clues · ${foundClues.length}` : `Manh mối · ${foundClues.length}`}</Text></Pressable><Pressable onPress={() => setNotebookTab("handbook")} style={[layoutStyles.chapterTab, notebookTab === "handbook" && layoutStyles.chapterTabActive]}><Text style={layoutStyles.chapterTabText}>🔬 {isEnglish ? `Medical Guide · ${visibleHandbook.length}` : `Sổ tay · ${visibleHandbook.length}`}</Text></Pressable></View>{notebookTab === "clues" ? <><Text style={layoutStyles.panelSectionTitle}>{isEnglish ? "Clue Journal" : "Sổ Manh Mối"} · {foundClues.length}/{evidenceCount}</Text><Text style={styles.notebookHint}>{isEnglish ? "Review each clue and open the related medical principle before deciding." : "Chạm “Xem sổ tay” để đối chiếu nguyên lý liên quan trước khi kết luận."}</Text>{foundClues.map((clue) => <View key={clue.id} style={styles.clueRow}><Text style={styles.clueIcon}>{clue.icon ?? "📌"}</Text><View style={styles.caseCopy}><Text style={styles.caseTitle}><Text style={{ color: "#16a34a", fontWeight: "900" }}>✓</Text> {clue.name}</Text><Text style={styles.body}>{clue.description ?? clue.inspectMessage}</Text><Pressable onPress={() => openHandbookForClue(clue.id)} style={styles.handbookLink}><Text style={styles.handbookLinkText}>🔬 {isEnglish ? "Open Medical Guide" : "Xem Sổ Tay liên quan"}</Text></Pressable></View></View>)}</> : <><Text style={layoutStyles.panelSectionTitle}>{isEnglish ? "Medical Field Guide" : "Sổ Tay Y Khoa"} · {visibleHandbook.length}</Text>{selectedHandbookId && <Pressable onPress={() => setSelectedHandbookId(null)} style={styles.handbookLink}><Text style={styles.handbookLinkText}>{isEnglish ? "View all entries" : "Xem toàn bộ sổ tay"}</Text></Pressable>}{visibleHandbook.map((entry: any) => <View key={String(entry.id)} style={styles.handbook}><Text style={styles.caseTitle}>{entry.icon ?? "🔬"} {entry.topicTitle}</Text><Text style={styles.body}>{entry.generalPrinciple}</Text>{(entry.keyParameters ?? []).map((item: unknown, index: number) => <Text key={index} style={styles.parameter}>⚡ {displayValue(item)}</Text>)}{entry.practicalAdvice && <Text style={styles.advice}>{isEnglish ? "Tip: " : "Gợi ý: "}{entry.practicalAdvice}</Text>}</View>)}</>}<Pressable style={[styles.primary, !allCluesCollected && styles.disabled]} disabled={!allCluesCollected} onPress={openConclusion}><Text style={styles.primaryText}>{allCluesCollected ? (hasPuzzles ? (isEnglish ? "OPEN DEDUCTION BOARD" : "ĐẾN BẢNG SUY LUẬN") : (isEnglish ? "OPEN CONCLUSION" : "ĐẾN BẢNG KẾT LUẬN")) : (isEnglish ? `INSPECT ALL ${evidenceCount} CLUES` : `CẦN SOI ĐỦ ${evidenceCount} VẬT CHỨNG`)}</Text></Pressable></ScrollView>}
    {mode === "deduction" && <ScrollView contentContainerStyle={styles.panel}>
      <Text style={styles.badge}>{isEnglish ? "INVESTIGATION & DEDUCTION WORKBENCH" : "BÀN LÀM VIỆC ĐIỀU TRA & SUY LUẬN"}</Text>
      <Text style={styles.heroTitle}>{puzzles.length} {isEnglish ? "challenges" : "thử thách"}</Text>
      <View style={layoutStyles.chapterTabs}>
        <Pressable style={styles.secondary} onPress={() => openNotebook("clues")}>
          <Text style={styles.secondaryText}>{isEnglish ? "Clue Journal" : "Sổ Manh Mối"}</Text>
        </Pressable>
        <Pressable style={styles.secondary} onPress={() => openHandbookForClue()}>
          <Text style={styles.secondaryText}>{isEnglish ? "Medical Guide" : "Sổ Tay Y Khoa"}</Text>
        </Pressable>
      </View>
      {puzzles.map(({ id, title, instruction, groups }, index) => (
        <View key={id} style={styles.puzzle}>
          <Text style={styles.caseTitle}>{title ?? (isEnglish ? `Challenge ${index + 1}` : `Thử thách ${index + 1}`)}</Text>
          <Text style={styles.body}>{instruction ?? (isEnglish ? "Cross-check evidence and choose the appropriate option." : "Đối chiếu chứng cứ và chọn đáp án phù hợp.")}</Text>
          {groups.map((group) => {
            const selected = (puzzleStates[id] ?? []).filter((answerId) => group.options.some((option) => option.id === answerId));
            return <View key={group.id} style={styles.detailList}>
              {group.label && <Text style={styles.detailTitle}>{group.label}</Text>}
              {group.options.map((option) => {
                const position = selected.indexOf(option.id);
                const chosen = position >= 0;
                return <Pressable
                  key={option.id}
                  testID={`puzzle-${id}-option-${option.id}`}
                  accessibilityRole="button"
                  accessibilityState={{ selected: chosen }}
                  disabled={group.ordered && !chosen && selected.length >= group.minimum}
                  onPress={() => togglePuzzle(id, group, option.id)}
                  style={[styles.option, chosen && styles.hypothesisSelected]}
                >
                  <Text style={styles.caseTitle}>{chosen ? (group.ordered ? `${position + 1}. ` : "✓ ") : ""}{option.label}</Text>
                </Pressable>;
              })}
            </View>;
          })}
        </View>
      ))}
      <Pressable style={[styles.primary, !puzzlesAnswered && styles.disabled]} disabled={!puzzlesAnswered} onPress={finishDeduction}>
        <Text style={styles.primaryText}>{puzzlesAnswered
          ? (isEnglish ? "PROCEED TO CONCLUSION" : "ĐẾN KẾT LUẬN VỤ ÁN")
          : (isEnglish ? "ANSWER EACH CHALLENGE TO CONTINUE" : "TRẢ LỜI MỖI THỬ THÁCH ĐỂ TIẾP TỤC")}</Text>
      </Pressable>
    </ScrollView>}
{mode === "conclusion" && <ScrollView contentContainerStyle={layoutStyles.conclusionPanel}><Text style={styles.badge}>{isEnglish ? "CONCLUSION BOARD" : "BẢNG KẾT LUẬN"} · ⭐{Math.max(0, 3 - wrongAttempts)}</Text><Text style={layoutStyles.conclusionPrompt}>{isEnglish ? (englishConclusionPrompt[activeCase.id] ?? "Based on the Clue Journal and Medical Field Guide, which factors are the true causes?") : (config?.casePrompt ?? config?.questionPrompt ?? "Đâu là các nguyên nhân phù hợp nhất?")}</Text><Text style={layoutStyles.conclusionBody}>{isEnglish ? "Select every true cause and leave out misleading clues. Each wrong check costs one star." : (config?.instruction ?? "Chọn đúng các nguyên nhân cốt lõi.")}</Text><Text style={layoutStyles.conclusionRequirement}>{isEnglish ? `Collected ${foundClues.length}/${evidenceCount} clues · Select the core causes.` : `Đã thu thập ${foundClues.length}/${evidenceCount} chứng cứ · Chọn đúng các nguyên nhân cốt lõi.`}</Text><View style={layoutStyles.board}><View style={layoutStyles.boardHeader}><Text style={layoutStyles.boardHeaderText}>🔗 {selectedIds.length}/{candidates.length} {isEnglish ? "evidence connected" : "chứng cứ đang kết nối"}</Text></View><View pointerEvents="none" style={layoutStyles.boardConnectors}><View style={layoutStyles.connectorLineA} /><View style={layoutStyles.connectorLineB} /></View><View style={layoutStyles.boardLock}><Text style={layoutStyles.boardLockIcon}>🔒</Text><Text style={layoutStyles.boardLockText}>{selectedIds.length} {isEnglish ? "links" : "chốt"}</Text></View>{candidates.map((candidate: any, index: number) => { const id = String(candidate.id ?? index); const chosen = selectedIds.includes(id); const excluded = excludedIds.includes(id); const marked = markedIds.includes(id); const copy = englishCandidateCopy[id]; const label = isEnglish && copy ? copy.label : (candidate.label ?? candidate.title ?? candidate.statement); const subtitle = isEnglish && copy ? copy.subtitle : candidate.subtitle; const choose = () => { if (savingRef.current) return; invalidateConclusion(); setExcludedIds((current) => current.filter((item) => item !== id)); setSelectedIds((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]); }; const exclude = () => { if (savingRef.current) return; invalidateConclusion(); setSelectedIds((current) => current.filter((item) => item !== id)); setExcludedIds((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]); }; const mark = () => setMarkedIds((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]); return <View key={id} style={[styles.hypothesis, layoutStyles.boardHypothesis, chosen && styles.hypothesisSelected, excluded && layoutStyles.excludedCard]}><View style={layoutStyles.boardCardTop}><Pressable style={layoutStyles.cardBody} onPress={choose}><Text style={layoutStyles.boardCardTitle}>{chosen ? "✓ " : excluded ? "✕ " : ""}{candidate.icon ?? "🧩"} {label}</Text></Pressable><View style={layoutStyles.cardControls}><Pressable accessibilityLabel={`${isEnglish ? "Choose" : "Chọn"} ${label}`} style={layoutStyles.cardControl} onPress={choose}><Text>{chosen ? "✓" : "♟"}</Text></Pressable><Pressable accessibilityLabel={`${isEnglish ? "Exclude" : "Loại"} ${label}`} style={[layoutStyles.cardControl, excluded && layoutStyles.excludedCard]} onPress={exclude}><Text>×</Text></Pressable><Pressable accessibilityLabel={`${isEnglish ? "Mark" : "Đánh dấu"} ${label}`} style={[layoutStyles.cardControl, marked && layoutStyles.chapterTabActive]} onPress={mark}><Text>{marked ? "★" : "☆"}</Text></Pressable></View></View>{subtitle && <Text style={layoutStyles.boardCardSubtitle}>{subtitle}</Text>}<Pressable onPress={() => openHandbookForClue(candidate.clueId)} style={[styles.handbookLink, { position: "absolute", left: 8, bottom: 8, marginTop: 0, zIndex: 3 }]}><Text style={styles.handbookLinkText}>{isEnglish ? "Open Medical Guide" : "Xem Sổ Tay Y Khoa"}</Text></Pressable></View>; })}</View>{evaluation && <View style={[styles.feedback, evaluation.isCorrect ? styles.good : styles.bad]}><Text style={styles.caseTitle}>{evaluation.isCorrect ? (isEnglish ? "✅ Correct conclusion" : "✅ Đúng kết luận") : (isEnglish ? "⚠️ Not quite" : "⚠️ Chưa khớp")}</Text><Text style={styles.body}>{isEnglish ? (evaluation.isCorrect ? "Exactly right! You filtered out the misleading clues." : evaluation.message?.includes("thiếu") && evaluation.message?.includes("nhầm") ? "The conclusion is missing true causes and contains misleading traps. Review the Clue Journal and Medical Field Guide." : evaluation.message?.includes("thiếu") ? "The conclusion is still missing the true causes. Check the gathered evidence again." : "You selected extra misleading traps. Cross-check your evidence.") : evaluation.message}</Text></View>}{evaluation?.isCorrect && checklist.length > 0 && <View style={styles.handbook}><Text style={styles.caseTitle}>✅ {isEnglish ? "Action checklist" : "Checklist hành động"}</Text>{checklist.map((item) => { const checked = checkedActions.includes(item.id); return <Pressable key={item.id} onPress={() => setCheckedActions((current) => checked ? current.filter((id) => id !== item.id) : [...current, item.id])} style={styles.checkItem}><Text>{checked ? "☑" : "☐"}</Text><Text style={styles.body}>{item.categoryIcon ?? "•"} {isEnglish ? (englishChecklistCopy[item.id] ?? item.text) : item.text}</Text></Pressable>; })}</View>}{saveError && <Text accessibilityRole="alert" style={styles.saveError}>{saveError}</Text>}<Pressable style={[styles.primary, (!selectedIds.length || saving || (evaluation?.isCorrect && !checklistComplete)) && styles.disabled]} disabled={!selectedIds.length || saving || (evaluation?.isCorrect && !checklistComplete)} onPress={() => evaluation?.isCorrect ? saveSolution() : checkConclusion()}><Text style={styles.primaryText}>{saving ? (isEnglish ? "SAVING..." : "ĐANG LƯU...") : saveError ? (isEnglish ? "RETRY SAVE" : "THỬ LƯU LẠI") : evaluation?.isCorrect ? checklistComplete ? (isEnglish ? "CONFIRM CHECKLIST & CLAIM REWARD" : "XÁC NHẬN CHECKLIST & NHẬN THƯỞNG") : (isEnglish ? "COMPLETE CHECKLIST TO CONTINUE" : "HOÀN TẤT CHECKLIST ĐỂ TIẾP TỤC") : (isEnglish ? "CHECK CONCLUSION" : "ĐỐI CHIẾU KẾT LUẬN")}</Text></Pressable></ScrollView>}
    {mode === "solved" && <ScrollView contentContainerStyle={styles.panel}><View style={styles.centerBlock}><Text style={styles.solved}>🏆</Text><Text style={styles.heroTitle}>{isEnglish ? "Case Solved Successfully" : "Hồ sơ đã phá giải hoàn toàn"}</Text><Text style={styles.stars}>{progress?.starsAwarded === undefined ? (isEnglish ? "Account rating pending" : "Đang chờ điểm từ tài khoản") : [1, 2, 3].map((slot) => slot <= progress.starsAwarded! ? "⭐" : "☆").join("")}</Text><Text style={styles.body}>{isEnglish ? `Rating: ${summary?.accuracy ?? 100}% · ${progress?.starsAwarded ?? "—"}/3 stars` : `Đánh giá: ${summary?.accuracy ?? 100}% · ${progress?.starsAwarded ?? "—"}/3 sao`}</Text></View><View style={styles.reward}><Text style={styles.caseTitle}>{activeCase.resolution?.badgeReward?.icon ?? "🎖️"} {isEnglish ? (englishResolutionCopy[activeCase.id]?.badgeTitle ?? "Detective Badge") : (activeCase.resolution?.badgeReward?.title ?? "Huy hiệu Thám Tử")}</Text><Text style={styles.body}>✨ +{summary?.exp ?? 0} EXP · 🪙 +{summary?.coins ?? 0} {isEnglish ? "Coins" : "Xu"}</Text><View style={styles.rewardMessage}><Text style={styles.caseTitle}>💌 {isEnglish ? (englishResolutionCopy[activeCase.id]?.patientGreeting ?? "Patient says thank you!") : (activeCase.victimOrPatient?.name ? `${activeCase.victimOrPatient.name} gửi lời cảm ơn!` : "Lời cảm ơn!")}</Text><Text style={styles.body}>{isEnglish ? (englishResolutionCopy[activeCase.id]?.patientMessage?.replace("{coins}", String(summary?.coins ?? 0)) ?? "Thank you for solving the case!") : (activeCase.resolution?.patientFeedback ?? "Cảm ơn bạn đã giúp giải mã hồ sơ!")}</Text></View></View><View style={styles.handbook}><Text style={styles.caseTitle}>🔬 {isEnglish ? "Verified Medical Conclusion" : "Kết luận y khoa chính xác"}</Text><Text style={styles.body}>{isEnglish && englishResolutionCopy[activeCase.id]?.primaryConclusion ? englishResolutionCopy[activeCase.id].primaryConclusion : (activeCase.resolution?.primaryConclusion ?? "")}</Text><Text style={styles.caseTitle}>{isEnglish ? "Pathophysiological Mechanism" : "Cơ chế bệnh học"}</Text><Text style={styles.body}>{isEnglish && englishResolutionCopy[activeCase.id]?.scientificExplanation ? englishResolutionCopy[activeCase.id].scientificExplanation : (activeCase.resolution?.scientificExplanation ?? "")}</Text></View>{(isEnglish && englishResolutionCopy[activeCase.id]?.medicalPearls ? englishResolutionCopy[activeCase.id].medicalPearls : (activeCase.resolution?.medicalPearls ?? [])).map((pearl: any, index: number) => <View key={index} style={styles.clueRow}><Text style={styles.clueIcon}>💡</Text><View style={styles.caseCopy}><Text style={styles.caseTitle}>{pearl.title}</Text><Text style={styles.body}>{pearl.takeaway}</Text></View></View>)}{refreshError && <><Text accessibilityRole="alert" style={styles.saveError}>{isEnglish ? "The case was saved. Account progress could not be refreshed." : "Đã lưu hồ sơ. Chưa thể tải lại tiến độ tài khoản."}</Text><Pressable style={styles.secondary} disabled={saving} onPress={retryRefresh}><Text style={styles.secondaryText}>{isEnglish ? "Refresh account progress" : "Tải lại tiến độ tài khoản"}</Text></Pressable></>}<Pressable style={styles.primary} disabled={saving} onPress={() => setMode("library")}><Text style={styles.primaryText}>{isEnglish ? "BACK TO CASE FILES" : "VỀ THƯ VIỆN HỒ SƠ"}</Text></Pressable></ScrollView>}
  </View>;
}

const styles = StyleSheet.create({ root: { flex: 1, backgroundColor: "#07131d" }, header: { minHeight: 56, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 10, backgroundColor: "#0b1d2b", borderBottomWidth: 1, borderBottomColor: "#1e5368" }, back: { flexDirection: "row", alignItems: "center", gap: 5, padding: 8 }, backText: { color: "#a7f3d0", fontWeight: "800", fontSize: 12 }, close: { minWidth: 44, minHeight: 44, alignItems: "center", justifyContent: "center" }, headerTitle: { flex: 1, alignItems: "center" }, title: { color: "#f0f9ff", fontWeight: "900", fontSize: 14 }, subtitle: { color: "#7dd3fc", fontSize: 10, marginTop: 2 }, library: { padding: 14, gap: 14 }, chapter: { gap: 8 }, chapterTitle: { color: "#fbbf24", fontWeight: "900", fontSize: 14 }, sectionTitle: { color: "#f0f9ff", fontWeight: "900", fontSize: 20, marginBottom: 4 }, caseCard: { flexDirection: "row", alignItems: "center", gap: 10, padding: 12, borderRadius: 14, backgroundColor: "#102737", borderWidth: 1, borderColor: "#24516a" }, locked: { opacity: 0.45 }, caseIcon: { fontSize: 22, width: 38 }, caseCopy: { flex: 1 }, caseTitle: { color: "#e5f7ff", fontWeight: "900", fontSize: 13 }, caseSub: { color: "#b8d2df", fontSize: 11, marginTop: 3 }, caseMeta: { color: "#6ee7b7", fontSize: 10, marginTop: 6, fontWeight: "800" }, panel: { padding: 18, gap: 14 }, badge: { color: "#6ee7b7", fontSize: 11, fontWeight: "900", letterSpacing: 1 }, heroTitle: { color: "#f0f9ff", fontSize: 23, fontWeight: "900" }, body: { color: "#c4d5dd", fontSize: 14, lineHeight: 21 }, patient: { padding: 14, borderRadius: 14, backgroundColor: "#102737", borderWidth: 1, borderColor: "#28627a", gap: 8 }, patientName: { color: "#fbbf24", fontWeight: "900", fontSize: 16 }, hint: { color: "#fde68a", padding: 12, backgroundColor: "#382b16", borderRadius: 12 }, requirement: { color: "#a7f3d0", fontWeight: "800", fontSize: 12 }, primary: { minHeight: 48, borderRadius: 24, paddingHorizontal: 18, backgroundColor: "#34d399", flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 7, marginTop: 8 }, primarySmall: { minHeight: 42, borderRadius: 21, paddingHorizontal: 14, backgroundColor: "#34d399", flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 }, primaryText: { color: "#042f2e", fontWeight: "900", fontSize: 12 }, disabled: { opacity: 0.45 }, secondary: { minHeight: 42, borderRadius: 21, paddingHorizontal: 14, borderWidth: 1, borderColor: "#3b7183", flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 }, secondaryText: { color: "#a7f3d0", fontWeight: "900", fontSize: 12 }, sceneWrap: { flex: 1 }, scene: { flex: 1, width: "100%", minHeight: 0, maxHeight: 360, backgroundColor: "#10202a", position: "relative", overflow: "hidden" }, sceneImage: { ...StyleSheet.absoluteFillObject, width: "100%", height: "100%" }, hotspot: { position: "absolute", width: 42, height: 42, marginLeft: -21, marginTop: -21, borderRadius: 21, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(5,22,32,.72)", borderWidth: 2, borderColor: "#fbbf24" }, inspect: { position: "absolute", left: 12, right: 12, bottom: 72, borderRadius: 16, backgroundColor: "rgba(7,19,29,.97)", borderWidth: 1, borderColor: "#3b7183", gap: 7 }, inspectContent: { padding: 14, gap: 7 }, inspectClose: { position: "absolute", right: 2, top: 2, minWidth: 44, minHeight: 44, alignItems: "center", justifyContent: "center", zIndex: 1 }, inspectTitle: { color: "#fbbf24", fontSize: 16, fontWeight: "900", paddingRight: 24 }, closeup: { width: "100%", height: 120, borderRadius: 10, backgroundColor: "#102737" }, sceneActions: { marginTop: "auto", paddingHorizontal: 12, paddingTop: 8, paddingBottom: 12, flexDirection: "row", justifyContent: "space-between", gap: 10 }, clueRow: { flexDirection: "row", gap: 10, padding: 12, borderRadius: 12, backgroundColor: "#102737", borderWidth: 1, borderColor: "#24516a" }, handbookLink: { alignSelf: "flex-start", marginTop: 6, paddingVertical: 4, paddingHorizontal: 8, borderRadius: 8, borderWidth: 1, borderColor: "#3b806b", backgroundColor: "#12352f" }, handbookLinkText: { color: "#a7f3d0", fontSize: 11, fontWeight: "900" }, detailList: { gap: 6, marginTop: 4 }, detailTitle: { color: "#fbbf24", fontSize: 11, fontWeight: "900" }, detailButton: { minHeight: 34, paddingHorizontal: 10, paddingVertical: 7, borderRadius: 9, backgroundColor: "#102737", borderWidth: 1, borderColor: "#3b7183" }, detailButtonText: { color: "#a7f3d0", fontSize: 11, fontWeight: "800" }, clueIcon: { fontSize: 20 }, handbook: { padding: 14, borderRadius: 14, backgroundColor: "#12352f", borderWidth: 1, borderColor: "#3b806b", gap: 8 }, parameter: { color: "#fde68a", fontSize: 12, fontWeight: "800" }, advice: { color: "#a7f3d0", fontSize: 12, fontStyle: "italic" }, hypothesis: { padding: 14, borderRadius: 12, backgroundColor: "#102737", borderWidth: 1, borderColor: "#24516a", gap: 5 }, hypothesisSelected: { borderColor: "#34d399", backgroundColor: "#123b3b" }, puzzle: { padding: 14, borderRadius: 14, backgroundColor: "#fbf9f4", gap: 10 }, option: { padding: 12, borderRadius: 10, backgroundColor: "#102737", borderWidth: 1, borderColor: "#24516a" }, feedback: { padding: 14, borderRadius: 12, gap: 6 }, good: { backgroundColor: "#123b3b", borderColor: "#34d399", borderWidth: 1 }, bad: { backgroundColor: "#3a2020", borderColor: "#fb7185", borderWidth: 1 }, checkItem: { flexDirection: "row", alignItems: "center", gap: 8 }, reward: { padding: 16, borderRadius: 14, backgroundColor: "#134234", borderWidth: 1, borderColor: "#fbbf24", gap: 8 }, rewardMessage: { padding: 12, borderRadius: 12, backgroundColor: "#fff3c4", borderWidth: 1, borderColor: "#d99a28", gap: 4 }, center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12, padding: 24 }, centerBlock: { alignItems: "center", gap: 8 }, muted: { color: "#b8d2df", fontSize: 13 }, saveError: { color: "#9f2424", backgroundColor: "#f6dede", padding: 10, borderRadius: 8 }, error: { color: "#fecaca", textAlign: "center", fontSize: 14 }, solved: { fontSize: 52 }, stars: { color: "#fbbf24", fontSize: 24, letterSpacing: 3 } });
const layoutStyles = StyleSheet.create({ conclusionPanel: { backgroundColor: "#160f0c", padding: 12, borderRadius: 18, borderWidth: 2, borderColor: "#785c37", gap: 10 }, conclusionPrompt: { color: "#f6d58b", fontSize: 11, fontWeight: "900", lineHeight: 15 }, conclusionBody: { color: "#d4c094", fontSize: 10, lineHeight: 14 }, conclusionRequirement: { color: "#f6d58b", backgroundColor: "#2b2019", borderColor: "#9e7742", borderWidth: 1, borderRadius: 9, padding: 8, fontSize: 10, fontWeight: "900" }, boardCardTitle: { color: "#2b1c10", fontSize: 11, lineHeight: 14, fontWeight: "900" }, boardCardSubtitle: { color: "#694926", fontSize: 10, lineHeight: 13 }, boardCardTop: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 5 }, cardBody: { flex: 1 }, excludedCard: { backgroundColor: "#5b2b2b", borderColor: "#b84a4a" }, cardControls: { flexDirection: "row", alignItems: "center", gap: 3 }, cardControl: { width: 18, height: 18, borderRadius: 5, alignItems: "center", justifyContent: "center", backgroundColor: "#d99a28", color: "#231509", fontSize: 10, fontWeight: "900" }, board: { position: "relative", backgroundColor: "#5a3b24", borderWidth: 2, borderColor: "#9e7742", borderRadius: 12, padding: 8, flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", gap: 6, paddingVertical: 6 }, boardHeader: { width: "100%", padding: 12, borderRadius: 12, backgroundColor: "#211813", borderWidth: 1, borderColor: "#9e7742", alignItems: "center", zIndex: 2 }, boardHeaderText: { color: "#f6d58b", fontWeight: "900", fontSize: 12 }, boardConnectors: { ...StyleSheet.absoluteFillObject, zIndex: 0 }, connectorLineA: { position: "absolute", left: "24%", right: "24%", top: "38%", height: 2, backgroundColor: "#d99a28", opacity: 0.75, transform: [{ rotate: "-8deg" }] }, connectorLineB: { position: "absolute", left: "24%", right: "24%", top: "62%", height: 2, backgroundColor: "#d99a28", opacity: 0.75, transform: [{ rotate: "8deg" }] }, boardLock: { position: "absolute", left: "42%", top: "43%", zIndex: 1, width: 50, height: 50, borderRadius: 25, alignItems: "center", justifyContent: "center", backgroundColor: "#d99a28", borderWidth: 2, borderColor: "#f7d78e" }, boardLockIcon: { fontSize: 18 }, boardLockText: { color: "#231509", fontSize: 8, fontWeight: "900" }, boardHypothesis: { width: "47%", minHeight: 88, padding: 9, zIndex: 2 }, panelSectionTitle: { color: "#8f4c14", fontWeight: "900", fontSize: 20, marginBottom: 4 }, profileHud: { flexDirection: "row", alignItems: "center", gap: 10, padding: 14, borderRadius: 18, backgroundColor: "#211813", borderWidth: 2, borderColor: "#9e7742" }, avatar: { width: 52, height: 52, borderRadius: 26, alignItems: "center", justifyContent: "center", backgroundColor: "#dbe7df", borderWidth: 2, borderColor: "#d99a28" }, avatarText: { fontSize: 28 }, profileCopy: { flex: 1, gap: 2 }, profileTitle: { color: "#fff8e7", fontSize: 12, fontWeight: "900" }, profileRank: { color: "#e5bd6b", fontSize: 11, fontWeight: "800" }, expTrack: { height: 7, marginTop: 4, borderRadius: 5, backgroundColor: "#563c26", overflow: "hidden" }, expFill: { height: "100%", borderRadius: 5, backgroundColor: "#d99a28" }, expText: { color: "#d4c094", fontSize: 10 }, profileLevel: { color: "#f6d58b", fontSize: 14, fontWeight: "900" }, chapterTabs: { flexDirection: "row", gap: 7, overflow: "hidden" }, chapterTab: { flex: 1, paddingVertical: 9, paddingHorizontal: 6, borderRadius: 10, backgroundColor: "#2b2019", borderWidth: 1, borderColor: "#785c37" }, chapterTabActive: { backgroundColor: "#d99a28", borderColor: "#f7d78e" }, chapterProgress: { color: "#d4c094", fontSize: 10 }, chapterTabText: { color: "#f6d58b", fontSize: 10, fontWeight: "900", textAlign: "center" }, headerCoins: { flexDirection: "row", alignItems: "center", gap: 4 }, coinText: { color: "#f6d58b", fontWeight: "900", fontSize: 11 }, casePreview: { width: 92, minHeight: 128, borderRadius: 10, backgroundColor: "#dbe7df" }, caseBadgeRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" }, caseTag: { color: "#16664a", fontSize: 9, fontWeight: "900" }, caseDifficulty: { color: "#8f4c14", fontSize: 9, fontWeight: "900" }, caseCta: { alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 4, marginTop: 9, paddingVertical: 8, paddingHorizontal: 10, borderRadius: 8, backgroundColor: "#d99a28" }, caseCtaText: { color: "#231509", fontSize: 9, fontWeight: "900" } });
