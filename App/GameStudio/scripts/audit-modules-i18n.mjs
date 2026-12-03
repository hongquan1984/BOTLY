import fs from 'node:fs';
import path from 'node:path';

const baseDir = 'D:/botly/App/healthclues-mobile';

const targetFiles = [
  // world25d
  'src/modules/world25d/worldMapConfig.ts',
  'src/modules/world25d/FantasyRPGMenu.tsx',
  'src/modules/world25d/World25DCanvas.tsx',
  'src/modules/world25d/GLBCharacter.web.tsx',
  'src/modules/world25d/GLBCharacter.native.tsx',
  'src/modules/world25d/audioEngine.ts',

  // Modals
  'src/modules/herbal/HerbalGardenModal.tsx',
  'src/modules/herbal/herbalData.ts',
  'src/modules/sound/SoundGardenModal.tsx',
  'src/modules/breath/ZenBreathModal.tsx',
  'src/modules/bodyscience/BodyScienceLibraryModal.tsx',
  'src/modules/bodyscience/bodyScienceData.ts',
  'src/modules/detective/DetectiveWebViewModal.tsx',
  'src/modules/detective/DetectiveMobileLauncher.tsx',
  'src/modules/home3d/HomeFurnitureShopModal.tsx',
  'src/modules/home3d/Home3DStage.tsx',
  'src/modules/tour/VillageCinematicTourModal.tsx',
  'src/modules/tour/InteractiveTourCard.tsx',
  'src/modules/tour/villageTourService.ts',
  'src/modules/mascot/VillageTutorialModal.tsx',
  'src/modules/mascot/HouseGiftCelebration.tsx',
  'src/modules/mascot/PermanentMascotHelper.tsx',
  'src/modules/mascot/MascotSprout.tsx',
  'src/modules/roadmap/PostTourRoadmapModal.tsx',
  'src/modules/island3d/MyIslandModal.tsx',
  'src/modules/island3d/components/Island3DCanvas.tsx',
  'src/modules/island3d/components/MyIslandScreen.tsx',

  // Gametrinhtham
  'Gametrinhtham/MobileDetectiveGame.tsx'
];

// Vietnamese characters regex
const vnRegex = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđĐ]/i;

const results = [];

for (const relPath of targetFiles) {
  const fullPath = path.join(baseDir, relPath);
  if (!fs.existsSync(fullPath)) {
    results.push({ relPath, status: 'NOT_FOUND' });
    continue;
  }

  const content = fs.readFileSync(fullPath, 'utf8');
  const lines = content.split('\n');

  // Check if file uses useLocale or t() or localization
  const hasLocaleImport = content.includes('localization') || content.includes('useLocale') || content.includes('t()');

  const hardcodedVnLines = [];

  lines.forEach((line, idx) => {
    const trimmed = line.trim();
    // Ignore pure comments
    if (trimmed.startsWith('//') || trimmed.startsWith('/*') || trimmed.startsWith('*')) return;
    
    // Check if line contains Vietnamese characters in JSX text or strings
    if (vnRegex.test(trimmed)) {
      // Check if it's inside a localization condition like `locale === 'vi' ? ... : ...`
      const isLocalizedTernary = (trimmed.includes('locale === "en"') || trimmed.includes("locale === 'en'") || trimmed.includes('isEn') || trimmed.includes('language === "en"') || trimmed.includes("language === 'en'"));
      
      hardcodedVnLines.push({
        lineNum: idx + 1,
        code: trimmed.slice(0, 120),
        isLocalizedTernary
      });
    }
  });

  results.push({
    relPath,
    status: hardcodedVnLines.length === 0 ? 'PASS' : (hasLocaleImport ? 'PARTIAL_OR_FAIL' : 'FAIL'),
    hasLocaleImport,
    hardcodedVnCount: hardcodedVnLines.length,
    hardcodedVnLines: hardcodedVnLines.slice(0, 15) // sample first 15
  });
}

console.log(JSON.stringify(results, null, 2));
