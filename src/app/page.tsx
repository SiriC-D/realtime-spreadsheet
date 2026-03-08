"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Github, Trash2, Plus, Search, LogOut, Pencil } from "lucide-react";

import {
  signInWithPopup,
  GoogleAuthProvider,
  onAuthStateChanged,
  signOut,
  User,
} from "firebase/auth";

import {
  collection,
  addDoc,
  serverTimestamp,
  onSnapshot,
  query,
  orderBy,
  Timestamp,
  deleteDoc,
  doc,
  updateDoc,
} from "firebase/firestore";

import { auth, db } from "@/lib/firebase";

type DocumentType = {
  id: string;
  title: string;
  ownerName: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
};

export default function Home() {
  const [user, setUser] = useState<User | null>(null);
  const [documents, setDocuments] = useState<DocumentType[]>([]);
  const [search, setSearch] = useState("");

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState("");

  const provider = new GoogleAuthProvider();

  useEffect(() => {
    return onAuthStateChanged(auth, setUser);
  }, []);

  useEffect(() => {
    const q = query(collection(db, "documents"), orderBy("createdAt", "desc"));

    return onSnapshot(q, (snap) => {
      const docs: DocumentType[] = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<DocumentType, "id">),
      }));

      setDocuments(docs);
    });
  }, []);

  const handleLogin = async () => {
    await signInWithPopup(auth, provider);
  };

  const handleCreate = async () => {
    if (!user) return;

    const newDoc = await addDoc(collection(db, "documents"), {
      title: "Untitled Spreadsheet",
      ownerName: user.displayName ?? "Anonymous",
      ownerId: user.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    window.location.href = `/sheet/${newDoc.id}`;
  };

  const handleDelete = async (id: string) => {
    const confirmDelete = confirm(
      "Are you sure you want to delete this spreadsheet?",
    );

    if (!confirmDelete) return;

    await deleteDoc(doc(db, "documents", id));
  };

  const startRename = (docItem: DocumentType) => {
    setEditingId(docItem.id);
    setEditingTitle(docItem.title);
  };

  const saveRename = async (id: string) => {
    const title = editingTitle.trim();

    if (!title) {
      setEditingId(null);
      return;
    }

    await updateDoc(doc(db, "documents", id), {
      title,
      updatedAt: serverTimestamp(),
    });

    setEditingId(null);
  };

  const filtered = documents.filter((d) =>
    d.title.toLowerCase().includes(search.toLowerCase()),
  );

  const formatTime = (t?: Timestamp) => {
    if (!t) return "Just now";
    return t.toDate().toLocaleString();
  };

  if (!user) {
    return (
      <main className="h-screen flex flex-col items-center justify-center bg-[radial-gradient(#e5e7eb_1px,transparent_1px)] [background-size:24px_24px] bg-white text-slate-900">
        <div className="flex flex-col items-center max-w-sm w-full px-6 text-center animate-in fade-in slide-in-from-bottom-8 duration-1000">
          <h1 className="text-5xl font-black tracking-tighter text-slate-900 mb-4">
            Realtime <br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-slate-900 via-slate-700 to-slate-500">
              Spreadsheet
            </span>
          </h1>

          <p className="text-slate-500 text-lg leading-relaxed mb-10 max-w-[280px]">
            A lightweight collaborative spreadsheet built with
            <span className="text-slate-800 font-semibold italic">
              {" "}
              Next.js
            </span>{" "}
            and
            <span className="text-slate-800 font-semibold italic">
              {" "}
              Firebase
            </span>
            .
          </p>

          <button
            onClick={handleLogin}
            className="group relative w-full flex items-center justify-center gap-3 px-6 py-4 rounded-2xl bg-slate-900 text-white font-bold transition-all hover:bg-black hover:ring-4 hover:ring-slate-100 active:scale-[0.96]"
          >
            <svg className="w-5 h-5" viewBox="0 0 24 24">
              <path
                fill="currentColor"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="currentColor"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="currentColor"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
              />
              <path
                fill="currentColor"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
              />
            </svg>
            Sign in with Google
          </button>

          {/* Minimalist Footer */}
          <footer className="mt-20 w-full flex flex-col items-center gap-4">
            <div className="h-[1px] w-12 bg-slate-200 mb-4"></div>
            <div className="flex items-center gap-6 text-[11px] uppercase tracking-widest font-bold text-slate-400">
              <span className="cursor-default text-slate-400">
                Built by Siri Chandana
              </span>

              <a
                href="https://github.com/SiriC-D/realtime-spreadsheet"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 hover:text-black transition-colors group"
              >
                {/* Lucide GitHub Icon */}
                <Github
                  size={14}
                  className="group-hover:scale-110 transition-transform"
                />
                <span>GitHub</span>
              </a>
            </div>
          </footer>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-gray-50 flex flex-col">
      {/* top bar */}
      <div className="flex items-center justify-between border-b px-8 py-4 bg-white">
        <h1 className="font-semibold text-lg">Realtime Sheets</h1>

        <div className="flex items-center gap-3">
          {user.photoURL ? (
            <img
              src={user.photoURL}
              alt="profile"
              className="w-8 h-8 rounded-full"
            />
          ) : (
            <div className="w-8 h-8 rounded-full bg-gray-300 flex items-center justify-center text-xs">
              {user.displayName?.[0]}
            </div>
          )}

          <span className="text-sm text-gray-700">{user.displayName}</span>

          <button
            onClick={() => signOut(auth)}
            className="flex items-center gap-1 text-sm text-gray-600 hover:text-black"
          >
            <LogOut size={16} />
            Logout
          </button>
        </div>
      </div>

      {/* dashboard */}
      <div className="max-w-3xl mx-auto px-6 py-10 flex-1">
        {/* actions */}
        <div className="flex items-center justify-between mb-6">
          <button
            onClick={handleCreate}
            className="flex items-center gap-2 bg-black text-white px-4 py-2 rounded-lg hover:bg-gray-800"
          >
            <Plus size={16} />
            New Spreadsheet
          </button>

          <div className="flex items-center gap-2 border px-3 py-2 rounded-lg bg-white">
            <Search size={16} />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search..."
              className="outline-none text-sm"
            />
          </div>
        </div>

        {/* documents */}
        <div className="space-y-3">
          {filtered.map((docItem) => (
            <div
              key={docItem.id}
              className="flex items-center justify-between p-4 bg-white border rounded-lg"
            >
              <div>
                {editingId === docItem.id ? (
                  <input
                    value={editingTitle}
                    onChange={(e) => setEditingTitle(e.target.value)}
                    onBlur={() => saveRename(docItem.id)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") saveRename(docItem.id);
                      if (e.key === "Escape") setEditingId(null);
                    }}
                    className="border px-2 py-1 rounded text-sm"
                    autoFocus
                  />
                ) : (
                  <Link
                    href={`/sheet/${docItem.id}`}
                    className="font-medium hover:underline"
                  >
                    {docItem.title}
                  </Link>
                )}

                <p className="text-xs text-gray-500 mt-1">
                  Created: {formatTime(docItem.createdAt)} • Updated:{" "}
                  {formatTime(docItem.updatedAt)}
                </p>
              </div>

              <div className="flex items-center gap-3">
                <button
                  onClick={() => startRename(docItem)}
                  className="text-gray-500 hover:text-black"
                >
                  <Pencil size={16} />
                </button>

                <button
                  onClick={() => handleDelete(docItem.id)}
                  className="text-red-500 hover:text-red-700"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* footer */}
      <footer className="flex justify-center items-center gap-2 text-xs text-gray-500 pb-6">
        <span>Built by Siri Chandana</span>

        <a
          href="https://github.com/SiriC-D/realtime-spreadsheet"
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-1 hover:text-black"
        >
          <Github size={14} />
          GitHub
        </a>
      </footer>
    </main>
  );
}
