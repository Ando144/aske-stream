export const CSS = `:root {
  color-scheme: dark;
  --amber: #f5a524; --bg: #100d08; --panel: #1a150d; --raised: #221c11;
  --line: #3a2e18; --text: #f4ead8; --muted: #b3a488;
}
* { box-sizing: border-box; }
body { margin: 0; background: var(--bg); color: var(--text); font: 15px/1.5 system-ui, sans-serif; }
[hidden] { display: none !important; }
.top { position: sticky; top: 0; z-index: 5; display: flex; gap: 12px; align-items: center;
  justify-content: space-between; flex-wrap: wrap; padding: 10px 16px;
  background: var(--panel); border-bottom: 1px solid var(--line); }
.logo { font-weight: 700; font-size: 18px; letter-spacing: .01em; }
.logo span { color: var(--amber); }
.logo small { margin-left: 10px; font-weight: 500; font-size: 12px; color: var(--muted);
  text-transform: uppercase; letter-spacing: .12em; }
.controls { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; }
.month { display: flex; gap: 6px; align-items: center; color: var(--muted); }
.updated { color: var(--muted); font-size: 13px; }
input, button { background: var(--raised); color: var(--text); border: 1px solid var(--line);
  border-radius: 8px; padding: 7px 12px; font: inherit; min-width: 0; }
button { background: var(--amber); border-color: var(--amber); color: var(--bg);
  font-weight: 600; cursor: pointer; }
:focus-visible { outline: 2px solid var(--amber); outline-offset: 2px; }
.tabs { display: flex; gap: 4px; padding: 10px 16px 0; overflow-x: auto;
  border-bottom: 1px solid var(--line); }
.tabs a { padding: 8px 14px; color: var(--muted); text-decoration: none; white-space: nowrap;
  border-radius: 8px 8px 0 0; border-bottom: 2px solid transparent; }
.tabs a:hover { color: var(--text); }
.tabs a[aria-current] { color: var(--amber); background: var(--panel);
  border-bottom-color: var(--amber); }
.login { display: flex; flex-direction: column; gap: 10px; max-width: 340px;
  margin: 15vh auto 0; }
.status { margin: 12px 16px 0; color: var(--muted); text-align: center; }
.status:empty { margin: 0; }
main { max-width: 1280px; margin: 0 auto; padding: 16px; }
.grid { display: grid; gap: 14px; grid-template-columns: repeat(12, minmax(0, 1fr)); }
.card { background: var(--panel); border: 1px solid var(--line); border-radius: 14px;
  padding: 14px; min-width: 0; grid-column: span 6; }
.card.kpi { grid-column: span 3; }
.card.wide { grid-column: span 12; }
.card.third { grid-column: span 4; }
.card h3 { margin: 0 0 10px; font-size: 13px; font-weight: 600; color: var(--muted); }
.kpi-value { font-size: 28px; font-weight: 700; line-height: 1.2; }
.kpi-note { margin-top: 4px; font-size: 12px; color: var(--muted); }
.badge { display: inline-block; margin-top: 6px; padding: 1px 8px; border-radius: 999px;
  font-size: 12px; font-weight: 600; white-space: nowrap; border: 1px solid var(--line);
  color: var(--muted); }
.badge.good { color: var(--bg); background: var(--amber); border-color: var(--amber); }
.badge.bad { color: var(--amber); background: transparent; border-color: var(--amber); }
td .badge { margin: 0 0 0 6px; }
.plot { position: relative; height: 240px; }
.empty { display: grid; place-items: center; min-height: 70px; color: var(--muted); }
.scroll { overflow: auto; max-height: 460px; }
table { border-collapse: separate; border-spacing: 0; width: 100%; font-size: 14px; }
th, td { text-align: left; vertical-align: middle; padding: 7px 10px;
  border-bottom: 1px solid var(--line); }
th { position: sticky; top: 0; z-index: 1; background: var(--raised); padding: 0; }
th button { width: 100%; text-align: inherit; background: none; border: 0; border-radius: 0;
  color: var(--amber); padding: 7px 10px; white-space: nowrap; font-size: 13px; }
th[aria-sort="ascending"] button::after { content: " ▲"; }
th[aria-sort="descending"] button::after { content: " ▼"; }
.num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
tr.clickable { cursor: pointer; }
tr.clickable:hover td { background: var(--raised); }
.search { width: 100%; margin-bottom: 10px; }
.ranges { display: flex; gap: 8px; margin-bottom: 10px; }
.ranges button[aria-pressed='false'] { background: var(--raised); border-color: var(--line); color: var(--text); }
.name { display: flex; gap: 10px; align-items: center; min-width: 150px; }
.art { flex: none; display: grid; place-items: center; width: 30px; height: 30px;
  border-radius: 8px; color: var(--bg);
  background: linear-gradient(140deg, var(--amber), #8a5a0b); }
.sub { display: block; font-size: 12px; color: var(--muted); }
.meter { height: 4px; margin-top: 4px; border-radius: 4px; background: var(--amber);
  min-width: 2px; }
.ratio { min-width: 90px; }
.sheet { width: min(560px, 100%); max-width: 100%; height: 100%; max-height: 100%;
  margin: 0 0 0 auto; padding: 16px; background: var(--bg); color: var(--text);
  border: 0; border-left: 1px solid var(--line); }
.sheet::backdrop { background: rgb(0 0 0 / .6); }
.sheet-head { display: flex; justify-content: space-between; align-items: center; gap: 10px;
  margin-bottom: 14px; }
.sheet-head h2 { margin: 0; font-size: 20px; color: var(--amber); }
.sheet .grid { grid-template-columns: minmax(0, 1fr); }
.sheet .card { grid-column: auto; }
.sheet .plot { height: 190px; }
dl.facts { display: grid; grid-template-columns: auto 1fr; gap: 6px 14px; margin: 0; }
dl.facts dt { color: var(--muted); }
dl.facts dd { margin: 0; text-align: right; overflow-wrap: anywhere; }
@media (max-width: 1000px) {
  .card.kpi { grid-column: span 6; }
  .card.third { grid-column: span 6; }
}
@media (max-width: 720px) {
  main { padding: 12px; }
  .grid { gap: 10px; }
  .card, .card.third { grid-column: span 12; }
  .card.kpi { grid-column: span 6; padding: 11px; }
  .kpi-value { font-size: 22px; }
  .updated { display: none; }
  .tabs { padding: 8px 8px 0; }
  .tabs a { padding: 8px 10px; }
}
`;
