// 信号模型：分类、热度评分、中文编辑加工/自动摘要、今日精华与观察。
// 逻辑与 v1 单文件版保持一致，见 README「评分与选题」。
import { fmt, fmtFull, daysAgo, ago, dateStr } from './format.js';
import EDITORIAL_ZH from '../data/editorial-zh.json';
import topics from '../data/topics.json';

export const TOPIC_ZH = topics.topicZh;
export const PIPE_ZH = topics.pipeZh;

export const CATS = {
  all: { label: '全部信号' },
  gh: { label: 'GitHub 项目' },
  skill: { label: 'SKILL' },
  model: { label: '开源模型' },
  space: { label: 'Spaces 与论文' },
  news: { label: 'AI 资讯' },
};
export const SOURCE_DEFS = [
  { id: 'gh', label: 'GitHub 项目' },
  { id: 'skill', label: 'GitHub SKILL' },
  { id: 'model', label: 'HF 模型' },
  { id: 'space', label: 'HF Spaces' },
  { id: 'paper', label: 'HF 每日论文' },
  { id: 'news', label: 'Hacker News' },
];
export function catLabel(it) {
  return it.sub === 'paper' ? '每日论文' : it.sub === 'space' ? 'HF 在线演示' : CATS[it.cat].label;
}
export function isNew(it) { return daysAgo(it.createdAt) <= 7; }

function logScore(v, max) {
  if (!v || v <= 0) return 0;
  return Math.min(max, (Math.log10(v + 1) / Math.log10(1e6)) * max);
}
function recencyScore(d, max, halfLifeDays) {
  return max * Math.pow(0.5, daysAgo(d) / halfLifeDays);
}

export function scoreItem(it) {
  const parts = [];
  const add = (label, raw, pts, max) => parts.push({ label, raw, pts: Math.round(pts * 10) / 10, max });
  if (it.cat === 'gh' || it.cat === 'skill') {
    const ageD = Math.max(1, daysAgo(it.createdAt));
    const vel = it.stars / ageD;
    add('星标规模', fmtFull(it.stars) + ' ★', logScore(it.stars, 34), 34);
    add('星标增速代理（星标÷年龄）', fmt(Math.round(vel)) + ' ★/天', Math.min(30, (Math.log10(vel + 1) / Math.log10(3000)) * 30), 30);
    add('复刻（Fork）参与度', fmtFull(it.forks) + ' forks', logScore(it.forks, 12), 12);
    add('近期活跃（最近推送）', ago(it.activityAt), recencyScore(it.activityAt, 14, 5), 14);
    add('新生加成（创建 ≤30 天）', Math.round(ageD) + ' 天前创建', ageD <= 30 ? 10 * (1 - ageD / 30) : 0, 10);
  } else if (it.cat === 'model') {
    add('下载量（近 30 天）', fmtFull(it.downloads), logScore(it.downloads, 34), 34);
    add('社区点赞', fmtFull(it.likes) + ' ♥', logScore(it.likes, 22), 22);
    add('HF 趋势分', fmt(Math.round(it.trending || 0)), Math.min(30, (Math.log10((it.trending || 0) + 1) / Math.log10(5000)) * 30), 30);
    add('近期更新', ago(it.activityAt), recencyScore(it.activityAt, 14, 10), 14);
  } else if (it.sub === 'space') {
    add('社区点赞', fmtFull(it.likes) + ' ♥', logScore(it.likes, 36), 36);
    add('HF 趋势分', fmt(Math.round(it.trending || 0)), Math.min(40, (Math.log10((it.trending || 0) + 1) / Math.log10(600)) * 40), 40);
    add('近期更新', ago(it.activityAt), recencyScore(it.activityAt, 24, 10), 24);
  } else if (it.sub === 'paper') {
    add('社区点赞', fmtFull(it.likes) + ' ♥', logScore(it.likes, 44), 44);
    add('发表新鲜度', ago(it.activityAt), recencyScore(it.activityAt, 36, 3), 36);
    add('作者规模', fmtFull(it.authors) + ' 位作者', Math.min(20, (it.authors || 0) * 2), 20);
  } else if (it.cat === 'news') {
    add('HN 热度分', fmtFull(it.points) + ' 分', Math.min(44, (Math.log10((it.points || 0) + 1) / Math.log10(1500)) * 44), 44);
    add('讨论量（评论）', fmtFull(it.comments) + ' 条评论', Math.min(30, (Math.log10((it.comments || 0) + 1) / Math.log10(1200)) * 30), 30);
    add('发布新鲜度', ago(it.activityAt), recencyScore(it.activityAt, 26, 2.5), 26);
  }
  it.scoreParts = parts;
  it.heat = Math.round(parts.reduce((a, p) => a + p.pts, 0));
  it.scale = it.stars || it.downloads || it.likes || it.points || 0;
  return enrich(it);
}

export function whyText(it) {
  const bits = [];
  if (it.cat === 'gh' || it.cat === 'skill') {
    const ageD = Math.max(1, Math.round(daysAgo(it.createdAt)));
    if (ageD <= 30) bits.push(`创建仅 ${ageD} 天，已积累 ${fmtFull(it.stars)} ★（约 ${fmt(Math.round(it.stars / ageD))} ★/天）`);
    else bits.push(`老牌项目仍在活跃：${fmtFull(it.stars)} ★，最近推送于 ${ago(it.activityAt)}`);
    if (it.forks > 100) bits.push(`${fmtFull(it.forks)} 次复刻（Fork）说明有人在真正拿它改东西`);
    if (it.language) bits.push(`主要语言 ${it.language}`);
  } else if (it.cat === 'model') {
    bits.push(`近 30 天下载 ${fmtFull(it.downloads)} 次，社区点赞 ${fmtFull(it.likes)}`);
    if (it.trending > 100) bits.push(`HF 趋势分 ${fmt(Math.round(it.trending))}，正处在上升通道`);
    if (it.pipeline) bits.push(`任务类型 ${it.pipeline}`);
  } else if (it.sub === 'space') {
    bits.push(`可直接在浏览器里试玩的在线 Demo，点赞 ${fmtFull(it.likes)}，趋势分 ${fmt(Math.round(it.trending || 0))}`);
  } else if (it.sub === 'paper') {
    bits.push(`入选 Hugging Face 每日论文，${fmtFull(it.authors)} 位作者，发表于 ${ago(it.activityAt)}`);
  } else if (it.cat === 'news') {
    bits.push(`在 Hacker News 拿到 ${fmtFull(it.points)} 分与 ${fmtFull(it.comments)} 条评论，讨论热度本身就是信号`);
    if (it.domain) bits.push(`来源 ${it.domain}`);
  }
  return bits.join('；') + '。';
}

/* ---------- 中文编辑加工 / 自动摘要 ---------- */
const ESSENCE_BOOST = {
  'gh:alesha-pro/llm.asm': 18, 'gh:pierridotite/mobile-agent-testers': 8,
  'model:Qwen/Qwen4-35B-A3B': 6, 'skill:anthropics/skills': 12, 'skill:mattpocock/skills': 10,
  'paper:2612.17246': 6, 'gh:opensetlabs/openset-llm': 5, 'model:Lightricks/LTX-2.5': 4,
  'gh:HKUDS/Game-Anything': 6, 'gh:51bodila/all-uncensored-ai': -10,
};
const ESSENCE_CATW = { gh: 6, skill: 6, model: 6, space: 2, news: -10 };

export function topicZh(tags) {
  const out = [];
  (tags || []).forEach((t) => {
    const z = TOPIC_ZH[String(t).toLowerCase()];
    if (z && !out.includes(z)) out.push(z);
  });
  return out.slice(0, 3);
}
export function maturityNotes(it) {
  const notes = [], age = Math.round(daysAgo(it.createdAt)), idle = Math.round(daysAgo(it.activityAt));
  if (age <= 3) notes.push(`创建仅 ${age} 天，成熟度未经时间验证`);
  if ((it.cat === 'gh' || it.cat === 'skill') && it.stars && age >= 1 && it.stars / Math.max(1, age) > 900)
    notes.push(`星标增速异常高（约 ${fmt(Math.round(it.stars / Math.max(1, age)))} ★/天），建议核实来源与真实采用情况`);
  if (idle > 90) notes.push(`已 ${idle} 天没有更新，可能停滞或已被新版本替代`);
  else if (idle > 45 && it.sub !== 'paper' && it.cat !== 'news') notes.push(`最近活动在 ${idle} 天前，活跃度需观察`);
  if (it.cat === 'model' && !it.downloads) notes.push('下载量为 0，可用性与生态未经验证');
  if (it.sub === 'paper' && (it.likes || 0) <= 2) notes.push('社区关注度尚低，结论待同行复现');
  if (it.cat === 'news') notes.push('仅依据标题与讨论数据加工，事实细节以原文为准');
  if (!it.desc || it.desc.length < 24) notes.push('原始简介信息很少，细节需看原站说明');
  return notes.slice(0, 3);
}
/* 自动摘要：以原始简介 desc 为第一信息源。
   中文简介直接用作定位；英文简介保留原文首句并加中文类型定性，不假装翻译；
   简介缺失时回退标签/管线/标题拼装并标注信息不足。 */
function cleanDesc(s) {
  return String(s || '')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/[*_`#>~|]/g, ' ')
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
function descText(it) {
  const d = cleanDesc(it.desc);
  return (!d || d === '（未填写简介）' || /^no description/i.test(d)) ? '' : d;
}
function isZh(s) {
  const zh = (s.match(/[\u4e00-\u9fff]/g) || []).length;
  return zh >= 4 && zh / Math.max(1, s.length) > 0.12;
}
function truncate(s, max) {
  if (s.length <= max) return s;
  const cut = s.slice(0, max);
  const at = Math.max(cut.lastIndexOf('，'), cut.lastIndexOf('、'), cut.lastIndexOf(', '),
    cut.lastIndexOf('；'), cut.lastIndexOf('; '), cut.lastIndexOf(' '));
  return (at > max * 0.55 ? cut.slice(0, at) : cut).replace(/[，、,；;：:\s]+$/, '') + '…';
}
function sentences(s) {
  const guarded = s.replace(/(\d)\.(\d)/g, '$1\u0001$2'); // 版本号/小数不切句
  return (guarded.match(/[^。！？.!?；;]+[。！？.!?；;]?/g) || [])
    .map((x) => x.replace(/\u0001/g, '.').trim().replace(/[。；;]+$/, '')).filter((x) => x.length >= 8);
}
function descCore(it, max = 90) {
  const d = descText(it);
  if (!d) return '';
  const first = sentences(d)[0] || d;
  return truncate(first, max);
}
/* 从简介里提取覆盖范围/能力列举，作为第一条优势（而非只报指标） */
function coverageAdv(it) {
  const d = descText(it);
  if (!d) return '';
  const m = d.match(/(?:覆盖|涵盖|包含|包括|支持|提供|集成|内置|\bcovering\b|\bcovers?\b|\bincludes?\b|\bincluding\b|\bsupports?\b|\bprovides?\b|\bfeatures?\b|with support for)[:：]?\s*([^。！？.!?；;]{6,90})/i);
  if (m) {
    const body = truncate(m[1].trim(), 76);
    return isZh(d) ? `内容/能力覆盖：${body}` : `简介列出的覆盖/能力：${body}`;
  }
  const second = sentences(d)[1];
  if (second && second.length >= 16) return truncate(second, 90);
  return '';
}
function classifyRepo(it) {
  const hay = `${it.title} ${descText(it)} ${(it.tags || []).join(' ')}`.toLowerCase();
  if (/面试|指南|教程|文档|清单|手册|入门|学习路线|interview|guide|tutorial|handbook|roadmap|cheatsheet|awesome|cookbook|course|textbook|documentation|\bdocs?\b/.test(hay)) return 'guide';
  if (/游戏|game|playable/.test(hay)) return 'game';
  if (/数据集|dataset|benchmark|评测|leaderboard|排行榜/.test(hay)) return 'data';
  if (/框架|framework|library|\bsdk\b|runtime|engine|plugin|extension|cli\b|工具包|toolkit/.test(hay)) return 'tool';
  if (/应用|平台|platform|\bapp\b|editor|chatbot|assistant|website|dashboard|工具|tool/.test(hay)) return 'app';
  return 'project';
}
const REPO_WHO_START = {
  guide: ['准备面试、系统补基础或查漏补缺的人', '不用装环境：直接按目录章节读（在线文档或仓库 README），先挑与你当前阶段最相关的一章'],
  game: ['想直接上手玩、或借它学相关知识的人', '先打开在线演示/仓库说明直接玩，喜欢再看源码怎么做的'],
  data: ['做评测、选型或研究对照的人', '先看数据/榜单的口径与更新时间，再决定是否下载使用'],
  tool: ['要在自己项目里引入这类能力的开发者', '按 README 的安装方式装进项目，先跑通官方最小示例再替换成你的场景'],
  app: ['想直接拿来解决具体问题的人', '先看 README 的在线演示/部署说明，能在线试就先试，再决定是否本地部署'],
  project: ['关注该方向、想评估是否值得引入的开发者', '先读 README 的功能与示例，确认与你的场景匹配后再 clone 试跑'],
};
function autoEd(it) {
  const tz = topicZh(it.tags);
  const core = descCore(it, (it.cat === 'news' || it.cat === 'model') ? 140 : 90);
  const cover = coverageAdv(it);
  let pos, who, start;
  const adv = [];
  if (it.cat === 'gh' || it.cat === 'skill') {
    const cls = classifyRepo(it);
    const kindZh = it.cat === 'skill' ? 'AI 编程助手技能包'
      : cls === 'guide' ? '指南/教程类仓库' : cls === 'game' ? '开源游戏项目'
      : cls === 'tool' ? '开源工具/框架' : cls === 'app' ? '开源应用' : '开源项目';
    if (core) pos = isZh(core) ? core : `${kindZh}：${core}`;
    else pos = (tz.length ? `围绕${tz.join('、')}的` : '新出现的') + kindZh
      + (it.language ? `（${it.language}）` : '') + '（原始简介缺失，信息不足，细节看原站）';
    if (cover) adv.push(cover);
    if (tz.length) adv.push(`方向标签：${tz.join('、')}`);
    adv.push(`社区数据：${fmtFull(it.stars)} 星标、${fmtFull(it.forks)} 次复刻；最近推送于${ago(it.activityAt)}`
      + (daysAgo(it.createdAt) <= 30 ? `，创建仅 ${Math.max(1, Math.round(daysAgo(it.createdAt)))} 天属新生信号` : '，仍在维护'));
    [who, start] = REPO_WHO_START[cls];
    if (it.cat === 'skill') {
      who = '使用 AI 编程助手、想给它扩展这类能力的人';
      start = cls === 'guide'
        ? '先浏览目录挑一个技能，按 README 装进你的编程助手，在小任务上试'
        : '按 README 装进你的编程助手，先在一个小任务上试效果再决定是否常驻';
    }
  } else if (it.cat === 'model') {
    const pipe = PIPE_ZH[it.pipeline] || '开源模型';
    const tags = it.tags || [];
    const mods = [];
    const size = (it.title.match(/(\d+(?:\.\d+)?)\s*B\b/i) || [])[0];
    if (size) mods.push(`${size.toUpperCase()} 参数量级`);
    if (tags.includes('gguf')) mods.push('GGUF 量化、本地可跑');
    if (tags.some((t) => /uncensored|abliterat/i.test(t))) mods.push('去审查版本');
    if (tags.includes('fp8')) mods.push('FP8 精度、服务端向');
    if (tags.some((t) => /awq|gptq/i.test(t))) mods.push('量化版、显存占用更低');
    const lic = (tags.find((t) => /^license:/.test(t)) || '').replace('license:', '');
    if (core) pos = isZh(core) ? `${pipe}：${core}` : `${pipe}：${core}`;
    else pos = pipe + (mods.length ? `（${mods.join('，')}）` : '') + '（模型卡简介未抓取，能力细节看模型卡）';
    const caps = [];
    if (tags.includes('conversational')) caps.push('支持对话');
    if (tags.includes('eval-results')) caps.push('模型卡含评测结果可对照');
    if (tags.includes('endpoints_compatible')) caps.push('可走推理接口部署');
    if (lic) caps.push(`许可证 ${lic}`);
    if (cover) adv.push(cover);
    else if (caps.length) adv.push(caps.join('；'));
    if (tz.length) adv.push(`标签方向：${tz.join('、')}`);
    adv.push(`社区数据：近 30 天下载 ${fmtFull(it.downloads)} 次、点赞 ${fmtFull(it.likes)}`
      + (it.trending > 50 ? `，HF 趋势分 ${fmt(Math.round(it.trending))} 处在上升通道` : ''));
    who = mods.some((m) => /本地|量化/.test(m)) ? '想在本地/私有环境跑模型的人' : '做模型选型与部署评估的人';
    start = '先看模型卡的许可证、上下文长度与硬件要求，确认跑得动再下载';
  } else if (it.sub === 'space') {
    if (core) pos = isZh(core) ? `在线演示：${core}` : `可在线试玩的演示：${core}`;
    else pos = '可在线试玩的 AI 应用演示' + (tz.length ? `（${tz.join('、')}）` : '') + '（原始简介缺失，信息不足）';
    if (cover) adv.push(cover);
    adv.push('浏览器打开即用，无需本地部署，先验证效果再决定是否深入');
    adv.push(`社区数据：点赞 ${fmtFull(it.likes)}，最近更新于${ago(it.activityAt)}`);
    const hay = `${it.title} ${descText(it)}`.toLowerCase();
    who = /leaderboard|benchmark|rank/.test(hay) ? '做选型对比、想看榜单口径的人'
      : /swap|face|image|photo|video|music|audio|voice|speech/.test(hay) ? '想拿自己的素材直接试效果的人'
      : '想快速体验该能力、评估是否值得引入的人';
    start = /leaderboard|benchmark|rank/.test(hay)
      ? '打开原站先看榜单口径与更新时间，再横向对比'
      : '打开原站直接试；上传自己的素材前留意隐私，免费额度通常有限';
  } else if (it.sub === 'paper') {
    if (core) pos = isZh(core) ? `研究论文：${truncate(core, 110)}` : `研究论文（摘要首句原文）：${truncate(core, 130)}`;
    else pos = '入选 HF 每日论文的研究工作（摘要未抓取，信息不足）';
    if (cover) adv.push(cover);
    adv.push(`社区数据：发表于${ago(it.createdAt)}，点赞 ${fmtFull(it.likes)}` + (it.authors ? `，${fmtFull(it.authors)} 位作者` : ''));
    who = '该方向的研究者与想把方法落地的工程师';
    start = '先读摘要的问题与结论，再看实验设置是否与你的场景可比，最后决定是否精读全文';
  } else {
    // 资讯：desc 为抓取流水线回填的原文 meta/首段（或 HN 自帖正文）。
    // 定位用 desc 首句说清在讲什么，优势提取后续信息点；英文保留原文+中文定性。
    const title = cleanDesc(it.title);
    const srcName = it.domain || 'Hacker News';
    if (core) {
      pos = isZh(core) ? `资讯（来源 ${srcName}）：${truncate(core, 110)}`
        : `资讯（来源 ${srcName}，原文摘要）：${truncate(core, 140)}`;
      const rest = sentences(descText(it)).slice(1).filter((s) => s.length >= 20);
      if (cover && cover !== core) adv.push(truncate(cover, 110));
      else if (rest.length) adv.push(`原文要点：${truncate(rest[0], 110)}`);
      if (rest.length > 1) adv.push(truncate(rest[1], 110));
      adv.push(`讨论数据：HN ${fmtFull(it.points)} 分、${fmtFull(it.comments)} 条评论，热度是信号不等于事实`);
    } else {
      pos = `资讯（来源 ${srcName}）：${truncate(title, 100)}（原文摘要未抓取到，信息不足）`;
      adv.push(`讨论数据：HN ${fmtFull(it.points)} 分、${fmtFull(it.comments)} 条评论，热度本身是信号但不等于事实`);
      if (it.domain) adv.push(`原文站点 ${it.domain}，标题为原文标题未做翻译加工`);
    }
    who = '关注 AI 行业动态、想判断这件事与自己关系的人';
    start = '先读原文核对事实，再看 HN 评论区的高赞质疑与补充';
  }
  return { pos, adv: adv.slice(0, 3), who, start, note: '', src: '自动摘要' };
}
export function enrich(it) {
  const e = EDITORIAL_ZH[it.id];
  it.ed = e
    ? { pos: e[0], adv: e[1].split('|'), who: e[2], start: e[3], note: e[4] || '', src: '编辑加工' }
    : autoEd(it);
  return it;
}

/* ---------- 今日精华 / 今日观察 ---------- */
export function essenceReason(it, items, deep) {
  const sameCat = items.filter((x) => x.cat === it.cat).sort((a, b) => b.heat - a.heat);
  const rank = sameCat.indexOf(it) + 1;
  const age = Math.max(1, Math.round(daysAgo(it.createdAt)));
  const bits = [];
  if (deep && deep.items && idVariants(it.id).some((v) => deep.items[v])) bits.push('编辑部深度加工选入');
  if (age <= 7) bits.push(`创建仅 ${age} 天即冲进精华`);
  if (rank === 1) bits.push(`本期${CATS[it.cat].label}热度第一`);
  else if (rank <= 3) bits.push(`本期${CATS[it.cat].label}热度第 ${rank}`);
  if (it.cat === 'gh' || it.cat === 'skill') bits.push(`${fmt(it.stars)} ★ · 约 ${fmt(Math.round(it.stars / age))} ★/天`);
  else if (it.cat === 'model') bits.push(`下载 ${fmt(it.downloads)} · 点赞 ${fmt(it.likes)}`);
  else if (it.cat === 'news') bits.push(`${it.points} HN 分 · ${it.comments} 评论`);
  else bits.push(`点赞 ${fmt(it.likes)} · 热度 ${it.heat}`);
  if (ESSENCE_BOOST[it.id]) bits.push('编辑加权推荐');
  return bits.join('；');
}
export function idVariants(id) {
  const out = [id];
  const swap = [['github:', 'gh:'], ['gh:', 'github:'], ['spaces:', 'space:'], ['space:', 'spaces:'], ['papers:', 'paper:'], ['paper:', 'papers:']];
  swap.forEach(([a, b]) => { if (id.startsWith(a)) out.push(b + id.slice(a.length)); });
  return out;
}
export function pickEssence(items, deep) {
  const byId = {}, picks = [], seen = {};
  items.forEach((it) => { idVariants(it.id).forEach((v) => { byId[v] = it; }); });
  if (deep && Array.isArray(deep.picks)) {
    deep.picks.forEach((id) => {
      const hit = byId[id]; if (hit && !seen[hit.id] && picks.length < 5) { picks.push(hit); seen[hit.id] = 1; }
    });
  }
  if (picks.length >= 5) return picks;
  let pool = items.filter((it) => daysAgo(it.activityAt) <= 60);
  if (pool.length < 5) pool = items.slice();
  let scored = pool.map((it) => {
    const age = daysAgo(it.createdAt);
    const novelty = age <= 7 ? 18 : age <= 30 ? 10 : age <= 90 ? 4 : 0;
    return { it, s: it.heat * 0.6 + novelty + (it.ed.src === '编辑加工' ? 8 : 0) + (ESSENCE_CATW[it.cat] || 0) + (ESSENCE_BOOST[it.id] || 0) };
  }).filter((x) => !seen[x.it.id]);
  while (picks.length < 5 && scored.length) {
    let best = null, bestS = -1e9;
    scored.forEach((x) => {
      let pen = 0;
      picks.forEach((p) => {
        if (p.cat === x.it.cat) pen += 20;
        if (/qwen4/i.test(p.title) && /qwen4/i.test(x.it.title)) pen += 18;
        const po = p.title.split('/')[0].toLowerCase(), xo = x.it.title.split('/')[0].toLowerCase();
        if (po && po === xo) pen += 10;
      });
      if (x.s - pen > bestS) { bestS = x.s - pen; best = x; }
    });
    picks.push(best.it);
    scored = scored.filter((x) => x !== best);
  }
  return picks;
}
export function buildObservations(items, deep) {
  if (deep && deep.observations && deep.observations.length) {
    return deep.observations.slice(0, 5).map((o) => ({
      t: o.title || '今日观察', p: o.body || '',
      basis: o.evidence ? '依据：' + o.evidence : '',
    }));
  }
  const out = [];
  const models = items.filter((i) => i.cat === 'model');
  const qwen = models.filter((i) => /qwen4/i.test(i.title));
  if (models.length && qwen.length >= 3) {
    const qdl = qwen.reduce((a, i) => a + (i.downloads || 0), 0);
    const mdl = models.reduce((a, i) => a + (i.downloads || 0), 0);
    out.push({
      t: '一个模型，半壁江山',
      p: 'Qwen4-35B-A3B 的衍生版本（量化、去审查、FP8、社区格式）占满模型榜，生态繁荣度本身就是竞争力；选型时先分清官方原版与社区加工版。',
      basis: `依据：模型类 ${models.length} 条中 Qwen4 相关 ${qwen.length} 条，下载合计 ${fmt(qdl)}，占模型类总下载 ${mdl ? Math.round((qdl / mdl) * 100) : 0}%`,
    });
  }
  const skills = items.filter((i) => i.cat === 'skill');
  if (skills.length) {
    const avg = (a) => (a.length ? Math.round(a.reduce((s, i) => s + i.heat, 0) / a.length) : 0);
    const top = skills.slice().sort((a, b) => (b.stars || 0) - (a.stars || 0))[0];
    out.push({
      t: '技能包已成独立赛道',
      p: 'Agent Skill 不再是附属品：头部技能仓库星标量级已超过绝大多数开源项目，「给智能体装能力」正在变成和写代码同等重要的工作。',
      basis: `依据：技能类 ${skills.length} 条，平均热度 ${avg(skills)}（全站平均 ${avg(items)}）；最高 ${top.title} 已达 ${fmt(top.stars)} ★`,
    });
  }
  const fresh = items.filter((i) => daysAgo(i.createdAt) <= 7 && (i.cat === 'gh' || i.cat === 'skill'));
  if (fresh.length) {
    const hot = fresh.slice().sort((a, b) => (b.stars || 0) - (a.stars || 0))[0];
    out.push({
      t: '新生项目一周定生死',
      p: '新仓库在头一周就能冲到数千星，窗口期极短；但增速异常高也意味着要核实真实采用，别只看星标下单。',
      basis: `依据：7 天内新建的项目/技能 ${fresh.length} 条，其中 ${hot.title} 已达 ${fmt(hot.stars)} ★`,
    });
  }
  if (out.length < 3) {
    const unc = items.filter((i) => /uncensored|abliterat/i.test(i.title + ' ' + (i.tags || []).join(' ')));
    if (unc.length >= 3) out.push({
      t: '去审查版本成批出现',
      p: '主流模型一发布，去审查与量化版本立刻成批跟上，本地无限制运行已是刚需；合规与输出风险随之转移到使用者一侧。',
      basis: `依据：本期含去审查/无审查标记的条目 ${unc.length} 条`,
    });
  }
  return out.slice(0, 3);
}

/* ---------- 数字行（列表/精华/抽屉共用） ---------- */
export function leadNums(it) {
  if (it.cat === 'gh' || it.cat === 'skill')
    return [['星标', fmt(it.stars) + ' ★'], ['复刻', fmt(it.forks)], ['创建', dateStr(it.createdAt)], ['最近推送', ago(it.activityAt)]];
  if (it.cat === 'model')
    return [['下载', fmt(it.downloads)], ['点赞', fmt(it.likes) + ' ♥'], ['趋势分', fmt(Math.round(it.trending || 0))], ['更新', ago(it.activityAt)]];
  if (it.sub === 'paper')
    return [['点赞', fmt(it.likes) + ' ♥'], ['作者', fmt(it.authors)], ['发表', dateStr(it.createdAt)], ['入选', ago(it.activityAt)]];
  if (it.sub === 'space')
    return [['点赞', fmt(it.likes) + ' ♥'], ['趋势分', fmt(Math.round(it.trending || 0))], ['创建', dateStr(it.createdAt)], ['更新', ago(it.activityAt)]];
  return [['HN 分', fmt(it.points)], ['评论', fmt(it.comments)], ['来源', it.domain || 'HN'], ['发布', ago(it.activityAt)]];
}
