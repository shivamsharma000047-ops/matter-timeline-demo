#!/usr/bin/env python3
"""Matter Timeline — demo by Shivam Sharma for TheMoonDevs Vibe Coder Intern.

One file, no installs:  python3 app.py   ->  http://localhost:8000
A small tool for advocates: add events, search, export JSON, print/PDF.
Practice demo with fictional data. No legal advice.
"""
import json
from http.server import BaseHTTPRequestHandler, HTTPServer

PAGE = r"""<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Matter Timeline — Shivam Sharma Demo</title><style>
*{box-sizing:border-box}body{margin:0;font-family:Georgia,serif;background:#f7f1e5;color:#211a13}
header{padding:28px 5vw 10px}h1{font-weight:400;font-size:clamp(30px,5vw,54px);margin:0}
.sub{font-family:system-ui,sans-serif;color:#6b5d4f;margin-top:8px}
main{display:grid;grid-template-columns:340px 1fr;gap:20px;padding:20px 5vw 40px}
@media(max-width:800px){main{grid-template-columns:1fr}}
.card{background:#fffdf8;border:1px solid #e2d5bd;border-radius:16px;padding:20px}
label{font-family:system-ui,sans-serif;font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:#8a6d4b}
input,textarea,select{width:100%;padding:11px;margin:6px 0 14px;border:1px solid #d8c8a8;border-radius:10px;background:#fff;font:15px system-ui}
button{background:#9a3f26;color:#fff;border:0;padding:12px 18px;border-radius:999px;font:600 15px system-ui;cursor:pointer}
button.ghost{background:#fff;color:#9a3f26;border:1px solid #9a3f26}
.stats{display:flex;gap:12px;flex-wrap:wrap;margin-bottom:16px}
.stat{background:#211a13;color:#f7f1e5;border-radius:14px;padding:14px 18px;font-family:system-ui}
.stat b{font-size:24px;display:block}
.event{border-left:3px solid #9a3f26;padding:4px 0 4px 18px;margin:0 0 20px;position:relative}
.event:before{content:"";position:absolute;left:-8px;top:8px;width:13px;height:13px;border-radius:50%;background:#f7f1e5;border:3px solid #9a3f26}
.date{font-family:system-ui;font-size:13px;color:#9a3f26;font-weight:700}
.event h3{margin:4px 0;font-weight:400;font-size:22px}.event p{font-family:system-ui;color:#55483a;line-height:1.5}
.tag{display:inline-block;background:#efe3cb;border-radius:999px;padding:3px 10px;font:12px system-ui}
.row{display:flex;gap:10px;flex-wrap:wrap}.row>*{flex:1}
footer{padding:0 5vw 30px;font-family:system-ui;color:#6b5d4f;font-size:13px}</style></head><body>
<header><h1>Matter Timeline</h1><p class="sub">Documents in, clean chronology out.
Demo built by Shivam Sharma for TheMoonDevs Vibe Coder Intern (UI/UX focus).</p></header>
<main><section class="card"><h2 style="font-weight:400;margin-top:0">Add an event</h2>
<label>Date</label><input type="date" id="date">
<label>Title</label><input id="title" placeholder="e.g. Legal notice sent">
<label>Type</label><select id="type"><option>Notice</option><option>Agreement</option>
<option>Payment</option><option>Hearing</option><option>Document</option></select>
<label>Note</label><textarea id="note" rows="3" placeholder="One clear line. Source document name."></textarea>
<button onclick="addEvent()">Add to timeline</button>
<p style="font-family:system-ui;font-size:13px;color:#6b5d4f">Add an event, search, export.
Data stays in your browser.</p></section>
<section class="card"><div class="stats"><div class="stat"><b id="count">0</b>events</div>
<div class="stat"><b id="days">-</b>days covered</div></div>
<div class="row"><input id="q" placeholder="Search events..." oninput="render()">
<button class="ghost" onclick="exportJSON()">Export JSON</button>
<button class="ghost" onclick="window.print()">Print / PDF</button></div>
<div id="list" style="margin-top:18px"></div></section></main>
<footer>Practice demo, fictional data, no legal advice. One Python file, no installs.</footer>
<script>
let events=JSON.parse(localStorage.getItem('mt-events')||'null')||[
{date:'2026-11-02',title:'Rent agreement signed',type:'Agreement',note:'11-month agreement. Source: agreement.pdf, page 1.'},
{date:'2026-12-01',title:'December rent due',type:'Payment',note:'Rs 18,000 due on the 1st. Source: agreement clause 4.'},
{date:'2026-12-08',title:'Reminder sent',type:'Notice',note:'WhatsApp reminder, read receipt saved. Source: chat export.'},
{date:'2026-12-15',title:'Legal notice drafted',type:'Notice',note:'Draft ready for advocate review. Not sent yet.'}];
const esc=s=>s.replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function render(){const q=document.getElementById('q').value.toLowerCase();
const sorted=[...events].sort((a,b)=>a.date.localeCompare(b.date));
const rows=sorted.filter(e=>(e.title+e.note+e.type).toLowerCase().includes(q));
document.getElementById('count').textContent=events.length;
if(sorted.length>1)document.getElementById('days').textContent=
Math.round((new Date(sorted.at(-1).date)-new Date(sorted[0].date))/864e5);
document.getElementById('list').innerHTML=rows.map(e=>
`<article class="event"><div class="date">${esc(e.date)}</div><h3>${esc(e.title)}</h3>
<span class="tag">${esc(e.type)}</span><p>${esc(e.note)}</p></article>`).join('')
||'<p style="font-family:system-ui">No event matches. Clear the search.</p>';}
function addEvent(){const date=document.getElementById('date').value,
title=document.getElementById('title').value.trim();
if(!date||!title){alert('Date and title are needed.');return;}
events.push({date,title,type:document.getElementById('type').value,
note:document.getElementById('note').value.trim()||'-'});
localStorage.setItem('mt-events',JSON.stringify(events));render();
document.getElementById('title').value='';document.getElementById('note').value='';}
function exportJSON(){const a=document.createElement('a');
a.href=URL.createObjectURL(new Blob([JSON.stringify(events,null,2)],{type:'application/json'}));
a.download='matter-timeline.json';a.click();}
render();</script></body></html>"""


class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        body = PAGE.encode()
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, *args):
        pass


if __name__ == "__main__":
    print("Matter Timeline demo: http://localhost:8000  (Ctrl+C to stop)")
    HTTPServer(("127.0.0.1", 8000), Handler).serve_forever()
