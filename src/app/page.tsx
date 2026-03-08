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

import { auth, db } from "@/lib/firebase";

type DocumentType = {
  id: string;
  title: string;
  ownerId: string;
  ownerName: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
};

export default function Home() {
  const [user, setUser] = useState<User | null>(null);
  const [documents, setDocuments] = useState<DocumentType[]>([]);

  const provider = new GoogleAuthProvider();

  const handleLogin = async () => {
    await signInWithPopup(auth, provider);
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (u) => {
      setUser(u);
    });

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    const q = query(collection(db, "documents"), orderBy("createdAt", "desc"));

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const docs: DocumentType[] = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...(doc.data() as Omit<DocumentType, "id">),
      }));

      setDocuments(docs);
    });

    return () => unsubscribe();
  }, []);

  const createDocument = async () => {
    if (!user) return;

    await addDoc(collection(db, "documents"), {
      title: "Untitled Spreadsheet",
      ownerId: user.uid,
      ownerName: user.displayName ?? "Anonymous",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  };

  const deleteDocument = async (id: string) => {
    if (!confirm("Delete this spreadsheet?")) return;

    await deleteDoc(doc(db, "documents", id));
  };

  // ---------- Landing Page ----------
  if (!user) {
    return (
      <main className="flex flex-col items-center justify-center min-h-screen bg-black text-white text-center px-6">
        <h1 className="text-5xl font-bold mb-6">
          Realtime Collaborative Spreadsheet
        </h1>

        <p className="text-gray-400 max-w-lg mb-12">
          A lightweight Google Sheets–style editor with realtime collaboration,
          formulas, and presence built using Next.js and Firebase.
        </p>

        <button
          onClick={handleLogin}
          className="bg-white text-black px-7 py-3 rounded-lg font-semibold hover:bg-gray-200 transition"
        >
          Sign in with Google
        </button>
      </main>
    );
  }

  // ---------- Dashboard ----------
  return (
    <main className="min-h-screen bg-black text-white px-10 py-8">
      <div className="flex justify-between items-center mb-12">
        <div>
          <h1 className="text-3xl font-bold">
            Realtime Collaborative Spreadsheet
          </h1>
          <p className="text-gray-400 text-sm mt-1">
            Your documents update in realtime
          </p>
        </div>

        <div className="flex items-center gap-4">
          {user.photoURL && (
            <img
              src={user.photoURL}
              alt="avatar"
              className="w-9 h-9 rounded-full"
            />
          )}

          <span className="text-sm text-gray-300">
            {user.displayName ?? "User"}
          </span>

          <button
            onClick={() => signOut(auth)}
            className="bg-red-500 px-4 py-2 rounded-lg hover:bg-red-600 transition text-sm"
          >
            Logout
          </button>
        </div>
      </div>

      <div className="mb-10">
        <button
          onClick={createDocument}
          className="bg-green-500 px-6 py-3 rounded-lg font-semibold hover:bg-green-600 transition"
        >
          + New Spreadsheet
        </button>
      </div>

      {documents.length === 0 ? (
        <div className="text-center text-gray-500 mt-24">
          <p className="text-lg">No spreadsheets yet</p>
          <p className="text-sm mt-2">
            Create your first spreadsheet to start collaborating
          </p>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6 max-w-6xl">
          {documents.map((docItem) => (
            <Link key={docItem.id} href={`/sheet/${docItem.id}`}>
              <div className="p-5 bg-gray-900 border border-gray-700 rounded-lg hover:bg-gray-800 transition cursor-pointer">
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-8 h-8 bg-green-500 rounded flex items-center justify-center text-black font-bold">
                    S
                  </div>

                  <h2 className="font-semibold text-lg">{docItem.title}</h2>
                </div>

                <p className="text-sm text-gray-400">
                  Owner: {docItem.ownerName}
                </p>

                <p className="text-xs text-gray-500 mt-2">
                  Last modified:{" "}
                  {docItem.updatedAt
                    ? docItem.updatedAt.toDate().toLocaleString()
                    : "Just now"}
                </p>

                <button
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    deleteDocument(docItem.id);
                  }}
                  className="text-red-400 text-xs mt-3 hover:text-red-500"
                >
                  Delete
                </button>
              </div>
            </Link>
          ))}
        </div>
      )}
    </main>
  );
}
