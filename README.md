# 💼 TalentScore Pro — HR Candidate Scoring System

TalentScore Pro is an HR-focused **candidate scoring system** covering **all departments** — IT / Engineering, Warehouse, Sales, and Marketing.
It turns candidate data into a weighted, multi-dimensional scorecard with a clear hiring recommendation.

---

## 🚀 Features

- 🏢 **All-Department Coverage** — Evaluate candidates for IT/Engineering, Warehouse, Sales, and Marketing from one tool.
- 💻 **IT / Engineering (GitHub ATS)** — Fetches a candidate's GitHub profile and scores technical skills, code quality, activity, collaboration, and portfolio.
- 📦 **Warehouse** — Structured assessment: safety & compliance, productivity, accuracy, physical capability, experience & teamwork.
- 📈 **Sales** — Quota attainment, pipeline & prospecting, communication, product knowledge, experience & resilience.
- 📣 **Marketing** — Campaign ROI, digital & analytics, content & creativity, social & community, experience & strategy.
- 📊 **Weighted Scoring Engine** — Each department defines 5 dimensions with transparent weights; overall score is 0–100.
- 🏆 **Hiring Recommendation** — Strong Hire / Hire / Maybe / No Hire, plus candidate tiering.
- 🤝 **Strengths & Gap Analysis** — Highlights standout areas and topics to probe in interviews.
- 🖨 **Print / PDF Export** — One-click candidate report export for hiring committees.

---

## 🧩 Tech Stack

- **Frontend:** HTML / CSS / Vanilla JavaScript
- **Charts:** Chart.js
- **API:** GitHub REST API (IT / Engineering department only)

---

## 💡 Scoring Model

Every department scores candidates across **5 weighted dimensions** (0–100 each):

| Department | Dimensions (weight) |
|---|---|
| IT / Engineering | Technical Skills (30%) · Code Quality (25%) · Activity (20%) · Collaboration (15%) · Portfolio (10%) |
| Warehouse | Safety & Compliance (30%) · Productivity (25%) · Accuracy (20%) · Physical Capability (15%) · Experience (10%) |
| Sales | Sales Performance (30%) · Pipeline (20%) · Communication (20%) · Knowledge (15%) · Experience (15%) |
| Marketing | Campaigns (25%) · Digital & Analytics (25%) · Content (20%) · Social (15%) · Experience (15%) |

The overall score maps to a tier:
> 🟢 *Exceptional (85+)* | 🔵 *Strong (70+)* | 🟣 *Good (55+)* | 🟡 *Average (40+)* | 🔴 *Below Requirements*

---

## ⚙️ Usage

No build step required — it's a static site.

```bash
# Clone the repository
git clone https://github.com/ckworkss/Codearcade-GitHub.account.scorecard.git

# Open in a browser
open index.html   # or just double-click index.html
```

1. Pick a **department** (IT / Warehouse / Sales / Marketing).
2. For IT: enter a GitHub username, target role, and optional required skills.
3. For other departments: enter the candidate's name and their assessment inputs.
4. Click **Run ATS Analysis** / **Generate Scorecard** and review or print the report.
