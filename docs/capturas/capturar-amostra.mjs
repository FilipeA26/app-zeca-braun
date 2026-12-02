import { Browser } from 'file:///C:/Users/yuzzi/.codex/skills/design-taste-frontend/scripts/lib/cdp.mjs';
import {writeFileSync} from 'node:fs';
const browser = await Browser.launch();
try {
 const p = await browser.newPage({width:390,height:844,mobile:true});
 await p.goto('http://localhost:8081',{settleMs:12000});
 await p.eval(()=>document.fonts.ready.then(()=>true));
 await p.screenshot({path:'docs/capturas/amostra-inicio.png',format:'png'});
 const proof = await p.eval(()=>({width:innerWidth,height:innerHeight,scrollWidth:document.documentElement.scrollWidth,text:document.body.innerText,fonts:document.fonts.status,links:[...document.querySelectorAll('a')].map(a=>({text:a.innerText,href:a.getAttribute('href')}))}));
 writeFileSync('docs/capturas/amostra-inicio.json',JSON.stringify({...proof,errors:p.consoleErrors},null,2));
 console.log(JSON.stringify({...proof,errors:p.consoleErrors}));
} finally { await browser.close(); }
