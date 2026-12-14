import{j as g,r as N,a as qn}from"./react-DxdQDRP7.js";import{B as $r,S as Ir,a as Or,T as Ur,b as Wr,c as jr,d as Gr,e as Xr,t as Ks,f as Hr,g as qr,h as Yr,i as Yn,j as Vr,_ as Kr,k as Zr,D as Jr,l as Qr,m as ei,n as ti,o as ai,p as oi,A as si,q as ni,r as ri,s as ii,u as li,v as ci,w as ui,x as di,y as hi,I as fi,z as pi,C as mi,E as gi,F as xi,G as vi,H as bi,J as wi,K as yi,L as Mi,M as Ei,N as Zs,O as Ti,P as Si,Q as Ri}from"./uisdk-oMokKqDD.js";const ki=["TopLeft","TopRight","BottomRight","BottomLeft"];function Ci(t,e,a){const n=t.borderRadius;if(n&&!n.includes("%")&&!n.includes(" ")&&!n.includes("/"))return Math.min(parseFloat(n)||0,e/2,a/2);const o=t.borderTopLeftRadius;return!o.includes("%")&&!o.includes(" ")&&o===t.borderTopRightRadius&&o===t.borderBottomRightRadius&&o===t.borderBottomLeftRadius?Math.min(parseFloat(o)||0,e/2,a/2):ki.map(s=>{const[r="0",c=r]=t[`border${s}Radius`].split(" ");return{x:Math.max(0,no(r,e)),y:Math.max(0,no(c,a))}})}const Vn=t=>typeof t=="number"?t>0:t.some(e=>e.x>0&&e.y>0),Ai=(t,e)=>typeof t=="number"?Math.max(0,t-e):t.map(a=>({x:Math.max(0,a.x-e),y:Math.max(0,a.y-e)})),Fo=t=>!!t&&t!=="transparent"&&!/rgba\(.*,\s*0\)$/.test(t)&&!/\/\s*0\)$/.test(t);function Oa(t,e){const a=[];let n=0,o=0;for(let s=0;s<t.length;s++){const r=t[s];r==="("?n++:r===")"?n--:r===e&&n===0&&(a.push(t.slice(o,s)),o=s+1)}return a.push(t.slice(o)),a.map(s=>s.trim()).filter(Boolean)}const no=(t,e)=>t.endsWith("%")?e*parseFloat(t)/100:parseFloat(t)||0;function io(t,e){if(!t)return e/2;const a=/^calc\(([-\d.]+)% ([+-]) ([\d.]+)px\)$/.exec(t);return a?e*Number(a[1])/100+(a[2]==="-"?-1:1)*Number(a[3]):/^-?[\d.]/.test(t)?no(t,e):t==="left"||t==="top"?0:t==="right"||t==="bottom"?e:e/2}function _s(t,e,a){let[n,o,s,r]=Oa(t," ");return r?[n==="right"?e-io(o,e):io(o,e),s==="bottom"?a-io(r,a):io(r,a)]:((n==="top"||n==="bottom"||o==="left"||o==="right")&&([n,o]=[o,n]),[io(n,e),io(o,a)])}const Js=new WeakMap;function go(t,e=""){const a=Js.get(t);if(a&&a.key===e)return a.ok;let n=!1;try{const o=document.createElement("canvas");o.width=o.height=1;const s=o.getContext("2d",{willReadFrequently:!0});s&&(s.drawImage(t,0,0,1,1),s.getImageData(0,0,1,1),n=!0)}catch{}return Js.set(t,{key:e,ok:n}),n}const cs=new WeakMap;function Ds(t,e){if(t.complete)return t.naturalWidth>0;if(!e)return!1;let a=cs.get(t);if(!a){const n=a=new Set;cs.set(t,n),t.addEventListener("load",()=>{cs.delete(t),n.forEach(o=>o())},{once:!0})}return a.add(e),!1}const Fi=t=>{try{const e=new URL(t,location.href);return e.protocol==="data:"||e.protocol==="blob:"||e.origin===location.origin}catch{return!1}},$o=new Map;function Kn(t){let e=$o.get(t);return e||($o.size>200&&$o.clear(),e=new Image,Fi(t)||(e.crossOrigin="anonymous"),e.decoding="async",e.src=t,$o.set(t,e)),e}function Qs(t,e,a,n,o,s,r){const c=r.objectFit;let u=o.w,i=o.h;if(c!=="fill"){const x=Math.min(o.w/a,o.h/n),y=c==="cover"?Math.max(o.w/a,o.h/n):c==="none"?1:c==="scale-down"?Math.min(1,x):x;u=a*y,i=n*y}const[d,p]=_s(r.objectPosition,o.w-u,o.h-i),m=Vn(s)||u>o.w+.5||i>o.h+.5;m&&(t.save(),t.beginPath(),t.roundRect(o.x,o.y,o.w,o.h,s),t.clip()),t.drawImage(e,o.x+d,o.y+p,u,i),m&&t.restore()}const en=new WeakMap;let tn=!1;function Li(t,e,a,n,o,s){if(tn)return;const r=`${a}|${s}|${Math.round(n.w)}x${Math.round(n.h)}`;let c=en.get(e);if(!c||c.key!==r){const u=e.cloneNode(!0),i=[e,...e.querySelectorAll("*")],d=[u,...u.querySelectorAll("*")];i.forEach((m,x)=>{const y=getComputedStyle(m),$=d[x];$.removeAttribute("class"),$.style.fill=y.fill,$.style.stroke=y.stroke,$.style.animation="none"}),u.setAttribute("xmlns","http://www.w3.org/2000/svg"),u.setAttribute("width",String(n.w)),u.setAttribute("height",String(n.h)),u.style.color=a;const p=new Image;p.src=`data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(u))}`,c={key:r,image:p},en.set(e,c)}Ds(c.image,o)&&(go(c.image)?t.drawImage(c.image,n.x,n.y,n.w,n.h):tn=!0)}function an(t,e){const a=[];for(const n of t){const o=Oa(n," "),s=[];for(;o.length&&/^-?[\d.]+(%|px)$/.test(o[o.length-1]);)s.unshift(o.pop());if(!o.length)continue;const r=o.join(" ").replace(/currentcolor/gi,e);s.length||a.push({color:r,at:null,px:!1});for(const c of s)a.push({color:r,at:parseFloat(c),px:c.endsWith("px")})}return a.length>1?a:null}function Zn(t,e){const a=/^url\((['"]?)(.*)\1\)$/.exec(t);if(a)return{kind:"url",src:a[2]};const n=/^(repeating-)?(linear|radial)-gradient\(([\s\S]*)\)$/.exec(t);if(!n)return null;const o=!!n[1],s=Oa(n[3],","),r=s[0]??"",c=r.replace(/\bin\s+[\w-]+(\s+\w+\s+hue)?/i,"").trim(),u=c===""&&r!=="";if(n[2]==="linear"){let y=Math.PI,$="",R=u;if(/^to\s/.test(c)){const v=/top/.test(c)?"t":/bottom/.test(c)?"b":"",T=/left/.test(c)?"l":/right/.test(c)?"r":"";v&&T?$=v+T:y={t:0,r:Math.PI/2,b:Math.PI,l:Math.PI*1.5}[v||T]??Math.PI,R=!0}else if(/^-?[\d.]+(deg|grad|rad|turn)$/.test(c)){const v=parseFloat(c);y=c.endsWith("turn")?v*Math.PI*2:c.endsWith("grad")?v*Math.PI/200:c.endsWith("rad")?v:v*Math.PI/180,R=!0}const E=an(R?s.slice(1):s,e);return E&&{kind:"linear",repeating:o,stops:E,angle:y,corner:$}}const i=u||/^(circle|ellipse|closest-|farthest-|at\s|-?[\d.]+(px|%))/.test(c),[d="",p="center"]=i?c.split(/\s*\bat\s+/):[],m=d.match(/-?[\d.]+(px|%)/g)??[],x=an(i?s.slice(1):s,e);return x&&{kind:"radial",repeating:o,stops:x,circle:/circle/.test(d)||m.length===1,extent:/(closest|farthest)-(side|corner)/.exec(d)?.[0]??"farthest-corner",size:m,at:p}}const Io=new Map;function Pi(t){const e=t.backgroundImage,a=/currentcolor/i.test(e)?`${e}|${t.color}`:e;let n=Io.get(a);return n||(Io.size>300&&Io.clear(),n=Oa(e,",").map(o=>Zn(o,t.color)),Io.set(a,n)),n}function on(t){const e=/^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)/.exec(t);if(e)return`rgba(${e[1]}, ${e[2]}, ${e[3]}, 0)`;const a=/^([a-z-]+\([^/)]+?)\s*(\/[^)]*)?\)$/.exec(t);return a?`${a[1]} / 0)`:t}function sn(t,e,a,n=1){const o=t.map(d=>d.at===null?null:d.px?d.at/Math.max(e,1e-6):d.at/100);o[0]===null&&(o[0]=0),o[o.length-1]===null&&(o[o.length-1]=1);for(let d=1;d<o.length;d++){if(o[d]===null){let p=d;for(;o[p]===null;)p++;const m=o[d-1],x=Math.max(o[p],m);for(let y=d;y<p;y++)o[y]=m+(x-m)*(y-d+1)/(p-d+1)}o[d]=Math.max(o[d],o[d-1])}let s=[];t.forEach((d,p)=>{const m=o[p],x=t[p-1],y=t[p+1],$=!Fo(d.color),R=$&&!!x&&Fo(x.color),E=$&&!!y&&Fo(y.color);R&&s.push([m,on(x.color)]),E&&s.push([m,on(y.color)]),!R&&!E&&s.push([m,d.color])});let r=s[0][0],c=s[s.length-1][0];const u=c-r;if(a&&u>1e-4){const d=Math.floor(-r/u),p=Math.ceil((n-r)/u)-d;if(p>200)return null;const m=s;s=[];for(let x=d;x<d+p;x++)for(const[y,$]of m)s.push([y+x*u,$]);r+=d*u,c=r+p*u}const i=Math.max(c-r,.02/Math.max(e,1e-6));return{from:r,to:r+i,stops:s.map(([d,p])=>[Math.min(1,Math.max(0,(d-r)/i)),p])}}function Jn(t,e,a,n){if(e.kind==="linear"){let y=e.angle;if(e.corner){const U=Math.atan2(n,a);y={tr:U,br:Math.PI-U,bl:Math.PI+U,tl:-U}[e.corner]??U}const $=Math.sin(y),R=Math.cos(y),E=Math.abs(a*$)+Math.abs(n*R),v=sn(e.stops,E,e.repeating);if(!v)return;const T=U=>a/2+$*E*(U-.5),B=U=>n/2-R*E*(U-.5),b=t.createLinearGradient(T(v.from),B(v.from),T(v.to),B(v.to));for(const[U,V]of v.stops)b.addColorStop(U,V);t.fillStyle=b,t.fillRect(0,0,a,n);return}const[o,s]=_s(e.at,a,n),r=[Math.abs(o),Math.abs(a-o)],c=[Math.abs(s),Math.abs(n-s)],u=e.extent.startsWith("closest")?Math.min:Math.max;let i=u(...r),d=u(...c);if(e.size.length?(i=no(e.size[0],a),d=e.size[1]?no(e.size[1],n):i):e.circle?i=d=e.extent.endsWith("corner")?Math.hypot(i,d):u(i,d):e.extent.endsWith("corner")&&(i*=Math.SQRT2,d*=Math.SQRT2),i<.01||d<.01)return;const p=sn(e.stops,i,e.repeating,Math.hypot(Math.max(...r)/i,Math.max(...c)/d));if(!p)return;const m=Math.max(0,i*p.from),x=t.createRadialGradient(0,0,m,0,0,Math.max(i*p.to,m+.001));for(const[y,$]of p.stops)x.addColorStop(y,$);t.save(),t.translate(o,s),t.scale(1,d/i),t.fillStyle=x,t.fillRect(-o,-s*i/d,a,n*i/d),t.restore()}function Bi(t,e,a,n,o){const s=Pi(e),r=Oa(e.backgroundSize,","),c=Oa(e.backgroundPosition,","),u=Oa(e.backgroundRepeat,",");for(let i=s.length-1;i>=0;i--){const d=s[i];if(!d)continue;let p=null,m=a.w,x=a.h;if(d.kind==="url"){if(p=Kn(d.src),!Ds(p,o)||!go(p))continue;m=p.naturalWidth,x=p.naturalHeight}const y=r[i%r.length]??"auto";if(y==="cover"||y==="contain"){const D=(y==="cover"?Math.max:Math.min)(a.w/m,a.h/x);m*=D,x*=D}else{const[D="auto",k="auto"]=Oa(y," "),F=m/x;D!=="auto"&&(m=no(D,a.w)),k!=="auto"&&(x=no(k,a.h)),p&&D!=="auto"&&k==="auto"&&(x=m/F),p&&D==="auto"&&k!=="auto"&&(m=x*F)}if(!(m>=.5&&x>=.5))continue;const[$,R]=_s(c[i%c.length]??"0% 0%",a.w-m,a.h-x),E=u[i%u.length]??"repeat",[v,T=v]=E.split(" "),B=E!=="repeat-y"&&v!=="no-repeat",b=E!=="repeat-x"&&T!=="no-repeat",U=a.x+$,V=a.y+R,de=B?Math.floor((n.x-U)/m):0,ne=B?Math.floor((n.x+n.w-U-.01)/m):0,le=b?Math.floor((n.y-V)/x):0,w=b?Math.floor((n.y+n.h-V-.01)/x):0;if(!((ne-de+1)*(w-le+1)>400))try{for(let D=le;D<=w;D++)for(let k=de;k<=ne;k++)t.save(),t.translate(U+k*m,V+D*x),p?t.drawImage(p,0,0,m,x):Jn(t,d,m,x),t.restore()}catch{t.restore()}}}function _i(t,e,a,n,o,s,r,c){const u=e.textContent??"";let i=u.replace(/\s+/g," ").trim();if(!i)return;c.selectNodeContents(e);const d=[...c.getClientRects()].filter(T=>T.width>.5);if(!d.some(r))return;const p=a.textTransform;p==="uppercase"?i=i.toLocaleUpperCase(s):p==="lowercase"?i=i.toLocaleLowerCase(s):p==="capitalize"&&(i=i.replace(/(^|\s)(\S)/g,(T,B,b)=>B+b.toUpperCase()));const m=a.direction==="rtl";t.font=`${a.fontStyle} ${a.fontWeight} ${a.fontSize} ${a.fontFamily}`,"letterSpacing"in t&&(t.letterSpacing=a.letterSpacing==="normal"?"0px":a.letterSpacing),t.direction=m?"rtl":"ltr",t.textAlign="left",t.fillStyle=a.color,t.textBaseline="alphabetic";const x=t.measureText("Hgİş"),y=x.fontBoundingBoxAscent,$=x.fontBoundingBoxDescent,R=t.measureText(" ").width,E=i.split(" ");let v=0;d.forEach((T,B)=>{let b="";if(B===d.length-1)b=E.slice(v).join(" ");else for(;v<E.length;){const de=b?`${b} ${E[v]}`:E[v];if(b&&t.measureText(de).width>T.width+1)break;b=de,v++}if(!b||!r(T))return;const U=B===0&&!m&&/^\s/.test(u)&&T.width-t.measureText(b).width>R*.5?R:0,V=T.top-o+(T.height-(y+$))/2+y;t.fillText(b,T.left-n+U,V)})}let Ia;function Di(t,e,a,n){const o=t.getTransform(),s=o.a,r=o.d,c=Math.max(0,Math.floor(e.x*s+o.e)),u=Math.max(0,Math.floor(e.y*r+o.f)),i=Math.min(t.canvas.width,Math.ceil((e.x+e.w)*s+o.e))-c,d=Math.min(t.canvas.height,Math.ceil((e.y+e.h)*r+o.f))-u;if(i<1||d<1)return;const p=Math.ceil(n*s*3);Ia??=document.createElement("canvas"),Ia.width=i+2*p,Ia.height=d+2*p;const m=Ia.getContext("2d");m&&(m.imageSmoothingEnabled=!1,m.drawImage(t.canvas,c,u,i,d,p,p,i,d),m.drawImage(Ia,p,p,1,d,0,p,p,d),m.drawImage(Ia,p+i-1,p,1,d,p+i,p,p,d),m.drawImage(Ia,0,p,i+2*p,1,0,0,i+2*p,p),m.drawImage(Ia,0,p+d-1,i+2*p,1,0,p+d,i+2*p,p),t.save(),t.beginPath(),t.roundRect(e.x,e.y,e.w,e.h,a),t.clip(),t.setTransform(1,0,0,1,0,0),t.globalAlpha=1,t.clearRect(c,u,i,d),t.filter=`blur(${n*s}px)`,t.drawImage(Ia,c-p,u-p),t.restore())}function zi(t,e){const a=t.maskImage||t.webkitMaskImage;if(!a||a==="none"||!a.includes("gradient(")||Oa(a,",").length!==1)return null;const n=t.maskSize||"auto",o=t.maskPosition||"0% 0%";if(n!=="auto"&&n!=="auto auto"||!/^(0%|0px) (0%|0px)$/.test(o))return null;const r=/gradient\(\s*(to\s+(left|right)\s*,|(90|270|-90)deg)/.test(a)?e.w:e.h,c=a.replace(/calc\(\s*(-?[\d.]+)%\s*([+-])\s*([\d.]+)px\s*\)/g,(i,d,p,m)=>`${r*Number(d)/100+(p==="-"?-1:1)*Number(m)}px`);if(c.includes("calc("))return null;const u=Zn(c,t.color);return u&&u.kind!=="url"?u:null}const Ni=[];let us=0;function $i(t,e,a,n){const o=t.getTransform(),s=Math.max(0,Math.floor(e.x*o.a+o.e)),r=Math.max(0,Math.floor(e.y*o.d+o.f)),c=Math.min(t.canvas.width,Math.ceil((e.x+e.w)*o.a+o.e))-s,u=Math.min(t.canvas.height,Math.ceil((e.y+e.h)*o.d+o.f))-r;if(c<1||u<1)return;const i=Ni[us]??=[document.createElement("canvas"),document.createElement("canvas")],d=i.map(x=>(x.width=c,x.height=u,x.getContext("2d"))),[p,m]=d;if(!p||!m)return void n();p.drawImage(t.canvas,s,r,c,u,0,0,c,u),t.save(),t.beginPath(),t.rect(e.x,e.y,e.w,e.h),t.clip(),us++;try{n()}finally{us--,t.restore()}m.drawImage(t.canvas,s,r,c,u,0,0,c,u);try{for(const[x,y]of[[p,"destination-out"],[m,"destination-in"]])x.globalCompositeOperation=y,x.setTransform(o.a,0,0,o.d,o.e-s+e.x*o.a,o.f-r+e.y*o.d),Jn(x,a,e.w,e.h),x.setTransform(1,0,0,1,0,0),x.globalCompositeOperation="source-over"}catch{return}t.save(),t.setTransform(1,0,0,1,0,0),t.globalAlpha=1,t.filter="none",t.clearRect(s,r,c,u),t.drawImage(i[0],s,r),t.globalCompositeOperation="lighter",t.drawImage(i[1],s,r),t.restore()}function Ii(t,e){const a=t.position!=="static",n=(a||e)&&t.zIndex!=="auto"&&parseInt(t.zIndex,10)||0;return n?[n<0?0:3,n]:[a||t.opacity!=="1"||t.transform!=="none"||t.filter!=="none"||t.isolation==="isolate"||(t.backdropFilter||"none")!=="none"?2:1,0]}function Oi(t,e){if(!t||t==="none")return null;const a=/^path\((?:[a-z-]+\s*,\s*)?["'](.*)["']\)$/s.exec(t);if(a){const $=new Path2D;return $.addPath(new Path2D(a[1]),new DOMMatrix().translate(e.x,e.y)),$}const n=/^inset\((.*)\)$/s.exec(t);if(!n)return null;const[o,s=""]=n[1].split(/\s+round\s+/),r=($,R)=>$.endsWith("%")?parseFloat($)/100*R:parseFloat($)||0,c=o.trim().split(/\s+/),u=r(c[0],e.h),i=r(c[1]??c[0],e.w),d=r(c[2]??c[0],e.h),p=r(c[3]??c[1]??c[0],e.w),m=Math.max(0,e.w-p-i),x=Math.max(0,e.h-u-d),y=new Path2D;return y.roundRect(e.x+p,e.y+u,m,x,Math.min(s?r(s.trim().split(/\s+/)[0],Math.min(m,x)):0,m/2,x/2)),y}const Ui=["Top","Right","Bottom","Left"],lo=(t,e)=>[2*t[0]-e[0],2*t[1]-e[1]],nn=t=>t.width<=0||t.height<=0||t.width<=1&&t.height<=1;let ds;function Wi(t){if(ds?.of===t)return ds.is;let e;try{e=Intl.getCanonicalLocales(t)[0]}catch{}return ds={of:t,is:e},e}function Do(t,e,a){const{origin:n,region:o,pinnedIn:s,skip:r,onStale:c,cacheKey:u=document.documentElement.className,found:i}=a,d=n.left,p=n.top,m=[],x=v=>!o||v.right>o.left&&v.left<o.right&&v.bottom>o.top&&v.top<o.bottom,y=Wi(document.documentElement.lang),$=document.createRange(),R=(v,T,B=!1,b=getComputedStyle(v),U)=>{if(r?.(v))return;const V=b.display;if(V==="none"||b.visibility==="hidden")return;const de=T*Number(b.opacity);if(de<.01)return;const ne=B||v===e?"":b.position;if(ne==="fixed"||ne==="sticky"){m.push({element:v,opacity:T}),i?.pinned.push(v);return}const le=()=>{const F=/flex|grid/.test(V),P=[];if(b.contentVisibility==="hidden")return;const te=v instanceof HTMLDetailsElement&&!v.open?v.querySelector(":scope > summary"):void 0;for(const L of v.childNodes){if(te!==void 0&&L!==te)continue;if(!(L instanceof Element)){P.push({node:L,childStyle:null,layer:1,z:0});continue}const X=getComputedStyle(L);let Y;const q=X.position;if(q!=="fixed"&&q!=="sticky"&&X.display!=="contents"&&(Y=L.getBoundingClientRect(),nn(Y)||!x(Y)))continue;const[Ne,Me]=Ii(X,F);P.push({node:L,childStyle:X,layer:Ne,z:Me,rect:Y})}P.sort((L,X)=>L.layer-X.layer||L.z-X.z);for(const{node:L,childStyle:X,rect:Y}of P)X?R(L,de,!1,X,Y):L.nodeType===Node.TEXT_NODE&&(t.globalAlpha=de,_i(t,L,b,d,p,y,x,$))};if(V==="contents"){le();return}const w=U??v.getBoundingClientRect();if(nn(w)||!x(w))return;if(i){if(B)i.touched=!0;else if(!i.loose){const F=v.style;i.loose=b.animationName!=="none"||b.backgroundImage!=="none"&&b.backgroundAttachment.includes("fixed")||!!F&&!!(F.transform||F.translate||F.rotate||F.scale)}}const D={x:w.left-d,y:w.top-p,w:w.width,h:w.height},k=Oi(b.clipPath,D);k&&(t.save(),t.clip(k));try{const F=zi(b,D);F?$i(t,D,F,()=>E(v,b,w,D,de,le)):E(v,b,w,D,de,le)}finally{k&&t.restore()}},E=(v,T,B,b,U,V)=>{let de;const ne=()=>de??=Ci(T,B.width,B.height),le=/blur\(([\d.]+)px\)/.exec(T.backdropFilter);le&&Di(t,b,ne(),Number(le[1])),t.globalAlpha=U;const w=T.backgroundClip!=="text",D=w?T.backgroundColor:"";if(w&&Fo(D)&&(t.beginPath(),t.roundRect(b.x,b.y,b.w,b.h,ne()),t.fillStyle=D,t.fill()),w&&T.backgroundImage!=="none"){const F={...b};o&&(F.x=Math.max(b.x,o.left-d),F.y=Math.max(b.y,o.top-p),F.w=Math.min(b.x+b.w,o.right-d)-F.x,F.h=Math.min(b.y+b.h,o.bottom-p)-F.y);const P=T.backgroundAttachment.includes("fixed")?{x:-d,y:-p,w:innerWidth,h:innerHeight}:b;t.save(),t.beginPath(),t.roundRect(b.x,b.y,b.w,b.h,ne()),t.clip(),Bi(t,T,P,F,c),t.restore()}if(T.borderWidth!=="0px"){const F=Ui.map(Me=>({width:parseFloat(T[`border${Me}Width`])||0,line:T[`border${Me}Style`],color:T[`border${Me}Color`]})),[P,te,L,X]=F.map(Me=>Me.width),Y=F.every(Me=>Me.width===P&&Me.line===F[0].line&&Me.color===F[0].color),q=[[b.x,b.y],[b.x+b.w,b.y],[b.x+b.w,b.y+b.h],[b.x,b.y+b.h]],Ne=[[b.x+X,b.y+P],[b.x+b.w-te,b.y+P],[b.x+b.w-te,b.y+b.h-L],[b.x+X,b.y+b.h-L]];F.forEach(({width:Me,line:se,color:Ue},Ye)=>{if(!(!(Me>0)||se==="none"||!Fo(Ue)||Y&&Ye>0)){if(t.save(),t.beginPath(),Y)t.roundRect(b.x+Me/2,b.y+Me/2,b.w-Me,b.h-Me,Ai(ne(),Me/2));else{const[Je,xe,Fe,Ce]=[q[Ye],q[(Ye+1)%4],Ne[(Ye+1)%4],Ne[Ye]];Vn(ne())&&(t.roundRect(b.x,b.y,b.w,b.h,ne()),t.clip(),t.beginPath());for(const[je,Dt]of[lo(Je,Ce),lo(xe,Fe),lo(Fe,xe),lo(Ce,Je)])t.lineTo(je,Dt);t.clip(),t.beginPath();const at=[(Je[0]+Ce[0])/2,(Je[1]+Ce[1])/2],Qe=[(xe[0]+Fe[0])/2,(xe[1]+Fe[1])/2];t.moveTo(...lo(at,Qe)),t.lineTo(...lo(Qe,at))}t.lineWidth=Me,t.strokeStyle=Ue,t.setLineDash(se==="dashed"?[4,3]:[]),t.stroke(),t.restore()}})}if(v instanceof SVGSVGElement){Li(t,v,T.color,b,c,u);return}if(v instanceof HTMLCanvasElement){v.width&&v.height&&go(v)&&t.drawImage(v,b.x,b.y,b.w,b.h);return}if(v instanceof HTMLImageElement){const F=v.currentSrc||v.src;if(!F)return;const P=v.complete&&v.naturalWidth&&go(v,F)?v:Kn(F);Ds(P,c)&&go(P,F)&&Qs(t,P,P.naturalWidth,P.naturalHeight,b,ne(),T);return}if(v instanceof HTMLVideoElement){v.readyState>=2&&v.videoWidth&&go(v,v.currentSrc)&&Qs(t,v,v.videoWidth,v.videoHeight,b,ne(),T);return}const k=v!==e&&T.overflow!=="visible"&&v!==document.body&&v!==document.documentElement;k&&(t.save(),t.beginPath(),t.roundRect(b.x,b.y,b.w,b.h,ne()),t.clip()),V(),k&&t.restore()};R(e,1);for(let v=0;v<m.length;v++){if(s){const T=m[v].element.getBoundingClientRect();if(!(T.right>s.left&&T.left<s.right&&T.bottom>s.top&&T.top<s.bottom))continue}R(m[v].element,m[v].opacity,!0)}t.globalAlpha=1}function zs(t,e,a,n,o){Do(t,e,{...o,origin:a,region:{left:a.left-n,top:a.top-n,right:a.left+a.width+n,bottom:a.top+a.height+n}})}function pt(t,e,{omega:a,zeta:n},o){const s=t.x-e;if(n>.9995){const u=t.v+a*s,i=Math.exp(-a*o);t.x=e+(s+u*o)*i,t.v=(t.v-a*u*o)*i}else{const u=a*Math.sqrt(1-n*n),i=(t.v+n*a*s)/u,d=Math.exp(-n*a*o),p=Math.cos(u*o),m=Math.sin(u*o),x=(s*p+i*m)*d;t.x=e+x,t.v=d*u*(i*p-s*m)-n*a*x}const r=Math.max(1,Math.abs(e)),c=Math.abs(t.x-e)<5e-4*r&&Math.abs(t.v)<.005*r;return c&&(t.x=e,t.v=0),!c}const xo={amount:3.55,stack:3,select:.45,selectReach:1.6,selectSpread:1.2,selectLeave:.5,reach:1.65,spread:3,hold:.2,riseSpeed:60,fadeSpeed:5.5,spreadSpeed:5,cover:.9,coverUntil:.1,coverFadeSpeed:10,halo:.35},vt={line:1,band:.7,depth:.58,fall:1,soft:1,gain:1.8,dim:.65,under:.08,underFull:.24,reach:.55,reachMin:24,reachMax:96,near:.25,mid:.35,far:.4,bounce:.6,tint:1,fade:600},Qo={...xo,reach:.7,spread:.7,riseSpeed:24,coverUntil:.5},ji={hold:.05,riseSpeed:90,fadeSpeed:11,spreadSpeed:10},Fs={...xo,stack:3.5,hold:.5},Gi={...Qo,stack:Fs.stack,hold:Fs.hold},ra={strength:.3,strengthDark:.16,press:1,size:.9,sizeMin:36,sizeMax:180,rise:.24,riseBounce:.2,fade:.42},ua={press:{omega:16,zeta:.6},hoverX:{omega:17,zeta:.42},hoverY:{omega:12,zeta:.34},dropletOut:{omega:5,zeta:.72},dropletIn:{omega:13,zeta:.7},budBody:{omega:9,zeta:.6},budOut:{omega:10.8,zeta:.75},budIn:{omega:31.46,zeta:1},slide:{omega:14,zeta:.75},drag:{omega:40,zeta:.999}},Gt={smallUntil:72,smallReach:4,smallReachPerPx:.15,reach:3,reachPerPx:.04,reachMax:10,resistance:.55,follow:.18,followPerPx:5e-4,release:.5,releaseBounce:.42,stretch:.5,stretchPerSpeed:7e-5,stretchPerDrift:5e-5,smallStretchMax:.2,stretchMax:.12,driftIn:12,driftOut:10},Xa={on:!0,reach:1.2,reachMin:2,reachMax:6,light:.07,lightFade:1};function Qn(t){return Math.min(Math.max(Xa.reach*t,Xa.reachMin),Math.max(Xa.reachMin,Xa.reachMax))}const Da={wait:.117,lead:.05,stagger:.02,from:.5,seed:.35,grown:.55,grownStep:.05,overshoot:.06,softness:.26},so=new WeakSet,So={stretch:{open:2.12,close:1.12},morph:{open:3.4,close:2.08},menu:{open:.4,close:.27}};let Xi="default";const Hi=t=>t??Xi,er=`[data-glass-tempo=quick]{--glass-swap-time:.25s;--glass-swap-ease:cubic-bezier(0.23,1,0.32,1);--glass-letter-time:.25s;--glass-letter-ease:cubic-bezier(0.23,1,0.32,1)}
[data-glass-tempo=default]{--glass-swap-time:.38s;--glass-swap-ease:cubic-bezier(.2,.8,.2,1);--glass-letter-time:.4s;--glass-letter-ease:ease-out}`;function rn(t,e,a=.55){return e>0?Math.sign(t)*e*(1-1/(Math.abs(t)*a/e+1)):0}const qi={weight:6,openSpeed:11,openDamping:1,closeSpeed:26,detachAt:.1,snapSpeed:5.6,neckSoftness:50,neckPull:11,kick:6,recoilSpeed:4,recoilDamping:1,triggerJolt:0,panelJolt:0,triggerSag:6,itemsAt:.85,itemsGap:.06,itemsFade:.22,smallNeckSoftness:14,smallEdgeFade:1,smallEdgeReach:.5,smallNeck:.6,smallNeckWide:1.2},st={openSpeed:30,openDamping:1,crossSpeed:16,crossDamping:.58,pinch:0,calmSpeed:12,closePace:1.7,labelOut:.02,contentFade:.75,labelBlur:0,contentBlur:5.5,zoom:1,seed:1,cornersFrom:.3,weight:8,kick:8,swingSpeed:17.5,swingDamping:.6,throw:80,openDelay:.1,drop:60,dropDelay:.2,dropSpeed:9,dropDamping:1,closeDelay:0,closeSoft:1,closeSpeed:14,closeFade:.12,closeGlowReach:1,frostFrom:0,frostTo:.05},yt={open:.94,openBounce:.18,close:.56,closeBounce:.1,reach:.43,reachBounce:.47,size:.33,sizeBounce:0,reachAcross:.54,reachAcrossBounce:.28,sizeAcross:.58,sizeAcrossBounce:.2,round:.5,roundFrom:.55,roundUntil:.85,labelFrom:.01,labelTo:.12,labelBlur:3,contentFrom:.3,contentTo:.7,closeFade:.12,contentBlur:8,contentZoom:.22,contentZoomFrom:.45,frostFrom:0,frostTo:.3},Re=(t,e,a)=>t+(e-t)*a,G=(t,e=0,a=1)=>Math.max(e,Math.min(a,t)),bt=(t,e,a)=>{const n=G((a-t)/(e-t));return n*n*(3-2*n)},to=(t,e,a)=>[Re(t[0],e[0],a),Re(t[1],e[1],a),Re(t[2],e[2],a)],tr=t=>`rgb(${Math.round(t[0]*255)} ${Math.round(t[1]*255)} ${Math.round(t[2]*255)})`,Yi=t=>!!t&&t!=="transparent"&&!/rgba\(.*,\s*0\)$/.test(t)&&!/\/\s*0\)$/.test(t);function wo(t){for(let e=t;e;e=e.parentElement){const a=getComputedStyle(e).backgroundColor;if(Yi(a))return a}return getComputedStyle(document.documentElement).colorScheme.includes("dark")?"black":"white"}const Ao=120,ln=["uDrops[0]","uDrops[1]","uDrops[2]","uDrops[3]"],Vi=`#version 300 es
in vec2 a;
void main() { gl_Position = vec4(a, 0.0, 1.0); }
`,Ki=`#version 300 es
precision highp float;
uniform sampler2D uWas, uNext;
uniform vec4 uMix;
out vec4 o;
void main() {
  vec2 st = gl_FragCoord.xy / vec2(textureSize(uNext, 0)) + uMix.xy;
  o = mix(textureLod(uWas, st, 0.0), texelFetch(uNext, ivec2(gl_FragCoord.xy), 0), uMix.z);
}
`,Zi=`#version 300 es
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
`;function Ji(){const t=document.createElement("canvas"),e=t.getContext("webgl2",{alpha:!0,premultipliedAlpha:!0,antialias:!1,depth:!1,stencil:!1});if(!e)return null;const a=(l,h)=>{const S=e.createShader(l);return S?(e.shaderSource(S,h),e.compileShader(S),S):null},n=a(e.VERTEX_SHADER,Vi),o=a(e.FRAGMENT_SHADER,Zi),s=e.createProgram();if(!n||!o||!s)return null;if(e.attachShader(s,n),e.attachShader(s,o),e.linkProgram(s),!e.getProgramParameter(s,e.LINK_STATUS)){for(const l of[n,o])e.getShaderParameter(l,e.COMPILE_STATUS)||console.warn("[liquid-glass] shader failed to compile",e.getShaderInfoLog(l));return null}e.useProgram(s),e.bindBuffer(e.ARRAY_BUFFER,e.createBuffer()),e.bufferData(e.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),e.STATIC_DRAW);const r=e.getAttribLocation(s,"a");e.enableVertexAttribArray(r),e.vertexAttribPointer(r,2,e.FLOAT,!1,0,0);const c=()=>{const l=document.createElement("canvas");return{canvas:l,ctx:l.getContext("2d")}},u=l=>{e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_S,e.CLAMP_TO_EDGE),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_T,e.CLAMP_TO_EDGE),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MAG_FILTER,e.LINEAR),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,l?e.LINEAR_MIPMAP_LINEAR:e.LINEAR)},i=l=>{const h=e.createTexture();return e.bindTexture(e.TEXTURE_2D,h),e.texImage2D(e.TEXTURE_2D,0,e.RGBA,1,1,0,e.RGBA,e.UNSIGNED_BYTE,new Uint8Array(4)),u(l),l&&e.generateMipmap(e.TEXTURE_2D),h},d=c(),p=(l,h,S,A)=>l.tex&&l.w===h&&l.h===S?(e.bindTexture(e.TEXTURE_2D,l.tex),!1):(l.tex&&e.deleteTexture(l.tex),l.tex=e.createTexture(),e.bindTexture(e.TEXTURE_2D,l.tex),u(A),e.texStorage2D(e.TEXTURE_2D,A?Math.floor(Math.log2(Math.max(h,S)))+1:1,e.RGBA8,h,S),l.w=h,l.h=S,!0),m=(l,h,S,A)=>{const j=h.width,M=h.height;if(p(l,j,M,S)&&(A=null),A&&d.ctx){const f=Math.min(j,Math.max(d.canvas.width,A.w)),_=Math.min(M,Math.max(d.canvas.height,A.h));(d.canvas.width!==f||d.canvas.height!==_)&&(d.canvas.width=f,d.canvas.height=_),A={x:Math.min(A.x,j-f),y:Math.min(A.y,M-_),w:f,h:_};const Q=d.ctx;Q.globalCompositeOperation="copy",Q.imageSmoothingEnabled=!1,Q.drawImage(h,A.x,A.y,A.w,A.h,0,0,A.w,A.h),e.texSubImage2D(e.TEXTURE_2D,0,A.x,M-A.y-A.h,e.RGBA,e.UNSIGNED_BYTE,d.canvas)}else A=null,e.texSubImage2D(e.TEXTURE_2D,0,0,0,e.RGBA,e.UNSIGNED_BYTE,h);return S&&e.generateMipmap(e.TEXTURE_2D),A??null},x=c(),y=c();if(!x.ctx||!y.ctx)return null;const $=12,R=new Map;let E=0;const v=(l,h)=>{const S=c();return S.canvas.width=l,S.canvas.height=h,S},T=(l,h,S,A)=>{const j=`${l}x${h}|${S}x${A}`;let M=R.get(j);if(!M){if(R.size>=$){let f="",_=1/0;for(const[ge,ke]of R)ke.used<_&&([f,_]=[ge,ke.used]);const Q=R.get(f);for(const ge of Q?[Q.back,Q.front]:[])ge&&(ge.canvas.width=ge.canvas.height=0);R.delete(f)}R.set(j,M={back:v(l,h),front:null,used:0})}return S&&!M.front&&(M.front=v(S,A)),M.used=++E,M},B={most:2},b=(l,h)=>{const S=l.refraction;if(!S||l.blob?.material||G(S.blurMix??1)<1)return 0;const A=Math.max(0,S.blur??0)*Math.min(1,Math.max(.05,l.tune?.frostEdge??1))*h;return A>0?G(Math.floor(Math.log2(A*.8)-.5),0,B.most):0},U=new Map,V=c();if(!V.ctx)return null;const de=[],ne=new Map,le=.5,w=new Set,D=.25,k=2,F=document.createElement("canvas"),P=F.getContext("2d",{willReadFrequently:!0}),te=l=>{if(!P)return null;const h=Math.max(1,Math.round(l.width*D)),S=Math.max(1,Math.round(l.height*D));return(F.width<h||F.height<S)&&(F.width=Math.max(F.width,h),F.height=Math.max(F.height,S)),P.globalCompositeOperation="copy",P.imageSmoothingQuality="high",P.drawImage(l,0,0,l.width,l.height,0,0,h,S),P.getImageData(0,0,h,S).data},L=(l,h)=>{if(l.length!==h.length)return!0;for(let S=0;S<l.length;S++)if(Math.abs(l[S]-h[S])>k)return!0;return!1};let X;const Y=()=>{if(X!==void 0)return X;X=null;const l=a(e.FRAGMENT_SHADER,Ki),h=e.createProgram(),S=e.createFramebuffer();return!l||!h||!S||(e.attachShader(h,n),e.attachShader(h,l),e.bindAttribLocation(h,r,"a"),e.linkProgram(h),!e.getProgramParameter(h,e.LINK_STATUS))?null:(e.useProgram(h),e.uniform1i(e.getUniformLocation(h,"uWas"),4),e.uniform1i(e.getUniformLocation(h,"uNext"),5),e.useProgram(s),X={program:h,at:e.getUniformLocation(h,"uMix"),fbo:S,sure:!1})},q=l=>{[l.pic,l.next]=[l.next,l.pic],l.since=0},Ne=(l,h,S,A)=>{const j=Y();if(!j)return q(l);if(e.activeTexture(e.TEXTURE4),e.bindTexture(e.TEXTURE_2D,l.was.tex),e.activeTexture(e.TEXTURE5),e.bindTexture(e.TEXTURE_2D,l.next.tex),e.activeTexture(e.TEXTURE2),p(l.pic,l.w,l.h,!0),e.bindFramebuffer(e.FRAMEBUFFER,j.fbo),e.framebufferTexture2D(e.FRAMEBUFFER,e.COLOR_ATTACHMENT0,e.TEXTURE_2D,l.pic.tex,0),!j.sure&&(j.sure=!0,e.checkFramebufferStatus(e.FRAMEBUFFER)!==e.FRAMEBUFFER_COMPLETE))return e.bindFramebuffer(e.FRAMEBUFFER,null),X=null,q(l);e.viewport(0,0,l.w,l.h),e.useProgram(j.program),e.uniform4f(j.at,l.dx,l.dy,h,0),e.drawArrays(e.TRIANGLES,0,3),e.bindFramebuffer(e.FRAMEBUFFER,null),e.useProgram(s),e.viewport(0,0,S,A),e.generateMipmap(e.TEXTURE_2D)},Me=400,se=2e3;let Ue=!1,Ye=!1;const Je={back:i(!0),front:i(!1)};e.activeTexture(e.TEXTURE3),e.bindTexture(e.TEXTURE_2D,Je.front),e.activeTexture(e.TEXTURE0);const xe=120,Fe={reach:48,after:600};e.pixelStorei(e.UNPACK_FLIP_Y_WEBGL,!0),e.pixelStorei(e.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!0),e.uniform1i(e.getUniformLocation(s,"uBack"),0),e.uniform1i(e.getUniformLocation(s,"uFront"),1),e.uniform1i(e.getUniformLocation(s,"uAround"),2);const Ce={area:15e4,sigma:5,texel:2.5,most:3};e.uniform1i(e.getUniformLocation(s,"uFrostPic"),3);const at=e.getUniformLocation(s,"uFrostPass");let Qe=0;const je={tex:null,fbo:null,w:0,h:0,broken:!1},Dt=(l,h)=>{if(je.broken)return!1;if(je.tex&&je.w>=l&&je.h>=h)return!0;const S=Math.max(je.w,l),A=Math.max(je.h,h);return je.tex&&e.deleteTexture(je.tex),je.tex=e.createTexture(),e.activeTexture(e.TEXTURE3),e.bindTexture(e.TEXTURE_2D,je.tex),u(!1),e.texStorage2D(e.TEXTURE_2D,1,e.RGBA8,S,A),je.fbo??=e.createFramebuffer(),e.bindFramebuffer(e.FRAMEBUFFER,je.fbo),e.framebufferTexture2D(e.FRAMEBUFFER,e.COLOR_ATTACHMENT0,e.TEXTURE_2D,je.tex,0),je.broken=e.checkFramebufferStatus(e.FRAMEBUFFER)!==e.FRAMEBUFFER_COMPLETE,e.bindFramebuffer(e.FRAMEBUFFER,null),je.w=S,je.h=A,!je.broken},I=new Map,Lt=l=>(I.has(l)||I.set(l,e.getUniformLocation(s,l)),I.get(l)??null),ft=[],xt=[],Rt=[],W=(l,h,S,A,j)=>{xt.push(l),Rt.push(S===void 0?1:A===void 0?2:j===void 0?3:4),ft.push(h,S??0,A??0,j??0)},nt=new Map,Ve=()=>{for(let l=0;l<xt.length;l++){const h=l*4,S=ft[h],A=ft[h+1],j=ft[h+2],M=ft[h+3];let f=nt.get(xt[l]);if(f&&f[0]===S&&f[1]===A&&f[2]===j&&f[3]===M)continue;f?[f[0],f[1],f[2],f[3]]=[S,A,j,M]:nt.set(xt[l],f=[S,A,j,M]);const _=Lt(xt[l]);Rt[l]===1?e.uniform1f(_,S):Rt[l]===2?e.uniform2f(_,S,A):Rt[l]===3?e.uniform3f(_,S,A,j):e.uniform4f(_,S,A,j,M)}},ia=new WeakMap,Pt=new Set,mt=window.matchMedia("(prefers-reduced-motion: reduce)");let qt=!1;const Bt=document.createElement("canvas");Bt.width=Bt.height=1;const zt=Bt.getContext("2d",{willReadFrequently:!0}),At=/^(?:#[0-9a-f]{3,8}|(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\([^()]*\)|black|white|transparent)$/i,K=new Map,ve=l=>{if(!zt)return[1,1,1,1];const h=At.test(l)&&!/currentcolor/i.test(l),S=h?K.get(l):void 0;if(S)return[S[0],S[1],S[2],S[3]];const A=document.createElement("span");A.style.color=l,document.body.appendChild(A);const j=getComputedStyle(A).color;A.remove(),zt.clearRect(0,0,1,1),zt.fillStyle=j,zt.fillRect(0,0,1,1);const[M,f,_,Q]=zt.getImageData(0,0,1,1).data;return h&&(K.size>400&&K.clear(),K.set(l,[M/255,f/255,_/255,Q/255])),[M/255,f/255,_/255,Q/255]},ee={x:0,y:0,active:!1,moved:!1,mix:0},ce={x:0,y:0,over:null,id:-1},Se=new Map;let He=!1;const Te=l=>l.canvas.parentElement,Mt=l=>!!l.blob&&Math.abs(ce.x-(l.sx-l.bodyX+l.blob.x))<=l.blob.hx&&Math.abs(ce.y-(l.sy+l.blob.y))<=l.blob.hy,Nt=(l,h)=>{if((Math.abs(ce.x-h.sx)>h.hx||Math.abs(ce.y-h.sy)>h.hy)&&!Mt(h))return!1;if(h.free)return!0;const S=Te(l);return!!S&&ce.over instanceof Node&&S.contains(ce.over)&&!S.matches(':disabled, [data-disabled], [aria-disabled="true"]')},Ae=l=>{const h=Te(l);for(const[S,A]of Se){const j=Te(S);if(S!==l&&!A.free&&S.visible&&h&&j&&j!==h&&h.contains(j)&&Nt(S,A))return!1}return!0},rt=(l,h,S)=>{const A=Se.get(l);if(!A)return!1;const j=A.press||A.key,M=j?ra.press:0;if(S){const f=A.glow.x!==M;return A.glow.x=M,A.glow.v=0,f}return pt(A.glow,M,j?{omega:2*Math.PI/Math.max(ra.rise,.01),zeta:G(1-ra.riseBounce,.05,1)}:{omega:2*Math.PI/Math.max(ra.fade,.01),zeta:1},h)},$e=":is([role=option],[role=menuitem],[data-glass-item],[data-glass-pick])",ye=new Map,Le=(l,h=!1)=>{if(h)return{...Le(l),...ji};if(l<=0)return xo;if(l>=1)return Qo;const S={...xo};for(const A of Object.keys(S))S[A]=Re(xo[A],Qo[A],l);return S},Oe=(l,h,S,A,j,M=!1,f=!1)=>{const _=Te(l);if(!_)return null;let Q=ye.get(l);Q||ye.set(l,Q={glow:{x:0,v:0},spread:{x:0,v:0},x:0,y:0,hold:0,level:0,small:0,height:0,by:-1,key:!1,choice:!1,halo:!1,brief:!1});const ge=_.getBoundingClientRect();Q.glow.x<.08&&(Q.spread.x=Q.spread.v=0),Q.x=h===void 0?0:G(h-(ge.left+ge.width/2),-ge.width/2,ge.width/2),Q.y=S===void 0?0:G(S-(ge.top+ge.height/2),-ge.height/2,ge.height/2),Q.choice=!!A,Q.halo=M,Q.brief=f,Q.height=(A??j??_).offsetHeight,Q.small=A?0:1-bt(2,2.4,(j??_).offsetWidth/Math.max(Q.height,1));const ke=Le(Q.small,Q.brief);return Q.level=Math.min(Math.max(Q.glow.x,0)+(A?ke.select:1),ke.stack),Q.hold=ke.hold,pe(),Q},Be=(l,h,S)=>{const A=ye.get(l);if(!A)return!1;if(S){const ge=A.glow.x!==0;return A.glow.x=A.glow.v=A.spread.x=A.spread.v=A.hold=0,ge}const j=A.by!==-1||A.key||A.hold>0,M=A.hold>0;A.hold=Math.max(0,A.hold-h);const f=Le(A.small,A.brief),_=pt(A.glow,j?A.level:0,{omega:j?f.riseSpeed:f.fadeSpeed,zeta:1},h),Q=pt(A.spread,j||A.glow.x>.004?1:0,{omega:f.spreadSpeed,zeta:1},h);return M||_||Q&&A.glow.x>.004},me=l=>{const h=ye.get(l);if(!h||h.glow.x<=.004)return;const S=Le(h.small,h.brief),A=Math.max(.5,l.grow??1),j=G(h.spread.x),M=h.choice?S.selectReach+S.selectSpread*j:S.reach+S.spread*j;return{x:h.x/A,y:h.y/A,r:h.height*M,amount:Math.max(0,h.glow.x)*S.amount,blob:1,halo:h.halo?{around:"body",amount:S.halo}:void 0}},ze=new Map,it=l=>{let h=ze.get(l);return h||ze.set(l,h={x:{x:0,v:0},y:{x:0,v:0},by:null,driftX:0,driftY:0,own:null,moved:"",scaled:""}),h},ut=(l,h)=>{const S=l.getBoundingClientRect();return{x:S.left+S.width/2-h.x.x,y:S.top+S.height/2-h.y.x}},la=(l,h)=>{h.by=null,l.held=!1},va=(l,h,S)=>{const A=ze.get(l);if(!A&&l.grow===void 0)return!1;const j=Te(l);if(!j)return!1;const M=A??it(l);M.by&&l.pull!==!0&&la(l,M);let f=1,_=1,Q=!1;if(S)M.x.x=M.x.v=M.y.x=M.y.v=M.driftX=M.driftY=0;else if(M.by||M.x.x!==0||M.y.x!==0||M.x.v!==0||M.y.v!==0||M.driftX!==0||M.driftY!==0){const Ke=Math.max(j.offsetWidth,1),ct=Math.max(j.offsetHeight,1),gt=Math.max(Ke,ct),Tt=gt<=Gt.smallUntil;let Ge=0,tt=0;const De=M.by;if(De){const _t=ut(j,M),ga=Tt?De.nowX-De.x-(_t.x-De.cx):De.nowX-G(De.nowX,_t.x-Ke/2,_t.x+Ke/2),Fa=Tt?De.nowY-De.y-(_t.y-De.cy):De.nowY-G(De.nowY,_t.y-ct/2,_t.y+ct/2),Sa=Tt?Gt.smallReach+Gt.smallReachPerPx*gt:Math.min(Gt.reachMax,Gt.reach+Gt.reachPerPx*gt);Ge=rn(ga,Sa,Gt.resistance),tt=rn(Fa,Sa,Gt.resistance),h>0&&(M.driftX+=((_t.x-De.lastX)/h-M.driftX)*Math.min(1,h*Gt.driftIn),M.driftY+=((_t.y-De.lastY)/h-M.driftY)*Math.min(1,h*Gt.driftIn)),De.lastX=_t.x,De.lastY=_t.y}else M.driftX=Math.abs(M.driftX)<1?0:M.driftX*Math.exp(-h*Gt.driftOut),M.driftY=Math.abs(M.driftY)<1?0:M.driftY*Math.exp(-h*Gt.driftOut);const St=De?{omega:2*Math.PI/(Gt.follow+Gt.followPerPx*De.size),zeta:1}:{omega:2*Math.PI/Gt.release,zeta:1-Gt.releaseBounce},Qt=pt(M.x,Ge,St,h),Vt=pt(M.y,tt,St,h),oa=Tt?Gt.smallStretchMax:Gt.stretchMax,Xe=(_t,ga,Fa)=>Math.min(oa,Gt.stretch*Math.abs(_t.x)/ga+Gt.stretchPerSpeed*Math.abs(_t.v)+Gt.stretchPerDrift*Math.abs(Fa)),Ot=Xe(M.x,Ke,M.driftX),ma=Xe(M.y,ct,M.driftY);f=(1+Ot)/Math.sqrt(1+ma),_=(1+ma)/Math.sqrt(1+Ot),Q=!!De||Qt||Vt||M.driftX!==0||M.driftY!==0}const ge=Math.abs(M.x.x)>.01||Math.abs(M.y.x)>.01,ke=`${M.x.x.toFixed(3)}px`,he=`${M.y.x.toFixed(3)}px`,z=ge?M.own?`calc(${M.own[0]} + ${ke}) calc(${M.own[1]??"0px"} + ${he})`:`${ke} ${he}`:"",ie=l.grow??1,ue=Math.abs(f-1)<1e-4&&Math.abs(_-1)<1e-4,Pe=ue?ie===1?"":ie.toFixed(4):`${(ie*f).toFixed(5)} ${(ie*_).toFixed(5)}`;(z!==M.moved||Pe!==M.scaled)&&(Q=!0),z!==M.moved&&(j.style.translate=M.moved=z),Pe!==M.scaled&&(j.style.scale=M.scaled=Pe);const et=l.pulled??(l.pulled={x:0,y:0,sx:1,sy:1});return et.x=ge?M.x.x:0,et.y=ge?M.y.x:0,et.sx=ue?1:f,et.sy=ue?1:_,Q},ya=l=>{const h=ee.x-l.screenX,S=ee.y-l.screenY,A=Math.hypot(h,S),j=l.cursorLight?ee.mix:0;return{aim:j>0&&A>.5?Math.round(Math.atan2(S,h)*(360/Math.PI))*Math.PI/360:-Math.PI/2,mix:j}},Ma=(l,h)=>{const S=h.pointerLight!==!1?G(l.glow.x):0;if(S<=0)return null;const A=.2126*h.surface[0]+.7152*h.surface[1]+.0722*h.surface[2],j=l.onBlob&&l.blob?Math.max(l.blob.hx,l.blob.hy):Math.max(h.hx,h.hy),M=G(ra.size*2*j,ra.sizeMin,Math.max(ra.sizeMin,ra.sizeMax));return[l.x,l.y,M,S*G(Re(ra.strengthDark,ra.strength,bt(.25,.6,A)))]},qe=4,Kt=Array.from({length:qe},(l,h)=>["uNear","uNearShape","uNearTint","uNearLine","uNearLook","uNearShade","uNearMirror","uNearGlow","uNearLight"].map(S=>`${S}[${h}]`)),Zt=Array.from({length:qe},(l,h)=>`uNearPair[${h}]`),Ft=Kt[0].length*4+2,aa=l=>l.refraction?l.strength*Math.max(0,l.tune?.mirror??1)*G((1-l.refraction.frost)/.4):0,ca=l=>{const h=l.reflection?G(l.reflection.height*vt.reach,vt.reachMin,Math.max(vt.reachMin,vt.reachMax)):0;return{deep:Math.max(.01,vt.depth)*Math.max(1,Math.min(l.hx,l.hy,h||1/0)),reach:aa(l)>0&&l.reflection?h:0,soft:Math.max(0,vt.soft)*h}},Xt=new Map;let Aa=new Set,pa=!1;const Ha=(l,h)=>{const S=Te(l);if(!S||!h||h.width<2||h.height<2)return null;const A=h.scale&&h.scale>0?h.scale:1,j=Math.max(0,Math.min(h.radius,h.hx-.5,h.hy-.5)),M=h.refraction?(h.band??0)*h.unit:0;return{v:l,m:h,host:S,g:A,sx:h.screenX,sy:h.screenY,x:h.screenX+h.bodyX*A,y:h.screenY,hx:Math.max(h.hx,.5*h.unit)*A,hy:Math.max(h.hy,.5*h.unit)*A,r:j*A,fr:Math.min(Math.max(j,M),Math.max(0,Math.min(h.hx,h.hy)-.5))*A,rest:Ao*h.unit*A,du:h.unit*A}},qa=l=>Number.parseInt(getComputedStyle(l).zIndex)||0,C=(l,h,S,A,j)=>{const M=1/l.du,f=h.m,_=f.refraction,Q=f.border?Math.max(0,f.borderWidth??1):0,ge=f.border??f.color;j.push((h.x-l.sx)*M,(h.y-l.sy)*M,h.hx*M,h.hy*M),j.push(h.r*M,h.fr*M,Math.max(S*M,.001),Math.max(f.bevel,2)*h.du*M),j.push(f.color[0],f.color[1],f.color[2],_?G(_.frost):0),j.push(ge[0],ge[1],ge[2],Q>0?G(f.borderAlpha??1):0),j.push((_?.refract??0)*h.du*M,_?1:0,Q*h.g*M,ya(f).aim),j.push(f.shadow*f.strength,f.shadowSoftness*h.du*M,f.shadowOffset*h.du*M,h.du*M);const ke=ca(f),he=aa(l.m);j.push(ke.deep*h.g*M,ke.reach*h.g*M,ke.soft*h.g*M,he>0?aa(f)/he:0);const z=f.glow??me(h.v);z?j.push((h.sx+z.x*h.g-l.sx)*M,(h.sy+z.y*h.g-l.sy)*M,z.r*h.g*M,Math.max(0,z.amount)):j.push(0,0,1,0);const ie=Se.get(h.v),ue=ie?Ma(ie,f):null;ue?j.push((h.sx+ue[0]*h.g-l.sx)*M,(h.sy+ue[1]*h.g-l.sy)*M,ue[2]*h.g*M,ue[3]):j.push(0,0,1,0);const[Pe,et]=[qa(l.host),qa(h.host)];j.push((Pe!==et?et>Pe:l.host.compareDocumentPosition(h.host)&Node.DOCUMENT_POSITION_FOLLOWING)?1:0,A)},O=l=>{const h=[],S=new Set;for(const f of Pt){if(f.button!==!0||!f.visible)continue;S.add(f);let _=l.get(f);_===void 0&&l.set(f,_=f.lens(!1));const Q=Ha(f,_);Q&&h.push(Q)}Aa=S;const A=new Set,j=new Set,M=new Set;for(const f of h){const _=[];for(const z of h){if(z===f||f.host.contains(z.host)||z.host.contains(f.host))continue;const ie=Qn(Math.min(f.rest,z.rest));if(ie<=0)continue;const ue=Math.max(Math.abs(z.x-f.x)-f.hx-z.hx,Math.abs(z.y-f.y)-f.hy-z.hy),Pe=ie*(1-bt(.5,1,ue/ie));Pe>.05&&_.push({b:z,gap:ue,k:Pe,join:(1-bt(ie/4,ie/2,ue))*G(Xa.light)})}_.sort((z,ie)=>z.gap-ie.gap);const Q=[],ge=[];for(const{b:z,k:ie,join:ue}of _.slice(0,qe))C(f,z,ie,ue,Q),ge.push(z.host);const ke=Xt.get(f.v);((ke?.length??0)!==Q.length||Q.some((z,ie)=>z!==ke[ie]))&&A.add(f.v),Q.length?(Xt.set(f.v,Q),M.add(f.v)):Xt.delete(f.v);const he=f.v.near??[];(he.length!==ge.length||ge.some(z=>!he.includes(z)))&&(f.v.near=ge.length?ge:void 0,j.add(f.v))}for(const f of[...Xt.keys()])M.has(f)||(Xt.delete(f),A.add(f));return{changed:A,regrouped:j}},H={grain:32,most:.85},J=(l,h,S,A,j,M)=>{const f=h.refraction;if(!f?.part||M||(f.blur??0)>0||(f.radial??0)>0||f.bezel&&f.bezel.depth>0||f.magnify<=-1||h.blob||h.droplet&&h.droplet.r>0||h.droplets?.length||l.button===!0&&Xa.on&&Xt.get(l)?.length)return null;const _=h.unit,Q=f.magnify>=0?1:1/(1+f.magnify),ge=Math.max(h.hx,_/2)+2,ke=Math.max(h.hy,_/2)+2,he=Math.abs(f.refract)*(1+.35*Math.abs(f.dispersion))*_,z=Math.max(f.blurCenter,f.blurEdge)+Math.log2(Math.max(_*S/2.27,.001)),ie=2**(Math.ceil(Math.max(z,0))+2)+4,ue=(gt,Tt,Ge)=>{const tt=Math.max(0,Math.floor(G(gt*S,0,Ge)-ie)),De=Math.min(Ge,Math.ceil(G(Tt*S,0,Ge)+ie)),St=Math.min(Ge,Math.ceil((De-tt)/H.grain)*H.grain);return[Math.max(0,Math.min(tt,Ge-St)),St]},[Pe,et]=ue(h.cx+Math.min(0,Q*(h.bodyX-ge))-he,h.cx+Math.max(0,Q*(h.bodyX+ge))+he,A),[Ke,ct]=ue(h.cy-Q*ke-he,h.cy+Q*ke+he,j);return et*ct<H.most*A*j?{x:Pe,y:Ke,w:et,h:ct}:null},be=(l,h)=>!l||!!h&&l.x<=h.x&&l.y<=h.y&&l.x+l.w>=h.x+h.w&&l.y+l.h>=h.y+h.h,Ee={pad:3,most:.85},re=(l,h,S,A,j,M)=>{if(j||M||l.blob||l.droplet&&l.droplet.r>0||l.droplets?.length)return null;const f=l.unit,_=Math.max(l.hx/f,.5),Q=Math.max(l.hy/f,.5);let ge=_,ke=Q,he=Q;if(l.shadow*l.strength>0){const gt=l.shadowSoftness,Tt=l.shadowOffset;if(!(gt>0)||!Number.isFinite(Tt))return null;ge=_+1.5*gt,ke=Q+Math.max(0,gt-Tt,1.5*gt-1.6*Tt),he=Q+Math.max(0,gt+Tt,1.5*gt+1.6*Tt)}const z=f*h,ie=(l.cx+l.bodyX)/f,ue=l.cy/f,Pe=Math.max(0,Math.floor((ie-ge)*z)-Ee.pad),et=Math.min(S,Math.ceil((ie+ge)*z)+Ee.pad),Ke=Math.max(0,Math.floor((ue-ke)*z)-Ee.pad),ct=Math.min(A,Math.ceil((ue+he)*z)+Ee.pad);return et>Pe&&ct>Ke&&(et-Pe)*(ct-Ke)<Ee.most*S*A?{x:Pe,y:Ke,w:et-Pe,h:ct-Ke}:null},Ze=(l,h,S,A,j=!1,M=!1)=>{const f=A!==void 0?A:l.lens(h);let _=ia.get(l);if(_||ia.set(l,_={sent:[],box:""}),!f||f.width<2||f.height<2){l.ctx.clearRect(0,0,l.canvas.width,l.canvas.height),_.sent.length=0;return}const Q=`${f.left}|${f.top}|${f.width}|${f.height}`;if(Q!==_.box){_.box=Q;const ae=l.canvas.style;ae.left=`${f.left}px`,ae.top=`${f.top}px`,ae.width=`${f.width}px`,ae.height=`${f.height}px`}const ge=Math.min(window.devicePixelRatio||1,2),ke=Math.max(2,Math.round(f.width*ge)),he=Math.max(2,Math.round(f.height*ge));(l.canvas.width!==ke||l.canvas.height!==he)&&(l.canvas.width=ke,l.canvas.height=he,_.sent.length=0);const z=f.unit,ie=f.refraction;let ue=!0,Pe,et;const Ke=!!ie&&ie.paint.length>1,ct=b(f,ge),gt=ie?.part?J(l,f,ge,ke,he,ct):null;if(ie){Pe=U.get(l),Pe||U.set(l,Pe={back:{tex:null,w:0,h:0},front:{tex:null,w:0,h:0},w:0,h:0,skip:0,at:0,held:null,near:-1/0});const ae=performance.now(),ha=Pe.w===ke&&Pe.h===he&&Pe.skip===ct,da=be(Pe.held,gt);ee.active&&Math.abs(ee.x-f.screenX)<=f.width/2+Fe.reach&&Math.abs(ee.y-f.screenY)<=f.height/2+Fe.reach&&(Pe.near=ae);const ba=M&&ae-Pe.near>Fe.after;if(ue=!S&&ha&&da&&(j||ba||ae-Pe.at<xe),!ue){const La=ct?Math.max(2,Math.ceil(ke/2**ct)):ke,Pa=ct?Math.max(2,Math.ceil(he/2**ct)):he,ta=T(La,Pa,Ke?ke:0,Ke?he:0);ta.back.ctx.setTransform(1,0,0,1,0,0),ta.back.ctx.clearRect(0,0,La,Pa),ct?ta.back.ctx.setTransform(La/f.width,0,0,Pa/f.height,0,0):ta.back.ctx.setTransform(ge,0,0,ge,0,0),Ke&&ta.front&&(ta.front.ctx.setTransform(1,0,0,1,0,0),ta.front.ctx.clearRect(0,0,ke,he),ta.front.ctx.setTransform(ge,0,0,ge,0,0)),ue=ie.paint(ta.back.ctx,(ta.front??y).ctx)===!1&&ha&&da,ue||(et=ta,Pe.w=ke,Pe.h=he,Pe.skip=ct,Pe.at=ae)}}ft.length=xt.length=Rt.length=0;const Tt=ie?G((1-ie.frost)/.4):0,Ge=f.strength*Math.max(0,f.tune?.mirror??1)*Tt,tt=Ge>.001?f.reflection:void 0;if(h&&f.reflection&&!tt){const ae=ne.get(l);ae&&(ae.due=!0)}let De,St=!1,Qt,Vt=-1;if(tt){let ae=ne.get(l);ae||(Y(),ne.set(l,ae={pic:{tex:null,w:0,h:0},was:{tex:null,w:0,h:0},next:{tex:null,w:0,h:0},since:0,over:0,even:!1,dx:0,dy:0,glance:null,w:0,h:0,at:0,left:0,top:0,reach:0,due:!0,timer:0,busy:!1})),Qt=ae;const ha=ae,da=G(tt.height*vt.reach,vt.reachMin,Math.max(vt.reachMin,vt.reachMax)),ba=Math.max(2,Math.ceil((f.width+2*da)*le)),La=Math.max(2,Math.ceil((f.height+2*da)*le)),Pa=performance.now();if((h||tt.live&&S||ae.w!==ba||ae.h!==La||ae.reach!==da)&&(ae.due=!0),!(ae.due&&ae.w&&l.around==="moving"&&!tt.live)){if(ae.due&&ae.w&&Ue&&!tt.live&&Pa-ae.at<se)ae.busy=!0;else if(ae.due&&ae.w&&Pa-ae.at<Me)ae.timer||(ae.timer=window.setTimeout(()=>{ha.timer=0,ne.get(l)===ha&&(l.repaint=!0,pe())},Me-(Pa-ae.at)));else if(ae.due){ae.due=!1,(V.canvas.width!==ba||V.canvas.height!==La)&&(V.canvas.width=ba,V.canvas.height=La);const ta=V.ctx;ta.setTransform(1,0,0,1,0,0),ta.clearRect(0,0,ba,La),ta.setTransform(le,0,0,le,da*le,da*le),tt.paint(ta,da),De=ae,ae.since&&Pa-ae.since>=ae.over&&q(ae);const Ys=Math.max(0,tt.live?Math.min(vt.fade,Me):vt.fade),Vs=ae.pic.tex!==null&&ae.w===ba&&ae.h===La&&ae.reach===da,ls=Ys>0?te(V.canvas):null;Vs&&ls&&ae.glance&&L(ls,ae.glance)&&Y()?(St=!0,ae.since=Pa,ae.over=Ys,ae.even=!!tt.live,ae.dx=(f.left-ae.left)*le/ba,ae.dy=-(f.top-ae.top)*le/La):Vs||(ae.since=0),ae.glance=ls,ae.w=ba,ae.h=La,ae.at=Pa,ae.left=f.left,ae.top=f.top,ae.reach=da,de.push(ae),ue=!1}}if(ae.since){ue=!1;const ta=(Pa-ae.since)/ae.over;Vt=ta>=1?1:ae.even?ta:.5-.5*Math.cos(Math.PI*ta),ta<1&&w.add(l)}W("uAroundBox",(ae.left-f.left-ae.reach)/z,(ae.top-f.top-ae.reach)/z,ae.w/le/z,ae.h/le/z),W("uAroundScale",le*z),W("uReach",da/z)}else W("uAroundBox",0,0,1,1),W("uAroundScale",1),W("uReach",0);W("uTextured",ie?1:0),W("uRefract",ie?.refract??0),W("uMag",ie?.magnify??0),W("uDisp",ie?.dispersion??0),W("uBlurCenter",ie?.blurCenter??0),W("uBlurEdge",ie?.blurEdge??0),W("uBlurShift",Math.log2(Math.max(z*ge/2.27,.001))),W("uFrost",ie?.frost??0),W("uBackSkip",ct),W("uFrostBlur",Math.max(0,ie?.blur??0)/z),W("uFrostMix",G(ie?.blurMix??1));const oa=Math.max(0,ie?.radial??0);W("uRadial",oa*window.innerWidth/z,oa*window.innerHeight/z);const Xe=ie?.bezel&&ie.bezel.depth>0?ie.bezel:void 0;W("uBezel",Xe?Xe.depth/z:0,Xe?Xe.bend/z:0,Xe?G(Xe.zoom??1,.25,8):1,Xe?Math.max(0,Xe.split??0):0),W("uBezelShine",Xe?G(Xe.shine??0):0),W("uCssPx",1/z),W("uSize",ke,he),W("uRoom",Math.max(0,f.room?.x??0)*ge,Math.max(0,f.room?.top??0)*ge),W("uUnit",z*ge),W("uDevicePx",1/(z*ge)),W("uCenter",f.cx/z,f.cy/z),W("uHalf",Math.max(f.hx/z,.5),Math.max(f.hy/z,.5));const Ot=Math.max(0,Math.min(f.radius,f.hx-.5,f.hy-.5)/z);W("uRadius",Ot);const ma=ie?Xe?Xe.depth/z:f.band??0:0;W("uBand",ma);const _t=ae=>Math.min(Math.max(ae,ma),Math.max(0,(Math.min(f.hx,f.hy)-.5)/z));W("uFieldRadius",_t(Ot));const[ga,Fa,Sa,Ya]=f.corners?f.corners.map(ae=>Math.max(0,Math.min(ae,f.hx-.5,f.hy-.5)/z)):[Ot,Ot,Ot,Ot];W("uCorners",ga,Fa,Sa,Ya),W("uFieldCorners",_t(ga),_t(Fa),_t(Sa),_t(Ya)),W("uBodyX",f.bodyX/z),W("uDrop",(f.droplet?.x??0)/z,(f.droplet?.r??0)/z,(f.droplet?.k??0)/z);const za=f.droplets,Mo=za?Math.min(ln.length,za.length):0;W("uDropCount",Mo);for(let ae=0;ae<Mo;ae++)W(ln[ae],za[ae].x/z,za[ae].y/z,za[ae].r/z,za[ae].k/z);const ea=f.blob;W("uBlob",(ea?.x??0)/z,(ea?.y??0)/z,(ea?.hx??0)/z,(ea?.hy??0)/z),W("uBlobShape",(ea?.r??0)/z,(ea?.k??0)/z),W("uBlobNeck",(ea?.neck?.x??0)/z,(ea?.neck?.w??0)/z),W("uBlobFade",ea?.fade?.amount??0,ea?.fade?.reach??.5);const Ea=ea?.material;W("uBlobMat",G(Ea?.frost??0),Math.max(0,Ea?.blur??0)/z,Math.max(.05,Ea?.bendCurve??1.6),.35*Math.max(.05,Ea?.bendDepth??1)),W("uBlobLine",Math.max(0,Ea?.borderWidth??0)/z,G(Ea?.borderAlpha??0),Ea?1:0,G(Ea?.borderShade??1));const sa=Ea?.color??f.color;W("uBlobLook",sa[0],sa[1],sa[2],Math.max(0,Ea?.saturation??f.tune?.saturation??1)),W("uBevel",Math.max(f.bevel,2));const Ut=f.tune??{};W("uRim",.55*f.strength*(Ut.rim??1)),W("uCaustic",.08*f.strength*(Ut.caustic??1)),W("uInner",.1*f.strength*(Ut.inner??1)),W("uTopRefl",.3*f.strength*(Ut.reflection??1)),W("uTopBase",.02*f.strength*(Ut.reflection??1)),W("uRimWidth",Math.max(.05,Ut.rimWidth??1)),W("uFresnel",.02*(Ut.fresnel??1));const Va=f.reflection?G(f.reflection.height*vt.reach,vt.reachMin,Math.max(vt.reachMin,vt.reachMax)):0,ro=Math.max(.01,vt.depth)*Math.max(1,Math.min(f.hx,f.hy,Va||1/0))/z;W("uMirror",G(vt.line)*Ge,vt.band*Ge,ro,G(vt.dim)),W("uSoft",Math.max(0,vt.soft)*Va/z);const Eo=Math.max(vt.near+vt.mid+vt.far,.001);W("uSeen",vt.near/Eo,vt.mid/Eo,vt.far/Eo,Math.max(0,vt.gain)),W("uBounce",Math.max(0,vt.bounce),G(vt.tint)*Tt),W("uFall",Math.max(.05,vt.fall)),W("uUnder",Math.max(0,vt.under),Math.max(vt.under+.001,vt.underFull)),W("uBendCurve",Math.max(.05,Ut.bendCurve??1.6)),W("uEdgeBand",.35*Math.max(.05,Ut.bendDepth??1)),W("uSaturation",Math.max(0,Ut.saturation??1)),W("uFrostEdge",Math.max(.05,Ut.frostEdge??1)),W("uShadow",f.shadow*f.strength),W("uShadowSoft",f.shadowSoftness),W("uShadowOffset",f.shadowOffset),W("uShadowFlush",f.shadowFlush?1:0),W("uSurface",...f.surface),W("uColor",...f.color),W("uEdgeClear",f.edgeClear),W("uBorder",...f.border??f.color);const Wa=f.outline&&f.outline.alpha>0?Math.max(0,f.outline.width):0;W("uBorderWidth",f.border?(Math.max(0,f.borderWidth??1)+Wa)/z:0),W("uOutline",...f.outline?.color??f.color,Wa?G(f.outline.alpha):0),W("uOutlineWidth",Wa/z),W("uBorderAlpha",G(f.borderAlpha??1));const{aim:ja,mix:Na}=ya(f);W("uLightDir",Math.cos(ja),Math.sin(ja)),W("uLightMix",Na);const na=f.glow??me(l);W("uGlow",(na?.x??0)/z,(na?.y??0)/z,(na?.r??0)/z,Math.max(0,na?.amount??0)),W("uGlowHalo",na?.halo?na.halo.around==="blob"&&ea?2:1:0,G(na?.halo?.amount??0)),W("uGlowBlob",G(na?.blob??1));let jt=Se.get(l);const Ka=f.lightOf&&f.lightOf!==l?Se.get(f.lightOf):void 0;if(Ka)jt={...Ka,x:Ka.x+Ka.sx-Ka.bodyX-f.screenX,y:Ka.y+Ka.sy-f.screenY};else if(f.pointerLight!==!1){if(!jt){const ha=Te(l);jt={glow:{x:0,v:0},x:0,y:0,press:!1,key:!1,free:!!ha&&getComputedStyle(ha).pointerEvents==="none",sx:0,sy:0,hx:0,hy:0,bodyX:0,blob:null,onBlob:!1},Se.set(l,jt)}jt.sx=f.screenX+f.bodyX,jt.sy=f.screenY,jt.hx=f.hx,jt.hy=f.hy,jt.bodyX=f.bodyX,jt.blob=ea?{x:ea.x,y:ea.y,hx:ea.hx,hy:ea.hy}:null;const ae=jt.press||ce.id!==-1&&Nt(l,jt)&&Ae(l);ae!==jt.press&&(He=!0,ae&&(jt.x=ce.x-f.screenX,jt.y=ce.y-f.screenY,jt.onBlob=Mt(jt)&&(Math.abs(ce.x-jt.sx)>jt.hx||Math.abs(ce.y-jt.sy)>jt.hy))),jt.press=ae}const To=jt?Ma(jt,f):null;To?W("uLight",To[0]/z,To[1]/z,To[2]/z,To[3]):W("uLight",0,0,1,0);const Ga=l.button===!0&&Xa.on?Xt.get(l):void 0,No=Ga?Math.min(qe,Ga.length/Ft):0;W("uNearCount",No),No&&W("uNearFade",Math.max(.01,Xa.lightFade));for(let ae=0;ae<No;ae++){const ha=Kt[ae];for(let da=0;da<ha.length;da++){const ba=ae*Ft+da*4;W(ha[da],Ga[ba],Ga[ba+1],Ga[ba+2],Ga[ba+3])}W(Zt[ae],Ga[ae*Ft+Ft-2],Ga[ae*Ft+Ft-1])}if(ue&&_.sent.length===ft.length&&ft.every((ae,ha)=>ae===_.sent[ha]))return;_.sent=ft.slice(),(t.width<ke||t.height<he)&&(t.width=Math.max(t.width,ke),t.height=Math.max(t.height,he)),e.viewport(0,0,ke,he),e.activeTexture(e.TEXTURE0),Pe&&et?Pe.held=m(Pe.back,et.back.canvas,!0,gt):e.bindTexture(e.TEXTURE_2D,Pe?.back.tex??Je.back),e.activeTexture(e.TEXTURE1),Pe&&et?.front&&Ke?m(Pe.front,et.front.canvas,!1):e.bindTexture(e.TEXTURE_2D,Ke&&Pe?.front.tex||Je.front),De&&St?([De.pic,De.was]=[De.was,De.pic],e.activeTexture(e.TEXTURE5),m(De.next,V.canvas,!0)):De&&(e.activeTexture(De.since?e.TEXTURE5:e.TEXTURE2),m(De.since?De.next:De.pic,V.canvas,!0)),Qt?.since&&(Vt>=1?q(Qt):Ne(Qt,Vt,ke,he)),e.activeTexture(e.TEXTURE2),e.bindTexture(e.TEXTURE_2D,Qt?.pic.tex||Je.back),Ve();const Xs=ie&&!ea?.material?Math.max(0,ie.blur??0)*Math.min(1,Math.max(.05,Ut.frostEdge??1))*ge:0,$a=Xs>=Ce.sigma&&4*f.hx*f.hy*ge*ge>=Ce.area?Math.min(Ce.most,Math.floor(Xs/Ce.texel)):0,Hs=$a>=2?Math.ceil(ke/$a)+1:0,qs=$a>=2?Math.ceil(he/$a)+1:0;if($a>=2&&Dt(Hs,qs)){const ae=1/($a*je.w),ha=1/($a*je.h);e.activeTexture(e.TEXTURE3),e.bindTexture(e.TEXTURE_2D,Je.front),e.bindFramebuffer(e.FRAMEBUFFER,je.fbo),e.invalidateFramebuffer(e.FRAMEBUFFER,[e.COLOR_ATTACHMENT0]),e.viewport(0,0,Hs,qs),e.uniform4f(at,1,$a,ae,ha),e.drawArrays(e.TRIANGLES,0,3),e.bindFramebuffer(e.FRAMEBUFFER,null),e.viewport(0,0,ke,he),e.bindTexture(e.TEXTURE_2D,je.tex),e.uniform4f(at,2,$a,ae,ha),Qe=2}else Qe&&(e.uniform4f(at,0,1,0,0),Qe=0);const xa=re(f,ge,ke,he,No,!!na?.halo);xa&&(e.enable(e.SCISSOR_TEST),e.scissor(xa.x,he-xa.y-xa.h,xa.w,xa.h)),e.drawArrays(e.TRIANGLES,0,3),l.ctx.clearRect(0,0,ke,he),xa?(e.disable(e.SCISSOR_TEST),l.ctx.drawImage(t,xa.x,t.height-he+xa.y,xa.w,xa.h,xa.x,xa.y,xa.w,xa.h)):l.ctx.drawImage(t,0,t.height-he,ke,he,0,0,ke,he),l.drawn?.()},kt=new Set,We=l=>{let h=!1;for(const S of[...kt])S(l)?h=!0:kt.delete(S);return h};let dt=!1,Ie=0;const Et=l=>{const h=Ie?Math.min((l-Ie)/1e3,.03333333333333333):.016666666666666666;Ie=l,dt=We(h),dt?requestAnimationFrame(Et):Ie=0},$t=()=>{dt||!kt.size||(dt=!0,requestAnimationFrame(Et))};let Ht=0,ht=0;const Z=l=>{if(Ht=0,qt)return;const h=ht?Math.min((l-ht)/1e3,1/30):1/60;ht=l;const S=mt.matches,A=ee.active&&!S?1:0,j=ee.mix;ee.mix+=(A-ee.mix)*Math.min(1,h*6),Math.abs(ee.mix-A)<.002&&(ee.mix=A);const M=ee.moved||ee.mix!==j;ee.moved=!1;let f=ee.mix!==A;Ue=Ye||f,We(h)&&(f=Ue=!0);const _=[];let Q=!1,ge=!1,ke=pa;pa=!1;for(const he of Pt){const z=he.step(h,S),ie=va(he,h,S),ue=z||ie,Pe=rt(he,h,S),et=Be(he,h,S),Ke=Pe||et;(ue||Ke)&&(f=Ue=!0);const ct=he.button===!0;ct&&he.visible!==Aa.has(he)&&(ke=!0);let gt=w.delete(he);if(!he.visible)continue;const Tt=he.repaint===!0;if(he.around==="changed"){const Ge=ne.get(he);Ge&&Q?ge=!0:(he.around=void 0,Ge&&(Q=gt=Ge.due=!0))}if(ue||Ke||he.dirty||Tt||M||gt){const Ge=!(ue||Ke||he.dirty||Tt||M),tt=he.dirty;he.dirty=!1,he.repaint=!1;const De=!(ue||Ke||tt||Tt);ct?_.push({v:he,refresh:tt,repaint:ue||tt||Tt,kept:Ge,lightOnly:De}):Ze(he,tt,ue||tt||Tt,void 0,Ge,De)}}if(_.length||ke){const he=new Map;for(const ue of _)he.set(ue.v,ue.v.lens(ue.refresh));const{changed:z,regrouped:ie}=O(he);for(const ue of _)Ze(ue.v,ue.refresh,ue.repaint||ie.has(ue.v),he.get(ue.v),ue.kept,ue.lightOnly&&!z.has(ue.v)&&!ie.has(ue.v));for(const ue of z)ue.visible&&!_.some(Pe=>Pe.v===ue)&&Ze(ue,!1,ie.has(ue),he.get(ue))}if(He&&(f=!0),He=!1,f)for(const he of de)he.busy=!0;if(de.length=0,Ye=f,f)pe();else{Ht||(ht=0);let he=!1;for(const[z,ie]of ne)ie.busy&&(ie.busy=!1,ie.due=!0,ie.at=0,z.repaint=!0,he=!0);he&&pe()}(w.size||ge)&&pe()},pe=()=>{!Ht&&!qt&&(Ht=requestAnimationFrame(Z))},_e=()=>{for(const l of Pt)l.dirty=!0;pe()},lt=120,ot={at:0,timer:0,boxes:new Set,beside:new Set},oe=()=>{const l=lt-(performance.now()-ot.at);if(l>1){ot.timer=window.setTimeout(oe,l);return}ot.timer=0,ot.boxes.clear();let h=!1;for(const S of ot.beside)Pt.has(S)&&(S.around="changed",h=!0);ot.beside.clear(),h&&pe()};window.addEventListener("scroll",l=>{const h=l.target instanceof Element?l.target:null;if(!(!h||!ne.size)){if(!ot.boxes.has(h)){ot.boxes.add(h);let S;for(const[A,j]of ne){if(!A.visible||!j.w||ot.beside.has(A)||h.contains(A.canvas))continue;S??=h.getBoundingClientRect();const M=A.canvas.getBoundingClientRect();S.right>M.left-j.reach&&S.left<M.right+j.reach&&S.bottom>M.top-j.reach&&S.top<M.bottom+j.reach&&(ot.beside.add(A),A.around="moving")}}ot.at=l.timeStamp,ot.timer||(ot.timer=window.setTimeout(oe,lt))}},{passive:!0,capture:!0}),window.addEventListener("pointermove",l=>{l.pointerType==="mouse"&&(ee.x=l.clientX,ee.y=l.clientY,ee.active=!0,ee.moved=!0,pe())},{passive:!0}),document.documentElement.addEventListener("pointerleave",()=>{ee.active=!1,ee.moved=!0,pe()}),window.addEventListener("pointerdown",l=>{if(l.button!==0||mt.matches||!(l.target instanceof Node)||so.has(l))return;let h=null,S=null;for(const M of Pt){const f=Te(M);if(!(M.pull!==!0||!f||!f.contains(l.target)||f.matches(':disabled, [data-disabled], [aria-disabled="true"]'))){if(ze.get(M)?.by)return;(!S||S.contains(f))&&(h=M,S=f)}}if(!h||!S)return;const A=it(h);if(!A.moved){const M=getComputedStyle(S).translate;A.own=!M||M==="none"?null:M.split(" ")}const j=ut(S,A);A.by={id:l.pointerId,x:l.clientX,y:l.clientY,nowX:l.clientX,nowY:l.clientY,cx:j.x,cy:j.y,lastX:j.x,lastY:j.y,size:Math.max(S.offsetWidth,S.offsetHeight)},A.driftX=A.driftY=0,h.held=!0,pe()},{passive:!0,capture:!0}),window.addEventListener("pointermove",l=>{for(const h of ze.values())h.by?.id===l.pointerId&&(h.by.nowX=l.clientX,h.by.nowY=l.clientY,pe())},{passive:!0,capture:!0});const we=l=>{for(const[h,S]of ze)S.by?.id===l.pointerId&&(la(h,S),pe())};window.addEventListener("pointerup",we,{passive:!0,capture:!0}),window.addEventListener("pointercancel",we,{passive:!0,capture:!0});const fe=()=>{ee.moved=!0,pe()};window.addEventListener("pointermove",l=>{l.pointerId===ce.id&&(ce.x=l.clientX,ce.y=l.clientY,ce.over=l.target,fe())},{passive:!0,capture:!0}),window.addEventListener("pointerdown",l=>{l.button!==0||so.has(l)||(ce.x=l.clientX,ce.y=l.clientY,ce.over=l.target,ce.id=l.pointerId,fe())},{passive:!0,capture:!0});const Wt=l=>{if(l.pointerId===ce.id){ce.id=-1;for(const h of Se.values())h.press=!1;fe()}};window.addEventListener("pointerup",Wt,{passive:!0,capture:!0}),window.addEventListener("pointercancel",Wt,{passive:!0,capture:!0}),window.addEventListener("pointerdown",l=>{if(l.button!==0||so.has(l)||!(l.target instanceof Node))return;const h=l.target instanceof Element?l.target.closest($e):null,S=h&&!h.matches('[data-disabled], [aria-disabled="true"]')?h:null;let A=null,j=null;for(const f of Pt){const _=Te(f);!_||_.matches(':disabled, [data-disabled], [aria-disabled="true"]')||(f.button===!0?!(f.pressArea??_).contains(l.target):!S||f.choices===!1||!f.visible||!_.contains(S))||(!j||j.contains(_))&&(A=f,j=_)}const M=A&&Oe(A,l.clientX,l.clientY,A.button===!0?void 0:S??void 0);M&&(M.by=l.pointerId)},{passive:!0,capture:!0});const Yt=l=>{for(const h of ye.values())h.by===l.pointerId&&(h.by=-1,pe())};window.addEventListener("pointerup",Yt,{passive:!0,capture:!0}),window.addEventListener("pointercancel",Yt,{passive:!0,capture:!0});const Jt=l=>{if(l.key!==" "&&l.key!=="Enter")return;const h=l.type==="keydown";if(h&&l.repeat)return;if(!h){for(const _ of ye.values())_.key=!1;return pe()}const S=document.activeElement;if(!S)return;const A=S.closest($e),j=A&&!A.matches('[data-disabled], [aria-disabled="true"]')?A:null;let M=null,f=null;for(const _ of Pt){const Q=Te(_);if(!(!Q||Q.matches(':disabled, [data-disabled], [aria-disabled="true"]')))if(_.button===!0){if(!S.contains(_.canvas))continue;const ge=Oe(_);ge&&(ge.key=!0)}else j&&_.choices!==!1&&_.visible&&Q.contains(j)&&(!f||f.contains(Q))&&(M=_,f=Q)}if(M&&j){const _=j.getBoundingClientRect(),Q=Oe(M,_.left+_.width/2,_.top+_.height/2,j);Q&&(Q.key=!0)}pe()};window.addEventListener("keydown",Jt,!0),window.addEventListener("keyup",Jt,!0),window.addEventListener("focusout",()=>{for(const l of ye.values())l.key=!1;pe()},!0);const wt=l=>{if(l.key!==" "&&l.key!=="Enter")return;const h=l.type==="keydown";if(h&&l.repeat)return;const S=document.activeElement;for(const[A,j]of Se){const M=h&&!j.free&&!!S&&S.contains(A.canvas);M&&!j.key&&!j.press&&(j.x=j.bodyX,j.y=0),j.key=M}pe()};return window.addEventListener("keydown",wt,!0),window.addEventListener("keyup",wt,!0),window.addEventListener("focusout",()=>{for(const l of Se.values())l.key=!1;pe()},!0),new MutationObserver(_e).observe(document.documentElement,{attributes:!0,attributeFilter:["class","data-theme","style"]}),new MutationObserver(_e).observe(document.body,{attributes:!0,attributeFilter:["data-theme"],subtree:!0}),window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change",_e),window.addEventListener("resize",_e,{passive:!0}),t.addEventListener("webglcontextlost",()=>{qt=!0;for(const l of Pt)l.lost(),l.ctx.clearRect(0,0,l.canvas.width,l.canvas.height);for(const[l,h]of ze){const S=Te(l);l.held=!1,S&&h.moved&&(S.style.translate=""),S&&h.scaled&&(S.style.scale="")}ze.clear(),$t(),Ko=void 0}),{add:l=>{Pt.add(l),pa=!0,pe()},remove:l=>{Pt.delete(l),Se.delete(l),ye.delete(l),l.button===!0&&(pa=!0,pe()),Xt.delete(l),Aa.delete(l),l.near=void 0;const h=ze.get(l);if(h){ze.delete(l),l.held=!1;const j=Te(l);j&&h.moved&&(j.style.translate=""),j&&h.scaled&&(j.style.scale="")}const S=ne.get(l);S&&(ne.delete(l),w.delete(l),clearTimeout(S.timer),e.deleteTexture(S.pic.tex),e.deleteTexture(S.was.tex),e.deleteTexture(S.next.tex));const A=U.get(l);A&&(U.delete(l),e.deleteTexture(A.back.tex),e.deleteTexture(A.front.tex))},wake:pe,light:(l,h)=>{l.button===!0||h?.press?Oe(l,void 0,void 0,void 0,h?.on,h?.press===!0&&l.button!==!0,h?.brief):Oe(l,void 0,void 0,h?.on??Te(l)??void 0,void 0,!1,h?.brief)},lit:l=>(ye.get(l)?.glow.x??0)>.004||(Se.get(l)?.glow.x??0)>.004,drive:l=>(kt.add(l),qt?$t():pe(),()=>void kt.delete(l)),resolveColor:ve}}let Ko;function Ua(){return typeof window>"u"?null:(Ko===void 0&&(Ko=Ji()),Ko)}const cn=1.08,Qi=1.04,un=.08,el=6,tl=.25,dn=new WeakMap,hn=.16,fn=.15,Oo={x:24,y:20},Ro={amount:.5,in:30,out:5,even:4,back:12},Zo={after:120,apart:50};let pn=0,ar=0;function or(t,e){const a=()=>{const n=Math.max(pn,ar+Zo.after)-performance.now();if(n>0)return t(window.setTimeout(a,n));pn=performance.now()+Zo.apart,t(0),e()};t(window.setTimeout(a,Zo.after))}const hs=24,fs=128,al=`
${er}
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
`;function Ls(t,e){if(Object.is(t,e))return!0;if(Array.isArray(t)&&Array.isArray(e))return t.length===e.length&&t.every((o,s)=>Ls(o,e[s]));if(!N.isValidElement(t)||!N.isValidElement(e)||t.type!==e.type||t.key!==e.key)return!1;const a=t.props,n=e.props;for(const o of new Set([...Object.keys(a),...Object.keys(n)])){const s=a[o],r=n[o];if(o==="children"){if(!Ls(s,r))return!1}else if((o==="icon"||(s===null||typeof s!="object")&&typeof s!="function"||(r===null||typeof r!="object")&&typeof r!="function")&&!Object.is(s,r)&&!(typeof s=="function"&&typeof r=="function"))return!1}return!0}function Lo({children:t}){const[e,a]=N.useState({look:t,turn:0}),n=Array.isArray(t);if(!n&&!Ls(e.look,t)&&a({look:t,turn:e.turn+1}),n)return g.jsx(g.Fragment,{children:t.map((o,s)=>g.jsx(Lo,{children:o},s))});if(e.turn===0||t===null||t===void 0||typeof t=="boolean")return g.jsx(g.Fragment,{children:t});if(typeof t=="string"||typeof t=="number"){const o=String(t);return g.jsxs(g.Fragment,{children:[g.jsx("span",{"aria-hidden":!0,children:Array.from(o,(s,r)=>g.jsx("span",{"data-glass-letter":"",style:{"--glass-c":r},children:s},r))},e.turn),g.jsx("span",{className:"sr-only",children:o})]})}return g.jsx("span",{"data-glass-in":"",style:{display:"inline-flex"},children:t},e.turn)}const Po="duration-[320ms] ease-[cubic-bezier(0.4,0,0.6,1)] motion-reduce:transition-none";function sr({word:t,shown:e,keep:a=!1,children:n}){const o=N.useRef(null),s=N.useRef(null),[r,c]=N.useState();if(N.useLayoutEffect(()=>{const d=o.current,p=s.current;if(!d)return;const m=()=>{const y=parseFloat(getComputedStyle(d).width),$=p?parseFloat(getComputedStyle(p).width):0;y>0&&($>0||!p)&&c(R=>R&&R.word===y&&R.icon===$?R:{word:y,icon:$})};m();const x=new ResizeObserver(m);return x.observe(d),p&&x.observe(p),()=>x.disconnect()},[a]),a){const d=`max(var(--glass-open, 0), ${e?1:0})`;return g.jsxs("span",{className:"inline-flex items-center",children:[n,g.jsx("span",{"aria-hidden":!e,className:`block overflow-hidden [interpolate-size:numeric-only] transition-[width,opacity] ${Po}`,style:r?{width:`calc(${r.word}px * ${d})`,opacity:d}:{maxWidth:`calc(999px * ${d})`,opacity:d},children:g.jsx("span",{ref:o,className:"block w-max ps-[var(--glass-gap,0.5em)] whitespace-nowrap",children:t})})]})}const u=r||e?"":"w-0",i=`col-start-1 row-start-1 transition-opacity ${Po}`;return g.jsxs("span",{className:`relative grid items-center overflow-hidden [interpolate-size:numeric-only] transition-[width] ${Po}`,style:{width:r&&(e?r.word:r.icon)},children:[g.jsx("span",{"aria-hidden":!e,className:`block ${i} ${u}`,style:{opacity:e?1:0},children:g.jsx("span",{ref:o,className:"block w-max whitespace-nowrap",children:t})}),g.jsx("span",{ref:s,"aria-hidden":e,className:`flex w-max items-center justify-self-start ${i}`,style:{opacity:e?0:1},children:n})]})}const ps=new WeakSet;function ol(t){const e=Ua();if(!e||ps.has(t))return;ps.add(t);const a=new Map;let n=0;e.drive(o=>{let s=!1;const r=t.querySelectorAll("[data-glass-host]");for(const c of t.matches("[data-glass-host]")?[t,...r]:r){const u=c.getBoundingClientRect(),i=`${u.left.toFixed(2)}|${u.top.toFixed(2)}|${u.width.toFixed(2)}|${u.height.toFixed(2)}`;i!==a.get(c)&&(a.set(c,i),c.dispatchEvent(new Event("glass-measure")),s=!0)}return n=s?0:n+o,n<.25&&t.isConnected?!0:(ps.delete(t),!1)})}function Ns(){return g.jsx("style",{href:"liquid-glass",precedence:"default",children:al})}function yo({material:t="clear",droplet:e="none",tint:a=.6,blur:n=0,backdrop:o,live:s=!1,slack:r=0,except:c,trigger:u,disabled:i=!1,swell:d=!0,pulse:p,pulseHold:m,pull:x=!0,restHeight:y,optics:$}){const R=N.useRef(null),E=N.useRef(e);E.current=e;const v=Math.max(0,typeof r=="number"?r:r.x??0),T=Math.max(0,typeof r=="number"?r:r.y??0),B=typeof r=="object"&&!!r.fixedWidth,b=N.useRef({tint:a,blur:n,optics:$,restHeight:y});b.current={tint:a,blur:n,optics:$,restHeight:y};const U=N.useRef(null);N.useEffect(()=>U.current?.(),[e,a,n,$,y]);const V=N.useRef(null),de=N.useRef(m);de.current=m;const ne=N.useRef(null),le=N.useRef(e);N.useEffect(()=>{const D=le.current;le.current=e,D!==e&&D!=="none"&&e!=="none"&&ne.current?.()},[e]);const w=N.useRef(p);return N.useEffect(()=>{Object.is(w.current,p)||(w.current=p,V.current?.())},[p]),N.useEffect(()=>{const D=R.current,k=D?.parentElement,F=D?.getContext("2d"),P=i?null:Ua();if(!D||!k||!F||!P)return;const te=t==="clear";let L=0,X=0,Y=!1,q=null,Ne=null,Me=[1,1,1],se=[[1,1,1],[1,1,1]],Ue=null,Ye=1,Je=null,xe=!1,Fe=1,Ce=!1,at=!1,Qe=!1,je=!1,Dt=!1;const I={canvas:document.createElement("canvas"),ctx:null,key:"",at:0,stale:!0,fill:"",size:"",lx:0,ly:0,sx:0,sy:0,pinned:[],painted:[],pins:[],rigid:!1,ex:0,ey:0,a:1,d:1,e:0,f:0,box:{left:0,top:0,right:0,bottom:0},read:"",scrolled:!1,timer:0,near:void 0},Lt={x:0,v:0},ft={x:0,v:0},xt={x:0,v:0},Rt={x:1,v:0},W={x:0,v:0};let nt=[];const Ve=[],ia=(qe,Kt,Zt,Ft)=>{const aa=`${Kt.toFixed(1)}|${Zt.toFixed(3)}|${Ft.toFixed(3)}`;if(Ve[qe]===aa)return;Ve[qe]=aa;const ca=nt[qe].el.style;ca.setProperty("--glass-drop-x",`${Kt.toFixed(1)}px`),ca.setProperty("--glass-drop-size",Zt.toFixed(3)),ca.setProperty("--glass-drop-out",Ft.toFixed(3))};let Pt=0,mt=0,qt=0,Bt=0;const zt=[];let At=0,K=0,ve=0,ee=!1;const ce=()=>{ee=!1,je?(ft.v+=Oo.x,xt.v+=Oo.y):ve=hn};let Se=0,He=0,Te="",Mt="",Nt="";const Ae=qe=>{Te!==qe&&(Te=qe,qe?k.style.setProperty("--glass-bend",qe):k.style.removeProperty("--glass-bend"))},rt=()=>1+2*el/Math.max(L,1),$e={canvas:D,ctx:F,dirty:!0,visible:!1,button:d,pull:x&&d,grow:1,step:(qe,Kt)=>{if(Kt){Lt.x=ft.x=xt.x=Lt.v=ft.v=xt.v=0,W.x=Y&&E.current==="apart"?1:0,W.v=0;for(const Ee of zt)Ee.x=W.x,Ee.v=0;return At=W.x?0:1,He=je?1:0,K=ve=Se=0,ee=!1,Ae(""),Rt.x=1,$e.grow=1,Fe!==1&&($e.dirty=!0),Fe=1,!1}const Zt=K>0;K=Math.max(0,K-qe);const Ft=ve>0;ve=Math.max(0,ve-qe);const aa=je||Zt||Ft?1:0,ca=Qe||d&&$e.held===!0||Zt,Xt=ca?Math.min(cn,rt()):aa?Math.min(Qi,rt()):1,Aa=pt(Lt,ca?1:0,ua.press,qe),pa=pt(ft,aa,ua.hoverX,qe),Ha=pt(xt,aa,ua.hoverY,qe),qa=pt(Rt,Xt,ua.press,qe),C=E.current==="apart"&&$e.visible&&!Qe,O=nt.length>0;let H=Y?pt(W,C?1:0,O?C?ua.budBody:ua.budIn:C?ua.dropletOut:ua.dropletIn,qe):!1;Bt=O&&C?Bt+qe:0;for(let Ee=0;Ee<nt.length;Ee++){const re=C&&Bt>=Da.wait+(Ee?Da.lead+(Ee-1)*Da.stagger:0);(pt(zt[Ee]??={x:0,v:0},re?1:0,re?ua.budOut:ua.budIn,qe)||C&&!re)&&(H=!0)}At=G(At+(C?-1:1)*qe*12),ee&&(C||W.x<fn)&&ce(),Se=G(Se+((Zt?1:0)-Se)*Math.min(1,qe*(Zt?Ro.in:Ro.out))),!Zt&&Se<.004&&(Se=0),He=G(He+(aa-He)*Math.min(1,qe*(aa>He?Ro.even:Ro.back)));const J=Se*Ro.amount*2*un;Ae(Se?`${(1+J*(ft.x-He)*X/Math.max(L,1)).toFixed(4)} ${(1+J*(xt.x-He)).toFixed(4)}`:""),$e.grow=Rt.x;const be=1-Fe>.004;return Fe=be?Fe+(1-Fe)*Math.min(1,qe*14):1,Aa||pa||Ha||qa||H||Zt||Ft||ee||Se>0||be||te&&s&&$e.visible},lens:qe=>{if(qe){L=k.offsetWidth,X=k.offsetHeight;const z=getComputedStyle(k),ie=Ge=>Ge.endsWith("%")?Math.min(L,X)*parseFloat(Ge)/100:parseFloat(Ge)||0,ue=ie(z.borderTopLeftRadius);q=ue>=Math.min(L,X)/2-.5?null:ue;const Pe=[ue,ie(z.borderTopRightRadius),ie(z.borderBottomRightRadius),ie(z.borderBottomLeftRadius)];Ne=q!==null&&Pe.some(Ge=>Math.abs(Ge-ue)>.01)?Pe:null;const et=Y,Ke=E.current==="none"?[]:[...k.children].filter(Ge=>Ge.hasAttribute("data-glass-drop"));Y=Ke.length>0;const ct=Ke.length===1?Ke[0].dataset.glassDrop:"",gt=ct==="above"||ct==="beside";nt=Ke.length>1||gt?Ke.map(Ge=>({x:Ge.offsetLeft+k.clientLeft+Ge.offsetWidth/2-L/2,y:Ge.offsetTop+k.clientTop+Ge.offsetHeight/2-X/2,r:Ge.offsetWidth/2,el:Ge})).sort((Ge,tt)=>Ge.x-tt.x).slice(0,4):[],Ve.length=0,Pt=nt.length>1?Math.max(0,L/2-(nt[0].x-nt[0].r-Math.max(0,nt[1].x-nt[1].r-nt[0].x-nt[0].r))):0,mt=ct==="above"?Math.max(0,-X/2-(nt[0].y-nt[0].r)):0,qt=ct!=="beside"?0:nt[0].x<0?-Math.max(0,-L/2-(nt[0].x-nt[0].r)):Math.max(0,nt[0].x+nt[0].r-L/2),Y!==et&&P.wake();const Tt=P.resolveColor(wo(k.parentElement));if(Me=[Tt[0],Tt[1],Tt[2]],te){const Ge=b.current.optics,tt=.2126*Me[0]+.7152*Me[1]+.0722*Me[2],De=Ge?.tintColor||getComputedStyle(k).getPropertyValue("--glass-tint").trim()||(tt>.5?"":Ge?.dark?.tintColor??""),St=De?P.resolveColor(De):null,Qt=St?[St[0],St[1],St[2]]:tt>.5?[1,1,1]:[0,0,0],Vt=.2126*Qt[0]+.7152*Qt[1]+.0722*Qt[2]>.5?"light":"dark";k.dataset.glassTone!==Vt&&(k.dataset.glassTone=Vt),xe=Vt==="dark",se=[Qt,Qt];const oa=xe?{...Ge,...Ge?.dark}:Ge,Xe=oa?.borderColor&&(oa.borderAlpha??0)>0?P.resolveColor(oa.borderColor):null;Ue=Xe?[[Xe[0],Xe[1],Xe[2]],[Xe[0],Xe[1],Xe[2]]]:null,Ye=Xe?G((oa?.borderAlpha??0)*Xe[3]):1;const Ot=(oa?.outlineAlpha??0)>0?P.resolveColor(oa?.outlineColor||"#000000"):null;Je=Ot?{color:[Ot[0],Ot[1],Ot[2]],alpha:G((oa?.outlineAlpha??0)*Ot[3])}:null,Fe=1,at=!0}else{const Ge="glassReady"in k.dataset,tt=k.style.transition;k.style.transition="none",Ge&&delete k.dataset.glassReady;const De=getComputedStyle(k),St=P.resolveColor(De.backgroundColor),Qt=De.borderTopStyle==="solid"&&parseFloat(De.borderTopWidth)||0,Vt=P.resolveColor(De.borderTopColor),oa=De.backgroundImage!=="none"||De.borderTopStyle!=="solid"&&De.borderTopStyle!=="none";Ge&&(k.dataset.glassReady="",getComputedStyle(k).backgroundColor),k.style.transition=tt;const Xe=to(Me,[St[0],St[1],St[2]],St[3]),Ot=Qt>0&&Vt[3]>.02?to(Xe,[Vt[0],Vt[1],Vt[2]],Vt[3]):null;Ce=oa||St[3]<.02&&!Ot;const ma=at?to(se[0],se[1],Fe):Xe,_t=at&&Ue?to(Ue[0],Ue[1],Fe):Ot??Xe,ga=at&&(ma.some((Fa,Sa)=>Math.abs(Fa-Xe[Sa])>.004)||!!Ue!=!!Ot);se=[ma,Xe],Ue=Ot?[_t,Ot]:null,Fe=ga?0:1,at=!0,ga&&P.wake()}}if(L<2||X<2)return null;if(Ce)return Dt&&(Dt=!1,delete k.dataset.glassReady),null;const Kt=G(Lt.x,-.12,1.15),Zt=Math.max(.5,Rt.x),Ft=Re(1,Math.min(cn,rt()),Kt)/Zt,aa=X*un/Zt,ca=nt.length>0,Xt=Y?G(W.x,0,ca?1.2:1.06):0,Aa=ca?Pt*Xt:X*(1+tl)*Xt,pa=mt*(1-Xt),Ha=Math.abs(qt)*(1-Xt),qa=Math.sign(qt),C=Math.max(1,b.current.restHeight??X),O=X/2*Ft+aa*xt.x,H=(L/2-X/2)*Ft+aa*Re(ft.x-xt.x,ft.x*.5,bt(0,.15,Xt)),J=ca?Math.ceil((nt[nt.length-1].x-(L/2-Pt))*Da.overshoot)+2:0,be=Math.max(L/2*Ft+aa*ft.x,!ca&&Xt>.001?H+O:0),Ee=$e.pulled?.sx??1,re=$e.pulled?.sy??1,Ze=Ee===1&&re===1?0:Math.max(L,X)<=Gt.smallUntil?Gt.smallStretchMax:Gt.stretchMax,kt=d?Math.ceil(Qn(X)/4)+3:0,We=b.current.optics,dt=(We?.shadow??1)>0,Ie=(d?34:34*.6)*Math.max(.05,We?.shadowSoftness??1)*1.5,Et=((d?22:22*.5)*Math.max(0,We?.shadowOffset??1)*1.6+Ie)/Ao,$t=dt&&(We?.shadowSoftness??1)>1?Math.ceil(C*Ie/Ao)+8:0,Ht=We?.bendMode!=="bezel"?0:We.bendDepth===void 0?Math.min(.3*Math.min(L,X),36):G(We.bendDepth)*Math.min(L,X)/2,ht=Ht>0?{depth:Ht,bend:(We?.refraction??2)*.5*Ht,zoom:We?.zoom,split:.2*Math.max(0,We?.dispersion??.6),shine:We?.rimShine}:void 0,Z=ht&&ht.bend<0?Math.ceil(-ht.bend)+2:0,pe=z=>Math.max(8,Math.ceil(be*(1+z)-L/2+2),kt,J,$t,Z,qt?Math.ceil(Math.abs(qt))+10:0),_e=z=>Math.max(10,Math.ceil(O*(1+z)-X/2+2),kt,Math.ceil($t/3),Z,mt?Math.ceil(mt)+10:0),lt=pe(Ze),ot=_e(Ze),oe=Math.max(dt?Math.round(C*Math.max(.8,Et+.08)+4)+($t?8:0):ot,Z),we=ot+(v>0||T>0?(hs-(Math.ceil(X)+ot+oe)%hs)%hs:0),fe=Ze?{x:lt-pe(0),top:ot-_e(0)}:void 0,Wt=v>0&&!B?(fs-(Math.ceil(L)+2*lt)%fs)%fs:0,Yt=`${lt+L/2}px ${we+X/2}px`,Jt=Ee===1&&re===1?"":`${(1/Ee).toFixed(6)} ${(1/re).toFixed(6)}`;(Jt!==Mt||Jt&&Yt!==Nt)&&(D.style.transformOrigin=Nt=Yt,D.style.scale=Mt=Jt);const wt=k.getBoundingClientRect(),l=G(Lt.x),h=C/Ao,S=Re(Ao*.42,62,l),A=q===null?999:q*(O/(X/2)),j=Ne?Ne.map(z=>z*(O/(X/2))):void 0,{tint:M,blur:f,optics:_}=b.current,Q=Math.max(G(_?.light??1,0,3),1e-4),ge=X*.34*re*bt(0,.15,Xt)*(1-bt(.8,1,Xt)),ke=Math.hypot(O*re,Aa*Ft*Ee/2)-O*re,he=ca?nt.flatMap((z,ie)=>{const ue=Math.min(zt[ie]?.x??0,1+Da.overshoot),Pe=Re(Da.seed,1,bt(0,Math.min(1,Da.grown+ie*Da.grownStep),ue)),et=Re(Re(nt[0].x,z.x,G(Da.from)),z.x,ue);if(ia(ie,et-z.x,Pe,G(ue)),ue<=.001)return[];const Ke=C*Da.softness*bt(0,.15,ue)*(1-bt(.8,1,ue));return[{x:et,y:z.y+pa/2,r:z.r*Pe,k:Ke*(1-.6*At)}]}):void 0;return{left:-lt-k.clientLeft,top:-we-k.clientTop,width:L+2*lt+Wt,height:X+we+oe,room:fe,unit:h,cx:lt+L/2,cy:we+X/2-pa/2,hx:((L/2-Aa/2)*Ft+aa*ft.x)*Ee+Ha/2,hy:O*re+pa/2,radius:A,corners:j,bodyX:-Aa/2*Ft*Ee+qa*Ha/2,droplets:he,droplet:!ca&&Xt>.001?{x:H*Ee,r:O*re,k:Re(ge,Math.min(ge,4*ke),At)}:void 0,bevel:(q===null?S:Math.min(S,A/h*1.2))*Math.max(.05,_?.bevel??1),band:q===null||Y?void 0:S*.35*Math.max(.05,_?.bendDepth??1),shadow:.12*Re(.55,1,l)*Math.max(0,_?.shadow??1)/Q,shadowSoftness:34*Re(.6,1,l)*Math.max(.05,_?.shadowSoftness??1),shadowOffset:22*Re(.5,1,l)*Math.max(0,_?.shadowOffset??1),shadowFlush:_?.shadowFlush,strength:Q,tune:_&&{rim:_.rim,rimWidth:_.rimWidth,fresnel:_.fresnel,inner:_.inner,reflection:_.reflection,caustic:_.caustic,mirror:_.mirror,bendCurve:_.bendCurve,bendDepth:_.bendDepth,saturation:_.saturation,frostEdge:_.frostEdge},color:to(se[0],se[1],Fe),border:Ue?to(Ue[0],Ue[1],Fe):void 0,borderAlpha:te?Ye:void 0,borderWidth:te?_?.borderWidth:void 0,outline:te&&Je?{...Je,width:Math.max(0,_?.outlineWidth??1)}:void 0,surface:Me,edgeClear:.2,cursorLight:_?.cursorLight??!0,pointerLight:!0,reflection:te?{height:C,live:s,paint:(z,ie)=>{const ue=k.getBoundingClientRect(),Pe={left:ue.left+(ue.width-L)/2-lt,top:ue.top+(ue.height-X)/2-we,width:L+2*lt+Wt,height:X+we+oe};zs(z,(o?k.closest(o):null)??document.body,Pe,ie,{skip:et=>et===k||et.hasAttribute("data-glass-skip")||!!c&&et.matches(c),onStale:Le})}}:void 0,refraction:te?{paint:z=>{z.translate(lt,we);const ie=tr(Me),ue=ie!==I.fill;I.fill=ie,z.fillStyle=ie,z.fillRect(-lt,-we,L+2*lt+Wt,X+we+oe);const Pe=(o?k.closest(o):null)??document.body,et=k.getBoundingClientRect(),Ke=et.left+(et.width-L)/2,ct=et.top+(et.height-X)/2,gt=z.canvas,Tt=`${gt.width}:${gt.height}:${Math.round(Ke*2)}:${Math.round(ct*2)}:${Math.round(scrollX)}:${Math.round(scrollY)}`,Ge=performance.now();I.ctx||(I.ctx=I.canvas.getContext("2d"));const tt={left:Ke-lt,top:ct-we,right:Ke+L+lt,bottom:ct+X+oe},De=Ke-I.lx+scrollX-I.sx,St=ct-I.ly+scrollY-I.sy,Qt=I.pinned.filter(sa=>{const Ut=sa.getBoundingClientRect();return Ut.width>0&&Ut.height>0&&Ut.right>tt.left&&Ut.left<tt.right&&Ut.bottom>tt.top&&Ut.top<tt.bottom}),Vt=scrollX===I.sx&&scrollY===I.sy?Qt.every(sa=>I.painted.includes(sa)):I.rigid&&!Qt.length&&!I.pins.some(sa=>sa.right>De-lt&&sa.left<De+L+lt&&sa.bottom>St-we&&sa.top<St+X+oe),oa=!s&&Vt&&I.size===`${gt.width}:${gt.height}`&&Math.abs(De)<.05&&Math.abs(St)<.05,Xe=z.getTransform(),Ot=Tt!==I.key,ma=!s&&I.ex+I.ey>0&&Vt&&Xe.a===I.a&&Xe.d===I.d&&De-lt>I.box.left-.05&&St-we>I.box.top-.05&&De+L+lt<I.box.right+.05&&St+X+oe<I.box.bottom+.05,_t=I.scrolled;I.scrolled=!1,I.near!==$e.near&&(I.near=$e.near,I.stale=!0);const ga=Ge-I.at>(s?12:120),Fa=oa&&_t,Sa=!!I.ctx&&(I.stale||(ma?ue:Ot&&!oa||ga&&!Fa));if(clearTimeout(I.timer),I.timer=0,I.ctx&&Sa){I.stale=!1,I.key=Tt,I.at=Ge,I.size=`${gt.width}:${gt.height}`,I.lx=Ke,I.ly=ct,I.sx=scrollX,I.sy=scrollY;const sa=s?0:v,Ut=s?0:T,Va=Math.round(sa*Xe.a),ro=Math.round(Ut*Xe.d);I.ex=Va,I.ey=ro,I.a=Xe.a,I.d=Xe.d,I.e=Xe.e,I.f=Xe.f,I.box={left:-lt-sa,top:-we-Ut,right:L+lt+sa,bottom:X+oe+Ut};const Eo={left:tt.left-sa,top:tt.top-Ut,right:tt.right+sa,bottom:tt.bottom+Ut};(I.canvas.width!==gt.width+2*Va||I.canvas.height!==gt.height+2*ro)&&(I.canvas.width=gt.width+2*Va,I.canvas.height=gt.height+2*ro);const Wa=I.ctx;Wa.setTransform(1,0,0,1,0,0),Wa.clearRect(0,0,I.canvas.width,I.canvas.height),Wa.setTransform(Xe.a,Xe.b,Xe.c,Xe.d,Xe.e+Va,Xe.f+ro);const ja={pinned:[],touched:!1,loose:!1};Do(Wa,Pe,{origin:{left:Ke,top:ct},region:Eo,pinnedIn:tt,skip:Na=>Na===k||Na.hasAttribute("data-glass-skip")||!!$e.near?.includes(Na)||!!c&&Na.matches(c),onStale:()=>{I.stale=!0,$e.dirty=!0,P.wake()},found:ja}),I.pinned=ja.pinned,I.rigid=!ja.loose,I.painted=[],I.pins=[];for(const Na of ja.touched?ja.pinned:[]){const na=Na.getBoundingClientRect();na.width>0&&na.height>0&&na.right>tt.left&&na.left<tt.right&&na.bottom>tt.top&&na.top<tt.bottom&&(I.painted.push(Na),I.pins.push({left:na.left-Ke,top:na.top-ct,right:na.right-Ke,bottom:na.bottom-ct}))}}z.save(),z.setTransform(1,0,0,1,0,0);const Ya=ma&&!Sa,za=Ya?-Math.round(I.ex+I.a*De+I.e-Xe.e):-I.ex,Mo=Ya?-Math.round(I.ey+I.d*St+I.f-Xe.f):-I.ey;z.drawImage(I.canvas,za,Mo),z.restore(),(Ya?!oa||!_t&&Ge-I.at>Zo.after:Fa&&ga&&!Sa)&&or(sa=>I.timer=sa,()=>{I.stale=!0,$e.repaint=!0,P.wake()});const ea=`${gt.width}:${gt.height}:${za}:${Mo}`,Ea=ea!==I.read;return I.read=ea,Ya&&Ea&&(ar=Ge),Sa||ue||Ea},refract:Re(44,37,l)*Math.max(0,_?.refraction??1),magnify:Math.max(0,_?.magnify??0),dispersion:Math.max(0,_?.dispersion??.12),blurCenter:Math.max(0,_?.clearBlur??.35),blurEdge:Math.max(0,_?.clearBlurEdge??2.2),frost:G(xe?_?.dark?.tint??M:M),blur:f,blurMix:_?.frostMix,radial:_?.bendMode==="radial"?.065*Math.max(0,_?.refraction??1):void 0,bezel:ht}:void 0,screenX:wt.left+wt.width/2,screenY:wt.top+wt.height/2,scale:wt.width/Math.max(L*Ee,.001)}},drawn:()=>{Dt||(Dt=!0,k.dataset.glassReady="")},lost:()=>{delete k.dataset.glassReady,$e.grow=1}},ye=()=>k.matches(":disabled, [aria-disabled='true']"),Le=()=>{$e.dirty=!0,P.wake()};U.current=Le,ne.current=()=>{!d||k.matches(":disabled")||(Y&&E.current==="merged"&&W.x>=fn?ee=!0:ce(),Le())},V.current=()=>{!d||k.matches(":disabled")||(je&&(ft.v+=Oo.x,xt.v+=Oo.y),K=Math.max(0,de.current??hn),P.light($e),Le())},dn.set(k,()=>{P.light($e),Le()});const Oe=()=>dn.delete(k),Be=()=>{!d||ye()||(Qe=!0,P.wake())},me=()=>{Qe=!1,P.wake()},ze=qe=>{!d||qe.pointerType!=="mouse"||ye()||(je=!0,Le())},it=()=>{Qe=!1,je=!1,Le()},ut=(u?k.closest(u):null)??k;ut!==k&&($e.pressArea=ut),ut.addEventListener("pointerdown",Be),ut.addEventListener("pointerup",me),ut.addEventListener("pointercancel",me),ut.addEventListener("pointerenter",ze),ut.addEventListener("pointerleave",it);const la=new IntersectionObserver(([qe])=>{$e.visible=qe.isIntersecting,Le()});la.observe(k);const va=new ResizeObserver(Le);va.observe(k),k.addEventListener("glass-measure",Le);const ya=new MutationObserver(Le);ya.observe(k,{childList:!0,attributes:!0,attributeFilter:["class","disabled","aria-pressed","aria-checked","aria-selected","aria-expanded","data-state"]});const Ma=qe=>{const Kt=qe.target instanceof Element?qe.target:null;if(!Kt)I.scrolled=!0;else if(Kt.contains(k))I.stale=!0;else{const Zt=Kt.getBoundingClientRect(),Ft=D.getBoundingClientRect();if(!(Zt.right>Ft.left&&Zt.left<Ft.right&&Zt.bottom>Ft.top&&Zt.top<Ft.bottom))return}$e.repaint=!0,P.wake()};return te&&addEventListener("scroll",Ma,{passive:!0,capture:!0}),P.add($e),()=>{P.remove($e),clearTimeout(I.timer),F.clearRect(0,0,D.width,D.height),la.disconnect(),va.disconnect(),k.removeEventListener("glass-measure",Le),ya.disconnect(),removeEventListener("scroll",Ma,{capture:!0}),ut.removeEventListener("pointerdown",Be),ut.removeEventListener("pointerup",me),ut.removeEventListener("pointercancel",me),ut.removeEventListener("pointerenter",ze),ut.removeEventListener("pointerleave",it),delete k.dataset.glassReady,delete k.dataset.glassTone,k.style.removeProperty("--glass-bend");for(const qe of nt)for(const Kt of["--glass-drop-x","--glass-drop-size","--glass-drop-out"])qe.el.style.removeProperty(Kt);D.style.scale="",U.current=null,V.current=null,ne.current=null,Oe()}},[t,o,s,v,T,B,c,u,i,d,x]),g.jsxs(g.Fragment,{children:[g.jsx(Ns,{}),g.jsx("canvas",{ref:R,"aria-hidden":!0,style:{position:"absolute",zIndex:-1,maxWidth:"none",pointerEvents:"none",width:0,height:0}})]})}const sl={sm:"h-8 gap-1.5 px-4 text-[13px] [&_svg]:size-3.5",md:"h-10 gap-2 px-5 text-sm [&_svg]:size-4",lg:"h-12 gap-2 px-6 text-[15px] [&_svg]:size-[18px]",xl:"h-16 gap-2.5 px-8 text-lg [&_svg]:size-5"},nl={clear:"border border-black/10 bg-white/60 text-neutral-900 shadow-sm backdrop-blur-md dark:border-white/15 dark:bg-white/10 dark:text-white data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-neutral-900",tinted:""};function mn({children:t,material:e="clear",size:a="md",icon:n,iconPosition:o="end",tint:s,pull:r=!0,asChild:c=!1,tempo:u,className:i="",type:d="button",...p}){const m=c?`${N.Children.only(t).props.className??""} ${i}`:i,y=`inline-flex shrink-0 cursor-pointer items-center justify-center ${/(^|\s)!?rounded-/.test(m)?"":"rounded-full"} font-semibold whitespace-nowrap select-none outline-none focus-visible:ring-2 focus-visible:ring-[#3291FF] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40 aria-disabled:opacity-40 [&_svg]:shrink-0 ${sl[a]} ${nl[e]}`,$=R=>g.jsxs(g.Fragment,{children:[g.jsx(yo,{material:e,tint:s,pull:r}),n&&o==="start"&&g.jsx(Lo,{children:n}),g.jsx(Lo,{children:R}),n&&o==="end"&&g.jsx(Lo,{children:n})]});if(c){const R=N.Children.only(t);return N.cloneElement(R,{...p,"data-glass-host":"","data-glass-tempo":u,className:`${y} ${R.props.className??""} ${i}`},$(R.props.children))}return g.jsx($r,{"data-glass-host":"","data-glass-tempo":u,type:d,className:`${y} ${i}`,...p,children:$(t)})}const It={span:420,reach:1.15,in:360,release:220,run:1100,ramp:140,ringIn:120,peek:.08,tight:28,pull:.16,falloff:.45,haze:16,crest:22,trough:8,wake:14,split:2},rl=120,il=`#version 300 es
in vec2 aPos;
out vec2 vUV;
void main() {
  vUV = aPos * 0.5 + 0.5;
  vUV.y = 1.0 - vUV.y;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`,ll=`#version 300 es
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
}`,Uo=.19;function cl(t,e,a,n){const o=c=>c*t*Math.exp(-c/a)+e*Math.exp(-2*c/a);if(t*a/Math.E+e*Math.exp(-96/a)<Uo)return 0;if(o(n)>=Uo)return n;let s=Math.min(a,n);if(o(s)<Uo)return s;let r=n;for(let c=0;c<24;c++){const u=(s+r)/2;o(u)>=Uo?s=u:r=u}return r}let co;function nr(){if(co!==void 0)return co;co=null;const t=document.createElement("canvas"),e=t.getContext("webgl2",{alpha:!0,premultipliedAlpha:!0,antialias:!1,depth:!1,stencil:!1}),a=document.createElement("canvas"),n=a.getContext("2d");if(!e||!n)return null;const o=(d,p)=>{const m=e.createShader(d);return m?(e.shaderSource(m,p),e.compileShader(m),m):null},s=o(e.VERTEX_SHADER,il),r=o(e.FRAGMENT_SHADER,ll),c=e.createProgram();if(!s||!r||!c)return null;if(e.attachShader(c,s),e.attachShader(c,r),e.linkProgram(c),!e.getProgramParameter(c,e.LINK_STATUS)){for(const d of[s,r])e.getShaderParameter(d,e.COMPILE_STATUS)||console.warn("[liquid-glass] gather shader failed to compile",e.getShaderInfoLog(d));return null}e.useProgram(c),e.bindBuffer(e.ARRAY_BUFFER,e.createBuffer()),e.bufferData(e.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),e.STATIC_DRAW);const u=e.getAttribLocation(c,"aPos");e.enableVertexAttribArray(u),e.vertexAttribPointer(u,2,e.FLOAT,!1,0,0),e.uniform1i(e.getUniformLocation(c,"uPage"),0);const i={};for(const d of["uRes","uDpr","uO","uSpan","uReach","uScale","uGather","uHaze","uFront","uWidth","uRing","uLean","uWave","uSplit","uKeep","uKeepR","uKeepSoft"])i[d]=e.getUniformLocation(c,d);return t.setAttribute("aria-hidden","true"),t.setAttribute("data-glass-skip",""),t.setAttribute("data-glass-gather",""),t.style.cssText="position:fixed;z-index:2147482999;pointer-events:none;margin:0",t.addEventListener("webglcontextlost",()=>{mo?.end(),co=null}),co={canvas:t,gl:e,at:i,tex:null,tw:0,th:0,picture:a,ctx:n},co}let mo=null;const ms=t=>t*t*(3-2*t);function rr(t,e,a,n){if(!ir())return null;const o=Ua(),s=nr();if(!o||!s)return null;const{canvas:r,gl:c,at:u,picture:i,ctx:d}=s,p=Math.max(120,e.span??It.span),m=p*It.reach,x=Math.max(0,Math.floor(t.x-m)),y=Math.max(0,Math.ceil(e.above??0),Math.floor(t.y-m)),$=Math.min(innerWidth,Math.ceil(t.x+m)),R=Math.min(innerHeight,Math.ceil(t.y+m)),E=$-x,v=R-y;if(E<8||v<8)return null;const T=Math.min(2,devicePixelRatio||1),B=mo?.gather??0;mo?.end();const b=xe=>xe.hasAttribute("data-glass-skip")||!!e.skip?.(xe);let U=!1;const V=()=>{U=!1,d.setTransform(T,0,0,T,0,0),d.fillStyle=wo(document.body),d.fillRect(0,0,E,v),Do(d,document.body,{origin:{left:x,top:y},region:{left:x,top:y,right:$,bottom:R},skip:b,onStale:()=>void(U=!0)}),c.texSubImage2D(c.TEXTURE_2D,0,0,0,c.RGBA,c.UNSIGNED_BYTE,i),c.generateMipmap(c.TEXTURE_2D)},de=()=>document.getAnimations().some(xe=>{if(xe.playState!=="running")return!1;const Fe=xe.effect?.target;if(!Fe)return!1;for(let at=Fe;at;at=at.parentElement)if(b(at))return!1;const Ce=Fe.getBoundingClientRect();return Ce.width>0&&Ce.height>0&&Ce.right>x&&Ce.left<$&&Ce.bottom>y&&Ce.top<R});i.width=Math.round(E*T),i.height=Math.round(v*T),r.width=i.width,r.height=i.height,r.style.left=`${x}px`,r.style.top=`${y}px`,r.style.width=`${E}px`,r.style.height=`${v}px`,c.viewport(0,0,r.width,r.height),c.activeTexture(c.TEXTURE0),!s.tex||s.tw!==i.width||s.th!==i.height?(s.tex&&c.deleteTexture(s.tex),s.tex=c.createTexture(),c.bindTexture(c.TEXTURE_2D,s.tex),c.texParameteri(c.TEXTURE_2D,c.TEXTURE_WRAP_S,c.CLAMP_TO_EDGE),c.texParameteri(c.TEXTURE_2D,c.TEXTURE_WRAP_T,c.CLAMP_TO_EDGE),c.texParameteri(c.TEXTURE_2D,c.TEXTURE_MAG_FILTER,c.LINEAR),c.texParameteri(c.TEXTURE_2D,c.TEXTURE_MIN_FILTER,c.LINEAR_MIPMAP_LINEAR),c.texStorage2D(c.TEXTURE_2D,Math.floor(Math.log2(Math.max(i.width,i.height)))+1,c.RGBA8,i.width,i.height),s.tw=i.width,s.th=i.height):c.bindTexture(c.TEXTURE_2D,s.tex),V();let ne=performance.now();const le=G(p/600,.25,1),w=.5*m/Math.sqrt(It.tight);c.uniform2f(u.uRes,E,v),c.uniform1f(u.uDpr,T),c.uniform2f(u.uO,t.x-x,t.y-y),c.uniform1f(u.uSpan,p),c.uniform1f(u.uReach,m),c.uniform1f(u.uScale,le),c.uniform1f(u.uWidth,w);const D=It.pull,k=It.falloff*p,F=(e.haze??It.haze)*le;c.uniform2f(u.uLean,D,It.falloff),c.uniform4f(u.uWave,e.haze??It.haze,It.crest,It.trough,It.wake),c.uniform1f(u.uSplit,It.split);const P=e.keep&&parseFloat(getComputedStyle(e.keep).borderTopLeftRadius)||0,te=Math.max(0,e.soft??0);let L="";const X=()=>{const xe=e.keep?.getBoundingClientRect(),Fe=xe?`${xe.left},${xe.top},${xe.width},${xe.height}`:"";if(!xe||Fe===L)return;L=Fe,c.uniform4f(u.uKeep,xe.left+xe.width/2-x,xe.top+xe.height/2-y,xe.width/2,xe.height/2),c.uniform1f(u.uKeepR,Math.min(xe.width/2,xe.height/2,P));const Ce=e.keep instanceof HTMLElement&&e.keep.offsetWidth?xe.width/e.keep.offsetWidth:1;c.uniform1f(u.uKeepSoft,te*Ce)};c.uniform4f(u.uKeep,0,0,0,0),c.uniform1f(u.uKeepR,0),c.uniform1f(u.uKeepSoft,0),X();const Y=performance.now();let q=!1,Ne=()=>{};const Me=()=>{q||(q=!0,Ne(),removeEventListener("scroll",se,{capture:!0}),removeEventListener("resize",Me),r.remove(),mo===Ue&&(mo=null))},se=()=>{n?.()||Me()},Ue={end:Me,gather:B};mo=Ue;let Ye=!0;const Je=()=>{if(q)return!1;const xe=performance.now();n?.()||(U?V():xe-ne>=rl&&(ne=xe,de()&&V())),e.keep?.isConnected&&!n?.()&&X();const Fe=a(xe-Y,B,m);if(!Fe)return Me(),!1;Ue.gather=Fe.gather;const Ce=Fe.ring>0?m:cl(Math.abs(Fe.gather)*D,Math.abs(Fe.haze)*F,k,m);if(Ce<=0)return Ye||(Ye=!0,c.clearColor(0,0,0,0),c.clear(c.COLOR_BUFFER_BIT)),!0;Ye=!1,c.uniform1f(u.uGather,Fe.gather),c.uniform1f(u.uHaze,Fe.haze),c.uniform1f(u.uFront,Fe.front),c.uniform1f(u.uRing,Fe.ring),c.clearColor(0,0,0,0),c.clear(c.COLOR_BUFFER_BIT);const at=Math.max(0,Math.floor((t.x-x-Ce-1)*T)),Qe=Math.min(r.width,Math.ceil((t.x-x+Ce+1)*T)),je=Math.max(0,Math.floor((t.y-y-Ce-1)*T)),Dt=Math.min(r.height,Math.ceil((t.y-y+Ce+1)*T)),I=Qe-at<r.width||Dt-je<r.height;return I&&(c.enable(c.SCISSOR_TEST),c.scissor(at,r.height-Dt,Math.max(0,Qe-at),Math.max(0,Dt-je))),c.drawArrays(c.TRIANGLES,0,3),I&&c.disable(c.SCISSOR_TEST),!0};return addEventListener("scroll",se,{capture:!0,passive:!0}),addEventListener("resize",Me),c.clearColor(0,0,0,0),c.clear(c.COLOR_BUFFER_BIT),document.body.appendChild(r),Ne=o.drive(Je),{end:Me,canvas:r}}function ir(){return typeof window>"u"||document.hidden||matchMedia("(prefers-reduced-motion: reduce)").matches?!1:!!Ua()&&!!nr()}function ul(t,e={}){let a=1;const n=rr(t,e,(o,s,r)=>{if(o<It.in){const m=o/It.in;return a=s+(1-s)*ms(m)*m,{gather:a,haze:a,front:0,ring:0}}const c=o-It.in,u=G(c/It.run);if(u>=1)return null;const i=a*Math.max(0,1-c/It.release)**2,d=(It.peek+(1-It.peek)*(1-(1-u)**2.4))*r,p=(1-u)**1.2*ms(G(c/It.ramp))*ms(G(c/It.ringIn));return{gather:i,haze:i,front:d,ring:p}});return n&&n.end}const gn=2;function dl(t,e={}){let a=0,n=0,o=0,s=0,r=!1;const c=rr(t,e,(u,i,d)=>({gather:a,haze:n,front:o*d,ring:s}),()=>r);return c&&{lean:(u,i=u)=>{a=G(u,0,gn),n=G(i)},ripple:(u,i)=>{o=G(u),s=G(i,0,gn)},still:()=>void(r=!0),end:c.end,canvas:c.canvas}}const _o={colorful:{colors:[[255,201,21],[126,196,255],[180,40,230],[235,100,160],[255,176,122],[154,160,255],[127,217,238]],ahead:[255,122,182],behind:[90,190,255]},green:{colors:[[53,186,0],[140,235,90],[0,196,110],[190,250,130],[40,160,60],[110,225,160],[90,210,40]],ahead:[196,255,120],behind:[0,150,70]},ocean:{colors:[[40,120,255],[90,200,255],[20,80,200],[120,230,240],[60,150,255],[150,180,255],[0,180,220]],ahead:[150,230,255],behind:[30,70,220]},sunset:{colors:[[255,140,60],[255,90,120],[255,200,80],[240,70,90],[255,170,120],[220,90,200],[255,120,80]],ahead:[255,220,120],behind:[200,60,160]},mono:{colors:[[240,240,245],[200,205,215],[255,255,255],[170,175,190],[225,228,235],[190,195,205],[245,245,250]],ahead:[255,255,255],behind:[160,165,180]}},lr={colorful:{colors:[[255,186,0],[70,160,255],[180,40,230],[235,90,150],[255,140,80],[120,110,255],[40,190,220]],ahead:[235,90,150],behind:[70,160,255]},green:{colors:[[53,186,0],[40,160,60],[0,196,110],[90,210,40],[0,150,70],[60,200,120],[70,180,20]],ahead:[53,186,0],behind:[0,150,70]},ocean:{colors:[[40,120,255],[20,80,200],[60,150,255],[0,140,220],[30,70,220],[90,130,255],[0,160,230]],ahead:[60,150,255],behind:[30,70,220]},sunset:{colors:[[255,140,60],[255,90,120],[240,150,40],[240,70,90],[255,120,80],[220,90,200],[235,100,60]],ahead:[255,140,60],behind:[200,60,160]},mono:{colors:[[150,154,162],[120,124,134],[175,178,186],[105,109,118],[140,144,152],[165,168,176],[128,132,140]],ahead:[175,178,186],behind:[100,104,112]}};function hl(t){for(const e in _o)if(_o[e]===t)return lr[e];return t}const uo={colour:.6,blur:.35,trail:.5};function fl(t){const e={...t};return e.strength*=uo.colour,e.rimStrength*=uo.colour,e.hairlineOpacity*=uo.colour,e.gatherGlow*=uo.colour,e.blur*=uo.blur,e.blurBehind*=uo.trail,(t.palette===_o.mono||t.palette===lr.mono)&&(e.hairlineOpacity=0),e.palette=hl(t.palette),e}function pl(t){const e={type:t,anticipation:.5,travel:2.28,launchGap:0,linger:-.35,rimFade:3.03,returnSpeed:1.45,pull:24,inhale:56,gatherGlow:.33,gatherDots:1,amplitude:34,lensWidth:150,aberration:.78,swell:22,blur:18,blurAhead:90,blurBehind:240,lead:130,tail:300,strength:.92,rimWidth:14,rimUnevenness:1,rimStrength:.82,rimSoftness:343,cornerRadius:62,rimPulse:.6,hairlineWidth:1.5,hairlineOpacity:.9,hairlineWhite:.95,hairlineLinger:.47,hairlineFade:3,orientation:.5,particleCount:64,particleSize:1.8,particleReach:150,particleFlight:30,particleGap:24,particleLife:2.19,particleSpread:1,palette:_o.colorful};return t!=="center"?e:{...e,anticipation:.25,travel:3.43,rimFade:2.51,hairlineLinger:.96,strength:.6,rimStrength:.6,aberration:0,gatherGlow:0,gatherDots:0,particleCount:89,particleLife:3.93,particleSpread:.64,palette:_o.green,cornerRadius:48,pull:14.4,inhale:33.6,amplitude:20.4,lensWidth:90,swell:13.2,blur:10.8,blurAhead:54,blurBehind:144,lead:78,tail:180,rimSoftness:205.8,particleReach:90,particleFlight:18,particleGap:11}}function cr(t){return t.anticipation+Math.max(t.travel*.6,t.linger+t.rimFade,t.linger+t.hairlineLinger+t.hairlineFade,t.particleLife)}function $s(t,e,a,n){const o=(s,r,c)=>{const u=1-s;return 3*u*u*s*r+3*u*s*s*c+s*s*s};return s=>{if(s<=0)return 0;if(s>=1)return 1;let r=0,c=1;for(let u=0;u<24;u++){const i=(r+c)/2;o(i,t,a)<s?r=i:c=i}return o((r+c)/2,e,n)}}const ur=$s(.22,1,.36,1);let ko=[.22,1,.36,1],xn=ur;function ml(t){const e=t.easeX1??.22,a=t.easeY1??1,n=t.easeX2??.36,o=t.easeY2??1;return e===.22&&a===1&&n===.36&&o===1?ur:((e!==ko[0]||a!==ko[1]||n!==ko[2]||o!==ko[3])&&(ko=[e,a,n,o],xn=$s(Math.min(Math.max(e,0),1),a,Math.min(Math.max(n,0),1),o)),xn)}const vn=$s(.42,0,.58,1),fa=(t,e,a)=>{const n=Math.min(Math.max((a-t)/(e-t),0),1);return n*n*(3-2*n)};function dr(){return{ox:0,oy:0,tilt:0,spine:0,radius:0,moved:0,squash:1,time:0,energy:0,swell:0,width:0,height:0,gravity:0,glow:0,clearRadius:0,hairClearRadius:0,rim:0,sparkle:0,flying:0,launched:!1,hasCleared:!1,ring:!1,sideways:!1,hold:0}}const es=60,gl=1.4,xl=.22,vl=.5,bl=100,wl=.45,yl=.2,Ml=.55;function El(t,e,a,n,o,s,r){const c=cr(o),u=Math.min(Math.max(t,0),1)*c,i=u-o.anticipation,d=fa(0,Math.max(o.anticipation,.001),u),p=Math.min(Math.max(i/o.travel,0),1),m=ml(o)(p),x=o.type==="center",y=o.type==="horizontal",$=x?1:gl,R=e.x+e.w/2,E=e.y+e.h/2,v=Math.min(e.w,e.h)/2,T=y?e.h:e.w,B=x?0:Math.max(0,T/2-v),b=y?Math.PI/2:0,U=Math.cos(b),V=Math.sin(b);let de=0;const ne=de*T/2*o.orientation,le=de*o.orientation*wl,w=b+le,D=fa(0,.45,m),k=Math.cos(w),F=Math.sin(w);let P=0;for(let Ye=0;Ye<4;Ye++){const Je=(Ye&1?a:0)-R-ne*U,xe=(Ye&2?n:0)-E-ne*V;P=Math.max(P,Math.hypot((k*Je+F*xe)*$,-F*Je+k*xe))}const te=P+(o.swell+es)*$,L=1-fa(yl,Ml,p),X=v+Math.max(o.launchGap,0),Y=i<0?X+o.inhale*(1-d):X+(te+bl-X)*m,q=Math.min(vl*Math.max(o.gatherGlow,0),1),Ne=v-o.rimSoftness,Me=P+(o.rimSoftness+o.swell)*$,se=r??dr(),Ue=fa(0,.1,m);return se.ox=R+ne*Ue*U,se.oy=E+ne*Ue*V,se.tilt=b+le*Ue,se.spine=B*(1-D),se.radius=Y,se.moved=m,se.squash=1+($-1)*fa(0,.5,m),se.time=u,se.energy=fa(0,.05,p)*L,se.swell=o.swell*fa(0,.3,m),se.width=a,se.height=n,se.gravity=o.pull*d*(1-fa(0,xl,i)),se.glow=i<0?q*d:(q+(1-q)*fa(0,.07,p))*L,se.clearRadius=Ne+(Me-Ne)*vn((i-o.linger)/Math.max(o.rimFade,.01)),se.hairClearRadius=Ne+(Me-Ne)*vn((i-o.linger-o.hairlineLinger)/Math.max(o.hairlineFade,.01)),se.rim=o.rimStrength*fa(0,.1,p)*(1-fa(.9,1,u/c)),se.sparkle=fa(0,Math.max(o.anticipation,.001)*.35,u),se.flying=Math.max(i,0),se.launched=i>0,se.hasCleared=Y>te,se.ring=x,se.sideways=y,se.hold=x?v:0,se}const vo=7,Tl=new Float32Array(vo*3),gs=(t,e,a)=>{const n=Math.sin(t*e+a)*43758.5453;return n-Math.floor(n)};function Sl(t,e,a,n,o){const s=Math.max(e/2-n,0),r=Math.max(a/2-n,0),c=4*(s+r+.5*Math.PI*n),u=Tl;for(let i=0;i<vo;i++){const d=gs(i,12.9898,1.3),p=gs(i,78.233,4.1),m=gs(i,39.425,2.7),x=c*(i+.35*d)/vo+t*(-22+44*p)*(1+2*o),y=c/vo*(.2+.25*m),$=(.25+.3*o)*Math.sin(t*(1.1+1.2*d)*(1+o)+i*2.4);u[i*3]=x,u[i*3+1]=y,u[i*3+2]=(.2+2.6*p)*(1+$)}return u}const Rl=.22,kl=.3,Wo=(t,e,a)=>{const n=Math.sin(t*12.9898+e*78.233+a*37.719)*43758.5453;return n-Math.floor(n)};function Cl(t){const e=[];for(let a=0;a<Math.round(t.particleCount);a++){const n=a+1,o=r=>n*r%1,s=o(.5497004779);e.push({index:n,column:(o(.7548776662)*2-1)*.92,heading:o(.7548776662)*2*Math.PI,pace:.35+.72*Math.sqrt(o(.8191725134)),drift:15+50*o(.6710436067),sway:3+11*o(.4142135624),swayRate:2.5+3.5*o(.7320508076),twinkleRate:8+12*o(.2360679775),phase:o(.6180339887)*2*Math.PI,life:t.particleLife*(.4+.6*o(.6457513111)),size:t.particleSize*(.55+.45*s*s),brightness:.3+.7*o(.6055512755),hop:.16+.14*o(.1231056256),hopOffset:o(.472135955)})}return e}function Al(t,e,a,n,o={x:0,y:0,a:0}){const s=.5+.5*Math.sin(e.time*t.twinkleRate+t.phase),r=t.brightness*(.7+.3*s),c=Math.min(Math.max(n.particleSpread,0),1),u=a.x+a.w/2,i=a.y+a.h/2;if(!e.launched){const T=e.time/t.hop+t.hopOffset,B=Math.floor(T),b=T-B,U=fa(0,.25,b)*(1-fa(.55,1,b)),V=1-fa(n.anticipation*.75,n.anticipation,e.time),de=e.sparkle*U*V*r*n.gatherDots;if(e.ring){const se=Wo(t.index,B,1)*2*Math.PI,Ue=Math.min(a.w,a.h)/2+n.particleGap+n.particleFlight,Je=Ue+Math.max(n.particleReach-Ue,0)*Wo(t.index,B,2)-n.particleFlight*b*b;return o.x=u+Math.cos(se)*Je,o.y=i+Math.sin(se)*Je,o.a=de,o}const ne=(e.sideways?a.h:a.w)/2,le=(e.sideways?a.w:a.h)/2,w=(Wo(t.index,B,1)*2-1)*(ne+24),D=n.particleGap+n.particleFlight,k=D+Math.max(n.particleReach-D,0)*Wo(t.index,B,2),F=Math.min(a.w,a.h)/2,P=le+k,te=Math.min(Math.max(w,-ne+F),ne-F),L=e.sideways?u+P:u+w,X=e.sideways?i+w:i-P,Y=(e.sideways?u+le:u+te)-L,q=(e.sideways?i+te:i-le)-X,Ne=Math.max(Math.hypot(Y,q),1),Me=n.particleFlight*b*b;return o.x=L+Y/Ne*Me,o.y=X+q/Ne*Me,o.a=de,o}const p=(1-fa(t.life*.55,t.life,e.flying))*r,m=t.sway*Math.sin(t.swayRate*e.flying+t.phase)*Math.min(e.flying/.25,1);if(e.ring){const T=Math.min(a.w,a.h)/2,B=T+((e.radius-T)*t.pace+t.drift*e.flying)*c,b=Math.cos(t.heading),U=Math.sin(t.heading);return o.x=e.ox+b*B-U*m,o.y=e.oy+U*B+b*m,o.a=p,o}const x=Math.min(a.w,a.h)/2,y=1+Rl*e.moved*t.pace*c,$=t.column*(e.sideways?a.h:a.w)/2*y+m,R=(x+(e.radius-x)*t.pace*c)*(1-kl*t.column*t.column)+t.drift*e.flying*c,E=Math.cos(e.tilt),v=Math.sin(e.tilt);return o.x=e.ox+E*$+v*R,o.y=e.oy+v*$-E*R,o.a=p,o}function xs(t){const e=u=>{const i=u/255;return i<=.04045?i/12.92:Math.pow((i+.055)/1.055,2.4)},[a,n,o]=[e(t[0]),e(t[1]),e(t[2])],s=Math.cbrt(.4122214708*a+.5363325363*n+.0514459929*o),r=Math.cbrt(.2119034982*a+.6806995451*n+.1073969566*o),c=Math.cbrt(.0883024619*a+.2817188376*n+.6299787005*o);return[.2104542553*s+.793617785*r-.0040720468*c,1.9779984951*s-2.428592205*r+.4505937099*c,.0259040371*s+.7827717662*r-.808675766*c]}const vs=`#version 300 es
in vec2 aPos;
out vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`,Fl=`#version 300 es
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
}`,Ll=`#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uTex;
uniform float uLod;
out vec4 outColor;
void main() { outColor = textureLod(uTex, vUv, uLod); }`,Pl=`#version 300 es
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
}`,Bl=`#version 300 es
in vec3 aDot;
uniform vec2 uSize;
uniform float uPoint;
out float vA;
void main() {
  vec2 clip = vec2(aDot.x / uSize.x * 2.0 - 1.0, 1.0 - aDot.y / uSize.y * 2.0);
  gl_Position = vec4(clip, 0.0, 1.0);
  gl_PointSize = uPoint;
  vA = aDot.z;
}`,_l=`#version 300 es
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
}`;function bn(t,e,a){const n=t.createShader(e);if(t.shaderSource(n,a),t.compileShader(n),!t.getShaderParameter(n,t.COMPILE_STATUS))throw new Error(`${e===t.VERTEX_SHADER?"vertex":"fragment"} shader: ${t.isContextLost()?"context lost":t.getShaderInfoLog(n)}`);return n}function jo(t,e,a){const n=t.createProgram();if(t.attachShader(n,bn(t,t.VERTEX_SHADER,e)),t.attachShader(n,bn(t,t.FRAGMENT_SHADER,a)),t.bindAttribLocation(n,0,"aPos"),t.bindAttribLocation(n,0,"aDot"),t.linkProgram(n),!t.getProgramParameter(n,t.LINK_STATUS))throw new Error(t.getProgramInfoLog(n)||"link");const o=new Map;return{p:n,loc:r=>(o.has(r)||o.set(r,t.getUniformLocation(n,r)),o.get(r))}}const Dl=["uC0","uC1","uC2","uR0","uR1","uR2"],Za=7;function wn(t){const e=t;return{w:e.naturalWidth||e.videoWidth||e.displayWidth||e.width||1,h:e.naturalHeight||e.videoHeight||e.displayHeight||e.height||1}}class zl{constructor(e,a={}){this.canvas=e,this.alpha=!!a.alpha;const n=e.getContext("webgl2",{antialias:!1,premultipliedAlpha:!0,alpha:this.alpha,depth:!1,stencil:!1,preserveDrawingBuffer:!1});if(this.ok=!!n,this.gl=n,!n){this.quad=this.dots=null,this.main=this.blur=this.copy=this.dot=null;return}this.main=jo(n,vs,Pl),this.blur=jo(n,vs,Fl),this.copy=jo(n,vs,Ll),this.dot=jo(n,Bl,_l),this.quad=n.createBuffer(),n.bindBuffer(n.ARRAY_BUFFER,this.quad),n.bufferData(n.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),n.STATIC_DRAW),this.dots=n.createBuffer()}gl;quad;dots;main;blur;copy;dot;screens={content:null,revealed:null};blank=null;sizePt={w:1,h:1};farBlur=-1;field=new Float32Array(19);dotsSize=0;pal=new Float32Array(27);palKey=null;ahead=new Float32Array(3);behind=new Float32Array(3);alpha;ok;get lost(){return!this.ok||this.gl.isContextLost()}get maxTextureSize(){return this.ok?this.gl.getParameter(this.gl.MAX_TEXTURE_SIZE):0}has(e){return!!this.screens[e]}texture(e,a,n,o=!1){const s=this.gl,r=s.createTexture();return s.bindTexture(s.TEXTURE_2D,r),s.pixelStorei(s.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!1),n?s.texImage2D(s.TEXTURE_2D,0,s.RGBA,s.RGBA,s.UNSIGNED_BYTE,n):s.texImage2D(s.TEXTURE_2D,0,s.RGBA,e,a,0,s.RGBA,s.UNSIGNED_BYTE,null),s.texParameteri(s.TEXTURE_2D,s.TEXTURE_MIN_FILTER,o?s.LINEAR_MIPMAP_LINEAR:s.LINEAR),s.texParameteri(s.TEXTURE_2D,s.TEXTURE_MAG_FILTER,s.LINEAR),s.texParameteri(s.TEXTURE_2D,s.TEXTURE_WRAP_S,s.CLAMP_TO_EDGE),s.texParameteri(s.TEXTURE_2D,s.TEXTURE_WRAP_T,s.CLAMP_TO_EDGE),o&&s.generateMipmap(s.TEXTURE_2D),r}target(e,a){const n=this.gl,o=this.texture(e,a),s=n.createFramebuffer();return n.bindFramebuffer(n.FRAMEBUFFER,s),n.framebufferTexture2D(n.FRAMEBUFFER,n.COLOR_ATTACHMENT0,n.TEXTURE_2D,o,0),{tex:o,fb:s,w:e,h:a}}drop(e){e&&(this.gl.deleteTexture(e.tex),this.gl.deleteFramebuffer(e.fb))}quadDraw(e){const a=this.gl;a.useProgram(e.p),a.bindBuffer(a.ARRAY_BUFFER,this.quad),a.enableVertexAttribArray(0),a.vertexAttribPointer(0,2,a.FLOAT,!1,0,0),a.drawArrays(a.TRIANGLE_STRIP,0,4)}blurred(e,a,n,o,s){const r=this.gl,c=a/this.sizePt.w,u=o*c,i=Math.max(1,Math.round(u/5)),d=Math.max(1,Math.round(a/i)),p=Math.max(1,Math.round(n/i));let m=s;(!m||m.w!==d||m.h!==p)&&(this.drop(m),m=this.target(d,p));const x=this.scratch(d,p);r.viewport(0,0,d,p),r.bindFramebuffer(r.FRAMEBUFFER,m.fb),r.activeTexture(r.TEXTURE0),r.bindTexture(r.TEXTURE_2D,e),r.useProgram(this.copy.p),r.uniform1i(this.copy.loc("uTex"),0),r.uniform1f(this.copy.loc("uLod"),Math.log2(i)),this.quadDraw(this.copy);const y=u/i;return r.useProgram(this.blur.p),r.uniform1i(this.blur.loc("uTex"),0),r.uniform1f(this.blur.loc("uSigma"),Math.max(y,.01)),r.bindFramebuffer(r.FRAMEBUFFER,x.fb),r.bindTexture(r.TEXTURE_2D,m.tex),r.uniform2f(this.blur.loc("uStep"),1/d,0),this.quadDraw(this.blur),r.bindFramebuffer(r.FRAMEBUFFER,m.fb),r.bindTexture(r.TEXTURE_2D,x.tex),r.uniform2f(this.blur.loc("uStep"),0,1/p),this.quadDraw(this.blur),r.bindFramebuffer(r.FRAMEBUFFER,null),m}scratches=new Map;scratch(e,a){const n=`${e}x${a}`;let o=this.scratches.get(n);return o||(o=this.target(e,a),this.scratches.set(n,o)),o}setScreen(e,a,n,o,s="content"){if(!this.ok)return;const r=this.gl,{w:c,h:u}=wn(e);this.sizePt.w=a,this.sizePt.h=n;let i=this.screens[s];i&&(i.w!==c||i.h!==u)&&(this.dropScreen(i),i=null),i?(r.bindTexture(r.TEXTURE_2D,i.sharp),r.pixelStorei(r.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!1),r.texImage2D(r.TEXTURE_2D,0,r.RGBA,r.RGBA,r.UNSIGNED_BYTE,e),r.generateMipmap(r.TEXTURE_2D)):i={sharp:this.texture(c,u,e,!0),near:null,far:null,w:c,h:u},i.near=this.blurred(i.sharp,i.w,i.h,Za,i.near),i.far=this.blurred(i.sharp,i.w,i.h,Math.max(o,Za),i.far),this.screens[s]=i,this.farBlur=o}setSize(e,a){this.sizePt.w=Math.max(e,1),this.sizePt.h=Math.max(a,1)}clearScreen(e){this.ok&&(this.dropScreen(this.screens[e]),this.screens[e]=null)}dropScreen(e){e&&(this.gl.deleteTexture(e.sharp),this.drop(e.near),this.drop(e.far))}patchScreen(e,a,n,o){if(!this.ok)return;const s=this.screens[e];if(!s)return;const{w:r,h:c}=wn(a);if(n<0||o<0||n+r>s.w||o+c>s.h)return;const u=this.gl;u.bindTexture(u.TEXTURE_2D,s.sharp),u.pixelStorei(u.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!1),u.texSubImage2D(u.TEXTURE_2D,0,n,o,u.RGBA,u.UNSIGNED_BYTE,a),u.generateMipmap(u.TEXTURE_2D)}reblur(e){if(!this.ok)return;const a=this.screens[e];a&&(a.near=this.blurred(a.sharp,a.w,a.h,Za,a.near),a.far=this.blurred(a.sharp,a.w,a.h,Math.max(this.farBlur,Za),a.far))}setBlur(e){if(!(!this.ok||e===this.farBlur)){this.farBlur=e;for(const a of[this.screens.content,this.screens.revealed])a&&(a.far=this.blurred(a.sharp,a.w,a.h,Math.max(e,Za),a.far))}}clear(){if(!this.ok)return;const e=this.gl;e.bindFramebuffer(e.FRAMEBUFFER,null),e.viewport(0,0,this.canvas.width,this.canvas.height),e.clearColor(0,0,0,0),e.clear(e.COLOR_BUFFER_BIT)}blankTexture(){if(!this.blank){const e=this.gl;this.blank=e.createTexture(),e.bindTexture(e.TEXTURE_2D,this.blank),e.texImage2D(e.TEXTURE_2D,0,e.RGBA,1,1,0,e.RGBA,e.UNSIGNED_BYTE,new Uint8Array(4)),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,e.NEAREST),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MAG_FILTER,e.NEAREST)}return this.blank}render(e,a,n,o,s={}){if(!this.ok)return;const r=this.screens.content;if(!r&&!this.alpha)return;if(!e&&this.alpha){this.clear();return}const c=s.same?r:this.screens.revealed??r,u=this.gl,i=this.canvas.width,d=this.canvas.height;u.bindFramebuffer(u.FRAMEBUFFER,null),u.viewport(0,0,i,d),u.disable(u.BLEND);const p=this.main;u.useProgram(p.p);const m=r?null:this.blankTexture();for(let B=0;B<6;B++){const b=B<3?r:c,U=b?B%3===0?b.sharp:B%3===1?b.near.tex:b.far.tex:m;u.activeTexture(u.TEXTURE0+B),u.bindTexture(u.TEXTURE_2D,U),u.uniform1i(p.loc(Dl[B]),B)}u.uniform2f(p.loc("uSize"),this.sizePt.w,this.sizePt.h),u.uniform2f(p.loc("uPx"),i,d);const x=!!e;if(u.uniform1i(p.loc("uLive"),x?1:0),!e){u.uniform1i(p.loc("uRevealed"),0),this.quadDraw(p);return}const y=r?Math.min(Math.max(s.gain??1,0),1):0,$=e.energy*y,R=e.gravity*y,E=this.field;E[0]=e.ox,E[1]=e.oy,E[2]=e.spine,E[3]=e.radius,E[4]=e.squash,E[5]=e.time,E[6]=$,E[7]=e.swell,E[8]=e.width,E[9]=e.height,E[10]=R,E[11]=e.glow,E[12]=e.clearRadius,E[13]=e.rim,E[14]=e.tilt,E[15]=e.ring?1:0,E[16]=e.hold,E[17]=e.launched?1:0,E[18]=e.hairClearRadius,u.uniform1fv(p.loc("uF"),E);const v=$>0;u.uniform1i(p.loc("uContent"),e.hasCleared?0:1),u.uniform1i(p.loc("uRevealed"),e.launched?1:0),u.uniform1i(p.loc("uLens"),v||R>0?1:0),u.uniform1i(p.loc("uSame"),s.same||c===r?1:0),u.uniform1i(p.loc("uRound"),s.round?1:0),u.uniform1f(p.loc("uFloor"),Math.min(Math.max(s.floor??(this.alpha?0:1),0),1)),u.uniform1f(p.loc("uRelease"),Math.max(s.release??0,0)),u.uniform1f(p.loc("uAmplitude"),a.amplitude),u.uniform1f(p.loc("uLensWidth"),a.lensWidth),u.uniform1f(p.loc("uAberration"),a.aberration),u.uniform1f(p.loc("uBlur"),v?Math.max(a.blur,Za):0),u.uniform1f(p.loc("uBlurAhead"),a.blurAhead),u.uniform1f(p.loc("uBlurBehind"),a.blurBehind),u.uniform1f(p.loc("uNear"),Za);const T=Math.min(a.palette.colors.length,9);if(this.palKey!==a.palette){this.palKey=a.palette;for(let B=0;B<T;B++)this.pal.set(xs(a.palette.colors[B]),B*3);this.ahead.set(xs(a.palette.ahead)),this.behind.set(xs(a.palette.behind))}if(u.uniform3fv(p.loc("uPal"),this.pal),u.uniform1i(p.loc("uPalCount"),Math.max(T,1)),u.uniform3fv(p.loc("uAhead"),this.ahead),u.uniform3fv(p.loc("uBehind"),this.behind),u.uniform1f(p.loc("uLead"),a.lead),u.uniform1f(p.loc("uTail"),a.tail),u.uniform1f(p.loc("uStrength"),a.strength),u.uniform1f(p.loc("uRimWidth"),a.rimWidth),u.uniform1f(p.loc("uRimSoftness"),a.rimSoftness),u.uniform1f(p.loc("uCorner"),a.cornerRadius),u.uniform1f(p.loc("uUneven"),a.rimUnevenness),u.uniform1f(p.loc("uPulse"),a.rimPulse),u.uniform1f(p.loc("uHairW"),a.hairlineWidth),u.uniform1f(p.loc("uHairO"),a.hairlineOpacity),u.uniform1f(p.loc("uHairWhite"),a.hairlineWhite),u.uniform1f(p.loc("uLight"),s.light?1:0),u.uniform3fv(p.loc("uLumps"),n),this.quadDraw(p),o&&o.count>0){const B=this.dot;u.enable(u.BLEND),u.blendFunc(u.ONE,u.ONE_MINUS_SRC_ALPHA),u.useProgram(B.p),u.uniform2f(B.loc("uSize"),this.sizePt.w,this.sizePt.h);const b=i/this.sizePt.w;u.uniform1f(B.loc("uScale"),b),u.uniform1f(B.loc("uLight"),s.light?1:0),u.uniform1f(B.loc("uPoint"),Math.ceil((a.particleSize+1)*b)+2),u.bindBuffer(u.ARRAY_BUFFER,this.dots),this.dotsSize<o.data.length&&(u.bufferData(u.ARRAY_BUFFER,o.data.byteLength,u.DYNAMIC_DRAW),this.dotsSize=o.data.length),u.bufferSubData(u.ARRAY_BUFFER,0,o.data,0,o.count*3),u.enableVertexAttribArray(0),u.vertexAttribPointer(0,3,u.FLOAT,!1,0,0),u.drawArrays(u.POINTS,0,o.count),u.disable(u.BLEND)}}prime(e,a,n,o,s={}){if(!this.ok)return;const r=this.gl;r.enable(r.SCISSOR_TEST),r.scissor(0,0,1,1),this.render(e,a,n,o,s),r.disable(r.SCISSOR_TEST),this.clear()}dispose(){if(!this.ok)return;const e=this.gl;this.dropScreen(this.screens.content),this.dropScreen(this.screens.revealed),this.screens={content:null,revealed:null},this.blank&&e.deleteTexture(this.blank),this.blank=null;for(const a of this.scratches.values())this.drop(a);this.scratches.clear();for(const a of[this.main,this.blur,this.copy,this.dot])e.deleteProgram(a.p);e.deleteBuffer(this.quad),e.deleteBuffer(this.dots)}}const Nl=["top","bottom","left","right","center"],hr={look:"wave",wave:{},letGo:240,from:"top",colors:null,edge:0,tones:1,soft:0,dusk:0,wake:600,line:30,dots:.5,linger:.5,drag:.2,dragCurve:3,dragHaze:1,warm:3e3,gather:1500,hold:1.35,strike:1.8,sink:0,beat:0,snap:700,ripple:1,rippleRun:900,release:1200,run:1700,ramp:140,peek:.08,tight:15,curve:.4,alpha:1.1,brightness:1.8,dim:1.8,swell:.3,palette:{a:[.3868,.4775,.9051],b:[.3987,.2431,.0931],c:[.5,.5,.5],d:[.4333,.0268,.7671]}},$l=`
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
`,fr=200,ts=["pointerdown","wheel","keydown"],Il=`
attribute vec2 a;
void main() { gl_Position = vec4(a, 0.0, 1.0); }`,Ol=`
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
}`;let ho;function Ul(){if(ho!==void 0)return ho;ho=null;const t=document.createElement("canvas"),e=t.getContext("webgl",{alpha:!0,antialias:!1,premultipliedAlpha:!0,depth:!1,stencil:!1});if(!e)return null;const a=(u,i)=>{const d=e.createShader(u);return d?(e.shaderSource(d,i),e.compileShader(d),d):null},n=a(e.VERTEX_SHADER,Il),o=a(e.FRAGMENT_SHADER,Ol),s=e.createProgram();if(!n||!o||!s)return null;if(e.attachShader(s,n),e.attachShader(s,o),e.linkProgram(s),!e.getProgramParameter(s,e.LINK_STATUS))return console.warn("[sweep] the band shader failed to compile",e.getShaderInfoLog(o)),null;e.useProgram(s),e.bindBuffer(e.ARRAY_BUFFER,e.createBuffer()),e.bufferData(e.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),e.STATIC_DRAW);const r=e.getAttribLocation(s,"a");e.enableVertexAttribArray(r),e.vertexAttribPointer(r,2,e.FLOAT,!1,0,0);const c={};for(const u of["uRes","uTime","uProgress","uAlpha","uTight","uTravel","uHue","uBrightness","uSwell","uCurve","uCenter","uFrom","uOrigin","uEdge","uWake","uLine","uDots","uDpr","uLinger","uUnder","uUnderR","uUnderA","uDusk","uTones","uStops","uC0","uC1","uC2","uC3","uPalA","uPalB","uPalC","uPalD"])c[u]=e.getUniformLocation(s,u);return t.setAttribute("aria-hidden","true"),t.setAttribute("data-glass-skip",""),t.setAttribute("data-sweep-band",""),t.style.cssText="position:fixed;left:0;top:0;z-index:2147483000;pointer-events:none;margin:0",t.addEventListener("webglcontextlost",()=>{t.remove(),ho=void 0}),pr(),ho={canvas:t,gl:e,at:c,hue:Math.random()*.4,born:performance.now()},ho}function pr(){if(document.querySelector("style[data-sweep-css]"))return;const t=document.createElement("style");t.setAttribute("data-sweep-css",""),t.textContent=$l,document.head.appendChild(t)}function as(t){const e=document.createTreeWalker(document.documentElement,NodeFilter.SHOW_ELEMENT);let a=e.nextNode();for(;a;){let n=!0;if(!t.has(a)&&!a.hasAttribute("data-glass-gather")&&!a.hasAttribute("data-sweep-band")){const o=getComputedStyle(a),s=o.getPropertyValue("view-transition-name");s&&s!=="none"&&(a.setAttribute("data-sweep-unnamed",""),t.add(a)),n=o.display!=="none"}a=n?e.nextNode():Wl(e)}}function Wl(t){do if(t.nextSibling())return t.currentNode;while(t.parentNode());return null}function mr(t){for(const e of t)e.removeAttribute("data-sweep-unnamed");t.clear()}let Co;const jl=393*852,Gl=9e6,Xl={anticipation:0,pull:0,inhale:0,gatherGlow:0,gatherDots:0};function Hl(){if(Co!==void 0)return Co;Co=null;const t=document.createElement("canvas"),e=new zl(t,{alpha:!0});if(!e.ok)return null;t.setAttribute("aria-hidden","true"),t.setAttribute("data-glass-skip",""),t.setAttribute("data-sweep-band",""),t.style.cssText="position:fixed;left:0;top:0;z-index:2147483000;pointer-events:none;margin:0";const a=()=>{const o=document.createElement("canvas");return o.setAttribute("aria-hidden","true"),o.setAttribute("data-glass-skip",""),o.style.cssText="position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;pointer-events:none",o},n={canvas:t,renderer:e,pictures:[a(),a()],cut:null};t.addEventListener("webglcontextlost",()=>{t.remove();for(const o of n.pictures)o.remove();Co=void 0}),pr();try{const o=document.createElement("style");o.setAttribute("data-sweep-cut",""),document.head.appendChild(o);const s=o.sheet;s&&(s.insertRule("html[data-sweep]::view-transition-old(root) {}",0),s.insertRule("html[data-sweep]::view-transition-new(sweep-lean) {}",1),n.cut=[s.cssRules[0],s.cssRules[1]])}catch{}return Co=n,n}const ql=t=>{const[e,a,n]=xr(t);return[e*255,a*255,n*255]},Go=(t,e,a)=>[t[0]+(e[0]-t[0])*a,t[1]+(e[1]-t[1])*a,t[2]+(e[2]-t[2])*a];function Yl(t,e){if(t){const[n,o,s,r]=[0,1,2,3].map(c=>ql(t[c%t.length]));return{colors:[o,s,n,r,o,Go(s,r,.5),Go(o,n,.5)],ahead:r,behind:n}}const a=n=>[0,1,2].map(o=>G(e.a[o]+e.b[o]*Math.cos(2*Math.PI*(e.c[o]*n+e.d[o])))*255);return{colors:[0,1,2,3,4,5,6].map(n=>a(n/7)),ahead:Go(a(.2),[255,255,255],.45),behind:Go(a(.7),[0,0,0],.3)}}let Ja=null;function Vl(t){if(!Ja){const s=document.createElement("canvas");s.width=s.height=1,Ja=s.getContext("2d",{willReadFrequently:!0})}if(!Ja)return!1;Ja.clearRect(0,0,1,1),Ja.fillStyle=t,Ja.fillRect(0,0,1,1);const[e,a,n]=Ja.getImageData(0,0,1,1).data,o=s=>(s/=255)<=.04045?s/12.92:Math.pow((s+.055)/1.055,2.4);return .2126*o(e)+.7152*o(a)+.0722*o(n)>.3}function Kl({point:t,keep:e,under:a,span:n,above:o,work:s,change:r,S:c,from:u,colors:i,taken:d,engine:p,w:m}){oo=!0;const x=e instanceof HTMLElement?e:null,y=x?.contains(document.activeElement)?document.activeElement:null;x&&(x.inert=!0);const $=()=>{!x||!x.inert||(x.inert=!1,y?.isConnected&&document.activeElement===document.body&&y.focus({preventScroll:!0}))},{canvas:R,renderer:E,pictures:v}=m,T=document.documentElement,B=innerWidth,b=innerHeight,U=d?.lean.canvas.isConnected?d:null,V=!U;let de=U?U.lean:V?null:br(t,n,e,o);const ne=U?.gather??0,le=U?.haze??0,w=wr(e,t,c.sink,ne),D=()=>c.beat>0?bo(c.beat):void 0,k=u==="center",F=k?"center":u==="left"||u==="right"?"horizontal":"vertical",P=u==="right",te=u==="top",L=G(Math.sqrt(B*b/jl),.6,2.2),X=B/L,Y=b/L,q=pl(F),Ne=q;for(const[ye,Le]of Object.entries({...k&&!V?Xl:null,...c.wave}))typeof Le=="number"&&Number.isFinite(Le)&&(Ne[ye]=Le);q.palette=Yl(i,c.palette),q.cornerRadius=0,q.hairlineWidth/=Math.sqrt(L),q.particleSize/=Math.sqrt(L);const Me=Vl(wo(document.body)),se=Me?fl(q):q,Ue=cr(se),Ye=Cl(se),Je={data:new Float32Array(Ye.length*3),count:0},xe=dr(),Fe={x:0,y:0,a:0},Ce=k&&a?.isConnected?a.getBoundingClientRect():null,at=P?B-t.x:t.x,Qe=te?b-t.y:t.y;let je;if(k)je=Ce&&Ce.width>0?{x:Ce.left,y:Ce.top,w:Ce.width,h:Ce.height}:{x:at-29*L,y:Qe-29*L,w:58*L,h:58*L};else if(F==="horizontal"){const ye=b-48*L;je={x:-20*L,y:(b-ye)/2,w:40*L,h:ye}}else{const ye=B-48*L;je={x:(B-ye)/2,y:b-20*L,w:ye,h:40*L}}const Dt={x:je.x/L,y:je.y/L,w:je.w/L,h:je.h/L},I=Math.min(2,devicePixelRatio||1,Math.sqrt(Gl/(B*b))),Lt=Math.max(1,Math.round(B*I)),ft=Math.max(1,Math.round(b*I)),xt=ye=>ye.hasAttribute("data-glass-skip")||ye===e,Rt=(ye,Le)=>{const Oe=v[ye];Oe.isConnected||document.body.appendChild(Oe),(Oe.width!==Lt||Oe.height!==ft)&&(Oe.width=Lt,Oe.height=ft);const Be=Oe.getContext("2d");return Be?(Be.setTransform(P?-I:I,0,0,te?-I:I,P?Lt:0,te?ft:0),Be.globalAlpha=1,Be.fillStyle=wo(document.body),Be.fillRect(0,0,B,b),Do(Be,document.body,{origin:{left:0,top:0},region:{left:0,top:0,right:B,bottom:b},skip:xt}),E.setScreen(Oe,X,Y,se.blur,Le),!0):!1};R.width=Lt,R.height=ft,R.style.width=`${B}px`,R.style.height=`${b}px`,R.style.transform=P||te?`scale(${P?-1:1}, ${te?-1:1})`:"",E.clear();const W=(ye=0,Le=0)=>{const Oe=xe.radius-es;if(Oe<=0)return"none";const Be=[],me=(ut,la)=>Be.push(`${(ut-ye).toFixed(1)}px ${(la-Le).toFixed(1)}px`);for(const[ut,la]of[[-.02,-.02],[1.02,-.02],[1.02,1.02],[-.02,1.02],[-.02,-.02]])me(ut*B,la*b);const ze=Math.cos(xe.tilt),it=Math.sin(xe.tilt);for(let ut=0;ut<=56;ut++){const la=ut/56*Math.PI*2,va=((Math.cos(la)>=0?xe.spine:-xe.spine)+Oe*Math.cos(la))/xe.squash,ya=Oe*Math.sin(la),Ma=(xe.ox+ze*va-it*ya)*L,qe=(xe.oy+it*va+ze*ya)*L;me(P?B-Ma:Ma,te?b-qe:qe)}return`polygon(evenodd, ${Be.join(", ")})`},nt=es+se.swell+12;let Ve="waiting";const ia=performance.now();let Pt=0,mt=0,qt=0,Bt=1,zt={gather:ne,haze:le},At=!1,K=null,ve=null;const ee=new Set,ce=()=>{for(const ye of m.cut??[])ye.style.clipPath=""},Se=()=>{const ye=!!K&&!xe.hasCleared;K?.skipTransition(),de?.end(),de=null,$(),ye&&At&&(At=!1,Rt(1,"content"))},He=ye=>{Se(),ye instanceof PointerEvent&&ye.isPrimary&&ye.button===0&&vr(ye)},Te=()=>{K=null,ve?.cancel(),ve=null,ce();for(const ye of ts)removeEventListener(ye,He,!0);T.removeAttribute("data-sweep"),mr(ee),e?.removeAttribute("data-sweep-kept"),Ve==="run"&&Se()},Mt=()=>{qt=performance.now(),Bt=zt.gather,Ve="run"},Nt=ye=>ye.catch(()=>{}).then(()=>{Se(),At=!1,Rt(0,"content"),requestAnimationFrame(Mt)}),Ae=()=>{Ve="turn",de?.still(),Rt(0,"content"),document.body.appendChild(R),as(ee),T.setAttribute("data-sweep",""),Ce&&e?.setAttribute("data-sweep-kept","");let ye=Promise.resolve(),Le=!1;const Oe=document.startViewTransition(async()=>{ye=Promise.resolve().then(r),Le=!await Promise.race([ye.then(()=>!0,()=>!0),bo(fr).then(()=>!1)]),Le||(At=Rt(1,"revealed"),as(ee))});K=Oe,Oe.finished.catch(()=>{}).then(Te),Oe.ready.then(()=>{if(Le){Oe.skipTransition(),Nt(ye);return}if(Ce)try{ve=T.animate({opacity:[1,0]},{duration:1e3,fill:"both",easing:"linear",pseudoElement:"::view-transition-old(sweep-keep)"}),ve.pause()}catch{}for(const Be of ts)addEventListener(Be,He,{capture:!0,passive:!0});Mt()},()=>void Nt(ye))},rt=()=>{de?.end(),de=null,w.end(),K?.skipTransition(),ce(),E.lost||E.clear(),R.remove(),oo=!1,$()};Promise.all([s,bo(V?0:c.gather)]).then(D).then(()=>{Pt=performance.now(),mt=zt.gather,Ve="snap"},rt);const $e=Ce?Math.max(...[Ce.left,Ce.right].flatMap(ye=>[Ce.top,Ce.bottom].map(Le=>Math.hypot(ye-(Ce.left+Ce.width/2),Le-(Ce.top+Ce.height/2))))):0;return p.drive(()=>{if(!oo)return!1;const ye=performance.now();let{gather:Le,haze:Oe}=zt;if(V&&Ve==="snap")return Ae(),!0;if(V&&Ve==="waiting")return!0;if(Ve==="waiting"||Ve==="snap"){const Be=G((ye-ia)/(c.gather+c.beat));if(Le=ne+Math.max(0,c.hold-ne)*Ca(Be)*Be,Oe=le,Ve==="snap"){const me=Math.max(c.strike,mt),ze=me>0?c.snap*(1-mt/me):0,it=ze>0?G((ye-Pt)/ze):1;if(Le=mt+(me-mt)*gr(it),Oe=le+(1-le)*Ca(it),it>=1)return zt={gather:Le,haze:Oe},de?.lean(Le,Oe),w.to(Le),Ae(),!0}}else if(Ve==="run"){if(E.lost)return rt(),!1;const Be=ye-qt,me=G(Be/(Ue*1e3)),ze=Math.max(0,1-Math.max(0,Be-se.anticipation*1e3)/Math.max(1,c.letGo))**2;if(Le=Bt*ze,Oe=Math.min(1,Bt)*ze,me>=1)return rt(),!1;if(El(me,Dt,X,Y,se,null,xe),K){if(xe.hasCleared)Se();else if(m.cut){m.cut[0].style.clipPath=W();const ut=de?.canvas.getBoundingClientRect();m.cut[1].style.clipPath=ut?W(ut.left,ut.top):""}ve&&(ve.currentTime=Ca(G((xe.radius*L-$e-24)/(.3*b)))*1e3)}let it=0;for(const ut of Ye)Al(ut,xe,Dt,se,Fe),!(Fe.a<=.002)&&(Je.data[it*3]=Fe.x,Je.data[it*3+1]=Fe.y,Je.data[it*3+2]=Math.floor(ut.size*10)+Math.min(Fe.a,.999),it++);Je.count=it,E.setSize(X,Y),E.setBlur(se.blur),E.render(xe,se,Sl(me*Ue,X,Y,0,se.rimPulse),Je,{floor:0,gain:1,round:!0,same:!At,light:Me,release:At?nt:0})}return zt={gather:Le,haze:Oe},de?.lean(Le,Oe),w.to(Le),!0}),!0}const Ca=t=>t*t*(3-2*t),gr=t=>1-(1-t)**3,xr=t=>{const e=t.replace("#",""),a=parseInt(e.length===3?e.replace(/./g,"$&$&"):e,16)||0;return[(a>>16)/255,(a>>8&255)/255,(a&255)/255]},bo=t=>new Promise(e=>setTimeout(e,t));function vr(t){const e=o=>{if(n(),o.target!==document.documentElement)return;const s=document.elementFromPoint(t.clientX,t.clientY);!(s instanceof HTMLElement)||s===document.documentElement||(o.stopImmediatePropagation(),s.closest("a[href], button, input, select, textarea, summary, [tabindex]")?.focus({preventScroll:!0}),s.click())},a=setTimeout(()=>n(),1500),n=()=>{clearTimeout(a),removeEventListener("click",e,!0)};addEventListener("click",e,!0)}function Zl({zone:t,along:e,lag:a,center:n,sideways:o,far:s}){const u=a+t,i=Math.ceil((u+t+1.5*e)/4),d=i*4,p=document.createElement("canvas");p.width=o?i:96,p.height=o?96:i;const m=p.getContext("2d");if(!m)return null;const x=m.createImageData(p.width,p.height);for(let R=0;R<96;R++){const E=G(((R+.5)/96-n)/.5,-1,1),v=u-a*E*E;for(let T=0;T<i;T++){const B=G(((T+.5)*4-v+t)/(2*t)),b=s?i-1-T:T;x.data[(o?R*p.width+b:b*p.width+R)*4+3]=Math.round(255*B*B*(3-2*B))}}m.putImageData(x,0,0);const y=p.toDataURL("image/png"),$=new Image;return $.src=y,$.decode?.().catch(()=>{}),{url:y,length:d,crest:u,read:$}}let oo=!1;const Jl=()=>typeof document<"u"&&!document.hidden&&typeof document.startViewTransition=="function"&&!matchMedia("(prefers-reduced-motion: reduce)").matches,br=(t,e,a,n)=>dl(t,{span:e??Math.min(innerWidth,innerHeight),keep:a,soft:Ql(a),above:n,skip:a&&(o=>o===a)}),Ql=t=>{if(!t?.hasAttribute("data-sweep-keep"))return 0;const e=getComputedStyle(t);return Math.max(0,Math.min(parseFloat(e.paddingTop),parseFloat(e.paddingRight),parseFloat(e.paddingBottom),parseFloat(e.paddingLeft))||0)};function wr(t,e,a,n){const o=a>0&&t instanceof HTMLElement?t:null;if(!o)return{to:c=>{},end:()=>{}};const s=o.getBoundingClientRect(),r={origin:o.style.transformOrigin,transform:o.style.transform};return o.style.transformOrigin=`${e.x-s.left}px ${e.y-s.top}px`,{to:c=>void(o.style.transform=`scale(${(1/(1+a*It.pull*Math.max(0,c-n))).toFixed(4)})`),end:()=>{o.style.transformOrigin=r.origin,o.style.transform=r.transform}}}let yn=null;function ec({at:t,keep:e,under:a=e,span:n,above:o,tune:s,work:r,change:c,...u}){const i={...hr,...s},d=u.from??i.from,p=u.colors!==void 0?u.colors:i.colors,m=yn;yn=null;const x=Jl()&&!oo?Ua():null,y=x&&i.look==="wave"?Hl():null;if(x&&y)return Kl({point:t,keep:e,under:a,span:n,above:o,work:r,change:c,S:i,from:d,colors:p?.length?p:null,taken:m,engine:x,w:y});const $=x&&Ul();if(!x||!$)return m?.lean.end(),!1;oo=!0;const R=e instanceof HTMLElement?e:null,E=R?.contains(document.activeElement)?document.activeElement:null;R&&(R.inert=!0);const{canvas:v,gl:T,at:B}=$,b=document.documentElement,U=innerWidth,V=innerHeight,de=Math.min(2,devicePixelRatio||1),ne=m?.lean.canvas.isConnected?m:null;let le=ne?ne.lean:br(t,n,e,o);const w=ne?.gather??0,D=ne?.haze??0,k=wr(e,t,i.sink,w),F=()=>i.beat>0?bo(i.beat):void 0,P=p?.length?p:null,te=d==="center",L=d==="left"||d==="right",X=d==="bottom"||d==="right",Y=i.wake>0&&!!P,q=Math.max(.2,i.linger),Ne=Y?q:Math.max(.2,Math.sqrt(4.6/i.tight)),Me=Math.hypot(Math.max(t.x,U-t.x),Math.max(t.y,V-t.y))/V,se=te?{start:0,end:Me+Ne}:{start:-.2,end:1+Ne+i.curve},Ue=G(L?t.y/V:t.x/U),Ye=(Ae,rt)=>{const $e=X?1-rt:rt;return L?[$e*U,Ae*V]:[Ae*U,$e*V]},Je=(Ae,rt=0,$e=0)=>{const ye=se.start+(se.end-se.start)*Ae,Le=[],Oe=(Be,me)=>Le.push(`${(Be-rt).toFixed(1)}px ${(me-$e).toFixed(1)}px`);if(te){const Be=[[-.02,-.02],[1.02,-.02],[1.02,1.02],[-.02,1.02],[-.02,-.02]];for(const[me,ze]of Be)Oe(me*U,ze*V);for(let me=0;me<=48;me++){const ze=me/48*Math.PI*2;Oe(t.x+Math.cos(ze)*ye*V,t.y+Math.sin(ze)*ye*V)}return`polygon(evenodd, ${Le.join(", ")})`}for(let Be=0;Be<=32;Be++){const me=-.02+1.04*Be/32,ze=G((me-Ue)/.5,-1,1);Oe(...Ye(me,ye-i.curve*ze*ze))}return Oe(...Ye(1.02,ye+3)),Oe(...Ye(-.02,ye+3)),`polygon(${Le.join(", ")})`},xe=L?U:V,Fe=te?0:Math.max(0,i.soft)*.5*xe/Math.sqrt(i.tight),Ce=Fe>0?Zl({zone:Fe,along:xe,lag:i.curve*xe,center:Ue,sideways:L,far:X}):null,at=((te?Me:1+i.curve+Fe/xe)-se.start)/(se.end-se.start);v.width=Math.round(U*de),v.height=Math.round(V*de),v.style.width=`${U}px`,v.style.height=`${V}px`,T.viewport(0,0,v.width,v.height),T.uniform2f(B.uRes,v.width,v.height),T.uniform1f(B.uTight,i.tight),T.uniform2f(B.uTravel,se.start,se.end),T.uniform1f(B.uHue,$.hue),T.uniform1f(B.uBrightness,b.getAttribute("data-theme")==="dark"?i.dim:i.brightness),T.uniform1f(B.uSwell,i.swell),T.uniform1f(B.uCurve,i.curve),T.uniform1f(B.uCenter,Ue),T.uniform1f(B.uFrom,Nl.indexOf(d)),T.uniform2f(B.uOrigin,t.x*de,t.y*de),T.uniform1f(B.uEdge,i.edge*de),T.uniform1f(B.uTones,i.tones),T.uniform1f(B.uWake,i.wake*de),T.uniform1f(B.uLine,Math.max(.5,i.line)*de),T.uniform1f(B.uDots,i.dots),T.uniform1f(B.uDpr,de),T.uniform1f(B.uLinger,q);const Qe=te&&a?a.getBoundingClientRect():null,je=()=>{const Ae=a?.isConnected?a.getBoundingClientRect():null;if(!a||!Ae||Ae.width<=0)return;const rt=Math.min(Ae.width/2,Ae.height/2,parseFloat(getComputedStyle(a).borderTopLeftRadius)||0);T.uniform4f(B.uUnder,(Ae.left+Ae.width/2)*de,(Ae.top+Ae.height/2)*de,Ae.width/2*de,Ae.height/2*de),T.uniform1f(B.uUnderR,rt*de)};T.uniform4f(B.uUnder,0,0,0,0),Qe&&je();const Dt=Qe?Math.max(Math.hypot(Qe.left-t.x,Qe.top-t.y),Math.hypot(Qe.right-t.x,Qe.top-t.y),Math.hypot(Qe.left-t.x,Qe.bottom-t.y),Math.hypot(Qe.right-t.x,Qe.bottom-t.y)):0,I=[(Dt+24)/(se.end*V),(Dt+24)/(se.end*V)+.3/se.end].map(Ae=>G(Ae,0,.98)),Lt=Ae=>1-Ca(G((Ae-I[0])/Math.max(.001,I[1]-I[0])));if(T.uniform1f(B.uStops,P?1:0),P)for(let Ae=0;Ae<4;Ae++)T.uniform3f(B[`uC${Ae}`],...xr(P[Ae%P.length]));const{a:ft,b:xt,c:Rt,d:W}=i.palette;T.uniform3f(B.uPalA,ft[0],ft[1],ft[2]),T.uniform3f(B.uPalB,xt[0],xt[1],xt[2]),T.uniform3f(B.uPalC,Rt[0],Rt[1],Rt[2]),T.uniform3f(B.uPalD,W[0],W[1],W[2]),T.clearColor(0,0,0,0),T.clear(T.COLOR_BUFFER_BIT),document.body.appendChild(v);const nt=i.hold>=i.strike;let Ve="waiting";const ia=performance.now();let Pt=0,mt=0,qt=0,Bt=1,zt=1,At={gather:w,haze:D,progress:0,strength:0},K=null,ve=[];const ee=new Set,ce=()=>{K?.skipTransition(),le?.end(),le=null},Se=Ae=>{ce(),Ae instanceof PointerEvent&&Ae.isPrimary&&Ae.button===0&&vr(Ae)},He=()=>{K=null;for(const Ae of ve)Ae.cancel();ve=[];for(const Ae of ts)removeEventListener(Ae,Se,!0);b.removeAttribute("data-sweep"),mr(ee),e?.removeAttribute("data-sweep-kept"),Ve==="run"&&ce()},Te=()=>{qt=performance.now(),Bt=At.strength,zt=At.gather,Ve="run"},Mt=()=>{Ve="turn",le?.still(),as(ee),b.setAttribute("data-sweep",""),Qe&&e?.setAttribute("data-sweep-kept","");let Ae=Promise.resolve(),rt=!1;const $e=document.startViewTransition(async()=>{Ae=Promise.resolve().then(c),rt=!await Promise.race([Ae.then(()=>!0,()=>!0),bo(fr).then(()=>!1)]),rt||as(ee)});K=$e,$e.finished.catch(()=>{}).then(He),$e.ready.then(()=>{if(rt){$e.skipTransition(),Ae.catch(()=>{}).then(()=>{ce(),requestAnimationFrame(Te)});return}const ye=(me,ze=0,it=0)=>{try{const ut=b.animate({clipPath:[Je(0,ze,it),Je(1,ze,it)]},{duration:1e3,fill:"both",easing:"linear",pseudoElement:me});ut.pause(),ve.push(ut)}catch{}},Le=(me,ze=0,it=0)=>{if(!Ce)return!1;try{const ut=Ma=>{const qe=(se.start+(se.end-se.start)*Ma)*xe-Ce.crest,Kt=X?xe-qe-Ce.length:qe;return L?`${(Kt-ze).toFixed(1)}px ${-it}px`:`${-ze}px ${(Kt-it).toFixed(1)}px`},la=L?`${Ce.length}px ${V}px`:`${U}px ${Ce.length}px`,va=`url("${Ce.url}")`,ya=b.animate({maskImage:[va,va],maskSize:[la,la],maskRepeat:["no-repeat","no-repeat"],maskPosition:[ut(0),ut(1)]},{duration:1e3,fill:"both",easing:"linear",pseudoElement:me});return ya.pause(),ve.push(ya),!0}catch{return!1}},Oe=(me,ze=0,it=0)=>void(Le(me,ze,it)||ye(me,ze,it));Oe("::view-transition-old(root)");const Be=le?.canvas.getBoundingClientRect();if(Be&&Oe("::view-transition-new(sweep-lean)",Be.left,Be.top),Qe)try{const me=b.animate({opacity:[1,1,0,0],offset:[0,I[0],I[1],1]},{duration:1e3,fill:"both",easing:"linear",pseudoElement:"::view-transition-old(sweep-keep)"});me.pause(),ve.push(me)}catch{}for(const me of ts)addEventListener(me,Se,{capture:!0,passive:!0});Te()},()=>Ae.catch(()=>{}).then(()=>{ce(),Te()}))},Nt=()=>{le?.end(),le=null,k.end(),K?.skipTransition(),v.remove(),oo=!1,R&&(R.inert=!1,E?.isConnected&&document.activeElement===document.body&&E.focus({preventScroll:!0}))};return Promise.all([r,bo(i.gather)]).then(F).then(()=>{Pt=performance.now(),mt=At.gather,Ve="snap"},Nt),x.drive(()=>{if(!oo)return!1;const Ae=performance.now();let{gather:rt,haze:$e,progress:ye,strength:Le}=At,Oe={along:0,ring:0};if(Ve==="waiting"||Ve==="snap"){const Be=G((Ae-ia)/(i.gather+i.beat));if(rt=w+Math.max(0,i.hold-w)*Ca(Be)*Be,$e=nt?Math.max(D,Math.min(1,rt)):D,Le=(nt?1:.55)*Ca(Be),ye=i.peek*Ca(Be),Ve==="snap"){const me=Math.max(i.strike,mt),ze=me>0?i.snap*(1-mt/me):0,it=ze>0?G((Ae-Pt)/ze):1;rt=mt+(me-mt)*gr(it),$e=D+(1-D)*Ca(it),Le=Math.max(Le,Ca(it)),it>=1&&Mt()}}else if(Ve==="run"){const Be=Ae-qt,me=G(Be/i.run),ze=Math.max(0,1-Be/i.release)**2;rt=zt*ze,$e=Math.min(1,zt)*ze;const it=i.rippleRun>0?G(Be/i.rippleRun):1;Oe={along:It.peek+(1-It.peek)*(1-(1-it)**2.4),ring:i.ripple*(1-it)**1.2*Ca(G(Be/i.ramp))},ye=i.peek+(1-i.peek)*(1-(1-me)**2.4),Le=(Y?1-Ca(G((me-.7)/.3)):(1-me)**1.2)*(Bt+(1-Bt)*Ca(G(Be/i.ramp)));for(const ut of ve)ut.currentTime=G(ye)*1e3;if(K&&ye>=at&&ce(),me>=1)return Nt(),!1}return At={gather:rt,haze:$e,progress:ye,strength:Le},le?.lean(rt,$e),k.to(rt),le?.ripple(Oe.along,Oe.ring),T.uniform1f(B.uTime,(Ae-$.born)/1e3),T.uniform1f(B.uProgress,ye),T.uniform1f(B.uAlpha,G(Le*i.alpha,0,1.5)),T.uniform1f(B.uUnderA,Ve==="run"?Lt(ye):1),T.uniform1f(B.uDusk,G(i.dusk)*G(rt)),Qe&&je(),T.clear(T.COLOR_BUFFER_BIT),T.drawArrays(T.TRIANGLE_STRIP,0,4),!0}),!0}function tc(t,e=hr.from){const a=t.getBoundingClientRect(),n=e==="center"&&t.matches('[role="slider"]'),o={x:n?a.right-a.height/2:a.left+a.width/2,y:a.top+a.height/2};let s=0;for(const d of document.querySelectorAll("[data-sweep-above]"))s=Math.max(s,d.getBoundingClientRect().bottom);const r=s<o.y?s:0,c=e==="top"?{x:o.x,y:r}:e==="bottom"?{x:o.x,y:innerHeight}:e==="left"?{x:0,y:o.y}:e==="right"?{x:innerWidth,y:o.y}:o,u=e==="center"&&s<o.y?(o.y-s)/It.reach:1/0,i=n&&t.querySelector('[data-glass-slide="disc"]')||t;return{at:c,keep:t.closest("[data-sweep-keep]")??t,under:i,span:Math.min(innerWidth,innerHeight,u),above:r,from:e}}const ac={sm:{host:"h-8 pl-4 text-[13px]",drop:"size-8 [&_svg]:size-3.5",apart:52,merged:30,cap:32},md:{host:"h-10 pl-5 text-sm",drop:"size-10 [&_svg]:size-4",apart:65,merged:36,cap:40},lg:{host:"h-12 pl-6 text-[15px]",drop:"size-12 [&_svg]:size-[18px]",apart:78,merged:42,cap:48}},oc={clear:"border border-black/10 bg-white/60 text-neutral-900 shadow-sm backdrop-blur-md dark:border-white/15 dark:bg-white/10 dark:text-white data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-neutral-900",tinted:""},Mn={duration:.25,gap:.01},sc=.25,nc=.54,rc=.6,ic=`
@keyframes glass-letter{from{opacity:0;filter:blur(10px) brightness(0)}}
[data-glass-letter]{animation:glass-letter var(--glass-letter-time,.4s) var(--glass-letter-ease,ease-out) both;animation-delay:calc(var(--glass-c,0) * .01s)}
@keyframes glass-fade{from{opacity:0}}
@media (prefers-reduced-motion:reduce){[data-glass-letter]{animation:glass-fade .15s ease-out both}}
`,Xo=t=>`linear-gradient(${t},transparent,#000 8px,#000 calc(100% - 8px),transparent)`,lc={maskImage:`${Xo("to right")},${Xo("to bottom")}`,maskComposite:"intersect",WebkitMaskImage:`${Xo("to right")},${Xo("to bottom")}`,WebkitMaskComposite:"source-in"},En={scale:"var(--glass-bend, 1)"},bs="duration-300 ease-[cubic-bezier(.2,.8,.2,1)] motion-reduce:transition-none",Is={viewBox:"0 0 24 24",fill:"none",stroke:"currentColor",strokeLinecap:"round",strokeLinejoin:"round","aria-hidden":!0},cc=()=>g.jsxs("svg",{...Is,strokeWidth:"2",children:[g.jsx("path",{d:"M4 12h14"}),g.jsx("path",{d:"m11 5 7 7-7 7"})]}),uc=()=>g.jsx("svg",{...Is,strokeWidth:"2.5","data-glass-spin":"",children:g.jsx("path",{d:"M21 12a9 9 0 1 1-6.22-8.56"})}),dc=()=>g.jsx("svg",{...Is,strokeWidth:"2.5",children:g.jsx("path",{"data-glass-draw":"",d:"M4.5 12.75l6 6 9-13.5"})});function Ju({children:t,onAction:e,onActionError:a,pendingLabel:n,successLabel:o,errorLabel:s,resetAfter:r=0,resetKey:c,icon:u,sweep:i=!1,material:d="clear",size:p="md",tint:m,disabled:x=!1,className:y="",type:$="button",...R}){const E=ac[p],[v,T]=N.useState("idle"),[B,b]=N.useState(!1),[U,V]=N.useState(!1),[de,ne]=N.useState(),[le,w]=N.useState(0),D=N.useRef(null),k=N.useRef(!0),F=v==="pending"?n??t:v==="success"?o??t:B?s??t:t;N.useEffect(()=>{const Me=D.current;if(!Me)return;const se=new ResizeObserver(()=>ne(Me.offsetWidth));return se.observe(Me),()=>se.disconnect()},[]),N.useEffect(()=>(k.current=!0,()=>{k.current=!1}),[]),N.useEffect(()=>{if(v!=="success"||!r)return;const Me=setTimeout(()=>T("idle"),r);return()=>clearTimeout(Me)},[v,r]);const P=N.useRef(0),te=N.useRef(c);N.useEffect(()=>{Object.is(te.current,c)||(te.current=c,P.current++,T("idle"),b(!1))},[c]);const L=Me=>{if(v!=="idle"||x)return;const se=++P.current,Ue=()=>k.current&&se===P.current;V(!0),b(!1),T("pending");const Ye=new Promise(Qe=>Qe(e())),Je=()=>{Ue()&&(T("success"),w(Qe=>Qe+1))},xe=Qe=>{Ue()&&(T("idle"),b(!0)),a?.(Qe)},Fe=i===!0?{}:i||null;if(!Fe)return void Ye.then(Je,xe);const Ce=()=>{let Qe;return qn.flushSync(()=>{Je(),Qe=Fe.change?.()}),Qe},at=tc(Me,Fe.from);d==="clear"&&(at.under=null),ec({...at,colors:Fe.colors,tune:Fe.tune,work:Ye,change:Ce})?Ye.catch(xe):Ye.then(Ce,xe)},X=U?{"data-glass-in":""}:{},Y=typeof F=="string",q=U?Y?Mn.duration+Mn.gap*Math.max(0,Array.from(F).length-1):sc:0,Ne=Math.max(q,U?nc:0)+rc;return g.jsxs("button",{type:$,"data-glass-host":"","data-glass-tempo":"quick","data-state":v,"aria-busy":v==="pending","aria-disabled":v!=="idle"||void 0,disabled:x,onClick:Me=>L(Me.currentTarget),style:{paddingRight:E.merged},className:`inline-flex shrink-0 cursor-pointer items-center rounded-full font-semibold whitespace-nowrap outline-none select-none focus-visible:ring-2 focus-visible:ring-[#3291FF] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40 aria-disabled:cursor-default ${E.host} ${oc[d]} ${y}`,...R,children:[g.jsx(yo,{material:d,tint:m,droplet:v==="idle"?"apart":"merged",pulse:le,pulseHold:Ne}),g.jsx("style",{href:"liquid-glass-letters",precedence:"default",children:ic}),g.jsxs("span",{"aria-hidden":!0,className:`relative -m-4 box-content inline-flex overflow-hidden p-4 transition-[width] ${bs}`,style:{width:de,...lc,...En},children:[g.jsx("span",{ref:D,className:"invisible absolute",children:F}),Y?g.jsx("span",{children:Array.from(F,(Me,se)=>g.jsx("span",{...U?{"data-glass-letter":""}:{},style:{"--glass-c":se},children:Me},se))},v):g.jsx("span",{...X,children:F},v)]}),g.jsx("span",{"aria-hidden":!0,className:`shrink-0 transition-[width] ${bs}`,style:{width:v==="idle"?E.apart-E.merged:0}}),v==="idle"&&g.jsx("span",{"aria-hidden":!0,"data-glass-fallback":"",className:"pointer-events-none absolute inset-y-2 w-px bg-current opacity-20",style:{right:E.cap}}),g.jsx("span",{"aria-hidden":!0,"data-glass-drop":"",className:`pointer-events-none absolute top-0 right-0 flex items-center justify-center transition-[translate] [&_svg]:shrink-0 ${bs} ${E.drop}`,style:{...En,translate:v==="idle"?void 0:"-3px"},children:g.jsx("span",{className:"flex",...X,children:v==="pending"?g.jsx(uc,{}):v==="success"?g.jsx(dc,{}):u??g.jsx(cc,{})},v)}),g.jsx("span",{className:"sr-only",children:t}),g.jsx("span",{role:"status",className:"sr-only",children:v==="pending"?n??"":v==="success"?o??"":B?s??"":""})]})}const Ps=80,Ho=Ps*1.35/120,hc=.12,fc=.35,pc=100,mc=80;function Tn(t,e,a){const n=getComputedStyle(t).borderTopLeftRadius;return n.endsWith("%")?Math.min(e,a)*parseFloat(n)/100:parseFloat(n)||0}const Sn=new WeakMap;function Rn(t,e,a,n,o,s,r,c){let u=Sn.get(e);u||Sn.set(e,u=new Map);let i=u.get(a);if(!i){const d=e.cloneNode(!0);d.removeAttribute("class"),d.setAttribute("xmlns","http://www.w3.org/2000/svg"),d.setAttribute("width",String(s)),d.setAttribute("height",String(r)),d.style.color=a,i=new Image,i.onload=c,i.src=`data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(d))}`,u.set(a,i)}i.complete&&i.naturalWidth&&t.drawImage(i,n,o,s,r)}const kn=t=>!!t&&t!=="transparent"&&!/rgba\(.*,\s*0\)$/.test(t)&&!/\/\s*0\)$/.test(t);function gc(t,e,a,n,o,s){const r=a.getBoundingClientRect();let c;try{c=Intl.getCanonicalLocales(document.documentElement.lang)[0]}catch{}const u=i=>{if(i instanceof HTMLCanvasElement||i.hasAttribute("data-glass-highlight"))return;const d=getComputedStyle(i);if(d.display==="none"||d.visibility==="hidden")return;const p=i.getBoundingClientRect(),m=p.left-r.left,x=p.top-r.top;if(i instanceof SVGSVGElement){if(p.width<1||p.height<1)return;Rn(t,i,o(d.color),m,x,p.width,p.height,s),Rn(e,i,n,m,x,p.width,p.height,s);return}if(d.display!=="contents"&&p.width>1&&p.height>1){const y=Math.min(parseFloat(d.borderTopLeftRadius)||0,p.width/2,p.height/2);kn(d.backgroundColor)&&(t.beginPath(),t.roundRect(m,x,p.width,p.height,y),t.fillStyle=d.backgroundColor,t.fill());const $=parseFloat(d.borderTopWidth)||0;$>0&&d.borderTopStyle!=="none"&&kn(d.borderTopColor)&&(t.beginPath(),t.roundRect(m+$/2,x+$/2,p.width-$,p.height-$,Math.max(0,y-$/2)),t.lineWidth=$,t.strokeStyle=d.borderTopColor,t.stroke())}for(const y of i.childNodes)if(y instanceof Element)u(y);else if(y.nodeType===Node.TEXT_NODE&&y.textContent?.trim()){const $=document.createRange();$.selectNodeContents(y);const R=$.getBoundingClientRect();if(R.width<1)continue;const E=y.textContent.trim(),v=d.textTransform==="uppercase"?E.toLocaleUpperCase(c):d.textTransform==="lowercase"?E.toLocaleLowerCase(c):E;for(const[T,B]of[[t,o(d.color)],[e,n]]){T.font=`${d.fontStyle} ${d.fontWeight} ${d.fontSize} ${d.fontFamily}`,T.letterSpacing=d.letterSpacing==="normal"?"0px":d.letterSpacing,T.textAlign="left",T.textBaseline="alphabetic";const b=T.measureText(v);T.fillStyle=B,T.fillText(v,R.left-r.left,R.top-r.top+(R.height-b.fontBoundingBoxAscent-b.fontBoundingBoxDescent)/2+b.fontBoundingBoxAscent)}}};u(a)}function xc({value:t,orientation:e,disabled:a=!1}){const n=N.useRef(null),o=N.useRef(null);return N.useEffect(()=>{const s=n.current,r=s?.parentElement,c=s?.getContext("2d"),u=a?null:Ua();if(!s||!r||!c||!u)return;const i=window.matchMedia("(prefers-reduced-motion: reduce)");let d=null,p=!1,m=!1,x=!1,y=-1,$=!1,R=null,E=null,v=!1,T=!1,B=0,b=0,U=null,V=[0,0,0],de=[1,1,1],ne="white",le=[1,1,1];const w=K=>{const[ve,ee,ce]=K.map(Se=>Se<=.04045?Se/12.92:((Se+.055)/1.055)**2.4);return .2126*ve+.7152*ee+.0722*ce},D=K=>{const ve=u.resolveColor(K),ee=w([0,1,2].map(Se=>Re(le[Se],ve[Se],ve[3]))),ce=w(le);return(Math.max(ee,ce)+.05)/(Math.min(ee,ce)+.05)},k=K=>D(ne)>=D(K)?ne:K,F={x:0,v:0},P={x:0,v:0},te={x:0,v:0},L={x:0,v:0},X={x:0,v:0},Y={x:0,v:0},q={x:1,v:0},Ne=K=>{F.x=K.x,P.x=K.y,te.x=K.w,L.x=K.h,X.x=K.r??Math.min(K.w,K.h)/2,F.v=P.v=te.v=L.v=X.v=0},Me=()=>[...r.querySelectorAll('[role="radio"], [role="tab"]')].map(K=>{const ve=r.getBoundingClientRect(),ee=K.getBoundingClientRect();return{el:K,x:ee.left-ve.left+ee.width/2,y:ee.top-ve.top+ee.height/2,w:ee.width,h:ee.height}}),se=K=>K.length>=2&&Math.min(...K.map(ve=>ve.x+ve.w/2))>Math.max(...K.map(ve=>ve.x-ve.w/2))&&Math.max(...K.map(ve=>ve.y))-Math.min(...K.map(ve=>ve.y))>.5,Ue=()=>{if(e==="vertical"||e==="horizontal")m=e==="vertical";else{const K=r.getAttribute("aria-orientation")??r.getAttribute("data-orientation");m=K==="vertical"||K==="horizontal"?K==="vertical":se(Me())}r.style.touchAction=m?"pan-x":"pan-y"},Ye=(K,ve,ee,ce,Se)=>{if(m){const Te=ee.map(Mt=>Mt.y);return{x:ce.x,y:G(ve,Math.min(...Te),Math.max(...Te)),w:ce.w,h:ce.h,r:Se}}const He=ee.map(Te=>Te.x);return{x:G(K,Math.min(...He),Math.max(...He)),y:ce.y,w:ce.w,h:ce.h,r:Se}},Je=(K,ve,ee=Me())=>{const ce=m&&se(ee);let Se=null,He=1/0;for(const Te of ee){const Mt=m?Math.abs(Te.y-ve)+(ce?0:Math.max(0,Math.abs(Te.x-K)-Te.w/2)*4):Math.abs(Te.x-K)+Math.abs(Te.y-ve)*4;Mt<He&&(He=Mt,Se=Te)}return Se},xe=()=>{p=!1,Y.x=Y.v=0,v=T=!1,q.x=1,q.v=0,U?.cancel(),U=null,d&&Ne(d),delete r.dataset.glassMoving,delete r.dataset.glassTraveling,at.dirty=!0,setTimeout(()=>{const K=r.querySelector("[data-glass-highlight]")?.parentElement;!p&&K&&(ne=getComputedStyle(K).color)},400)};let Fe=!1;const Ce=()=>{p||!d||(Ne(d),p=!0)},at={canvas:s,ctx:c,dirty:!1,visible:!1,step:(K,ve)=>{if(!p||!d)return!1;if(ve)return xe(),!1;let ee=d;const ce=R!==null||E!==null;if(ce){const Be=Me(),me=R??F.x,ze=E??P.x,it=Je(me,ze,Be);it&&Be.length&&(ee=Ye(me,ze,Be,it,d.r))}else v&&(ee={x:F.x,y:P.x,w:te.x,h:L.x,r:d.r});const Se=ce?ua.drag:ua.slide,He=pt(F,ee.x,Se,K),Te=pt(P,ee.y,Se,K),Mt=pt(te,ee.w,Se,K),Nt=pt(L,ee.h,Se,K),Ae=ee.r!==null&&pt(X,ee.r,Se,K),rt=!ce&&Math.hypot(F.x-ee.x,P.x-ee.y)>(m?d.h:d.w)*.06;Fe&&!rt&&!x&&!v&&!T&&u.light(at,{brief:!0}),Fe=rt;const $e=x||rt||v;!$e||T?delete r.dataset.glassTraveling:"glassMoving"in r.dataset&&(r.dataset.glassTraveling="");const ye=pt(Y,$e?1:0,ua.press,K),Le=pt(q,T?0:1,ua.press,K);if(T&&q.x<.02)return xe(),!1;const Oe=He||Te||Mt||Nt||ye||Ae||Le;return!Oe&&!x&&!v&&!u.lit(at)&&xe(),Oe},lens:()=>{if(!p||!d)return null;const K=G(q.x,0,1.15);if(K<.02)return null;const ve=G(Y.x,-.12,1.15),ee=G(Y.x),ce=1-ee,Se=16,He=Math.max(d.h,L.x),Te=Math.round(He*.3+6),Mt=Math.round(He*1.1+8),Nt=r.getBoundingClientRect(),Ae=L.x/Ps*K,rt=1+fc*ve,$e=te.x/2*(1+hc*ve)*K,ye=L.x/2*rt*K,Le=Re(Ps*.42,62*Ho,ee),Oe=d.r===null,Be=Oe?999:Math.min(X.x*rt*K,$e,ye);return{left:-Se,top:-Te,width:r.offsetWidth+2*Se,height:r.offsetHeight+Te+Mt,unit:Ae,cx:Se+F.x,cy:Te+P.x,hx:$e,hy:ye,radius:Be,bodyX:0,bevel:Oe?Le:Math.min(Le,Be/Ae*1.2),band:Oe?void 0:Le*.35,shadow:.12*Re(.55,1,ee),shadowSoftness:34*Ho*Re(.6,1,ee),shadowOffset:22*Ho*Re(.5,1,ee),strength:ee,color:V,surface:de,edgeClear:0,refraction:{paint:(me,ze)=>{me.translate(Se,Te),ze.translate(Se,Te),gc(me,ze,r,ne,k,()=>{at.dirty=!0,u.wake()})},refract:Re(6,37,ee)*Ho*Re(.06,1,ee),magnify:.12*ee,dispersion:.12*ee,blurCenter:Re(.35,4,ce),blurEdge:Re(2.2,4,ce),frost:ce},cursorLight:!0,pointerLight:!0,reflection:{height:He,paint:(me,ze)=>{zs(me,document.body,{left:Nt.left-Se,top:Nt.top-Te,width:r.offsetWidth+2*Se,height:r.offsetHeight+Te+Mt},ze,{skip:it=>it===s||it.hasAttribute("data-glass-skip"),onStale:()=>{at.dirty=!0,u.wake()}})}},screenX:Nt.left+F.x,screenY:Nt.top+P.x}},drawn:()=>{!p||"glassMoving"in r.dataset||(r.dataset.glassMoving="",r.dataset.glassTraveling="")},lost:()=>{clearTimeout(B),clearTimeout(b),x=!1,y=-1,R=E=null,xe()}},Qe=()=>{const K=r.querySelector("[data-glass-highlight]"),ve=K?.parentElement;if(!K||!ve)return null;const ee=r.getBoundingClientRect(),ce=ve.getBoundingClientRect();if(ce.width<2||ce.height<2)return null;const Se=u.resolveColor(getComputedStyle(K).backgroundColor);V=[Se[0],Se[1],Se[2]];const He=u.resolveColor(wo(r.parentElement));de=[He[0],He[1],He[2]];const Te=u.resolveColor(getComputedStyle(r).backgroundColor);le=[Re(He[0],Te[0],Te[3]),Re(He[1],Te[1],Te[3]),Re(He[2],Te[2],Te[3])];const Mt=getComputedStyle(ve);p||(ne=Mt.color);let Nt=Tn(K,ce.width,ce.height);(Mt.overflowX!=="visible"||Mt.overflowY!=="visible")&&(Nt=Math.max(Nt,Tn(ve,ce.width,ce.height)));const Ae=ce.width,rt=ce.height;return{x:ce.left-ee.left+Ae/2,y:ce.top-ee.top+rt/2,w:Ae,h:rt,r:Nt>=Math.min(Ae,rt)/2-.5?null:Nt}},je=K=>{const ve=ne,ee=d,ce=Qe();if(!(ce&&ee&&Math.abs(ce.x-ee.x)<.5&&Math.abs(ce.y-ee.y)<.5&&Math.abs(ce.w-ee.w)<.5&&Math.abs(ce.h-ee.h)<.5&&ce.r===ee.r)){if(v&&(v=T=!1,clearTimeout(b),U?.cancel(),U=null),!K||$||!ce||!ee||!at.visible||i.matches){d=ce,p&&!x&&xe();return}ne=ve,Ce(),d=ce,u.wake()}};o.current=je,je(!1);let Dt=0,I=0,Lt=!1;const ft=K=>K.clientX-r.getBoundingClientRect().left,xt=K=>K.clientY-r.getBoundingClientRect().top,Rt=()=>{if(B=0,!x||p||!d||!at.visible)return;const K=Me();if(!K.length)return;const ve=R??Dt,ee=E??I,ce=Je(ve,ee,K);if(!ce)return;Ne(Ye(ve,ee,K,ce,d.r)),q.x=q.v=0,Y.x=1,Y.v=0,v=p=!0,R=ve,E=ee;const Se=r.querySelector("[data-glass-highlight]");U=Se?.animate([{opacity:getComputedStyle(Se).opacity},{opacity:0}],{duration:140,easing:"ease-out",fill:"both"})??null,u.wake()},W=()=>{b=0,!(!v||x)&&(T=!0,U?.reverse(),u.wake())},nt=K=>{if(K.pointerId!==y)return;const ve=ft(K),ee=xt(K);!Lt&&Math.abs(m?ee-I:ve-Dt)<4||(Lt=!0,m?E=ee:R=ve,B&&(clearTimeout(B),Rt()),u.wake())},Ve=K=>{if(K.pointerId===y){if(y=-1,removeEventListener("pointermove",nt),removeEventListener("pointerup",Ve),removeEventListener("pointercancel",Ve),clearTimeout(B),B=0,x=!1,Lt&&(R!==null||E!==null)&&K.type==="pointerup"){const ve=Je(R??F.x,E??P.x);ve&&!ve.el.querySelector("[data-glass-highlight]")?(ve.el.dispatchEvent(new MouseEvent("mousedown",{bubbles:!0,cancelable:!0,button:0})),ve.el.click()):v=!1}v&&(K.type==="pointercancel"?W():b=window.setTimeout(W,mc)),R=E=null,u.wake()}},ia=K=>{if($=!1,K.button!==0||y!==-1||i.matches||!d||!at.visible)return;const ve=K.target instanceof Element?K.target.closest('[role="radio"], [role="tab"]'):null;if(!ve)return;clearTimeout(B),clearTimeout(b),T&&xe(),Ue(),x=!0,y=K.pointerId,Lt=!1,Dt=ft(K),I=xt(K),!p&&!ve.querySelector("[data-glass-highlight]")&&!ve.matches(':disabled, [aria-disabled="true"], [data-disabled]')?B=window.setTimeout(Rt,pc):Ce(),addEventListener("pointermove",nt),addEventListener("pointerup",Ve),addEventListener("pointercancel",Ve),u.wake()},Pt=()=>{$=!0},mt=K=>{y!==-1&&K.preventDefault()};r.addEventListener("pointerdown",ia),r.addEventListener("keydown",Pt,{capture:!0}),r.addEventListener("dragstart",mt);const qt=r.style.touchAction;Ue();const Bt=new MutationObserver(()=>Ue());Bt.observe(r,{attributes:!0,attributeFilter:["aria-orientation","data-orientation"]});const zt=new IntersectionObserver(([K])=>{at.visible=K.isIntersecting});zt.observe(r);const At=new ResizeObserver(()=>{Ue(),p||je(!1)});return At.observe(r),u.add(at),()=>{u.remove(at),c.clearRect(0,0,s.width,s.height),zt.disconnect(),At.disconnect(),Bt.disconnect(),r.removeEventListener("pointerdown",ia),r.removeEventListener("keydown",Pt,{capture:!0}),r.removeEventListener("dragstart",mt),removeEventListener("pointermove",nt),removeEventListener("pointerup",Ve),removeEventListener("pointercancel",Ve),clearTimeout(B),clearTimeout(b),U?.cancel(),r.style.touchAction=qt,o.current=null,delete r.dataset.glassMoving,delete r.dataset.glassTraveling}},[a,e]),N.useEffect(()=>{o.current?.(!0)},[t]),g.jsxs(g.Fragment,{children:[g.jsx(Ns,{}),g.jsx("canvas",{ref:n,"aria-hidden":!0,style:{position:"absolute",zIndex:30,maxWidth:"none",pointerEvents:"none",width:0,height:0}})]})}const vc={sm:"h-7 px-3 text-xs gap-1.5 [&_svg]:size-3.5",md:"h-8 px-3.5 text-[13px] gap-1.5 [&_svg]:size-4",lg:"h-10 px-4 text-sm gap-2 [&_svg]:size-4"},bc={sm:"rounded-[18px]",md:"rounded-[20px]",lg:"rounded-[24px]"};function Qu({options:t,value:e,onValueChange:a,orientation:n="horizontal",name:o,size:s="md",highlightClassName:r="bg-white dark:bg-neutral-700",className:c="",...u}){const i=n==="vertical",d=/(^|\s)!?rounded-/.test(c)?"":i?bc[s]:"rounded-full";return g.jsxs(Ir,{"aria-label":u["aria-label"],value:e,onValueChange:p=>{p!==null&&a(p)},orientation:n,name:o,"data-glass-host":"",className:`relative isolate inline-flex ${i?"flex-col items-stretch":"items-center"} gap-1 ${d} bg-black/[0.05] p-1 dark:bg-white/[0.08] ${c}`,children:[g.jsx(xc,{value:e,orientation:n}),t.map(p=>{const m=p.value===e;return g.jsxs(Or,{value:p.value,"aria-label":p["aria-label"],className:`relative inline-flex cursor-pointer items-center justify-center rounded-full font-semibold whitespace-nowrap transition-colors duration-200 outline-none [[data-glass-moving]_&]:transition-none select-none focus-visible:ring-2 focus-visible:ring-[#3291FF] [&_svg]:shrink-0 ${vc[s]} ${m?"text-neutral-900 dark:text-white [[data-glass-traveling]_&]:text-neutral-500 dark:[[data-glass-traveling]_&]:text-neutral-400":"text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-white"}`,children:[m&&g.jsx("span",{"aria-hidden":!0,"data-glass-highlight":"",className:`absolute inset-0 rounded-full [[data-glass-moving]_&]:opacity-0 ${r}`}),p.icon&&g.jsx("span",{className:"relative z-20 flex",children:p.icon}),p.label!==void 0&&p.label!==null&&p.label!==""&&g.jsx("span",{className:"relative z-20",children:p.label})]},p.value)})]})}const wc={bendMode:"radial",borderColor:"#000000",borderAlpha:0,borderWidth:.95,outlineColor:"#000000",outlineAlpha:0,outlineWidth:.1,frostMix:1,frostEdge:1,saturation:1.5,refraction:1,bendDepth:.7,bendCurve:12,dispersion:0,magnify:0,light:0,cursorLight:!1,shadow:0},yc="0 16.5px 36px rgba(0, 0, 0, 0.08), 0 26.4px 55.9px rgba(0, 0, 0, 0.08)",Cn=.85,Qa={tintColor:"#282828",tint:.62,borderColor:"#ffffff",borderAlpha:.45,outlineColor:"#000000",outlineAlpha:.17},Mc=3,Ec={clear:"border border-transparent bg-white/(--glass-card-tint) text-neutral-900 backdrop-blur-(--glass-card-blur) backdrop-saturate-150 dark:border-white/45 dark:bg-[#282828]/(--glass-card-tint-dark) dark:text-white data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-neutral-900",tinted:""};function Tc({children:t,material:e="clear",tint:a,blur:n=Mc,live:o=!1,optics:s,className:r="",style:c,...u}){const i=/(^|\s)!?rounded-/.test(r)?"":"rounded-[28px]",d={"--glass-card-tint":`${Math.min(1,Math.max(0,a??Cn))*100}%`,"--glass-card-tint-dark":`${Math.min(1,Math.max(0,a??Qa.tint))*100}%`,"--glass-card-blur":`${Math.max(0,n)}px`},p=N.useMemo(()=>({...wc,...s,dark:{tintColor:Qa.tintColor,tint:a??Qa.tint,borderColor:s?.borderColor??Qa.borderColor,borderAlpha:s?.borderAlpha??Qa.borderAlpha,outlineColor:s?.outlineColor??Qa.outlineColor,outlineAlpha:s?.outlineAlpha??Qa.outlineAlpha,...s?.dark}}),[s,a]);return g.jsxs("div",{"data-glass-host":"",className:`${i} ${Ec[e]} ${r}`,style:{...d,...c},...u,children:[g.jsx(yo,{material:e,tint:a??Cn,blur:n,live:o,swell:!1,optics:p}),g.jsx("span",{"aria-hidden":!0,className:"pointer-events-none absolute inset-0 rounded-[inherit]",style:{zIndex:-2,boxShadow:yc}}),t]})}const An=120,Fn=.6,wa={tint:.6,darkTint:.6,dark:[0,0,0],blur:10.25,frostMix:.89,frostEdge:1.15,saturation:1.5,bendCurve:12,bendDepth:.7},Sc=.92,fo={alpha:.08,darkAlpha:.79,width:.3},qo=16,Rc=1,ws=28,kc=56,Ct=qi,ys=":is([role=option],[role=menuitem],[data-glass-item])",Ln=":is([role=option],[role=menuitem],[data-glass-item],[data-glass-pick])",Cc=":is([role=listbox],[role=menu],[data-glass-list])",Pn=.07,yr=["--glass-ride-x","--glass-ride-y","--glass-zoom","--glass-clip","--glass-soft"],Ac={omega:28,zeta:1},Fc={omega:16,zeta:1},Lc=.3,Bn=1.08,Pc=1.04,Bc=.08,_c=6,Dc=.16,Ms={lift:.55,bloom:7,alpha:.65},Es={duration:.4,gap:.01,blur:10},Yo=1.06,zc=2,_n=(t,e)=>t*(window.devicePixelRatio||1)>=zc?`blur(${t.toFixed(e)}px)`:"";function Nc(t,e,a,n,o){const s=Math.min(t.r,t.hx,t.hy),r=i=>{const d=Math.abs(e*i)+n*i,p=Math.abs(a*i)+o*i;if(d>t.hx+.5||p>t.hy+.5)return!1;const m=d-(t.hx-s),x=p-(t.hy-s);return m<=0||x<=0||m*m+x*x<=(s+.5)*(s+.5)};if(r(1))return 1;let c=.2,u=1;for(let i=0;i<12;i++){const d=(c+u)/2;r(d)?c=d:u=d}return c}const $c=`
${er}
${[...yr,"--glass-list-lit"].map(t=>`@property ${t}{syntax:'*';inherits:false}`).join(`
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
`,Dn=()=>({canvas:document.createElement("canvas"),ctx:null,key:"",at:0,stale:!0,fill:"",size:"",left:0,top:0,sx:0,sy:0,pinned:[],rigid:!1,scrolled:!1,timer:0});function Ic(t,e,a){let n;const o=()=>Hi(n)==="quick",s=e==="morph",r=e==="grow",c=a==="bottom"?-1:1;let u=null,i=null,d=null,p=null,m=null,x=null;const y={x:0,v:0},$={x:0,v:0},R={x:0,v:0},E={x:0,v:0},v={x:0,v:0},T={x:0,v:0},B={x:0,v:0},b={x:0,v:0},U={x:0,v:0},V=[T,B,b,U];let de=0;const ne={x:0,v:0};let le=0,w=!1;const D={x:0,v:0},k={x:0,v:0},F={x:0,v:0},P={x:1,v:0},te={x:0,v:0},L={x:0,v:0},X={x:0,y:0};let Y=0,q=!1,Ne=!1,Me="";const se=C=>{Me!==C&&(Me=C,i&&(C?i.dataset.glassLabel=C:delete i.dataset.glassLabel))};let Ue=0;const Ye=(C,O)=>1-bt(2,2.4,C/Math.max(O,1)),Je=()=>{const C=s?Fs:xo,O=s?Gi:Qo;if(Ue<=0)return C;if(Ue>=1)return O;const H={...C};for(const J of Object.keys(H))H[J]=Re(C[J],O[J],Ue);return H};let xe=0,Fe=!1,Ce=!1,at=!1,Qe=!1,je=0,Dt=!0,I=!1,Lt=!1,ft=!1,xt=!1,Rt=!1,W=[],nt=0,Ve=null,ia=!1,Pt=!1,mt=1,qt=[1,1,1],Bt=[1,1,1],zt=Fn,At=wa.tint,K=[1,1,1],ve=!0,ee=24;const ce=()=>!!d&&d.hasAttribute("data-open")&&!d.hasAttribute("data-ending-style"),Se=()=>p?.getAnimations().forEach(C=>C.finish());let He=0,Te=0,Mt=-1,Nt=-1;const Ae=(C,O,H,J)=>{if(!d)return!1;if(r){const dt=H?C:bt(yt.contentFrom,Math.max(yt.contentTo,yt.contentFrom+.01),G(y.x));Te=!H&&!C?Math.min(dt,Math.max(0,Te-O/Math.max(yt.closeFade,.01))):dt,He=Te>0?99:0}else if(s){const dt=H?C:bt(0,Math.max(st.contentFade,.01),G(v.x));Te=!H&&!C&&st.closeSoft>.5?Math.min(dt,Math.max(0,Te-O/Math.max(st.closeFade,.01))):dt,He=Te>0?99:0}else J!==void 0?(He=J,Te=Math.max(0,Te-O/Pn)):H?(He=C?99:0,Te=C):C?(Te=1,y.x>Ct.itemsAt&&(He=Math.min(He+O,99))):(Te=Math.max(0,Te-O/Pn),Te||(He=0));const be=d.style,Ee=(dt,Ie)=>{be.getPropertyValue(dt)!==Ie&&be.setProperty(dt,Ie)},re=d.querySelectorAll(ys),Ze=re.length;if(He===0)Mt=-1;else if(Mt<0||Ze!==Nt){Mt=0,Nt=Ze;for(const dt of re)Mt=Math.max(Mt,parseFloat(dt.style.getPropertyValue("--glass-i")||getComputedStyle(dt).getPropertyValue("--glass-i"))||0)}const kt=Math.max(Ct.itemsFade,.01);Ee("--glass-items",(Mt<0?He:Math.min(He,Math.max(Mt,Ze)*Ct.itemsGap+kt)).toFixed(3)),Ee("--glass-out",Te.toFixed(3)),Ee("--glass-gap",String(Ct.itemsGap)),Ee("--glass-fade",String(kt));const We=!s&&!r&&(!!C||J!==void 0)&&He<Ze*Ct.itemsGap+Ct.itemsFade;return We!=="glassArriving"in d.dataset&&(We?d.dataset.glassArriving="":delete d.dataset.glassArriving),s||r?!1:C?We:Te>0},rt=new WeakMap,$e=(C,O,H)=>{let J=rt.get(C);J||rt.set(C,J={}),J[O]!==H&&(J[O]=H,C.style.setProperty(O,H))};let ye=null;const Le=()=>ye?.isConnected&&d?.contains(ye)?ye:ye=d?.querySelector(Cc)??null,Oe=()=>{const C=d?.getBoundingClientRect();return C&&C.width>2&&C.height>2?C:null};let Be=!1;const me=()=>{m&&(m.dirty=!0),x&&(x.dirty=!0),u?.wake()},ze=(C,O,H=1,J=!1,be=!J&&!ce())=>{if(!i||r&&J)return;r&&(be=!1);const Ee=i.getBoundingClientRect();te.x<.08&&(L.x=L.v=0);const re=J?1/0:.5;X.x=C===void 0?0:G(C-(Ee.left+Ee.width/2),-Ee.width*re,Ee.width*re),X.y=O===void 0?0:G(O-(Ee.top+Ee.height/2),-Ee.height*re,Ee.height*re),Ue=Ye(i.offsetWidth,i.offsetHeight);const Ze=Je();xe=Math.min(Math.max(te.x,0)+H*(J?Ze.select:1),Ze.stack),q=be,Ne=J,Y=Ze.hold},it=C=>{const O=q&&ce(),H=Je(),J=O?y.x<H.coverUntil:Ce||m?.held===!0||Y>0;Y=Math.max(0,Y-C);const be=pt(te,J?xe:0,{omega:J?H.riseSpeed:O?H.coverFadeSpeed:H.fadeSpeed,zeta:1},C),Ee=pt(L,J||te.x>.004?1:0,{omega:H.spreadSpeed,zeta:1},C);return Y>0||be||Ee&&te.x>.004},ut=()=>1+2*_c/Math.max(i?.offsetWidth??1,1),la=(C,O)=>{if(!i)return!1;const H=!ce()&&y.x<.004;if(O)return D.x=k.x=F.x=D.v=k.v=F.v=P.v=0,P.x=1,te.x=te.v=L.x=L.v=Y=0,m&&(m.grow=1),je=0,Dt=H,se(""),!1;H&&!Dt&&(s&&st.closeSoft>.5||(je=Dc),s&&se("in")),H||se(""),Dt=H;const J=je>0;je=Math.max(0,je-C);const be=(Fe||J)&&H?1:0;m&&(m.pull=H);const Ee=(Ce||m?.held===!0)&&H,re=Ee?Math.min(Bn,ut()):be?Math.min(Pc,ut()):1,Ze=pt(D,Ee?1:0,ua.press,C),kt=pt(k,be,ua.hoverX,C),We=pt(F,be,ua.hoverY,C),dt=pt(P,re,ua.press,C);m&&(m.grow=P.x);const Ie=it(C);return Ze||kt||We||dt||Ie||J},va=()=>({frost:At,blur:wa.blur,bendCurve:wa.bendCurve,bendDepth:wa.bendDepth,borderAlpha:ve?fo.alpha:fo.darkAlpha,borderWidth:fo.width,color:K,saturation:wa.saturation,borderShade:ve?0:1}),ya=()=>{if(!i)return null;const C=i.getBoundingClientRect(),O=Math.max(.5,Number(P.x.toFixed(4))),H={x:m?.pulled?.sx??1,y:m?.pulled?.sy??1},J=O===1&&H.x===1&&H.y===1?C:new DOMRect(C.left+(C.width-i.offsetWidth)/2,C.top+(C.height-i.offsetHeight)/2,i.offsetWidth,i.offsetHeight);if(J.width<2||J.height<2)return null;Ue=Ye(J.width,J.height);const be=Re(1,Math.min(Bn,ut()),G(D.x,-.12,1.15)),Ee=J.height*Bc,re=Oe(),Ze=G($.x,0,1.1),kt=Math.round(R.x*128)/128,We=s?0:kt;re&&(mt=re.top<J.top?-1:1);const dt=re?Ze*bt(0,.6,G(y.x)):0,Ie={cx:J.left+J.width/2,cy:J.top+J.height/2+mt*(Ct.triggerSag*dt-Ct.triggerJolt*We)+(s?c*st.throw*kt:0),hx:(J.width/2*be+Ee*k.x)*H.x-1.5*dt+3.2*We,hy:(J.height/2*be+Ee*F.x)*H.y+dt-2*We};let Et,$t=0;if(Lt=!1,re&&!s&&!r){const M=G(y.x,-.04,1.08),f=G(M),_=mt<0?J.top:J.bottom,Q=mt<0?re.bottom:re.top,ge=mt<0?re.top:re.bottom,ke=mt*Ct.panelJolt*We*bt(0,.35,f),he=Re(_-mt*6,Q-mt*Ct.neckPull*Ze,bt(0,Lc,f))+ke,z=Re(_-mt,ge,M)+ke*.5,ie=Re(J.width*.3,re.width/2,M)*(1-.012*We),ue=Math.max(Math.abs(z-he)/2,.5);$t=bt(0,48,mt*(z-_));const Pe=1-bt(2,2.4,J.width/J.height),et=Math.max(Re(Ct.neckSoftness,Ct.smallNeckSoftness,Pe)*Ze*bt(0,90,mt*(z-_)),.05);Lt=et>2*Math.max(mt*(he-(Ie.cy+mt*Ie.hy)),0),Et={x:Re(Ie.cx,re.left+re.width/2,f)-Ie.cx,y:(he+z)/2-Ie.cy,hx:ie,hy:ue,r:Math.min(Re(ee,ee*1.8,Ze),ie,ue),k:et,neck:{x:0,w:Math.max(J.width*Re(.2,.6,G(Ze)),Pe*J.height*Re(Ct.smallNeck,Ct.smallNeckWide,G(Ze)))},fade:{amount:G(Ct.smallEdgeFade)*Pe,reach:Ct.smallEdgeReach},material:va()}}let Ht;if(re&&s&&d){const M=Math.abs(re.height-J.height)>=Math.abs(re.width-J.width),f=y.x,_=E.x,Q=G(1-st.pinch*(f-_),.5,1.3),ge=Math.max(Re(Re(Math.min(Ie.hx,Ie.hy),Ie.hx,G(st.seed)),re.width/2,M?_:f)*(M?Q:1),1),ke=Math.max(Re(Ie.hy,re.height/2,M?f:_)*(M?1:Q),1),he=Re(Ie.cx,re.left+re.width/2,M?_:f),z=Re(Ie.cy,re.top+re.height/2,M?f:_)-c*st.drop*(G(f)-Math.min(ne.x,G(f))),ie=Math.min(Re(Math.min(ge,ke),ee,bt(Math.min(st.cornersFrom,.99),1,G(v.x))),ge,ke),ue=Le();$t=bt(0,48,2*Math.max(ge-Ie.hx,ke-Ie.hy)),Et={x:he-Ie.cx,y:z-Ie.cy,hx:ge,hy:ke,r:ie,k:.05,material:va()};const Pe=ge/(re.width/2),et=ke/(re.height/2),Ke=Math.sqrt(Pe*et);Ht={cx:he,cy:z,hx:ge,hy:ke,r:ie,zoomX:Re(1,G(Ke*G(Pe/Ke,1/Yo,Yo),.1,1.5),G(st.zoom)),zoomY:Re(1,G(Ke*G(et/Ke,1/Yo,Yo),.1,1.5),G(st.zoom)),list:ue&&{L:re.left+d.clientLeft+ue.offsetLeft,T:re.top+d.clientTop+ue.offsetTop,W:ue.offsetWidth,H:ue.offsetHeight}}}let ht;if(re&&r&&d){const M=y.x,f=re.top>=J.bottom-.5||re.bottom<=J.top+.5,_=re.left>=J.right-.5||re.right<=J.left+.5,Q=Math.abs(re.left+re.width/2-Ie.cx)/Math.max(re.width,1),ge=Math.abs(re.top+re.height/2-Ie.cy)/Math.max(re.height,1),ke=f===_?ge>=Q:f,he=(St,Qt,Vt,oa,Xe,Ot)=>{const ma=oa-Qt,_t=G(Math.abs(Vt-St)/Math.max(Math.abs(ma),1)),ga=Re(Xe,Ot,_t);return{half:Math.max(Qt+ma*ga,.5),mid:St+(Vt-St)*Xe+_t*Math.sign(Vt-St)*ma*(Xe-ga)}},z=he(Ie.cx,Ie.hx,re.left+re.width/2,re.width/2,ke?b.x:T.x,ke?U.x:B.x),ie=he(Ie.cy,Ie.hy,re.top+re.height/2,re.height/2,ke?T.x:b.x,ke?B.x:U.x),ue=z.half,Pe=ie.half,et=z.mid,Ke=ie.mid,ct=Math.min(ue,Pe),gt=G(M),Tt=Re(Math.min(Ie.hx,Ie.hy),Math.min(ee,ct),gt),Ge=Math.min(ct,Math.max(Tt,2*yt.round*ct)),tt=Math.min(ct,Re(Tt,Ge,1-bt(yt.roundFrom,Math.max(yt.roundUntil,yt.roundFrom+.01),gt))),De=Le();$t=bt(0,48,2*Math.max(ue-Ie.hx,Pe-Ie.hy)),Et={x:et-Ie.cx,y:Ke-Ie.cy,hx:ue,hy:Pe,r:tt,k:.05,material:va()},ht={cx:et,cy:Ke,hx:ue,hy:Pe,r:tt,alongY:ke,dir:Math.sign(ke?re.top+re.height/2-Ie.cy:re.left+re.width/2-Ie.cx)||1,list:De&&{L:re.left+d.clientLeft+De.offsetLeft,T:re.top+d.clientTop+De.offsetTop,W:De.offsetWidth,H:De.offsetHeight}}}const Z=G(y.x),pe=re?r?bt(yt.frostFrom,Math.max(yt.frostTo,yt.frostFrom+.01),Z):s?bt(st.frostFrom,Math.max(st.frostTo,st.frostFrom+.01),G(v.x)):(1-bt(0,.35,G(Ze)))*bt(.35,.8,Z):0,_e={y:Ie.cy-(J.top+J.height/2),sx:1+(3.2*We-1.5*dt)/(J.width/2),sy:1+(dt-2*We)/(J.height/2)},lt=re?.75*mt*Ct.panelJolt*We*bt(0,.35,G(y.x)):0,ot=Je(),oe=q&&Et&&ot.cover>0?bt(0,1,Z):0,we=G(L.x),fe=s&&Ne&&st.closeSoft>.5&&!ce(),Wt=fe?1-bt(0,1,Z):0,Yt=J.height*O*(Ne?ot.selectReach+ot.selectSpread*we:ot.reach+ot.spread*we),Jt=te.x>.004?{x:Re(Re(X.x,0,Wt),Et?.x??0,oe),y:Re(Re(X.y-_e.y,0,Wt),Et?.y??0,oe),r:Re(Re(Yt,Math.min(Yt,J.height*O*st.closeGlowReach),Wt),Math.max(Yt,2*ot.cover*Math.hypot(Et?.hx??0,Et?.hy??0)),oe),amount:Math.max(0,te.x)*ot.amount*(Ne&&!fe?bt(Math.min(ot.selectLeave,.99),1,Z):1),blob:q||Ne?1:0,spill:ot.halo}:void 0,wt={hostLeft:i.clientLeft,hostTop:i.clientTop,left:d?.clientLeft??0,top:d?.clientTop??0},l=!!Ht&&ia&&(Z>=.004||ce()),h=window.devicePixelRatio||1,S=M=>Math.round(M*h)/h,A={left:S(J.left),top:S(J.top),right:S(J.right),bottom:S(J.bottom)},j=!!ht&&pe>=.999&&Z>=yt.labelTo;return{a:J,c:re,sc:O,stretch:H,seam:A,body:Ie,blob:Et,t:Z,card:pe,out:$t,sway:_e,ride:lt,lit:Jt,edge:wt,morph:Ht,grow:ht,onPanel:l,parted:r?j:s?!!Et&&pe>=.999:pe>0&&!Lt}};let Ma=null,qe=!1;const Kt=()=>(qe||(qe=!0,Ma=ya(),queueMicrotask(()=>qe=!1)),Ma),Zt=C=>{const O=(Z,pe,_e,lt)=>{Z&&(_e===lt?Z.style.removeProperty(pe):Z.style.getPropertyValue(pe)!==_e&&Z.style.setProperty(pe,_e))},H=Le();if(O(i,"--glass-sway-y",`${C.sway.y.toFixed(2)}px`,"0.00px"),O(i,"--glass-sway-sx",C.sway.sx.toFixed(4),"1.0000"),O(i,"--glass-sway-sy",C.sway.sy.toFixed(4),"1.0000"),r){const Z=C.grow?bt(yt.labelFrom,Math.max(yt.labelTo,yt.labelFrom+.01),C.t):0;i&&Z>0!="glassMorphing"in i.dataset&&(Z>0?i.dataset.glassMorphing="":delete i.dataset.glassMorphing),O(i,"--glass-label",(1-Z).toFixed(3),"1.000"),O(i,"--glass-label-blur",`${(yt.labelBlur*Z).toFixed(2)}px`,"0.00px");const pe=C.grow,_e=pe?.list,lt=G((C.t-yt.contentZoomFrom)/Math.max(1-yt.contentZoomFrom,.01)),ot=pe&&_e&&Te>0?1+yt.contentZoom*(1-lt)**1.5:1,oe=Math.abs(ot-1)>5e-4,we=pe&&_e&&oe&&!pe.alongY?pe.dir*(ot-1)*_e.W/2:0,fe=pe&&_e&&oe&&pe.alongY?pe.dir*(ot-1)*_e.H/2:0;O(H,"--glass-zoom",oe?ot.toFixed(4):"",""),O(H,"--glass-ride-x",we?`${we.toFixed(2)}px`:"",""),O(H,"--glass-ride-y",fe?`${fe.toFixed(2)}px`:"","");const Wt=_e?_e.L+_e.W/2:0,Yt=_e?_e.T+_e.H/2:0,Jt=pe&&_e?[_e.H/2+(pe.cy-pe.hy-fe-Yt)/ot,_e.W/2-(pe.cx+pe.hx-we-Wt)/ot,_e.H/2-(pe.cy+pe.hy-fe-Yt)/ot,_e.W/2+(pe.cx-pe.hx-we-Wt)/ot]:null,wt=!!pe&&!!Jt&&Te>0&&Jt.some(h=>h>.5);O(H,"--glass-clip",wt?`inset(${Jt.map(h=>`${h.toFixed(1)}px`).join(" ")} round ${(pe.r/ot).toFixed(1)}px)`:"","");const l=Te>0&&Te<1?yt.contentBlur*(1-Te):0;O(H,"--glass-soft",_n(l,1),"");return}if(!s)return O(H,"--glass-ride-y",`${C.ride.toFixed(2)}px`,"0.00px");const J=bt(0,st.labelOut,C.t);i&&J>0!="glassMorphing"in i.dataset&&(J>0?i.dataset.glassMorphing="":delete i.dataset.glassMorphing),O(i,"--glass-label",(1-J).toFixed(3),"1.000"),O(i,"--glass-label-blur",`${(st.labelBlur*J).toFixed(2)}px`,"0.00px");const be=C.morph,Ee=be?.list,re=(Z,pe)=>{if(!C.lit)return"";const _e=Math.hypot(Z-C.lit.x,pe-C.lit.y)/Math.max(C.lit.r,1),lt=C.lit.amount*Math.exp(-_e*_e);return lt<.02?"":`brightness(${(1+lt*Ms.lift).toFixed(3)}) drop-shadow(0 0 ${(Ms.bloom*Math.min(lt,1)).toFixed(1)}px rgb(255 255 255 / ${(Ms.alpha*Math.min(lt/2,1)).toFixed(3)}))`};if(O(i,"--glass-lit",re(0,0),""),O(H,"--glass-list-lit",be&&C.lit?.blob?re(be.cx-C.body.cx,be.cy-C.body.cy):"",""),!be||!Ee||!C.c||Math.abs(y.x-1)<.001&&Math.abs(E.x-1)<.001&&v.x>.999&&ne.x>.9995){for(const Z of yr)O(H,Z,"","");return}const Ze=Nc(be,(Ee.L+Ee.W/2-(C.c.left+C.c.width/2))*be.zoomX,(Ee.T+Ee.H/2-(C.c.top+C.c.height/2))*be.zoomY,Ee.W/2*be.zoomX,Ee.H/2*be.zoomY),kt=be.zoomX*Ze,We=be.zoomY*Ze,dt=Ee.L+Ee.W/2,Ie=Ee.T+Ee.H/2,Et=be.cx+(dt-(C.c.left+C.c.width/2))*kt,$t=be.cy+(Ie-(C.c.top+C.c.height/2))*We,Ht=[Ee.H/2+(be.cy-be.hy-$t)/We,Ee.W/2-(be.cx+be.hx-Et)/kt,Ee.H/2-(be.cy+be.hy-$t)/We,Ee.W/2+(be.cx-be.hx-Et)/kt],ht=st.contentBlur*(1-bt(0,1,G(v.x)));O(H,"--glass-ride-x",`${(Et-dt).toFixed(2)}px`,""),O(H,"--glass-ride-y",`${($t-Ie).toFixed(2)}px`,""),O(H,"--glass-zoom",`${kt.toFixed(4)} ${We.toFixed(4)}`,""),O(H,"--glass-clip",`inset(${Ht.map(Z=>`${Z.toFixed(1)}px`).join(" ")} round ${(be.r/kt).toFixed(1)}px / ${(be.r/We).toFixed(1)}px)`,""),O(H,"--glass-soft",_n(ht,2),"")},Ft=(C,O,H,J,be=0)=>{const Ee=O.a.height*O.sc/An;return{width:C.W,height:C.H,unit:Ee,cx:O.body.cx-C.L,cy:O.body.cy-C.T,hx:O.body.hx,hy:O.body.hy,radius:999,bodyX:0,blob:O.blob,bevel:An*.42,shadow:.12*Re(.55,1,O.t),shadowSoftness:34*Re(.6,1,O.t),shadowOffset:22*Re(.5,1,O.t),strength:1-be,tune:{bendCurve:Re(1.6,wa.bendCurve,be),bendDepth:Re(1,wa.bendDepth,be),saturation:Re(1,wa.saturation,be),frostEdge:wa.frostEdge,fresnel:1-be},color:be>0?to(Bt,K,be):Bt,border:be>0?ve?[0,0,0]:[1,1,1]:void 0,borderAlpha:be>0?be*(ve?fo.alpha:fo.darkAlpha):void 0,borderWidth:be>0?fo.width:void 0,surface:qt,edgeClear:.2,cursorLight:be<.5,glow:O.lit&&(O.blob&&!O.parted&&O.lit.blob?{...O.lit,halo:{around:"blob",amount:O.out*O.lit.spill}}:O.lit),refraction:{paint:re=>{const Ze=tr(qt),kt=Ze!==H.fill;H.fill=Ze,re.fillStyle=Ze,re.fillRect(0,0,C.W,C.H);const We=re.canvas,dt=`${We.width}:${We.height}:${C.L}:${C.T}:${Math.round(scrollX)}:${Math.round(scrollY)}`,Ie=performance.now();H.ctx||(H.ctx=H.canvas.getContext("2d"));const Et={left:C.L,top:C.T,right:C.L+C.W,bottom:C.T+C.H},$t=H.rigid&&H.size===`${We.width}:${We.height}`&&Math.abs(C.L-H.left+scrollX-H.sx)<.05&&Math.abs(C.T-H.top+scrollY-H.sy)<.05&&!H.pinned.some(pe=>{const _e=pe.getBoundingClientRect();return _e.width>0&&_e.height>0&&_e.right>Et.left&&_e.left<Et.right&&_e.bottom>Et.top&&_e.top<Et.bottom}),Ht=Ie-H.at>120,ht=$t&&H.scrolled;H.scrolled=!1;const Z=!!H.ctx&&(H.stale||dt!==H.key&&!$t||!I&&Ht&&!ht);if(clearTimeout(H.timer),H.timer=0,ht&&Ht&&!Z&&!I&&or(pe=>H.timer=pe,()=>{H.stale=!0,m&&(m.repaint=!0),x&&(x.repaint=!0),u?.wake()}),H.ctx&&Z){H.stale=!1,H.key=dt,H.at=Ie,H.size=`${We.width}:${We.height}`,H.left=C.L,H.top=C.T,H.sx=scrollX,H.sy=scrollY,(H.canvas.width!==We.width||H.canvas.height!==We.height)&&(H.canvas.width=We.width,H.canvas.height=We.height),H.ctx.setTransform(1,0,0,1,0,0),H.ctx.clearRect(0,0,We.width,We.height),H.ctx.setTransform(re.getTransform());const pe={pinned:[],touched:!1,loose:!1};Do(H.ctx,document.body,{origin:{left:C.L,top:C.T},region:Et,skip:_e=>_e===i||_e===d||_e.hasAttribute("data-glass-skip"),onStale:()=>{H.stale=!0,J()},found:pe}),H.pinned=pe.pinned,H.rigid=!pe.loose&&!pe.touched}return re.save(),re.setTransform(1,0,0,1,0,0),re.drawImage(H.canvas,0,0),re.restore(),Z||kt},refract:44,magnify:0,dispersion:Re(.12,0,be),blurCenter:.35,blurEdge:2.2,frost:Re(zt,At,be),blur:wa.blur*be,blurMix:wa.frostMix},screenX:O.body.cx,screenY:O.body.cy}},aa=(C,O)=>({height:O,paint:(H,J)=>{zs(H,document.body,{left:C.L,top:C.T,width:C.W,height:C.H},J,{skip:be=>be===i||be===d||be.hasAttribute("data-glass-skip"),onStale:me})}}),ca=(C,O)=>C.grow&&C.blob?{cx:C.grow.cx-O.L,cy:C.grow.cy-O.T,hx:C.grow.hx,hy:C.grow.hy,radius:C.grow.r,blob:void 0,glow:C.lit&&{...C.lit,x:C.lit.x-C.blob.x,y:C.lit.y-C.blob.y,halo:void 0},screenX:C.grow.cx,screenY:C.grow.cy}:null,Xt=()=>{if(!i||!u)return;const C=u.resolveColor(wo(i.parentElement));qt=[C[0],C[1],C[2]];let O=.2126*C[0]+.7152*C[1]+.0722*C[2]>.5;if(Bt=O?[1,1,1]:[0,0,0],zt=Fn,At=O?wa.tint:wa.darkTint,K=O?[1,1,1]:wa.dark,"glassFill"in i.dataset){const J="glassReady"in i.dataset;J&&delete i.dataset.glassReady;const be=u.resolveColor(getComputedStyle(i).backgroundColor);J&&(i.dataset.glassReady=""),be[3]>.02&&(Bt=[be[0],be[1],be[2]],zt=1,At=Sc,K=Bt,O=.2126*Bt[0]+.7152*Bt[1]+.0722*Bt[2]>.5)}ve=O;const H=O?"light":"dark";if(i.dataset.glassTone!==H&&(i.dataset.glassTone=H),d){d.dataset.glassTone!==H&&(d.dataset.glassTone=H),ee=parseFloat(getComputedStyle(d).borderTopLeftRadius)||24;const J=`${i.offsetWidth}px`;t&&d.style.width!==J&&(d.style.width=J)}},Aa=C=>{const O=C?.parentElement,H=C?.getContext("2d");if(u=Ua(),!C||!O||!H||!u)return()=>{};const J=u;i=O,O.dataset.glassAnchor="",n&&(O.dataset.glassTempo=n);const be=Dn(),Ee=[be],re=(oe,we)=>{const fe=ce()?1:0,Wt=!!Oe();if(we){y.x=E.x=v.x=ne.x=fe,y.v=E.v=v.v=ne.v=$.x=$.v=R.x=R.v=0;for(const M of V)M.x=fe,M.v=0;return Be=!1,Ae(fe,oe,!0),W=[],Ve=null,fe||Se(),I=!1}if(fe&&y.x===0&&!xt){!Ce&&!Y&&te.x<.08&&ze(void 0,void 0,1,!1,!0);for(const M of[...Ee,pa])M&&(M.stale=!0);W=[],nt=0}if(r){if(xt=!!fe,fe&&!Wt)return I=!0;const M=fe?{omega:2*Math.PI/Math.max(o()?So.menu.open:yt.open,.05),zeta:1-G(yt.openBounce,0,.95)}:{omega:2*Math.PI/Math.max(o()?So.menu.close:yt.close,.05),zeta:1-G(yt.closeBounce,0,.95)};I=pt(y,fe,M,oe);const f=o()?So.menu.open/Math.max(yt.open,.05):1,_=(z,ie)=>fe?{omega:2*Math.PI/Math.max(z*f,.05),zeta:1-G(ie,0,.95)}:M,Q=pt(T,fe,_(yt.reach,yt.reachBounce),oe),ge=pt(B,fe,_(yt.size,yt.sizeBounce),oe),ke=pt(b,fe,_(yt.reachAcross,yt.reachAcrossBounce),oe),he=pt(U,fe,_(yt.sizeAcross,yt.sizeAcrossBounce),oe);if(I=I||Q||ge||ke||he,Ae(fe,oe,!1),!fe&&y.x<=.012&&Math.abs(y.v)<=.15){y.x=y.v=0;for(const z of V)z.x=z.v=0;w||(w=!0,Ae(0,oe,!0),Se(),me()),I=!1}else w=!1;return I}if(o()){const M=s?So.morph:So.stretch;oe*=fe?M.open:M.close}if(fe)le=0,Be=!1;else if(s&&Ve===null&&y.x>.004&&le<st.closeDelay)return le+=oe,I=!0;const Yt=s&&st.closeSoft>.5;if(!fe&&Ve===null&&W.length>1&&y.x>.004&&!Yt){const M=(d?.querySelectorAll(ys).length??0)*Ct.itemsGap+Ct.itemsFade;let f=W.length-1;const _=Q=>s?Math.abs(Q.open-1)<.012&&Math.abs(Q.cross-1)<.012&&Q.calm>.95&&Math.abs(Q.rc)<.01&&Q.drop>.995:Q.open>=.995&&Q.bridge<=.02&&Q.reveal>=M;for(;f>0&&_(W[f]);)f--;Ve=W[Math.min(f+1,W.length-1)].t}if(fe&&Ve!==null){const M=Ve;W=W.filter(f=>f.t<=M),nt=M,Ve=null,y.v=E.v=v.v=$.v=R.v=0,xt=y.x>.02}if(Ve!==null){if(Ve-=oe*(s?st.closePace:Ct.closeSpeed/Math.max(Ct.openSpeed,.1)),Ve<=0)return Ve=null,W=[],y.x=y.v=E.x=E.v=v.x=v.v=ne.x=ne.v=$.x=$.v=R.x=R.v=0,xt=Rt=ft=!1,Ae(0,oe,!0),Se(),me(),I=Be;let M=W.length-2;for(;M>0&&W[M].t>Ve;)M--;const f=W[M],_=W[M+1],Q=G((Ve-f.t)/Math.max(_.t-f.t,1e-4));return y.x=Re(f.open,_.open,Q),$.x=Re(f.bridge,_.bridge,Q),R.x=Re(f.rc,_.rc,Q),E.x=Re(f.cross,_.cross,Q),v.x=Re(f.calm,_.calm,Q),ne.x=Re(f.drop,_.drop,Q),ne.v=0,y.v=E.v=v.v=$.v=R.v=0,Rt=f.snapped,ft=Lt,Ae(0,oe,!1,Re(f.reveal,_.reveal,Q)),I=!0}if(s){const M={omega:Yt?st.closeSpeed:st.openSpeed*1.5,zeta:1},f=Math.max(st.weight,.1);fe&&!xt&&(xt=!0,y.x>.02?de=Math.max(st.openDelay,st.dropDelay):(de=0,R.v+=st.kick/f)),fe||(xt=!1);const _=fe===1&&de<st.openDelay;fe&&(de+=oe);const Q=_||pt(y,fe,fe?{omega:st.openSpeed,zeta:st.openDamping}:M,oe),ge=_||pt(E,fe,fe?{omega:st.crossSpeed,zeta:st.crossDamping}:M,oe),ke=_||pt(v,fe,fe?{omega:st.calmSpeed,zeta:1}:M,oe),he=fe===1&&de>=st.dropDelay,z=fe===1&&!he||pt(ne,he?1:fe,fe?{omega:st.dropSpeed,zeta:Math.min(st.dropDamping,1)}:M,oe);let ie=pt(R,0,fe||Be?{omega:st.swingSpeed/Math.sqrt(f),zeta:Math.min(st.swingDamping,.999)}:M,oe);return ie&&Math.abs(R.x)<.006&&Math.abs(R.v)<.02&&(R.x=R.v=0,ie=!1),Ae(fe,oe,!1),!fe&&Math.max(y.x,E.x,v.x)<.004?((y.x||E.x||v.x)&&(ie=Be),y.x=y.v=E.x=E.v=v.x=v.v=ne.x=ne.v=0,ie||(R.x=R.v=0,Be=!1),(Be||!w)&&(Se(),me()),w=!Be,I=Be):(w=!1,I=Q||ge||ke||ie||z,fe&&I&&W.length<1500&&(nt+=oe,W.push({t:nt,open:y.x,bridge:0,rc:R.x,reveal:He,snapped:!1,cross:E.x,calm:v.x,drop:ne.x})),I)}const Jt=Math.max(Ct.weight,.1),wt=Ct.kick/Jt,l=pt(y,fe,fe?{omega:Ct.openSpeed,zeta:Ct.openDamping}:{omega:Ct.closeSpeed,zeta:.7},oe),h=Wt&&(fe?y.x<Ct.detachAt:!0),S=pt($,h?1:0,h||!fe?Ac:Rt?Fc:{omega:Ct.snapSpeed,zeta:1},oe);fe&&!xt&&y.x>.02&&(xt=!0,R.v+=wt*.5),fe||(xt=Rt=!1),ft&&!Lt&&fe&&!Rt&&(Rt=!0,R.v+=wt),!ft&&Lt&&!fe&&(R.v+=wt*.5),ft=Lt;let A=pt(R,0,{omega:Ct.recoilSpeed/Math.sqrt(Jt),zeta:Math.min(Ct.recoilDamping,.999)},oe);A&&Math.abs(R.x)<.006&&Math.abs(R.v)<.02&&(R.x=R.v=0,A=!1);const j=Ae(fe,oe,!1);return!fe&&y.x<.004&&Se(),I=l||S||A||j,fe&&I&&W.length<1500&&(nt+=oe,W.push({t:nt,open:y.x,bridge:$.x,rc:R.x,reveal:He,snapped:Rt,cross:0,calm:0,drop:0})),I},Ze={canvas:C,ctx:H,dirty:!0,visible:!1,choices:r,pull:!0,grow:1,step:(oe,we)=>{const fe=ce(),Wt=we||fe!==Qe&&at;Qe=fe;const Yt=re(oe,Wt);return la(oe,Wt)||Yt},lens:oe=>{oe&&Xt();const we=Kt();if(!we||(Zt(we),we.onPanel||we.grow&&we.parted&&ia))return null;const{a:fe}=we,Wt=s?Math.ceil(Math.abs(st.throw)*st.kick/(Math.sqrt(Math.max(st.weight,.1))*Math.max(st.swingSpeed,1))):0,Yt=Math.ceil(Math.max(0,we.stretch.x-1)*fe.width*.5),Jt=Math.ceil(Math.max(0,we.stretch.y-1)*fe.height*.5),wt={L:Math.floor(fe.left-qo-Yt),T:Math.floor(fe.top-qo-Wt-Jt),W:Math.ceil(fe.width+2*(qo+Yt))+1,H:Math.ceil(fe.height*1.8+2*(qo+Jt)+Wt)+1},l=we.sc*we.stretch.x,h=we.sc*we.stretch.y;$e(C,"transform-origin",`${fe.left+fe.width/2-wt.L}px ${fe.top+fe.height/2-wt.T}px`),$e(C,"scale",l===1&&h===1?"":l===h?(1/l).toFixed(6):`${(1/l).toFixed(6)} ${(1/h).toFixed(6)}`);const S=Rc;return $e(C,"clip-path",we.c&&ia&&!we.parted?`inset(${we.seam.top-wt.T-S}px ${wt.L+wt.W-we.seam.right-S}px ${wt.T+wt.H-we.seam.bottom-S}px ${we.seam.left-wt.L-S}px)`:""),{...Ft(wt,we,be,me,we.grow?we.card:0),reflection:aa(wt,fe.height),blob:we.parted?void 0:we.blob,...ca(we,wt),left:wt.L-fe.left-we.edge.hostLeft,top:wt.T-fe.top-we.edge.hostTop}},drawn:()=>{Pt||(Pt=!0,O.dataset.glassReady="")},lost:()=>{Pt=!1,delete O.dataset.glassReady,Ze.grow=1,delete O.dataset.glassMorphing,d&&(d.dataset.glassOff=""),Se()}};m=Ze;const kt=()=>O.matches(":disabled, [aria-disabled='true']"),We=oe=>{kt()||oe.button>0||so.has(oe)||(Ce=!0,ze(oe.clientX,oe.clientY),me())},dt=()=>{Ce=!1,me()};let Ie=null;const Et=oe=>{if(so.has(oe)||oe.button!==0||oe.pointerType==="touch"||!(oe.target instanceof Element))return;const we=oe.target.closest("[aria-haspopup]");!we||!O.contains(we)||we.matches(":disabled, [data-disabled], [aria-disabled='true']")||we.getAttribute("aria-expanded")==="true"||ce()||(oe.stopPropagation(),Ie={id:oe.pointerId,control:we},We(oe))},$t=oe=>{const we=Ie;if(!we||oe.pointerId!==we.id||(Ie=null,Ce=!1,me(),oe.type!=="pointerup"||!(oe.target instanceof Node)||!we.control.contains(oe.target)))return;const fe=new PointerEvent("pointerdown",{bubbles:!0,cancelable:!0,composed:!0,view:window,pointerId:oe.pointerId,pointerType:oe.pointerType,isPrimary:oe.isPrimary,button:0,buttons:1,pressure:.5,width:oe.width,height:oe.height,clientX:oe.clientX,clientY:oe.clientY,screenX:oe.screenX,screenY:oe.screenY,ctrlKey:oe.ctrlKey,shiftKey:oe.shiftKey,altKey:oe.altKey,metaKey:oe.metaKey});so.add(fe),we.control.dispatchEvent(fe),me()},Ht=oe=>{oe.pointerType!=="mouse"||kt()||(Fe=!0,me())},ht=()=>{Ce=Fe=!1,me()},Z=()=>{at=!0},pe=()=>{at=!1};addEventListener("keydown",Z,{capture:!0}),addEventListener("pointerdown",pe,{capture:!0}),O.addEventListener("pointerdown",Et,{capture:!0}),addEventListener("pointerup",$t,{capture:!0}),addEventListener("pointercancel",$t,{capture:!0}),O.addEventListener("pointerdown",We),O.addEventListener("pointerup",dt),O.addEventListener("pointercancel",dt),O.addEventListener("pointerenter",Ht),O.addEventListener("pointerleave",ht);const _e=new IntersectionObserver(([oe])=>{Ze.visible=oe.isIntersecting,me()});_e.observe(O);const lt=new ResizeObserver(me);lt.observe(O);const ot=oe=>{if(!(oe.target instanceof Element))for(const we of[...Ee,pa])we&&(we.scrolled=!0);m&&(m.repaint=!0),x&&(x.repaint=!0),J.wake()};return addEventListener("scroll",ot,{passive:!0,capture:!0}),J.add(Ze),()=>{removeEventListener("keydown",Z,{capture:!0}),removeEventListener("pointerdown",pe,{capture:!0}),O.removeEventListener("pointerdown",Et,{capture:!0}),removeEventListener("pointerup",$t,{capture:!0}),removeEventListener("pointercancel",$t,{capture:!0}),O.removeEventListener("pointerdown",We),O.removeEventListener("pointerup",dt),O.removeEventListener("pointercancel",dt),O.removeEventListener("pointerenter",Ht),O.removeEventListener("pointerleave",ht);for(const oe of["--glass-sway-y","--glass-sway-sx","--glass-sway-sy","--glass-label","--glass-label-blur","--glass-lit"])O.style.removeProperty(oe);delete O.dataset.glassAnchor,delete O.dataset.glassMorphing,se(""),Ce=Fe=!1,J.remove(Ze),H.clearRect(0,0,C.width,C.height),_e.disconnect(),lt.disconnect(),removeEventListener("scroll",ot,{capture:!0});for(const oe of Ee)clearTimeout(oe.timer);delete O.dataset.glassReady,delete O.dataset.glassTone,m=null,i=null}};let pa=null;return{setTrigger:Aa,setPanel:(C,O,H)=>{const J=C?.parentElement,be=C?.getContext("2d");if(!C||!J||!be)return()=>{};const Ee=Ua();if(!Ee)return J.dataset.glassOff="",()=>{};u=Ee,d=J,p=O;const re=pa=Dn(),Ze={canvas:C,ctx:be,dirty:!0,visible:J.hasAttribute("data-open"),choices:r,step:()=>I,lens:ht=>{ht&&Xt();const Z=Kt();if(!Z?.c||Z.t<.004&&!ce())return ia=!1,null;const{a:pe,c:_e}=Z,lt=Math.floor(Math.min(pe.left,_e.left)-ws),ot=s?c*st.drop:0,oe=Math.floor(Math.min(pe.top,_e.top)-ws-Math.max(ot,0)),we={L:lt,T:oe,W:Math.ceil(Math.max(pe.right,_e.right)+ws-lt),H:Math.ceil(Math.max(pe.bottom,_e.bottom)+kc+Math.max(-ot,0)-oe)},fe=Z.seam.left-lt,Wt=Z.seam.top-oe;if($e(C,"clip-path",Z.parted||Z.morph?"":`path(evenodd,"M0 0H${we.W}V${we.H}H0Z M${fe} ${Wt}H${Z.seam.right-lt}V${Z.seam.bottom-oe}H${fe}Z")`),H&&Z.blob){const wt=Z.body.cx+Z.blob.x,l=Z.body.cy+Z.blob.y;$e(H,"inset",`${(l-Z.blob.hy-_e.top-Z.edge.top).toFixed(1)}px ${(_e.right-wt-Z.blob.hx-Z.edge.left).toFixed(1)}px ${(_e.bottom-l-Z.blob.hy-Z.edge.top).toFixed(1)}px ${(wt-Z.blob.hx-_e.left-Z.edge.left).toFixed(1)}px`),$e(H,"border-radius",`${Z.blob.r.toFixed(1)}px`),$e(H,"opacity",Z.out.toFixed(3))}const Yt=Z.parted&&Z.blob&&!Z.grow?{cx:Z.body.cx+Z.blob.x-we.L,cy:Z.body.cy+Z.blob.y-we.T,hx:Z.blob.hx,hy:Z.blob.hy,radius:Z.blob.r,blob:void 0,glow:Z.lit&&Z.lit.blob?{...Z.lit,x:Z.lit.x-Z.blob.x,y:Z.lit.y-Z.blob.y,halo:{around:"body",amount:Z.out*Z.lit.spill}}:void 0,screenX:Z.body.cx+Z.blob.x,screenY:Z.body.cy+Z.blob.y}:{},Jt=!Z.parted&&!Z.morph&&m?m:void 0;return Z.grow?{...Ft(we,Z,re,me,Z.card),...ca(Z,we),reflection:Z.parted?void 0:aa(we,pe.height),lightOf:Jt,left:lt-_e.left-Z.edge.left,top:oe-_e.top-Z.edge.top}:{...Ft(we,Z,re,me,Z.parted?1:Z.morph?Z.card:0),...Yt,lightOf:Jt,left:lt-_e.left-Z.edge.left,top:oe-_e.top-Z.edge.top}},drawn:()=>{ia||(ia=!0,m&&(m.dirty=!0))},lost:()=>{J.dataset.glassOff=""}};x=Ze;const kt=ht=>!!ht&&!ht.matches("[data-disabled], [aria-disabled='true']"),We=ht=>{ht.button>0||!(ht.target instanceof Element)||!kt(ht.target.closest(Ln))||(ze(ht.clientX,ht.clientY,1,!0),me())},dt=ht=>{if(ht.key!=="Enter"&&ht.key!==" ")return;const Z=document.activeElement?.closest(Ln)??J.querySelector(`${ys}[data-highlighted]`);if(!kt(Z)||!J.contains(Z))return;const pe=Z.getBoundingClientRect();ze(pe.left+pe.width/2,pe.top+pe.height/2,1,!0),me()};J.addEventListener("pointerdown",We),J.addEventListener("keydown",dt);const Ie=/--glass-(?:items|out|gap|fade|ride-x|ride-y|zoom|clip|soft)\s*:[^;]*;?\s*/g,Et=new MutationObserver(ht=>{const Z=(J.getAttribute("style")??"").replace(Ie,"");if(ht.every(pe=>pe.attributeName==="style")){ht.some(pe=>(pe.oldValue??"").replace(Ie,"")!==Z)&&(m&&(m.repaint=!0),Ze.repaint=!0,Ee.wake());return}ce()&&(Ze.visible=!0),me()});Et.observe(J,{attributes:!0,attributeOldValue:!0,attributeFilter:["data-open","data-closed","data-ending-style","data-side","style"]});const $t=new ResizeObserver(me);$t.observe(J);const Ht=new IntersectionObserver(([ht])=>{Ze.visible=ht.isIntersecting,me()});return Ht.observe(J),Ee.add(Ze),me(),()=>{Ee.remove(Ze),J.removeEventListener("pointerdown",We),J.removeEventListener("keydown",dt),be.clearRect(0,0,C.width,C.height),Et.disconnect(),$t.disconnect(),Ht.disconnect(),delete J.dataset.glassTone,x=null,clearTimeout(re.timer),pa=null,ia=!1,d=null,p=null,me()}},setTempo:C=>{n=C,i&&(C?i.dataset.glassTempo=C:delete i.dataset.glassTempo)}}}const Oc="[position-try-fallbacks:none]! data-[side=bottom]:-translate-y-1/2 data-[side=top]:translate-y-1/2 data-[side=bottom]:[transform:translateY(calc(var(--anchor-height)*-0.5))] data-[side=top]:[transform:translateY(calc(var(--anchor-height)*0.5))]",Uc="data-[side=bottom]:[transform:translateY(calc(var(--anchor-height)*-1))] data-[side=top]:[transform:translateY(var(--anchor-height))]",is=N.createContext(null),Mr={position:"absolute",zIndex:-1,maxWidth:"none",pointerEvents:"none",width:0,height:0};function Er({popup:t}){const e=N.useRef(null),a=N.useRef(null),n=N.useRef(null);return N.useEffect(()=>t.setPanel(e.current,a.current,n.current),[t]),g.jsxs(g.Fragment,{children:[g.jsx("canvas",{ref:e,"aria-hidden":!0,style:Mr}),g.jsx("span",{ref:a,"aria-hidden":!0,"data-glass-hold":""}),g.jsx("span",{ref:n,"aria-hidden":!0,"data-glass-card-shadow":""})]})}function Os({popup:t}){const e=N.useRef(null);return N.useEffect(()=>t.setTrigger(e.current),[t]),g.jsxs(g.Fragment,{children:[g.jsx(Ns,{}),g.jsx("style",{href:"liquid-glass-popup",precedence:"default",children:$c}),g.jsx("canvas",{ref:e,"aria-hidden":!0,style:Mr})]})}function Wc({children:t,delay:e=0,className:a}){return g.jsxs("span",{className:a,children:[g.jsx("span",{className:"sr-only",children:t}),g.jsx("span",{"aria-hidden":!0,style:{"--glass-at":`${e}s`},children:Array.from(t,(n,o)=>g.jsx("span",{"data-glass-char":"",style:{"--glass-c":o},children:n},o))})]})}const jc=t=>N.Children.map(t,e=>typeof e=="string"&&e.trim()?g.jsx(Wc,{children:e}):e);function Tr({matchWidth:t=!1,opening:e="stretch",from:a="top",tempo:n}={}){const o=N.useMemo(()=>Ic(t,e,a),[t,e,a]);return o.setTempo(n),o}const Us=N.createContext({size:"md",vertical:!1}),os=N.createContext(!1);function zn({children:t,orientation:e,disabled:a,loop:n,...o}){return N.useContext(os)?g.jsx(jr,{disabled:a,...o,children:t}):g.jsx(Gr,{orientation:e,disabled:a,loop:n,...o,children:g.jsx(os.Provider,{value:!0,children:t})})}const Nn={sm:{pad:"p-0.5",stacked:"rounded-[16px]"},md:{pad:"p-1",stacked:"rounded-[20px]"},lg:{pad:"p-1",stacked:"rounded-[24px]"}},Gc={sm:"h-3.5",md:"h-4",lg:"h-5"},Xc={sm:"h-7 min-w-7 gap-1.5 px-3 text-[13px] [&_svg]:size-3.5",md:"h-8 min-w-8 gap-2 px-3.5 text-sm [&_svg]:size-4",lg:"h-10 min-w-10 gap-2 px-4.5 text-[15px] [&_svg]:size-[18px]"},Hc={sm:12,md:14,lg:18},qc={sm:6,md:8,lg:8},Yc=1200,Vc={shadowOffset:.35,shadowSoftness:.35},Kc="bg-white text-neutral-900",Zc={clear:"border border-black/10 bg-white/60 text-neutral-900 shadow-sm backdrop-blur-md dark:border-white/15 dark:bg-white/10 dark:text-white data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-neutral-900",tinted:""};function Jc({children:t,orientation:e="horizontal",size:a="md",material:n="tinted",tint:o,disabled:s,loop:r,tempo:c,className:u="",...i}){const d=e==="vertical",p=N.useContext(is);if(N.Children.toArray(t).some(y=>N.isValidElement(y)&&y.type===Jc))return g.jsx(zn,{orientation:e,disabled:s,loop:r,"data-glass-tempo":c,className:`inline-flex shrink-0 gap-2 ${d?"flex-col items-stretch":"items-center"} ${u}`,...i,children:t});const m=n==="tinted"&&!/(^|\s)!?bg-/.test(u)?Kc:"",x=/(^|\s)!?rounded-/.test(u)?"":d?Nn[a].stacked:"rounded-full";return g.jsxs(zn,{orientation:e,disabled:s,loop:r,"data-glass-host":"","data-glass-tempo":c,"data-glass-fill":p&&n==="tinted"?"":void 0,className:`inline-flex shrink-0 ${d?"flex-col items-stretch":"items-center"} ${x} ${Nn[a].pad} font-semibold whitespace-nowrap select-none ${Zc[n]} ${m} ${u}`,...i,children:[p?g.jsx(Os,{popup:p}):g.jsx(yo,{material:n,tint:o,optics:d?Vc:void 0}),g.jsx(Us.Provider,{value:{size:a,vertical:d},children:t})]})}function ed({children:t,asChild:e=!1,reveal:a,className:n="",type:o="button",...s}){const{size:r}=N.useContext(Us),c=N.useContext(os),u=`inline-flex shrink-0 cursor-pointer items-center justify-center rounded-full ${Xc[r]} outline-none focus-visible:ring-2 focus-visible:ring-[#3291FF] disabled:pointer-events-none disabled:opacity-40 aria-disabled:pointer-events-none aria-disabled:opacity-40 [&_svg]:shrink-0`,[i,d]=N.useState(!1),p=N.useRef(0);N.useEffect(()=>()=>clearTimeout(p.current),[]);const m=a!==void 0&&!e,x=(V,de,ne=0)=>{clearTimeout(p.current);const le=()=>{d(de),ol(V.closest('[role="toolbar"]')??V.closest("[data-glass-host]")??V)};ne?p.current=window.setTimeout(le,ne):le()},{onPointerEnter:y,onPointerLeave:$,onFocus:R,onBlur:E,style:v,...T}=s,B=m?{"aria-label":a,...T,style:{"--glass-gap":`${qc[r]}px`,...v,paddingInline:`calc(${Hc[r]}px * max(var(--glass-open, 0), ${i?1:0}))`},onPointerEnter:V=>(y?.(V),x(V.currentTarget,!0)),onPointerLeave:V=>($?.(V),x(V.currentTarget,!1,V.pointerType==="touch"?Yc:0)),onFocus:V=>(R?.(V),V.currentTarget.matches(":focus-visible")&&x(V.currentTarget,!0)),onBlur:V=>(E?.(V),x(V.currentTarget,!1))}:s,b=m?`transition-[padding] ${Po}`:"",U=m?g.jsx(sr,{word:a,shown:i,keep:!0,children:t}):g.jsx(Lo,{children:t});if(c)return g.jsx(Ur,{render:e?N.Children.only(t):void 0,type:o,className:`${u} ${b} ${n}`,...B,children:e?void 0:U});if(e){const V=N.Children.only(t);return N.cloneElement(V,{...s,className:`${u} ${V.props.className??""} ${n}`})}return g.jsx("button",{type:o,className:`${u} ${b} ${n}`,...B,children:U})}function td({className:t=""}){const{size:e,vertical:a}=N.useContext(Us),n=N.useContext(os),o=g.jsx("span",{role:"separator","aria-orientation":a?"horizontal":"vertical",className:`shrink-0 bg-current opacity-20 ${a?"mx-2.5 my-0.5 h-px":`mx-0.5 ${Gc[e]} w-px`} ${t}`});return n?g.jsx(Wr,{render:o}):o}const Qc=.6,Sr=10.25,eu={bendMode:"radial",borderColor:"#000000",borderAlpha:.08,borderWidth:.3,frostMix:.89,frostEdge:1.15,saturation:1.5,refraction:1,bendDepth:.7,bendCurve:12,dispersion:0,magnify:0,light:0,cursorLight:!1,shadow:0},tu={tintColor:"#000000",borderColor:"#ffffff",borderAlpha:.79},au={x:96,y:240,fixedWidth:!0},Ts=10,Bs=44,Jo=Bs+10,_a={x:40,rampX:143,rampTop:120,rampBottom:0,layers:4,peak:2};function ou(t,e){const a=Math.max(1,Math.round(_a.layers)),n=a*(a+1)*(2*a+1)/6,o=Math.max(0,t*_a.peak);return Array.from({length:a},(s,r)=>{const c=(d,p,m=0)=>`${(Math.max(0,d)*p/a-m).toFixed(1)}px`,u=`linear-gradient(to right, transparent ${c(_a.rampX,r,e.left)}, #000 ${c(_a.rampX,r+1,e.left)}, #000 calc(100% - ${c(_a.rampX,r+1,e.right)}), transparent calc(100% - ${c(_a.rampX,r,e.right)}))`,i=`linear-gradient(to bottom, transparent ${c(_a.rampTop,r)}, #000 ${c(_a.rampTop,r+1)}, #000 calc(100% - ${c(_a.rampBottom,r+1)}), transparent calc(100% - ${c(_a.rampBottom,r)}))`;return{blur:`blur(${(o*(r+1)/Math.sqrt(n)).toFixed(2)}px)`,mask:`${u}, ${i}`}})}const Vo={wait:.5,from:.8,mass:1,stiffness:256,damping:19.2,haze:40},Ss={time:.15,blur:10,scale:1.03},$n=48;function su({mass:t,stiffness:e,damping:a}){const n=Math.sqrt(Math.max(1,e)/Math.max(.05,t)),o=Math.max(.05,a/(2*Math.sqrt(Math.max(1,e)*Math.max(.05,t)))),s=Math.min(3,Math.max(.15,Math.log(500)/(Math.min(o,1)*n))),r=i=>{if(o<1){const d=n*Math.sqrt(1-o*o);return 1-Math.exp(-o*n*i)*(Math.cos(d*i)+o*n/d*Math.sin(d*i))}return 1-Math.exp(-n*i)*(1+n*i)},c=24,u=Array.from({length:c+1},(i,d)=>d===c?1:Number(r(s*d/c).toFixed(3)));return{time:s,easing:`linear(${u.join(",")})`}}const nu="border border-black/8 bg-white/(--glass-toast-tint) text-neutral-900 backdrop-blur-(--glass-toast-blur) backdrop-saturate-150 dark:border-white/8 dark:bg-black/(--glass-toast-tint) dark:text-white data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-neutral-900",ru="absolute inset-x-0 origin-bottom z-[calc(100-var(--glass-toast-index,var(--toast-index)))] h-[calc(var(--glass-toast-open)*var(--toast-height)+(1-var(--glass-toast-open))*var(--toast-front-height))] data-[front]:h-(--toast-height) [translate:var(--toast-swipe-x,0px)_calc(var(--y)+var(--toast-swipe-y,0px))] [scale:calc(1-(1-var(--glass-toast-open))*var(--glass-toast-index,var(--toast-index))*0.05)]",iu="top-0 [--y:calc(var(--glass-toast-open)*(var(--glass-toast-offset,var(--toast-offset))+var(--glass-toast-index,var(--toast-index))*var(--glass-toast-gap)+var(--glass-toast-head))+(1-var(--glass-toast-open))*var(--glass-toast-index,var(--toast-index))*10px)]",lu="bottom-0 [--glass-toast-after:max(0,var(--glass-toast-count,var(--toast-count))-1-var(--glass-toast-index,var(--toast-index)))] [--y:calc(-1*(var(--glass-toast-open)*(var(--glass-toast-stack,var(--toast-stack-height))-var(--glass-toast-offset,var(--toast-offset))-var(--toast-height,0px)+var(--glass-toast-after)*var(--glass-toast-gap))+(1-var(--glass-toast-open))*var(--glass-toast-after)*10px))]",cu="[transition:translate_.45s_cubic-bezier(.22,1,.36,1),scale_.45s_cubic-bezier(.22,1,.36,1),height_.45s_cubic-bezier(.22,1,.36,1),opacity_.25s_ease-out] data-[arriving]:[transition:opacity_.2s_ease-out_var(--glass-toast-wait),scale_var(--glass-toast-time,.6s)_var(--glass-toast-spring,linear(0,0.094,0.303,0.54,0.752,0.914,1.02,1.076,1.094,1.089,1.07,1.048,1.027,1.011,1,0.993,0.991,0.991,0.993,0.995,1))_var(--glass-toast-wait),translate_.45s_cubic-bezier(.22,1,.36,1),height_.45s_cubic-bezier(.22,1,.36,1)] data-[starting-style]:opacity-0 data-[starting-style]:[transition:none] data-[starting-style]:data-[front]:[scale:var(--glass-toast-from,0.8)] data-[ending-style]:opacity-0 motion-safe:data-[ending-style]:[scale:calc((1-(1-var(--glass-toast-open))*var(--glass-toast-index,var(--toast-index))*0.05)*var(--glass-toast-leave-scale,1.03))] data-[ending-style]:[transition:opacity_var(--glass-toast-leave,.15s)_ease-out,scale_var(--glass-toast-leave,.15s)_ease-out,translate_.3s_cubic-bezier(.32,.72,0,1)] data-[ending-style]:data-[swipe-direction=left]:[translate:-110%_var(--y)] data-[ending-style]:data-[swipe-direction=right]:[translate:110%_var(--y)] data-[ending-style]:data-[swipe-direction=up]:[translate:0_calc(var(--y)-100%)] data-[ending-style]:data-[swipe-direction=down]:[translate:0_calc(var(--y)+100%)] data-[swiping]:[transition:none] motion-reduce:[transition-property:opacity]! motion-reduce:[transition-delay:0s]!",Rr="inline-flex h-8 shrink-0 cursor-pointer items-center justify-center rounded-full px-3.5 text-[13px] font-semibold whitespace-nowrap outline-none transition-[background-color,scale,opacity] duration-150 select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3291FF] active:scale-[0.97] motion-reduce:active:scale-100 data-[pending]:opacity-60",Ws=N.createContext(null);function uu(){const t=N.useRef(new Set),e=N.useRef(new WeakMap),a=N.useRef({running:!1,still:0,release:null});return N.useEffect(()=>()=>a.current.release?.(),[]),n=>{n&&t.current.add(n);const o=a.current;if(o.still=0,o.running)return;const s=Ua();s&&(o.running=!0,o.release=s.drive(r=>{let c=!1;for(const u of t.current){if(!u.isConnected){t.current.delete(u);continue}const i=u.getBoundingClientRect(),d=`${i.left.toFixed(2)}|${i.top.toFixed(2)}|${i.width.toFixed(2)}|${i.height.toFixed(2)}`;d!==e.current.get(u)&&(e.current.set(u,d),u.dispatchEvent(new Event("glass-measure")),c=!0)}return o.still=c?0:o.still+r,o.running=o.still<.25,o.running}))}}const Rs=new Set;function du(t,e){N.useEffect(()=>{const a={toaster:t,place:e};Rs.add(a);let n=new Set(t.toasts().map(s=>s.id));const o=t.subscribe(()=>{const s=t.toasts().map(c=>c.id),r=s.some(c=>!n.has(c));if(n=new Set(s),!!r)for(const c of Rs)c.place!==e&&c.toaster!==t&&c.toaster.toasts().length&&c.toaster.dismiss()});return()=>{o(),Rs.delete(a)}},[t,e])}function ad({children:t,gather:e=!0,offset:a=16,title:n,labels:o,tint:s=Qc,blur:r=Sr,optics:c,className:u="",side:i="top",align:d="end",expanded:p=!1,toaster:m,...x}){const y=uu();du(m??Ks,`${i} ${d}`);const[$,R]=N.useState(!1),[E,v]=N.useState(null),[T,B]=N.useState(0),[b,U]=N.useState(0),V=p||$&&T>1,de=N.useRef({stack:0,count:1});N.useEffect(()=>{const q=E?.querySelector('[data-slot="toast-list"]');if(!E||!q)return;const Ne=()=>{const se=q.querySelectorAll(":scope > :not([data-ending-style])").length;B(q.children.length),U(se);const Ue=parseFloat(E.style.getPropertyValue("--toast-stack-height"));se>1&&Ue>0&&Number(E.style.getPropertyValue("--toast-count"))===se&&(de.current={stack:Ue,count:se})};Ne();const Me=new MutationObserver(Ne);return Me.observe(q,{childList:!0,subtree:!0,attributes:!0,attributeFilter:["data-ending-style"]}),Me.observe(E,{attributes:!0,attributeFilter:["style"]}),()=>Me.disconnect()},[E]),N.useEffect(()=>{T<2&&R(!1)},[T]);const[ne,le]=N.useState(!1);N.useEffect(()=>{if(T>1)return le(!0);const q=window.setTimeout(()=>le(!1),320);return()=>clearTimeout(q)},[T]);const w=N.useMemo(()=>({tint:s,blur:r,side:i,gather:e,moved:y,seen:v,optics:{...eu,...c,dark:{...tu,...c?.borderColor?{borderColor:c.borderColor}:null,...c?.borderAlpha!==void 0?{borderAlpha:c.borderAlpha}:null,...c?.dark}}}),[s,r,i,e,c]),D=N.useRef({x:0,y:0}),k=q=>{V||T<2||q.target.closest("button, a, input, textarea, select")||Math.hypot(q.clientX-D.current.x,q.clientY-D.current.y)>6||R(!0)},F=q=>{!V&&T>1&&q.target.matches(":focus-visible")&&R(!0)},P=V&&T>1,te=P&&b>1,L=i==="bottom"?te?`calc(-1 * (var(--toast-stack-height, 0px) + (var(--toast-count, 1) - 1) * ${Ts}px + ${Jo-Bs}px))`:`${-(de.current.stack+(de.current.count-1)*Ts+Jo-Bs)}px`:void 0,X=`${Math.max(0,a)}px`,Y={inset:"auto",[i]:i==="top"?`calc(env(safe-area-inset-top, 0px) + ${X})`:`calc(var(--keyboard-inset, 0px) + env(safe-area-inset-bottom, 0px) + ${X})`,...d==="center"?{left:"50%",translate:"-50% 0"}:d==="start"?{insetInlineStart:`calc(env(safe-area-inset-left, 0px) + ${X})`}:{insetInlineEnd:`calc(env(safe-area-inset-right, 0px) + ${X})`},"--glass-toast-gap":`${Ts}px`,"--glass-toast-open":V?1:0,"--glass-toast-head":P?`${Jo}px`:"0px","--glass-toast-behind":V?"visible":"hidden","--glass-toast-tint":`${Math.min(1,Math.max(0,s))*100}%`,"--glass-toast-blur":`${Math.max(0,r)}px`};return g.jsxs(Ws.Provider,{value:w,children:[g.jsx(Xr,{"data-glass-skip":"","data-listed":V?"":void 0,toaster:m,side:i,align:d,expanded:V,style:Y,onPointerDown:q=>D.current={x:q.clientX,y:q.clientY},onClick:k,onFocus:F,className:`group/toaster m-0 h-(--toast-front-height) [contain:layout] [-webkit-tap-highlight-color:transparent] [interpolate-size:numeric-only] w-[min(22.5rem,calc(100vw-2rem))] overflow-visible border-0 bg-transparent p-0 text-inherit data-[listed]:h-[calc(var(--toast-stack-height)+(var(--toast-count)-1)*var(--glass-toast-gap)+var(--glass-toast-head))] ${u}`,...x,children:t??(q=>g.jsxs(fu,{children:[g.jsxs("div",{className:"flex min-w-0 flex-1 flex-col gap-0.5 py-0.5",children:[g.jsx(Cr,{}),g.jsx(Ar,{})]}),q.cancel&&g.jsx(mu,{action:q.cancel.onCancel,children:q.cancel.label}),g.jsx(Fr,{})]}))}),E&&(T>1||ne)&&qn.createPortal(g.jsx(hu,{shown:te,side:i,lift:L,title:n,less:p?void 0:o?.less??"Show less",clear:o?.clear??"Clear",moved:y,onLess:()=>R(!1),onClear:()=>(m??Ks).dismiss()}),E)]})}const kr=N.createContext(!1);function In({word:t,at:e,children:a}){return g.jsx(sr,{word:t,shown:N.useContext(kr)===(e==="reach"),children:a})}function hu({shown:t,side:e,lift:a,title:n,less:o,clear:s,moved:r,onLess:c,onClear:u}){const i=N.useRef(null),p=N.useContext(Ws)?.blur??Sr,m=Math.max(0,_a.x),[x,y]=N.useState({left:0,right:0});N.useLayoutEffect(()=>{const b=i.current;if(!b)return;const U=()=>{const V=b.getBoundingClientRect(),de=Math.max(0,Math.ceil(m-V.left)),ne=Math.max(0,Math.ceil(m-(document.documentElement.clientWidth-V.right)));y(le=>le.left===de&&le.right===ne?le:{left:de,right:ne})};return U(),window.addEventListener("resize",U),()=>window.removeEventListener("resize",U)},[m]);const $=ou(p,x),[R,E]=N.useState(!1);N.useEffect(()=>{const b=i.current;if(!b)return;const U=()=>b.querySelectorAll("[data-glass-host]").forEach(r);return U(),b.addEventListener("transitionrun",U),()=>b.removeEventListener("transitionrun",U)},[r]),N.useEffect(()=>{t||E(!1)},[t]);const v={viewBox:"0 0 24 24",fill:"none",stroke:"currentColor",strokeWidth:2.5,strokeLinecap:"round",strokeLinejoin:"round","aria-hidden":!0,className:"pointer-events-none size-3"},T=`gap-0! transition-[padding] ${Po}`,B=`transition-opacity duration-300 ease-out ${t?"opacity-100":"opacity-0"}`;return g.jsxs("div",{ref:i,inert:!t,className:`absolute inset-x-0 h-11 transition-[translate] duration-300 ease-out motion-reduce:transition-none ${e==="top"?"top-0":"bottom-0"} ${t?"":`pointer-events-none ${a?"":"translate-y-2"}`}`,style:a?{translate:`0 calc(${a} + ${t?0:8}px)`}:void 0,children:[g.jsx("span",{"aria-hidden":!0,className:"pointer-events-none absolute",style:{top:-50,bottom:-40,left:x.left-m,right:x.right-m},children:$.map((b,U)=>g.jsx("span",{className:`absolute inset-0 ${B}`,style:{backdropFilter:b.blur,WebkitBackdropFilter:b.blur,maskImage:b.mask,WebkitMaskImage:b.mask,maskComposite:"intersect",WebkitMaskComposite:"source-in"}},U))}),g.jsxs("div",{className:`relative flex h-full items-center gap-2 pr-1.5 pl-4 group-has-[[data-glass-toast][data-glass-tone=dark]]/toaster:text-white group-has-[[data-glass-toast][data-glass-tone=light]]/toaster:text-neutral-900 ${B}`,children:[g.jsx("span",{className:"min-w-0 flex-1 truncate text-[15px] font-semibold",children:n}),g.jsxs(kr.Provider,{value:R,children:[o!==void 0&&g.jsx(mn,{size:"sm",tint:1,pull:!1,"aria-label":o,onClick:c,className:`${T} ${R?"px-2.5!":"px-3.5!"}`,children:g.jsx(In,{word:o,at:"rest",children:g.jsx("svg",{...v,children:g.jsx("path",{d:e==="top"?"M6 15l6-6 6 6":"M6 9l6 6 6-6"})})})}),g.jsx(mn,{size:"sm",tint:1,pull:!1,"aria-label":s,onClick:u,onPointerEnter:()=>E(!0),onPointerLeave:()=>E(!1),onFocus:b=>b.target.matches(":focus-visible")&&E(!0),onBlur:()=>E(!1),className:`${T} ${R?"px-3.5!":"px-2.5!"}`,children:g.jsx(In,{word:s,at:"reach",children:g.jsx("svg",{...v,children:g.jsx("path",{d:"M6 6l12 12M18 6L6 18"})})})})]})]})]})}function fu({children:t,icon:e,className:a="",...n}){const o=N.useContext(Ws);if(!o)throw new Error("GlassToast must be used inside <GlassToaster>.");const s=N.useRef(null),[r,c]=N.useState(!0),{side:u,gather:i,moved:d,seen:p}=o;N.useEffect(()=>{const x=s.current?.parentElement;if(!x)return;d(x);const y=()=>d(x),$=le=>le.buttons&&d(x);x.addEventListener("transitionrun",y),x.addEventListener("pointerdown",y),x.addEventListener("pointermove",$);const R=x.closest('[data-slot="toast-region"]');let E={index:"",offset:"",count:"",stack:""},v=0;const T=()=>{v=0,!x.hasAttribute("data-ending-style")&&(E={index:x.style.getPropertyValue("--toast-index"),offset:x.style.getPropertyValue("--toast-offset"),count:R?.style.getPropertyValue("--toast-count")??"",stack:R?.style.getPropertyValue("--toast-stack-height")??""})},B=new MutationObserver(()=>{if(!x.hasAttribute("data-ending-style"))return void(v||=requestAnimationFrame(T));!E.index||x.style.getPropertyValue("--glass-toast-index")||(x.style.setProperty("--glass-toast-index",E.index),x.style.setProperty("--glass-toast-offset",E.offset||"0px"),E.count&&x.style.setProperty("--glass-toast-count",E.count),E.stack&&x.style.setProperty("--glass-toast-stack",E.stack))});B.observe(x,{attributes:!0,attributeFilter:["style","data-ending-style"]}),R&&B.observe(R,{attributes:!0,attributeFilter:["style"]}),T(),R&&p(R);const b=i&&!!R&&x.hasAttribute("data-front")&&!x.hasAttribute("data-ending-style")&&ir(),U=window.setTimeout(()=>{if(!b||!R||!x.isConnected||x.hasAttribute("data-ending-style"))return;const le=R.getBoundingClientRect(),w=x.offsetHeight,D=Math.max(0,(Number(R.style.getPropertyValue("--toast-count"))||1)-1),k=u==="top"?le.top+w/2:R.hasAttribute("data-listed")?le.top+Jo+w/2:le.bottom-D*10-w/2;ul({x:le.left+le.width/2,y:k},{skip:F=>F===R,haze:Vo.haze})},$n),V=b?$n+Math.round(It.in*Vo.wait):0,de=su(Vo);x.style.setProperty("--glass-toast-wait",`${V}ms`),x.style.setProperty("--glass-toast-from",String(Vo.from)),x.style.setProperty("--glass-toast-time",`${de.time.toFixed(3)}s`),x.style.setProperty("--glass-toast-spring",de.easing),x.style.setProperty("--glass-toast-leave",`${Ss.time}s`),x.style.setProperty("--glass-toast-leave-blur",`${Ss.blur}px`),x.style.setProperty("--glass-toast-leave-scale",String(Ss.scale));const ne=window.setTimeout(()=>c(!1),V+de.time*1e3+50);return()=>{clearTimeout(ne),clearTimeout(U),cancelAnimationFrame(v),B.disconnect(),x.removeEventListener("transitionrun",y),x.removeEventListener("pointerdown",y),x.removeEventListener("pointermove",$)}},[]);const m=/(^|\s)!?rounded-/.test(a)?"":"rounded-[22px]";return g.jsxs(Hr,{"data-glass-host":"","data-glass-toast":"","data-arriving":r?"":void 0,className:`group/toast ${u==="top"?iu:lu} ${ru} ${cu} ${m} ${nu} text-sm outline-none select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3291FF] ${a}`,...n,children:[g.jsx(yo,{material:"clear",tint:o.tint,blur:o.blur,swell:!1,slack:au,optics:o.optics}),g.jsx("span",{"aria-hidden":!0,className:"pointer-events-none absolute inset-0 rounded-[inherit] shadow-[0_10px_30px_rgb(0_0_0/0.1)]",style:{zIndex:-2}}),g.jsx("div",{ref:s,className:"flex h-full items-center gap-3 overflow-hidden rounded-[inherit] py-3 pr-3 pl-4 transition-opacity duration-200 group-[:not([data-front])]/toast:opacity-(--glass-toast-open) group-[:not([data-front])]/toast:[transition-delay:calc((1-var(--glass-toast-open))*300ms)] motion-safe:group-data-[ending-style]/toast:[filter:blur(var(--glass-toast-leave-blur,10px))] motion-safe:group-data-[ending-style]/toast:[transition:filter_var(--glass-toast-leave,.15s)_linear(0.2,0.55,0.8,0.93,1)]",children:g.jsx(pu,{icon:e,children:t})}),g.jsx(gu,{})]})}function pu({icon:t,children:e}){return g.jsxs(g.Fragment,{children:[t===void 0?g.jsx(xu,{}):t,e??g.jsxs(g.Fragment,{children:[g.jsxs("div",{className:"flex min-w-0 flex-1 flex-col gap-0.5 py-0.5",children:[g.jsx(Cr,{}),g.jsx(Ar,{})]}),g.jsx(Fr,{})]})]})}function Cr({className:t="",...e}){return g.jsx(qr,{className:`leading-snug font-semibold ${t}`,...e})}function Ar({className:t="",...e}){return g.jsx(Yr,{className:`leading-snug opacity-70 ${t}`,...e})}function Fr({className:t="",...e}){return g.jsx(Vr,{"data-glass-pick":"",className:`${Rr} bg-current/10 hover:bg-current/15 ${t}`,...e})}function mu({className:t="",...e}){return g.jsx(Yn,{"data-glass-pick":"",className:`${Rr} -mx-1.5 px-2.5 opacity-70 hover:opacity-100 ${t}`,...e})}function gu(){return g.jsx(Yn,{"aria-label":"Close",className:"absolute -top-1.5 -left-1.5 z-[1] grid size-5.5 cursor-pointer place-items-center rounded-full bg-white text-neutral-600 opacity-0 shadow-[0_0_0_0.5px_rgb(0_0_0/0.12),0_2px_6px_rgb(0_0_0/0.12)] outline-none transition-[opacity,scale] duration-150 group-hover/toast:opacity-100 group-focus-visible/toast:opacity-100 group-has-[:focus-visible]/toast:opacity-100 hover:text-neutral-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3291FF] active:scale-[0.92] motion-reduce:active:scale-100 group-[:not([data-front])]/toast:[visibility:var(--glass-toast-behind)] group-data-[ending-style]/toast:invisible! group-data-[glass-tone=dark]/toast:bg-neutral-800 group-data-[glass-tone=dark]/toast:text-neutral-300 group-data-[glass-tone=dark]/toast:shadow-[0_0_0_0.5px_rgb(255_255_255/0.2),0_2px_6px_rgb(0_0_0/0.3)] group-data-[glass-tone=dark]/toast:hover:text-white [@media(hover:none)]:opacity-100",children:g.jsx("svg",{"aria-hidden":!0,viewBox:"0 0 24 24",fill:"none",stroke:"currentColor",strokeWidth:2.75,strokeLinecap:"round",className:"pointer-events-none size-2.5",children:g.jsx("path",{d:"M6 6l12 12M18 6L6 18"})})})}function xu(){const t="hidden size-5 shrink-0",e={viewBox:"0 0 24 24",fill:"none",stroke:"currentColor",strokeWidth:2,strokeLinecap:"round",strokeLinejoin:"round","aria-hidden":!0};return g.jsxs(g.Fragment,{children:[g.jsxs("svg",{...e,className:`${t} group-data-[type=success]/toast:block`,children:[g.jsx("circle",{cx:"12",cy:"12",r:"9",opacity:"0.35"}),g.jsx("path",{"data-glass-draw":"",d:"M8 12.5l2.75 2.75L16 9.5"})]}),g.jsxs("svg",{...e,className:`${t} group-data-[type=info]/toast:block`,children:[g.jsx("circle",{cx:"12",cy:"12",r:"9",opacity:"0.35"}),g.jsx("path",{d:"M12 11v5.5M12 7.75v.01"})]}),g.jsxs("svg",{...e,className:`${t} group-data-[type=warning]/toast:block`,children:[g.jsx("path",{d:"M12 4.5l8.5 14.5h-17z",opacity:"0.35"}),g.jsx("path",{d:"M12 10.5v3.75M12 16.9v.01"})]}),g.jsxs("svg",{...e,className:`${t} group-data-[type=error]/toast:block`,children:[g.jsx("circle",{cx:"12",cy:"12",r:"9",opacity:"0.35"}),g.jsx("path",{d:"M9 9l6 6M15 9l-6 6"})]}),g.jsxs("svg",{...e,"data-glass-spin":"",className:`${t} group-data-[type=loading]/toast:block`,children:[g.jsx("circle",{cx:"12",cy:"12",r:"9",opacity:"0.2"}),g.jsx("path",{d:"M21 12a9 9 0 0 0-9-9"})]})]})}function ss(t,e,a,n,o,s){const r=Math.max(0,Math.min(s,n/2,o/2));t.beginPath(),t.roundRect(e,a,Math.max(n,0),Math.max(o,0),r)}function vu(t,e){const{x:a,y:n,length:o,height:s,fillEnd:r}=e;ss(t,a,n-s/2,o,s,s/2),t.fillStyle=e.track,t.fill();const c=Math.max(a+s,r);r<=a||(e.fillOpacity??1)<=0||(t.save(),t.globalAlpha=e.fillOpacity??1,ss(t,a,n-s/2,c-a,s,s/2),t.fillStyle=e.accent,t.fill(),t.restore())}function Lr(t,e){return{...t,refraction:t.refraction*e,restRefraction:t.restRefraction*e,bevelWidth:t.bevelWidth*e,shadowSoftness:t.shadowSoftness*e,shadowOffset:t.shadowOffset*e}}function Bo(t,e,a,n,o){const s=t.x-e;if(n>.9995){const c=t.v+a*s,u=Math.exp(-a*o);t.x=e+(s+c*o)*u,t.v=(t.v-a*c*o)*u}else{const c=a*Math.sqrt(1-n*n),u=(t.v+n*a*s)/c,i=Math.exp(-n*a*o),d=Math.cos(c*o),p=Math.sin(c*o),m=(s*d+u*p)*i;t.x=e+m,t.v=i*c*(u*d-s*p)-n*a*m}const r=Math.abs(t.x-e)<5e-4*Math.max(1,Math.abs(e))&&Math.abs(t.v)<.005;return r&&(t.x=e,t.v=0),!r}const ns={omega:16,zeta:.6},Ra=(t,e,a)=>t+(e-t)*a,rs=t=>Math.max(0,Math.min(1,t)),js={refraction:37,restRefraction:6,bevelWidth:62,cornerRadius:126,magnification:0,dispersion:.12,blurCenter:.35,blurEdge:2.2,frostBlur:4,rimIntensity:.55,topReflection:.3,innerShading:.1,causticStrength:.08,shadowOpacity:.12,shadowSoftness:34,shadowOffset:22};function Pr(t,e,a,n,o=js){const s=Math.max(-.12,Math.min(1.15,t)),r=rs(t),c=Ra(e.w/2,a.w/2,s),u=Ra(e.h/2,a.h/2,s),i=n*(1-r),d=1-i;return{hx:c,hy:u,radius:Math.min(Ra(e.h/2,o.cornerRadius,r),Math.min(c,u)-1),bevel:Math.max(Ra(e.h*.42,o.bevelWidth,r),2),refract:Ra(o.restRefraction,o.refraction,r)*Ra(.06,1,d),mag:o.magnification*r,disp:o.dispersion*d,blurCenter:Ra(o.blurCenter,o.frostBlur,i),blurEdge:Ra(o.blurEdge,o.frostBlur,i),frost:i,rim:o.rimIntensity*Ra(.04,1,d),caustic:o.causticStrength*d,inner:o.innerShading*d,topRefl:o.topReflection*d,shadowOpacity:o.shadowOpacity*Ra(.55,1,r)*d,shadowSoftness:o.shadowSoftness*Ra(.6,1,r),shadowOffset:o.shadowOffset*Ra(.5,1,r)}}function Br(t){const e=N.useRef(null),a=N.useRef(t);a.current=t;const n=N.useRef(null);N.useEffect(()=>{const r=e.current;if(!r)return;let c=!1;return Kr(async()=>{const{getGlassRuntime:u}=await Promise.resolve().then(()=>Vu);return{getGlassRuntime:u}},void 0).then(({getGlassRuntime:u})=>u()).then(u=>u.createView(r,()=>a.current)).then(u=>{c?u.dispose():n.current=u}).catch(u=>console.warn("Liquid glass renderer unavailable",u)),()=>{c=!0,n.current?.dispose(),n.current=null}},[]),N.useEffect(()=>{n.current?.invalidate()});const o=N.useCallback(()=>n.current?.invalidate(),[]),s=N.useCallback(()=>n.current?.stats()??{renders:0,ms:0},[]);return{canvasRef:e,invalidate:o,stats:s}}function _r(t,e){const[a,n]=N.useState(t);return N.useEffect(()=>n(t),[t]),[a,s=>{n(s),e?.(s)}]}const Dr="focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3291FF]",ka={w:137,h:60},ao={w:81,h:51},On=(ka.h-ao.h)/2,Ba={x:60,top:50,bottom:130},bu={sm:22,md:28,lg:36},ks={speed:.11,window:80};function od({checked:t=!1,onChange:e,label:a="Notifications",description:n,theme:o,color:s,size:r="md",labelSide:c="right",disabled:u=!1,name:i,lensScale:d=1.55,refraction:p=26,knobBounce:m=.3}){const x=N.useId(),[y,$]=_r(t,e),R=bu[r]/ka.h,E=ka.w*R,v=ka.h*R,T=ka.w-ao.w-On*2,B=N.useRef({pos:{x:y?1:0,v:0},press:{x:0,v:0},pressed:!1,dragPos:null}),b=N.useRef(null),U=N.useRef(!1),{canvasRef:V}=Br({width:(ka.w+Ba.x*2)*R,height:(ka.h+Ba.top+Ba.bottom)*R,unit:R,cursorLight:!0,step(k,F){const P=B.current,te=P.dragPos??(y?1:0);if(F)return P.pos={x:te,v:0},P.press={x:P.pressed?1:0,v:0},!1;const L=P.dragPos===null&&Math.abs(P.pos.x-te)>.08,X=P.dragPos!==null?Bo(P.pos,te,40,1,k):Bo(P.pos,te,15,1-m,k),Y=Bo(P.press,P.pressed||L?1:0,ns.omega,ns.zeta,k);return X||Y},draw(k,F,P){const te=B.current;vu(k,{x:Ba.x*R,y:(Ba.top+ka.h/2)*R,length:E,height:v,fillEnd:(Ba.x+ka.w)*R,track:P.track,accent:s??P.accent,fillOpacity:rs(te.pos.x)});const L=ao.h*d/120,X={...Lr(js,L),refraction:p,cornerRadius:999};return{...Pr(te.press.x,ao,{w:ao.w*d,h:ao.h*d},1,X),x:Ba.x+On+ao.w/2+te.pos.x*T,y:Ba.top+ka.h/2,stretchX:1,stretchY:1,shiftX:0,frostCenter:"#ffffff",frostEdge:"#e9ebef"}}}),de=k=>k.clientX-k.currentTarget.getBoundingClientRect().left,ne=k=>{u||k.button!==0||b.current||(k.currentTarget.setPointerCapture(k.pointerId),B.current.pressed=!0,b.current={id:k.pointerId,startX:de(k),startPos:y?1:0,moved:!1,trail:[{x:de(k),t:k.timeStamp}]})},le=k=>{const F=b.current;if(!F||k.pointerId!==F.id)return;for(F.trail.push({x:de(k),t:k.timeStamp});F.trail.length>2&&k.timeStamp-F.trail[0].t>ks.window;)F.trail.shift();const P=de(k)-F.startX;!F.moved&&Math.abs(P)<3||(F.moved=!0,B.current.dragPos=rs(F.startPos+P/(T*R)))},w=k=>{const F=b.current;if(F&&k.pointerId!==F.id)return;b.current=null;const P=B.current;if(P.pressed=!1,!F)return;if(k.type==="pointercancel"){P.dragPos=null;return}const te=F.trail[0],L=k.timeStamp-te.t,X=L>0&&L<=ks.window*2?(de(k)-te.x)/L:0,Y=F.moved?Math.abs(X)>=ks.speed?X>0:(P.dragPos??0)>.5:!y;P.dragPos=null,U.current=!0,$(Y)},D=g.jsx(Zr,{id:x,checked:y,onCheckedChange:(k,F)=>{if(!U.current)return $(k);U.current=!1,F.cancel()},disabled:u,name:i,onPointerDown:ne,onPointerMove:le,onPointerUp:w,onPointerCancel:w,className:`relative shrink-0 cursor-pointer touch-none rounded-full disabled:cursor-not-allowed disabled:opacity-40 ${Dr}`,style:{width:E,height:v},children:g.jsx("canvas",{ref:V,"aria-hidden":"true",className:"pointer-events-none absolute",style:{left:-60*R,top:-50*R,width:(ka.w+Ba.x*2)*R,height:(ka.h+Ba.top+Ba.bottom)*R}})});return a?g.jsxs("div",{"data-theme":o,className:`inline-flex items-center gap-3 ${c==="left"?"flex-row-reverse":""}`,children:[D,g.jsxs("label",{htmlFor:x,className:"relative flex cursor-pointer flex-col select-none",children:[g.jsx("span",{className:"text-[13px] font-medium text-neutral-900 dark:text-white",children:a}),n&&g.jsx("span",{className:"text-[12px] text-neutral-500",children:n})]})]}):g.jsx("span",{"data-theme":o,className:"inline-flex",children:D})}const wu=.3,yu=.6,Mu=10.25,Eu={borderColor:"#000000",borderAlpha:.08,borderWidth:.3,frostMix:.89,frostEdge:1.15,bendDepth:.7,bendCurve:12},Tu={tintColor:"#000000",borderColor:"#ffffff",borderAlpha:.79},Su="[transition:opacity_.2s_ease-out,scale_.6s_linear(0,0.094,0.303,0.54,0.752,0.914,1.02,1.076,1.094,1.089,1.07,1.048,1.027,1.011,1,0.993,0.991,0.991,0.993,0.995,1)] data-[starting-style]:scale-[0.92] data-[starting-style]:opacity-0 data-[ending-style]:scale-[0.97] data-[ending-style]:opacity-0 data-[ending-style]:[transition:opacity_.15s_cubic-bezier(0.23,1,0.32,1),scale_.15s_cubic-bezier(0.23,1,0.32,1)] motion-reduce:scale-100!",Ru="flex-col gap-4 rounded-[38px] px-[22px] pt-[23px] pb-3.5",ku={dialog:"w-[min(28rem,calc(100%-2rem))]",alert:"w-[min(20rem,calc(100%-2rem))]"},Cu="inline-flex h-12 cursor-pointer items-center justify-center gap-2 rounded-full px-5 text-[15px] font-semibold whitespace-nowrap outline-none transition-[background-color,scale] duration-150 select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3291FF] active:scale-[0.97] motion-reduce:active:scale-100 disabled:cursor-not-allowed disabled:opacity-40 data-[pending]:opacity-60 [&_svg]:size-4 [&_svg]:shrink-0",Au={quiet:"bg-current/10 hover:bg-current/15",solid:"bg-[#0088ff] text-white hover:brightness-95 group-data-[glass-tone=dark]/glass:bg-[#0091ff] group-data-[glass-tone=dark]/glass:hover:brightness-110",destructive:"bg-neutral-900/10 text-[#ff383c] hover:bg-neutral-900/15 group-data-[glass-tone=dark]/glass:bg-white/10 group-data-[glass-tone=dark]/glass:text-[#ff4245] group-data-[glass-tone=dark]/glass:hover:bg-white/15"},Fu={Trigger:oi,Backdrop:ai,Content:ti,Title:ei,Description:Qr,Close:Jr},zr={Trigger:ui,Backdrop:ci,Content:li,Title:ii,Description:ri,Close:ni},zo=N.createContext(Fu),Nr=N.createContext(!0);function sd(t){if(t.alert){const{alert:s,children:r,...c}=t;return g.jsx(si,{...c,children:g.jsx(zo.Provider,{value:zr,children:r})})}const{alert:e,children:a,modal:n=!0,...o}=t;return g.jsx(di,{modal:n,...o,children:g.jsx(Nr.Provider,{value:n,children:a})})}function nd({children:t,className:e="",dim:a=wu,tint:n=yu,blur:o=Mu,optics:s,inline:r=!1,onKeyDown:c,...u}){const i=N.useContext(Nr),d=N.useContext(zo),{Backdrop:p,Content:m}=d,x=N.useMemo(()=>({...Eu,...s,dark:{...Tu,...s?.borderColor?{borderColor:s.borderColor}:null,...s?.borderAlpha!==void 0?{borderAlpha:s.borderAlpha}:null,...s?.dark}}),[s]),y=r?"absolute z-50":"fixed",$=r?"max-h-[calc(100%-2rem)]":"max-h-[calc(100dvh-2rem)]";return g.jsxs(g.Fragment,{children:[i!==!1&&a>0&&g.jsx(p,{"data-glass-skip":"",className:`${y} inset-0 m-0 size-auto border-0 bg-black/(--glass-dialog-dim) p-0 transition-opacity duration-200 ease-out data-[ending-style]:opacity-0 data-[ending-style]:duration-150 data-[starting-style]:opacity-0`,style:{"--glass-dialog-dim":`${Math.min(1,a)*100}%`}}),g.jsxs(m,{"data-glass-skip":"",inline:r,onKeyDown:R=>{R.metaKey&&R.key==="."&&(R.preventDefault(),R.currentTarget.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape",code:"Escape",bubbles:!0,cancelable:!0}))),c?.(R)},render:g.jsx(Tc,{tint:n,blur:o,optics:x,className:`group/glass ${y} inset-0 m-auto flex h-fit ${$} ${ku[d===zr?"alert":"dialog"]} ${Ru} overflow-visible! text-[15px] outline-none ${Su} ${e}`}),...u,children:[g.jsx("span",{"aria-hidden":!0,className:"pointer-events-none absolute inset-0 -z-[3] rounded-[inherit] shadow-[0_28px_70px_rgb(0_0_0/0.16)]"}),t]})]})}function rd({className:t="",...e}){const{Title:a}=N.useContext(zo);return g.jsx(a,{className:`text-[17px] leading-[22px] font-semibold text-pretty ${t}`,...e})}function id({className:t="",...e}){const{Description:a}=N.useContext(zo);return g.jsx(a,{className:`-mt-2.5 text-[15px] leading-5 text-pretty opacity-70 ${t}`,...e})}function ld({className:t="",stack:e,children:a,...n}){const s=e??N.Children.toArray(a).length>2?"flex-col-reverse":"flex-wrap-reverse *:grow *:basis-[calc(50%-5px)]";return g.jsx("div",{className:`-mx-2 mt-2.5 flex gap-2.5 ${s} ${t}`,...n,children:a})}function cd({variant:t="quiet",className:e="",type:a,action:n,...o}){const{Close:s}=N.useContext(zo),r=`${Cu} ${Au[t]} ${e}`;return a==="submit"?g.jsx("button",{"data-glass-pick":"",type:"submit",className:r,...o}):g.jsx(s,{"data-glass-pick":"",action:n,className:r,...o})}const Lu={sm:{h:32,pad:12,text:"text-[16px] sm:text-[13px]",icon:"[&_svg]:size-3.5"},md:{h:40,pad:16,text:"text-[16px] sm:text-sm",icon:"[&_svg]:size-4"},lg:{h:48,pad:18,text:"text-[16px]",icon:"[&_svg]:size-[18px]"}},Pu=1.25,Un={outlineColor:"#000000",outlineAlpha:.13,outlineWidth:.85,inner:.25,reflection:.25,caustic:.25,rim:.75,mirror:.25,saturation:2,shadow:1.74,shadowSoftness:4.17,shadowOffset:1.82,shadowFlush:!0},Bu={clear:"border border-black/10 bg-white/70 text-neutral-900 shadow-sm backdrop-blur-md dark:border-white/15 dark:bg-neutral-900/70 dark:text-white data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-neutral-900",tinted:""},Wn="ease-[cubic-bezier(.2,.8,.2,1)] motion-reduce:transition-none",Cs={x:[0,-2,2,-2,2,0],ms:200,ease:"cubic-bezier(.42,0,1,1)"},_u=()=>typeof matchMedia=="function"&&matchMedia("(prefers-reduced-motion: reduce)").matches;function Du(t){const e=document.timeline.currentTime;return e!==null&&(t.startTime=e),t}const zu=()=>g.jsx("svg",{viewBox:"0 0 24 24",fill:"none",stroke:"currentColor",strokeWidth:2.25,strokeLinecap:"round","aria-hidden":!0,children:g.jsx("path",{d:"M7 7l10 10M17 7 7 17"})});function ud({size:t="md",start:e,end:a,clearable:n=!0,clearLabel:o="Clear",shake:s=!0,material:r="clear",tint:c=.74,blur:u=3.5,optics:i,className:d="",inputClassName:p="",controller:m,value:x,defaultValue:y,onValueChange:$,disabled:R,readOnly:E,...v}){const T=Lu[t],B=N.useMemo(()=>({...Un,...i,dark:{...Un.dark,...i?.dark}}),[i]),[b]=N.useState(hi),U=m??b,[V,de]=N.useState(()=>(y??"")!==""),le=n&&(x!==void 0?x!=="":V)&&!R&&!E,w=F=>{U.clear({reason:"clear-press",event:F.nativeEvent}),U.focus()},D=N.useRef(null);N.useEffect(()=>{const F=D.current,P=F?.querySelector("input"),te=F?.closest('[data-slot="field"]')??F;if(!te||!P||!s)return;let L;const X=()=>{_u()||L?.playState==="running"&&Number(L.currentTime??0)<60||(L?.cancel(),L=Du(te.animate(Cs.x.map(Ne=>({transform:`translateX(${Ne}px)`,easing:Cs.ease})),{duration:Cs.ms})))};let Y=P.getAttribute("aria-invalid")==="true";const q=new MutationObserver(()=>{const Ne=P.getAttribute("aria-invalid")==="true";Ne&&!Y&&X(),Y=Ne});return q.observe(P,{attributes:!0,attributeFilter:["aria-invalid"]}),P.addEventListener("invalid",X),()=>{q.disconnect(),P.removeEventListener("invalid",X),L?.cancel()}},[s]);const k=/(^|\s)!?(w-|max-w-full)/.test(d)?"":"w-72 max-w-full";return g.jsxs(fi,{ref:D,"data-glass-host":"",style:{height:T.h,paddingLeft:T.pad,paddingRight:T.pad},className:`group/glass relative inline-flex shrink-0 cursor-text items-center gap-2 rounded-full has-[input:disabled]:cursor-not-allowed has-[input:disabled]:opacity-40 ${T.text} ${T.icon} ${k} ${Bu[r]} ${d}`,children:[g.jsx(yo,{material:r,tint:c,blur:u,swell:!1,droplet:n?le?"apart":"merged":"none",optics:B}),e&&g.jsx("span",{className:"flex shrink-0 items-center whitespace-nowrap opacity-60 select-none",children:e}),g.jsx(pi,{controller:U,value:x,defaultValue:y,disabled:R,readOnly:E,onValueChange:(F,P)=>{$?.(F,P),queueMicrotask(()=>de(U.getValue()!==""))},className:`h-full min-w-0 flex-1 bg-transparent font-medium outline-none placeholder:font-normal placeholder:text-current/50 disabled:cursor-not-allowed ${p}`,...v}),a&&g.jsx("span",{className:"flex shrink-0 items-center whitespace-nowrap opacity-60 select-none",children:a}),n&&g.jsxs(g.Fragment,{children:[g.jsx("span",{"aria-hidden":!0,className:`-ml-2 shrink-0 transition-[width] duration-300 ${Wn}`,style:{width:le?T.h*Pu-T.pad/2:0}}),g.jsx("button",{type:"button","data-glass-drop":"","aria-label":o,"aria-hidden":!le||void 0,tabIndex:le?0:-1,onClick:w,style:{width:T.h,height:T.h},className:`absolute top-1/2 -translate-y-1/2 ${r==="clear"?"-right-px":"right-0"} grid cursor-pointer place-items-center rounded-full outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3291FF] ${le?"":"pointer-events-none"}`,children:g.jsx("span",{"aria-hidden":!0,className:`grid place-items-center transition-[opacity,scale,filter] ${Wn} ${le?"scale-100 opacity-70 blur-none delay-150 duration-300":"scale-[.4] opacity-0 blur-[6px] duration-150 motion-reduce:scale-100 motion-reduce:blur-none"}`,children:g.jsx(zu,{})})})]})]})}function dd({label:t,options:e,value:a,defaultValue:n,onValueChange:o,placeholder:s,disabled:r,name:c,tempo:u,className:i=""}){const d=Tr({matchWidth:!0,tempo:u}),p=a!==void 0?{value:a}:{},m=n!==void 0?{defaultValue:n}:{};return g.jsxs(mi,{...p,...m,onValueChange:x=>o?.(x??null),placeholder:s,disabled:r,name:c,children:[g.jsxs("div",{className:`flex w-64 flex-col gap-2 ${i}`,children:[g.jsx(gi,{className:"text-sm font-medium text-neutral-900 dark:text-white",children:t}),g.jsxs(xi,{"data-glass-host":"",className:"flex h-12 w-full cursor-pointer items-center justify-between rounded-full border border-black/10 bg-white/60 pr-4 pl-5 text-[15px] font-medium text-neutral-900 outline-none select-none focus-visible:ring-2 focus-visible:ring-[#3291FF] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40 dark:border-white/15 dark:bg-white/10 dark:text-white data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-neutral-900",children:[g.jsx(Os,{popup:d}),g.jsx(vi,{}),g.jsx("svg",{"aria-hidden":!0,viewBox:"0 0 24 24",fill:"none",stroke:"currentColor",strokeWidth:"2",strokeLinecap:"round",strokeLinejoin:"round",className:"size-4 shrink-0 opacity-60",children:g.jsx("path",{d:"m6 9 6 6 6-6"})})]})]}),g.jsxs(bi,{"data-glass-popup":"","data-glass-skip":"",sideOffset:12,className:"rounded-3xl p-1.5 text-[15px] text-neutral-900 outline-none data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-neutral-900",children:[g.jsx(Er,{popup:d}),g.jsx(wi,{className:"max-h-72 overflow-y-auto rounded-[18px] outline-none",children:e.map((x,y)=>g.jsx(yi,{value:x.value,disabled:x.disabled,style:{"--glass-i":y},className:"relative flex h-10 cursor-pointer items-center rounded-2xl px-3.5 font-medium outline-none select-none data-[disabled]:cursor-not-allowed data-[disabled]:opacity-40 data-[highlighted]:bg-black/8 data-[selected]:font-semibold dark:data-[highlighted]:bg-white/12",children:x.label},x.value))})]})]})}const Nu={sm:18,md:22,lg:28},Ta=100,eo={x:40,top:40,bottom:120},po=1.2,$u=.55;function Iu({box:t,radius:e,on:a,pressed:n,swell:o,color:s,drawMark:r}){const c=t/Ta,u=N.useRef({fill:{x:a?1:0,v:0},press:{x:0,v:0}}),i={width:(Ta+eo.x*2)*c,height:(Ta+eo.top+eo.bottom)*c},{canvasRef:d}=Br({...i,unit:c,cursorLight:!0,step(m,x){const y=u.current;if(x)return y.fill={x:a?1:0,v:0},y.press={x:n()?1:0,v:0},!1;const $=Bo(y.fill,a?1:0,18,1,m),R=Bo(y.press,n()?1:0,ns.omega,ns.zeta,m);return $||R},draw(m,x,y){const $=u.current,R=eo.x*c,E=eo.top*c,v=e/Ta*t;ss(m,R,E,t,t,v),m.fillStyle=y.well,m.fill();const T=rs($.fill.x);T>0&&(m.save(),m.globalAlpha=T,ss(m,R,E,t,t,v),m.fillStyle=s??y.accent,m.fill(),r(m,T,R+t/2,E+t/2,t,y),m.restore());const B=Lr(js,Ta*po*o/120),b={...B,restRefraction:B.refraction*$u,cornerRadius:e*po*o},U=Pr($.press.x,{w:Ta*po,h:Ta*po},{w:Ta*po*o,h:Ta*po*o},0,b);return U.radius=e*(U.hy/(Ta/2)),{...U,x:eo.x+Ta/2,y:eo.top+Ta/2,stretchX:1,stretchY:1,shiftX:0}}});return g.jsx("canvas",{ref:d,"aria-hidden":"true",className:"pointer-events-none absolute",style:{left:-40*c,top:-40*c,...i}})}function hd({checked:t=!0,onChange:e,label:a="Remember this device",description:n,theme:o,color:s,shape:r="rounded",size:c="md",disabled:u=!1,name:i,swell:d=1.18}){const p=N.useId(),[m,x]=_r(t,e),y=Nu[c],$=N.useRef(!1),R=Iu({box:y,radius:r==="circle"?Ta/2:30,on:m,pressed:()=>$.current,swell:d,color:s,drawMark(E,v,T,B,b){if(v<=.02)return;const U=[[-.27,.02],[-.08,.2],[.29,-.2]].map(([ne,le])=>[T+ne*b,B+le*b]),V=Math.hypot(U[1][0]-U[0][0],U[1][1]-U[0][1]),de=Math.hypot(U[2][0]-U[1][0],U[2][1]-U[1][1]);E.save(),E.strokeStyle="#ffffff",E.lineWidth=b*.13,E.lineCap="round",E.lineJoin="round",E.setLineDash([V+de,V+de]),E.lineDashOffset=(V+de)*(1-v),E.beginPath(),E.moveTo(U[0][0],U[0][1]),E.lineTo(U[1][0],U[1][1]),E.lineTo(U[2][0],U[2][1]),E.stroke(),E.restore()}});return g.jsxs("div",{"data-theme":o,className:"inline-flex items-start gap-3",children:[g.jsx(Mi,{id:p,checked:m,onCheckedChange:E=>x(E===!0),disabled:u,name:i,onPointerDown:()=>$.current=!0,onPointerUp:()=>$.current=!1,onPointerLeave:()=>$.current=!1,onPointerCancel:()=>$.current=!1,className:`relative shrink-0 cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 ${Dr}`,style:{width:y,height:y,borderRadius:r==="circle"?y/2:y*.3},children:R}),a&&g.jsxs("label",{htmlFor:p,className:"relative flex cursor-pointer flex-col justify-center select-none",style:{minHeight:y},children:[g.jsx("span",{className:"text-[13px] leading-5 font-medium text-neutral-900 dark:text-white",children:a}),n&&g.jsx("span",{className:"text-[12px] text-neutral-500",children:n})]})]})}const Gs=N.createContext(void 0);function fd({children:t,over:e,from:a="top",tempo:n,...o}){const s=Tr({opening:e?"morph":"stretch",from:a,tempo:n});return g.jsx(Ei,{...o,children:g.jsx(Gs.Provider,{value:e,children:g.jsx(is.Provider,{value:s,children:t})})})}function pd({children:t,asChild:e=!1,className:a="",...n}){const o=N.useContext(is),s=N.useContext(Gs);return e||!o?g.jsx(Zs,{render:N.Children.only(t),...n}):g.jsxs(Zs,{"data-glass-host":"",className:`inline-flex h-10 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full border border-black/10 bg-white/60 px-5 text-sm font-semibold whitespace-nowrap text-neutral-900 outline-none select-none focus-visible:ring-2 focus-visible:ring-[#3291FF] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40 dark:border-white/15 dark:bg-white/10 dark:text-white data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-neutral-900 [&_svg]:size-4 [&_svg]:shrink-0 ${a}`,...n,children:[g.jsx(Os,{popup:o}),g.jsx("span",{className:"inline-flex items-center gap-[inherit]",children:s?jc(t):t})]})}function md({children:t,className:e="",sideOffset:a,align:n="center",...o}){const s=N.useContext(is),r=N.useContext(Gs),c=r==="center";return g.jsxs(Ti,{"data-glass-popup":"","data-glass-skip":"",sideOffset:a??(r?0:12),align:n,className:`group/glass min-w-44 rounded-3xl p-1.5 text-[15px] text-neutral-900 outline-none data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-neutral-900 ${r&&a===void 0?c?Oc:Uc:""} ${e}`,...o,...c?{side:"bottom"}:null,children:[s&&g.jsx(Er,{popup:s}),g.jsx("div",{"data-glass-list":"",className:"flex flex-col",children:N.Children.toArray(t).map((u,i)=>N.isValidElement(u)?N.cloneElement(u,{style:{"--glass-i":i,...u.props.style}}):u)})]})}function gd({className:t="",...e}){return g.jsx(Si,{className:`relative flex h-10 cursor-pointer items-center gap-2.5 rounded-2xl px-3.5 font-medium whitespace-nowrap outline-none select-none data-[disabled]:cursor-not-allowed data-[highlighted]:bg-current/10 data-[destructive]:text-red-600 group-data-[glass-tone=dark]/glass:data-[destructive]:text-red-400 [&_svg]:size-4 [&_svg]:shrink-0 ${t}`,...e})}function xd({className:t="",style:e}){return g.jsx(Ri,{"data-glass-item":"",style:e,className:`mx-3.5 my-1 h-px shrink-0 bg-current/15 ${t}`})}const Ou={light:{surface:"#dedfe2",track:"#c6c5c9",accent:"#3291FF",accentDeep:"#02458f",frostCenter:"#f9fafc",frostEdge:"#e2e4e9",text:"#1d1d1f",textMuted:"#6e6e75",well:"rgba(0, 0, 0, 0.055)"},dark:{surface:"#17181c",track:"#34353b",accent:"#3291FF",accentDeep:"#02458f",frostCenter:"#2a2c31",frostEdge:"#1c1d21",text:"#f5f5f7",textMuted:"#8d8d95",well:"rgba(255, 255, 255, 0.06)"}};function Uu(t){const e=t.replace("#",""),a=parseInt(e.length===3?e.replace(/./g,"$&$&"):e.slice(0,6),16);return[(a>>16&255)/255,(a>>8&255)/255,(a&255)/255]}const Wu=2.27;function ju(){return{size:[1,1],unit:1,devicePx:1,blurShift:0,center:[0,0],half:[1,1],radius:1,bevel:1,refract:0,mag:0,disp:0,blurC:.35,blurE:2.2,frost:0,rim:.55,caustic:.08,inner:.1,topRefl:.3,shOp:.12,shSoft:34,shOff:22,stretch:[1,1],shift:[0,0],frostCenter:[.98,.98,.99],frostEdge:[.89,.89,.91],surface:[.87,.87,.89],lensOn:1,lightDir:[0,-1],lightMix:0,light:[0,0,1,0],fgHide:0}}const Gu=new Float32Array([-1,1,0,1,-1,-1,0,0,1,1,1,1,-1,-1,0,0,1,-1,1,0,1,1,1,1]),Xu=`#version 300 es
in vec2 aPos;
in vec2 aUv;
out vec2 vUv;
void main() {
  vUv = aUv;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`,Hu=`#version 300 es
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
`,jn=["uSize","uUnit","uCenter","uStretch","uHalf","uRadius","uBevel","uRefract","uShift","uMag","uDisp","uBlurC","uBlurE","uBlurShift","uSurface","uTopRefl","uFrostCenter","uFrostEdge","uFrost","uInner","uLightDir","uLightMix","uDevicePx","uRim","uCaustic","uLight","uLensOn","uFgHide","uShSoft","uShOff","uShOp"];function Gn(){const t=document.createElement("canvas");return t.width=2,t.height=2,t}function Xn(t){const e=t.closest("[data-theme]")?.getAttribute("data-theme");return e?e==="dark"?"dark":"light":document.documentElement.classList.contains("dark")?"dark":"light"}function As(t,e){const[a,n,o]=Uu(e);t[0]=a,t[1]=n,t[2]=o}async function qu(){const t=document.createElement("canvas"),e=t.getContext("webgl2",{alpha:!0,premultipliedAlpha:!0,antialias:!1,depth:!1,stencil:!1});if(!e)throw new Error("WebGL2 is not available");const a=e;let n=0,o=0,s,r=new Float32Array(0),c=!1;function u(){const w=(L,X)=>{const Y=a.createShader(L);return a.shaderSource(Y,X),a.compileShader(Y),Y},D=w(a.VERTEX_SHADER,Xu),k=w(a.FRAGMENT_SHADER,Hu),F=a.createProgram();if(a.attachShader(F,D),a.attachShader(F,k),a.bindAttribLocation(F,0,"aPos"),a.bindAttribLocation(F,1,"aUv"),a.linkProgram(F),!a.getProgramParameter(F,a.LINK_STATUS)){if(a.isContextLost())return!1;for(const L of[D,k])a.getShaderParameter(L,a.COMPILE_STATUS)||console.warn("[liquid-glass] control shader failed to compile",a.getShaderInfoLog(L));throw new Error("The glass shader did not link")}a.useProgram(F),a.bindBuffer(a.ARRAY_BUFFER,a.createBuffer()),a.bufferData(a.ARRAY_BUFFER,Gu,a.STATIC_DRAW),a.enableVertexAttribArray(0),a.vertexAttribPointer(0,2,a.FLOAT,!1,16,0),a.enableVertexAttribArray(1),a.vertexAttribPointer(1,2,a.FLOAT,!1,16,8);const P=a.getUniformBlockIndex(F,"Lens");a.uniformBlockBinding(F,P,0);const te=a.getActiveUniforms(F,a.getUniformIndices(F,[...jn]),a.UNIFORM_OFFSET);return s=Object.fromEntries(jn.map((L,X)=>[L,te[X]/4])),r=new Float32Array(a.getActiveUniformBlockParameter(F,P,a.UNIFORM_BLOCK_DATA_SIZE)/4),a.bindBufferBase(a.UNIFORM_BUFFER,0,a.createBuffer()),a.bufferData(a.UNIFORM_BUFFER,r.byteLength,a.DYNAMIC_DRAW),a.uniform1i(a.getUniformLocation(F,"uBack"),0),a.uniform1i(a.getUniformLocation(F,"uFront"),1),a.disable(a.BLEND),a.disable(a.DEPTH_TEST),a.pixelStorei(a.UNPACK_FLIP_Y_WEBGL,!0),a.pixelStorei(a.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!0),a.pixelStorei(a.UNPACK_COLORSPACE_CONVERSION_WEBGL,a.NONE),!0}c=u();function i(w,D,k,F){return a.activeTexture(a.TEXTURE0+D),w?a.bindTexture(a.TEXTURE_2D,w):(w=a.createTexture(),a.bindTexture(a.TEXTURE_2D,w),a.texParameteri(a.TEXTURE_2D,a.TEXTURE_WRAP_S,a.CLAMP_TO_EDGE),a.texParameteri(a.TEXTURE_2D,a.TEXTURE_WRAP_T,a.CLAMP_TO_EDGE),a.texParameteri(a.TEXTURE_2D,a.TEXTURE_MAG_FILTER,a.LINEAR),a.texParameteri(a.TEXTURE_2D,a.TEXTURE_MIN_FILTER,F?a.LINEAR_MIPMAP_LINEAR:a.LINEAR)),a.texImage2D(a.TEXTURE_2D,0,a.RGBA8,a.RGBA,a.UNSIGNED_BYTE,k),F&&a.generateMipmap(a.TEXTURE_2D),w}const d=new Set,p=window.matchMedia("(prefers-reduced-motion: reduce)");let m=0;const x=()=>{m||(m=requestAnimationFrame(le))};t.addEventListener("webglcontextlost",w=>{w.preventDefault(),c=!1}),t.addEventListener("webglcontextrestored",()=>{for(const w of d)w.bgTex=w.fgTex=null,w.dirty=!0;n=t.width,o=t.height,c=u(),x()});const y=new IntersectionObserver(w=>{for(const D of w)for(const k of d)k.canvas===D.target&&(k.visible=D.isIntersecting,k.visible&&(k.dirty=!0));x()}),$=()=>{d.forEach(w=>w.dirty=!0),x()};new MutationObserver($).observe(document.documentElement,{attributes:!0,attributeFilter:["data-theme"],subtree:!0}),new MutationObserver($).observe(document.documentElement,{attributes:!0,attributeFilter:["class"]});function R(w,D){const k=Math.min(window.devicePixelRatio||1,2),F=Math.max(2,Math.round(D.width*k)),P=Math.max(2,Math.round(D.height*k));if(!(F===w.devW&&P===w.devH&&k===w.dpr)){w.devW=F,w.devH=P,w.dpr=k,w.canvas.width=F,w.canvas.height=P;for(const te of[w.bgCanvas,w.fgCanvas])te.width=F,te.height=P}}const E={x:0,y:0,active:!1,moved:!1,mix:0};window.addEventListener("pointermove",w=>{E.x=w.clientX,E.y=w.clientY,E.active=!0,E.moved=!0,x()},{passive:!0}),window.addEventListener("scroll",()=>{E.moved=!0,x()},{passive:!0,capture:!0}),document.documentElement.addEventListener("pointerleave",()=>{E.active=!1,E.moved=!0,x()});for(const w of["pointerdown","pointerup","pointercancel","pointerout"])window.addEventListener(w,x,{passive:!0,capture:!0});const v={x:0,y:0,over:null,id:-1};window.addEventListener("pointermove",w=>{w.pointerId===v.id&&(v.x=w.clientX,v.y=w.clientY,v.over=w.target)},{passive:!0,capture:!0}),window.addEventListener("pointerdown",w=>{w.button!==0||so.has(w)||(v.x=w.clientX,v.y=w.clientY,v.over=w.target,v.id=w.pointerId)},{passive:!0,capture:!0});const T=w=>{if(w.pointerId===v.id){v.id=-1;for(const D of d)D.light.press=!1}};window.addEventListener("pointerup",T,{passive:!0,capture:!0}),window.addEventListener("pointercancel",T,{passive:!0,capture:!0});const B=w=>{if(w.key!==" "&&w.key!=="Enter")return;const D=w.type==="keydown";if(D&&w.repeat)return;const k=document.activeElement;for(const F of d){const P=F.canvas.parentElement,te=D&&!!k&&!!P&&(P.contains(k)||k.contains(P));te&&!F.light.key&&!F.light.press&&(F.light.x=F.light.y=0),F.light.key=te}x()};window.addEventListener("keydown",B,!0),window.addEventListener("keyup",B,!0),window.addEventListener("focusout",()=>{for(const w of d)w.light.key=!1;x()},!0);function b(w,D,k,F){const P=w.light,te=w.u.light;if(w.lensHx>0&&v.id!==-1&&!P.press){const Ye=w.canvas.getBoundingClientRect(),Je=Ye.left+w.lensX*D.unit,xe=Ye.top+w.lensY*D.unit,Fe=w.canvas.parentElement;Math.abs(v.x-Je)<=w.lensHx*D.unit&&Math.abs(v.y-xe)<=w.lensHy*D.unit&&!!Fe&&v.over instanceof Node&&Fe.contains(v.over)&&!Fe.matches(':disabled, [data-disabled], [aria-disabled="true"]')&&(P.press=!0,P.x=v.x-Je,P.y=v.y-xe)}const L=P.press||P.key,X=L?ra.press:0;let Y=!1;F?(P.glow.x=X,P.glow.v=0):Y=pt(P.glow,X,L?{omega:2*Math.PI/Math.max(ra.rise,.01),zeta:Math.min(1,Math.max(.05,1-ra.riseBounce))}:{omega:2*Math.PI/Math.max(ra.fade,.01),zeta:1},k);const q=Math.min(1,Math.max(0,P.glow.x)),Ne=Xn(w.canvas)==="dark"?ra.strengthDark:ra.strength,Me=Math.min(Math.max(ra.sizeMin,ra.sizeMax),Math.max(ra.sizeMin,ra.size*2*Math.max(w.lensHx,w.lensHy)*D.unit)),se=q>0?[P.x/D.unit,P.y/D.unit,Me/D.unit,q*Math.min(1,Math.max(0,Ne))]:[0,0,1,0],Ue=se[0]!==te[0]||se[1]!==te[1]||se[2]!==te[2]||se[3]!==te[3];if(Ue)for(let Ye=0;Ye<4;Ye++)te[Ye]=se[Ye];return{changed:Ue,moving:Y}}function U(w,D){const k=w.canvas.getBoundingClientRect(),F=E.x-(k.left+w.lensX*D.unit),P=E.y-(k.top+w.lensY*D.unit),L=Math.hypot(F,P)>.5?Math.round(Math.atan2(P,F)*(360/Math.PI)):w.aim,X=D.cursorLight?E.mix:0,Y=X===w.u.lightMix&&(X===0||L===w.aim);return L!==w.aim&&(w.aim=L,w.u.lightDir[0]=Math.cos(L*Math.PI/360),w.u.lightDir[1]=Math.sin(L*Math.PI/360)),w.u.lightMix=X,!Y}function V(w){if(!c||!w.bgTex||!w.fgTex)return;(n<w.devW||o<w.devH)&&(n=t.width=Math.max(n,w.devW),o=t.height=Math.max(o,w.devH)),a.viewport(0,o-w.devH,w.devW,w.devH),a.activeTexture(a.TEXTURE0),a.bindTexture(a.TEXTURE_2D,w.bgTex),a.activeTexture(a.TEXTURE1),a.bindTexture(a.TEXTURE_2D,w.fgTex);const D=w.u;r.set(D.size,s.uSize),r[s.uUnit]=D.unit,r[s.uDevicePx]=D.devicePx,r[s.uBlurShift]=D.blurShift,r.set(D.center,s.uCenter),r.set(D.half,s.uHalf),r[s.uRadius]=D.radius,r[s.uBevel]=D.bevel,r[s.uRefract]=D.refract,r[s.uMag]=D.mag,r[s.uDisp]=D.disp,r[s.uBlurC]=D.blurC,r[s.uBlurE]=D.blurE,r[s.uFrost]=D.frost,r[s.uRim]=D.rim,r[s.uCaustic]=D.caustic,r[s.uInner]=D.inner,r[s.uTopRefl]=D.topRefl,r[s.uShOp]=D.shOp,r[s.uShSoft]=D.shSoft,r[s.uShOff]=D.shOff,r.set(D.stretch,s.uStretch),r.set(D.shift,s.uShift),r.set(D.frostCenter,s.uFrostCenter),r.set(D.frostEdge,s.uFrostEdge),r.set(D.surface,s.uSurface),r[s.uLensOn]=D.lensOn,r.set(D.lightDir,s.uLightDir),r[s.uLightMix]=D.lightMix,r.set(D.light,s.uLight),r[s.uFgHide]=D.fgHide,a.bufferSubData(a.UNIFORM_BUFFER,0,r),a.drawArrays(a.TRIANGLES,0,6),w.ctx.clearRect(0,0,w.devW,w.devH),w.ctx.drawImage(t,0,0,w.devW,w.devH,0,0,w.devW,w.devH)}function de(w,D){const k=performance.now(),F=w.spec();R(w,F);const P=Xn(w.canvas),te=Ou[P],L=w.bgCanvas.getContext("2d"),X=w.fgCanvas.getContext("2d");for(const Ne of[L,X])Ne.setTransform(1,0,0,1,0,0),Ne.clearRect(0,0,w.devW,w.devH),Ne.setTransform(w.dpr,0,0,w.dpr,0,0);const Y=F.draw(L,X,te,P);c&&(w.bgTex=i(w.bgTex,0,w.bgCanvas,!0),w.fgTex=i(w.fgTex,1,w.fgCanvas,!1));const q=w.u;q.size[0]=w.devW,q.size[1]=w.devH,q.unit=F.unit*w.dpr,q.devicePx=1/(F.unit*w.dpr),q.blurShift=Math.log2(Math.max(F.unit*w.dpr/Wu,.001)),q.center[0]=Y.x,q.center[1]=Y.y,q.half[0]=Math.max(Y.hx,.5),q.half[1]=Math.max(Y.hy,.5),q.radius=Math.max(0,Math.min(Y.radius,Math.min(Y.hx,Y.hy)-.5)),q.bevel=Math.max(Y.bevel,1),q.refract=Y.refract,q.mag=Y.mag,q.disp=Y.disp,q.blurC=Y.blurCenter,q.blurE=Y.blurEdge,q.frost=Y.frost,q.rim=Y.rim,q.caustic=Y.caustic,q.inner=Y.inner,q.topRefl=Y.topRefl,q.shOp=Y.shadowOpacity,q.shSoft=Y.shadowSoftness,q.shOff=Y.shadowOffset,q.stretch[0]=Y.stretchX,q.stretch[1]=Y.stretchY,q.shift[0]=Y.shiftX,q.shift[1]=0,As(q.frostCenter,Y.frostCenter??te.frostCenter),As(q.frostEdge,Y.frostEdge??te.frostEdge),(D||!w.surface)&&(w.surface=getComputedStyle(w.canvas).getPropertyValue("--glass-surface").trim()||te.surface),As(q.surface,w.surface.startsWith("#")?w.surface:te.surface),q.lensOn=Y.visible===!1?0:1,q.fgHide=F.fgUnderLens??0,w.lensX=Y.x,w.lensY=Y.y,w.lensHx=Y.visible===!1?0:Y.hx*Y.stretchX,w.lensHy=Y.visible===!1?0:Y.hy*Y.stretchY,U(w,F),V(w),w.renders++,w.renderMs+=performance.now()-k}let ne=0;function le(w){m=0;const D=ne?Math.min((w-ne)/1e3,1/30):1/60;ne=w;const k=E.active?1:0,F=E.mix;E.mix=p.matches?k:E.mix+(k-E.mix)*Math.min(1,D*6),Math.abs(E.mix-k)<.002&&(E.mix=k);const P=E.moved||E.mix!==F;E.moved=!1;let te=E.mix!==k;for(const L of d){const X=L.spec(),Y=X.step?.(D,p.matches)??!1;if(Y&&(te=!0),!L.visible)continue;const q=b(L,X,D,p.matches);if(q.moving&&(te=!0),Y||L.dirty||X.alwaysRender){const Ne=L.dirty;L.dirty=!1,de(L,Ne),X.alwaysRender&&(te=!0)}else if(P&&L.devW>0){const Ne=L.spec();(Ne.cursorLight&&U(L,Ne)||q.changed)&&V(L)}else q.changed&&L.devW>0&&V(L)}te?m=requestAnimationFrame(le):ne=0}return x(),{async createView(w,D){const k={canvas:w,ctx:w.getContext("2d",{willReadFrequently:!1}),spec:D,bgCanvas:Gn(),fgCanvas:Gn(),bgTex:null,fgTex:null,u:ju(),devW:0,devH:0,dpr:0,dirty:!0,visible:!0,surface:"",lensX:0,lensY:0,aim:9999,lensHx:0,lensHy:0,light:{glow:{x:0,v:0},x:0,y:0,press:!1,key:!1},renders:0,renderMs:0};return d.add(k),y.observe(w),R(k,D()),x(),{invalidate:()=>{k.dirty=!0,x()},stats:()=>({renders:k.renders,ms:k.renderMs}),dispose:()=>{d.delete(k),y.unobserve(w),a.deleteTexture(k.bgTex),a.deleteTexture(k.fgTex)}}}}}let Hn=null;function Yu(){return Hn??=qu(),Hn}const Vu=Object.freeze(Object.defineProperty({__proto__:null,getGlassRuntime:Yu},Symbol.toStringTag,{value:"Module"}));export{hd as C,sd as G,od as S,nd as a,rd as b,id as c,ld as d,cd as e,ud as f,Qu as g,mn as h,dd as i,Jc as j,ed as k,td as l,Ju as m,fd as n,pd as o,md as p,gd as q,xd as r,Ns as s,ad as t};
