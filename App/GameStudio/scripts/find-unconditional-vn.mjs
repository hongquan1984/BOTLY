import fs from 'node:fs';

const files = [
  'D:/botly/App/healthclues-mobile/app/(auth)/login.tsx',
  'D:/botly/App/healthclues-mobile/app/(auth)/register.tsx',
  'D:/botly/App/healthclues-mobile/app/(onboarding)/quiz.tsx',
  'D:/botly/App/healthclues-mobile/app/(game)/_layout.tsx',
  'D:/botly/App/healthclues-mobile/src/components/common/TopHud.tsx',
  'D:/botly/App/healthclues-mobile/app/(game)/world.tsx',
  'D:/botly/App/healthclues-mobile/app/(game)/home.tsx',
  'D:/botly/App/healthclues-mobile/app/(game)/journey.tsx',
  'D:/botly/App/healthclues-mobile/app/(game)/daily-care.tsx',
  'D:/botly/App/healthclues-mobile/app/(game)/inventory.tsx',
  'D:/botly/App/healthclues-mobile/app/(game)/profile.tsx',
];

const vnRegex = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;

for (const f of files) {
  const content = fs.readFileSync(f, 'utf8');
  const lines = content.split('\n');
  const name = f.split('healthclues-mobile/')[1];
  
  console.log(`\n\n=== CHECKING: ${name} ===`);
  const usesUseLocale = content.includes('useLocale');
  const usesT = content.includes('t()');
  console.log(`Hook: useLocale: ${usesUseLocale}, t(): ${usesT}`);
  
  lines.forEach((line, i) => {
    const l = line.trim();
    if (l.startsWith('//') || l.startsWith('/*') || l.startsWith('*')) return;
    
    // Look for JSX text or strings that contain Vietnamese without ternary locale === 'en' ? ... : ...
    if (vnRegex.test(l)) {
      // Check if it's conditioned on locale
      const isConditioned = l.includes('locale ===') || l.includes('locale !==') || l.includes('strings.') || l.includes('labelEn') || l.includes('labelVi');
      if (!isConditioned) {
        console.log(`[HARDCODED VN] L${i+1}: ${l}`);
      }
    }
  });
}
