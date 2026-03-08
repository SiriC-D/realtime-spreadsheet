"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Github } from "lucide-react";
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

import { Trash2, Plus, Search, LogOut, Pencil } from "lucide-react";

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
      <main className="h-screen flex flex-col items-center justify-center gap-6 bg-gray-50">
        <h1 className="text-4xl font-bold tracking-tight">
          Realtime Spreadsheet
        </h1>

        <p className="text-gray-600 text-sm">
          A collaborative spreadsheet built with Next.js and Firebase
        </p>

        <button
          onClick={handleLogin}
          className="px-6 py-3 rounded-lg bg-black text-white hover:bg-gray-800"
        >
          Sign in with Google
        </button>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-gray-50">
      <div className="flex items-center justify-between border-b px-8 py-4 bg-white">
        <h1 className="font-semibold text-lg">Realtime Sheets</h1>

        <div className="flex items-center gap-3">
          {user.photoURL && (
            <img
              src={user.photoURL}
              alt="profile"
              className="w-8 h-8 rounded-full"
            />
          )}

          <span className="text-sm text-gray-700">{user.displayName}</span>

          <button
            onClick={() => signOut(auth)}
            className="flex items-center gap-1 text-sm text-gray-600"
          >
            <LogOut size={16} />
            Logout
          </button>
        </div>
      </div>

      <div className="max-w-3xl mx-auto px-6 py-10">
        <div className="flex items-center justify-between mb-6">
          <button
            onClick={handleCreate}
            className="flex items-center gap-2 bg-black text-white px-4 py-2 rounded-lg"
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
                  className="text-gray-500"
                >
                  <Pencil size={16} />
                </button>

                <button
                  onClick={() => handleDelete(docItem.id)}
                  className="text-red-500"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
