import fs from 'node:fs';

const content = fs.readFileSync('D:/botly/App/healthclues-mobile/app/(onboarding)/quiz.tsx', 'utf8');
const lines = content.split('\n');

const vnRegex = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;

lines.forEach((line, i) => {
  const l = line.trim();
  if (l.startsWith('//') || l.startsWith('/*') || l.startsWith('*')) return;
  if (vnRegex.test(l)) {
    // Check if it's conditioned on locale
    const hasCondition = l.includes('locale ===') || l.includes('locale !==') || l.includes('strings.') || l.includes('labelEn') || l.includes('labelVi') || l.includes('descEn') || l.includes('descVi');
    if (!hasCondition) {
      console.log(`L${i+1}: ${l}`);
    }
  }
});
