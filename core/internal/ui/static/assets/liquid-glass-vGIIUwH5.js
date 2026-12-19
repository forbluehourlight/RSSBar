import{j as y,r as O,a as Yn}from"./react-DxdQDRP7.js";import{B as Ur,S as Wr,a as Gr,T as Xr,b as jr,c as Hr,d as qr,e as Yr,t as Js,f as Vr,g as Kr,h as Zr,i as Vn,j as Jr,_ as Qr,k as ei,D as ti,l as ai,m as oi,n as si,o as ni,p as ri,A as ii,q as li,r as ci,s as ui,u as di,v as hi,w as fi,x as pi,C as mi,M as gi,y as Qs,z as xi,E as vi,F as bi}from"./uisdk-HiZ4vRey.js";const wi=["TopLeft","TopRight","BottomRight","BottomLeft"];function yi(t,e,a){const n=t.borderRadius;if(n&&!n.includes("%")&&!n.includes(" ")&&!n.includes("/"))return Math.min(parseFloat(n)||0,e/2,a/2);const o=t.borderTopLeftRadius;return!o.includes("%")&&!o.includes(" ")&&o===t.borderTopRightRadius&&o===t.borderBottomRightRadius&&o===t.borderBottomLeftRadius?Math.min(parseFloat(o)||0,e/2,a/2):wi.map(s=>{const[r="0",l=r]=t[`border${s}Radius`].split(" ");return{x:Math.max(0,ro(r,e)),y:Math.max(0,ro(l,a))}})}const Kn=t=>typeof t=="number"?t>0:t.some(e=>e.x>0&&e.y>0),Mi=(t,e)=>typeof t=="number"?Math.max(0,t-e):t.map(a=>({x:Math.max(0,a.x-e),y:Math.max(0,a.y-e)})),Fo=t=>!!t&&t!=="transparent"&&!/rgba\(.*,\s*0\)$/.test(t)&&!/\/\s*0\)$/.test(t);function Ua(t,e){const a=[];let n=0,o=0;for(let s=0;s<t.length;s++){const r=t[s];r==="("?n++:r===")"?n--:r===e&&n===0&&(a.push(t.slice(o,s)),o=s+1)}return a.push(t.slice(o)),a.map(s=>s.trim()).filter(Boolean)}const ro=(t,e)=>t.endsWith("%")?e*parseFloat(t)/100:parseFloat(t)||0;function lo(t,e){if(!t)return e/2;const a=/^calc\(([-\d.]+)% ([+-]) ([\d.]+)px\)$/.exec(t);return a?e*Number(a[1])/100+(a[2]==="-"?-1:1)*Number(a[3]):/^-?[\d.]/.test(t)?ro(t,e):t==="left"||t==="top"?0:t==="right"||t==="bottom"?e:e/2}function Ns(t,e,a){let[n,o,s,r]=Ua(t," ");return r?[n==="right"?e-lo(o,e):lo(o,e),s==="bottom"?a-lo(r,a):lo(r,a)]:((n==="top"||n==="bottom"||o==="left"||o==="right")&&([n,o]=[o,n]),[lo(n,e),lo(o,a)])}const en=new WeakMap;function xo(t,e=""){const a=en.get(t);if(a&&a.key===e)return a.ok;let n=!1;try{const o=document.createElement("canvas");o.width=o.height=1;const s=o.getContext("2d",{willReadFrequently:!0});s&&(s.drawImage(t,0,0,1,1),s.getImageData(0,0,1,1),n=!0)}catch{}return en.set(t,{key:e,ok:n}),n}const hs=new WeakMap;function $s(t,e){if(t.complete)return t.naturalWidth>0;if(!e)return!1;let a=hs.get(t);if(!a){const n=a=new Set;hs.set(t,n),t.addEventListener("load",()=>{hs.delete(t),n.forEach(o=>o())},{once:!0})}return a.add(e),!1}const Ei=t=>{try{const e=new URL(t,location.href);return e.protocol==="data:"||e.protocol==="blob:"||e.origin===location.origin}catch{return!1}},Oo=new Map;function Zn(t){let e=Oo.get(t);return e||(Oo.size>200&&Oo.clear(),e=new Image,Ei(t)||(e.crossOrigin="anonymous"),e.decoding="async",e.src=t,Oo.set(t,e)),e}function tn(t,e,a,n,o,s,r){const l=r.objectFit;let c=o.w,i=o.h;if(l!=="fill"){const g=Math.min(o.w/a,o.h/n),M=l==="cover"?Math.max(o.w/a,o.h/n):l==="none"?1:l==="scale-down"?Math.min(1,g):g;c=a*M,i=n*M}const[d,f]=Ns(r.objectPosition,o.w-c,o.h-i),m=Kn(s)||c>o.w+.5||i>o.h+.5;m&&(t.save(),t.beginPath(),t.roundRect(o.x,o.y,o.w,o.h,s),t.clip()),t.drawImage(e,o.x+d,o.y+f,c,i),m&&t.restore()}const an=new WeakMap;let on=!1;function Ti(t,e,a,n,o,s){if(on)return;const r=`${a}|${s}|${Math.round(n.w)}x${Math.round(n.h)}`;let l=an.get(e);if(!l||l.key!==r){const c=e.cloneNode(!0),i=[e,...e.querySelectorAll("*")],d=[c,...c.querySelectorAll("*")];i.forEach((m,g)=>{const M=getComputedStyle(m),N=d[g];N.removeAttribute("class"),N.style.fill=M.fill,N.style.stroke=M.stroke,N.style.animation="none"}),c.setAttribute("xmlns","http://www.w3.org/2000/svg"),c.setAttribute("width",String(n.w)),c.setAttribute("height",String(n.h)),c.style.color=a;const f=new Image;f.src=`data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(c))}`,l={key:r,image:f},an.set(e,l)}$s(l.image,o)&&(xo(l.image)?t.drawImage(l.image,n.x,n.y,n.w,n.h):on=!0)}function sn(t,e){const a=[];for(const n of t){const o=Ua(n," "),s=[];for(;o.length&&/^-?[\d.]+(%|px)$/.test(o[o.length-1]);)s.unshift(o.pop());if(!o.length)continue;const r=o.join(" ").replace(/currentcolor/gi,e);s.length||a.push({color:r,at:null,px:!1});for(const l of s)a.push({color:r,at:parseFloat(l),px:l.endsWith("px")})}return a.length>1?a:null}function Jn(t,e){const a=/^url\((['"]?)(.*)\1\)$/.exec(t);if(a)return{kind:"url",src:a[2]};const n=/^(repeating-)?(linear|radial)-gradient\(([\s\S]*)\)$/.exec(t);if(!n)return null;const o=!!n[1],s=Ua(n[3],","),r=s[0]??"",l=r.replace(/\bin\s+[\w-]+(\s+\w+\s+hue)?/i,"").trim(),c=l===""&&r!=="";if(n[2]==="linear"){let M=Math.PI,N="",R=c;if(/^to\s/.test(l)){const b=/top/.test(l)?"t":/bottom/.test(l)?"b":"",x=/left/.test(l)?"l":/right/.test(l)?"r":"";b&&x?N=b+x:M={t:0,r:Math.PI/2,b:Math.PI,l:Math.PI*1.5}[b||x]??Math.PI,R=!0}else if(/^-?[\d.]+(deg|grad|rad|turn)$/.test(l)){const b=parseFloat(l);M=l.endsWith("turn")?b*Math.PI*2:l.endsWith("grad")?b*Math.PI/200:l.endsWith("rad")?b:b*Math.PI/180,R=!0}const E=sn(R?s.slice(1):s,e);return E&&{kind:"linear",repeating:o,stops:E,angle:M,corner:N}}const i=c||/^(circle|ellipse|closest-|farthest-|at\s|-?[\d.]+(px|%))/.test(l),[d="",f="center"]=i?l.split(/\s*\bat\s+/):[],m=d.match(/-?[\d.]+(px|%)/g)??[],g=sn(i?s.slice(1):s,e);return g&&{kind:"radial",repeating:o,stops:g,circle:/circle/.test(d)||m.length===1,extent:/(closest|farthest)-(side|corner)/.exec(d)?.[0]??"farthest-corner",size:m,at:f}}const Io=new Map;function Si(t){const e=t.backgroundImage,a=/currentcolor/i.test(e)?`${e}|${t.color}`:e;let n=Io.get(a);return n||(Io.size>300&&Io.clear(),n=Ua(e,",").map(o=>Jn(o,t.color)),Io.set(a,n)),n}function nn(t){const e=/^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)/.exec(t);if(e)return`rgba(${e[1]}, ${e[2]}, ${e[3]}, 0)`;const a=/^([a-z-]+\([^/)]+?)\s*(\/[^)]*)?\)$/.exec(t);return a?`${a[1]} / 0)`:t}function rn(t,e,a,n=1){const o=t.map(d=>d.at===null?null:d.px?d.at/Math.max(e,1e-6):d.at/100);o[0]===null&&(o[0]=0),o[o.length-1]===null&&(o[o.length-1]=1);for(let d=1;d<o.length;d++){if(o[d]===null){let f=d;for(;o[f]===null;)f++;const m=o[d-1],g=Math.max(o[f],m);for(let M=d;M<f;M++)o[M]=m+(g-m)*(M-d+1)/(f-d+1)}o[d]=Math.max(o[d],o[d-1])}let s=[];t.forEach((d,f)=>{const m=o[f],g=t[f-1],M=t[f+1],N=!Fo(d.color),R=N&&!!g&&Fo(g.color),E=N&&!!M&&Fo(M.color);R&&s.push([m,nn(g.color)]),E&&s.push([m,nn(M.color)]),!R&&!E&&s.push([m,d.color])});let r=s[0][0],l=s[s.length-1][0];const c=l-r;if(a&&c>1e-4){const d=Math.floor(-r/c),f=Math.ceil((n-r)/c)-d;if(f>200)return null;const m=s;s=[];for(let g=d;g<d+f;g++)for(const[M,N]of m)s.push([M+g*c,N]);r+=d*c,l=r+f*c}const i=Math.max(l-r,.02/Math.max(e,1e-6));return{from:r,to:r+i,stops:s.map(([d,f])=>[Math.min(1,Math.max(0,(d-r)/i)),f])}}function Qn(t,e,a,n){if(e.kind==="linear"){let M=e.angle;if(e.corner){const $=Math.atan2(n,a);M={tr:$,br:Math.PI-$,bl:Math.PI+$,tl:-$}[e.corner]??$}const N=Math.sin(M),R=Math.cos(M),E=Math.abs(a*N)+Math.abs(n*R),b=rn(e.stops,E,e.repeating);if(!b)return;const x=$=>a/2+N*E*($-.5),F=$=>n/2-R*E*($-.5),v=t.createLinearGradient(x(b.from),F(b.from),x(b.to),F(b.to));for(const[$,K]of b.stops)v.addColorStop($,K);t.fillStyle=v,t.fillRect(0,0,a,n);return}const[o,s]=Ns(e.at,a,n),r=[Math.abs(o),Math.abs(a-o)],l=[Math.abs(s),Math.abs(n-s)],c=e.extent.startsWith("closest")?Math.min:Math.max;let i=c(...r),d=c(...l);if(e.size.length?(i=ro(e.size[0],a),d=e.size[1]?ro(e.size[1],n):i):e.circle?i=d=e.extent.endsWith("corner")?Math.hypot(i,d):c(i,d):e.extent.endsWith("corner")&&(i*=Math.SQRT2,d*=Math.SQRT2),i<.01||d<.01)return;const f=rn(e.stops,i,e.repeating,Math.hypot(Math.max(...r)/i,Math.max(...l)/d));if(!f)return;const m=Math.max(0,i*f.from),g=t.createRadialGradient(0,0,m,0,0,Math.max(i*f.to,m+.001));for(const[M,N]of f.stops)g.addColorStop(M,N);t.save(),t.translate(o,s),t.scale(1,d/i),t.fillStyle=g,t.fillRect(-o,-s*i/d,a,n*i/d),t.restore()}function Ri(t,e,a,n,o){const s=Si(e),r=Ua(e.backgroundSize,","),l=Ua(e.backgroundPosition,","),c=Ua(e.backgroundRepeat,",");for(let i=s.length-1;i>=0;i--){const d=s[i];if(!d)continue;let f=null,m=a.w,g=a.h;if(d.kind==="url"){if(f=Zn(d.src),!$s(f,o)||!xo(f))continue;m=f.naturalWidth,g=f.naturalHeight}const M=r[i%r.length]??"auto";if(M==="cover"||M==="contain"){const _=(M==="cover"?Math.max:Math.min)(a.w/m,a.h/g);m*=_,g*=_}else{const[_="auto",k="auto"]=Ua(M," "),P=m/g;_!=="auto"&&(m=ro(_,a.w)),k!=="auto"&&(g=ro(k,a.h)),f&&_!=="auto"&&k==="auto"&&(g=m/P),f&&_==="auto"&&k!=="auto"&&(m=g*P)}if(!(m>=.5&&g>=.5))continue;const[N,R]=Ns(l[i%l.length]??"0% 0%",a.w-m,a.h-g),E=c[i%c.length]??"repeat",[b,x=b]=E.split(" "),F=E!=="repeat-y"&&b!=="no-repeat",v=E!=="repeat-x"&&x!=="no-repeat",$=a.x+N,K=a.y+R,de=F?Math.floor((n.x-$)/m):0,ne=F?Math.floor((n.x+n.w-$-.01)/m):0,pe=v?Math.floor((n.y-K)/g):0,w=v?Math.floor((n.y+n.h-K-.01)/g):0;if(!((ne-de+1)*(w-pe+1)>400))try{for(let _=pe;_<=w;_++)for(let k=de;k<=ne;k++)t.save(),t.translate($+k*m,K+_*g),f?t.drawImage(f,0,0,m,g):Qn(t,d,m,g),t.restore()}catch{t.restore()}}}function ki(t,e,a,n,o,s,r,l){const c=e.textContent??"";let i=c.replace(/\s+/g," ").trim();if(!i)return;l.selectNodeContents(e);const d=[...l.getClientRects()].filter(x=>x.width>.5);if(!d.some(r))return;const f=a.textTransform;f==="uppercase"?i=i.toLocaleUpperCase(s):f==="lowercase"?i=i.toLocaleLowerCase(s):f==="capitalize"&&(i=i.replace(/(^|\s)(\S)/g,(x,F,v)=>F+v.toUpperCase()));const m=a.direction==="rtl";t.font=`${a.fontStyle} ${a.fontWeight} ${a.fontSize} ${a.fontFamily}`,"letterSpacing"in t&&(t.letterSpacing=a.letterSpacing==="normal"?"0px":a.letterSpacing),t.direction=m?"rtl":"ltr",t.textAlign="left",t.fillStyle=a.color,t.textBaseline="alphabetic";const g=t.measureText("Hgİş"),M=g.fontBoundingBoxAscent,N=g.fontBoundingBoxDescent,R=t.measureText(" ").width,E=i.split(" ");let b=0;d.forEach((x,F)=>{let v="";if(F===d.length-1)v=E.slice(b).join(" ");else for(;b<E.length;){const de=v?`${v} ${E[b]}`:E[b];if(v&&t.measureText(de).width>x.width+1)break;v=de,b++}if(!v||!r(x))return;const $=F===0&&!m&&/^\s/.test(c)&&x.width-t.measureText(v).width>R*.5?R:0,K=x.top-o+(x.height-(M+N))/2+M;t.fillText(v,x.left-n+$,K)})}let Ia;function Ci(t,e,a,n){const o=t.getTransform(),s=o.a,r=o.d,l=Math.max(0,Math.floor(e.x*s+o.e)),c=Math.max(0,Math.floor(e.y*r+o.f)),i=Math.min(t.canvas.width,Math.ceil((e.x+e.w)*s+o.e))-l,d=Math.min(t.canvas.height,Math.ceil((e.y+e.h)*r+o.f))-c;if(i<1||d<1)return;const f=Math.ceil(n*s*3);Ia??=document.createElement("canvas"),Ia.width=i+2*f,Ia.height=d+2*f;const m=Ia.getContext("2d");m&&(m.imageSmoothingEnabled=!1,m.drawImage(t.canvas,l,c,i,d,f,f,i,d),m.drawImage(Ia,f,f,1,d,0,f,f,d),m.drawImage(Ia,f+i-1,f,1,d,f+i,f,f,d),m.drawImage(Ia,0,f,i+2*f,1,0,0,i+2*f,f),m.drawImage(Ia,0,f+d-1,i+2*f,1,0,f+d,i+2*f,f),t.save(),t.beginPath(),t.roundRect(e.x,e.y,e.w,e.h,a),t.clip(),t.setTransform(1,0,0,1,0,0),t.globalAlpha=1,t.clearRect(l,c,i,d),t.filter=`blur(${n*s}px)`,t.drawImage(Ia,l-f,c-f),t.restore())}function Ai(t,e){const a=t.maskImage||t.webkitMaskImage;if(!a||a==="none"||!a.includes("gradient(")||Ua(a,",").length!==1)return null;const n=t.maskSize||"auto",o=t.maskPosition||"0% 0%";if(n!=="auto"&&n!=="auto auto"||!/^(0%|0px) (0%|0px)$/.test(o))return null;const r=/gradient\(\s*(to\s+(left|right)\s*,|(90|270|-90)deg)/.test(a)?e.w:e.h,l=a.replace(/calc\(\s*(-?[\d.]+)%\s*([+-])\s*([\d.]+)px\s*\)/g,(i,d,f,m)=>`${r*Number(d)/100+(f==="-"?-1:1)*Number(m)}px`);if(l.includes("calc("))return null;const c=Jn(l,t.color);return c&&c.kind!=="url"?c:null}const Fi=[];let fs=0;function Li(t,e,a,n){const o=t.getTransform(),s=Math.max(0,Math.floor(e.x*o.a+o.e)),r=Math.max(0,Math.floor(e.y*o.d+o.f)),l=Math.min(t.canvas.width,Math.ceil((e.x+e.w)*o.a+o.e))-s,c=Math.min(t.canvas.height,Math.ceil((e.y+e.h)*o.d+o.f))-r;if(l<1||c<1)return;const i=Fi[fs]??=[document.createElement("canvas"),document.createElement("canvas")],d=i.map(g=>(g.width=l,g.height=c,g.getContext("2d"))),[f,m]=d;if(!f||!m)return void n();f.drawImage(t.canvas,s,r,l,c,0,0,l,c),t.save(),t.beginPath(),t.rect(e.x,e.y,e.w,e.h),t.clip(),fs++;try{n()}finally{fs--,t.restore()}m.drawImage(t.canvas,s,r,l,c,0,0,l,c);try{for(const[g,M]of[[f,"destination-out"],[m,"destination-in"]])g.globalCompositeOperation=M,g.setTransform(o.a,0,0,o.d,o.e-s+e.x*o.a,o.f-r+e.y*o.d),Qn(g,a,e.w,e.h),g.setTransform(1,0,0,1,0,0),g.globalCompositeOperation="source-over"}catch{return}t.save(),t.setTransform(1,0,0,1,0,0),t.globalAlpha=1,t.filter="none",t.clearRect(s,r,l,c),t.drawImage(i[0],s,r),t.globalCompositeOperation="lighter",t.drawImage(i[1],s,r),t.restore()}function Pi(t,e){const a=t.position!=="static",n=(a||e)&&t.zIndex!=="auto"&&parseInt(t.zIndex,10)||0;return n?[n<0?0:3,n]:[a||t.opacity!=="1"||t.transform!=="none"||t.filter!=="none"||t.isolation==="isolate"||(t.backdropFilter||"none")!=="none"?2:1,0]}function Bi(t,e){if(!t||t==="none")return null;const a=/^path\((?:[a-z-]+\s*,\s*)?["'](.*)["']\)$/s.exec(t);if(a){const N=new Path2D;return N.addPath(new Path2D(a[1]),new DOMMatrix().translate(e.x,e.y)),N}const n=/^inset\((.*)\)$/s.exec(t);if(!n)return null;const[o,s=""]=n[1].split(/\s+round\s+/),r=(N,R)=>N.endsWith("%")?parseFloat(N)/100*R:parseFloat(N)||0,l=o.trim().split(/\s+/),c=r(l[0],e.h),i=r(l[1]??l[0],e.w),d=r(l[2]??l[0],e.h),f=r(l[3]??l[1]??l[0],e.w),m=Math.max(0,e.w-f-i),g=Math.max(0,e.h-c-d),M=new Path2D;return M.roundRect(e.x+f,e.y+c,m,g,Math.min(s?r(s.trim().split(/\s+/)[0],Math.min(m,g)):0,m/2,g/2)),M}const Di=["Top","Right","Bottom","Left"],co=(t,e)=>[2*t[0]-e[0],2*t[1]-e[1]],ln=t=>t.width<=0||t.height<=0||t.width<=1&&t.height<=1;let ps;function _i(t){if(ps?.of===t)return ps.is;let e;try{e=Intl.getCanonicalLocales(t)[0]}catch{}return ps={of:t,is:e},e}function _o(t,e,a){const{origin:n,region:o,pinnedIn:s,skip:r,onStale:l,cacheKey:c=document.documentElement.className,found:i}=a,d=n.left,f=n.top,m=[],g=b=>!o||b.right>o.left&&b.left<o.right&&b.bottom>o.top&&b.top<o.bottom,M=_i(document.documentElement.lang),N=document.createRange(),R=(b,x,F=!1,v=getComputedStyle(b),$)=>{if(r?.(b))return;const K=v.display;if(K==="none"||v.visibility==="hidden")return;const de=x*Number(v.opacity);if(de<.01)return;const ne=F||b===e?"":v.position;if(ne==="fixed"||ne==="sticky"){m.push({element:b,opacity:x}),i?.pinned.push(b);return}const pe=()=>{const P=/flex|grid/.test(K),D=[];if(v.contentVisibility==="hidden")return;const oe=b instanceof HTMLDetailsElement&&!b.open?b.querySelector(":scope > summary"):void 0;for(const B of b.childNodes){if(oe!==void 0&&B!==oe)continue;if(!(B instanceof Element)){D.push({node:B,childStyle:null,layer:1,z:0});continue}const H=getComputedStyle(B);let Y;const q=H.position;if(q!=="fixed"&&q!=="sticky"&&H.display!=="contents"&&(Y=B.getBoundingClientRect(),ln(Y)||!g(Y)))continue;const[Ge,Me]=Pi(H,P);D.push({node:B,childStyle:H,layer:Ge,z:Me,rect:Y})}D.sort((B,H)=>B.layer-H.layer||B.z-H.z);for(const{node:B,childStyle:H,rect:Y}of D)H?R(B,de,!1,H,Y):B.nodeType===Node.TEXT_NODE&&(t.globalAlpha=de,ki(t,B,v,d,f,M,g,N))};if(K==="contents"){pe();return}const w=$??b.getBoundingClientRect();if(ln(w)||!g(w))return;if(i){if(F)i.touched=!0;else if(!i.loose){const P=b.style;i.loose=v.animationName!=="none"||v.backgroundImage!=="none"&&v.backgroundAttachment.includes("fixed")||!!P&&!!(P.transform||P.translate||P.rotate||P.scale)}}const _={x:w.left-d,y:w.top-f,w:w.width,h:w.height},k=Bi(v.clipPath,_);k&&(t.save(),t.clip(k));try{const P=Ai(v,_);P?Li(t,_,P,()=>E(b,v,w,_,de,pe)):E(b,v,w,_,de,pe)}finally{k&&t.restore()}},E=(b,x,F,v,$,K)=>{let de;const ne=()=>de??=yi(x,F.width,F.height),pe=/blur\(([\d.]+)px\)/.exec(x.backdropFilter);pe&&Ci(t,v,ne(),Number(pe[1])),t.globalAlpha=$;const w=x.backgroundClip!=="text",_=w?x.backgroundColor:"";if(w&&Fo(_)&&(t.beginPath(),t.roundRect(v.x,v.y,v.w,v.h,ne()),t.fillStyle=_,t.fill()),w&&x.backgroundImage!=="none"){const P={...v};o&&(P.x=Math.max(v.x,o.left-d),P.y=Math.max(v.y,o.top-f),P.w=Math.min(v.x+v.w,o.right-d)-P.x,P.h=Math.min(v.y+v.h,o.bottom-f)-P.y);const D=x.backgroundAttachment.includes("fixed")?{x:-d,y:-f,w:innerWidth,h:innerHeight}:v;t.save(),t.beginPath(),t.roundRect(v.x,v.y,v.w,v.h,ne()),t.clip(),Ri(t,x,D,P,l),t.restore()}if(x.borderWidth!=="0px"){const P=Di.map(Me=>({width:parseFloat(x[`border${Me}Width`])||0,line:x[`border${Me}Style`],color:x[`border${Me}Color`]})),[D,oe,B,H]=P.map(Me=>Me.width),Y=P.every(Me=>Me.width===D&&Me.line===P[0].line&&Me.color===P[0].color),q=[[v.x,v.y],[v.x+v.w,v.y],[v.x+v.w,v.y+v.h],[v.x,v.y+v.h]],Ge=[[v.x+H,v.y+D],[v.x+v.w-oe,v.y+D],[v.x+v.w-oe,v.y+v.h-B],[v.x+H,v.y+v.h-B]];P.forEach(({width:Me,line:se,color:Ie},Ye)=>{if(!(!(Me>0)||se==="none"||!Fo(Ie)||Y&&Ye>0)){if(t.save(),t.beginPath(),Y)t.roundRect(v.x+Me/2,v.y+Me/2,v.w-Me,v.h-Me,Mi(ne(),Me/2));else{const[Je,xe,Fe,Ce]=[q[Ye],q[(Ye+1)%4],Ge[(Ye+1)%4],Ge[Ye]];Kn(ne())&&(t.roundRect(v.x,v.y,v.w,v.h,ne()),t.clip(),t.beginPath());for(const[We,_t]of[co(Je,Ce),co(xe,Fe),co(Fe,xe),co(Ce,Je)])t.lineTo(We,_t);t.clip(),t.beginPath();const at=[(Je[0]+Ce[0])/2,(Je[1]+Ce[1])/2],Qe=[(xe[0]+Fe[0])/2,(xe[1]+Fe[1])/2];t.moveTo(...co(at,Qe)),t.lineTo(...co(Qe,at))}t.lineWidth=Me,t.strokeStyle=Ie,t.setLineDash(se==="dashed"?[4,3]:[]),t.stroke(),t.restore()}})}if(b instanceof SVGSVGElement){Ti(t,b,x.color,v,l,c);return}if(b instanceof HTMLCanvasElement){b.width&&b.height&&xo(b)&&t.drawImage(b,v.x,v.y,v.w,v.h);return}if(b instanceof HTMLImageElement){const P=b.currentSrc||b.src;if(!P)return;const D=b.complete&&b.naturalWidth&&xo(b,P)?b:Zn(P);$s(D,l)&&xo(D,P)&&tn(t,D,D.naturalWidth,D.naturalHeight,v,ne(),x);return}if(b instanceof HTMLVideoElement){b.readyState>=2&&b.videoWidth&&xo(b,b.currentSrc)&&tn(t,b,b.videoWidth,b.videoHeight,v,ne(),x);return}const k=b!==e&&x.overflow!=="visible"&&b!==document.body&&b!==document.documentElement;k&&(t.save(),t.beginPath(),t.roundRect(v.x,v.y,v.w,v.h,ne()),t.clip()),K(),k&&t.restore()};R(e,1);for(let b=0;b<m.length;b++){if(s){const x=m[b].element.getBoundingClientRect();if(!(x.right>s.left&&x.left<s.right&&x.bottom>s.top&&x.top<s.bottom))continue}R(m[b].element,m[b].opacity,!0)}t.globalAlpha=1}function Os(t,e,a,n,o){_o(t,e,{...o,origin:a,region:{left:a.left-n,top:a.top-n,right:a.left+a.width+n,bottom:a.top+a.height+n}})}function pt(t,e,{omega:a,zeta:n},o){const s=t.x-e;if(n>.9995){const c=t.v+a*s,i=Math.exp(-a*o);t.x=e+(s+c*o)*i,t.v=(t.v-a*c*o)*i}else{const c=a*Math.sqrt(1-n*n),i=(t.v+n*a*s)/c,d=Math.exp(-n*a*o),f=Math.cos(c*o),m=Math.sin(c*o),g=(s*f+i*m)*d;t.x=e+g,t.v=d*c*(i*f-s*m)-n*a*g}const r=Math.max(1,Math.abs(e)),l=Math.abs(t.x-e)<5e-4*r&&Math.abs(t.v)<.005*r;return l&&(t.x=e,t.v=0),!l}const vo={amount:3.55,stack:3,select:.45,selectReach:1.6,selectSpread:1.2,selectLeave:.5,reach:1.65,spread:3,hold:.2,riseSpeed:60,fadeSpeed:5.5,spreadSpeed:5,cover:.9,coverUntil:.1,coverFadeSpeed:10,halo:.35},vt={line:1,band:.7,depth:.58,fall:1,soft:1,gain:1.8,dim:.65,under:.08,underFull:.24,reach:.55,reachMin:24,reachMax:96,near:.25,mid:.35,far:.4,bounce:.6,tint:1,fade:600},as={...vo,reach:.7,spread:.7,riseSpeed:24,coverUntil:.5},zi={hold:.05,riseSpeed:90,fadeSpeed:11,spreadSpeed:10},Bs={...vo,stack:3.5,hold:.5},Ni={...as,stack:Bs.stack,hold:Bs.hold},ia={strength:.3,strengthDark:.16,press:1,size:.9,sizeMin:36,sizeMax:180,rise:.24,riseBounce:.2,fade:.42},da={press:{omega:16,zeta:.6},hoverX:{omega:17,zeta:.42},hoverY:{omega:12,zeta:.34},dropletOut:{omega:5,zeta:.72},dropletIn:{omega:13,zeta:.7},budBody:{omega:9,zeta:.6},budOut:{omega:10.8,zeta:.75},budIn:{omega:31.46,zeta:1},slide:{omega:14,zeta:.75},drag:{omega:40,zeta:.999}},Xt={smallUntil:72,smallReach:4,smallReachPerPx:.15,reach:3,reachPerPx:.04,reachMax:10,resistance:.55,follow:.18,followPerPx:5e-4,release:.5,releaseBounce:.42,stretch:.5,stretchPerSpeed:7e-5,stretchPerDrift:5e-5,smallStretchMax:.2,stretchMax:.12,driftIn:12,driftOut:10},Ha={on:!0,reach:1.2,reachMin:2,reachMax:6,light:.07,lightFade:1};function er(t){return Math.min(Math.max(Ha.reach*t,Ha.reachMin),Math.max(Ha.reachMin,Ha.reachMax))}const za={wait:.117,lead:.05,stagger:.02,from:.5,seed:.35,grown:.55,grownStep:.05,overshoot:.06,softness:.26},no=new WeakSet,So={stretch:{open:2.12,close:1.12},morph:{open:3.4,close:2.08},menu:{open:.4,close:.27}};let $i="default";const Oi=t=>t??$i,tr=`[data-glass-tempo=quick]{--glass-swap-time:.25s;--glass-swap-ease:cubic-bezier(0.23,1,0.32,1);--glass-letter-time:.25s;--glass-letter-ease:cubic-bezier(0.23,1,0.32,1)}
[data-glass-tempo=default]{--glass-swap-time:.38s;--glass-swap-ease:cubic-bezier(.2,.8,.2,1);--glass-letter-time:.4s;--glass-letter-ease:ease-out}`;function cn(t,e,a=.55){return e>0?Math.sign(t)*e*(1-1/(Math.abs(t)*a/e+1)):0}const Ii={weight:6,openSpeed:11,openDamping:1,closeSpeed:26,detachAt:.1,snapSpeed:5.6,neckSoftness:50,neckPull:11,kick:6,recoilSpeed:4,recoilDamping:1,triggerJolt:0,panelJolt:0,triggerSag:6,itemsAt:.85,itemsGap:.06,itemsFade:.22,smallNeckSoftness:14,smallEdgeFade:1,smallEdgeReach:.5,smallNeck:.6,smallNeckWide:1.2},st={openSpeed:30,openDamping:1,crossSpeed:16,crossDamping:.58,pinch:0,calmSpeed:12,closePace:1.7,labelOut:.02,contentFade:.75,labelBlur:0,contentBlur:5.5,zoom:1,seed:1,cornersFrom:.3,weight:8,kick:8,swingSpeed:17.5,swingDamping:.6,throw:80,openDelay:.1,drop:60,dropDelay:.2,dropSpeed:9,dropDamping:1,closeDelay:0,closeSoft:1,closeSpeed:14,closeFade:.12,closeGlowReach:1,frostFrom:0,frostTo:.05},yt={open:.94,openBounce:.18,close:.56,closeBounce:.1,reach:.43,reachBounce:.47,size:.33,sizeBounce:0,reachAcross:.54,reachAcrossBounce:.28,sizeAcross:.58,sizeAcrossBounce:.2,round:.5,roundFrom:.55,roundUntil:.85,labelFrom:.01,labelTo:.12,labelBlur:3,contentFrom:.3,contentTo:.7,closeFade:.12,contentBlur:8,contentZoom:.22,contentZoomFrom:.45,frostFrom:0,frostTo:.3},Re=(t,e,a)=>t+(e-t)*a,X=(t,e=0,a=1)=>Math.max(e,Math.min(a,t)),bt=(t,e,a)=>{const n=X((a-t)/(e-t));return n*n*(3-2*n)},ao=(t,e,a)=>[Re(t[0],e[0],a),Re(t[1],e[1],a),Re(t[2],e[2],a)],ar=t=>`rgb(${Math.round(t[0]*255)} ${Math.round(t[1]*255)} ${Math.round(t[2]*255)})`,Ui=t=>!!t&&t!=="transparent"&&!/rgba\(.*,\s*0\)$/.test(t)&&!/\/\s*0\)$/.test(t);function yo(t){for(let e=t;e;e=e.parentElement){const a=getComputedStyle(e).backgroundColor;if(Ui(a))return a}return getComputedStyle(document.documentElement).colorScheme.includes("dark")?"black":"white"}const Ao=120,un=["uDrops[0]","uDrops[1]","uDrops[2]","uDrops[3]"],Wi=`#version 300 es
in vec2 a;
void main() { gl_Position = vec4(a, 0.0, 1.0); }
`,Gi=`#version 300 es
precision highp float;
uniform sampler2D uWas, uNext;
uniform vec4 uMix;
out vec4 o;
void main() {
  vec2 st = gl_FragCoord.xy / vec2(textureSize(uNext, 0)) + uMix.xy;
  o = mix(textureLod(uWas, st, 0.0), texelFetch(uNext, ivec2(gl_FragCoord.xy), 0), uMix.z);
}
`,Xi=`#version 300 es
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
`;function ji(){const t=document.createElement("canvas"),e=t.getContext("webgl2",{alpha:!0,premultipliedAlpha:!0,antialias:!1,depth:!1,stencil:!1});if(!e)return null;const a=(u,h)=>{const S=e.createShader(u);return S?(e.shaderSource(S,h),e.compileShader(S),S):null},n=a(e.VERTEX_SHADER,Wi),o=a(e.FRAGMENT_SHADER,Xi),s=e.createProgram();if(!n||!o||!s)return null;if(e.attachShader(s,n),e.attachShader(s,o),e.linkProgram(s),!e.getProgramParameter(s,e.LINK_STATUS)){for(const u of[n,o])e.getShaderParameter(u,e.COMPILE_STATUS)||console.warn("[liquid-glass] shader failed to compile",e.getShaderInfoLog(u));return null}e.useProgram(s),e.bindBuffer(e.ARRAY_BUFFER,e.createBuffer()),e.bufferData(e.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),e.STATIC_DRAW);const r=e.getAttribLocation(s,"a");e.enableVertexAttribArray(r),e.vertexAttribPointer(r,2,e.FLOAT,!1,0,0);const l=()=>{const u=document.createElement("canvas");return{canvas:u,ctx:u.getContext("2d")}},c=u=>{e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_S,e.CLAMP_TO_EDGE),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_T,e.CLAMP_TO_EDGE),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MAG_FILTER,e.LINEAR),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,u?e.LINEAR_MIPMAP_LINEAR:e.LINEAR)},i=u=>{const h=e.createTexture();return e.bindTexture(e.TEXTURE_2D,h),e.texImage2D(e.TEXTURE_2D,0,e.RGBA,1,1,0,e.RGBA,e.UNSIGNED_BYTE,new Uint8Array(4)),c(u),u&&e.generateMipmap(e.TEXTURE_2D),h},d=l(),f=(u,h,S,A)=>u.tex&&u.w===h&&u.h===S?(e.bindTexture(e.TEXTURE_2D,u.tex),!1):(u.tex&&e.deleteTexture(u.tex),u.tex=e.createTexture(),e.bindTexture(e.TEXTURE_2D,u.tex),c(A),e.texStorage2D(e.TEXTURE_2D,A?Math.floor(Math.log2(Math.max(h,S)))+1:1,e.RGBA8,h,S),u.w=h,u.h=S,!0),m=(u,h,S,A)=>{const G=h.width,T=h.height;if(f(u,G,T,S)&&(A=null),A&&d.ctx){const p=Math.min(G,Math.max(d.canvas.width,A.w)),L=Math.min(T,Math.max(d.canvas.height,A.h));(d.canvas.width!==p||d.canvas.height!==L)&&(d.canvas.width=p,d.canvas.height=L),A={x:Math.min(A.x,G-p),y:Math.min(A.y,T-L),w:p,h:L};const Q=d.ctx;Q.globalCompositeOperation="copy",Q.imageSmoothingEnabled=!1,Q.drawImage(h,A.x,A.y,A.w,A.h,0,0,A.w,A.h),e.texSubImage2D(e.TEXTURE_2D,0,A.x,T-A.y-A.h,e.RGBA,e.UNSIGNED_BYTE,d.canvas)}else A=null,e.texSubImage2D(e.TEXTURE_2D,0,0,0,e.RGBA,e.UNSIGNED_BYTE,h);return S&&e.generateMipmap(e.TEXTURE_2D),A??null},g=l(),M=l();if(!g.ctx||!M.ctx)return null;const N=12,R=new Map;let E=0;const b=(u,h)=>{const S=l();return S.canvas.width=u,S.canvas.height=h,S},x=(u,h,S,A)=>{const G=`${u}x${h}|${S}x${A}`;let T=R.get(G);if(!T){if(R.size>=N){let p="",L=1/0;for(const[ge,ke]of R)ke.used<L&&([p,L]=[ge,ke.used]);const Q=R.get(p);for(const ge of Q?[Q.back,Q.front]:[])ge&&(ge.canvas.width=ge.canvas.height=0);R.delete(p)}R.set(G,T={back:b(u,h),front:null,used:0})}return S&&!T.front&&(T.front=b(S,A)),T.used=++E,T},F={most:2},v=(u,h)=>{const S=u.refraction;if(!S||u.blob?.material||X(S.blurMix??1)<1)return 0;const A=Math.max(0,S.blur??0)*Math.min(1,Math.max(.05,u.tune?.frostEdge??1))*h;return A>0?X(Math.floor(Math.log2(A*.8)-.5),0,F.most):0},$=new Map,K=l();if(!K.ctx)return null;const de=[],ne=new Map,pe=.5,w=new Set,_=.25,k=2,P=document.createElement("canvas"),D=P.getContext("2d",{willReadFrequently:!0}),oe=u=>{if(!D)return null;const h=Math.max(1,Math.round(u.width*_)),S=Math.max(1,Math.round(u.height*_));return(P.width<h||P.height<S)&&(P.width=Math.max(P.width,h),P.height=Math.max(P.height,S)),D.globalCompositeOperation="copy",D.imageSmoothingQuality="high",D.drawImage(u,0,0,u.width,u.height,0,0,h,S),D.getImageData(0,0,h,S).data},B=(u,h)=>{if(u.length!==h.length)return!0;for(let S=0;S<u.length;S++)if(Math.abs(u[S]-h[S])>k)return!0;return!1};let H;const Y=()=>{if(H!==void 0)return H;H=null;const u=a(e.FRAGMENT_SHADER,Gi),h=e.createProgram(),S=e.createFramebuffer();return!u||!h||!S||(e.attachShader(h,n),e.attachShader(h,u),e.bindAttribLocation(h,r,"a"),e.linkProgram(h),!e.getProgramParameter(h,e.LINK_STATUS))?null:(e.useProgram(h),e.uniform1i(e.getUniformLocation(h,"uWas"),4),e.uniform1i(e.getUniformLocation(h,"uNext"),5),e.useProgram(s),H={program:h,at:e.getUniformLocation(h,"uMix"),fbo:S,sure:!1})},q=u=>{[u.pic,u.next]=[u.next,u.pic],u.since=0},Ge=(u,h,S,A)=>{const G=Y();if(!G)return q(u);if(e.activeTexture(e.TEXTURE4),e.bindTexture(e.TEXTURE_2D,u.was.tex),e.activeTexture(e.TEXTURE5),e.bindTexture(e.TEXTURE_2D,u.next.tex),e.activeTexture(e.TEXTURE2),f(u.pic,u.w,u.h,!0),e.bindFramebuffer(e.FRAMEBUFFER,G.fbo),e.framebufferTexture2D(e.FRAMEBUFFER,e.COLOR_ATTACHMENT0,e.TEXTURE_2D,u.pic.tex,0),!G.sure&&(G.sure=!0,e.checkFramebufferStatus(e.FRAMEBUFFER)!==e.FRAMEBUFFER_COMPLETE))return e.bindFramebuffer(e.FRAMEBUFFER,null),H=null,q(u);e.viewport(0,0,u.w,u.h),e.useProgram(G.program),e.uniform4f(G.at,u.dx,u.dy,h,0),e.drawArrays(e.TRIANGLES,0,3),e.bindFramebuffer(e.FRAMEBUFFER,null),e.useProgram(s),e.viewport(0,0,S,A),e.generateMipmap(e.TEXTURE_2D)},Me=400,se=2e3;let Ie=!1,Ye=!1;const Je={back:i(!0),front:i(!1)};e.activeTexture(e.TEXTURE3),e.bindTexture(e.TEXTURE_2D,Je.front),e.activeTexture(e.TEXTURE0);const xe=120,Fe={reach:48,after:600};e.pixelStorei(e.UNPACK_FLIP_Y_WEBGL,!0),e.pixelStorei(e.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!0),e.uniform1i(e.getUniformLocation(s,"uBack"),0),e.uniform1i(e.getUniformLocation(s,"uFront"),1),e.uniform1i(e.getUniformLocation(s,"uAround"),2);const Ce={area:15e4,sigma:5,texel:2.5,most:3};e.uniform1i(e.getUniformLocation(s,"uFrostPic"),3);const at=e.getUniformLocation(s,"uFrostPass");let Qe=0;const We={tex:null,fbo:null,w:0,h:0,broken:!1},_t=(u,h)=>{if(We.broken)return!1;if(We.tex&&We.w>=u&&We.h>=h)return!0;const S=Math.max(We.w,u),A=Math.max(We.h,h);return We.tex&&e.deleteTexture(We.tex),We.tex=e.createTexture(),e.activeTexture(e.TEXTURE3),e.bindTexture(e.TEXTURE_2D,We.tex),c(!1),e.texStorage2D(e.TEXTURE_2D,1,e.RGBA8,S,A),We.fbo??=e.createFramebuffer(),e.bindFramebuffer(e.FRAMEBUFFER,We.fbo),e.framebufferTexture2D(e.FRAMEBUFFER,e.COLOR_ATTACHMENT0,e.TEXTURE_2D,We.tex,0),We.broken=e.checkFramebufferStatus(e.FRAMEBUFFER)!==e.FRAMEBUFFER_COMPLETE,e.bindFramebuffer(e.FRAMEBUFFER,null),We.w=S,We.h=A,!We.broken},I=new Map,Lt=u=>(I.has(u)||I.set(u,e.getUniformLocation(s,u)),I.get(u)??null),ft=[],xt=[],Rt=[],W=(u,h,S,A,G)=>{xt.push(u),Rt.push(S===void 0?1:A===void 0?2:G===void 0?3:4),ft.push(h,S??0,A??0,G??0)},nt=new Map,Ve=()=>{for(let u=0;u<xt.length;u++){const h=u*4,S=ft[h],A=ft[h+1],G=ft[h+2],T=ft[h+3];let p=nt.get(xt[u]);if(p&&p[0]===S&&p[1]===A&&p[2]===G&&p[3]===T)continue;p?[p[0],p[1],p[2],p[3]]=[S,A,G,T]:nt.set(xt[u],p=[S,A,G,T]);const L=Lt(xt[u]);Rt[u]===1?e.uniform1f(L,S):Rt[u]===2?e.uniform2f(L,S,A):Rt[u]===3?e.uniform3f(L,S,A,G):e.uniform4f(L,S,A,G,T)}},la=new WeakMap,Pt=new Set,mt=window.matchMedia("(prefers-reduced-motion: reduce)");let qt=!1;const Bt=document.createElement("canvas");Bt.width=Bt.height=1;const zt=Bt.getContext("2d",{willReadFrequently:!0}),At=/^(?:#[0-9a-f]{3,8}|(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\([^()]*\)|black|white|transparent)$/i,V=new Map,ve=u=>{if(!zt)return[1,1,1,1];const h=At.test(u)&&!/currentcolor/i.test(u),S=h?V.get(u):void 0;if(S)return[S[0],S[1],S[2],S[3]];const A=document.createElement("span");A.style.color=u,document.body.appendChild(A);const G=getComputedStyle(A).color;A.remove(),zt.clearRect(0,0,1,1),zt.fillStyle=G,zt.fillRect(0,0,1,1);const[T,p,L,Q]=zt.getImageData(0,0,1,1).data;return h&&(V.size>400&&V.clear(),V.set(u,[T/255,p/255,L/255,Q/255])),[T/255,p/255,L/255,Q/255]},ee={x:0,y:0,active:!1,moved:!1,mix:0},le={x:0,y:0,over:null,id:-1},Se=new Map;let He=!1;const Te=u=>u.canvas.parentElement,Mt=u=>!!u.blob&&Math.abs(le.x-(u.sx-u.bodyX+u.blob.x))<=u.blob.hx&&Math.abs(le.y-(u.sy+u.blob.y))<=u.blob.hy,Nt=(u,h)=>{if((Math.abs(le.x-h.sx)>h.hx||Math.abs(le.y-h.sy)>h.hy)&&!Mt(h))return!1;if(h.free)return!0;const S=Te(u);return!!S&&le.over instanceof Node&&S.contains(le.over)&&!S.matches(':disabled, [data-disabled], [aria-disabled="true"]')},Ae=u=>{const h=Te(u);for(const[S,A]of Se){const G=Te(S);if(S!==u&&!A.free&&S.visible&&h&&G&&G!==h&&h.contains(G)&&Nt(S,A))return!1}return!0},rt=(u,h,S)=>{const A=Se.get(u);if(!A)return!1;const G=A.press||A.key,T=G?ia.press:0;if(S){const p=A.glow.x!==T;return A.glow.x=T,A.glow.v=0,p}return pt(A.glow,T,G?{omega:2*Math.PI/Math.max(ia.rise,.01),zeta:X(1-ia.riseBounce,.05,1)}:{omega:2*Math.PI/Math.max(ia.fade,.01),zeta:1},h)},Ne=":is([role=option],[role=menuitem],[data-glass-item],[data-glass-pick])",ye=new Map,Le=(u,h=!1)=>{if(h)return{...Le(u),...zi};if(u<=0)return vo;if(u>=1)return as;const S={...vo};for(const A of Object.keys(S))S[A]=Re(vo[A],as[A],u);return S},Oe=(u,h,S,A,G,T=!1,p=!1)=>{const L=Te(u);if(!L)return null;let Q=ye.get(u);Q||ye.set(u,Q={glow:{x:0,v:0},spread:{x:0,v:0},x:0,y:0,hold:0,level:0,small:0,height:0,by:-1,key:!1,choice:!1,halo:!1,brief:!1});const ge=L.getBoundingClientRect();Q.glow.x<.08&&(Q.spread.x=Q.spread.v=0),Q.x=h===void 0?0:X(h-(ge.left+ge.width/2),-ge.width/2,ge.width/2),Q.y=S===void 0?0:X(S-(ge.top+ge.height/2),-ge.height/2,ge.height/2),Q.choice=!!A,Q.halo=T,Q.brief=p,Q.height=(A??G??L).offsetHeight,Q.small=A?0:1-bt(2,2.4,(G??L).offsetWidth/Math.max(Q.height,1));const ke=Le(Q.small,Q.brief);return Q.level=Math.min(Math.max(Q.glow.x,0)+(A?ke.select:1),ke.stack),Q.hold=ke.hold,fe(),Q},Be=(u,h,S)=>{const A=ye.get(u);if(!A)return!1;if(S){const ge=A.glow.x!==0;return A.glow.x=A.glow.v=A.spread.x=A.spread.v=A.hold=0,ge}const G=A.by!==-1||A.key||A.hold>0,T=A.hold>0;A.hold=Math.max(0,A.hold-h);const p=Le(A.small,A.brief),L=pt(A.glow,G?A.level:0,{omega:G?p.riseSpeed:p.fadeSpeed,zeta:1},h),Q=pt(A.spread,G||A.glow.x>.004?1:0,{omega:p.spreadSpeed,zeta:1},h);return T||L||Q&&A.glow.x>.004},me=u=>{const h=ye.get(u);if(!h||h.glow.x<=.004)return;const S=Le(h.small,h.brief),A=Math.max(.5,u.grow??1),G=X(h.spread.x),T=h.choice?S.selectReach+S.selectSpread*G:S.reach+S.spread*G;return{x:h.x/A,y:h.y/A,r:h.height*T,amount:Math.max(0,h.glow.x)*S.amount,blob:1,halo:h.halo?{around:"body",amount:S.halo}:void 0}},ze=new Map,it=u=>{let h=ze.get(u);return h||ze.set(u,h={x:{x:0,v:0},y:{x:0,v:0},by:null,driftX:0,driftY:0,own:null,moved:"",scaled:""}),h},ut=(u,h)=>{const S=u.getBoundingClientRect();return{x:S.left+S.width/2-h.x.x,y:S.top+S.height/2-h.y.x}},ca=(u,h)=>{h.by=null,u.held=!1},ba=(u,h,S)=>{const A=ze.get(u);if(!A&&u.grow===void 0)return!1;const G=Te(u);if(!G)return!1;const T=A??it(u);T.by&&u.pull!==!0&&ca(u,T);let p=1,L=1,Q=!1;if(S)T.x.x=T.x.v=T.y.x=T.y.v=T.driftX=T.driftY=0;else if(T.by||T.x.x!==0||T.y.x!==0||T.x.v!==0||T.y.v!==0||T.driftX!==0||T.driftY!==0){const Ke=Math.max(G.offsetWidth,1),ct=Math.max(G.offsetHeight,1),gt=Math.max(Ke,ct),Tt=gt<=Xt.smallUntil;let Xe=0,tt=0;const _e=T.by;if(_e){const Dt=ut(G,T),xa=Tt?_e.nowX-_e.x-(Dt.x-_e.cx):_e.nowX-X(_e.nowX,Dt.x-Ke/2,Dt.x+Ke/2),La=Tt?_e.nowY-_e.y-(Dt.y-_e.cy):_e.nowY-X(_e.nowY,Dt.y-ct/2,Dt.y+ct/2),Ra=Tt?Xt.smallReach+Xt.smallReachPerPx*gt:Math.min(Xt.reachMax,Xt.reach+Xt.reachPerPx*gt);Xe=cn(xa,Ra,Xt.resistance),tt=cn(La,Ra,Xt.resistance),h>0&&(T.driftX+=((Dt.x-_e.lastX)/h-T.driftX)*Math.min(1,h*Xt.driftIn),T.driftY+=((Dt.y-_e.lastY)/h-T.driftY)*Math.min(1,h*Xt.driftIn)),_e.lastX=Dt.x,_e.lastY=Dt.y}else T.driftX=Math.abs(T.driftX)<1?0:T.driftX*Math.exp(-h*Xt.driftOut),T.driftY=Math.abs(T.driftY)<1?0:T.driftY*Math.exp(-h*Xt.driftOut);const St=_e?{omega:2*Math.PI/(Xt.follow+Xt.followPerPx*_e.size),zeta:1}:{omega:2*Math.PI/Xt.release,zeta:1-Xt.releaseBounce},ea=pt(T.x,Xe,St,h),Vt=pt(T.y,tt,St,h),sa=Tt?Xt.smallStretchMax:Xt.stretchMax,je=(Dt,xa,La)=>Math.min(sa,Xt.stretch*Math.abs(Dt.x)/xa+Xt.stretchPerSpeed*Math.abs(Dt.v)+Xt.stretchPerDrift*Math.abs(La)),It=je(T.x,Ke,T.driftX),ga=je(T.y,ct,T.driftY);p=(1+It)/Math.sqrt(1+ga),L=(1+ga)/Math.sqrt(1+It),Q=!!_e||ea||Vt||T.driftX!==0||T.driftY!==0}const ge=Math.abs(T.x.x)>.01||Math.abs(T.y.x)>.01,ke=`${T.x.x.toFixed(3)}px`,ue=`${T.y.x.toFixed(3)}px`,z=ge?T.own?`calc(${T.own[0]} + ${ke}) calc(${T.own[1]??"0px"} + ${ue})`:`${ke} ${ue}`:"",ie=u.grow??1,ce=Math.abs(p-1)<1e-4&&Math.abs(L-1)<1e-4,Pe=ce?ie===1?"":ie.toFixed(4):`${(ie*p).toFixed(5)} ${(ie*L).toFixed(5)}`;(z!==T.moved||Pe!==T.scaled)&&(Q=!0),z!==T.moved&&(G.style.translate=T.moved=z),Pe!==T.scaled&&(G.style.scale=T.scaled=Pe);const et=u.pulled??(u.pulled={x:0,y:0,sx:1,sy:1});return et.x=ge?T.x.x:0,et.y=ge?T.y.x:0,et.sx=ce?1:p,et.sy=ce?1:L,Q},Ma=u=>{const h=ee.x-u.screenX,S=ee.y-u.screenY,A=Math.hypot(h,S),G=u.cursorLight?ee.mix:0;return{aim:G>0&&A>.5?Math.round(Math.atan2(S,h)*(360/Math.PI))*Math.PI/360:-Math.PI/2,mix:G}},Ea=(u,h)=>{const S=h.pointerLight!==!1?X(u.glow.x):0;if(S<=0)return null;const A=.2126*h.surface[0]+.7152*h.surface[1]+.0722*h.surface[2],G=u.onBlob&&u.blob?Math.max(u.blob.hx,u.blob.hy):Math.max(h.hx,h.hy),T=X(ia.size*2*G,ia.sizeMin,Math.max(ia.sizeMin,ia.sizeMax));return[u.x,u.y,T,S*X(Re(ia.strengthDark,ia.strength,bt(.25,.6,A)))]},qe=4,Zt=Array.from({length:qe},(u,h)=>["uNear","uNearShape","uNearTint","uNearLine","uNearLook","uNearShade","uNearMirror","uNearGlow","uNearLight"].map(S=>`${S}[${h}]`)),Jt=Array.from({length:qe},(u,h)=>`uNearPair[${h}]`),Ft=Zt[0].length*4+2,oa=u=>u.refraction?u.strength*Math.max(0,u.tune?.mirror??1)*X((1-u.refraction.frost)/.4):0,ua=u=>{const h=u.reflection?X(u.reflection.height*vt.reach,vt.reachMin,Math.max(vt.reachMin,vt.reachMax)):0;return{deep:Math.max(.01,vt.depth)*Math.max(1,Math.min(u.hx,u.hy,h||1/0)),reach:oa(u)>0&&u.reflection?h:0,soft:Math.max(0,vt.soft)*h}},jt=new Map;let Fa=new Set,ma=!1;const qa=(u,h)=>{const S=Te(u);if(!S||!h||h.width<2||h.height<2)return null;const A=h.scale&&h.scale>0?h.scale:1,G=Math.max(0,Math.min(h.radius,h.hx-.5,h.hy-.5)),T=h.refraction?(h.band??0)*h.unit:0;return{v:u,m:h,host:S,g:A,sx:h.screenX,sy:h.screenY,x:h.screenX+h.bodyX*A,y:h.screenY,hx:Math.max(h.hx,.5*h.unit)*A,hy:Math.max(h.hy,.5*h.unit)*A,r:G*A,fr:Math.min(Math.max(G,T),Math.max(0,Math.min(h.hx,h.hy)-.5))*A,rest:Ao*h.unit*A,du:h.unit*A}},Ya=u=>Number.parseInt(getComputedStyle(u).zIndex)||0,C=(u,h,S,A,G)=>{const T=1/u.du,p=h.m,L=p.refraction,Q=p.border?Math.max(0,p.borderWidth??1):0,ge=p.border??p.color;G.push((h.x-u.sx)*T,(h.y-u.sy)*T,h.hx*T,h.hy*T),G.push(h.r*T,h.fr*T,Math.max(S*T,.001),Math.max(p.bevel,2)*h.du*T),G.push(p.color[0],p.color[1],p.color[2],L?X(L.frost):0),G.push(ge[0],ge[1],ge[2],Q>0?X(p.borderAlpha??1):0),G.push((L?.refract??0)*h.du*T,L?1:0,Q*h.g*T,Ma(p).aim),G.push(p.shadow*p.strength,p.shadowSoftness*h.du*T,p.shadowOffset*h.du*T,h.du*T);const ke=ua(p),ue=oa(u.m);G.push(ke.deep*h.g*T,ke.reach*h.g*T,ke.soft*h.g*T,ue>0?oa(p)/ue:0);const z=p.glow??me(h.v);z?G.push((h.sx+z.x*h.g-u.sx)*T,(h.sy+z.y*h.g-u.sy)*T,z.r*h.g*T,Math.max(0,z.amount)):G.push(0,0,1,0);const ie=Se.get(h.v),ce=ie?Ea(ie,p):null;ce?G.push((h.sx+ce[0]*h.g-u.sx)*T,(h.sy+ce[1]*h.g-u.sy)*T,ce[2]*h.g*T,ce[3]):G.push(0,0,1,0);const[Pe,et]=[Ya(u.host),Ya(h.host)];G.push((Pe!==et?et>Pe:u.host.compareDocumentPosition(h.host)&Node.DOCUMENT_POSITION_FOLLOWING)?1:0,A)},U=u=>{const h=[],S=new Set;for(const p of Pt){if(p.button!==!0||!p.visible)continue;S.add(p);let L=u.get(p);L===void 0&&u.set(p,L=p.lens(!1));const Q=qa(p,L);Q&&h.push(Q)}Fa=S;const A=new Set,G=new Set,T=new Set;for(const p of h){const L=[];for(const z of h){if(z===p||p.host.contains(z.host)||z.host.contains(p.host))continue;const ie=er(Math.min(p.rest,z.rest));if(ie<=0)continue;const ce=Math.max(Math.abs(z.x-p.x)-p.hx-z.hx,Math.abs(z.y-p.y)-p.hy-z.hy),Pe=ie*(1-bt(.5,1,ce/ie));Pe>.05&&L.push({b:z,gap:ce,k:Pe,join:(1-bt(ie/4,ie/2,ce))*X(Ha.light)})}L.sort((z,ie)=>z.gap-ie.gap);const Q=[],ge=[];for(const{b:z,k:ie,join:ce}of L.slice(0,qe))C(p,z,ie,ce,Q),ge.push(z.host);const ke=jt.get(p.v);((ke?.length??0)!==Q.length||Q.some((z,ie)=>z!==ke[ie]))&&A.add(p.v),Q.length?(jt.set(p.v,Q),T.add(p.v)):jt.delete(p.v);const ue=p.v.near??[];(ue.length!==ge.length||ge.some(z=>!ue.includes(z)))&&(p.v.near=ge.length?ge:void 0,G.add(p.v))}for(const p of[...jt.keys()])T.has(p)||(jt.delete(p),A.add(p));return{changed:A,regrouped:G}},j={grain:32,most:.85},J=(u,h,S,A,G,T)=>{const p=h.refraction;if(!p?.part||T||(p.blur??0)>0||(p.radial??0)>0||p.bezel&&p.bezel.depth>0||p.magnify<=-1||h.blob||h.droplet&&h.droplet.r>0||h.droplets?.length||u.button===!0&&Ha.on&&jt.get(u)?.length)return null;const L=h.unit,Q=p.magnify>=0?1:1/(1+p.magnify),ge=Math.max(h.hx,L/2)+2,ke=Math.max(h.hy,L/2)+2,ue=Math.abs(p.refract)*(1+.35*Math.abs(p.dispersion))*L,z=Math.max(p.blurCenter,p.blurEdge)+Math.log2(Math.max(L*S/2.27,.001)),ie=2**(Math.ceil(Math.max(z,0))+2)+4,ce=(gt,Tt,Xe)=>{const tt=Math.max(0,Math.floor(X(gt*S,0,Xe)-ie)),_e=Math.min(Xe,Math.ceil(X(Tt*S,0,Xe)+ie)),St=Math.min(Xe,Math.ceil((_e-tt)/j.grain)*j.grain);return[Math.max(0,Math.min(tt,Xe-St)),St]},[Pe,et]=ce(h.cx+Math.min(0,Q*(h.bodyX-ge))-ue,h.cx+Math.max(0,Q*(h.bodyX+ge))+ue,A),[Ke,ct]=ce(h.cy-Q*ke-ue,h.cy+Q*ke+ue,G);return et*ct<j.most*A*G?{x:Pe,y:Ke,w:et,h:ct}:null},be=(u,h)=>!u||!!h&&u.x<=h.x&&u.y<=h.y&&u.x+u.w>=h.x+h.w&&u.y+u.h>=h.y+h.h,Ee={pad:3,most:.85},re=(u,h,S,A,G,T)=>{if(G||T||u.blob||u.droplet&&u.droplet.r>0||u.droplets?.length)return null;const p=u.unit,L=Math.max(u.hx/p,.5),Q=Math.max(u.hy/p,.5);let ge=L,ke=Q,ue=Q;if(u.shadow*u.strength>0){const gt=u.shadowSoftness,Tt=u.shadowOffset;if(!(gt>0)||!Number.isFinite(Tt))return null;ge=L+1.5*gt,ke=Q+Math.max(0,gt-Tt,1.5*gt-1.6*Tt),ue=Q+Math.max(0,gt+Tt,1.5*gt+1.6*Tt)}const z=p*h,ie=(u.cx+u.bodyX)/p,ce=u.cy/p,Pe=Math.max(0,Math.floor((ie-ge)*z)-Ee.pad),et=Math.min(S,Math.ceil((ie+ge)*z)+Ee.pad),Ke=Math.max(0,Math.floor((ce-ke)*z)-Ee.pad),ct=Math.min(A,Math.ceil((ce+ue)*z)+Ee.pad);return et>Pe&&ct>Ke&&(et-Pe)*(ct-Ke)<Ee.most*S*A?{x:Pe,y:Ke,w:et-Pe,h:ct-Ke}:null},Ze=(u,h,S,A,G=!1,T=!1)=>{const p=A!==void 0?A:u.lens(h);let L=la.get(u);if(L||la.set(u,L={sent:[],box:""}),!p||p.width<2||p.height<2){u.ctx.clearRect(0,0,u.canvas.width,u.canvas.height),L.sent.length=0;return}const Q=`${p.left}|${p.top}|${p.width}|${p.height}`;if(Q!==L.box){L.box=Q;const te=u.canvas.style;te.left=`${p.left}px`,te.top=`${p.top}px`,te.width=`${p.width}px`,te.height=`${p.height}px`}const ge=Math.min(window.devicePixelRatio||1,2),ke=Math.max(2,Math.round(p.width*ge)),ue=Math.max(2,Math.round(p.height*ge));(u.canvas.width!==ke||u.canvas.height!==ue)&&(u.canvas.width=ke,u.canvas.height=ue,L.sent.length=0);const z=p.unit,ie=p.refraction;let ce=!0,Pe,et;const Ke=!!ie&&ie.paint.length>1,ct=v(p,ge),gt=ie?.part?J(u,p,ge,ke,ue,ct):null;if(ie){Pe=$.get(u),Pe||$.set(u,Pe={back:{tex:null,w:0,h:0},front:{tex:null,w:0,h:0},w:0,h:0,skip:0,at:0,held:null,near:-1/0});const te=performance.now(),fa=Pe.w===ke&&Pe.h===ue&&Pe.skip===ct,ha=be(Pe.held,gt);ee.active&&Math.abs(ee.x-p.screenX)<=p.width/2+Fe.reach&&Math.abs(ee.y-p.screenY)<=p.height/2+Fe.reach&&(Pe.near=te);const wa=T&&te-Pe.near>Fe.after;if(ce=!S&&fa&&ha&&(G||wa||te-Pe.at<xe),!ce){const Pa=ct?Math.max(2,Math.ceil(ke/2**ct)):ke,Ba=ct?Math.max(2,Math.ceil(ue/2**ct)):ue,aa=x(Pa,Ba,Ke?ke:0,Ke?ue:0);aa.back.ctx.setTransform(1,0,0,1,0,0),aa.back.ctx.clearRect(0,0,Pa,Ba),ct?aa.back.ctx.setTransform(Pa/p.width,0,0,Ba/p.height,0,0):aa.back.ctx.setTransform(ge,0,0,ge,0,0),Ke&&aa.front&&(aa.front.ctx.setTransform(1,0,0,1,0,0),aa.front.ctx.clearRect(0,0,ke,ue),aa.front.ctx.setTransform(ge,0,0,ge,0,0)),ce=ie.paint(aa.back.ctx,(aa.front??M).ctx)===!1&&fa&&ha,ce||(et=aa,Pe.w=ke,Pe.h=ue,Pe.skip=ct,Pe.at=te)}}ft.length=xt.length=Rt.length=0;const Tt=ie?X((1-ie.frost)/.4):0,Xe=p.strength*Math.max(0,p.tune?.mirror??1)*Tt,tt=Xe>.001?p.reflection:void 0;if(h&&p.reflection&&!tt){const te=ne.get(u);te&&(te.due=!0)}let _e,St=!1,ea,Vt=-1;if(tt){let te=ne.get(u);te||(Y(),ne.set(u,te={pic:{tex:null,w:0,h:0},was:{tex:null,w:0,h:0},next:{tex:null,w:0,h:0},since:0,over:0,even:!1,dx:0,dy:0,glance:null,w:0,h:0,at:0,left:0,top:0,reach:0,due:!0,timer:0,busy:!1})),ea=te;const fa=te,ha=X(tt.height*vt.reach,vt.reachMin,Math.max(vt.reachMin,vt.reachMax)),wa=Math.max(2,Math.ceil((p.width+2*ha)*pe)),Pa=Math.max(2,Math.ceil((p.height+2*ha)*pe)),Ba=performance.now();if((h||tt.live&&S||te.w!==wa||te.h!==Pa||te.reach!==ha)&&(te.due=!0),!(te.due&&te.w&&u.around==="moving"&&!tt.live)){if(te.due&&te.w&&Ie&&!tt.live&&Ba-te.at<se)te.busy=!0;else if(te.due&&te.w&&Ba-te.at<Me)te.timer||(te.timer=window.setTimeout(()=>{fa.timer=0,ne.get(u)===fa&&(u.repaint=!0,fe())},Me-(Ba-te.at)));else if(te.due){te.due=!1,(K.canvas.width!==wa||K.canvas.height!==Pa)&&(K.canvas.width=wa,K.canvas.height=Pa);const aa=K.ctx;aa.setTransform(1,0,0,1,0,0),aa.clearRect(0,0,wa,Pa),aa.setTransform(pe,0,0,pe,ha*pe,ha*pe),tt.paint(aa,ha),_e=te,te.since&&Ba-te.since>=te.over&&q(te);const Ks=Math.max(0,tt.live?Math.min(vt.fade,Me):vt.fade),Zs=te.pic.tex!==null&&te.w===wa&&te.h===Pa&&te.reach===ha,ds=Ks>0?oe(K.canvas):null;Zs&&ds&&te.glance&&B(ds,te.glance)&&Y()?(St=!0,te.since=Ba,te.over=Ks,te.even=!!tt.live,te.dx=(p.left-te.left)*pe/wa,te.dy=-(p.top-te.top)*pe/Pa):Zs||(te.since=0),te.glance=ds,te.w=wa,te.h=Pa,te.at=Ba,te.left=p.left,te.top=p.top,te.reach=ha,de.push(te),ce=!1}}if(te.since){ce=!1;const aa=(Ba-te.since)/te.over;Vt=aa>=1?1:te.even?aa:.5-.5*Math.cos(Math.PI*aa),aa<1&&w.add(u)}W("uAroundBox",(te.left-p.left-te.reach)/z,(te.top-p.top-te.reach)/z,te.w/pe/z,te.h/pe/z),W("uAroundScale",pe*z),W("uReach",ha/z)}else W("uAroundBox",0,0,1,1),W("uAroundScale",1),W("uReach",0);W("uTextured",ie?1:0),W("uRefract",ie?.refract??0),W("uMag",ie?.magnify??0),W("uDisp",ie?.dispersion??0),W("uBlurCenter",ie?.blurCenter??0),W("uBlurEdge",ie?.blurEdge??0),W("uBlurShift",Math.log2(Math.max(z*ge/2.27,.001))),W("uFrost",ie?.frost??0),W("uBackSkip",ct),W("uFrostBlur",Math.max(0,ie?.blur??0)/z),W("uFrostMix",X(ie?.blurMix??1));const sa=Math.max(0,ie?.radial??0);W("uRadial",sa*window.innerWidth/z,sa*window.innerHeight/z);const je=ie?.bezel&&ie.bezel.depth>0?ie.bezel:void 0;W("uBezel",je?je.depth/z:0,je?je.bend/z:0,je?X(je.zoom??1,.25,8):1,je?Math.max(0,je.split??0):0),W("uBezelShine",je?X(je.shine??0):0),W("uCssPx",1/z),W("uSize",ke,ue),W("uRoom",Math.max(0,p.room?.x??0)*ge,Math.max(0,p.room?.top??0)*ge),W("uUnit",z*ge),W("uDevicePx",1/(z*ge)),W("uCenter",p.cx/z,p.cy/z),W("uHalf",Math.max(p.hx/z,.5),Math.max(p.hy/z,.5));const It=Math.max(0,Math.min(p.radius,p.hx-.5,p.hy-.5)/z);W("uRadius",It);const ga=ie?je?je.depth/z:p.band??0:0;W("uBand",ga);const Dt=te=>Math.min(Math.max(te,ga),Math.max(0,(Math.min(p.hx,p.hy)-.5)/z));W("uFieldRadius",Dt(It));const[xa,La,Ra,Va]=p.corners?p.corners.map(te=>Math.max(0,Math.min(te,p.hx-.5,p.hy-.5)/z)):[It,It,It,It];W("uCorners",xa,La,Ra,Va),W("uFieldCorners",Dt(xa),Dt(La),Dt(Ra),Dt(Va)),W("uBodyX",p.bodyX/z),W("uDrop",(p.droplet?.x??0)/z,(p.droplet?.r??0)/z,(p.droplet?.k??0)/z);const Na=p.droplets,Mo=Na?Math.min(un.length,Na.length):0;W("uDropCount",Mo);for(let te=0;te<Mo;te++)W(un[te],Na[te].x/z,Na[te].y/z,Na[te].r/z,Na[te].k/z);const ta=p.blob;W("uBlob",(ta?.x??0)/z,(ta?.y??0)/z,(ta?.hx??0)/z,(ta?.hy??0)/z),W("uBlobShape",(ta?.r??0)/z,(ta?.k??0)/z),W("uBlobNeck",(ta?.neck?.x??0)/z,(ta?.neck?.w??0)/z),W("uBlobFade",ta?.fade?.amount??0,ta?.fade?.reach??.5);const Ta=ta?.material;W("uBlobMat",X(Ta?.frost??0),Math.max(0,Ta?.blur??0)/z,Math.max(.05,Ta?.bendCurve??1.6),.35*Math.max(.05,Ta?.bendDepth??1)),W("uBlobLine",Math.max(0,Ta?.borderWidth??0)/z,X(Ta?.borderAlpha??0),Ta?1:0,X(Ta?.borderShade??1));const na=Ta?.color??p.color;W("uBlobLook",na[0],na[1],na[2],Math.max(0,Ta?.saturation??p.tune?.saturation??1)),W("uBevel",Math.max(p.bevel,2));const Ut=p.tune??{};W("uRim",.55*p.strength*(Ut.rim??1)),W("uCaustic",.08*p.strength*(Ut.caustic??1)),W("uInner",.1*p.strength*(Ut.inner??1)),W("uTopRefl",.3*p.strength*(Ut.reflection??1)),W("uTopBase",.02*p.strength*(Ut.reflection??1)),W("uRimWidth",Math.max(.05,Ut.rimWidth??1)),W("uFresnel",.02*(Ut.fresnel??1));const Ka=p.reflection?X(p.reflection.height*vt.reach,vt.reachMin,Math.max(vt.reachMin,vt.reachMax)):0,io=Math.max(.01,vt.depth)*Math.max(1,Math.min(p.hx,p.hy,Ka||1/0))/z;W("uMirror",X(vt.line)*Xe,vt.band*Xe,io,X(vt.dim)),W("uSoft",Math.max(0,vt.soft)*Ka/z);const Eo=Math.max(vt.near+vt.mid+vt.far,.001);W("uSeen",vt.near/Eo,vt.mid/Eo,vt.far/Eo,Math.max(0,vt.gain)),W("uBounce",Math.max(0,vt.bounce),X(vt.tint)*Tt),W("uFall",Math.max(.05,vt.fall)),W("uUnder",Math.max(0,vt.under),Math.max(vt.under+.001,vt.underFull)),W("uBendCurve",Math.max(.05,Ut.bendCurve??1.6)),W("uEdgeBand",.35*Math.max(.05,Ut.bendDepth??1)),W("uSaturation",Math.max(0,Ut.saturation??1)),W("uFrostEdge",Math.max(.05,Ut.frostEdge??1)),W("uShadow",p.shadow*p.strength),W("uShadowSoft",p.shadowSoftness),W("uShadowOffset",p.shadowOffset),W("uShadowFlush",p.shadowFlush?1:0),W("uSurface",...p.surface),W("uColor",...p.color),W("uEdgeClear",p.edgeClear),W("uBorder",...p.border??p.color);const Ga=p.outline&&p.outline.alpha>0?Math.max(0,p.outline.width):0;W("uBorderWidth",p.border?(Math.max(0,p.borderWidth??1)+Ga)/z:0),W("uOutline",...p.outline?.color??p.color,Ga?X(p.outline.alpha):0),W("uOutlineWidth",Ga/z),W("uBorderAlpha",X(p.borderAlpha??1));const{aim:Xa,mix:$a}=Ma(p);W("uLightDir",Math.cos(Xa),Math.sin(Xa)),W("uLightMix",$a);const ra=p.glow??me(u);W("uGlow",(ra?.x??0)/z,(ra?.y??0)/z,(ra?.r??0)/z,Math.max(0,ra?.amount??0)),W("uGlowHalo",ra?.halo?ra.halo.around==="blob"&&ta?2:1:0,X(ra?.halo?.amount??0)),W("uGlowBlob",X(ra?.blob??1));let Gt=Se.get(u);const Za=p.lightOf&&p.lightOf!==u?Se.get(p.lightOf):void 0;if(Za)Gt={...Za,x:Za.x+Za.sx-Za.bodyX-p.screenX,y:Za.y+Za.sy-p.screenY};else if(p.pointerLight!==!1){if(!Gt){const fa=Te(u);Gt={glow:{x:0,v:0},x:0,y:0,press:!1,key:!1,free:!!fa&&getComputedStyle(fa).pointerEvents==="none",sx:0,sy:0,hx:0,hy:0,bodyX:0,blob:null,onBlob:!1},Se.set(u,Gt)}Gt.sx=p.screenX+p.bodyX,Gt.sy=p.screenY,Gt.hx=p.hx,Gt.hy=p.hy,Gt.bodyX=p.bodyX,Gt.blob=ta?{x:ta.x,y:ta.y,hx:ta.hx,hy:ta.hy}:null;const te=Gt.press||le.id!==-1&&Nt(u,Gt)&&Ae(u);te!==Gt.press&&(He=!0,te&&(Gt.x=le.x-p.screenX,Gt.y=le.y-p.screenY,Gt.onBlob=Mt(Gt)&&(Math.abs(le.x-Gt.sx)>Gt.hx||Math.abs(le.y-Gt.sy)>Gt.hy))),Gt.press=te}const To=Gt?Ea(Gt,p):null;To?W("uLight",To[0]/z,To[1]/z,To[2]/z,To[3]):W("uLight",0,0,1,0);const ja=u.button===!0&&Ha.on?jt.get(u):void 0,$o=ja?Math.min(qe,ja.length/Ft):0;W("uNearCount",$o),$o&&W("uNearFade",Math.max(.01,Ha.lightFade));for(let te=0;te<$o;te++){const fa=Zt[te];for(let ha=0;ha<fa.length;ha++){const wa=te*Ft+ha*4;W(fa[ha],ja[wa],ja[wa+1],ja[wa+2],ja[wa+3])}W(Jt[te],ja[te*Ft+Ft-2],ja[te*Ft+Ft-1])}if(ce&&L.sent.length===ft.length&&ft.every((te,fa)=>te===L.sent[fa]))return;L.sent=ft.slice(),(t.width<ke||t.height<ue)&&(t.width=Math.max(t.width,ke),t.height=Math.max(t.height,ue)),e.viewport(0,0,ke,ue),e.activeTexture(e.TEXTURE0),Pe&&et?Pe.held=m(Pe.back,et.back.canvas,!0,gt):e.bindTexture(e.TEXTURE_2D,Pe?.back.tex??Je.back),e.activeTexture(e.TEXTURE1),Pe&&et?.front&&Ke?m(Pe.front,et.front.canvas,!1):e.bindTexture(e.TEXTURE_2D,Ke&&Pe?.front.tex||Je.front),_e&&St?([_e.pic,_e.was]=[_e.was,_e.pic],e.activeTexture(e.TEXTURE5),m(_e.next,K.canvas,!0)):_e&&(e.activeTexture(_e.since?e.TEXTURE5:e.TEXTURE2),m(_e.since?_e.next:_e.pic,K.canvas,!0)),ea?.since&&(Vt>=1?q(ea):Ge(ea,Vt,ke,ue)),e.activeTexture(e.TEXTURE2),e.bindTexture(e.TEXTURE_2D,ea?.pic.tex||Je.back),Ve();const qs=ie&&!ta?.material?Math.max(0,ie.blur??0)*Math.min(1,Math.max(.05,Ut.frostEdge??1))*ge:0,Oa=qs>=Ce.sigma&&4*p.hx*p.hy*ge*ge>=Ce.area?Math.min(Ce.most,Math.floor(qs/Ce.texel)):0,Ys=Oa>=2?Math.ceil(ke/Oa)+1:0,Vs=Oa>=2?Math.ceil(ue/Oa)+1:0;if(Oa>=2&&_t(Ys,Vs)){const te=1/(Oa*We.w),fa=1/(Oa*We.h);e.activeTexture(e.TEXTURE3),e.bindTexture(e.TEXTURE_2D,Je.front),e.bindFramebuffer(e.FRAMEBUFFER,We.fbo),e.invalidateFramebuffer(e.FRAMEBUFFER,[e.COLOR_ATTACHMENT0]),e.viewport(0,0,Ys,Vs),e.uniform4f(at,1,Oa,te,fa),e.drawArrays(e.TRIANGLES,0,3),e.bindFramebuffer(e.FRAMEBUFFER,null),e.viewport(0,0,ke,ue),e.bindTexture(e.TEXTURE_2D,We.tex),e.uniform4f(at,2,Oa,te,fa),Qe=2}else Qe&&(e.uniform4f(at,0,1,0,0),Qe=0);const va=re(p,ge,ke,ue,$o,!!ra?.halo);va&&(e.enable(e.SCISSOR_TEST),e.scissor(va.x,ue-va.y-va.h,va.w,va.h)),e.drawArrays(e.TRIANGLES,0,3),u.ctx.clearRect(0,0,ke,ue),va?(e.disable(e.SCISSOR_TEST),u.ctx.drawImage(t,va.x,t.height-ue+va.y,va.w,va.h,va.x,va.y,va.w,va.h)):u.ctx.drawImage(t,0,t.height-ue,ke,ue,0,0,ke,ue),u.drawn?.()},kt=new Set,Ue=u=>{let h=!1;for(const S of[...kt])S(u)?h=!0:kt.delete(S);return h};let dt=!1,$e=0;const Et=u=>{const h=$e?Math.min((u-$e)/1e3,.03333333333333333):.016666666666666666;$e=u,dt=Ue(h),dt?requestAnimationFrame(Et):$e=0},$t=()=>{dt||!kt.size||(dt=!0,requestAnimationFrame(Et))};let Ht=0,ht=0;const Z=u=>{if(Ht=0,qt)return;const h=ht?Math.min((u-ht)/1e3,1/30):1/60;ht=u;const S=mt.matches,A=ee.active&&!S?1:0,G=ee.mix;ee.mix+=(A-ee.mix)*Math.min(1,h*6),Math.abs(ee.mix-A)<.002&&(ee.mix=A);const T=ee.moved||ee.mix!==G;ee.moved=!1;let p=ee.mix!==A;Ie=Ye||p,Ue(h)&&(p=Ie=!0);const L=[];let Q=!1,ge=!1,ke=ma;ma=!1;for(const ue of Pt){const z=ue.step(h,S),ie=ba(ue,h,S),ce=z||ie,Pe=rt(ue,h,S),et=Be(ue,h,S),Ke=Pe||et;(ce||Ke)&&(p=Ie=!0);const ct=ue.button===!0;ct&&ue.visible!==Fa.has(ue)&&(ke=!0);let gt=w.delete(ue);if(!ue.visible)continue;const Tt=ue.repaint===!0;if(ue.around==="changed"){const Xe=ne.get(ue);Xe&&Q?ge=!0:(ue.around=void 0,Xe&&(Q=gt=Xe.due=!0))}if(ce||Ke||ue.dirty||Tt||T||gt){const Xe=!(ce||Ke||ue.dirty||Tt||T),tt=ue.dirty;ue.dirty=!1,ue.repaint=!1;const _e=!(ce||Ke||tt||Tt);ct?L.push({v:ue,refresh:tt,repaint:ce||tt||Tt,kept:Xe,lightOnly:_e}):Ze(ue,tt,ce||tt||Tt,void 0,Xe,_e)}}if(L.length||ke){const ue=new Map;for(const ce of L)ue.set(ce.v,ce.v.lens(ce.refresh));const{changed:z,regrouped:ie}=U(ue);for(const ce of L)Ze(ce.v,ce.refresh,ce.repaint||ie.has(ce.v),ue.get(ce.v),ce.kept,ce.lightOnly&&!z.has(ce.v)&&!ie.has(ce.v));for(const ce of z)ce.visible&&!L.some(Pe=>Pe.v===ce)&&Ze(ce,!1,ie.has(ce),ue.get(ce))}if(He&&(p=!0),He=!1,p)for(const ue of de)ue.busy=!0;if(de.length=0,Ye=p,p)fe();else{Ht||(ht=0);let ue=!1;for(const[z,ie]of ne)ie.busy&&(ie.busy=!1,ie.due=!0,ie.at=0,z.repaint=!0,ue=!0);ue&&fe()}(w.size||ge)&&fe()},fe=()=>{!Ht&&!qt&&(Ht=requestAnimationFrame(Z))},De=()=>{for(const u of Pt)u.dirty=!0;fe()},lt=120,ot={at:0,timer:0,boxes:new Set,beside:new Set},ae=()=>{const u=lt-(performance.now()-ot.at);if(u>1){ot.timer=window.setTimeout(ae,u);return}ot.timer=0,ot.boxes.clear();let h=!1;for(const S of ot.beside)Pt.has(S)&&(S.around="changed",h=!0);ot.beside.clear(),h&&fe()};window.addEventListener("scroll",u=>{const h=u.target instanceof Element?u.target:null;if(!(!h||!ne.size)){if(!ot.boxes.has(h)){ot.boxes.add(h);let S;for(const[A,G]of ne){if(!A.visible||!G.w||ot.beside.has(A)||h.contains(A.canvas))continue;S??=h.getBoundingClientRect();const T=A.canvas.getBoundingClientRect();S.right>T.left-G.reach&&S.left<T.right+G.reach&&S.bottom>T.top-G.reach&&S.top<T.bottom+G.reach&&(ot.beside.add(A),A.around="moving")}}ot.at=u.timeStamp,ot.timer||(ot.timer=window.setTimeout(ae,lt))}},{passive:!0,capture:!0}),window.addEventListener("pointermove",u=>{u.pointerType==="mouse"&&(ee.x=u.clientX,ee.y=u.clientY,ee.active=!0,ee.moved=!0,fe())},{passive:!0}),document.documentElement.addEventListener("pointerleave",()=>{ee.active=!1,ee.moved=!0,fe()}),window.addEventListener("pointerdown",u=>{if(u.button!==0||mt.matches||!(u.target instanceof Node)||no.has(u))return;let h=null,S=null;for(const T of Pt){const p=Te(T);if(!(T.pull!==!0||!p||!p.contains(u.target)||p.matches(':disabled, [data-disabled], [aria-disabled="true"]'))){if(ze.get(T)?.by)return;(!S||S.contains(p))&&(h=T,S=p)}}if(!h||!S)return;const A=it(h);if(!A.moved){const T=getComputedStyle(S).translate;A.own=!T||T==="none"?null:T.split(" ")}const G=ut(S,A);A.by={id:u.pointerId,x:u.clientX,y:u.clientY,nowX:u.clientX,nowY:u.clientY,cx:G.x,cy:G.y,lastX:G.x,lastY:G.y,size:Math.max(S.offsetWidth,S.offsetHeight)},A.driftX=A.driftY=0,h.held=!0,fe()},{passive:!0,capture:!0}),window.addEventListener("pointermove",u=>{for(const h of ze.values())h.by?.id===u.pointerId&&(h.by.nowX=u.clientX,h.by.nowY=u.clientY,fe())},{passive:!0,capture:!0});const we=u=>{for(const[h,S]of ze)S.by?.id===u.pointerId&&(ca(h,S),fe())};window.addEventListener("pointerup",we,{passive:!0,capture:!0}),window.addEventListener("pointercancel",we,{passive:!0,capture:!0});const he=()=>{ee.moved=!0,fe()};window.addEventListener("pointermove",u=>{u.pointerId===le.id&&(le.x=u.clientX,le.y=u.clientY,le.over=u.target,he())},{passive:!0,capture:!0}),window.addEventListener("pointerdown",u=>{u.button!==0||no.has(u)||(le.x=u.clientX,le.y=u.clientY,le.over=u.target,le.id=u.pointerId,he())},{passive:!0,capture:!0});const Wt=u=>{if(u.pointerId===le.id){le.id=-1;for(const h of Se.values())h.press=!1;he()}};window.addEventListener("pointerup",Wt,{passive:!0,capture:!0}),window.addEventListener("pointercancel",Wt,{passive:!0,capture:!0}),window.addEventListener("pointerdown",u=>{if(u.button!==0||no.has(u)||!(u.target instanceof Node))return;const h=u.target instanceof Element?u.target.closest(Ne):null,S=h&&!h.matches('[data-disabled], [aria-disabled="true"]')?h:null;let A=null,G=null;for(const p of Pt){const L=Te(p);!L||L.matches(':disabled, [data-disabled], [aria-disabled="true"]')||(p.button===!0?!(p.pressArea??L).contains(u.target):!S||p.choices===!1||!p.visible||!L.contains(S))||(!G||G.contains(L))&&(A=p,G=L)}const T=A&&Oe(A,u.clientX,u.clientY,A.button===!0?void 0:S??void 0);T&&(T.by=u.pointerId)},{passive:!0,capture:!0});const Yt=u=>{for(const h of ye.values())h.by===u.pointerId&&(h.by=-1,fe())};window.addEventListener("pointerup",Yt,{passive:!0,capture:!0}),window.addEventListener("pointercancel",Yt,{passive:!0,capture:!0});const Qt=u=>{if(u.key!==" "&&u.key!=="Enter")return;const h=u.type==="keydown";if(h&&u.repeat)return;if(!h){for(const L of ye.values())L.key=!1;return fe()}const S=document.activeElement;if(!S)return;const A=S.closest(Ne),G=A&&!A.matches('[data-disabled], [aria-disabled="true"]')?A:null;let T=null,p=null;for(const L of Pt){const Q=Te(L);if(!(!Q||Q.matches(':disabled, [data-disabled], [aria-disabled="true"]')))if(L.button===!0){if(!S.contains(L.canvas))continue;const ge=Oe(L);ge&&(ge.key=!0)}else G&&L.choices!==!1&&L.visible&&Q.contains(G)&&(!p||p.contains(Q))&&(T=L,p=Q)}if(T&&G){const L=G.getBoundingClientRect(),Q=Oe(T,L.left+L.width/2,L.top+L.height/2,G);Q&&(Q.key=!0)}fe()};window.addEventListener("keydown",Qt,!0),window.addEventListener("keyup",Qt,!0),window.addEventListener("focusout",()=>{for(const u of ye.values())u.key=!1;fe()},!0);const wt=u=>{if(u.key!==" "&&u.key!=="Enter")return;const h=u.type==="keydown";if(h&&u.repeat)return;const S=document.activeElement;for(const[A,G]of Se){const T=h&&!G.free&&!!S&&S.contains(A.canvas);T&&!G.key&&!G.press&&(G.x=G.bodyX,G.y=0),G.key=T}fe()};return window.addEventListener("keydown",wt,!0),window.addEventListener("keyup",wt,!0),window.addEventListener("focusout",()=>{for(const u of Se.values())u.key=!1;fe()},!0),new MutationObserver(De).observe(document.documentElement,{attributes:!0,attributeFilter:["class","data-theme","style"]}),new MutationObserver(De).observe(document.body,{attributes:!0,attributeFilter:["data-theme"],subtree:!0}),window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change",De),window.addEventListener("resize",De,{passive:!0}),t.addEventListener("webglcontextlost",()=>{qt=!0;for(const u of Pt)u.lost(),u.ctx.clearRect(0,0,u.canvas.width,u.canvas.height);for(const[u,h]of ze){const S=Te(u);u.held=!1,S&&h.moved&&(S.style.translate=""),S&&h.scaled&&(S.style.scale="")}ze.clear(),$t(),Zo=void 0}),{add:u=>{Pt.add(u),ma=!0,fe()},remove:u=>{Pt.delete(u),Se.delete(u),ye.delete(u),u.button===!0&&(ma=!0,fe()),jt.delete(u),Fa.delete(u),u.near=void 0;const h=ze.get(u);if(h){ze.delete(u),u.held=!1;const G=Te(u);G&&h.moved&&(G.style.translate=""),G&&h.scaled&&(G.style.scale="")}const S=ne.get(u);S&&(ne.delete(u),w.delete(u),clearTimeout(S.timer),e.deleteTexture(S.pic.tex),e.deleteTexture(S.was.tex),e.deleteTexture(S.next.tex));const A=$.get(u);A&&($.delete(u),e.deleteTexture(A.back.tex),e.deleteTexture(A.front.tex))},wake:fe,light:(u,h)=>{u.button===!0||h?.press?Oe(u,void 0,void 0,void 0,h?.on,h?.press===!0&&u.button!==!0,h?.brief):Oe(u,void 0,void 0,h?.on??Te(u)??void 0,void 0,!1,h?.brief)},lit:u=>(ye.get(u)?.glow.x??0)>.004||(Se.get(u)?.glow.x??0)>.004,drive:u=>(kt.add(u),qt?$t():fe(),()=>void kt.delete(u)),resolveColor:ve}}let Zo;function Wa(){return typeof window>"u"?null:(Zo===void 0&&(Zo=ji()),Zo)}const dn=1.08,Hi=1.04,hn=.08,qi=6,Yi=.25,fn=new WeakMap,pn=.16,mn=.15,Uo={x:24,y:20},Ro={amount:.5,in:30,out:5,even:4,back:12},Jo={after:120,apart:50};let gn=0,or=0;function sr(t,e){const a=()=>{const n=Math.max(gn,or+Jo.after)-performance.now();if(n>0)return t(window.setTimeout(a,n));gn=performance.now()+Jo.apart,t(0),e()};t(window.setTimeout(a,Jo.after))}const ms=24,gs=128,Vi=`
${tr}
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
`;function Ds(t,e){if(Object.is(t,e))return!0;if(Array.isArray(t)&&Array.isArray(e))return t.length===e.length&&t.every((o,s)=>Ds(o,e[s]));if(!O.isValidElement(t)||!O.isValidElement(e)||t.type!==e.type||t.key!==e.key)return!1;const a=t.props,n=e.props;for(const o of new Set([...Object.keys(a),...Object.keys(n)])){const s=a[o],r=n[o];if(o==="children"){if(!Ds(s,r))return!1}else if((o==="icon"||(s===null||typeof s!="object")&&typeof s!="function"||(r===null||typeof r!="object")&&typeof r!="function")&&!Object.is(s,r)&&!(typeof s=="function"&&typeof r=="function"))return!1}return!0}function Lo({children:t}){const[e,a]=O.useState({look:t,turn:0}),n=Array.isArray(t);if(!n&&!Ds(e.look,t)&&a({look:t,turn:e.turn+1}),n)return y.jsx(y.Fragment,{children:t.map((o,s)=>y.jsx(Lo,{children:o},s))});if(e.turn===0||t===null||t===void 0||typeof t=="boolean")return y.jsx(y.Fragment,{children:t});if(typeof t=="string"||typeof t=="number"){const o=String(t);return y.jsxs(y.Fragment,{children:[y.jsx("span",{"aria-hidden":!0,children:Array.from(o,(s,r)=>y.jsx("span",{"data-glass-letter":"",style:{"--glass-c":r},children:s},r))},e.turn),y.jsx("span",{className:"sr-only",children:o})]})}return y.jsx("span",{"data-glass-in":"",style:{display:"inline-flex"},children:t},e.turn)}const Po="duration-[320ms] ease-[cubic-bezier(0.4,0,0.6,1)] motion-reduce:transition-none";function nr({word:t,shown:e,keep:a=!1,children:n}){const o=O.useRef(null),s=O.useRef(null),[r,l]=O.useState();if(O.useLayoutEffect(()=>{const d=o.current,f=s.current;if(!d)return;const m=()=>{const M=parseFloat(getComputedStyle(d).width),N=f?parseFloat(getComputedStyle(f).width):0;M>0&&(N>0||!f)&&l(R=>R&&R.word===M&&R.icon===N?R:{word:M,icon:N})};m();const g=new ResizeObserver(m);return g.observe(d),f&&g.observe(f),()=>g.disconnect()},[a]),a){const d=`max(var(--glass-open, 0), ${e?1:0})`;return y.jsxs("span",{className:"inline-flex items-center",children:[n,y.jsx("span",{"aria-hidden":!e,className:`block overflow-hidden [interpolate-size:numeric-only] transition-[width,opacity] ${Po}`,style:r?{width:`calc(${r.word}px * ${d})`,opacity:d}:{maxWidth:`calc(999px * ${d})`,opacity:d},children:y.jsx("span",{ref:o,className:"block w-max ps-[var(--glass-gap,0.5em)] whitespace-nowrap",children:t})})]})}const c=r||e?"":"w-0",i=`col-start-1 row-start-1 transition-opacity ${Po}`;return y.jsxs("span",{className:`relative grid items-center overflow-hidden [interpolate-size:numeric-only] transition-[width] ${Po}`,style:{width:r&&(e?r.word:r.icon)},children:[y.jsx("span",{"aria-hidden":!e,className:`block ${i} ${c}`,style:{opacity:e?1:0},children:y.jsx("span",{ref:o,className:"block w-max whitespace-nowrap",children:t})}),y.jsx("span",{ref:s,"aria-hidden":e,className:`flex w-max items-center justify-self-start ${i}`,style:{opacity:e?0:1},children:n})]})}const xs=new WeakSet;function Ki(t){const e=Wa();if(!e||xs.has(t))return;xs.add(t);const a=new Map;let n=0;e.drive(o=>{let s=!1;const r=t.querySelectorAll("[data-glass-host]");for(const l of t.matches("[data-glass-host]")?[t,...r]:r){const c=l.getBoundingClientRect(),i=`${c.left.toFixed(2)}|${c.top.toFixed(2)}|${c.width.toFixed(2)}|${c.height.toFixed(2)}`;i!==a.get(l)&&(a.set(l,i),l.dispatchEvent(new Event("glass-measure")),s=!0)}return n=s?0:n+o,n<.25&&t.isConnected?!0:(xs.delete(t),!1)})}function Is(){return y.jsx("style",{href:"liquid-glass",precedence:"default",children:Vi})}function zo({material:t="clear",droplet:e="none",tint:a=.6,blur:n=0,backdrop:o,live:s=!1,slack:r=0,except:l,trigger:c,disabled:i=!1,swell:d=!0,pulse:f,pulseHold:m,pull:g=!0,restHeight:M,optics:N}){const R=O.useRef(null),E=O.useRef(e);E.current=e;const b=Math.max(0,typeof r=="number"?r:r.x??0),x=Math.max(0,typeof r=="number"?r:r.y??0),F=typeof r=="object"&&!!r.fixedWidth,v=O.useRef({tint:a,blur:n,optics:N,restHeight:M});v.current={tint:a,blur:n,optics:N,restHeight:M};const $=O.useRef(null);O.useEffect(()=>$.current?.(),[e,a,n,N,M]);const K=O.useRef(null),de=O.useRef(m);de.current=m;const ne=O.useRef(null),pe=O.useRef(e);O.useEffect(()=>{const _=pe.current;pe.current=e,_!==e&&_!=="none"&&e!=="none"&&ne.current?.()},[e]);const w=O.useRef(f);return O.useEffect(()=>{Object.is(w.current,f)||(w.current=f,K.current?.())},[f]),O.useEffect(()=>{const _=R.current,k=_?.parentElement,P=_?.getContext("2d"),D=i?null:Wa();if(!_||!k||!P||!D)return;const oe=t==="clear";let B=0,H=0,Y=!1,q=null,Ge=null,Me=[1,1,1],se=[[1,1,1],[1,1,1]],Ie=null,Ye=1,Je=null,xe=!1,Fe=1,Ce=!1,at=!1,Qe=!1,We=!1,_t=!1;const I={canvas:document.createElement("canvas"),ctx:null,key:"",at:0,stale:!0,fill:"",size:"",lx:0,ly:0,sx:0,sy:0,pinned:[],painted:[],pins:[],rigid:!1,ex:0,ey:0,a:1,d:1,e:0,f:0,box:{left:0,top:0,right:0,bottom:0},read:"",scrolled:!1,timer:0,near:void 0},Lt={x:0,v:0},ft={x:0,v:0},xt={x:0,v:0},Rt={x:1,v:0},W={x:0,v:0};let nt=[];const Ve=[],la=(qe,Zt,Jt,Ft)=>{const oa=`${Zt.toFixed(1)}|${Jt.toFixed(3)}|${Ft.toFixed(3)}`;if(Ve[qe]===oa)return;Ve[qe]=oa;const ua=nt[qe].el.style;ua.setProperty("--glass-drop-x",`${Zt.toFixed(1)}px`),ua.setProperty("--glass-drop-size",Jt.toFixed(3)),ua.setProperty("--glass-drop-out",Ft.toFixed(3))};let Pt=0,mt=0,qt=0,Bt=0;const zt=[];let At=0,V=0,ve=0,ee=!1;const le=()=>{ee=!1,We?(ft.v+=Uo.x,xt.v+=Uo.y):ve=pn};let Se=0,He=0,Te="",Mt="",Nt="";const Ae=qe=>{Te!==qe&&(Te=qe,qe?k.style.setProperty("--glass-bend",qe):k.style.removeProperty("--glass-bend"))},rt=()=>1+2*qi/Math.max(B,1),Ne={canvas:_,ctx:P,dirty:!0,visible:!1,button:d,pull:g&&d,grow:1,step:(qe,Zt)=>{if(Zt){Lt.x=ft.x=xt.x=Lt.v=ft.v=xt.v=0,W.x=Y&&E.current==="apart"?1:0,W.v=0;for(const Ee of zt)Ee.x=W.x,Ee.v=0;return At=W.x?0:1,He=We?1:0,V=ve=Se=0,ee=!1,Ae(""),Rt.x=1,Ne.grow=1,Fe!==1&&(Ne.dirty=!0),Fe=1,!1}const Jt=V>0;V=Math.max(0,V-qe);const Ft=ve>0;ve=Math.max(0,ve-qe);const oa=We||Jt||Ft?1:0,ua=Qe||d&&Ne.held===!0||Jt,jt=ua?Math.min(dn,rt()):oa?Math.min(Hi,rt()):1,Fa=pt(Lt,ua?1:0,da.press,qe),ma=pt(ft,oa,da.hoverX,qe),qa=pt(xt,oa,da.hoverY,qe),Ya=pt(Rt,jt,da.press,qe),C=E.current==="apart"&&Ne.visible&&!Qe,U=nt.length>0;let j=Y?pt(W,C?1:0,U?C?da.budBody:da.budIn:C?da.dropletOut:da.dropletIn,qe):!1;Bt=U&&C?Bt+qe:0;for(let Ee=0;Ee<nt.length;Ee++){const re=C&&Bt>=za.wait+(Ee?za.lead+(Ee-1)*za.stagger:0);(pt(zt[Ee]??={x:0,v:0},re?1:0,re?da.budOut:da.budIn,qe)||C&&!re)&&(j=!0)}At=X(At+(C?-1:1)*qe*12),ee&&(C||W.x<mn)&&le(),Se=X(Se+((Jt?1:0)-Se)*Math.min(1,qe*(Jt?Ro.in:Ro.out))),!Jt&&Se<.004&&(Se=0),He=X(He+(oa-He)*Math.min(1,qe*(oa>He?Ro.even:Ro.back)));const J=Se*Ro.amount*2*hn;Ae(Se?`${(1+J*(ft.x-He)*H/Math.max(B,1)).toFixed(4)} ${(1+J*(xt.x-He)).toFixed(4)}`:""),Ne.grow=Rt.x;const be=1-Fe>.004;return Fe=be?Fe+(1-Fe)*Math.min(1,qe*14):1,Fa||ma||qa||Ya||j||Jt||Ft||ee||Se>0||be||oe&&s&&Ne.visible},lens:qe=>{if(qe){B=k.offsetWidth,H=k.offsetHeight;const z=getComputedStyle(k),ie=Xe=>Xe.endsWith("%")?Math.min(B,H)*parseFloat(Xe)/100:parseFloat(Xe)||0,ce=ie(z.borderTopLeftRadius);q=ce>=Math.min(B,H)/2-.5?null:ce;const Pe=[ce,ie(z.borderTopRightRadius),ie(z.borderBottomRightRadius),ie(z.borderBottomLeftRadius)];Ge=q!==null&&Pe.some(Xe=>Math.abs(Xe-ce)>.01)?Pe:null;const et=Y,Ke=E.current==="none"?[]:[...k.children].filter(Xe=>Xe.hasAttribute("data-glass-drop"));Y=Ke.length>0;const ct=Ke.length===1?Ke[0].dataset.glassDrop:"",gt=ct==="above"||ct==="beside";nt=Ke.length>1||gt?Ke.map(Xe=>({x:Xe.offsetLeft+k.clientLeft+Xe.offsetWidth/2-B/2,y:Xe.offsetTop+k.clientTop+Xe.offsetHeight/2-H/2,r:Xe.offsetWidth/2,el:Xe})).sort((Xe,tt)=>Xe.x-tt.x).slice(0,4):[],Ve.length=0,Pt=nt.length>1?Math.max(0,B/2-(nt[0].x-nt[0].r-Math.max(0,nt[1].x-nt[1].r-nt[0].x-nt[0].r))):0,mt=ct==="above"?Math.max(0,-H/2-(nt[0].y-nt[0].r)):0,qt=ct!=="beside"?0:nt[0].x<0?-Math.max(0,-B/2-(nt[0].x-nt[0].r)):Math.max(0,nt[0].x+nt[0].r-B/2),Y!==et&&D.wake();const Tt=D.resolveColor(yo(k.parentElement));if(Me=[Tt[0],Tt[1],Tt[2]],oe){const Xe=v.current.optics,tt=.2126*Me[0]+.7152*Me[1]+.0722*Me[2],_e=Xe?.tintColor||getComputedStyle(k).getPropertyValue("--glass-tint").trim()||(tt>.5?"":Xe?.dark?.tintColor??""),St=_e?D.resolveColor(_e):null,ea=St?[St[0],St[1],St[2]]:tt>.5?[1,1,1]:[0,0,0],Vt=.2126*ea[0]+.7152*ea[1]+.0722*ea[2]>.5?"light":"dark";k.dataset.glassTone!==Vt&&(k.dataset.glassTone=Vt),xe=Vt==="dark",se=[ea,ea];const sa=xe?{...Xe,...Xe?.dark}:Xe,je=sa?.borderColor&&(sa.borderAlpha??0)>0?D.resolveColor(sa.borderColor):null;Ie=je?[[je[0],je[1],je[2]],[je[0],je[1],je[2]]]:null,Ye=je?X((sa?.borderAlpha??0)*je[3]):1;const It=(sa?.outlineAlpha??0)>0?D.resolveColor(sa?.outlineColor||"#000000"):null;Je=It?{color:[It[0],It[1],It[2]],alpha:X((sa?.outlineAlpha??0)*It[3])}:null,Fe=1,at=!0}else{const Xe="glassReady"in k.dataset,tt=k.style.transition;k.style.transition="none",Xe&&delete k.dataset.glassReady;const _e=getComputedStyle(k),St=D.resolveColor(_e.backgroundColor),ea=_e.borderTopStyle==="solid"&&parseFloat(_e.borderTopWidth)||0,Vt=D.resolveColor(_e.borderTopColor),sa=_e.backgroundImage!=="none"||_e.borderTopStyle!=="solid"&&_e.borderTopStyle!=="none";Xe&&(k.dataset.glassReady="",getComputedStyle(k).backgroundColor),k.style.transition=tt;const je=ao(Me,[St[0],St[1],St[2]],St[3]),It=ea>0&&Vt[3]>.02?ao(je,[Vt[0],Vt[1],Vt[2]],Vt[3]):null;Ce=sa||St[3]<.02&&!It;const ga=at?ao(se[0],se[1],Fe):je,Dt=at&&Ie?ao(Ie[0],Ie[1],Fe):It??je,xa=at&&(ga.some((La,Ra)=>Math.abs(La-je[Ra])>.004)||!!Ie!=!!It);se=[ga,je],Ie=It?[Dt,It]:null,Fe=xa?0:1,at=!0,xa&&D.wake()}}if(B<2||H<2)return null;if(Ce)return _t&&(_t=!1,delete k.dataset.glassReady),null;const Zt=X(Lt.x,-.12,1.15),Jt=Math.max(.5,Rt.x),Ft=Re(1,Math.min(dn,rt()),Zt)/Jt,oa=H*hn/Jt,ua=nt.length>0,jt=Y?X(W.x,0,ua?1.2:1.06):0,Fa=ua?Pt*jt:H*(1+Yi)*jt,ma=mt*(1-jt),qa=Math.abs(qt)*(1-jt),Ya=Math.sign(qt),C=Math.max(1,v.current.restHeight??H),U=H/2*Ft+oa*xt.x,j=(B/2-H/2)*Ft+oa*Re(ft.x-xt.x,ft.x*.5,bt(0,.15,jt)),J=ua?Math.ceil((nt[nt.length-1].x-(B/2-Pt))*za.overshoot)+2:0,be=Math.max(B/2*Ft+oa*ft.x,!ua&&jt>.001?j+U:0),Ee=Ne.pulled?.sx??1,re=Ne.pulled?.sy??1,Ze=Ee===1&&re===1?0:Math.max(B,H)<=Xt.smallUntil?Xt.smallStretchMax:Xt.stretchMax,kt=d?Math.ceil(er(H)/4)+3:0,Ue=v.current.optics,dt=(Ue?.shadow??1)>0,$e=(d?34:34*.6)*Math.max(.05,Ue?.shadowSoftness??1)*1.5,Et=((d?22:22*.5)*Math.max(0,Ue?.shadowOffset??1)*1.6+$e)/Ao,$t=dt&&(Ue?.shadowSoftness??1)>1?Math.ceil(C*$e/Ao)+8:0,Ht=Ue?.bendMode!=="bezel"?0:Ue.bendDepth===void 0?Math.min(.3*Math.min(B,H),36):X(Ue.bendDepth)*Math.min(B,H)/2,ht=Ht>0?{depth:Ht,bend:(Ue?.refraction??2)*.5*Ht,zoom:Ue?.zoom,split:.2*Math.max(0,Ue?.dispersion??.6),shine:Ue?.rimShine}:void 0,Z=ht&&ht.bend<0?Math.ceil(-ht.bend)+2:0,fe=z=>Math.max(8,Math.ceil(be*(1+z)-B/2+2),kt,J,$t,Z,qt?Math.ceil(Math.abs(qt))+10:0),De=z=>Math.max(10,Math.ceil(U*(1+z)-H/2+2),kt,Math.ceil($t/3),Z,mt?Math.ceil(mt)+10:0),lt=fe(Ze),ot=De(Ze),ae=Math.max(dt?Math.round(C*Math.max(.8,Et+.08)+4)+($t?8:0):ot,Z),we=ot+(b>0||x>0?(ms-(Math.ceil(H)+ot+ae)%ms)%ms:0),he=Ze?{x:lt-fe(0),top:ot-De(0)}:void 0,Wt=b>0&&!F?(gs-(Math.ceil(B)+2*lt)%gs)%gs:0,Yt=`${lt+B/2}px ${we+H/2}px`,Qt=Ee===1&&re===1?"":`${(1/Ee).toFixed(6)} ${(1/re).toFixed(6)}`;(Qt!==Mt||Qt&&Yt!==Nt)&&(_.style.transformOrigin=Nt=Yt,_.style.scale=Mt=Qt);const wt=k.getBoundingClientRect(),u=X(Lt.x),h=C/Ao,S=Re(Ao*.42,62,u),A=q===null?999:q*(U/(H/2)),G=Ge?Ge.map(z=>z*(U/(H/2))):void 0,{tint:T,blur:p,optics:L}=v.current,Q=Math.max(X(L?.light??1,0,3),1e-4),ge=H*.34*re*bt(0,.15,jt)*(1-bt(.8,1,jt)),ke=Math.hypot(U*re,Fa*Ft*Ee/2)-U*re,ue=ua?nt.flatMap((z,ie)=>{const ce=Math.min(zt[ie]?.x??0,1+za.overshoot),Pe=Re(za.seed,1,bt(0,Math.min(1,za.grown+ie*za.grownStep),ce)),et=Re(Re(nt[0].x,z.x,X(za.from)),z.x,ce);if(la(ie,et-z.x,Pe,X(ce)),ce<=.001)return[];const Ke=C*za.softness*bt(0,.15,ce)*(1-bt(.8,1,ce));return[{x:et,y:z.y+ma/2,r:z.r*Pe,k:Ke*(1-.6*At)}]}):void 0;return{left:-lt-k.clientLeft,top:-we-k.clientTop,width:B+2*lt+Wt,height:H+we+ae,room:he,unit:h,cx:lt+B/2,cy:we+H/2-ma/2,hx:((B/2-Fa/2)*Ft+oa*ft.x)*Ee+qa/2,hy:U*re+ma/2,radius:A,corners:G,bodyX:-Fa/2*Ft*Ee+Ya*qa/2,droplets:ue,droplet:!ua&&jt>.001?{x:j*Ee,r:U*re,k:Re(ge,Math.min(ge,4*ke),At)}:void 0,bevel:(q===null?S:Math.min(S,A/h*1.2))*Math.max(.05,L?.bevel??1),band:q===null||Y?void 0:S*.35*Math.max(.05,L?.bendDepth??1),shadow:.12*Re(.55,1,u)*Math.max(0,L?.shadow??1)/Q,shadowSoftness:34*Re(.6,1,u)*Math.max(.05,L?.shadowSoftness??1),shadowOffset:22*Re(.5,1,u)*Math.max(0,L?.shadowOffset??1),shadowFlush:L?.shadowFlush,strength:Q,tune:L&&{rim:L.rim,rimWidth:L.rimWidth,fresnel:L.fresnel,inner:L.inner,reflection:L.reflection,caustic:L.caustic,mirror:L.mirror,bendCurve:L.bendCurve,bendDepth:L.bendDepth,saturation:L.saturation,frostEdge:L.frostEdge},color:ao(se[0],se[1],Fe),border:Ie?ao(Ie[0],Ie[1],Fe):void 0,borderAlpha:oe?Ye:void 0,borderWidth:oe?L?.borderWidth:void 0,outline:oe&&Je?{...Je,width:Math.max(0,L?.outlineWidth??1)}:void 0,surface:Me,edgeClear:.2,cursorLight:L?.cursorLight??!0,pointerLight:!0,reflection:oe?{height:C,live:s,paint:(z,ie)=>{const ce=k.getBoundingClientRect(),Pe={left:ce.left+(ce.width-B)/2-lt,top:ce.top+(ce.height-H)/2-we,width:B+2*lt+Wt,height:H+we+ae};Os(z,(o?k.closest(o):null)??document.body,Pe,ie,{skip:et=>et===k||et.hasAttribute("data-glass-skip")||!!l&&et.matches(l),onStale:Le})}}:void 0,refraction:oe?{paint:z=>{z.translate(lt,we);const ie=ar(Me),ce=ie!==I.fill;I.fill=ie,z.fillStyle=ie,z.fillRect(-lt,-we,B+2*lt+Wt,H+we+ae);const Pe=(o?k.closest(o):null)??document.body,et=k.getBoundingClientRect(),Ke=et.left+(et.width-B)/2,ct=et.top+(et.height-H)/2,gt=z.canvas,Tt=`${gt.width}:${gt.height}:${Math.round(Ke*2)}:${Math.round(ct*2)}:${Math.round(scrollX)}:${Math.round(scrollY)}`,Xe=performance.now();I.ctx||(I.ctx=I.canvas.getContext("2d"));const tt={left:Ke-lt,top:ct-we,right:Ke+B+lt,bottom:ct+H+ae},_e=Ke-I.lx+scrollX-I.sx,St=ct-I.ly+scrollY-I.sy,ea=I.pinned.filter(na=>{const Ut=na.getBoundingClientRect();return Ut.width>0&&Ut.height>0&&Ut.right>tt.left&&Ut.left<tt.right&&Ut.bottom>tt.top&&Ut.top<tt.bottom}),Vt=scrollX===I.sx&&scrollY===I.sy?ea.every(na=>I.painted.includes(na)):I.rigid&&!ea.length&&!I.pins.some(na=>na.right>_e-lt&&na.left<_e+B+lt&&na.bottom>St-we&&na.top<St+H+ae),sa=!s&&Vt&&I.size===`${gt.width}:${gt.height}`&&Math.abs(_e)<.05&&Math.abs(St)<.05,je=z.getTransform(),It=Tt!==I.key,ga=!s&&I.ex+I.ey>0&&Vt&&je.a===I.a&&je.d===I.d&&_e-lt>I.box.left-.05&&St-we>I.box.top-.05&&_e+B+lt<I.box.right+.05&&St+H+ae<I.box.bottom+.05,Dt=I.scrolled;I.scrolled=!1,I.near!==Ne.near&&(I.near=Ne.near,I.stale=!0);const xa=Xe-I.at>(s?12:120),La=sa&&Dt,Ra=!!I.ctx&&(I.stale||(ga?ce:It&&!sa||xa&&!La));if(clearTimeout(I.timer),I.timer=0,I.ctx&&Ra){I.stale=!1,I.key=Tt,I.at=Xe,I.size=`${gt.width}:${gt.height}`,I.lx=Ke,I.ly=ct,I.sx=scrollX,I.sy=scrollY;const na=s?0:b,Ut=s?0:x,Ka=Math.round(na*je.a),io=Math.round(Ut*je.d);I.ex=Ka,I.ey=io,I.a=je.a,I.d=je.d,I.e=je.e,I.f=je.f,I.box={left:-lt-na,top:-we-Ut,right:B+lt+na,bottom:H+ae+Ut};const Eo={left:tt.left-na,top:tt.top-Ut,right:tt.right+na,bottom:tt.bottom+Ut};(I.canvas.width!==gt.width+2*Ka||I.canvas.height!==gt.height+2*io)&&(I.canvas.width=gt.width+2*Ka,I.canvas.height=gt.height+2*io);const Ga=I.ctx;Ga.setTransform(1,0,0,1,0,0),Ga.clearRect(0,0,I.canvas.width,I.canvas.height),Ga.setTransform(je.a,je.b,je.c,je.d,je.e+Ka,je.f+io);const Xa={pinned:[],touched:!1,loose:!1};_o(Ga,Pe,{origin:{left:Ke,top:ct},region:Eo,pinnedIn:tt,skip:$a=>$a===k||$a.hasAttribute("data-glass-skip")||!!Ne.near?.includes($a)||!!l&&$a.matches(l),onStale:()=>{I.stale=!0,Ne.dirty=!0,D.wake()},found:Xa}),I.pinned=Xa.pinned,I.rigid=!Xa.loose,I.painted=[],I.pins=[];for(const $a of Xa.touched?Xa.pinned:[]){const ra=$a.getBoundingClientRect();ra.width>0&&ra.height>0&&ra.right>tt.left&&ra.left<tt.right&&ra.bottom>tt.top&&ra.top<tt.bottom&&(I.painted.push($a),I.pins.push({left:ra.left-Ke,top:ra.top-ct,right:ra.right-Ke,bottom:ra.bottom-ct}))}}z.save(),z.setTransform(1,0,0,1,0,0);const Va=ga&&!Ra,Na=Va?-Math.round(I.ex+I.a*_e+I.e-je.e):-I.ex,Mo=Va?-Math.round(I.ey+I.d*St+I.f-je.f):-I.ey;z.drawImage(I.canvas,Na,Mo),z.restore(),(Va?!sa||!Dt&&Xe-I.at>Jo.after:La&&xa&&!Ra)&&sr(na=>I.timer=na,()=>{I.stale=!0,Ne.repaint=!0,D.wake()});const ta=`${gt.width}:${gt.height}:${Na}:${Mo}`,Ta=ta!==I.read;return I.read=ta,Va&&Ta&&(or=Xe),Ra||ce||Ta},refract:Re(44,37,u)*Math.max(0,L?.refraction??1),magnify:Math.max(0,L?.magnify??0),dispersion:Math.max(0,L?.dispersion??.12),blurCenter:Math.max(0,L?.clearBlur??.35),blurEdge:Math.max(0,L?.clearBlurEdge??2.2),frost:X(xe?L?.dark?.tint??T:T),blur:p,blurMix:L?.frostMix,radial:L?.bendMode==="radial"?.065*Math.max(0,L?.refraction??1):void 0,bezel:ht}:void 0,screenX:wt.left+wt.width/2,screenY:wt.top+wt.height/2,scale:wt.width/Math.max(B*Ee,.001)}},drawn:()=>{_t||(_t=!0,k.dataset.glassReady="")},lost:()=>{delete k.dataset.glassReady,Ne.grow=1}},ye=()=>k.matches(":disabled, [aria-disabled='true']"),Le=()=>{Ne.dirty=!0,D.wake()};$.current=Le,ne.current=()=>{!d||k.matches(":disabled")||(Y&&E.current==="merged"&&W.x>=mn?ee=!0:le(),Le())},K.current=()=>{!d||k.matches(":disabled")||(We&&(ft.v+=Uo.x,xt.v+=Uo.y),V=Math.max(0,de.current??pn),D.light(Ne),Le())},fn.set(k,()=>{D.light(Ne),Le()});const Oe=()=>fn.delete(k),Be=()=>{!d||ye()||(Qe=!0,D.wake())},me=()=>{Qe=!1,D.wake()},ze=qe=>{!d||qe.pointerType!=="mouse"||ye()||(We=!0,Le())},it=()=>{Qe=!1,We=!1,Le()},ut=(c?k.closest(c):null)??k;ut!==k&&(Ne.pressArea=ut),ut.addEventListener("pointerdown",Be),ut.addEventListener("pointerup",me),ut.addEventListener("pointercancel",me),ut.addEventListener("pointerenter",ze),ut.addEventListener("pointerleave",it);const ca=new IntersectionObserver(([qe])=>{Ne.visible=qe.isIntersecting,Le()});ca.observe(k);const ba=new ResizeObserver(Le);ba.observe(k),k.addEventListener("glass-measure",Le);const Ma=new MutationObserver(Le);Ma.observe(k,{childList:!0,attributes:!0,attributeFilter:["class","disabled","aria-pressed","aria-checked","aria-selected","aria-expanded","data-state"]});const Ea=qe=>{const Zt=qe.target instanceof Element?qe.target:null;if(!Zt)I.scrolled=!0;else if(Zt.contains(k))I.stale=!0;else{const Jt=Zt.getBoundingClientRect(),Ft=_.getBoundingClientRect();if(!(Jt.right>Ft.left&&Jt.left<Ft.right&&Jt.bottom>Ft.top&&Jt.top<Ft.bottom))return}Ne.repaint=!0,D.wake()};return oe&&addEventListener("scroll",Ea,{passive:!0,capture:!0}),D.add(Ne),()=>{D.remove(Ne),clearTimeout(I.timer),P.clearRect(0,0,_.width,_.height),ca.disconnect(),ba.disconnect(),k.removeEventListener("glass-measure",Le),Ma.disconnect(),removeEventListener("scroll",Ea,{capture:!0}),ut.removeEventListener("pointerdown",Be),ut.removeEventListener("pointerup",me),ut.removeEventListener("pointercancel",me),ut.removeEventListener("pointerenter",ze),ut.removeEventListener("pointerleave",it),delete k.dataset.glassReady,delete k.dataset.glassTone,k.style.removeProperty("--glass-bend");for(const qe of nt)for(const Zt of["--glass-drop-x","--glass-drop-size","--glass-drop-out"])qe.el.style.removeProperty(Zt);_.style.scale="",$.current=null,K.current=null,ne.current=null,Oe()}},[t,o,s,b,x,F,l,c,i,d,g]),y.jsxs(y.Fragment,{children:[y.jsx(Is,{}),y.jsx("canvas",{ref:R,"aria-hidden":!0,style:{position:"absolute",zIndex:-1,maxWidth:"none",pointerEvents:"none",width:0,height:0}})]})}const Zi={sm:"h-8 gap-1.5 px-4 text-[13px] [&_svg]:size-3.5",md:"h-10 gap-2 px-5 text-sm [&_svg]:size-4",lg:"h-12 gap-2 px-6 text-[15px] [&_svg]:size-[18px]",xl:"h-16 gap-2.5 px-8 text-lg [&_svg]:size-5"},Ji={clear:"border border-black/10 bg-white/60 text-neutral-900 shadow-sm backdrop-blur-md dark:border-white/15 dark:bg-white/10 dark:text-white data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-neutral-900",tinted:""};function xn({children:t,material:e="clear",size:a="md",icon:n,iconPosition:o="end",tint:s,pull:r=!0,asChild:l=!1,tempo:c,className:i="",type:d="button",...f}){const m=l?`${O.Children.only(t).props.className??""} ${i}`:i,M=`inline-flex shrink-0 cursor-pointer items-center justify-center ${/(^|\s)!?rounded-/.test(m)?"":"rounded-full"} font-semibold whitespace-nowrap select-none outline-none focus-visible:ring-2 focus-visible:ring-[#3291FF] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40 aria-disabled:opacity-40 [&_svg]:shrink-0 ${Zi[a]} ${Ji[e]}`,N=R=>y.jsxs(y.Fragment,{children:[y.jsx(zo,{material:e,tint:s,pull:r}),n&&o==="start"&&y.jsx(Lo,{children:n}),y.jsx(Lo,{children:R}),n&&o==="end"&&y.jsx(Lo,{children:n})]});if(l){const R=O.Children.only(t);return O.cloneElement(R,{...f,"data-glass-host":"","data-glass-tempo":c,className:`${M} ${R.props.className??""} ${i}`},N(R.props.children))}return y.jsx(Ur,{"data-glass-host":"","data-glass-tempo":c,type:d,className:`${M} ${i}`,...f,children:N(t)})}const Ot={span:420,reach:1.15,in:360,release:220,run:1100,ramp:140,ringIn:120,peek:.08,tight:28,pull:.16,falloff:.45,haze:16,crest:22,trough:8,wake:14,split:2},Qi=120,el=`#version 300 es
in vec2 aPos;
out vec2 vUV;
void main() {
  vUV = aPos * 0.5 + 0.5;
  vUV.y = 1.0 - vUV.y;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`,tl=`#version 300 es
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
}`,Wo=.19;function al(t,e,a,n){const o=l=>l*t*Math.exp(-l/a)+e*Math.exp(-2*l/a);if(t*a/Math.E+e*Math.exp(-96/a)<Wo)return 0;if(o(n)>=Wo)return n;let s=Math.min(a,n);if(o(s)<Wo)return s;let r=n;for(let l=0;l<24;l++){const c=(s+r)/2;o(c)>=Wo?s=c:r=c}return r}let uo;function rr(){if(uo!==void 0)return uo;uo=null;const t=document.createElement("canvas"),e=t.getContext("webgl2",{alpha:!0,premultipliedAlpha:!0,antialias:!1,depth:!1,stencil:!1}),a=document.createElement("canvas"),n=a.getContext("2d");if(!e||!n)return null;const o=(d,f)=>{const m=e.createShader(d);return m?(e.shaderSource(m,f),e.compileShader(m),m):null},s=o(e.VERTEX_SHADER,el),r=o(e.FRAGMENT_SHADER,tl),l=e.createProgram();if(!s||!r||!l)return null;if(e.attachShader(l,s),e.attachShader(l,r),e.linkProgram(l),!e.getProgramParameter(l,e.LINK_STATUS)){for(const d of[s,r])e.getShaderParameter(d,e.COMPILE_STATUS)||console.warn("[liquid-glass] gather shader failed to compile",e.getShaderInfoLog(d));return null}e.useProgram(l),e.bindBuffer(e.ARRAY_BUFFER,e.createBuffer()),e.bufferData(e.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),e.STATIC_DRAW);const c=e.getAttribLocation(l,"aPos");e.enableVertexAttribArray(c),e.vertexAttribPointer(c,2,e.FLOAT,!1,0,0),e.uniform1i(e.getUniformLocation(l,"uPage"),0);const i={};for(const d of["uRes","uDpr","uO","uSpan","uReach","uScale","uGather","uHaze","uFront","uWidth","uRing","uLean","uWave","uSplit","uKeep","uKeepR","uKeepSoft"])i[d]=e.getUniformLocation(l,d);return t.setAttribute("aria-hidden","true"),t.setAttribute("data-glass-skip",""),t.setAttribute("data-glass-gather",""),t.style.cssText="position:fixed;z-index:2147482999;pointer-events:none;margin:0",t.addEventListener("webglcontextlost",()=>{go?.end(),uo=null}),uo={canvas:t,gl:e,at:i,tex:null,tw:0,th:0,picture:a,ctx:n},uo}let go=null;const vs=t=>t*t*(3-2*t);function ir(t,e,a,n){if(!lr())return null;const o=Wa(),s=rr();if(!o||!s)return null;const{canvas:r,gl:l,at:c,picture:i,ctx:d}=s,f=Math.max(120,e.span??Ot.span),m=f*Ot.reach,g=Math.max(0,Math.floor(t.x-m)),M=Math.max(0,Math.ceil(e.above??0),Math.floor(t.y-m)),N=Math.min(innerWidth,Math.ceil(t.x+m)),R=Math.min(innerHeight,Math.ceil(t.y+m)),E=N-g,b=R-M;if(E<8||b<8)return null;const x=Math.min(2,devicePixelRatio||1),F=go?.gather??0;go?.end();const v=xe=>xe.hasAttribute("data-glass-skip")||!!e.skip?.(xe);let $=!1;const K=()=>{$=!1,d.setTransform(x,0,0,x,0,0),d.fillStyle=yo(document.body),d.fillRect(0,0,E,b),_o(d,document.body,{origin:{left:g,top:M},region:{left:g,top:M,right:N,bottom:R},skip:v,onStale:()=>void($=!0)}),l.texSubImage2D(l.TEXTURE_2D,0,0,0,l.RGBA,l.UNSIGNED_BYTE,i),l.generateMipmap(l.TEXTURE_2D)},de=()=>document.getAnimations().some(xe=>{if(xe.playState!=="running")return!1;const Fe=xe.effect?.target;if(!Fe)return!1;for(let at=Fe;at;at=at.parentElement)if(v(at))return!1;const Ce=Fe.getBoundingClientRect();return Ce.width>0&&Ce.height>0&&Ce.right>g&&Ce.left<N&&Ce.bottom>M&&Ce.top<R});i.width=Math.round(E*x),i.height=Math.round(b*x),r.width=i.width,r.height=i.height,r.style.left=`${g}px`,r.style.top=`${M}px`,r.style.width=`${E}px`,r.style.height=`${b}px`,l.viewport(0,0,r.width,r.height),l.activeTexture(l.TEXTURE0),!s.tex||s.tw!==i.width||s.th!==i.height?(s.tex&&l.deleteTexture(s.tex),s.tex=l.createTexture(),l.bindTexture(l.TEXTURE_2D,s.tex),l.texParameteri(l.TEXTURE_2D,l.TEXTURE_WRAP_S,l.CLAMP_TO_EDGE),l.texParameteri(l.TEXTURE_2D,l.TEXTURE_WRAP_T,l.CLAMP_TO_EDGE),l.texParameteri(l.TEXTURE_2D,l.TEXTURE_MAG_FILTER,l.LINEAR),l.texParameteri(l.TEXTURE_2D,l.TEXTURE_MIN_FILTER,l.LINEAR_MIPMAP_LINEAR),l.texStorage2D(l.TEXTURE_2D,Math.floor(Math.log2(Math.max(i.width,i.height)))+1,l.RGBA8,i.width,i.height),s.tw=i.width,s.th=i.height):l.bindTexture(l.TEXTURE_2D,s.tex),K();let ne=performance.now();const pe=X(f/600,.25,1),w=.5*m/Math.sqrt(Ot.tight);l.uniform2f(c.uRes,E,b),l.uniform1f(c.uDpr,x),l.uniform2f(c.uO,t.x-g,t.y-M),l.uniform1f(c.uSpan,f),l.uniform1f(c.uReach,m),l.uniform1f(c.uScale,pe),l.uniform1f(c.uWidth,w);const _=Ot.pull,k=Ot.falloff*f,P=(e.haze??Ot.haze)*pe;l.uniform2f(c.uLean,_,Ot.falloff),l.uniform4f(c.uWave,e.haze??Ot.haze,Ot.crest,Ot.trough,Ot.wake),l.uniform1f(c.uSplit,Ot.split);const D=e.keep&&parseFloat(getComputedStyle(e.keep).borderTopLeftRadius)||0,oe=Math.max(0,e.soft??0);let B="";const H=()=>{const xe=e.keep?.getBoundingClientRect(),Fe=xe?`${xe.left},${xe.top},${xe.width},${xe.height}`:"";if(!xe||Fe===B)return;B=Fe,l.uniform4f(c.uKeep,xe.left+xe.width/2-g,xe.top+xe.height/2-M,xe.width/2,xe.height/2),l.uniform1f(c.uKeepR,Math.min(xe.width/2,xe.height/2,D));const Ce=e.keep instanceof HTMLElement&&e.keep.offsetWidth?xe.width/e.keep.offsetWidth:1;l.uniform1f(c.uKeepSoft,oe*Ce)};l.uniform4f(c.uKeep,0,0,0,0),l.uniform1f(c.uKeepR,0),l.uniform1f(c.uKeepSoft,0),H();const Y=performance.now();let q=!1,Ge=()=>{};const Me=()=>{q||(q=!0,Ge(),removeEventListener("scroll",se,{capture:!0}),removeEventListener("resize",Me),r.remove(),go===Ie&&(go=null))},se=()=>{n?.()||Me()},Ie={end:Me,gather:F};go=Ie;let Ye=!0;const Je=()=>{if(q)return!1;const xe=performance.now();n?.()||($?K():xe-ne>=Qi&&(ne=xe,de()&&K())),e.keep?.isConnected&&!n?.()&&H();const Fe=a(xe-Y,F,m);if(!Fe)return Me(),!1;Ie.gather=Fe.gather;const Ce=Fe.ring>0?m:al(Math.abs(Fe.gather)*_,Math.abs(Fe.haze)*P,k,m);if(Ce<=0)return Ye||(Ye=!0,l.clearColor(0,0,0,0),l.clear(l.COLOR_BUFFER_BIT)),!0;Ye=!1,l.uniform1f(c.uGather,Fe.gather),l.uniform1f(c.uHaze,Fe.haze),l.uniform1f(c.uFront,Fe.front),l.uniform1f(c.uRing,Fe.ring),l.clearColor(0,0,0,0),l.clear(l.COLOR_BUFFER_BIT);const at=Math.max(0,Math.floor((t.x-g-Ce-1)*x)),Qe=Math.min(r.width,Math.ceil((t.x-g+Ce+1)*x)),We=Math.max(0,Math.floor((t.y-M-Ce-1)*x)),_t=Math.min(r.height,Math.ceil((t.y-M+Ce+1)*x)),I=Qe-at<r.width||_t-We<r.height;return I&&(l.enable(l.SCISSOR_TEST),l.scissor(at,r.height-_t,Math.max(0,Qe-at),Math.max(0,_t-We))),l.drawArrays(l.TRIANGLES,0,3),I&&l.disable(l.SCISSOR_TEST),!0};return addEventListener("scroll",se,{capture:!0,passive:!0}),addEventListener("resize",Me),l.clearColor(0,0,0,0),l.clear(l.COLOR_BUFFER_BIT),document.body.appendChild(r),Ge=o.drive(Je),{end:Me,canvas:r}}function lr(){return typeof window>"u"||document.hidden||matchMedia("(prefers-reduced-motion: reduce)").matches?!1:!!Wa()&&!!rr()}function ol(t,e={}){let a=1;const n=ir(t,e,(o,s,r)=>{if(o<Ot.in){const m=o/Ot.in;return a=s+(1-s)*vs(m)*m,{gather:a,haze:a,front:0,ring:0}}const l=o-Ot.in,c=X(l/Ot.run);if(c>=1)return null;const i=a*Math.max(0,1-l/Ot.release)**2,d=(Ot.peek+(1-Ot.peek)*(1-(1-c)**2.4))*r,f=(1-c)**1.2*vs(X(l/Ot.ramp))*vs(X(l/Ot.ringIn));return{gather:i,haze:i,front:d,ring:f}});return n&&n.end}const vn=2;function sl(t,e={}){let a=0,n=0,o=0,s=0,r=!1;const l=ir(t,e,(c,i,d)=>({gather:a,haze:n,front:o*d,ring:s}),()=>r);return l&&{lean:(c,i=c)=>{a=X(c,0,vn),n=X(i)},ripple:(c,i)=>{o=X(c),s=X(i,0,vn)},still:()=>void(r=!0),end:l.end,canvas:l.canvas}}const Do={colorful:{colors:[[255,201,21],[126,196,255],[180,40,230],[235,100,160],[255,176,122],[154,160,255],[127,217,238]],ahead:[255,122,182],behind:[90,190,255]},green:{colors:[[53,186,0],[140,235,90],[0,196,110],[190,250,130],[40,160,60],[110,225,160],[90,210,40]],ahead:[196,255,120],behind:[0,150,70]},ocean:{colors:[[40,120,255],[90,200,255],[20,80,200],[120,230,240],[60,150,255],[150,180,255],[0,180,220]],ahead:[150,230,255],behind:[30,70,220]},sunset:{colors:[[255,140,60],[255,90,120],[255,200,80],[240,70,90],[255,170,120],[220,90,200],[255,120,80]],ahead:[255,220,120],behind:[200,60,160]},mono:{colors:[[240,240,245],[200,205,215],[255,255,255],[170,175,190],[225,228,235],[190,195,205],[245,245,250]],ahead:[255,255,255],behind:[160,165,180]}},cr={colorful:{colors:[[255,186,0],[70,160,255],[180,40,230],[235,90,150],[255,140,80],[120,110,255],[40,190,220]],ahead:[235,90,150],behind:[70,160,255]},green:{colors:[[53,186,0],[40,160,60],[0,196,110],[90,210,40],[0,150,70],[60,200,120],[70,180,20]],ahead:[53,186,0],behind:[0,150,70]},ocean:{colors:[[40,120,255],[20,80,200],[60,150,255],[0,140,220],[30,70,220],[90,130,255],[0,160,230]],ahead:[60,150,255],behind:[30,70,220]},sunset:{colors:[[255,140,60],[255,90,120],[240,150,40],[240,70,90],[255,120,80],[220,90,200],[235,100,60]],ahead:[255,140,60],behind:[200,60,160]},mono:{colors:[[150,154,162],[120,124,134],[175,178,186],[105,109,118],[140,144,152],[165,168,176],[128,132,140]],ahead:[175,178,186],behind:[100,104,112]}};function nl(t){for(const e in Do)if(Do[e]===t)return cr[e];return t}const ho={colour:.6,blur:.35,trail:.5};function rl(t){const e={...t};return e.strength*=ho.colour,e.rimStrength*=ho.colour,e.hairlineOpacity*=ho.colour,e.gatherGlow*=ho.colour,e.blur*=ho.blur,e.blurBehind*=ho.trail,(t.palette===Do.mono||t.palette===cr.mono)&&(e.hairlineOpacity=0),e.palette=nl(t.palette),e}function il(t){const e={type:t,anticipation:.5,travel:2.28,launchGap:0,linger:-.35,rimFade:3.03,returnSpeed:1.45,pull:24,inhale:56,gatherGlow:.33,gatherDots:1,amplitude:34,lensWidth:150,aberration:.78,swell:22,blur:18,blurAhead:90,blurBehind:240,lead:130,tail:300,strength:.92,rimWidth:14,rimUnevenness:1,rimStrength:.82,rimSoftness:343,cornerRadius:62,rimPulse:.6,hairlineWidth:1.5,hairlineOpacity:.9,hairlineWhite:.95,hairlineLinger:.47,hairlineFade:3,orientation:.5,particleCount:64,particleSize:1.8,particleReach:150,particleFlight:30,particleGap:24,particleLife:2.19,particleSpread:1,palette:Do.colorful};return t!=="center"?e:{...e,anticipation:.25,travel:3.43,rimFade:2.51,hairlineLinger:.96,strength:.6,rimStrength:.6,aberration:0,gatherGlow:0,gatherDots:0,particleCount:89,particleLife:3.93,particleSpread:.64,palette:Do.green,cornerRadius:48,pull:14.4,inhale:33.6,amplitude:20.4,lensWidth:90,swell:13.2,blur:10.8,blurAhead:54,blurBehind:144,lead:78,tail:180,rimSoftness:205.8,particleReach:90,particleFlight:18,particleGap:11}}function ur(t){return t.anticipation+Math.max(t.travel*.6,t.linger+t.rimFade,t.linger+t.hairlineLinger+t.hairlineFade,t.particleLife)}function Us(t,e,a,n){const o=(s,r,l)=>{const c=1-s;return 3*c*c*s*r+3*c*s*s*l+s*s*s};return s=>{if(s<=0)return 0;if(s>=1)return 1;let r=0,l=1;for(let c=0;c<24;c++){const i=(r+l)/2;o(i,t,a)<s?r=i:l=i}return o((r+l)/2,e,n)}}const dr=Us(.22,1,.36,1);let ko=[.22,1,.36,1],bn=dr;function ll(t){const e=t.easeX1??.22,a=t.easeY1??1,n=t.easeX2??.36,o=t.easeY2??1;return e===.22&&a===1&&n===.36&&o===1?dr:((e!==ko[0]||a!==ko[1]||n!==ko[2]||o!==ko[3])&&(ko=[e,a,n,o],bn=Us(Math.min(Math.max(e,0),1),a,Math.min(Math.max(n,0),1),o)),bn)}const wn=Us(.42,0,.58,1),pa=(t,e,a)=>{const n=Math.min(Math.max((a-t)/(e-t),0),1);return n*n*(3-2*n)};function hr(){return{ox:0,oy:0,tilt:0,spine:0,radius:0,moved:0,squash:1,time:0,energy:0,swell:0,width:0,height:0,gravity:0,glow:0,clearRadius:0,hairClearRadius:0,rim:0,sparkle:0,flying:0,launched:!1,hasCleared:!1,ring:!1,sideways:!1,hold:0}}const os=60,cl=1.4,ul=.22,dl=.5,hl=100,fl=.45,pl=.2,ml=.55;function gl(t,e,a,n,o,s,r){const l=ur(o),c=Math.min(Math.max(t,0),1)*l,i=c-o.anticipation,d=pa(0,Math.max(o.anticipation,.001),c),f=Math.min(Math.max(i/o.travel,0),1),m=ll(o)(f),g=o.type==="center",M=o.type==="horizontal",N=g?1:cl,R=e.x+e.w/2,E=e.y+e.h/2,b=Math.min(e.w,e.h)/2,x=M?e.h:e.w,F=g?0:Math.max(0,x/2-b),v=M?Math.PI/2:0,$=Math.cos(v),K=Math.sin(v);let de=0;const ne=de*x/2*o.orientation,pe=de*o.orientation*fl,w=v+pe,_=pa(0,.45,m),k=Math.cos(w),P=Math.sin(w);let D=0;for(let Ye=0;Ye<4;Ye++){const Je=(Ye&1?a:0)-R-ne*$,xe=(Ye&2?n:0)-E-ne*K;D=Math.max(D,Math.hypot((k*Je+P*xe)*N,-P*Je+k*xe))}const oe=D+(o.swell+os)*N,B=1-pa(pl,ml,f),H=b+Math.max(o.launchGap,0),Y=i<0?H+o.inhale*(1-d):H+(oe+hl-H)*m,q=Math.min(dl*Math.max(o.gatherGlow,0),1),Ge=b-o.rimSoftness,Me=D+(o.rimSoftness+o.swell)*N,se=r??hr(),Ie=pa(0,.1,m);return se.ox=R+ne*Ie*$,se.oy=E+ne*Ie*K,se.tilt=v+pe*Ie,se.spine=F*(1-_),se.radius=Y,se.moved=m,se.squash=1+(N-1)*pa(0,.5,m),se.time=c,se.energy=pa(0,.05,f)*B,se.swell=o.swell*pa(0,.3,m),se.width=a,se.height=n,se.gravity=o.pull*d*(1-pa(0,ul,i)),se.glow=i<0?q*d:(q+(1-q)*pa(0,.07,f))*B,se.clearRadius=Ge+(Me-Ge)*wn((i-o.linger)/Math.max(o.rimFade,.01)),se.hairClearRadius=Ge+(Me-Ge)*wn((i-o.linger-o.hairlineLinger)/Math.max(o.hairlineFade,.01)),se.rim=o.rimStrength*pa(0,.1,f)*(1-pa(.9,1,c/l)),se.sparkle=pa(0,Math.max(o.anticipation,.001)*.35,c),se.flying=Math.max(i,0),se.launched=i>0,se.hasCleared=Y>oe,se.ring=g,se.sideways=M,se.hold=g?b:0,se}const bo=7,xl=new Float32Array(bo*3),bs=(t,e,a)=>{const n=Math.sin(t*e+a)*43758.5453;return n-Math.floor(n)};function vl(t,e,a,n,o){const s=Math.max(e/2-n,0),r=Math.max(a/2-n,0),l=4*(s+r+.5*Math.PI*n),c=xl;for(let i=0;i<bo;i++){const d=bs(i,12.9898,1.3),f=bs(i,78.233,4.1),m=bs(i,39.425,2.7),g=l*(i+.35*d)/bo+t*(-22+44*f)*(1+2*o),M=l/bo*(.2+.25*m),N=(.25+.3*o)*Math.sin(t*(1.1+1.2*d)*(1+o)+i*2.4);c[i*3]=g,c[i*3+1]=M,c[i*3+2]=(.2+2.6*f)*(1+N)}return c}const bl=.22,wl=.3,Go=(t,e,a)=>{const n=Math.sin(t*12.9898+e*78.233+a*37.719)*43758.5453;return n-Math.floor(n)};function yl(t){const e=[];for(let a=0;a<Math.round(t.particleCount);a++){const n=a+1,o=r=>n*r%1,s=o(.5497004779);e.push({index:n,column:(o(.7548776662)*2-1)*.92,heading:o(.7548776662)*2*Math.PI,pace:.35+.72*Math.sqrt(o(.8191725134)),drift:15+50*o(.6710436067),sway:3+11*o(.4142135624),swayRate:2.5+3.5*o(.7320508076),twinkleRate:8+12*o(.2360679775),phase:o(.6180339887)*2*Math.PI,life:t.particleLife*(.4+.6*o(.6457513111)),size:t.particleSize*(.55+.45*s*s),brightness:.3+.7*o(.6055512755),hop:.16+.14*o(.1231056256),hopOffset:o(.472135955)})}return e}function Ml(t,e,a,n,o={x:0,y:0,a:0}){const s=.5+.5*Math.sin(e.time*t.twinkleRate+t.phase),r=t.brightness*(.7+.3*s),l=Math.min(Math.max(n.particleSpread,0),1),c=a.x+a.w/2,i=a.y+a.h/2;if(!e.launched){const x=e.time/t.hop+t.hopOffset,F=Math.floor(x),v=x-F,$=pa(0,.25,v)*(1-pa(.55,1,v)),K=1-pa(n.anticipation*.75,n.anticipation,e.time),de=e.sparkle*$*K*r*n.gatherDots;if(e.ring){const se=Go(t.index,F,1)*2*Math.PI,Ie=Math.min(a.w,a.h)/2+n.particleGap+n.particleFlight,Je=Ie+Math.max(n.particleReach-Ie,0)*Go(t.index,F,2)-n.particleFlight*v*v;return o.x=c+Math.cos(se)*Je,o.y=i+Math.sin(se)*Je,o.a=de,o}const ne=(e.sideways?a.h:a.w)/2,pe=(e.sideways?a.w:a.h)/2,w=(Go(t.index,F,1)*2-1)*(ne+24),_=n.particleGap+n.particleFlight,k=_+Math.max(n.particleReach-_,0)*Go(t.index,F,2),P=Math.min(a.w,a.h)/2,D=pe+k,oe=Math.min(Math.max(w,-ne+P),ne-P),B=e.sideways?c+D:c+w,H=e.sideways?i+w:i-D,Y=(e.sideways?c+pe:c+oe)-B,q=(e.sideways?i+oe:i-pe)-H,Ge=Math.max(Math.hypot(Y,q),1),Me=n.particleFlight*v*v;return o.x=B+Y/Ge*Me,o.y=H+q/Ge*Me,o.a=de,o}const f=(1-pa(t.life*.55,t.life,e.flying))*r,m=t.sway*Math.sin(t.swayRate*e.flying+t.phase)*Math.min(e.flying/.25,1);if(e.ring){const x=Math.min(a.w,a.h)/2,F=x+((e.radius-x)*t.pace+t.drift*e.flying)*l,v=Math.cos(t.heading),$=Math.sin(t.heading);return o.x=e.ox+v*F-$*m,o.y=e.oy+$*F+v*m,o.a=f,o}const g=Math.min(a.w,a.h)/2,M=1+bl*e.moved*t.pace*l,N=t.column*(e.sideways?a.h:a.w)/2*M+m,R=(g+(e.radius-g)*t.pace*l)*(1-wl*t.column*t.column)+t.drift*e.flying*l,E=Math.cos(e.tilt),b=Math.sin(e.tilt);return o.x=e.ox+E*N+b*R,o.y=e.oy+b*N-E*R,o.a=f,o}function ws(t){const e=c=>{const i=c/255;return i<=.04045?i/12.92:Math.pow((i+.055)/1.055,2.4)},[a,n,o]=[e(t[0]),e(t[1]),e(t[2])],s=Math.cbrt(.4122214708*a+.5363325363*n+.0514459929*o),r=Math.cbrt(.2119034982*a+.6806995451*n+.1073969566*o),l=Math.cbrt(.0883024619*a+.2817188376*n+.6299787005*o);return[.2104542553*s+.793617785*r-.0040720468*l,1.9779984951*s-2.428592205*r+.4505937099*l,.0259040371*s+.7827717662*r-.808675766*l]}const ys=`#version 300 es
in vec2 aPos;
out vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`,El=`#version 300 es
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
}`,Tl=`#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uTex;
uniform float uLod;
out vec4 outColor;
void main() { outColor = textureLod(uTex, vUv, uLod); }`,Sl=`#version 300 es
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
uniform vec3 uLumps[${bo}];
out vec4 outColor;

const float coverZone = ${os.toFixed(1)};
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
  for (int i = 0; i < ${bo}; i++) {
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
}`,Rl=`#version 300 es
in vec3 aDot;
uniform vec2 uSize;
uniform float uPoint;
out float vA;
void main() {
  vec2 clip = vec2(aDot.x / uSize.x * 2.0 - 1.0, 1.0 - aDot.y / uSize.y * 2.0);
  gl_Position = vec4(clip, 0.0, 1.0);
  gl_PointSize = uPoint;
  vA = aDot.z;
}`,kl=`#version 300 es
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
}`;function yn(t,e,a){const n=t.createShader(e);if(t.shaderSource(n,a),t.compileShader(n),!t.getShaderParameter(n,t.COMPILE_STATUS))throw new Error(`${e===t.VERTEX_SHADER?"vertex":"fragment"} shader: ${t.isContextLost()?"context lost":t.getShaderInfoLog(n)}`);return n}function Xo(t,e,a){const n=t.createProgram();if(t.attachShader(n,yn(t,t.VERTEX_SHADER,e)),t.attachShader(n,yn(t,t.FRAGMENT_SHADER,a)),t.bindAttribLocation(n,0,"aPos"),t.bindAttribLocation(n,0,"aDot"),t.linkProgram(n),!t.getProgramParameter(n,t.LINK_STATUS))throw new Error(t.getProgramInfoLog(n)||"link");const o=new Map;return{p:n,loc:r=>(o.has(r)||o.set(r,t.getUniformLocation(n,r)),o.get(r))}}const Cl=["uC0","uC1","uC2","uR0","uR1","uR2"],Ja=7;function Mn(t){const e=t;return{w:e.naturalWidth||e.videoWidth||e.displayWidth||e.width||1,h:e.naturalHeight||e.videoHeight||e.displayHeight||e.height||1}}class Al{constructor(e,a={}){this.canvas=e,this.alpha=!!a.alpha;const n=e.getContext("webgl2",{antialias:!1,premultipliedAlpha:!0,alpha:this.alpha,depth:!1,stencil:!1,preserveDrawingBuffer:!1});if(this.ok=!!n,this.gl=n,!n){this.quad=this.dots=null,this.main=this.blur=this.copy=this.dot=null;return}this.main=Xo(n,ys,Sl),this.blur=Xo(n,ys,El),this.copy=Xo(n,ys,Tl),this.dot=Xo(n,Rl,kl),this.quad=n.createBuffer(),n.bindBuffer(n.ARRAY_BUFFER,this.quad),n.bufferData(n.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),n.STATIC_DRAW),this.dots=n.createBuffer()}gl;quad;dots;main;blur;copy;dot;screens={content:null,revealed:null};blank=null;sizePt={w:1,h:1};farBlur=-1;field=new Float32Array(19);dotsSize=0;pal=new Float32Array(27);palKey=null;ahead=new Float32Array(3);behind=new Float32Array(3);alpha;ok;get lost(){return!this.ok||this.gl.isContextLost()}get maxTextureSize(){return this.ok?this.gl.getParameter(this.gl.MAX_TEXTURE_SIZE):0}has(e){return!!this.screens[e]}texture(e,a,n,o=!1){const s=this.gl,r=s.createTexture();return s.bindTexture(s.TEXTURE_2D,r),s.pixelStorei(s.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!1),n?s.texImage2D(s.TEXTURE_2D,0,s.RGBA,s.RGBA,s.UNSIGNED_BYTE,n):s.texImage2D(s.TEXTURE_2D,0,s.RGBA,e,a,0,s.RGBA,s.UNSIGNED_BYTE,null),s.texParameteri(s.TEXTURE_2D,s.TEXTURE_MIN_FILTER,o?s.LINEAR_MIPMAP_LINEAR:s.LINEAR),s.texParameteri(s.TEXTURE_2D,s.TEXTURE_MAG_FILTER,s.LINEAR),s.texParameteri(s.TEXTURE_2D,s.TEXTURE_WRAP_S,s.CLAMP_TO_EDGE),s.texParameteri(s.TEXTURE_2D,s.TEXTURE_WRAP_T,s.CLAMP_TO_EDGE),o&&s.generateMipmap(s.TEXTURE_2D),r}target(e,a){const n=this.gl,o=this.texture(e,a),s=n.createFramebuffer();return n.bindFramebuffer(n.FRAMEBUFFER,s),n.framebufferTexture2D(n.FRAMEBUFFER,n.COLOR_ATTACHMENT0,n.TEXTURE_2D,o,0),{tex:o,fb:s,w:e,h:a}}drop(e){e&&(this.gl.deleteTexture(e.tex),this.gl.deleteFramebuffer(e.fb))}quadDraw(e){const a=this.gl;a.useProgram(e.p),a.bindBuffer(a.ARRAY_BUFFER,this.quad),a.enableVertexAttribArray(0),a.vertexAttribPointer(0,2,a.FLOAT,!1,0,0),a.drawArrays(a.TRIANGLE_STRIP,0,4)}blurred(e,a,n,o,s){const r=this.gl,l=a/this.sizePt.w,c=o*l,i=Math.max(1,Math.round(c/5)),d=Math.max(1,Math.round(a/i)),f=Math.max(1,Math.round(n/i));let m=s;(!m||m.w!==d||m.h!==f)&&(this.drop(m),m=this.target(d,f));const g=this.scratch(d,f);r.viewport(0,0,d,f),r.bindFramebuffer(r.FRAMEBUFFER,m.fb),r.activeTexture(r.TEXTURE0),r.bindTexture(r.TEXTURE_2D,e),r.useProgram(this.copy.p),r.uniform1i(this.copy.loc("uTex"),0),r.uniform1f(this.copy.loc("uLod"),Math.log2(i)),this.quadDraw(this.copy);const M=c/i;return r.useProgram(this.blur.p),r.uniform1i(this.blur.loc("uTex"),0),r.uniform1f(this.blur.loc("uSigma"),Math.max(M,.01)),r.bindFramebuffer(r.FRAMEBUFFER,g.fb),r.bindTexture(r.TEXTURE_2D,m.tex),r.uniform2f(this.blur.loc("uStep"),1/d,0),this.quadDraw(this.blur),r.bindFramebuffer(r.FRAMEBUFFER,m.fb),r.bindTexture(r.TEXTURE_2D,g.tex),r.uniform2f(this.blur.loc("uStep"),0,1/f),this.quadDraw(this.blur),r.bindFramebuffer(r.FRAMEBUFFER,null),m}scratches=new Map;scratch(e,a){const n=`${e}x${a}`;let o=this.scratches.get(n);return o||(o=this.target(e,a),this.scratches.set(n,o)),o}setScreen(e,a,n,o,s="content"){if(!this.ok)return;const r=this.gl,{w:l,h:c}=Mn(e);this.sizePt.w=a,this.sizePt.h=n;let i=this.screens[s];i&&(i.w!==l||i.h!==c)&&(this.dropScreen(i),i=null),i?(r.bindTexture(r.TEXTURE_2D,i.sharp),r.pixelStorei(r.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!1),r.texImage2D(r.TEXTURE_2D,0,r.RGBA,r.RGBA,r.UNSIGNED_BYTE,e),r.generateMipmap(r.TEXTURE_2D)):i={sharp:this.texture(l,c,e,!0),near:null,far:null,w:l,h:c},i.near=this.blurred(i.sharp,i.w,i.h,Ja,i.near),i.far=this.blurred(i.sharp,i.w,i.h,Math.max(o,Ja),i.far),this.screens[s]=i,this.farBlur=o}setSize(e,a){this.sizePt.w=Math.max(e,1),this.sizePt.h=Math.max(a,1)}clearScreen(e){this.ok&&(this.dropScreen(this.screens[e]),this.screens[e]=null)}dropScreen(e){e&&(this.gl.deleteTexture(e.sharp),this.drop(e.near),this.drop(e.far))}patchScreen(e,a,n,o){if(!this.ok)return;const s=this.screens[e];if(!s)return;const{w:r,h:l}=Mn(a);if(n<0||o<0||n+r>s.w||o+l>s.h)return;const c=this.gl;c.bindTexture(c.TEXTURE_2D,s.sharp),c.pixelStorei(c.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!1),c.texSubImage2D(c.TEXTURE_2D,0,n,o,c.RGBA,c.UNSIGNED_BYTE,a),c.generateMipmap(c.TEXTURE_2D)}reblur(e){if(!this.ok)return;const a=this.screens[e];a&&(a.near=this.blurred(a.sharp,a.w,a.h,Ja,a.near),a.far=this.blurred(a.sharp,a.w,a.h,Math.max(this.farBlur,Ja),a.far))}setBlur(e){if(!(!this.ok||e===this.farBlur)){this.farBlur=e;for(const a of[this.screens.content,this.screens.revealed])a&&(a.far=this.blurred(a.sharp,a.w,a.h,Math.max(e,Ja),a.far))}}clear(){if(!this.ok)return;const e=this.gl;e.bindFramebuffer(e.FRAMEBUFFER,null),e.viewport(0,0,this.canvas.width,this.canvas.height),e.clearColor(0,0,0,0),e.clear(e.COLOR_BUFFER_BIT)}blankTexture(){if(!this.blank){const e=this.gl;this.blank=e.createTexture(),e.bindTexture(e.TEXTURE_2D,this.blank),e.texImage2D(e.TEXTURE_2D,0,e.RGBA,1,1,0,e.RGBA,e.UNSIGNED_BYTE,new Uint8Array(4)),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,e.NEAREST),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MAG_FILTER,e.NEAREST)}return this.blank}render(e,a,n,o,s={}){if(!this.ok)return;const r=this.screens.content;if(!r&&!this.alpha)return;if(!e&&this.alpha){this.clear();return}const l=s.same?r:this.screens.revealed??r,c=this.gl,i=this.canvas.width,d=this.canvas.height;c.bindFramebuffer(c.FRAMEBUFFER,null),c.viewport(0,0,i,d),c.disable(c.BLEND);const f=this.main;c.useProgram(f.p);const m=r?null:this.blankTexture();for(let F=0;F<6;F++){const v=F<3?r:l,$=v?F%3===0?v.sharp:F%3===1?v.near.tex:v.far.tex:m;c.activeTexture(c.TEXTURE0+F),c.bindTexture(c.TEXTURE_2D,$),c.uniform1i(f.loc(Cl[F]),F)}c.uniform2f(f.loc("uSize"),this.sizePt.w,this.sizePt.h),c.uniform2f(f.loc("uPx"),i,d);const g=!!e;if(c.uniform1i(f.loc("uLive"),g?1:0),!e){c.uniform1i(f.loc("uRevealed"),0),this.quadDraw(f);return}const M=r?Math.min(Math.max(s.gain??1,0),1):0,N=e.energy*M,R=e.gravity*M,E=this.field;E[0]=e.ox,E[1]=e.oy,E[2]=e.spine,E[3]=e.radius,E[4]=e.squash,E[5]=e.time,E[6]=N,E[7]=e.swell,E[8]=e.width,E[9]=e.height,E[10]=R,E[11]=e.glow,E[12]=e.clearRadius,E[13]=e.rim,E[14]=e.tilt,E[15]=e.ring?1:0,E[16]=e.hold,E[17]=e.launched?1:0,E[18]=e.hairClearRadius,c.uniform1fv(f.loc("uF"),E);const b=N>0;c.uniform1i(f.loc("uContent"),e.hasCleared?0:1),c.uniform1i(f.loc("uRevealed"),e.launched?1:0),c.uniform1i(f.loc("uLens"),b||R>0?1:0),c.uniform1i(f.loc("uSame"),s.same||l===r?1:0),c.uniform1i(f.loc("uRound"),s.round?1:0),c.uniform1f(f.loc("uFloor"),Math.min(Math.max(s.floor??(this.alpha?0:1),0),1)),c.uniform1f(f.loc("uRelease"),Math.max(s.release??0,0)),c.uniform1f(f.loc("uAmplitude"),a.amplitude),c.uniform1f(f.loc("uLensWidth"),a.lensWidth),c.uniform1f(f.loc("uAberration"),a.aberration),c.uniform1f(f.loc("uBlur"),b?Math.max(a.blur,Ja):0),c.uniform1f(f.loc("uBlurAhead"),a.blurAhead),c.uniform1f(f.loc("uBlurBehind"),a.blurBehind),c.uniform1f(f.loc("uNear"),Ja);const x=Math.min(a.palette.colors.length,9);if(this.palKey!==a.palette){this.palKey=a.palette;for(let F=0;F<x;F++)this.pal.set(ws(a.palette.colors[F]),F*3);this.ahead.set(ws(a.palette.ahead)),this.behind.set(ws(a.palette.behind))}if(c.uniform3fv(f.loc("uPal"),this.pal),c.uniform1i(f.loc("uPalCount"),Math.max(x,1)),c.uniform3fv(f.loc("uAhead"),this.ahead),c.uniform3fv(f.loc("uBehind"),this.behind),c.uniform1f(f.loc("uLead"),a.lead),c.uniform1f(f.loc("uTail"),a.tail),c.uniform1f(f.loc("uStrength"),a.strength),c.uniform1f(f.loc("uRimWidth"),a.rimWidth),c.uniform1f(f.loc("uRimSoftness"),a.rimSoftness),c.uniform1f(f.loc("uCorner"),a.cornerRadius),c.uniform1f(f.loc("uUneven"),a.rimUnevenness),c.uniform1f(f.loc("uPulse"),a.rimPulse),c.uniform1f(f.loc("uHairW"),a.hairlineWidth),c.uniform1f(f.loc("uHairO"),a.hairlineOpacity),c.uniform1f(f.loc("uHairWhite"),a.hairlineWhite),c.uniform1f(f.loc("uLight"),s.light?1:0),c.uniform3fv(f.loc("uLumps"),n),this.quadDraw(f),o&&o.count>0){const F=this.dot;c.enable(c.BLEND),c.blendFunc(c.ONE,c.ONE_MINUS_SRC_ALPHA),c.useProgram(F.p),c.uniform2f(F.loc("uSize"),this.sizePt.w,this.sizePt.h);const v=i/this.sizePt.w;c.uniform1f(F.loc("uScale"),v),c.uniform1f(F.loc("uLight"),s.light?1:0),c.uniform1f(F.loc("uPoint"),Math.ceil((a.particleSize+1)*v)+2),c.bindBuffer(c.ARRAY_BUFFER,this.dots),this.dotsSize<o.data.length&&(c.bufferData(c.ARRAY_BUFFER,o.data.byteLength,c.DYNAMIC_DRAW),this.dotsSize=o.data.length),c.bufferSubData(c.ARRAY_BUFFER,0,o.data,0,o.count*3),c.enableVertexAttribArray(0),c.vertexAttribPointer(0,3,c.FLOAT,!1,0,0),c.drawArrays(c.POINTS,0,o.count),c.disable(c.BLEND)}}prime(e,a,n,o,s={}){if(!this.ok)return;const r=this.gl;r.enable(r.SCISSOR_TEST),r.scissor(0,0,1,1),this.render(e,a,n,o,s),r.disable(r.SCISSOR_TEST),this.clear()}dispose(){if(!this.ok)return;const e=this.gl;this.dropScreen(this.screens.content),this.dropScreen(this.screens.revealed),this.screens={content:null,revealed:null},this.blank&&e.deleteTexture(this.blank),this.blank=null;for(const a of this.scratches.values())this.drop(a);this.scratches.clear();for(const a of[this.main,this.blur,this.copy,this.dot])e.deleteProgram(a.p);e.deleteBuffer(this.quad),e.deleteBuffer(this.dots)}}const Fl=["top","bottom","left","right","center"],fr={look:"wave",wave:{},letGo:240,from:"top",colors:null,edge:0,tones:1,soft:0,dusk:0,wake:600,line:30,dots:.5,linger:.5,drag:.2,dragCurve:3,dragHaze:1,warm:3e3,gather:1500,hold:1.35,strike:1.8,sink:0,beat:0,snap:700,ripple:1,rippleRun:900,release:1200,run:1700,ramp:140,peek:.08,tight:15,curve:.4,alpha:1.1,brightness:1.8,dim:1.8,swell:.3,palette:{a:[.3868,.4775,.9051],b:[.3987,.2431,.0931],c:[.5,.5,.5],d:[.4333,.0268,.7671]}},Ll=`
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
`,pr=200,ss=["pointerdown","wheel","keydown"],Pl=`
attribute vec2 a;
void main() { gl_Position = vec4(a, 0.0, 1.0); }`,Bl=`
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
}`;let fo;function Dl(){if(fo!==void 0)return fo;fo=null;const t=document.createElement("canvas"),e=t.getContext("webgl",{alpha:!0,antialias:!1,premultipliedAlpha:!0,depth:!1,stencil:!1});if(!e)return null;const a=(c,i)=>{const d=e.createShader(c);return d?(e.shaderSource(d,i),e.compileShader(d),d):null},n=a(e.VERTEX_SHADER,Pl),o=a(e.FRAGMENT_SHADER,Bl),s=e.createProgram();if(!n||!o||!s)return null;if(e.attachShader(s,n),e.attachShader(s,o),e.linkProgram(s),!e.getProgramParameter(s,e.LINK_STATUS))return console.warn("[sweep] the band shader failed to compile",e.getShaderInfoLog(o)),null;e.useProgram(s),e.bindBuffer(e.ARRAY_BUFFER,e.createBuffer()),e.bufferData(e.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),e.STATIC_DRAW);const r=e.getAttribLocation(s,"a");e.enableVertexAttribArray(r),e.vertexAttribPointer(r,2,e.FLOAT,!1,0,0);const l={};for(const c of["uRes","uTime","uProgress","uAlpha","uTight","uTravel","uHue","uBrightness","uSwell","uCurve","uCenter","uFrom","uOrigin","uEdge","uWake","uLine","uDots","uDpr","uLinger","uUnder","uUnderR","uUnderA","uDusk","uTones","uStops","uC0","uC1","uC2","uC3","uPalA","uPalB","uPalC","uPalD"])l[c]=e.getUniformLocation(s,c);return t.setAttribute("aria-hidden","true"),t.setAttribute("data-glass-skip",""),t.setAttribute("data-sweep-band",""),t.style.cssText="position:fixed;left:0;top:0;z-index:2147483000;pointer-events:none;margin:0",t.addEventListener("webglcontextlost",()=>{t.remove(),fo=void 0}),mr(),fo={canvas:t,gl:e,at:l,hue:Math.random()*.4,born:performance.now()},fo}function mr(){if(document.querySelector("style[data-sweep-css]"))return;const t=document.createElement("style");t.setAttribute("data-sweep-css",""),t.textContent=Ll,document.head.appendChild(t)}function ns(t){const e=document.createTreeWalker(document.documentElement,NodeFilter.SHOW_ELEMENT);let a=e.nextNode();for(;a;){let n=!0;if(!t.has(a)&&!a.hasAttribute("data-glass-gather")&&!a.hasAttribute("data-sweep-band")){const o=getComputedStyle(a),s=o.getPropertyValue("view-transition-name");s&&s!=="none"&&(a.setAttribute("data-sweep-unnamed",""),t.add(a)),n=o.display!=="none"}a=n?e.nextNode():_l(e)}}function _l(t){do if(t.nextSibling())return t.currentNode;while(t.parentNode());return null}function gr(t){for(const e of t)e.removeAttribute("data-sweep-unnamed");t.clear()}let Co;const zl=393*852,Nl=9e6,$l={anticipation:0,pull:0,inhale:0,gatherGlow:0,gatherDots:0};function Ol(){if(Co!==void 0)return Co;Co=null;const t=document.createElement("canvas"),e=new Al(t,{alpha:!0});if(!e.ok)return null;t.setAttribute("aria-hidden","true"),t.setAttribute("data-glass-skip",""),t.setAttribute("data-sweep-band",""),t.style.cssText="position:fixed;left:0;top:0;z-index:2147483000;pointer-events:none;margin:0";const a=()=>{const o=document.createElement("canvas");return o.setAttribute("aria-hidden","true"),o.setAttribute("data-glass-skip",""),o.style.cssText="position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;pointer-events:none",o},n={canvas:t,renderer:e,pictures:[a(),a()],cut:null};t.addEventListener("webglcontextlost",()=>{t.remove();for(const o of n.pictures)o.remove();Co=void 0}),mr();try{const o=document.createElement("style");o.setAttribute("data-sweep-cut",""),document.head.appendChild(o);const s=o.sheet;s&&(s.insertRule("html[data-sweep]::view-transition-old(root) {}",0),s.insertRule("html[data-sweep]::view-transition-new(sweep-lean) {}",1),n.cut=[s.cssRules[0],s.cssRules[1]])}catch{}return Co=n,n}const Il=t=>{const[e,a,n]=vr(t);return[e*255,a*255,n*255]},jo=(t,e,a)=>[t[0]+(e[0]-t[0])*a,t[1]+(e[1]-t[1])*a,t[2]+(e[2]-t[2])*a];function Ul(t,e){if(t){const[n,o,s,r]=[0,1,2,3].map(l=>Il(t[l%t.length]));return{colors:[o,s,n,r,o,jo(s,r,.5),jo(o,n,.5)],ahead:r,behind:n}}const a=n=>[0,1,2].map(o=>X(e.a[o]+e.b[o]*Math.cos(2*Math.PI*(e.c[o]*n+e.d[o])))*255);return{colors:[0,1,2,3,4,5,6].map(n=>a(n/7)),ahead:jo(a(.2),[255,255,255],.45),behind:jo(a(.7),[0,0,0],.3)}}let Qa=null;function Wl(t){if(!Qa){const s=document.createElement("canvas");s.width=s.height=1,Qa=s.getContext("2d",{willReadFrequently:!0})}if(!Qa)return!1;Qa.clearRect(0,0,1,1),Qa.fillStyle=t,Qa.fillRect(0,0,1,1);const[e,a,n]=Qa.getImageData(0,0,1,1).data,o=s=>(s/=255)<=.04045?s/12.92:Math.pow((s+.055)/1.055,2.4);return .2126*o(e)+.7152*o(a)+.0722*o(n)>.3}function Gl({point:t,keep:e,under:a,span:n,above:o,work:s,change:r,S:l,from:c,colors:i,taken:d,engine:f,w:m}){so=!0;const g=e instanceof HTMLElement?e:null,M=g?.contains(document.activeElement)?document.activeElement:null;g&&(g.inert=!0);const N=()=>{!g||!g.inert||(g.inert=!1,M?.isConnected&&document.activeElement===document.body&&M.focus({preventScroll:!0}))},{canvas:R,renderer:E,pictures:b}=m,x=document.documentElement,F=innerWidth,v=innerHeight,$=d?.lean.canvas.isConnected?d:null,K=!$;let de=$?$.lean:K?null:wr(t,n,e,o);const ne=$?.gather??0,pe=$?.haze??0,w=yr(e,t,l.sink,ne),_=()=>l.beat>0?wo(l.beat):void 0,k=c==="center",P=k?"center":c==="left"||c==="right"?"horizontal":"vertical",D=c==="right",oe=c==="top",B=X(Math.sqrt(F*v/zl),.6,2.2),H=F/B,Y=v/B,q=il(P),Ge=q;for(const[ye,Le]of Object.entries({...k&&!K?$l:null,...l.wave}))typeof Le=="number"&&Number.isFinite(Le)&&(Ge[ye]=Le);q.palette=Ul(i,l.palette),q.cornerRadius=0,q.hairlineWidth/=Math.sqrt(B),q.particleSize/=Math.sqrt(B);const Me=Wl(yo(document.body)),se=Me?rl(q):q,Ie=ur(se),Ye=yl(se),Je={data:new Float32Array(Ye.length*3),count:0},xe=hr(),Fe={x:0,y:0,a:0},Ce=k&&a?.isConnected?a.getBoundingClientRect():null,at=D?F-t.x:t.x,Qe=oe?v-t.y:t.y;let We;if(k)We=Ce&&Ce.width>0?{x:Ce.left,y:Ce.top,w:Ce.width,h:Ce.height}:{x:at-29*B,y:Qe-29*B,w:58*B,h:58*B};else if(P==="horizontal"){const ye=v-48*B;We={x:-20*B,y:(v-ye)/2,w:40*B,h:ye}}else{const ye=F-48*B;We={x:(F-ye)/2,y:v-20*B,w:ye,h:40*B}}const _t={x:We.x/B,y:We.y/B,w:We.w/B,h:We.h/B},I=Math.min(2,devicePixelRatio||1,Math.sqrt(Nl/(F*v))),Lt=Math.max(1,Math.round(F*I)),ft=Math.max(1,Math.round(v*I)),xt=ye=>ye.hasAttribute("data-glass-skip")||ye===e,Rt=(ye,Le)=>{const Oe=b[ye];Oe.isConnected||document.body.appendChild(Oe),(Oe.width!==Lt||Oe.height!==ft)&&(Oe.width=Lt,Oe.height=ft);const Be=Oe.getContext("2d");return Be?(Be.setTransform(D?-I:I,0,0,oe?-I:I,D?Lt:0,oe?ft:0),Be.globalAlpha=1,Be.fillStyle=yo(document.body),Be.fillRect(0,0,F,v),_o(Be,document.body,{origin:{left:0,top:0},region:{left:0,top:0,right:F,bottom:v},skip:xt}),E.setScreen(Oe,H,Y,se.blur,Le),!0):!1};R.width=Lt,R.height=ft,R.style.width=`${F}px`,R.style.height=`${v}px`,R.style.transform=D||oe?`scale(${D?-1:1}, ${oe?-1:1})`:"",E.clear();const W=(ye=0,Le=0)=>{const Oe=xe.radius-os;if(Oe<=0)return"none";const Be=[],me=(ut,ca)=>Be.push(`${(ut-ye).toFixed(1)}px ${(ca-Le).toFixed(1)}px`);for(const[ut,ca]of[[-.02,-.02],[1.02,-.02],[1.02,1.02],[-.02,1.02],[-.02,-.02]])me(ut*F,ca*v);const ze=Math.cos(xe.tilt),it=Math.sin(xe.tilt);for(let ut=0;ut<=56;ut++){const ca=ut/56*Math.PI*2,ba=((Math.cos(ca)>=0?xe.spine:-xe.spine)+Oe*Math.cos(ca))/xe.squash,Ma=Oe*Math.sin(ca),Ea=(xe.ox+ze*ba-it*Ma)*B,qe=(xe.oy+it*ba+ze*Ma)*B;me(D?F-Ea:Ea,oe?v-qe:qe)}return`polygon(evenodd, ${Be.join(", ")})`},nt=os+se.swell+12;let Ve="waiting";const la=performance.now();let Pt=0,mt=0,qt=0,Bt=1,zt={gather:ne,haze:pe},At=!1,V=null,ve=null;const ee=new Set,le=()=>{for(const ye of m.cut??[])ye.style.clipPath=""},Se=()=>{const ye=!!V&&!xe.hasCleared;V?.skipTransition(),de?.end(),de=null,N(),ye&&At&&(At=!1,Rt(1,"content"))},He=ye=>{Se(),ye instanceof PointerEvent&&ye.isPrimary&&ye.button===0&&br(ye)},Te=()=>{V=null,ve?.cancel(),ve=null,le();for(const ye of ss)removeEventListener(ye,He,!0);x.removeAttribute("data-sweep"),gr(ee),e?.removeAttribute("data-sweep-kept"),Ve==="run"&&Se()},Mt=()=>{qt=performance.now(),Bt=zt.gather,Ve="run"},Nt=ye=>ye.catch(()=>{}).then(()=>{Se(),At=!1,Rt(0,"content"),requestAnimationFrame(Mt)}),Ae=()=>{Ve="turn",de?.still(),Rt(0,"content"),document.body.appendChild(R),ns(ee),x.setAttribute("data-sweep",""),Ce&&e?.setAttribute("data-sweep-kept","");let ye=Promise.resolve(),Le=!1;const Oe=document.startViewTransition(async()=>{ye=Promise.resolve().then(r),Le=!await Promise.race([ye.then(()=>!0,()=>!0),wo(pr).then(()=>!1)]),Le||(At=Rt(1,"revealed"),ns(ee))});V=Oe,Oe.finished.catch(()=>{}).then(Te),Oe.ready.then(()=>{if(Le){Oe.skipTransition(),Nt(ye);return}if(Ce)try{ve=x.animate({opacity:[1,0]},{duration:1e3,fill:"both",easing:"linear",pseudoElement:"::view-transition-old(sweep-keep)"}),ve.pause()}catch{}for(const Be of ss)addEventListener(Be,He,{capture:!0,passive:!0});Mt()},()=>void Nt(ye))},rt=()=>{de?.end(),de=null,w.end(),V?.skipTransition(),le(),E.lost||E.clear(),R.remove(),so=!1,N()};Promise.all([s,wo(K?0:l.gather)]).then(_).then(()=>{Pt=performance.now(),mt=zt.gather,Ve="snap"},rt);const Ne=Ce?Math.max(...[Ce.left,Ce.right].flatMap(ye=>[Ce.top,Ce.bottom].map(Le=>Math.hypot(ye-(Ce.left+Ce.width/2),Le-(Ce.top+Ce.height/2))))):0;return f.drive(()=>{if(!so)return!1;const ye=performance.now();let{gather:Le,haze:Oe}=zt;if(K&&Ve==="snap")return Ae(),!0;if(K&&Ve==="waiting")return!0;if(Ve==="waiting"||Ve==="snap"){const Be=X((ye-la)/(l.gather+l.beat));if(Le=ne+Math.max(0,l.hold-ne)*Aa(Be)*Be,Oe=pe,Ve==="snap"){const me=Math.max(l.strike,mt),ze=me>0?l.snap*(1-mt/me):0,it=ze>0?X((ye-Pt)/ze):1;if(Le=mt+(me-mt)*xr(it),Oe=pe+(1-pe)*Aa(it),it>=1)return zt={gather:Le,haze:Oe},de?.lean(Le,Oe),w.to(Le),Ae(),!0}}else if(Ve==="run"){if(E.lost)return rt(),!1;const Be=ye-qt,me=X(Be/(Ie*1e3)),ze=Math.max(0,1-Math.max(0,Be-se.anticipation*1e3)/Math.max(1,l.letGo))**2;if(Le=Bt*ze,Oe=Math.min(1,Bt)*ze,me>=1)return rt(),!1;if(gl(me,_t,H,Y,se,null,xe),V){if(xe.hasCleared)Se();else if(m.cut){m.cut[0].style.clipPath=W();const ut=de?.canvas.getBoundingClientRect();m.cut[1].style.clipPath=ut?W(ut.left,ut.top):""}ve&&(ve.currentTime=Aa(X((xe.radius*B-Ne-24)/(.3*v)))*1e3)}let it=0;for(const ut of Ye)Ml(ut,xe,_t,se,Fe),!(Fe.a<=.002)&&(Je.data[it*3]=Fe.x,Je.data[it*3+1]=Fe.y,Je.data[it*3+2]=Math.floor(ut.size*10)+Math.min(Fe.a,.999),it++);Je.count=it,E.setSize(H,Y),E.setBlur(se.blur),E.render(xe,se,vl(me*Ie,H,Y,0,se.rimPulse),Je,{floor:0,gain:1,round:!0,same:!At,light:Me,release:At?nt:0})}return zt={gather:Le,haze:Oe},de?.lean(Le,Oe),w.to(Le),!0}),!0}const Aa=t=>t*t*(3-2*t),xr=t=>1-(1-t)**3,vr=t=>{const e=t.replace("#",""),a=parseInt(e.length===3?e.replace(/./g,"$&$&"):e,16)||0;return[(a>>16)/255,(a>>8&255)/255,(a&255)/255]},wo=t=>new Promise(e=>setTimeout(e,t));function br(t){const e=o=>{if(n(),o.target!==document.documentElement)return;const s=document.elementFromPoint(t.clientX,t.clientY);!(s instanceof HTMLElement)||s===document.documentElement||(o.stopImmediatePropagation(),s.closest("a[href], button, input, select, textarea, summary, [tabindex]")?.focus({preventScroll:!0}),s.click())},a=setTimeout(()=>n(),1500),n=()=>{clearTimeout(a),removeEventListener("click",e,!0)};addEventListener("click",e,!0)}function Xl({zone:t,along:e,lag:a,center:n,sideways:o,far:s}){const c=a+t,i=Math.ceil((c+t+1.5*e)/4),d=i*4,f=document.createElement("canvas");f.width=o?i:96,f.height=o?96:i;const m=f.getContext("2d");if(!m)return null;const g=m.createImageData(f.width,f.height);for(let R=0;R<96;R++){const E=X(((R+.5)/96-n)/.5,-1,1),b=c-a*E*E;for(let x=0;x<i;x++){const F=X(((x+.5)*4-b+t)/(2*t)),v=s?i-1-x:x;g.data[(o?R*f.width+v:v*f.width+R)*4+3]=Math.round(255*F*F*(3-2*F))}}m.putImageData(g,0,0);const M=f.toDataURL("image/png"),N=new Image;return N.src=M,N.decode?.().catch(()=>{}),{url:M,length:d,crest:c,read:N}}let so=!1;const jl=()=>typeof document<"u"&&!document.hidden&&typeof document.startViewTransition=="function"&&!matchMedia("(prefers-reduced-motion: reduce)").matches,wr=(t,e,a,n)=>sl(t,{span:e??Math.min(innerWidth,innerHeight),keep:a,soft:Hl(a),above:n,skip:a&&(o=>o===a)}),Hl=t=>{if(!t?.hasAttribute("data-sweep-keep"))return 0;const e=getComputedStyle(t);return Math.max(0,Math.min(parseFloat(e.paddingTop),parseFloat(e.paddingRight),parseFloat(e.paddingBottom),parseFloat(e.paddingLeft))||0)};function yr(t,e,a,n){const o=a>0&&t instanceof HTMLElement?t:null;if(!o)return{to:l=>{},end:()=>{}};const s=o.getBoundingClientRect(),r={origin:o.style.transformOrigin,transform:o.style.transform};return o.style.transformOrigin=`${e.x-s.left}px ${e.y-s.top}px`,{to:l=>void(o.style.transform=`scale(${(1/(1+a*Ot.pull*Math.max(0,l-n))).toFixed(4)})`),end:()=>{o.style.transformOrigin=r.origin,o.style.transform=r.transform}}}let En=null;function ql({at:t,keep:e,under:a=e,span:n,above:o,tune:s,work:r,change:l,...c}){const i={...fr,...s},d=c.from??i.from,f=c.colors!==void 0?c.colors:i.colors,m=En;En=null;const g=jl()&&!so?Wa():null,M=g&&i.look==="wave"?Ol():null;if(g&&M)return Gl({point:t,keep:e,under:a,span:n,above:o,work:r,change:l,S:i,from:d,colors:f?.length?f:null,taken:m,engine:g,w:M});const N=g&&Dl();if(!g||!N)return m?.lean.end(),!1;so=!0;const R=e instanceof HTMLElement?e:null,E=R?.contains(document.activeElement)?document.activeElement:null;R&&(R.inert=!0);const{canvas:b,gl:x,at:F}=N,v=document.documentElement,$=innerWidth,K=innerHeight,de=Math.min(2,devicePixelRatio||1),ne=m?.lean.canvas.isConnected?m:null;let pe=ne?ne.lean:wr(t,n,e,o);const w=ne?.gather??0,_=ne?.haze??0,k=yr(e,t,i.sink,w),P=()=>i.beat>0?wo(i.beat):void 0,D=f?.length?f:null,oe=d==="center",B=d==="left"||d==="right",H=d==="bottom"||d==="right",Y=i.wake>0&&!!D,q=Math.max(.2,i.linger),Ge=Y?q:Math.max(.2,Math.sqrt(4.6/i.tight)),Me=Math.hypot(Math.max(t.x,$-t.x),Math.max(t.y,K-t.y))/K,se=oe?{start:0,end:Me+Ge}:{start:-.2,end:1+Ge+i.curve},Ie=X(B?t.y/K:t.x/$),Ye=(Ae,rt)=>{const Ne=H?1-rt:rt;return B?[Ne*$,Ae*K]:[Ae*$,Ne*K]},Je=(Ae,rt=0,Ne=0)=>{const ye=se.start+(se.end-se.start)*Ae,Le=[],Oe=(Be,me)=>Le.push(`${(Be-rt).toFixed(1)}px ${(me-Ne).toFixed(1)}px`);if(oe){const Be=[[-.02,-.02],[1.02,-.02],[1.02,1.02],[-.02,1.02],[-.02,-.02]];for(const[me,ze]of Be)Oe(me*$,ze*K);for(let me=0;me<=48;me++){const ze=me/48*Math.PI*2;Oe(t.x+Math.cos(ze)*ye*K,t.y+Math.sin(ze)*ye*K)}return`polygon(evenodd, ${Le.join(", ")})`}for(let Be=0;Be<=32;Be++){const me=-.02+1.04*Be/32,ze=X((me-Ie)/.5,-1,1);Oe(...Ye(me,ye-i.curve*ze*ze))}return Oe(...Ye(1.02,ye+3)),Oe(...Ye(-.02,ye+3)),`polygon(${Le.join(", ")})`},xe=B?$:K,Fe=oe?0:Math.max(0,i.soft)*.5*xe/Math.sqrt(i.tight),Ce=Fe>0?Xl({zone:Fe,along:xe,lag:i.curve*xe,center:Ie,sideways:B,far:H}):null,at=((oe?Me:1+i.curve+Fe/xe)-se.start)/(se.end-se.start);b.width=Math.round($*de),b.height=Math.round(K*de),b.style.width=`${$}px`,b.style.height=`${K}px`,x.viewport(0,0,b.width,b.height),x.uniform2f(F.uRes,b.width,b.height),x.uniform1f(F.uTight,i.tight),x.uniform2f(F.uTravel,se.start,se.end),x.uniform1f(F.uHue,N.hue),x.uniform1f(F.uBrightness,v.getAttribute("data-theme")==="dark"?i.dim:i.brightness),x.uniform1f(F.uSwell,i.swell),x.uniform1f(F.uCurve,i.curve),x.uniform1f(F.uCenter,Ie),x.uniform1f(F.uFrom,Fl.indexOf(d)),x.uniform2f(F.uOrigin,t.x*de,t.y*de),x.uniform1f(F.uEdge,i.edge*de),x.uniform1f(F.uTones,i.tones),x.uniform1f(F.uWake,i.wake*de),x.uniform1f(F.uLine,Math.max(.5,i.line)*de),x.uniform1f(F.uDots,i.dots),x.uniform1f(F.uDpr,de),x.uniform1f(F.uLinger,q);const Qe=oe&&a?a.getBoundingClientRect():null,We=()=>{const Ae=a?.isConnected?a.getBoundingClientRect():null;if(!a||!Ae||Ae.width<=0)return;const rt=Math.min(Ae.width/2,Ae.height/2,parseFloat(getComputedStyle(a).borderTopLeftRadius)||0);x.uniform4f(F.uUnder,(Ae.left+Ae.width/2)*de,(Ae.top+Ae.height/2)*de,Ae.width/2*de,Ae.height/2*de),x.uniform1f(F.uUnderR,rt*de)};x.uniform4f(F.uUnder,0,0,0,0),Qe&&We();const _t=Qe?Math.max(Math.hypot(Qe.left-t.x,Qe.top-t.y),Math.hypot(Qe.right-t.x,Qe.top-t.y),Math.hypot(Qe.left-t.x,Qe.bottom-t.y),Math.hypot(Qe.right-t.x,Qe.bottom-t.y)):0,I=[(_t+24)/(se.end*K),(_t+24)/(se.end*K)+.3/se.end].map(Ae=>X(Ae,0,.98)),Lt=Ae=>1-Aa(X((Ae-I[0])/Math.max(.001,I[1]-I[0])));if(x.uniform1f(F.uStops,D?1:0),D)for(let Ae=0;Ae<4;Ae++)x.uniform3f(F[`uC${Ae}`],...vr(D[Ae%D.length]));const{a:ft,b:xt,c:Rt,d:W}=i.palette;x.uniform3f(F.uPalA,ft[0],ft[1],ft[2]),x.uniform3f(F.uPalB,xt[0],xt[1],xt[2]),x.uniform3f(F.uPalC,Rt[0],Rt[1],Rt[2]),x.uniform3f(F.uPalD,W[0],W[1],W[2]),x.clearColor(0,0,0,0),x.clear(x.COLOR_BUFFER_BIT),document.body.appendChild(b);const nt=i.hold>=i.strike;let Ve="waiting";const la=performance.now();let Pt=0,mt=0,qt=0,Bt=1,zt=1,At={gather:w,haze:_,progress:0,strength:0},V=null,ve=[];const ee=new Set,le=()=>{V?.skipTransition(),pe?.end(),pe=null},Se=Ae=>{le(),Ae instanceof PointerEvent&&Ae.isPrimary&&Ae.button===0&&br(Ae)},He=()=>{V=null;for(const Ae of ve)Ae.cancel();ve=[];for(const Ae of ss)removeEventListener(Ae,Se,!0);v.removeAttribute("data-sweep"),gr(ee),e?.removeAttribute("data-sweep-kept"),Ve==="run"&&le()},Te=()=>{qt=performance.now(),Bt=At.strength,zt=At.gather,Ve="run"},Mt=()=>{Ve="turn",pe?.still(),ns(ee),v.setAttribute("data-sweep",""),Qe&&e?.setAttribute("data-sweep-kept","");let Ae=Promise.resolve(),rt=!1;const Ne=document.startViewTransition(async()=>{Ae=Promise.resolve().then(l),rt=!await Promise.race([Ae.then(()=>!0,()=>!0),wo(pr).then(()=>!1)]),rt||ns(ee)});V=Ne,Ne.finished.catch(()=>{}).then(He),Ne.ready.then(()=>{if(rt){Ne.skipTransition(),Ae.catch(()=>{}).then(()=>{le(),requestAnimationFrame(Te)});return}const ye=(me,ze=0,it=0)=>{try{const ut=v.animate({clipPath:[Je(0,ze,it),Je(1,ze,it)]},{duration:1e3,fill:"both",easing:"linear",pseudoElement:me});ut.pause(),ve.push(ut)}catch{}},Le=(me,ze=0,it=0)=>{if(!Ce)return!1;try{const ut=Ea=>{const qe=(se.start+(se.end-se.start)*Ea)*xe-Ce.crest,Zt=H?xe-qe-Ce.length:qe;return B?`${(Zt-ze).toFixed(1)}px ${-it}px`:`${-ze}px ${(Zt-it).toFixed(1)}px`},ca=B?`${Ce.length}px ${K}px`:`${$}px ${Ce.length}px`,ba=`url("${Ce.url}")`,Ma=v.animate({maskImage:[ba,ba],maskSize:[ca,ca],maskRepeat:["no-repeat","no-repeat"],maskPosition:[ut(0),ut(1)]},{duration:1e3,fill:"both",easing:"linear",pseudoElement:me});return Ma.pause(),ve.push(Ma),!0}catch{return!1}},Oe=(me,ze=0,it=0)=>void(Le(me,ze,it)||ye(me,ze,it));Oe("::view-transition-old(root)");const Be=pe?.canvas.getBoundingClientRect();if(Be&&Oe("::view-transition-new(sweep-lean)",Be.left,Be.top),Qe)try{const me=v.animate({opacity:[1,1,0,0],offset:[0,I[0],I[1],1]},{duration:1e3,fill:"both",easing:"linear",pseudoElement:"::view-transition-old(sweep-keep)"});me.pause(),ve.push(me)}catch{}for(const me of ss)addEventListener(me,Se,{capture:!0,passive:!0});Te()},()=>Ae.catch(()=>{}).then(()=>{le(),Te()}))},Nt=()=>{pe?.end(),pe=null,k.end(),V?.skipTransition(),b.remove(),so=!1,R&&(R.inert=!1,E?.isConnected&&document.activeElement===document.body&&E.focus({preventScroll:!0}))};return Promise.all([r,wo(i.gather)]).then(P).then(()=>{Pt=performance.now(),mt=At.gather,Ve="snap"},Nt),g.drive(()=>{if(!so)return!1;const Ae=performance.now();let{gather:rt,haze:Ne,progress:ye,strength:Le}=At,Oe={along:0,ring:0};if(Ve==="waiting"||Ve==="snap"){const Be=X((Ae-la)/(i.gather+i.beat));if(rt=w+Math.max(0,i.hold-w)*Aa(Be)*Be,Ne=nt?Math.max(_,Math.min(1,rt)):_,Le=(nt?1:.55)*Aa(Be),ye=i.peek*Aa(Be),Ve==="snap"){const me=Math.max(i.strike,mt),ze=me>0?i.snap*(1-mt/me):0,it=ze>0?X((Ae-Pt)/ze):1;rt=mt+(me-mt)*xr(it),Ne=_+(1-_)*Aa(it),Le=Math.max(Le,Aa(it)),it>=1&&Mt()}}else if(Ve==="run"){const Be=Ae-qt,me=X(Be/i.run),ze=Math.max(0,1-Be/i.release)**2;rt=zt*ze,Ne=Math.min(1,zt)*ze;const it=i.rippleRun>0?X(Be/i.rippleRun):1;Oe={along:Ot.peek+(1-Ot.peek)*(1-(1-it)**2.4),ring:i.ripple*(1-it)**1.2*Aa(X(Be/i.ramp))},ye=i.peek+(1-i.peek)*(1-(1-me)**2.4),Le=(Y?1-Aa(X((me-.7)/.3)):(1-me)**1.2)*(Bt+(1-Bt)*Aa(X(Be/i.ramp)));for(const ut of ve)ut.currentTime=X(ye)*1e3;if(V&&ye>=at&&le(),me>=1)return Nt(),!1}return At={gather:rt,haze:Ne,progress:ye,strength:Le},pe?.lean(rt,Ne),k.to(rt),pe?.ripple(Oe.along,Oe.ring),x.uniform1f(F.uTime,(Ae-N.born)/1e3),x.uniform1f(F.uProgress,ye),x.uniform1f(F.uAlpha,X(Le*i.alpha,0,1.5)),x.uniform1f(F.uUnderA,Ve==="run"?Lt(ye):1),x.uniform1f(F.uDusk,X(i.dusk)*X(rt)),Qe&&We(),x.clear(x.COLOR_BUFFER_BIT),x.drawArrays(x.TRIANGLE_STRIP,0,4),!0}),!0}function Yl(t,e=fr.from){const a=t.getBoundingClientRect(),n=e==="center"&&t.matches('[role="slider"]'),o={x:n?a.right-a.height/2:a.left+a.width/2,y:a.top+a.height/2};let s=0;for(const d of document.querySelectorAll("[data-sweep-above]"))s=Math.max(s,d.getBoundingClientRect().bottom);const r=s<o.y?s:0,l=e==="top"?{x:o.x,y:r}:e==="bottom"?{x:o.x,y:innerHeight}:e==="left"?{x:0,y:o.y}:e==="right"?{x:innerWidth,y:o.y}:o,c=e==="center"&&s<o.y?(o.y-s)/Ot.reach:1/0,i=n&&t.querySelector('[data-glass-slide="disc"]')||t;return{at:l,keep:t.closest("[data-sweep-keep]")??t,under:i,span:Math.min(innerWidth,innerHeight,c),above:r,from:e}}const Vl={sm:{host:"h-8 pl-4 text-[13px]",drop:"size-8 [&_svg]:size-3.5",apart:52,merged:30,cap:32},md:{host:"h-10 pl-5 text-sm",drop:"size-10 [&_svg]:size-4",apart:65,merged:36,cap:40},lg:{host:"h-12 pl-6 text-[15px]",drop:"size-12 [&_svg]:size-[18px]",apart:78,merged:42,cap:48}},Kl={clear:"border border-black/10 bg-white/60 text-neutral-900 shadow-sm backdrop-blur-md dark:border-white/15 dark:bg-white/10 dark:text-white data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-neutral-900",tinted:""},Tn={duration:.25,gap:.01},Zl=.25,Jl=.54,Ql=.6,ec=`
@keyframes glass-letter{from{opacity:0;filter:blur(10px) brightness(0)}}
[data-glass-letter]{animation:glass-letter var(--glass-letter-time,.4s) var(--glass-letter-ease,ease-out) both;animation-delay:calc(var(--glass-c,0) * .01s)}
@keyframes glass-fade{from{opacity:0}}
@media (prefers-reduced-motion:reduce){[data-glass-letter]{animation:glass-fade .15s ease-out both}}
`,Ho=t=>`linear-gradient(${t},transparent,#000 8px,#000 calc(100% - 8px),transparent)`,tc={maskImage:`${Ho("to right")},${Ho("to bottom")}`,maskComposite:"intersect",WebkitMaskImage:`${Ho("to right")},${Ho("to bottom")}`,WebkitMaskComposite:"source-in"},Sn={scale:"var(--glass-bend, 1)"},Ms="duration-300 ease-[cubic-bezier(.2,.8,.2,1)] motion-reduce:transition-none",Ws={viewBox:"0 0 24 24",fill:"none",stroke:"currentColor",strokeLinecap:"round",strokeLinejoin:"round","aria-hidden":!0},ac=()=>y.jsxs("svg",{...Ws,strokeWidth:"2",children:[y.jsx("path",{d:"M4 12h14"}),y.jsx("path",{d:"m11 5 7 7-7 7"})]}),oc=()=>y.jsx("svg",{...Ws,strokeWidth:"2.5","data-glass-spin":"",children:y.jsx("path",{d:"M21 12a9 9 0 1 1-6.22-8.56"})}),sc=()=>y.jsx("svg",{...Ws,strokeWidth:"2.5",children:y.jsx("path",{"data-glass-draw":"",d:"M4.5 12.75l6 6 9-13.5"})});function Qu({children:t,onAction:e,onActionError:a,pendingLabel:n,successLabel:o,errorLabel:s,resetAfter:r=0,resetKey:l,icon:c,sweep:i=!1,material:d="clear",size:f="md",tint:m,disabled:g=!1,className:M="",type:N="button",...R}){const E=Vl[f],[b,x]=O.useState("idle"),[F,v]=O.useState(!1),[$,K]=O.useState(!1),[de,ne]=O.useState(),[pe,w]=O.useState(0),_=O.useRef(null),k=O.useRef(!0),P=b==="pending"?n??t:b==="success"?o??t:F?s??t:t;O.useEffect(()=>{const Me=_.current;if(!Me)return;const se=new ResizeObserver(()=>ne(Me.offsetWidth));return se.observe(Me),()=>se.disconnect()},[]),O.useEffect(()=>(k.current=!0,()=>{k.current=!1}),[]),O.useEffect(()=>{if(b!=="success"||!r)return;const Me=setTimeout(()=>x("idle"),r);return()=>clearTimeout(Me)},[b,r]);const D=O.useRef(0),oe=O.useRef(l);O.useEffect(()=>{Object.is(oe.current,l)||(oe.current=l,D.current++,x("idle"),v(!1))},[l]);const B=Me=>{if(b!=="idle"||g)return;const se=++D.current,Ie=()=>k.current&&se===D.current;K(!0),v(!1),x("pending");const Ye=new Promise(Qe=>Qe(e())),Je=()=>{Ie()&&(x("success"),w(Qe=>Qe+1))},xe=Qe=>{Ie()&&(x("idle"),v(!0)),a?.(Qe)},Fe=i===!0?{}:i||null;if(!Fe)return void Ye.then(Je,xe);const Ce=()=>{let Qe;return Yn.flushSync(()=>{Je(),Qe=Fe.change?.()}),Qe},at=Yl(Me,Fe.from);d==="clear"&&(at.under=null),ql({...at,colors:Fe.colors,tune:Fe.tune,work:Ye,change:Ce})?Ye.catch(xe):Ye.then(Ce,xe)},H=$?{"data-glass-in":""}:{},Y=typeof P=="string",q=$?Y?Tn.duration+Tn.gap*Math.max(0,Array.from(P).length-1):Zl:0,Ge=Math.max(q,$?Jl:0)+Ql;return y.jsxs("button",{type:N,"data-glass-host":"","data-glass-tempo":"quick","data-state":b,"aria-busy":b==="pending","aria-disabled":b!=="idle"||void 0,disabled:g,onClick:Me=>B(Me.currentTarget),style:{paddingRight:E.merged},className:`inline-flex shrink-0 cursor-pointer items-center rounded-full font-semibold whitespace-nowrap outline-none select-none focus-visible:ring-2 focus-visible:ring-[#3291FF] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40 aria-disabled:cursor-default ${E.host} ${Kl[d]} ${M}`,...R,children:[y.jsx(zo,{material:d,tint:m,droplet:b==="idle"?"apart":"merged",pulse:pe,pulseHold:Ge}),y.jsx("style",{href:"liquid-glass-letters",precedence:"default",children:ec}),y.jsxs("span",{"aria-hidden":!0,className:`relative -m-4 box-content inline-flex overflow-hidden p-4 transition-[width] ${Ms}`,style:{width:de,...tc,...Sn},children:[y.jsx("span",{ref:_,className:"invisible absolute",children:P}),Y?y.jsx("span",{children:Array.from(P,(Me,se)=>y.jsx("span",{...$?{"data-glass-letter":""}:{},style:{"--glass-c":se},children:Me},se))},b):y.jsx("span",{...H,children:P},b)]}),y.jsx("span",{"aria-hidden":!0,className:`shrink-0 transition-[width] ${Ms}`,style:{width:b==="idle"?E.apart-E.merged:0}}),b==="idle"&&y.jsx("span",{"aria-hidden":!0,"data-glass-fallback":"",className:"pointer-events-none absolute inset-y-2 w-px bg-current opacity-20",style:{right:E.cap}}),y.jsx("span",{"aria-hidden":!0,"data-glass-drop":"",className:`pointer-events-none absolute top-0 right-0 flex items-center justify-center transition-[translate] [&_svg]:shrink-0 ${Ms} ${E.drop}`,style:{...Sn,translate:b==="idle"?void 0:"-3px"},children:y.jsx("span",{className:"flex",...H,children:b==="pending"?y.jsx(oc,{}):b==="success"?y.jsx(sc,{}):c??y.jsx(ac,{})},b)}),y.jsx("span",{className:"sr-only",children:t}),y.jsx("span",{role:"status",className:"sr-only",children:b==="pending"?n??"":b==="success"?o??"":F?s??"":""})]})}const _s=80,qo=_s*1.35/120,nc=.12,rc=.35,ic=100,lc=80;function Rn(t,e,a){const n=getComputedStyle(t).borderTopLeftRadius;return n.endsWith("%")?Math.min(e,a)*parseFloat(n)/100:parseFloat(n)||0}const kn=new WeakMap;function Cn(t,e,a,n,o,s,r,l){let c=kn.get(e);c||kn.set(e,c=new Map);let i=c.get(a);if(!i){const d=e.cloneNode(!0);d.removeAttribute("class"),d.setAttribute("xmlns","http://www.w3.org/2000/svg"),d.setAttribute("width",String(s)),d.setAttribute("height",String(r)),d.style.color=a,i=new Image,i.onload=l,i.src=`data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(d))}`,c.set(a,i)}i.complete&&i.naturalWidth&&t.drawImage(i,n,o,s,r)}const An=t=>!!t&&t!=="transparent"&&!/rgba\(.*,\s*0\)$/.test(t)&&!/\/\s*0\)$/.test(t);function cc(t,e,a,n,o,s){const r=a.getBoundingClientRect();let l;try{l=Intl.getCanonicalLocales(document.documentElement.lang)[0]}catch{}const c=i=>{if(i instanceof HTMLCanvasElement||i.hasAttribute("data-glass-highlight"))return;const d=getComputedStyle(i);if(d.display==="none"||d.visibility==="hidden")return;const f=i.getBoundingClientRect(),m=f.left-r.left,g=f.top-r.top;if(i instanceof SVGSVGElement){if(f.width<1||f.height<1)return;Cn(t,i,o(d.color),m,g,f.width,f.height,s),Cn(e,i,n,m,g,f.width,f.height,s);return}if(d.display!=="contents"&&f.width>1&&f.height>1){const M=Math.min(parseFloat(d.borderTopLeftRadius)||0,f.width/2,f.height/2);An(d.backgroundColor)&&(t.beginPath(),t.roundRect(m,g,f.width,f.height,M),t.fillStyle=d.backgroundColor,t.fill());const N=parseFloat(d.borderTopWidth)||0;N>0&&d.borderTopStyle!=="none"&&An(d.borderTopColor)&&(t.beginPath(),t.roundRect(m+N/2,g+N/2,f.width-N,f.height-N,Math.max(0,M-N/2)),t.lineWidth=N,t.strokeStyle=d.borderTopColor,t.stroke())}for(const M of i.childNodes)if(M instanceof Element)c(M);else if(M.nodeType===Node.TEXT_NODE&&M.textContent?.trim()){const N=document.createRange();N.selectNodeContents(M);const R=N.getBoundingClientRect();if(R.width<1)continue;const E=M.textContent.trim(),b=d.textTransform==="uppercase"?E.toLocaleUpperCase(l):d.textTransform==="lowercase"?E.toLocaleLowerCase(l):E;for(const[x,F]of[[t,o(d.color)],[e,n]]){x.font=`${d.fontStyle} ${d.fontWeight} ${d.fontSize} ${d.fontFamily}`,x.letterSpacing=d.letterSpacing==="normal"?"0px":d.letterSpacing,x.textAlign="left",x.textBaseline="alphabetic";const v=x.measureText(b);x.fillStyle=F,x.fillText(b,R.left-r.left,R.top-r.top+(R.height-v.fontBoundingBoxAscent-v.fontBoundingBoxDescent)/2+v.fontBoundingBoxAscent)}}};c(a)}function uc({value:t,orientation:e,disabled:a=!1}){const n=O.useRef(null),o=O.useRef(null);return O.useEffect(()=>{const s=n.current,r=s?.parentElement,l=s?.getContext("2d"),c=a?null:Wa();if(!s||!r||!l||!c)return;const i=window.matchMedia("(prefers-reduced-motion: reduce)");let d=null,f=!1,m=!1,g=!1,M=-1,N=!1,R=null,E=null,b=!1,x=!1,F=0,v=0,$=null,K=[0,0,0],de=[1,1,1],ne="white",pe=[1,1,1];const w=V=>{const[ve,ee,le]=V.map(Se=>Se<=.04045?Se/12.92:((Se+.055)/1.055)**2.4);return .2126*ve+.7152*ee+.0722*le},_=V=>{const ve=c.resolveColor(V),ee=w([0,1,2].map(Se=>Re(pe[Se],ve[Se],ve[3]))),le=w(pe);return(Math.max(ee,le)+.05)/(Math.min(ee,le)+.05)},k=V=>_(ne)>=_(V)?ne:V,P={x:0,v:0},D={x:0,v:0},oe={x:0,v:0},B={x:0,v:0},H={x:0,v:0},Y={x:0,v:0},q={x:1,v:0},Ge=V=>{P.x=V.x,D.x=V.y,oe.x=V.w,B.x=V.h,H.x=V.r??Math.min(V.w,V.h)/2,P.v=D.v=oe.v=B.v=H.v=0},Me=()=>[...r.querySelectorAll('[role="radio"], [role="tab"]')].map(V=>{const ve=r.getBoundingClientRect(),ee=V.getBoundingClientRect();return{el:V,x:ee.left-ve.left+ee.width/2,y:ee.top-ve.top+ee.height/2,w:ee.width,h:ee.height}}),se=V=>V.length>=2&&Math.min(...V.map(ve=>ve.x+ve.w/2))>Math.max(...V.map(ve=>ve.x-ve.w/2))&&Math.max(...V.map(ve=>ve.y))-Math.min(...V.map(ve=>ve.y))>.5,Ie=()=>{if(e==="vertical"||e==="horizontal")m=e==="vertical";else{const V=r.getAttribute("aria-orientation")??r.getAttribute("data-orientation");m=V==="vertical"||V==="horizontal"?V==="vertical":se(Me())}r.style.touchAction=m?"pan-x":"pan-y"},Ye=(V,ve,ee,le,Se)=>{if(m){const Te=ee.map(Mt=>Mt.y);return{x:le.x,y:X(ve,Math.min(...Te),Math.max(...Te)),w:le.w,h:le.h,r:Se}}const He=ee.map(Te=>Te.x);return{x:X(V,Math.min(...He),Math.max(...He)),y:le.y,w:le.w,h:le.h,r:Se}},Je=(V,ve,ee=Me())=>{const le=m&&se(ee);let Se=null,He=1/0;for(const Te of ee){const Mt=m?Math.abs(Te.y-ve)+(le?0:Math.max(0,Math.abs(Te.x-V)-Te.w/2)*4):Math.abs(Te.x-V)+Math.abs(Te.y-ve)*4;Mt<He&&(He=Mt,Se=Te)}return Se},xe=()=>{f=!1,Y.x=Y.v=0,b=x=!1,q.x=1,q.v=0,$?.cancel(),$=null,d&&Ge(d),delete r.dataset.glassMoving,delete r.dataset.glassTraveling,at.dirty=!0,setTimeout(()=>{const V=r.querySelector("[data-glass-highlight]")?.parentElement;!f&&V&&(ne=getComputedStyle(V).color)},400)};let Fe=!1;const Ce=()=>{f||!d||(Ge(d),f=!0)},at={canvas:s,ctx:l,dirty:!1,visible:!1,step:(V,ve)=>{if(!f||!d)return!1;if(ve)return xe(),!1;let ee=d;const le=R!==null||E!==null;if(le){const Be=Me(),me=R??P.x,ze=E??D.x,it=Je(me,ze,Be);it&&Be.length&&(ee=Ye(me,ze,Be,it,d.r))}else b&&(ee={x:P.x,y:D.x,w:oe.x,h:B.x,r:d.r});const Se=le?da.drag:da.slide,He=pt(P,ee.x,Se,V),Te=pt(D,ee.y,Se,V),Mt=pt(oe,ee.w,Se,V),Nt=pt(B,ee.h,Se,V),Ae=ee.r!==null&&pt(H,ee.r,Se,V),rt=!le&&Math.hypot(P.x-ee.x,D.x-ee.y)>(m?d.h:d.w)*.06;Fe&&!rt&&!g&&!b&&!x&&c.light(at,{brief:!0}),Fe=rt;const Ne=g||rt||b;!Ne||x?delete r.dataset.glassTraveling:"glassMoving"in r.dataset&&(r.dataset.glassTraveling="");const ye=pt(Y,Ne?1:0,da.press,V),Le=pt(q,x?0:1,da.press,V);if(x&&q.x<.02)return xe(),!1;const Oe=He||Te||Mt||Nt||ye||Ae||Le;return!Oe&&!g&&!b&&!c.lit(at)&&xe(),Oe},lens:()=>{if(!f||!d)return null;const V=X(q.x,0,1.15);if(V<.02)return null;const ve=X(Y.x,-.12,1.15),ee=X(Y.x),le=1-ee,Se=16,He=Math.max(d.h,B.x),Te=Math.round(He*.3+6),Mt=Math.round(He*1.1+8),Nt=r.getBoundingClientRect(),Ae=B.x/_s*V,rt=1+rc*ve,Ne=oe.x/2*(1+nc*ve)*V,ye=B.x/2*rt*V,Le=Re(_s*.42,62*qo,ee),Oe=d.r===null,Be=Oe?999:Math.min(H.x*rt*V,Ne,ye);return{left:-Se,top:-Te,width:r.offsetWidth+2*Se,height:r.offsetHeight+Te+Mt,unit:Ae,cx:Se+P.x,cy:Te+D.x,hx:Ne,hy:ye,radius:Be,bodyX:0,bevel:Oe?Le:Math.min(Le,Be/Ae*1.2),band:Oe?void 0:Le*.35,shadow:.12*Re(.55,1,ee),shadowSoftness:34*qo*Re(.6,1,ee),shadowOffset:22*qo*Re(.5,1,ee),strength:ee,color:K,surface:de,edgeClear:0,refraction:{paint:(me,ze)=>{me.translate(Se,Te),ze.translate(Se,Te),cc(me,ze,r,ne,k,()=>{at.dirty=!0,c.wake()})},refract:Re(6,37,ee)*qo*Re(.06,1,ee),magnify:.12*ee,dispersion:.12*ee,blurCenter:Re(.35,4,le),blurEdge:Re(2.2,4,le),frost:le},cursorLight:!0,pointerLight:!0,reflection:{height:He,paint:(me,ze)=>{Os(me,document.body,{left:Nt.left-Se,top:Nt.top-Te,width:r.offsetWidth+2*Se,height:r.offsetHeight+Te+Mt},ze,{skip:it=>it===s||it.hasAttribute("data-glass-skip"),onStale:()=>{at.dirty=!0,c.wake()}})}},screenX:Nt.left+P.x,screenY:Nt.top+D.x}},drawn:()=>{!f||"glassMoving"in r.dataset||(r.dataset.glassMoving="",r.dataset.glassTraveling="")},lost:()=>{clearTimeout(F),clearTimeout(v),g=!1,M=-1,R=E=null,xe()}},Qe=()=>{const V=r.querySelector("[data-glass-highlight]"),ve=V?.parentElement;if(!V||!ve)return null;const ee=r.getBoundingClientRect(),le=ve.getBoundingClientRect();if(le.width<2||le.height<2)return null;const Se=c.resolveColor(getComputedStyle(V).backgroundColor);K=[Se[0],Se[1],Se[2]];const He=c.resolveColor(yo(r.parentElement));de=[He[0],He[1],He[2]];const Te=c.resolveColor(getComputedStyle(r).backgroundColor);pe=[Re(He[0],Te[0],Te[3]),Re(He[1],Te[1],Te[3]),Re(He[2],Te[2],Te[3])];const Mt=getComputedStyle(ve);f||(ne=Mt.color);let Nt=Rn(V,le.width,le.height);(Mt.overflowX!=="visible"||Mt.overflowY!=="visible")&&(Nt=Math.max(Nt,Rn(ve,le.width,le.height)));const Ae=le.width,rt=le.height;return{x:le.left-ee.left+Ae/2,y:le.top-ee.top+rt/2,w:Ae,h:rt,r:Nt>=Math.min(Ae,rt)/2-.5?null:Nt}},We=V=>{const ve=ne,ee=d,le=Qe();if(!(le&&ee&&Math.abs(le.x-ee.x)<.5&&Math.abs(le.y-ee.y)<.5&&Math.abs(le.w-ee.w)<.5&&Math.abs(le.h-ee.h)<.5&&le.r===ee.r)){if(b&&(b=x=!1,clearTimeout(v),$?.cancel(),$=null),!V||N||!le||!ee||!at.visible||i.matches){d=le,f&&!g&&xe();return}ne=ve,Ce(),d=le,c.wake()}};o.current=We,We(!1);let _t=0,I=0,Lt=!1;const ft=V=>V.clientX-r.getBoundingClientRect().left,xt=V=>V.clientY-r.getBoundingClientRect().top,Rt=()=>{if(F=0,!g||f||!d||!at.visible)return;const V=Me();if(!V.length)return;const ve=R??_t,ee=E??I,le=Je(ve,ee,V);if(!le)return;Ge(Ye(ve,ee,V,le,d.r)),q.x=q.v=0,Y.x=1,Y.v=0,b=f=!0,R=ve,E=ee;const Se=r.querySelector("[data-glass-highlight]");$=Se?.animate([{opacity:getComputedStyle(Se).opacity},{opacity:0}],{duration:140,easing:"ease-out",fill:"both"})??null,c.wake()},W=()=>{v=0,!(!b||g)&&(x=!0,$?.reverse(),c.wake())},nt=V=>{if(V.pointerId!==M)return;const ve=ft(V),ee=xt(V);!Lt&&Math.abs(m?ee-I:ve-_t)<4||(Lt=!0,m?E=ee:R=ve,F&&(clearTimeout(F),Rt()),c.wake())},Ve=V=>{if(V.pointerId===M){if(M=-1,removeEventListener("pointermove",nt),removeEventListener("pointerup",Ve),removeEventListener("pointercancel",Ve),clearTimeout(F),F=0,g=!1,Lt&&(R!==null||E!==null)&&V.type==="pointerup"){const ve=Je(R??P.x,E??D.x);ve&&!ve.el.querySelector("[data-glass-highlight]")?(ve.el.dispatchEvent(new MouseEvent("mousedown",{bubbles:!0,cancelable:!0,button:0})),ve.el.click()):b=!1}b&&(V.type==="pointercancel"?W():v=window.setTimeout(W,lc)),R=E=null,c.wake()}},la=V=>{if(N=!1,V.button!==0||M!==-1||i.matches||!d||!at.visible)return;const ve=V.target instanceof Element?V.target.closest('[role="radio"], [role="tab"]'):null;if(!ve)return;clearTimeout(F),clearTimeout(v),x&&xe(),Ie(),g=!0,M=V.pointerId,Lt=!1,_t=ft(V),I=xt(V),!f&&!ve.querySelector("[data-glass-highlight]")&&!ve.matches(':disabled, [aria-disabled="true"], [data-disabled]')?F=window.setTimeout(Rt,ic):Ce(),addEventListener("pointermove",nt),addEventListener("pointerup",Ve),addEventListener("pointercancel",Ve),c.wake()},Pt=()=>{N=!0},mt=V=>{M!==-1&&V.preventDefault()};r.addEventListener("pointerdown",la),r.addEventListener("keydown",Pt,{capture:!0}),r.addEventListener("dragstart",mt);const qt=r.style.touchAction;Ie();const Bt=new MutationObserver(()=>Ie());Bt.observe(r,{attributes:!0,attributeFilter:["aria-orientation","data-orientation"]});const zt=new IntersectionObserver(([V])=>{at.visible=V.isIntersecting});zt.observe(r);const At=new ResizeObserver(()=>{Ie(),f||We(!1)});return At.observe(r),c.add(at),()=>{c.remove(at),l.clearRect(0,0,s.width,s.height),zt.disconnect(),At.disconnect(),Bt.disconnect(),r.removeEventListener("pointerdown",la),r.removeEventListener("keydown",Pt,{capture:!0}),r.removeEventListener("dragstart",mt),removeEventListener("pointermove",nt),removeEventListener("pointerup",Ve),removeEventListener("pointercancel",Ve),clearTimeout(F),clearTimeout(v),$?.cancel(),r.style.touchAction=qt,o.current=null,delete r.dataset.glassMoving,delete r.dataset.glassTraveling}},[a,e]),O.useEffect(()=>{o.current?.(!0)},[t]),y.jsxs(y.Fragment,{children:[y.jsx(Is,{}),y.jsx("canvas",{ref:n,"aria-hidden":!0,style:{position:"absolute",zIndex:30,maxWidth:"none",pointerEvents:"none",width:0,height:0}})]})}const dc={sm:"h-7 px-3 text-xs gap-1.5 [&_svg]:size-3.5",md:"h-8 px-3.5 text-[13px] gap-1.5 [&_svg]:size-4",lg:"h-10 px-4 text-sm gap-2 [&_svg]:size-4"},hc={sm:"rounded-[18px]",md:"rounded-[20px]",lg:"rounded-[24px]"};function ed({options:t,value:e,onValueChange:a,orientation:n="horizontal",name:o,size:s="md",highlightClassName:r="bg-white dark:bg-neutral-700",className:l="",...c}){const i=n==="vertical",d=/(^|\s)!?rounded-/.test(l)?"":i?hc[s]:"rounded-full";return y.jsxs(Wr,{"aria-label":c["aria-label"],value:e,onValueChange:f=>{f!==null&&a(f)},orientation:n,name:o,"data-glass-host":"",className:`relative isolate inline-flex ${i?"flex-col items-stretch":"items-center"} gap-1 ${d} bg-black/[0.05] p-1 dark:bg-white/[0.08] ${l}`,children:[y.jsx(uc,{value:e,orientation:n}),t.map(f=>{const m=f.value===e;return y.jsxs(Gr,{value:f.value,"aria-label":f["aria-label"],className:`relative inline-flex cursor-pointer items-center justify-center rounded-full font-semibold whitespace-nowrap transition-colors duration-200 outline-none [[data-glass-moving]_&]:transition-none select-none focus-visible:ring-2 focus-visible:ring-[#3291FF] [&_svg]:shrink-0 ${dc[s]} ${m?"text-neutral-900 dark:text-white [[data-glass-traveling]_&]:text-neutral-500 dark:[[data-glass-traveling]_&]:text-neutral-400":"text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-white"}`,children:[m&&y.jsx("span",{"aria-hidden":!0,"data-glass-highlight":"",className:`absolute inset-0 rounded-full [[data-glass-moving]_&]:opacity-0 ${r}`}),f.icon&&y.jsx("span",{className:"relative z-20 flex",children:f.icon}),f.label!==void 0&&f.label!==null&&f.label!==""&&y.jsx("span",{className:"relative z-20",children:f.label})]},f.value)})]})}const fc={bendMode:"radial",borderColor:"#000000",borderAlpha:0,borderWidth:.95,outlineColor:"#000000",outlineAlpha:0,outlineWidth:.1,frostMix:1,frostEdge:1,saturation:1.5,refraction:1,bendDepth:.7,bendCurve:12,dispersion:0,magnify:0,light:0,cursorLight:!1,shadow:0},pc="0 16.5px 36px rgba(0, 0, 0, 0.08), 0 26.4px 55.9px rgba(0, 0, 0, 0.08)",Fn=.85,eo={tintColor:"#282828",tint:.62,borderColor:"#ffffff",borderAlpha:.45,outlineColor:"#000000",outlineAlpha:.17},mc=3,gc={clear:"border border-transparent bg-white/(--glass-card-tint) text-neutral-900 backdrop-blur-(--glass-card-blur) backdrop-saturate-150 dark:border-white/45 dark:bg-[#282828]/(--glass-card-tint-dark) dark:text-white data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-neutral-900",tinted:""};function xc({children:t,material:e="clear",tint:a,blur:n=mc,live:o=!1,optics:s,className:r="",style:l,...c}){const i=/(^|\s)!?rounded-/.test(r)?"":"rounded-[28px]",d={"--glass-card-tint":`${Math.min(1,Math.max(0,a??Fn))*100}%`,"--glass-card-tint-dark":`${Math.min(1,Math.max(0,a??eo.tint))*100}%`,"--glass-card-blur":`${Math.max(0,n)}px`},f=O.useMemo(()=>({...fc,...s,dark:{tintColor:eo.tintColor,tint:a??eo.tint,borderColor:s?.borderColor??eo.borderColor,borderAlpha:s?.borderAlpha??eo.borderAlpha,outlineColor:s?.outlineColor??eo.outlineColor,outlineAlpha:s?.outlineAlpha??eo.outlineAlpha,...s?.dark}}),[s,a]);return y.jsxs("div",{"data-glass-host":"",className:`${i} ${gc[e]} ${r}`,style:{...d,...l},...c,children:[y.jsx(zo,{material:e,tint:a??Fn,blur:n,live:o,swell:!1,optics:f}),y.jsx("span",{"aria-hidden":!0,className:"pointer-events-none absolute inset-0 rounded-[inherit]",style:{zIndex:-2,boxShadow:pc}}),t]})}const Ln=120,Pn=.6,ya={tint:.6,darkTint:.6,dark:[0,0,0],blur:10.25,frostMix:.89,frostEdge:1.15,saturation:1.5,bendCurve:12,bendDepth:.7},vc=.92,po={alpha:.08,darkAlpha:.79,width:.3},Yo=16,bc=1,Es=28,wc=56,Ct=Ii,Ts=":is([role=option],[role=menuitem],[data-glass-item])",Bn=":is([role=option],[role=menuitem],[data-glass-item],[data-glass-pick])",yc=":is([role=listbox],[role=menu],[data-glass-list])",Dn=.07,Mr=["--glass-ride-x","--glass-ride-y","--glass-zoom","--glass-clip","--glass-soft"],Mc={omega:28,zeta:1},Ec={omega:16,zeta:1},Tc=.3,_n=1.08,Sc=1.04,Rc=.08,kc=6,Cc=.16,Ss={lift:.55,bloom:7,alpha:.65},Rs={duration:.4,gap:.01,blur:10},Vo=1.06,Ac=2,zn=(t,e)=>t*(window.devicePixelRatio||1)>=Ac?`blur(${t.toFixed(e)}px)`:"";function Fc(t,e,a,n,o){const s=Math.min(t.r,t.hx,t.hy),r=i=>{const d=Math.abs(e*i)+n*i,f=Math.abs(a*i)+o*i;if(d>t.hx+.5||f>t.hy+.5)return!1;const m=d-(t.hx-s),g=f-(t.hy-s);return m<=0||g<=0||m*m+g*g<=(s+.5)*(s+.5)};if(r(1))return 1;let l=.2,c=1;for(let i=0;i<12;i++){const d=(l+c)/2;r(d)?l=d:c=d}return l}const Lc=`
${tr}
${[...Mr,"--glass-list-lit"].map(t=>`@property ${t}{syntax:'*';inherits:false}`).join(`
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
[data-glass-anchor][data-glass-label=in] :is([data-glass-char],svg){animation:glass-char var(--glass-letter-time,${Rs.duration}s) var(--glass-letter-ease,ease-out) both;animation-delay:calc(var(--glass-at,0s) + var(--glass-c,0) * ${Rs.gap}s)}
[data-glass-anchor][data-glass-morphing] :is([data-glass-char],svg){opacity:0}
@keyframes glass-char{from{opacity:0;filter:blur(${Rs.blur}px) brightness(0)}to{opacity:1;filter:blur(0) brightness(1)}}
@keyframes glass-char-fade{from{opacity:0}}
@keyframes glass-hold{to{opacity:0}}
[data-glass-popup]:not([data-glass-off])[data-ending-style]>[data-glass-hold]{animation:glass-hold 60s linear forwards}
@media (prefers-reduced-motion:reduce){
[data-glass-anchor]:not([data-glass-label=in]) :is([data-glass-char],svg){opacity:1!important;animation:none!important}
[data-glass-anchor][data-glass-label=in] :is([data-glass-char],svg){animation:glass-char-fade .15s ease-out both!important}
[data-glass-popup]:not([data-glass-off])[data-ending-style]>[data-glass-hold]{animation:none}
}
`,Nn=()=>({canvas:document.createElement("canvas"),ctx:null,key:"",at:0,stale:!0,fill:"",size:"",left:0,top:0,sx:0,sy:0,pinned:[],rigid:!1,scrolled:!1,timer:0});function Pc(t,e,a){let n;const o=()=>Oi(n)==="quick",s=e==="morph",r=e==="grow",l=a==="bottom"?-1:1;let c=null,i=null,d=null,f=null,m=null,g=null;const M={x:0,v:0},N={x:0,v:0},R={x:0,v:0},E={x:0,v:0},b={x:0,v:0},x={x:0,v:0},F={x:0,v:0},v={x:0,v:0},$={x:0,v:0},K=[x,F,v,$];let de=0;const ne={x:0,v:0};let pe=0,w=!1;const _={x:0,v:0},k={x:0,v:0},P={x:0,v:0},D={x:1,v:0},oe={x:0,v:0},B={x:0,v:0},H={x:0,y:0};let Y=0,q=!1,Ge=!1,Me="";const se=C=>{Me!==C&&(Me=C,i&&(C?i.dataset.glassLabel=C:delete i.dataset.glassLabel))};let Ie=0;const Ye=(C,U)=>1-bt(2,2.4,C/Math.max(U,1)),Je=()=>{const C=s?Bs:vo,U=s?Ni:as;if(Ie<=0)return C;if(Ie>=1)return U;const j={...C};for(const J of Object.keys(j))j[J]=Re(C[J],U[J],Ie);return j};let xe=0,Fe=!1,Ce=!1,at=!1,Qe=!1,We=0,_t=!0,I=!1,Lt=!1,ft=!1,xt=!1,Rt=!1,W=[],nt=0,Ve=null,la=!1,Pt=!1,mt=1,qt=[1,1,1],Bt=[1,1,1],zt=Pn,At=ya.tint,V=[1,1,1],ve=!0,ee=24;const le=()=>!!d&&d.hasAttribute("data-open")&&!d.hasAttribute("data-ending-style"),Se=()=>f?.getAnimations().forEach(C=>C.finish());let He=0,Te=0,Mt=-1,Nt=-1;const Ae=(C,U,j,J)=>{if(!d)return!1;if(r){const dt=j?C:bt(yt.contentFrom,Math.max(yt.contentTo,yt.contentFrom+.01),X(M.x));Te=!j&&!C?Math.min(dt,Math.max(0,Te-U/Math.max(yt.closeFade,.01))):dt,He=Te>0?99:0}else if(s){const dt=j?C:bt(0,Math.max(st.contentFade,.01),X(b.x));Te=!j&&!C&&st.closeSoft>.5?Math.min(dt,Math.max(0,Te-U/Math.max(st.closeFade,.01))):dt,He=Te>0?99:0}else J!==void 0?(He=J,Te=Math.max(0,Te-U/Dn)):j?(He=C?99:0,Te=C):C?(Te=1,M.x>Ct.itemsAt&&(He=Math.min(He+U,99))):(Te=Math.max(0,Te-U/Dn),Te||(He=0));const be=d.style,Ee=(dt,$e)=>{be.getPropertyValue(dt)!==$e&&be.setProperty(dt,$e)},re=d.querySelectorAll(Ts),Ze=re.length;if(He===0)Mt=-1;else if(Mt<0||Ze!==Nt){Mt=0,Nt=Ze;for(const dt of re)Mt=Math.max(Mt,parseFloat(dt.style.getPropertyValue("--glass-i")||getComputedStyle(dt).getPropertyValue("--glass-i"))||0)}const kt=Math.max(Ct.itemsFade,.01);Ee("--glass-items",(Mt<0?He:Math.min(He,Math.max(Mt,Ze)*Ct.itemsGap+kt)).toFixed(3)),Ee("--glass-out",Te.toFixed(3)),Ee("--glass-gap",String(Ct.itemsGap)),Ee("--glass-fade",String(kt));const Ue=!s&&!r&&(!!C||J!==void 0)&&He<Ze*Ct.itemsGap+Ct.itemsFade;return Ue!=="glassArriving"in d.dataset&&(Ue?d.dataset.glassArriving="":delete d.dataset.glassArriving),s||r?!1:C?Ue:Te>0},rt=new WeakMap,Ne=(C,U,j)=>{let J=rt.get(C);J||rt.set(C,J={}),J[U]!==j&&(J[U]=j,C.style.setProperty(U,j))};let ye=null;const Le=()=>ye?.isConnected&&d?.contains(ye)?ye:ye=d?.querySelector(yc)??null,Oe=()=>{const C=d?.getBoundingClientRect();return C&&C.width>2&&C.height>2?C:null};let Be=!1;const me=()=>{m&&(m.dirty=!0),g&&(g.dirty=!0),c?.wake()},ze=(C,U,j=1,J=!1,be=!J&&!le())=>{if(!i||r&&J)return;r&&(be=!1);const Ee=i.getBoundingClientRect();oe.x<.08&&(B.x=B.v=0);const re=J?1/0:.5;H.x=C===void 0?0:X(C-(Ee.left+Ee.width/2),-Ee.width*re,Ee.width*re),H.y=U===void 0?0:X(U-(Ee.top+Ee.height/2),-Ee.height*re,Ee.height*re),Ie=Ye(i.offsetWidth,i.offsetHeight);const Ze=Je();xe=Math.min(Math.max(oe.x,0)+j*(J?Ze.select:1),Ze.stack),q=be,Ge=J,Y=Ze.hold},it=C=>{const U=q&&le(),j=Je(),J=U?M.x<j.coverUntil:Ce||m?.held===!0||Y>0;Y=Math.max(0,Y-C);const be=pt(oe,J?xe:0,{omega:J?j.riseSpeed:U?j.coverFadeSpeed:j.fadeSpeed,zeta:1},C),Ee=pt(B,J||oe.x>.004?1:0,{omega:j.spreadSpeed,zeta:1},C);return Y>0||be||Ee&&oe.x>.004},ut=()=>1+2*kc/Math.max(i?.offsetWidth??1,1),ca=(C,U)=>{if(!i)return!1;const j=!le()&&M.x<.004;if(U)return _.x=k.x=P.x=_.v=k.v=P.v=D.v=0,D.x=1,oe.x=oe.v=B.x=B.v=Y=0,m&&(m.grow=1),We=0,_t=j,se(""),!1;j&&!_t&&(s&&st.closeSoft>.5||(We=Cc),s&&se("in")),j||se(""),_t=j;const J=We>0;We=Math.max(0,We-C);const be=(Fe||J)&&j?1:0;m&&(m.pull=j);const Ee=(Ce||m?.held===!0)&&j,re=Ee?Math.min(_n,ut()):be?Math.min(Sc,ut()):1,Ze=pt(_,Ee?1:0,da.press,C),kt=pt(k,be,da.hoverX,C),Ue=pt(P,be,da.hoverY,C),dt=pt(D,re,da.press,C);m&&(m.grow=D.x);const $e=it(C);return Ze||kt||Ue||dt||$e||J},ba=()=>({frost:At,blur:ya.blur,bendCurve:ya.bendCurve,bendDepth:ya.bendDepth,borderAlpha:ve?po.alpha:po.darkAlpha,borderWidth:po.width,color:V,saturation:ya.saturation,borderShade:ve?0:1}),Ma=()=>{if(!i)return null;const C=i.getBoundingClientRect(),U=Math.max(.5,Number(D.x.toFixed(4))),j={x:m?.pulled?.sx??1,y:m?.pulled?.sy??1},J=U===1&&j.x===1&&j.y===1?C:new DOMRect(C.left+(C.width-i.offsetWidth)/2,C.top+(C.height-i.offsetHeight)/2,i.offsetWidth,i.offsetHeight);if(J.width<2||J.height<2)return null;Ie=Ye(J.width,J.height);const be=Re(1,Math.min(_n,ut()),X(_.x,-.12,1.15)),Ee=J.height*Rc,re=Oe(),Ze=X(N.x,0,1.1),kt=Math.round(R.x*128)/128,Ue=s?0:kt;re&&(mt=re.top<J.top?-1:1);const dt=re?Ze*bt(0,.6,X(M.x)):0,$e={cx:J.left+J.width/2,cy:J.top+J.height/2+mt*(Ct.triggerSag*dt-Ct.triggerJolt*Ue)+(s?l*st.throw*kt:0),hx:(J.width/2*be+Ee*k.x)*j.x-1.5*dt+3.2*Ue,hy:(J.height/2*be+Ee*P.x)*j.y+dt-2*Ue};let Et,$t=0;if(Lt=!1,re&&!s&&!r){const T=X(M.x,-.04,1.08),p=X(T),L=mt<0?J.top:J.bottom,Q=mt<0?re.bottom:re.top,ge=mt<0?re.top:re.bottom,ke=mt*Ct.panelJolt*Ue*bt(0,.35,p),ue=Re(L-mt*6,Q-mt*Ct.neckPull*Ze,bt(0,Tc,p))+ke,z=Re(L-mt,ge,T)+ke*.5,ie=Re(J.width*.3,re.width/2,T)*(1-.012*Ue),ce=Math.max(Math.abs(z-ue)/2,.5);$t=bt(0,48,mt*(z-L));const Pe=1-bt(2,2.4,J.width/J.height),et=Math.max(Re(Ct.neckSoftness,Ct.smallNeckSoftness,Pe)*Ze*bt(0,90,mt*(z-L)),.05);Lt=et>2*Math.max(mt*(ue-($e.cy+mt*$e.hy)),0),Et={x:Re($e.cx,re.left+re.width/2,p)-$e.cx,y:(ue+z)/2-$e.cy,hx:ie,hy:ce,r:Math.min(Re(ee,ee*1.8,Ze),ie,ce),k:et,neck:{x:0,w:Math.max(J.width*Re(.2,.6,X(Ze)),Pe*J.height*Re(Ct.smallNeck,Ct.smallNeckWide,X(Ze)))},fade:{amount:X(Ct.smallEdgeFade)*Pe,reach:Ct.smallEdgeReach},material:ba()}}let Ht;if(re&&s&&d){const T=Math.abs(re.height-J.height)>=Math.abs(re.width-J.width),p=M.x,L=E.x,Q=X(1-st.pinch*(p-L),.5,1.3),ge=Math.max(Re(Re(Math.min($e.hx,$e.hy),$e.hx,X(st.seed)),re.width/2,T?L:p)*(T?Q:1),1),ke=Math.max(Re($e.hy,re.height/2,T?p:L)*(T?1:Q),1),ue=Re($e.cx,re.left+re.width/2,T?L:p),z=Re($e.cy,re.top+re.height/2,T?p:L)-l*st.drop*(X(p)-Math.min(ne.x,X(p))),ie=Math.min(Re(Math.min(ge,ke),ee,bt(Math.min(st.cornersFrom,.99),1,X(b.x))),ge,ke),ce=Le();$t=bt(0,48,2*Math.max(ge-$e.hx,ke-$e.hy)),Et={x:ue-$e.cx,y:z-$e.cy,hx:ge,hy:ke,r:ie,k:.05,material:ba()};const Pe=ge/(re.width/2),et=ke/(re.height/2),Ke=Math.sqrt(Pe*et);Ht={cx:ue,cy:z,hx:ge,hy:ke,r:ie,zoomX:Re(1,X(Ke*X(Pe/Ke,1/Vo,Vo),.1,1.5),X(st.zoom)),zoomY:Re(1,X(Ke*X(et/Ke,1/Vo,Vo),.1,1.5),X(st.zoom)),list:ce&&{L:re.left+d.clientLeft+ce.offsetLeft,T:re.top+d.clientTop+ce.offsetTop,W:ce.offsetWidth,H:ce.offsetHeight}}}let ht;if(re&&r&&d){const T=M.x,p=re.top>=J.bottom-.5||re.bottom<=J.top+.5,L=re.left>=J.right-.5||re.right<=J.left+.5,Q=Math.abs(re.left+re.width/2-$e.cx)/Math.max(re.width,1),ge=Math.abs(re.top+re.height/2-$e.cy)/Math.max(re.height,1),ke=p===L?ge>=Q:p,ue=(St,ea,Vt,sa,je,It)=>{const ga=sa-ea,Dt=X(Math.abs(Vt-St)/Math.max(Math.abs(ga),1)),xa=Re(je,It,Dt);return{half:Math.max(ea+ga*xa,.5),mid:St+(Vt-St)*je+Dt*Math.sign(Vt-St)*ga*(je-xa)}},z=ue($e.cx,$e.hx,re.left+re.width/2,re.width/2,ke?v.x:x.x,ke?$.x:F.x),ie=ue($e.cy,$e.hy,re.top+re.height/2,re.height/2,ke?x.x:v.x,ke?F.x:$.x),ce=z.half,Pe=ie.half,et=z.mid,Ke=ie.mid,ct=Math.min(ce,Pe),gt=X(T),Tt=Re(Math.min($e.hx,$e.hy),Math.min(ee,ct),gt),Xe=Math.min(ct,Math.max(Tt,2*yt.round*ct)),tt=Math.min(ct,Re(Tt,Xe,1-bt(yt.roundFrom,Math.max(yt.roundUntil,yt.roundFrom+.01),gt))),_e=Le();$t=bt(0,48,2*Math.max(ce-$e.hx,Pe-$e.hy)),Et={x:et-$e.cx,y:Ke-$e.cy,hx:ce,hy:Pe,r:tt,k:.05,material:ba()},ht={cx:et,cy:Ke,hx:ce,hy:Pe,r:tt,alongY:ke,dir:Math.sign(ke?re.top+re.height/2-$e.cy:re.left+re.width/2-$e.cx)||1,list:_e&&{L:re.left+d.clientLeft+_e.offsetLeft,T:re.top+d.clientTop+_e.offsetTop,W:_e.offsetWidth,H:_e.offsetHeight}}}const Z=X(M.x),fe=re?r?bt(yt.frostFrom,Math.max(yt.frostTo,yt.frostFrom+.01),Z):s?bt(st.frostFrom,Math.max(st.frostTo,st.frostFrom+.01),X(b.x)):(1-bt(0,.35,X(Ze)))*bt(.35,.8,Z):0,De={y:$e.cy-(J.top+J.height/2),sx:1+(3.2*Ue-1.5*dt)/(J.width/2),sy:1+(dt-2*Ue)/(J.height/2)},lt=re?.75*mt*Ct.panelJolt*Ue*bt(0,.35,X(M.x)):0,ot=Je(),ae=q&&Et&&ot.cover>0?bt(0,1,Z):0,we=X(B.x),he=s&&Ge&&st.closeSoft>.5&&!le(),Wt=he?1-bt(0,1,Z):0,Yt=J.height*U*(Ge?ot.selectReach+ot.selectSpread*we:ot.reach+ot.spread*we),Qt=oe.x>.004?{x:Re(Re(H.x,0,Wt),Et?.x??0,ae),y:Re(Re(H.y-De.y,0,Wt),Et?.y??0,ae),r:Re(Re(Yt,Math.min(Yt,J.height*U*st.closeGlowReach),Wt),Math.max(Yt,2*ot.cover*Math.hypot(Et?.hx??0,Et?.hy??0)),ae),amount:Math.max(0,oe.x)*ot.amount*(Ge&&!he?bt(Math.min(ot.selectLeave,.99),1,Z):1),blob:q||Ge?1:0,spill:ot.halo}:void 0,wt={hostLeft:i.clientLeft,hostTop:i.clientTop,left:d?.clientLeft??0,top:d?.clientTop??0},u=!!Ht&&la&&(Z>=.004||le()),h=window.devicePixelRatio||1,S=T=>Math.round(T*h)/h,A={left:S(J.left),top:S(J.top),right:S(J.right),bottom:S(J.bottom)},G=!!ht&&fe>=.999&&Z>=yt.labelTo;return{a:J,c:re,sc:U,stretch:j,seam:A,body:$e,blob:Et,t:Z,card:fe,out:$t,sway:De,ride:lt,lit:Qt,edge:wt,morph:Ht,grow:ht,onPanel:u,parted:r?G:s?!!Et&&fe>=.999:fe>0&&!Lt}};let Ea=null,qe=!1;const Zt=()=>(qe||(qe=!0,Ea=Ma(),queueMicrotask(()=>qe=!1)),Ea),Jt=C=>{const U=(Z,fe,De,lt)=>{Z&&(De===lt?Z.style.removeProperty(fe):Z.style.getPropertyValue(fe)!==De&&Z.style.setProperty(fe,De))},j=Le();if(U(i,"--glass-sway-y",`${C.sway.y.toFixed(2)}px`,"0.00px"),U(i,"--glass-sway-sx",C.sway.sx.toFixed(4),"1.0000"),U(i,"--glass-sway-sy",C.sway.sy.toFixed(4),"1.0000"),r){const Z=C.grow?bt(yt.labelFrom,Math.max(yt.labelTo,yt.labelFrom+.01),C.t):0;i&&Z>0!="glassMorphing"in i.dataset&&(Z>0?i.dataset.glassMorphing="":delete i.dataset.glassMorphing),U(i,"--glass-label",(1-Z).toFixed(3),"1.000"),U(i,"--glass-label-blur",`${(yt.labelBlur*Z).toFixed(2)}px`,"0.00px");const fe=C.grow,De=fe?.list,lt=X((C.t-yt.contentZoomFrom)/Math.max(1-yt.contentZoomFrom,.01)),ot=fe&&De&&Te>0?1+yt.contentZoom*(1-lt)**1.5:1,ae=Math.abs(ot-1)>5e-4,we=fe&&De&&ae&&!fe.alongY?fe.dir*(ot-1)*De.W/2:0,he=fe&&De&&ae&&fe.alongY?fe.dir*(ot-1)*De.H/2:0;U(j,"--glass-zoom",ae?ot.toFixed(4):"",""),U(j,"--glass-ride-x",we?`${we.toFixed(2)}px`:"",""),U(j,"--glass-ride-y",he?`${he.toFixed(2)}px`:"","");const Wt=De?De.L+De.W/2:0,Yt=De?De.T+De.H/2:0,Qt=fe&&De?[De.H/2+(fe.cy-fe.hy-he-Yt)/ot,De.W/2-(fe.cx+fe.hx-we-Wt)/ot,De.H/2-(fe.cy+fe.hy-he-Yt)/ot,De.W/2+(fe.cx-fe.hx-we-Wt)/ot]:null,wt=!!fe&&!!Qt&&Te>0&&Qt.some(h=>h>.5);U(j,"--glass-clip",wt?`inset(${Qt.map(h=>`${h.toFixed(1)}px`).join(" ")} round ${(fe.r/ot).toFixed(1)}px)`:"","");const u=Te>0&&Te<1?yt.contentBlur*(1-Te):0;U(j,"--glass-soft",zn(u,1),"");return}if(!s)return U(j,"--glass-ride-y",`${C.ride.toFixed(2)}px`,"0.00px");const J=bt(0,st.labelOut,C.t);i&&J>0!="glassMorphing"in i.dataset&&(J>0?i.dataset.glassMorphing="":delete i.dataset.glassMorphing),U(i,"--glass-label",(1-J).toFixed(3),"1.000"),U(i,"--glass-label-blur",`${(st.labelBlur*J).toFixed(2)}px`,"0.00px");const be=C.morph,Ee=be?.list,re=(Z,fe)=>{if(!C.lit)return"";const De=Math.hypot(Z-C.lit.x,fe-C.lit.y)/Math.max(C.lit.r,1),lt=C.lit.amount*Math.exp(-De*De);return lt<.02?"":`brightness(${(1+lt*Ss.lift).toFixed(3)}) drop-shadow(0 0 ${(Ss.bloom*Math.min(lt,1)).toFixed(1)}px rgb(255 255 255 / ${(Ss.alpha*Math.min(lt/2,1)).toFixed(3)}))`};if(U(i,"--glass-lit",re(0,0),""),U(j,"--glass-list-lit",be&&C.lit?.blob?re(be.cx-C.body.cx,be.cy-C.body.cy):"",""),!be||!Ee||!C.c||Math.abs(M.x-1)<.001&&Math.abs(E.x-1)<.001&&b.x>.999&&ne.x>.9995){for(const Z of Mr)U(j,Z,"","");return}const Ze=Fc(be,(Ee.L+Ee.W/2-(C.c.left+C.c.width/2))*be.zoomX,(Ee.T+Ee.H/2-(C.c.top+C.c.height/2))*be.zoomY,Ee.W/2*be.zoomX,Ee.H/2*be.zoomY),kt=be.zoomX*Ze,Ue=be.zoomY*Ze,dt=Ee.L+Ee.W/2,$e=Ee.T+Ee.H/2,Et=be.cx+(dt-(C.c.left+C.c.width/2))*kt,$t=be.cy+($e-(C.c.top+C.c.height/2))*Ue,Ht=[Ee.H/2+(be.cy-be.hy-$t)/Ue,Ee.W/2-(be.cx+be.hx-Et)/kt,Ee.H/2-(be.cy+be.hy-$t)/Ue,Ee.W/2+(be.cx-be.hx-Et)/kt],ht=st.contentBlur*(1-bt(0,1,X(b.x)));U(j,"--glass-ride-x",`${(Et-dt).toFixed(2)}px`,""),U(j,"--glass-ride-y",`${($t-$e).toFixed(2)}px`,""),U(j,"--glass-zoom",`${kt.toFixed(4)} ${Ue.toFixed(4)}`,""),U(j,"--glass-clip",`inset(${Ht.map(Z=>`${Z.toFixed(1)}px`).join(" ")} round ${(be.r/kt).toFixed(1)}px / ${(be.r/Ue).toFixed(1)}px)`,""),U(j,"--glass-soft",zn(ht,2),"")},Ft=(C,U,j,J,be=0)=>{const Ee=U.a.height*U.sc/Ln;return{width:C.W,height:C.H,unit:Ee,cx:U.body.cx-C.L,cy:U.body.cy-C.T,hx:U.body.hx,hy:U.body.hy,radius:999,bodyX:0,blob:U.blob,bevel:Ln*.42,shadow:.12*Re(.55,1,U.t),shadowSoftness:34*Re(.6,1,U.t),shadowOffset:22*Re(.5,1,U.t),strength:1-be,tune:{bendCurve:Re(1.6,ya.bendCurve,be),bendDepth:Re(1,ya.bendDepth,be),saturation:Re(1,ya.saturation,be),frostEdge:ya.frostEdge,fresnel:1-be},color:be>0?ao(Bt,V,be):Bt,border:be>0?ve?[0,0,0]:[1,1,1]:void 0,borderAlpha:be>0?be*(ve?po.alpha:po.darkAlpha):void 0,borderWidth:be>0?po.width:void 0,surface:qt,edgeClear:.2,cursorLight:be<.5,glow:U.lit&&(U.blob&&!U.parted&&U.lit.blob?{...U.lit,halo:{around:"blob",amount:U.out*U.lit.spill}}:U.lit),refraction:{paint:re=>{const Ze=ar(qt),kt=Ze!==j.fill;j.fill=Ze,re.fillStyle=Ze,re.fillRect(0,0,C.W,C.H);const Ue=re.canvas,dt=`${Ue.width}:${Ue.height}:${C.L}:${C.T}:${Math.round(scrollX)}:${Math.round(scrollY)}`,$e=performance.now();j.ctx||(j.ctx=j.canvas.getContext("2d"));const Et={left:C.L,top:C.T,right:C.L+C.W,bottom:C.T+C.H},$t=j.rigid&&j.size===`${Ue.width}:${Ue.height}`&&Math.abs(C.L-j.left+scrollX-j.sx)<.05&&Math.abs(C.T-j.top+scrollY-j.sy)<.05&&!j.pinned.some(fe=>{const De=fe.getBoundingClientRect();return De.width>0&&De.height>0&&De.right>Et.left&&De.left<Et.right&&De.bottom>Et.top&&De.top<Et.bottom}),Ht=$e-j.at>120,ht=$t&&j.scrolled;j.scrolled=!1;const Z=!!j.ctx&&(j.stale||dt!==j.key&&!$t||!I&&Ht&&!ht);if(clearTimeout(j.timer),j.timer=0,ht&&Ht&&!Z&&!I&&sr(fe=>j.timer=fe,()=>{j.stale=!0,m&&(m.repaint=!0),g&&(g.repaint=!0),c?.wake()}),j.ctx&&Z){j.stale=!1,j.key=dt,j.at=$e,j.size=`${Ue.width}:${Ue.height}`,j.left=C.L,j.top=C.T,j.sx=scrollX,j.sy=scrollY,(j.canvas.width!==Ue.width||j.canvas.height!==Ue.height)&&(j.canvas.width=Ue.width,j.canvas.height=Ue.height),j.ctx.setTransform(1,0,0,1,0,0),j.ctx.clearRect(0,0,Ue.width,Ue.height),j.ctx.setTransform(re.getTransform());const fe={pinned:[],touched:!1,loose:!1};_o(j.ctx,document.body,{origin:{left:C.L,top:C.T},region:Et,skip:De=>De===i||De===d||De.hasAttribute("data-glass-skip"),onStale:()=>{j.stale=!0,J()},found:fe}),j.pinned=fe.pinned,j.rigid=!fe.loose&&!fe.touched}return re.save(),re.setTransform(1,0,0,1,0,0),re.drawImage(j.canvas,0,0),re.restore(),Z||kt},refract:44,magnify:0,dispersion:Re(.12,0,be),blurCenter:.35,blurEdge:2.2,frost:Re(zt,At,be),blur:ya.blur*be,blurMix:ya.frostMix},screenX:U.body.cx,screenY:U.body.cy}},oa=(C,U)=>({height:U,paint:(j,J)=>{Os(j,document.body,{left:C.L,top:C.T,width:C.W,height:C.H},J,{skip:be=>be===i||be===d||be.hasAttribute("data-glass-skip"),onStale:me})}}),ua=(C,U)=>C.grow&&C.blob?{cx:C.grow.cx-U.L,cy:C.grow.cy-U.T,hx:C.grow.hx,hy:C.grow.hy,radius:C.grow.r,blob:void 0,glow:C.lit&&{...C.lit,x:C.lit.x-C.blob.x,y:C.lit.y-C.blob.y,halo:void 0},screenX:C.grow.cx,screenY:C.grow.cy}:null,jt=()=>{if(!i||!c)return;const C=c.resolveColor(yo(i.parentElement));qt=[C[0],C[1],C[2]];let U=.2126*C[0]+.7152*C[1]+.0722*C[2]>.5;if(Bt=U?[1,1,1]:[0,0,0],zt=Pn,At=U?ya.tint:ya.darkTint,V=U?[1,1,1]:ya.dark,"glassFill"in i.dataset){const J="glassReady"in i.dataset;J&&delete i.dataset.glassReady;const be=c.resolveColor(getComputedStyle(i).backgroundColor);J&&(i.dataset.glassReady=""),be[3]>.02&&(Bt=[be[0],be[1],be[2]],zt=1,At=vc,V=Bt,U=.2126*Bt[0]+.7152*Bt[1]+.0722*Bt[2]>.5)}ve=U;const j=U?"light":"dark";if(i.dataset.glassTone!==j&&(i.dataset.glassTone=j),d){d.dataset.glassTone!==j&&(d.dataset.glassTone=j),ee=parseFloat(getComputedStyle(d).borderTopLeftRadius)||24;const J=`${i.offsetWidth}px`;t&&d.style.width!==J&&(d.style.width=J)}},Fa=C=>{const U=C?.parentElement,j=C?.getContext("2d");if(c=Wa(),!C||!U||!j||!c)return()=>{};const J=c;i=U,U.dataset.glassAnchor="",n&&(U.dataset.glassTempo=n);const be=Nn(),Ee=[be],re=(ae,we)=>{const he=le()?1:0,Wt=!!Oe();if(we){M.x=E.x=b.x=ne.x=he,M.v=E.v=b.v=ne.v=N.x=N.v=R.x=R.v=0;for(const T of K)T.x=he,T.v=0;return Be=!1,Ae(he,ae,!0),W=[],Ve=null,he||Se(),I=!1}if(he&&M.x===0&&!xt){!Ce&&!Y&&oe.x<.08&&ze(void 0,void 0,1,!1,!0);for(const T of[...Ee,ma])T&&(T.stale=!0);W=[],nt=0}if(r){if(xt=!!he,he&&!Wt)return I=!0;const T=he?{omega:2*Math.PI/Math.max(o()?So.menu.open:yt.open,.05),zeta:1-X(yt.openBounce,0,.95)}:{omega:2*Math.PI/Math.max(o()?So.menu.close:yt.close,.05),zeta:1-X(yt.closeBounce,0,.95)};I=pt(M,he,T,ae);const p=o()?So.menu.open/Math.max(yt.open,.05):1,L=(z,ie)=>he?{omega:2*Math.PI/Math.max(z*p,.05),zeta:1-X(ie,0,.95)}:T,Q=pt(x,he,L(yt.reach,yt.reachBounce),ae),ge=pt(F,he,L(yt.size,yt.sizeBounce),ae),ke=pt(v,he,L(yt.reachAcross,yt.reachAcrossBounce),ae),ue=pt($,he,L(yt.sizeAcross,yt.sizeAcrossBounce),ae);if(I=I||Q||ge||ke||ue,Ae(he,ae,!1),!he&&M.x<=.012&&Math.abs(M.v)<=.15){M.x=M.v=0;for(const z of K)z.x=z.v=0;w||(w=!0,Ae(0,ae,!0),Se(),me()),I=!1}else w=!1;return I}if(o()){const T=s?So.morph:So.stretch;ae*=he?T.open:T.close}if(he)pe=0,Be=!1;else if(s&&Ve===null&&M.x>.004&&pe<st.closeDelay)return pe+=ae,I=!0;const Yt=s&&st.closeSoft>.5;if(!he&&Ve===null&&W.length>1&&M.x>.004&&!Yt){const T=(d?.querySelectorAll(Ts).length??0)*Ct.itemsGap+Ct.itemsFade;let p=W.length-1;const L=Q=>s?Math.abs(Q.open-1)<.012&&Math.abs(Q.cross-1)<.012&&Q.calm>.95&&Math.abs(Q.rc)<.01&&Q.drop>.995:Q.open>=.995&&Q.bridge<=.02&&Q.reveal>=T;for(;p>0&&L(W[p]);)p--;Ve=W[Math.min(p+1,W.length-1)].t}if(he&&Ve!==null){const T=Ve;W=W.filter(p=>p.t<=T),nt=T,Ve=null,M.v=E.v=b.v=N.v=R.v=0,xt=M.x>.02}if(Ve!==null){if(Ve-=ae*(s?st.closePace:Ct.closeSpeed/Math.max(Ct.openSpeed,.1)),Ve<=0)return Ve=null,W=[],M.x=M.v=E.x=E.v=b.x=b.v=ne.x=ne.v=N.x=N.v=R.x=R.v=0,xt=Rt=ft=!1,Ae(0,ae,!0),Se(),me(),I=Be;let T=W.length-2;for(;T>0&&W[T].t>Ve;)T--;const p=W[T],L=W[T+1],Q=X((Ve-p.t)/Math.max(L.t-p.t,1e-4));return M.x=Re(p.open,L.open,Q),N.x=Re(p.bridge,L.bridge,Q),R.x=Re(p.rc,L.rc,Q),E.x=Re(p.cross,L.cross,Q),b.x=Re(p.calm,L.calm,Q),ne.x=Re(p.drop,L.drop,Q),ne.v=0,M.v=E.v=b.v=N.v=R.v=0,Rt=p.snapped,ft=Lt,Ae(0,ae,!1,Re(p.reveal,L.reveal,Q)),I=!0}if(s){const T={omega:Yt?st.closeSpeed:st.openSpeed*1.5,zeta:1},p=Math.max(st.weight,.1);he&&!xt&&(xt=!0,M.x>.02?de=Math.max(st.openDelay,st.dropDelay):(de=0,R.v+=st.kick/p)),he||(xt=!1);const L=he===1&&de<st.openDelay;he&&(de+=ae);const Q=L||pt(M,he,he?{omega:st.openSpeed,zeta:st.openDamping}:T,ae),ge=L||pt(E,he,he?{omega:st.crossSpeed,zeta:st.crossDamping}:T,ae),ke=L||pt(b,he,he?{omega:st.calmSpeed,zeta:1}:T,ae),ue=he===1&&de>=st.dropDelay,z=he===1&&!ue||pt(ne,ue?1:he,he?{omega:st.dropSpeed,zeta:Math.min(st.dropDamping,1)}:T,ae);let ie=pt(R,0,he||Be?{omega:st.swingSpeed/Math.sqrt(p),zeta:Math.min(st.swingDamping,.999)}:T,ae);return ie&&Math.abs(R.x)<.006&&Math.abs(R.v)<.02&&(R.x=R.v=0,ie=!1),Ae(he,ae,!1),!he&&Math.max(M.x,E.x,b.x)<.004?((M.x||E.x||b.x)&&(ie=Be),M.x=M.v=E.x=E.v=b.x=b.v=ne.x=ne.v=0,ie||(R.x=R.v=0,Be=!1),(Be||!w)&&(Se(),me()),w=!Be,I=Be):(w=!1,I=Q||ge||ke||ie||z,he&&I&&W.length<1500&&(nt+=ae,W.push({t:nt,open:M.x,bridge:0,rc:R.x,reveal:He,snapped:!1,cross:E.x,calm:b.x,drop:ne.x})),I)}const Qt=Math.max(Ct.weight,.1),wt=Ct.kick/Qt,u=pt(M,he,he?{omega:Ct.openSpeed,zeta:Ct.openDamping}:{omega:Ct.closeSpeed,zeta:.7},ae),h=Wt&&(he?M.x<Ct.detachAt:!0),S=pt(N,h?1:0,h||!he?Mc:Rt?Ec:{omega:Ct.snapSpeed,zeta:1},ae);he&&!xt&&M.x>.02&&(xt=!0,R.v+=wt*.5),he||(xt=Rt=!1),ft&&!Lt&&he&&!Rt&&(Rt=!0,R.v+=wt),!ft&&Lt&&!he&&(R.v+=wt*.5),ft=Lt;let A=pt(R,0,{omega:Ct.recoilSpeed/Math.sqrt(Qt),zeta:Math.min(Ct.recoilDamping,.999)},ae);A&&Math.abs(R.x)<.006&&Math.abs(R.v)<.02&&(R.x=R.v=0,A=!1);const G=Ae(he,ae,!1);return!he&&M.x<.004&&Se(),I=u||S||A||G,he&&I&&W.length<1500&&(nt+=ae,W.push({t:nt,open:M.x,bridge:N.x,rc:R.x,reveal:He,snapped:Rt,cross:0,calm:0,drop:0})),I},Ze={canvas:C,ctx:j,dirty:!0,visible:!1,choices:r,pull:!0,grow:1,step:(ae,we)=>{const he=le(),Wt=we||he!==Qe&&at;Qe=he;const Yt=re(ae,Wt);return ca(ae,Wt)||Yt},lens:ae=>{ae&&jt();const we=Zt();if(!we||(Jt(we),we.onPanel||we.grow&&we.parted&&la))return null;const{a:he}=we,Wt=s?Math.ceil(Math.abs(st.throw)*st.kick/(Math.sqrt(Math.max(st.weight,.1))*Math.max(st.swingSpeed,1))):0,Yt=Math.ceil(Math.max(0,we.stretch.x-1)*he.width*.5),Qt=Math.ceil(Math.max(0,we.stretch.y-1)*he.height*.5),wt={L:Math.floor(he.left-Yo-Yt),T:Math.floor(he.top-Yo-Wt-Qt),W:Math.ceil(he.width+2*(Yo+Yt))+1,H:Math.ceil(he.height*1.8+2*(Yo+Qt)+Wt)+1},u=we.sc*we.stretch.x,h=we.sc*we.stretch.y;Ne(C,"transform-origin",`${he.left+he.width/2-wt.L}px ${he.top+he.height/2-wt.T}px`),Ne(C,"scale",u===1&&h===1?"":u===h?(1/u).toFixed(6):`${(1/u).toFixed(6)} ${(1/h).toFixed(6)}`);const S=bc;return Ne(C,"clip-path",we.c&&la&&!we.parted?`inset(${we.seam.top-wt.T-S}px ${wt.L+wt.W-we.seam.right-S}px ${wt.T+wt.H-we.seam.bottom-S}px ${we.seam.left-wt.L-S}px)`:""),{...Ft(wt,we,be,me,we.grow?we.card:0),reflection:oa(wt,he.height),blob:we.parted?void 0:we.blob,...ua(we,wt),left:wt.L-he.left-we.edge.hostLeft,top:wt.T-he.top-we.edge.hostTop}},drawn:()=>{Pt||(Pt=!0,U.dataset.glassReady="")},lost:()=>{Pt=!1,delete U.dataset.glassReady,Ze.grow=1,delete U.dataset.glassMorphing,d&&(d.dataset.glassOff=""),Se()}};m=Ze;const kt=()=>U.matches(":disabled, [aria-disabled='true']"),Ue=ae=>{kt()||ae.button>0||no.has(ae)||(Ce=!0,ze(ae.clientX,ae.clientY),me())},dt=()=>{Ce=!1,me()};let $e=null;const Et=ae=>{if(no.has(ae)||ae.button!==0||ae.pointerType==="touch"||!(ae.target instanceof Element))return;const we=ae.target.closest("[aria-haspopup]");!we||!U.contains(we)||we.matches(":disabled, [data-disabled], [aria-disabled='true']")||we.getAttribute("aria-expanded")==="true"||le()||(ae.stopPropagation(),$e={id:ae.pointerId,control:we},Ue(ae))},$t=ae=>{const we=$e;if(!we||ae.pointerId!==we.id||($e=null,Ce=!1,me(),ae.type!=="pointerup"||!(ae.target instanceof Node)||!we.control.contains(ae.target)))return;const he=new PointerEvent("pointerdown",{bubbles:!0,cancelable:!0,composed:!0,view:window,pointerId:ae.pointerId,pointerType:ae.pointerType,isPrimary:ae.isPrimary,button:0,buttons:1,pressure:.5,width:ae.width,height:ae.height,clientX:ae.clientX,clientY:ae.clientY,screenX:ae.screenX,screenY:ae.screenY,ctrlKey:ae.ctrlKey,shiftKey:ae.shiftKey,altKey:ae.altKey,metaKey:ae.metaKey});no.add(he),we.control.dispatchEvent(he),me()},Ht=ae=>{ae.pointerType!=="mouse"||kt()||(Fe=!0,me())},ht=()=>{Ce=Fe=!1,me()},Z=()=>{at=!0},fe=()=>{at=!1};addEventListener("keydown",Z,{capture:!0}),addEventListener("pointerdown",fe,{capture:!0}),U.addEventListener("pointerdown",Et,{capture:!0}),addEventListener("pointerup",$t,{capture:!0}),addEventListener("pointercancel",$t,{capture:!0}),U.addEventListener("pointerdown",Ue),U.addEventListener("pointerup",dt),U.addEventListener("pointercancel",dt),U.addEventListener("pointerenter",Ht),U.addEventListener("pointerleave",ht);const De=new IntersectionObserver(([ae])=>{Ze.visible=ae.isIntersecting,me()});De.observe(U);const lt=new ResizeObserver(me);lt.observe(U);const ot=ae=>{if(!(ae.target instanceof Element))for(const we of[...Ee,ma])we&&(we.scrolled=!0);m&&(m.repaint=!0),g&&(g.repaint=!0),J.wake()};return addEventListener("scroll",ot,{passive:!0,capture:!0}),J.add(Ze),()=>{removeEventListener("keydown",Z,{capture:!0}),removeEventListener("pointerdown",fe,{capture:!0}),U.removeEventListener("pointerdown",Et,{capture:!0}),removeEventListener("pointerup",$t,{capture:!0}),removeEventListener("pointercancel",$t,{capture:!0}),U.removeEventListener("pointerdown",Ue),U.removeEventListener("pointerup",dt),U.removeEventListener("pointercancel",dt),U.removeEventListener("pointerenter",Ht),U.removeEventListener("pointerleave",ht);for(const ae of["--glass-sway-y","--glass-sway-sx","--glass-sway-sy","--glass-label","--glass-label-blur","--glass-lit"])U.style.removeProperty(ae);delete U.dataset.glassAnchor,delete U.dataset.glassMorphing,se(""),Ce=Fe=!1,J.remove(Ze),j.clearRect(0,0,C.width,C.height),De.disconnect(),lt.disconnect(),removeEventListener("scroll",ot,{capture:!0});for(const ae of Ee)clearTimeout(ae.timer);delete U.dataset.glassReady,delete U.dataset.glassTone,m=null,i=null}};let ma=null;return{setTrigger:Fa,setPanel:(C,U,j)=>{const J=C?.parentElement,be=C?.getContext("2d");if(!C||!J||!be)return()=>{};const Ee=Wa();if(!Ee)return J.dataset.glassOff="",()=>{};c=Ee,d=J,f=U;const re=ma=Nn(),Ze={canvas:C,ctx:be,dirty:!0,visible:J.hasAttribute("data-open"),choices:r,step:()=>I,lens:ht=>{ht&&jt();const Z=Zt();if(!Z?.c||Z.t<.004&&!le())return la=!1,null;const{a:fe,c:De}=Z,lt=Math.floor(Math.min(fe.left,De.left)-Es),ot=s?l*st.drop:0,ae=Math.floor(Math.min(fe.top,De.top)-Es-Math.max(ot,0)),we={L:lt,T:ae,W:Math.ceil(Math.max(fe.right,De.right)+Es-lt),H:Math.ceil(Math.max(fe.bottom,De.bottom)+wc+Math.max(-ot,0)-ae)},he=Z.seam.left-lt,Wt=Z.seam.top-ae;if(Ne(C,"clip-path",Z.parted||Z.morph?"":`path(evenodd,"M0 0H${we.W}V${we.H}H0Z M${he} ${Wt}H${Z.seam.right-lt}V${Z.seam.bottom-ae}H${he}Z")`),j&&Z.blob){const wt=Z.body.cx+Z.blob.x,u=Z.body.cy+Z.blob.y;Ne(j,"inset",`${(u-Z.blob.hy-De.top-Z.edge.top).toFixed(1)}px ${(De.right-wt-Z.blob.hx-Z.edge.left).toFixed(1)}px ${(De.bottom-u-Z.blob.hy-Z.edge.top).toFixed(1)}px ${(wt-Z.blob.hx-De.left-Z.edge.left).toFixed(1)}px`),Ne(j,"border-radius",`${Z.blob.r.toFixed(1)}px`),Ne(j,"opacity",Z.out.toFixed(3))}const Yt=Z.parted&&Z.blob&&!Z.grow?{cx:Z.body.cx+Z.blob.x-we.L,cy:Z.body.cy+Z.blob.y-we.T,hx:Z.blob.hx,hy:Z.blob.hy,radius:Z.blob.r,blob:void 0,glow:Z.lit&&Z.lit.blob?{...Z.lit,x:Z.lit.x-Z.blob.x,y:Z.lit.y-Z.blob.y,halo:{around:"body",amount:Z.out*Z.lit.spill}}:void 0,screenX:Z.body.cx+Z.blob.x,screenY:Z.body.cy+Z.blob.y}:{},Qt=!Z.parted&&!Z.morph&&m?m:void 0;return Z.grow?{...Ft(we,Z,re,me,Z.card),...ua(Z,we),reflection:Z.parted?void 0:oa(we,fe.height),lightOf:Qt,left:lt-De.left-Z.edge.left,top:ae-De.top-Z.edge.top}:{...Ft(we,Z,re,me,Z.parted?1:Z.morph?Z.card:0),...Yt,lightOf:Qt,left:lt-De.left-Z.edge.left,top:ae-De.top-Z.edge.top}},drawn:()=>{la||(la=!0,m&&(m.dirty=!0))},lost:()=>{J.dataset.glassOff=""}};g=Ze;const kt=ht=>!!ht&&!ht.matches("[data-disabled], [aria-disabled='true']"),Ue=ht=>{ht.button>0||!(ht.target instanceof Element)||!kt(ht.target.closest(Bn))||(ze(ht.clientX,ht.clientY,1,!0),me())},dt=ht=>{if(ht.key!=="Enter"&&ht.key!==" ")return;const Z=document.activeElement?.closest(Bn)??J.querySelector(`${Ts}[data-highlighted]`);if(!kt(Z)||!J.contains(Z))return;const fe=Z.getBoundingClientRect();ze(fe.left+fe.width/2,fe.top+fe.height/2,1,!0),me()};J.addEventListener("pointerdown",Ue),J.addEventListener("keydown",dt);const $e=/--glass-(?:items|out|gap|fade|ride-x|ride-y|zoom|clip|soft)\s*:[^;]*;?\s*/g,Et=new MutationObserver(ht=>{const Z=(J.getAttribute("style")??"").replace($e,"");if(ht.every(fe=>fe.attributeName==="style")){ht.some(fe=>(fe.oldValue??"").replace($e,"")!==Z)&&(m&&(m.repaint=!0),Ze.repaint=!0,Ee.wake());return}le()&&(Ze.visible=!0),me()});Et.observe(J,{attributes:!0,attributeOldValue:!0,attributeFilter:["data-open","data-closed","data-ending-style","data-side","style"]});const $t=new ResizeObserver(me);$t.observe(J);const Ht=new IntersectionObserver(([ht])=>{Ze.visible=ht.isIntersecting,me()});return Ht.observe(J),Ee.add(Ze),me(),()=>{Ee.remove(Ze),J.removeEventListener("pointerdown",Ue),J.removeEventListener("keydown",dt),be.clearRect(0,0,C.width,C.height),Et.disconnect(),$t.disconnect(),Ht.disconnect(),delete J.dataset.glassTone,g=null,clearTimeout(re.timer),ma=null,la=!1,d=null,f=null,me()}},setTempo:C=>{n=C,i&&(C?i.dataset.glassTempo=C:delete i.dataset.glassTempo)}}}const Bc="[position-try-fallbacks:none]! data-[side=bottom]:-translate-y-1/2 data-[side=top]:translate-y-1/2 data-[side=bottom]:[transform:translateY(calc(var(--anchor-height)*-0.5))] data-[side=top]:[transform:translateY(calc(var(--anchor-height)*0.5))]",Dc="data-[side=bottom]:[transform:translateY(calc(var(--anchor-height)*-1))] data-[side=top]:[transform:translateY(var(--anchor-height))]",us=O.createContext(null),Er={position:"absolute",zIndex:-1,maxWidth:"none",pointerEvents:"none",width:0,height:0};function _c({popup:t}){const e=O.useRef(null),a=O.useRef(null),n=O.useRef(null);return O.useEffect(()=>t.setPanel(e.current,a.current,n.current),[t]),y.jsxs(y.Fragment,{children:[y.jsx("canvas",{ref:e,"aria-hidden":!0,style:Er}),y.jsx("span",{ref:a,"aria-hidden":!0,"data-glass-hold":""}),y.jsx("span",{ref:n,"aria-hidden":!0,"data-glass-card-shadow":""})]})}function Tr({popup:t}){const e=O.useRef(null);return O.useEffect(()=>t.setTrigger(e.current),[t]),y.jsxs(y.Fragment,{children:[y.jsx(Is,{}),y.jsx("style",{href:"liquid-glass-popup",precedence:"default",children:Lc}),y.jsx("canvas",{ref:e,"aria-hidden":!0,style:Er})]})}function zc({children:t,delay:e=0,className:a}){return y.jsxs("span",{className:a,children:[y.jsx("span",{className:"sr-only",children:t}),y.jsx("span",{"aria-hidden":!0,style:{"--glass-at":`${e}s`},children:Array.from(t,(n,o)=>y.jsx("span",{"data-glass-char":"",style:{"--glass-c":o},children:n},o))})]})}const Nc=t=>O.Children.map(t,e=>typeof e=="string"&&e.trim()?y.jsx(zc,{children:e}):e);function $c({matchWidth:t=!1,opening:e="stretch",from:a="top",tempo:n}={}){const o=O.useMemo(()=>Pc(t,e,a),[t,e,a]);return o.setTempo(n),o}const Gs=O.createContext({size:"md",vertical:!1}),rs=O.createContext(!1);function $n({children:t,orientation:e,disabled:a,loop:n,...o}){return O.useContext(rs)?y.jsx(Hr,{disabled:a,...o,children:t}):y.jsx(qr,{orientation:e,disabled:a,loop:n,...o,children:y.jsx(rs.Provider,{value:!0,children:t})})}const On={sm:{pad:"p-0.5",stacked:"rounded-[16px]"},md:{pad:"p-1",stacked:"rounded-[20px]"},lg:{pad:"p-1",stacked:"rounded-[24px]"}},Oc={sm:"h-3.5",md:"h-4",lg:"h-5"},Ic={sm:"h-7 min-w-7 gap-1.5 px-3 text-[13px] [&_svg]:size-3.5",md:"h-8 min-w-8 gap-2 px-3.5 text-sm [&_svg]:size-4",lg:"h-10 min-w-10 gap-2 px-4.5 text-[15px] [&_svg]:size-[18px]"},Uc={sm:12,md:14,lg:18},Wc={sm:6,md:8,lg:8},Gc=1200,Xc={shadowOffset:.35,shadowSoftness:.35},jc="bg-white text-neutral-900",Hc={clear:"border border-black/10 bg-white/60 text-neutral-900 shadow-sm backdrop-blur-md dark:border-white/15 dark:bg-white/10 dark:text-white data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-neutral-900",tinted:""};function qc({children:t,orientation:e="horizontal",size:a="md",material:n="tinted",tint:o,disabled:s,loop:r,tempo:l,className:c="",...i}){const d=e==="vertical",f=O.useContext(us);if(O.Children.toArray(t).some(M=>O.isValidElement(M)&&M.type===qc))return y.jsx($n,{orientation:e,disabled:s,loop:r,"data-glass-tempo":l,className:`inline-flex shrink-0 gap-2 ${d?"flex-col items-stretch":"items-center"} ${c}`,...i,children:t});const m=n==="tinted"&&!/(^|\s)!?bg-/.test(c)?jc:"",g=/(^|\s)!?rounded-/.test(c)?"":d?On[a].stacked:"rounded-full";return y.jsxs($n,{orientation:e,disabled:s,loop:r,"data-glass-host":"","data-glass-tempo":l,"data-glass-fill":f&&n==="tinted"?"":void 0,className:`inline-flex shrink-0 ${d?"flex-col items-stretch":"items-center"} ${g} ${On[a].pad} font-semibold whitespace-nowrap select-none ${Hc[n]} ${m} ${c}`,...i,children:[f?y.jsx(Tr,{popup:f}):y.jsx(zo,{material:n,tint:o,optics:d?Xc:void 0}),y.jsx(Gs.Provider,{value:{size:a,vertical:d},children:t})]})}function td({children:t,asChild:e=!1,reveal:a,className:n="",type:o="button",...s}){const{size:r}=O.useContext(Gs),l=O.useContext(rs),c=`inline-flex shrink-0 cursor-pointer items-center justify-center rounded-full ${Ic[r]} outline-none focus-visible:ring-2 focus-visible:ring-[#3291FF] disabled:pointer-events-none disabled:opacity-40 aria-disabled:pointer-events-none aria-disabled:opacity-40 [&_svg]:shrink-0`,[i,d]=O.useState(!1),f=O.useRef(0);O.useEffect(()=>()=>clearTimeout(f.current),[]);const m=a!==void 0&&!e,g=(K,de,ne=0)=>{clearTimeout(f.current);const pe=()=>{d(de),Ki(K.closest('[role="toolbar"]')??K.closest("[data-glass-host]")??K)};ne?f.current=window.setTimeout(pe,ne):pe()},{onPointerEnter:M,onPointerLeave:N,onFocus:R,onBlur:E,style:b,...x}=s,F=m?{"aria-label":a,...x,style:{"--glass-gap":`${Wc[r]}px`,...b,paddingInline:`calc(${Uc[r]}px * max(var(--glass-open, 0), ${i?1:0}))`},onPointerEnter:K=>(M?.(K),g(K.currentTarget,!0)),onPointerLeave:K=>(N?.(K),g(K.currentTarget,!1,K.pointerType==="touch"?Gc:0)),onFocus:K=>(R?.(K),K.currentTarget.matches(":focus-visible")&&g(K.currentTarget,!0)),onBlur:K=>(E?.(K),g(K.currentTarget,!1))}:s,v=m?`transition-[padding] ${Po}`:"",$=m?y.jsx(nr,{word:a,shown:i,keep:!0,children:t}):y.jsx(Lo,{children:t});if(l)return y.jsx(Xr,{render:e?O.Children.only(t):void 0,type:o,className:`${c} ${v} ${n}`,...F,children:e?void 0:$});if(e){const K=O.Children.only(t);return O.cloneElement(K,{...s,className:`${c} ${K.props.className??""} ${n}`})}return y.jsx("button",{type:o,className:`${c} ${v} ${n}`,...F,children:$})}function ad({className:t=""}){const{size:e,vertical:a}=O.useContext(Gs),n=O.useContext(rs),o=y.jsx("span",{role:"separator","aria-orientation":a?"horizontal":"vertical",className:`shrink-0 bg-current opacity-20 ${a?"mx-2.5 my-0.5 h-px":`mx-0.5 ${Oc[e]} w-px`} ${t}`});return n?y.jsx(jr,{render:o}):o}const Kt={stepDur:130,stagger:90,ease:[.35,-.02,.43,1],sideScale:.7,sideOffset:.52,sideOpacity:.17,centerScale:.9,centerBlur:.042,anticDur:100,anticScale:.94,anticLift:.125,landDur:740,landPeak:1.03},Yc=t=>Math.max(.067*t,.171*t-2.1),Qo=50*Math.PI/180,Vc=120,Sr=1.8,Kc=.6,Zc=.29,Jc=200,Qc=`
.t-reel{--reel-cell:1.2em;display:inline-flex;align-items:center;height:var(--reel-cell);font-variant-numeric:tabular-nums;white-space:pre}
.t-reel-col{position:relative;display:inline-block;height:var(--reel-cell);line-height:var(--reel-cell)}
.t-reel-sizer{visibility:hidden}
.t-reel-digit{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;will-change:transform,filter,opacity}
.t-reel-sep{display:inline-block;height:var(--reel-cell);line-height:var(--reel-cell)}
@media (prefers-reduced-motion:reduce){.t-reel-digit{filter:none!important}}
`;function eu([t,e,a,n]){const o=(s,r,l)=>3*s*l*(1-l)*(1-l)+3*r*l*l*(1-l)+l*l*l;return s=>{if(s<=0)return 0;if(s>=1)return 1;let r=0,l=1,c=s;for(let i=0;i<20;i++)o(t,a,c)<s?r=c:l=c,c=(r+l)/2;return o(e,n,c)}}const tu=eu(Kt.ease);function In(t){return t=Math.max(0,Math.min(1,t)),t*t*(3-2*t)}function Rr(t){return t>=1?0:Math.exp(-3*t)*Math.cos(3*Math.PI*t)*(1-t)}const au=(()=>{let t=0;for(let e=1;e<400;e++)t=Math.min(t,Rr(e/400));return-t})(),ou=t=>t>="0"&&t<="9";function su(t,e){t.replaceChildren();const a=[];for(const n of e){if(!ou(n)){const l=document.createElement("span");l.className="t-reel-sep",l.textContent=n,t.appendChild(l);continue}const o=document.createElement("span");o.className="t-reel-col";const s=document.createElement("span");s.className="t-reel-sizer",s.textContent="0",o.appendChild(s);const r=[];for(let l=0;l<10;l++){const c=document.createElement("span");c.className="t-reel-digit",c.textContent=String(l),o.appendChild(c),r.push(c)}t.appendChild(o),a.push({cells:r,digit:+n,pos:+n,from:+n,total:0,dir:1,start:0,carried:!1,done:!0})}return a}function es(t,e){t.pos=e,t.cells.forEach((a,n)=>{a.style.transform="none",a.style.filter="none",a.style.zIndex="",a.style.opacity=n===e?"1":"0"})}function kr(t,e){const a=Math.min(t*Qo,Math.PI/2),n=(Math.cos(a)-Math.cos(Qo))/(1-Math.cos(Qo));return{angle:a,scale:Kt.sideScale+(e-Kt.sideScale)*n,back:t<=1?1+(Kt.sideOpacity-1)*t:Kt.sideOpacity*(1-(t-1)/(Sr-1))}}function nu(t,e,a,n,o,s){const r=o.offset/Math.sin(Qo);t.cells.forEach((l,c)=>{let i=((c-e)%10+10)%10;i>5&&(i-=10);const d=Math.abs(i);if(d>=Sr){l.style.opacity="0";return}const f=kr(d,n);let m=(i<0?1:-1)*r*Math.sin(f.angle);const g=(o.centerBlur+(o.sideBlur-o.centerBlur)*Math.min(d,1))*a,M=Math.max(0,Math.min(1,(d-.3)/.5));let N=f.back*(1-(1-a)*M),R=f.scale,E=100-Math.round(d*10);s&&c===t.digit&&(m=m*s.arrive+s.lift,R=s.scale,N=s.opacity,E=200),l.style.transform=`translateY(${m.toFixed(2)}px) scale(${R.toFixed(4)})`,l.style.filter=g>.01?`blur(${g.toFixed(2)}px)`:"none",l.style.opacity=N.toFixed(3),l.style.zIndex=String(E)})}function ks(t,e,a){if(t.done)return!1;const n=e-t.start;if(n<=0)return!0;const o=t.total>0?n/(t.total*Kt.stepDur):1,s=t.total*(1-(t.carried?Math.min(1,o):tu(o))),r=t.from+t.dir*(t.total-s);t.pos=r;const l=t.carried?1:Math.min(1,n/Vc);t.landAt===void 0&&s<Kc&&(t.landAt=e);const c=t.landAt===void 0?-1:e-t.landAt;if(c>=Kt.anticDur+Kt.landDur)return es(t,t.digit),t.done=!0,!1;const i=1+(Kt.centerScale-1)*l;let d=l,f=null;if(c>=0){t.landFrom||(t.landFrom=kr(s,i));const m=1-In(c/(Kt.anticDur+Kt.landDur*Zc));if(c<Kt.anticDur){const g=In(c/Kt.anticDur);f={scale:t.landFrom.scale+(Kt.anticScale-t.landFrom.scale)*g,lift:-a.anticLift*g,opacity:t.landFrom.back+(1-t.landFrom.back)*g,arrive:m}}else{const g=c-Kt.anticDur,M=g/Kt.landDur,N=Rr(M);f={scale:M<1/6?1+(Kt.anticScale-1)*N:1-(Kt.landPeak-1)*N/au,lift:-a.anticLift*N,opacity:1,arrive:m},d=1-Math.min(1,g/Jc)}}return nu(t,r,d,i,a,f),!0}function od({value:t,follow:e=!1,locales:a,format:n,className:o}){const s=new Intl.NumberFormat(a,n).format(t),r=O.useRef(null),l=O.useRef(s).current,c=O.useRef({text:s,value:t,cols:null,raf:0});return O.useEffect(()=>{const i=r.current;if(!i)return;const d=c.current;if(d.cols&&s===d.text){d.value=t;return}cancelAnimationFrame(d.raf);const f=d.cols,m=su(i,s),g=e&&t<d.value?-1:1,M=d.text.replace(/\D/g,"");if(d.cols=m,d.text=s,d.value=t,!f||matchMedia("(prefers-reduced-motion: reduce)").matches){m.forEach(x=>es(x,x.digit));return}const N=parseFloat(getComputedStyle(i).fontSize)||16,R={offset:Kt.sideOffset*N,sideBlur:Yc(N),centerBlur:Kt.centerBlur*N,anticLift:Kt.anticLift*N},E=performance.now();m.forEach((x,F)=>{const v=m.length-1-F,$=f[f.length-1-v];if(x.carried=!!$&&!$.done,$&&x.carried&&$.digit===x.digit&&$.start<=E){Object.assign(x,{from:$.from,total:$.total,dir:$.dir,start:$.start,carried:$.carried,landAt:$.landAt,landFrom:$.landFrom,done:!1}),ks(x,E,R);return}x.from=x.carried?($.pos%10+10)%10:+(M[M.length-1-v]??0),x.dir=g,x.total=((x.digit-x.from)*g%10+10)%10,x.carried&&x.total>9.5&&(x.dir=-g,x.total=10-x.total),x.start=x.carried?E:E+F*Kt.stagger,x.done=!x.carried&&x.from===x.digit,x.done?es(x,x.digit):x.carried?ks(x,E+.01,R):es(x,x.from)});const b=()=>{const x=performance.now();let F=!1;for(const v of m)ks(v,x,R)&&(F=!0);F&&(d.raf=requestAnimationFrame(b))};b()},[s,t,e]),O.useEffect(()=>()=>cancelAnimationFrame(c.current.raf),[]),y.jsxs("span",{className:o,children:[y.jsx("style",{href:"glass-counter",precedence:"default",children:Qc}),y.jsx("span",{ref:r,"aria-hidden":!0,className:"t-reel",suppressHydrationWarning:!0,children:l}),y.jsx("span",{className:"sr-only",children:s})]})}const ru=.6,Cr=10.25,iu={bendMode:"radial",borderColor:"#000000",borderAlpha:.08,borderWidth:.3,frostMix:.89,frostEdge:1.15,saturation:1.5,refraction:1,bendDepth:.7,bendCurve:12,dispersion:0,magnify:0,light:0,cursorLight:!1,shadow:0},lu={tintColor:"#000000",borderColor:"#ffffff",borderAlpha:.79},cu={x:96,y:240,fixedWidth:!0},Cs=10,zs=44,ts=zs+10,_a={x:40,rampX:143,rampTop:120,rampBottom:0,layers:4,peak:2};function uu(t,e){const a=Math.max(1,Math.round(_a.layers)),n=a*(a+1)*(2*a+1)/6,o=Math.max(0,t*_a.peak);return Array.from({length:a},(s,r)=>{const l=(d,f,m=0)=>`${(Math.max(0,d)*f/a-m).toFixed(1)}px`,c=`linear-gradient(to right, transparent ${l(_a.rampX,r,e.left)}, #000 ${l(_a.rampX,r+1,e.left)}, #000 calc(100% - ${l(_a.rampX,r+1,e.right)}), transparent calc(100% - ${l(_a.rampX,r,e.right)}))`,i=`linear-gradient(to bottom, transparent ${l(_a.rampTop,r)}, #000 ${l(_a.rampTop,r+1)}, #000 calc(100% - ${l(_a.rampBottom,r+1)}), transparent calc(100% - ${l(_a.rampBottom,r)}))`;return{blur:`blur(${(o*(r+1)/Math.sqrt(n)).toFixed(2)}px)`,mask:`${c}, ${i}`}})}const Ko={wait:.5,from:.8,mass:1,stiffness:256,damping:19.2,haze:40},As={time:.15,blur:10,scale:1.03},Un=48;function du({mass:t,stiffness:e,damping:a}){const n=Math.sqrt(Math.max(1,e)/Math.max(.05,t)),o=Math.max(.05,a/(2*Math.sqrt(Math.max(1,e)*Math.max(.05,t)))),s=Math.min(3,Math.max(.15,Math.log(500)/(Math.min(o,1)*n))),r=i=>{if(o<1){const d=n*Math.sqrt(1-o*o);return 1-Math.exp(-o*n*i)*(Math.cos(d*i)+o*n/d*Math.sin(d*i))}return 1-Math.exp(-n*i)*(1+n*i)},l=24,c=Array.from({length:l+1},(i,d)=>d===l?1:Number(r(s*d/l).toFixed(3)));return{time:s,easing:`linear(${c.join(",")})`}}const hu="border border-black/8 bg-white/(--glass-toast-tint) text-neutral-900 backdrop-blur-(--glass-toast-blur) backdrop-saturate-150 dark:border-white/8 dark:bg-black/(--glass-toast-tint) dark:text-white data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-neutral-900",fu="absolute inset-x-0 origin-bottom z-[calc(100-var(--glass-toast-index,var(--toast-index)))] h-[calc(var(--glass-toast-open)*var(--toast-height)+(1-var(--glass-toast-open))*var(--toast-front-height))] data-[front]:h-(--toast-height) [translate:var(--toast-swipe-x,0px)_calc(var(--y)+var(--toast-swipe-y,0px))] [scale:calc(1-(1-var(--glass-toast-open))*var(--glass-toast-index,var(--toast-index))*0.05)]",pu="top-0 [--y:calc(var(--glass-toast-open)*(var(--glass-toast-offset,var(--toast-offset))+var(--glass-toast-index,var(--toast-index))*var(--glass-toast-gap)+var(--glass-toast-head))+(1-var(--glass-toast-open))*var(--glass-toast-index,var(--toast-index))*10px)]",mu="bottom-0 [--glass-toast-after:max(0,var(--glass-toast-count,var(--toast-count))-1-var(--glass-toast-index,var(--toast-index)))] [--y:calc(-1*(var(--glass-toast-open)*(var(--glass-toast-stack,var(--toast-stack-height))-var(--glass-toast-offset,var(--toast-offset))-var(--toast-height,0px)+var(--glass-toast-after)*var(--glass-toast-gap))+(1-var(--glass-toast-open))*var(--glass-toast-after)*10px))]",gu="[transition:translate_.45s_cubic-bezier(.22,1,.36,1),scale_.45s_cubic-bezier(.22,1,.36,1),height_.45s_cubic-bezier(.22,1,.36,1),opacity_.25s_ease-out] data-[arriving]:[transition:opacity_.2s_ease-out_var(--glass-toast-wait),scale_var(--glass-toast-time,.6s)_var(--glass-toast-spring,linear(0,0.094,0.303,0.54,0.752,0.914,1.02,1.076,1.094,1.089,1.07,1.048,1.027,1.011,1,0.993,0.991,0.991,0.993,0.995,1))_var(--glass-toast-wait),translate_.45s_cubic-bezier(.22,1,.36,1),height_.45s_cubic-bezier(.22,1,.36,1)] data-[starting-style]:opacity-0 data-[starting-style]:[transition:none] data-[starting-style]:data-[front]:[scale:var(--glass-toast-from,0.8)] data-[ending-style]:opacity-0 motion-safe:data-[ending-style]:[scale:calc((1-(1-var(--glass-toast-open))*var(--glass-toast-index,var(--toast-index))*0.05)*var(--glass-toast-leave-scale,1.03))] data-[ending-style]:[transition:opacity_var(--glass-toast-leave,.15s)_ease-out,scale_var(--glass-toast-leave,.15s)_ease-out,translate_.3s_cubic-bezier(.32,.72,0,1)] data-[ending-style]:data-[swipe-direction=left]:[translate:-110%_var(--y)] data-[ending-style]:data-[swipe-direction=right]:[translate:110%_var(--y)] data-[ending-style]:data-[swipe-direction=up]:[translate:0_calc(var(--y)-100%)] data-[ending-style]:data-[swipe-direction=down]:[translate:0_calc(var(--y)+100%)] data-[swiping]:[transition:none] motion-reduce:[transition-property:opacity]! motion-reduce:[transition-delay:0s]!",Ar="inline-flex h-8 shrink-0 cursor-pointer items-center justify-center rounded-full px-3.5 text-[13px] font-semibold whitespace-nowrap outline-none transition-[background-color,scale,opacity] duration-150 select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3291FF] active:scale-[0.97] motion-reduce:active:scale-100 data-[pending]:opacity-60",Xs=O.createContext(null);function xu(){const t=O.useRef(new Set),e=O.useRef(new WeakMap),a=O.useRef({running:!1,still:0,release:null});return O.useEffect(()=>()=>a.current.release?.(),[]),n=>{n&&t.current.add(n);const o=a.current;if(o.still=0,o.running)return;const s=Wa();s&&(o.running=!0,o.release=s.drive(r=>{let l=!1;for(const c of t.current){if(!c.isConnected){t.current.delete(c);continue}const i=c.getBoundingClientRect(),d=`${i.left.toFixed(2)}|${i.top.toFixed(2)}|${i.width.toFixed(2)}|${i.height.toFixed(2)}`;d!==e.current.get(c)&&(e.current.set(c,d),c.dispatchEvent(new Event("glass-measure")),l=!0)}return o.still=l?0:o.still+r,o.running=o.still<.25,o.running}))}}const Fs=new Set;function vu(t,e){O.useEffect(()=>{const a={toaster:t,place:e};Fs.add(a);let n=new Set(t.toasts().map(s=>s.id));const o=t.subscribe(()=>{const s=t.toasts().map(l=>l.id),r=s.some(l=>!n.has(l));if(n=new Set(s),!!r)for(const l of Fs)l.place!==e&&l.toaster!==t&&l.toaster.toasts().length&&l.toaster.dismiss()});return()=>{o(),Fs.delete(a)}},[t,e])}function sd({children:t,gather:e=!0,offset:a=16,title:n,labels:o,tint:s=ru,blur:r=Cr,optics:l,className:c="",side:i="top",align:d="end",expanded:f=!1,toaster:m,...g}){const M=xu();vu(m??Js,`${i} ${d}`);const[N,R]=O.useState(!1),[E,b]=O.useState(null),[x,F]=O.useState(0),[v,$]=O.useState(0),K=f||N&&x>1,de=O.useRef({stack:0,count:1});O.useEffect(()=>{const q=E?.querySelector('[data-slot="toast-list"]');if(!E||!q)return;const Ge=()=>{const se=q.querySelectorAll(":scope > :not([data-ending-style])").length;F(q.children.length),$(se);const Ie=parseFloat(E.style.getPropertyValue("--toast-stack-height"));se>1&&Ie>0&&Number(E.style.getPropertyValue("--toast-count"))===se&&(de.current={stack:Ie,count:se})};Ge();const Me=new MutationObserver(Ge);return Me.observe(q,{childList:!0,subtree:!0,attributes:!0,attributeFilter:["data-ending-style"]}),Me.observe(E,{attributes:!0,attributeFilter:["style"]}),()=>Me.disconnect()},[E]),O.useEffect(()=>{x<2&&R(!1)},[x]);const[ne,pe]=O.useState(!1);O.useEffect(()=>{if(x>1)return pe(!0);const q=window.setTimeout(()=>pe(!1),320);return()=>clearTimeout(q)},[x]);const w=O.useMemo(()=>({tint:s,blur:r,side:i,gather:e,moved:M,seen:b,optics:{...iu,...l,dark:{...lu,...l?.borderColor?{borderColor:l.borderColor}:null,...l?.borderAlpha!==void 0?{borderAlpha:l.borderAlpha}:null,...l?.dark}}}),[s,r,i,e,l]),_=O.useRef({x:0,y:0}),k=q=>{K||x<2||q.target.closest("button, a, input, textarea, select")||Math.hypot(q.clientX-_.current.x,q.clientY-_.current.y)>6||R(!0)},P=q=>{!K&&x>1&&q.target.matches(":focus-visible")&&R(!0)},D=K&&x>1,oe=D&&v>1,B=i==="bottom"?oe?`calc(-1 * (var(--toast-stack-height, 0px) + (var(--toast-count, 1) - 1) * ${Cs}px + ${ts-zs}px))`:`${-(de.current.stack+(de.current.count-1)*Cs+ts-zs)}px`:void 0,H=`${Math.max(0,a)}px`,Y={inset:"auto",[i]:i==="top"?`calc(env(safe-area-inset-top, 0px) + ${H})`:`calc(var(--keyboard-inset, 0px) + env(safe-area-inset-bottom, 0px) + ${H})`,...d==="center"?{left:"50%",translate:"-50% 0"}:d==="start"?{insetInlineStart:`calc(env(safe-area-inset-left, 0px) + ${H})`}:{insetInlineEnd:`calc(env(safe-area-inset-right, 0px) + ${H})`},"--glass-toast-gap":`${Cs}px`,"--glass-toast-open":K?1:0,"--glass-toast-head":D?`${ts}px`:"0px","--glass-toast-behind":K?"visible":"hidden","--glass-toast-tint":`${Math.min(1,Math.max(0,s))*100}%`,"--glass-toast-blur":`${Math.max(0,r)}px`};return y.jsxs(Xs.Provider,{value:w,children:[y.jsx(Yr,{"data-glass-skip":"","data-listed":K?"":void 0,toaster:m,side:i,align:d,expanded:K,style:Y,onPointerDown:q=>_.current={x:q.clientX,y:q.clientY},onClick:k,onFocus:P,className:`group/toaster m-0 h-(--toast-front-height) [contain:layout] [-webkit-tap-highlight-color:transparent] [interpolate-size:numeric-only] w-[min(22.5rem,calc(100vw-2rem))] overflow-visible border-0 bg-transparent p-0 text-inherit data-[listed]:h-[calc(var(--toast-stack-height)+(var(--toast-count)-1)*var(--glass-toast-gap)+var(--glass-toast-head))] ${c}`,...g,children:t??(q=>y.jsxs(wu,{children:[y.jsxs("div",{className:"flex min-w-0 flex-1 flex-col gap-0.5 py-0.5",children:[y.jsx(Lr,{}),y.jsx(Pr,{})]}),q.cancel&&y.jsx(Mu,{action:q.cancel.onCancel,children:q.cancel.label}),y.jsx(Br,{})]}))}),E&&(x>1||ne)&&Yn.createPortal(y.jsx(bu,{shown:oe,side:i,lift:B,title:n,less:f?void 0:o?.less??"Show less",clear:o?.clear??"Clear",moved:M,onLess:()=>R(!1),onClear:()=>(m??Js).dismiss()}),E)]})}const Fr=O.createContext(!1);function Wn({word:t,at:e,children:a}){return y.jsx(nr,{word:t,shown:O.useContext(Fr)===(e==="reach"),children:a})}function bu({shown:t,side:e,lift:a,title:n,less:o,clear:s,moved:r,onLess:l,onClear:c}){const i=O.useRef(null),f=O.useContext(Xs)?.blur??Cr,m=Math.max(0,_a.x),[g,M]=O.useState({left:0,right:0});O.useLayoutEffect(()=>{const v=i.current;if(!v)return;const $=()=>{const K=v.getBoundingClientRect(),de=Math.max(0,Math.ceil(m-K.left)),ne=Math.max(0,Math.ceil(m-(document.documentElement.clientWidth-K.right)));M(pe=>pe.left===de&&pe.right===ne?pe:{left:de,right:ne})};return $(),window.addEventListener("resize",$),()=>window.removeEventListener("resize",$)},[m]);const N=uu(f,g),[R,E]=O.useState(!1);O.useEffect(()=>{const v=i.current;if(!v)return;const $=()=>v.querySelectorAll("[data-glass-host]").forEach(r);return $(),v.addEventListener("transitionrun",$),()=>v.removeEventListener("transitionrun",$)},[r]),O.useEffect(()=>{t||E(!1)},[t]);const b={viewBox:"0 0 24 24",fill:"none",stroke:"currentColor",strokeWidth:2.5,strokeLinecap:"round",strokeLinejoin:"round","aria-hidden":!0,className:"pointer-events-none size-3"},x=`gap-0! transition-[padding] ${Po}`,F=`transition-opacity duration-300 ease-out ${t?"opacity-100":"opacity-0"}`;return y.jsxs("div",{ref:i,inert:!t,className:`absolute inset-x-0 h-11 transition-[translate] duration-300 ease-out motion-reduce:transition-none ${e==="top"?"top-0":"bottom-0"} ${t?"":`pointer-events-none ${a?"":"translate-y-2"}`}`,style:a?{translate:`0 calc(${a} + ${t?0:8}px)`}:void 0,children:[y.jsx("span",{"aria-hidden":!0,className:"pointer-events-none absolute",style:{top:-50,bottom:-40,left:g.left-m,right:g.right-m},children:N.map((v,$)=>y.jsx("span",{className:`absolute inset-0 ${F}`,style:{backdropFilter:v.blur,WebkitBackdropFilter:v.blur,maskImage:v.mask,WebkitMaskImage:v.mask,maskComposite:"intersect",WebkitMaskComposite:"source-in"}},$))}),y.jsxs("div",{className:`relative flex h-full items-center gap-2 pr-1.5 pl-4 group-has-[[data-glass-toast][data-glass-tone=dark]]/toaster:text-white group-has-[[data-glass-toast][data-glass-tone=light]]/toaster:text-neutral-900 ${F}`,children:[y.jsx("span",{className:"min-w-0 flex-1 truncate text-[15px] font-semibold",children:n}),y.jsxs(Fr.Provider,{value:R,children:[o!==void 0&&y.jsx(xn,{size:"sm",tint:1,pull:!1,"aria-label":o,onClick:l,className:`${x} ${R?"px-2.5!":"px-3.5!"}`,children:y.jsx(Wn,{word:o,at:"rest",children:y.jsx("svg",{...b,children:y.jsx("path",{d:e==="top"?"M6 15l6-6 6 6":"M6 9l6 6 6-6"})})})}),y.jsx(xn,{size:"sm",tint:1,pull:!1,"aria-label":s,onClick:c,onPointerEnter:()=>E(!0),onPointerLeave:()=>E(!1),onFocus:v=>v.target.matches(":focus-visible")&&E(!0),onBlur:()=>E(!1),className:`${x} ${R?"px-3.5!":"px-2.5!"}`,children:y.jsx(Wn,{word:s,at:"reach",children:y.jsx("svg",{...b,children:y.jsx("path",{d:"M6 6l12 12M18 6L6 18"})})})})]})]})]})}function wu({children:t,icon:e,className:a="",...n}){const o=O.useContext(Xs);if(!o)throw new Error("GlassToast must be used inside <GlassToaster>.");const s=O.useRef(null),[r,l]=O.useState(!0),{side:c,gather:i,moved:d,seen:f}=o;O.useEffect(()=>{const g=s.current?.parentElement;if(!g)return;d(g);const M=()=>d(g),N=pe=>pe.buttons&&d(g);g.addEventListener("transitionrun",M),g.addEventListener("pointerdown",M),g.addEventListener("pointermove",N);const R=g.closest('[data-slot="toast-region"]');let E={index:"",offset:"",count:"",stack:""},b=0;const x=()=>{b=0,!g.hasAttribute("data-ending-style")&&(E={index:g.style.getPropertyValue("--toast-index"),offset:g.style.getPropertyValue("--toast-offset"),count:R?.style.getPropertyValue("--toast-count")??"",stack:R?.style.getPropertyValue("--toast-stack-height")??""})},F=new MutationObserver(()=>{if(!g.hasAttribute("data-ending-style"))return void(b||=requestAnimationFrame(x));!E.index||g.style.getPropertyValue("--glass-toast-index")||(g.style.setProperty("--glass-toast-index",E.index),g.style.setProperty("--glass-toast-offset",E.offset||"0px"),E.count&&g.style.setProperty("--glass-toast-count",E.count),E.stack&&g.style.setProperty("--glass-toast-stack",E.stack))});F.observe(g,{attributes:!0,attributeFilter:["style","data-ending-style"]}),R&&F.observe(R,{attributes:!0,attributeFilter:["style"]}),x(),R&&f(R);const v=i&&!!R&&g.hasAttribute("data-front")&&!g.hasAttribute("data-ending-style")&&lr(),$=window.setTimeout(()=>{if(!v||!R||!g.isConnected||g.hasAttribute("data-ending-style"))return;const pe=R.getBoundingClientRect(),w=g.offsetHeight,_=Math.max(0,(Number(R.style.getPropertyValue("--toast-count"))||1)-1),k=c==="top"?pe.top+w/2:R.hasAttribute("data-listed")?pe.top+ts+w/2:pe.bottom-_*10-w/2;ol({x:pe.left+pe.width/2,y:k},{skip:P=>P===R,haze:Ko.haze})},Un),K=v?Un+Math.round(Ot.in*Ko.wait):0,de=du(Ko);g.style.setProperty("--glass-toast-wait",`${K}ms`),g.style.setProperty("--glass-toast-from",String(Ko.from)),g.style.setProperty("--glass-toast-time",`${de.time.toFixed(3)}s`),g.style.setProperty("--glass-toast-spring",de.easing),g.style.setProperty("--glass-toast-leave",`${As.time}s`),g.style.setProperty("--glass-toast-leave-blur",`${As.blur}px`),g.style.setProperty("--glass-toast-leave-scale",String(As.scale));const ne=window.setTimeout(()=>l(!1),K+de.time*1e3+50);return()=>{clearTimeout(ne),clearTimeout($),cancelAnimationFrame(b),F.disconnect(),g.removeEventListener("transitionrun",M),g.removeEventListener("pointerdown",M),g.removeEventListener("pointermove",N)}},[]);const m=/(^|\s)!?rounded-/.test(a)?"":"rounded-[22px]";return y.jsxs(Vr,{"data-glass-host":"","data-glass-toast":"","data-arriving":r?"":void 0,className:`group/toast ${c==="top"?pu:mu} ${fu} ${gu} ${m} ${hu} text-sm outline-none select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3291FF] ${a}`,...n,children:[y.jsx(zo,{material:"clear",tint:o.tint,blur:o.blur,swell:!1,slack:cu,optics:o.optics}),y.jsx("span",{"aria-hidden":!0,className:"pointer-events-none absolute inset-0 rounded-[inherit] shadow-[0_10px_30px_rgb(0_0_0/0.1)]",style:{zIndex:-2}}),y.jsx("div",{ref:s,className:"flex h-full items-center gap-3 overflow-hidden rounded-[inherit] py-3 pr-3 pl-4 transition-opacity duration-200 group-[:not([data-front])]/toast:opacity-(--glass-toast-open) group-[:not([data-front])]/toast:[transition-delay:calc((1-var(--glass-toast-open))*300ms)] motion-safe:group-data-[ending-style]/toast:[filter:blur(var(--glass-toast-leave-blur,10px))] motion-safe:group-data-[ending-style]/toast:[transition:filter_var(--glass-toast-leave,.15s)_linear(0.2,0.55,0.8,0.93,1)]",children:y.jsx(yu,{icon:e,children:t})}),y.jsx(Eu,{})]})}function yu({icon:t,children:e}){return y.jsxs(y.Fragment,{children:[t===void 0?y.jsx(Tu,{}):t,e??y.jsxs(y.Fragment,{children:[y.jsxs("div",{className:"flex min-w-0 flex-1 flex-col gap-0.5 py-0.5",children:[y.jsx(Lr,{}),y.jsx(Pr,{})]}),y.jsx(Br,{})]})]})}function Lr({className:t="",...e}){return y.jsx(Kr,{className:`leading-snug font-semibold ${t}`,...e})}function Pr({className:t="",...e}){return y.jsx(Zr,{className:`leading-snug opacity-70 ${t}`,...e})}function Br({className:t="",...e}){return y.jsx(Jr,{"data-glass-pick":"",className:`${Ar} bg-current/10 hover:bg-current/15 ${t}`,...e})}function Mu({className:t="",...e}){return y.jsx(Vn,{"data-glass-pick":"",className:`${Ar} -mx-1.5 px-2.5 opacity-70 hover:opacity-100 ${t}`,...e})}function Eu(){return y.jsx(Vn,{"aria-label":"Close",className:"absolute -top-1.5 -left-1.5 z-[1] grid size-5.5 cursor-pointer place-items-center rounded-full bg-white text-neutral-600 opacity-0 shadow-[0_0_0_0.5px_rgb(0_0_0/0.12),0_2px_6px_rgb(0_0_0/0.12)] outline-none transition-[opacity,scale] duration-150 group-hover/toast:opacity-100 group-focus-visible/toast:opacity-100 group-has-[:focus-visible]/toast:opacity-100 hover:text-neutral-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3291FF] active:scale-[0.92] motion-reduce:active:scale-100 group-[:not([data-front])]/toast:[visibility:var(--glass-toast-behind)] group-data-[ending-style]/toast:invisible! group-data-[glass-tone=dark]/toast:bg-neutral-800 group-data-[glass-tone=dark]/toast:text-neutral-300 group-data-[glass-tone=dark]/toast:shadow-[0_0_0_0.5px_rgb(255_255_255/0.2),0_2px_6px_rgb(0_0_0/0.3)] group-data-[glass-tone=dark]/toast:hover:text-white [@media(hover:none)]:opacity-100",children:y.jsx("svg",{"aria-hidden":!0,viewBox:"0 0 24 24",fill:"none",stroke:"currentColor",strokeWidth:2.75,strokeLinecap:"round",className:"pointer-events-none size-2.5",children:y.jsx("path",{d:"M6 6l12 12M18 6L6 18"})})})}function Tu(){const t="hidden size-5 shrink-0",e={viewBox:"0 0 24 24",fill:"none",stroke:"currentColor",strokeWidth:2,strokeLinecap:"round",strokeLinejoin:"round","aria-hidden":!0};return y.jsxs(y.Fragment,{children:[y.jsxs("svg",{...e,className:`${t} group-data-[type=success]/toast:block`,children:[y.jsx("circle",{cx:"12",cy:"12",r:"9",opacity:"0.35"}),y.jsx("path",{"data-glass-draw":"",d:"M8 12.5l2.75 2.75L16 9.5"})]}),y.jsxs("svg",{...e,className:`${t} group-data-[type=info]/toast:block`,children:[y.jsx("circle",{cx:"12",cy:"12",r:"9",opacity:"0.35"}),y.jsx("path",{d:"M12 11v5.5M12 7.75v.01"})]}),y.jsxs("svg",{...e,className:`${t} group-data-[type=warning]/toast:block`,children:[y.jsx("path",{d:"M12 4.5l8.5 14.5h-17z",opacity:"0.35"}),y.jsx("path",{d:"M12 10.5v3.75M12 16.9v.01"})]}),y.jsxs("svg",{...e,className:`${t} group-data-[type=error]/toast:block`,children:[y.jsx("circle",{cx:"12",cy:"12",r:"9",opacity:"0.35"}),y.jsx("path",{d:"M9 9l6 6M15 9l-6 6"})]}),y.jsxs("svg",{...e,"data-glass-spin":"",className:`${t} group-data-[type=loading]/toast:block`,children:[y.jsx("circle",{cx:"12",cy:"12",r:"9",opacity:"0.2"}),y.jsx("path",{d:"M21 12a9 9 0 0 0-9-9"})]})]})}function is(t,e,a,n,o,s){const r=Math.max(0,Math.min(s,n/2,o/2));t.beginPath(),t.roundRect(e,a,Math.max(n,0),Math.max(o,0),r)}function Su(t,e){const{x:a,y:n,length:o,height:s,fillEnd:r}=e;is(t,a,n-s/2,o,s,s/2),t.fillStyle=e.track,t.fill();const l=Math.max(a+s,r);r<=a||(e.fillOpacity??1)<=0||(t.save(),t.globalAlpha=e.fillOpacity??1,is(t,a,n-s/2,l-a,s,s/2),t.fillStyle=e.accent,t.fill(),t.restore())}function Dr(t,e){return{...t,refraction:t.refraction*e,restRefraction:t.restRefraction*e,bevelWidth:t.bevelWidth*e,shadowSoftness:t.shadowSoftness*e,shadowOffset:t.shadowOffset*e}}function Bo(t,e,a,n,o){const s=t.x-e;if(n>.9995){const l=t.v+a*s,c=Math.exp(-a*o);t.x=e+(s+l*o)*c,t.v=(t.v-a*l*o)*c}else{const l=a*Math.sqrt(1-n*n),c=(t.v+n*a*s)/l,i=Math.exp(-n*a*o),d=Math.cos(l*o),f=Math.sin(l*o),m=(s*d+c*f)*i;t.x=e+m,t.v=i*l*(c*d-s*f)-n*a*m}const r=Math.abs(t.x-e)<5e-4*Math.max(1,Math.abs(e))&&Math.abs(t.v)<.005;return r&&(t.x=e,t.v=0),!r}const ls={omega:16,zeta:.6},ka=(t,e,a)=>t+(e-t)*a,cs=t=>Math.max(0,Math.min(1,t)),js={refraction:37,restRefraction:6,bevelWidth:62,cornerRadius:126,magnification:0,dispersion:.12,blurCenter:.35,blurEdge:2.2,frostBlur:4,rimIntensity:.55,topReflection:.3,innerShading:.1,causticStrength:.08,shadowOpacity:.12,shadowSoftness:34,shadowOffset:22};function _r(t,e,a,n,o=js){const s=Math.max(-.12,Math.min(1.15,t)),r=cs(t),l=ka(e.w/2,a.w/2,s),c=ka(e.h/2,a.h/2,s),i=n*(1-r),d=1-i;return{hx:l,hy:c,radius:Math.min(ka(e.h/2,o.cornerRadius,r),Math.min(l,c)-1),bevel:Math.max(ka(e.h*.42,o.bevelWidth,r),2),refract:ka(o.restRefraction,o.refraction,r)*ka(.06,1,d),mag:o.magnification*r,disp:o.dispersion*d,blurCenter:ka(o.blurCenter,o.frostBlur,i),blurEdge:ka(o.blurEdge,o.frostBlur,i),frost:i,rim:o.rimIntensity*ka(.04,1,d),caustic:o.causticStrength*d,inner:o.innerShading*d,topRefl:o.topReflection*d,shadowOpacity:o.shadowOpacity*ka(.55,1,r)*d,shadowSoftness:o.shadowSoftness*ka(.6,1,r),shadowOffset:o.shadowOffset*ka(.5,1,r)}}function zr(t){const e=O.useRef(null),a=O.useRef(t);a.current=t;const n=O.useRef(null);O.useEffect(()=>{const r=e.current;if(!r)return;let l=!1;return Qr(async()=>{const{getGlassRuntime:c}=await Promise.resolve().then(()=>Ku);return{getGlassRuntime:c}},void 0).then(({getGlassRuntime:c})=>c()).then(c=>c.createView(r,()=>a.current)).then(c=>{l?c.dispose():n.current=c}).catch(c=>console.warn("Liquid glass renderer unavailable",c)),()=>{l=!0,n.current?.dispose(),n.current=null}},[]),O.useEffect(()=>{n.current?.invalidate()});const o=O.useCallback(()=>n.current?.invalidate(),[]),s=O.useCallback(()=>n.current?.stats()??{renders:0,ms:0},[]);return{canvasRef:e,invalidate:o,stats:s}}function Nr(t,e){const[a,n]=O.useState(t);return O.useEffect(()=>n(t),[t]),[a,s=>{n(s),e?.(s)}]}const $r="focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3291FF]",Ca={w:137,h:60},oo={w:81,h:51},Gn=(Ca.h-oo.h)/2,Da={x:60,top:50,bottom:130},Ru={sm:22,md:28,lg:36},Ls={speed:.11,window:80};function nd({checked:t=!1,onChange:e,label:a="Notifications",description:n,theme:o,color:s,size:r="md",labelSide:l="right",disabled:c=!1,name:i,lensScale:d=1.55,refraction:f=26,knobBounce:m=.3}){const g=O.useId(),[M,N]=Nr(t,e),R=Ru[r]/Ca.h,E=Ca.w*R,b=Ca.h*R,x=Ca.w-oo.w-Gn*2,F=O.useRef({pos:{x:M?1:0,v:0},press:{x:0,v:0},pressed:!1,dragPos:null}),v=O.useRef(null),$=O.useRef(!1),{canvasRef:K}=zr({width:(Ca.w+Da.x*2)*R,height:(Ca.h+Da.top+Da.bottom)*R,unit:R,cursorLight:!0,step(k,P){const D=F.current,oe=D.dragPos??(M?1:0);if(P)return D.pos={x:oe,v:0},D.press={x:D.pressed?1:0,v:0},!1;const B=D.dragPos===null&&Math.abs(D.pos.x-oe)>.08,H=D.dragPos!==null?Bo(D.pos,oe,40,1,k):Bo(D.pos,oe,15,1-m,k),Y=Bo(D.press,D.pressed||B?1:0,ls.omega,ls.zeta,k);return H||Y},draw(k,P,D){const oe=F.current;Su(k,{x:Da.x*R,y:(Da.top+Ca.h/2)*R,length:E,height:b,fillEnd:(Da.x+Ca.w)*R,track:D.track,accent:s??D.accent,fillOpacity:cs(oe.pos.x)});const B=oo.h*d/120,H={...Dr(js,B),refraction:f,cornerRadius:999};return{..._r(oe.press.x,oo,{w:oo.w*d,h:oo.h*d},1,H),x:Da.x+Gn+oo.w/2+oe.pos.x*x,y:Da.top+Ca.h/2,stretchX:1,stretchY:1,shiftX:0,frostCenter:"#ffffff",frostEdge:"#e9ebef"}}}),de=k=>k.clientX-k.currentTarget.getBoundingClientRect().left,ne=k=>{c||k.button!==0||v.current||(k.currentTarget.setPointerCapture(k.pointerId),F.current.pressed=!0,v.current={id:k.pointerId,startX:de(k),startPos:M?1:0,moved:!1,trail:[{x:de(k),t:k.timeStamp}]})},pe=k=>{const P=v.current;if(!P||k.pointerId!==P.id)return;for(P.trail.push({x:de(k),t:k.timeStamp});P.trail.length>2&&k.timeStamp-P.trail[0].t>Ls.window;)P.trail.shift();const D=de(k)-P.startX;!P.moved&&Math.abs(D)<3||(P.moved=!0,F.current.dragPos=cs(P.startPos+D/(x*R)))},w=k=>{const P=v.current;if(P&&k.pointerId!==P.id)return;v.current=null;const D=F.current;if(D.pressed=!1,!P)return;if(k.type==="pointercancel"){D.dragPos=null;return}const oe=P.trail[0],B=k.timeStamp-oe.t,H=B>0&&B<=Ls.window*2?(de(k)-oe.x)/B:0,Y=P.moved?Math.abs(H)>=Ls.speed?H>0:(D.dragPos??0)>.5:!M;D.dragPos=null,$.current=!0,N(Y)},_=y.jsx(ei,{id:g,checked:M,onCheckedChange:(k,P)=>{if(!$.current)return N(k);$.current=!1,P.cancel()},disabled:c,name:i,onPointerDown:ne,onPointerMove:pe,onPointerUp:w,onPointerCancel:w,className:`relative shrink-0 cursor-pointer touch-none rounded-full disabled:cursor-not-allowed disabled:opacity-40 ${$r}`,style:{width:E,height:b},children:y.jsx("canvas",{ref:K,"aria-hidden":"true",className:"pointer-events-none absolute",style:{left:-60*R,top:-50*R,width:(Ca.w+Da.x*2)*R,height:(Ca.h+Da.top+Da.bottom)*R}})});return a?y.jsxs("div",{"data-theme":o,className:`inline-flex items-center gap-3 ${l==="left"?"flex-row-reverse":""}`,children:[_,y.jsxs("label",{htmlFor:g,className:"relative flex cursor-pointer flex-col select-none",children:[y.jsx("span",{className:"text-[13px] font-medium text-neutral-900 dark:text-white",children:a}),n&&y.jsx("span",{className:"text-[12px] text-neutral-500",children:n})]})]}):y.jsx("span",{"data-theme":o,className:"inline-flex",children:_})}const ku=.3,Cu=.6,Au=10.25,Fu={borderColor:"#000000",borderAlpha:.08,borderWidth:.3,frostMix:.89,frostEdge:1.15,bendDepth:.7,bendCurve:12},Lu={tintColor:"#000000",borderColor:"#ffffff",borderAlpha:.79},Pu="[transition:opacity_.2s_ease-out,scale_.6s_linear(0,0.094,0.303,0.54,0.752,0.914,1.02,1.076,1.094,1.089,1.07,1.048,1.027,1.011,1,0.993,0.991,0.991,0.993,0.995,1)] data-[starting-style]:scale-[0.92] data-[starting-style]:opacity-0 data-[ending-style]:scale-[0.97] data-[ending-style]:opacity-0 data-[ending-style]:[transition:opacity_.15s_cubic-bezier(0.23,1,0.32,1),scale_.15s_cubic-bezier(0.23,1,0.32,1)] motion-reduce:scale-100!",Bu="flex-col gap-4 rounded-[38px] px-[22px] pt-[23px] pb-3.5",Du={dialog:"w-[min(28rem,calc(100%-2rem))]",alert:"w-[min(20rem,calc(100%-2rem))]"},_u="inline-flex h-12 cursor-pointer items-center justify-center gap-2 rounded-full px-5 text-[15px] font-semibold whitespace-nowrap outline-none transition-[background-color,scale] duration-150 select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3291FF] active:scale-[0.97] motion-reduce:active:scale-100 disabled:cursor-not-allowed disabled:opacity-40 data-[pending]:opacity-60 [&_svg]:size-4 [&_svg]:shrink-0",zu={quiet:"bg-current/10 hover:bg-current/15",solid:"bg-[#0088ff] text-white hover:brightness-95 group-data-[glass-tone=dark]/glass:bg-[#0091ff] group-data-[glass-tone=dark]/glass:hover:brightness-110",destructive:"bg-neutral-900/10 text-[#ff383c] hover:bg-neutral-900/15 group-data-[glass-tone=dark]/glass:bg-white/10 group-data-[glass-tone=dark]/glass:text-[#ff4245] group-data-[glass-tone=dark]/glass:hover:bg-white/15"},Nu={Trigger:ri,Backdrop:ni,Content:si,Title:oi,Description:ai,Close:ti},Or={Trigger:fi,Backdrop:hi,Content:di,Title:ui,Description:ci,Close:li},No=O.createContext(Nu),Ir=O.createContext(!0);function rd(t){if(t.alert){const{alert:s,children:r,...l}=t;return y.jsx(ii,{...l,children:y.jsx(No.Provider,{value:Or,children:r})})}const{alert:e,children:a,modal:n=!0,...o}=t;return y.jsx(pi,{modal:n,...o,children:y.jsx(Ir.Provider,{value:n,children:a})})}function id({children:t,className:e="",dim:a=ku,tint:n=Cu,blur:o=Au,optics:s,inline:r=!1,onKeyDown:l,...c}){const i=O.useContext(Ir),d=O.useContext(No),{Backdrop:f,Content:m}=d,g=O.useMemo(()=>({...Fu,...s,dark:{...Lu,...s?.borderColor?{borderColor:s.borderColor}:null,...s?.borderAlpha!==void 0?{borderAlpha:s.borderAlpha}:null,...s?.dark}}),[s]),M=r?"absolute z-50":"fixed",N=r?"max-h-[calc(100%-2rem)]":"max-h-[calc(100dvh-2rem)]";return y.jsxs(y.Fragment,{children:[i!==!1&&a>0&&y.jsx(f,{"data-glass-skip":"",className:`${M} inset-0 m-0 size-auto border-0 bg-black/(--glass-dialog-dim) p-0 transition-opacity duration-200 ease-out data-[ending-style]:opacity-0 data-[ending-style]:duration-150 data-[starting-style]:opacity-0`,style:{"--glass-dialog-dim":`${Math.min(1,a)*100}%`}}),y.jsxs(m,{"data-glass-skip":"",inline:r,onKeyDown:R=>{R.metaKey&&R.key==="."&&(R.preventDefault(),R.currentTarget.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape",code:"Escape",bubbles:!0,cancelable:!0}))),l?.(R)},render:y.jsx(xc,{tint:n,blur:o,optics:g,className:`group/glass ${M} inset-0 m-auto flex h-fit ${N} ${Du[d===Or?"alert":"dialog"]} ${Bu} overflow-visible! text-[15px] outline-none ${Pu} ${e}`}),...c,children:[y.jsx("span",{"aria-hidden":!0,className:"pointer-events-none absolute inset-0 -z-[3] rounded-[inherit] shadow-[0_28px_70px_rgb(0_0_0/0.16)]"}),t]})]})}function ld({className:t="",...e}){return y.jsx("div",{"aria-hidden":!0,className:`-mb-1 flex size-12 shrink-0 items-center justify-center rounded-full bg-current/8 [&_svg]:size-6 [&_svg]:shrink-0 ${t}`,...e})}function cd({className:t="",...e}){const{Title:a}=O.useContext(No);return y.jsx(a,{className:`text-[17px] leading-[22px] font-semibold text-pretty ${t}`,...e})}function ud({className:t="",...e}){const{Description:a}=O.useContext(No);return y.jsx(a,{className:`-mt-2.5 text-[15px] leading-5 text-pretty opacity-70 ${t}`,...e})}function dd({className:t="",stack:e,children:a,...n}){const s=e??O.Children.toArray(a).length>2?"flex-col-reverse":"flex-wrap-reverse *:grow *:basis-[calc(50%-5px)]";return y.jsx("div",{className:`-mx-2 mt-2.5 flex gap-2.5 ${s} ${t}`,...n,children:a})}function hd({variant:t="quiet",className:e="",type:a,action:n,...o}){const{Close:s}=O.useContext(No),r=`${_u} ${zu[t]} ${e}`;return a==="submit"?y.jsx("button",{"data-glass-pick":"",type:"submit",className:r,...o}):y.jsx(s,{"data-glass-pick":"",action:n,className:r,...o})}const $u={sm:18,md:22,lg:28},Sa=100,to={x:40,top:40,bottom:120},mo=1.2,Ou=.55;function Iu({box:t,radius:e,on:a,pressed:n,swell:o,color:s,drawMark:r}){const l=t/Sa,c=O.useRef({fill:{x:a?1:0,v:0},press:{x:0,v:0}}),i={width:(Sa+to.x*2)*l,height:(Sa+to.top+to.bottom)*l},{canvasRef:d}=zr({...i,unit:l,cursorLight:!0,step(m,g){const M=c.current;if(g)return M.fill={x:a?1:0,v:0},M.press={x:n()?1:0,v:0},!1;const N=Bo(M.fill,a?1:0,18,1,m),R=Bo(M.press,n()?1:0,ls.omega,ls.zeta,m);return N||R},draw(m,g,M){const N=c.current,R=to.x*l,E=to.top*l,b=e/Sa*t;is(m,R,E,t,t,b),m.fillStyle=M.well,m.fill();const x=cs(N.fill.x);x>0&&(m.save(),m.globalAlpha=x,is(m,R,E,t,t,b),m.fillStyle=s??M.accent,m.fill(),r(m,x,R+t/2,E+t/2,t,M),m.restore());const F=Dr(js,Sa*mo*o/120),v={...F,restRefraction:F.refraction*Ou,cornerRadius:e*mo*o},$=_r(N.press.x,{w:Sa*mo,h:Sa*mo},{w:Sa*mo*o,h:Sa*mo*o},0,v);return $.radius=e*($.hy/(Sa/2)),{...$,x:to.x+Sa/2,y:to.top+Sa/2,stretchX:1,stretchY:1,shiftX:0}}});return y.jsx("canvas",{ref:d,"aria-hidden":"true",className:"pointer-events-none absolute",style:{left:-40*l,top:-40*l,...i}})}function fd({checked:t=!0,onChange:e,label:a="Remember this device",description:n,theme:o,color:s,shape:r="rounded",size:l="md",disabled:c=!1,name:i,swell:d=1.18}){const f=O.useId(),[m,g]=Nr(t,e),M=$u[l],N=O.useRef(!1),R=Iu({box:M,radius:r==="circle"?Sa/2:30,on:m,pressed:()=>N.current,swell:d,color:s,drawMark(E,b,x,F,v){if(b<=.02)return;const $=[[-.27,.02],[-.08,.2],[.29,-.2]].map(([ne,pe])=>[x+ne*v,F+pe*v]),K=Math.hypot($[1][0]-$[0][0],$[1][1]-$[0][1]),de=Math.hypot($[2][0]-$[1][0],$[2][1]-$[1][1]);E.save(),E.strokeStyle="#ffffff",E.lineWidth=v*.13,E.lineCap="round",E.lineJoin="round",E.setLineDash([K+de,K+de]),E.lineDashOffset=(K+de)*(1-b),E.beginPath(),E.moveTo($[0][0],$[0][1]),E.lineTo($[1][0],$[1][1]),E.lineTo($[2][0],$[2][1]),E.stroke(),E.restore()}});return y.jsxs("div",{"data-theme":o,className:"inline-flex items-start gap-3",children:[y.jsx(mi,{id:f,checked:m,onCheckedChange:E=>g(E===!0),disabled:c,name:i,onPointerDown:()=>N.current=!0,onPointerUp:()=>N.current=!1,onPointerLeave:()=>N.current=!1,onPointerCancel:()=>N.current=!1,className:`relative shrink-0 cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 ${$r}`,style:{width:M,height:M,borderRadius:r==="circle"?M/2:M*.3},children:R}),a&&y.jsxs("label",{htmlFor:f,className:"relative flex cursor-pointer flex-col justify-center select-none",style:{minHeight:M},children:[y.jsx("span",{className:"text-[13px] leading-5 font-medium text-neutral-900 dark:text-white",children:a}),n&&y.jsx("span",{className:"text-[12px] text-neutral-500",children:n})]})]})}const Hs=O.createContext(void 0);function pd({children:t,over:e,from:a="top",tempo:n,...o}){const s=$c({opening:e?"morph":"stretch",from:a,tempo:n});return y.jsx(gi,{...o,children:y.jsx(Hs.Provider,{value:e,children:y.jsx(us.Provider,{value:s,children:t})})})}function md({children:t,asChild:e=!1,className:a="",...n}){const o=O.useContext(us),s=O.useContext(Hs);return e||!o?y.jsx(Qs,{render:O.Children.only(t),...n}):y.jsxs(Qs,{"data-glass-host":"",className:`inline-flex h-10 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full border border-black/10 bg-white/60 px-5 text-sm font-semibold whitespace-nowrap text-neutral-900 outline-none select-none focus-visible:ring-2 focus-visible:ring-[#3291FF] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40 dark:border-white/15 dark:bg-white/10 dark:text-white data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-neutral-900 [&_svg]:size-4 [&_svg]:shrink-0 ${a}`,...n,children:[y.jsx(Tr,{popup:o}),y.jsx("span",{className:"inline-flex items-center gap-[inherit]",children:s?Nc(t):t})]})}function gd({children:t,className:e="",sideOffset:a,align:n="center",...o}){const s=O.useContext(us),r=O.useContext(Hs),l=r==="center";return y.jsxs(xi,{"data-glass-popup":"","data-glass-skip":"",sideOffset:a??(r?0:12),align:n,className:`group/glass min-w-44 rounded-3xl p-1.5 text-[15px] text-neutral-900 outline-none data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-neutral-900 ${r&&a===void 0?l?Bc:Dc:""} ${e}`,...o,...l?{side:"bottom"}:null,children:[s&&y.jsx(_c,{popup:s}),y.jsx("div",{"data-glass-list":"",className:"flex flex-col",children:O.Children.toArray(t).map((c,i)=>O.isValidElement(c)?O.cloneElement(c,{style:{"--glass-i":i,...c.props.style}}):c)})]})}function xd({className:t="",...e}){return y.jsx(vi,{className:`relative flex h-10 cursor-pointer items-center gap-2.5 rounded-2xl px-3.5 font-medium whitespace-nowrap outline-none select-none data-[disabled]:cursor-not-allowed data-[highlighted]:bg-current/10 data-[destructive]:text-red-600 group-data-[glass-tone=dark]/glass:data-[destructive]:text-red-400 [&_svg]:size-4 [&_svg]:shrink-0 ${t}`,...e})}function vd({className:t="",style:e}){return y.jsx(bi,{"data-glass-item":"",style:e,className:`mx-3.5 my-1 h-px shrink-0 bg-current/15 ${t}`})}const Uu={light:{surface:"#dedfe2",track:"#c6c5c9",accent:"#3291FF",accentDeep:"#02458f",frostCenter:"#f9fafc",frostEdge:"#e2e4e9",text:"#1d1d1f",textMuted:"#6e6e75",well:"rgba(0, 0, 0, 0.055)"},dark:{surface:"#17181c",track:"#34353b",accent:"#3291FF",accentDeep:"#02458f",frostCenter:"#2a2c31",frostEdge:"#1c1d21",text:"#f5f5f7",textMuted:"#8d8d95",well:"rgba(255, 255, 255, 0.06)"}};function Wu(t){const e=t.replace("#",""),a=parseInt(e.length===3?e.replace(/./g,"$&$&"):e.slice(0,6),16);return[(a>>16&255)/255,(a>>8&255)/255,(a&255)/255]}const Gu=2.27;function Xu(){return{size:[1,1],unit:1,devicePx:1,blurShift:0,center:[0,0],half:[1,1],radius:1,bevel:1,refract:0,mag:0,disp:0,blurC:.35,blurE:2.2,frost:0,rim:.55,caustic:.08,inner:.1,topRefl:.3,shOp:.12,shSoft:34,shOff:22,stretch:[1,1],shift:[0,0],frostCenter:[.98,.98,.99],frostEdge:[.89,.89,.91],surface:[.87,.87,.89],lensOn:1,lightDir:[0,-1],lightMix:0,light:[0,0,1,0],fgHide:0}}const ju=new Float32Array([-1,1,0,1,-1,-1,0,0,1,1,1,1,-1,-1,0,0,1,-1,1,0,1,1,1,1]),Hu=`#version 300 es
in vec2 aPos;
in vec2 aUv;
out vec2 vUv;
void main() {
  vUv = aUv;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`,qu=`#version 300 es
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
`,Xn=["uSize","uUnit","uCenter","uStretch","uHalf","uRadius","uBevel","uRefract","uShift","uMag","uDisp","uBlurC","uBlurE","uBlurShift","uSurface","uTopRefl","uFrostCenter","uFrostEdge","uFrost","uInner","uLightDir","uLightMix","uDevicePx","uRim","uCaustic","uLight","uLensOn","uFgHide","uShSoft","uShOff","uShOp"];function jn(){const t=document.createElement("canvas");return t.width=2,t.height=2,t}function Hn(t){const e=t.closest("[data-theme]")?.getAttribute("data-theme");return e?e==="dark"?"dark":"light":document.documentElement.classList.contains("dark")?"dark":"light"}function Ps(t,e){const[a,n,o]=Wu(e);t[0]=a,t[1]=n,t[2]=o}async function Yu(){const t=document.createElement("canvas"),e=t.getContext("webgl2",{alpha:!0,premultipliedAlpha:!0,antialias:!1,depth:!1,stencil:!1});if(!e)throw new Error("WebGL2 is not available");const a=e;let n=0,o=0,s,r=new Float32Array(0),l=!1;function c(){const w=(B,H)=>{const Y=a.createShader(B);return a.shaderSource(Y,H),a.compileShader(Y),Y},_=w(a.VERTEX_SHADER,Hu),k=w(a.FRAGMENT_SHADER,qu),P=a.createProgram();if(a.attachShader(P,_),a.attachShader(P,k),a.bindAttribLocation(P,0,"aPos"),a.bindAttribLocation(P,1,"aUv"),a.linkProgram(P),!a.getProgramParameter(P,a.LINK_STATUS)){if(a.isContextLost())return!1;for(const B of[_,k])a.getShaderParameter(B,a.COMPILE_STATUS)||console.warn("[liquid-glass] control shader failed to compile",a.getShaderInfoLog(B));throw new Error("The glass shader did not link")}a.useProgram(P),a.bindBuffer(a.ARRAY_BUFFER,a.createBuffer()),a.bufferData(a.ARRAY_BUFFER,ju,a.STATIC_DRAW),a.enableVertexAttribArray(0),a.vertexAttribPointer(0,2,a.FLOAT,!1,16,0),a.enableVertexAttribArray(1),a.vertexAttribPointer(1,2,a.FLOAT,!1,16,8);const D=a.getUniformBlockIndex(P,"Lens");a.uniformBlockBinding(P,D,0);const oe=a.getActiveUniforms(P,a.getUniformIndices(P,[...Xn]),a.UNIFORM_OFFSET);return s=Object.fromEntries(Xn.map((B,H)=>[B,oe[H]/4])),r=new Float32Array(a.getActiveUniformBlockParameter(P,D,a.UNIFORM_BLOCK_DATA_SIZE)/4),a.bindBufferBase(a.UNIFORM_BUFFER,0,a.createBuffer()),a.bufferData(a.UNIFORM_BUFFER,r.byteLength,a.DYNAMIC_DRAW),a.uniform1i(a.getUniformLocation(P,"uBack"),0),a.uniform1i(a.getUniformLocation(P,"uFront"),1),a.disable(a.BLEND),a.disable(a.DEPTH_TEST),a.pixelStorei(a.UNPACK_FLIP_Y_WEBGL,!0),a.pixelStorei(a.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!0),a.pixelStorei(a.UNPACK_COLORSPACE_CONVERSION_WEBGL,a.NONE),!0}l=c();function i(w,_,k,P){return a.activeTexture(a.TEXTURE0+_),w?a.bindTexture(a.TEXTURE_2D,w):(w=a.createTexture(),a.bindTexture(a.TEXTURE_2D,w),a.texParameteri(a.TEXTURE_2D,a.TEXTURE_WRAP_S,a.CLAMP_TO_EDGE),a.texParameteri(a.TEXTURE_2D,a.TEXTURE_WRAP_T,a.CLAMP_TO_EDGE),a.texParameteri(a.TEXTURE_2D,a.TEXTURE_MAG_FILTER,a.LINEAR),a.texParameteri(a.TEXTURE_2D,a.TEXTURE_MIN_FILTER,P?a.LINEAR_MIPMAP_LINEAR:a.LINEAR)),a.texImage2D(a.TEXTURE_2D,0,a.RGBA8,a.RGBA,a.UNSIGNED_BYTE,k),P&&a.generateMipmap(a.TEXTURE_2D),w}const d=new Set,f=window.matchMedia("(prefers-reduced-motion: reduce)");let m=0;const g=()=>{m||(m=requestAnimationFrame(pe))};t.addEventListener("webglcontextlost",w=>{w.preventDefault(),l=!1}),t.addEventListener("webglcontextrestored",()=>{for(const w of d)w.bgTex=w.fgTex=null,w.dirty=!0;n=t.width,o=t.height,l=c(),g()});const M=new IntersectionObserver(w=>{for(const _ of w)for(const k of d)k.canvas===_.target&&(k.visible=_.isIntersecting,k.visible&&(k.dirty=!0));g()}),N=()=>{d.forEach(w=>w.dirty=!0),g()};new MutationObserver(N).observe(document.documentElement,{attributes:!0,attributeFilter:["data-theme"],subtree:!0}),new MutationObserver(N).observe(document.documentElement,{attributes:!0,attributeFilter:["class"]});function R(w,_){const k=Math.min(window.devicePixelRatio||1,2),P=Math.max(2,Math.round(_.width*k)),D=Math.max(2,Math.round(_.height*k));if(!(P===w.devW&&D===w.devH&&k===w.dpr)){w.devW=P,w.devH=D,w.dpr=k,w.canvas.width=P,w.canvas.height=D;for(const oe of[w.bgCanvas,w.fgCanvas])oe.width=P,oe.height=D}}const E={x:0,y:0,active:!1,moved:!1,mix:0};window.addEventListener("pointermove",w=>{E.x=w.clientX,E.y=w.clientY,E.active=!0,E.moved=!0,g()},{passive:!0}),window.addEventListener("scroll",()=>{E.moved=!0,g()},{passive:!0,capture:!0}),document.documentElement.addEventListener("pointerleave",()=>{E.active=!1,E.moved=!0,g()});for(const w of["pointerdown","pointerup","pointercancel","pointerout"])window.addEventListener(w,g,{passive:!0,capture:!0});const b={x:0,y:0,over:null,id:-1};window.addEventListener("pointermove",w=>{w.pointerId===b.id&&(b.x=w.clientX,b.y=w.clientY,b.over=w.target)},{passive:!0,capture:!0}),window.addEventListener("pointerdown",w=>{w.button!==0||no.has(w)||(b.x=w.clientX,b.y=w.clientY,b.over=w.target,b.id=w.pointerId)},{passive:!0,capture:!0});const x=w=>{if(w.pointerId===b.id){b.id=-1;for(const _ of d)_.light.press=!1}};window.addEventListener("pointerup",x,{passive:!0,capture:!0}),window.addEventListener("pointercancel",x,{passive:!0,capture:!0});const F=w=>{if(w.key!==" "&&w.key!=="Enter")return;const _=w.type==="keydown";if(_&&w.repeat)return;const k=document.activeElement;for(const P of d){const D=P.canvas.parentElement,oe=_&&!!k&&!!D&&(D.contains(k)||k.contains(D));oe&&!P.light.key&&!P.light.press&&(P.light.x=P.light.y=0),P.light.key=oe}g()};window.addEventListener("keydown",F,!0),window.addEventListener("keyup",F,!0),window.addEventListener("focusout",()=>{for(const w of d)w.light.key=!1;g()},!0);function v(w,_,k,P){const D=w.light,oe=w.u.light;if(w.lensHx>0&&b.id!==-1&&!D.press){const Ye=w.canvas.getBoundingClientRect(),Je=Ye.left+w.lensX*_.unit,xe=Ye.top+w.lensY*_.unit,Fe=w.canvas.parentElement;Math.abs(b.x-Je)<=w.lensHx*_.unit&&Math.abs(b.y-xe)<=w.lensHy*_.unit&&!!Fe&&b.over instanceof Node&&Fe.contains(b.over)&&!Fe.matches(':disabled, [data-disabled], [aria-disabled="true"]')&&(D.press=!0,D.x=b.x-Je,D.y=b.y-xe)}const B=D.press||D.key,H=B?ia.press:0;let Y=!1;P?(D.glow.x=H,D.glow.v=0):Y=pt(D.glow,H,B?{omega:2*Math.PI/Math.max(ia.rise,.01),zeta:Math.min(1,Math.max(.05,1-ia.riseBounce))}:{omega:2*Math.PI/Math.max(ia.fade,.01),zeta:1},k);const q=Math.min(1,Math.max(0,D.glow.x)),Ge=Hn(w.canvas)==="dark"?ia.strengthDark:ia.strength,Me=Math.min(Math.max(ia.sizeMin,ia.sizeMax),Math.max(ia.sizeMin,ia.size*2*Math.max(w.lensHx,w.lensHy)*_.unit)),se=q>0?[D.x/_.unit,D.y/_.unit,Me/_.unit,q*Math.min(1,Math.max(0,Ge))]:[0,0,1,0],Ie=se[0]!==oe[0]||se[1]!==oe[1]||se[2]!==oe[2]||se[3]!==oe[3];if(Ie)for(let Ye=0;Ye<4;Ye++)oe[Ye]=se[Ye];return{changed:Ie,moving:Y}}function $(w,_){const k=w.canvas.getBoundingClientRect(),P=E.x-(k.left+w.lensX*_.unit),D=E.y-(k.top+w.lensY*_.unit),B=Math.hypot(P,D)>.5?Math.round(Math.atan2(D,P)*(360/Math.PI)):w.aim,H=_.cursorLight?E.mix:0,Y=H===w.u.lightMix&&(H===0||B===w.aim);return B!==w.aim&&(w.aim=B,w.u.lightDir[0]=Math.cos(B*Math.PI/360),w.u.lightDir[1]=Math.sin(B*Math.PI/360)),w.u.lightMix=H,!Y}function K(w){if(!l||!w.bgTex||!w.fgTex)return;(n<w.devW||o<w.devH)&&(n=t.width=Math.max(n,w.devW),o=t.height=Math.max(o,w.devH)),a.viewport(0,o-w.devH,w.devW,w.devH),a.activeTexture(a.TEXTURE0),a.bindTexture(a.TEXTURE_2D,w.bgTex),a.activeTexture(a.TEXTURE1),a.bindTexture(a.TEXTURE_2D,w.fgTex);const _=w.u;r.set(_.size,s.uSize),r[s.uUnit]=_.unit,r[s.uDevicePx]=_.devicePx,r[s.uBlurShift]=_.blurShift,r.set(_.center,s.uCenter),r.set(_.half,s.uHalf),r[s.uRadius]=_.radius,r[s.uBevel]=_.bevel,r[s.uRefract]=_.refract,r[s.uMag]=_.mag,r[s.uDisp]=_.disp,r[s.uBlurC]=_.blurC,r[s.uBlurE]=_.blurE,r[s.uFrost]=_.frost,r[s.uRim]=_.rim,r[s.uCaustic]=_.caustic,r[s.uInner]=_.inner,r[s.uTopRefl]=_.topRefl,r[s.uShOp]=_.shOp,r[s.uShSoft]=_.shSoft,r[s.uShOff]=_.shOff,r.set(_.stretch,s.uStretch),r.set(_.shift,s.uShift),r.set(_.frostCenter,s.uFrostCenter),r.set(_.frostEdge,s.uFrostEdge),r.set(_.surface,s.uSurface),r[s.uLensOn]=_.lensOn,r.set(_.lightDir,s.uLightDir),r[s.uLightMix]=_.lightMix,r.set(_.light,s.uLight),r[s.uFgHide]=_.fgHide,a.bufferSubData(a.UNIFORM_BUFFER,0,r),a.drawArrays(a.TRIANGLES,0,6),w.ctx.clearRect(0,0,w.devW,w.devH),w.ctx.drawImage(t,0,0,w.devW,w.devH,0,0,w.devW,w.devH)}function de(w,_){const k=performance.now(),P=w.spec();R(w,P);const D=Hn(w.canvas),oe=Uu[D],B=w.bgCanvas.getContext("2d"),H=w.fgCanvas.getContext("2d");for(const Ge of[B,H])Ge.setTransform(1,0,0,1,0,0),Ge.clearRect(0,0,w.devW,w.devH),Ge.setTransform(w.dpr,0,0,w.dpr,0,0);const Y=P.draw(B,H,oe,D);l&&(w.bgTex=i(w.bgTex,0,w.bgCanvas,!0),w.fgTex=i(w.fgTex,1,w.fgCanvas,!1));const q=w.u;q.size[0]=w.devW,q.size[1]=w.devH,q.unit=P.unit*w.dpr,q.devicePx=1/(P.unit*w.dpr),q.blurShift=Math.log2(Math.max(P.unit*w.dpr/Gu,.001)),q.center[0]=Y.x,q.center[1]=Y.y,q.half[0]=Math.max(Y.hx,.5),q.half[1]=Math.max(Y.hy,.5),q.radius=Math.max(0,Math.min(Y.radius,Math.min(Y.hx,Y.hy)-.5)),q.bevel=Math.max(Y.bevel,1),q.refract=Y.refract,q.mag=Y.mag,q.disp=Y.disp,q.blurC=Y.blurCenter,q.blurE=Y.blurEdge,q.frost=Y.frost,q.rim=Y.rim,q.caustic=Y.caustic,q.inner=Y.inner,q.topRefl=Y.topRefl,q.shOp=Y.shadowOpacity,q.shSoft=Y.shadowSoftness,q.shOff=Y.shadowOffset,q.stretch[0]=Y.stretchX,q.stretch[1]=Y.stretchY,q.shift[0]=Y.shiftX,q.shift[1]=0,Ps(q.frostCenter,Y.frostCenter??oe.frostCenter),Ps(q.frostEdge,Y.frostEdge??oe.frostEdge),(_||!w.surface)&&(w.surface=getComputedStyle(w.canvas).getPropertyValue("--glass-surface").trim()||oe.surface),Ps(q.surface,w.surface.startsWith("#")?w.surface:oe.surface),q.lensOn=Y.visible===!1?0:1,q.fgHide=P.fgUnderLens??0,w.lensX=Y.x,w.lensY=Y.y,w.lensHx=Y.visible===!1?0:Y.hx*Y.stretchX,w.lensHy=Y.visible===!1?0:Y.hy*Y.stretchY,$(w,P),K(w),w.renders++,w.renderMs+=performance.now()-k}let ne=0;function pe(w){m=0;const _=ne?Math.min((w-ne)/1e3,1/30):1/60;ne=w;const k=E.active?1:0,P=E.mix;E.mix=f.matches?k:E.mix+(k-E.mix)*Math.min(1,_*6),Math.abs(E.mix-k)<.002&&(E.mix=k);const D=E.moved||E.mix!==P;E.moved=!1;let oe=E.mix!==k;for(const B of d){const H=B.spec(),Y=H.step?.(_,f.matches)??!1;if(Y&&(oe=!0),!B.visible)continue;const q=v(B,H,_,f.matches);if(q.moving&&(oe=!0),Y||B.dirty||H.alwaysRender){const Ge=B.dirty;B.dirty=!1,de(B,Ge),H.alwaysRender&&(oe=!0)}else if(D&&B.devW>0){const Ge=B.spec();(Ge.cursorLight&&$(B,Ge)||q.changed)&&K(B)}else q.changed&&B.devW>0&&K(B)}oe?m=requestAnimationFrame(pe):ne=0}return g(),{async createView(w,_){const k={canvas:w,ctx:w.getContext("2d",{willReadFrequently:!1}),spec:_,bgCanvas:jn(),fgCanvas:jn(),bgTex:null,fgTex:null,u:Xu(),devW:0,devH:0,dpr:0,dirty:!0,visible:!0,surface:"",lensX:0,lensY:0,aim:9999,lensHx:0,lensHy:0,light:{glow:{x:0,v:0},x:0,y:0,press:!1,key:!1},renders:0,renderMs:0};return d.add(k),M.observe(w),R(k,_()),g(),{invalidate:()=>{k.dirty=!0,g()},stats:()=>({renders:k.renders,ms:k.renderMs}),dispose:()=>{d.delete(k),M.unobserve(w),a.deleteTexture(k.bgTex),a.deleteTexture(k.fgTex)}}}}}let qn=null;function Vu(){return qn??=Yu(),qn}const Ku=Object.freeze(Object.defineProperty({__proto__:null,getGlassRuntime:Vu},Symbol.toStringTag,{value:"Module"}));export{fd as C,od as G,nd as S,rd as a,id as b,cd as c,ud as d,dd as e,hd as f,ld as g,ed as h,xn as i,qc as j,td as k,ad as l,Qu as m,pd as n,md as o,gd as p,xd as q,vd as r,Is as s,sd as t};
