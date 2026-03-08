"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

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
} from "firebase/firestore";

import { Trash2 } from "lucide-react";

import { auth, db } from "@/lib/firebase";

type DocumentType = {
  id: string;
  title: string;
  ownerId: string;
  ownerName: string;
  createdAt?: Timestamp | number;
  updatedAt?: Timestamp | number;
};

export default function Home() {
  const [user, setUser] = useState<User | null>(null);
  const [documents, setDocuments] = useState<DocumentType[]>([]);

  const provider = new GoogleAuthProvider();

  // ---------------- LOGIN ----------------

  const handleLogin = async () => {
    await signInWithPopup(auth, provider);
  };

  // ---------------- AUTH LISTENER ----------------

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (u) => {
      setUser(u);
    });

    return () => unsubscribe();
  }, []);

  // ---------------- REALTIME DOCUMENT LIST ----------------

  useEffect(() => {
    const q = query(collection(db, "documents"), orderBy("createdAt", "desc"));

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const docs: DocumentType[] = snapshot.docs.map((docItem) => ({
        id: docItem.id,
        ...(docItem.data() as Omit<DocumentType, "id">),
      }));

      setDocuments(docs);
    });

    return () => unsubscribe();
  }, []);

  // ---------------- CREATE DOCUMENT ----------------

  const createDocument = async () => {
    if (!user) return;

    const newDoc = await addDoc(collection(db, "documents"), {
      title: "Untitled Spreadsheet",
      ownerId: user.uid,
      ownerName: user.displayName ?? "Anonymous",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // automatically open it
    window.location.href = `/sheet/${newDoc.id}`;
  };

  // ---------------- DELETE DOCUMENT ----------------

  const deleteDocument = async (e: React.MouseEvent, id: string) => {
    e.preventDefault();
    e.stopPropagation();

    const confirmDelete = confirm("Delete this spreadsheet?");
    if (!confirmDelete) return;

    await deleteDoc(doc(db, "documents", id));
  };

  // ---------------- TIME FORMAT FIX ----------------

  const formatTime = (value: Timestamp | number | undefined) => {
    if (!value) return "Just now";

    if (typeof value === "number") {
      return new Date(value).toLocaleString();
    }

    if ((value as Timestamp).toDate) {
      return (value as Timestamp).toDate().toLocaleString();
    }

    return "Just now";
  };

  // ---------------- LOGIN PAGE ----------------

  if (!user) {
    return (
      <main className="flex flex-col items-center justify-center h-screen bg-black text-white gap-6">
        <h1 className="text-4xl font-bold">Realtime Spreadsheet</h1>

        <p className="text-gray-400">
          Collaborative spreadsheet built with Next.js + Firebase
        </p>

        <button
          onClick={handleLogin}
          className="bg-white text-black px-6 py-3 rounded-lg font-semibold"
        >
          Sign in with Google
        </button>
      </main>
    );
  }

  // ---------------- DASHBOARD ----------------

  return (
    <main className="p-10 bg-black text-white min-h-screen">
      {/* Header */}

      <div className="flex justify-between items-center mb-10">
        <h1 className="text-3xl font-bold">Realtime Spreadsheet</h1>

        <div className="flex items-center gap-4">
          <span className="text-gray-400">{user.displayName}</span>

          <button
            onClick={() => signOut(auth)}
            className="bg-red-500 px-5 py-2 rounded-lg"
          >
            Logout
          </button>
        </div>
      </div>

      {/* Create Spreadsheet */}

      <button
        onClick={createDocument}
        className="bg-green-500 px-6 py-3 rounded-lg font-semibold"
      >
        + Create Spreadsheet
      </button>

      {/* Document List */}

      <div className="mt-10 space-y-4">
        {documents.map((docItem) => (
          <Link key={docItem.id} href={`/sheet/${docItem.id}`}>
            <div className="p-4 bg-gray-900 rounded-lg border border-gray-700 hover:bg-gray-800 cursor-pointer transition flex justify-between items-center">
              <div>
                <h2 className="text-lg font-semibold">{docItem.title}</h2>

                <p className="text-sm text-gray-400">
                  Owner: {docItem.ownerName}
                </p>

                <p className="text-xs text-gray-500">
                  Last modified: {formatTime(docItem.updatedAt)}
                </p>
              </div>

              <button
                onClick={(e) => deleteDocument(e, docItem.id)}
                className="text-red-400 hover:text-red-600"
              >
                <Trash2 size={20} />
              </button>
            </div>
          </Link>
        ))}
      </div>
    </main>
  );
}
