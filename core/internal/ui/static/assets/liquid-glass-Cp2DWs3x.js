import{j as w,r as N,a as Xn}from"./react-DxdQDRP7.js";import{B as Br,S as _r,a as Dr,T as zr,b as Nr,c as $r,d as Or,e as Ir,t as Ys,f as Ur,g as Wr,h as Xr,i as Gn,j as Gr,_ as Hr,k as jr,D as qr,l as Yr,m as Vr,n as Kr,o as Zr,p as Jr,A as Qr,q as ei,r as ti,s as ai,u as oi,v as si,w as ni,x as ri,C as ii,M as li,y as Vs,z as ci,E as ui,F as di}from"./uisdk-HiZ4vRey.js";const hi=["TopLeft","TopRight","BottomRight","BottomLeft"];function fi(t,e,a){const n=t.borderRadius;if(n&&!n.includes("%")&&!n.includes(" ")&&!n.includes("/"))return Math.min(parseFloat(n)||0,e/2,a/2);const o=t.borderTopLeftRadius;return!o.includes("%")&&!o.includes(" ")&&o===t.borderTopRightRadius&&o===t.borderBottomRightRadius&&o===t.borderBottomLeftRadius?Math.min(parseFloat(o)||0,e/2,a/2):hi.map(s=>{const[r="0",c=r]=t[`border${s}Radius`].split(" ");return{x:Math.max(0,no(r,e)),y:Math.max(0,no(c,a))}})}const Hn=t=>typeof t=="number"?t>0:t.some(e=>e.x>0&&e.y>0),pi=(t,e)=>typeof t=="number"?Math.max(0,t-e):t.map(a=>({x:Math.max(0,a.x-e),y:Math.max(0,a.y-e)})),Ao=t=>!!t&&t!=="transparent"&&!/rgba\(.*,\s*0\)$/.test(t)&&!/\/\s*0\)$/.test(t);function Ia(t,e){const a=[];let n=0,o=0;for(let s=0;s<t.length;s++){const r=t[s];r==="("?n++:r===")"?n--:r===e&&n===0&&(a.push(t.slice(o,s)),o=s+1)}return a.push(t.slice(o)),a.map(s=>s.trim()).filter(Boolean)}const no=(t,e)=>t.endsWith("%")?e*parseFloat(t)/100:parseFloat(t)||0;function io(t,e){if(!t)return e/2;const a=/^calc\(([-\d.]+)% ([+-]) ([\d.]+)px\)$/.exec(t);return a?e*Number(a[1])/100+(a[2]==="-"?-1:1)*Number(a[3]):/^-?[\d.]/.test(t)?no(t,e):t==="left"||t==="top"?0:t==="right"||t==="bottom"?e:e/2}function Bs(t,e,a){let[n,o,s,r]=Ia(t," ");return r?[n==="right"?e-io(o,e):io(o,e),s==="bottom"?a-io(r,a):io(r,a)]:((n==="top"||n==="bottom"||o==="left"||o==="right")&&([n,o]=[o,n]),[io(n,e),io(o,a)])}const Ks=new WeakMap;function go(t,e=""){const a=Ks.get(t);if(a&&a.key===e)return a.ok;let n=!1;try{const o=document.createElement("canvas");o.width=o.height=1;const s=o.getContext("2d",{willReadFrequently:!0});s&&(s.drawImage(t,0,0,1,1),s.getImageData(0,0,1,1),n=!0)}catch{}return Ks.set(t,{key:e,ok:n}),n}const cs=new WeakMap;function _s(t,e){if(t.complete)return t.naturalWidth>0;if(!e)return!1;let a=cs.get(t);if(!a){const n=a=new Set;cs.set(t,n),t.addEventListener("load",()=>{cs.delete(t),n.forEach(o=>o())},{once:!0})}return a.add(e),!1}const mi=t=>{try{const e=new URL(t,location.href);return e.protocol==="data:"||e.protocol==="blob:"||e.origin===location.origin}catch{return!1}},$o=new Map;function jn(t){let e=$o.get(t);return e||($o.size>200&&$o.clear(),e=new Image,mi(t)||(e.crossOrigin="anonymous"),e.decoding="async",e.src=t,$o.set(t,e)),e}function Zs(t,e,a,n,o,s,r){const c=r.objectFit;let u=o.w,i=o.h;if(c!=="fill"){const g=Math.min(o.w/a,o.h/n),M=c==="cover"?Math.max(o.w/a,o.h/n):c==="none"?1:c==="scale-down"?Math.min(1,g):g;u=a*M,i=n*M}const[d,p]=Bs(r.objectPosition,o.w-u,o.h-i),m=Hn(s)||u>o.w+.5||i>o.h+.5;m&&(t.save(),t.beginPath(),t.roundRect(o.x,o.y,o.w,o.h,s),t.clip()),t.drawImage(e,o.x+d,o.y+p,u,i),m&&t.restore()}const Js=new WeakMap;let Qs=!1;function gi(t,e,a,n,o,s){if(Qs)return;const r=`${a}|${s}|${Math.round(n.w)}x${Math.round(n.h)}`;let c=Js.get(e);if(!c||c.key!==r){const u=e.cloneNode(!0),i=[e,...e.querySelectorAll("*")],d=[u,...u.querySelectorAll("*")];i.forEach((m,g)=>{const M=getComputedStyle(m),$=d[g];$.removeAttribute("class"),$.style.fill=M.fill,$.style.stroke=M.stroke,$.style.animation="none"}),u.setAttribute("xmlns","http://www.w3.org/2000/svg"),u.setAttribute("width",String(n.w)),u.setAttribute("height",String(n.h)),u.style.color=a;const p=new Image;p.src=`data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(u))}`,c={key:r,image:p},Js.set(e,c)}_s(c.image,o)&&(go(c.image)?t.drawImage(c.image,n.x,n.y,n.w,n.h):Qs=!0)}function en(t,e){const a=[];for(const n of t){const o=Ia(n," "),s=[];for(;o.length&&/^-?[\d.]+(%|px)$/.test(o[o.length-1]);)s.unshift(o.pop());if(!o.length)continue;const r=o.join(" ").replace(/currentcolor/gi,e);s.length||a.push({color:r,at:null,px:!1});for(const c of s)a.push({color:r,at:parseFloat(c),px:c.endsWith("px")})}return a.length>1?a:null}function qn(t,e){const a=/^url\((['"]?)(.*)\1\)$/.exec(t);if(a)return{kind:"url",src:a[2]};const n=/^(repeating-)?(linear|radial)-gradient\(([\s\S]*)\)$/.exec(t);if(!n)return null;const o=!!n[1],s=Ia(n[3],","),r=s[0]??"",c=r.replace(/\bin\s+[\w-]+(\s+\w+\s+hue)?/i,"").trim(),u=c===""&&r!=="";if(n[2]==="linear"){let M=Math.PI,$="",R=u;if(/^to\s/.test(c)){const x=/top/.test(c)?"t":/bottom/.test(c)?"b":"",S=/left/.test(c)?"l":/right/.test(c)?"r":"";x&&S?$=x+S:M={t:0,r:Math.PI/2,b:Math.PI,l:Math.PI*1.5}[x||S]??Math.PI,R=!0}else if(/^-?[\d.]+(deg|grad|rad|turn)$/.test(c)){const x=parseFloat(c);M=c.endsWith("turn")?x*Math.PI*2:c.endsWith("grad")?x*Math.PI/200:c.endsWith("rad")?x:x*Math.PI/180,R=!0}const T=en(R?s.slice(1):s,e);return T&&{kind:"linear",repeating:o,stops:T,angle:M,corner:$}}const i=u||/^(circle|ellipse|closest-|farthest-|at\s|-?[\d.]+(px|%))/.test(c),[d="",p="center"]=i?c.split(/\s*\bat\s+/):[],m=d.match(/-?[\d.]+(px|%)/g)??[],g=en(i?s.slice(1):s,e);return g&&{kind:"radial",repeating:o,stops:g,circle:/circle/.test(d)||m.length===1,extent:/(closest|farthest)-(side|corner)/.exec(d)?.[0]??"farthest-corner",size:m,at:p}}const Oo=new Map;function xi(t){const e=t.backgroundImage,a=/currentcolor/i.test(e)?`${e}|${t.color}`:e;let n=Oo.get(a);return n||(Oo.size>300&&Oo.clear(),n=Ia(e,",").map(o=>qn(o,t.color)),Oo.set(a,n)),n}function tn(t){const e=/^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)/.exec(t);if(e)return`rgba(${e[1]}, ${e[2]}, ${e[3]}, 0)`;const a=/^([a-z-]+\([^/)]+?)\s*(\/[^)]*)?\)$/.exec(t);return a?`${a[1]} / 0)`:t}function an(t,e,a,n=1){const o=t.map(d=>d.at===null?null:d.px?d.at/Math.max(e,1e-6):d.at/100);o[0]===null&&(o[0]=0),o[o.length-1]===null&&(o[o.length-1]=1);for(let d=1;d<o.length;d++){if(o[d]===null){let p=d;for(;o[p]===null;)p++;const m=o[d-1],g=Math.max(o[p],m);for(let M=d;M<p;M++)o[M]=m+(g-m)*(M-d+1)/(p-d+1)}o[d]=Math.max(o[d],o[d-1])}let s=[];t.forEach((d,p)=>{const m=o[p],g=t[p-1],M=t[p+1],$=!Ao(d.color),R=$&&!!g&&Ao(g.color),T=$&&!!M&&Ao(M.color);R&&s.push([m,tn(g.color)]),T&&s.push([m,tn(M.color)]),!R&&!T&&s.push([m,d.color])});let r=s[0][0],c=s[s.length-1][0];const u=c-r;if(a&&u>1e-4){const d=Math.floor(-r/u),p=Math.ceil((n-r)/u)-d;if(p>200)return null;const m=s;s=[];for(let g=d;g<d+p;g++)for(const[M,$]of m)s.push([M+g*u,$]);r+=d*u,c=r+p*u}const i=Math.max(c-r,.02/Math.max(e,1e-6));return{from:r,to:r+i,stops:s.map(([d,p])=>[Math.min(1,Math.max(0,(d-r)/i)),p])}}function Yn(t,e,a,n){if(e.kind==="linear"){let M=e.angle;if(e.corner){const W=Math.atan2(n,a);M={tr:W,br:Math.PI-W,bl:Math.PI+W,tl:-W}[e.corner]??W}const $=Math.sin(M),R=Math.cos(M),T=Math.abs(a*$)+Math.abs(n*R),x=an(e.stops,T,e.repeating);if(!x)return;const S=W=>a/2+$*T*(W-.5),L=W=>n/2-R*T*(W-.5),v=t.createLinearGradient(S(x.from),L(x.from),S(x.to),L(x.to));for(const[W,K]of x.stops)v.addColorStop(W,K);t.fillStyle=v,t.fillRect(0,0,a,n);return}const[o,s]=Bs(e.at,a,n),r=[Math.abs(o),Math.abs(a-o)],c=[Math.abs(s),Math.abs(n-s)],u=e.extent.startsWith("closest")?Math.min:Math.max;let i=u(...r),d=u(...c);if(e.size.length?(i=no(e.size[0],a),d=e.size[1]?no(e.size[1],n):i):e.circle?i=d=e.extent.endsWith("corner")?Math.hypot(i,d):u(i,d):e.extent.endsWith("corner")&&(i*=Math.SQRT2,d*=Math.SQRT2),i<.01||d<.01)return;const p=an(e.stops,i,e.repeating,Math.hypot(Math.max(...r)/i,Math.max(...c)/d));if(!p)return;const m=Math.max(0,i*p.from),g=t.createRadialGradient(0,0,m,0,0,Math.max(i*p.to,m+.001));for(const[M,$]of p.stops)g.addColorStop(M,$);t.save(),t.translate(o,s),t.scale(1,d/i),t.fillStyle=g,t.fillRect(-o,-s*i/d,a,n*i/d),t.restore()}function vi(t,e,a,n,o){const s=xi(e),r=Ia(e.backgroundSize,","),c=Ia(e.backgroundPosition,","),u=Ia(e.backgroundRepeat,",");for(let i=s.length-1;i>=0;i--){const d=s[i];if(!d)continue;let p=null,m=a.w,g=a.h;if(d.kind==="url"){if(p=jn(d.src),!_s(p,o)||!go(p))continue;m=p.naturalWidth,g=p.naturalHeight}const M=r[i%r.length]??"auto";if(M==="cover"||M==="contain"){const D=(M==="cover"?Math.max:Math.min)(a.w/m,a.h/g);m*=D,g*=D}else{const[D="auto",k="auto"]=Ia(M," "),P=m/g;D!=="auto"&&(m=no(D,a.w)),k!=="auto"&&(g=no(k,a.h)),p&&D!=="auto"&&k==="auto"&&(g=m/P),p&&D==="auto"&&k!=="auto"&&(m=g*P)}if(!(m>=.5&&g>=.5))continue;const[$,R]=Bs(c[i%c.length]??"0% 0%",a.w-m,a.h-g),T=u[i%u.length]??"repeat",[x,S=x]=T.split(" "),L=T!=="repeat-y"&&x!=="no-repeat",v=T!=="repeat-x"&&S!=="no-repeat",W=a.x+$,K=a.y+R,de=L?Math.floor((n.x-W)/m):0,ne=L?Math.floor((n.x+n.w-W-.01)/m):0,pe=v?Math.floor((n.y-K)/g):0,b=v?Math.floor((n.y+n.h-K-.01)/g):0;if(!((ne-de+1)*(b-pe+1)>400))try{for(let D=pe;D<=b;D++)for(let k=de;k<=ne;k++)t.save(),t.translate(W+k*m,K+D*g),p?t.drawImage(p,0,0,m,g):Yn(t,d,m,g),t.restore()}catch{t.restore()}}}function bi(t,e,a,n,o,s,r,c){const u=e.textContent??"";let i=u.replace(/\s+/g," ").trim();if(!i)return;c.selectNodeContents(e);const d=[...c.getClientRects()].filter(S=>S.width>.5);if(!d.some(r))return;const p=a.textTransform;p==="uppercase"?i=i.toLocaleUpperCase(s):p==="lowercase"?i=i.toLocaleLowerCase(s):p==="capitalize"&&(i=i.replace(/(^|\s)(\S)/g,(S,L,v)=>L+v.toUpperCase()));const m=a.direction==="rtl";t.font=`${a.fontStyle} ${a.fontWeight} ${a.fontSize} ${a.fontFamily}`,"letterSpacing"in t&&(t.letterSpacing=a.letterSpacing==="normal"?"0px":a.letterSpacing),t.direction=m?"rtl":"ltr",t.textAlign="left",t.fillStyle=a.color,t.textBaseline="alphabetic";const g=t.measureText("Hgİş"),M=g.fontBoundingBoxAscent,$=g.fontBoundingBoxDescent,R=t.measureText(" ").width,T=i.split(" ");let x=0;d.forEach((S,L)=>{let v="";if(L===d.length-1)v=T.slice(x).join(" ");else for(;x<T.length;){const de=v?`${v} ${T[x]}`:T[x];if(v&&t.measureText(de).width>S.width+1)break;v=de,x++}if(!v||!r(S))return;const W=L===0&&!m&&/^\s/.test(u)&&S.width-t.measureText(v).width>R*.5?R:0,K=S.top-o+(S.height-(M+$))/2+M;t.fillText(v,S.left-n+W,K)})}let Oa;function wi(t,e,a,n){const o=t.getTransform(),s=o.a,r=o.d,c=Math.max(0,Math.floor(e.x*s+o.e)),u=Math.max(0,Math.floor(e.y*r+o.f)),i=Math.min(t.canvas.width,Math.ceil((e.x+e.w)*s+o.e))-c,d=Math.min(t.canvas.height,Math.ceil((e.y+e.h)*r+o.f))-u;if(i<1||d<1)return;const p=Math.ceil(n*s*3);Oa??=document.createElement("canvas"),Oa.width=i+2*p,Oa.height=d+2*p;const m=Oa.getContext("2d");m&&(m.imageSmoothingEnabled=!1,m.drawImage(t.canvas,c,u,i,d,p,p,i,d),m.drawImage(Oa,p,p,1,d,0,p,p,d),m.drawImage(Oa,p+i-1,p,1,d,p+i,p,p,d),m.drawImage(Oa,0,p,i+2*p,1,0,0,i+2*p,p),m.drawImage(Oa,0,p+d-1,i+2*p,1,0,p+d,i+2*p,p),t.save(),t.beginPath(),t.roundRect(e.x,e.y,e.w,e.h,a),t.clip(),t.setTransform(1,0,0,1,0,0),t.globalAlpha=1,t.clearRect(c,u,i,d),t.filter=`blur(${n*s}px)`,t.drawImage(Oa,c-p,u-p),t.restore())}function yi(t,e){const a=t.maskImage||t.webkitMaskImage;if(!a||a==="none"||!a.includes("gradient(")||Ia(a,",").length!==1)return null;const n=t.maskSize||"auto",o=t.maskPosition||"0% 0%";if(n!=="auto"&&n!=="auto auto"||!/^(0%|0px) (0%|0px)$/.test(o))return null;const r=/gradient\(\s*(to\s+(left|right)\s*,|(90|270|-90)deg)/.test(a)?e.w:e.h,c=a.replace(/calc\(\s*(-?[\d.]+)%\s*([+-])\s*([\d.]+)px\s*\)/g,(i,d,p,m)=>`${r*Number(d)/100+(p==="-"?-1:1)*Number(m)}px`);if(c.includes("calc("))return null;const u=qn(c,t.color);return u&&u.kind!=="url"?u:null}const Mi=[];let us=0;function Ei(t,e,a,n){const o=t.getTransform(),s=Math.max(0,Math.floor(e.x*o.a+o.e)),r=Math.max(0,Math.floor(e.y*o.d+o.f)),c=Math.min(t.canvas.width,Math.ceil((e.x+e.w)*o.a+o.e))-s,u=Math.min(t.canvas.height,Math.ceil((e.y+e.h)*o.d+o.f))-r;if(c<1||u<1)return;const i=Mi[us]??=[document.createElement("canvas"),document.createElement("canvas")],d=i.map(g=>(g.width=c,g.height=u,g.getContext("2d"))),[p,m]=d;if(!p||!m)return void n();p.drawImage(t.canvas,s,r,c,u,0,0,c,u),t.save(),t.beginPath(),t.rect(e.x,e.y,e.w,e.h),t.clip(),us++;try{n()}finally{us--,t.restore()}m.drawImage(t.canvas,s,r,c,u,0,0,c,u);try{for(const[g,M]of[[p,"destination-out"],[m,"destination-in"]])g.globalCompositeOperation=M,g.setTransform(o.a,0,0,o.d,o.e-s+e.x*o.a,o.f-r+e.y*o.d),Yn(g,a,e.w,e.h),g.setTransform(1,0,0,1,0,0),g.globalCompositeOperation="source-over"}catch{return}t.save(),t.setTransform(1,0,0,1,0,0),t.globalAlpha=1,t.filter="none",t.clearRect(s,r,c,u),t.drawImage(i[0],s,r),t.globalCompositeOperation="lighter",t.drawImage(i[1],s,r),t.restore()}function Ti(t,e){const a=t.position!=="static",n=(a||e)&&t.zIndex!=="auto"&&parseInt(t.zIndex,10)||0;return n?[n<0?0:3,n]:[a||t.opacity!=="1"||t.transform!=="none"||t.filter!=="none"||t.isolation==="isolate"||(t.backdropFilter||"none")!=="none"?2:1,0]}function Si(t,e){if(!t||t==="none")return null;const a=/^path\((?:[a-z-]+\s*,\s*)?["'](.*)["']\)$/s.exec(t);if(a){const $=new Path2D;return $.addPath(new Path2D(a[1]),new DOMMatrix().translate(e.x,e.y)),$}const n=/^inset\((.*)\)$/s.exec(t);if(!n)return null;const[o,s=""]=n[1].split(/\s+round\s+/),r=($,R)=>$.endsWith("%")?parseFloat($)/100*R:parseFloat($)||0,c=o.trim().split(/\s+/),u=r(c[0],e.h),i=r(c[1]??c[0],e.w),d=r(c[2]??c[0],e.h),p=r(c[3]??c[1]??c[0],e.w),m=Math.max(0,e.w-p-i),g=Math.max(0,e.h-u-d),M=new Path2D;return M.roundRect(e.x+p,e.y+u,m,g,Math.min(s?r(s.trim().split(/\s+/)[0],Math.min(m,g)):0,m/2,g/2)),M}const Ri=["Top","Right","Bottom","Left"],lo=(t,e)=>[2*t[0]-e[0],2*t[1]-e[1]],on=t=>t.width<=0||t.height<=0||t.width<=1&&t.height<=1;let ds;function ki(t){if(ds?.of===t)return ds.is;let e;try{e=Intl.getCanonicalLocales(t)[0]}catch{}return ds={of:t,is:e},e}function _o(t,e,a){const{origin:n,region:o,pinnedIn:s,skip:r,onStale:c,cacheKey:u=document.documentElement.className,found:i}=a,d=n.left,p=n.top,m=[],g=x=>!o||x.right>o.left&&x.left<o.right&&x.bottom>o.top&&x.top<o.bottom,M=ki(document.documentElement.lang),$=document.createRange(),R=(x,S,L=!1,v=getComputedStyle(x),W)=>{if(r?.(x))return;const K=v.display;if(K==="none"||v.visibility==="hidden")return;const de=S*Number(v.opacity);if(de<.01)return;const ne=L||x===e?"":v.position;if(ne==="fixed"||ne==="sticky"){m.push({element:x,opacity:S}),i?.pinned.push(x);return}const pe=()=>{const P=/flex|grid/.test(K),_=[];if(v.contentVisibility==="hidden")return;const oe=x instanceof HTMLDetailsElement&&!x.open?x.querySelector(":scope > summary"):void 0;for(const B of x.childNodes){if(oe!==void 0&&B!==oe)continue;if(!(B instanceof Element)){_.push({node:B,childStyle:null,layer:1,z:0});continue}const j=getComputedStyle(B);let Y;const q=j.position;if(q!=="fixed"&&q!=="sticky"&&j.display!=="contents"&&(Y=B.getBoundingClientRect(),on(Y)||!g(Y)))continue;const[Xe,Me]=Ti(j,P);_.push({node:B,childStyle:j,layer:Xe,z:Me,rect:Y})}_.sort((B,j)=>B.layer-j.layer||B.z-j.z);for(const{node:B,childStyle:j,rect:Y}of _)j?R(B,de,!1,j,Y):B.nodeType===Node.TEXT_NODE&&(t.globalAlpha=de,bi(t,B,v,d,p,M,g,$))};if(K==="contents"){pe();return}const b=W??x.getBoundingClientRect();if(on(b)||!g(b))return;if(i){if(L)i.touched=!0;else if(!i.loose){const P=x.style;i.loose=v.animationName!=="none"||v.backgroundImage!=="none"&&v.backgroundAttachment.includes("fixed")||!!P&&!!(P.transform||P.translate||P.rotate||P.scale)}}const D={x:b.left-d,y:b.top-p,w:b.width,h:b.height},k=Si(v.clipPath,D);k&&(t.save(),t.clip(k));try{const P=yi(v,D);P?Ei(t,D,P,()=>T(x,v,b,D,de,pe)):T(x,v,b,D,de,pe)}finally{k&&t.restore()}},T=(x,S,L,v,W,K)=>{let de;const ne=()=>de??=fi(S,L.width,L.height),pe=/blur\(([\d.]+)px\)/.exec(S.backdropFilter);pe&&wi(t,v,ne(),Number(pe[1])),t.globalAlpha=W;const b=S.backgroundClip!=="text",D=b?S.backgroundColor:"";if(b&&Ao(D)&&(t.beginPath(),t.roundRect(v.x,v.y,v.w,v.h,ne()),t.fillStyle=D,t.fill()),b&&S.backgroundImage!=="none"){const P={...v};o&&(P.x=Math.max(v.x,o.left-d),P.y=Math.max(v.y,o.top-p),P.w=Math.min(v.x+v.w,o.right-d)-P.x,P.h=Math.min(v.y+v.h,o.bottom-p)-P.y);const _=S.backgroundAttachment.includes("fixed")?{x:-d,y:-p,w:innerWidth,h:innerHeight}:v;t.save(),t.beginPath(),t.roundRect(v.x,v.y,v.w,v.h,ne()),t.clip(),vi(t,S,_,P,c),t.restore()}if(S.borderWidth!=="0px"){const P=Ri.map(Me=>({width:parseFloat(S[`border${Me}Width`])||0,line:S[`border${Me}Style`],color:S[`border${Me}Color`]})),[_,oe,B,j]=P.map(Me=>Me.width),Y=P.every(Me=>Me.width===_&&Me.line===P[0].line&&Me.color===P[0].color),q=[[v.x,v.y],[v.x+v.w,v.y],[v.x+v.w,v.y+v.h],[v.x,v.y+v.h]],Xe=[[v.x+j,v.y+_],[v.x+v.w-oe,v.y+_],[v.x+v.w-oe,v.y+v.h-B],[v.x+j,v.y+v.h-B]];P.forEach(({width:Me,line:se,color:Ie},Ye)=>{if(!(!(Me>0)||se==="none"||!Ao(Ie)||Y&&Ye>0)){if(t.save(),t.beginPath(),Y)t.roundRect(v.x+Me/2,v.y+Me/2,v.w-Me,v.h-Me,pi(ne(),Me/2));else{const[Je,xe,Fe,Ce]=[q[Ye],q[(Ye+1)%4],Xe[(Ye+1)%4],Xe[Ye]];Hn(ne())&&(t.roundRect(v.x,v.y,v.w,v.h,ne()),t.clip(),t.beginPath());for(const[We,Dt]of[lo(Je,Ce),lo(xe,Fe),lo(Fe,xe),lo(Ce,Je)])t.lineTo(We,Dt);t.clip(),t.beginPath();const at=[(Je[0]+Ce[0])/2,(Je[1]+Ce[1])/2],Qe=[(xe[0]+Fe[0])/2,(xe[1]+Fe[1])/2];t.moveTo(...lo(at,Qe)),t.lineTo(...lo(Qe,at))}t.lineWidth=Me,t.strokeStyle=Ie,t.setLineDash(se==="dashed"?[4,3]:[]),t.stroke(),t.restore()}})}if(x instanceof SVGSVGElement){gi(t,x,S.color,v,c,u);return}if(x instanceof HTMLCanvasElement){x.width&&x.height&&go(x)&&t.drawImage(x,v.x,v.y,v.w,v.h);return}if(x instanceof HTMLImageElement){const P=x.currentSrc||x.src;if(!P)return;const _=x.complete&&x.naturalWidth&&go(x,P)?x:jn(P);_s(_,c)&&go(_,P)&&Zs(t,_,_.naturalWidth,_.naturalHeight,v,ne(),S);return}if(x instanceof HTMLVideoElement){x.readyState>=2&&x.videoWidth&&go(x,x.currentSrc)&&Zs(t,x,x.videoWidth,x.videoHeight,v,ne(),S);return}const k=x!==e&&S.overflow!=="visible"&&x!==document.body&&x!==document.documentElement;k&&(t.save(),t.beginPath(),t.roundRect(v.x,v.y,v.w,v.h,ne()),t.clip()),K(),k&&t.restore()};R(e,1);for(let x=0;x<m.length;x++){if(s){const S=m[x].element.getBoundingClientRect();if(!(S.right>s.left&&S.left<s.right&&S.bottom>s.top&&S.top<s.bottom))continue}R(m[x].element,m[x].opacity,!0)}t.globalAlpha=1}function Ds(t,e,a,n,o){_o(t,e,{...o,origin:a,region:{left:a.left-n,top:a.top-n,right:a.left+a.width+n,bottom:a.top+a.height+n}})}function pt(t,e,{omega:a,zeta:n},o){const s=t.x-e;if(n>.9995){const u=t.v+a*s,i=Math.exp(-a*o);t.x=e+(s+u*o)*i,t.v=(t.v-a*u*o)*i}else{const u=a*Math.sqrt(1-n*n),i=(t.v+n*a*s)/u,d=Math.exp(-n*a*o),p=Math.cos(u*o),m=Math.sin(u*o),g=(s*p+i*m)*d;t.x=e+g,t.v=d*u*(i*p-s*m)-n*a*g}const r=Math.max(1,Math.abs(e)),c=Math.abs(t.x-e)<5e-4*r&&Math.abs(t.v)<.005*r;return c&&(t.x=e,t.v=0),!c}const xo={amount:3.55,stack:3,select:.45,selectReach:1.6,selectSpread:1.2,selectLeave:.5,reach:1.65,spread:3,hold:.2,riseSpeed:60,fadeSpeed:5.5,spreadSpeed:5,cover:.9,coverUntil:.1,coverFadeSpeed:10,halo:.35},vt={line:1,band:.7,depth:.58,fall:1,soft:1,gain:1.8,dim:.65,under:.08,underFull:.24,reach:.55,reachMin:24,reachMax:96,near:.25,mid:.35,far:.4,bounce:.6,tint:1,fade:600},Qo={...xo,reach:.7,spread:.7,riseSpeed:24,coverUntil:.5},Ci={hold:.05,riseSpeed:90,fadeSpeed:11,spreadSpeed:10},As={...xo,stack:3.5,hold:.5},Ai={...Qo,stack:As.stack,hold:As.hold},ra={strength:.3,strengthDark:.16,press:1,size:.9,sizeMin:36,sizeMax:180,rise:.24,riseBounce:.2,fade:.42},ua={press:{omega:16,zeta:.6},hoverX:{omega:17,zeta:.42},hoverY:{omega:12,zeta:.34},dropletOut:{omega:5,zeta:.72},dropletIn:{omega:13,zeta:.7},budBody:{omega:9,zeta:.6},budOut:{omega:10.8,zeta:.75},budIn:{omega:31.46,zeta:1},slide:{omega:14,zeta:.75},drag:{omega:40,zeta:.999}},Gt={smallUntil:72,smallReach:4,smallReachPerPx:.15,reach:3,reachPerPx:.04,reachMax:10,resistance:.55,follow:.18,followPerPx:5e-4,release:.5,releaseBounce:.42,stretch:.5,stretchPerSpeed:7e-5,stretchPerDrift:5e-5,smallStretchMax:.2,stretchMax:.12,driftIn:12,driftOut:10},Ha={on:!0,reach:1.2,reachMin:2,reachMax:6,light:.07,lightFade:1};function Vn(t){return Math.min(Math.max(Ha.reach*t,Ha.reachMin),Math.max(Ha.reachMin,Ha.reachMax))}const Da={wait:.117,lead:.05,stagger:.02,from:.5,seed:.35,grown:.55,grownStep:.05,overshoot:.06,softness:.26},so=new WeakSet,To={stretch:{open:2.12,close:1.12},morph:{open:3.4,close:2.08},menu:{open:.4,close:.27}};let Fi="default";const Li=t=>t??Fi,Kn=`[data-glass-tempo=quick]{--glass-swap-time:.25s;--glass-swap-ease:cubic-bezier(0.23,1,0.32,1);--glass-letter-time:.25s;--glass-letter-ease:cubic-bezier(0.23,1,0.32,1)}
[data-glass-tempo=default]{--glass-swap-time:.38s;--glass-swap-ease:cubic-bezier(.2,.8,.2,1);--glass-letter-time:.4s;--glass-letter-ease:ease-out}`;function sn(t,e,a=.55){return e>0?Math.sign(t)*e*(1-1/(Math.abs(t)*a/e+1)):0}const Pi={weight:6,openSpeed:11,openDamping:1,closeSpeed:26,detachAt:.1,snapSpeed:5.6,neckSoftness:50,neckPull:11,kick:6,recoilSpeed:4,recoilDamping:1,triggerJolt:0,panelJolt:0,triggerSag:6,itemsAt:.85,itemsGap:.06,itemsFade:.22,smallNeckSoftness:14,smallEdgeFade:1,smallEdgeReach:.5,smallNeck:.6,smallNeckWide:1.2},st={openSpeed:30,openDamping:1,crossSpeed:16,crossDamping:.58,pinch:0,calmSpeed:12,closePace:1.7,labelOut:.02,contentFade:.75,labelBlur:0,contentBlur:5.5,zoom:1,seed:1,cornersFrom:.3,weight:8,kick:8,swingSpeed:17.5,swingDamping:.6,throw:80,openDelay:.1,drop:60,dropDelay:.2,dropSpeed:9,dropDamping:1,closeDelay:0,closeSoft:1,closeSpeed:14,closeFade:.12,closeGlowReach:1,frostFrom:0,frostTo:.05},yt={open:.94,openBounce:.18,close:.56,closeBounce:.1,reach:.43,reachBounce:.47,size:.33,sizeBounce:0,reachAcross:.54,reachAcrossBounce:.28,sizeAcross:.58,sizeAcrossBounce:.2,round:.5,roundFrom:.55,roundUntil:.85,labelFrom:.01,labelTo:.12,labelBlur:3,contentFrom:.3,contentTo:.7,closeFade:.12,contentBlur:8,contentZoom:.22,contentZoomFrom:.45,frostFrom:0,frostTo:.3},Re=(t,e,a)=>t+(e-t)*a,G=(t,e=0,a=1)=>Math.max(e,Math.min(a,t)),bt=(t,e,a)=>{const n=G((a-t)/(e-t));return n*n*(3-2*n)},to=(t,e,a)=>[Re(t[0],e[0],a),Re(t[1],e[1],a),Re(t[2],e[2],a)],Zn=t=>`rgb(${Math.round(t[0]*255)} ${Math.round(t[1]*255)} ${Math.round(t[2]*255)})`,Bi=t=>!!t&&t!=="transparent"&&!/rgba\(.*,\s*0\)$/.test(t)&&!/\/\s*0\)$/.test(t);function wo(t){for(let e=t;e;e=e.parentElement){const a=getComputedStyle(e).backgroundColor;if(Bi(a))return a}return getComputedStyle(document.documentElement).colorScheme.includes("dark")?"black":"white"}const Co=120,nn=["uDrops[0]","uDrops[1]","uDrops[2]","uDrops[3]"],_i=`#version 300 es
in vec2 a;
void main() { gl_Position = vec4(a, 0.0, 1.0); }
`,Di=`#version 300 es
precision highp float;
uniform sampler2D uWas, uNext;
uniform vec4 uMix;
out vec4 o;
void main() {
  vec2 st = gl_FragCoord.xy / vec2(textureSize(uNext, 0)) + uMix.xy;
  o = mix(textureLod(uWas, st, 0.0), texelFetch(uNext, ivec2(gl_FragCoord.xy), 0), uMix.z);
}
`,zi=`#version 300 es
precision highp float;
uniform vec2 uSize, uCenter, uHalf, uLightDir, uRoom;
uniform float uUnit, uDevicePx, uRadius, uBevel, uBodyX, uBand, uFieldRadius;
// The body's four corners, where they differ (GlassLens.corners): top left, top right, bottom
// right, bottom left. uCorners is their radius, uFieldCorners the radius the bend follows at each
// (as uRadius and uFieldRadius, which all four equal on every other glass).
uniform vec4 uCorners, uFieldCorners;
uniform vec3 uDrop;
// More droplets (GlassLens.droplets), four at most: centre, radius, bridge softness.
uniform vec4 uDrops[4];
uniform float uDropCount;
uniform vec4 uBlob;
uniform vec2 uBlobShape, uBlobNeck, uBlobFade;
uniform float uRim, uCaustic, uInner, uTopRefl, uTopBase, uRimWidth, uFresnel;
uniform float uShadow, uShadowSoft, uShadowOffset, uShadowFlush;
uniform float uLightMix, uEdgeClear;
uniform vec3 uSurface, uColor, uBorder;
uniform float uBorderWidth, uBorderAlpha;
// An outline (GlassLens.outline): its colour and opacity, and its width.
uniform vec4 uOutline;
uniform float uOutlineWidth;
uniform sampler2D uBack, uFront;
uniform float uTextured, uRefract, uMag, uDisp, uBlurCenter, uBlurEdge, uBlurShift, uFrost, uFrostBlur, uFrostMix;
uniform float uFrostEdge, uSaturation, uBendCurve, uEdgeBand;
uniform vec2 uRadial;
uniform vec4 uBezel;
uniform float uBezelShine;
uniform vec4 uGlow;
uniform vec2 uGlowHalo;
uniform float uGlowBlob;
uniform vec4 uLight;
uniform vec4 uBlobMat;
uniform vec4 uBlobLine;
uniform vec4 uBlobLook;
// The frost of large glass, worked out beforehand at a fraction of the size (FROST_PASS in the
// engine). uFrostPass.x: 0 = no such picture, the frost is worked out here as ever; 1 = this draw
// is that picture; 2 = this draw reads it. Then how many pixels one of its texels covers each
// way, and 1 / (that x the picture's size), to find a pixel in it.
uniform sampler2D uFrostPic;
uniform vec4 uFrostPass;
// How many halvings smaller the picture of the page was painted (BACK_SKIP in the engine): its
// mip levels are read that many lower.
uniform float uBackSkip;
uniform float uCssPx;
uniform sampler2D uAround;
uniform vec4 uAroundBox;
uniform float uAroundScale, uReach;
uniform vec4 uMirror, uSeen;
uniform vec2 uBounce;
uniform float uFall, uSoft;
uniform vec2 uUnder;
// The glass this one melts into (COHESION), up to four, in this glass's design units. uNear: centre
// (from the lens centre) and half size. uNearShape: corner radius, the radius its bend follows (as
// uFieldRadius), the bridge's softness, bevel. What the two share across the bridge: uNearTint
// (tint colour and how much of it covers clear glass, or the colour of tinted glass), uNearLine
// (rim line colour and opacity), uNearLook (bend, 1 = clear, rim line width, cursor light angle),
// uNearShade (shadow, its softness and offset, its design unit in this glass's), uNearMirror (as
// uMirror.z, uReach and uSoft, and how much it mirrors, × this glass's) and the light of a press,
// uNearGlow and uNearLight (as uGlow and uLight).
// uNearPair: 1 = that glass's canvas lies over this one's; how joined the two are (0 = apart, 1 =
// the bridge between them has some body: the light of a press on either fills both).
uniform float uNearCount;
uniform vec4 uNear[4], uNearShape[4], uNearTint[4], uNearLine[4], uNearLook[4], uNearShade[4], uNearMirror[4], uNearGlow[4], uNearLight[4];
uniform vec2 uNearPair[4];
// How far the light of a press runs into the glass it reaches before it has faded (× its half height).
uniform float uNearFade;
out vec4 outColor;

// design units -> texture uv (textures are uploaded flipped: top row at v = 1)
vec2 toUv(vec2 d) {
  vec2 q = d * uUnit;
  return clamp(vec2(q.x / uSize.x, 1.0 - q.y / uSize.y), vec2(0.0005), vec2(0.9995));
}
vec3 backdrop(vec2 st, float lod) {
  vec4 c = textureLod(uBack, st, max(lod - uBackSkip, 0.0));
  return c.rgb + (1.0 - c.a) * uSurface;
}
// What surrounds the glass (GlassLens.reflection), at a point of the canvas in design units and
// blurred over spread. Where the picture is empty, or there is none, it is the surface colour.
vec3 around(vec2 d, float spread) {
  vec2 st = clamp((d - uAroundBox.xy) / uAroundBox.zw, vec2(0.002), vec2(0.998));
  vec4 c = textureLod(uAround, vec2(st.x, 1.0 - st.y), log2(max(spread * uAroundScale, 1.0)));
  return c.rgb + (1.0 - c.a) * uSurface;
}
// Frosted glass: the backdrop under a gaussian blur of deviation sigma (design units),
// gathered from 32 taps on a golden-angle spiral out to 2.5 deviations. Each tap reads a
// mip about as wide as the gap between taps, so the frost stays smooth while the backdrop moves.
vec3 frosted(vec2 p, float sigma) {
  float lod = max(log2(sigma * 0.8 * uUnit) - 0.5, 0.0);
  vec3 sum = vec3(0.0);
  float total = 0.0;
  for (int i = 0; i < 32; i++) {
    float f = float(i) + 0.5;
    float r = sqrt(f / 32.0) * 2.5 * sigma;
    float a = f * 2.39996323;
    float w = exp(-0.5 * r * r / (sigma * sigma));
    sum += backdrop(toUv(p + r * vec2(cos(a), sin(a))), lod) * w;
    total += w;
  }
  return sum / total;
}
// The sharp bend: the backdrop at p pushed by bend, its colours split slightly.
vec3 bent(vec2 p, vec2 bend, float split, float lod) {
  return vec3(
    backdrop(toUv(p + bend * (1.0 + split)), lod).r,
    backdrop(toUv(p + bend), lod).g,
    backdrop(toUv(p + bend * (1.0 - split)), lod).b);
}
float roundRect(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
// The body: a rounded box with a radius of its own in each corner. (The four distances agree
// where the quadrants meet: away from a corner, a rounded box does not depend on its radius.)
float bodyRect(vec2 p, vec4 r) {
  return roundRect(p, uHalf, p.x < 0.0 ? (p.y < 0.0 ? r.x : r.w) : (p.y < 0.0 ? r.y : r.z));
}
float melt(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (a - b) / k, 0.0, 1.0);
  return mix(a, b, h) - k * h * (1.0 - h);
}
// The glass shape: a pill body, smoothly unioned with a separating droplet.
float bodyShape(vec2 p) {
  float body = bodyRect(p - vec2(uBodyX, 0.0), uCorners);
  if (uDrop.y > 0.0) {
    float d = length(p - vec2(uDrop.x, 0.0)) - uDrop.y;
    float k = max(uDrop.z, 1e-3);
    float h = clamp(0.5 + 0.5 * (d - body) / k, 0.0, 1.0);
    body = mix(d, body, h) - k * h * (1.0 - h);
  }
  // A row of droplets: each melts into the body and the droplets before it, so they leave as a chain.
  for (int i = 0; i < 4; i++) {
    if (float(i) >= uDropCount) break;
    body = melt(length(p - uDrops[i].xy) - uDrops[i].z, body, max(uDrops[i].w, 1e-3));
  }
  return body;
}
// ...and with the optional second box (uBlobShape.y = its bridge softness, 0 = none).
float blobSoft(vec2 p) {
  float k = uBlobShape.y;
  if (uBlobNeck.y > 0.0) {
    float n = (p.x - uBlobNeck.x) / uBlobNeck.y;
    // A peaked falloff: as the softness drops, the bridge thins into a thread before it breaks.
    k *= exp(0.2 - sqrt(n * n + 0.04));
  }
  // On a small body the bridge belongs to the side that faces the second box: towards the far
  // edge the softness fades out (uBlobFade: how much, and how far in), or it raises a ridge there.
  if (uBlobFade.x > 0.0) {
    float back = smoothstep(-uHalf.y, -uHalf.y + 2.0 * uHalf.y * max(uBlobFade.y, 0.01), p.y * sign(uBlob.y));
    k *= mix(1.0, back, uBlobFade.x);
  }
  return max(k, 1e-3);
}
// The glass's own shape: the body, its droplet and its blob.
float selfShape(vec2 p) {
  float s = bodyShape(p);
  if (uBlobShape.y <= 0.0) return s;
  return melt(roundRect(p - uBlob.xy, uBlob.zw, uBlobShape.x), s, blobSoft(p));
}
// A glass this one melts into (COHESION): a rounded box.
float nearBox(int i, vec2 p) {
  return roundRect(p - uNear[i].xy, uNear[i].zw, uNearShape[i].x);
}
// The shape: its own, melted into every glass within reach.
float shape(vec2 p) {
  float s = selfShape(p);
  for (int i = 0; i < 4; i++) {
    if (float(i) >= uNearCount) break;
    s = melt(nearBox(i, p), s, max(uNearShape[i].z, 1e-3));
  }
  return s;
}
// What casts the drop shadow: the body alone once a blob has a glass of its own.
float caster(vec2 p) {
  return uBlobShape.y > 0.0 && uBlobLine.z > 0.5 ? bodyShape(p) : shape(p);
}
// The body with corners at least as round as the bend is deep (see uBand in main).
float field(vec2 p) {
  float f = bodyRect(p - vec2(uBodyX, 0.0), uFieldCorners);
  if (uBlobShape.y > 0.0) f = melt(roundRect(p - uBlob.xy, uBlob.zw, uBlobShape.x), f, blobSoft(p));
  for (int i = 0; i < 4; i++) {
    if (float(i) >= uNearCount) break;
    f = melt(roundRect(p - uNear[i].xy, uNear[i].zw, uNearShape[i].y), f, max(uNearShape[i].z, 1e-3));
  }
  return f;
}
// The reference darkens linear colour; on sRGB values the same factor is k^(1/2.2).
float dim(float k) { return pow(clamp(k, 0.0, 1.0), 1.0 / 2.2); }
vec3 dim(vec3 k) { return pow(clamp(k, 0.0, 1.0), vec3(1.0 / 2.2)); }
float height(vec2 p, float bevel) {
  float t = pow(clamp(-shape(p) / bevel, 0.0, 1.0), 1.0 / 1.4);
  return sqrt(1.0 - (1.0 - t) * (1.0 - t));
}
// Radial bend (the SVG card's): towards the centre, strongest at the rim, fading over the
// half size. uRadial is the full bend per axis (design units); uEdgeBand / 0.35 = bendDepth.
float radialRatio(float d) {
  return clamp(1.0 - abs(d) / (min(uHalf.x, uHalf.y) * uEdgeBand / 0.35), 0.0, 1.0);
}
// d = shape(q): the caller has it already.
vec2 radialBend(vec2 q, float d) {
  vec2 c = q - vec2(uBodyX, 0.0);
  float k = pow(radialRatio(d), uBendCurve) * smoothstep(1.5 * uCssPx, -0.5 * uCssPx, d);
  return -c / max(length(c), 1e-4) * k * uRadial;
}
// Frost after the bend: every tap is bent on its own, and taps outside the glass are left
// out (the SVG filter saw nothing beyond the card), so the rim keeps its colour.
vec3 frostedRadial(vec2 q, float dq, float sigma) {
  float lod = max(log2(sigma * 0.8 * uUnit) - 0.5, 0.0);
  vec3 sum = vec3(0.0);
  float total = 0.0;
  for (int i = 0; i < 32; i++) {
    float f = float(i) + 0.5;
    float r = sqrt(f / 32.0) * 2.5 * sigma;
    float a = f * 2.39996323;
    vec2 t = q + r * vec2(cos(a), sin(a));
    // One shape per tap: it masks the tap and bends it.
    float dt = shape(t);
    float w = exp(-0.5 * r * r / (sigma * sigma)) * step(dt, 0.0);
    sum += backdrop(toUv(uCenter + t + radialBend(t, dt)), lod) * w;
    total += w;
  }
  return total > 1e-4 ? sum / total : backdrop(toUv(uCenter + q + radialBend(q, dq)), lod);
}
// How much of the frost this deep in the glass is read from the picture (0 = worked out here).
// Within four of the picture's texels of the rim it is worked out in full: it changes too fast
// there for a smaller picture. The picture fades in over the inner half of that band.
float frostDeep(float d) {
  if (uFrostPass.x < 1.5) return 0.0;
  float band = 4.0 * uFrostPass.y * uDevicePx;
  return 1.0 - smoothstep(-band, -0.5 * band, d);
}
vec3 frostPicture() {
  return texture(uFrostPic, gl_FragCoord.xy * uFrostPass.zw).rgb;
}

void main() {
  // The frost's own pass draws one texel for every uFrostPass.y pixels each way, and a little
  // past the rim, so that a pixel on the rim finds its neighbours in the picture.
  bool pre = uFrostPass.x > 0.5 && uFrostPass.x < 1.5;
  vec2 fc = pre ? gl_FragCoord.xy * uFrostPass.y : gl_FragCoord.xy;
  float frostReach = pre ? 1.0 + 2.0 * uFrostPass.y * uDevicePx : 1.0;
  vec2 px = vec2(fc.x, uSize.y - fc.y);
  vec2 local = px / uUnit - uCenter;
  float dist = shape(local);

  // Melted into other glass (COHESION), both canvases draw one body: each its own side of the line
  // where the two glasses are as near (side: how much nearer the nearest neighbour is here). What
  // the look depends on is shared across the bridge: a neighbour takes r / (1 + Σ r) of it, none
  // deep in this glass, half on that line, all of it deep in its own glass. Both canvases work out
  // the same values on the line, so it does not show. Without neighbours, each is this glass's own.
  float side = -1.0;
  float share = 1.0;
  float mine = dist;
  float nearTotal = 1.0;
  float nearT[4] = float[4](0.0, 0.0, 0.0, 0.0);
  float nearD[4] = float[4](0.0, 0.0, 0.0, 0.0);
  float scale = 1.0;
  float bevel = uBevel;
  float refract = uRefract;
  float blurShift = uBlurShift;
  float shadowAmount = uShadow;
  float shadowSoft = uShadowSoft;
  float shadowOffset = uShadowOffset;
  float ny = local.y / uHalf.y;
  float nx = (local.x - uBodyX) / uHalf.x;
  float ly = local.y;
  vec2 lightDir = uLightDir;
  vec3 lineColor = uBorder;
  float lineAlpha = step(1e-4, uBorderWidth) * uBorderAlpha;
  float lineWidth = uBorderWidth;
  vec3 mirrorShape = vec3(uMirror.z, uReach, uSoft);
  float glowNear = 0.0;
  float lightNear = 0.0;
  float ownLight = 1.0;
  if (uNearCount > 0.0) {
    mine = selfShape(local);
    float nearest = 1e9;
    float sumScale = 1.0;
    float sumBevel = uBevel;
    float sumRefract = uRefract;
    vec3 sumShadow = vec3(uShadow, uShadowSoft, uShadowOffset);
    vec3 sumPlace = vec3(ny, nx, ly);
    vec2 sumDir = uLightDir;
    vec3 sumLine = uBorder * lineAlpha;
    float sumAlpha = lineAlpha;
    float sumWidth = uBorderWidth * lineAlpha;
    vec3 sumMirror = mirrorShape;
    float apartAll = 0.0;
    float glowJoined = 0.0;
    float lightJoined = 0.0;
    for (int i = 0; i < 4; i++) {
      if (float(i) >= uNearCount) break;
      float d = nearBox(i, local);
      nearD[i] = d;
      nearest = min(nearest, d);
      // How far this point has gone over to the neighbour: 0 to 1 across the bridge's softness.
      float t = clamp(0.5 + (mine - d) / max(uNearShape[i].z, 1e-3), 0.0, 1.0);
      nearT[i] = t;
      float r = t / max(1.0 - t, 1e-4);
      nearTotal += r;
      vec4 n = uNear[i];
      sumScale += r * uNearShade[i].w;
      sumBevel += r * uNearShape[i].w;
      sumRefract += r * uNearLook[i].x;
      sumShadow += r * uNearShade[i].xyz;
      sumPlace += r * vec3((local.y - n.y) / n.w, (local.x - n.x) / n.z, local.y - n.y);
      sumDir += r * vec2(cos(uNearLook[i].w), sin(uNearLook[i].w));
      float a = uNearLine[i].w;
      sumLine += r * a * uNearLine[i].rgb;
      sumAlpha += r * a;
      sumWidth += r * a * uNearLook[i].z;
      sumMirror += r * uNearMirror[i].xyz;
      // The light of a press on either glass: shared like the rest while they are apart, and all of
      // it everywhere once they are joined, so it runs on through the whole body.
      // ...fading as it goes deeper into this glass from the line between them, as a reflection would.
      float join = uNearPair[i].y * exp(-max(d - mine, 0.0) / max(uHalf.y * uNearFade, 0.5));
      float apart = r * (1.0 - join);
      apartAll += apart;
      vec2 gd = (local - uNearGlow[i].xy) / max(uNearGlow[i].z, 1.0);
      float glow = uNearGlow[i].w * exp(-dot(gd, gd));
      float light = uNearLight[i].w * max(1.0 - length(local - uNearLight[i].xy) / max(uNearLight[i].z, 1e-3), 0.0);
      glowNear += apart * glow;
      lightNear += apart * light;
      glowJoined += join * glow;
      lightJoined += join * light;
    }
    side = mine - nearest;
    share = clamp(0.5 - side / (4.0 * uDevicePx), 0.0, 1.0);
    // Lengths built into the look (in design units) follow the shared design unit.
    scale = sumScale / nearTotal;
    bevel = sumBevel / nearTotal;
    refract = sumRefract / nearTotal;
    blurShift = uBlurShift + log2(max(scale, 1e-3));
    shadowAmount = sumShadow.x / nearTotal;
    shadowSoft = sumShadow.y / nearTotal;
    shadowOffset = sumShadow.z / nearTotal;
    ny = sumPlace.x / nearTotal;
    nx = sumPlace.y / nearTotal;
    ly = sumPlace.z / nearTotal;
    if (dot(sumDir, sumDir) > 1e-6) lightDir = normalize(sumDir);
    lineAlpha = sumAlpha / nearTotal;
    if (sumAlpha > 1e-4) {
      lineColor = sumLine / sumAlpha;
      lineWidth = sumWidth / sumAlpha;
    }
    mirrorShape = sumMirror / nearTotal;
    glowNear = glowNear / nearTotal + glowJoined;
    lightNear = lightNear / nearTotal + lightJoined;
    ownLight = 1.0 - apartAll / nearTotal;
  }

  // Drop shadow: tight + ambient, kept near the glass, faded before the canvas edge.
  float vFade = smoothstep(-0.1, 0.9, ny) * 0.92 + 0.08;
  // (uShadowFlush: the shadow is whole from the edge on, with no lighter band between it and the glass.)
  float outside = mix(smoothstep(-4.0 * scale, 14.0 * scale, dist), 1.0, uShadowFlush);
  float near = 1.0 - smoothstep(-6.0 * scale, shadowSoft, caster(local - vec2(0.0, shadowOffset)));
  float far = 1.0 - smoothstep(-10.0 * scale, shadowSoft * 1.5, caster(local - vec2(0.0, shadowOffset * 1.6)));
  // (uRoom: what the canvas keeps at its sides and top for the glass alone. The shadow ends before it.)
  float border = min(min(px.x - uRoom.x, px.y - uRoom.y), min(uSize.x - px.x - uRoom.x, uSize.y - px.y));
  float sh = clamp((near + far) * shadowAmount * vFade * outside, 0.0, 0.85) * smoothstep(0.0, 14.0, border);
  // One glass over the other, the upper one's shadow falls across the line between the two, onto
  // the lower one's side, and the shared place (ny) there says "above my middle: no shadow": the
  // shadow would stop at the line. So stacked glasses each cast their own shadow whole, on both
  // sides of the line, as two that have not melted do (see share below). stacked: 0 for glasses
  // side by side, where nothing of this is done, to 1 for one right over the other.
  float stacked = 0.0;
  if (uNearCount > 0.0) {
    for (int i = 0; i < 4; i++) {
      if (float(i) >= uNearCount) break;
      vec4 n = uNear[i];
      float gapX = abs(n.x - uBodyX) - uHalf.x - n.z;
      float gapY = abs(n.y) - uHalf.y - n.w;
      stacked = max(stacked, smoothstep(0.0, 1.0, (gapY - gapX) / max(min(uHalf.y, n.w), 1e-3)));
    }
    if (stacked > 0.0) {
      bool alone = uBlobShape.y > 0.0 && uBlobLine.z > 0.5;
      vec2 nearAt = local - vec2(0.0, uShadowOffset);
      vec2 farAt = local - vec2(0.0, uShadowOffset * 1.6);
      float ownNear = 1.0 - smoothstep(-6.0, uShadowSoft, alone ? bodyShape(nearAt) : selfShape(nearAt));
      float ownFar = 1.0 - smoothstep(-10.0, uShadowSoft * 1.5, alone ? bodyShape(farAt) : selfShape(farAt));
      float ownFade = smoothstep(-0.1, 0.9, local.y / uHalf.y) * 0.92 + 0.08;
      float ownOutside = mix(smoothstep(-4.0, 14.0, mine), 1.0, uShadowFlush);
      float own = clamp((ownNear + ownFar) * uShadow * ownFade * ownOutside, 0.0, 0.85) * smoothstep(0.0, 14.0, border);
      sh = mix(sh, own, stacked);
    }
  }
  vec4 outsideCol = vec4(0.0, 0.0, 0.0, 1.0 - dim(1.0 - sh));

  // Glow (see below): its strength here. It stays inside the glass unless a halo is asked for
  // (uGlowHalo: 1 = around the body, 2 = around the blob; and how much).
  float glowAt = 0.0;
  if (uGlow.w > 0.0) {
    vec2 gd = (local - uGlow.xy) / max(uGlow.z, 1.0);
    glowAt = uGlow.w * exp(-dot(gd, gd));
    if (uGlowHalo.x > 0.5) {
      // Past that edge it brightens the page the same way: the page's own colour at its
      // brightest, laid over just thick enough to lift the surface colour to L^(1 / (1 + halo)).
      float edgeDist = uGlowHalo.x > 1.5 ? roundRect(local - uBlob.xy, uBlob.zw, uBlobShape.x) : bodyRect(local - vec2(uBodyX, 0.0), uCorners);
      float halo = glowAt * uGlowHalo.y * exp(-max(edgeDist, 0.0) / 28.0) * smoothstep(0.0, 14.0, border);
      float pageL = max(dot(uSurface, vec3(0.2126, 0.7152, 0.0722)), 1e-4);
      float pageMax = max(max(uSurface.r, uSurface.g), uSurface.b);
      float cover = clamp((pow(pageL, 1.0 / (1.0 + halo)) / pageL - 1.0) * pageMax / max(1.0 - pageMax, 1e-3), 0.0, 1.0);
      outsideCol = vec4(uSurface / max(pageMax, 1e-3) * cover, cover + outsideCol.a * (1.0 - cover));
    }
  }

  // Outside the glass the shadow (and the halo) is the whole pixel: about half of every canvas
  // stops here, before the bevel, the bend and the light are worked out.
  float aa = max(fwidth(dist), 1e-4);
  float mask = 1.0 - smoothstep(-aa, aa, dist);
  // Past the line, the neighbour's own canvas draws the body: here only this glass's share of the
  // shadow the two cast together. Along the line the two canvases cross-fade over a few px: the
  // one beneath draws its glass a little past the line, and the one above fades in over it, so
  // what little the two pictures differ by (each blurs its own picture of the page) does not show
  // as a line. cover: how much of the glass this canvas draws here.
  float cover = 1.0;
  if (uNearCount > 0.0) {
    // (Stacked, each casts its own shadow on both sides: see stacked above.)
    outsideCol *= stacked > 0.0 ? mix(share, 1.0, stacked) : share;
    float fade = 4.0 * uCssPx;
    for (int i = 0; i < 4; i++) {
      if (float(i) >= uNearCount) break;
      float s = mine - nearD[i];
      if (uNearPair[i].x > 0.5) cover *= step(s, fade + 2.0 * uDevicePx);
      else cover *= smoothstep(fade, -fade, s);
    }
    if (cover <= 0.0 && !pre) {
      outColor = outsideCol * (1.0 - mask);
      return;
    }
  }
  if (mask <= 0.0 && !pre) {
    outColor = outsideCol;
    return;
  }

  // The lighting belongs to the body. A melted blob takes none of it (no reflection, inner
  // shading, rim light or caustic): its face stays flat, and the light fades out where it begins.
  float lit = 1.0;
  if (uBlobShape.y > 0.0) lit = 1.0 - smoothstep(-2.0, 8.0, bodyRect(local - vec2(uBodyX, 0.0), uCorners));
  // A blob with a glass of its own: its tint, frost and bend take over where the light leaves.
  float own = (1.0 - lit) * uBlobLine.z;
  float frostCover = mix(uFrost, uBlobMat.x, own);
  float frostBlur = mix(uFrostBlur, uBlobMat.y, own);
  float bendCurve = mix(uBendCurve, uBlobMat.z, own);
  float edgeBand = mix(uEdgeBand, uBlobMat.w, own);

  // Surface normal from the bevel height field.
  float e = 1.25 * scale;
  float h = height(local, bevel);
  vec2 grad = vec2(height(local + vec2(e, 0.0), bevel) - h, height(local + vec2(0.0, e), bevel) - h) / e;
  vec3 normal = normalize(vec3(-grad * 42.0 * scale, 1.0));
  float depth = clamp(1.0 - h, 0.0, 1.0);
  float edge = 1.0 - smoothstep(0.0, bevel * edgeBand, -dist);
  vec2 dir = normalize(vec2(shape(local + vec2(e, 0.0)) - dist, shape(local + vec2(0.0, e)) - dist) + 1e-6);

  vec3 glass;
  if (uTextured > 0.5 && uBezel.x > 0.0) {
    // Bezel bend (Glisse's optics, MIT). uBezel: the bevel's width, the pull at the very edge
    // (design units), the zoom, and how far apart the colours are read along the pull.
    // The way in from the rim turns smoothly round each corner: that of a shape whose corners
    // are at least as round as the bevel is wide (the field; see uFieldRadius).
    float fd = field(local);
    vec2 way = normalize(vec2(field(local + vec2(e, 0.0)) - fd, field(local + vec2(0.0, e)) - fd) + 1e-6);
    float x = clamp(-dist / uBezel.x, 0.0, 1.0);
    float pull = uBezel.y * (1.0 - sqrt((2.0 - x) * x));
    vec2 middle = uCenter + vec2(uBodyX, 0.0);
    vec2 base = middle + (local - vec2(uBodyX, 0.0)) / uBezel.z - way * pull;
    vec2 spread = way * pull * uBezel.w;
    // (Read apart by under a fifth of a device px, the colours are one reading.)
    bool split = dot(spread, spread) * uUnit * uUnit >= 0.04;
    if (frostBlur > 0.0 && dist < frostReach) {
      // Frosted: each colour gathers its own patch, where the weight of its readings lies.
      // (Deep in large glass it is read from the frost's own picture, as on every other bend.)
      float deep = frostDeep(dist);
      vec3 frost = deep > 0.0 ? frostPicture() : vec3(0.0);
      if (deep < 1.0) {
        vec3 here = split
          ? vec3(frosted(base + spread * 0.7778, frostBlur).r, frosted(base, frostBlur).g, frosted(base - spread * 0.7778, frostBlur).b)
          : frosted(base, frostBlur);
        frost = mix(here, frost, deep);
      }
      if (pre) {
        outColor = vec4(frost, 1.0);
        return;
      }
      glass = frost;
    } else if (split) {
      // Seven readings along the bend: red weighted to the far end, blue to the near, green
      // between, each as soft as the readings are apart, so the colours run into each other.
      float wide = max(log2(max(length(spread) * uUnit / 3.0, 1.0)), 0.0);
      vec3 a = backdrop(toUv(base + spread), wide);
      vec3 b = backdrop(toUv(base + spread * 0.6667), wide);
      vec3 c = backdrop(toUv(base + spread * 0.3333), wide);
      vec3 d = backdrop(toUv(base), wide);
      vec3 f = backdrop(toUv(base - spread * 0.3333), wide);
      vec3 g = backdrop(toUv(base - spread * 0.6667), wide);
      vec3 k = backdrop(toUv(base - spread), wide);
      glass = vec3(
        (a.r + b.r * 0.6667 + c.r * 0.3333) * 0.5,
        (b.g * 0.3333 + c.g * 0.6667 + d.g + f.g * 0.6667 + g.g * 0.3333) / 3.0,
        (f.b * 0.3333 + g.b * 0.6667 + k.b) * 0.5);
    } else {
      glass = backdrop(toUv(base), 0.0);
    }
    if (uSaturation != 1.0) glass = max(mix(vec3(dot(glass, vec3(0.2126, 0.7152, 0.0722))), glass, uSaturation), 0.0);
  } else if (uTextured > 0.5 && (uRadial.x > 0.0 || uRadial.y > 0.0)) {
    // Radial bend, then frost: the old SVG card's rim.
    float ratio = radialRatio(dist);
    float sharpLod = max(uBlurShift, 0.0);
    if (uFrostBlur > 0.0 && dist < frostReach) {
      float deep = frostDeep(dist);
      vec3 frost = deep > 0.0 ? frostPicture() : vec3(0.0);
      if (deep < 1.0) frost = mix(frostedRadial(local, dist, uFrostBlur * mix(1.0, uFrostEdge, pow(ratio, 1.3))), frost, deep);
      if (pre) {
        outColor = vec4(frost, 1.0);
        return;
      }
      glass = uFrostMix < 1.0 ? mix(bent(uCenter + local, radialBend(local, dist), uDisp * 0.35, sharpLod), frost, uFrostMix) : frost;
    } else {
      glass = bent(uCenter + local, radialBend(local, dist), uDisp * 0.35, sharpLod);
    }
    if (uSaturation != 1.0) glass = max(mix(vec3(dot(glass, vec3(0.2126, 0.7152, 0.0722))), glass, uSaturation), 0.0);
  } else if (uTextured > 0.5) {
    // Refraction: magnify the middle, bend inwards at the rim, split colours slightly.
    // A lens with square corners (uBand > 0) bends deeper than its corner radius. The
    // bend then follows a shape whose corners are at least that round: on the real
    // shape its direction would break along the diagonals. Mask and light keep the real shape.
    float bendEdge = edge;
    vec2 bendDir = dir;
    if (uBand > 0.0) {
      float fd = field(local);
      bendDir = normalize(vec2(field(local + vec2(e, 0.0)) - fd, field(local + vec2(0.0, e)) - fd) + 1e-6);
      bendEdge = 1.0 - smoothstep(0.0, uBand, -fd);
    }
    vec2 magnified = local / (uMag * h + 1.0);
    vec2 bend = -bendDir * refract * pow(bendEdge, bendCurve);
    float split = uDisp * 0.35 * (1.0 - own);
    float lod = max(mix(uBlurCenter, uBlurEdge, pow(bendEdge, 1.3)) + blurShift, 0.0);
    vec2 at = uCenter + magnified;
    if (frostBlur > 0.0 && dist < frostReach) {
      // Frosted (inside the glass only: outside, nothing of it shows). The frost hides the
      // colour split, so one bent point is enough; uFrostMix lets the sharp bend show through.
      float deep = frostDeep(dist);
      vec3 frost = deep > 0.0 ? frostPicture() : vec3(0.0);
      if (deep < 1.0) frost = mix(frosted(at + bend, frostBlur * mix(1.0, uFrostEdge, pow(bendEdge, 1.3))), frost, deep);
      if (pre) {
        outColor = vec4(frost, 1.0);
        return;
      }
      glass = uFrostMix < 1.0 ? mix(bent(at, bend, split, lod), frost, uFrostMix) : frost;
    } else {
      glass = bent(at, bend, split, lod);
    }
    // Vibrancy: what shows through, more (or less) saturated; a blob's own glass has its own.
    float vivid = mix(uSaturation, uBlobLook.w, own);
    if (vivid != 1.0) glass = max(mix(vec3(dot(glass, vec3(0.2126, 0.7152, 0.0722))), glass, vivid), 0.0);
  } else {
    // Tinted glass: its own colour in the middle, thinning towards the rim.
    glass = mix(uSurface, uColor, 1.0 - edge * uEdgeClear);
  }

  // (The frost's own pass ends here: where there is no frost, its picture is empty.)
  if (pre) {
    outColor = vec4(0.0);
    return;
  }

  // Top reflection.
  float top = ((1.0 - smoothstep(-0.05, 0.75, ny)) * (1.0 - nx * 0.12) * uTopRefl * 0.6 + uTopBase) * lit;
  vec3 topDim = dim(1.0 - vec3(1.0, 1.0, 0.72) * top);
  glass *= topDim;
  vec3 seenThrough = glass;

  // Frosted resting state: a still lens is the flat highlight colour.
  glass = mix(glass, mix(uColor, uBlobLook.rgb, own), frostCover * step(0.5, uTextured));
  // Melted into a neighbour (COHESION), the glass turns into that one's tint or colour across the
  // bridge. Clear glass beside tinted turns all the way by the line, for the tinted side cannot
  // draw what lies behind: that one keeps its own look, and the clear side meets it there.
  float mirrorShare = 1.0;
  if (uNearCount > 0.0) {
    vec3 sumLook = glass;
    float sumW = 1.0;
    float sumMirrors = 1.0;
    for (int i = 0; i < 4; i++) {
      if (float(i) >= uNearCount) break;
      bool clearNear = uNearLook[i].y > 0.5;
      float t = clearNear == (uTextured > 0.5) ? nearT[i] : (clearNear ? 0.0 : min(1.0, 2.0 * nearT[i]));
      float w = t / max(1.0 - t, 1e-4);
      vec3 look = clearNear ? mix(seenThrough, uNearTint[i].rgb, uNearTint[i].a) : mix(uSurface, uNearTint[i].rgb, 1.0 - edge * uEdgeClear) * topDim;
      sumLook += w * look;
      sumW += w;
      sumMirrors += w * uNearMirror[i].w;
    }
    glass = sumLook / sumW;
    // What it mirrors is shared the same way: towards tinted glass, which mirrors nothing, it fades
    // out. Each canvas mirrors its own picture of the surroundings, so the mirror fades out across
    // the bridge too, to nothing on the line: the middle of one body mirrors nothing anyway.
    mirrorShare = sumMirrors / sumW;
    for (int i = 0; i < 4; i++) {
      if (float(i) >= uNearCount) break;
      mirrorShare *= 1.0 - 4.0 * nearT[i] * (1.0 - nearT[i]);
    }
  }

  // Inner shading: just inside the rim, a wide band on the left, a deep ring.
  float up = clamp(-dir.y, 0.0, 1.0);
  float right = clamp(dir.x, 0.0, 1.0);
  float left = clamp(-dir.x, 0.0, 1.0);
  float down = clamp(dir.y, 0.0, 1.0);
  float inner = uInner * lit;
  float innerBand = smoothstep(bevel * -0.19, bevel * -0.024, dist);
  glass *= dim(1.0 - innerBand * (up + left * 0.6 + right * 0.3 + down * 0.15) * inner * 2.2);
  float deepBand = smoothstep(bevel * -0.73, bevel * -0.13, dist);
  glass *= dim(1.0 - deepBand * left * inner * 2.0);
  float hx = (dist + bevel * 0.45) / (bevel * 0.26);
  float ring = exp(-hx * hx);
  glass *= dim(1.0 - ring * (right * 0.9 + up * 0.5 + left * 0.4 + down * 0.3) * inner * 1.5);

  // Rim light + fresnel; leans a little towards the cursor when there is one.
  float fresnel = pow(clamp(1.0 - normal.z, 0.0, 1.0), 6.0);
  float rimW = max(uDevicePx * 1.1, scale) * uRimWidth;
  float rimLine = 1.0 - smoothstep(0.0, rimW * 1.6, abs(dist + rimW * 1.8));
  float fall = exp(-(ly / (30.0 * scale)) * (ly / (30.0 * scale)));
  float studio = right * right * fall * 0.9 + down * down * 0.2 + left * left * 0.55;
  float lightCos = dot(dir, lightDir);
  float facing = clamp(lightCos, 0.0, 1.0);
  float away = clamp(-lightCos, 0.0, 1.0);
  float aimed = facing * facing * 0.9 + away * away * 0.55;
  float lean = uLightMix * 0.4;
  float rimDir = mix(studio, aimed, lean);
  float front = mix(right, facing, lean);
  float back = mix(left, away, lean);
  // What this point of the glass mirrors. The bevel is a curved mirror: its very edge looks far
  // out, the way the rim faces there, and the look shortens with depth, down to nothing at the
  // band's inner end (uMirror.z). So a neighbour's picture is squeezed into the rim, deepest
  // where it is nearest and thinner as the rim turns away from it: a crescent on a round glass,
  // on a pill a band that tapers round the ends. Each point gathers a soft patch of the
  // surroundings (uSoft wide) at three places along its look, so the picture has no hard edge.
  // What the glass lies on is gathered the same way on the rim's inner side, as far in as the
  // look goes out (no further than the glass's shorter half): the mirror shows what differs from
  // that, so a picture the glass lies on is not taken for a neighbour. It counts once it differs
  // from the page's surface by more than a neighbour's colour can reach in through those soft
  // patches (uUnder: from where, and where in full): on a plain page it is the surface itself.
  float into = clamp(-dist / mirrorShape.x, 0.0, 1.0);
  float look = mirrorShape.y * (1.0 - into);
  vec2 rimAt = uCenter + local - dir * dist;
  vec2 across = vec2(-dir.y, dir.x) * mirrorShape.z * 0.7;
  bool mirrors = uMirror.x + uMirror.y > 0.0 && into < 1.0;
  float inside = min(uHalf.x, uHalf.y);
  vec3 seen = vec3(0.0);
  vec3 under = mirrors ? vec3(0.0) : uSurface;
  for (int i = 0; i < 3; i++) {
    float ahead = look * (0.4 + 0.3 * float(i));
    vec2 at = rimAt + dir * ahead;
    seen += (around(at, mirrorShape.z) * 0.4 + around(at + across, mirrorShape.z) * 0.3 + around(at - across, mirrorShape.z) * 0.3) * uSeen[i];
    if (mirrors) {
      vec2 below = rimAt - dir * min(ahead, inside);
      under += (around(below, mirrorShape.z) * 0.4 + around(below + across, mirrorShape.z) * 0.3 + around(below - across, mirrorShape.z) * 0.3) * uSeen[i];
    }
  }
  vec3 lies = abs(under - uSurface);
  under = mix(uSurface, under, smoothstep(uUnder.x, uUnder.y, max(max(lies.r, lies.g), lies.b)));
  // The light is white where it lands; the far side and the bottom are lit by what bounces back
  // from the surroundings, and take their colour (white from anything dark or grey).
  float seenMax = max(max(seen.r, seen.g), seen.b);
  vec3 bounce = mix(vec3(1.0), seen / max(seenMax, 1e-3), smoothstep(0.08, 0.5, seenMax) * uBounce.y);
  vec3 rimCol = mix(vec3(1.0), bounce, down * 0.6);
  rimCol = mix(rimCol, bounce * uBounce.x, back * 0.85);
  glass += rimCol * (rimLine * rimDir * uRim + fresnel * front * uFresnel * step(0.001, uRim)) * lit;

  // Reflection: the rim mirrors what differs from what the glass lies on (the page's surface, or
  // the picture under it). A neighbour of another colour shows on the rim that faces it; a darker
  // one dims it a little. What lies under the glass itself shows through it and is mirrored
  // nowhere: the tint covers the glass to its edge.
  // (uMirror: on the line, in the band inside it, that band's depth, the dimming. uSeen.w: the gain.)
  // much: how far what is seen differs from what is under; hue: that difference at full strength.
  vec3 differs = (seen - under) * uSeen.w;
  float much = max(max(abs(differs.r), abs(differs.g)), abs(differs.b));
  vec3 hue = differs / max(much, 1e-4);
  much = min(much, 1.0);
  // On the rim it is the rim light's own line, no thicker; the band begins inside that line.
  float band = pow(1.0 - into, uFall) * uMirror.y * smoothstep(0.0, rimW * 1.8, -dist);
  float mirror = min(lit * max(rimLine * uMirror.x, band), 1.0) * much * mirrorShare;
  // What it lacks of the colour under the glass is taken out of the glass; then the glass is
  // lifted towards the neighbour's colour: dark glass mirrors it on any page.
  glass *= 1.0 - max(-hue, 0.0) * mirror * uMirror.w;
  glass += max(clamp(under + hue, 0.0, 1.0) - glass, 0.0) * mirror;

  // Glow: light let in at one point, fading smoothly with distance. It brightens whatever glass
  // is near, evenly from the middle to the rim, a melted blob included (the halo is above),
  // unless the light is kept to the body (uGlowBlob: how much of it the blob takes).
  // Melted, the light of a press on a neighbour runs on into this side of the bridge.
  float glassL = max(dot(glass, vec3(0.2126, 0.7152, 0.0722)), 1e-4);
  float glowHere = glowAt * mix(uGlowBlob, 1.0, lit);
  if (uNearCount > 0.0) glowHere = glowHere * ownLight + glowNear;
  glass *= pow(glassL, 1.0 / (1.0 + glowHere)) / glassL;

  // Pointer light (LIGHT): white laid over the glass, strongest where the press landed and falling
  // off evenly to nothing at its radius. (uLight: its centre, its radius, how white.)
  float white = uLight.w > 0.0 ? uLight.w * max(1.0 - length(local - uLight.xy) / max(uLight.z, 1e-3), 0.0) : 0.0;
  if (uNearCount > 0.0) white = white * ownLight + lightNear;
  if (white > 0.0) glass = mix(glass, vec3(1.0), min(white, 1.0));

  // Caustic: warm light gathering inside the bottom edge.
  glass += vec3(1.0, 0.92, 0.86) * smoothstep(0.72, 0.98, depth) * down * uCaustic * lit;

  // Bordered body (outline buttons): a flat line just inside the edge.
  glass = mix(glass, lineColor, smoothstep(-lineWidth - aa, -lineWidth + aa, dist) * lineAlpha);
  // An outline on the very edge, over that line: what is left of the line shows just inside it.
  if (uOutlineWidth > 0.0) glass = mix(glass, uOutline.rgb, smoothstep(-uOutlineWidth - aa, -uOutlineWidth + aa, dist) * uOutline.a);
  // The light on a bezel's rim (Glisse's, as iOS draws it): a line brightest at the very edge
  // and gone 1.22px in, slightly bowed. A light from the upper left lights the left side and the
  // top, its echo the right side and the bottom; it fades out over the corners between and is a
  // little wider on the two it faces.
  if (uBezelShine > 0.0) {
    float toLight = abs(dir.x + dir.y);
    float along = max(-dist, 0.0) / (1.22 * uCssPx * sqrt(max(1.0, toLight)));
    if (along < 1.0) glass = mix(glass, vec3(1.0), uBezelShine * pow(min(1.0, toLight), 1.5) * (1.0 - pow(along, 1.5)));
  }
  // ...and the line of a blob with its own glass, in its own shade.
  glass = mix(glass, vec3(uBlobLine.w), smoothstep(-uBlobLine.x - aa, -uBlobLine.x + aa, dist) * uBlobLine.y * own);
  vec4 col = mix(outsideCol, vec4(clamp(glass, 0.0, 1.0), 1.0), mask * cover);
  // Front layer (selected labels) sits on the frosted pill and fades as the lens clears.
  vec4 fg = texture(uFront, gl_FragCoord.xy / uSize) * mask * cover * uFrost * step(0.5, uTextured);
  outColor = fg + col * (1.0 - fg.a);
}
`;function Ni(){const t=document.createElement("canvas"),e=t.getContext("webgl2",{alpha:!0,premultipliedAlpha:!0,antialias:!1,depth:!1,stencil:!1});if(!e)return null;const a=(l,h)=>{const E=e.createShader(l);return E?(e.shaderSource(E,h),e.compileShader(E),E):null},n=a(e.VERTEX_SHADER,_i),o=a(e.FRAGMENT_SHADER,zi),s=e.createProgram();if(!n||!o||!s)return null;if(e.attachShader(s,n),e.attachShader(s,o),e.linkProgram(s),!e.getProgramParameter(s,e.LINK_STATUS)){for(const l of[n,o])e.getShaderParameter(l,e.COMPILE_STATUS)||console.warn("[liquid-glass] shader failed to compile",e.getShaderInfoLog(l));return null}e.useProgram(s),e.bindBuffer(e.ARRAY_BUFFER,e.createBuffer()),e.bufferData(e.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),e.STATIC_DRAW);const r=e.getAttribLocation(s,"a");e.enableVertexAttribArray(r),e.vertexAttribPointer(r,2,e.FLOAT,!1,0,0);const c=()=>{const l=document.createElement("canvas");return{canvas:l,ctx:l.getContext("2d")}},u=l=>{e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_S,e.CLAMP_TO_EDGE),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_T,e.CLAMP_TO_EDGE),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MAG_FILTER,e.LINEAR),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,l?e.LINEAR_MIPMAP_LINEAR:e.LINEAR)},i=l=>{const h=e.createTexture();return e.bindTexture(e.TEXTURE_2D,h),e.texImage2D(e.TEXTURE_2D,0,e.RGBA,1,1,0,e.RGBA,e.UNSIGNED_BYTE,new Uint8Array(4)),u(l),l&&e.generateMipmap(e.TEXTURE_2D),h},d=c(),p=(l,h,E,A)=>l.tex&&l.w===h&&l.h===E?(e.bindTexture(e.TEXTURE_2D,l.tex),!1):(l.tex&&e.deleteTexture(l.tex),l.tex=e.createTexture(),e.bindTexture(e.TEXTURE_2D,l.tex),u(A),e.texStorage2D(e.TEXTURE_2D,A?Math.floor(Math.log2(Math.max(h,E)))+1:1,e.RGBA8,h,E),l.w=h,l.h=E,!0),m=(l,h,E,A)=>{const X=h.width,y=h.height;if(p(l,X,y,E)&&(A=null),A&&d.ctx){const f=Math.min(X,Math.max(d.canvas.width,A.w)),F=Math.min(y,Math.max(d.canvas.height,A.h));(d.canvas.width!==f||d.canvas.height!==F)&&(d.canvas.width=f,d.canvas.height=F),A={x:Math.min(A.x,X-f),y:Math.min(A.y,y-F),w:f,h:F};const Q=d.ctx;Q.globalCompositeOperation="copy",Q.imageSmoothingEnabled=!1,Q.drawImage(h,A.x,A.y,A.w,A.h,0,0,A.w,A.h),e.texSubImage2D(e.TEXTURE_2D,0,A.x,y-A.y-A.h,e.RGBA,e.UNSIGNED_BYTE,d.canvas)}else A=null,e.texSubImage2D(e.TEXTURE_2D,0,0,0,e.RGBA,e.UNSIGNED_BYTE,h);return E&&e.generateMipmap(e.TEXTURE_2D),A??null},g=c(),M=c();if(!g.ctx||!M.ctx)return null;const $=12,R=new Map;let T=0;const x=(l,h)=>{const E=c();return E.canvas.width=l,E.canvas.height=h,E},S=(l,h,E,A)=>{const X=`${l}x${h}|${E}x${A}`;let y=R.get(X);if(!y){if(R.size>=$){let f="",F=1/0;for(const[ge,ke]of R)ke.used<F&&([f,F]=[ge,ke.used]);const Q=R.get(f);for(const ge of Q?[Q.back,Q.front]:[])ge&&(ge.canvas.width=ge.canvas.height=0);R.delete(f)}R.set(X,y={back:x(l,h),front:null,used:0})}return E&&!y.front&&(y.front=x(E,A)),y.used=++T,y},L={most:2},v=(l,h)=>{const E=l.refraction;if(!E||l.blob?.material||G(E.blurMix??1)<1)return 0;const A=Math.max(0,E.blur??0)*Math.min(1,Math.max(.05,l.tune?.frostEdge??1))*h;return A>0?G(Math.floor(Math.log2(A*.8)-.5),0,L.most):0},W=new Map,K=c();if(!K.ctx)return null;const de=[],ne=new Map,pe=.5,b=new Set,D=.25,k=2,P=document.createElement("canvas"),_=P.getContext("2d",{willReadFrequently:!0}),oe=l=>{if(!_)return null;const h=Math.max(1,Math.round(l.width*D)),E=Math.max(1,Math.round(l.height*D));return(P.width<h||P.height<E)&&(P.width=Math.max(P.width,h),P.height=Math.max(P.height,E)),_.globalCompositeOperation="copy",_.imageSmoothingQuality="high",_.drawImage(l,0,0,l.width,l.height,0,0,h,E),_.getImageData(0,0,h,E).data},B=(l,h)=>{if(l.length!==h.length)return!0;for(let E=0;E<l.length;E++)if(Math.abs(l[E]-h[E])>k)return!0;return!1};let j;const Y=()=>{if(j!==void 0)return j;j=null;const l=a(e.FRAGMENT_SHADER,Di),h=e.createProgram(),E=e.createFramebuffer();return!l||!h||!E||(e.attachShader(h,n),e.attachShader(h,l),e.bindAttribLocation(h,r,"a"),e.linkProgram(h),!e.getProgramParameter(h,e.LINK_STATUS))?null:(e.useProgram(h),e.uniform1i(e.getUniformLocation(h,"uWas"),4),e.uniform1i(e.getUniformLocation(h,"uNext"),5),e.useProgram(s),j={program:h,at:e.getUniformLocation(h,"uMix"),fbo:E,sure:!1})},q=l=>{[l.pic,l.next]=[l.next,l.pic],l.since=0},Xe=(l,h,E,A)=>{const X=Y();if(!X)return q(l);if(e.activeTexture(e.TEXTURE4),e.bindTexture(e.TEXTURE_2D,l.was.tex),e.activeTexture(e.TEXTURE5),e.bindTexture(e.TEXTURE_2D,l.next.tex),e.activeTexture(e.TEXTURE2),p(l.pic,l.w,l.h,!0),e.bindFramebuffer(e.FRAMEBUFFER,X.fbo),e.framebufferTexture2D(e.FRAMEBUFFER,e.COLOR_ATTACHMENT0,e.TEXTURE_2D,l.pic.tex,0),!X.sure&&(X.sure=!0,e.checkFramebufferStatus(e.FRAMEBUFFER)!==e.FRAMEBUFFER_COMPLETE))return e.bindFramebuffer(e.FRAMEBUFFER,null),j=null,q(l);e.viewport(0,0,l.w,l.h),e.useProgram(X.program),e.uniform4f(X.at,l.dx,l.dy,h,0),e.drawArrays(e.TRIANGLES,0,3),e.bindFramebuffer(e.FRAMEBUFFER,null),e.useProgram(s),e.viewport(0,0,E,A),e.generateMipmap(e.TEXTURE_2D)},Me=400,se=2e3;let Ie=!1,Ye=!1;const Je={back:i(!0),front:i(!1)};e.activeTexture(e.TEXTURE3),e.bindTexture(e.TEXTURE_2D,Je.front),e.activeTexture(e.TEXTURE0);const xe=120,Fe={reach:48,after:600};e.pixelStorei(e.UNPACK_FLIP_Y_WEBGL,!0),e.pixelStorei(e.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!0),e.uniform1i(e.getUniformLocation(s,"uBack"),0),e.uniform1i(e.getUniformLocation(s,"uFront"),1),e.uniform1i(e.getUniformLocation(s,"uAround"),2);const Ce={area:15e4,sigma:5,texel:2.5,most:3};e.uniform1i(e.getUniformLocation(s,"uFrostPic"),3);const at=e.getUniformLocation(s,"uFrostPass");let Qe=0;const We={tex:null,fbo:null,w:0,h:0,broken:!1},Dt=(l,h)=>{if(We.broken)return!1;if(We.tex&&We.w>=l&&We.h>=h)return!0;const E=Math.max(We.w,l),A=Math.max(We.h,h);return We.tex&&e.deleteTexture(We.tex),We.tex=e.createTexture(),e.activeTexture(e.TEXTURE3),e.bindTexture(e.TEXTURE_2D,We.tex),u(!1),e.texStorage2D(e.TEXTURE_2D,1,e.RGBA8,E,A),We.fbo??=e.createFramebuffer(),e.bindFramebuffer(e.FRAMEBUFFER,We.fbo),e.framebufferTexture2D(e.FRAMEBUFFER,e.COLOR_ATTACHMENT0,e.TEXTURE_2D,We.tex,0),We.broken=e.checkFramebufferStatus(e.FRAMEBUFFER)!==e.FRAMEBUFFER_COMPLETE,e.bindFramebuffer(e.FRAMEBUFFER,null),We.w=E,We.h=A,!We.broken},O=new Map,Lt=l=>(O.has(l)||O.set(l,e.getUniformLocation(s,l)),O.get(l)??null),ft=[],xt=[],Rt=[],U=(l,h,E,A,X)=>{xt.push(l),Rt.push(E===void 0?1:A===void 0?2:X===void 0?3:4),ft.push(h,E??0,A??0,X??0)},nt=new Map,Ve=()=>{for(let l=0;l<xt.length;l++){const h=l*4,E=ft[h],A=ft[h+1],X=ft[h+2],y=ft[h+3];let f=nt.get(xt[l]);if(f&&f[0]===E&&f[1]===A&&f[2]===X&&f[3]===y)continue;f?[f[0],f[1],f[2],f[3]]=[E,A,X,y]:nt.set(xt[l],f=[E,A,X,y]);const F=Lt(xt[l]);Rt[l]===1?e.uniform1f(F,E):Rt[l]===2?e.uniform2f(F,E,A):Rt[l]===3?e.uniform3f(F,E,A,X):e.uniform4f(F,E,A,X,y)}},ia=new WeakMap,Pt=new Set,mt=window.matchMedia("(prefers-reduced-motion: reduce)");let qt=!1;const Bt=document.createElement("canvas");Bt.width=Bt.height=1;const zt=Bt.getContext("2d",{willReadFrequently:!0}),At=/^(?:#[0-9a-f]{3,8}|(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\([^()]*\)|black|white|transparent)$/i,V=new Map,ve=l=>{if(!zt)return[1,1,1,1];const h=At.test(l)&&!/currentcolor/i.test(l),E=h?V.get(l):void 0;if(E)return[E[0],E[1],E[2],E[3]];const A=document.createElement("span");A.style.color=l,document.body.appendChild(A);const X=getComputedStyle(A).color;A.remove(),zt.clearRect(0,0,1,1),zt.fillStyle=X,zt.fillRect(0,0,1,1);const[y,f,F,Q]=zt.getImageData(0,0,1,1).data;return h&&(V.size>400&&V.clear(),V.set(l,[y/255,f/255,F/255,Q/255])),[y/255,f/255,F/255,Q/255]},ee={x:0,y:0,active:!1,moved:!1,mix:0},le={x:0,y:0,over:null,id:-1},Se=new Map;let je=!1;const Te=l=>l.canvas.parentElement,Mt=l=>!!l.blob&&Math.abs(le.x-(l.sx-l.bodyX+l.blob.x))<=l.blob.hx&&Math.abs(le.y-(l.sy+l.blob.y))<=l.blob.hy,Nt=(l,h)=>{if((Math.abs(le.x-h.sx)>h.hx||Math.abs(le.y-h.sy)>h.hy)&&!Mt(h))return!1;if(h.free)return!0;const E=Te(l);return!!E&&le.over instanceof Node&&E.contains(le.over)&&!E.matches(':disabled, [data-disabled], [aria-disabled="true"]')},Ae=l=>{const h=Te(l);for(const[E,A]of Se){const X=Te(E);if(E!==l&&!A.free&&E.visible&&h&&X&&X!==h&&h.contains(X)&&Nt(E,A))return!1}return!0},rt=(l,h,E)=>{const A=Se.get(l);if(!A)return!1;const X=A.press||A.key,y=X?ra.press:0;if(E){const f=A.glow.x!==y;return A.glow.x=y,A.glow.v=0,f}return pt(A.glow,y,X?{omega:2*Math.PI/Math.max(ra.rise,.01),zeta:G(1-ra.riseBounce,.05,1)}:{omega:2*Math.PI/Math.max(ra.fade,.01),zeta:1},h)},Ne=":is([role=option],[role=menuitem],[data-glass-item],[data-glass-pick])",ye=new Map,Le=(l,h=!1)=>{if(h)return{...Le(l),...Ci};if(l<=0)return xo;if(l>=1)return Qo;const E={...xo};for(const A of Object.keys(E))E[A]=Re(xo[A],Qo[A],l);return E},Oe=(l,h,E,A,X,y=!1,f=!1)=>{const F=Te(l);if(!F)return null;let Q=ye.get(l);Q||ye.set(l,Q={glow:{x:0,v:0},spread:{x:0,v:0},x:0,y:0,hold:0,level:0,small:0,height:0,by:-1,key:!1,choice:!1,halo:!1,brief:!1});const ge=F.getBoundingClientRect();Q.glow.x<.08&&(Q.spread.x=Q.spread.v=0),Q.x=h===void 0?0:G(h-(ge.left+ge.width/2),-ge.width/2,ge.width/2),Q.y=E===void 0?0:G(E-(ge.top+ge.height/2),-ge.height/2,ge.height/2),Q.choice=!!A,Q.halo=y,Q.brief=f,Q.height=(A??X??F).offsetHeight,Q.small=A?0:1-bt(2,2.4,(X??F).offsetWidth/Math.max(Q.height,1));const ke=Le(Q.small,Q.brief);return Q.level=Math.min(Math.max(Q.glow.x,0)+(A?ke.select:1),ke.stack),Q.hold=ke.hold,fe(),Q},Be=(l,h,E)=>{const A=ye.get(l);if(!A)return!1;if(E){const ge=A.glow.x!==0;return A.glow.x=A.glow.v=A.spread.x=A.spread.v=A.hold=0,ge}const X=A.by!==-1||A.key||A.hold>0,y=A.hold>0;A.hold=Math.max(0,A.hold-h);const f=Le(A.small,A.brief),F=pt(A.glow,X?A.level:0,{omega:X?f.riseSpeed:f.fadeSpeed,zeta:1},h),Q=pt(A.spread,X||A.glow.x>.004?1:0,{omega:f.spreadSpeed,zeta:1},h);return y||F||Q&&A.glow.x>.004},me=l=>{const h=ye.get(l);if(!h||h.glow.x<=.004)return;const E=Le(h.small,h.brief),A=Math.max(.5,l.grow??1),X=G(h.spread.x),y=h.choice?E.selectReach+E.selectSpread*X:E.reach+E.spread*X;return{x:h.x/A,y:h.y/A,r:h.height*y,amount:Math.max(0,h.glow.x)*E.amount,blob:1,halo:h.halo?{around:"body",amount:E.halo}:void 0}},ze=new Map,it=l=>{let h=ze.get(l);return h||ze.set(l,h={x:{x:0,v:0},y:{x:0,v:0},by:null,driftX:0,driftY:0,own:null,moved:"",scaled:""}),h},ut=(l,h)=>{const E=l.getBoundingClientRect();return{x:E.left+E.width/2-h.x.x,y:E.top+E.height/2-h.y.x}},la=(l,h)=>{h.by=null,l.held=!1},va=(l,h,E)=>{const A=ze.get(l);if(!A&&l.grow===void 0)return!1;const X=Te(l);if(!X)return!1;const y=A??it(l);y.by&&l.pull!==!0&&la(l,y);let f=1,F=1,Q=!1;if(E)y.x.x=y.x.v=y.y.x=y.y.v=y.driftX=y.driftY=0;else if(y.by||y.x.x!==0||y.y.x!==0||y.x.v!==0||y.y.v!==0||y.driftX!==0||y.driftY!==0){const Ke=Math.max(X.offsetWidth,1),ct=Math.max(X.offsetHeight,1),gt=Math.max(Ke,ct),Tt=gt<=Gt.smallUntil;let Ge=0,tt=0;const De=y.by;if(De){const _t=ut(X,y),ga=Tt?De.nowX-De.x-(_t.x-De.cx):De.nowX-G(De.nowX,_t.x-Ke/2,_t.x+Ke/2),Fa=Tt?De.nowY-De.y-(_t.y-De.cy):De.nowY-G(De.nowY,_t.y-ct/2,_t.y+ct/2),Sa=Tt?Gt.smallReach+Gt.smallReachPerPx*gt:Math.min(Gt.reachMax,Gt.reach+Gt.reachPerPx*gt);Ge=sn(ga,Sa,Gt.resistance),tt=sn(Fa,Sa,Gt.resistance),h>0&&(y.driftX+=((_t.x-De.lastX)/h-y.driftX)*Math.min(1,h*Gt.driftIn),y.driftY+=((_t.y-De.lastY)/h-y.driftY)*Math.min(1,h*Gt.driftIn)),De.lastX=_t.x,De.lastY=_t.y}else y.driftX=Math.abs(y.driftX)<1?0:y.driftX*Math.exp(-h*Gt.driftOut),y.driftY=Math.abs(y.driftY)<1?0:y.driftY*Math.exp(-h*Gt.driftOut);const St=De?{omega:2*Math.PI/(Gt.follow+Gt.followPerPx*De.size),zeta:1}:{omega:2*Math.PI/Gt.release,zeta:1-Gt.releaseBounce},Qt=pt(y.x,Ge,St,h),Vt=pt(y.y,tt,St,h),oa=Tt?Gt.smallStretchMax:Gt.stretchMax,He=(_t,ga,Fa)=>Math.min(oa,Gt.stretch*Math.abs(_t.x)/ga+Gt.stretchPerSpeed*Math.abs(_t.v)+Gt.stretchPerDrift*Math.abs(Fa)),It=He(y.x,Ke,y.driftX),ma=He(y.y,ct,y.driftY);f=(1+It)/Math.sqrt(1+ma),F=(1+ma)/Math.sqrt(1+It),Q=!!De||Qt||Vt||y.driftX!==0||y.driftY!==0}const ge=Math.abs(y.x.x)>.01||Math.abs(y.y.x)>.01,ke=`${y.x.x.toFixed(3)}px`,ue=`${y.y.x.toFixed(3)}px`,z=ge?y.own?`calc(${y.own[0]} + ${ke}) calc(${y.own[1]??"0px"} + ${ue})`:`${ke} ${ue}`:"",ie=l.grow??1,ce=Math.abs(f-1)<1e-4&&Math.abs(F-1)<1e-4,Pe=ce?ie===1?"":ie.toFixed(4):`${(ie*f).toFixed(5)} ${(ie*F).toFixed(5)}`;(z!==y.moved||Pe!==y.scaled)&&(Q=!0),z!==y.moved&&(X.style.translate=y.moved=z),Pe!==y.scaled&&(X.style.scale=y.scaled=Pe);const et=l.pulled??(l.pulled={x:0,y:0,sx:1,sy:1});return et.x=ge?y.x.x:0,et.y=ge?y.y.x:0,et.sx=ce?1:f,et.sy=ce?1:F,Q},ya=l=>{const h=ee.x-l.screenX,E=ee.y-l.screenY,A=Math.hypot(h,E),X=l.cursorLight?ee.mix:0;return{aim:X>0&&A>.5?Math.round(Math.atan2(E,h)*(360/Math.PI))*Math.PI/360:-Math.PI/2,mix:X}},Ma=(l,h)=>{const E=h.pointerLight!==!1?G(l.glow.x):0;if(E<=0)return null;const A=.2126*h.surface[0]+.7152*h.surface[1]+.0722*h.surface[2],X=l.onBlob&&l.blob?Math.max(l.blob.hx,l.blob.hy):Math.max(h.hx,h.hy),y=G(ra.size*2*X,ra.sizeMin,Math.max(ra.sizeMin,ra.sizeMax));return[l.x,l.y,y,E*G(Re(ra.strengthDark,ra.strength,bt(.25,.6,A)))]},qe=4,Kt=Array.from({length:qe},(l,h)=>["uNear","uNearShape","uNearTint","uNearLine","uNearLook","uNearShade","uNearMirror","uNearGlow","uNearLight"].map(E=>`${E}[${h}]`)),Zt=Array.from({length:qe},(l,h)=>`uNearPair[${h}]`),Ft=Kt[0].length*4+2,aa=l=>l.refraction?l.strength*Math.max(0,l.tune?.mirror??1)*G((1-l.refraction.frost)/.4):0,ca=l=>{const h=l.reflection?G(l.reflection.height*vt.reach,vt.reachMin,Math.max(vt.reachMin,vt.reachMax)):0;return{deep:Math.max(.01,vt.depth)*Math.max(1,Math.min(l.hx,l.hy,h||1/0)),reach:aa(l)>0&&l.reflection?h:0,soft:Math.max(0,vt.soft)*h}},Ht=new Map;let Aa=new Set,pa=!1;const ja=(l,h)=>{const E=Te(l);if(!E||!h||h.width<2||h.height<2)return null;const A=h.scale&&h.scale>0?h.scale:1,X=Math.max(0,Math.min(h.radius,h.hx-.5,h.hy-.5)),y=h.refraction?(h.band??0)*h.unit:0;return{v:l,m:h,host:E,g:A,sx:h.screenX,sy:h.screenY,x:h.screenX+h.bodyX*A,y:h.screenY,hx:Math.max(h.hx,.5*h.unit)*A,hy:Math.max(h.hy,.5*h.unit)*A,r:X*A,fr:Math.min(Math.max(X,y),Math.max(0,Math.min(h.hx,h.hy)-.5))*A,rest:Co*h.unit*A,du:h.unit*A}},qa=l=>Number.parseInt(getComputedStyle(l).zIndex)||0,C=(l,h,E,A,X)=>{const y=1/l.du,f=h.m,F=f.refraction,Q=f.border?Math.max(0,f.borderWidth??1):0,ge=f.border??f.color;X.push((h.x-l.sx)*y,(h.y-l.sy)*y,h.hx*y,h.hy*y),X.push(h.r*y,h.fr*y,Math.max(E*y,.001),Math.max(f.bevel,2)*h.du*y),X.push(f.color[0],f.color[1],f.color[2],F?G(F.frost):0),X.push(ge[0],ge[1],ge[2],Q>0?G(f.borderAlpha??1):0),X.push((F?.refract??0)*h.du*y,F?1:0,Q*h.g*y,ya(f).aim),X.push(f.shadow*f.strength,f.shadowSoftness*h.du*y,f.shadowOffset*h.du*y,h.du*y);const ke=ca(f),ue=aa(l.m);X.push(ke.deep*h.g*y,ke.reach*h.g*y,ke.soft*h.g*y,ue>0?aa(f)/ue:0);const z=f.glow??me(h.v);z?X.push((h.sx+z.x*h.g-l.sx)*y,(h.sy+z.y*h.g-l.sy)*y,z.r*h.g*y,Math.max(0,z.amount)):X.push(0,0,1,0);const ie=Se.get(h.v),ce=ie?Ma(ie,f):null;ce?X.push((h.sx+ce[0]*h.g-l.sx)*y,(h.sy+ce[1]*h.g-l.sy)*y,ce[2]*h.g*y,ce[3]):X.push(0,0,1,0);const[Pe,et]=[qa(l.host),qa(h.host)];X.push((Pe!==et?et>Pe:l.host.compareDocumentPosition(h.host)&Node.DOCUMENT_POSITION_FOLLOWING)?1:0,A)},I=l=>{const h=[],E=new Set;for(const f of Pt){if(f.button!==!0||!f.visible)continue;E.add(f);let F=l.get(f);F===void 0&&l.set(f,F=f.lens(!1));const Q=ja(f,F);Q&&h.push(Q)}Aa=E;const A=new Set,X=new Set,y=new Set;for(const f of h){const F=[];for(const z of h){if(z===f||f.host.contains(z.host)||z.host.contains(f.host))continue;const ie=Vn(Math.min(f.rest,z.rest));if(ie<=0)continue;const ce=Math.max(Math.abs(z.x-f.x)-f.hx-z.hx,Math.abs(z.y-f.y)-f.hy-z.hy),Pe=ie*(1-bt(.5,1,ce/ie));Pe>.05&&F.push({b:z,gap:ce,k:Pe,join:(1-bt(ie/4,ie/2,ce))*G(Ha.light)})}F.sort((z,ie)=>z.gap-ie.gap);const Q=[],ge=[];for(const{b:z,k:ie,join:ce}of F.slice(0,qe))C(f,z,ie,ce,Q),ge.push(z.host);const ke=Ht.get(f.v);((ke?.length??0)!==Q.length||Q.some((z,ie)=>z!==ke[ie]))&&A.add(f.v),Q.length?(Ht.set(f.v,Q),y.add(f.v)):Ht.delete(f.v);const ue=f.v.near??[];(ue.length!==ge.length||ge.some(z=>!ue.includes(z)))&&(f.v.near=ge.length?ge:void 0,X.add(f.v))}for(const f of[...Ht.keys()])y.has(f)||(Ht.delete(f),A.add(f));return{changed:A,regrouped:X}},H={grain:32,most:.85},J=(l,h,E,A,X,y)=>{const f=h.refraction;if(!f?.part||y||(f.blur??0)>0||(f.radial??0)>0||f.bezel&&f.bezel.depth>0||f.magnify<=-1||h.blob||h.droplet&&h.droplet.r>0||h.droplets?.length||l.button===!0&&Ha.on&&Ht.get(l)?.length)return null;const F=h.unit,Q=f.magnify>=0?1:1/(1+f.magnify),ge=Math.max(h.hx,F/2)+2,ke=Math.max(h.hy,F/2)+2,ue=Math.abs(f.refract)*(1+.35*Math.abs(f.dispersion))*F,z=Math.max(f.blurCenter,f.blurEdge)+Math.log2(Math.max(F*E/2.27,.001)),ie=2**(Math.ceil(Math.max(z,0))+2)+4,ce=(gt,Tt,Ge)=>{const tt=Math.max(0,Math.floor(G(gt*E,0,Ge)-ie)),De=Math.min(Ge,Math.ceil(G(Tt*E,0,Ge)+ie)),St=Math.min(Ge,Math.ceil((De-tt)/H.grain)*H.grain);return[Math.max(0,Math.min(tt,Ge-St)),St]},[Pe,et]=ce(h.cx+Math.min(0,Q*(h.bodyX-ge))-ue,h.cx+Math.max(0,Q*(h.bodyX+ge))+ue,A),[Ke,ct]=ce(h.cy-Q*ke-ue,h.cy+Q*ke+ue,X);return et*ct<H.most*A*X?{x:Pe,y:Ke,w:et,h:ct}:null},be=(l,h)=>!l||!!h&&l.x<=h.x&&l.y<=h.y&&l.x+l.w>=h.x+h.w&&l.y+l.h>=h.y+h.h,Ee={pad:3,most:.85},re=(l,h,E,A,X,y)=>{if(X||y||l.blob||l.droplet&&l.droplet.r>0||l.droplets?.length)return null;const f=l.unit,F=Math.max(l.hx/f,.5),Q=Math.max(l.hy/f,.5);let ge=F,ke=Q,ue=Q;if(l.shadow*l.strength>0){const gt=l.shadowSoftness,Tt=l.shadowOffset;if(!(gt>0)||!Number.isFinite(Tt))return null;ge=F+1.5*gt,ke=Q+Math.max(0,gt-Tt,1.5*gt-1.6*Tt),ue=Q+Math.max(0,gt+Tt,1.5*gt+1.6*Tt)}const z=f*h,ie=(l.cx+l.bodyX)/f,ce=l.cy/f,Pe=Math.max(0,Math.floor((ie-ge)*z)-Ee.pad),et=Math.min(E,Math.ceil((ie+ge)*z)+Ee.pad),Ke=Math.max(0,Math.floor((ce-ke)*z)-Ee.pad),ct=Math.min(A,Math.ceil((ce+ue)*z)+Ee.pad);return et>Pe&&ct>Ke&&(et-Pe)*(ct-Ke)<Ee.most*E*A?{x:Pe,y:Ke,w:et-Pe,h:ct-Ke}:null},Ze=(l,h,E,A,X=!1,y=!1)=>{const f=A!==void 0?A:l.lens(h);let F=ia.get(l);if(F||ia.set(l,F={sent:[],box:""}),!f||f.width<2||f.height<2){l.ctx.clearRect(0,0,l.canvas.width,l.canvas.height),F.sent.length=0;return}const Q=`${f.left}|${f.top}|${f.width}|${f.height}`;if(Q!==F.box){F.box=Q;const te=l.canvas.style;te.left=`${f.left}px`,te.top=`${f.top}px`,te.width=`${f.width}px`,te.height=`${f.height}px`}const ge=Math.min(window.devicePixelRatio||1,2),ke=Math.max(2,Math.round(f.width*ge)),ue=Math.max(2,Math.round(f.height*ge));(l.canvas.width!==ke||l.canvas.height!==ue)&&(l.canvas.width=ke,l.canvas.height=ue,F.sent.length=0);const z=f.unit,ie=f.refraction;let ce=!0,Pe,et;const Ke=!!ie&&ie.paint.length>1,ct=v(f,ge),gt=ie?.part?J(l,f,ge,ke,ue,ct):null;if(ie){Pe=W.get(l),Pe||W.set(l,Pe={back:{tex:null,w:0,h:0},front:{tex:null,w:0,h:0},w:0,h:0,skip:0,at:0,held:null,near:-1/0});const te=performance.now(),ha=Pe.w===ke&&Pe.h===ue&&Pe.skip===ct,da=be(Pe.held,gt);ee.active&&Math.abs(ee.x-f.screenX)<=f.width/2+Fe.reach&&Math.abs(ee.y-f.screenY)<=f.height/2+Fe.reach&&(Pe.near=te);const ba=y&&te-Pe.near>Fe.after;if(ce=!E&&ha&&da&&(X||ba||te-Pe.at<xe),!ce){const La=ct?Math.max(2,Math.ceil(ke/2**ct)):ke,Pa=ct?Math.max(2,Math.ceil(ue/2**ct)):ue,ta=S(La,Pa,Ke?ke:0,Ke?ue:0);ta.back.ctx.setTransform(1,0,0,1,0,0),ta.back.ctx.clearRect(0,0,La,Pa),ct?ta.back.ctx.setTransform(La/f.width,0,0,Pa/f.height,0,0):ta.back.ctx.setTransform(ge,0,0,ge,0,0),Ke&&ta.front&&(ta.front.ctx.setTransform(1,0,0,1,0,0),ta.front.ctx.clearRect(0,0,ke,ue),ta.front.ctx.setTransform(ge,0,0,ge,0,0)),ce=ie.paint(ta.back.ctx,(ta.front??M).ctx)===!1&&ha&&da,ce||(et=ta,Pe.w=ke,Pe.h=ue,Pe.skip=ct,Pe.at=te)}}ft.length=xt.length=Rt.length=0;const Tt=ie?G((1-ie.frost)/.4):0,Ge=f.strength*Math.max(0,f.tune?.mirror??1)*Tt,tt=Ge>.001?f.reflection:void 0;if(h&&f.reflection&&!tt){const te=ne.get(l);te&&(te.due=!0)}let De,St=!1,Qt,Vt=-1;if(tt){let te=ne.get(l);te||(Y(),ne.set(l,te={pic:{tex:null,w:0,h:0},was:{tex:null,w:0,h:0},next:{tex:null,w:0,h:0},since:0,over:0,even:!1,dx:0,dy:0,glance:null,w:0,h:0,at:0,left:0,top:0,reach:0,due:!0,timer:0,busy:!1})),Qt=te;const ha=te,da=G(tt.height*vt.reach,vt.reachMin,Math.max(vt.reachMin,vt.reachMax)),ba=Math.max(2,Math.ceil((f.width+2*da)*pe)),La=Math.max(2,Math.ceil((f.height+2*da)*pe)),Pa=performance.now();if((h||tt.live&&E||te.w!==ba||te.h!==La||te.reach!==da)&&(te.due=!0),!(te.due&&te.w&&l.around==="moving"&&!tt.live)){if(te.due&&te.w&&Ie&&!tt.live&&Pa-te.at<se)te.busy=!0;else if(te.due&&te.w&&Pa-te.at<Me)te.timer||(te.timer=window.setTimeout(()=>{ha.timer=0,ne.get(l)===ha&&(l.repaint=!0,fe())},Me-(Pa-te.at)));else if(te.due){te.due=!1,(K.canvas.width!==ba||K.canvas.height!==La)&&(K.canvas.width=ba,K.canvas.height=La);const ta=K.ctx;ta.setTransform(1,0,0,1,0,0),ta.clearRect(0,0,ba,La),ta.setTransform(pe,0,0,pe,da*pe,da*pe),tt.paint(ta,da),De=te,te.since&&Pa-te.since>=te.over&&q(te);const js=Math.max(0,tt.live?Math.min(vt.fade,Me):vt.fade),qs=te.pic.tex!==null&&te.w===ba&&te.h===La&&te.reach===da,ls=js>0?oe(K.canvas):null;qs&&ls&&te.glance&&B(ls,te.glance)&&Y()?(St=!0,te.since=Pa,te.over=js,te.even=!!tt.live,te.dx=(f.left-te.left)*pe/ba,te.dy=-(f.top-te.top)*pe/La):qs||(te.since=0),te.glance=ls,te.w=ba,te.h=La,te.at=Pa,te.left=f.left,te.top=f.top,te.reach=da,de.push(te),ce=!1}}if(te.since){ce=!1;const ta=(Pa-te.since)/te.over;Vt=ta>=1?1:te.even?ta:.5-.5*Math.cos(Math.PI*ta),ta<1&&b.add(l)}U("uAroundBox",(te.left-f.left-te.reach)/z,(te.top-f.top-te.reach)/z,te.w/pe/z,te.h/pe/z),U("uAroundScale",pe*z),U("uReach",da/z)}else U("uAroundBox",0,0,1,1),U("uAroundScale",1),U("uReach",0);U("uTextured",ie?1:0),U("uRefract",ie?.refract??0),U("uMag",ie?.magnify??0),U("uDisp",ie?.dispersion??0),U("uBlurCenter",ie?.blurCenter??0),U("uBlurEdge",ie?.blurEdge??0),U("uBlurShift",Math.log2(Math.max(z*ge/2.27,.001))),U("uFrost",ie?.frost??0),U("uBackSkip",ct),U("uFrostBlur",Math.max(0,ie?.blur??0)/z),U("uFrostMix",G(ie?.blurMix??1));const oa=Math.max(0,ie?.radial??0);U("uRadial",oa*window.innerWidth/z,oa*window.innerHeight/z);const He=ie?.bezel&&ie.bezel.depth>0?ie.bezel:void 0;U("uBezel",He?He.depth/z:0,He?He.bend/z:0,He?G(He.zoom??1,.25,8):1,He?Math.max(0,He.split??0):0),U("uBezelShine",He?G(He.shine??0):0),U("uCssPx",1/z),U("uSize",ke,ue),U("uRoom",Math.max(0,f.room?.x??0)*ge,Math.max(0,f.room?.top??0)*ge),U("uUnit",z*ge),U("uDevicePx",1/(z*ge)),U("uCenter",f.cx/z,f.cy/z),U("uHalf",Math.max(f.hx/z,.5),Math.max(f.hy/z,.5));const It=Math.max(0,Math.min(f.radius,f.hx-.5,f.hy-.5)/z);U("uRadius",It);const ma=ie?He?He.depth/z:f.band??0:0;U("uBand",ma);const _t=te=>Math.min(Math.max(te,ma),Math.max(0,(Math.min(f.hx,f.hy)-.5)/z));U("uFieldRadius",_t(It));const[ga,Fa,Sa,Ya]=f.corners?f.corners.map(te=>Math.max(0,Math.min(te,f.hx-.5,f.hy-.5)/z)):[It,It,It,It];U("uCorners",ga,Fa,Sa,Ya),U("uFieldCorners",_t(ga),_t(Fa),_t(Sa),_t(Ya)),U("uBodyX",f.bodyX/z),U("uDrop",(f.droplet?.x??0)/z,(f.droplet?.r??0)/z,(f.droplet?.k??0)/z);const za=f.droplets,yo=za?Math.min(nn.length,za.length):0;U("uDropCount",yo);for(let te=0;te<yo;te++)U(nn[te],za[te].x/z,za[te].y/z,za[te].r/z,za[te].k/z);const ea=f.blob;U("uBlob",(ea?.x??0)/z,(ea?.y??0)/z,(ea?.hx??0)/z,(ea?.hy??0)/z),U("uBlobShape",(ea?.r??0)/z,(ea?.k??0)/z),U("uBlobNeck",(ea?.neck?.x??0)/z,(ea?.neck?.w??0)/z),U("uBlobFade",ea?.fade?.amount??0,ea?.fade?.reach??.5);const Ea=ea?.material;U("uBlobMat",G(Ea?.frost??0),Math.max(0,Ea?.blur??0)/z,Math.max(.05,Ea?.bendCurve??1.6),.35*Math.max(.05,Ea?.bendDepth??1)),U("uBlobLine",Math.max(0,Ea?.borderWidth??0)/z,G(Ea?.borderAlpha??0),Ea?1:0,G(Ea?.borderShade??1));const sa=Ea?.color??f.color;U("uBlobLook",sa[0],sa[1],sa[2],Math.max(0,Ea?.saturation??f.tune?.saturation??1)),U("uBevel",Math.max(f.bevel,2));const Ut=f.tune??{};U("uRim",.55*f.strength*(Ut.rim??1)),U("uCaustic",.08*f.strength*(Ut.caustic??1)),U("uInner",.1*f.strength*(Ut.inner??1)),U("uTopRefl",.3*f.strength*(Ut.reflection??1)),U("uTopBase",.02*f.strength*(Ut.reflection??1)),U("uRimWidth",Math.max(.05,Ut.rimWidth??1)),U("uFresnel",.02*(Ut.fresnel??1));const Va=f.reflection?G(f.reflection.height*vt.reach,vt.reachMin,Math.max(vt.reachMin,vt.reachMax)):0,ro=Math.max(.01,vt.depth)*Math.max(1,Math.min(f.hx,f.hy,Va||1/0))/z;U("uMirror",G(vt.line)*Ge,vt.band*Ge,ro,G(vt.dim)),U("uSoft",Math.max(0,vt.soft)*Va/z);const Mo=Math.max(vt.near+vt.mid+vt.far,.001);U("uSeen",vt.near/Mo,vt.mid/Mo,vt.far/Mo,Math.max(0,vt.gain)),U("uBounce",Math.max(0,vt.bounce),G(vt.tint)*Tt),U("uFall",Math.max(.05,vt.fall)),U("uUnder",Math.max(0,vt.under),Math.max(vt.under+.001,vt.underFull)),U("uBendCurve",Math.max(.05,Ut.bendCurve??1.6)),U("uEdgeBand",.35*Math.max(.05,Ut.bendDepth??1)),U("uSaturation",Math.max(0,Ut.saturation??1)),U("uFrostEdge",Math.max(.05,Ut.frostEdge??1)),U("uShadow",f.shadow*f.strength),U("uShadowSoft",f.shadowSoftness),U("uShadowOffset",f.shadowOffset),U("uShadowFlush",f.shadowFlush?1:0),U("uSurface",...f.surface),U("uColor",...f.color),U("uEdgeClear",f.edgeClear),U("uBorder",...f.border??f.color);const Wa=f.outline&&f.outline.alpha>0?Math.max(0,f.outline.width):0;U("uBorderWidth",f.border?(Math.max(0,f.borderWidth??1)+Wa)/z:0),U("uOutline",...f.outline?.color??f.color,Wa?G(f.outline.alpha):0),U("uOutlineWidth",Wa/z),U("uBorderAlpha",G(f.borderAlpha??1));const{aim:Xa,mix:Na}=ya(f);U("uLightDir",Math.cos(Xa),Math.sin(Xa)),U("uLightMix",Na);const na=f.glow??me(l);U("uGlow",(na?.x??0)/z,(na?.y??0)/z,(na?.r??0)/z,Math.max(0,na?.amount??0)),U("uGlowHalo",na?.halo?na.halo.around==="blob"&&ea?2:1:0,G(na?.halo?.amount??0)),U("uGlowBlob",G(na?.blob??1));let Xt=Se.get(l);const Ka=f.lightOf&&f.lightOf!==l?Se.get(f.lightOf):void 0;if(Ka)Xt={...Ka,x:Ka.x+Ka.sx-Ka.bodyX-f.screenX,y:Ka.y+Ka.sy-f.screenY};else if(f.pointerLight!==!1){if(!Xt){const ha=Te(l);Xt={glow:{x:0,v:0},x:0,y:0,press:!1,key:!1,free:!!ha&&getComputedStyle(ha).pointerEvents==="none",sx:0,sy:0,hx:0,hy:0,bodyX:0,blob:null,onBlob:!1},Se.set(l,Xt)}Xt.sx=f.screenX+f.bodyX,Xt.sy=f.screenY,Xt.hx=f.hx,Xt.hy=f.hy,Xt.bodyX=f.bodyX,Xt.blob=ea?{x:ea.x,y:ea.y,hx:ea.hx,hy:ea.hy}:null;const te=Xt.press||le.id!==-1&&Nt(l,Xt)&&Ae(l);te!==Xt.press&&(je=!0,te&&(Xt.x=le.x-f.screenX,Xt.y=le.y-f.screenY,Xt.onBlob=Mt(Xt)&&(Math.abs(le.x-Xt.sx)>Xt.hx||Math.abs(le.y-Xt.sy)>Xt.hy))),Xt.press=te}const Eo=Xt?Ma(Xt,f):null;Eo?U("uLight",Eo[0]/z,Eo[1]/z,Eo[2]/z,Eo[3]):U("uLight",0,0,1,0);const Ga=l.button===!0&&Ha.on?Ht.get(l):void 0,No=Ga?Math.min(qe,Ga.length/Ft):0;U("uNearCount",No),No&&U("uNearFade",Math.max(.01,Ha.lightFade));for(let te=0;te<No;te++){const ha=Kt[te];for(let da=0;da<ha.length;da++){const ba=te*Ft+da*4;U(ha[da],Ga[ba],Ga[ba+1],Ga[ba+2],Ga[ba+3])}U(Zt[te],Ga[te*Ft+Ft-2],Ga[te*Ft+Ft-1])}if(ce&&F.sent.length===ft.length&&ft.every((te,ha)=>te===F.sent[ha]))return;F.sent=ft.slice(),(t.width<ke||t.height<ue)&&(t.width=Math.max(t.width,ke),t.height=Math.max(t.height,ue)),e.viewport(0,0,ke,ue),e.activeTexture(e.TEXTURE0),Pe&&et?Pe.held=m(Pe.back,et.back.canvas,!0,gt):e.bindTexture(e.TEXTURE_2D,Pe?.back.tex??Je.back),e.activeTexture(e.TEXTURE1),Pe&&et?.front&&Ke?m(Pe.front,et.front.canvas,!1):e.bindTexture(e.TEXTURE_2D,Ke&&Pe?.front.tex||Je.front),De&&St?([De.pic,De.was]=[De.was,De.pic],e.activeTexture(e.TEXTURE5),m(De.next,K.canvas,!0)):De&&(e.activeTexture(De.since?e.TEXTURE5:e.TEXTURE2),m(De.since?De.next:De.pic,K.canvas,!0)),Qt?.since&&(Vt>=1?q(Qt):Xe(Qt,Vt,ke,ue)),e.activeTexture(e.TEXTURE2),e.bindTexture(e.TEXTURE_2D,Qt?.pic.tex||Je.back),Ve();const Xs=ie&&!ea?.material?Math.max(0,ie.blur??0)*Math.min(1,Math.max(.05,Ut.frostEdge??1))*ge:0,$a=Xs>=Ce.sigma&&4*f.hx*f.hy*ge*ge>=Ce.area?Math.min(Ce.most,Math.floor(Xs/Ce.texel)):0,Gs=$a>=2?Math.ceil(ke/$a)+1:0,Hs=$a>=2?Math.ceil(ue/$a)+1:0;if($a>=2&&Dt(Gs,Hs)){const te=1/($a*We.w),ha=1/($a*We.h);e.activeTexture(e.TEXTURE3),e.bindTexture(e.TEXTURE_2D,Je.front),e.bindFramebuffer(e.FRAMEBUFFER,We.fbo),e.invalidateFramebuffer(e.FRAMEBUFFER,[e.COLOR_ATTACHMENT0]),e.viewport(0,0,Gs,Hs),e.uniform4f(at,1,$a,te,ha),e.drawArrays(e.TRIANGLES,0,3),e.bindFramebuffer(e.FRAMEBUFFER,null),e.viewport(0,0,ke,ue),e.bindTexture(e.TEXTURE_2D,We.tex),e.uniform4f(at,2,$a,te,ha),Qe=2}else Qe&&(e.uniform4f(at,0,1,0,0),Qe=0);const xa=re(f,ge,ke,ue,No,!!na?.halo);xa&&(e.enable(e.SCISSOR_TEST),e.scissor(xa.x,ue-xa.y-xa.h,xa.w,xa.h)),e.drawArrays(e.TRIANGLES,0,3),l.ctx.clearRect(0,0,ke,ue),xa?(e.disable(e.SCISSOR_TEST),l.ctx.drawImage(t,xa.x,t.height-ue+xa.y,xa.w,xa.h,xa.x,xa.y,xa.w,xa.h)):l.ctx.drawImage(t,0,t.height-ue,ke,ue,0,0,ke,ue),l.drawn?.()},kt=new Set,Ue=l=>{let h=!1;for(const E of[...kt])E(l)?h=!0:kt.delete(E);return h};let dt=!1,$e=0;const Et=l=>{const h=$e?Math.min((l-$e)/1e3,.03333333333333333):.016666666666666666;$e=l,dt=Ue(h),dt?requestAnimationFrame(Et):$e=0},$t=()=>{dt||!kt.size||(dt=!0,requestAnimationFrame(Et))};let jt=0,ht=0;const Z=l=>{if(jt=0,qt)return;const h=ht?Math.min((l-ht)/1e3,1/30):1/60;ht=l;const E=mt.matches,A=ee.active&&!E?1:0,X=ee.mix;ee.mix+=(A-ee.mix)*Math.min(1,h*6),Math.abs(ee.mix-A)<.002&&(ee.mix=A);const y=ee.moved||ee.mix!==X;ee.moved=!1;let f=ee.mix!==A;Ie=Ye||f,Ue(h)&&(f=Ie=!0);const F=[];let Q=!1,ge=!1,ke=pa;pa=!1;for(const ue of Pt){const z=ue.step(h,E),ie=va(ue,h,E),ce=z||ie,Pe=rt(ue,h,E),et=Be(ue,h,E),Ke=Pe||et;(ce||Ke)&&(f=Ie=!0);const ct=ue.button===!0;ct&&ue.visible!==Aa.has(ue)&&(ke=!0);let gt=b.delete(ue);if(!ue.visible)continue;const Tt=ue.repaint===!0;if(ue.around==="changed"){const Ge=ne.get(ue);Ge&&Q?ge=!0:(ue.around=void 0,Ge&&(Q=gt=Ge.due=!0))}if(ce||Ke||ue.dirty||Tt||y||gt){const Ge=!(ce||Ke||ue.dirty||Tt||y),tt=ue.dirty;ue.dirty=!1,ue.repaint=!1;const De=!(ce||Ke||tt||Tt);ct?F.push({v:ue,refresh:tt,repaint:ce||tt||Tt,kept:Ge,lightOnly:De}):Ze(ue,tt,ce||tt||Tt,void 0,Ge,De)}}if(F.length||ke){const ue=new Map;for(const ce of F)ue.set(ce.v,ce.v.lens(ce.refresh));const{changed:z,regrouped:ie}=I(ue);for(const ce of F)Ze(ce.v,ce.refresh,ce.repaint||ie.has(ce.v),ue.get(ce.v),ce.kept,ce.lightOnly&&!z.has(ce.v)&&!ie.has(ce.v));for(const ce of z)ce.visible&&!F.some(Pe=>Pe.v===ce)&&Ze(ce,!1,ie.has(ce),ue.get(ce))}if(je&&(f=!0),je=!1,f)for(const ue of de)ue.busy=!0;if(de.length=0,Ye=f,f)fe();else{jt||(ht=0);let ue=!1;for(const[z,ie]of ne)ie.busy&&(ie.busy=!1,ie.due=!0,ie.at=0,z.repaint=!0,ue=!0);ue&&fe()}(b.size||ge)&&fe()},fe=()=>{!jt&&!qt&&(jt=requestAnimationFrame(Z))},_e=()=>{for(const l of Pt)l.dirty=!0;fe()},lt=120,ot={at:0,timer:0,boxes:new Set,beside:new Set},ae=()=>{const l=lt-(performance.now()-ot.at);if(l>1){ot.timer=window.setTimeout(ae,l);return}ot.timer=0,ot.boxes.clear();let h=!1;for(const E of ot.beside)Pt.has(E)&&(E.around="changed",h=!0);ot.beside.clear(),h&&fe()};window.addEventListener("scroll",l=>{const h=l.target instanceof Element?l.target:null;if(!(!h||!ne.size)){if(!ot.boxes.has(h)){ot.boxes.add(h);let E;for(const[A,X]of ne){if(!A.visible||!X.w||ot.beside.has(A)||h.contains(A.canvas))continue;E??=h.getBoundingClientRect();const y=A.canvas.getBoundingClientRect();E.right>y.left-X.reach&&E.left<y.right+X.reach&&E.bottom>y.top-X.reach&&E.top<y.bottom+X.reach&&(ot.beside.add(A),A.around="moving")}}ot.at=l.timeStamp,ot.timer||(ot.timer=window.setTimeout(ae,lt))}},{passive:!0,capture:!0}),window.addEventListener("pointermove",l=>{l.pointerType==="mouse"&&(ee.x=l.clientX,ee.y=l.clientY,ee.active=!0,ee.moved=!0,fe())},{passive:!0}),document.documentElement.addEventListener("pointerleave",()=>{ee.active=!1,ee.moved=!0,fe()}),window.addEventListener("pointerdown",l=>{if(l.button!==0||mt.matches||!(l.target instanceof Node)||so.has(l))return;let h=null,E=null;for(const y of Pt){const f=Te(y);if(!(y.pull!==!0||!f||!f.contains(l.target)||f.matches(':disabled, [data-disabled], [aria-disabled="true"]'))){if(ze.get(y)?.by)return;(!E||E.contains(f))&&(h=y,E=f)}}if(!h||!E)return;const A=it(h);if(!A.moved){const y=getComputedStyle(E).translate;A.own=!y||y==="none"?null:y.split(" ")}const X=ut(E,A);A.by={id:l.pointerId,x:l.clientX,y:l.clientY,nowX:l.clientX,nowY:l.clientY,cx:X.x,cy:X.y,lastX:X.x,lastY:X.y,size:Math.max(E.offsetWidth,E.offsetHeight)},A.driftX=A.driftY=0,h.held=!0,fe()},{passive:!0,capture:!0}),window.addEventListener("pointermove",l=>{for(const h of ze.values())h.by?.id===l.pointerId&&(h.by.nowX=l.clientX,h.by.nowY=l.clientY,fe())},{passive:!0,capture:!0});const we=l=>{for(const[h,E]of ze)E.by?.id===l.pointerId&&(la(h,E),fe())};window.addEventListener("pointerup",we,{passive:!0,capture:!0}),window.addEventListener("pointercancel",we,{passive:!0,capture:!0});const he=()=>{ee.moved=!0,fe()};window.addEventListener("pointermove",l=>{l.pointerId===le.id&&(le.x=l.clientX,le.y=l.clientY,le.over=l.target,he())},{passive:!0,capture:!0}),window.addEventListener("pointerdown",l=>{l.button!==0||so.has(l)||(le.x=l.clientX,le.y=l.clientY,le.over=l.target,le.id=l.pointerId,he())},{passive:!0,capture:!0});const Wt=l=>{if(l.pointerId===le.id){le.id=-1;for(const h of Se.values())h.press=!1;he()}};window.addEventListener("pointerup",Wt,{passive:!0,capture:!0}),window.addEventListener("pointercancel",Wt,{passive:!0,capture:!0}),window.addEventListener("pointerdown",l=>{if(l.button!==0||so.has(l)||!(l.target instanceof Node))return;const h=l.target instanceof Element?l.target.closest(Ne):null,E=h&&!h.matches('[data-disabled], [aria-disabled="true"]')?h:null;let A=null,X=null;for(const f of Pt){const F=Te(f);!F||F.matches(':disabled, [data-disabled], [aria-disabled="true"]')||(f.button===!0?!(f.pressArea??F).contains(l.target):!E||f.choices===!1||!f.visible||!F.contains(E))||(!X||X.contains(F))&&(A=f,X=F)}const y=A&&Oe(A,l.clientX,l.clientY,A.button===!0?void 0:E??void 0);y&&(y.by=l.pointerId)},{passive:!0,capture:!0});const Yt=l=>{for(const h of ye.values())h.by===l.pointerId&&(h.by=-1,fe())};window.addEventListener("pointerup",Yt,{passive:!0,capture:!0}),window.addEventListener("pointercancel",Yt,{passive:!0,capture:!0});const Jt=l=>{if(l.key!==" "&&l.key!=="Enter")return;const h=l.type==="keydown";if(h&&l.repeat)return;if(!h){for(const F of ye.values())F.key=!1;return fe()}const E=document.activeElement;if(!E)return;const A=E.closest(Ne),X=A&&!A.matches('[data-disabled], [aria-disabled="true"]')?A:null;let y=null,f=null;for(const F of Pt){const Q=Te(F);if(!(!Q||Q.matches(':disabled, [data-disabled], [aria-disabled="true"]')))if(F.button===!0){if(!E.contains(F.canvas))continue;const ge=Oe(F);ge&&(ge.key=!0)}else X&&F.choices!==!1&&F.visible&&Q.contains(X)&&(!f||f.contains(Q))&&(y=F,f=Q)}if(y&&X){const F=X.getBoundingClientRect(),Q=Oe(y,F.left+F.width/2,F.top+F.height/2,X);Q&&(Q.key=!0)}fe()};window.addEventListener("keydown",Jt,!0),window.addEventListener("keyup",Jt,!0),window.addEventListener("focusout",()=>{for(const l of ye.values())l.key=!1;fe()},!0);const wt=l=>{if(l.key!==" "&&l.key!=="Enter")return;const h=l.type==="keydown";if(h&&l.repeat)return;const E=document.activeElement;for(const[A,X]of Se){const y=h&&!X.free&&!!E&&E.contains(A.canvas);y&&!X.key&&!X.press&&(X.x=X.bodyX,X.y=0),X.key=y}fe()};return window.addEventListener("keydown",wt,!0),window.addEventListener("keyup",wt,!0),window.addEventListener("focusout",()=>{for(const l of Se.values())l.key=!1;fe()},!0),new MutationObserver(_e).observe(document.documentElement,{attributes:!0,attributeFilter:["class","data-theme","style"]}),new MutationObserver(_e).observe(document.body,{attributes:!0,attributeFilter:["data-theme"],subtree:!0}),window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change",_e),window.addEventListener("resize",_e,{passive:!0}),t.addEventListener("webglcontextlost",()=>{qt=!0;for(const l of Pt)l.lost(),l.ctx.clearRect(0,0,l.canvas.width,l.canvas.height);for(const[l,h]of ze){const E=Te(l);l.held=!1,E&&h.moved&&(E.style.translate=""),E&&h.scaled&&(E.style.scale="")}ze.clear(),$t(),Ko=void 0}),{add:l=>{Pt.add(l),pa=!0,fe()},remove:l=>{Pt.delete(l),Se.delete(l),ye.delete(l),l.button===!0&&(pa=!0,fe()),Ht.delete(l),Aa.delete(l),l.near=void 0;const h=ze.get(l);if(h){ze.delete(l),l.held=!1;const X=Te(l);X&&h.moved&&(X.style.translate=""),X&&h.scaled&&(X.style.scale="")}const E=ne.get(l);E&&(ne.delete(l),b.delete(l),clearTimeout(E.timer),e.deleteTexture(E.pic.tex),e.deleteTexture(E.was.tex),e.deleteTexture(E.next.tex));const A=W.get(l);A&&(W.delete(l),e.deleteTexture(A.back.tex),e.deleteTexture(A.front.tex))},wake:fe,light:(l,h)=>{l.button===!0||h?.press?Oe(l,void 0,void 0,void 0,h?.on,h?.press===!0&&l.button!==!0,h?.brief):Oe(l,void 0,void 0,h?.on??Te(l)??void 0,void 0,!1,h?.brief)},lit:l=>(ye.get(l)?.glow.x??0)>.004||(Se.get(l)?.glow.x??0)>.004,drive:l=>(kt.add(l),qt?$t():fe(),()=>void kt.delete(l)),resolveColor:ve}}let Ko;function Ua(){return typeof window>"u"?null:(Ko===void 0&&(Ko=Ni()),Ko)}const rn=1.08,$i=1.04,ln=.08,Oi=6,Ii=.25,cn=new WeakMap,un=.16,dn=.15,Io={x:24,y:20},So={amount:.5,in:30,out:5,even:4,back:12},Zo={after:120,apart:50};let hn=0,Jn=0;function Qn(t,e){const a=()=>{const n=Math.max(hn,Jn+Zo.after)-performance.now();if(n>0)return t(window.setTimeout(a,n));hn=performance.now()+Zo.apart,t(0),e()};t(window.setTimeout(a,Zo.after))}const hs=24,fs=128,Ui=`
${Kn}
/* Layered, so a utility class on the host (absolute, fixed) still wins over relative. */
@layer components{:where([data-glass-host]){position:relative;isolation:isolate}}
/* Unlayered on purpose: once the glass draws, it must beat the host's own fill utilities. */
/* No grey flash on a tap: the glass answers the press itself. */
[data-glass-host],[data-glass-anchor]{-webkit-tap-highlight-color:transparent}
[data-glass-host][data-glass-ready]{background:transparent!important;border-color:transparent!important;box-shadow:none!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important}
@keyframes glass-marquee{to{transform:translateX(-50%)}}
[data-glass-marquee]{animation:glass-marquee var(--glass-marquee-duration,5s) linear infinite}
/* Swapped labels and icons rise from a soft blur; a check draws itself in. */
@keyframes glass-in{from{opacity:0;filter:blur(3px);transform:translateY(4px)}}
[data-glass-in]{animation:glass-in var(--glass-swap-time,.38s) var(--glass-swap-ease,cubic-bezier(.2,.8,.2,1)) both}
/* What a button says changes letter by letter, each letter out of a blur and the dark (GlassSwap). */
@keyframes glass-letter{from{opacity:0;filter:blur(10px) brightness(0)}}
[data-glass-letter]{animation:glass-letter var(--glass-letter-time,.4s) var(--glass-letter-ease,ease-out) both;animation-delay:calc(var(--glass-c,0) * .01s)}
@keyframes glass-draw{from{stroke-dashoffset:25}}
[data-glass-draw]{stroke-dasharray:25;animation:glass-draw .42s cubic-bezier(.65,0,.35,1) .12s both}
@keyframes glass-spin{to{transform:rotate(1turn)}}
[data-glass-spin]{animation:glass-spin .8s linear infinite}
[data-glass-ready] [data-glass-fallback]{visibility:hidden}
/* A hidden fallback stops moving too. Its marquee ran on unseen, on the main thread, and made the browser work out the page's layers again on every frame of anything else on the page. */
[data-glass-ready] [data-glass-fallback] [data-glass-marquee]{animation:none}
/* Reduced motion keeps what is not movement: a swap fades, a spinner breathes instead of turning. */
@keyframes glass-fade{from{opacity:0}}
@keyframes glass-breathe{50%{opacity:.35}}
@media (prefers-reduced-motion:reduce){[data-glass-marquee],[data-glass-draw]{animation:none}[data-glass-in],[data-glass-letter]{animation:glass-fade .15s ease-out both}[data-glass-spin]{animation:glass-breathe 1.6s ease-in-out infinite}}
`;function Fs(t,e){if(Object.is(t,e))return!0;if(Array.isArray(t)&&Array.isArray(e))return t.length===e.length&&t.every((o,s)=>Fs(o,e[s]));if(!N.isValidElement(t)||!N.isValidElement(e)||t.type!==e.type||t.key!==e.key)return!1;const a=t.props,n=e.props;for(const o of new Set([...Object.keys(a),...Object.keys(n)])){const s=a[o],r=n[o];if(o==="children"){if(!Fs(s,r))return!1}else if((o==="icon"||(s===null||typeof s!="object")&&typeof s!="function"||(r===null||typeof r!="object")&&typeof r!="function")&&!Object.is(s,r)&&!(typeof s=="function"&&typeof r=="function"))return!1}return!0}function Fo({children:t}){const[e,a]=N.useState({look:t,turn:0}),n=Array.isArray(t);if(!n&&!Fs(e.look,t)&&a({look:t,turn:e.turn+1}),n)return w.jsx(w.Fragment,{children:t.map((o,s)=>w.jsx(Fo,{children:o},s))});if(e.turn===0||t===null||t===void 0||typeof t=="boolean")return w.jsx(w.Fragment,{children:t});if(typeof t=="string"||typeof t=="number"){const o=String(t);return w.jsxs(w.Fragment,{children:[w.jsx("span",{"aria-hidden":!0,children:Array.from(o,(s,r)=>w.jsx("span",{"data-glass-letter":"",style:{"--glass-c":r},children:s},r))},e.turn),w.jsx("span",{className:"sr-only",children:o})]})}return w.jsx("span",{"data-glass-in":"",style:{display:"inline-flex"},children:t},e.turn)}const Lo="duration-[320ms] ease-[cubic-bezier(0.4,0,0.6,1)] motion-reduce:transition-none";function er({word:t,shown:e,keep:a=!1,children:n}){const o=N.useRef(null),s=N.useRef(null),[r,c]=N.useState();if(N.useLayoutEffect(()=>{const d=o.current,p=s.current;if(!d)return;const m=()=>{const M=parseFloat(getComputedStyle(d).width),$=p?parseFloat(getComputedStyle(p).width):0;M>0&&($>0||!p)&&c(R=>R&&R.word===M&&R.icon===$?R:{word:M,icon:$})};m();const g=new ResizeObserver(m);return g.observe(d),p&&g.observe(p),()=>g.disconnect()},[a]),a){const d=`max(var(--glass-open, 0), ${e?1:0})`;return w.jsxs("span",{className:"inline-flex items-center",children:[n,w.jsx("span",{"aria-hidden":!e,className:`block overflow-hidden [interpolate-size:numeric-only] transition-[width,opacity] ${Lo}`,style:r?{width:`calc(${r.word}px * ${d})`,opacity:d}:{maxWidth:`calc(999px * ${d})`,opacity:d},children:w.jsx("span",{ref:o,className:"block w-max ps-[var(--glass-gap,0.5em)] whitespace-nowrap",children:t})})]})}const u=r||e?"":"w-0",i=`col-start-1 row-start-1 transition-opacity ${Lo}`;return w.jsxs("span",{className:`relative grid items-center overflow-hidden [interpolate-size:numeric-only] transition-[width] ${Lo}`,style:{width:r&&(e?r.word:r.icon)},children:[w.jsx("span",{"aria-hidden":!e,className:`block ${i} ${u}`,style:{opacity:e?1:0},children:w.jsx("span",{ref:o,className:"block w-max whitespace-nowrap",children:t})}),w.jsx("span",{ref:s,"aria-hidden":e,className:`flex w-max items-center justify-self-start ${i}`,style:{opacity:e?0:1},children:n})]})}const ps=new WeakSet;function Wi(t){const e=Ua();if(!e||ps.has(t))return;ps.add(t);const a=new Map;let n=0;e.drive(o=>{let s=!1;const r=t.querySelectorAll("[data-glass-host]");for(const c of t.matches("[data-glass-host]")?[t,...r]:r){const u=c.getBoundingClientRect(),i=`${u.left.toFixed(2)}|${u.top.toFixed(2)}|${u.width.toFixed(2)}|${u.height.toFixed(2)}`;i!==a.get(c)&&(a.set(c,i),c.dispatchEvent(new Event("glass-measure")),s=!0)}return n=s?0:n+o,n<.25&&t.isConnected?!0:(ps.delete(t),!1)})}function zs(){return w.jsx("style",{href:"liquid-glass",precedence:"default",children:Ui})}function Do({material:t="clear",droplet:e="none",tint:a=.6,blur:n=0,backdrop:o,live:s=!1,slack:r=0,except:c,trigger:u,disabled:i=!1,swell:d=!0,pulse:p,pulseHold:m,pull:g=!0,restHeight:M,optics:$}){const R=N.useRef(null),T=N.useRef(e);T.current=e;const x=Math.max(0,typeof r=="number"?r:r.x??0),S=Math.max(0,typeof r=="number"?r:r.y??0),L=typeof r=="object"&&!!r.fixedWidth,v=N.useRef({tint:a,blur:n,optics:$,restHeight:M});v.current={tint:a,blur:n,optics:$,restHeight:M};const W=N.useRef(null);N.useEffect(()=>W.current?.(),[e,a,n,$,M]);const K=N.useRef(null),de=N.useRef(m);de.current=m;const ne=N.useRef(null),pe=N.useRef(e);N.useEffect(()=>{const D=pe.current;pe.current=e,D!==e&&D!=="none"&&e!=="none"&&ne.current?.()},[e]);const b=N.useRef(p);return N.useEffect(()=>{Object.is(b.current,p)||(b.current=p,K.current?.())},[p]),N.useEffect(()=>{const D=R.current,k=D?.parentElement,P=D?.getContext("2d"),_=i?null:Ua();if(!D||!k||!P||!_)return;const oe=t==="clear";let B=0,j=0,Y=!1,q=null,Xe=null,Me=[1,1,1],se=[[1,1,1],[1,1,1]],Ie=null,Ye=1,Je=null,xe=!1,Fe=1,Ce=!1,at=!1,Qe=!1,We=!1,Dt=!1;const O={canvas:document.createElement("canvas"),ctx:null,key:"",at:0,stale:!0,fill:"",size:"",lx:0,ly:0,sx:0,sy:0,pinned:[],painted:[],pins:[],rigid:!1,ex:0,ey:0,a:1,d:1,e:0,f:0,box:{left:0,top:0,right:0,bottom:0},read:"",scrolled:!1,timer:0,near:void 0},Lt={x:0,v:0},ft={x:0,v:0},xt={x:0,v:0},Rt={x:1,v:0},U={x:0,v:0};let nt=[];const Ve=[],ia=(qe,Kt,Zt,Ft)=>{const aa=`${Kt.toFixed(1)}|${Zt.toFixed(3)}|${Ft.toFixed(3)}`;if(Ve[qe]===aa)return;Ve[qe]=aa;const ca=nt[qe].el.style;ca.setProperty("--glass-drop-x",`${Kt.toFixed(1)}px`),ca.setProperty("--glass-drop-size",Zt.toFixed(3)),ca.setProperty("--glass-drop-out",Ft.toFixed(3))};let Pt=0,mt=0,qt=0,Bt=0;const zt=[];let At=0,V=0,ve=0,ee=!1;const le=()=>{ee=!1,We?(ft.v+=Io.x,xt.v+=Io.y):ve=un};let Se=0,je=0,Te="",Mt="",Nt="";const Ae=qe=>{Te!==qe&&(Te=qe,qe?k.style.setProperty("--glass-bend",qe):k.style.removeProperty("--glass-bend"))},rt=()=>1+2*Oi/Math.max(B,1),Ne={canvas:D,ctx:P,dirty:!0,visible:!1,button:d,pull:g&&d,grow:1,step:(qe,Kt)=>{if(Kt){Lt.x=ft.x=xt.x=Lt.v=ft.v=xt.v=0,U.x=Y&&T.current==="apart"?1:0,U.v=0;for(const Ee of zt)Ee.x=U.x,Ee.v=0;return At=U.x?0:1,je=We?1:0,V=ve=Se=0,ee=!1,Ae(""),Rt.x=1,Ne.grow=1,Fe!==1&&(Ne.dirty=!0),Fe=1,!1}const Zt=V>0;V=Math.max(0,V-qe);const Ft=ve>0;ve=Math.max(0,ve-qe);const aa=We||Zt||Ft?1:0,ca=Qe||d&&Ne.held===!0||Zt,Ht=ca?Math.min(rn,rt()):aa?Math.min($i,rt()):1,Aa=pt(Lt,ca?1:0,ua.press,qe),pa=pt(ft,aa,ua.hoverX,qe),ja=pt(xt,aa,ua.hoverY,qe),qa=pt(Rt,Ht,ua.press,qe),C=T.current==="apart"&&Ne.visible&&!Qe,I=nt.length>0;let H=Y?pt(U,C?1:0,I?C?ua.budBody:ua.budIn:C?ua.dropletOut:ua.dropletIn,qe):!1;Bt=I&&C?Bt+qe:0;for(let Ee=0;Ee<nt.length;Ee++){const re=C&&Bt>=Da.wait+(Ee?Da.lead+(Ee-1)*Da.stagger:0);(pt(zt[Ee]??={x:0,v:0},re?1:0,re?ua.budOut:ua.budIn,qe)||C&&!re)&&(H=!0)}At=G(At+(C?-1:1)*qe*12),ee&&(C||U.x<dn)&&le(),Se=G(Se+((Zt?1:0)-Se)*Math.min(1,qe*(Zt?So.in:So.out))),!Zt&&Se<.004&&(Se=0),je=G(je+(aa-je)*Math.min(1,qe*(aa>je?So.even:So.back)));const J=Se*So.amount*2*ln;Ae(Se?`${(1+J*(ft.x-je)*j/Math.max(B,1)).toFixed(4)} ${(1+J*(xt.x-je)).toFixed(4)}`:""),Ne.grow=Rt.x;const be=1-Fe>.004;return Fe=be?Fe+(1-Fe)*Math.min(1,qe*14):1,Aa||pa||ja||qa||H||Zt||Ft||ee||Se>0||be||oe&&s&&Ne.visible},lens:qe=>{if(qe){B=k.offsetWidth,j=k.offsetHeight;const z=getComputedStyle(k),ie=Ge=>Ge.endsWith("%")?Math.min(B,j)*parseFloat(Ge)/100:parseFloat(Ge)||0,ce=ie(z.borderTopLeftRadius);q=ce>=Math.min(B,j)/2-.5?null:ce;const Pe=[ce,ie(z.borderTopRightRadius),ie(z.borderBottomRightRadius),ie(z.borderBottomLeftRadius)];Xe=q!==null&&Pe.some(Ge=>Math.abs(Ge-ce)>.01)?Pe:null;const et=Y,Ke=T.current==="none"?[]:[...k.children].filter(Ge=>Ge.hasAttribute("data-glass-drop"));Y=Ke.length>0;const ct=Ke.length===1?Ke[0].dataset.glassDrop:"",gt=ct==="above"||ct==="beside";nt=Ke.length>1||gt?Ke.map(Ge=>({x:Ge.offsetLeft+k.clientLeft+Ge.offsetWidth/2-B/2,y:Ge.offsetTop+k.clientTop+Ge.offsetHeight/2-j/2,r:Ge.offsetWidth/2,el:Ge})).sort((Ge,tt)=>Ge.x-tt.x).slice(0,4):[],Ve.length=0,Pt=nt.length>1?Math.max(0,B/2-(nt[0].x-nt[0].r-Math.max(0,nt[1].x-nt[1].r-nt[0].x-nt[0].r))):0,mt=ct==="above"?Math.max(0,-j/2-(nt[0].y-nt[0].r)):0,qt=ct!=="beside"?0:nt[0].x<0?-Math.max(0,-B/2-(nt[0].x-nt[0].r)):Math.max(0,nt[0].x+nt[0].r-B/2),Y!==et&&_.wake();const Tt=_.resolveColor(wo(k.parentElement));if(Me=[Tt[0],Tt[1],Tt[2]],oe){const Ge=v.current.optics,tt=.2126*Me[0]+.7152*Me[1]+.0722*Me[2],De=Ge?.tintColor||getComputedStyle(k).getPropertyValue("--glass-tint").trim()||(tt>.5?"":Ge?.dark?.tintColor??""),St=De?_.resolveColor(De):null,Qt=St?[St[0],St[1],St[2]]:tt>.5?[1,1,1]:[0,0,0],Vt=.2126*Qt[0]+.7152*Qt[1]+.0722*Qt[2]>.5?"light":"dark";k.dataset.glassTone!==Vt&&(k.dataset.glassTone=Vt),xe=Vt==="dark",se=[Qt,Qt];const oa=xe?{...Ge,...Ge?.dark}:Ge,He=oa?.borderColor&&(oa.borderAlpha??0)>0?_.resolveColor(oa.borderColor):null;Ie=He?[[He[0],He[1],He[2]],[He[0],He[1],He[2]]]:null,Ye=He?G((oa?.borderAlpha??0)*He[3]):1;const It=(oa?.outlineAlpha??0)>0?_.resolveColor(oa?.outlineColor||"#000000"):null;Je=It?{color:[It[0],It[1],It[2]],alpha:G((oa?.outlineAlpha??0)*It[3])}:null,Fe=1,at=!0}else{const Ge="glassReady"in k.dataset,tt=k.style.transition;k.style.transition="none",Ge&&delete k.dataset.glassReady;const De=getComputedStyle(k),St=_.resolveColor(De.backgroundColor),Qt=De.borderTopStyle==="solid"&&parseFloat(De.borderTopWidth)||0,Vt=_.resolveColor(De.borderTopColor),oa=De.backgroundImage!=="none"||De.borderTopStyle!=="solid"&&De.borderTopStyle!=="none";Ge&&(k.dataset.glassReady="",getComputedStyle(k).backgroundColor),k.style.transition=tt;const He=to(Me,[St[0],St[1],St[2]],St[3]),It=Qt>0&&Vt[3]>.02?to(He,[Vt[0],Vt[1],Vt[2]],Vt[3]):null;Ce=oa||St[3]<.02&&!It;const ma=at?to(se[0],se[1],Fe):He,_t=at&&Ie?to(Ie[0],Ie[1],Fe):It??He,ga=at&&(ma.some((Fa,Sa)=>Math.abs(Fa-He[Sa])>.004)||!!Ie!=!!It);se=[ma,He],Ie=It?[_t,It]:null,Fe=ga?0:1,at=!0,ga&&_.wake()}}if(B<2||j<2)return null;if(Ce)return Dt&&(Dt=!1,delete k.dataset.glassReady),null;const Kt=G(Lt.x,-.12,1.15),Zt=Math.max(.5,Rt.x),Ft=Re(1,Math.min(rn,rt()),Kt)/Zt,aa=j*ln/Zt,ca=nt.length>0,Ht=Y?G(U.x,0,ca?1.2:1.06):0,Aa=ca?Pt*Ht:j*(1+Ii)*Ht,pa=mt*(1-Ht),ja=Math.abs(qt)*(1-Ht),qa=Math.sign(qt),C=Math.max(1,v.current.restHeight??j),I=j/2*Ft+aa*xt.x,H=(B/2-j/2)*Ft+aa*Re(ft.x-xt.x,ft.x*.5,bt(0,.15,Ht)),J=ca?Math.ceil((nt[nt.length-1].x-(B/2-Pt))*Da.overshoot)+2:0,be=Math.max(B/2*Ft+aa*ft.x,!ca&&Ht>.001?H+I:0),Ee=Ne.pulled?.sx??1,re=Ne.pulled?.sy??1,Ze=Ee===1&&re===1?0:Math.max(B,j)<=Gt.smallUntil?Gt.smallStretchMax:Gt.stretchMax,kt=d?Math.ceil(Vn(j)/4)+3:0,Ue=v.current.optics,dt=(Ue?.shadow??1)>0,$e=(d?34:34*.6)*Math.max(.05,Ue?.shadowSoftness??1)*1.5,Et=((d?22:22*.5)*Math.max(0,Ue?.shadowOffset??1)*1.6+$e)/Co,$t=dt&&(Ue?.shadowSoftness??1)>1?Math.ceil(C*$e/Co)+8:0,jt=Ue?.bendMode!=="bezel"?0:Ue.bendDepth===void 0?Math.min(.3*Math.min(B,j),36):G(Ue.bendDepth)*Math.min(B,j)/2,ht=jt>0?{depth:jt,bend:(Ue?.refraction??2)*.5*jt,zoom:Ue?.zoom,split:.2*Math.max(0,Ue?.dispersion??.6),shine:Ue?.rimShine}:void 0,Z=ht&&ht.bend<0?Math.ceil(-ht.bend)+2:0,fe=z=>Math.max(8,Math.ceil(be*(1+z)-B/2+2),kt,J,$t,Z,qt?Math.ceil(Math.abs(qt))+10:0),_e=z=>Math.max(10,Math.ceil(I*(1+z)-j/2+2),kt,Math.ceil($t/3),Z,mt?Math.ceil(mt)+10:0),lt=fe(Ze),ot=_e(Ze),ae=Math.max(dt?Math.round(C*Math.max(.8,Et+.08)+4)+($t?8:0):ot,Z),we=ot+(x>0||S>0?(hs-(Math.ceil(j)+ot+ae)%hs)%hs:0),he=Ze?{x:lt-fe(0),top:ot-_e(0)}:void 0,Wt=x>0&&!L?(fs-(Math.ceil(B)+2*lt)%fs)%fs:0,Yt=`${lt+B/2}px ${we+j/2}px`,Jt=Ee===1&&re===1?"":`${(1/Ee).toFixed(6)} ${(1/re).toFixed(6)}`;(Jt!==Mt||Jt&&Yt!==Nt)&&(D.style.transformOrigin=Nt=Yt,D.style.scale=Mt=Jt);const wt=k.getBoundingClientRect(),l=G(Lt.x),h=C/Co,E=Re(Co*.42,62,l),A=q===null?999:q*(I/(j/2)),X=Xe?Xe.map(z=>z*(I/(j/2))):void 0,{tint:y,blur:f,optics:F}=v.current,Q=Math.max(G(F?.light??1,0,3),1e-4),ge=j*.34*re*bt(0,.15,Ht)*(1-bt(.8,1,Ht)),ke=Math.hypot(I*re,Aa*Ft*Ee/2)-I*re,ue=ca?nt.flatMap((z,ie)=>{const ce=Math.min(zt[ie]?.x??0,1+Da.overshoot),Pe=Re(Da.seed,1,bt(0,Math.min(1,Da.grown+ie*Da.grownStep),ce)),et=Re(Re(nt[0].x,z.x,G(Da.from)),z.x,ce);if(ia(ie,et-z.x,Pe,G(ce)),ce<=.001)return[];const Ke=C*Da.softness*bt(0,.15,ce)*(1-bt(.8,1,ce));return[{x:et,y:z.y+pa/2,r:z.r*Pe,k:Ke*(1-.6*At)}]}):void 0;return{left:-lt-k.clientLeft,top:-we-k.clientTop,width:B+2*lt+Wt,height:j+we+ae,room:he,unit:h,cx:lt+B/2,cy:we+j/2-pa/2,hx:((B/2-Aa/2)*Ft+aa*ft.x)*Ee+ja/2,hy:I*re+pa/2,radius:A,corners:X,bodyX:-Aa/2*Ft*Ee+qa*ja/2,droplets:ue,droplet:!ca&&Ht>.001?{x:H*Ee,r:I*re,k:Re(ge,Math.min(ge,4*ke),At)}:void 0,bevel:(q===null?E:Math.min(E,A/h*1.2))*Math.max(.05,F?.bevel??1),band:q===null||Y?void 0:E*.35*Math.max(.05,F?.bendDepth??1),shadow:.12*Re(.55,1,l)*Math.max(0,F?.shadow??1)/Q,shadowSoftness:34*Re(.6,1,l)*Math.max(.05,F?.shadowSoftness??1),shadowOffset:22*Re(.5,1,l)*Math.max(0,F?.shadowOffset??1),shadowFlush:F?.shadowFlush,strength:Q,tune:F&&{rim:F.rim,rimWidth:F.rimWidth,fresnel:F.fresnel,inner:F.inner,reflection:F.reflection,caustic:F.caustic,mirror:F.mirror,bendCurve:F.bendCurve,bendDepth:F.bendDepth,saturation:F.saturation,frostEdge:F.frostEdge},color:to(se[0],se[1],Fe),border:Ie?to(Ie[0],Ie[1],Fe):void 0,borderAlpha:oe?Ye:void 0,borderWidth:oe?F?.borderWidth:void 0,outline:oe&&Je?{...Je,width:Math.max(0,F?.outlineWidth??1)}:void 0,surface:Me,edgeClear:.2,cursorLight:F?.cursorLight??!0,pointerLight:!0,reflection:oe?{height:C,live:s,paint:(z,ie)=>{const ce=k.getBoundingClientRect(),Pe={left:ce.left+(ce.width-B)/2-lt,top:ce.top+(ce.height-j)/2-we,width:B+2*lt+Wt,height:j+we+ae};Ds(z,(o?k.closest(o):null)??document.body,Pe,ie,{skip:et=>et===k||et.hasAttribute("data-glass-skip")||!!c&&et.matches(c),onStale:Le})}}:void 0,refraction:oe?{paint:z=>{z.translate(lt,we);const ie=Zn(Me),ce=ie!==O.fill;O.fill=ie,z.fillStyle=ie,z.fillRect(-lt,-we,B+2*lt+Wt,j+we+ae);const Pe=(o?k.closest(o):null)??document.body,et=k.getBoundingClientRect(),Ke=et.left+(et.width-B)/2,ct=et.top+(et.height-j)/2,gt=z.canvas,Tt=`${gt.width}:${gt.height}:${Math.round(Ke*2)}:${Math.round(ct*2)}:${Math.round(scrollX)}:${Math.round(scrollY)}`,Ge=performance.now();O.ctx||(O.ctx=O.canvas.getContext("2d"));const tt={left:Ke-lt,top:ct-we,right:Ke+B+lt,bottom:ct+j+ae},De=Ke-O.lx+scrollX-O.sx,St=ct-O.ly+scrollY-O.sy,Qt=O.pinned.filter(sa=>{const Ut=sa.getBoundingClientRect();return Ut.width>0&&Ut.height>0&&Ut.right>tt.left&&Ut.left<tt.right&&Ut.bottom>tt.top&&Ut.top<tt.bottom}),Vt=scrollX===O.sx&&scrollY===O.sy?Qt.every(sa=>O.painted.includes(sa)):O.rigid&&!Qt.length&&!O.pins.some(sa=>sa.right>De-lt&&sa.left<De+B+lt&&sa.bottom>St-we&&sa.top<St+j+ae),oa=!s&&Vt&&O.size===`${gt.width}:${gt.height}`&&Math.abs(De)<.05&&Math.abs(St)<.05,He=z.getTransform(),It=Tt!==O.key,ma=!s&&O.ex+O.ey>0&&Vt&&He.a===O.a&&He.d===O.d&&De-lt>O.box.left-.05&&St-we>O.box.top-.05&&De+B+lt<O.box.right+.05&&St+j+ae<O.box.bottom+.05,_t=O.scrolled;O.scrolled=!1,O.near!==Ne.near&&(O.near=Ne.near,O.stale=!0);const ga=Ge-O.at>(s?12:120),Fa=oa&&_t,Sa=!!O.ctx&&(O.stale||(ma?ce:It&&!oa||ga&&!Fa));if(clearTimeout(O.timer),O.timer=0,O.ctx&&Sa){O.stale=!1,O.key=Tt,O.at=Ge,O.size=`${gt.width}:${gt.height}`,O.lx=Ke,O.ly=ct,O.sx=scrollX,O.sy=scrollY;const sa=s?0:x,Ut=s?0:S,Va=Math.round(sa*He.a),ro=Math.round(Ut*He.d);O.ex=Va,O.ey=ro,O.a=He.a,O.d=He.d,O.e=He.e,O.f=He.f,O.box={left:-lt-sa,top:-we-Ut,right:B+lt+sa,bottom:j+ae+Ut};const Mo={left:tt.left-sa,top:tt.top-Ut,right:tt.right+sa,bottom:tt.bottom+Ut};(O.canvas.width!==gt.width+2*Va||O.canvas.height!==gt.height+2*ro)&&(O.canvas.width=gt.width+2*Va,O.canvas.height=gt.height+2*ro);const Wa=O.ctx;Wa.setTransform(1,0,0,1,0,0),Wa.clearRect(0,0,O.canvas.width,O.canvas.height),Wa.setTransform(He.a,He.b,He.c,He.d,He.e+Va,He.f+ro);const Xa={pinned:[],touched:!1,loose:!1};_o(Wa,Pe,{origin:{left:Ke,top:ct},region:Mo,pinnedIn:tt,skip:Na=>Na===k||Na.hasAttribute("data-glass-skip")||!!Ne.near?.includes(Na)||!!c&&Na.matches(c),onStale:()=>{O.stale=!0,Ne.dirty=!0,_.wake()},found:Xa}),O.pinned=Xa.pinned,O.rigid=!Xa.loose,O.painted=[],O.pins=[];for(const Na of Xa.touched?Xa.pinned:[]){const na=Na.getBoundingClientRect();na.width>0&&na.height>0&&na.right>tt.left&&na.left<tt.right&&na.bottom>tt.top&&na.top<tt.bottom&&(O.painted.push(Na),O.pins.push({left:na.left-Ke,top:na.top-ct,right:na.right-Ke,bottom:na.bottom-ct}))}}z.save(),z.setTransform(1,0,0,1,0,0);const Ya=ma&&!Sa,za=Ya?-Math.round(O.ex+O.a*De+O.e-He.e):-O.ex,yo=Ya?-Math.round(O.ey+O.d*St+O.f-He.f):-O.ey;z.drawImage(O.canvas,za,yo),z.restore(),(Ya?!oa||!_t&&Ge-O.at>Zo.after:Fa&&ga&&!Sa)&&Qn(sa=>O.timer=sa,()=>{O.stale=!0,Ne.repaint=!0,_.wake()});const ea=`${gt.width}:${gt.height}:${za}:${yo}`,Ea=ea!==O.read;return O.read=ea,Ya&&Ea&&(Jn=Ge),Sa||ce||Ea},refract:Re(44,37,l)*Math.max(0,F?.refraction??1),magnify:Math.max(0,F?.magnify??0),dispersion:Math.max(0,F?.dispersion??.12),blurCenter:Math.max(0,F?.clearBlur??.35),blurEdge:Math.max(0,F?.clearBlurEdge??2.2),frost:G(xe?F?.dark?.tint??y:y),blur:f,blurMix:F?.frostMix,radial:F?.bendMode==="radial"?.065*Math.max(0,F?.refraction??1):void 0,bezel:ht}:void 0,screenX:wt.left+wt.width/2,screenY:wt.top+wt.height/2,scale:wt.width/Math.max(B*Ee,.001)}},drawn:()=>{Dt||(Dt=!0,k.dataset.glassReady="")},lost:()=>{delete k.dataset.glassReady,Ne.grow=1}},ye=()=>k.matches(":disabled, [aria-disabled='true']"),Le=()=>{Ne.dirty=!0,_.wake()};W.current=Le,ne.current=()=>{!d||k.matches(":disabled")||(Y&&T.current==="merged"&&U.x>=dn?ee=!0:le(),Le())},K.current=()=>{!d||k.matches(":disabled")||(We&&(ft.v+=Io.x,xt.v+=Io.y),V=Math.max(0,de.current??un),_.light(Ne),Le())},cn.set(k,()=>{_.light(Ne),Le()});const Oe=()=>cn.delete(k),Be=()=>{!d||ye()||(Qe=!0,_.wake())},me=()=>{Qe=!1,_.wake()},ze=qe=>{!d||qe.pointerType!=="mouse"||ye()||(We=!0,Le())},it=()=>{Qe=!1,We=!1,Le()},ut=(u?k.closest(u):null)??k;ut!==k&&(Ne.pressArea=ut),ut.addEventListener("pointerdown",Be),ut.addEventListener("pointerup",me),ut.addEventListener("pointercancel",me),ut.addEventListener("pointerenter",ze),ut.addEventListener("pointerleave",it);const la=new IntersectionObserver(([qe])=>{Ne.visible=qe.isIntersecting,Le()});la.observe(k);const va=new ResizeObserver(Le);va.observe(k),k.addEventListener("glass-measure",Le);const ya=new MutationObserver(Le);ya.observe(k,{childList:!0,attributes:!0,attributeFilter:["class","disabled","aria-pressed","aria-checked","aria-selected","aria-expanded","data-state"]});const Ma=qe=>{const Kt=qe.target instanceof Element?qe.target:null;if(!Kt)O.scrolled=!0;else if(Kt.contains(k))O.stale=!0;else{const Zt=Kt.getBoundingClientRect(),Ft=D.getBoundingClientRect();if(!(Zt.right>Ft.left&&Zt.left<Ft.right&&Zt.bottom>Ft.top&&Zt.top<Ft.bottom))return}Ne.repaint=!0,_.wake()};return oe&&addEventListener("scroll",Ma,{passive:!0,capture:!0}),_.add(Ne),()=>{_.remove(Ne),clearTimeout(O.timer),P.clearRect(0,0,D.width,D.height),la.disconnect(),va.disconnect(),k.removeEventListener("glass-measure",Le),ya.disconnect(),removeEventListener("scroll",Ma,{capture:!0}),ut.removeEventListener("pointerdown",Be),ut.removeEventListener("pointerup",me),ut.removeEventListener("pointercancel",me),ut.removeEventListener("pointerenter",ze),ut.removeEventListener("pointerleave",it),delete k.dataset.glassReady,delete k.dataset.glassTone,k.style.removeProperty("--glass-bend");for(const qe of nt)for(const Kt of["--glass-drop-x","--glass-drop-size","--glass-drop-out"])qe.el.style.removeProperty(Kt);D.style.scale="",W.current=null,K.current=null,ne.current=null,Oe()}},[t,o,s,x,S,L,c,u,i,d,g]),w.jsxs(w.Fragment,{children:[w.jsx(zs,{}),w.jsx("canvas",{ref:R,"aria-hidden":!0,style:{position:"absolute",zIndex:-1,maxWidth:"none",pointerEvents:"none",width:0,height:0}})]})}const Xi={sm:"h-8 gap-1.5 px-4 text-[13px] [&_svg]:size-3.5",md:"h-10 gap-2 px-5 text-sm [&_svg]:size-4",lg:"h-12 gap-2 px-6 text-[15px] [&_svg]:size-[18px]",xl:"h-16 gap-2.5 px-8 text-lg [&_svg]:size-5"},Gi={clear:"border border-black/10 bg-white/60 text-neutral-900 shadow-sm backdrop-blur-md dark:border-white/15 dark:bg-white/10 dark:text-white data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-neutral-900",tinted:""};function fn({children:t,material:e="clear",size:a="md",icon:n,iconPosition:o="end",tint:s,pull:r=!0,asChild:c=!1,tempo:u,className:i="",type:d="button",...p}){const m=c?`${N.Children.only(t).props.className??""} ${i}`:i,M=`inline-flex shrink-0 cursor-pointer items-center justify-center ${/(^|\s)!?rounded-/.test(m)?"":"rounded-full"} font-semibold whitespace-nowrap select-none outline-none focus-visible:ring-2 focus-visible:ring-[#3291FF] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40 aria-disabled:opacity-40 [&_svg]:shrink-0 ${Xi[a]} ${Gi[e]}`,$=R=>w.jsxs(w.Fragment,{children:[w.jsx(Do,{material:e,tint:s,pull:r}),n&&o==="start"&&w.jsx(Fo,{children:n}),w.jsx(Fo,{children:R}),n&&o==="end"&&w.jsx(Fo,{children:n})]});if(c){const R=N.Children.only(t);return N.cloneElement(R,{...p,"data-glass-host":"","data-glass-tempo":u,className:`${M} ${R.props.className??""} ${i}`},$(R.props.children))}return w.jsx(Br,{"data-glass-host":"","data-glass-tempo":u,type:d,className:`${M} ${i}`,...p,children:$(t)})}const Ot={span:420,reach:1.15,in:360,release:220,run:1100,ramp:140,ringIn:120,peek:.08,tight:28,pull:.16,falloff:.45,haze:16,crest:22,trough:8,wake:14,split:2},Hi=120,ji=`#version 300 es
in vec2 aPos;
out vec2 vUV;
void main() {
  vUV = aPos * 0.5 + 0.5;
  vUV.y = 1.0 - vUV.y;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`,qi=`#version 300 es
precision highp float;
in vec2 vUV;
out vec4 outColor;
uniform sampler2D uPage;
uniform vec2  uRes;     // the field, CSS px
uniform float uDpr;
uniform vec2  uO;       // the point, CSS px from the field's top left
uniform float uSpan;    // the length the lean is measured by, CSS px
uniform float uReach;   // where the field ends, CSS px from the point
uniform float uScale;   // 0..1, how hard the page moves, by the span
uniform float uGather;  // 0..1, pull towards the point (a lean its caller drives: up to 2)
uniform float uHaze;    // 0..1, how much the gather softens
uniform float uFront;   // the crest, CSS px from the point
uniform float uWidth;   // crest half-width, CSS px
uniform float uRing;    // 0..1, ripple strength (fades as it travels)
uniform vec2  uLean;    // the pull at the point, and the share of the span it fades over
uniform vec4  uWave;    // the haze, the crest, the trough and the wake, CSS px
uniform float uSplit;   // how far apart the colours are read at the crest, CSS px
uniform vec4  uKeep;    // what is left as it is: its centre and its half size, CSS px (no size: nothing is)
uniform float uKeepR;   // its corner radius, CSS px
uniform float uKeepSoft; // how far in from its edge the picture fades out, CSS px (0: at the edge)

vec4 page(vec2 p, float lod) {
  return textureLod(uPage, clamp(p / uRes, vec2(0.0), vec2(1.0)), lod);
}

vec4 soft(vec2 p, float r) {
  if (r < 0.4) return page(p, 0.0);
  float lod = max(0.0, log2(r * uDpr / 5.0));
  vec4 acc = page(p, lod);
  for (int i = 1; i < 16; i++) {
    float fi = float(i);
    float a = fi * 2.39996;
    acc += page(p + vec2(cos(a), sin(a)) * sqrt(fi / 16.0) * r, lod);
  }
  return acc / 16.0;
}

void main() {
  vec2 px = vUV * uRes;
  vec2 d = px - uO;
  float dist = length(d);
  vec2 dir = dist > 0.001 ? d / dist : vec2(0.0);
  // The field ends where nothing is moved any more: past it the page itself shows.
  float within = 1.0 - smoothstep(0.6 * uReach, uReach, dist);

  // Gather: read further out near the point, so the page there is drawn in towards it. The
  // softening rings it: the point is where something is about to stand, and the blur comes in around it.
  float near = exp(-dist / (uLean.y * uSpan));
  vec2 move = d * uGather * uLean.x * near;
  float blur = uHaze * uWave.x * uScale * near * near * smoothstep(48.0, 48.0 + 0.22 * uSpan, dist);

  // The crest pushes the page on as it passes and a weaker trough behind it pulls back, so the
  // surface ripples and springs flat. It runs out of the point, every way alike.
  float u = (dist - uFront) / uWidth;
  float crest = exp(-u * u);
  float trough = exp(-pow(abs((u + 2.6) / 1.4), 2.0));
  move -= dir * (crest * uWave.y - trough * uWave.z) * uRing * uScale;
  // Heaviest just behind the crest, easing out ahead of it and over a longer run behind.
  blur += uWave.w * uScale * uRing * exp(-pow(abs((u * 0.5 + 0.2) / 0.9), 2.0));

  move *= within;
  blur *= within;

  // The picture shows only where it differs from the page under it.
  float shown = smoothstep(0.2, 1.2, length(move) + blur);
  // What was pressed is left as it is, live: the page leans in around it.
  if (uKeep.z > 0.0) {
    vec2 q = abs(px - uKeep.xy) - uKeep.zw + uKeepR;
    // (A box of room around what was pressed lets the picture go softly, over its room: light
    // that reaches past the glass, a lit thumb's halo, fades there and is not cut off on a line.)
    shown *= smoothstep(-0.5 - uKeepSoft, 0.5, length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - uKeepR);
  }
  // Where it does not show, the picture is not read at all. (Only this: the lines above stay as
  // they are written. Keeping the ripple's own lines for when a ripple runs would spare three
  // exponentials a pixel, and the compiler then rounds one value in two million another way.)
  if (shown <= 0.0) {
    outColor = vec4(0.0);
    return;
  }

  vec2 sp = px + move;
  vec4 col = soft(sp, blur);

  // A hairline of colour either side of the crest, as soft as the page around it.
  float split = crest * uRing * uSplit * uScale * within;
  if (split > 0.3) {
    float lod = max(0.0, log2(blur * uDpr / 5.0));
    col.r = page(sp + dir * split, lod).r;
    col.b = page(sp - dir * split, lod).b;
  }

  outColor = vec4(col.rgb * shown, shown);
}`,Uo=.19;function Yi(t,e,a,n){const o=c=>c*t*Math.exp(-c/a)+e*Math.exp(-2*c/a);if(t*a/Math.E+e*Math.exp(-96/a)<Uo)return 0;if(o(n)>=Uo)return n;let s=Math.min(a,n);if(o(s)<Uo)return s;let r=n;for(let c=0;c<24;c++){const u=(s+r)/2;o(u)>=Uo?s=u:r=u}return r}let co;function tr(){if(co!==void 0)return co;co=null;const t=document.createElement("canvas"),e=t.getContext("webgl2",{alpha:!0,premultipliedAlpha:!0,antialias:!1,depth:!1,stencil:!1}),a=document.createElement("canvas"),n=a.getContext("2d");if(!e||!n)return null;const o=(d,p)=>{const m=e.createShader(d);return m?(e.shaderSource(m,p),e.compileShader(m),m):null},s=o(e.VERTEX_SHADER,ji),r=o(e.FRAGMENT_SHADER,qi),c=e.createProgram();if(!s||!r||!c)return null;if(e.attachShader(c,s),e.attachShader(c,r),e.linkProgram(c),!e.getProgramParameter(c,e.LINK_STATUS)){for(const d of[s,r])e.getShaderParameter(d,e.COMPILE_STATUS)||console.warn("[liquid-glass] gather shader failed to compile",e.getShaderInfoLog(d));return null}e.useProgram(c),e.bindBuffer(e.ARRAY_BUFFER,e.createBuffer()),e.bufferData(e.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),e.STATIC_DRAW);const u=e.getAttribLocation(c,"aPos");e.enableVertexAttribArray(u),e.vertexAttribPointer(u,2,e.FLOAT,!1,0,0),e.uniform1i(e.getUniformLocation(c,"uPage"),0);const i={};for(const d of["uRes","uDpr","uO","uSpan","uReach","uScale","uGather","uHaze","uFront","uWidth","uRing","uLean","uWave","uSplit","uKeep","uKeepR","uKeepSoft"])i[d]=e.getUniformLocation(c,d);return t.setAttribute("aria-hidden","true"),t.setAttribute("data-glass-skip",""),t.setAttribute("data-glass-gather",""),t.style.cssText="position:fixed;z-index:2147482999;pointer-events:none;margin:0",t.addEventListener("webglcontextlost",()=>{mo?.end(),co=null}),co={canvas:t,gl:e,at:i,tex:null,tw:0,th:0,picture:a,ctx:n},co}let mo=null;const ms=t=>t*t*(3-2*t);function ar(t,e,a,n){if(!or())return null;const o=Ua(),s=tr();if(!o||!s)return null;const{canvas:r,gl:c,at:u,picture:i,ctx:d}=s,p=Math.max(120,e.span??Ot.span),m=p*Ot.reach,g=Math.max(0,Math.floor(t.x-m)),M=Math.max(0,Math.ceil(e.above??0),Math.floor(t.y-m)),$=Math.min(innerWidth,Math.ceil(t.x+m)),R=Math.min(innerHeight,Math.ceil(t.y+m)),T=$-g,x=R-M;if(T<8||x<8)return null;const S=Math.min(2,devicePixelRatio||1),L=mo?.gather??0;mo?.end();const v=xe=>xe.hasAttribute("data-glass-skip")||!!e.skip?.(xe);let W=!1;const K=()=>{W=!1,d.setTransform(S,0,0,S,0,0),d.fillStyle=wo(document.body),d.fillRect(0,0,T,x),_o(d,document.body,{origin:{left:g,top:M},region:{left:g,top:M,right:$,bottom:R},skip:v,onStale:()=>void(W=!0)}),c.texSubImage2D(c.TEXTURE_2D,0,0,0,c.RGBA,c.UNSIGNED_BYTE,i),c.generateMipmap(c.TEXTURE_2D)},de=()=>document.getAnimations().some(xe=>{if(xe.playState!=="running")return!1;const Fe=xe.effect?.target;if(!Fe)return!1;for(let at=Fe;at;at=at.parentElement)if(v(at))return!1;const Ce=Fe.getBoundingClientRect();return Ce.width>0&&Ce.height>0&&Ce.right>g&&Ce.left<$&&Ce.bottom>M&&Ce.top<R});i.width=Math.round(T*S),i.height=Math.round(x*S),r.width=i.width,r.height=i.height,r.style.left=`${g}px`,r.style.top=`${M}px`,r.style.width=`${T}px`,r.style.height=`${x}px`,c.viewport(0,0,r.width,r.height),c.activeTexture(c.TEXTURE0),!s.tex||s.tw!==i.width||s.th!==i.height?(s.tex&&c.deleteTexture(s.tex),s.tex=c.createTexture(),c.bindTexture(c.TEXTURE_2D,s.tex),c.texParameteri(c.TEXTURE_2D,c.TEXTURE_WRAP_S,c.CLAMP_TO_EDGE),c.texParameteri(c.TEXTURE_2D,c.TEXTURE_WRAP_T,c.CLAMP_TO_EDGE),c.texParameteri(c.TEXTURE_2D,c.TEXTURE_MAG_FILTER,c.LINEAR),c.texParameteri(c.TEXTURE_2D,c.TEXTURE_MIN_FILTER,c.LINEAR_MIPMAP_LINEAR),c.texStorage2D(c.TEXTURE_2D,Math.floor(Math.log2(Math.max(i.width,i.height)))+1,c.RGBA8,i.width,i.height),s.tw=i.width,s.th=i.height):c.bindTexture(c.TEXTURE_2D,s.tex),K();let ne=performance.now();const pe=G(p/600,.25,1),b=.5*m/Math.sqrt(Ot.tight);c.uniform2f(u.uRes,T,x),c.uniform1f(u.uDpr,S),c.uniform2f(u.uO,t.x-g,t.y-M),c.uniform1f(u.uSpan,p),c.uniform1f(u.uReach,m),c.uniform1f(u.uScale,pe),c.uniform1f(u.uWidth,b);const D=Ot.pull,k=Ot.falloff*p,P=(e.haze??Ot.haze)*pe;c.uniform2f(u.uLean,D,Ot.falloff),c.uniform4f(u.uWave,e.haze??Ot.haze,Ot.crest,Ot.trough,Ot.wake),c.uniform1f(u.uSplit,Ot.split);const _=e.keep&&parseFloat(getComputedStyle(e.keep).borderTopLeftRadius)||0,oe=Math.max(0,e.soft??0);let B="";const j=()=>{const xe=e.keep?.getBoundingClientRect(),Fe=xe?`${xe.left},${xe.top},${xe.width},${xe.height}`:"";if(!xe||Fe===B)return;B=Fe,c.uniform4f(u.uKeep,xe.left+xe.width/2-g,xe.top+xe.height/2-M,xe.width/2,xe.height/2),c.uniform1f(u.uKeepR,Math.min(xe.width/2,xe.height/2,_));const Ce=e.keep instanceof HTMLElement&&e.keep.offsetWidth?xe.width/e.keep.offsetWidth:1;c.uniform1f(u.uKeepSoft,oe*Ce)};c.uniform4f(u.uKeep,0,0,0,0),c.uniform1f(u.uKeepR,0),c.uniform1f(u.uKeepSoft,0),j();const Y=performance.now();let q=!1,Xe=()=>{};const Me=()=>{q||(q=!0,Xe(),removeEventListener("scroll",se,{capture:!0}),removeEventListener("resize",Me),r.remove(),mo===Ie&&(mo=null))},se=()=>{n?.()||Me()},Ie={end:Me,gather:L};mo=Ie;let Ye=!0;const Je=()=>{if(q)return!1;const xe=performance.now();n?.()||(W?K():xe-ne>=Hi&&(ne=xe,de()&&K())),e.keep?.isConnected&&!n?.()&&j();const Fe=a(xe-Y,L,m);if(!Fe)return Me(),!1;Ie.gather=Fe.gather;const Ce=Fe.ring>0?m:Yi(Math.abs(Fe.gather)*D,Math.abs(Fe.haze)*P,k,m);if(Ce<=0)return Ye||(Ye=!0,c.clearColor(0,0,0,0),c.clear(c.COLOR_BUFFER_BIT)),!0;Ye=!1,c.uniform1f(u.uGather,Fe.gather),c.uniform1f(u.uHaze,Fe.haze),c.uniform1f(u.uFront,Fe.front),c.uniform1f(u.uRing,Fe.ring),c.clearColor(0,0,0,0),c.clear(c.COLOR_BUFFER_BIT);const at=Math.max(0,Math.floor((t.x-g-Ce-1)*S)),Qe=Math.min(r.width,Math.ceil((t.x-g+Ce+1)*S)),We=Math.max(0,Math.floor((t.y-M-Ce-1)*S)),Dt=Math.min(r.height,Math.ceil((t.y-M+Ce+1)*S)),O=Qe-at<r.width||Dt-We<r.height;return O&&(c.enable(c.SCISSOR_TEST),c.scissor(at,r.height-Dt,Math.max(0,Qe-at),Math.max(0,Dt-We))),c.drawArrays(c.TRIANGLES,0,3),O&&c.disable(c.SCISSOR_TEST),!0};return addEventListener("scroll",se,{capture:!0,passive:!0}),addEventListener("resize",Me),c.clearColor(0,0,0,0),c.clear(c.COLOR_BUFFER_BIT),document.body.appendChild(r),Xe=o.drive(Je),{end:Me,canvas:r}}function or(){return typeof window>"u"||document.hidden||matchMedia("(prefers-reduced-motion: reduce)").matches?!1:!!Ua()&&!!tr()}function Vi(t,e={}){let a=1;const n=ar(t,e,(o,s,r)=>{if(o<Ot.in){const m=o/Ot.in;return a=s+(1-s)*ms(m)*m,{gather:a,haze:a,front:0,ring:0}}const c=o-Ot.in,u=G(c/Ot.run);if(u>=1)return null;const i=a*Math.max(0,1-c/Ot.release)**2,d=(Ot.peek+(1-Ot.peek)*(1-(1-u)**2.4))*r,p=(1-u)**1.2*ms(G(c/Ot.ramp))*ms(G(c/Ot.ringIn));return{gather:i,haze:i,front:d,ring:p}});return n&&n.end}const pn=2;function Ki(t,e={}){let a=0,n=0,o=0,s=0,r=!1;const c=ar(t,e,(u,i,d)=>({gather:a,haze:n,front:o*d,ring:s}),()=>r);return c&&{lean:(u,i=u)=>{a=G(u,0,pn),n=G(i)},ripple:(u,i)=>{o=G(u),s=G(i,0,pn)},still:()=>void(r=!0),end:c.end,canvas:c.canvas}}const Bo={colorful:{colors:[[255,201,21],[126,196,255],[180,40,230],[235,100,160],[255,176,122],[154,160,255],[127,217,238]],ahead:[255,122,182],behind:[90,190,255]},green:{colors:[[53,186,0],[140,235,90],[0,196,110],[190,250,130],[40,160,60],[110,225,160],[90,210,40]],ahead:[196,255,120],behind:[0,150,70]},ocean:{colors:[[40,120,255],[90,200,255],[20,80,200],[120,230,240],[60,150,255],[150,180,255],[0,180,220]],ahead:[150,230,255],behind:[30,70,220]},sunset:{colors:[[255,140,60],[255,90,120],[255,200,80],[240,70,90],[255,170,120],[220,90,200],[255,120,80]],ahead:[255,220,120],behind:[200,60,160]},mono:{colors:[[240,240,245],[200,205,215],[255,255,255],[170,175,190],[225,228,235],[190,195,205],[245,245,250]],ahead:[255,255,255],behind:[160,165,180]}},sr={colorful:{colors:[[255,186,0],[70,160,255],[180,40,230],[235,90,150],[255,140,80],[120,110,255],[40,190,220]],ahead:[235,90,150],behind:[70,160,255]},green:{colors:[[53,186,0],[40,160,60],[0,196,110],[90,210,40],[0,150,70],[60,200,120],[70,180,20]],ahead:[53,186,0],behind:[0,150,70]},ocean:{colors:[[40,120,255],[20,80,200],[60,150,255],[0,140,220],[30,70,220],[90,130,255],[0,160,230]],ahead:[60,150,255],behind:[30,70,220]},sunset:{colors:[[255,140,60],[255,90,120],[240,150,40],[240,70,90],[255,120,80],[220,90,200],[235,100,60]],ahead:[255,140,60],behind:[200,60,160]},mono:{colors:[[150,154,162],[120,124,134],[175,178,186],[105,109,118],[140,144,152],[165,168,176],[128,132,140]],ahead:[175,178,186],behind:[100,104,112]}};function Zi(t){for(const e in Bo)if(Bo[e]===t)return sr[e];return t}const uo={colour:.6,blur:.35,trail:.5};function Ji(t){const e={...t};return e.strength*=uo.colour,e.rimStrength*=uo.colour,e.hairlineOpacity*=uo.colour,e.gatherGlow*=uo.colour,e.blur*=uo.blur,e.blurBehind*=uo.trail,(t.palette===Bo.mono||t.palette===sr.mono)&&(e.hairlineOpacity=0),e.palette=Zi(t.palette),e}function Qi(t){const e={type:t,anticipation:.5,travel:2.28,launchGap:0,linger:-.35,rimFade:3.03,returnSpeed:1.45,pull:24,inhale:56,gatherGlow:.33,gatherDots:1,amplitude:34,lensWidth:150,aberration:.78,swell:22,blur:18,blurAhead:90,blurBehind:240,lead:130,tail:300,strength:.92,rimWidth:14,rimUnevenness:1,rimStrength:.82,rimSoftness:343,cornerRadius:62,rimPulse:.6,hairlineWidth:1.5,hairlineOpacity:.9,hairlineWhite:.95,hairlineLinger:.47,hairlineFade:3,orientation:.5,particleCount:64,particleSize:1.8,particleReach:150,particleFlight:30,particleGap:24,particleLife:2.19,particleSpread:1,palette:Bo.colorful};return t!=="center"?e:{...e,anticipation:.25,travel:3.43,rimFade:2.51,hairlineLinger:.96,strength:.6,rimStrength:.6,aberration:0,gatherGlow:0,gatherDots:0,particleCount:89,particleLife:3.93,particleSpread:.64,palette:Bo.green,cornerRadius:48,pull:14.4,inhale:33.6,amplitude:20.4,lensWidth:90,swell:13.2,blur:10.8,blurAhead:54,blurBehind:144,lead:78,tail:180,rimSoftness:205.8,particleReach:90,particleFlight:18,particleGap:11}}function nr(t){return t.anticipation+Math.max(t.travel*.6,t.linger+t.rimFade,t.linger+t.hairlineLinger+t.hairlineFade,t.particleLife)}function Ns(t,e,a,n){const o=(s,r,c)=>{const u=1-s;return 3*u*u*s*r+3*u*s*s*c+s*s*s};return s=>{if(s<=0)return 0;if(s>=1)return 1;let r=0,c=1;for(let u=0;u<24;u++){const i=(r+c)/2;o(i,t,a)<s?r=i:c=i}return o((r+c)/2,e,n)}}const rr=Ns(.22,1,.36,1);let Ro=[.22,1,.36,1],mn=rr;function el(t){const e=t.easeX1??.22,a=t.easeY1??1,n=t.easeX2??.36,o=t.easeY2??1;return e===.22&&a===1&&n===.36&&o===1?rr:((e!==Ro[0]||a!==Ro[1]||n!==Ro[2]||o!==Ro[3])&&(Ro=[e,a,n,o],mn=Ns(Math.min(Math.max(e,0),1),a,Math.min(Math.max(n,0),1),o)),mn)}const gn=Ns(.42,0,.58,1),fa=(t,e,a)=>{const n=Math.min(Math.max((a-t)/(e-t),0),1);return n*n*(3-2*n)};function ir(){return{ox:0,oy:0,tilt:0,spine:0,radius:0,moved:0,squash:1,time:0,energy:0,swell:0,width:0,height:0,gravity:0,glow:0,clearRadius:0,hairClearRadius:0,rim:0,sparkle:0,flying:0,launched:!1,hasCleared:!1,ring:!1,sideways:!1,hold:0}}const es=60,tl=1.4,al=.22,ol=.5,sl=100,nl=.45,rl=.2,il=.55;function ll(t,e,a,n,o,s,r){const c=nr(o),u=Math.min(Math.max(t,0),1)*c,i=u-o.anticipation,d=fa(0,Math.max(o.anticipation,.001),u),p=Math.min(Math.max(i/o.travel,0),1),m=el(o)(p),g=o.type==="center",M=o.type==="horizontal",$=g?1:tl,R=e.x+e.w/2,T=e.y+e.h/2,x=Math.min(e.w,e.h)/2,S=M?e.h:e.w,L=g?0:Math.max(0,S/2-x),v=M?Math.PI/2:0,W=Math.cos(v),K=Math.sin(v);let de=0;const ne=de*S/2*o.orientation,pe=de*o.orientation*nl,b=v+pe,D=fa(0,.45,m),k=Math.cos(b),P=Math.sin(b);let _=0;for(let Ye=0;Ye<4;Ye++){const Je=(Ye&1?a:0)-R-ne*W,xe=(Ye&2?n:0)-T-ne*K;_=Math.max(_,Math.hypot((k*Je+P*xe)*$,-P*Je+k*xe))}const oe=_+(o.swell+es)*$,B=1-fa(rl,il,p),j=x+Math.max(o.launchGap,0),Y=i<0?j+o.inhale*(1-d):j+(oe+sl-j)*m,q=Math.min(ol*Math.max(o.gatherGlow,0),1),Xe=x-o.rimSoftness,Me=_+(o.rimSoftness+o.swell)*$,se=r??ir(),Ie=fa(0,.1,m);return se.ox=R+ne*Ie*W,se.oy=T+ne*Ie*K,se.tilt=v+pe*Ie,se.spine=L*(1-D),se.radius=Y,se.moved=m,se.squash=1+($-1)*fa(0,.5,m),se.time=u,se.energy=fa(0,.05,p)*B,se.swell=o.swell*fa(0,.3,m),se.width=a,se.height=n,se.gravity=o.pull*d*(1-fa(0,al,i)),se.glow=i<0?q*d:(q+(1-q)*fa(0,.07,p))*B,se.clearRadius=Xe+(Me-Xe)*gn((i-o.linger)/Math.max(o.rimFade,.01)),se.hairClearRadius=Xe+(Me-Xe)*gn((i-o.linger-o.hairlineLinger)/Math.max(o.hairlineFade,.01)),se.rim=o.rimStrength*fa(0,.1,p)*(1-fa(.9,1,u/c)),se.sparkle=fa(0,Math.max(o.anticipation,.001)*.35,u),se.flying=Math.max(i,0),se.launched=i>0,se.hasCleared=Y>oe,se.ring=g,se.sideways=M,se.hold=g?x:0,se}const vo=7,cl=new Float32Array(vo*3),gs=(t,e,a)=>{const n=Math.sin(t*e+a)*43758.5453;return n-Math.floor(n)};function ul(t,e,a,n,o){const s=Math.max(e/2-n,0),r=Math.max(a/2-n,0),c=4*(s+r+.5*Math.PI*n),u=cl;for(let i=0;i<vo;i++){const d=gs(i,12.9898,1.3),p=gs(i,78.233,4.1),m=gs(i,39.425,2.7),g=c*(i+.35*d)/vo+t*(-22+44*p)*(1+2*o),M=c/vo*(.2+.25*m),$=(.25+.3*o)*Math.sin(t*(1.1+1.2*d)*(1+o)+i*2.4);u[i*3]=g,u[i*3+1]=M,u[i*3+2]=(.2+2.6*p)*(1+$)}return u}const dl=.22,hl=.3,Wo=(t,e,a)=>{const n=Math.sin(t*12.9898+e*78.233+a*37.719)*43758.5453;return n-Math.floor(n)};function fl(t){const e=[];for(let a=0;a<Math.round(t.particleCount);a++){const n=a+1,o=r=>n*r%1,s=o(.5497004779);e.push({index:n,column:(o(.7548776662)*2-1)*.92,heading:o(.7548776662)*2*Math.PI,pace:.35+.72*Math.sqrt(o(.8191725134)),drift:15+50*o(.6710436067),sway:3+11*o(.4142135624),swayRate:2.5+3.5*o(.7320508076),twinkleRate:8+12*o(.2360679775),phase:o(.6180339887)*2*Math.PI,life:t.particleLife*(.4+.6*o(.6457513111)),size:t.particleSize*(.55+.45*s*s),brightness:.3+.7*o(.6055512755),hop:.16+.14*o(.1231056256),hopOffset:o(.472135955)})}return e}function pl(t,e,a,n,o={x:0,y:0,a:0}){const s=.5+.5*Math.sin(e.time*t.twinkleRate+t.phase),r=t.brightness*(.7+.3*s),c=Math.min(Math.max(n.particleSpread,0),1),u=a.x+a.w/2,i=a.y+a.h/2;if(!e.launched){const S=e.time/t.hop+t.hopOffset,L=Math.floor(S),v=S-L,W=fa(0,.25,v)*(1-fa(.55,1,v)),K=1-fa(n.anticipation*.75,n.anticipation,e.time),de=e.sparkle*W*K*r*n.gatherDots;if(e.ring){const se=Wo(t.index,L,1)*2*Math.PI,Ie=Math.min(a.w,a.h)/2+n.particleGap+n.particleFlight,Je=Ie+Math.max(n.particleReach-Ie,0)*Wo(t.index,L,2)-n.particleFlight*v*v;return o.x=u+Math.cos(se)*Je,o.y=i+Math.sin(se)*Je,o.a=de,o}const ne=(e.sideways?a.h:a.w)/2,pe=(e.sideways?a.w:a.h)/2,b=(Wo(t.index,L,1)*2-1)*(ne+24),D=n.particleGap+n.particleFlight,k=D+Math.max(n.particleReach-D,0)*Wo(t.index,L,2),P=Math.min(a.w,a.h)/2,_=pe+k,oe=Math.min(Math.max(b,-ne+P),ne-P),B=e.sideways?u+_:u+b,j=e.sideways?i+b:i-_,Y=(e.sideways?u+pe:u+oe)-B,q=(e.sideways?i+oe:i-pe)-j,Xe=Math.max(Math.hypot(Y,q),1),Me=n.particleFlight*v*v;return o.x=B+Y/Xe*Me,o.y=j+q/Xe*Me,o.a=de,o}const p=(1-fa(t.life*.55,t.life,e.flying))*r,m=t.sway*Math.sin(t.swayRate*e.flying+t.phase)*Math.min(e.flying/.25,1);if(e.ring){const S=Math.min(a.w,a.h)/2,L=S+((e.radius-S)*t.pace+t.drift*e.flying)*c,v=Math.cos(t.heading),W=Math.sin(t.heading);return o.x=e.ox+v*L-W*m,o.y=e.oy+W*L+v*m,o.a=p,o}const g=Math.min(a.w,a.h)/2,M=1+dl*e.moved*t.pace*c,$=t.column*(e.sideways?a.h:a.w)/2*M+m,R=(g+(e.radius-g)*t.pace*c)*(1-hl*t.column*t.column)+t.drift*e.flying*c,T=Math.cos(e.tilt),x=Math.sin(e.tilt);return o.x=e.ox+T*$+x*R,o.y=e.oy+x*$-T*R,o.a=p,o}function xs(t){const e=u=>{const i=u/255;return i<=.04045?i/12.92:Math.pow((i+.055)/1.055,2.4)},[a,n,o]=[e(t[0]),e(t[1]),e(t[2])],s=Math.cbrt(.4122214708*a+.5363325363*n+.0514459929*o),r=Math.cbrt(.2119034982*a+.6806995451*n+.1073969566*o),c=Math.cbrt(.0883024619*a+.2817188376*n+.6299787005*o);return[.2104542553*s+.793617785*r-.0040720468*c,1.9779984951*s-2.428592205*r+.4505937099*c,.0259040371*s+.7827717662*r-.808675766*c]}const vs=`#version 300 es
in vec2 aPos;
out vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`,ml=`#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uTex;
uniform vec2 uStep;
uniform float uSigma;
out vec4 outColor;
void main() {
  float r = ceil(uSigma * 3.0);
  vec4 acc = vec4(0.0);
  float wsum = 0.0;
  for (float i = -48.0; i <= 48.0; i += 1.0) {
    if (abs(i) > r) continue;
    float w = exp(-0.5 * i * i / (uSigma * uSigma));
    acc += texture(uTex, vUv + uStep * i) * w;
    wsum += w;
  }
  outColor = acc / wsum;
}`,gl=`#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uTex;
uniform float uLod;
out vec4 outColor;
void main() { outColor = textureLod(uTex, vUv, uLod); }`,xl=`#version 300 es
precision highp float;
uniform vec2 uSize;
uniform vec2 uPx;
uniform float uF[19];
uniform sampler2D uC0;
uniform sampler2D uC1;
uniform sampler2D uC2;
uniform sampler2D uR0;
uniform sampler2D uR1;
uniform sampler2D uR2;
uniform int uContent;
uniform int uRevealed;
uniform int uLens;
uniform int uLive;
uniform int uSame;
uniform int uRound;
uniform float uFloor;
uniform float uRelease;
uniform float uAmplitude;
uniform float uLensWidth;
uniform float uAberration;
uniform float uBlur;
uniform float uBlurAhead;
uniform float uBlurBehind;
uniform float uNear;
uniform vec3 uPal[9];
uniform int uPalCount;
uniform vec3 uAhead;
uniform vec3 uBehind;
uniform float uLead;
uniform float uTail;
uniform float uStrength;
uniform float uRimWidth;
uniform float uRimSoftness;
uniform float uCorner;
uniform float uUneven;
uniform float uPulse;
uniform float uHairW;
uniform float uHairO;
uniform float uHairWhite;
uniform float uLight;
uniform vec3 uLumps[${vo}];
out vec4 outColor;

const float coverZone = ${es.toFixed(1)};
const float PI = 3.14159265;

struct Field { float d; vec2 n; vec2 q; vec2 raw; float g; };

float heldAt(vec2 p) {
  if (uF[16] <= 0.0) return 1.0;
  return smoothstep(uF[16] * 0.9, uF[16] * 1.8, length(p - vec2(uF[0], uF[1])));
}

Field fieldAt(vec2 p) {
  vec2 raw = p - vec2(uF[0], uF[1]);
  float cs = cos(uF[14]), sn = sin(uF[14]);
  vec2 q = vec2(cs * raw.x + sn * raw.y, -sn * raw.x + cs * raw.y);
  float spine = uF[2], radius = uF[3], squash = uF[4], time = uF[5], swell = uF[7];
  float mx = q.x * squash;
  vec2 v = vec2(max(abs(mx) - spine, 0.0), q.y);
  float l = max(length(v), 1e-3);
  vec2 grad = vec2(v.x * sign(q.x) * squash, v.y) / l;
  float g = max(length(grad), 1e-3);
  float bend;
  if (uF[15] > 0.5) {
    float a = atan(q.y, q.x);
    bend = 0.62 * sin(2.0 * a + time * 1.1) + 0.38 * sin(3.0 * a - time * 1.5 + 1.7);
  } else {
    float s = mx * 0.0058;
    bend = 0.62 * sin(s + time * 1.1) + 0.38 * sin(s * 2.1 - time * 1.5 + 1.7);
  }
  vec2 n = grad / g;
  Field o;
  o.d = (l - radius) / g + swell * bend;
  o.n = vec2(cs * n.x - sn * n.y, sn * n.x + cs * n.y);
  o.q = q;
  o.raw = raw;
  o.g = g;
  return o;
}

/* The progressive blur, as the stacked blurred copies: near over sharp, far
   over that, each taking over where the last ends.

   Every read names its level. These calls sit inside branches that differ
   from one pixel to the next, where the derivatives a plain texture() picks
   its mip level from are undefined: along each branch's boundary it would
   read a far smaller level, and draw the boundary as a thin dotted line. */
vec3 side(sampler2D a, sampler2D b, sampler2D c, vec2 s, float tn, float tf) {
  vec2 uv = clamp(s, vec2(0.5), uSize - 0.5) / uSize;
  vec3 col = textureLod(a, uv, 0.0).rgb;
  if (tn > 0.0) col = mix(col, textureLod(b, uv, 0.0).rgb, tn);
  if (tf > 0.0) col = mix(col, textureLod(c, uv, 0.0).rgb, tf);
  return col;
}

const vec3 spectrum[5] = vec3[5](
  vec3(0.571, 0.0, 0.0), vec3(0.343, 0.206, 0.0), vec3(0.086, 0.588, 0.086), vec3(0.0, 0.206, 0.343), vec3(0.0, 0.0, 0.571)
);

vec3 lensed(int which, vec2 s, vec2 split, float tn, float tf) {
  if (dot(split, split) < 0.0625) {
    return which == 0 ? side(uC0, uC1, uC2, s, tn, tf) : side(uR0, uR1, uR2, s, tn, tf);
  }
  vec3 o = vec3(0.0);
  for (int i = 0; i < 5; i++) {
    float along = float(i) / 4.0 * 2.0 - 1.0;
    vec3 c = which == 0 ? side(uC0, uC1, uC2, s + split * along, tn, tf) : side(uR0, uR1, uR2, s + split * along, tn, tf);
    o += c * spectrum[i];
  }
  return o;
}

float continuousRectSDF(vec2 p, vec2 halfSize, float radius) {
  float a = min(radius * 1.528665, min(halfSize.x, halfSize.y));
  vec2 q = abs(p) - (halfSize - a);
  if (q.x <= 0.0 || q.y <= 0.0) return max(abs(p.x) - halfSize.x, abs(p.y) - halfSize.y);
  const float n = 3.26;
  vec2 u = q / a;
  float norm = pow(pow(u.x, n) + pow(u.y, n), 1.0 / n);
  vec2 gg = pow(u / max(norm, 1e-4), vec2(n - 1.0));
  return (norm - 1.0) * a / max(length(gg), 1e-3);
}

/* The area's edge: the continuous corners of an iOS screen, or the circular
   ones CSS draws. */
float edgeSDF(vec2 p, vec2 halfSize, float radius) {
  if (uRound == 0) return continuousRectSDF(p, halfSize, radius);
  float r = min(radius, min(halfSize.x, halfSize.y));
  vec2 q = abs(p) - (halfSize - r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

vec2 perimeterAt(vec2 p, vec2 halfSize, float r) {
  float ex = max(halfSize.x - r, 0.0);
  float ey = max(halfSize.y - r, 0.0);
  float arc = 0.5 * PI * r;
  float P = 4.0 * (ex + ey + arc);
  float ax = abs(p.x), ay = abs(p.y);
  if (ax > ex && ay > ey) {
    vec2 v = p - vec2(sign(p.x) * ex, sign(p.y) * ey);
    float a, base;
    if (p.x >= 0.0 && p.y < 0.0) { a = atan(v.x, -v.y); base = ex; }
    else if (p.x >= 0.0) { a = atan(v.y, v.x); base = ex + arc + 2.0 * ey; }
    else if (p.y >= 0.0) { a = atan(-v.x, v.y); base = 3.0 * ex + 2.0 * arc + 2.0 * ey; }
    else { a = atan(-v.y, -v.x); base = 3.0 * ex + 3.0 * arc + 4.0 * ey; }
    return vec2(base + r * clamp(a, 0.0, 0.5 * PI), P);
  }
  bool sideHit = ax > ex ? true : (ay > ey ? false : (halfSize.x - ax) < (halfSize.y - ay));
  if (sideHit) return vec2(p.x >= 0.0 ? ex + arc + (p.y + ey) : 3.0 * ex + 3.0 * arc + 2.0 * ey + (ey - p.y), P);
  return vec2(p.y < 0.0 ? (p.x >= 0.0 ? p.x : P + p.x) : ex + 2.0 * arc + 2.0 * ey + (ex - p.x), P);
}

float rimThickness(float s, float P) {
  float t = 0.08;
  for (int i = 0; i < ${vo}; i++) {
    float ds = s - uLumps[i].x;
    ds -= P * floor(ds / P + 0.5);
    float k = ds / uLumps[i].y;
    t += uLumps[i].z * exp(-k * k);
  }
  return t / 1.0498;
}

float dither(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))) - 0.5; }

vec3 paletteAt(float u) {
  float x = fract(u) * float(uPalCount);
  int i = min(int(x), uPalCount - 1);
  int j = i + 1 == uPalCount ? 0 : i + 1;
  float m = fract(x);
  m = m * m * (3.0 - 2.0 * m);
  return mix(uPal[i], uPal[j], m);
}

vec3 oklabToSRGB(vec3 c) {
  float l = c.x + 0.3963377774 * c.y + 0.2158037573 * c.z;
  float m = c.x - 0.1055613458 * c.y - 0.0638541728 * c.z;
  float s = c.x - 0.0894841775 * c.y - 1.2914855480 * c.z;
  l = l * l * l; m = m * m * m; s = s * s * s;
  vec3 lin = clamp(vec3(
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s
  ), 0.0, 1.0);
  return mix(12.92 * lin, 1.055 * pow(lin, vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), lin));
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, uPx.y - gl_FragCoord.y) * (uSize.x / uPx.x);

  if (uLive == 0) {
    outColor = vec4(uRevealed == 1 ? textureLod(uR0, p / uSize, 0.0).rgb : textureLod(uC0, p / uSize, 0.0).rgb, 1.0);
    return;
  }

  Field w = fieldAt(p);
  float energy = uF[6], gravity = uF[10];
  float held = heldAt(p);

  // ─── The two screens, through the swell (waveLens) ───
  vec2 s = p;
  vec2 split = vec2(0.0);
  if (uLens == 1) {
    float u = w.d / (uLensWidth * (w.d > 0.0 ? 0.85 : 1.5));
    float lift = exp(-u * u);
    float r = max(length(w.raw), 1.0);
    vec2 swollen = w.n * energy * uAmplitude * lift * held;
    vec2 inward = w.raw / r;
    s = p - swollen + inward * gravity * exp(-r / 900.0) * held;
    split = (swollen - inward * gravity * exp(-r / 240.0) * held) * uAberration;
  }
  // The progressive blur, read where the pixel is (waveBlurMask).
  float bu = w.d / (w.d > 0.0 ? uBlurAhead : uBlurBehind);
  float radius = energy * uBlur * exp(-bu * bu) * held;
  float tn = clamp(radius / max(uNear, 1e-3), 0.0, 1.0);
  tn = tn * tn * (3.0 - 2.0 * tn);
  float tf = clamp((radius - uNear) / max(uBlur - uNear, 1e-3), 0.0, 1.0);
  tf = tf * tf * (3.0 - 2.0 * tf);

  float cover = 1.0;
  if (uContent == 1 && uF[17] > 0.5) cover = smoothstep(-coverZone, coverZone, w.d);
  if (uContent == 0) cover = 0.0;

  // How much of this pixel the canvas owns. All of it when opaque; over a
  // page, only what the wave changes: where the lens moves, splits or blurs
  // the screen, and where the revealed screen has taken over from the
  // content the page is still showing. Each reaches 1 well before its
  // effect can be seen, so the hand-over to the page has no seam.
  float own = uFloor;
  if (own < 1.0) {
    float moved = max(smoothstep(0.03, 0.4, length(s - p)), smoothstep(0.03, 0.4, length(split)));
    own = max(own, max(moved, smoothstep(0.0, 0.6, radius)));
    // (Ours, for a whole page: behind the front the page itself is the revealed screen already, so
    // the canvas lets go of it uRelease points behind the front. 0: it keeps all of it, as the package does.)
    float kept = uRelease > 0.0 ? smoothstep(-uRelease - 40.0, -uRelease, w.d) : 1.0;
    if (uSame == 0 && uContent == 1) own = max(own, (1.0 - smoothstep(0.9, 1.0, cover)) * kept);
  }

  vec3 col = vec3(0.0);
  if (own > 0.0) {
    if (uSame == 1) {
      col = lensed(0, s, split, tn, tf);
    } else {
      bool showRevealed = uRevealed == 1 && w.d <= coverZone + 6.0 && cover < 1.0;
      if (showRevealed) col = lensed(1, s, split, tn, tf);
      if (cover > 0.0) col = mix(col, lensed(0, s, split, tn, tf), cover);
    }
  }

  // ─── The colour (waveBand) ───
  float d = w.d, time = uF[5], glow = uF[11], rim = uF[13];
  vec2 c = p - uSize * 0.5;
  float inset = max(-edgeSDF(c, uSize * 0.5, uCorner), 0.0);
  bool nearEdge = rim > 0.0 && inset < max(uRimWidth * 2.2 * (1.0 + 1.9 * uUneven), uHairW * 0.5 + 0.75);
  if (glow <= 0.0 && !nearEdge) {
    outColor = vec4((col + dither(gl_FragCoord.xy) / 255.0) * own, own);
    return;
  }
  bool ring = uF[15] > 0.5;
  float turn = atan(w.q.y, w.q.x);
  float along = w.q.x * 0.0068;
  float lobes = ring
    ? 0.5 + 0.5 * sin(2.0 * turn + time * 1.4) * cos(turn - time * 0.7 + 1.2)
    : 0.5 + 0.5 * sin(along * 1.3 + time * 1.4) * cos(along * 0.6 - time * 0.7 + 1.2);
  float bandA = 0.0;
  if (glow > 0.0 && d < uLead) {
    if (d >= 0.0) {
      float k = 1.0 - d / uLead;
      bandA = k * k * k * (k * (k * 6.0 - 15.0) + 10.0);
    } else {
      bandA = pow(1.0 - clamp(-d / (uTail * mix(0.6, 1.3, lobes)), 0.0, 1.0), 2.3);
    }
    bandA *= glow * uStrength * mix(0.6, 1.0, exp(-inset / 140.0)) * held;
  }
  float aroundA = atan(c.y / uSize.y, c.x / uSize.x);
  float rimA = 0.0;
  float hairA = 0.0;
  float shimmer = 0.5;
  if (nearEdge) {
    vec2 edge = perimeterAt(c, uSize * 0.5, uCorner);
    float thickness = 1.0;
    if (uUneven > 0.0) thickness = max(1.0 + (rimThickness(edge.x, edge.y) - 1.0) * uUneven, 0.04);
    float hk = inset / (uRimWidth * thickness);
    float hug = exp(-hk * hk);
    float reached = 1.0 - smoothstep(-uLead * 0.7, uLead * 0.5, d);
    float kept = smoothstep(-uRimSoftness, uRimSoftness, d + (uF[3] - uF[12]) / w.g);
    shimmer = 0.5 + 0.5 * sin(time * 3.4 - edge.x / edge.y * 4.0 * PI);
    rimA = hug * reached * kept * rim * mix(1.0, 0.7 + 0.3 * shimmer, uPulse);
    if (uHairW > 0.0) {
      float line = 1.0 - smoothstep(uHairW * 0.5, uHairW * 0.5 + 0.75, inset);
      float hairKept = smoothstep(-uRimSoftness, uRimSoftness, d + (uF[3] - uF[18]) / w.g);
      hairA = line * reached * hairKept * rim * uHairO
        * mix(0.5, 1.0, smoothstep(0.1, 1.5, thickness))
        * mix(1.0, 0.55 + 0.45 * shimmer, uPulse);
    }
  }
  float a = 1.0 - (1.0 - bandA) * (1.0 - rimA);
  float total = 1.0 - (1.0 - a) * (1.0 - hairA);
  if (total <= 0.0005) {
    outColor = vec4((col + dither(gl_FragCoord.xy) / 255.0) * own, own);
    return;
  }
  float flow = 0.62 + (ring ? turn / (2.0 * PI) : along * 0.2) + time * 0.13 + d * 0.0015 + (ring ? 0.0 : 0.05 * sin(w.q.y * 0.009 + time));
  vec3 lab = paletteAt(flow);
  lab = mix(lab, uAhead, 0.5 * exp(-pow(abs((d - 30.0) / 50.0), 2.0)));
  lab = mix(lab, uBehind, 0.5 * exp(-pow(abs((d + 84.0) / 72.0), 2.0)));
  lab.yz *= 1.22;
  // the near-white core just behind the front: a glow on a dark screen, a milky ring on a light one
  lab = mix(lab, vec3(0.99, 0.0, 0.0), 0.7 * (1.0 - uLight) * exp(-pow(abs((d + 8.0) / 26.0), 2.0)));
  vec3 rimLab = paletteAt(aroundA / (2.0 * PI) + time * (0.12 + 0.25 * uPulse) + inset * 0.0012);
  rimLab.yz *= 1.1;
  lab = mix(lab, rimLab, rimA / (rimA + bandA + 1e-4));
  vec3 rgb = oklabToSRGB(lab);
  if (hairA > 0.0) {
    // the edge line leans to white on a dark surface, to near-black on a light one
    vec3 hair = mix(oklabToSRGB(rimLab), mix(vec3(1.0), vec3(0.05), uLight), uHairWhite * (0.5 + 0.5 * shimmer));
    rgb = (rgb * a * (1.0 - hairA) + hair * hairA) / total;
  }
  float noise = dither(gl_FragCoord.xy) * 2.0 / 255.0;
  // The colour over the screens, as the band view over the transition —
  // premultiplied, so it lies as well over the page where the canvas is clear.
  float over = clamp(total + noise, 0.0, 1.0);
  outColor = vec4(col * own * (1.0 - over) + clamp(rgb + noise, 0.0, 1.0) * over, 1.0 - (1.0 - own) * (1.0 - over));
}`,vl=`#version 300 es
in vec3 aDot;
uniform vec2 uSize;
uniform float uPoint;
out float vA;
void main() {
  vec2 clip = vec2(aDot.x / uSize.x * 2.0 - 1.0, 1.0 - aDot.y / uSize.y * 2.0);
  gl_Position = vec4(clip, 0.0, 1.0);
  gl_PointSize = uPoint;
  vA = aDot.z;
}`,bl=`#version 300 es
precision highp float;
in float vA;
uniform float uScale;
uniform float uPoint;
uniform float uLight;
out vec4 outColor;
void main() {
  float a = fract(vA);
  float size = floor(vA) / 10.0;
  float r = length(gl_PointCoord - 0.5) * uPoint;
  float edge = size * uScale * 0.5;
  float cov = clamp(edge - r + 0.5, 0.0, 1.0);
  // white particles on a dark surface, near-black on a light one
  outColor = vec4(mix(vec3(1.0), vec3(0.05), uLight) * a * cov, a * cov);
}`;function xn(t,e,a){const n=t.createShader(e);if(t.shaderSource(n,a),t.compileShader(n),!t.getShaderParameter(n,t.COMPILE_STATUS))throw new Error(`${e===t.VERTEX_SHADER?"vertex":"fragment"} shader: ${t.isContextLost()?"context lost":t.getShaderInfoLog(n)}`);return n}function Xo(t,e,a){const n=t.createProgram();if(t.attachShader(n,xn(t,t.VERTEX_SHADER,e)),t.attachShader(n,xn(t,t.FRAGMENT_SHADER,a)),t.bindAttribLocation(n,0,"aPos"),t.bindAttribLocation(n,0,"aDot"),t.linkProgram(n),!t.getProgramParameter(n,t.LINK_STATUS))throw new Error(t.getProgramInfoLog(n)||"link");const o=new Map;return{p:n,loc:r=>(o.has(r)||o.set(r,t.getUniformLocation(n,r)),o.get(r))}}const wl=["uC0","uC1","uC2","uR0","uR1","uR2"],Za=7;function vn(t){const e=t;return{w:e.naturalWidth||e.videoWidth||e.displayWidth||e.width||1,h:e.naturalHeight||e.videoHeight||e.displayHeight||e.height||1}}class yl{constructor(e,a={}){this.canvas=e,this.alpha=!!a.alpha;const n=e.getContext("webgl2",{antialias:!1,premultipliedAlpha:!0,alpha:this.alpha,depth:!1,stencil:!1,preserveDrawingBuffer:!1});if(this.ok=!!n,this.gl=n,!n){this.quad=this.dots=null,this.main=this.blur=this.copy=this.dot=null;return}this.main=Xo(n,vs,xl),this.blur=Xo(n,vs,ml),this.copy=Xo(n,vs,gl),this.dot=Xo(n,vl,bl),this.quad=n.createBuffer(),n.bindBuffer(n.ARRAY_BUFFER,this.quad),n.bufferData(n.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),n.STATIC_DRAW),this.dots=n.createBuffer()}gl;quad;dots;main;blur;copy;dot;screens={content:null,revealed:null};blank=null;sizePt={w:1,h:1};farBlur=-1;field=new Float32Array(19);dotsSize=0;pal=new Float32Array(27);palKey=null;ahead=new Float32Array(3);behind=new Float32Array(3);alpha;ok;get lost(){return!this.ok||this.gl.isContextLost()}get maxTextureSize(){return this.ok?this.gl.getParameter(this.gl.MAX_TEXTURE_SIZE):0}has(e){return!!this.screens[e]}texture(e,a,n,o=!1){const s=this.gl,r=s.createTexture();return s.bindTexture(s.TEXTURE_2D,r),s.pixelStorei(s.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!1),n?s.texImage2D(s.TEXTURE_2D,0,s.RGBA,s.RGBA,s.UNSIGNED_BYTE,n):s.texImage2D(s.TEXTURE_2D,0,s.RGBA,e,a,0,s.RGBA,s.UNSIGNED_BYTE,null),s.texParameteri(s.TEXTURE_2D,s.TEXTURE_MIN_FILTER,o?s.LINEAR_MIPMAP_LINEAR:s.LINEAR),s.texParameteri(s.TEXTURE_2D,s.TEXTURE_MAG_FILTER,s.LINEAR),s.texParameteri(s.TEXTURE_2D,s.TEXTURE_WRAP_S,s.CLAMP_TO_EDGE),s.texParameteri(s.TEXTURE_2D,s.TEXTURE_WRAP_T,s.CLAMP_TO_EDGE),o&&s.generateMipmap(s.TEXTURE_2D),r}target(e,a){const n=this.gl,o=this.texture(e,a),s=n.createFramebuffer();return n.bindFramebuffer(n.FRAMEBUFFER,s),n.framebufferTexture2D(n.FRAMEBUFFER,n.COLOR_ATTACHMENT0,n.TEXTURE_2D,o,0),{tex:o,fb:s,w:e,h:a}}drop(e){e&&(this.gl.deleteTexture(e.tex),this.gl.deleteFramebuffer(e.fb))}quadDraw(e){const a=this.gl;a.useProgram(e.p),a.bindBuffer(a.ARRAY_BUFFER,this.quad),a.enableVertexAttribArray(0),a.vertexAttribPointer(0,2,a.FLOAT,!1,0,0),a.drawArrays(a.TRIANGLE_STRIP,0,4)}blurred(e,a,n,o,s){const r=this.gl,c=a/this.sizePt.w,u=o*c,i=Math.max(1,Math.round(u/5)),d=Math.max(1,Math.round(a/i)),p=Math.max(1,Math.round(n/i));let m=s;(!m||m.w!==d||m.h!==p)&&(this.drop(m),m=this.target(d,p));const g=this.scratch(d,p);r.viewport(0,0,d,p),r.bindFramebuffer(r.FRAMEBUFFER,m.fb),r.activeTexture(r.TEXTURE0),r.bindTexture(r.TEXTURE_2D,e),r.useProgram(this.copy.p),r.uniform1i(this.copy.loc("uTex"),0),r.uniform1f(this.copy.loc("uLod"),Math.log2(i)),this.quadDraw(this.copy);const M=u/i;return r.useProgram(this.blur.p),r.uniform1i(this.blur.loc("uTex"),0),r.uniform1f(this.blur.loc("uSigma"),Math.max(M,.01)),r.bindFramebuffer(r.FRAMEBUFFER,g.fb),r.bindTexture(r.TEXTURE_2D,m.tex),r.uniform2f(this.blur.loc("uStep"),1/d,0),this.quadDraw(this.blur),r.bindFramebuffer(r.FRAMEBUFFER,m.fb),r.bindTexture(r.TEXTURE_2D,g.tex),r.uniform2f(this.blur.loc("uStep"),0,1/p),this.quadDraw(this.blur),r.bindFramebuffer(r.FRAMEBUFFER,null),m}scratches=new Map;scratch(e,a){const n=`${e}x${a}`;let o=this.scratches.get(n);return o||(o=this.target(e,a),this.scratches.set(n,o)),o}setScreen(e,a,n,o,s="content"){if(!this.ok)return;const r=this.gl,{w:c,h:u}=vn(e);this.sizePt.w=a,this.sizePt.h=n;let i=this.screens[s];i&&(i.w!==c||i.h!==u)&&(this.dropScreen(i),i=null),i?(r.bindTexture(r.TEXTURE_2D,i.sharp),r.pixelStorei(r.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!1),r.texImage2D(r.TEXTURE_2D,0,r.RGBA,r.RGBA,r.UNSIGNED_BYTE,e),r.generateMipmap(r.TEXTURE_2D)):i={sharp:this.texture(c,u,e,!0),near:null,far:null,w:c,h:u},i.near=this.blurred(i.sharp,i.w,i.h,Za,i.near),i.far=this.blurred(i.sharp,i.w,i.h,Math.max(o,Za),i.far),this.screens[s]=i,this.farBlur=o}setSize(e,a){this.sizePt.w=Math.max(e,1),this.sizePt.h=Math.max(a,1)}clearScreen(e){this.ok&&(this.dropScreen(this.screens[e]),this.screens[e]=null)}dropScreen(e){e&&(this.gl.deleteTexture(e.sharp),this.drop(e.near),this.drop(e.far))}patchScreen(e,a,n,o){if(!this.ok)return;const s=this.screens[e];if(!s)return;const{w:r,h:c}=vn(a);if(n<0||o<0||n+r>s.w||o+c>s.h)return;const u=this.gl;u.bindTexture(u.TEXTURE_2D,s.sharp),u.pixelStorei(u.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!1),u.texSubImage2D(u.TEXTURE_2D,0,n,o,u.RGBA,u.UNSIGNED_BYTE,a),u.generateMipmap(u.TEXTURE_2D)}reblur(e){if(!this.ok)return;const a=this.screens[e];a&&(a.near=this.blurred(a.sharp,a.w,a.h,Za,a.near),a.far=this.blurred(a.sharp,a.w,a.h,Math.max(this.farBlur,Za),a.far))}setBlur(e){if(!(!this.ok||e===this.farBlur)){this.farBlur=e;for(const a of[this.screens.content,this.screens.revealed])a&&(a.far=this.blurred(a.sharp,a.w,a.h,Math.max(e,Za),a.far))}}clear(){if(!this.ok)return;const e=this.gl;e.bindFramebuffer(e.FRAMEBUFFER,null),e.viewport(0,0,this.canvas.width,this.canvas.height),e.clearColor(0,0,0,0),e.clear(e.COLOR_BUFFER_BIT)}blankTexture(){if(!this.blank){const e=this.gl;this.blank=e.createTexture(),e.bindTexture(e.TEXTURE_2D,this.blank),e.texImage2D(e.TEXTURE_2D,0,e.RGBA,1,1,0,e.RGBA,e.UNSIGNED_BYTE,new Uint8Array(4)),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,e.NEAREST),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MAG_FILTER,e.NEAREST)}return this.blank}render(e,a,n,o,s={}){if(!this.ok)return;const r=this.screens.content;if(!r&&!this.alpha)return;if(!e&&this.alpha){this.clear();return}const c=s.same?r:this.screens.revealed??r,u=this.gl,i=this.canvas.width,d=this.canvas.height;u.bindFramebuffer(u.FRAMEBUFFER,null),u.viewport(0,0,i,d),u.disable(u.BLEND);const p=this.main;u.useProgram(p.p);const m=r?null:this.blankTexture();for(let L=0;L<6;L++){const v=L<3?r:c,W=v?L%3===0?v.sharp:L%3===1?v.near.tex:v.far.tex:m;u.activeTexture(u.TEXTURE0+L),u.bindTexture(u.TEXTURE_2D,W),u.uniform1i(p.loc(wl[L]),L)}u.uniform2f(p.loc("uSize"),this.sizePt.w,this.sizePt.h),u.uniform2f(p.loc("uPx"),i,d);const g=!!e;if(u.uniform1i(p.loc("uLive"),g?1:0),!e){u.uniform1i(p.loc("uRevealed"),0),this.quadDraw(p);return}const M=r?Math.min(Math.max(s.gain??1,0),1):0,$=e.energy*M,R=e.gravity*M,T=this.field;T[0]=e.ox,T[1]=e.oy,T[2]=e.spine,T[3]=e.radius,T[4]=e.squash,T[5]=e.time,T[6]=$,T[7]=e.swell,T[8]=e.width,T[9]=e.height,T[10]=R,T[11]=e.glow,T[12]=e.clearRadius,T[13]=e.rim,T[14]=e.tilt,T[15]=e.ring?1:0,T[16]=e.hold,T[17]=e.launched?1:0,T[18]=e.hairClearRadius,u.uniform1fv(p.loc("uF"),T);const x=$>0;u.uniform1i(p.loc("uContent"),e.hasCleared?0:1),u.uniform1i(p.loc("uRevealed"),e.launched?1:0),u.uniform1i(p.loc("uLens"),x||R>0?1:0),u.uniform1i(p.loc("uSame"),s.same||c===r?1:0),u.uniform1i(p.loc("uRound"),s.round?1:0),u.uniform1f(p.loc("uFloor"),Math.min(Math.max(s.floor??(this.alpha?0:1),0),1)),u.uniform1f(p.loc("uRelease"),Math.max(s.release??0,0)),u.uniform1f(p.loc("uAmplitude"),a.amplitude),u.uniform1f(p.loc("uLensWidth"),a.lensWidth),u.uniform1f(p.loc("uAberration"),a.aberration),u.uniform1f(p.loc("uBlur"),x?Math.max(a.blur,Za):0),u.uniform1f(p.loc("uBlurAhead"),a.blurAhead),u.uniform1f(p.loc("uBlurBehind"),a.blurBehind),u.uniform1f(p.loc("uNear"),Za);const S=Math.min(a.palette.colors.length,9);if(this.palKey!==a.palette){this.palKey=a.palette;for(let L=0;L<S;L++)this.pal.set(xs(a.palette.colors[L]),L*3);this.ahead.set(xs(a.palette.ahead)),this.behind.set(xs(a.palette.behind))}if(u.uniform3fv(p.loc("uPal"),this.pal),u.uniform1i(p.loc("uPalCount"),Math.max(S,1)),u.uniform3fv(p.loc("uAhead"),this.ahead),u.uniform3fv(p.loc("uBehind"),this.behind),u.uniform1f(p.loc("uLead"),a.lead),u.uniform1f(p.loc("uTail"),a.tail),u.uniform1f(p.loc("uStrength"),a.strength),u.uniform1f(p.loc("uRimWidth"),a.rimWidth),u.uniform1f(p.loc("uRimSoftness"),a.rimSoftness),u.uniform1f(p.loc("uCorner"),a.cornerRadius),u.uniform1f(p.loc("uUneven"),a.rimUnevenness),u.uniform1f(p.loc("uPulse"),a.rimPulse),u.uniform1f(p.loc("uHairW"),a.hairlineWidth),u.uniform1f(p.loc("uHairO"),a.hairlineOpacity),u.uniform1f(p.loc("uHairWhite"),a.hairlineWhite),u.uniform1f(p.loc("uLight"),s.light?1:0),u.uniform3fv(p.loc("uLumps"),n),this.quadDraw(p),o&&o.count>0){const L=this.dot;u.enable(u.BLEND),u.blendFunc(u.ONE,u.ONE_MINUS_SRC_ALPHA),u.useProgram(L.p),u.uniform2f(L.loc("uSize"),this.sizePt.w,this.sizePt.h);const v=i/this.sizePt.w;u.uniform1f(L.loc("uScale"),v),u.uniform1f(L.loc("uLight"),s.light?1:0),u.uniform1f(L.loc("uPoint"),Math.ceil((a.particleSize+1)*v)+2),u.bindBuffer(u.ARRAY_BUFFER,this.dots),this.dotsSize<o.data.length&&(u.bufferData(u.ARRAY_BUFFER,o.data.byteLength,u.DYNAMIC_DRAW),this.dotsSize=o.data.length),u.bufferSubData(u.ARRAY_BUFFER,0,o.data,0,o.count*3),u.enableVertexAttribArray(0),u.vertexAttribPointer(0,3,u.FLOAT,!1,0,0),u.drawArrays(u.POINTS,0,o.count),u.disable(u.BLEND)}}prime(e,a,n,o,s={}){if(!this.ok)return;const r=this.gl;r.enable(r.SCISSOR_TEST),r.scissor(0,0,1,1),this.render(e,a,n,o,s),r.disable(r.SCISSOR_TEST),this.clear()}dispose(){if(!this.ok)return;const e=this.gl;this.dropScreen(this.screens.content),this.dropScreen(this.screens.revealed),this.screens={content:null,revealed:null},this.blank&&e.deleteTexture(this.blank),this.blank=null;for(const a of this.scratches.values())this.drop(a);this.scratches.clear();for(const a of[this.main,this.blur,this.copy,this.dot])e.deleteProgram(a.p);e.deleteBuffer(this.quad),e.deleteBuffer(this.dots)}}const Ml=["top","bottom","left","right","center"],lr={look:"wave",wave:{},letGo:240,from:"top",colors:null,edge:0,tones:1,soft:0,dusk:0,wake:600,line:30,dots:.5,linger:.5,drag:.2,dragCurve:3,dragHaze:1,warm:3e3,gather:1500,hold:1.35,strike:1.8,sink:0,beat:0,snap:700,ripple:1,rippleRun:900,release:1200,run:1700,ramp:140,peek:.08,tight:15,curve:.4,alpha:1.1,brightness:1.8,dim:1.8,swell:.3,palette:{a:[.3868,.4775,.9051],b:[.3987,.2431,.0931],c:[.5,.5,.5],d:[.4333,.0268,.7671]}},El=`
html[data-sweep] { view-transition-name: root !important; }
html[data-sweep] [data-sweep-unnamed] { view-transition-name: none !important; }
html[data-sweep] [data-glass-gather] { view-transition-name: sweep-lean !important; }
html[data-sweep] [data-sweep-band] { view-transition-name: sweep-band !important; }
html[data-sweep] [data-sweep-kept] { view-transition-name: sweep-keep !important; }
@keyframes sweep-hold { from { opacity: 1; } to { opacity: 1; } }
html[data-sweep]::view-transition { pointer-events: none; }
html[data-sweep]::view-transition-group(*) { animation: sweep-hold 86400s linear both; }
html[data-sweep]::view-transition-image-pair(*) { isolation: auto; }
html[data-sweep]::view-transition-old(*),
html[data-sweep]::view-transition-new(*) { animation: none; mix-blend-mode: normal; opacity: 1; }
html[data-sweep]::view-transition-old(root) { z-index: 2; }
html[data-sweep]::view-transition-new(root) { z-index: 1; }
html[data-sweep]::view-transition-group(sweep-lean) { z-index: 2147483645; }
html[data-sweep]::view-transition-group(sweep-band) { z-index: 2147483646; }
html[data-sweep]::view-transition-group(sweep-keep) { z-index: 2147483647; }
html[data-sweep]::view-transition-old(sweep-lean),
html[data-sweep]::view-transition-old(sweep-band),
html[data-sweep]::view-transition-old(sweep-keep) { display: none; }
html[data-sweep]::view-transition-old(sweep-keep):only-child { display: block; }
`,cr=200,ts=["pointerdown","wheel","keydown"],Tl=`
attribute vec2 a;
void main() { gl_Position = vec4(a, 0.0, 1.0); }`,Sl=`
precision mediump float;
uniform vec2  uRes;
uniform float uTime;
uniform float uProgress;    // 0..1 along the travel
uniform float uAlpha;
uniform float uTight;
uniform vec2  uTravel;      // where the crest starts and ends, in screens from the side it leaves
uniform float uFrom;        // 0 top, 1 bottom, 2 left, 3 right, 4 a ring from uOrigin
uniform vec2  uOrigin;      // where the ring opens, in pixels from the top left corner
uniform float uEdge;        // how far in from the edges its colour is left, in pixels (0: none)
uniform float uWake;        // how long the wake behind the front is, in pixels (0: a crest)
uniform float uLine;        // how thick the pale line at the front is, in pixels
uniform float uDots;        // how many specks of light the wake carries, 0..1
uniform float uDpr;
uniform float uLinger;      // how far past an edge the front is when its colour has gone, in screens
uniform vec4  uUnder;       // what a ring comes out from under: its centre and half size, in pixels (no size: nothing)
uniform float uUnderR;      // its corner radius, in pixels
uniform float uUnderA;      // 0..1, how much of it is still kept clear of the band
uniform float uDusk;        // 0..1, how much the page away from uOrigin darkens (while it leans in)
uniform float uTones;       // how far the colours run across the band and along it
uniform float uStops;       // 1: four colours of its own, 0: the palette
uniform vec3  uC0;
uniform vec3  uC1;
uniform vec3  uC2;
uniform vec3  uC3;
uniform float uHue;
uniform float uBrightness;
uniform float uSwell;
uniform float uCurve;       // how far the ends trail the middle, in screen heights
uniform float uCenter;      // where the curve centres, 0..1 across
uniform vec3  uPalA;
uniform vec3  uPalB;
uniform vec3  uPalC;
uniform vec3  uPalD;

#define PI 3.14159265359

vec3 pal(float t) {
  if (uStops < 0.5) return uPalA + uPalB * cos(2.0 * PI * (uPalC * t + uPalD));
  // Four colours in a ring, each run into the next.
  float f = fract(t) * 4.0;
  float k = smoothstep(0.0, 1.0, fract(f));
  if (f < 1.0) return mix(uC0, uC1, k);
  if (f < 2.0) return mix(uC1, uC2, k);
  if (f < 3.0) return mix(uC2, uC3, k);
  return mix(uC3, uC0, k);
}

// The page under the band darkens a little while it leans in, least at the point it leans towards.
vec4 dusked(vec4 c) {
  if (uDusk <= 0.0) return c;
  vec2 at = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  float near = exp(-distance(at, uOrigin) / (0.45 * min(uRes.x, uRes.y)));
  return vec4(c.rgb, c.a + (1.0 - c.a) * uDusk * (1.0 - near));
}

void main() {
  vec2 uv = gl_FragCoord.xy / uRes;
  vec2 s = vec2(uv.x, 1.0 - uv.y);   // from the top left corner
  // What a ring comes out from under is left clear: the band is drawn around it, not over it.
  float clear = 1.0;
  if (uUnder.z > 0.0) {
    vec2 q = abs(s * uRes - uUnder.xy) - uUnder.zw + uUnderR;
    float edge = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - uUnderR;
    clear = mix(1.0, smoothstep(-0.5 * uDpr, 0.5 * uDpr, edge), uUnderA);
  }
  float pos = uTravel.x + uProgress * (uTravel.y - uTravel.x);
  float cross = s.x;
  float unit = uRes.y;   // what d is measured in, in pixels
  float d;
  if (uFrom > 3.5) {
    // A ring: how far out from where it opened, in screen heights.
    d = distance(s * uRes, uOrigin) / uRes.y - pos;
  } else {
    // A band: away from the side it leaves, down the screen from the top.
    bool sideways = uFrom > 1.5;
    float axis = sideways ? s.x : s.y;
    if (sideways) cross = s.y;
    if (mod(uFrom, 2.0) > 0.5) axis = 1.0 - axis;
    float shape = sideways ? uRes.x / uRes.y : uRes.y / uRes.x;
    if (sideways) unit = uRes.x;

    // The ends trail the middle on a parabola.
    float c = (cross - uCenter) / 0.5;
    float cc = clamp(c, -1.0, 1.0);
    d = axis - pos + uCurve * cc * cc;
    // Measured square to the band, not along its travel: its slanted ends would come out thinner.
    // Past the end of the curve (a band centred on something near a side of the screen runs
    // straight from there on) the measure is let go over a quarter of the screen, not at once:
    // the band would change its width along a line.
    float bend = 2.0 * uCurve * cc / 0.5 * (1.0 - smoothstep(1.0, 1.5, abs(c))) * shape;
    d /= sqrt(1.0 + bend * bend);
  }
  if (uWake > 0.5 && uStops > 0.5) {
    // A front with a wake. From the front back: a pale line, the light colour, the vivid one,
    // then the deep one thinning out; ahead of it, a faint dark haze.
    float far = d * unit;
    vec2 at = s * uRes;
    float turn = uFrom > 3.5 ? atan(at.y - uOrigin.y, at.x - uOrigin.x) / (2.0 * PI) : cross;
    float uneven = 1.0 + uTones * (sin(turn * 2.0 * PI * 3.0 + uTime * 0.6) * 0.18 + sin(turn * 2.0 * PI * 7.0 - uTime * 0.4) * 0.08);
    float b = max(-far, 0.0) / (uWake * uneven);
    float a = max(far, 0.0) / (uWake * 0.3);
    vec3 wakeCol = b < 0.07 ? mix(uC3, uC2, b / 0.07) : b < 0.22 ? mix(uC2, uC1, (b - 0.07) / 0.15) : mix(uC1, uC0, clamp((b - 0.22) / 0.4, 0.0, 1.0));
    float wakeA = step(far, 0.0) * min(0.9 * exp(-b * 4.5) + 0.35 * (1.0 - smoothstep(0.35, 1.0, b)), 1.0);
    float hazeA = step(0.0, far) * 0.45 * exp(-a * a * 1.6);
    vec3 rgb = uC0 * 0.45 * hazeA + wakeCol * wakeA;
    float alpha = hazeA + wakeA;

    // Specks of light in the wake, each in a cell of its own, coming and going.
    vec2 cell = floor(at / (16.0 * uDpr));
    float h = fract(sin(dot(cell, vec2(127.1, 311.7))) * 43758.5453);
    vec2 spot = (cell + 0.2 + 0.6 * vec2(fract(h * 17.0), fract(h * 71.0))) * 16.0 * uDpr;
    float speck = step(1.0 - uDots * 0.35, h) * (1.0 - smoothstep(0.5 * uDpr, 1.5 * uDpr, distance(at, spot)));
    speck *= (0.5 + 0.5 * sin(uTime * 3.0 + h * 40.0)) * step(far, 0.0) * (1.0 - smoothstep(0.1, 1.0, b));
    rgb = rgb * (1.0 - speck) + vec3(speck);
    alpha = alpha * (1.0 - speck) + speck;

    // The colour it leaves on the edges of the screen: pale as it arrives, then vivid, then deep, then gone.
    float behindIt = max(-d, 0.0);
    float inset = min(min(at.x, uRes.x - at.x), min(at.y, uRes.y - at.y)) / max(uEdge, 1.0);
    float age = clamp(behindIt / uLinger, 0.0, 1.0);
    vec3 rimCol = age < 0.12 ? mix(uC3, uC2, age / 0.12) : age < 0.4 ? mix(uC2, uC1, (age - 0.12) / 0.28) : mix(uC1, uC0, (age - 0.4) / 0.6);
    rimCol = mix(rimCol, uC0, clamp(inset * 0.6, 0.0, 1.0));
    float rimA = exp(-inset * inset) * smoothstep(0.0, 0.04, behindIt) * (1.0 - smoothstep(0.55, 1.0, age)) * step(0.5, uEdge);
    rgb = rgb * (1.0 - rimA) + rimCol * rimA;
    alpha = alpha * (1.0 - rimA) + rimA;

    // The line at the front, over all of it.
    float line = 0.85 * exp(-far * far / (uLine * uLine));
    rgb = rgb * (1.0 - line) + mix(uC3, vec3(1.0), 0.6) * line;
    alpha = alpha * (1.0 - line) + line;

    float k = min(uAlpha, 1.0);
    gl_FragColor = dusked(vec4(rgb * uBrightness * k, alpha * k) * clear);
    return;
  }

  float band = exp(-d * d * uTight);

  // The slope of the crest, as if it stood up from the page: the colours turn with it.
  float slope = -2.0 * d * uTight * band;
  vec3 N = normalize(vec3(0.0, -slope * 0.18, 1.0));

  // A short, faint wake behind the crest, and a halo while it is mid-screen.
  float behind = max(-d, 0.0);
  float trail = smoothstep(0.0, 0.08, behind) * (1.0 - smoothstep(0.12, 0.65, behind)) * 0.10;
  float halo = exp(-d * d * 2.5) * 0.05 * 4.0 * uProgress * (1.0 - uProgress);
  // The colour it leaves on the edges of the screen, where it has passed.
  vec2 px = s * uRes;
  float inset = min(min(px.x, uRes.x - px.x), min(px.y, uRes.y - px.y)) / max(uEdge, 1.0);
  float rim = exp(-inset * inset) * smoothstep(0.0, 0.12, behind) * step(0.5, uEdge);
  float intensity = clamp(max(band, trail) + halo * (1.0 - band) + rim, 0.0, 1.0);

  float ripple = sin(cross * 12.0 + uv.y * 3.0 + uTime * 0.40) * 0.015;
  float t = N.y * 0.08 + uv.y * 0.90 + cross * 0.16 + ripple + uHue + uTime * 0.04;
  // Several tones at once: the colours run across the band, front to back, and drift along it.
  float along = uFrom > 3.5 ? atan(s.y * uRes.y - uOrigin.y, s.x * uRes.x - uOrigin.x) / (2.0 * PI) : cross;
  t += uTones * (d * 2.4 + sin(along * 2.0 * PI * 2.0 + uTime * 0.30) * 0.14 + sin(along * 2.0 * PI * 5.0 - uTime * 0.22) * 0.06);
  // Neighbouring hues run into one another instead of standing in lanes (less so with tones on: they would run into one).
  float near = mix(0.18, 0.05, clamp(uTones, 0.0, 1.0));
  vec3 col = (pal(t) * 0.50 + pal(t - near) * 0.25 + pal(t + near) * 0.25) * uBrightness;

  vec3 H = normalize(normalize(vec3(0.35, 0.55, 0.9)) + vec3(0.0, 0.0, 1.0));
  float fresnel = pow(1.0 - clamp(N.z, 0.0, 1.0), 3.0);
  float spec = pow(clamp(dot(N, H), 0.0, 1.0), 80.0);

  // Weaker as it comes on and as it leaves the screen.
  float entry = mix(0.2, 1.0, 4.0 * uProgress * (1.0 - uProgress));
  float bodyA = intensity * uAlpha * entry;
  float high = band * uAlpha * entry * uSwell;
  vec3 emit = (col * fresnel * 0.55 + vec3(spec) * 1.1) * high;
  gl_FragColor = dusked(vec4(col * bodyA + emit, min(bodyA + (fresnel * 0.4 + spec * 0.9) * high, 1.0)) * clear);
}`;let ho;function Rl(){if(ho!==void 0)return ho;ho=null;const t=document.createElement("canvas"),e=t.getContext("webgl",{alpha:!0,antialias:!1,premultipliedAlpha:!0,depth:!1,stencil:!1});if(!e)return null;const a=(u,i)=>{const d=e.createShader(u);return d?(e.shaderSource(d,i),e.compileShader(d),d):null},n=a(e.VERTEX_SHADER,Tl),o=a(e.FRAGMENT_SHADER,Sl),s=e.createProgram();if(!n||!o||!s)return null;if(e.attachShader(s,n),e.attachShader(s,o),e.linkProgram(s),!e.getProgramParameter(s,e.LINK_STATUS))return console.warn("[sweep] the band shader failed to compile",e.getShaderInfoLog(o)),null;e.useProgram(s),e.bindBuffer(e.ARRAY_BUFFER,e.createBuffer()),e.bufferData(e.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),e.STATIC_DRAW);const r=e.getAttribLocation(s,"a");e.enableVertexAttribArray(r),e.vertexAttribPointer(r,2,e.FLOAT,!1,0,0);const c={};for(const u of["uRes","uTime","uProgress","uAlpha","uTight","uTravel","uHue","uBrightness","uSwell","uCurve","uCenter","uFrom","uOrigin","uEdge","uWake","uLine","uDots","uDpr","uLinger","uUnder","uUnderR","uUnderA","uDusk","uTones","uStops","uC0","uC1","uC2","uC3","uPalA","uPalB","uPalC","uPalD"])c[u]=e.getUniformLocation(s,u);return t.setAttribute("aria-hidden","true"),t.setAttribute("data-glass-skip",""),t.setAttribute("data-sweep-band",""),t.style.cssText="position:fixed;left:0;top:0;z-index:2147483000;pointer-events:none;margin:0",t.addEventListener("webglcontextlost",()=>{t.remove(),ho=void 0}),ur(),ho={canvas:t,gl:e,at:c,hue:Math.random()*.4,born:performance.now()},ho}function ur(){if(document.querySelector("style[data-sweep-css]"))return;const t=document.createElement("style");t.setAttribute("data-sweep-css",""),t.textContent=El,document.head.appendChild(t)}function as(t){const e=document.createTreeWalker(document.documentElement,NodeFilter.SHOW_ELEMENT);let a=e.nextNode();for(;a;){let n=!0;if(!t.has(a)&&!a.hasAttribute("data-glass-gather")&&!a.hasAttribute("data-sweep-band")){const o=getComputedStyle(a),s=o.getPropertyValue("view-transition-name");s&&s!=="none"&&(a.setAttribute("data-sweep-unnamed",""),t.add(a)),n=o.display!=="none"}a=n?e.nextNode():kl(e)}}function kl(t){do if(t.nextSibling())return t.currentNode;while(t.parentNode());return null}function dr(t){for(const e of t)e.removeAttribute("data-sweep-unnamed");t.clear()}let ko;const Cl=393*852,Al=9e6,Fl={anticipation:0,pull:0,inhale:0,gatherGlow:0,gatherDots:0};function Ll(){if(ko!==void 0)return ko;ko=null;const t=document.createElement("canvas"),e=new yl(t,{alpha:!0});if(!e.ok)return null;t.setAttribute("aria-hidden","true"),t.setAttribute("data-glass-skip",""),t.setAttribute("data-sweep-band",""),t.style.cssText="position:fixed;left:0;top:0;z-index:2147483000;pointer-events:none;margin:0";const a=()=>{const o=document.createElement("canvas");return o.setAttribute("aria-hidden","true"),o.setAttribute("data-glass-skip",""),o.style.cssText="position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;pointer-events:none",o},n={canvas:t,renderer:e,pictures:[a(),a()],cut:null};t.addEventListener("webglcontextlost",()=>{t.remove();for(const o of n.pictures)o.remove();ko=void 0}),ur();try{const o=document.createElement("style");o.setAttribute("data-sweep-cut",""),document.head.appendChild(o);const s=o.sheet;s&&(s.insertRule("html[data-sweep]::view-transition-old(root) {}",0),s.insertRule("html[data-sweep]::view-transition-new(sweep-lean) {}",1),n.cut=[s.cssRules[0],s.cssRules[1]])}catch{}return ko=n,n}const Pl=t=>{const[e,a,n]=fr(t);return[e*255,a*255,n*255]},Go=(t,e,a)=>[t[0]+(e[0]-t[0])*a,t[1]+(e[1]-t[1])*a,t[2]+(e[2]-t[2])*a];function Bl(t,e){if(t){const[n,o,s,r]=[0,1,2,3].map(c=>Pl(t[c%t.length]));return{colors:[o,s,n,r,o,Go(s,r,.5),Go(o,n,.5)],ahead:r,behind:n}}const a=n=>[0,1,2].map(o=>G(e.a[o]+e.b[o]*Math.cos(2*Math.PI*(e.c[o]*n+e.d[o])))*255);return{colors:[0,1,2,3,4,5,6].map(n=>a(n/7)),ahead:Go(a(.2),[255,255,255],.45),behind:Go(a(.7),[0,0,0],.3)}}let Ja=null;function _l(t){if(!Ja){const s=document.createElement("canvas");s.width=s.height=1,Ja=s.getContext("2d",{willReadFrequently:!0})}if(!Ja)return!1;Ja.clearRect(0,0,1,1),Ja.fillStyle=t,Ja.fillRect(0,0,1,1);const[e,a,n]=Ja.getImageData(0,0,1,1).data,o=s=>(s/=255)<=.04045?s/12.92:Math.pow((s+.055)/1.055,2.4);return .2126*o(e)+.7152*o(a)+.0722*o(n)>.3}function Dl({point:t,keep:e,under:a,span:n,above:o,work:s,change:r,S:c,from:u,colors:i,taken:d,engine:p,w:m}){oo=!0;const g=e instanceof HTMLElement?e:null,M=g?.contains(document.activeElement)?document.activeElement:null;g&&(g.inert=!0);const $=()=>{!g||!g.inert||(g.inert=!1,M?.isConnected&&document.activeElement===document.body&&M.focus({preventScroll:!0}))},{canvas:R,renderer:T,pictures:x}=m,S=document.documentElement,L=innerWidth,v=innerHeight,W=d?.lean.canvas.isConnected?d:null,K=!W;let de=W?W.lean:K?null:mr(t,n,e,o);const ne=W?.gather??0,pe=W?.haze??0,b=gr(e,t,c.sink,ne),D=()=>c.beat>0?bo(c.beat):void 0,k=u==="center",P=k?"center":u==="left"||u==="right"?"horizontal":"vertical",_=u==="right",oe=u==="top",B=G(Math.sqrt(L*v/Cl),.6,2.2),j=L/B,Y=v/B,q=Qi(P),Xe=q;for(const[ye,Le]of Object.entries({...k&&!K?Fl:null,...c.wave}))typeof Le=="number"&&Number.isFinite(Le)&&(Xe[ye]=Le);q.palette=Bl(i,c.palette),q.cornerRadius=0,q.hairlineWidth/=Math.sqrt(B),q.particleSize/=Math.sqrt(B);const Me=_l(wo(document.body)),se=Me?Ji(q):q,Ie=nr(se),Ye=fl(se),Je={data:new Float32Array(Ye.length*3),count:0},xe=ir(),Fe={x:0,y:0,a:0},Ce=k&&a?.isConnected?a.getBoundingClientRect():null,at=_?L-t.x:t.x,Qe=oe?v-t.y:t.y;let We;if(k)We=Ce&&Ce.width>0?{x:Ce.left,y:Ce.top,w:Ce.width,h:Ce.height}:{x:at-29*B,y:Qe-29*B,w:58*B,h:58*B};else if(P==="horizontal"){const ye=v-48*B;We={x:-20*B,y:(v-ye)/2,w:40*B,h:ye}}else{const ye=L-48*B;We={x:(L-ye)/2,y:v-20*B,w:ye,h:40*B}}const Dt={x:We.x/B,y:We.y/B,w:We.w/B,h:We.h/B},O=Math.min(2,devicePixelRatio||1,Math.sqrt(Al/(L*v))),Lt=Math.max(1,Math.round(L*O)),ft=Math.max(1,Math.round(v*O)),xt=ye=>ye.hasAttribute("data-glass-skip")||ye===e,Rt=(ye,Le)=>{const Oe=x[ye];Oe.isConnected||document.body.appendChild(Oe),(Oe.width!==Lt||Oe.height!==ft)&&(Oe.width=Lt,Oe.height=ft);const Be=Oe.getContext("2d");return Be?(Be.setTransform(_?-O:O,0,0,oe?-O:O,_?Lt:0,oe?ft:0),Be.globalAlpha=1,Be.fillStyle=wo(document.body),Be.fillRect(0,0,L,v),_o(Be,document.body,{origin:{left:0,top:0},region:{left:0,top:0,right:L,bottom:v},skip:xt}),T.setScreen(Oe,j,Y,se.blur,Le),!0):!1};R.width=Lt,R.height=ft,R.style.width=`${L}px`,R.style.height=`${v}px`,R.style.transform=_||oe?`scale(${_?-1:1}, ${oe?-1:1})`:"",T.clear();const U=(ye=0,Le=0)=>{const Oe=xe.radius-es;if(Oe<=0)return"none";const Be=[],me=(ut,la)=>Be.push(`${(ut-ye).toFixed(1)}px ${(la-Le).toFixed(1)}px`);for(const[ut,la]of[[-.02,-.02],[1.02,-.02],[1.02,1.02],[-.02,1.02],[-.02,-.02]])me(ut*L,la*v);const ze=Math.cos(xe.tilt),it=Math.sin(xe.tilt);for(let ut=0;ut<=56;ut++){const la=ut/56*Math.PI*2,va=((Math.cos(la)>=0?xe.spine:-xe.spine)+Oe*Math.cos(la))/xe.squash,ya=Oe*Math.sin(la),Ma=(xe.ox+ze*va-it*ya)*B,qe=(xe.oy+it*va+ze*ya)*B;me(_?L-Ma:Ma,oe?v-qe:qe)}return`polygon(evenodd, ${Be.join(", ")})`},nt=es+se.swell+12;let Ve="waiting";const ia=performance.now();let Pt=0,mt=0,qt=0,Bt=1,zt={gather:ne,haze:pe},At=!1,V=null,ve=null;const ee=new Set,le=()=>{for(const ye of m.cut??[])ye.style.clipPath=""},Se=()=>{const ye=!!V&&!xe.hasCleared;V?.skipTransition(),de?.end(),de=null,$(),ye&&At&&(At=!1,Rt(1,"content"))},je=ye=>{Se(),ye instanceof PointerEvent&&ye.isPrimary&&ye.button===0&&pr(ye)},Te=()=>{V=null,ve?.cancel(),ve=null,le();for(const ye of ts)removeEventListener(ye,je,!0);S.removeAttribute("data-sweep"),dr(ee),e?.removeAttribute("data-sweep-kept"),Ve==="run"&&Se()},Mt=()=>{qt=performance.now(),Bt=zt.gather,Ve="run"},Nt=ye=>ye.catch(()=>{}).then(()=>{Se(),At=!1,Rt(0,"content"),requestAnimationFrame(Mt)}),Ae=()=>{Ve="turn",de?.still(),Rt(0,"content"),document.body.appendChild(R),as(ee),S.setAttribute("data-sweep",""),Ce&&e?.setAttribute("data-sweep-kept","");let ye=Promise.resolve(),Le=!1;const Oe=document.startViewTransition(async()=>{ye=Promise.resolve().then(r),Le=!await Promise.race([ye.then(()=>!0,()=>!0),bo(cr).then(()=>!1)]),Le||(At=Rt(1,"revealed"),as(ee))});V=Oe,Oe.finished.catch(()=>{}).then(Te),Oe.ready.then(()=>{if(Le){Oe.skipTransition(),Nt(ye);return}if(Ce)try{ve=S.animate({opacity:[1,0]},{duration:1e3,fill:"both",easing:"linear",pseudoElement:"::view-transition-old(sweep-keep)"}),ve.pause()}catch{}for(const Be of ts)addEventListener(Be,je,{capture:!0,passive:!0});Mt()},()=>void Nt(ye))},rt=()=>{de?.end(),de=null,b.end(),V?.skipTransition(),le(),T.lost||T.clear(),R.remove(),oo=!1,$()};Promise.all([s,bo(K?0:c.gather)]).then(D).then(()=>{Pt=performance.now(),mt=zt.gather,Ve="snap"},rt);const Ne=Ce?Math.max(...[Ce.left,Ce.right].flatMap(ye=>[Ce.top,Ce.bottom].map(Le=>Math.hypot(ye-(Ce.left+Ce.width/2),Le-(Ce.top+Ce.height/2))))):0;return p.drive(()=>{if(!oo)return!1;const ye=performance.now();let{gather:Le,haze:Oe}=zt;if(K&&Ve==="snap")return Ae(),!0;if(K&&Ve==="waiting")return!0;if(Ve==="waiting"||Ve==="snap"){const Be=G((ye-ia)/(c.gather+c.beat));if(Le=ne+Math.max(0,c.hold-ne)*Ca(Be)*Be,Oe=pe,Ve==="snap"){const me=Math.max(c.strike,mt),ze=me>0?c.snap*(1-mt/me):0,it=ze>0?G((ye-Pt)/ze):1;if(Le=mt+(me-mt)*hr(it),Oe=pe+(1-pe)*Ca(it),it>=1)return zt={gather:Le,haze:Oe},de?.lean(Le,Oe),b.to(Le),Ae(),!0}}else if(Ve==="run"){if(T.lost)return rt(),!1;const Be=ye-qt,me=G(Be/(Ie*1e3)),ze=Math.max(0,1-Math.max(0,Be-se.anticipation*1e3)/Math.max(1,c.letGo))**2;if(Le=Bt*ze,Oe=Math.min(1,Bt)*ze,me>=1)return rt(),!1;if(ll(me,Dt,j,Y,se,null,xe),V){if(xe.hasCleared)Se();else if(m.cut){m.cut[0].style.clipPath=U();const ut=de?.canvas.getBoundingClientRect();m.cut[1].style.clipPath=ut?U(ut.left,ut.top):""}ve&&(ve.currentTime=Ca(G((xe.radius*B-Ne-24)/(.3*v)))*1e3)}let it=0;for(const ut of Ye)pl(ut,xe,Dt,se,Fe),!(Fe.a<=.002)&&(Je.data[it*3]=Fe.x,Je.data[it*3+1]=Fe.y,Je.data[it*3+2]=Math.floor(ut.size*10)+Math.min(Fe.a,.999),it++);Je.count=it,T.setSize(j,Y),T.setBlur(se.blur),T.render(xe,se,ul(me*Ie,j,Y,0,se.rimPulse),Je,{floor:0,gain:1,round:!0,same:!At,light:Me,release:At?nt:0})}return zt={gather:Le,haze:Oe},de?.lean(Le,Oe),b.to(Le),!0}),!0}const Ca=t=>t*t*(3-2*t),hr=t=>1-(1-t)**3,fr=t=>{const e=t.replace("#",""),a=parseInt(e.length===3?e.replace(/./g,"$&$&"):e,16)||0;return[(a>>16)/255,(a>>8&255)/255,(a&255)/255]},bo=t=>new Promise(e=>setTimeout(e,t));function pr(t){const e=o=>{if(n(),o.target!==document.documentElement)return;const s=document.elementFromPoint(t.clientX,t.clientY);!(s instanceof HTMLElement)||s===document.documentElement||(o.stopImmediatePropagation(),s.closest("a[href], button, input, select, textarea, summary, [tabindex]")?.focus({preventScroll:!0}),s.click())},a=setTimeout(()=>n(),1500),n=()=>{clearTimeout(a),removeEventListener("click",e,!0)};addEventListener("click",e,!0)}function zl({zone:t,along:e,lag:a,center:n,sideways:o,far:s}){const u=a+t,i=Math.ceil((u+t+1.5*e)/4),d=i*4,p=document.createElement("canvas");p.width=o?i:96,p.height=o?96:i;const m=p.getContext("2d");if(!m)return null;const g=m.createImageData(p.width,p.height);for(let R=0;R<96;R++){const T=G(((R+.5)/96-n)/.5,-1,1),x=u-a*T*T;for(let S=0;S<i;S++){const L=G(((S+.5)*4-x+t)/(2*t)),v=s?i-1-S:S;g.data[(o?R*p.width+v:v*p.width+R)*4+3]=Math.round(255*L*L*(3-2*L))}}m.putImageData(g,0,0);const M=p.toDataURL("image/png"),$=new Image;return $.src=M,$.decode?.().catch(()=>{}),{url:M,length:d,crest:u,read:$}}let oo=!1;const Nl=()=>typeof document<"u"&&!document.hidden&&typeof document.startViewTransition=="function"&&!matchMedia("(prefers-reduced-motion: reduce)").matches,mr=(t,e,a,n)=>Ki(t,{span:e??Math.min(innerWidth,innerHeight),keep:a,soft:$l(a),above:n,skip:a&&(o=>o===a)}),$l=t=>{if(!t?.hasAttribute("data-sweep-keep"))return 0;const e=getComputedStyle(t);return Math.max(0,Math.min(parseFloat(e.paddingTop),parseFloat(e.paddingRight),parseFloat(e.paddingBottom),parseFloat(e.paddingLeft))||0)};function gr(t,e,a,n){const o=a>0&&t instanceof HTMLElement?t:null;if(!o)return{to:c=>{},end:()=>{}};const s=o.getBoundingClientRect(),r={origin:o.style.transformOrigin,transform:o.style.transform};return o.style.transformOrigin=`${e.x-s.left}px ${e.y-s.top}px`,{to:c=>void(o.style.transform=`scale(${(1/(1+a*Ot.pull*Math.max(0,c-n))).toFixed(4)})`),end:()=>{o.style.transformOrigin=r.origin,o.style.transform=r.transform}}}let bn=null;function Ol({at:t,keep:e,under:a=e,span:n,above:o,tune:s,work:r,change:c,...u}){const i={...lr,...s},d=u.from??i.from,p=u.colors!==void 0?u.colors:i.colors,m=bn;bn=null;const g=Nl()&&!oo?Ua():null,M=g&&i.look==="wave"?Ll():null;if(g&&M)return Dl({point:t,keep:e,under:a,span:n,above:o,work:r,change:c,S:i,from:d,colors:p?.length?p:null,taken:m,engine:g,w:M});const $=g&&Rl();if(!g||!$)return m?.lean.end(),!1;oo=!0;const R=e instanceof HTMLElement?e:null,T=R?.contains(document.activeElement)?document.activeElement:null;R&&(R.inert=!0);const{canvas:x,gl:S,at:L}=$,v=document.documentElement,W=innerWidth,K=innerHeight,de=Math.min(2,devicePixelRatio||1),ne=m?.lean.canvas.isConnected?m:null;let pe=ne?ne.lean:mr(t,n,e,o);const b=ne?.gather??0,D=ne?.haze??0,k=gr(e,t,i.sink,b),P=()=>i.beat>0?bo(i.beat):void 0,_=p?.length?p:null,oe=d==="center",B=d==="left"||d==="right",j=d==="bottom"||d==="right",Y=i.wake>0&&!!_,q=Math.max(.2,i.linger),Xe=Y?q:Math.max(.2,Math.sqrt(4.6/i.tight)),Me=Math.hypot(Math.max(t.x,W-t.x),Math.max(t.y,K-t.y))/K,se=oe?{start:0,end:Me+Xe}:{start:-.2,end:1+Xe+i.curve},Ie=G(B?t.y/K:t.x/W),Ye=(Ae,rt)=>{const Ne=j?1-rt:rt;return B?[Ne*W,Ae*K]:[Ae*W,Ne*K]},Je=(Ae,rt=0,Ne=0)=>{const ye=se.start+(se.end-se.start)*Ae,Le=[],Oe=(Be,me)=>Le.push(`${(Be-rt).toFixed(1)}px ${(me-Ne).toFixed(1)}px`);if(oe){const Be=[[-.02,-.02],[1.02,-.02],[1.02,1.02],[-.02,1.02],[-.02,-.02]];for(const[me,ze]of Be)Oe(me*W,ze*K);for(let me=0;me<=48;me++){const ze=me/48*Math.PI*2;Oe(t.x+Math.cos(ze)*ye*K,t.y+Math.sin(ze)*ye*K)}return`polygon(evenodd, ${Le.join(", ")})`}for(let Be=0;Be<=32;Be++){const me=-.02+1.04*Be/32,ze=G((me-Ie)/.5,-1,1);Oe(...Ye(me,ye-i.curve*ze*ze))}return Oe(...Ye(1.02,ye+3)),Oe(...Ye(-.02,ye+3)),`polygon(${Le.join(", ")})`},xe=B?W:K,Fe=oe?0:Math.max(0,i.soft)*.5*xe/Math.sqrt(i.tight),Ce=Fe>0?zl({zone:Fe,along:xe,lag:i.curve*xe,center:Ie,sideways:B,far:j}):null,at=((oe?Me:1+i.curve+Fe/xe)-se.start)/(se.end-se.start);x.width=Math.round(W*de),x.height=Math.round(K*de),x.style.width=`${W}px`,x.style.height=`${K}px`,S.viewport(0,0,x.width,x.height),S.uniform2f(L.uRes,x.width,x.height),S.uniform1f(L.uTight,i.tight),S.uniform2f(L.uTravel,se.start,se.end),S.uniform1f(L.uHue,$.hue),S.uniform1f(L.uBrightness,v.getAttribute("data-theme")==="dark"?i.dim:i.brightness),S.uniform1f(L.uSwell,i.swell),S.uniform1f(L.uCurve,i.curve),S.uniform1f(L.uCenter,Ie),S.uniform1f(L.uFrom,Ml.indexOf(d)),S.uniform2f(L.uOrigin,t.x*de,t.y*de),S.uniform1f(L.uEdge,i.edge*de),S.uniform1f(L.uTones,i.tones),S.uniform1f(L.uWake,i.wake*de),S.uniform1f(L.uLine,Math.max(.5,i.line)*de),S.uniform1f(L.uDots,i.dots),S.uniform1f(L.uDpr,de),S.uniform1f(L.uLinger,q);const Qe=oe&&a?a.getBoundingClientRect():null,We=()=>{const Ae=a?.isConnected?a.getBoundingClientRect():null;if(!a||!Ae||Ae.width<=0)return;const rt=Math.min(Ae.width/2,Ae.height/2,parseFloat(getComputedStyle(a).borderTopLeftRadius)||0);S.uniform4f(L.uUnder,(Ae.left+Ae.width/2)*de,(Ae.top+Ae.height/2)*de,Ae.width/2*de,Ae.height/2*de),S.uniform1f(L.uUnderR,rt*de)};S.uniform4f(L.uUnder,0,0,0,0),Qe&&We();const Dt=Qe?Math.max(Math.hypot(Qe.left-t.x,Qe.top-t.y),Math.hypot(Qe.right-t.x,Qe.top-t.y),Math.hypot(Qe.left-t.x,Qe.bottom-t.y),Math.hypot(Qe.right-t.x,Qe.bottom-t.y)):0,O=[(Dt+24)/(se.end*K),(Dt+24)/(se.end*K)+.3/se.end].map(Ae=>G(Ae,0,.98)),Lt=Ae=>1-Ca(G((Ae-O[0])/Math.max(.001,O[1]-O[0])));if(S.uniform1f(L.uStops,_?1:0),_)for(let Ae=0;Ae<4;Ae++)S.uniform3f(L[`uC${Ae}`],...fr(_[Ae%_.length]));const{a:ft,b:xt,c:Rt,d:U}=i.palette;S.uniform3f(L.uPalA,ft[0],ft[1],ft[2]),S.uniform3f(L.uPalB,xt[0],xt[1],xt[2]),S.uniform3f(L.uPalC,Rt[0],Rt[1],Rt[2]),S.uniform3f(L.uPalD,U[0],U[1],U[2]),S.clearColor(0,0,0,0),S.clear(S.COLOR_BUFFER_BIT),document.body.appendChild(x);const nt=i.hold>=i.strike;let Ve="waiting";const ia=performance.now();let Pt=0,mt=0,qt=0,Bt=1,zt=1,At={gather:b,haze:D,progress:0,strength:0},V=null,ve=[];const ee=new Set,le=()=>{V?.skipTransition(),pe?.end(),pe=null},Se=Ae=>{le(),Ae instanceof PointerEvent&&Ae.isPrimary&&Ae.button===0&&pr(Ae)},je=()=>{V=null;for(const Ae of ve)Ae.cancel();ve=[];for(const Ae of ts)removeEventListener(Ae,Se,!0);v.removeAttribute("data-sweep"),dr(ee),e?.removeAttribute("data-sweep-kept"),Ve==="run"&&le()},Te=()=>{qt=performance.now(),Bt=At.strength,zt=At.gather,Ve="run"},Mt=()=>{Ve="turn",pe?.still(),as(ee),v.setAttribute("data-sweep",""),Qe&&e?.setAttribute("data-sweep-kept","");let Ae=Promise.resolve(),rt=!1;const Ne=document.startViewTransition(async()=>{Ae=Promise.resolve().then(c),rt=!await Promise.race([Ae.then(()=>!0,()=>!0),bo(cr).then(()=>!1)]),rt||as(ee)});V=Ne,Ne.finished.catch(()=>{}).then(je),Ne.ready.then(()=>{if(rt){Ne.skipTransition(),Ae.catch(()=>{}).then(()=>{le(),requestAnimationFrame(Te)});return}const ye=(me,ze=0,it=0)=>{try{const ut=v.animate({clipPath:[Je(0,ze,it),Je(1,ze,it)]},{duration:1e3,fill:"both",easing:"linear",pseudoElement:me});ut.pause(),ve.push(ut)}catch{}},Le=(me,ze=0,it=0)=>{if(!Ce)return!1;try{const ut=Ma=>{const qe=(se.start+(se.end-se.start)*Ma)*xe-Ce.crest,Kt=j?xe-qe-Ce.length:qe;return B?`${(Kt-ze).toFixed(1)}px ${-it}px`:`${-ze}px ${(Kt-it).toFixed(1)}px`},la=B?`${Ce.length}px ${K}px`:`${W}px ${Ce.length}px`,va=`url("${Ce.url}")`,ya=v.animate({maskImage:[va,va],maskSize:[la,la],maskRepeat:["no-repeat","no-repeat"],maskPosition:[ut(0),ut(1)]},{duration:1e3,fill:"both",easing:"linear",pseudoElement:me});return ya.pause(),ve.push(ya),!0}catch{return!1}},Oe=(me,ze=0,it=0)=>void(Le(me,ze,it)||ye(me,ze,it));Oe("::view-transition-old(root)");const Be=pe?.canvas.getBoundingClientRect();if(Be&&Oe("::view-transition-new(sweep-lean)",Be.left,Be.top),Qe)try{const me=v.animate({opacity:[1,1,0,0],offset:[0,O[0],O[1],1]},{duration:1e3,fill:"both",easing:"linear",pseudoElement:"::view-transition-old(sweep-keep)"});me.pause(),ve.push(me)}catch{}for(const me of ts)addEventListener(me,Se,{capture:!0,passive:!0});Te()},()=>Ae.catch(()=>{}).then(()=>{le(),Te()}))},Nt=()=>{pe?.end(),pe=null,k.end(),V?.skipTransition(),x.remove(),oo=!1,R&&(R.inert=!1,T?.isConnected&&document.activeElement===document.body&&T.focus({preventScroll:!0}))};return Promise.all([r,bo(i.gather)]).then(P).then(()=>{Pt=performance.now(),mt=At.gather,Ve="snap"},Nt),g.drive(()=>{if(!oo)return!1;const Ae=performance.now();let{gather:rt,haze:Ne,progress:ye,strength:Le}=At,Oe={along:0,ring:0};if(Ve==="waiting"||Ve==="snap"){const Be=G((Ae-ia)/(i.gather+i.beat));if(rt=b+Math.max(0,i.hold-b)*Ca(Be)*Be,Ne=nt?Math.max(D,Math.min(1,rt)):D,Le=(nt?1:.55)*Ca(Be),ye=i.peek*Ca(Be),Ve==="snap"){const me=Math.max(i.strike,mt),ze=me>0?i.snap*(1-mt/me):0,it=ze>0?G((Ae-Pt)/ze):1;rt=mt+(me-mt)*hr(it),Ne=D+(1-D)*Ca(it),Le=Math.max(Le,Ca(it)),it>=1&&Mt()}}else if(Ve==="run"){const Be=Ae-qt,me=G(Be/i.run),ze=Math.max(0,1-Be/i.release)**2;rt=zt*ze,Ne=Math.min(1,zt)*ze;const it=i.rippleRun>0?G(Be/i.rippleRun):1;Oe={along:Ot.peek+(1-Ot.peek)*(1-(1-it)**2.4),ring:i.ripple*(1-it)**1.2*Ca(G(Be/i.ramp))},ye=i.peek+(1-i.peek)*(1-(1-me)**2.4),Le=(Y?1-Ca(G((me-.7)/.3)):(1-me)**1.2)*(Bt+(1-Bt)*Ca(G(Be/i.ramp)));for(const ut of ve)ut.currentTime=G(ye)*1e3;if(V&&ye>=at&&le(),me>=1)return Nt(),!1}return At={gather:rt,haze:Ne,progress:ye,strength:Le},pe?.lean(rt,Ne),k.to(rt),pe?.ripple(Oe.along,Oe.ring),S.uniform1f(L.uTime,(Ae-$.born)/1e3),S.uniform1f(L.uProgress,ye),S.uniform1f(L.uAlpha,G(Le*i.alpha,0,1.5)),S.uniform1f(L.uUnderA,Ve==="run"?Lt(ye):1),S.uniform1f(L.uDusk,G(i.dusk)*G(rt)),Qe&&We(),S.clear(S.COLOR_BUFFER_BIT),S.drawArrays(S.TRIANGLE_STRIP,0,4),!0}),!0}function Il(t,e=lr.from){const a=t.getBoundingClientRect(),n=e==="center"&&t.matches('[role="slider"]'),o={x:n?a.right-a.height/2:a.left+a.width/2,y:a.top+a.height/2};let s=0;for(const d of document.querySelectorAll("[data-sweep-above]"))s=Math.max(s,d.getBoundingClientRect().bottom);const r=s<o.y?s:0,c=e==="top"?{x:o.x,y:r}:e==="bottom"?{x:o.x,y:innerHeight}:e==="left"?{x:0,y:o.y}:e==="right"?{x:innerWidth,y:o.y}:o,u=e==="center"&&s<o.y?(o.y-s)/Ot.reach:1/0,i=n&&t.querySelector('[data-glass-slide="disc"]')||t;return{at:c,keep:t.closest("[data-sweep-keep]")??t,under:i,span:Math.min(innerWidth,innerHeight,u),above:r,from:e}}const Ul={sm:{host:"h-8 pl-4 text-[13px]",drop:"size-8 [&_svg]:size-3.5",apart:52,merged:30,cap:32},md:{host:"h-10 pl-5 text-sm",drop:"size-10 [&_svg]:size-4",apart:65,merged:36,cap:40},lg:{host:"h-12 pl-6 text-[15px]",drop:"size-12 [&_svg]:size-[18px]",apart:78,merged:42,cap:48}},Wl={clear:"border border-black/10 bg-white/60 text-neutral-900 shadow-sm backdrop-blur-md dark:border-white/15 dark:bg-white/10 dark:text-white data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-neutral-900",tinted:""},wn={duration:.25,gap:.01},Xl=.25,Gl=.54,Hl=.6,jl=`
@keyframes glass-letter{from{opacity:0;filter:blur(10px) brightness(0)}}
[data-glass-letter]{animation:glass-letter var(--glass-letter-time,.4s) var(--glass-letter-ease,ease-out) both;animation-delay:calc(var(--glass-c,0) * .01s)}
@keyframes glass-fade{from{opacity:0}}
@media (prefers-reduced-motion:reduce){[data-glass-letter]{animation:glass-fade .15s ease-out both}}
`,Ho=t=>`linear-gradient(${t},transparent,#000 8px,#000 calc(100% - 8px),transparent)`,ql={maskImage:`${Ho("to right")},${Ho("to bottom")}`,maskComposite:"intersect",WebkitMaskImage:`${Ho("to right")},${Ho("to bottom")}`,WebkitMaskComposite:"source-in"},yn={scale:"var(--glass-bend, 1)"},bs="duration-300 ease-[cubic-bezier(.2,.8,.2,1)] motion-reduce:transition-none",$s={viewBox:"0 0 24 24",fill:"none",stroke:"currentColor",strokeLinecap:"round",strokeLinejoin:"round","aria-hidden":!0},Yl=()=>w.jsxs("svg",{...$s,strokeWidth:"2",children:[w.jsx("path",{d:"M4 12h14"}),w.jsx("path",{d:"m11 5 7 7-7 7"})]}),Vl=()=>w.jsx("svg",{...$s,strokeWidth:"2.5","data-glass-spin":"",children:w.jsx("path",{d:"M21 12a9 9 0 1 1-6.22-8.56"})}),Kl=()=>w.jsx("svg",{...$s,strokeWidth:"2.5",children:w.jsx("path",{"data-glass-draw":"",d:"M4.5 12.75l6 6 9-13.5"})});function Bu({children:t,onAction:e,onActionError:a,pendingLabel:n,successLabel:o,errorLabel:s,resetAfter:r=0,resetKey:c,icon:u,sweep:i=!1,material:d="clear",size:p="md",tint:m,disabled:g=!1,className:M="",type:$="button",...R}){const T=Ul[p],[x,S]=N.useState("idle"),[L,v]=N.useState(!1),[W,K]=N.useState(!1),[de,ne]=N.useState(),[pe,b]=N.useState(0),D=N.useRef(null),k=N.useRef(!0),P=x==="pending"?n??t:x==="success"?o??t:L?s??t:t;N.useEffect(()=>{const Me=D.current;if(!Me)return;const se=new ResizeObserver(()=>ne(Me.offsetWidth));return se.observe(Me),()=>se.disconnect()},[]),N.useEffect(()=>(k.current=!0,()=>{k.current=!1}),[]),N.useEffect(()=>{if(x!=="success"||!r)return;const Me=setTimeout(()=>S("idle"),r);return()=>clearTimeout(Me)},[x,r]);const _=N.useRef(0),oe=N.useRef(c);N.useEffect(()=>{Object.is(oe.current,c)||(oe.current=c,_.current++,S("idle"),v(!1))},[c]);const B=Me=>{if(x!=="idle"||g)return;const se=++_.current,Ie=()=>k.current&&se===_.current;K(!0),v(!1),S("pending");const Ye=new Promise(Qe=>Qe(e())),Je=()=>{Ie()&&(S("success"),b(Qe=>Qe+1))},xe=Qe=>{Ie()&&(S("idle"),v(!0)),a?.(Qe)},Fe=i===!0?{}:i||null;if(!Fe)return void Ye.then(Je,xe);const Ce=()=>{let Qe;return Xn.flushSync(()=>{Je(),Qe=Fe.change?.()}),Qe},at=Il(Me,Fe.from);d==="clear"&&(at.under=null),Ol({...at,colors:Fe.colors,tune:Fe.tune,work:Ye,change:Ce})?Ye.catch(xe):Ye.then(Ce,xe)},j=W?{"data-glass-in":""}:{},Y=typeof P=="string",q=W?Y?wn.duration+wn.gap*Math.max(0,Array.from(P).length-1):Xl:0,Xe=Math.max(q,W?Gl:0)+Hl;return w.jsxs("button",{type:$,"data-glass-host":"","data-glass-tempo":"quick","data-state":x,"aria-busy":x==="pending","aria-disabled":x!=="idle"||void 0,disabled:g,onClick:Me=>B(Me.currentTarget),style:{paddingRight:T.merged},className:`inline-flex shrink-0 cursor-pointer items-center rounded-full font-semibold whitespace-nowrap outline-none select-none focus-visible:ring-2 focus-visible:ring-[#3291FF] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40 aria-disabled:cursor-default ${T.host} ${Wl[d]} ${M}`,...R,children:[w.jsx(Do,{material:d,tint:m,droplet:x==="idle"?"apart":"merged",pulse:pe,pulseHold:Xe}),w.jsx("style",{href:"liquid-glass-letters",precedence:"default",children:jl}),w.jsxs("span",{"aria-hidden":!0,className:`relative -m-4 box-content inline-flex overflow-hidden p-4 transition-[width] ${bs}`,style:{width:de,...ql,...yn},children:[w.jsx("span",{ref:D,className:"invisible absolute",children:P}),Y?w.jsx("span",{children:Array.from(P,(Me,se)=>w.jsx("span",{...W?{"data-glass-letter":""}:{},style:{"--glass-c":se},children:Me},se))},x):w.jsx("span",{...j,children:P},x)]}),w.jsx("span",{"aria-hidden":!0,className:`shrink-0 transition-[width] ${bs}`,style:{width:x==="idle"?T.apart-T.merged:0}}),x==="idle"&&w.jsx("span",{"aria-hidden":!0,"data-glass-fallback":"",className:"pointer-events-none absolute inset-y-2 w-px bg-current opacity-20",style:{right:T.cap}}),w.jsx("span",{"aria-hidden":!0,"data-glass-drop":"",className:`pointer-events-none absolute top-0 right-0 flex items-center justify-center transition-[translate] [&_svg]:shrink-0 ${bs} ${T.drop}`,style:{...yn,translate:x==="idle"?void 0:"-3px"},children:w.jsx("span",{className:"flex",...j,children:x==="pending"?w.jsx(Vl,{}):x==="success"?w.jsx(Kl,{}):u??w.jsx(Yl,{})},x)}),w.jsx("span",{className:"sr-only",children:t}),w.jsx("span",{role:"status",className:"sr-only",children:x==="pending"?n??"":x==="success"?o??"":L?s??"":""})]})}const Ls=80,jo=Ls*1.35/120,Zl=.12,Jl=.35,Ql=100,ec=80;function Mn(t,e,a){const n=getComputedStyle(t).borderTopLeftRadius;return n.endsWith("%")?Math.min(e,a)*parseFloat(n)/100:parseFloat(n)||0}const En=new WeakMap;function Tn(t,e,a,n,o,s,r,c){let u=En.get(e);u||En.set(e,u=new Map);let i=u.get(a);if(!i){const d=e.cloneNode(!0);d.removeAttribute("class"),d.setAttribute("xmlns","http://www.w3.org/2000/svg"),d.setAttribute("width",String(s)),d.setAttribute("height",String(r)),d.style.color=a,i=new Image,i.onload=c,i.src=`data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(d))}`,u.set(a,i)}i.complete&&i.naturalWidth&&t.drawImage(i,n,o,s,r)}const Sn=t=>!!t&&t!=="transparent"&&!/rgba\(.*,\s*0\)$/.test(t)&&!/\/\s*0\)$/.test(t);function tc(t,e,a,n,o,s){const r=a.getBoundingClientRect();let c;try{c=Intl.getCanonicalLocales(document.documentElement.lang)[0]}catch{}const u=i=>{if(i instanceof HTMLCanvasElement||i.hasAttribute("data-glass-highlight"))return;const d=getComputedStyle(i);if(d.display==="none"||d.visibility==="hidden")return;const p=i.getBoundingClientRect(),m=p.left-r.left,g=p.top-r.top;if(i instanceof SVGSVGElement){if(p.width<1||p.height<1)return;Tn(t,i,o(d.color),m,g,p.width,p.height,s),Tn(e,i,n,m,g,p.width,p.height,s);return}if(d.display!=="contents"&&p.width>1&&p.height>1){const M=Math.min(parseFloat(d.borderTopLeftRadius)||0,p.width/2,p.height/2);Sn(d.backgroundColor)&&(t.beginPath(),t.roundRect(m,g,p.width,p.height,M),t.fillStyle=d.backgroundColor,t.fill());const $=parseFloat(d.borderTopWidth)||0;$>0&&d.borderTopStyle!=="none"&&Sn(d.borderTopColor)&&(t.beginPath(),t.roundRect(m+$/2,g+$/2,p.width-$,p.height-$,Math.max(0,M-$/2)),t.lineWidth=$,t.strokeStyle=d.borderTopColor,t.stroke())}for(const M of i.childNodes)if(M instanceof Element)u(M);else if(M.nodeType===Node.TEXT_NODE&&M.textContent?.trim()){const $=document.createRange();$.selectNodeContents(M);const R=$.getBoundingClientRect();if(R.width<1)continue;const T=M.textContent.trim(),x=d.textTransform==="uppercase"?T.toLocaleUpperCase(c):d.textTransform==="lowercase"?T.toLocaleLowerCase(c):T;for(const[S,L]of[[t,o(d.color)],[e,n]]){S.font=`${d.fontStyle} ${d.fontWeight} ${d.fontSize} ${d.fontFamily}`,S.letterSpacing=d.letterSpacing==="normal"?"0px":d.letterSpacing,S.textAlign="left",S.textBaseline="alphabetic";const v=S.measureText(x);S.fillStyle=L,S.fillText(x,R.left-r.left,R.top-r.top+(R.height-v.fontBoundingBoxAscent-v.fontBoundingBoxDescent)/2+v.fontBoundingBoxAscent)}}};u(a)}function ac({value:t,orientation:e,disabled:a=!1}){const n=N.useRef(null),o=N.useRef(null);return N.useEffect(()=>{const s=n.current,r=s?.parentElement,c=s?.getContext("2d"),u=a?null:Ua();if(!s||!r||!c||!u)return;const i=window.matchMedia("(prefers-reduced-motion: reduce)");let d=null,p=!1,m=!1,g=!1,M=-1,$=!1,R=null,T=null,x=!1,S=!1,L=0,v=0,W=null,K=[0,0,0],de=[1,1,1],ne="white",pe=[1,1,1];const b=V=>{const[ve,ee,le]=V.map(Se=>Se<=.04045?Se/12.92:((Se+.055)/1.055)**2.4);return .2126*ve+.7152*ee+.0722*le},D=V=>{const ve=u.resolveColor(V),ee=b([0,1,2].map(Se=>Re(pe[Se],ve[Se],ve[3]))),le=b(pe);return(Math.max(ee,le)+.05)/(Math.min(ee,le)+.05)},k=V=>D(ne)>=D(V)?ne:V,P={x:0,v:0},_={x:0,v:0},oe={x:0,v:0},B={x:0,v:0},j={x:0,v:0},Y={x:0,v:0},q={x:1,v:0},Xe=V=>{P.x=V.x,_.x=V.y,oe.x=V.w,B.x=V.h,j.x=V.r??Math.min(V.w,V.h)/2,P.v=_.v=oe.v=B.v=j.v=0},Me=()=>[...r.querySelectorAll('[role="radio"], [role="tab"]')].map(V=>{const ve=r.getBoundingClientRect(),ee=V.getBoundingClientRect();return{el:V,x:ee.left-ve.left+ee.width/2,y:ee.top-ve.top+ee.height/2,w:ee.width,h:ee.height}}),se=V=>V.length>=2&&Math.min(...V.map(ve=>ve.x+ve.w/2))>Math.max(...V.map(ve=>ve.x-ve.w/2))&&Math.max(...V.map(ve=>ve.y))-Math.min(...V.map(ve=>ve.y))>.5,Ie=()=>{if(e==="vertical"||e==="horizontal")m=e==="vertical";else{const V=r.getAttribute("aria-orientation")??r.getAttribute("data-orientation");m=V==="vertical"||V==="horizontal"?V==="vertical":se(Me())}r.style.touchAction=m?"pan-x":"pan-y"},Ye=(V,ve,ee,le,Se)=>{if(m){const Te=ee.map(Mt=>Mt.y);return{x:le.x,y:G(ve,Math.min(...Te),Math.max(...Te)),w:le.w,h:le.h,r:Se}}const je=ee.map(Te=>Te.x);return{x:G(V,Math.min(...je),Math.max(...je)),y:le.y,w:le.w,h:le.h,r:Se}},Je=(V,ve,ee=Me())=>{const le=m&&se(ee);let Se=null,je=1/0;for(const Te of ee){const Mt=m?Math.abs(Te.y-ve)+(le?0:Math.max(0,Math.abs(Te.x-V)-Te.w/2)*4):Math.abs(Te.x-V)+Math.abs(Te.y-ve)*4;Mt<je&&(je=Mt,Se=Te)}return Se},xe=()=>{p=!1,Y.x=Y.v=0,x=S=!1,q.x=1,q.v=0,W?.cancel(),W=null,d&&Xe(d),delete r.dataset.glassMoving,delete r.dataset.glassTraveling,at.dirty=!0,setTimeout(()=>{const V=r.querySelector("[data-glass-highlight]")?.parentElement;!p&&V&&(ne=getComputedStyle(V).color)},400)};let Fe=!1;const Ce=()=>{p||!d||(Xe(d),p=!0)},at={canvas:s,ctx:c,dirty:!1,visible:!1,step:(V,ve)=>{if(!p||!d)return!1;if(ve)return xe(),!1;let ee=d;const le=R!==null||T!==null;if(le){const Be=Me(),me=R??P.x,ze=T??_.x,it=Je(me,ze,Be);it&&Be.length&&(ee=Ye(me,ze,Be,it,d.r))}else x&&(ee={x:P.x,y:_.x,w:oe.x,h:B.x,r:d.r});const Se=le?ua.drag:ua.slide,je=pt(P,ee.x,Se,V),Te=pt(_,ee.y,Se,V),Mt=pt(oe,ee.w,Se,V),Nt=pt(B,ee.h,Se,V),Ae=ee.r!==null&&pt(j,ee.r,Se,V),rt=!le&&Math.hypot(P.x-ee.x,_.x-ee.y)>(m?d.h:d.w)*.06;Fe&&!rt&&!g&&!x&&!S&&u.light(at,{brief:!0}),Fe=rt;const Ne=g||rt||x;!Ne||S?delete r.dataset.glassTraveling:"glassMoving"in r.dataset&&(r.dataset.glassTraveling="");const ye=pt(Y,Ne?1:0,ua.press,V),Le=pt(q,S?0:1,ua.press,V);if(S&&q.x<.02)return xe(),!1;const Oe=je||Te||Mt||Nt||ye||Ae||Le;return!Oe&&!g&&!x&&!u.lit(at)&&xe(),Oe},lens:()=>{if(!p||!d)return null;const V=G(q.x,0,1.15);if(V<.02)return null;const ve=G(Y.x,-.12,1.15),ee=G(Y.x),le=1-ee,Se=16,je=Math.max(d.h,B.x),Te=Math.round(je*.3+6),Mt=Math.round(je*1.1+8),Nt=r.getBoundingClientRect(),Ae=B.x/Ls*V,rt=1+Jl*ve,Ne=oe.x/2*(1+Zl*ve)*V,ye=B.x/2*rt*V,Le=Re(Ls*.42,62*jo,ee),Oe=d.r===null,Be=Oe?999:Math.min(j.x*rt*V,Ne,ye);return{left:-Se,top:-Te,width:r.offsetWidth+2*Se,height:r.offsetHeight+Te+Mt,unit:Ae,cx:Se+P.x,cy:Te+_.x,hx:Ne,hy:ye,radius:Be,bodyX:0,bevel:Oe?Le:Math.min(Le,Be/Ae*1.2),band:Oe?void 0:Le*.35,shadow:.12*Re(.55,1,ee),shadowSoftness:34*jo*Re(.6,1,ee),shadowOffset:22*jo*Re(.5,1,ee),strength:ee,color:K,surface:de,edgeClear:0,refraction:{paint:(me,ze)=>{me.translate(Se,Te),ze.translate(Se,Te),tc(me,ze,r,ne,k,()=>{at.dirty=!0,u.wake()})},refract:Re(6,37,ee)*jo*Re(.06,1,ee),magnify:.12*ee,dispersion:.12*ee,blurCenter:Re(.35,4,le),blurEdge:Re(2.2,4,le),frost:le},cursorLight:!0,pointerLight:!0,reflection:{height:je,paint:(me,ze)=>{Ds(me,document.body,{left:Nt.left-Se,top:Nt.top-Te,width:r.offsetWidth+2*Se,height:r.offsetHeight+Te+Mt},ze,{skip:it=>it===s||it.hasAttribute("data-glass-skip"),onStale:()=>{at.dirty=!0,u.wake()}})}},screenX:Nt.left+P.x,screenY:Nt.top+_.x}},drawn:()=>{!p||"glassMoving"in r.dataset||(r.dataset.glassMoving="",r.dataset.glassTraveling="")},lost:()=>{clearTimeout(L),clearTimeout(v),g=!1,M=-1,R=T=null,xe()}},Qe=()=>{const V=r.querySelector("[data-glass-highlight]"),ve=V?.parentElement;if(!V||!ve)return null;const ee=r.getBoundingClientRect(),le=ve.getBoundingClientRect();if(le.width<2||le.height<2)return null;const Se=u.resolveColor(getComputedStyle(V).backgroundColor);K=[Se[0],Se[1],Se[2]];const je=u.resolveColor(wo(r.parentElement));de=[je[0],je[1],je[2]];const Te=u.resolveColor(getComputedStyle(r).backgroundColor);pe=[Re(je[0],Te[0],Te[3]),Re(je[1],Te[1],Te[3]),Re(je[2],Te[2],Te[3])];const Mt=getComputedStyle(ve);p||(ne=Mt.color);let Nt=Mn(V,le.width,le.height);(Mt.overflowX!=="visible"||Mt.overflowY!=="visible")&&(Nt=Math.max(Nt,Mn(ve,le.width,le.height)));const Ae=le.width,rt=le.height;return{x:le.left-ee.left+Ae/2,y:le.top-ee.top+rt/2,w:Ae,h:rt,r:Nt>=Math.min(Ae,rt)/2-.5?null:Nt}},We=V=>{const ve=ne,ee=d,le=Qe();if(!(le&&ee&&Math.abs(le.x-ee.x)<.5&&Math.abs(le.y-ee.y)<.5&&Math.abs(le.w-ee.w)<.5&&Math.abs(le.h-ee.h)<.5&&le.r===ee.r)){if(x&&(x=S=!1,clearTimeout(v),W?.cancel(),W=null),!V||$||!le||!ee||!at.visible||i.matches){d=le,p&&!g&&xe();return}ne=ve,Ce(),d=le,u.wake()}};o.current=We,We(!1);let Dt=0,O=0,Lt=!1;const ft=V=>V.clientX-r.getBoundingClientRect().left,xt=V=>V.clientY-r.getBoundingClientRect().top,Rt=()=>{if(L=0,!g||p||!d||!at.visible)return;const V=Me();if(!V.length)return;const ve=R??Dt,ee=T??O,le=Je(ve,ee,V);if(!le)return;Xe(Ye(ve,ee,V,le,d.r)),q.x=q.v=0,Y.x=1,Y.v=0,x=p=!0,R=ve,T=ee;const Se=r.querySelector("[data-glass-highlight]");W=Se?.animate([{opacity:getComputedStyle(Se).opacity},{opacity:0}],{duration:140,easing:"ease-out",fill:"both"})??null,u.wake()},U=()=>{v=0,!(!x||g)&&(S=!0,W?.reverse(),u.wake())},nt=V=>{if(V.pointerId!==M)return;const ve=ft(V),ee=xt(V);!Lt&&Math.abs(m?ee-O:ve-Dt)<4||(Lt=!0,m?T=ee:R=ve,L&&(clearTimeout(L),Rt()),u.wake())},Ve=V=>{if(V.pointerId===M){if(M=-1,removeEventListener("pointermove",nt),removeEventListener("pointerup",Ve),removeEventListener("pointercancel",Ve),clearTimeout(L),L=0,g=!1,Lt&&(R!==null||T!==null)&&V.type==="pointerup"){const ve=Je(R??P.x,T??_.x);ve&&!ve.el.querySelector("[data-glass-highlight]")?(ve.el.dispatchEvent(new MouseEvent("mousedown",{bubbles:!0,cancelable:!0,button:0})),ve.el.click()):x=!1}x&&(V.type==="pointercancel"?U():v=window.setTimeout(U,ec)),R=T=null,u.wake()}},ia=V=>{if($=!1,V.button!==0||M!==-1||i.matches||!d||!at.visible)return;const ve=V.target instanceof Element?V.target.closest('[role="radio"], [role="tab"]'):null;if(!ve)return;clearTimeout(L),clearTimeout(v),S&&xe(),Ie(),g=!0,M=V.pointerId,Lt=!1,Dt=ft(V),O=xt(V),!p&&!ve.querySelector("[data-glass-highlight]")&&!ve.matches(':disabled, [aria-disabled="true"], [data-disabled]')?L=window.setTimeout(Rt,Ql):Ce(),addEventListener("pointermove",nt),addEventListener("pointerup",Ve),addEventListener("pointercancel",Ve),u.wake()},Pt=()=>{$=!0},mt=V=>{M!==-1&&V.preventDefault()};r.addEventListener("pointerdown",ia),r.addEventListener("keydown",Pt,{capture:!0}),r.addEventListener("dragstart",mt);const qt=r.style.touchAction;Ie();const Bt=new MutationObserver(()=>Ie());Bt.observe(r,{attributes:!0,attributeFilter:["aria-orientation","data-orientation"]});const zt=new IntersectionObserver(([V])=>{at.visible=V.isIntersecting});zt.observe(r);const At=new ResizeObserver(()=>{Ie(),p||We(!1)});return At.observe(r),u.add(at),()=>{u.remove(at),c.clearRect(0,0,s.width,s.height),zt.disconnect(),At.disconnect(),Bt.disconnect(),r.removeEventListener("pointerdown",ia),r.removeEventListener("keydown",Pt,{capture:!0}),r.removeEventListener("dragstart",mt),removeEventListener("pointermove",nt),removeEventListener("pointerup",Ve),removeEventListener("pointercancel",Ve),clearTimeout(L),clearTimeout(v),W?.cancel(),r.style.touchAction=qt,o.current=null,delete r.dataset.glassMoving,delete r.dataset.glassTraveling}},[a,e]),N.useEffect(()=>{o.current?.(!0)},[t]),w.jsxs(w.Fragment,{children:[w.jsx(zs,{}),w.jsx("canvas",{ref:n,"aria-hidden":!0,style:{position:"absolute",zIndex:30,maxWidth:"none",pointerEvents:"none",width:0,height:0}})]})}const oc={sm:"h-7 px-3 text-xs gap-1.5 [&_svg]:size-3.5",md:"h-8 px-3.5 text-[13px] gap-1.5 [&_svg]:size-4",lg:"h-10 px-4 text-sm gap-2 [&_svg]:size-4"},sc={sm:"rounded-[18px]",md:"rounded-[20px]",lg:"rounded-[24px]"};function _u({options:t,value:e,onValueChange:a,orientation:n="horizontal",name:o,size:s="md",highlightClassName:r="bg-white dark:bg-neutral-700",className:c="",...u}){const i=n==="vertical",d=/(^|\s)!?rounded-/.test(c)?"":i?sc[s]:"rounded-full";return w.jsxs(_r,{"aria-label":u["aria-label"],value:e,onValueChange:p=>{p!==null&&a(p)},orientation:n,name:o,"data-glass-host":"",className:`relative isolate inline-flex ${i?"flex-col items-stretch":"items-center"} gap-1 ${d} bg-black/[0.05] p-1 dark:bg-white/[0.08] ${c}`,children:[w.jsx(ac,{value:e,orientation:n}),t.map(p=>{const m=p.value===e;return w.jsxs(Dr,{value:p.value,"aria-label":p["aria-label"],className:`relative inline-flex cursor-pointer items-center justify-center rounded-full font-semibold whitespace-nowrap transition-colors duration-200 outline-none [[data-glass-moving]_&]:transition-none select-none focus-visible:ring-2 focus-visible:ring-[#3291FF] [&_svg]:shrink-0 ${oc[s]} ${m?"text-neutral-900 dark:text-white [[data-glass-traveling]_&]:text-neutral-500 dark:[[data-glass-traveling]_&]:text-neutral-400":"text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-white"}`,children:[m&&w.jsx("span",{"aria-hidden":!0,"data-glass-highlight":"",className:`absolute inset-0 rounded-full [[data-glass-moving]_&]:opacity-0 ${r}`}),p.icon&&w.jsx("span",{className:"relative z-20 flex",children:p.icon}),p.label!==void 0&&p.label!==null&&p.label!==""&&w.jsx("span",{className:"relative z-20",children:p.label})]},p.value)})]})}const nc={bendMode:"radial",borderColor:"#000000",borderAlpha:0,borderWidth:.95,outlineColor:"#000000",outlineAlpha:0,outlineWidth:.1,frostMix:1,frostEdge:1,saturation:1.5,refraction:1,bendDepth:.7,bendCurve:12,dispersion:0,magnify:0,light:0,cursorLight:!1,shadow:0},rc="0 16.5px 36px rgba(0, 0, 0, 0.08), 0 26.4px 55.9px rgba(0, 0, 0, 0.08)",Rn=.85,Qa={tintColor:"#282828",tint:.62,borderColor:"#ffffff",borderAlpha:.45,outlineColor:"#000000",outlineAlpha:.17},ic=3,lc={clear:"border border-transparent bg-white/(--glass-card-tint) text-neutral-900 backdrop-blur-(--glass-card-blur) backdrop-saturate-150 dark:border-white/45 dark:bg-[#282828]/(--glass-card-tint-dark) dark:text-white data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-neutral-900",tinted:""};function cc({children:t,material:e="clear",tint:a,blur:n=ic,live:o=!1,optics:s,className:r="",style:c,...u}){const i=/(^|\s)!?rounded-/.test(r)?"":"rounded-[28px]",d={"--glass-card-tint":`${Math.min(1,Math.max(0,a??Rn))*100}%`,"--glass-card-tint-dark":`${Math.min(1,Math.max(0,a??Qa.tint))*100}%`,"--glass-card-blur":`${Math.max(0,n)}px`},p=N.useMemo(()=>({...nc,...s,dark:{tintColor:Qa.tintColor,tint:a??Qa.tint,borderColor:s?.borderColor??Qa.borderColor,borderAlpha:s?.borderAlpha??Qa.borderAlpha,outlineColor:s?.outlineColor??Qa.outlineColor,outlineAlpha:s?.outlineAlpha??Qa.outlineAlpha,...s?.dark}}),[s,a]);return w.jsxs("div",{"data-glass-host":"",className:`${i} ${lc[e]} ${r}`,style:{...d,...c},...u,children:[w.jsx(Do,{material:e,tint:a??Rn,blur:n,live:o,swell:!1,optics:p}),w.jsx("span",{"aria-hidden":!0,className:"pointer-events-none absolute inset-0 rounded-[inherit]",style:{zIndex:-2,boxShadow:rc}}),t]})}const kn=120,Cn=.6,wa={tint:.6,darkTint:.6,dark:[0,0,0],blur:10.25,frostMix:.89,frostEdge:1.15,saturation:1.5,bendCurve:12,bendDepth:.7},uc=.92,fo={alpha:.08,darkAlpha:.79,width:.3},qo=16,dc=1,ws=28,hc=56,Ct=Pi,ys=":is([role=option],[role=menuitem],[data-glass-item])",An=":is([role=option],[role=menuitem],[data-glass-item],[data-glass-pick])",fc=":is([role=listbox],[role=menu],[data-glass-list])",Fn=.07,xr=["--glass-ride-x","--glass-ride-y","--glass-zoom","--glass-clip","--glass-soft"],pc={omega:28,zeta:1},mc={omega:16,zeta:1},gc=.3,Ln=1.08,xc=1.04,vc=.08,bc=6,wc=.16,Ms={lift:.55,bloom:7,alpha:.65},Es={duration:.4,gap:.01,blur:10},Yo=1.06,yc=2,Pn=(t,e)=>t*(window.devicePixelRatio||1)>=yc?`blur(${t.toFixed(e)}px)`:"";function Mc(t,e,a,n,o){const s=Math.min(t.r,t.hx,t.hy),r=i=>{const d=Math.abs(e*i)+n*i,p=Math.abs(a*i)+o*i;if(d>t.hx+.5||p>t.hy+.5)return!1;const m=d-(t.hx-s),g=p-(t.hy-s);return m<=0||g<=0||m*m+g*g<=(s+.5)*(s+.5)};if(r(1))return 1;let c=.2,u=1;for(let i=0;i<12;i++){const d=(c+u)/2;r(d)?c=d:u=d}return c}const Ec=`
${Kn}
${[...xr,"--glass-list-lit"].map(t=>`@property ${t}{syntax:'*';inherits:false}`).join(`
`)}
[data-glass-popup]{isolation:isolate;overflow:visible!important;background:transparent}
[data-glass-popup][data-glass-off]{background:rgb(255 255 255 / .86);border:1px solid rgb(0 0 0 / .1);-webkit-backdrop-filter:blur(16px);backdrop-filter:blur(16px)}
:is(.dark,[data-theme=dark]) [data-glass-popup][data-glass-off]{background:rgb(23 23 23 / .86);border-color:rgb(255 255 255 / .14)}
[data-glass-popup]:not([data-glass-off]) :is([role=listbox],[role=menu],[data-glass-list]){opacity:var(--glass-out,0)}
[data-glass-popup]:not([data-glass-off]) :is([role=option],[role=menuitem],[data-glass-item]){--glass-in:clamp(0,calc((var(--glass-items,0) - var(--glass-i,0) * var(--glass-gap)) / var(--glass-fade)),1);opacity:calc(var(--glass-base,1) * var(--glass-in));translate:0 calc((1 - var(--glass-in)) * 6px)}
[data-glass-popup] :is([role=option],[role=menuitem],[data-glass-item])[data-disabled]{--glass-base:.4}
[data-glass-popup][data-glass-arriving] :is([role=listbox],[role=menu],[data-glass-list]){overflow:hidden}
[data-glass-popup][data-glass-off] :is([role=listbox],[role=menu],[data-glass-list]){transition:opacity .16s ease}
[data-glass-popup][data-glass-off]:is([data-starting-style],[data-ending-style]) :is([role=listbox],[role=menu],[data-glass-list]){opacity:0}
[data-glass-anchor]>:not(canvas){translate:0 var(--glass-sway-y,0px);scale:var(--glass-sway-sx,1) var(--glass-sway-sy,1);filter:var(--glass-lit,none)}
[data-glass-popup]:not([data-glass-off]) :is([role=listbox],[role=menu],[data-glass-list]){translate:var(--glass-ride-x,0px) var(--glass-ride-y,0px);scale:var(--glass-zoom,1);clip-path:var(--glass-clip,none);filter:var(--glass-list-lit,) var(--glass-soft,)}
[data-glass-anchor][data-glass-morphing]>:not(canvas){filter:var(--glass-lit,) blur(var(--glass-label-blur,0px)) opacity(var(--glass-label,1))}
[data-glass-hold]{position:absolute;width:0;height:0;opacity:1;pointer-events:none}
[data-glass-card-shadow]{position:absolute;inset:0;z-index:-2;border-radius:inherit;pointer-events:none;opacity:0;box-shadow:0 20px 48px oklch(0 0 0 / .105),0 3px 10px oklch(0 0 0 / .045)}
[data-glass-popup][data-glass-tone=dark]>[data-glass-card-shadow]{box-shadow:0 22px 55px oklch(0 0 0 / .34)}
[data-glass-popup][data-glass-off]>[data-glass-card-shadow]{opacity:1!important}
[data-glass-anchor][data-glass-label=in] :is([data-glass-char],svg){animation:glass-char var(--glass-letter-time,${Es.duration}s) var(--glass-letter-ease,ease-out) both;animation-delay:calc(var(--glass-at,0s) + var(--glass-c,0) * ${Es.gap}s)}
[data-glass-anchor][data-glass-morphing] :is([data-glass-char],svg){opacity:0}
@keyframes glass-char{from{opacity:0;filter:blur(${Es.blur}px) brightness(0)}to{opacity:1;filter:blur(0) brightness(1)}}
@keyframes glass-char-fade{from{opacity:0}}
@keyframes glass-hold{to{opacity:0}}
[data-glass-popup]:not([data-glass-off])[data-ending-style]>[data-glass-hold]{animation:glass-hold 60s linear forwards}
@media (prefers-reduced-motion:reduce){
[data-glass-anchor]:not([data-glass-label=in]) :is([data-glass-char],svg){opacity:1!important;animation:none!important}
[data-glass-anchor][data-glass-label=in] :is([data-glass-char],svg){animation:glass-char-fade .15s ease-out both!important}
[data-glass-popup]:not([data-glass-off])[data-ending-style]>[data-glass-hold]{animation:none}
}
`,Bn=()=>({canvas:document.createElement("canvas"),ctx:null,key:"",at:0,stale:!0,fill:"",size:"",left:0,top:0,sx:0,sy:0,pinned:[],rigid:!1,scrolled:!1,timer:0});function Tc(t,e,a){let n;const o=()=>Li(n)==="quick",s=e==="morph",r=e==="grow",c=a==="bottom"?-1:1;let u=null,i=null,d=null,p=null,m=null,g=null;const M={x:0,v:0},$={x:0,v:0},R={x:0,v:0},T={x:0,v:0},x={x:0,v:0},S={x:0,v:0},L={x:0,v:0},v={x:0,v:0},W={x:0,v:0},K=[S,L,v,W];let de=0;const ne={x:0,v:0};let pe=0,b=!1;const D={x:0,v:0},k={x:0,v:0},P={x:0,v:0},_={x:1,v:0},oe={x:0,v:0},B={x:0,v:0},j={x:0,y:0};let Y=0,q=!1,Xe=!1,Me="";const se=C=>{Me!==C&&(Me=C,i&&(C?i.dataset.glassLabel=C:delete i.dataset.glassLabel))};let Ie=0;const Ye=(C,I)=>1-bt(2,2.4,C/Math.max(I,1)),Je=()=>{const C=s?As:xo,I=s?Ai:Qo;if(Ie<=0)return C;if(Ie>=1)return I;const H={...C};for(const J of Object.keys(H))H[J]=Re(C[J],I[J],Ie);return H};let xe=0,Fe=!1,Ce=!1,at=!1,Qe=!1,We=0,Dt=!0,O=!1,Lt=!1,ft=!1,xt=!1,Rt=!1,U=[],nt=0,Ve=null,ia=!1,Pt=!1,mt=1,qt=[1,1,1],Bt=[1,1,1],zt=Cn,At=wa.tint,V=[1,1,1],ve=!0,ee=24;const le=()=>!!d&&d.hasAttribute("data-open")&&!d.hasAttribute("data-ending-style"),Se=()=>p?.getAnimations().forEach(C=>C.finish());let je=0,Te=0,Mt=-1,Nt=-1;const Ae=(C,I,H,J)=>{if(!d)return!1;if(r){const dt=H?C:bt(yt.contentFrom,Math.max(yt.contentTo,yt.contentFrom+.01),G(M.x));Te=!H&&!C?Math.min(dt,Math.max(0,Te-I/Math.max(yt.closeFade,.01))):dt,je=Te>0?99:0}else if(s){const dt=H?C:bt(0,Math.max(st.contentFade,.01),G(x.x));Te=!H&&!C&&st.closeSoft>.5?Math.min(dt,Math.max(0,Te-I/Math.max(st.closeFade,.01))):dt,je=Te>0?99:0}else J!==void 0?(je=J,Te=Math.max(0,Te-I/Fn)):H?(je=C?99:0,Te=C):C?(Te=1,M.x>Ct.itemsAt&&(je=Math.min(je+I,99))):(Te=Math.max(0,Te-I/Fn),Te||(je=0));const be=d.style,Ee=(dt,$e)=>{be.getPropertyValue(dt)!==$e&&be.setProperty(dt,$e)},re=d.querySelectorAll(ys),Ze=re.length;if(je===0)Mt=-1;else if(Mt<0||Ze!==Nt){Mt=0,Nt=Ze;for(const dt of re)Mt=Math.max(Mt,parseFloat(dt.style.getPropertyValue("--glass-i")||getComputedStyle(dt).getPropertyValue("--glass-i"))||0)}const kt=Math.max(Ct.itemsFade,.01);Ee("--glass-items",(Mt<0?je:Math.min(je,Math.max(Mt,Ze)*Ct.itemsGap+kt)).toFixed(3)),Ee("--glass-out",Te.toFixed(3)),Ee("--glass-gap",String(Ct.itemsGap)),Ee("--glass-fade",String(kt));const Ue=!s&&!r&&(!!C||J!==void 0)&&je<Ze*Ct.itemsGap+Ct.itemsFade;return Ue!=="glassArriving"in d.dataset&&(Ue?d.dataset.glassArriving="":delete d.dataset.glassArriving),s||r?!1:C?Ue:Te>0},rt=new WeakMap,Ne=(C,I,H)=>{let J=rt.get(C);J||rt.set(C,J={}),J[I]!==H&&(J[I]=H,C.style.setProperty(I,H))};let ye=null;const Le=()=>ye?.isConnected&&d?.contains(ye)?ye:ye=d?.querySelector(fc)??null,Oe=()=>{const C=d?.getBoundingClientRect();return C&&C.width>2&&C.height>2?C:null};let Be=!1;const me=()=>{m&&(m.dirty=!0),g&&(g.dirty=!0),u?.wake()},ze=(C,I,H=1,J=!1,be=!J&&!le())=>{if(!i||r&&J)return;r&&(be=!1);const Ee=i.getBoundingClientRect();oe.x<.08&&(B.x=B.v=0);const re=J?1/0:.5;j.x=C===void 0?0:G(C-(Ee.left+Ee.width/2),-Ee.width*re,Ee.width*re),j.y=I===void 0?0:G(I-(Ee.top+Ee.height/2),-Ee.height*re,Ee.height*re),Ie=Ye(i.offsetWidth,i.offsetHeight);const Ze=Je();xe=Math.min(Math.max(oe.x,0)+H*(J?Ze.select:1),Ze.stack),q=be,Xe=J,Y=Ze.hold},it=C=>{const I=q&&le(),H=Je(),J=I?M.x<H.coverUntil:Ce||m?.held===!0||Y>0;Y=Math.max(0,Y-C);const be=pt(oe,J?xe:0,{omega:J?H.riseSpeed:I?H.coverFadeSpeed:H.fadeSpeed,zeta:1},C),Ee=pt(B,J||oe.x>.004?1:0,{omega:H.spreadSpeed,zeta:1},C);return Y>0||be||Ee&&oe.x>.004},ut=()=>1+2*bc/Math.max(i?.offsetWidth??1,1),la=(C,I)=>{if(!i)return!1;const H=!le()&&M.x<.004;if(I)return D.x=k.x=P.x=D.v=k.v=P.v=_.v=0,_.x=1,oe.x=oe.v=B.x=B.v=Y=0,m&&(m.grow=1),We=0,Dt=H,se(""),!1;H&&!Dt&&(s&&st.closeSoft>.5||(We=wc),s&&se("in")),H||se(""),Dt=H;const J=We>0;We=Math.max(0,We-C);const be=(Fe||J)&&H?1:0;m&&(m.pull=H);const Ee=(Ce||m?.held===!0)&&H,re=Ee?Math.min(Ln,ut()):be?Math.min(xc,ut()):1,Ze=pt(D,Ee?1:0,ua.press,C),kt=pt(k,be,ua.hoverX,C),Ue=pt(P,be,ua.hoverY,C),dt=pt(_,re,ua.press,C);m&&(m.grow=_.x);const $e=it(C);return Ze||kt||Ue||dt||$e||J},va=()=>({frost:At,blur:wa.blur,bendCurve:wa.bendCurve,bendDepth:wa.bendDepth,borderAlpha:ve?fo.alpha:fo.darkAlpha,borderWidth:fo.width,color:V,saturation:wa.saturation,borderShade:ve?0:1}),ya=()=>{if(!i)return null;const C=i.getBoundingClientRect(),I=Math.max(.5,Number(_.x.toFixed(4))),H={x:m?.pulled?.sx??1,y:m?.pulled?.sy??1},J=I===1&&H.x===1&&H.y===1?C:new DOMRect(C.left+(C.width-i.offsetWidth)/2,C.top+(C.height-i.offsetHeight)/2,i.offsetWidth,i.offsetHeight);if(J.width<2||J.height<2)return null;Ie=Ye(J.width,J.height);const be=Re(1,Math.min(Ln,ut()),G(D.x,-.12,1.15)),Ee=J.height*vc,re=Oe(),Ze=G($.x,0,1.1),kt=Math.round(R.x*128)/128,Ue=s?0:kt;re&&(mt=re.top<J.top?-1:1);const dt=re?Ze*bt(0,.6,G(M.x)):0,$e={cx:J.left+J.width/2,cy:J.top+J.height/2+mt*(Ct.triggerSag*dt-Ct.triggerJolt*Ue)+(s?c*st.throw*kt:0),hx:(J.width/2*be+Ee*k.x)*H.x-1.5*dt+3.2*Ue,hy:(J.height/2*be+Ee*P.x)*H.y+dt-2*Ue};let Et,$t=0;if(Lt=!1,re&&!s&&!r){const y=G(M.x,-.04,1.08),f=G(y),F=mt<0?J.top:J.bottom,Q=mt<0?re.bottom:re.top,ge=mt<0?re.top:re.bottom,ke=mt*Ct.panelJolt*Ue*bt(0,.35,f),ue=Re(F-mt*6,Q-mt*Ct.neckPull*Ze,bt(0,gc,f))+ke,z=Re(F-mt,ge,y)+ke*.5,ie=Re(J.width*.3,re.width/2,y)*(1-.012*Ue),ce=Math.max(Math.abs(z-ue)/2,.5);$t=bt(0,48,mt*(z-F));const Pe=1-bt(2,2.4,J.width/J.height),et=Math.max(Re(Ct.neckSoftness,Ct.smallNeckSoftness,Pe)*Ze*bt(0,90,mt*(z-F)),.05);Lt=et>2*Math.max(mt*(ue-($e.cy+mt*$e.hy)),0),Et={x:Re($e.cx,re.left+re.width/2,f)-$e.cx,y:(ue+z)/2-$e.cy,hx:ie,hy:ce,r:Math.min(Re(ee,ee*1.8,Ze),ie,ce),k:et,neck:{x:0,w:Math.max(J.width*Re(.2,.6,G(Ze)),Pe*J.height*Re(Ct.smallNeck,Ct.smallNeckWide,G(Ze)))},fade:{amount:G(Ct.smallEdgeFade)*Pe,reach:Ct.smallEdgeReach},material:va()}}let jt;if(re&&s&&d){const y=Math.abs(re.height-J.height)>=Math.abs(re.width-J.width),f=M.x,F=T.x,Q=G(1-st.pinch*(f-F),.5,1.3),ge=Math.max(Re(Re(Math.min($e.hx,$e.hy),$e.hx,G(st.seed)),re.width/2,y?F:f)*(y?Q:1),1),ke=Math.max(Re($e.hy,re.height/2,y?f:F)*(y?1:Q),1),ue=Re($e.cx,re.left+re.width/2,y?F:f),z=Re($e.cy,re.top+re.height/2,y?f:F)-c*st.drop*(G(f)-Math.min(ne.x,G(f))),ie=Math.min(Re(Math.min(ge,ke),ee,bt(Math.min(st.cornersFrom,.99),1,G(x.x))),ge,ke),ce=Le();$t=bt(0,48,2*Math.max(ge-$e.hx,ke-$e.hy)),Et={x:ue-$e.cx,y:z-$e.cy,hx:ge,hy:ke,r:ie,k:.05,material:va()};const Pe=ge/(re.width/2),et=ke/(re.height/2),Ke=Math.sqrt(Pe*et);jt={cx:ue,cy:z,hx:ge,hy:ke,r:ie,zoomX:Re(1,G(Ke*G(Pe/Ke,1/Yo,Yo),.1,1.5),G(st.zoom)),zoomY:Re(1,G(Ke*G(et/Ke,1/Yo,Yo),.1,1.5),G(st.zoom)),list:ce&&{L:re.left+d.clientLeft+ce.offsetLeft,T:re.top+d.clientTop+ce.offsetTop,W:ce.offsetWidth,H:ce.offsetHeight}}}let ht;if(re&&r&&d){const y=M.x,f=re.top>=J.bottom-.5||re.bottom<=J.top+.5,F=re.left>=J.right-.5||re.right<=J.left+.5,Q=Math.abs(re.left+re.width/2-$e.cx)/Math.max(re.width,1),ge=Math.abs(re.top+re.height/2-$e.cy)/Math.max(re.height,1),ke=f===F?ge>=Q:f,ue=(St,Qt,Vt,oa,He,It)=>{const ma=oa-Qt,_t=G(Math.abs(Vt-St)/Math.max(Math.abs(ma),1)),ga=Re(He,It,_t);return{half:Math.max(Qt+ma*ga,.5),mid:St+(Vt-St)*He+_t*Math.sign(Vt-St)*ma*(He-ga)}},z=ue($e.cx,$e.hx,re.left+re.width/2,re.width/2,ke?v.x:S.x,ke?W.x:L.x),ie=ue($e.cy,$e.hy,re.top+re.height/2,re.height/2,ke?S.x:v.x,ke?L.x:W.x),ce=z.half,Pe=ie.half,et=z.mid,Ke=ie.mid,ct=Math.min(ce,Pe),gt=G(y),Tt=Re(Math.min($e.hx,$e.hy),Math.min(ee,ct),gt),Ge=Math.min(ct,Math.max(Tt,2*yt.round*ct)),tt=Math.min(ct,Re(Tt,Ge,1-bt(yt.roundFrom,Math.max(yt.roundUntil,yt.roundFrom+.01),gt))),De=Le();$t=bt(0,48,2*Math.max(ce-$e.hx,Pe-$e.hy)),Et={x:et-$e.cx,y:Ke-$e.cy,hx:ce,hy:Pe,r:tt,k:.05,material:va()},ht={cx:et,cy:Ke,hx:ce,hy:Pe,r:tt,alongY:ke,dir:Math.sign(ke?re.top+re.height/2-$e.cy:re.left+re.width/2-$e.cx)||1,list:De&&{L:re.left+d.clientLeft+De.offsetLeft,T:re.top+d.clientTop+De.offsetTop,W:De.offsetWidth,H:De.offsetHeight}}}const Z=G(M.x),fe=re?r?bt(yt.frostFrom,Math.max(yt.frostTo,yt.frostFrom+.01),Z):s?bt(st.frostFrom,Math.max(st.frostTo,st.frostFrom+.01),G(x.x)):(1-bt(0,.35,G(Ze)))*bt(.35,.8,Z):0,_e={y:$e.cy-(J.top+J.height/2),sx:1+(3.2*Ue-1.5*dt)/(J.width/2),sy:1+(dt-2*Ue)/(J.height/2)},lt=re?.75*mt*Ct.panelJolt*Ue*bt(0,.35,G(M.x)):0,ot=Je(),ae=q&&Et&&ot.cover>0?bt(0,1,Z):0,we=G(B.x),he=s&&Xe&&st.closeSoft>.5&&!le(),Wt=he?1-bt(0,1,Z):0,Yt=J.height*I*(Xe?ot.selectReach+ot.selectSpread*we:ot.reach+ot.spread*we),Jt=oe.x>.004?{x:Re(Re(j.x,0,Wt),Et?.x??0,ae),y:Re(Re(j.y-_e.y,0,Wt),Et?.y??0,ae),r:Re(Re(Yt,Math.min(Yt,J.height*I*st.closeGlowReach),Wt),Math.max(Yt,2*ot.cover*Math.hypot(Et?.hx??0,Et?.hy??0)),ae),amount:Math.max(0,oe.x)*ot.amount*(Xe&&!he?bt(Math.min(ot.selectLeave,.99),1,Z):1),blob:q||Xe?1:0,spill:ot.halo}:void 0,wt={hostLeft:i.clientLeft,hostTop:i.clientTop,left:d?.clientLeft??0,top:d?.clientTop??0},l=!!jt&&ia&&(Z>=.004||le()),h=window.devicePixelRatio||1,E=y=>Math.round(y*h)/h,A={left:E(J.left),top:E(J.top),right:E(J.right),bottom:E(J.bottom)},X=!!ht&&fe>=.999&&Z>=yt.labelTo;return{a:J,c:re,sc:I,stretch:H,seam:A,body:$e,blob:Et,t:Z,card:fe,out:$t,sway:_e,ride:lt,lit:Jt,edge:wt,morph:jt,grow:ht,onPanel:l,parted:r?X:s?!!Et&&fe>=.999:fe>0&&!Lt}};let Ma=null,qe=!1;const Kt=()=>(qe||(qe=!0,Ma=ya(),queueMicrotask(()=>qe=!1)),Ma),Zt=C=>{const I=(Z,fe,_e,lt)=>{Z&&(_e===lt?Z.style.removeProperty(fe):Z.style.getPropertyValue(fe)!==_e&&Z.style.setProperty(fe,_e))},H=Le();if(I(i,"--glass-sway-y",`${C.sway.y.toFixed(2)}px`,"0.00px"),I(i,"--glass-sway-sx",C.sway.sx.toFixed(4),"1.0000"),I(i,"--glass-sway-sy",C.sway.sy.toFixed(4),"1.0000"),r){const Z=C.grow?bt(yt.labelFrom,Math.max(yt.labelTo,yt.labelFrom+.01),C.t):0;i&&Z>0!="glassMorphing"in i.dataset&&(Z>0?i.dataset.glassMorphing="":delete i.dataset.glassMorphing),I(i,"--glass-label",(1-Z).toFixed(3),"1.000"),I(i,"--glass-label-blur",`${(yt.labelBlur*Z).toFixed(2)}px`,"0.00px");const fe=C.grow,_e=fe?.list,lt=G((C.t-yt.contentZoomFrom)/Math.max(1-yt.contentZoomFrom,.01)),ot=fe&&_e&&Te>0?1+yt.contentZoom*(1-lt)**1.5:1,ae=Math.abs(ot-1)>5e-4,we=fe&&_e&&ae&&!fe.alongY?fe.dir*(ot-1)*_e.W/2:0,he=fe&&_e&&ae&&fe.alongY?fe.dir*(ot-1)*_e.H/2:0;I(H,"--glass-zoom",ae?ot.toFixed(4):"",""),I(H,"--glass-ride-x",we?`${we.toFixed(2)}px`:"",""),I(H,"--glass-ride-y",he?`${he.toFixed(2)}px`:"","");const Wt=_e?_e.L+_e.W/2:0,Yt=_e?_e.T+_e.H/2:0,Jt=fe&&_e?[_e.H/2+(fe.cy-fe.hy-he-Yt)/ot,_e.W/2-(fe.cx+fe.hx-we-Wt)/ot,_e.H/2-(fe.cy+fe.hy-he-Yt)/ot,_e.W/2+(fe.cx-fe.hx-we-Wt)/ot]:null,wt=!!fe&&!!Jt&&Te>0&&Jt.some(h=>h>.5);I(H,"--glass-clip",wt?`inset(${Jt.map(h=>`${h.toFixed(1)}px`).join(" ")} round ${(fe.r/ot).toFixed(1)}px)`:"","");const l=Te>0&&Te<1?yt.contentBlur*(1-Te):0;I(H,"--glass-soft",Pn(l,1),"");return}if(!s)return I(H,"--glass-ride-y",`${C.ride.toFixed(2)}px`,"0.00px");const J=bt(0,st.labelOut,C.t);i&&J>0!="glassMorphing"in i.dataset&&(J>0?i.dataset.glassMorphing="":delete i.dataset.glassMorphing),I(i,"--glass-label",(1-J).toFixed(3),"1.000"),I(i,"--glass-label-blur",`${(st.labelBlur*J).toFixed(2)}px`,"0.00px");const be=C.morph,Ee=be?.list,re=(Z,fe)=>{if(!C.lit)return"";const _e=Math.hypot(Z-C.lit.x,fe-C.lit.y)/Math.max(C.lit.r,1),lt=C.lit.amount*Math.exp(-_e*_e);return lt<.02?"":`brightness(${(1+lt*Ms.lift).toFixed(3)}) drop-shadow(0 0 ${(Ms.bloom*Math.min(lt,1)).toFixed(1)}px rgb(255 255 255 / ${(Ms.alpha*Math.min(lt/2,1)).toFixed(3)}))`};if(I(i,"--glass-lit",re(0,0),""),I(H,"--glass-list-lit",be&&C.lit?.blob?re(be.cx-C.body.cx,be.cy-C.body.cy):"",""),!be||!Ee||!C.c||Math.abs(M.x-1)<.001&&Math.abs(T.x-1)<.001&&x.x>.999&&ne.x>.9995){for(const Z of xr)I(H,Z,"","");return}const Ze=Mc(be,(Ee.L+Ee.W/2-(C.c.left+C.c.width/2))*be.zoomX,(Ee.T+Ee.H/2-(C.c.top+C.c.height/2))*be.zoomY,Ee.W/2*be.zoomX,Ee.H/2*be.zoomY),kt=be.zoomX*Ze,Ue=be.zoomY*Ze,dt=Ee.L+Ee.W/2,$e=Ee.T+Ee.H/2,Et=be.cx+(dt-(C.c.left+C.c.width/2))*kt,$t=be.cy+($e-(C.c.top+C.c.height/2))*Ue,jt=[Ee.H/2+(be.cy-be.hy-$t)/Ue,Ee.W/2-(be.cx+be.hx-Et)/kt,Ee.H/2-(be.cy+be.hy-$t)/Ue,Ee.W/2+(be.cx-be.hx-Et)/kt],ht=st.contentBlur*(1-bt(0,1,G(x.x)));I(H,"--glass-ride-x",`${(Et-dt).toFixed(2)}px`,""),I(H,"--glass-ride-y",`${($t-$e).toFixed(2)}px`,""),I(H,"--glass-zoom",`${kt.toFixed(4)} ${Ue.toFixed(4)}`,""),I(H,"--glass-clip",`inset(${jt.map(Z=>`${Z.toFixed(1)}px`).join(" ")} round ${(be.r/kt).toFixed(1)}px / ${(be.r/Ue).toFixed(1)}px)`,""),I(H,"--glass-soft",Pn(ht,2),"")},Ft=(C,I,H,J,be=0)=>{const Ee=I.a.height*I.sc/kn;return{width:C.W,height:C.H,unit:Ee,cx:I.body.cx-C.L,cy:I.body.cy-C.T,hx:I.body.hx,hy:I.body.hy,radius:999,bodyX:0,blob:I.blob,bevel:kn*.42,shadow:.12*Re(.55,1,I.t),shadowSoftness:34*Re(.6,1,I.t),shadowOffset:22*Re(.5,1,I.t),strength:1-be,tune:{bendCurve:Re(1.6,wa.bendCurve,be),bendDepth:Re(1,wa.bendDepth,be),saturation:Re(1,wa.saturation,be),frostEdge:wa.frostEdge,fresnel:1-be},color:be>0?to(Bt,V,be):Bt,border:be>0?ve?[0,0,0]:[1,1,1]:void 0,borderAlpha:be>0?be*(ve?fo.alpha:fo.darkAlpha):void 0,borderWidth:be>0?fo.width:void 0,surface:qt,edgeClear:.2,cursorLight:be<.5,glow:I.lit&&(I.blob&&!I.parted&&I.lit.blob?{...I.lit,halo:{around:"blob",amount:I.out*I.lit.spill}}:I.lit),refraction:{paint:re=>{const Ze=Zn(qt),kt=Ze!==H.fill;H.fill=Ze,re.fillStyle=Ze,re.fillRect(0,0,C.W,C.H);const Ue=re.canvas,dt=`${Ue.width}:${Ue.height}:${C.L}:${C.T}:${Math.round(scrollX)}:${Math.round(scrollY)}`,$e=performance.now();H.ctx||(H.ctx=H.canvas.getContext("2d"));const Et={left:C.L,top:C.T,right:C.L+C.W,bottom:C.T+C.H},$t=H.rigid&&H.size===`${Ue.width}:${Ue.height}`&&Math.abs(C.L-H.left+scrollX-H.sx)<.05&&Math.abs(C.T-H.top+scrollY-H.sy)<.05&&!H.pinned.some(fe=>{const _e=fe.getBoundingClientRect();return _e.width>0&&_e.height>0&&_e.right>Et.left&&_e.left<Et.right&&_e.bottom>Et.top&&_e.top<Et.bottom}),jt=$e-H.at>120,ht=$t&&H.scrolled;H.scrolled=!1;const Z=!!H.ctx&&(H.stale||dt!==H.key&&!$t||!O&&jt&&!ht);if(clearTimeout(H.timer),H.timer=0,ht&&jt&&!Z&&!O&&Qn(fe=>H.timer=fe,()=>{H.stale=!0,m&&(m.repaint=!0),g&&(g.repaint=!0),u?.wake()}),H.ctx&&Z){H.stale=!1,H.key=dt,H.at=$e,H.size=`${Ue.width}:${Ue.height}`,H.left=C.L,H.top=C.T,H.sx=scrollX,H.sy=scrollY,(H.canvas.width!==Ue.width||H.canvas.height!==Ue.height)&&(H.canvas.width=Ue.width,H.canvas.height=Ue.height),H.ctx.setTransform(1,0,0,1,0,0),H.ctx.clearRect(0,0,Ue.width,Ue.height),H.ctx.setTransform(re.getTransform());const fe={pinned:[],touched:!1,loose:!1};_o(H.ctx,document.body,{origin:{left:C.L,top:C.T},region:Et,skip:_e=>_e===i||_e===d||_e.hasAttribute("data-glass-skip"),onStale:()=>{H.stale=!0,J()},found:fe}),H.pinned=fe.pinned,H.rigid=!fe.loose&&!fe.touched}return re.save(),re.setTransform(1,0,0,1,0,0),re.drawImage(H.canvas,0,0),re.restore(),Z||kt},refract:44,magnify:0,dispersion:Re(.12,0,be),blurCenter:.35,blurEdge:2.2,frost:Re(zt,At,be),blur:wa.blur*be,blurMix:wa.frostMix},screenX:I.body.cx,screenY:I.body.cy}},aa=(C,I)=>({height:I,paint:(H,J)=>{Ds(H,document.body,{left:C.L,top:C.T,width:C.W,height:C.H},J,{skip:be=>be===i||be===d||be.hasAttribute("data-glass-skip"),onStale:me})}}),ca=(C,I)=>C.grow&&C.blob?{cx:C.grow.cx-I.L,cy:C.grow.cy-I.T,hx:C.grow.hx,hy:C.grow.hy,radius:C.grow.r,blob:void 0,glow:C.lit&&{...C.lit,x:C.lit.x-C.blob.x,y:C.lit.y-C.blob.y,halo:void 0},screenX:C.grow.cx,screenY:C.grow.cy}:null,Ht=()=>{if(!i||!u)return;const C=u.resolveColor(wo(i.parentElement));qt=[C[0],C[1],C[2]];let I=.2126*C[0]+.7152*C[1]+.0722*C[2]>.5;if(Bt=I?[1,1,1]:[0,0,0],zt=Cn,At=I?wa.tint:wa.darkTint,V=I?[1,1,1]:wa.dark,"glassFill"in i.dataset){const J="glassReady"in i.dataset;J&&delete i.dataset.glassReady;const be=u.resolveColor(getComputedStyle(i).backgroundColor);J&&(i.dataset.glassReady=""),be[3]>.02&&(Bt=[be[0],be[1],be[2]],zt=1,At=uc,V=Bt,I=.2126*Bt[0]+.7152*Bt[1]+.0722*Bt[2]>.5)}ve=I;const H=I?"light":"dark";if(i.dataset.glassTone!==H&&(i.dataset.glassTone=H),d){d.dataset.glassTone!==H&&(d.dataset.glassTone=H),ee=parseFloat(getComputedStyle(d).borderTopLeftRadius)||24;const J=`${i.offsetWidth}px`;t&&d.style.width!==J&&(d.style.width=J)}},Aa=C=>{const I=C?.parentElement,H=C?.getContext("2d");if(u=Ua(),!C||!I||!H||!u)return()=>{};const J=u;i=I,I.dataset.glassAnchor="",n&&(I.dataset.glassTempo=n);const be=Bn(),Ee=[be],re=(ae,we)=>{const he=le()?1:0,Wt=!!Oe();if(we){M.x=T.x=x.x=ne.x=he,M.v=T.v=x.v=ne.v=$.x=$.v=R.x=R.v=0;for(const y of K)y.x=he,y.v=0;return Be=!1,Ae(he,ae,!0),U=[],Ve=null,he||Se(),O=!1}if(he&&M.x===0&&!xt){!Ce&&!Y&&oe.x<.08&&ze(void 0,void 0,1,!1,!0);for(const y of[...Ee,pa])y&&(y.stale=!0);U=[],nt=0}if(r){if(xt=!!he,he&&!Wt)return O=!0;const y=he?{omega:2*Math.PI/Math.max(o()?To.menu.open:yt.open,.05),zeta:1-G(yt.openBounce,0,.95)}:{omega:2*Math.PI/Math.max(o()?To.menu.close:yt.close,.05),zeta:1-G(yt.closeBounce,0,.95)};O=pt(M,he,y,ae);const f=o()?To.menu.open/Math.max(yt.open,.05):1,F=(z,ie)=>he?{omega:2*Math.PI/Math.max(z*f,.05),zeta:1-G(ie,0,.95)}:y,Q=pt(S,he,F(yt.reach,yt.reachBounce),ae),ge=pt(L,he,F(yt.size,yt.sizeBounce),ae),ke=pt(v,he,F(yt.reachAcross,yt.reachAcrossBounce),ae),ue=pt(W,he,F(yt.sizeAcross,yt.sizeAcrossBounce),ae);if(O=O||Q||ge||ke||ue,Ae(he,ae,!1),!he&&M.x<=.012&&Math.abs(M.v)<=.15){M.x=M.v=0;for(const z of K)z.x=z.v=0;b||(b=!0,Ae(0,ae,!0),Se(),me()),O=!1}else b=!1;return O}if(o()){const y=s?To.morph:To.stretch;ae*=he?y.open:y.close}if(he)pe=0,Be=!1;else if(s&&Ve===null&&M.x>.004&&pe<st.closeDelay)return pe+=ae,O=!0;const Yt=s&&st.closeSoft>.5;if(!he&&Ve===null&&U.length>1&&M.x>.004&&!Yt){const y=(d?.querySelectorAll(ys).length??0)*Ct.itemsGap+Ct.itemsFade;let f=U.length-1;const F=Q=>s?Math.abs(Q.open-1)<.012&&Math.abs(Q.cross-1)<.012&&Q.calm>.95&&Math.abs(Q.rc)<.01&&Q.drop>.995:Q.open>=.995&&Q.bridge<=.02&&Q.reveal>=y;for(;f>0&&F(U[f]);)f--;Ve=U[Math.min(f+1,U.length-1)].t}if(he&&Ve!==null){const y=Ve;U=U.filter(f=>f.t<=y),nt=y,Ve=null,M.v=T.v=x.v=$.v=R.v=0,xt=M.x>.02}if(Ve!==null){if(Ve-=ae*(s?st.closePace:Ct.closeSpeed/Math.max(Ct.openSpeed,.1)),Ve<=0)return Ve=null,U=[],M.x=M.v=T.x=T.v=x.x=x.v=ne.x=ne.v=$.x=$.v=R.x=R.v=0,xt=Rt=ft=!1,Ae(0,ae,!0),Se(),me(),O=Be;let y=U.length-2;for(;y>0&&U[y].t>Ve;)y--;const f=U[y],F=U[y+1],Q=G((Ve-f.t)/Math.max(F.t-f.t,1e-4));return M.x=Re(f.open,F.open,Q),$.x=Re(f.bridge,F.bridge,Q),R.x=Re(f.rc,F.rc,Q),T.x=Re(f.cross,F.cross,Q),x.x=Re(f.calm,F.calm,Q),ne.x=Re(f.drop,F.drop,Q),ne.v=0,M.v=T.v=x.v=$.v=R.v=0,Rt=f.snapped,ft=Lt,Ae(0,ae,!1,Re(f.reveal,F.reveal,Q)),O=!0}if(s){const y={omega:Yt?st.closeSpeed:st.openSpeed*1.5,zeta:1},f=Math.max(st.weight,.1);he&&!xt&&(xt=!0,M.x>.02?de=Math.max(st.openDelay,st.dropDelay):(de=0,R.v+=st.kick/f)),he||(xt=!1);const F=he===1&&de<st.openDelay;he&&(de+=ae);const Q=F||pt(M,he,he?{omega:st.openSpeed,zeta:st.openDamping}:y,ae),ge=F||pt(T,he,he?{omega:st.crossSpeed,zeta:st.crossDamping}:y,ae),ke=F||pt(x,he,he?{omega:st.calmSpeed,zeta:1}:y,ae),ue=he===1&&de>=st.dropDelay,z=he===1&&!ue||pt(ne,ue?1:he,he?{omega:st.dropSpeed,zeta:Math.min(st.dropDamping,1)}:y,ae);let ie=pt(R,0,he||Be?{omega:st.swingSpeed/Math.sqrt(f),zeta:Math.min(st.swingDamping,.999)}:y,ae);return ie&&Math.abs(R.x)<.006&&Math.abs(R.v)<.02&&(R.x=R.v=0,ie=!1),Ae(he,ae,!1),!he&&Math.max(M.x,T.x,x.x)<.004?((M.x||T.x||x.x)&&(ie=Be),M.x=M.v=T.x=T.v=x.x=x.v=ne.x=ne.v=0,ie||(R.x=R.v=0,Be=!1),(Be||!b)&&(Se(),me()),b=!Be,O=Be):(b=!1,O=Q||ge||ke||ie||z,he&&O&&U.length<1500&&(nt+=ae,U.push({t:nt,open:M.x,bridge:0,rc:R.x,reveal:je,snapped:!1,cross:T.x,calm:x.x,drop:ne.x})),O)}const Jt=Math.max(Ct.weight,.1),wt=Ct.kick/Jt,l=pt(M,he,he?{omega:Ct.openSpeed,zeta:Ct.openDamping}:{omega:Ct.closeSpeed,zeta:.7},ae),h=Wt&&(he?M.x<Ct.detachAt:!0),E=pt($,h?1:0,h||!he?pc:Rt?mc:{omega:Ct.snapSpeed,zeta:1},ae);he&&!xt&&M.x>.02&&(xt=!0,R.v+=wt*.5),he||(xt=Rt=!1),ft&&!Lt&&he&&!Rt&&(Rt=!0,R.v+=wt),!ft&&Lt&&!he&&(R.v+=wt*.5),ft=Lt;let A=pt(R,0,{omega:Ct.recoilSpeed/Math.sqrt(Jt),zeta:Math.min(Ct.recoilDamping,.999)},ae);A&&Math.abs(R.x)<.006&&Math.abs(R.v)<.02&&(R.x=R.v=0,A=!1);const X=Ae(he,ae,!1);return!he&&M.x<.004&&Se(),O=l||E||A||X,he&&O&&U.length<1500&&(nt+=ae,U.push({t:nt,open:M.x,bridge:$.x,rc:R.x,reveal:je,snapped:Rt,cross:0,calm:0,drop:0})),O},Ze={canvas:C,ctx:H,dirty:!0,visible:!1,choices:r,pull:!0,grow:1,step:(ae,we)=>{const he=le(),Wt=we||he!==Qe&&at;Qe=he;const Yt=re(ae,Wt);return la(ae,Wt)||Yt},lens:ae=>{ae&&Ht();const we=Kt();if(!we||(Zt(we),we.onPanel||we.grow&&we.parted&&ia))return null;const{a:he}=we,Wt=s?Math.ceil(Math.abs(st.throw)*st.kick/(Math.sqrt(Math.max(st.weight,.1))*Math.max(st.swingSpeed,1))):0,Yt=Math.ceil(Math.max(0,we.stretch.x-1)*he.width*.5),Jt=Math.ceil(Math.max(0,we.stretch.y-1)*he.height*.5),wt={L:Math.floor(he.left-qo-Yt),T:Math.floor(he.top-qo-Wt-Jt),W:Math.ceil(he.width+2*(qo+Yt))+1,H:Math.ceil(he.height*1.8+2*(qo+Jt)+Wt)+1},l=we.sc*we.stretch.x,h=we.sc*we.stretch.y;Ne(C,"transform-origin",`${he.left+he.width/2-wt.L}px ${he.top+he.height/2-wt.T}px`),Ne(C,"scale",l===1&&h===1?"":l===h?(1/l).toFixed(6):`${(1/l).toFixed(6)} ${(1/h).toFixed(6)}`);const E=dc;return Ne(C,"clip-path",we.c&&ia&&!we.parted?`inset(${we.seam.top-wt.T-E}px ${wt.L+wt.W-we.seam.right-E}px ${wt.T+wt.H-we.seam.bottom-E}px ${we.seam.left-wt.L-E}px)`:""),{...Ft(wt,we,be,me,we.grow?we.card:0),reflection:aa(wt,he.height),blob:we.parted?void 0:we.blob,...ca(we,wt),left:wt.L-he.left-we.edge.hostLeft,top:wt.T-he.top-we.edge.hostTop}},drawn:()=>{Pt||(Pt=!0,I.dataset.glassReady="")},lost:()=>{Pt=!1,delete I.dataset.glassReady,Ze.grow=1,delete I.dataset.glassMorphing,d&&(d.dataset.glassOff=""),Se()}};m=Ze;const kt=()=>I.matches(":disabled, [aria-disabled='true']"),Ue=ae=>{kt()||ae.button>0||so.has(ae)||(Ce=!0,ze(ae.clientX,ae.clientY),me())},dt=()=>{Ce=!1,me()};let $e=null;const Et=ae=>{if(so.has(ae)||ae.button!==0||ae.pointerType==="touch"||!(ae.target instanceof Element))return;const we=ae.target.closest("[aria-haspopup]");!we||!I.contains(we)||we.matches(":disabled, [data-disabled], [aria-disabled='true']")||we.getAttribute("aria-expanded")==="true"||le()||(ae.stopPropagation(),$e={id:ae.pointerId,control:we},Ue(ae))},$t=ae=>{const we=$e;if(!we||ae.pointerId!==we.id||($e=null,Ce=!1,me(),ae.type!=="pointerup"||!(ae.target instanceof Node)||!we.control.contains(ae.target)))return;const he=new PointerEvent("pointerdown",{bubbles:!0,cancelable:!0,composed:!0,view:window,pointerId:ae.pointerId,pointerType:ae.pointerType,isPrimary:ae.isPrimary,button:0,buttons:1,pressure:.5,width:ae.width,height:ae.height,clientX:ae.clientX,clientY:ae.clientY,screenX:ae.screenX,screenY:ae.screenY,ctrlKey:ae.ctrlKey,shiftKey:ae.shiftKey,altKey:ae.altKey,metaKey:ae.metaKey});so.add(he),we.control.dispatchEvent(he),me()},jt=ae=>{ae.pointerType!=="mouse"||kt()||(Fe=!0,me())},ht=()=>{Ce=Fe=!1,me()},Z=()=>{at=!0},fe=()=>{at=!1};addEventListener("keydown",Z,{capture:!0}),addEventListener("pointerdown",fe,{capture:!0}),I.addEventListener("pointerdown",Et,{capture:!0}),addEventListener("pointerup",$t,{capture:!0}),addEventListener("pointercancel",$t,{capture:!0}),I.addEventListener("pointerdown",Ue),I.addEventListener("pointerup",dt),I.addEventListener("pointercancel",dt),I.addEventListener("pointerenter",jt),I.addEventListener("pointerleave",ht);const _e=new IntersectionObserver(([ae])=>{Ze.visible=ae.isIntersecting,me()});_e.observe(I);const lt=new ResizeObserver(me);lt.observe(I);const ot=ae=>{if(!(ae.target instanceof Element))for(const we of[...Ee,pa])we&&(we.scrolled=!0);m&&(m.repaint=!0),g&&(g.repaint=!0),J.wake()};return addEventListener("scroll",ot,{passive:!0,capture:!0}),J.add(Ze),()=>{removeEventListener("keydown",Z,{capture:!0}),removeEventListener("pointerdown",fe,{capture:!0}),I.removeEventListener("pointerdown",Et,{capture:!0}),removeEventListener("pointerup",$t,{capture:!0}),removeEventListener("pointercancel",$t,{capture:!0}),I.removeEventListener("pointerdown",Ue),I.removeEventListener("pointerup",dt),I.removeEventListener("pointercancel",dt),I.removeEventListener("pointerenter",jt),I.removeEventListener("pointerleave",ht);for(const ae of["--glass-sway-y","--glass-sway-sx","--glass-sway-sy","--glass-label","--glass-label-blur","--glass-lit"])I.style.removeProperty(ae);delete I.dataset.glassAnchor,delete I.dataset.glassMorphing,se(""),Ce=Fe=!1,J.remove(Ze),H.clearRect(0,0,C.width,C.height),_e.disconnect(),lt.disconnect(),removeEventListener("scroll",ot,{capture:!0});for(const ae of Ee)clearTimeout(ae.timer);delete I.dataset.glassReady,delete I.dataset.glassTone,m=null,i=null}};let pa=null;return{setTrigger:Aa,setPanel:(C,I,H)=>{const J=C?.parentElement,be=C?.getContext("2d");if(!C||!J||!be)return()=>{};const Ee=Ua();if(!Ee)return J.dataset.glassOff="",()=>{};u=Ee,d=J,p=I;const re=pa=Bn(),Ze={canvas:C,ctx:be,dirty:!0,visible:J.hasAttribute("data-open"),choices:r,step:()=>O,lens:ht=>{ht&&Ht();const Z=Kt();if(!Z?.c||Z.t<.004&&!le())return ia=!1,null;const{a:fe,c:_e}=Z,lt=Math.floor(Math.min(fe.left,_e.left)-ws),ot=s?c*st.drop:0,ae=Math.floor(Math.min(fe.top,_e.top)-ws-Math.max(ot,0)),we={L:lt,T:ae,W:Math.ceil(Math.max(fe.right,_e.right)+ws-lt),H:Math.ceil(Math.max(fe.bottom,_e.bottom)+hc+Math.max(-ot,0)-ae)},he=Z.seam.left-lt,Wt=Z.seam.top-ae;if(Ne(C,"clip-path",Z.parted||Z.morph?"":`path(evenodd,"M0 0H${we.W}V${we.H}H0Z M${he} ${Wt}H${Z.seam.right-lt}V${Z.seam.bottom-ae}H${he}Z")`),H&&Z.blob){const wt=Z.body.cx+Z.blob.x,l=Z.body.cy+Z.blob.y;Ne(H,"inset",`${(l-Z.blob.hy-_e.top-Z.edge.top).toFixed(1)}px ${(_e.right-wt-Z.blob.hx-Z.edge.left).toFixed(1)}px ${(_e.bottom-l-Z.blob.hy-Z.edge.top).toFixed(1)}px ${(wt-Z.blob.hx-_e.left-Z.edge.left).toFixed(1)}px`),Ne(H,"border-radius",`${Z.blob.r.toFixed(1)}px`),Ne(H,"opacity",Z.out.toFixed(3))}const Yt=Z.parted&&Z.blob&&!Z.grow?{cx:Z.body.cx+Z.blob.x-we.L,cy:Z.body.cy+Z.blob.y-we.T,hx:Z.blob.hx,hy:Z.blob.hy,radius:Z.blob.r,blob:void 0,glow:Z.lit&&Z.lit.blob?{...Z.lit,x:Z.lit.x-Z.blob.x,y:Z.lit.y-Z.blob.y,halo:{around:"body",amount:Z.out*Z.lit.spill}}:void 0,screenX:Z.body.cx+Z.blob.x,screenY:Z.body.cy+Z.blob.y}:{},Jt=!Z.parted&&!Z.morph&&m?m:void 0;return Z.grow?{...Ft(we,Z,re,me,Z.card),...ca(Z,we),reflection:Z.parted?void 0:aa(we,fe.height),lightOf:Jt,left:lt-_e.left-Z.edge.left,top:ae-_e.top-Z.edge.top}:{...Ft(we,Z,re,me,Z.parted?1:Z.morph?Z.card:0),...Yt,lightOf:Jt,left:lt-_e.left-Z.edge.left,top:ae-_e.top-Z.edge.top}},drawn:()=>{ia||(ia=!0,m&&(m.dirty=!0))},lost:()=>{J.dataset.glassOff=""}};g=Ze;const kt=ht=>!!ht&&!ht.matches("[data-disabled], [aria-disabled='true']"),Ue=ht=>{ht.button>0||!(ht.target instanceof Element)||!kt(ht.target.closest(An))||(ze(ht.clientX,ht.clientY,1,!0),me())},dt=ht=>{if(ht.key!=="Enter"&&ht.key!==" ")return;const Z=document.activeElement?.closest(An)??J.querySelector(`${ys}[data-highlighted]`);if(!kt(Z)||!J.contains(Z))return;const fe=Z.getBoundingClientRect();ze(fe.left+fe.width/2,fe.top+fe.height/2,1,!0),me()};J.addEventListener("pointerdown",Ue),J.addEventListener("keydown",dt);const $e=/--glass-(?:items|out|gap|fade|ride-x|ride-y|zoom|clip|soft)\s*:[^;]*;?\s*/g,Et=new MutationObserver(ht=>{const Z=(J.getAttribute("style")??"").replace($e,"");if(ht.every(fe=>fe.attributeName==="style")){ht.some(fe=>(fe.oldValue??"").replace($e,"")!==Z)&&(m&&(m.repaint=!0),Ze.repaint=!0,Ee.wake());return}le()&&(Ze.visible=!0),me()});Et.observe(J,{attributes:!0,attributeOldValue:!0,attributeFilter:["data-open","data-closed","data-ending-style","data-side","style"]});const $t=new ResizeObserver(me);$t.observe(J);const jt=new IntersectionObserver(([ht])=>{Ze.visible=ht.isIntersecting,me()});return jt.observe(J),Ee.add(Ze),me(),()=>{Ee.remove(Ze),J.removeEventListener("pointerdown",Ue),J.removeEventListener("keydown",dt),be.clearRect(0,0,C.width,C.height),Et.disconnect(),$t.disconnect(),jt.disconnect(),delete J.dataset.glassTone,g=null,clearTimeout(re.timer),pa=null,ia=!1,d=null,p=null,me()}},setTempo:C=>{n=C,i&&(C?i.dataset.glassTempo=C:delete i.dataset.glassTempo)}}}const Sc="[position-try-fallbacks:none]! data-[side=bottom]:-translate-y-1/2 data-[side=top]:translate-y-1/2 data-[side=bottom]:[transform:translateY(calc(var(--anchor-height)*-0.5))] data-[side=top]:[transform:translateY(calc(var(--anchor-height)*0.5))]",Rc="data-[side=bottom]:[transform:translateY(calc(var(--anchor-height)*-1))] data-[side=top]:[transform:translateY(var(--anchor-height))]",is=N.createContext(null),vr={position:"absolute",zIndex:-1,maxWidth:"none",pointerEvents:"none",width:0,height:0};function kc({popup:t}){const e=N.useRef(null),a=N.useRef(null),n=N.useRef(null);return N.useEffect(()=>t.setPanel(e.current,a.current,n.current),[t]),w.jsxs(w.Fragment,{children:[w.jsx("canvas",{ref:e,"aria-hidden":!0,style:vr}),w.jsx("span",{ref:a,"aria-hidden":!0,"data-glass-hold":""}),w.jsx("span",{ref:n,"aria-hidden":!0,"data-glass-card-shadow":""})]})}function br({popup:t}){const e=N.useRef(null);return N.useEffect(()=>t.setTrigger(e.current),[t]),w.jsxs(w.Fragment,{children:[w.jsx(zs,{}),w.jsx("style",{href:"liquid-glass-popup",precedence:"default",children:Ec}),w.jsx("canvas",{ref:e,"aria-hidden":!0,style:vr})]})}function Cc({children:t,delay:e=0,className:a}){return w.jsxs("span",{className:a,children:[w.jsx("span",{className:"sr-only",children:t}),w.jsx("span",{"aria-hidden":!0,style:{"--glass-at":`${e}s`},children:Array.from(t,(n,o)=>w.jsx("span",{"data-glass-char":"",style:{"--glass-c":o},children:n},o))})]})}const Ac=t=>N.Children.map(t,e=>typeof e=="string"&&e.trim()?w.jsx(Cc,{children:e}):e);function Fc({matchWidth:t=!1,opening:e="stretch",from:a="top",tempo:n}={}){const o=N.useMemo(()=>Tc(t,e,a),[t,e,a]);return o.setTempo(n),o}const Os=N.createContext({size:"md",vertical:!1}),os=N.createContext(!1);function _n({children:t,orientation:e,disabled:a,loop:n,...o}){return N.useContext(os)?w.jsx($r,{disabled:a,...o,children:t}):w.jsx(Or,{orientation:e,disabled:a,loop:n,...o,children:w.jsx(os.Provider,{value:!0,children:t})})}const Dn={sm:{pad:"p-0.5",stacked:"rounded-[16px]"},md:{pad:"p-1",stacked:"rounded-[20px]"},lg:{pad:"p-1",stacked:"rounded-[24px]"}},Lc={sm:"h-3.5",md:"h-4",lg:"h-5"},Pc={sm:"h-7 min-w-7 gap-1.5 px-3 text-[13px] [&_svg]:size-3.5",md:"h-8 min-w-8 gap-2 px-3.5 text-sm [&_svg]:size-4",lg:"h-10 min-w-10 gap-2 px-4.5 text-[15px] [&_svg]:size-[18px]"},Bc={sm:12,md:14,lg:18},_c={sm:6,md:8,lg:8},Dc=1200,zc={shadowOffset:.35,shadowSoftness:.35},Nc="bg-white text-neutral-900",$c={clear:"border border-black/10 bg-white/60 text-neutral-900 shadow-sm backdrop-blur-md dark:border-white/15 dark:bg-white/10 dark:text-white data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-neutral-900",tinted:""};function Oc({children:t,orientation:e="horizontal",size:a="md",material:n="tinted",tint:o,disabled:s,loop:r,tempo:c,className:u="",...i}){const d=e==="vertical",p=N.useContext(is);if(N.Children.toArray(t).some(M=>N.isValidElement(M)&&M.type===Oc))return w.jsx(_n,{orientation:e,disabled:s,loop:r,"data-glass-tempo":c,className:`inline-flex shrink-0 gap-2 ${d?"flex-col items-stretch":"items-center"} ${u}`,...i,children:t});const m=n==="tinted"&&!/(^|\s)!?bg-/.test(u)?Nc:"",g=/(^|\s)!?rounded-/.test(u)?"":d?Dn[a].stacked:"rounded-full";return w.jsxs(_n,{orientation:e,disabled:s,loop:r,"data-glass-host":"","data-glass-tempo":c,"data-glass-fill":p&&n==="tinted"?"":void 0,className:`inline-flex shrink-0 ${d?"flex-col items-stretch":"items-center"} ${g} ${Dn[a].pad} font-semibold whitespace-nowrap select-none ${$c[n]} ${m} ${u}`,...i,children:[p?w.jsx(br,{popup:p}):w.jsx(Do,{material:n,tint:o,optics:d?zc:void 0}),w.jsx(Os.Provider,{value:{size:a,vertical:d},children:t})]})}function Du({children:t,asChild:e=!1,reveal:a,className:n="",type:o="button",...s}){const{size:r}=N.useContext(Os),c=N.useContext(os),u=`inline-flex shrink-0 cursor-pointer items-center justify-center rounded-full ${Pc[r]} outline-none focus-visible:ring-2 focus-visible:ring-[#3291FF] disabled:pointer-events-none disabled:opacity-40 aria-disabled:pointer-events-none aria-disabled:opacity-40 [&_svg]:shrink-0`,[i,d]=N.useState(!1),p=N.useRef(0);N.useEffect(()=>()=>clearTimeout(p.current),[]);const m=a!==void 0&&!e,g=(K,de,ne=0)=>{clearTimeout(p.current);const pe=()=>{d(de),Wi(K.closest('[role="toolbar"]')??K.closest("[data-glass-host]")??K)};ne?p.current=window.setTimeout(pe,ne):pe()},{onPointerEnter:M,onPointerLeave:$,onFocus:R,onBlur:T,style:x,...S}=s,L=m?{"aria-label":a,...S,style:{"--glass-gap":`${_c[r]}px`,...x,paddingInline:`calc(${Bc[r]}px * max(var(--glass-open, 0), ${i?1:0}))`},onPointerEnter:K=>(M?.(K),g(K.currentTarget,!0)),onPointerLeave:K=>($?.(K),g(K.currentTarget,!1,K.pointerType==="touch"?Dc:0)),onFocus:K=>(R?.(K),K.currentTarget.matches(":focus-visible")&&g(K.currentTarget,!0)),onBlur:K=>(T?.(K),g(K.currentTarget,!1))}:s,v=m?`transition-[padding] ${Lo}`:"",W=m?w.jsx(er,{word:a,shown:i,keep:!0,children:t}):w.jsx(Fo,{children:t});if(c)return w.jsx(zr,{render:e?N.Children.only(t):void 0,type:o,className:`${u} ${v} ${n}`,...L,children:e?void 0:W});if(e){const K=N.Children.only(t);return N.cloneElement(K,{...s,className:`${u} ${K.props.className??""} ${n}`})}return w.jsx("button",{type:o,className:`${u} ${v} ${n}`,...L,children:W})}function zu({className:t=""}){const{size:e,vertical:a}=N.useContext(Os),n=N.useContext(os),o=w.jsx("span",{role:"separator","aria-orientation":a?"horizontal":"vertical",className:`shrink-0 bg-current opacity-20 ${a?"mx-2.5 my-0.5 h-px":`mx-0.5 ${Lc[e]} w-px`} ${t}`});return n?w.jsx(Nr,{render:o}):o}const Ic=.6,wr=10.25,Uc={bendMode:"radial",borderColor:"#000000",borderAlpha:.08,borderWidth:.3,frostMix:.89,frostEdge:1.15,saturation:1.5,refraction:1,bendDepth:.7,bendCurve:12,dispersion:0,magnify:0,light:0,cursorLight:!1,shadow:0},Wc={tintColor:"#000000",borderColor:"#ffffff",borderAlpha:.79},Xc={x:96,y:240,fixedWidth:!0},Ts=10,Ps=44,Jo=Ps+10,_a={x:40,rampX:143,rampTop:120,rampBottom:0,layers:4,peak:2};function Gc(t,e){const a=Math.max(1,Math.round(_a.layers)),n=a*(a+1)*(2*a+1)/6,o=Math.max(0,t*_a.peak);return Array.from({length:a},(s,r)=>{const c=(d,p,m=0)=>`${(Math.max(0,d)*p/a-m).toFixed(1)}px`,u=`linear-gradient(to right, transparent ${c(_a.rampX,r,e.left)}, #000 ${c(_a.rampX,r+1,e.left)}, #000 calc(100% - ${c(_a.rampX,r+1,e.right)}), transparent calc(100% - ${c(_a.rampX,r,e.right)}))`,i=`linear-gradient(to bottom, transparent ${c(_a.rampTop,r)}, #000 ${c(_a.rampTop,r+1)}, #000 calc(100% - ${c(_a.rampBottom,r+1)}), transparent calc(100% - ${c(_a.rampBottom,r)}))`;return{blur:`blur(${(o*(r+1)/Math.sqrt(n)).toFixed(2)}px)`,mask:`${u}, ${i}`}})}const Vo={wait:.5,from:.8,mass:1,stiffness:256,damping:19.2,haze:40},Ss={time:.15,blur:10,scale:1.03},zn=48;function Hc({mass:t,stiffness:e,damping:a}){const n=Math.sqrt(Math.max(1,e)/Math.max(.05,t)),o=Math.max(.05,a/(2*Math.sqrt(Math.max(1,e)*Math.max(.05,t)))),s=Math.min(3,Math.max(.15,Math.log(500)/(Math.min(o,1)*n))),r=i=>{if(o<1){const d=n*Math.sqrt(1-o*o);return 1-Math.exp(-o*n*i)*(Math.cos(d*i)+o*n/d*Math.sin(d*i))}return 1-Math.exp(-n*i)*(1+n*i)},c=24,u=Array.from({length:c+1},(i,d)=>d===c?1:Number(r(s*d/c).toFixed(3)));return{time:s,easing:`linear(${u.join(",")})`}}const jc="border border-black/8 bg-white/(--glass-toast-tint) text-neutral-900 backdrop-blur-(--glass-toast-blur) backdrop-saturate-150 dark:border-white/8 dark:bg-black/(--glass-toast-tint) dark:text-white data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-neutral-900",qc="absolute inset-x-0 origin-bottom z-[calc(100-var(--glass-toast-index,var(--toast-index)))] h-[calc(var(--glass-toast-open)*var(--toast-height)+(1-var(--glass-toast-open))*var(--toast-front-height))] data-[front]:h-(--toast-height) [translate:var(--toast-swipe-x,0px)_calc(var(--y)+var(--toast-swipe-y,0px))] [scale:calc(1-(1-var(--glass-toast-open))*var(--glass-toast-index,var(--toast-index))*0.05)]",Yc="top-0 [--y:calc(var(--glass-toast-open)*(var(--glass-toast-offset,var(--toast-offset))+var(--glass-toast-index,var(--toast-index))*var(--glass-toast-gap)+var(--glass-toast-head))+(1-var(--glass-toast-open))*var(--glass-toast-index,var(--toast-index))*10px)]",Vc="bottom-0 [--glass-toast-after:max(0,var(--glass-toast-count,var(--toast-count))-1-var(--glass-toast-index,var(--toast-index)))] [--y:calc(-1*(var(--glass-toast-open)*(var(--glass-toast-stack,var(--toast-stack-height))-var(--glass-toast-offset,var(--toast-offset))-var(--toast-height,0px)+var(--glass-toast-after)*var(--glass-toast-gap))+(1-var(--glass-toast-open))*var(--glass-toast-after)*10px))]",Kc="[transition:translate_.45s_cubic-bezier(.22,1,.36,1),scale_.45s_cubic-bezier(.22,1,.36,1),height_.45s_cubic-bezier(.22,1,.36,1),opacity_.25s_ease-out] data-[arriving]:[transition:opacity_.2s_ease-out_var(--glass-toast-wait),scale_var(--glass-toast-time,.6s)_var(--glass-toast-spring,linear(0,0.094,0.303,0.54,0.752,0.914,1.02,1.076,1.094,1.089,1.07,1.048,1.027,1.011,1,0.993,0.991,0.991,0.993,0.995,1))_var(--glass-toast-wait),translate_.45s_cubic-bezier(.22,1,.36,1),height_.45s_cubic-bezier(.22,1,.36,1)] data-[starting-style]:opacity-0 data-[starting-style]:[transition:none] data-[starting-style]:data-[front]:[scale:var(--glass-toast-from,0.8)] data-[ending-style]:opacity-0 motion-safe:data-[ending-style]:[scale:calc((1-(1-var(--glass-toast-open))*var(--glass-toast-index,var(--toast-index))*0.05)*var(--glass-toast-leave-scale,1.03))] data-[ending-style]:[transition:opacity_var(--glass-toast-leave,.15s)_ease-out,scale_var(--glass-toast-leave,.15s)_ease-out,translate_.3s_cubic-bezier(.32,.72,0,1)] data-[ending-style]:data-[swipe-direction=left]:[translate:-110%_var(--y)] data-[ending-style]:data-[swipe-direction=right]:[translate:110%_var(--y)] data-[ending-style]:data-[swipe-direction=up]:[translate:0_calc(var(--y)-100%)] data-[ending-style]:data-[swipe-direction=down]:[translate:0_calc(var(--y)+100%)] data-[swiping]:[transition:none] motion-reduce:[transition-property:opacity]! motion-reduce:[transition-delay:0s]!",yr="inline-flex h-8 shrink-0 cursor-pointer items-center justify-center rounded-full px-3.5 text-[13px] font-semibold whitespace-nowrap outline-none transition-[background-color,scale,opacity] duration-150 select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3291FF] active:scale-[0.97] motion-reduce:active:scale-100 data-[pending]:opacity-60",Is=N.createContext(null);function Zc(){const t=N.useRef(new Set),e=N.useRef(new WeakMap),a=N.useRef({running:!1,still:0,release:null});return N.useEffect(()=>()=>a.current.release?.(),[]),n=>{n&&t.current.add(n);const o=a.current;if(o.still=0,o.running)return;const s=Ua();s&&(o.running=!0,o.release=s.drive(r=>{let c=!1;for(const u of t.current){if(!u.isConnected){t.current.delete(u);continue}const i=u.getBoundingClientRect(),d=`${i.left.toFixed(2)}|${i.top.toFixed(2)}|${i.width.toFixed(2)}|${i.height.toFixed(2)}`;d!==e.current.get(u)&&(e.current.set(u,d),u.dispatchEvent(new Event("glass-measure")),c=!0)}return o.still=c?0:o.still+r,o.running=o.still<.25,o.running}))}}const Rs=new Set;function Jc(t,e){N.useEffect(()=>{const a={toaster:t,place:e};Rs.add(a);let n=new Set(t.toasts().map(s=>s.id));const o=t.subscribe(()=>{const s=t.toasts().map(c=>c.id),r=s.some(c=>!n.has(c));if(n=new Set(s),!!r)for(const c of Rs)c.place!==e&&c.toaster!==t&&c.toaster.toasts().length&&c.toaster.dismiss()});return()=>{o(),Rs.delete(a)}},[t,e])}function Nu({children:t,gather:e=!0,offset:a=16,title:n,labels:o,tint:s=Ic,blur:r=wr,optics:c,className:u="",side:i="top",align:d="end",expanded:p=!1,toaster:m,...g}){const M=Zc();Jc(m??Ys,`${i} ${d}`);const[$,R]=N.useState(!1),[T,x]=N.useState(null),[S,L]=N.useState(0),[v,W]=N.useState(0),K=p||$&&S>1,de=N.useRef({stack:0,count:1});N.useEffect(()=>{const q=T?.querySelector('[data-slot="toast-list"]');if(!T||!q)return;const Xe=()=>{const se=q.querySelectorAll(":scope > :not([data-ending-style])").length;L(q.children.length),W(se);const Ie=parseFloat(T.style.getPropertyValue("--toast-stack-height"));se>1&&Ie>0&&Number(T.style.getPropertyValue("--toast-count"))===se&&(de.current={stack:Ie,count:se})};Xe();const Me=new MutationObserver(Xe);return Me.observe(q,{childList:!0,subtree:!0,attributes:!0,attributeFilter:["data-ending-style"]}),Me.observe(T,{attributes:!0,attributeFilter:["style"]}),()=>Me.disconnect()},[T]),N.useEffect(()=>{S<2&&R(!1)},[S]);const[ne,pe]=N.useState(!1);N.useEffect(()=>{if(S>1)return pe(!0);const q=window.setTimeout(()=>pe(!1),320);return()=>clearTimeout(q)},[S]);const b=N.useMemo(()=>({tint:s,blur:r,side:i,gather:e,moved:M,seen:x,optics:{...Uc,...c,dark:{...Wc,...c?.borderColor?{borderColor:c.borderColor}:null,...c?.borderAlpha!==void 0?{borderAlpha:c.borderAlpha}:null,...c?.dark}}}),[s,r,i,e,c]),D=N.useRef({x:0,y:0}),k=q=>{K||S<2||q.target.closest("button, a, input, textarea, select")||Math.hypot(q.clientX-D.current.x,q.clientY-D.current.y)>6||R(!0)},P=q=>{!K&&S>1&&q.target.matches(":focus-visible")&&R(!0)},_=K&&S>1,oe=_&&v>1,B=i==="bottom"?oe?`calc(-1 * (var(--toast-stack-height, 0px) + (var(--toast-count, 1) - 1) * ${Ts}px + ${Jo-Ps}px))`:`${-(de.current.stack+(de.current.count-1)*Ts+Jo-Ps)}px`:void 0,j=`${Math.max(0,a)}px`,Y={inset:"auto",[i]:i==="top"?`calc(env(safe-area-inset-top, 0px) + ${j})`:`calc(var(--keyboard-inset, 0px) + env(safe-area-inset-bottom, 0px) + ${j})`,...d==="center"?{left:"50%",translate:"-50% 0"}:d==="start"?{insetInlineStart:`calc(env(safe-area-inset-left, 0px) + ${j})`}:{insetInlineEnd:`calc(env(safe-area-inset-right, 0px) + ${j})`},"--glass-toast-gap":`${Ts}px`,"--glass-toast-open":K?1:0,"--glass-toast-head":_?`${Jo}px`:"0px","--glass-toast-behind":K?"visible":"hidden","--glass-toast-tint":`${Math.min(1,Math.max(0,s))*100}%`,"--glass-toast-blur":`${Math.max(0,r)}px`};return w.jsxs(Is.Provider,{value:b,children:[w.jsx(Ir,{"data-glass-skip":"","data-listed":K?"":void 0,toaster:m,side:i,align:d,expanded:K,style:Y,onPointerDown:q=>D.current={x:q.clientX,y:q.clientY},onClick:k,onFocus:P,className:`group/toaster m-0 h-(--toast-front-height) [contain:layout] [-webkit-tap-highlight-color:transparent] [interpolate-size:numeric-only] w-[min(22.5rem,calc(100vw-2rem))] overflow-visible border-0 bg-transparent p-0 text-inherit data-[listed]:h-[calc(var(--toast-stack-height)+(var(--toast-count)-1)*var(--glass-toast-gap)+var(--glass-toast-head))] ${u}`,...g,children:t??(q=>w.jsxs(eu,{children:[w.jsxs("div",{className:"flex min-w-0 flex-1 flex-col gap-0.5 py-0.5",children:[w.jsx(Er,{}),w.jsx(Tr,{})]}),q.cancel&&w.jsx(au,{action:q.cancel.onCancel,children:q.cancel.label}),w.jsx(Sr,{})]}))}),T&&(S>1||ne)&&Xn.createPortal(w.jsx(Qc,{shown:oe,side:i,lift:B,title:n,less:p?void 0:o?.less??"Show less",clear:o?.clear??"Clear",moved:M,onLess:()=>R(!1),onClear:()=>(m??Ys).dismiss()}),T)]})}const Mr=N.createContext(!1);function Nn({word:t,at:e,children:a}){return w.jsx(er,{word:t,shown:N.useContext(Mr)===(e==="reach"),children:a})}function Qc({shown:t,side:e,lift:a,title:n,less:o,clear:s,moved:r,onLess:c,onClear:u}){const i=N.useRef(null),p=N.useContext(Is)?.blur??wr,m=Math.max(0,_a.x),[g,M]=N.useState({left:0,right:0});N.useLayoutEffect(()=>{const v=i.current;if(!v)return;const W=()=>{const K=v.getBoundingClientRect(),de=Math.max(0,Math.ceil(m-K.left)),ne=Math.max(0,Math.ceil(m-(document.documentElement.clientWidth-K.right)));M(pe=>pe.left===de&&pe.right===ne?pe:{left:de,right:ne})};return W(),window.addEventListener("resize",W),()=>window.removeEventListener("resize",W)},[m]);const $=Gc(p,g),[R,T]=N.useState(!1);N.useEffect(()=>{const v=i.current;if(!v)return;const W=()=>v.querySelectorAll("[data-glass-host]").forEach(r);return W(),v.addEventListener("transitionrun",W),()=>v.removeEventListener("transitionrun",W)},[r]),N.useEffect(()=>{t||T(!1)},[t]);const x={viewBox:"0 0 24 24",fill:"none",stroke:"currentColor",strokeWidth:2.5,strokeLinecap:"round",strokeLinejoin:"round","aria-hidden":!0,className:"pointer-events-none size-3"},S=`gap-0! transition-[padding] ${Lo}`,L=`transition-opacity duration-300 ease-out ${t?"opacity-100":"opacity-0"}`;return w.jsxs("div",{ref:i,inert:!t,className:`absolute inset-x-0 h-11 transition-[translate] duration-300 ease-out motion-reduce:transition-none ${e==="top"?"top-0":"bottom-0"} ${t?"":`pointer-events-none ${a?"":"translate-y-2"}`}`,style:a?{translate:`0 calc(${a} + ${t?0:8}px)`}:void 0,children:[w.jsx("span",{"aria-hidden":!0,className:"pointer-events-none absolute",style:{top:-50,bottom:-40,left:g.left-m,right:g.right-m},children:$.map((v,W)=>w.jsx("span",{className:`absolute inset-0 ${L}`,style:{backdropFilter:v.blur,WebkitBackdropFilter:v.blur,maskImage:v.mask,WebkitMaskImage:v.mask,maskComposite:"intersect",WebkitMaskComposite:"source-in"}},W))}),w.jsxs("div",{className:`relative flex h-full items-center gap-2 pr-1.5 pl-4 group-has-[[data-glass-toast][data-glass-tone=dark]]/toaster:text-white group-has-[[data-glass-toast][data-glass-tone=light]]/toaster:text-neutral-900 ${L}`,children:[w.jsx("span",{className:"min-w-0 flex-1 truncate text-[15px] font-semibold",children:n}),w.jsxs(Mr.Provider,{value:R,children:[o!==void 0&&w.jsx(fn,{size:"sm",tint:1,pull:!1,"aria-label":o,onClick:c,className:`${S} ${R?"px-2.5!":"px-3.5!"}`,children:w.jsx(Nn,{word:o,at:"rest",children:w.jsx("svg",{...x,children:w.jsx("path",{d:e==="top"?"M6 15l6-6 6 6":"M6 9l6 6 6-6"})})})}),w.jsx(fn,{size:"sm",tint:1,pull:!1,"aria-label":s,onClick:u,onPointerEnter:()=>T(!0),onPointerLeave:()=>T(!1),onFocus:v=>v.target.matches(":focus-visible")&&T(!0),onBlur:()=>T(!1),className:`${S} ${R?"px-3.5!":"px-2.5!"}`,children:w.jsx(Nn,{word:s,at:"reach",children:w.jsx("svg",{...x,children:w.jsx("path",{d:"M6 6l12 12M18 6L6 18"})})})})]})]})]})}function eu({children:t,icon:e,className:a="",...n}){const o=N.useContext(Is);if(!o)throw new Error("GlassToast must be used inside <GlassToaster>.");const s=N.useRef(null),[r,c]=N.useState(!0),{side:u,gather:i,moved:d,seen:p}=o;N.useEffect(()=>{const g=s.current?.parentElement;if(!g)return;d(g);const M=()=>d(g),$=pe=>pe.buttons&&d(g);g.addEventListener("transitionrun",M),g.addEventListener("pointerdown",M),g.addEventListener("pointermove",$);const R=g.closest('[data-slot="toast-region"]');let T={index:"",offset:"",count:"",stack:""},x=0;const S=()=>{x=0,!g.hasAttribute("data-ending-style")&&(T={index:g.style.getPropertyValue("--toast-index"),offset:g.style.getPropertyValue("--toast-offset"),count:R?.style.getPropertyValue("--toast-count")??"",stack:R?.style.getPropertyValue("--toast-stack-height")??""})},L=new MutationObserver(()=>{if(!g.hasAttribute("data-ending-style"))return void(x||=requestAnimationFrame(S));!T.index||g.style.getPropertyValue("--glass-toast-index")||(g.style.setProperty("--glass-toast-index",T.index),g.style.setProperty("--glass-toast-offset",T.offset||"0px"),T.count&&g.style.setProperty("--glass-toast-count",T.count),T.stack&&g.style.setProperty("--glass-toast-stack",T.stack))});L.observe(g,{attributes:!0,attributeFilter:["style","data-ending-style"]}),R&&L.observe(R,{attributes:!0,attributeFilter:["style"]}),S(),R&&p(R);const v=i&&!!R&&g.hasAttribute("data-front")&&!g.hasAttribute("data-ending-style")&&or(),W=window.setTimeout(()=>{if(!v||!R||!g.isConnected||g.hasAttribute("data-ending-style"))return;const pe=R.getBoundingClientRect(),b=g.offsetHeight,D=Math.max(0,(Number(R.style.getPropertyValue("--toast-count"))||1)-1),k=u==="top"?pe.top+b/2:R.hasAttribute("data-listed")?pe.top+Jo+b/2:pe.bottom-D*10-b/2;Vi({x:pe.left+pe.width/2,y:k},{skip:P=>P===R,haze:Vo.haze})},zn),K=v?zn+Math.round(Ot.in*Vo.wait):0,de=Hc(Vo);g.style.setProperty("--glass-toast-wait",`${K}ms`),g.style.setProperty("--glass-toast-from",String(Vo.from)),g.style.setProperty("--glass-toast-time",`${de.time.toFixed(3)}s`),g.style.setProperty("--glass-toast-spring",de.easing),g.style.setProperty("--glass-toast-leave",`${Ss.time}s`),g.style.setProperty("--glass-toast-leave-blur",`${Ss.blur}px`),g.style.setProperty("--glass-toast-leave-scale",String(Ss.scale));const ne=window.setTimeout(()=>c(!1),K+de.time*1e3+50);return()=>{clearTimeout(ne),clearTimeout(W),cancelAnimationFrame(x),L.disconnect(),g.removeEventListener("transitionrun",M),g.removeEventListener("pointerdown",M),g.removeEventListener("pointermove",$)}},[]);const m=/(^|\s)!?rounded-/.test(a)?"":"rounded-[22px]";return w.jsxs(Ur,{"data-glass-host":"","data-glass-toast":"","data-arriving":r?"":void 0,className:`group/toast ${u==="top"?Yc:Vc} ${qc} ${Kc} ${m} ${jc} text-sm outline-none select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3291FF] ${a}`,...n,children:[w.jsx(Do,{material:"clear",tint:o.tint,blur:o.blur,swell:!1,slack:Xc,optics:o.optics}),w.jsx("span",{"aria-hidden":!0,className:"pointer-events-none absolute inset-0 rounded-[inherit] shadow-[0_10px_30px_rgb(0_0_0/0.1)]",style:{zIndex:-2}}),w.jsx("div",{ref:s,className:"flex h-full items-center gap-3 overflow-hidden rounded-[inherit] py-3 pr-3 pl-4 transition-opacity duration-200 group-[:not([data-front])]/toast:opacity-(--glass-toast-open) group-[:not([data-front])]/toast:[transition-delay:calc((1-var(--glass-toast-open))*300ms)] motion-safe:group-data-[ending-style]/toast:[filter:blur(var(--glass-toast-leave-blur,10px))] motion-safe:group-data-[ending-style]/toast:[transition:filter_var(--glass-toast-leave,.15s)_linear(0.2,0.55,0.8,0.93,1)]",children:w.jsx(tu,{icon:e,children:t})}),w.jsx(ou,{})]})}function tu({icon:t,children:e}){return w.jsxs(w.Fragment,{children:[t===void 0?w.jsx(su,{}):t,e??w.jsxs(w.Fragment,{children:[w.jsxs("div",{className:"flex min-w-0 flex-1 flex-col gap-0.5 py-0.5",children:[w.jsx(Er,{}),w.jsx(Tr,{})]}),w.jsx(Sr,{})]})]})}function Er({className:t="",...e}){return w.jsx(Wr,{className:`leading-snug font-semibold ${t}`,...e})}function Tr({className:t="",...e}){return w.jsx(Xr,{className:`leading-snug opacity-70 ${t}`,...e})}function Sr({className:t="",...e}){return w.jsx(Gr,{"data-glass-pick":"",className:`${yr} bg-current/10 hover:bg-current/15 ${t}`,...e})}function au({className:t="",...e}){return w.jsx(Gn,{"data-glass-pick":"",className:`${yr} -mx-1.5 px-2.5 opacity-70 hover:opacity-100 ${t}`,...e})}function ou(){return w.jsx(Gn,{"aria-label":"Close",className:"absolute -top-1.5 -left-1.5 z-[1] grid size-5.5 cursor-pointer place-items-center rounded-full bg-white text-neutral-600 opacity-0 shadow-[0_0_0_0.5px_rgb(0_0_0/0.12),0_2px_6px_rgb(0_0_0/0.12)] outline-none transition-[opacity,scale] duration-150 group-hover/toast:opacity-100 group-focus-visible/toast:opacity-100 group-has-[:focus-visible]/toast:opacity-100 hover:text-neutral-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3291FF] active:scale-[0.92] motion-reduce:active:scale-100 group-[:not([data-front])]/toast:[visibility:var(--glass-toast-behind)] group-data-[ending-style]/toast:invisible! group-data-[glass-tone=dark]/toast:bg-neutral-800 group-data-[glass-tone=dark]/toast:text-neutral-300 group-data-[glass-tone=dark]/toast:shadow-[0_0_0_0.5px_rgb(255_255_255/0.2),0_2px_6px_rgb(0_0_0/0.3)] group-data-[glass-tone=dark]/toast:hover:text-white [@media(hover:none)]:opacity-100",children:w.jsx("svg",{"aria-hidden":!0,viewBox:"0 0 24 24",fill:"none",stroke:"currentColor",strokeWidth:2.75,strokeLinecap:"round",className:"pointer-events-none size-2.5",children:w.jsx("path",{d:"M6 6l12 12M18 6L6 18"})})})}function su(){const t="hidden size-5 shrink-0",e={viewBox:"0 0 24 24",fill:"none",stroke:"currentColor",strokeWidth:2,strokeLinecap:"round",strokeLinejoin:"round","aria-hidden":!0};return w.jsxs(w.Fragment,{children:[w.jsxs("svg",{...e,className:`${t} group-data-[type=success]/toast:block`,children:[w.jsx("circle",{cx:"12",cy:"12",r:"9",opacity:"0.35"}),w.jsx("path",{"data-glass-draw":"",d:"M8 12.5l2.75 2.75L16 9.5"})]}),w.jsxs("svg",{...e,className:`${t} group-data-[type=info]/toast:block`,children:[w.jsx("circle",{cx:"12",cy:"12",r:"9",opacity:"0.35"}),w.jsx("path",{d:"M12 11v5.5M12 7.75v.01"})]}),w.jsxs("svg",{...e,className:`${t} group-data-[type=warning]/toast:block`,children:[w.jsx("path",{d:"M12 4.5l8.5 14.5h-17z",opacity:"0.35"}),w.jsx("path",{d:"M12 10.5v3.75M12 16.9v.01"})]}),w.jsxs("svg",{...e,className:`${t} group-data-[type=error]/toast:block`,children:[w.jsx("circle",{cx:"12",cy:"12",r:"9",opacity:"0.35"}),w.jsx("path",{d:"M9 9l6 6M15 9l-6 6"})]}),w.jsxs("svg",{...e,"data-glass-spin":"",className:`${t} group-data-[type=loading]/toast:block`,children:[w.jsx("circle",{cx:"12",cy:"12",r:"9",opacity:"0.2"}),w.jsx("path",{d:"M21 12a9 9 0 0 0-9-9"})]})]})}function ss(t,e,a,n,o,s){const r=Math.max(0,Math.min(s,n/2,o/2));t.beginPath(),t.roundRect(e,a,Math.max(n,0),Math.max(o,0),r)}function nu(t,e){const{x:a,y:n,length:o,height:s,fillEnd:r}=e;ss(t,a,n-s/2,o,s,s/2),t.fillStyle=e.track,t.fill();const c=Math.max(a+s,r);r<=a||(e.fillOpacity??1)<=0||(t.save(),t.globalAlpha=e.fillOpacity??1,ss(t,a,n-s/2,c-a,s,s/2),t.fillStyle=e.accent,t.fill(),t.restore())}function Rr(t,e){return{...t,refraction:t.refraction*e,restRefraction:t.restRefraction*e,bevelWidth:t.bevelWidth*e,shadowSoftness:t.shadowSoftness*e,shadowOffset:t.shadowOffset*e}}function Po(t,e,a,n,o){const s=t.x-e;if(n>.9995){const c=t.v+a*s,u=Math.exp(-a*o);t.x=e+(s+c*o)*u,t.v=(t.v-a*c*o)*u}else{const c=a*Math.sqrt(1-n*n),u=(t.v+n*a*s)/c,i=Math.exp(-n*a*o),d=Math.cos(c*o),p=Math.sin(c*o),m=(s*d+u*p)*i;t.x=e+m,t.v=i*c*(u*d-s*p)-n*a*m}const r=Math.abs(t.x-e)<5e-4*Math.max(1,Math.abs(e))&&Math.abs(t.v)<.005;return r&&(t.x=e,t.v=0),!r}const ns={omega:16,zeta:.6},Ra=(t,e,a)=>t+(e-t)*a,rs=t=>Math.max(0,Math.min(1,t)),Us={refraction:37,restRefraction:6,bevelWidth:62,cornerRadius:126,magnification:0,dispersion:.12,blurCenter:.35,blurEdge:2.2,frostBlur:4,rimIntensity:.55,topReflection:.3,innerShading:.1,causticStrength:.08,shadowOpacity:.12,shadowSoftness:34,shadowOffset:22};function kr(t,e,a,n,o=Us){const s=Math.max(-.12,Math.min(1.15,t)),r=rs(t),c=Ra(e.w/2,a.w/2,s),u=Ra(e.h/2,a.h/2,s),i=n*(1-r),d=1-i;return{hx:c,hy:u,radius:Math.min(Ra(e.h/2,o.cornerRadius,r),Math.min(c,u)-1),bevel:Math.max(Ra(e.h*.42,o.bevelWidth,r),2),refract:Ra(o.restRefraction,o.refraction,r)*Ra(.06,1,d),mag:o.magnification*r,disp:o.dispersion*d,blurCenter:Ra(o.blurCenter,o.frostBlur,i),blurEdge:Ra(o.blurEdge,o.frostBlur,i),frost:i,rim:o.rimIntensity*Ra(.04,1,d),caustic:o.causticStrength*d,inner:o.innerShading*d,topRefl:o.topReflection*d,shadowOpacity:o.shadowOpacity*Ra(.55,1,r)*d,shadowSoftness:o.shadowSoftness*Ra(.6,1,r),shadowOffset:o.shadowOffset*Ra(.5,1,r)}}function Cr(t){const e=N.useRef(null),a=N.useRef(t);a.current=t;const n=N.useRef(null);N.useEffect(()=>{const r=e.current;if(!r)return;let c=!1;return Hr(async()=>{const{getGlassRuntime:u}=await Promise.resolve().then(()=>Fu);return{getGlassRuntime:u}},void 0).then(({getGlassRuntime:u})=>u()).then(u=>u.createView(r,()=>a.current)).then(u=>{c?u.dispose():n.current=u}).catch(u=>console.warn("Liquid glass renderer unavailable",u)),()=>{c=!0,n.current?.dispose(),n.current=null}},[]),N.useEffect(()=>{n.current?.invalidate()});const o=N.useCallback(()=>n.current?.invalidate(),[]),s=N.useCallback(()=>n.current?.stats()??{renders:0,ms:0},[]);return{canvasRef:e,invalidate:o,stats:s}}function Ar(t,e){const[a,n]=N.useState(t);return N.useEffect(()=>n(t),[t]),[a,s=>{n(s),e?.(s)}]}const Fr="focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3291FF]",ka={w:137,h:60},ao={w:81,h:51},$n=(ka.h-ao.h)/2,Ba={x:60,top:50,bottom:130},ru={sm:22,md:28,lg:36},ks={speed:.11,window:80};function $u({checked:t=!1,onChange:e,label:a="Notifications",description:n,theme:o,color:s,size:r="md",labelSide:c="right",disabled:u=!1,name:i,lensScale:d=1.55,refraction:p=26,knobBounce:m=.3}){const g=N.useId(),[M,$]=Ar(t,e),R=ru[r]/ka.h,T=ka.w*R,x=ka.h*R,S=ka.w-ao.w-$n*2,L=N.useRef({pos:{x:M?1:0,v:0},press:{x:0,v:0},pressed:!1,dragPos:null}),v=N.useRef(null),W=N.useRef(!1),{canvasRef:K}=Cr({width:(ka.w+Ba.x*2)*R,height:(ka.h+Ba.top+Ba.bottom)*R,unit:R,cursorLight:!0,step(k,P){const _=L.current,oe=_.dragPos??(M?1:0);if(P)return _.pos={x:oe,v:0},_.press={x:_.pressed?1:0,v:0},!1;const B=_.dragPos===null&&Math.abs(_.pos.x-oe)>.08,j=_.dragPos!==null?Po(_.pos,oe,40,1,k):Po(_.pos,oe,15,1-m,k),Y=Po(_.press,_.pressed||B?1:0,ns.omega,ns.zeta,k);return j||Y},draw(k,P,_){const oe=L.current;nu(k,{x:Ba.x*R,y:(Ba.top+ka.h/2)*R,length:T,height:x,fillEnd:(Ba.x+ka.w)*R,track:_.track,accent:s??_.accent,fillOpacity:rs(oe.pos.x)});const B=ao.h*d/120,j={...Rr(Us,B),refraction:p,cornerRadius:999};return{...kr(oe.press.x,ao,{w:ao.w*d,h:ao.h*d},1,j),x:Ba.x+$n+ao.w/2+oe.pos.x*S,y:Ba.top+ka.h/2,stretchX:1,stretchY:1,shiftX:0,frostCenter:"#ffffff",frostEdge:"#e9ebef"}}}),de=k=>k.clientX-k.currentTarget.getBoundingClientRect().left,ne=k=>{u||k.button!==0||v.current||(k.currentTarget.setPointerCapture(k.pointerId),L.current.pressed=!0,v.current={id:k.pointerId,startX:de(k),startPos:M?1:0,moved:!1,trail:[{x:de(k),t:k.timeStamp}]})},pe=k=>{const P=v.current;if(!P||k.pointerId!==P.id)return;for(P.trail.push({x:de(k),t:k.timeStamp});P.trail.length>2&&k.timeStamp-P.trail[0].t>ks.window;)P.trail.shift();const _=de(k)-P.startX;!P.moved&&Math.abs(_)<3||(P.moved=!0,L.current.dragPos=rs(P.startPos+_/(S*R)))},b=k=>{const P=v.current;if(P&&k.pointerId!==P.id)return;v.current=null;const _=L.current;if(_.pressed=!1,!P)return;if(k.type==="pointercancel"){_.dragPos=null;return}const oe=P.trail[0],B=k.timeStamp-oe.t,j=B>0&&B<=ks.window*2?(de(k)-oe.x)/B:0,Y=P.moved?Math.abs(j)>=ks.speed?j>0:(_.dragPos??0)>.5:!M;_.dragPos=null,W.current=!0,$(Y)},D=w.jsx(jr,{id:g,checked:M,onCheckedChange:(k,P)=>{if(!W.current)return $(k);W.current=!1,P.cancel()},disabled:u,name:i,onPointerDown:ne,onPointerMove:pe,onPointerUp:b,onPointerCancel:b,className:`relative shrink-0 cursor-pointer touch-none rounded-full disabled:cursor-not-allowed disabled:opacity-40 ${Fr}`,style:{width:T,height:x},children:w.jsx("canvas",{ref:K,"aria-hidden":"true",className:"pointer-events-none absolute",style:{left:-60*R,top:-50*R,width:(ka.w+Ba.x*2)*R,height:(ka.h+Ba.top+Ba.bottom)*R}})});return a?w.jsxs("div",{"data-theme":o,className:`inline-flex items-center gap-3 ${c==="left"?"flex-row-reverse":""}`,children:[D,w.jsxs("label",{htmlFor:g,className:"relative flex cursor-pointer flex-col select-none",children:[w.jsx("span",{className:"text-[13px] font-medium text-neutral-900 dark:text-white",children:a}),n&&w.jsx("span",{className:"text-[12px] text-neutral-500",children:n})]})]}):w.jsx("span",{"data-theme":o,className:"inline-flex",children:D})}const iu=.3,lu=.6,cu=10.25,uu={borderColor:"#000000",borderAlpha:.08,borderWidth:.3,frostMix:.89,frostEdge:1.15,bendDepth:.7,bendCurve:12},du={tintColor:"#000000",borderColor:"#ffffff",borderAlpha:.79},hu="[transition:opacity_.2s_ease-out,scale_.6s_linear(0,0.094,0.303,0.54,0.752,0.914,1.02,1.076,1.094,1.089,1.07,1.048,1.027,1.011,1,0.993,0.991,0.991,0.993,0.995,1)] data-[starting-style]:scale-[0.92] data-[starting-style]:opacity-0 data-[ending-style]:scale-[0.97] data-[ending-style]:opacity-0 data-[ending-style]:[transition:opacity_.15s_cubic-bezier(0.23,1,0.32,1),scale_.15s_cubic-bezier(0.23,1,0.32,1)] motion-reduce:scale-100!",fu="flex-col gap-4 rounded-[38px] px-[22px] pt-[23px] pb-3.5",pu={dialog:"w-[min(28rem,calc(100%-2rem))]",alert:"w-[min(20rem,calc(100%-2rem))]"},mu="inline-flex h-12 cursor-pointer items-center justify-center gap-2 rounded-full px-5 text-[15px] font-semibold whitespace-nowrap outline-none transition-[background-color,scale] duration-150 select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3291FF] active:scale-[0.97] motion-reduce:active:scale-100 disabled:cursor-not-allowed disabled:opacity-40 data-[pending]:opacity-60 [&_svg]:size-4 [&_svg]:shrink-0",gu={quiet:"bg-current/10 hover:bg-current/15",solid:"bg-[#0088ff] text-white hover:brightness-95 group-data-[glass-tone=dark]/glass:bg-[#0091ff] group-data-[glass-tone=dark]/glass:hover:brightness-110",destructive:"bg-neutral-900/10 text-[#ff383c] hover:bg-neutral-900/15 group-data-[glass-tone=dark]/glass:bg-white/10 group-data-[glass-tone=dark]/glass:text-[#ff4245] group-data-[glass-tone=dark]/glass:hover:bg-white/15"},xu={Trigger:Jr,Backdrop:Zr,Content:Kr,Title:Vr,Description:Yr,Close:qr},Lr={Trigger:ni,Backdrop:si,Content:oi,Title:ai,Description:ti,Close:ei},zo=N.createContext(xu),Pr=N.createContext(!0);function Ou(t){if(t.alert){const{alert:s,children:r,...c}=t;return w.jsx(Qr,{...c,children:w.jsx(zo.Provider,{value:Lr,children:r})})}const{alert:e,children:a,modal:n=!0,...o}=t;return w.jsx(ri,{modal:n,...o,children:w.jsx(Pr.Provider,{value:n,children:a})})}function Iu({children:t,className:e="",dim:a=iu,tint:n=lu,blur:o=cu,optics:s,inline:r=!1,onKeyDown:c,...u}){const i=N.useContext(Pr),d=N.useContext(zo),{Backdrop:p,Content:m}=d,g=N.useMemo(()=>({...uu,...s,dark:{...du,...s?.borderColor?{borderColor:s.borderColor}:null,...s?.borderAlpha!==void 0?{borderAlpha:s.borderAlpha}:null,...s?.dark}}),[s]),M=r?"absolute z-50":"fixed",$=r?"max-h-[calc(100%-2rem)]":"max-h-[calc(100dvh-2rem)]";return w.jsxs(w.Fragment,{children:[i!==!1&&a>0&&w.jsx(p,{"data-glass-skip":"",className:`${M} inset-0 m-0 size-auto border-0 bg-black/(--glass-dialog-dim) p-0 transition-opacity duration-200 ease-out data-[ending-style]:opacity-0 data-[ending-style]:duration-150 data-[starting-style]:opacity-0`,style:{"--glass-dialog-dim":`${Math.min(1,a)*100}%`}}),w.jsxs(m,{"data-glass-skip":"",inline:r,onKeyDown:R=>{R.metaKey&&R.key==="."&&(R.preventDefault(),R.currentTarget.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape",code:"Escape",bubbles:!0,cancelable:!0}))),c?.(R)},render:w.jsx(cc,{tint:n,blur:o,optics:g,className:`group/glass ${M} inset-0 m-auto flex h-fit ${$} ${pu[d===Lr?"alert":"dialog"]} ${fu} overflow-visible! text-[15px] outline-none ${hu} ${e}`}),...u,children:[w.jsx("span",{"aria-hidden":!0,className:"pointer-events-none absolute inset-0 -z-[3] rounded-[inherit] shadow-[0_28px_70px_rgb(0_0_0/0.16)]"}),t]})]})}function Uu({className:t="",...e}){const{Title:a}=N.useContext(zo);return w.jsx(a,{className:`text-[17px] leading-[22px] font-semibold text-pretty ${t}`,...e})}function Wu({className:t="",...e}){const{Description:a}=N.useContext(zo);return w.jsx(a,{className:`-mt-2.5 text-[15px] leading-5 text-pretty opacity-70 ${t}`,...e})}function Xu({className:t="",stack:e,children:a,...n}){const s=e??N.Children.toArray(a).length>2?"flex-col-reverse":"flex-wrap-reverse *:grow *:basis-[calc(50%-5px)]";return w.jsx("div",{className:`-mx-2 mt-2.5 flex gap-2.5 ${s} ${t}`,...n,children:a})}function Gu({variant:t="quiet",className:e="",type:a,action:n,...o}){const{Close:s}=N.useContext(zo),r=`${mu} ${gu[t]} ${e}`;return a==="submit"?w.jsx("button",{"data-glass-pick":"",type:"submit",className:r,...o}):w.jsx(s,{"data-glass-pick":"",action:n,className:r,...o})}const vu={sm:18,md:22,lg:28},Ta=100,eo={x:40,top:40,bottom:120},po=1.2,bu=.55;function wu({box:t,radius:e,on:a,pressed:n,swell:o,color:s,drawMark:r}){const c=t/Ta,u=N.useRef({fill:{x:a?1:0,v:0},press:{x:0,v:0}}),i={width:(Ta+eo.x*2)*c,height:(Ta+eo.top+eo.bottom)*c},{canvasRef:d}=Cr({...i,unit:c,cursorLight:!0,step(m,g){const M=u.current;if(g)return M.fill={x:a?1:0,v:0},M.press={x:n()?1:0,v:0},!1;const $=Po(M.fill,a?1:0,18,1,m),R=Po(M.press,n()?1:0,ns.omega,ns.zeta,m);return $||R},draw(m,g,M){const $=u.current,R=eo.x*c,T=eo.top*c,x=e/Ta*t;ss(m,R,T,t,t,x),m.fillStyle=M.well,m.fill();const S=rs($.fill.x);S>0&&(m.save(),m.globalAlpha=S,ss(m,R,T,t,t,x),m.fillStyle=s??M.accent,m.fill(),r(m,S,R+t/2,T+t/2,t,M),m.restore());const L=Rr(Us,Ta*po*o/120),v={...L,restRefraction:L.refraction*bu,cornerRadius:e*po*o},W=kr($.press.x,{w:Ta*po,h:Ta*po},{w:Ta*po*o,h:Ta*po*o},0,v);return W.radius=e*(W.hy/(Ta/2)),{...W,x:eo.x+Ta/2,y:eo.top+Ta/2,stretchX:1,stretchY:1,shiftX:0}}});return w.jsx("canvas",{ref:d,"aria-hidden":"true",className:"pointer-events-none absolute",style:{left:-40*c,top:-40*c,...i}})}function Hu({checked:t=!0,onChange:e,label:a="Remember this device",description:n,theme:o,color:s,shape:r="rounded",size:c="md",disabled:u=!1,name:i,swell:d=1.18}){const p=N.useId(),[m,g]=Ar(t,e),M=vu[c],$=N.useRef(!1),R=wu({box:M,radius:r==="circle"?Ta/2:30,on:m,pressed:()=>$.current,swell:d,color:s,drawMark(T,x,S,L,v){if(x<=.02)return;const W=[[-.27,.02],[-.08,.2],[.29,-.2]].map(([ne,pe])=>[S+ne*v,L+pe*v]),K=Math.hypot(W[1][0]-W[0][0],W[1][1]-W[0][1]),de=Math.hypot(W[2][0]-W[1][0],W[2][1]-W[1][1]);T.save(),T.strokeStyle="#ffffff",T.lineWidth=v*.13,T.lineCap="round",T.lineJoin="round",T.setLineDash([K+de,K+de]),T.lineDashOffset=(K+de)*(1-x),T.beginPath(),T.moveTo(W[0][0],W[0][1]),T.lineTo(W[1][0],W[1][1]),T.lineTo(W[2][0],W[2][1]),T.stroke(),T.restore()}});return w.jsxs("div",{"data-theme":o,className:"inline-flex items-start gap-3",children:[w.jsx(ii,{id:p,checked:m,onCheckedChange:T=>g(T===!0),disabled:u,name:i,onPointerDown:()=>$.current=!0,onPointerUp:()=>$.current=!1,onPointerLeave:()=>$.current=!1,onPointerCancel:()=>$.current=!1,className:`relative shrink-0 cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 ${Fr}`,style:{width:M,height:M,borderRadius:r==="circle"?M/2:M*.3},children:R}),a&&w.jsxs("label",{htmlFor:p,className:"relative flex cursor-pointer flex-col justify-center select-none",style:{minHeight:M},children:[w.jsx("span",{className:"text-[13px] leading-5 font-medium text-neutral-900 dark:text-white",children:a}),n&&w.jsx("span",{className:"text-[12px] text-neutral-500",children:n})]})]})}const Ws=N.createContext(void 0);function ju({children:t,over:e,from:a="top",tempo:n,...o}){const s=Fc({opening:e?"morph":"stretch",from:a,tempo:n});return w.jsx(li,{...o,children:w.jsx(Ws.Provider,{value:e,children:w.jsx(is.Provider,{value:s,children:t})})})}function qu({children:t,asChild:e=!1,className:a="",...n}){const o=N.useContext(is),s=N.useContext(Ws);return e||!o?w.jsx(Vs,{render:N.Children.only(t),...n}):w.jsxs(Vs,{"data-glass-host":"",className:`inline-flex h-10 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full border border-black/10 bg-white/60 px-5 text-sm font-semibold whitespace-nowrap text-neutral-900 outline-none select-none focus-visible:ring-2 focus-visible:ring-[#3291FF] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40 dark:border-white/15 dark:bg-white/10 dark:text-white data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-neutral-900 [&_svg]:size-4 [&_svg]:shrink-0 ${a}`,...n,children:[w.jsx(br,{popup:o}),w.jsx("span",{className:"inline-flex items-center gap-[inherit]",children:s?Ac(t):t})]})}function Yu({children:t,className:e="",sideOffset:a,align:n="center",...o}){const s=N.useContext(is),r=N.useContext(Ws),c=r==="center";return w.jsxs(ci,{"data-glass-popup":"","data-glass-skip":"",sideOffset:a??(r?0:12),align:n,className:`group/glass min-w-44 rounded-3xl p-1.5 text-[15px] text-neutral-900 outline-none data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-neutral-900 ${r&&a===void 0?c?Sc:Rc:""} ${e}`,...o,...c?{side:"bottom"}:null,children:[s&&w.jsx(kc,{popup:s}),w.jsx("div",{"data-glass-list":"",className:"flex flex-col",children:N.Children.toArray(t).map((u,i)=>N.isValidElement(u)?N.cloneElement(u,{style:{"--glass-i":i,...u.props.style}}):u)})]})}function Vu({className:t="",...e}){return w.jsx(ui,{className:`relative flex h-10 cursor-pointer items-center gap-2.5 rounded-2xl px-3.5 font-medium whitespace-nowrap outline-none select-none data-[disabled]:cursor-not-allowed data-[highlighted]:bg-current/10 data-[destructive]:text-red-600 group-data-[glass-tone=dark]/glass:data-[destructive]:text-red-400 [&_svg]:size-4 [&_svg]:shrink-0 ${t}`,...e})}function Ku({className:t="",style:e}){return w.jsx(di,{"data-glass-item":"",style:e,className:`mx-3.5 my-1 h-px shrink-0 bg-current/15 ${t}`})}const yu={light:{surface:"#dedfe2",track:"#c6c5c9",accent:"#3291FF",accentDeep:"#02458f",frostCenter:"#f9fafc",frostEdge:"#e2e4e9",text:"#1d1d1f",textMuted:"#6e6e75",well:"rgba(0, 0, 0, 0.055)"},dark:{surface:"#17181c",track:"#34353b",accent:"#3291FF",accentDeep:"#02458f",frostCenter:"#2a2c31",frostEdge:"#1c1d21",text:"#f5f5f7",textMuted:"#8d8d95",well:"rgba(255, 255, 255, 0.06)"}};function Mu(t){const e=t.replace("#",""),a=parseInt(e.length===3?e.replace(/./g,"$&$&"):e.slice(0,6),16);return[(a>>16&255)/255,(a>>8&255)/255,(a&255)/255]}const Eu=2.27;function Tu(){return{size:[1,1],unit:1,devicePx:1,blurShift:0,center:[0,0],half:[1,1],radius:1,bevel:1,refract:0,mag:0,disp:0,blurC:.35,blurE:2.2,frost:0,rim:.55,caustic:.08,inner:.1,topRefl:.3,shOp:.12,shSoft:34,shOff:22,stretch:[1,1],shift:[0,0],frostCenter:[.98,.98,.99],frostEdge:[.89,.89,.91],surface:[.87,.87,.89],lensOn:1,lightDir:[0,-1],lightMix:0,light:[0,0,1,0],fgHide:0}}const Su=new Float32Array([-1,1,0,1,-1,-1,0,0,1,1,1,1,-1,-1,0,0,1,-1,1,0,1,1,1,1]),Ru=`#version 300 es
in vec2 aPos;
in vec2 aUv;
out vec2 vUv;
void main() {
  vUv = aUv;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`,ku=`#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;

layout( std140 ) uniform Lens {
  vec2 uSize;
  float uUnit;
  vec2 uCenter;
  vec2 uStretch;
  vec2 uHalf;
  float uRadius;
  float uBevel;
  float uRefract;
  vec2 uShift;
  float uMag;
  float uDisp;
  float uBlurC;
  float uBlurE;
  float uBlurShift;
  vec3 uSurface;
  float uTopRefl;
  vec3 uFrostCenter;
  vec3 uFrostEdge;
  float uFrost;
  float uInner;
  vec2 uLightDir;
  float uLightMix;
  float uDevicePx;
  float uRim;
  float uCaustic;
  vec4 uLight;
  float uLensOn;
  float uFgHide;
  float uShSoft;
  float uShOff;
  float uShOp;
};
uniform sampler2D uBack;
uniform sampler2D uFront;

in vec2 vUv;
out vec4 outColor;

vec2 px;
vec2 p;
vec2 st;
vec2 stBack;
vec4 baseTexel;
vec4 base;
vec2 local;
vec2 q;
float dist;
vec2 qH;
float h;
vec2 qHx;
vec2 qHy;
vec3 normal;
float depth;
float edge;
vec2 qDx;
vec2 qDy;
vec2 sdfSlope;
vec2 sdfDir;
vec2 refr;
vec2 origin;
vec2 magnified;
vec2 atG;
vec2 uvG;
float disp;
vec2 atR;
vec2 uvR;
vec2 stR;
float lod;
vec4 texelR;
vec2 uvGreen;
vec2 stG;
vec4 texelG;
vec2 atB;
vec2 uvB;
vec2 stB;
vec4 texelB;
vec3 glass;
float nx;
float up;
float left;
float right;
float down;
float lightCos;
float facing;
vec3 rimCol;
float away;
float lean;
float rimW;
float aa;
float mask;
vec2 stFg;
vec2 stFront;
vec4 fgTexel;
vec4 fg;
vec2 qNear;
vec2 qFar;
float keep;
vec4 col;

void main() {
  px = ( vec2( vUv.x, ( 1.0 - vUv.y ) ) * uSize );
  p = ( px / vec2( uUnit ) );
  st = vec2( vUv.x, vUv.y );
  stBack = st;
  baseTexel = texture( uBack, stBack );
  base = baseTexel;

  // The lens: this pixel from its centre, and how far outside its edge (negative inside)
  local = ( ( p - uCenter ) / uStretch );
  q = ( ( abs( local ) - uHalf ) + vec2( uRadius ) );
  dist = ( ( length( max( q, 0.0 ) ) + min( max( q.x, q.y ), 0.0 ) ) - uRadius );

  // Surface normal from the bevel height field (0 at the rim, 1 across the flat middle)
  qH = ( ( abs( local ) - uHalf ) + vec2( uRadius ) );
  h = sqrt( ( 1.0 - pow( ( 1.0 - pow( clamp( ( ( - ( ( length( max( qH, 0.0 ) ) + min( max( qH.x, qH.y ), 0.0 ) ) - uRadius ) ) / uBevel ), 0.0, 1.0 ), 0.7142857142857143 ) ), 2.0 ) ) );
  qHx = ( ( abs( ( local + vec2( 1.25, 0.0 ) ) ) - uHalf ) + vec2( uRadius ) );
  qHy = ( ( abs( ( local + vec2( 0.0, 1.25 ) ) ) - uHalf ) + vec2( uRadius ) );
  normal = normalize( vec3( ( - ( ( vec2( ( sqrt( ( 1.0 - pow( ( 1.0 - pow( clamp( ( ( - ( ( length( max( qHx, 0.0 ) ) + min( max( qHx.x, qHx.y ), 0.0 ) ) - uRadius ) ) / uBevel ), 0.0, 1.0 ), 0.7142857142857143 ) ), 2.0 ) ) ) - h ), ( sqrt( ( 1.0 - pow( ( 1.0 - pow( clamp( ( ( - ( ( length( max( qHy, 0.0 ) ) + min( max( qHy.x, qHy.y ), 0.0 ) ) - uRadius ) ) / uBevel ), 0.0, 1.0 ), 0.7142857142857143 ) ), 2.0 ) ) ) - h ) ) / vec2( 1.25 ) ) * vec2( 42.0 ) ) ), 1.0 ) );
  depth = clamp( ( 1.0 - h ), 0.0, 1.0 );
  edge = smoothstep( ( uBevel * 0.35 ), 0.0, ( - dist ) );
  qDx = ( ( abs( ( local + vec2( 1.25, 0.0 ) ) ) - uHalf ) + vec2( uRadius ) );
  qDy = ( ( abs( ( local + vec2( 0.0, 1.25 ) ) ) - uHalf ) + vec2( uRadius ) );
  // On the diagonal of a box's flat middle a step to either side leaves the distance as it was:
  // the slope is ( 0, 0 ), and normalize() of that is not a number, which some GPUs draw as a
  // stray pixel. There the glass is flat, so it faces nowhere. Every other pixel is as it was.
  sdfSlope = vec2( ( ( ( length( max( qDx, 0.0 ) ) + min( max( qDx.x, qDx.y ), 0.0 ) ) - uRadius ) - dist ), ( ( ( length( max( qDy, 0.0 ) ) + min( max( qDy.x, qDy.y ), 0.0 ) ) - uRadius ) - dist ) );
  sdfDir = ( dot( sdfSlope, sdfSlope ) > 0.0 ) ? normalize( sdfSlope ) : vec2( 0.0 );

  // Refraction with chromatic dispersion; the layers are read where nothing was drawn as the
  // surface the control sits on
  refr = ( - ( ( sdfDir * vec2( uRefract ) ) * vec2( pow( edge, 1.6 ) ) ) );
  origin = ( uCenter + uShift );
  magnified = ( local * vec2( ( 1.0 / ( ( uMag * h ) + 1.0 ) ) ) );
  atG = ( ( ( origin + magnified ) + refr ) * vec2( uUnit ) );
  uvG = clamp( vec2( ( atG.x / uSize.x ), ( 1.0 - ( atG.y / uSize.y ) ) ), vec2( 0.0005, 0.0005 ), vec2( 0.9995, 0.9995 ) );
  disp = ( uDisp * 0.35 );
  atR = ( ( ( origin + magnified ) + ( refr * vec2( ( disp + 1.0 ) ) ) ) * vec2( uUnit ) );
  uvR = clamp( vec2( ( atR.x / uSize.x ), ( 1.0 - ( atR.y / uSize.y ) ) ), vec2( 0.0005, 0.0005 ), vec2( 0.9995, 0.9995 ) );
  stR = uvR;
  lod = max( ( mix( uBlurC, uBlurE, pow( edge, 1.3 ) ) + uBlurShift ), 0.0 );
  texelR = textureLod( uBack, stR, lod );
  uvGreen = uvG;
  stG = uvGreen;
  texelG = textureLod( uBack, stG, lod );
  atB = ( ( ( origin + magnified ) + ( refr * vec2( ( 1.0 - disp ) ) ) ) * vec2( uUnit ) );
  uvB = clamp( vec2( ( atB.x / uSize.x ), ( 1.0 - ( atB.y / uSize.y ) ) ), vec2( 0.0005, 0.0005 ), vec2( 0.9995, 0.9995 ) );
  stB = uvB;
  texelB = textureLod( uBack, stB, lod );
  glass = vec3( ( texelR.xyz + ( vec3( ( 1.0 - texelR.w ) ) * uSurface ) ).x, ( texelG.xyz + ( vec3( ( 1.0 - texelG.w ) ) * uSurface ) ).y, ( texelB.xyz + ( vec3( ( 1.0 - texelB.w ) ) * uSurface ) ).z );

  // Top reflection
  nx = ( local.x / uHalf.x );
  glass = ( glass * pow( clamp( ( vec3( 1.0 ) - ( vec3( 1.0, 1.0, 0.72 ) * vec3( ( ( ( ( smoothstep( 0.75, -0.05, ( local.y / uHalf.y ) ) * ( ( nx * -0.12 ) + 1.0 ) ) * uTopRefl ) * 0.6 ) + 0.02 ) ) ) ), vec3( 0.0 ), vec3( 1.0 ) ), vec3( 0.45454545454545453 ) ) );

  // Frosted resting state
  glass = mix( glass, mix( uFrostCenter, uFrostEdge, pow( depth, 1.6 ) ), uFrost );

  // Inner shading
  up = clamp( ( - sdfDir.y ), 0.0, 1.0 );
  left = clamp( ( - sdfDir.x ), 0.0, 1.0 );
  right = clamp( sdfDir.x, 0.0, 1.0 );
  down = clamp( sdfDir.y, 0.0, 1.0 );
  glass = ( glass * vec3( pow( clamp( ( 1.0 - ( ( ( smoothstep( ( uBevel * -0.19 ), ( uBevel * -0.024 ), dist ) * ( ( ( up + ( left * 0.6 ) ) + ( right * 0.3 ) ) + ( down * 0.15 ) ) ) * uInner ) * 2.2 ) ), 0.0, 1.0 ), 0.45454545454545453 ) ) );
  glass = ( glass * vec3( pow( clamp( ( 1.0 - ( ( ( smoothstep( ( uBevel * -0.73 ), ( uBevel * -0.13 ), dist ) * left ) * uInner ) * 2.0 ) ), 0.0, 1.0 ), 0.45454545454545453 ) ) );
  glass = ( glass * vec3( pow( clamp( ( 1.0 - ( ( ( exp( ( - pow( abs( ( ( dist + ( uBevel * 0.45 ) ) / ( uBevel * 0.26 ) ) ), 2.0 ) ) ) * ( ( ( ( right * 0.9 ) + ( up * 0.5 ) ) + ( left * 0.4 ) ) + ( down * 0.3 ) ) ) * uInner ) * 1.5 ) ), 0.0, 1.0 ), 0.45454545454545453 ) ) );

  // Rim light + fresnel. With a pointer on the page the rim faces the cursor instead: a bright
  // lit side and a faint cool bounce on the far side, so the highlight drifts a little as the
  // cursor moves. Only lean the fixed studio lighting toward the cursor (0.4): a full swing
  // reads as fake.
  lightCos = dot( sdfDir, uLightDir );
  facing = clamp( lightCos, 0.0, 1.0 );
  rimCol = mix( vec3( 1.0, 1.0, 1.0 ), mix( vec3( 0.82, 0.9, 1.08 ), vec3( 1.2, 0.95, 0.78 ), smoothstep( 0.1, -0.5, nx ) ), ( down * 0.6 ) );
  away = clamp( ( - lightCos ), 0.0, 1.0 );
  lean = ( uLightMix * 0.4 );
  rimCol = mix( rimCol, vec3( 0.12, 0.6, 1.2 ), ( mix( left, away, lean ) * 0.85 ) );
  rimW = max( ( uDevicePx * 1.1 ), 1.0 );
  glass = ( glass + ( rimCol * vec3( ( ( ( smoothstep( ( rimW * 1.6 ), 0.0, abs( ( dist + ( rimW * 1.8 ) ) ) ) * mix( ( ( ( ( pow( right, 2.0 ) * exp( ( - pow( abs( ( local.y / 30.0 ) ), 2.0 ) ) ) ) * 0.9 ) + ( pow( down, 2.0 ) * 0.2 ) ) + ( pow( left, 2.0 ) * 0.55 ) ), ( ( pow( facing, 2.0 ) * 0.9 ) + ( pow( away, 2.0 ) * 0.55 ) ), lean ) ) * uRim ) + ( ( pow( clamp( ( 1.0 - normal.z ), 0.0, 1.0 ), 6.0 ) * mix( right, facing, lean ) ) * 0.02 ) ) ) ) );

  // Caustic
  glass = ( glass + ( vec3( 1.0, 0.92, 0.86 ) * vec3( ( ( smoothstep( 0.72, 0.98, depth ) * down ) * uCaustic ) ) ) );

  // Pointer light (LIGHT in engine.ts): white laid over the glass, strongest under the
  // pointer and falling off evenly to nothing at its radius.
  glass = mix( glass, vec3( 1.0, 1.0, 1.0 ), ( uLight.w * max( ( 1.0 - ( length( ( ( p - uCenter ) - uLight.xy ) ) / max( uLight.z, 0.001 ) ) ), 0.0 ) ) );

  // The edge of the lens, one pixel soft
  aa = max( fwidth( dist ), 0.0001 );
  mask = ( smoothstep( aa, ( - aa ), dist ) * uLensOn );

  // Foreground layer on top (optionally hidden inside the clear lens)
  stFg = vec2( vUv.x, vUv.y );
  stFront = stFg;
  fgTexel = texture( uFront, stFront );
  fg = ( fgTexel * vec4( ( 1.0 - ( ( mask * ( 1.0 - uFrost ) ) * uFgHide ) ) ) );

  // Glass drop shadow (tight + ambient), kept close to the glass and faded at the canvas border
  qNear = ( ( abs( ( local - vec2( 0.0, uShOff ) ) ) - uHalf ) + vec2( uRadius ) );
  qFar = ( ( abs( ( local - vec2( 0.0, ( uShOff * 1.6 ) ) ) ) - uHalf ) + vec2( uRadius ) );
  keep = pow( clamp( ( 1.0 - ( ( clamp( ( ( ( ( ( 1.0 - smoothstep( -6.0, uShSoft, ( ( length( max( qNear, 0.0 ) ) + min( max( qNear.x, qNear.y ), 0.0 ) ) - uRadius ) ) ) * uShOp ) + ( ( 1.0 - smoothstep( -10.0, ( uShSoft * 1.5 ), ( ( length( max( qFar, 0.0 ) ) + min( max( qFar.x, qFar.y ), 0.0 ) ) - uRadius ) ) ) * uShOp ) ) * ( ( smoothstep( -0.1, 0.9, ( local.y / uHalf.y ) ) * 0.92 ) + 0.08 ) ) * smoothstep( -4.0, 14.0, dist ) ), 0.0, 0.85 ) * smoothstep( 0.0, 14.0, min( min( px.x, px.y ), min( ( uSize.x - px.x ), ( uSize.y - px.y ) ) ) ) ) * uLensOn ) ), 0.0, 1.0 ), 0.45454545454545453 );

  // Outside the lens the backdrop under its shadow, inside it the glass, and the foreground over both
  col = ( fg + ( mix( vec4( ( base.xyz * vec3( keep ) ), ( base.w + ( ( 1.0 - base.w ) * ( 1.0 - keep ) ) ) ), vec4( clamp( glass, vec3( 0.0 ), vec3( 1.0 ) ), 1.0 ), mask ) * vec4( ( 1.0 - fg.w ) ) ) );
  outColor = max( vec4( col.xyz, col.w ), 0.0 );
}
`,On=["uSize","uUnit","uCenter","uStretch","uHalf","uRadius","uBevel","uRefract","uShift","uMag","uDisp","uBlurC","uBlurE","uBlurShift","uSurface","uTopRefl","uFrostCenter","uFrostEdge","uFrost","uInner","uLightDir","uLightMix","uDevicePx","uRim","uCaustic","uLight","uLensOn","uFgHide","uShSoft","uShOff","uShOp"];function In(){const t=document.createElement("canvas");return t.width=2,t.height=2,t}function Un(t){const e=t.closest("[data-theme]")?.getAttribute("data-theme");return e?e==="dark"?"dark":"light":document.documentElement.classList.contains("dark")?"dark":"light"}function Cs(t,e){const[a,n,o]=Mu(e);t[0]=a,t[1]=n,t[2]=o}async function Cu(){const t=document.createElement("canvas"),e=t.getContext("webgl2",{alpha:!0,premultipliedAlpha:!0,antialias:!1,depth:!1,stencil:!1});if(!e)throw new Error("WebGL2 is not available");const a=e;let n=0,o=0,s,r=new Float32Array(0),c=!1;function u(){const b=(B,j)=>{const Y=a.createShader(B);return a.shaderSource(Y,j),a.compileShader(Y),Y},D=b(a.VERTEX_SHADER,Ru),k=b(a.FRAGMENT_SHADER,ku),P=a.createProgram();if(a.attachShader(P,D),a.attachShader(P,k),a.bindAttribLocation(P,0,"aPos"),a.bindAttribLocation(P,1,"aUv"),a.linkProgram(P),!a.getProgramParameter(P,a.LINK_STATUS)){if(a.isContextLost())return!1;for(const B of[D,k])a.getShaderParameter(B,a.COMPILE_STATUS)||console.warn("[liquid-glass] control shader failed to compile",a.getShaderInfoLog(B));throw new Error("The glass shader did not link")}a.useProgram(P),a.bindBuffer(a.ARRAY_BUFFER,a.createBuffer()),a.bufferData(a.ARRAY_BUFFER,Su,a.STATIC_DRAW),a.enableVertexAttribArray(0),a.vertexAttribPointer(0,2,a.FLOAT,!1,16,0),a.enableVertexAttribArray(1),a.vertexAttribPointer(1,2,a.FLOAT,!1,16,8);const _=a.getUniformBlockIndex(P,"Lens");a.uniformBlockBinding(P,_,0);const oe=a.getActiveUniforms(P,a.getUniformIndices(P,[...On]),a.UNIFORM_OFFSET);return s=Object.fromEntries(On.map((B,j)=>[B,oe[j]/4])),r=new Float32Array(a.getActiveUniformBlockParameter(P,_,a.UNIFORM_BLOCK_DATA_SIZE)/4),a.bindBufferBase(a.UNIFORM_BUFFER,0,a.createBuffer()),a.bufferData(a.UNIFORM_BUFFER,r.byteLength,a.DYNAMIC_DRAW),a.uniform1i(a.getUniformLocation(P,"uBack"),0),a.uniform1i(a.getUniformLocation(P,"uFront"),1),a.disable(a.BLEND),a.disable(a.DEPTH_TEST),a.pixelStorei(a.UNPACK_FLIP_Y_WEBGL,!0),a.pixelStorei(a.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!0),a.pixelStorei(a.UNPACK_COLORSPACE_CONVERSION_WEBGL,a.NONE),!0}c=u();function i(b,D,k,P){return a.activeTexture(a.TEXTURE0+D),b?a.bindTexture(a.TEXTURE_2D,b):(b=a.createTexture(),a.bindTexture(a.TEXTURE_2D,b),a.texParameteri(a.TEXTURE_2D,a.TEXTURE_WRAP_S,a.CLAMP_TO_EDGE),a.texParameteri(a.TEXTURE_2D,a.TEXTURE_WRAP_T,a.CLAMP_TO_EDGE),a.texParameteri(a.TEXTURE_2D,a.TEXTURE_MAG_FILTER,a.LINEAR),a.texParameteri(a.TEXTURE_2D,a.TEXTURE_MIN_FILTER,P?a.LINEAR_MIPMAP_LINEAR:a.LINEAR)),a.texImage2D(a.TEXTURE_2D,0,a.RGBA8,a.RGBA,a.UNSIGNED_BYTE,k),P&&a.generateMipmap(a.TEXTURE_2D),b}const d=new Set,p=window.matchMedia("(prefers-reduced-motion: reduce)");let m=0;const g=()=>{m||(m=requestAnimationFrame(pe))};t.addEventListener("webglcontextlost",b=>{b.preventDefault(),c=!1}),t.addEventListener("webglcontextrestored",()=>{for(const b of d)b.bgTex=b.fgTex=null,b.dirty=!0;n=t.width,o=t.height,c=u(),g()});const M=new IntersectionObserver(b=>{for(const D of b)for(const k of d)k.canvas===D.target&&(k.visible=D.isIntersecting,k.visible&&(k.dirty=!0));g()}),$=()=>{d.forEach(b=>b.dirty=!0),g()};new MutationObserver($).observe(document.documentElement,{attributes:!0,attributeFilter:["data-theme"],subtree:!0}),new MutationObserver($).observe(document.documentElement,{attributes:!0,attributeFilter:["class"]});function R(b,D){const k=Math.min(window.devicePixelRatio||1,2),P=Math.max(2,Math.round(D.width*k)),_=Math.max(2,Math.round(D.height*k));if(!(P===b.devW&&_===b.devH&&k===b.dpr)){b.devW=P,b.devH=_,b.dpr=k,b.canvas.width=P,b.canvas.height=_;for(const oe of[b.bgCanvas,b.fgCanvas])oe.width=P,oe.height=_}}const T={x:0,y:0,active:!1,moved:!1,mix:0};window.addEventListener("pointermove",b=>{T.x=b.clientX,T.y=b.clientY,T.active=!0,T.moved=!0,g()},{passive:!0}),window.addEventListener("scroll",()=>{T.moved=!0,g()},{passive:!0,capture:!0}),document.documentElement.addEventListener("pointerleave",()=>{T.active=!1,T.moved=!0,g()});for(const b of["pointerdown","pointerup","pointercancel","pointerout"])window.addEventListener(b,g,{passive:!0,capture:!0});const x={x:0,y:0,over:null,id:-1};window.addEventListener("pointermove",b=>{b.pointerId===x.id&&(x.x=b.clientX,x.y=b.clientY,x.over=b.target)},{passive:!0,capture:!0}),window.addEventListener("pointerdown",b=>{b.button!==0||so.has(b)||(x.x=b.clientX,x.y=b.clientY,x.over=b.target,x.id=b.pointerId)},{passive:!0,capture:!0});const S=b=>{if(b.pointerId===x.id){x.id=-1;for(const D of d)D.light.press=!1}};window.addEventListener("pointerup",S,{passive:!0,capture:!0}),window.addEventListener("pointercancel",S,{passive:!0,capture:!0});const L=b=>{if(b.key!==" "&&b.key!=="Enter")return;const D=b.type==="keydown";if(D&&b.repeat)return;const k=document.activeElement;for(const P of d){const _=P.canvas.parentElement,oe=D&&!!k&&!!_&&(_.contains(k)||k.contains(_));oe&&!P.light.key&&!P.light.press&&(P.light.x=P.light.y=0),P.light.key=oe}g()};window.addEventListener("keydown",L,!0),window.addEventListener("keyup",L,!0),window.addEventListener("focusout",()=>{for(const b of d)b.light.key=!1;g()},!0);function v(b,D,k,P){const _=b.light,oe=b.u.light;if(b.lensHx>0&&x.id!==-1&&!_.press){const Ye=b.canvas.getBoundingClientRect(),Je=Ye.left+b.lensX*D.unit,xe=Ye.top+b.lensY*D.unit,Fe=b.canvas.parentElement;Math.abs(x.x-Je)<=b.lensHx*D.unit&&Math.abs(x.y-xe)<=b.lensHy*D.unit&&!!Fe&&x.over instanceof Node&&Fe.contains(x.over)&&!Fe.matches(':disabled, [data-disabled], [aria-disabled="true"]')&&(_.press=!0,_.x=x.x-Je,_.y=x.y-xe)}const B=_.press||_.key,j=B?ra.press:0;let Y=!1;P?(_.glow.x=j,_.glow.v=0):Y=pt(_.glow,j,B?{omega:2*Math.PI/Math.max(ra.rise,.01),zeta:Math.min(1,Math.max(.05,1-ra.riseBounce))}:{omega:2*Math.PI/Math.max(ra.fade,.01),zeta:1},k);const q=Math.min(1,Math.max(0,_.glow.x)),Xe=Un(b.canvas)==="dark"?ra.strengthDark:ra.strength,Me=Math.min(Math.max(ra.sizeMin,ra.sizeMax),Math.max(ra.sizeMin,ra.size*2*Math.max(b.lensHx,b.lensHy)*D.unit)),se=q>0?[_.x/D.unit,_.y/D.unit,Me/D.unit,q*Math.min(1,Math.max(0,Xe))]:[0,0,1,0],Ie=se[0]!==oe[0]||se[1]!==oe[1]||se[2]!==oe[2]||se[3]!==oe[3];if(Ie)for(let Ye=0;Ye<4;Ye++)oe[Ye]=se[Ye];return{changed:Ie,moving:Y}}function W(b,D){const k=b.canvas.getBoundingClientRect(),P=T.x-(k.left+b.lensX*D.unit),_=T.y-(k.top+b.lensY*D.unit),B=Math.hypot(P,_)>.5?Math.round(Math.atan2(_,P)*(360/Math.PI)):b.aim,j=D.cursorLight?T.mix:0,Y=j===b.u.lightMix&&(j===0||B===b.aim);return B!==b.aim&&(b.aim=B,b.u.lightDir[0]=Math.cos(B*Math.PI/360),b.u.lightDir[1]=Math.sin(B*Math.PI/360)),b.u.lightMix=j,!Y}function K(b){if(!c||!b.bgTex||!b.fgTex)return;(n<b.devW||o<b.devH)&&(n=t.width=Math.max(n,b.devW),o=t.height=Math.max(o,b.devH)),a.viewport(0,o-b.devH,b.devW,b.devH),a.activeTexture(a.TEXTURE0),a.bindTexture(a.TEXTURE_2D,b.bgTex),a.activeTexture(a.TEXTURE1),a.bindTexture(a.TEXTURE_2D,b.fgTex);const D=b.u;r.set(D.size,s.uSize),r[s.uUnit]=D.unit,r[s.uDevicePx]=D.devicePx,r[s.uBlurShift]=D.blurShift,r.set(D.center,s.uCenter),r.set(D.half,s.uHalf),r[s.uRadius]=D.radius,r[s.uBevel]=D.bevel,r[s.uRefract]=D.refract,r[s.uMag]=D.mag,r[s.uDisp]=D.disp,r[s.uBlurC]=D.blurC,r[s.uBlurE]=D.blurE,r[s.uFrost]=D.frost,r[s.uRim]=D.rim,r[s.uCaustic]=D.caustic,r[s.uInner]=D.inner,r[s.uTopRefl]=D.topRefl,r[s.uShOp]=D.shOp,r[s.uShSoft]=D.shSoft,r[s.uShOff]=D.shOff,r.set(D.stretch,s.uStretch),r.set(D.shift,s.uShift),r.set(D.frostCenter,s.uFrostCenter),r.set(D.frostEdge,s.uFrostEdge),r.set(D.surface,s.uSurface),r[s.uLensOn]=D.lensOn,r.set(D.lightDir,s.uLightDir),r[s.uLightMix]=D.lightMix,r.set(D.light,s.uLight),r[s.uFgHide]=D.fgHide,a.bufferSubData(a.UNIFORM_BUFFER,0,r),a.drawArrays(a.TRIANGLES,0,6),b.ctx.clearRect(0,0,b.devW,b.devH),b.ctx.drawImage(t,0,0,b.devW,b.devH,0,0,b.devW,b.devH)}function de(b,D){const k=performance.now(),P=b.spec();R(b,P);const _=Un(b.canvas),oe=yu[_],B=b.bgCanvas.getContext("2d"),j=b.fgCanvas.getContext("2d");for(const Xe of[B,j])Xe.setTransform(1,0,0,1,0,0),Xe.clearRect(0,0,b.devW,b.devH),Xe.setTransform(b.dpr,0,0,b.dpr,0,0);const Y=P.draw(B,j,oe,_);c&&(b.bgTex=i(b.bgTex,0,b.bgCanvas,!0),b.fgTex=i(b.fgTex,1,b.fgCanvas,!1));const q=b.u;q.size[0]=b.devW,q.size[1]=b.devH,q.unit=P.unit*b.dpr,q.devicePx=1/(P.unit*b.dpr),q.blurShift=Math.log2(Math.max(P.unit*b.dpr/Eu,.001)),q.center[0]=Y.x,q.center[1]=Y.y,q.half[0]=Math.max(Y.hx,.5),q.half[1]=Math.max(Y.hy,.5),q.radius=Math.max(0,Math.min(Y.radius,Math.min(Y.hx,Y.hy)-.5)),q.bevel=Math.max(Y.bevel,1),q.refract=Y.refract,q.mag=Y.mag,q.disp=Y.disp,q.blurC=Y.blurCenter,q.blurE=Y.blurEdge,q.frost=Y.frost,q.rim=Y.rim,q.caustic=Y.caustic,q.inner=Y.inner,q.topRefl=Y.topRefl,q.shOp=Y.shadowOpacity,q.shSoft=Y.shadowSoftness,q.shOff=Y.shadowOffset,q.stretch[0]=Y.stretchX,q.stretch[1]=Y.stretchY,q.shift[0]=Y.shiftX,q.shift[1]=0,Cs(q.frostCenter,Y.frostCenter??oe.frostCenter),Cs(q.frostEdge,Y.frostEdge??oe.frostEdge),(D||!b.surface)&&(b.surface=getComputedStyle(b.canvas).getPropertyValue("--glass-surface").trim()||oe.surface),Cs(q.surface,b.surface.startsWith("#")?b.surface:oe.surface),q.lensOn=Y.visible===!1?0:1,q.fgHide=P.fgUnderLens??0,b.lensX=Y.x,b.lensY=Y.y,b.lensHx=Y.visible===!1?0:Y.hx*Y.stretchX,b.lensHy=Y.visible===!1?0:Y.hy*Y.stretchY,W(b,P),K(b),b.renders++,b.renderMs+=performance.now()-k}let ne=0;function pe(b){m=0;const D=ne?Math.min((b-ne)/1e3,1/30):1/60;ne=b;const k=T.active?1:0,P=T.mix;T.mix=p.matches?k:T.mix+(k-T.mix)*Math.min(1,D*6),Math.abs(T.mix-k)<.002&&(T.mix=k);const _=T.moved||T.mix!==P;T.moved=!1;let oe=T.mix!==k;for(const B of d){const j=B.spec(),Y=j.step?.(D,p.matches)??!1;if(Y&&(oe=!0),!B.visible)continue;const q=v(B,j,D,p.matches);if(q.moving&&(oe=!0),Y||B.dirty||j.alwaysRender){const Xe=B.dirty;B.dirty=!1,de(B,Xe),j.alwaysRender&&(oe=!0)}else if(_&&B.devW>0){const Xe=B.spec();(Xe.cursorLight&&W(B,Xe)||q.changed)&&K(B)}else q.changed&&B.devW>0&&K(B)}oe?m=requestAnimationFrame(pe):ne=0}return g(),{async createView(b,D){const k={canvas:b,ctx:b.getContext("2d",{willReadFrequently:!1}),spec:D,bgCanvas:In(),fgCanvas:In(),bgTex:null,fgTex:null,u:Tu(),devW:0,devH:0,dpr:0,dirty:!0,visible:!0,surface:"",lensX:0,lensY:0,aim:9999,lensHx:0,lensHy:0,light:{glow:{x:0,v:0},x:0,y:0,press:!1,key:!1},renders:0,renderMs:0};return d.add(k),M.observe(b),R(k,D()),g(),{invalidate:()=>{k.dirty=!0,g()},stats:()=>({renders:k.renders,ms:k.renderMs}),dispose:()=>{d.delete(k),M.unobserve(b),a.deleteTexture(k.bgTex),a.deleteTexture(k.fgTex)}}}}}let Wn=null;function Au(){return Wn??=Cu(),Wn}const Fu=Object.freeze(Object.defineProperty({__proto__:null,getGlassRuntime:Au},Symbol.toStringTag,{value:"Module"}));export{Hu as C,Ou as G,$u as S,Iu as a,Uu as b,Wu as c,Xu as d,Gu as e,_u as f,fn as g,Bu as h,ju as i,qu as j,Yu as k,Vu as l,Ku as m,zs as n,Nu as o,Oc as p,Du as q,zu as r};
