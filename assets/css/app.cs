@import url('https://fonts.googleapis.com/css2?family=Hind+Siliguri:wght@400;500;600;700&display=swap');
:root{--ink:#0e2f2b;--brand:#0b6b5a;--dawn:#f2a33a;--bg:#f1f5f4;--card:#fff;--line:#dce5e2;--tx:#12201e;--mut:#5d6e6a;--pos:#0e7a3e;--neg:#c0392b;--r:14px}
*{box-sizing:border-box;margin:0;padding:0}
html{-webkit-text-size-adjust:100%}
body{font-family:'Hind Siliguri',system-ui,sans-serif;background:var(--bg);color:var(--tx);line-height:1.55;padding-bottom:calc(78px + env(safe-area-inset-bottom,0px))}
a{color:inherit;text-decoration:none}button,input,select,textarea{font:inherit;color:inherit}
.wrap{max-width:900px;margin:0 auto;padding:0 14px}
.ico{width:24px;height:24px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
.top{position:sticky;top:0;z-index:40;background:var(--ink);color:#fff;border-bottom:3px solid var(--dawn);padding-top:env(safe-area-inset-top,0)}
.top-in{display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:56px}
.brand{display:flex;align-items:center;gap:10px;min-width:0}
.logo{width:38px;height:38px;border-radius:50%;background:var(--dawn);color:var(--ink);display:grid;place-items:center;font-weight:700;font-size:1.25rem;flex-shrink:0}
.brand b{display:block;font-size:1.05rem;line-height:1.2;white-space:nowrap}.brand small{font-size:.74rem;color:#a9c5bf}
.who{display:flex;align-items:center;gap:8px;font-size:.8rem}
.who span{background:rgba(255,255,255,.14);border-radius:99px;padding:2px 10px;max-width:42vw;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.who button{background:transparent;border:1px solid rgba(255,255,255,.4);color:#fff;border-radius:99px;padding:4px 12px;min-height:36px;cursor:pointer}
/* নিচের নেভবার (মোবাইল) / ওপরে (বড় স্ক্রিন) */
.nav{position:fixed;left:0;right:0;bottom:0;z-index:45;background:#fff;border-top:1px solid var(--line);display:flex;padding-bottom:env(safe-area-inset-bottom,0)}
.nav a{flex:1;display:flex;flex-direction:column;align-items:center;gap:1px;padding:7px 2px 6px;font-size:.72rem;font-weight:600;color:var(--mut);min-height:58px;justify-content:center}
.nav a.on{color:var(--brand);box-shadow:inset 0 3px 0 var(--dawn)}
.nav .ico{width:22px;height:22px}
@media(min-width:760px){body{padding-bottom:24px}.nav{position:sticky;top:59px;bottom:auto;border:0;border-bottom:1px solid var(--line);justify-content:center;padding:0}.nav a{flex:0 0 auto;flex-direction:row;gap:7px;padding:10px 20px;font-size:.92rem;min-height:0}.nav a.on{box-shadow:inset 0 -3px 0 var(--dawn)}}
main{padding:16px 0 28px}
h1.pt{font-size:1.35rem;margin-bottom:2px}.sub{color:var(--mut);font-size:.86rem;margin-bottom:12px}
.back{display:inline-block;font-size:.85rem;color:var(--brand);font-weight:600;margin-bottom:6px;padding:4px 0}
.tabs{display:flex;gap:6px;background:#e4ecea;padding:4px;border-radius:12px;margin:8px 0 14px;overflow-x:auto}
.tabs a{flex:1;text-align:center;padding:8px 12px;border-radius:9px;font-weight:600;font-size:.9rem;color:var(--mut);white-space:nowrap}
.tabs a.on{background:#fff;color:var(--ink);box-shadow:0 1px 3px rgba(14,47,43,.18)}
.bar{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:12px}
.bar>*{flex:1 1 140px}.bar .btn{flex:0 0 auto}
input,select,textarea{width:100%;min-height:46px;padding:8px 12px;border:1px solid var(--line);border-radius:10px;background:#fff;font-size:1rem}
input:focus,select:focus{outline:none;border-color:var(--brand);box-shadow:0 0 0 3px rgba(11,107,90,.2)}
label{display:block;font-size:.85rem;font-weight:600;margin:10px 0 4px}
.btn{background:var(--brand);color:#fff;border:0;border-radius:10px;padding:9px 16px;font-weight:600;cursor:pointer;min-height:46px}
.btn.ghost{background:#e4ecea;color:var(--tx)}.btn.danger{background:#fdecea;color:var(--neg)}.btn.sm{min-height:38px;padding:5px 12px;font-size:.85rem}
.btn:disabled{opacity:.55}
.card{background:var(--card);border:1px solid var(--line);border-radius:var(--r);padding:14px;margin-bottom:12px}
.card h2{font-size:1.05rem;margin-bottom:8px}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}
@media(min-width:620px){.grid.g3{grid-template-columns:repeat(3,1fr)}}
.kpi{background:var(--card);border:1px solid var(--line);border-radius:var(--r);padding:12px 14px;border-left:5px solid var(--brand)}
.kpi.f{border-left-color:var(--dawn)}.kpi.big{grid-column:1/-1;background:linear-gradient(135deg,var(--ink),#145247);color:#fff;border:0}
.kpi span{display:block;font-size:.8rem;color:var(--mut)}.kpi.big span{color:#bcd6d1}
.kpi b{font-size:1.45rem;line-height:1.3;display:block}.kpi.big b{font-size:2.3rem}
.kpi small{font-size:.74rem;color:var(--mut)}
.pos{color:var(--pos)}.neg{color:var(--neg)}.mut{color:var(--mut)}
.list{list-style:none}
.item{display:flex;align-items:center;gap:10px;padding:11px 2px;border-bottom:1px solid var(--line)}
.item:last-child{border:0}.item .m{flex:1;min-width:0}.item .m b{display:block;font-size:.98rem}.item .m small{color:var(--mut);font-size:.78rem;display:block}
.item .amt{font-weight:700;white-space:nowrap}
.item .act{display:flex;gap:6px}
.chip{display:inline-block;font-size:.72rem;background:#e7f4f0;color:var(--brand);border-radius:99px;padding:1px 9px;font-weight:600}
.chip.no{background:#fdecea;color:var(--neg)}.chip.f{background:#fff2dc;color:#a85a08}
.tbl{overflow-x:auto}table{width:100%;border-collapse:collapse;font-size:.9rem}th,td{padding:9px 8px;border-bottom:1px solid var(--line);text-align:right;white-space:nowrap}th:first-child,td:first-child{text-align:left;white-space:normal}th{background:#f4f8f7;color:var(--mut);font-size:.78rem}tr.total td{font-weight:700;background:#f4f8f7}
.fab{position:fixed;right:16px;bottom:calc(78px + env(safe-area-inset-bottom,0));z-index:44;border-radius:99px;padding:12px 20px;box-shadow:0 4px 14px rgba(0,0,0,.25)}
@media(min-width:760px){.fab{bottom:24px}}
.sheet{position:fixed;inset:0;z-index:60;background:rgba(0,0,0,.45);display:flex;align-items:flex-end;justify-content:center}
.sheet>form,.sheet>div{background:#fff;width:100%;max-width:520px;max-height:92vh;overflow-y:auto;border-radius:18px 18px 0 0;padding:16px 16px calc(16px + env(safe-area-inset-bottom,0))}
@media(min-width:760px){.sheet{align-items:center}.sheet>form,.sheet>div{border-radius:18px}}
.sheet h2{font-size:1.1rem}.row2{display:flex;gap:8px;margin-top:14px}.row2 .btn{flex:1}
.msg{background:#fff;border:1px solid var(--line);border-radius:var(--r);padding:14px;text-align:center;color:var(--mut);margin-bottom:12px}.msg.err{color:var(--neg);border-color:#f0b4ac}.msg.warn{background:#fff8e6;border-color:#f2d58f;color:#7a5200;text-align:left}
.toast{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(92px + env(safe-area-inset-bottom,0));background:#12201e;color:#fff;padding:10px 18px;border-radius:99px;z-index:80;max-width:90vw;font-size:.9rem}
.menu{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.menu a{background:#fff;border:1px solid var(--line);border-radius:var(--r);padding:16px 12px;display:flex;flex-direction:column;gap:4px;min-height:92px;font-weight:600}
.menu a small{font-weight:400;color:var(--mut);font-size:.76rem;line-height:1.35}.menu a em{font-style:normal;font-size:1.5rem}
.stepper{display:flex;align-items:center;gap:6px}.stepper button{width:42px;height:42px;border-radius:10px;border:1px solid var(--line);background:#fff;font-size:1.3rem;font-weight:700;cursor:pointer}.stepper input{width:56px;text-align:center;padding:4px}
.sw{display:flex;gap:6px}.sw button{border:1px solid var(--line);background:#fff;border-radius:10px;padding:8px 14px;font-weight:700;cursor:pointer;min-height:42px}.sw button.on.y{background:var(--pos);color:#fff;border-color:var(--pos)}.sw button.on.n{background:var(--neg);color:#fff;border-color:var(--neg)}
.av{width:46px;height:46px;border-radius:50%;background:#e7f4f0;display:grid;place-items:center;font-weight:700;color:var(--brand);overflow:hidden;flex-shrink:0}.av img{width:100%;height:100%;object-fit:cover}
.login{min-height:100vh;display:grid;place-items:center;padding:20px;background:linear-gradient(180deg,var(--ink),#145247)}
.login .card{width:100%;max-width:380px;padding:22px}
@media print{.top,.nav,.fab,.bar,.tabs,.btn{display:none!important}body{background:#fff;padding:0}}
