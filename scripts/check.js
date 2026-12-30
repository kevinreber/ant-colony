// Runs the tests in four processes at once and adds up the results.
import { spawn } from 'node:child_process';
const N = 4, sum = { pass: 0, fail: 0 };
const one = i => new Promise(done => {
  const p = spawn(process.execPath, ['--test', '--test-reporter=tap', 'tests/sim.test.js'], { env: { ...process.env, PART: `${i}/${N}` } }); let out = '';
  p.stdout.on('data', d => out += d); p.stderr.on('data', d => out += d);
  p.on('close', code => { for (const k in sum) sum[k] += +(out.match(new RegExp(`^# ${k} (\\d+)`, 'm'))?.[1] || 0); if (code) console.log(out.split('\n').filter(l => !/^\s*(ok|#|duration_ms|---|\.\.\.|type:)/.test(l)).join('\n')); done(code); });
});
const codes = await Promise.all(Array.from({ length: N }, (_, i) => one(i)));
console.log(`# pass ${sum.pass}\n# fail ${sum.fail}`); process.exit(codes.some(Boolean) ? 1 : 0);
