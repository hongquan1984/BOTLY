import fs from 'node:fs';

const content = fs.readFileSync('D:/botly/App/healthclues-mobile/app/(game)/world.tsx', 'utf8');
const lines = content.split('\n');

const vnRegex = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;

lines.forEach((line, i) => {
  const l = line.trim();
  if (l.startsWith('//') || l.startsWith('/*') || l.startsWith('*')) return;
  if (vnRegex.test(l)) {
    const hasCondition = l.includes('locale ===') || l.includes('locale !==') || l.includes('strings.') || l.includes('titleEn') || l.includes('roleEn') || l.includes('greetingEn') || l.includes('detailsEn') || l.includes('actionTextEn');
    if (!hasCondition) {
      console.log(`L${i+1}: ${l}`);
    }
  }
});
