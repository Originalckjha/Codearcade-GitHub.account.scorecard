const startScreen=document.getElementById("startScreen"),
loadingScreen=document.getElementById("loadingScreen"),
dashboard=document.getElementById("dashboard"),
analyzeBtn=document.getElementById("analyzeBtn"),
backBtn=document.getElementById("backBtn"),
usernameInput=document.getElementById("usernameInput"),
terminalText=document.getElementById("terminalText"),
errorMessage=document.getElementById("errorMessage"),
resumeInput=document.getElementById("resumeInput"),
fileUploadLabel=document.getElementById("fileUploadLabel"),
fileSuccess=document.getElementById("fileSuccess"),
scoreValue=document.getElementById("scoreValue"),
scoreRank=document.getElementById("scoreRank"),
breakdown=document.getElementById("breakdown"),
mainGrid=document.getElementById("mainGrid"),
statsGrid=document.getElementById("statsGrid");

resumeInput.addEventListener("change",()=>{if(resumeInput.files.length>0){fileUploadLabel.textContent=`✅ ${resumeInput.files[0].name}`;fileSuccess.textContent="File uploaded successfully!";fileSuccess.classList.remove("hidden");}});

analyzeBtn.addEventListener("click",async()=>{
 const username=usernameInput.value.trim();
 if(!username){errorMessage.textContent="⚠️ Please enter a GitHub username!";errorMessage.classList.remove("hidden");return;}
 errorMessage.classList.add("hidden");
 startScreen.classList.add("hidden");loadingScreen.classList.remove("hidden");
 terminalText.textContent=`> Initializing CodeArcade Analyzer...\n> Fetching data for @${username}...\n`;
 try{
  const userData=await fetchUser(username);
  const repoData=await fetchRepos(username);
  const langs=await getLangs(repoData);
  const stats=calcAura(userData,repoData,langs);
  terminalText.textContent+="> Analysis Complete...\n";
  setTimeout(()=>{
    showResults(userData,stats,langs);
    loadingScreen.classList.add("hidden");
    dashboard.classList.remove("hidden");
  },1500);
 }catch(err){
  terminalText.textContent+=`\n> ❌ ${err.message}\n`;
  setTimeout(()=>{loadingScreen.classList.add("hidden");startScreen.classList.remove("hidden");},2000);
 }});

async function fetchUser(u){const r=await fetch(`https://api.github.com/users/${u}`);if(!r.ok)throw new Error("User not found");return await r.json();}
async function fetchRepos(u){const r=await fetch(`https://api.github.com/users/${u}/repos?per_page=100`);if(!r.ok)throw new Error("Repo fetch failed");return await r.json();}
async function getLangs(repos){const c={};repos.forEach(r=>{if(r.language)c[r.language]=(c[r.language]||0)+1;});return c;}

function calcAura(user,repos,langs){
 const stars=repos.reduce((a,r)=>a+(r.stargazers_count||0),0);
 const forks=repos.reduce((a,r)=>a+(r.forks_count||0),0);
 const aura=Math.round(user.followers*2+stars*1.5+forks+repos.length*0.8);
 const rank=aura>2000?"PLATINUM":aura>1000?"GOLD":aura>500?"SILVER":"BRONZE";
 return {aura,stars,forks,repos:repos.length,followers:user.followers||0,rank};
}

function showResults(user,stats,langs){
 animateNumber(scoreValue,0,stats.aura,1500);
 const color={BRONZE:"#cd7f32",SILVER:"#c0c0c0",GOLD:"#ffd700",PLATINUM:"#00ffff"}[stats.rank];
 scoreRank.textContent=`${stats.rank} RANK`;scoreRank.style.color=color;
 breakdown.innerHTML=`⭐ Stars: ${stats.stars}<br>🍴 Forks: ${stats.forks}<br>👥 Followers: ${stats.followers}<br>📁 Repos: ${stats.repos}`;
 mainGrid.innerHTML=`<div class="user-card"><img src="${user.avatar_url}" class="avatar"/><h2>${user.name||user.login}</h2><p>${user.bio||"No bio"}</p><a href="${user.html_url}" target="_blank">Profile →</a></div>`;
 const labels=Object.keys(langs),vals=Object.values(langs);
 if(labels.length>0){
  statsGrid.innerHTML=`<h3>🧩 Language Usage</h3><canvas id="chart"></canvas>`;
  new Chart(document.getElementById("chart"),{type:"doughnut",data:{labels,datasets:[{data:vals,borderWidth:1}]},options:{plugins:{legend:{labels:{color:"#0f0"}}}}});
 }else statsGrid.innerHTML="<p>No language data</p>";
}
function animateNumber(el,start,end,dur){
 let st=null;function step(ts){if(!st)st=ts;const p=Math.min((ts-st)/dur,1);el.textContent=Math.floor(p*(end-start)+start);if(p<1)requestAnimationFrame(step);}
 requestAnimationFrame(step);
}
backBtn.addEventListener("click",()=>{dashboard.classList.add("hidden");startScreen.classList.remove("hidden");});
