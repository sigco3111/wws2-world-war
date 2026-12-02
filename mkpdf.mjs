import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox','--allow-file-access-from-files'] });
const p = await b.newPage(); await p.goto('file:///downloads/wws2-doc/plan.html'); await p.evaluate(()=>document.fonts.ready); await new Promise(r=>setTimeout(r,2500));
await p.pdf({ path: '/downloads/wws2-doc/WWS2_개편기획서.pdf', format: 'A4', printBackground: true, margin:{top:'16mm',bottom:'16mm',left:'15mm',right:'15mm'} });
await b.close();
