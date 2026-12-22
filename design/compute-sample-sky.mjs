// Sample sky for the design screens: Turin, 22 December 2026.
// Run beside hyg.csv (HYG 4.1), ngc.csv and add.csv (OpenNGC), lines.json (d3-celestial), with astronomy-engine installed.
import * as A from 'astronomy-engine';import fs from 'fs';
const obs=new A.Observer(45.0703,7.6869,260);const T=h=>new Date(Date.UTC(2026,11,22,h-1,0)+0);const at=(h)=>new Date(Date.UTC(2026,11,22)+(h-1)*3600e3);
const hor=(ra,dec,d)=>{const h=A.Horizon(d,obs,ra,dec,'normal');return[h.azimuth,h.altitude]};
// skyline as seen from the balcony: [azimuth, blocked below altitude]
export const sky=[[75,34],[92,34],[92,22],[104,22],[104,15],[118,15],[118,17],[150,17],[150,13],[166,13],[166,27],[180,27],[180,41],[195,41]];
const floor=az=>{for(let i=0;i<sky.length-1;i+=2)if(az>=sky[i][0]&&az<=sky[i+1][0])return sky[i][1];return 90};const ROOF=64;
const vis=(a)=>a[0]>=75&&a[0]<=195&&a[1]>floor(a[0])&&a[1]<ROOF;
const csv=f=>{const L=fs.readFileSync(f,'utf8').trim().split('\n').map(l=>l.replace(/\r/,'').split(';'));const H=L.shift();return L.map(l=>Object.fromEntries(H.map((h,i)=>[h,l[i]])))};
const N=[...csv('ngc.csv'),...csv('add.csv')];const sx=s=>{const m=s.split(':').map(Number);const g=s[0]=='-'?-1:1;return g*(Math.abs(m[0])+m[1]/60+m[2]/3600)};
const want={Mel022:'Pleiades (M45)',C041:'Hyades',NGC1976:'Orion Nebula (M42)',NGC2168:'M35',NGC2287:'M41',NGC2632:'Beehive (M44)',NGC2099:'M37',NGC1960:'M36',NGC1912:'M38',NGC0224:'Andromeda Galaxy (M31)',NGC1039:'M34',NGC0869:'Double Cluster',NGC2422:'M47',NGC2264:'Christmas Tree Cluster',NGC1981:'NGC 1981',NGC2244:'NGC 2244',NGC1647:'NGC 1647',NGC1746:'NGC 1746',NGC1952:'Crab Nebula (M1)'};
const O=[];for(const[k,n]of Object.entries(want)){const r=N.find(x=>x.Name==k);if(!r){console.log('missing',k);continue}O.push({id:k,n,mag:r['V-Mag']||r['B-Mag'],size:r.MajAx,type:r.Type,pos:()=>[sx(r.RA),sx(r.Dec)]})}
for(const b of['Moon','Saturn','Jupiter','Mars','Uranus'])O.push({id:b,n:b,type:'P',mag:A.Illumination(b,at(20)).mag.toFixed(1),pos:d=>{const e=A.Equator(b,d,obs,true,true);return[e.ra,e.dec]}});
const fm=h=>{const m=Math.round(h*60);return String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0')};
console.log('moon lit',A.Illumination('Moon',at(20)).phase_fraction,'sunset',A.SearchRiseSet('Sun',obs,-1,at(12),1).date.toISOString(),'dark',A.SearchAltitude('Sun',obs,-1,at(12),1,-12).date.toISOString());
const out=[];for(const o of O){let runs=[],cur=null;for(let h=17.5;h<=24.001;h+=1/12){const p=o.pos(at(h)),a=hor(p[0],p[1],at(h)),v=vis(a);if(v){cur??={from:h};cur.to=h}else if(cur){runs.push(cur);cur=null}}if(cur)runs.push(cur);const p=o.pos(at(21)),a=hor(...p,at(21));out.push({id:o.id,name:o.n,mag:o.mag,size:o.size,az:+a[0].toFixed(1),alt:+a[1].toFixed(1),runs:runs.map(r=>[fm(r.from),fm(r.to)])});console.log(o.n.padEnd(26),o.type,'mag',o.mag,'size',o.size,'| 21:00 az',a[0].toFixed(0),'alt',a[1].toFixed(0),'|',runs.map(r=>fm(r.from)+'-'+fm(r.to)).join(', ')||'never')}
const HL=fs.readFileSync('hyg.csv','utf8').trim().split('\n');const sp=l=>l.replace(/\r/,'').split(',').map(x=>x.replace(/"/g,''));const HH=sp(HL[0]),ix=n=>HH.indexOf(n);const stars=[];for(const l of HL.slice(1)){const c=sp(l),m=+c[ix('mag')];if(m>5||m<-10)continue;const a=hor(+c[ix('ra')],+c[ix('dec')],at(21));if(a[0]>70&&a[0]<200&&a[1]>5&&a[1]<72)stars.push([+a[0].toFixed(2),+a[1].toFixed(2),m,+(+c[ix('ci')]||0).toFixed(2),c[ix('proper')]])}
const L=[];for(const f of JSON.parse(fs.readFileSync('lines.json')).features)for(const s of f.geometry.coordinates){const q=s.map(([r,d])=>hor(((r+360)%360)/15,d,at(21)));if(q.every(a=>a[0]>60&&a[0]<210&&a[1]>3&&a[1]<80))L.push({c:f.id,p:q.map(a=>a.map(v=>+v.toFixed(2)))})}
console.log('stars',stars.length,'lines',L.length,stars.filter(s=>s[4]&&s[2]<2).map(s=>s[4]+' '+s[0]+'/'+s[1]).join(', '));
fs.writeFileSync('sky.json',JSON.stringify({sky,ROOF,stars,lines:L,objects:out}));
// tracks across the evening for the plan's objects, every 10 minutes
const tr={};for(const o of O){tr[o.id]=[];for(let h=17.5;h<=24.001;h+=1/6){const p=o.pos(at(h)),a=hor(...p,at(h));tr[o.id].push([+h.toFixed(3),+a[0].toFixed(1),+a[1].toFixed(1)])}}
const J=JSON.parse(fs.readFileSync('sky.json'));J.tracks=tr;fs.writeFileSync('sky.json',JSON.stringify(J));
// real star fields, 6.5 degrees wide (10x50 binoculars), stars to magnitude 8.5
const best={Saturn:18.5,Mel022:19,Moon:19.75,C041:20.5,NGC1976:21.5};const F={};const cc=HL.slice(1).map(sp);
for(const[id,h]of Object.entries(best)){const o=O.find(x=>x.id==id),[ra,dec]=o.pos(at(h)),a=hor(ra,dec,at(h));const fs_=[];
 for(const c of cc){const m=+c[ix('mag')];if(m>8.5||m<-10)continue;const d2=+c[ix('dec')],dx=(((+c[ix('ra')])-ra)*15)*Math.cos(dec*Math.PI/180),dy=d2-dec;if(Math.hypot(dx,dy)<3.35)fs_.push([+(-dx).toFixed(3),+dy.toFixed(3),m,+(+c[ix('ci')]||0).toFixed(2)])}
 F[id]={h,az:+a[0].toFixed(0),alt:+a[1].toFixed(0),s:fs_.sort((p,q)=>p[2]-q[2])};console.log('BEST',id,h,a.map(v=>v.toFixed(0)),fs_.length,'stars, brightest',fs_.slice(0,3).map(x=>x[2]))}
const J2=JSON.parse(fs.readFileSync('sky.json'));J2.fields=F;const js='window.SKY='+JSON.stringify(J2);fs.writeFileSync('sky.js',js);console.log(js.length);
for(const[n,a,b]of[['Moon','NGC1976',21.5],['Moon','Mel022',19],['Moon','C041',20.5]]){const p=O.find(x=>x.id==a).pos(at(b)),q=O.find(x=>x.id==b||x.id==a).pos(at(b)),m=O.find(x=>x.id=='Moon').pos(at(b));const r=Math.PI/180;const s=Math.acos(Math.sin(p[1]*r)*Math.sin(m[1]*r)+Math.cos(p[1]*r)*Math.cos(m[1]*r)*Math.cos((p[0]-m[0])*15*r))/r;console.log('Moon to',a,s.toFixed(0),'deg')}
