"use strict";
/* Small polyfills so the demo also runs in older browsers/WebViews. */
if(!Element.prototype.closest){Element.prototype.closest=function(sel){var el=this;while(el&&el.nodeType===1){if(el.matches&&el.matches(sel))return el;el=el.parentElement;}return null;};}
if(!String.prototype.padStart){String.prototype.padStart=function(n,c){var str=String(this);c=c||" ";while(str.length<n)str=c+str;return str;};}
if(!Object.assign){Object.assign=function(t){for(var i=1;i<arguments.length;i++){var src=arguments[i]||{};for(var k in src){if(Object.prototype.hasOwnProperty.call(src,k))t[k]=src[k];}}return t;};}
/* ============================================================
   EarnNest demo — app.js. Single shared data store in localStorage.
   Money is integer points. Balance = sum of ledger entries.
   ============================================================ */
var STORE_KEY = "earnnest_demo_v1";
var DEMO_USER = "u1";
var MIN_REDEEM = 300;

function uid(prefix){ return prefix + "_" + Date.now().toString(36) + Math.random().toString(36).slice(2,8); }
function todayKey(d){ d = d || new Date(); return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0"); }
function fmtDate(iso){ try{ return new Date(iso).toLocaleString(); }catch(e){ return iso; } }
function esc(s){ return String(s==null?"":s).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];}); }

/* ---------- Seed data (100% original demo content) ---------- */
function seedState(){
  var now = new Date().toISOString();
  return {
    session: null,
    profile: { name:"Demo User", email:"demo@example.com", payoutEmail:"", notify:true },
    tasks: [
      {id:"t1",title:"Write a short product description",category:"Writing",reward:120,spots:14,instructions:"Write 80-120 words describing a reusable water bottle. Original words only.",proof:"Paste your description text.",advertiser:"NestWorks"},
      {id:"t2",title:"Check a landing page for typos",category:"Review",reward:80,spots:9,instructions:"Read the sample page text in the task brief and list every spelling mistake you find.",proof:"List the mistakes, one per line.",advertiser:"PagePolish"},
      {id:"t3",title:"Sort a small spreadsheet list",category:"Data",reward:150,spots:6,instructions:"Sort the 30 sample names alphabetically and remove duplicates.",proof:"Paste the cleaned list.",advertiser:"DataNest"},
      {id:"t4",title:"Summarise an article in 5 lines",category:"Writing",reward:100,spots:11,instructions:"Read the sample article in the brief and summarise it in exactly five lines.",proof:"Paste your five-line summary.",advertiser:"NestWorks"},
      {id:"t5",title:"Test a signup form and report steps",category:"Testing",reward:200,spots:4,instructions:"Follow the demo signup steps and note anything confusing or broken.",proof:"Write the steps you took and what you noticed.",advertiser:"FormLab"},
      {id:"t6",title:"Tag 20 sample photos by category",category:"Data",reward:90,spots:18,instructions:"Assign one category to each of the 20 sample photo names in the brief.",proof:"Paste photo name = category lines.",advertiser:"TagTeam"},
      {id:"t7",title:"Translate 10 short sentences",category:"Translation",reward:140,spots:7,instructions:"Translate the 10 sample sentences in the brief into your language.",proof:"Paste the translations in order.",advertiser:"LinguaNest"},
      {id:"t8",title:"Write 5 FAQ answers for a bakery",category:"Writing",reward:130,spots:5,instructions:"Write friendly answers to the five bakery questions in the brief.",proof:"Paste questions with your answers.",advertiser:"CrumbCo"},
      {id:"t9",title:"Verify 15 sample business listings",category:"Review",reward:110,spots:8,instructions:"Check each sample listing for missing phone or address fields.",proof:"List listing numbers with missing fields.",advertiser:"ListCheck"},
      {id:"t10",title:"Create a 7-day study timetable",category:"Planning",reward:95,spots:12,instructions:"Make a simple 7-day timetable for two subjects, one hour each per day.",proof:"Paste the timetable.",advertiser:"StudyNest"},
      {id:"t11",title:"Proofread a 300-word blog draft",category:"Review",reward:160,spots:3,instructions:"Correct grammar and punctuation in the sample draft in the brief.",proof:"Paste the corrected draft.",advertiser:"PagePolish"},
      {id:"t12",title:"Label 25 sample support tickets",category:"Data",reward:105,spots:10,instructions:"Label each sample ticket as Billing, Technical or General.",proof:"Paste ticket number = label lines.",advertiser:"HelpDesk Demo"}
    ],
    surveys: [
      {id:"s1",title:"Shopping habits survey",minutes:6,reward:90},
      {id:"s2",title:"Mobile apps you use daily",minutes:4,reward:60},
      {id:"s3",title:"Food delivery preferences",minutes:8,reward:120},
      {id:"s4",title:"Online learning experience",minutes:5,reward:75},
      {id:"s5",title:"Travel plans this year",minutes:7,reward:105},
      {id:"s6",title:"Music streaming habits",minutes:3,reward:45}
    ],
    offerwalls: [
      {id:"o1",name:"Partner Wall A",note:"Simulated partner offers",reward:50},
      {id:"o2",name:"Partner Wall B",note:"Simulated app offers",reward:65},
      {id:"o3",name:"Partner Wall C",note:"Simulated signup offers",reward:80},
      {id:"o4",name:"Partner Wall D",note:"Simulated trial offers",reward:70}
    ],
    games: [
      {id:"g1",name:"Puzzle Path (demo)",note:"Reach level 5 in the simulated game",reward:55},
      {id:"g2",name:"Word Nest (demo)",note:"Finish 3 simulated rounds",reward:40},
      {id:"g3",name:"Number Trail (demo)",note:"Complete the simulated daily board",reward:35}
    ],
    videos: [
      {id:"v1",title:"How to write a clear product description",minutes:3,reward:30},
      {id:"v2",title:"Checking a page for spelling mistakes",minutes:4,reward:40},
      {id:"v3",title:"Sorting a spreadsheet without errors",minutes:5,reward:50},
      {id:"v4",title:"Writing proof an admin can approve",minutes:2,reward:25}
    ],
    clicks: [
      {id:"c1",title:"Visit sponsor page A",reward:5,cooldownHours:4},
      {id:"c2",title:"Visit sponsor page B",reward:5,cooldownHours:4},
      {id:"c3",title:"View daily announcement",reward:8,cooldownHours:12},
      {id:"c4",title:"Open partner spotlight",reward:6,cooldownHours:6}
    ],
    submissions: [],
    redemptions: [],
    campaigns: [],
    ledger: [
      {id:uid("led"),user:DEMO_USER,type:"welcome_bonus",amount:400,status:"posted",reference:"welcome",date:now}
    ],
    streak: { lastClaim:"", count:0 },
    clickClaims: {},
    surveyDone: {},
    offerDone: {},
    gameDone: {},
    videoDone: {},
    notifications: [
      {id:uid("notif"),title:"Welcome to EarnNest (demo)",text:"Your 400 pt welcome bonus is in the wallet. Points are demo only and have no cash value.",href:"#/redeem",read:false,date:now}
    ],
    referrals: [
      {name:"Friend A (demo)",joined:"2026-12-10",earned:60},
      {name:"Friend B (demo)",joined:"2026-12-15",earned:35}
    ],
    chat: [
      {id:uid("msg"),from:"other",name:"NestHelper",text:"Welcome to the EarnNest demo chat. Messages stay on this device.",date:now}
    ],
    tickets: [],
    ladderMembers: [
      {name:"Asha (demo)",points:2450},{name:"Rohan (demo)",points:1980},
      {name:"Meera (demo)",points:1640},{name:"Kabir (demo)",points:1210},
      {name:"Tara (demo)",points:860}
    ]
  };
}

var memoryStore = {};
var storage = {
  get:function(k){ try{ return localStorage.getItem(k); }catch(e){ return memoryStore[k]||null; } },
  set:function(k,v){ memoryStore[k]=v; try{ localStorage.setItem(k,v); }catch(e){} }
};
var state = loadState();
function loadState(){
  var seed = seedState();
  try{
    var raw = storage.get(STORE_KEY);
    if(raw){
      var parsed = JSON.parse(raw);
      if(parsed && typeof parsed === "object"){
        Object.keys(seed).forEach(function(k){
          if(k === "session") return;
          if(parsed[k] === undefined || parsed[k] === null) return;
          if(Array.isArray(seed[k])){ if(Array.isArray(parsed[k])) seed[k] = parsed[k]; }
          else if(typeof seed[k] === "object"){ if(typeof parsed[k] === "object") seed[k] = Object.assign({}, seed[k], parsed[k]); }
          else seed[k] = parsed[k];
        });
        if(parsed.session && parsed.session.role) seed.session = parsed.session;
        return seed;
      }
    }
  }catch(e){}
  return seed;
}
function saveState(){
  storage.set(STORE_KEY, JSON.stringify(state));
}
function resetDemo(){
  state = seedState();
  saveState();
}

/* ---------- Core money logic (integer points, ledger-based) ---------- */
function balance(user){
  user = user || DEMO_USER;
  return state.ledger.reduce(function(sum,e){
    if(e.user !== user) return sum;
    if(e.status === "posted" || e.status === "hold" || e.status === "paid") return sum + e.amount;
    return sum;
  },0);
}
function addLedger(type, amount, status, reference){
  var entry = {id:uid("led"),user:DEMO_USER,type:type,amount:Math.round(amount),status:status,reference:reference||"",date:new Date().toISOString()};
  state.ledger.push(entry);
  return entry;
}
function notify(title, text, href){
  if(!Array.isArray(state.notifications)) state.notifications = [];
  state.notifications.unshift({id:uid("notif"),title:title,text:text,href:href||"#/dashboard",read:false,date:new Date().toISOString()});
  state.notifications = state.notifications.slice(0,50);
}
function findTask(id){ return state.tasks.filter(function(t){return t.id===id;})[0] || null; }

/* Task: submit proof -> Pending. Admin approve -> credit once. */
function submitTask(taskId, proof){
  var task = findTask(taskId);
  if(!task) return {ok:false,error:"Task not found."};
  if(task.spots <= 0) return {ok:false,error:"This task is full. No spots are left."};
  if(!proof || proof.trim().length < 10) return {ok:false,error:"Please write at least 10 characters of proof."};
  var already = state.submissions.some(function(s){ return s.taskId===taskId && s.status!=="rejected"; });
  if(already) return {ok:false,error:"You already submitted this task."};
  var sub = {id:uid("sub"),taskId:taskId,title:task.title,reward:task.reward,proof:proof.trim(),status:"pending",reason:"",date:new Date().toISOString()};
  state.submissions.unshift(sub);
  notify("Proof submitted","Your proof for \u201c" + task.title + "\u201d is pending admin review.","#/submissions");
  saveState();
  return {ok:true,submission:sub};
}
function approveSubmission(id){
  var sub = state.submissions.filter(function(s){return s.id===id;})[0];
  if(!sub) return {ok:false,error:"Submission not found."};
  if(sub.status === "approved") return {ok:false,error:"Already approved. Credit was given once."};
  if(sub.status !== "pending") return {ok:false,error:"Only pending submissions can be approved."};
  sub.status = "approved";
  var task = findTask(sub.taskId);
  if(task && task.spots > 0) task.spots -= 1;
  addLedger("task_reward", sub.reward, "posted", sub.id);
  notify("Proof approved","+" + sub.reward + " pts credited for \u201c" + sub.title + "\u201d.", "#/redeem");
  saveState();
  return {ok:true};
}
function rejectSubmission(id, reason){
  var sub = state.submissions.filter(function(s){return s.id===id;})[0];
  if(!sub) return {ok:false,error:"Submission not found."};
  if(sub.status !== "pending") return {ok:false,error:"Only pending submissions can be rejected."};
  sub.status = "rejected";
  sub.reason = (reason||"").trim() || "Proof did not meet the task requirements.";
  notify("Proof rejected","\u201c" + sub.title + "\u201d was rejected: " + sub.reason, "#/submissions");
  saveState();
  return {ok:true};
}

/* Redeem: hold points at request. Approve -> Paid (demo). Reject -> refund once. */
function requestRedeem(points, method){
  points = Math.round(Number(points));
  if(!isFinite(points) || points < MIN_REDEEM) return {ok:false,error:"Enter at least " + MIN_REDEEM + " points to redeem. Your balance is " + balance() + " pts."};
  if(points > balance()) return {ok:false,error:"Not enough balance for " + points + " pts. Your balance is " + balance() + " pts — earn more or redeem fewer points."};
  if(!method) return {ok:false,error:"Please choose a payout method."};
  var red = {id:uid("red"),points:points,method:method,status:"pending",date:new Date().toISOString()};
  state.redemptions.unshift(red);
  addLedger("redeem_hold", -points, "hold", red.id);
  notify("Redeem requested",points + " pts are held until the admin decides. Demo only.", "#/redeem");
  saveState();
  return {ok:true,redemption:red};
}
function approveRedemption(id){
  var red = state.redemptions.filter(function(r){return r.id===id;})[0];
  if(!red) return {ok:false,error:"Redemption not found."};
  if(red.status !== "pending") return {ok:false,error:"Only pending redemptions can be approved."};
  red.status = "paid";
  state.ledger.forEach(function(e){ if(e.reference===red.id && e.type==="redeem_hold") e.status = "paid"; });
  notify("Redeem approved (demo)",red.points + " pts marked Paid in the demo. No real payment was sent.", "#/redeem");
  saveState();
  return {ok:true};
}
function rejectRedemption(id){
  var red = state.redemptions.filter(function(r){return r.id===id;})[0];
  if(!red) return {ok:false,error:"Redemption not found."};
  if(red.status !== "pending") return {ok:false,error:"Only pending redemptions can be rejected. Refund is given once."};
  red.status = "rejected";
  addLedger("redeem_refund", red.points, "posted", red.id);
  notify("Redeem rejected — points back",red.points + " pts were refunded to your balance once.", "#/redeem");
  saveState();
  return {ok:true};
}

/* Streak: one claim per calendar day. */
function claimStreak(){
  var today = todayKey();
  if(state.streak.lastClaim === today) return {ok:false,error:"Already claimed today. Come back tomorrow."};
  var yesterday = todayKey(new Date(Date.now() - 86400000));
  state.streak.count = (state.streak.lastClaim === yesterday) ? state.streak.count + 1 : 1;
  state.streak.lastClaim = today;
  var reward = 10 + Math.min(state.streak.count,7) * 5;
  addLedger("daily_streak", reward, "posted", "streak_" + today);
  saveState();
  return {ok:true,reward:reward,count:state.streak.count};
}

/* Clicks: simulated, with cooldown. */
function claimClick(id){
  var click = state.clicks.filter(function(c){return c.id===id;})[0];
  if(!click) return {ok:false,error:"Click offer not found."};
  var last = state.clickClaims[id];
  if(last){
    var readyAt = new Date(last).getTime() + click.cooldownHours * 3600000;
    if(Date.now() < readyAt){
      var mins = Math.ceil((readyAt - Date.now()) / 60000);
      return {ok:false,error:"Cooldown active. Try again in about " + mins + " minutes."};
    }
  }
  state.clickClaims[id] = new Date().toISOString();
  addLedger("click_reward", click.reward, "posted", id);
  saveState();
  return {ok:true,reward:click.reward};
}

/* Surveys / offerwalls / games / videos: simulated, one-time credit. */
function simulatedList(kind){
  return kind==="survey" ? state.surveys : kind==="game" ? state.games
    : kind==="video" ? state.videos : kind==="offerwall" ? state.offerwalls : null;
}
function simulatedDoneMap(kind){
  return kind==="survey" ? state.surveyDone : kind==="game" ? state.gameDone
    : kind==="video" ? state.videoDone : state.offerDone;
}
function completeSimulated(kind, id){
  var list = simulatedList(kind);
  if(!list) return {ok:false,error:"Unknown offer type."};
  var item = list.filter(function(x){return x.id===id;})[0];
  if(!item) return {ok:false,error:"Offer not found. Go back and pick another one."};
  var doneMap = simulatedDoneMap(kind);
  if(doneMap[id] || (kind==="game" && state.offerDone[id]))
    return {ok:false,error:"Already completed. Credit was given once."};
  doneMap[id] = new Date().toISOString();
  addLedger(kind + "_reward", item.reward, "posted", id);
  saveState();
  return {ok:true,reward:item.reward};
}

/* Bonuses: condition must be met; ledger reference blocks a second credit. */
function bonusList(){
  var approved = state.submissions.filter(function(s){return s.status==="approved";}).length;
  var surveys = Object.keys(state.surveyDone).length;
  var defs = [
    {id:"welcome",title:"Welcome bonus",reward:400,met:true,why:"Credited when the demo account was created.",href:"#/redeem",linkText:"Open Wallet"},
    {id:"first_task",title:"First approved task",reward:50,met:approved>=1,
     why:approved>=1 ? "Your first task proof was approved." : "No approved task yet. Submit proof and get one approval to unlock this.",
     href:"#/tasks",linkText:"Browse Tasks"},
    {id:"streak_3",title:"3-day streak",reward:75,met:state.streak.count>=3,
     why:state.streak.count>=3 ? "You reached a 3-day streak." : "Current streak is " + state.streak.count + " day(s). Claim the daily streak on 3 days in a row.",
     href:"#/streak",linkText:"Open Daily Streak"},
    {id:"surveys_3",title:"Complete 3 surveys",reward:60,met:surveys>=3,
     why:surveys>=3 ? "You completed " + surveys + " simulated surveys." : surveys + " of 3 simulated surveys completed.",
     href:"#/surveys",linkText:"Open Surveys"}
  ];
  return defs.map(function(b){
    b.claimed = b.id==="welcome"
      ? state.ledger.some(function(e){return e.reference==="welcome";})
      : state.ledger.some(function(e){return e.type==="bonus" && e.reference==="bonus_"+b.id;});
    return b;
  });
}
function claimBonus(id){
  var bonus = bonusList().filter(function(b){return b.id===id;})[0];
  if(!bonus) return {ok:false,error:"Bonus not found."};
  if(bonus.claimed) return {ok:false,error:"Already claimed. Credit was given once."};
  if(!bonus.met) return {ok:false,error:"Not unlocked yet. " + bonus.why};
  addLedger("bonus", bonus.reward, "posted", "bonus_" + bonus.id);
  notify("Bonus claimed","+" + bonus.reward + " pts for \u201c" + bonus.title + "\u201d.", "#/redeem");
  saveState();
  return {ok:true,reward:bonus.reward};
}

/* Advertise: create campaign -> admin approval -> appears in Tasks. */
function createCampaign(data){
  if(!data.title || data.title.trim().length < 5) return {ok:false,error:"Campaign title needs at least 5 characters."};
  var reward = Math.round(Number(data.reward));
  if(!reward || reward < 10 || reward > 5000) return {ok:false,error:"Reward must be between 10 and 5000 points."};
  var spots = Math.round(Number(data.spots));
  if(!spots || spots < 1 || spots > 1000) return {ok:false,error:"Spots must be between 1 and 1000."};
  if(!data.instructions || data.instructions.trim().length < 10) return {ok:false,error:"Instructions need at least 10 characters."};
  var camp = {id:uid("camp"),title:data.title.trim(),category:data.category||"General",reward:reward,spots:spots,
    instructions:data.instructions.trim(),proof:(data.proof||"Describe what you did.").trim(),
    advertiser:state.profile.name,status:"pending",date:new Date().toISOString()};
  state.campaigns.unshift(camp);
  saveState();
  return {ok:true,campaign:camp};
}
function approveCampaign(id){
  var camp = state.campaigns.filter(function(c){return c.id===id;})[0];
  if(!camp) return {ok:false,error:"Campaign not found."};
  if(camp.status !== "pending") return {ok:false,error:"Only pending campaigns can be approved."};
  camp.status = "approved";
  state.tasks.unshift({id:uid("t"),title:camp.title,category:camp.category,reward:camp.reward,spots:camp.spots,
    instructions:camp.instructions,proof:camp.proof,advertiser:camp.advertiser});
  saveState();
  return {ok:true};
}
function rejectCampaign(id){
  var camp = state.campaigns.filter(function(c){return c.id===id;})[0];
  if(!camp) return {ok:false,error:"Campaign not found."};
  if(camp.status !== "pending") return {ok:false,error:"Only pending campaigns can be rejected."};
  camp.status = "rejected";
  saveState();
  return {ok:true};
}

/* Stats helpers — Dashboard, Stats and Ladder read the same ledger. */
function isEarning(e){
  return e.amount > 0 && e.status === "posted" && e.type !== "redeem_refund";
}
function earnedSince(days){
  var start = new Date(); start.setHours(0,0,0,0);
  var cutoff = start.getTime() - (days - 1) * 86400000;
  return state.ledger.reduce(function(sum,e){
    return (isEarning(e) && new Date(e.date).getTime() >= cutoff) ? sum + e.amount : sum;
  },0);
}
function pendingPoints(){
  return state.submissions.reduce(function(sum,s){ return s.status==="pending" ? sum + s.reward : sum; },0);
}
function approvalRate(){
  var decided = state.submissions.filter(function(s){return s.status!=="pending";});
  if(!decided.length) return null;
  var ok = decided.filter(function(s){return s.status==="approved";}).length;
  return Math.round(ok / decided.length * 100);
}

/* ---------- Navigation ---------- */
var NAV = [
  ["dashboard","Dashboard"],["stats","Stats"],["earn","Earn"],["tasks","Tasks"],
  ["surveys","Surveys"],["offerwalls","Offerwalls"],["games","Games"],["videos","Videos"],["clicks","Clicks"],
  ["streak","Daily Streak"],["ladder","Ladder"],["bonuses","Bonuses"],["redeem","Wallet"],["refer","Refer"],
  ["advertise","Advertise"],["chat","Chat"],["support","Support"],["notifications","Notifications"],["faq","FAQ"],
  ["settings","Settings"],["admin","Admin Panel"]
];
var PUBLIC_ROUTES = ["login","terms","privacy","faq"];
function isAdmin(){ return !!(state.session && state.session.role === "admin"); }
function isLoggedIn(){ return !!state.session; }

function renderChrome(route){
  var pill = document.getElementById("balancePill");
  if(pill){ pill.textContent = balance() + " pts"; pill.style.display = isLoggedIn() ? "" : "none"; }
  var unread = (state.notifications||[]).filter(function(n){return !n.read;}).length;
  var visibleNav = NAV.filter(function(n){ return n[0] !== "admin" || isAdmin(); })
    .map(function(n){ return n[0]==="notifications" && unread ? [n[0], n[1] + " (" + unread + ")"] : n; });
  var top = document.getElementById("topNav");
  if(top){
    top.innerHTML = isLoggedIn()
      ? '<div class="topnav-inner">' + visibleNav.map(function(n){
          return '<a href="#/' + n[0] + '" class="' + (route===n[0]?"active":"") + '">' + n[1] + '</a>';
        }).join("") + '</div>'
      : '<div class="topnav-inner"><a href="#/login">Login / Sign Up</a><a href="#/terms">Terms</a><a href="#/privacy">Privacy</a></div>';
  }
  var side = document.getElementById("sidebar");
  if(side){
    if(isLoggedIn()){
      side.innerHTML =
        '<button type="button" class="light side-close" data-action="close-menus">Close menu</button>' +
        '<div class="side-title">' + esc(state.session.name) + ' (' + esc(state.session.role) + ')</div>' +
        visibleNav.map(function(n){
          return '<a href="#/' + n[0] + '" class="' + (route===n[0]?"active":"") + '">' + n[1] + '</a>';
        }).join("") +
        '<div class="side-title">My account</div>' +
        '<a href="#/submissions" class="' + (route==="submissions"?"active":"") + '">My Submissions</a>' +
        '<a href="#/redeem">Wallet Ledger</a>' +
        '<a href="#/terms">Terms of Use</a><a href="#/privacy">Privacy Policy</a>';
    } else {
      side.innerHTML = '<button type="button" class="light side-close" data-action="close-menus">Close menu</button>' +
        '<div class="side-title">EarnNest demo</div>' +
        '<a href="#/login">Login / Sign Up</a><a href="#/terms">Terms of Use</a><a href="#/privacy">Privacy Policy</a>' +
        '<p class="small pad-8">Demo only. No real money, accounts or payments.</p>';
    }
  }
  var menu = document.getElementById("dotsMenu");
  if(menu){
    menu.innerHTML = isLoggedIn()
      ? '<a href="#/dashboard">Dashboard</a><a href="#/tasks">Tasks</a><a href="#/redeem">Redeem / Wallet</a>' +
        '<a href="#/settings">Settings</a><a href="#/support">Support</a><a href="#/faq">FAQ</a>' +
        '<a href="#/terms">Terms of Use</a><a href="#/privacy">Privacy Policy</a>' +
        '<button type="button" data-action="reset">Reset demo</button>' +
        '<button type="button" data-action="logout">Log out</button>'
      : '<a href="#/login">Log in</a><a href="#/faq">FAQ</a>' +
        '<a href="#/terms">Terms of Use</a><a href="#/privacy">Privacy Policy</a>' +
        '<button type="button" data-action="reset">Reset demo</button>';
  }
  var footer = document.getElementById("footerLinks");
  if(footer){
    footer.innerHTML = isLoggedIn()
      ? '<a href="#/terms">Terms of Use</a><a href="#/privacy">Privacy Policy</a><a href="#/support">Support</a><a href="#/faq">FAQ</a>'
      : '<a href="#/terms">Terms of Use</a><a href="#/privacy">Privacy Policy</a><a href="#/faq">FAQ</a><a href="#/login">Log in</a>';
  }
}
function closeMenus(){
  var menu = document.getElementById("dotsMenu");
  if(menu) menu.classList.add("hidden");
  var dots = document.getElementById("dotsBtn");
  if(dots) dots.setAttribute("aria-expanded","false");
  var burger = document.getElementById("hamburger");
  if(burger) burger.setAttribute("aria-expanded","false");
  var side = document.getElementById("sidebar");
  if(side) side.classList.remove("open");
  var bd = document.getElementById("backdrop");
  if(bd) bd.classList.add("hidden");
}
var toastTimer = null;
function toast(msg){
  var root = document.getElementById("toastRoot");
  if(!root) return;
  root.innerHTML = '<div class="toast" role="status">' + esc(msg) + '</div>';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function(){ root.innerHTML = ""; }, 3400);
}
function badge(status){ return '<span class="badge ' + esc(status) + '">' + esc(status) + '</span>'; }
function emptyState(title, text, linkHref, linkText){
  return '<div class="empty"><h3>' + esc(title) + '</h3><p>' + esc(text) + '</p>' +
    (linkHref ? '<a class="btn" href="' + linkHref + '">' + esc(linkText) + '</a>' : '') + '</div>';
}
function pageHead(title, sub){
  return '<div class="breadcrumb"><a href="#/dashboard">Home</a> / ' + esc(title) + '</div>' +
    '<h1>' + esc(title) + '</h1><p class="muted">' + esc(sub) + '</p>';
}

/* ---------- Pages: login, dashboard, stats, earn ---------- */
function pageLogin(){
  return '<div class="hero"><h1>Welcome to EarnNest</h1>' +
    '<p>A front-end demo of a rewards platform. Tasks, surveys, wallet and admin review — all simulated on this device.</p>' +
    '<span class="badge pending">Demo: no real money</span>' +
    '<div class="grid2">' +
    '<section class="card"><h2>Sign in</h2>' +
    '<p class="small">Mock sign-in for the demo. No password is asked or stored.</p>' +
    '<button type="button" class="google-btn" data-action="login-user"><span class="g-mark">G</span>Sign in with Google (Demo User)</button>' +
    '<button type="button" class="google-btn" data-action="login-admin"><span class="g-mark">G</span>Sign in with Google (Admin)</button>' +
    '<p class="small">Use the Admin account to approve task proofs, redemptions and campaigns.</p></section>' +
    '<section class="card"><h2>Create demo account</h2>' +
    '<form id="signupForm" novalidate>' +
    '<label for="suName">Name</label><input id="suName" name="name" autocomplete="name" placeholder="Your name">' +
    '<label for="suEmail">Email</label><input id="suEmail" name="email" type="email" autocomplete="email" placeholder="you@example.com">' +
    '<label class="check"><input type="checkbox" id="suTerms"> <span>I agree to the <a href="#/terms">Terms of Use</a></span></label>' +
    '<div class="err" id="signupErr"></div>' +
    '<button type="submit" class="full">Create account and enter demo</button></form></section>' +
    '</div>' +
    '<section class="card"><h2>How the demo works</h2><div class="grid">' +
    '<div><h3>1. Earn points</h3><p class="small">Submit task proof, answer simulated surveys, claim the daily streak.</p></div>' +
    '<div><h3>2. Admin reviews</h3><p class="small">Sign in as Admin to approve or reject. Approval credits points once.</p></div>' +
    '<div><h3>3. Redeem</h3><p class="small">Request a demo payout from ' + MIN_REDEEM + ' points. Points are held until the admin decides.</p></div>' +
    '</div><div class="row"><button type="button" class="light" data-action="reset">Reset demo</button></div></section>';
}

function pageDashboard(){
  var bal = balance(), rate = approvalRate();
  var pct = Math.min(100, Math.round(bal / MIN_REDEEM * 100));
  var days = [], labels = ["6d","5d","4d","3d","2d","1d","Today"];
  for(var i=6;i>=0;i--){
    var day = todayKey(new Date(Date.now() - i*86400000));
    var total = state.ledger.reduce(function(sum,e){
      return (isEarning(e) && todayKey(new Date(e.date))===day) ? sum+e.amount : sum;
    },0);
    days.push(total);
  }
  var max = Math.max.apply(null, days.concat([10]));
  var chart = days.map(function(v,i){
    return '<div class="bar-wrap"><div class="small">' + v + '</div><div class="bar" style="height:' + Math.max(4, Math.round(v/max*90)) + 'px"></div><div class="bar-label">' + labels[i] + '</div></div>';
  }).join("");
  var recent = state.ledger.slice(-5).reverse();
  return pageHead("Dashboard","Your points, progress and recent activity. Demo data only.") +
    '<div class="grid">' +
    '<div class="stat-card"><div class="stat-label">Balance</div><div class="big">' + bal + ' pts</div>' +
    '<div class="progress"><div style="width:' + pct + '%"></div></div>' +
    '<p class="small">' + (bal >= MIN_REDEEM ? "You can request a demo redeem now." : (MIN_REDEEM-bal) + " pts to reach the " + MIN_REDEEM + " pt redeem minimum.") + '</p>' +
    '<a class="btn small" href="#/redeem">Redeem / Wallet</a></div>' +
    '<div class="stat-card"><div class="stat-label">Pending task points</div><div class="big">' + pendingPoints() + ' pts</div>' +
    '<p class="small">Waiting for admin review.</p><a class="btn small light" href="#/submissions">My Submissions</a></div>' +
    '<div class="stat-card"><div class="stat-label">Approval rate</div><div class="big">' + (rate===null ? "—" : rate + "%") + '</div>' +
    '<p class="small">' + (rate===null ? "No reviewed submissions yet." : "Based on reviewed submissions.") + '</p>' +
    '<a class="btn small light" href="#/tasks">Browse Tasks</a></div>' +
    '<div class="stat-card"><div class="stat-label">Daily streak</div><div class="big">' + state.streak.count + ' day' + (state.streak.count===1?"":"s") + '</div>' +
    '<p class="small">' + (state.streak.lastClaim===todayKey() ? "Claimed today." : "Today's claim is ready.") + '</p>' +
    '<a class="btn small accent" href="#/streak">Daily Streak</a></div>' +
    '</div>' +
    '<section class="card mt-16"><h2>Top ways to earn</h2><div class="grid">' +
    '<div><h3>Tasks</h3><p class="small">' + state.tasks.length + ' tasks, up to ' + Math.max.apply(null,state.tasks.map(function(t){return t.reward;})) + ' pts each.</p><a class="btn small" href="#/tasks">Open Tasks</a></div>' +
    '<div><h3>Surveys</h3><p class="small">' + state.surveys.length + ' simulated surveys.</p><a class="btn small" href="#/surveys">Open Surveys</a></div>' +
    '<div><h3>Refer &amp; Earn</h3><p class="small">Share your demo referral link.</p><a class="btn small" href="#/refer">Open Refer</a></div>' +
    '</div></section>' +
    '<section class="card"><h2>Points earned — last 7 days</h2><div class="chart">' + chart + '</div></section>' +
    '<section class="card"><h2>Recent ledger activity</h2>' +
    (recent.length ? ledgerTable(recent) : emptyState("No activity yet","Earn points from tasks or surveys and they will appear here.","#/earn","Go to Earn")) +
    '</section>';
}

function ledgerTable(entries){
  return '<div class="table-wrap"><table><thead><tr><th>Date</th><th>Type</th><th>Amount</th><th>Status</th><th>Reference</th></tr></thead><tbody>' +
    entries.map(function(e){
      return '<tr><td data-label="Date">' + esc(fmtDate(e.date)) + '</td><td data-label="Type">' + esc(e.type.replace(/_/g," ")) + '</td>' +
        '<td data-label="Amount"><strong>' + (e.amount>0?"+":"") + e.amount + ' pts</strong></td>' +
        '<td data-label="Status">' + badge(e.status) + '</td><td data-label="Reference">' + esc(e.reference||"—") + '</td></tr>';
    }).join("") + '</tbody></table></div>';
}

function pageStats(){
  var rows = [["Today",earnedSince(1)],["Last 7 days",earnedSince(7)],["Last 30 days",earnedSince(30)],["All time",earnedSince(36500)]];
  return pageHead("Stats","Earnings from the same ledger as your wallet.") +
    '<div class="grid">' + rows.map(function(r){
      return '<div class="stat-card"><div class="stat-label">' + r[0] + '</div><div class="big">' + r[1] + ' pts</div></div>';
    }).join("") + '</div>' +
    '<section class="card mt-16"><h2>All ledger entries</h2>' +
    (state.ledger.length ? ledgerTable(state.ledger.slice().reverse())
      : emptyState("No entries yet","Your ledger is empty. Earn points to see entries here.","#/earn","Go to Earn")) + '</section>';
}

function pageEarn(){
  var rows = [
    ["tasks","Tasks",state.tasks.length + " tasks. Submit proof; admin approval credits points once.","Start a task"],
    ["surveys","Surveys",state.surveys.length + " simulated surveys. No real survey opens.","Open Surveys"],
    ["videos","Videos",state.videos.length + " simulated videos with a short watch timer.","Watch (simulated)"],
    ["offerwalls","Offerwalls","Simulated partner offers. No real signup or payment.","Open Offerwalls"],
    ["games","Games","Simulated game rewards. Nothing is installed.","Open Games"],
    ["clicks","Clicks","Small simulated rewards, each with a cooldown.","Open Clicks"],
    ["streak","Daily Streak","One claim per calendar day; longer streaks pay more.","Claim today"],
    ["bonuses","Bonuses","Extra points when you finish a first task, streak or surveys.","Check Bonuses"],
    ["refer","Refer & Earn","Your demo referral link and sample referral activity.","Open Refer"],
    ["ladder","Ladder","Demo leaderboard. Your points come from your ledger.","View Ladder"]
  ];
  return pageHead("Earn","Balance: " + balance() + " pts. Pick one way to earn demo points.") +
    rows.map(function(r){
      return '<div class="earn-row"><div><h3>' + r[1] + '</h3><p class="small">' + esc(r[2]) + '</p></div>' +
        '<a class="btn small" href="#/' + r[0] + '">' + r[3] + '</a></div>';
    }).join("");
}

/* ---------- Pages: tasks, submissions, simulated earning ---------- */
function pageTasks(query){
  query = query || {};
  var q = (query.q||"").toLowerCase(), cat = query.cat||"All", sort = query.sort||"reward";
  var cats = ["All"].concat(state.tasks.map(function(t){return t.category;}).filter(function(v,i,a){return a.indexOf(v)===i;}));
  var list = state.tasks.filter(function(t){
    return (cat==="All" || t.category===cat) &&
      (!q || (t.title+" "+t.category+" "+t.advertiser).toLowerCase().indexOf(q) > -1);
  });
  list.sort(function(a,b){ return sort==="spots" ? b.spots-a.spots : b.reward-a.reward; });
  var total = list.reduce(function(s,t){return s+t.reward;},0);
  return pageHead("Tasks","Submit proof, admin reviews it, approval credits points once.") +
    '<div class="tabs"><a href="#/tasks" class="active">Available Tasks</a><a href="#/submissions">My Submissions</a><a href="#/advertise">Create Campaign</a></div>' +
    '<section class="card"><form id="taskFilterForm"><div class="grid">' +
    '<div><label for="tfQ">Search</label><input id="tfQ" name="q" value="' + esc(query.q||"") + '" placeholder="Search tasks"></div>' +
    '<div><label for="tfCat">Category</label><select id="tfCat" name="cat">' +
      cats.map(function(c){ return '<option' + (c===cat?" selected":"") + '>' + esc(c) + '</option>'; }).join("") + '</select></div>' +
    '<div><label for="tfSort">Sort</label><select id="tfSort" name="sort">' +
      '<option value="reward"' + (sort==="reward"?" selected":"") + '>Highest reward</option>' +
      '<option value="spots"' + (sort==="spots"?" selected":"") + '>Most spots</option></select></div>' +
    '</div><button type="submit" class="small">Apply filters</button> <a class="btn small light" href="#/tasks">Clear</a></form></section>' +
    '<div class="chips">' + cats.map(function(c){ return '<a class="' + (c===cat?"active":"") + '" href="#/tasks?cat=' + encodeURIComponent(c) + '">' + esc(c) + '</a>'; }).join("") + '</div>' +
    '<p class="muted"><strong>' + list.length + ' tasks</strong> shown, ' + total + ' pts total reward.</p>' +
    (list.length
      ? '<div class="table-wrap"><table><thead><tr><th>Task Details</th><th>Category</th><th>Spots</th><th>Rate</th><th>Action</th></tr></thead><tbody>' +
        list.map(function(t){
          var done = state.submissions.some(function(s){return s.taskId===t.id && s.status!=="rejected";});
          return '<tr><td data-label="Task"><strong>' + esc(t.title) + '</strong><br><span class="small">by ' + esc(t.advertiser) + ' · Submit Proof</span></td>' +
            '<td data-label="Category">' + esc(t.category) + '</td><td data-label="Spots">' + t.spots + '</td>' +
            '<td data-label="Rate"><strong>' + t.reward + ' pts</strong></td>' +
            '<td data-label="Action"><a class="btn small' + (done?" light":"") + '" href="#/tasks/' + t.id + '">' + (done?"View submission":"Start Task") + '</a></td></tr>';
        }).join("") + '</tbody></table></div>'
      : emptyState("No tasks match","Try a different search or category.","#/tasks","Show all tasks"));
}

function pageTaskDetail(id){
  var task = findTask(id);
  if(!task) return pageHead("Task not found","This task does not exist in the demo.") +
    emptyState("404 — Task not found","The task link may be wrong or the demo was reset.","#/tasks","Back to Tasks");
  var sub = state.submissions.filter(function(s){return s.taskId===id && s.status!=="rejected";})[0];
  var rejected = state.submissions.filter(function(s){return s.taskId===id && s.status==="rejected";})[0];
  var isFull = !sub && task.spots <= 0;
  return pageHead(task.title, task.category + " · by " + task.advertiser + " · " + task.spots + " spots") +
    '<section class="card"><div class="row between"><div><div class="stat-label">Reward</div><div class="big">' + task.reward + ' pts</div></div>' +
    (sub ? badge(sub.status) : '<span class="badge">not submitted</span>') + '</div>' +
    '<h3>Instructions</h3><p>' + esc(task.instructions) + '</p>' +
    '<h3>Proof required</h3><p>' + esc(task.proof) + '</p>' +
    '<p class="small">Safety: never share passwords, OTPs or payment details as proof. Demo only — no real money.</p></section>' +
    (sub
      ? '<section class="card"><h2>Your submission</h2><p>' + badge(sub.status) + ' <span class="small">' + esc(fmtDate(sub.date)) + '</span></p>' +
        '<p>' + esc(sub.proof) + '</p>' +
        (sub.status==="pending" ? '<p class="small">Sign in as Admin to approve or reject this proof.</p>' : '') +
        '<a class="btn light" href="#/submissions">My Submissions</a></section>'
      : isFull ? '<section class="card">' + emptyState("This task is full","All spots for this task are taken. Pick another task.","#/tasks","Back to Tasks") + '</section>'
      : '<section class="card"><h2>Submit proof</h2>' +
        (rejected ? '<p class="err">Previous submission was rejected: ' + esc(rejected.reason) + ' You can submit again.</p>' : '') +
        '<form id="proofForm" data-task="' + task.id + '" novalidate>' +
        '<label for="proofText">Your proof</label>' +
        '<textarea id="proofText" name="proof" rows="5" placeholder="Write your proof here (at least 10 characters)"></textarea>' +
        '<div class="err" id="proofErr"></div>' +
        '<button type="submit">Submit proof for review</button></form></section>');
}

function pageSubmissions(){
  return pageHead("My Submissions","Pending proofs wait for admin review. Approval credits points once.") +
    '<div class="tabs"><a href="#/tasks">Available Tasks</a><a href="#/submissions" class="active">My Submissions</a></div>' +
    (state.submissions.length
      ? '<div class="table-wrap"><table><thead><tr><th>Task</th><th>Reward</th><th>Status</th><th>Date</th><th>Note</th></tr></thead><tbody>' +
        state.submissions.map(function(s){
          return '<tr><td data-label="Task"><a href="#/tasks/' + s.taskId + '">' + esc(s.title) + '</a></td>' +
            '<td data-label="Reward">' + s.reward + ' pts</td><td data-label="Status">' + badge(s.status) + '</td>' +
            '<td data-label="Date">' + esc(fmtDate(s.date)) + '</td>' +
            '<td data-label="Note">' + esc(s.status==="rejected" ? s.reason : s.status==="pending" ? "Waiting for admin" : "Credited to wallet") + '</td></tr>';
        }).join("") + '</tbody></table></div>'
      : emptyState("No submissions yet","Start a task and submit proof to see it here.","#/tasks","Browse Tasks"));
}

function simulatedCards(kind, items, doneMap, actionLabel){
  return '<div class="grid">' + items.map(function(item){
    var done = !!doneMap[item.id];
    var title = item.title || item.name;
    var note = item.note || (item.minutes ? item.minutes + " minutes (simulated)" : "");
    return '<div class="stat-card"><h3>' + esc(title) + '</h3><p class="small">' + esc(note) + '</p>' +
      '<p><strong>' + item.reward + ' pts</strong> ' + (done ? badge("completed") : '') + '</p>' +
      '<button type="button" class="small" data-action="simulated" data-kind="' + kind + '" data-id="' + item.id + '"' + (done?" disabled":"") + '>' +
      (done ? "Completed" : actionLabel) + '</button></div>';
  }).join("") + '</div>';
}
function pageSurveys(){
  return pageHead("Surveys","Simulated surveys. Completing one credits points once; no real survey opens.") +
    simulatedCards("survey", state.surveys, state.surveyDone, "Start survey (simulated)");
}
function pageOfferwalls(){
  return pageHead("Offerwalls","Simulated partner offers. No real partner site, signup or payment is involved.") +
    simulatedCards("offerwall", state.offerwalls, state.offerDone, "Open offer (simulated)");
}
function pageGames(){
  return pageHead("Games","Simulated game rewards. No real game is installed or opened.") +
    simulatedCards("game", state.games, Object.assign({}, state.offerDone, state.gameDone), "Play (simulated)");
}
function pageClicks(){
  return pageHead("Clicks","Small simulated rewards. Each click has a cooldown before it can be claimed again.") +
    '<div class="grid">' + state.clicks.map(function(c){
      var last = state.clickClaims[c.id];
      var ready = !last || Date.now() >= new Date(last).getTime() + c.cooldownHours*3600000;
      return '<div class="stat-card"><h3>' + esc(c.title) + '</h3>' +
        '<p class="small">Cooldown: ' + c.cooldownHours + ' hours' + (last ? ' · Last claimed ' + esc(fmtDate(last)) : '') + '</p>' +
        '<p><strong>' + c.reward + ' pts</strong></p>' +
        '<button type="button" class="small" data-action="click" data-id="' + c.id + '"' + (ready?"":" disabled") + '>' +
        (ready ? "Claim click reward" : "On cooldown") + '</button></div>';
    }).join("") + '</div>';
}
function pageVideos(){
  return pageHead("Videos","Simulated videos. Press watch, wait for the short timer, points credit once. No real video plays.") +
    simulatedCards("video", state.videos, state.videoDone, "Watch video (simulated)");
}
function pageBonuses(){
  return pageHead("Bonuses","Extra demo points for finishing milestones. Each bonus credits once.") +
    bonusList().map(function(b){
      var action = b.claimed
        ? '<button type="button" class="small light" disabled>Claimed</button>'
        : b.met
          ? '<button type="button" class="small" data-action="claim-bonus" data-id="' + b.id + '">Claim ' + b.reward + ' pts</button>'
          : '<a class="btn small light" href="' + b.href + '">' + esc(b.linkText) + '</a>';
      return '<div class="earn-row"><div><h3>' + esc(b.title) + ' — ' + b.reward + ' pts</h3>' +
        '<p class="small">' + esc(b.why) + '</p></div>' + action + '</div>';
    }).join("") +
    '<p class="small">Demo only — bonus points have no cash value.</p>';
}
function pageNotifications(){
  var list = state.notifications || [];
  var unread = list.filter(function(n){return !n.read;}).length;
  return pageHead("Notifications","Updates about your proofs, wallet and bonuses. Saved only on this device.") +
    (list.length
      ? '<div class="row"><button type="button" class="small light" data-action="notif-read-all"' +
        (unread ? "" : " disabled") + '>Mark all as read</button>' +
        '<span class="small">' + unread + ' unread</span></div><div class="mt-16">' +
        list.map(function(n){
          return '<div class="notif-row' + (n.read ? "" : " unread") + '"><div><h3>' + esc(n.title) +
            (n.read ? "" : ' ' + badge("pending")) + '</h3><p class="small">' + esc(n.text) + '</p>' +
            '<p class="small">' + esc(fmtDate(n.date)) + '</p></div>' +
            '<button type="button" class="small light" data-action="notif-open" data-id="' + n.id +
            '" data-href="' + esc(n.href || "#/dashboard") + '">Open</button></div>';
        }).join("") + '</div>'
      : emptyState("No notifications yet","Approvals, rejections and wallet updates will appear here after you earn or redeem points.","#/earn","Go to Earn"));
}
function pageStreak(){
  var claimed = state.streak.lastClaim === todayKey();
  var yesterdayKey = todayKey(new Date(Date.now() - 86400000));
  var nextCount = claimed ? state.streak.count
    : (state.streak.lastClaim === yesterdayKey ? state.streak.count + 1 : 1);
  var nextReward = 10 + Math.min(nextCount,7) * 5;
  return pageHead("Daily Streak","One claim per calendar day. Longer streaks earn more points.") +
    '<section class="card"><div class="stat-label">Current streak</div><div class="big">' + state.streak.count + ' day' + (state.streak.count===1?"":"s") + '</div>' +
    '<p>' + (claimed ? "You already claimed today. Come back tomorrow." : "Today's claim is ready: <strong>" + nextReward + " pts</strong>.") + '</p>' +
    '<button type="button" data-action="streak"' + (claimed?" disabled":"") + '>' + (claimed ? "Claimed today" : "Claim daily streak") + '</button></section>';
}
var ladderPeriod = "weekly";
function pageLadder(){
  var scale = {daily:0.12, weekly:0.45, monthly:1}[ladderPeriod];
  var myPoints = ladderPeriod === "daily" ? earnedSince(1)
    : ladderPeriod === "weekly" ? earnedSince(7) : earnedSince(30);
  var rows = state.ladderMembers.map(function(m){
      return {name:m.name, points:Math.round(m.points * scale)};
    }).concat([{name:"You (demo)",points:myPoints}])
    .sort(function(a,b){return b.points-a.points;});
  function tab(period,label){
    return '<button type="button" class="small' + (ladderPeriod===period?"":" light") +
      '" data-action="ladder-tab" data-period="' + period + '">' + label + '</button>';
  }
  return pageHead("Ladder","Demo leaderboard. Your points come from your wallet ledger for the selected period.") +
    '<div class="tabs">' + tab("daily","Daily") + tab("weekly","Weekly") + tab("monthly","Monthly") + '</div>' +
    '<div class="table-wrap"><table><thead><tr><th>Rank</th><th>Member</th><th>Points</th></tr></thead><tbody>' +
    rows.map(function(r,i){
      return '<tr><td data-label="Rank">' + (i+1) + '</td><td data-label="Member">' + esc(r.name) + '</td><td data-label="Points"><strong>' + r.points + ' pts</strong></td></tr>';
    }).join("") + '</tbody></table></div>' +
    '<p class="small">Demo members are sample data. No prizes or real money.</p>';
}

/* ---------- Pages: wallet, refer, advertise, chat, support ---------- */
function pageRedeem(){
  var bal = balance();
  return pageHead("Redeem / Wallet","Request a demo payout. Points are held until the admin approves or rejects.") +
    '<div class="grid">' +
    '<div class="stat-card"><div class="stat-label">Balance</div><div class="big">' + bal + ' pts</div>' +
    '<p class="small">Minimum redeem: ' + MIN_REDEEM + ' pts. Demo only — no real payment is sent.</p></div>' +
    '<div class="stat-card"><div class="stat-label">Pending redemptions</div><div class="big">' +
      state.redemptions.filter(function(r){return r.status==="pending";}).length + '</div>' +
    '<p class="small">Held points are already removed from your balance.</p></div></div>' +
    '<section class="card mt-16"><h2>Request redeem (demo)</h2>' +
    '<form id="redeemForm" novalidate>' +
    '<label for="rdPoints">Points</label><input id="rdPoints" name="points" type="number" min="' + MIN_REDEEM + '" step="1" value="' + Math.max(MIN_REDEEM, Math.min(bal, MIN_REDEEM)) + '">' +
    '<label for="rdMethod">Payout method (demo)</label><select id="rdMethod" name="method">' +
    '<option>Bank Transfer (demo)</option><option>Online Wallet (demo)</option><option>UPI (demo)</option><option>Gift Card (demo)</option></select>' +
    '<div class="err" id="redeemErr"></div>' +
    '<button type="submit">Request redeem — hold points</button></form></section>' +
    '<section class="card"><h2>My redemptions</h2>' +
    (state.redemptions.length
      ? '<div class="table-wrap"><table><thead><tr><th>Date</th><th>Points</th><th>Method</th><th>Status</th></tr></thead><tbody>' +
        state.redemptions.map(function(r){
          return '<tr><td data-label="Date">' + esc(fmtDate(r.date)) + '</td><td data-label="Points">' + r.points + ' pts</td>' +
            '<td data-label="Method">' + esc(r.method) + '</td><td data-label="Status">' + badge(r.status) + '</td></tr>';
        }).join("") + '</tbody></table></div>'
      : emptyState("No redemptions yet","Nothing is on hold because you have not requested a redeem. Earn points first, then request one above.","#/earn","Go to Earn")) + '</section>' +
    '<section class="card"><h2>Wallet ledger</h2>' + ledgerTable(state.ledger.slice().reverse()) + '</section>';
}

function pageRefer(){
  var base = (location.origin && location.origin !== "null") ? location.origin + location.pathname : location.href.split("#")[0];
  var link = base + "#/login?ref=demo-user";
  var total = state.referrals.reduce(function(s,r){return s+r.earned;},0);
  return pageHead("Refer & Earn","Share your demo referral link. Referral data below is sample data.") +
    '<section class="card"><h2>Your referral link (demo)</h2>' +
    '<label for="refLink">Link</label><input id="refLink" readonly value="' + esc(link) + '">' +
    '<button type="button" data-action="copy-referral">Copy referral link</button>' +
    '<p class="small">Demo commission shown for illustration only. No real money.</p></section>' +
    '<div class="grid"><div class="stat-card"><div class="stat-label">Demo referrals</div><div class="big">' + state.referrals.length + '</div></div>' +
    '<div class="stat-card"><div class="stat-label">Demo referral points</div><div class="big">' + total + ' pts</div></div></div>' +
    '<section class="card mt-16"><h2>Referral activity (sample)</h2>' +
    '<div class="table-wrap"><table><thead><tr><th>Member</th><th>Joined</th><th>Points</th></tr></thead><tbody>' +
    state.referrals.map(function(r){
      return '<tr><td data-label="Member">' + esc(r.name) + '</td><td data-label="Joined">' + esc(r.joined) + '</td><td data-label="Points">' + r.earned + ' pts</td></tr>';
    }).join("") + '</tbody></table></div></section>';
}

function pageAdvertise(){
  return pageHead("Advertise","Create a task campaign. It appears in Tasks only after admin approval.") +
    '<section class="card"><h2>Create campaign</h2>' +
    '<form id="campaignForm" novalidate>' +
    '<label for="cpTitle">Campaign title</label><input id="cpTitle" name="title" placeholder="Example: Write a short review">' +
    '<div class="grid"><div><label for="cpCat">Category</label><select id="cpCat" name="category">' +
    '<option>Writing</option><option>Data</option><option>Review</option><option>Testing</option><option>General</option></select></div>' +
    '<div><label for="cpReward">Reward per task (pts)</label><input id="cpReward" name="reward" type="number" min="10" max="5000" value="100"></div>' +
    '<div><label for="cpSpots">Spots</label><input id="cpSpots" name="spots" type="number" min="1" max="1000" value="10"></div></div>' +
    '<label for="cpInst">Instructions</label><textarea id="cpInst" name="instructions" rows="3" placeholder="What should the member do?"></textarea>' +
    '<label for="cpProof">Proof required</label><input id="cpProof" name="proof" placeholder="Example: Paste your finished text">' +
    '<div class="err" id="campaignErr"></div>' +
    '<button type="submit">Submit campaign for admin approval</button></form></section>' +
    '<section class="card"><h2>My campaigns</h2>' +
    (state.campaigns.length
      ? '<div class="table-wrap"><table><thead><tr><th>Campaign</th><th>Reward</th><th>Spots</th><th>Status</th><th>Date</th></tr></thead><tbody>' +
        state.campaigns.map(function(c){
          return '<tr><td data-label="Campaign">' + esc(c.title) + '</td><td data-label="Reward">' + c.reward + ' pts</td>' +
            '<td data-label="Spots">' + c.spots + '</td><td data-label="Status">' + badge(c.status) + '</td>' +
            '<td data-label="Date">' + esc(fmtDate(c.date)) + '</td></tr>';
        }).join("") + '</tbody></table></div>'
      : emptyState("No campaigns yet","You have not created a campaign. Fill the form above, or first see how live tasks look.","#/tasks","See live Tasks")) + '</section>';
}

function pageChat(){
  return pageHead("Chat","Local demo chat. Messages are saved only on this device.") +
    '<section class="card"><div class="chat-box" id="chatBox">' +
    (state.chat.length ? state.chat.map(function(m){
      return '<div class="chat-msg ' + (m.from==="me"?"me":"other") + '"><strong>' + esc(m.name) + '</strong><br>' + esc(m.text) +
        '<br><span class="small">' + esc(fmtDate(m.date)) + '</span></div>';
    }).join("") : '<p class="muted">No messages yet. Say hello below.</p>') +
    '</div><form id="chatForm" novalidate><label for="chatText">Message</label>' +
    '<input id="chatText" name="text" placeholder="Write a message" maxlength="300">' +
    '<div class="err" id="chatErr"></div><button type="submit">Send message</button></form></section>';
}

function pageSupport(){
  return pageHead("Support","Create a local demo support ticket. Nothing is sent to a server.") +
    '<section class="card"><h2>New ticket</h2><form id="ticketForm" novalidate>' +
    '<label for="tkSubject">Subject</label><input id="tkSubject" name="subject" placeholder="What do you need help with?">' +
    '<label for="tkCat">Category</label><select id="tkCat" name="category"><option>Account</option><option>Points</option><option>Redeem</option><option>Other</option></select>' +
    '<label for="tkDetails">Details</label><textarea id="tkDetails" name="details" rows="4" placeholder="Describe the issue"></textarea>' +
    '<div class="err" id="ticketErr"></div><button type="submit">Create ticket</button></form></section>' +
    '<section class="card"><h2>My tickets</h2>' +
    (state.tickets.length
      ? '<div class="table-wrap"><table><thead><tr><th>Subject</th><th>Category</th><th>Status</th><th>Date</th></tr></thead><tbody>' +
        state.tickets.map(function(t){
          return '<tr><td data-label="Subject">' + esc(t.subject) + '</td><td data-label="Category">' + esc(t.category) + '</td>' +
            '<td data-label="Status">' + badge(t.status) + '</td><td data-label="Date">' + esc(fmtDate(t.date)) + '</td></tr>';
        }).join("") + '</tbody></table></div>'
      : emptyState("No tickets yet","You have not asked for help. Check the FAQ first, or create a ticket above.","#/faq","Read FAQ")) + '</section>';
}

function pageFaq(){
  var faqs = [
    ["Is this real money?","No. EarnNest here is a front-end demo. Points have no cash value and no payment is sent."],
    ["How do task points work?","Submit proof on a task. It stays Pending until the Admin approves it. Approval credits points once; rejection gives a reason and no credit."],
    ["What happens when I redeem?","Points are held at request time, so your balance drops immediately. Admin approval marks it Paid (demo). Rejection refunds the points once."],
    ["Can my balance go negative?","No. Redeem requests above your balance are blocked, and every change is a ledger entry."],
    ["How does the daily streak work?","One claim per calendar day. Claiming on consecutive days grows the streak and the reward."],
    ["Where is my data saved?","Only in this browser, in localStorage. Use Reset demo to clear it and start again."],
    ["Who can open the Admin Panel?","Only the Admin demo account. Sign out and use Sign in with Google (Admin) on the login page."]
  ];
  return pageHead("FAQ","Common questions about the EarnNest demo.") +
    faqs.map(function(f){
      return '<details class="faq"><summary>' + esc(f[0]) + '</summary><p>' + esc(f[1]) + '</p></details>';
    }).join("");
}

function pageSettings(){
  var p = state.profile;
  return pageHead("Settings","Demo profile and preferences, saved on this device.") +
    '<section class="card"><h2>Profile</h2><form id="settingsForm" novalidate>' +
    '<label for="stName">Name</label><input id="stName" name="name" value="' + esc(p.name) + '">' +
    '<label for="stEmail">Email</label><input id="stEmail" name="email" type="email" value="' + esc(p.email) + '">' +
    '<label for="stPayout">Payout email (demo)</label><input id="stPayout" name="payoutEmail" type="email" value="' + esc(p.payoutEmail) + '" placeholder="Optional">' +
    '<label class="check"><input type="checkbox" id="stNotify"' + (p.notify?" checked":"") + '> <span>Email notifications (demo)</span></label>' +
    '<div class="err" id="settingsErr"></div><button type="submit">Save settings</button></form></section>' +
    '<section class="card"><h2>Security (demo)</h2>' +
    '<p class="small">This demo has no passwords, real accounts or payments. A production version would need hashed passwords, email verification, two-factor authentication, anti-fraud checks, KYC and a payout provider.</p>' +
    '<div class="row"><button type="button" class="light" data-action="reset">Reset demo</button>' +
    '<button type="button" class="danger" data-action="logout">Log out</button></div></section>';
}

/* ---------- Pages: admin, legal, errors ---------- */
function pageAdmin(){
  if(!isAdmin()){
    return pageHead("Admin Panel","Only the Admin demo account can open this page.") +
      '<div class="empty"><h3>Access denied</h3><p>You are signed in as a regular user. Log out, then use Sign in with Google (Admin) on the login page.</p>' +
      '<button type="button" data-action="logout">Log out and switch to Admin</button></div>';
  }
  var pendingSubs = state.submissions.filter(function(s){return s.status==="pending";});
  var pendingReds = state.redemptions.filter(function(r){return r.status==="pending";});
  var pendingCamps = state.campaigns.filter(function(c){return c.status==="pending";});
  return pageHead("Admin Panel","Review proofs, redemptions and campaigns. Every decision updates the ledger once.") +
    '<div class="grid">' +
    '<div class="stat-card"><div class="stat-label">Pending proofs</div><div class="big">' + pendingSubs.length + '</div></div>' +
    '<div class="stat-card"><div class="stat-label">Pending redemptions</div><div class="big">' + pendingReds.length + '</div></div>' +
    '<div class="stat-card"><div class="stat-label">Pending campaigns</div><div class="big">' + pendingCamps.length + '</div></div>' +
    '<div class="stat-card"><div class="stat-label">Demo user balance</div><div class="big">' + balance() + ' pts</div></div></div>' +

    '<section class="card mt-16"><h2>Task proofs to review</h2>' +
    (pendingSubs.length ? pendingSubs.map(function(s){
      return '<div class="card flat"><div class="row between"><strong>' + esc(s.title) + '</strong>' + badge(s.status) + '</div>' +
        '<p class="small">' + s.reward + ' pts · ' + esc(fmtDate(s.date)) + '</p><p>' + esc(s.proof) + '</p>' +
        '<label for="reason-' + s.id + '">Reject reason (optional)</label>' +
        '<input id="reason-' + s.id + '" placeholder="Reason if rejecting">' +
        '<div class="row"><button type="button" class="small" data-action="approve-sub" data-id="' + s.id + '">Approve — credit ' + s.reward + ' pts</button>' +
        '<button type="button" class="small danger" data-action="reject-sub" data-id="' + s.id + '">Reject</button></div></div>';
    }).join("") : emptyState("No pending proofs","When a user submits task proof, it will appear here for review.","#/tasks","View Tasks")) + '</section>' +

    '<section class="card"><h2>Redemptions to review</h2>' +
    (pendingReds.length
      ? '<div class="table-wrap"><table><thead><tr><th>Date</th><th>Points held</th><th>Method</th><th>Action</th></tr></thead><tbody>' +
        pendingReds.map(function(r){
          return '<tr><td data-label="Date">' + esc(fmtDate(r.date)) + '</td><td data-label="Points">' + r.points + ' pts</td>' +
            '<td data-label="Method">' + esc(r.method) + '</td>' +
            '<td data-label="Action"><div class="row">' +
            '<button type="button" class="small" data-action="approve-red" data-id="' + r.id + '">Approve — Paid (demo)</button>' +
            '<button type="button" class="small danger" data-action="reject-red" data-id="' + r.id + '">Reject — refund</button></div></td></tr>';
        }).join("") + '</tbody></table></div>'
      : emptyState("No pending redemptions","Redeem requests hold points and wait here for a decision.","#/redeem","View Wallet")) + '</section>' +

    '<section class="card"><h2>Campaigns to review</h2>' +
    (pendingCamps.length
      ? '<div class="table-wrap"><table><thead><tr><th>Campaign</th><th>Reward</th><th>Spots</th><th>Action</th></tr></thead><tbody>' +
        pendingCamps.map(function(c){
          return '<tr><td data-label="Campaign"><strong>' + esc(c.title) + '</strong><br><span class="small">' + esc(c.instructions) + '</span></td>' +
            '<td data-label="Reward">' + c.reward + ' pts</td><td data-label="Spots">' + c.spots + '</td>' +
            '<td data-label="Action"><div class="row">' +
            '<button type="button" class="small" data-action="approve-camp" data-id="' + c.id + '">Approve — add to Tasks</button>' +
            '<button type="button" class="small danger" data-action="reject-camp" data-id="' + c.id + '">Reject</button></div></td></tr>';
        }).join("") + '</tbody></table></div>'
      : emptyState("No pending campaigns","Advertiser campaigns wait here before appearing in Tasks.","#/advertise","View Advertise")) + '</section>' +

    '<section class="card"><h2>Recent decisions</h2>' +
    '<p class="small">Submissions: ' + state.submissions.length + ' total · Redemptions: ' + state.redemptions.length +
    ' total · Campaigns: ' + state.campaigns.length + ' total · Ledger entries: ' + state.ledger.length + '</p>' +
    '<div class="row"><a class="btn small light" href="#/stats">View Stats</a>' +
    '<button type="button" class="small light" data-action="reset">Reset demo</button></div></section>';
}

function pageTerms(){
  return pageHead("Terms of Use","EarnNest demo terms, in plain words.") +
    '<section class="card"><h2>Demo only</h2><p>EarnNest in this file is a front-end demonstration. Points have no cash value, no real account is created, and no payment will be sent.</p>' +
    '<h2>Fair use</h2><p>Submit original proof for tasks. Do not submit passwords, OTPs, payment details or anyone else\'s personal information as proof.</p>' +
    '<h2>Points and reviews</h2><p>Task points are credited only after admin approval, once per approved submission. Redeem requests hold points until an admin decision; rejected redemptions are refunded once.</p>' +
    '<h2>Changes</h2><p>Demo data can be cleared at any time with Reset demo. A production service would publish full terms before launch.</p></section>';
}
function pagePrivacy(){
  return pageHead("Privacy Policy","What this demo stores, in plain words.") +
    '<section class="card"><h2>Stored on your device</h2><p>Demo profile, points ledger, submissions, chat and tickets are saved only in this browser using localStorage. Nothing is sent to a server.</p>' +
    '<h2>No tracking</h2><p>This demo uses no analytics, ad networks or external APIs.</p>' +
    '<h2>Deleting data</h2><p>Use Reset demo in the menu or Settings to clear all demo data from this browser.</p></section>';
}
function pageNotFound(route){
  return pageHead("Page not found","The page \"" + route + "\" does not exist in this demo.") +
    emptyState("404 — Page not found","Check the link, or go back to the dashboard.","#/dashboard","Go to Dashboard");
}

/* ---------- Router ---------- */
function parseRoute(){
  var hash = (location.hash || "#/login").replace(/^#\//,"");
  var parts = hash.split("?");
  var path = parts[0] || "login";
  var query = {};
  if(parts[1]){
    parts[1].split("&").forEach(function(pair){
      var kv = pair.split("=");
      try{
        query[decodeURIComponent((kv[0]||"").replace(/\+/g," "))] =
          decodeURIComponent((kv[1]||"").replace(/\+/g," "));
      }catch(e){ query[kv[0]||""] = kv[1]||""; }
    });
  }
  return {path:path, query:query};
}
var PAGES = {
  "login":pageLogin, "dashboard":pageDashboard, "stats":pageStats, "earn":pageEarn,
  "tasks":function(q){ return pageTasks(q); }, "submissions":pageSubmissions,
  "surveys":pageSurveys, "offerwalls":pageOfferwalls, "games":pageGames, "videos":pageVideos, "clicks":pageClicks,
  "streak":pageStreak, "ladder":pageLadder, "bonuses":pageBonuses, "redeem":pageRedeem, "wallet":pageRedeem, "refer":pageRefer,
  "advertise":pageAdvertise, "chat":pageChat, "support":pageSupport, "notifications":pageNotifications, "faq":pageFaq,
  "settings":pageSettings, "admin":pageAdmin, "terms":pageTerms, "privacy":pagePrivacy
};
var renderTimer = null;
var firstRender = true;
var lastRenderedPath = "";
function render(){
  var route = parseRoute();
  var path = route.path;
  var taskMatch = path.match(/^tasks\/(.+)$/);
  var baseRoute = taskMatch ? "tasks" : path;
  if(PUBLIC_ROUTES.indexOf(path) === -1 && !isLoggedIn()){
    location.hash = "#/login";
    path = "login"; baseRoute = "login";
  }
  if(path === "login" && isLoggedIn()){
    /* Stay on login only when signed out; signed-in users go to dashboard. */
    location.hash = "#/dashboard";
    path = "dashboard"; baseRoute = "dashboard";
  }
  renderChrome(baseRoute);
  closeMenus();
  var app = document.getElementById("app");
  if(!app) return;
  var samePage = (path === lastRenderedPath);
  var scrollY = window.scrollY || 0;
  if(firstRender) app.innerHTML = '<div class="skeleton"></div><div class="skeleton"></div>';
  clearTimeout(renderTimer);
  renderTimer = setTimeout(function(){
    try{
      if(taskMatch) app.innerHTML = pageTaskDetail(taskMatch[1]);
      else if(PAGES[path]) app.innerHTML = PAGES[path](route.query);
      else app.innerHTML = pageNotFound(path);
    }catch(err){
      app.innerHTML = pageHead("Something went wrong","The demo hit an error on this page. Resetting the demo usually fixes it.") +
        '<div class="empty"><p>' + esc(err && err.message ? err.message : "Unknown error") + '</p>' +
        '<button type="button" data-action="reset">Reset demo</button></div>';
    }
    renderChrome(baseRoute);
    var chatBox = document.getElementById("chatBox");
    if(chatBox) chatBox.scrollTop = chatBox.scrollHeight;
    window.scrollTo(0, samePage ? scrollY : 0);
    lastRenderedPath = path;
    firstRender = false;
  }, firstRender ? 120 : 0);
}
function go(hash){ if(location.hash === hash) render(); else location.hash = hash; }

/* ---------- Actions and forms ---------- */
function loginAs(role, name, email){
  state.session = {role:role, name:name, email:email};
  if(role === "user"){ state.profile.name = name; state.profile.email = email; }
  saveState();
  toast("Signed in as " + name + " (" + role + " demo).");
  go("#/dashboard");
}
var pendingConfirm = null;
function askConfirm(title, text, confirmLabel, onYes){
  pendingConfirm = onYes;
  var root = document.getElementById("confirmRoot");
  if(!root){ onYes(); return; }
  root.innerHTML = '<div class="confirm-overlay" data-confirm-overlay="1">' +
    '<div class="confirm-box" role="alertdialog" aria-modal="true" aria-labelledby="confirmTitle" aria-describedby="confirmText">' +
    '<h2 id="confirmTitle">' + esc(title) + '</h2><p id="confirmText">' + esc(text) + '</p>' +
    '<div class="row"><button type="button" class="danger" data-confirm="yes">' + esc(confirmLabel) + '</button>' +
    '<button type="button" class="light" data-confirm="no">Cancel — keep it</button></div></div></div>';
  var cancel = root.querySelector('[data-confirm="no"]');
  if(cancel) cancel.focus();
}
function closeConfirm(){
  pendingConfirm = null;
  var root = document.getElementById("confirmRoot");
  if(root) root.innerHTML = "";
}
function handleAction(action, el){
  var id = el.getAttribute("data-id");
  var result;
  if(action === "close-menus"){ closeMenus(); }
  else if(action === "login-user") loginAs("user","Demo User","demo@example.com");
  else if(action === "login-admin") loginAs("admin","Demo Admin","admin@example.com");
  else if(action === "logout"){
    state.session = null; saveState(); toast("Logged out."); go("#/login");
  }
  else if(action === "reset"){
    askConfirm("Reset the demo?",
      "All demo points, submissions, redemptions, chat and tickets on this device will be cleared and fresh demo data will load. This cannot be undone.",
      "Yes, reset demo",
      function(){ resetDemo(); toast("Demo reset. Fresh demo data loaded."); go("#/login"); });
  }
  else if(action === "streak"){
    el.disabled = true;
    result = claimStreak();
    toast(result.ok ? ("Streak claimed: +" + result.reward + " pts. Streak: " + result.count + " day(s).") : result.error);
    render();
  }
  else if(action === "click"){
    el.disabled = true;
    result = claimClick(id);
    toast(result.ok ? ("Click reward: +" + result.reward + " pts.") : result.error);
    render();
  }
  else if(action === "simulated"){
    var kind = el.getAttribute("data-kind");
    el.disabled = true; el.textContent = kind==="video" ? "Watching (simulated)…" : "Simulating…";
    var stateAtStart = state;
    setTimeout(function(){
      if(state !== stateAtStart) return; /* demo was reset meanwhile */
      result = completeSimulated(kind, id);
      toast(result.ok ? ("Completed (simulated): +" + result.reward + " pts.") : result.error);
      render();
    }, 500);
  }
  else if(action === "approve-sub"){
    el.disabled = true;
    result = approveSubmission(id);
    toast(result.ok ? "Submission approved. Points credited once." : result.error); render();
  }
  else if(action === "reject-sub"){
    var reasonEl = document.getElementById("reason-" + id);
    var reasonText = reasonEl ? reasonEl.value : "";
    askConfirm("Reject this proof?",
      "No points will be credited. The user will see the reason and can submit again.",
      "Yes, reject proof",
      function(){
        result = rejectSubmission(id, reasonText);
        toast(result.ok ? "Submission rejected with reason. No credit given." : result.error); render();
      });
  }
  else if(action === "approve-red"){
    el.disabled = true;
    result = approveRedemption(id);
    toast(result.ok ? "Redemption marked Paid (demo)." : result.error); render();
  }
  else if(action === "reject-red"){
    askConfirm("Reject this redemption?",
      "The held points will be refunded to the balance once. This cannot be undone.",
      "Yes, reject and refund",
      function(){
        result = rejectRedemption(id);
        toast(result.ok ? "Redemption rejected. Points refunded once." : result.error); render();
      });
  }
  else if(action === "approve-camp"){
    el.disabled = true;
    result = approveCampaign(id);
    toast(result.ok ? "Campaign approved. It now appears in Tasks." : result.error); render();
  }
  else if(action === "reject-camp"){
    askConfirm("Reject this campaign?",
      "The campaign will not appear in Tasks. The advertiser can create a new one.",
      "Yes, reject campaign",
      function(){
        result = rejectCampaign(id);
        toast(result.ok ? "Campaign rejected." : result.error); render();
      });
  }
  else if(action === "copy-referral"){
    var input = document.getElementById("refLink");
    if(input){
      input.focus(); input.select();
      try{ input.setSelectionRange(0, input.value.length); }catch(e){}
      var done = function(){ toast("Referral link copied (demo)."); };
      if(navigator.clipboard && navigator.clipboard.writeText){
        navigator.clipboard.writeText(input.value).then(done, function(){ toast("Copy failed — select the link and copy manually."); });
      } else {
        try{ document.execCommand("copy"); done(); }
        catch(e){ toast("Copy failed — select the link and copy manually."); }
      }
    }
  }
  else if(action === "claim-bonus"){
    el.disabled = true;
    result = claimBonus(id);
    toast(result.ok ? ("Bonus claimed: +" + result.reward + " pts.") : result.error);
    render();
  }
  else if(action === "notif-read-all"){
    (state.notifications||[]).forEach(function(n){ n.read = true; });
    saveState(); toast("All notifications marked as read."); render();
  }
  else if(action === "notif-open"){
    var note = (state.notifications||[]).filter(function(n){return n.id===id;})[0];
    if(note) note.read = true;
    saveState();
    go(el.getAttribute("data-href") || "#/dashboard");
  }
  else if(action === "ladder-tab"){
    ladderPeriod = el.getAttribute("data-period") || "weekly";
    render();
  }
}

function setErr(id, msg){
  var el = document.getElementById(id);
  if(!el) return;
  el.textContent = msg || "";
  if(msg){ el.setAttribute("role","alert"); el.setAttribute("tabindex","-1"); el.focus(); }
}
function field(form, name){ var el = form.elements[name]; return el ? el.value : ""; }

function handleForm(form){
  var result;
  if(form.id === "signupForm"){
    var name = field(form,"name").trim(), email = field(form,"email").trim();
    if(name.length < 2) return setErr("signupErr","Name is too short. Enter your name (at least 2 characters) — what you typed is still here.");
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return setErr("signupErr","That email does not look complete. Use a format like you@example.com.");
    if(!document.getElementById("suTerms").checked) return setErr("signupErr","Please agree to the Terms of Use.");
    setErr("signupErr","");
    loginAs("user", name, email);
  }
  else if(form.id === "taskFilterForm"){
    var q = encodeURIComponent(field(form,"q").trim());
    var cat = encodeURIComponent(field(form,"cat"));
    var sort = encodeURIComponent(field(form,"sort"));
    go("#/tasks?q=" + q + "&cat=" + cat + "&sort=" + sort);
  }
  else if(form.id === "proofForm"){
    result = submitTask(form.getAttribute("data-task"), field(form,"proof"));
    if(!result.ok) return setErr("proofErr", result.error);
    toast("Proof submitted. Status: Pending admin review.");
    go("#/submissions");
  }
  else if(form.id === "redeemForm"){
    result = requestRedeem(field(form,"points"), field(form,"method"));
    if(!result.ok) return setErr("redeemErr", result.error);
    toast("Redeem requested. " + result.redemption.points + " pts held until admin decision.");
    render();
  }
  else if(form.id === "campaignForm"){
    result = createCampaign({title:field(form,"title"),category:field(form,"category"),
      reward:field(form,"reward"),spots:field(form,"spots"),
      instructions:field(form,"instructions"),proof:field(form,"proof")});
    if(!result.ok) return setErr("campaignErr", result.error);
    toast("Campaign submitted. Admin approval will add it to Tasks.");
    render();
  }
  else if(form.id === "chatForm"){
    var text = field(form,"text").trim();
    if(!text) return setErr("chatErr","Write a message first.");
    state.chat.push({id:uid("msg"),from:"me",name:state.session.name,text:text,date:new Date().toISOString()});
    saveState(); render();
    var chatState = state;
    setTimeout(function(){
      if(state !== chatState) return; /* demo was reset meanwhile */
      state.chat.push({id:uid("msg"),from:"other",name:"NestHelper",
        text:"Thanks for the demo message. This chat is local only — nothing was sent to a server.",
        date:new Date().toISOString()});
      saveState();
      if(parseRoute().path === "chat") render();
    }, 700);
  }
  else if(form.id === "ticketForm"){
    var subject = field(form,"subject").trim(), details = field(form,"details").trim();
    if(subject.length < 4) return setErr("ticketErr","Subject needs at least 4 characters.");
    if(details.length < 10) return setErr("ticketErr","Details need at least 10 characters.");
    state.tickets.unshift({id:uid("ticket"),subject:subject,category:field(form,"category"),
      details:details,status:"pending",date:new Date().toISOString()});
    saveState(); toast("Support ticket created (demo)."); render();
  }
  else if(form.id === "settingsForm"){
    var sName = field(form,"name").trim(), sEmail = field(form,"email").trim(), payout = field(form,"payoutEmail").trim();
    if(sName.length < 2) return setErr("settingsErr","Please enter your name.");
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(sEmail)) return setErr("settingsErr","Please enter a valid email address.");
    if(payout && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payout)) return setErr("settingsErr","Payout email is not valid.");
    state.profile = {name:sName,email:sEmail,payoutEmail:payout,
      notify:document.getElementById("stNotify").checked};
    if(state.session && state.session.role === "user"){ state.session.name = sName; state.session.email = sEmail; }
    saveState(); toast("Settings saved."); render();
  }
}

/* ---------- Wire up ---------- */
/* iPhone Safari: stop double-tap zoom on the header menu buttons and
   toggle on touchend so a single tap always registers. The click that
   follows a handled touch is ignored to avoid toggling twice. */
var lastHeaderTouch = 0;
function toggleDotsMenu(){
  var dotsBtn = document.getElementById("dotsBtn");
  var menu = document.getElementById("dotsMenu");
  if(!dotsBtn || !menu) return;
  menu.classList.toggle("hidden");
  dotsBtn.setAttribute("aria-expanded", menu.classList.contains("hidden") ? "false" : "true");
}
function toggleSidebar(){
  var burger = document.getElementById("hamburger");
  var side = document.getElementById("sidebar");
  var bd = document.getElementById("backdrop");
  if(!burger || !side) return;
  side.classList.toggle("open");
  burger.setAttribute("aria-expanded", side.classList.contains("open") ? "true" : "false");
  if(bd) bd.classList.toggle("hidden", !side.classList.contains("open"));
}
document.addEventListener("touchend", function(ev){
  var t = ev.target;
  var dotsHit = t && t.closest ? t.closest("#dotsBtn") : null;
  var burgerHit = t && t.closest ? t.closest("#hamburger") : null;
  if(dotsHit || burgerHit){
    ev.preventDefault();
    ev.stopPropagation();
    lastHeaderTouch = Date.now();
    if(dotsHit) toggleDotsMenu(); else toggleSidebar();
  }
}, {passive:false});
document.addEventListener("click", function(ev){
  var confirmBtn = ev.target.closest ? ev.target.closest("[data-confirm]") : null;
  if(confirmBtn){
    var onYes = pendingConfirm;
    var yes = confirmBtn.getAttribute("data-confirm") === "yes";
    closeConfirm();
    if(yes && onYes) onYes();
    else toast("Cancelled. Nothing was changed.");
    return;
  }
  if(ev.target && ev.target.getAttribute && ev.target.getAttribute("data-confirm-overlay")){
    closeConfirm(); toast("Cancelled. Nothing was changed."); return;
  }
  if(Date.now() - lastHeaderTouch < 700 &&
     ev.target && ev.target.closest &&
     (ev.target.closest("#dotsBtn") || ev.target.closest("#hamburger"))) return;
  var dotsBtn = document.getElementById("dotsBtn");
  var menu = document.getElementById("dotsMenu");
  if(ev.target === dotsBtn || (dotsBtn && dotsBtn.contains(ev.target))){
    ev.stopPropagation();
    if(menu){
      menu.classList.toggle("hidden");
      dotsBtn.setAttribute("aria-expanded", menu.classList.contains("hidden") ? "false" : "true");
    }
    return;
  }
  if(menu && !menu.contains(ev.target)) menu.classList.add("hidden");

  var burger = document.getElementById("hamburger");
  if(ev.target === burger || (burger && burger.contains(ev.target))){
    var side = document.getElementById("sidebar");
    var bd = document.getElementById("backdrop");
    if(side) side.classList.toggle("open");
    burger.setAttribute("aria-expanded", side && side.classList.contains("open") ? "true" : "false");
    if(bd) bd.classList.toggle("hidden", !(side && side.classList.contains("open")));
    return;
  }
  if(ev.target && ev.target.id === "backdrop"){ closeMenus(); return; }

  var actionEl = ev.target.closest ? ev.target.closest("[data-action]") : null;
  if(actionEl){
    handleAction(actionEl.getAttribute("data-action"), actionEl);
    closeMenus();
    return;
  }
  var link = ev.target.closest ? ev.target.closest("a[href^='#/']") : null;
  if(link) closeMenus();
});
document.addEventListener("keydown", function(ev){
  if(ev.key === "Escape"){ if(pendingConfirm){ closeConfirm(); toast("Cancelled. Nothing was changed."); } else closeMenus(); }
});
document.addEventListener("submit", function(ev){
  ev.preventDefault();
  var form = ev.target;
  if(form.dataset && form.dataset.busy === "1") return; /* double tap: one submit only */
  if(form.dataset) form.dataset.busy = "1";
  var btns = form.querySelectorAll('button[type="submit"]');
  btns.forEach(function(b){ b.disabled = true; });
  handleForm(form);
  var err = form.querySelector(".err");
  if(err && err.textContent){
    /* Validation failed: typed text stays, button works again. */
    if(form.dataset) form.dataset.busy = "";
    btns.forEach(function(b){ b.disabled = false; });
  } else {
    setTimeout(function(){
      if(form.dataset) form.dataset.busy = "";
      btns.forEach(function(b){ b.disabled = false; });
    }, 900);
  }
});
window.addEventListener("hashchange", render);

/* Exposed for automated testing of the demo logic. */
window.EarnNestDemo = {
  balance:balance, submitTask:submitTask, approveSubmission:approveSubmission,
  rejectSubmission:rejectSubmission, requestRedeem:requestRedeem,
  approveRedemption:approveRedemption, rejectRedemption:rejectRedemption,
  claimStreak:claimStreak, claimClick:claimClick, completeSimulated:completeSimulated,
  createCampaign:createCampaign, approveCampaign:approveCampaign, rejectCampaign:rejectCampaign,
  claimBonus:claimBonus, bonusList:bonusList, PAGES:PAGES, NAV:NAV,
  resetDemo:resetDemo,
  getState:function(){ return state; }
};

render();
