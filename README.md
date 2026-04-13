# Manager Executive Dashboard

דשבורד ניהולי מודרני (מצב כהה, סגנון "cyber") לניהול יומיומי: ניתוח **ייצוא CSV מ-Jira**, סיכום **הדבקה מ-Slack**, מעקב **כרטיסים** ידני, והערות **1:1** לצוות — **ללא אוטומציית דפדפן** (מתאים לסביבות ארגוניות עם חסימות אבטחה).

## מחסנית

| טכנולוגיה | שימוש |
|-----------|--------|
| [Next.js](https://nextjs.org/) 15 (App Router) | אפליקציה ו-API routes |
| [Tailwind CSS](https://tailwindcss.com/) | עיצוב |
| [Framer Motion](https://www.framer.com/motion/) | אנימציות בתצוגת תובנות AI |
| React 19 | ממשק |

## דרישות מקדימות

- **Node.js** 18 ומעלה  
- **npm** (או מנהל חבילות תואם)  
- מפתח **Google Gemini** או **OpenAI** — נטען בצד השרת בלבד (אל תשתף מפתחות בקוד לקוח)

## התקנה והרצה

```bash
git clone <repo> && cd App2   # או פתח את תיקיית הפרויקט
npm install
cp .env.example .env.local
```

ערוך את `.env.local` והוסף לפחות אחד מהבאים:

| משתנה | תיאור |
|--------|--------|
| `GEMINI_API_KEY` | אם מוגדר, נלקח **בעדיפות** על פני OpenAI |
| `GEMINI_MODEL` | ברירת מחדל: `gemini-1.5-flash` |
| `OPENAI_API_KEY` | חלופה ל-Gemini |
| `OPENAI_MODEL` | ברירת מחדל: `gpt-4o-mini` |

```bash
npm run dev
```

פתח בדפדפן: [http://localhost:3000](http://localhost:3000)

לבנייה לפרודקשן:

```bash
npm run build
npm run start
```

## תכונות

### 1. Jira Sprint Analyzer (העלאת CSV)

ב-Jira: ייצא לוח או רשימת issues לקובץ **CSV**, גרור את הקובץ לאזור הגרירה באפליקציה (או בחר קובץ).  
המודל מחזיר JSON שמוצג כ:

- **Sprint health** (אחוזים)  
- **Critical bottlenecks**  
- **Planning accuracy**  
- **Risks**  
- **Managerial action items**

### 2. Slack Pulse (הדבקה)

העתק טקסט משיחה ב-Slack והדבק בשדה. לחיצה על "Analyze with AI" מפיקה:

- **Summary** — סיכום השיחה  
- **Action items for me** — מה שנדרש ממך כמנהל

### 3. Jira Ticket Tracker

- שמירת **קישור לדשבורד** האישי / צוותי  
- כפתור **Open in Jira**  
- הוספת כרטיסים ידנית (מפתח, תיאור, URL אופציונלי) ועדכון **סטטוס** (Backlog, In progress, וכו')

### 4. צוות ו-1:1

רשימת חברי צוות ושדה **הערות ל-1:1 הבא** לכל אחד.

## אחסון נתונים בדפדפן

הנתונים הבאים נשמרים ב-**localStorage** (מפתח `ecc:dashboard:v2`):

- רשימת צוות והערות  
- URL דשבורד Jira  
- כרטיסים ידניים  

הנתונים **אינם** נשלחים לשרת (מלבד טקסט CSV / Slack לניתוח AI כשאתה מפעיל את הבקשה). מחיקת נתוני האתר בדפדפן תמחק גם את המעקב המקומי.

## API (Route Handlers)

| שיטה | נתיב | גוף JSON | תגובה |
|------|------|-----------|--------|
| `POST` | `/api/ai/sprint` | `{ "csvText": "<תוכן CSV>" }` | `{ "insights": { ... } }` |
| `POST` | `/api/ai/slack` | `{ "text": "<טקסט מודבק>" }` | `{ "analysis": { "summary", "actionItemsForMe" } }` |

במקרה של חוסר מפתח LLM או שגיאת מודל, השרת מחזיר קוד שגיאה מתאים והודעה בגוף JSON (למשל `{ "error": "..." }`).

## סקריפטים

| פקודה | תיאור |
|--------|--------|
| `npm run dev` | שרת פיתוח (Turbopack) |
| `npm run build` | בניית production |
| `npm run start` | הרצת build |
| `npm run lint` | ESLint |

## מבנה תיקיות (עיקרי)

```
app/
  api/ai/sprint/route.ts   # ניתוח CSV
  api/ai/slack/route.ts    # ניתוח Slack
  page.tsx                 # דף ראשי
components/
  Dashboard.tsx            # לייאאוט ראשי + לוגיקה
  CsvDropZone.tsx          # גרירת CSV
lib/
  llm.ts                   # קריאות Gemini/OpenAI
  types.ts                 # טיפוסים
  useEccStorage.ts         # localStorage
```

## פתרון בעיות

- **אין תשובה מ-AI** — ודא ש־`.env.local` קיים ושמפתח תקף; הפעל מחדש את `npm run dev` אחרי שינוי env.  
- **שגיאה אחרי העלאת CSV** — ודא שהקובץ מכיל טקסט (ייצוא אמיתי מ-Jira).  
- **נתוני צוות נעלמו** — בדוק שלא ניקית אחסון לאתר עבור localhost.

## רישיון

פרויקט פנימי / פרטי — עדכן לפי מדיניות הארגון שלך.
