import {createInterface} from 'node:readline/promises';
import {parseArgs} from 'node:util';
import {selected, displayName} from '../scripts/core.mjs';
import {diagnose, manage} from '../scripts/install-skills.mjs';

const {modules} = selected('all');
const labels = {
  'spec-flow': 'Task evidence · 任务证据',
  history: 'Decision history · 决策记录',
  architecture: 'Architecture review · 架构评审',
  grilling: 'Clarify requirements · 需求追问',
  'code-review': 'Code review · 代码审查',
  'docs-maintenance': 'Documentation · 文档维护',
  maturity: 'Maturity assessment · 成熟度评估',
  roadmap: 'Roadmap · 研发路线图',
  workflow: 'Workflow and handoff · 流程与交接',
  ops: 'Operations receipts · 运维回执',
};
const choices = modules.map(({id}, i) =>
  '  ' + (i + 1) + '  ' + id.padEnd(18) + (labels[id] ?? '')).join('\n');
const modes = [
  '  1  starter   入门   Task evidence · 只装 spec-flow 检查任务证据',
  '  2  custom    自选   Pick Skills · 按需选一个或多个模块',
  '  3  full      完整   All ' + modules.length + ' Skills · 安装全部模块',
].join('\n');
const help = `agent-engineering-suite init [starter | custom <id>... | full] [--apply]
agent-engineering-suite update <id>... [--apply]
agent-engineering-suite remove <id>... [--apply]

${modes}

${choices}

Run init in a terminal to choose interactively. Otherwise preview by default.
Use spaces or commas, e.g. init custom history,code-review --apply.
Existing managed Skills are kept. No plugins are installed.
  --target <dir>             Skill directory (default: .agents/skills in this project)
  --dry-run                  Show a plan without prompting or writing
  --apply                    Apply this selection without prompting
  --plugin-cache <dir>       Check this plugin cache instead of the default
  --other-skill-root <dir>   Check an extra discovery directory (repeatable)`;

function plan(command, args, options) {
  const installing = command === 'init';
  const mode = installing ? args.shift() ?? 'starter' : undefined;
  const ids = args.flatMap(arg => arg.split(',')).map(id => id.trim());
  let selection;
  if (!installing || mode === 'custom') {
    if (!ids.length || ids.includes('')) throw Error('Select at least one module. See init --help.');
    selection = ids;
  } else {
    if (!['starter', 'full'].includes(mode)) throw Error('Unknown mode. Choose starter, custom or full.');
    if (ids.length) throw Error('Only custom accepts module names.');
    selection = mode === 'starter' ? 'spec-flow' : 'all';
  }
  return {
    action: installing ? 'install' : command, selection, keepExisting: installing,
    ...locations(options),
  };
}

async function choose(args, options) {
  const output = process.stderr;
  const rl = createInterface({input: process.stdin, output});
  try {
    if (!args.length) {
      const answer = (await rl.question(displayName + '\n' + modes + '\nChoose / 选择 [1] ')).trim();
      args.push(['starter', 'custom', 'full'][Number(answer || '1') - 1] ?? answer);
    }
    if (args[0] === 'custom') {
      const answer = await rl.question(choices + '\nNumbers or names / 编号或名称 (2,5) ');
      const ids = answer.trim().split(/[,，\s]+/);
      args.push(...ids.map(id => modules[Number(id) - 1]?.id ?? id));
    }
    const request = plan('init', args, options);
    const preview = manage(request);
    output.write('\nTarget / 安装目录  ' + preview.target + '\n');
    if (preview.unchanged.length) output.write('Keep / 保留  ' + preview.unchanged.join(', ') + '\n');
    if (!preview.modules.length) {
      output.write('Already installed / 已安装\n');
      return;
    }
    output.write('Add / 新增  ' + preview.modules.join(', ') + '\n');
    const confirm = await rl.question('Install / 确认安装? [y/N] ');
    if (!/^(y|yes|是)$/i.test(confirm.trim())) {
      output.write('Cancelled / 未写入文件\n');
      return;
    }
    const result = manage({...request, apply: true});
    output.write('Installed / 已安装  ' + result.modules.join(', ') + '\n');
  } finally {
    rl.close();
  }
}

const locationOptions = {
  help: {type: 'boolean', short: 'h'}, target: {type: 'string'},
  'plugin-cache': {type: 'string'}, 'other-skill-root': {type: 'string', multiple: true},
};

function locations(values) {
  return {
    target: values.target ?? '.agents/skills', pluginCache: values['plugin-cache'],
    otherSkillRoots: values['other-skill-root'],
  };
}

function doctor(args) {
  const {values} = parseArgs({args, options: {
    ...locationOptions, json: {type: 'boolean'}, require: {type: 'string', multiple: true},
  }});
  if (values.help) {
    console.log(`agent-engineering-suite doctor [--require spec-flow,history] [--json]
  Inspect project Skills without writing. Unselected Skills can be absent.
  --require <ids>            Comma-separated IDs (repeatable). Exit 1 on missing/unsafe Skills or unresolved recovery directories.
  --json                     Machine-readable report for CI
  --target <dir>             Project Skill directory (default: .agents/skills)
  --plugin-cache <dir>       Use a custom plugin cache
  --other-skill-root <dir>   Include another discovery directory (repeatable)`);
    return;
  }
  const required = (values.require ?? []).flatMap(v => v.split(',')).map(id => id.trim());
  const report = diagnose(locations(values), required);
  if (!report.ok) process.exitCode = 1;
  if (values.json) return console.log(JSON.stringify(report, null, 2));
  console.log('@fundlix/suite ' + report.version + '  ·  Node ' + report.node + '\n' + report.target);
  for (const recovery of report.recovery) {
    console.log('  recovery: ' + recovery.directory + '    ' + recovery.state);
  }
  if (report.recovery.length)
    console.log('Keep recovery directories; inspect receipts and backups before changing Skills.');
  if (report.error) return console.log(report.error);
  const visible = report.modules.filter(m => m.status !== 'not-installed');
  const customPaths = values.target || values['plugin-cache'] || values['other-skill-root'];
  if (!visible.length) console.log('No project Skills / 尚未安装项目模块');
  for (const m of visible) {
    console.log('  ' + m.id.padEnd(18) + m.status + (m.reason ? '    ' + m.reason : ''));
  }
  if (report.recovery.length) return;
  if (customPaths) {
    console.log('Keep the same directory options for init or update / 安装或更新时请沿用本次目录参数');
    return;
  }
  if (!visible.length) console.log('Preview / 预览入门安装    npx @fundlix/suite init starter');
  const ids = status => visible.filter(m => m.status === status).map(m => m.id).join(',');
  if (ids('missing')) console.log('Preview / 预览补装    npx @fundlix/suite init custom ' + ids('missing'));
  if (ids('outdated')) console.log('Preview / 预览更新    npx @fundlix/suite update ' + ids('outdated'));
  if (!report.ok) console.log('Review before changing files / 请先核对异常项，未修改文件');
}

export async function runSkills(command, args) {
  if (command === 'doctor') return doctor(args);
  const {values, positionals} = parseArgs({args, allowPositionals: true, options: {
    ...locationOptions, apply: {type: 'boolean'}, 'dry-run': {type: 'boolean'},
  }});
  if (values.help) return console.log(help);
  if (values.apply && values['dry-run']) throw Error('Choose --apply or --dry-run, not both.');
  if (command === 'init' && process.stdin.isTTY && process.stderr.isTTY && !values.apply &&
      !values['dry-run'] && (!positionals.length || (positionals.length === 1 && positionals[0] === 'custom'))) {
    return choose(positionals, values);
  }
  const request = plan(command, positionals, values);
  const result = manage({...request, apply: values.apply});
  console.log(JSON.stringify(result, null, 2));
}
