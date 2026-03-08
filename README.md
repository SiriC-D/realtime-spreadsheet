# Realtime Collaborative Spreadsheet

A lightweight **real-time collaborative spreadsheet** inspired by Google Sheets.
Built with **Next.js, Firebase, and Firestore realtime listeners**, allowing multiple users to edit the same document simultaneously.

This project was developed as part of the **Trademarkia Frontend Engineering Assignment**.

---

# Live Demo

**Live App**

[https://realtime-spreadsheet-eight.vercel.app](https://realtime-spreadsheet-eight.vercel.app)

**GitHub Repository**

[https://github.com/SiriC-D/realtime-spreadsheet](https://github.com/SiriC-D/realtime-spreadsheet)

---

# Tech Stack

* **Next.js (App Router)**
* **TypeScript**
* **Tailwind CSS**
* **Firebase Firestore (Realtime Database)**
* **Firebase Authentication (Google Sign-In)**
* **Vercel Deployment**

---

# Features

## 1. Document Dashboard

Users can manage spreadsheets from a central dashboard.

Features:

* Create new spreadsheets
* Rename spreadsheets
* Delete spreadsheets
* Search spreadsheets
* Shows **created time and last modified time**
* Realtime updates from Firestore

---

## 2. Spreadsheet Editor

A minimal spreadsheet interface with:

* Grid layout with **rows and columns**
* Editable cells
* Formula support
* Realtime collaboration

Example formulas supported:

```
=A1+B1
=A1*B1
=SUM(A1:A5)
```

Formulas are evaluated client-side.

---

## 3. Real-Time Synchronization

All spreadsheet changes sync instantly across users.

Implemented using:

```
Firestore onSnapshot()
```

When one user edits a cell, all connected clients update immediately.

---

## 4. Presence Indicators

Users editing the same spreadsheet can see who else is present.

Each user is displayed with:

* display name
* color tag

Presence data is stored in:

```
presence/{sheetId}/users
```

---

## 5. Authentication

Users sign in using **Google Authentication**.

Handled through:

```
Firebase Auth
GoogleAuthProvider
```

User identity is used to:

* associate document ownership
* display active collaborators

---

# Architecture

Firestore data structure:

```
documents
 └ documentId
     ├ title
     ├ ownerId
     ├ ownerName
     ├ createdAt
     └ updatedAt

cells
 └ documentId
     └ data
         └ row_col
             └ value

presence
 └ sheetId
     └ users
         └ userId
             ├ name
             └ color
```

---

# Real-Time Data Flow

```
Client edits cell
      ↓
Firestore update
      ↓
onSnapshot() listener triggers
      ↓
All connected clients re-render
```

This enables **collaborative editing across sessions and devices**.

---

# Running Locally

Clone the repository:

```
git clone https://github.com/SiriC-D/realtime-spreadsheet
```

Install dependencies:

```
npm install
```

Create a `.env.local` file:

```
NEXT_PUBLIC_FIREBASE_API_KEY=...
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=...
NEXT_PUBLIC_FIREBASE_PROJECT_ID=...
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=...
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=...
NEXT_PUBLIC_FIREBASE_APP_ID=...
```

Run the development server:

```
npm run dev
```

Open:

```
http://localhost:3000
```

---

# Deployment

The application is deployed using **Vercel**.

Deployment steps:

1. Push code to GitHub
2. Import project in Vercel
3. Add Firebase environment variables
4. Deploy

---

# Possible Improvements

Future improvements could include:

* Column/row resizing
* Rich cell formatting
* Keyboard navigation
* Conflict resolution strategies
* Export to CSV
* Drag-to-reorder columns
* Optimized formula parser

---

# Author

**Siri Chandana**

[GitHub Profile](https://github.com/SiriC-D)

---
