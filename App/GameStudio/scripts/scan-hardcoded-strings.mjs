import fs from 'node:fs';
import path from 'node:path';

const filesToScan = [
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

for (const filePath of filesToScan) {
  const content = fs.readFileSync(filePath, 'utf8');
  const lines = content.split('\n');
  const relPath = path.relative('D:/botly/App/healthclues-mobile', filePath);
  
  const usesUseLocale = content.includes('useLocale');
  const usesT = content.includes('t()');
  
  console.log(`\n======================================================`);
  console.log(`FILE: ${relPath}`);
  console.log(`Locale hook usage: useLocale: ${usesUseLocale}, t(): ${usesT}`);
  
  const hardcodedVnLines = [];
  lines.forEach((line, idx) => {
    // Exclude comments
    const trimmed = line.trim();
    if (trimmed.startsWith('//') || trimmed.startsWith('/*') || trimmed.startsWith('*')) return;
    
    // Check if line has Vietnamese characters
    if (vnRegex.test(line)) {
      hardcodedVnLines.push({ lineNum: idx + 1, text: trimmed });
    }
  });
  
  console.log(`Hardcoded Vietnamese lines count: ${hardcodedVnLines.length}`);
  if (hardcodedVnLines.length > 0) {
    hardcodedVnLines.slice(0, 15).forEach(item => {
      console.log(`  L${item.lineNum}: ${item.text}`);
    });
    if (hardcodedVnLines.length > 15) {
      console.log(`  ... and ${hardcodedVnLines.length - 15} more lines`);
    }
  }
}
