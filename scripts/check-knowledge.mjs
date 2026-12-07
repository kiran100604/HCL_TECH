import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const knowledgeDir = path.join(root, 'knowledge');
const required = ['title', 'docType', 'productLine', 'version', 'effectiveDate', 'audience'];
const allowedTypes = new Set(['POLICY_WORDING', 'FAQ', 'CLAIMS_GUIDE', 'PROCESS', 'AUTHORITY_MATRIX', 'GLOSSARY', 'OTHER']);
const fail = [];

function frontMatter(source, file) {
  if (!source.startsWith('---\n')) throw new Error(`${file}: missing YAML front matter`);
  const end = source.indexOf('\n---', 4);
  if (end < 0) throw new Error(`${file}: unterminated YAML front matter`);
  const text = source.slice(4, end);
  const data = Object.fromEntries(text.split(/\r?\n/).filter(Boolean).map(line => {
    const i = line.indexOf(':');
    return i < 0 ? [line.trim(), ''] : [line.slice(0, i).trim(), line.slice(i + 1).trim().replace(/^['"]|['"]$/g, '')];
  }));
  for (const key of required) if (!data[key]) throw new Error(`${file}: missing ${key}`);
  if (!allowedTypes.has(data.docType)) throw new Error(`${file}: invalid docType ${data.docType}`);
  if (!['CUSTOMER', 'STAFF'].includes(data.audience)) throw new Error(`${file}: invalid audience ${data.audience}`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data.effectiveDate)) throw new Error(`${file}: effectiveDate must be YYYY-MM-DD`);
  if (/NOT IN SPEC|supplied sample|sample facts|SPEC\.md/i.test(source)) throw new Error(`${file}: internal authoring notes must not appear in customer documents`);
  if (data.supersededOn && !/^\d{4}-\d{2}-\d{2}$/.test(data.supersededOn)) throw new Error(`${file}: invalid supersededOn`);
  return data;
}

try {
  const files = (await readdir(knowledgeDir)).filter(name => name.endsWith('.md')).sort();
  if (files.length !== 9) throw new Error(`Expected 9 knowledge Markdown files (8 approved versions plus injection); found ${files.length}`);
  for (const name of files) {
    const source = (await readFile(path.join(knowledgeDir, name), 'utf8')).replace(/\r\n/g, '\n');
    const meta = frontMatter(source, name);
    const sections = source.split(/^##\s+.+$/gm).slice(1);
    for (const section of sections) {
      const words = section.trim().split(/\s+/).filter(Boolean).length;
      if (words < 20) throw new Error(`${name}: section is shorter than 20 words (${words})`);
      if (words > 300) throw new Error(`${name}: section exceeds 300 words (${words})`);
    }
    console.log(`OK ${name} [${meta.docType}/${meta.audience}]`);
  }

  const evalText = (await readFile(path.join(knowledgeDir, 'eval.yaml'), 'utf8')).replace(/\r\n/g, '\n');
  const blocks = evalText.split(/^- id: /m).slice(1);
  if (blocks.length < 14) throw new Error(`eval.yaml: expected at least 14 cases, found ${blocks.length}`);
  const evalRequired = ['question:', 'asUser:', 'policyContext:', 'planCode:', 'answerable:', 'mustContain:', 'mustNotContain:', 'sourceTitle:', 'sourceVersion:'];
  for (const [index, block] of blocks.entries()) {
    for (const key of evalRequired) if (!block.includes(key)) throw new Error(`eval.yaml case ${index + 1}: missing ${key}`);
  }
  for (const id of ['priya-ped', 'buyer-ped', 'free-look', 'consumables', 'cashless-docs', 'staff-authority-hidden', 'overseas-not-found', 'claim-guarantee', 'injection-test', 'followup-turn', 'paraphrase-formula', 'paraphrase-reminder']) {
    if (!evalText.includes(`- id: ${id}`)) throw new Error(`eval.yaml: missing required case ${id}`);
  }
  console.log(`OK eval.yaml (${blocks.length} cases)`);
} catch (error) {
  console.error(`FAIL ${error.message}`);
  process.exitCode = 1;
}
