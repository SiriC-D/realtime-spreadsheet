"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";

import { auth, db } from "@/lib/firebase";

import {
  doc,
  setDoc,
  deleteDoc,
  onSnapshot,
  collection,
} from "firebase/firestore";

import { onAuthStateChanged } from "firebase/auth";

export default function SheetPage() {
  const params = useParams();
  const sheetId = params.id as string;

  const [user, setUser] = useState<any>(null);
  const [cells, setCells] = useState<Record<string, string>>({});
  const [users, setUsers] = useState<any[]>([]);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved">(
    "idle",
  );

  const rows = 20;
  const cols = 10;

  const columns = Array.from({ length: cols }, (_, i) =>
    String.fromCharCode(65 + i),
  );

  // auth state
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => setUser(u));
    return () => unsub();
  }, []);

  // realtime cells
  useEffect(() => {
    if (!sheetId) return;

    const unsub = onSnapshot(
      collection(db, "cells", sheetId, "data"),
      (snapshot) => {
        const updated: Record<string, string> = {};

        snapshot.docs.forEach((doc) => {
          updated[doc.id] = doc.data().value;
        });

        setCells(updated);
      },
    );

    return () => unsub();
  }, [sheetId]);

  // presence
  useEffect(() => {
    if (!user || !sheetId) return;

    const presenceRef = doc(db, "presence", sheetId, "users", user.uid);

    setDoc(presenceRef, {
      name: user.displayName,
      color: "#4ade80",
    });

    const unsub = onSnapshot(
      collection(db, "presence", sheetId, "users"),
      (snapshot) => {
        const active: any[] = [];

        snapshot.docs.forEach((doc) => {
          active.push(doc.data());
        });

        setUsers(active);
      },
    );

    return () => {
      deleteDoc(presenceRef);
      unsub();
    };
  }, [user, sheetId]);

  // update cell
  const updateCell = async (row: number, col: string, value: string) => {
    const id = `${row}_${col}`;

    setSaveState("saving");

    await setDoc(doc(db, "cells", sheetId, "data", id), {
      value,
    });

    setSaveState("saved");

    setTimeout(() => {
      setSaveState("idle");
    }, 1000);
  };

  return (
    <main className="p-10 bg-black text-white min-h-screen">
      <Link href="/" className="text-blue-400">
        ← Back to Dashboard
      </Link>

      {/* header */}
      <div className="flex items-center gap-4 mt-4 mb-2">
        <h1 className="text-2xl font-bold">Untitled Spreadsheet</h1>

        {saveState === "saving" && (
          <span className="text-yellow-400 text-sm">Saving...</span>
        )}

        {saveState === "saved" && (
          <span className="text-green-400 text-sm">Saved ✓</span>
        )}
      </div>

      {/* presence */}
      <div className="flex gap-2 mb-6">
        {users.map((u, i) => (
          <span
            key={i}
            className="px-3 py-1 rounded-full text-black text-sm"
            style={{ background: u.color }}
          >
            {u.name}
          </span>
        ))}
      </div>

      {/* grid */}
      <div className="overflow-auto">
        <table className="border border-gray-700">
          <thead>
            <tr>
              <th className="w-12"></th>
              {columns.map((c) => (
                <th
                  key={c}
                  className="border border-gray-700 px-6 py-2 bg-gray-900"
                >
                  {c}
                </th>
              ))}
            </tr>
          </thead>

          <tbody>
            {Array.from({ length: rows }, (_, r) => (
              <tr key={r}>
                <td className="border border-gray-700 text-center bg-gray-900">
                  {r + 1}
                </td>

                {columns.map((c) => {
                  const id = `${r + 1}_${c}`;

                  return (
                    <td key={id} className="border border-gray-700">
                      <input
                        className="w-full bg-black px-2 py-1 outline-none"
                        value={cells[id] || ""}
                        onChange={(e) => updateCell(r + 1, c, e.target.value)}
                      />
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
}
