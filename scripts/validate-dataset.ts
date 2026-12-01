import { BARRONS_333_WORDS, validateVocabularyDataset } from '../src/data';

const report = validateVocabularyDataset(BARRONS_333_WORDS);

console.log('=== WordForge Barron\'s 333 Dataset Validation ===');
console.log(`Total entries:     ${report.totalEntries}`);
console.log(`Unique headwords:  ${report.uniqueWords}`);
console.log(`Duplicates:        ${report.duplicates.length}`);
console.log(`Malformed entries: ${report.malformedEntries.length}`);
console.log(`Missing Bengali:   ${report.missingBengali.length}`);
console.log(`Missing examples:  ${report.missingExamples.length}`);
console.log(`Status:            ${report.valid ? 'VALID (333/333)' : 'INVALID'}`);

if (!report.valid) {
  if (report.duplicates.length) console.error('Duplicates:', report.duplicates);
  if (report.malformedEntries.length) console.error('Malformed:', report.malformedEntries.slice(0, 10));
  process.exit(1);
}
