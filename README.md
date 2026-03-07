# Realtime Collaborative Spreadsheet

A lightweight collaborative spreadsheet built with:

- Next.js (App Router)
- TypeScript
- TailwindCSS
- Firebase Firestore (Realtime)
- Firebase Auth (Google Sign-in)

This project was built as part of the **Trademarkia Frontend Engineering Assignment**.

---

# Features

## Document Dashboard
- Create spreadsheets
- List documents
- Shows owner and last modified time
- Realtime updates from Firestore

## Spreadsheet Editor
- Grid-based editor (rows + columns)
- Editable cells
- Realtime sync across sessions

## Authentication
- Google sign-in via Firebase Auth
- User display name shown in documents

---

# Architecture

Firestore structure:

```
documents
└ documentId
├ title
├ ownerId
├ ownerName
├ createdAt
├ updatedAt

cells
└ documentId
└ row_col
└ value
```

Realtime sync is handled via:

```javascript
onSnapshot()
```

---

# Running Locally

```bash
npm install
npm run dev
```

Open:

```
http://localhost:3000
```

---

# Deployment

The project can be deployed on **Vercel**.

---

# Future Improvements

- Formula parser (`=SUM`)
- Presence indicators
- Write-state indicator
- Keyboard navigation
