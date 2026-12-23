// kịch bản: nhìn sàn 3 s, ngẩng lên trần trơn 4 s (xoay trái phải), rồi nhìn xuống lại
let s=require('fs').readFileSync('gen2.js','utf8');
s=s.replace("const base=t=>{","const base=t=>{if(mode==='up'){const k=x=>x<0?0:x>1?1:x*x*(3-2*x),u=k((t-3)/1)*(1-k((t-8)/1));return{C:[.02*Math.sin(t*1.3)+.12*k((t-4)/3),1.35+.015*Math.sin(t*1.7),.02*Math.cos(t)-.1*k((t-5)/3)],a:[.03*Math.sin(t*.8)+u*.5*Math.sin((t-4)*1.1),-.62+u*1.75,.01*Math.sin(t*.7)]}}");
s=s.replace("let bb=1e9,c=120;","let bb=1e9,c=225;"); // trời, trần trơn
s=s.replace("if(t>0&&t<bb){bb=t;c=150","if(t>0&&t<bb&&C[1]+d[1]*t<1.9){bb=t;c=150");
eval(s);
