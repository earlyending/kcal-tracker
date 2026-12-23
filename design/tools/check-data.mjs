import fs from 'node:fs'; import vm from 'node:vm';
const ctx={window:{}}; vm.runInNewContext(fs.readFileSync(process.argv[2] ?? new URL('../mock/data.js', import.meta.url),'utf8'),ctx); const D=ctx.window.DATA;
const sum=a=>a.reduce((x,y)=>x+y,0), r1=v=>Math.round(v*10)/10; let bad=0;
const eq=(n,a,b)=>{const ok=Math.abs(a-b)<0.051; if(!ok)bad++; console.log(ok?'ok ':'BAD',n,a,b)};
const d=D.diary, all=d.meals.flatMap(m=>m.items);
for(const m of d.meals) eq(m.name,sum(m.items.map(i=>i.kcal)),m.kcal);
eq('eaten',sum(d.meals.map(m=>m.kcal)),d.eaten); eq('left',d.target-d.eaten,d.left);
eq('P',r1(sum(all.map(i=>i.p))),d.macros[0].eaten);eq('F',r1(sum(all.map(i=>i.f))),d.macros[1].eaten);eq('C',r1(sum(all.map(i=>i.c))),d.macros[2].eaten);
eq('macro kcal target',140*4+70*9+240*4,d.target);
const s=D.spending; eq('cats',sum(s.categories.map(c=>c.sum)),s.spent); eq('net',s.earned-s.spent,s.net); eq('savings',Math.round(s.net/s.earned*100),s.savings);
eq('ops',sum(s.categories.map(c=>c.count))+s.income.length,s.opsCount);
const near=(n,a,b)=>{if(Math.abs(a-b)>=1){bad++;console.log('BAD',n,a,b)}}; // rounded so that all shares make 100
for(const c of s.categories) near('share '+c.name,c.sum/s.spent*100,c.share);
eq('income',sum(s.income.map(c=>c.sum)),s.earned); eq('budget',s.budget.limit-s.spent,s.budget.left); eq('perDay',Math.round(s.budget.left/9),s.budget.perDay);
eq('change',Math.round((s.spent-s.change.was)/s.change.was*100),s.change.percent);
const f=s.months.slice(0,4); eq('avg s',sum(f.map(m=>m.spent))/4,s.average.spent); eq('avg e',sum(f.map(m=>m.earned))/4,s.average.earned);
eq('recurring',sum(s.recurring.items.map(i=>i.sum)),s.recurring.perMonth); eq('per year',s.recurring.perMonth*12,s.recurring.perYear);
eq('subs',sum(s.recurring.items.slice(1).map(i=>i.sum)),3130);
const day=o=>+o.date.split(' ')[0], wk=s.weeks; eq('week now',sum(s.recent.filter(o=>day(o)>=21).map(o=>o.sum)),wk[0].spent);
eq('week food',sum(s.recent.filter(o=>day(o)>=21&&/Продукты|Кафе/.test(o.category)).map(o=>o.sum)),wk[0].food); eq('week before',wk[2].spent,wk[1].before);
if(sum(wk.map(w=>w.spent))+wk[2].before!==s.spent){bad++;console.log('BAD the weeks do not make the month')}
const p0=D.profile, [K,PR,F,C0]=p0.norms.map(x=>x.value); eq('bmr',10*p0.weight+6.25*p0.height-5*p0.age+5,p0.base[0].value); eq('tdee',p0.base[0].value+d.activity.kcal,p0.base[1].value);
eq('norm kcal',K,d.target); eq('norm protein',Math.round(1.6*p0.weight),PR); eq('norm fat',Math.round(Math.max(K*.25/9,.8*p0.weight)),F); eq('norm carbs',(K-PR*4-F*9)/4,C0); [PR,F,C0].forEach((v,i)=>eq('norm = diary',v,d.macros[i].target));
const c=D.capital; eq('assets',sum(c.assets.map(a=>a.sum)),c.total); eq('groups',sum(c.groups.map(a=>a.sum)),c.total); eq('accounts',sum(c.accounts.map(a=>a.sum)),c.total);
for(const g of c.groups) eq('g '+g.name,sum(c.assets.filter(a=>a.group===g.key).map(a=>a.sum)),g.sum);
for(const a of c.assets) near('share '+a.name,a.sum/c.total*100,a.share);
eq('change',c.total-c.change.delta,1217700); eq('pct',Math.round(c.change.delta/1217700*100),5);
const cr=334800,p=c.runway.plan; [c.total,c.total-cr*.3,c.total-cr*.5,c.total-cr].forEach((v,i)=>eq('run '+i,Math.round(v/p*10)/10,c.runway.rows[i].months));
// shares in whole percent make exactly 100
eq('category shares',sum(s.categories.map(c=>c.share)),100); eq('asset shares',sum(c.assets.map(a=>a.share)),100);
const R=D.review, C=k=>s.categories.find(x=>x.key===k), items=s.recurring.items, sub=items.filter(i=>R.subs.includes(i.name));
for(const x of R.much){eq('review '+x.key,x.now,C(x.key).sum);eq('review count '+x.key,x.count,C(x.key).count);if(!(x.now>x.top&&x.top>=x.usual&&x.now-x.usual>=x.usual*.25)){bad++;console.log('BAD review',x.key)}}
eq('could',Math.floor(sum(R.much.map(x=>x.now-x.top))/100)*100,R.could); eq('subs a year',sum(sub.map(i=>i.sum))*12,R.subsPerYear); eq('home a year',(s.recurring.perMonth-sum(sub.map(i=>i.sum)))*12,R.homePerYear);
eq('raised',(items.find(i=>i.name===R.raised.name).sum-R.raised.was)*12,R.raised.perYear); eq('exchange',Math.round(R.exchange.lost/R.exchange.turned*1000)/10,R.exchange.percent);
if([...R.much.map(x=>x.key),...R.fresh,...Object.keys(R.normal),'home','subs'].sort().join()!==s.categories.map(x=>x.key).sort().join()){bad++;console.log('BAD every category needs one word in the review')}
for(const l of D.budget.limits) if(!C(l.key)){bad++;console.log('BAD budget',l.key)} eq('budget days',D.budget.days-D.budget.day,s.budget.daysLeft);
const {mealPortion}=await import('../ideas/portion.mjs'), po=mealPortion({norms:{protein:PR,fat:F,carbs:C0},weightKg:p0.weight,heightCm:p0.height,ageYears:p0.age}); ['protein','fat','carbs'].forEach((k,i)=>{eq('portion '+k,po.main[k],D.portion.meal[i]);eq('portion of a snack '+k,po.snack[k],D.portion.snack[i])}); eq('portion from',po.range.from,D.portion.from); eq('portion to',po.range.to,D.portion.to);
for(const [k,list] of Object.entries(D.usual)) for(const u of list){const i=all.find(x=>x.name===u.name&&x.amount.includes(u.g+' ')); if(i){eq('usual '+u.name,Math.round(u.kcal*u.g/100),i.kcal);eq('usual P '+u.name,r1(u.p*u.g/100),i.p)}}
const W=D.stats.weeks; ['breakfast','lunch','snack','dinner'].forEach((k,i)=>{const y=D.yesterday[k]; eq('yesterday '+k,sum(y.map(x=>x.kcal)),W[0].days[1][2][i]); for(const x of y) if(Math.abs(x.p*4+x.f*9+x.c*4-x.kcal)>12){bad++;console.log('BAD yesterday',x.name,x.p*4+x.f*9+x.c*4,x.kcal)}}); for(const w of W){const a=sum(w.days.map(x=>sum(x[2])))/w.days.length, b=w.macros[0]*4+w.macros[1]*9+w.macros[2]*4; if(Math.abs(a-b)>12){bad++;console.log('BAD macros of the week',w.name,a,b)}}
eq('stats today',sum(W[0].days.at(-1)[2]),d.eaten); eq('stats weight',D.stats.weight.now,p0.weight); eq('stats burn',D.stats.burn.formula,p0.base[1].value);
// the first day of January: «Разбор трат» shows the finished December
vm.runInNewContext(fs.readFileSync(new URL('../mock/states.js', import.meta.url),'utf8'),ctx); ctx.window.applyState('morning'); const J=D.spending, Q=D.review, full=sum(Q.categories.map(c=>c.sum)), nov=J.months.at(-2).spent;
eq('December whole',full,J.months.at(-1).spent); eq('December change',Math.round((full-nov)/nov*100),Q.change.percent); eq('December could',Math.floor(sum(Q.much.map(x=>x.now-x.top))/100)*100,Q.could); for(const x of Q.much){const y=Q.categories.find(z=>z.key===x.key);eq('December '+x.key,x.now,y.sum);eq('December count '+x.key,x.count,y.count)}
eq('January average',J.average.spent,Math.round(sum(J.months.map(x=>x.spent))/J.months.length));
console.log(bad?`\n${bad} BAD`:'\nall sums agree');
