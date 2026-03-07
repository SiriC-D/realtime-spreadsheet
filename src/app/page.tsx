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

  // Google Login
  const handleLogin = async () => {
    await signInWithPopup(auth, provider);
  };

  // Listen to auth state
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (u) => {
      setUser(u);
    });

    return () => unsubscribe();
  }, []);

  // Realtime Firestore documents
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

  // Create Spreadsheet
  const createDocument = async () => {
    if (!user) return;

    try {
      await addDoc(collection(db, "documents"), {
        title: "Untitled Spreadsheet",
        ownerId: user.uid,
        ownerName: user.displayName ?? "Anonymous",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      console.error("Firestore error:", err);
    }
  };

  // If user not logged in
  if (!user) {
    return (
      <main className="flex h-screen items-center justify-center bg-black text-white">
        <button
          onClick={handleLogin}
          className="bg-white text-black px-6 py-3 rounded-lg font-semibold"
        >
          Sign in with Google
        </button>
      </main>
    );
  }

  return (
    <main className="p-10 bg-black text-white min-h-screen">
      {/* Header */}
      <div className="flex justify-between items-center mb-10">
        <h1 className="text-2xl font-semibold">
          Welcome {user.displayName ?? "User"}
        </h1>

        <button
          onClick={() => signOut(auth)}
          className="bg-red-500 px-5 py-2 rounded-lg"
        >
          Logout
        </button>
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
        {documents.map((doc) => (
          <Link key={doc.id} href={`/sheet/${doc.id}`}>
            <div className="p-4 bg-gray-900 rounded-lg border border-gray-700 hover:bg-gray-800 cursor-pointer transition">
              <h2 className="text-lg font-semibold">{doc.title}</h2>

              <p className="text-sm text-gray-400">Owner: {doc.ownerName}</p>

              <p className="text-xs text-gray-500">
                Last modified:{" "}
                {doc.updatedAt
                  ? doc.updatedAt.toDate().toLocaleString()
                  : "Just now"}
              </p>
            </div>
          </Link>
        ))}
      </div>
    </main>
  );
}
