/**
 * tools/md2paper.mjs —— 把 Markdown 转成适合打印的论文版 HTML
 *
 * 只支持本项目实际用到的语法：标题 / 表格 / 代码块 / 列表 / 粗体 / 行内码 / 引用 / 分隔线。
 * 用法：node tools/md2paper.mjs <input.md> <output.html>
 */
import fs from 'node:fs';
import path from 'node:path';

const [src, out] = process.argv.slice(2);
if (!src || !out) { console.error('用法: node tools/md2paper.mjs in.md out.html'); process.exit(2); }

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const inline = (s) => esc(s)
  .replace(/`([^`]+)`/g, '<code>$1</code>')
  .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
  .replace(/\*([^*]+)\*/g, '<em>$1</em>')
  .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>');

const lines = fs.readFileSync(src, 'utf8').split('\n');
const html = [];
let i = 0;
let inCode = false, codeBuf = [], listBuf = [], listType = null;

const flushList = () => {
  if (!listBuf.length) return;
  html.push(`<${listType}>` + listBuf.map((x) => `<li>${x}</li>`).join('') + `</${listType}>`);
  listBuf = []; listType = null;
};

while (i < lines.length) {
  const ln = lines[i];

  // 代码块
  if (ln.startsWith('```')) {
    if (!inCode) { inCode = true; codeBuf = []; i += 1; continue; }
    inCode = false;
    html.push('<pre><code>' + esc(codeBuf.join('\n')) + '</code></pre>');
    i += 1; continue;
  }
  if (inCode) { codeBuf.push(ln); i += 1; continue; }

  // 表格
  if (/^\|/.test(ln) && /^\|[\s:|-]+\|$/.test(lines[i + 1] || '')) {
    flushList();
    const cells = (s) => s.split('|').slice(1, -1).map((c) => c.trim());
    const head = cells(ln);
    i += 2;
    const rows = [];
    while (i < lines.length && /^\|/.test(lines[i])) { rows.push(cells(lines[i])); i += 1; }
    html.push('<table><thead><tr>' + head.map((h) => `<th>${inline(h)}</th>`).join('') + '</tr></thead><tbody>'
      + rows.map((r) => '<tr>' + r.map((c) => `<td>${inline(c)}</td>`).join('') + '</tr>').join('')
      + '</tbody></table>');
    continue;
  }

  // 标题
  const h = ln.match(/^(#{1,4})\s+(.*)$/);
  if (h) {
    flushList();
    const lvl = h[1].length;
    html.push(`<h${lvl}>${inline(h[2])}</h${lvl}>`);
    i += 1; continue;
  }

  // 分隔线
  if (/^---+\s*$/.test(ln)) { flushList(); html.push('<hr>'); i += 1; continue; }

  // 引用
  if (/^>\s?/.test(ln)) {
    flushList();
    const buf = [];
    while (i < lines.length && /^>\s?/.test(lines[i])) { buf.push(lines[i].replace(/^>\s?/, '')); i += 1; }
    html.push('<blockquote>' + buf.map((b) => `<p>${inline(b)}</p>`).join('') + '</blockquote>');
    continue;
  }

  // 列表
  const ul = ln.match(/^[-*]\s+(.*)$/);
  const ol = ln.match(/^\d+\.\s+(.*)$/);
  if (ul || ol) {
    const t = ul ? 'ul' : 'ol';
    if (listType && listType !== t) flushList();
    listType = t;
    listBuf.push(inline((ul || ol)[1]));
    i += 1; continue;
  }

  // 空行
  if (!ln.trim()) { flushList(); i += 1; continue; }

  // 段落
  flushList();
  const pbuf = [ln];
  i += 1;
  while (i < lines.length && lines[i].trim() && !/^(#|>|\||```|---|\s*[-*]\s|\s*\d+\.\s)/.test(lines[i])) {
    pbuf.push(lines[i]); i += 1;
  }
  html.push('<p>' + inline(pbuf.join(' ')) + '</p>');
}
flushList();

const title = (fs.readFileSync(src, 'utf8').match(/^#\s+(.*)$/m) || [, path.basename(src)])[1];
const css = `
:root{--ink:#1a1d21;--dim:#5b6570;--line:#dfe3e8;--accent:#0f5c8c;--code-bg:#f5f7f9}
*{box-sizing:border-box;margin:0;padding:0}
body{font:15px/1.85 "Times New Roman","Songti SC","Microsoft YaHei",serif;color:var(--ink);background:#fff;max-width:820px;margin:0 auto;padding:56px 48px 80px}
h1{font-size:25px;line-height:1.4;margin:0 0 6px;font-weight:700}
h1+h2{margin-top:2px;color:var(--dim);font-size:17px;font-weight:400}
h2{font-size:19px;margin:34px 0 12px;padding-bottom:6px;border-bottom:1.5px solid var(--line);font-weight:700}
h3{font-size:16px;margin:22px 0 8px;color:var(--accent);font-weight:600}
h4{font-size:14.5px;margin:16px 0 6px}
p{margin:9px 0;text-align:justify}
strong{font-weight:700}
em{font-style:italic;color:var(--dim)}
code{font:12.5px/1.5 ui-monospace,Consolas,monospace;background:var(--code-bg);padding:1.5px 5px;border-radius:3px;border:1px solid var(--line)}
pre{background:var(--code-bg);border:1px solid var(--line);border-radius:6px;padding:12px 14px;overflow-x:auto;margin:12px 0}
pre code{background:none;border:none;padding:0;font-size:12.5px;line-height:1.65}
table{width:100%;border-collapse:collapse;margin:14px 0;font-size:13px}
th,td{border:1px solid var(--line);padding:7px 9px;text-align:left;vertical-align:top}
th{background:#f2f4f7;font-weight:600;font-size:12.5px}
tbody tr:nth-child(even){background:#fafbfc}
blockquote{border-left:3px solid var(--accent);background:#f6f9fc;padding:9px 14px;margin:12px 0;color:var(--dim)}
blockquote p{margin:4px 0}
hr{border:none;border-top:1px solid var(--line);margin:26px 0}
ul,ol{margin:9px 0 9px 24px}
li{margin:4px 0}
a{color:var(--accent);text-decoration:none;border-bottom:1px dotted var(--accent)}
@media print{body{padding:0;max-width:none;font-size:12pt}h2{page-break-after:avoid}table{page-break-inside:avoid}pre{page-break-inside:avoid}}
`;
const doc = `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8"><title>${esc(title)}</title><style>${css}</style></head><body>${html.join('\n')}</body></html>`;
fs.writeFileSync(out, doc, 'utf8');
console.log('写入', out, Math.round(doc.length / 1024) + 'KB', '· 段落', html.filter((x) => x.startsWith('<p>')).length,
  '· 表格', html.filter((x) => x.startsWith('<table>')).length, '· 代码块', html.filter((x) => x.startsWith('<pre>')).length);
