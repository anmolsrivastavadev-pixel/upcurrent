// /item/?id=gh:owner/name — the full Upcurrent record for one repo, model, paper or launch, read from
// data/api/items.json. One page for every item, noindexed: it adds depth without adding URLs for Google.
module.exports = function itemPage({ page, SITE }) {
  const body = `<style>
.it-tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,230px),1fr));gap:14px;margin:18px 0}
.it-tile{padding:14px 16px;border:var(--edge);border-radius:var(--radius-md);background:var(--paper);box-shadow:var(--lift-sm);display:grid;gap:4px;align-content:start}
.it-tile .k{font:700 11.5px var(--font-mono);text-transform:uppercase;letter-spacing:.08em;color:var(--muted)}
.it-tile b{font:900 26px/1.1 var(--font-display);color:var(--c,var(--accent))}.it-tile span{font-size:14px;color:var(--muted)}
.it-chart{width:100%;height:auto;display:block;margin:8px 0 2px}.it-chart rect{fill:var(--accent)}.it-chart text{font:11px var(--font-mono);fill:var(--muted)}
.it-days{width:100%;border-collapse:collapse;font-size:14.5px}.it-days th,.it-days td{padding:8px 10px;border-bottom:1px solid var(--line);text-align:left}.it-days td,.it-days th{white-space:nowrap}.it-days td.n,.it-days th.n{text-align:right;font-variant-numeric:tabular-nums}
.it-links{display:flex;flex-wrap:wrap;gap:14px;margin:12px 0 8px}#itBody h2{margin-top:34px}.it-links a{font-weight:700}
#itFind{font:inherit;font-size:16px;width:100%;max-width:520px;padding:10px 12px;color:var(--ink);background:var(--rail);border:var(--edge);border-radius:var(--radius-md)}
.it-list{list-style:none;padding:0;margin:14px 0 0}.it-list li{padding:9px 0;border-bottom:1px solid var(--line);display:flex;gap:10px;justify-content:space-between;flex-wrap:wrap}.it-list .m{color:var(--muted);font-size:14px}
.sw-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,360px),1fr));gap:16px;margin-top:12px}
.sw-card{padding:16px 18px;border:var(--edge);border-radius:var(--radius-md);background:var(--paper);box-shadow:var(--lift-sm);min-width:0}
.sw-k{font:700 11.5px var(--font-mono);text-transform:uppercase;letter-spacing:.08em;color:var(--sec,var(--accent))}
.sw-card h3{margin:6px 0 4px;font-size:19px;line-height:1.2;overflow-wrap:anywhere}.sw-card h3 span{color:var(--muted);font-weight:400}
.sw-f{margin:0 0 10px;color:var(--ink);font-size:14.5px}
.sw-t{width:100%;border-collapse:collapse;font-size:13.5px;table-layout:fixed}.sw-t th,.sw-t td{padding:6px 6px;border-top:1px solid var(--line);text-align:left;overflow-wrap:anywhere;vertical-align:top}.sw-t thead th{font-weight:700;color:var(--ink)}.sw-t tbody th{font-weight:400;color:var(--muted)}.sw-t td{font-variant-numeric:tabular-nums}
.sw-note{font-size:13px;color:var(--muted);margin-top:10px}
</style>
<section><div class="eyebrow" id="itKind">Upcurrent history</div><h1>Item history</h1><p class="lede" id="itDesc">Every repo, model, paper and launch Upcurrent has ranked since 2 October 2026, with its full record.</p>
<div id="itBody" aria-live="polite"><p class="note">Loading…</p></div></section>
<script>(()=>{const $=id=>document.getElementById(id),B=$("itBody");
const e=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const n=v=>v==null?"—":Number(v).toLocaleString("en-GB"),k=v=>v>=1e6?(v/1e6).toFixed(1).replace(/\\.0$/,"")+"M":v>=1e4?Math.round(v/1e3)+"K":v>=1e3?(v/1e3).toFixed(1).replace(/\\.0$/,"")+"K":n(v);
const uk=iso=>new Date(iso).toLocaleString("en-GB",{timeZone:"Europe/London",day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"});
const ukd=d=>new Date(d+"T12:00:00Z").toLocaleDateString("en-GB",{timeZone:"Europe/London",day:"numeric",month:"short"});
const KIND={gh:["GitHub repo","repos"],hf:["Hugging Face model","models"],paper:["Paper","papers"],ph:["Product Hunt launch","launches"]};
const tile=(k,b,s,c)=>"<div class='it-tile'"+(c?" style='--c:"+c+"'":"")+"><span class='k'>"+k+"</span><b>"+b+"</b>"+(s?"<span>"+s+"</span>":"")+"</div>";
const id=new URLSearchParams(location.search).get("id");
Promise.all([fetch("../data/api/items.json").then(r=>r.json()),fetch("../what-is/map.json").then(r=>r.ok?r.json():{}).catch(()=>({}))]).then(([D,W])=>{
const all=Object.values(D.items);
if(id&&!D.items[id]&&D.alias&&D.alias[id]){location.replace("?id="+encodeURIComponent(D.alias[id]));return}
if(!id||!D.items[id]){document.title="Every AI repo and model Upcurrent has tracked | Upcurrent";
 B.innerHTML=(id?"<p class='note'>Upcurrent has no record of <b>"+e(id)+"</b> yet.</p>":"")+"<label for='itFind' class='eyebrow'>Find a repo or model</label><input id='itFind' type='search' placeholder='e.g. qwen, agent, deepseek' autocomplete='off'><ul class='it-list' id='itList'></ul>";
 const draw=()=>{const q=$("itFind").value.toLowerCase().trim();$("itList").innerHTML=all.filter(x=>!q||(x.name+" "+x.desc+" "+x.cat).toLowerCase().includes(q)).sort((a,b)=>b.days[b.days.length-1].d.localeCompare(a.days[a.days.length-1].d)||b.peak-a.peak).slice(0,80).map(x=>"<li><a href='?id="+encodeURIComponent(x.id)+"'>"+e(x.name)+"</a><span class='m'>"+e(KIND[x.kind][0])+" · faster than "+x.beat+"% · last ranked "+ukd(x.days[x.days.length-1].d)+"</span></li>").join("")};
 $("itFind").addEventListener("input",draw);draw();return}
const x=D.items[id],K=KIND[x.kind],short=x.name.split("/").pop(),last=x.days[x.days.length-1];
document.title=short+": Upcurrent history, rank and stats | Upcurrent";
document.querySelector("h1").textContent=x.name;$("itKind").textContent=K[0]+(x.cat?" · "+x.cat:"");$("itDesc").textContent=(x.desc||"")+(x.formerly&&x.formerly.length?" (Formerly "+x.formerly.join(", then ")+". Its history carried over when it moved.)":"");
const T=[];
T.push(tile("Rank vs everything tracked","Faster than "+x.beat+"%","of the "+x.pool+" "+K[1]+" Upcurrent has ranked"+(x.kind==="gh"?", by peak stars in a day ("+n(x.peak)+")":", by peak momentum score ("+x.peak+")")));
if(x.firstV!=null&&x.nowV!=null&&x.nowV>x.firstV)T.push(tile("Since Upcurrent spotted it",(x.nowV>x.firstV&&x.firstV>0?(x.nowV/x.firstV).toFixed(x.nowV/x.firstV<10?1:0)+"×":k(x.nowV)),"First tracked "+uk(x.first)+" at "+n(x.firstV)+" "+x.metric+"; "+n(x.nowV)+" at "+uk(x.nowAt)));
else T.push(tile("First spotted",uk(x.first),"UK time"+(x.firstV!=null?", at "+n(x.firstV)+" "+e(x.metric):"")));
if(x.kind==="gh"||x.kind==="hf")T.push(x.hn?(x.hn.leadDays>0.05?tile("Hacker News",x.hn.leadDays+" days early","Upcurrent tracked it "+x.hn.leadDays+" days before <a href='"+e(x.hn.url)+"' rel='nofollow noopener'>its first Hacker News thread</a> ("+n(x.hn.up)+" points)","#6fe0a0"):tile("Hacker News",x.hn.leadDays<-0.05?Math.abs(x.hn.leadDays)+" days later":"Same day",(x.hn.leadDays<-0.05?"<a href='"+e(x.hn.url)+"' rel='nofollow noopener'>Hacker News</a> had it first":"Hit <a href='"+e(x.hn.url)+"' rel='nofollow noopener'>Hacker News</a> the same day Upcurrent tracked it")+" ("+n(x.hn.up)+" points)")):tile("Hacker News","Not seen","No link to it in the Hacker News AI threads Upcurrent kept"));
T.push(tile("On the rising list",x.daysOnList+(x.daysOnList===1?" day":" days"),x.bestRank?"Best rank #"+x.bestRank+" · last ranked "+ukd(last.d):"Tracked in the "+(x.kind==="gh"?"GitHub":"models")+" table"));
if(x.local)T.push(tile("Run it locally",x.local.tier?x.local.tier+" GB":"Server",x.local.params+"B parameters"+(x.local.active?" ("+x.local.active+"B active)":"")+" · needs about "+x.local.needGB+" GB at 4-bit · <a href='../tools/can-my-laptop-run-it/'>check your machine</a>","#6fe0a0"));
if(x.kind==="hf"){const p=x.price;T.push(p?tile("API price","$"+p.in+" / $"+p.out,"Per million input / output tokens on <a href='https://openrouter.ai/"+e(p.id)+"' rel='nofollow noopener'>OpenRouter</a>"+(p.since&&(p.since.in!==p.in||p.since.out!==p.out)?" · was $"+p.since.in+" / $"+p.since.out+" on "+ukd(p.since.d):p.since?" · unchanged since "+ukd(p.since.d):"")+(p.ctx?" · "+k(p.ctx)+" context":""),"#6cb8f0"):tile("API price","Not listed","Not sold on OpenRouter today"));
 const f=x.free;T.push(f&&f.now?tile("Free to use","Free now",(f.url?"<a href='"+e(f.url)+"' rel='nofollow noopener'>":"")+e(f.prov)+(f.url?"</a>":"")+(f.since?" · on Upcurrent's free list since "+ukd(f.since):""),"#7ad7d0"):f?tile("Free to use","Not today","Was on Upcurrent's free list from "+ukd(f.since)):tile("Free to use","No","Not on OpenRouter's or OpenCode's free lists since "+ukd(D.trackingSince)))}
const metric=x.kind==="gh"?["d24","Stars gained that day"]:x.kind==="hf"&&x.days.some(d=>d.dl)?["dl","Downloads (last 30 days)"]:["score","Momentum score"];
const pts=x.days.filter(d=>d[metric[0]]!=null),max=Math.max(1,...pts.map(d=>d[metric[0]])),CW=720,H=150,bw=Math.max(4,Math.min(36,(CW-20)/Math.max(1,pts.length)-4));
const chart=pts.length>1?"<h2>"+metric[1]+", day by day</h2><svg class='it-chart' viewBox='0 0 "+CW+" "+(H+22)+"' role='img' aria-label='"+e(metric[1])+" each day'>"+pts.map((d,i)=>{const h=Math.max(2,d[metric[0]]/max*H),xx=10+i*(bw+4);return"<rect x='"+xx+"' y='"+(H-h)+"' width='"+bw+"' height='"+h+"' rx='2'><title>"+ukd(d.d)+": "+n(d[metric[0]])+"</title></rect>"}).join("")+"<text x='10' y='"+(H+16)+"'>"+ukd(pts[0].d)+"</text><text x='"+(10+(pts.length-1)*(bw+4)+bw)+"' y='"+(H+16)+"' text-anchor='end'>"+ukd(pts[pts.length-1].d)+"</text></svg>":"";
const cols=x.kind==="gh"?[["stars","Stars"],["d24","+24h"],["forks","Forks"]]:x.kind==="hf"?[["dl","Downloads"],["grow","24h %"],["likes","Likes"]]:[];
const table="<h2>Every day on Upcurrent</h2><p class='note'>End-of-day snapshots (UTC). Rank is its place on that day's rising list.</p><div style='overflow-x:auto'><table class='it-days'><thead><tr><th>Day</th><th class='n'>Rank</th><th class='n'>Score</th>"+cols.map(c=>"<th class='n'>"+c[1]+"</th>").join("")+"</tr></thead><tbody>"+[...x.days].reverse().map(d=>"<tr><td><a href='../daily/"+d.d+".html'>"+ukd(d.d)+"</a></td><td class='n'>"+(d.rank?"#"+d.rank:"—")+"</td><td class='n'>"+(d.score??"—")+"</td>"+cols.map(c=>"<td class='n'>"+(d[c[0]]==null?"—":(c[0]==="d24"&&d.est?"~":"")+n(d[c[0]]))+"</td>").join("")+"</tr>").join("")+"</tbody></table></div>";
const hits=x.hits.length?"<h2>Milestones</h2><ul class='it-list'>"+x.hits.map(h=>"<li><span>Passed "+n(h.m)+" "+e(x.metric)+"</span><span class='m'>"+uk(h.at)+" UK time</span></li>").join("")+"</ul>":"";
const swFacts=(a,b)=>{const d=(x,y)=>{const p=Math.round((1-x/y)*100);return x/y>=2?(x/y).toFixed(1).replace(/\\.0$/,"")+"× the price":Math.abs(p)<5?"about the same":Math.abs(p)+"% "+(p>0?"cheaper":"dearer")};const i=d(a.in,b.in),o=d(a.out,b.out);let t=a.name+" is "+(i===o?i+" on input and output":i+" on input and "+o+" on output");const r=a.ctx/b.ctx;if(r>=1.5)t+=", and reads "+(r>=10?Math.round(r):r.toFixed(1).replace(/\\.0$/,""))+"× more context";else if(r<=0.67)t+=", and reads "+(1/r>=10?Math.round(1/r):(1/r).toFixed(1).replace(/\\.0$/,""))+"× less context";if(a.free&&!b.free)t+=". It's free on OpenRouter today";else if(b.free&&!a.free)t+=". "+b.name+" is free on OpenRouter today";return t+"."};
const swD=d=>d?new Date(d+"T12:00:00Z").toLocaleDateString("en-GB",{day:"numeric",month:"short",year:"numeric"}):"—";
const swCtx=n=>n>=1e6?(n/1e6).toFixed(n%1e6?1:0)+"M":Math.round(n/1e3)+"K";
const swTable=(a,b,label)=>"<div class='sw-card'><div class='sw-k'>"+label+"</div><h3>"+swE(a.name)+" <span>vs</span> "+swE(b.name)+"</h3><p class='sw-f'>"+swE(swFacts(a,b))+"</p><table class='sw-t'><thead><tr><th></th><th>"+swE(a.name)+"</th><th>"+swE(b.name)+"</th></tr></thead><tbody>"+[["Input, per 1M tokens","$"+a.in,"$"+b.in],["Output, per 1M tokens","$"+a.out,"$"+b.out],["Context",swCtx(a.ctx),swCtx(b.ctx)],["Free on OpenRouter today",a.free?"Yes":"No",b.free?"Yes":"No"],["On OpenRouter since",swD(a.created),swD(b.created)]].map(r=>"<tr><th>"+r[0]+"</th><td>"+r[1]+"</td><td>"+r[2]+"</td></tr>").join("")+"</tbody></table></div>";
const swE=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const sw=x.switch,swHtml=sw?"<h2>Should I switch?</h2><p class='note'>Compared by rule, not opinion: the same lab's earlier model with the closest price, and the closest-priced model from another big lab. Prices are OpenRouter's, checked every 30 minutes.</p><div class='sw-grid'>"+(sw.family?swTable(sw.me,sw.family,"vs its own lab's earlier model"):"")+(sw.rival?swTable(sw.me,sw.rival,"vs the closest-priced rival"):"")+"</div>":"";
const w=W[x.url];
B.innerHTML="<div class='it-tiles'>"+T.join("")+"</div><div class='it-links'>"+(x.url?"<a href='"+e(x.url)+"' rel='noopener'>Open on "+(x.kind==="gh"?"GitHub":x.kind==="hf"?"Hugging Face":"its site")+" ↗</a>":"")+(w?"<a href='../what-is/"+e(w)+"/'>What is "+e(short)+"?</a>":"")+"<a href='./'>All tracked items</a></div>"+swHtml+chart+hits+table;
}).catch(()=>{B.innerHTML="<p class='note'>Couldn't load the history. Try again in a minute.</p>"})})();</script>`;
  return page({ title: "AI Repo and Model History | Upcurrent", description: "The full Upcurrent record for every AI repo, model, paper and launch it has ranked since 2 October 2026: daily history, rank vs everything tracked, Hacker News timing, local size, API price and free status.", canonical: SITE + "item/", body, ld: [], up: "../", noindex: true, h1: "Item history" });
};
