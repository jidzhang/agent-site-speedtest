// One-off: remove the "good for" column everywhere — it read as purchase advice.
// Run AFTER patch-api-column.mjs (which anchored on these strings).
import { readFileSync, writeFileSync } from 'node:fs';

for (const file of ['assets/plans.js', 'assets/i18n.js']) {
  let t = readFileSync(file, 'utf8');
  const count = (t.match(/, fit: '[^']*'/g) || []).length;
  t = t.replace(/, fit: '[^']*'/g, '');
  writeFileSync(file, t);
  console.log(file, 'fit fields removed:', count);
}
