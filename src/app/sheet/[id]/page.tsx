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
  getDoc,
} from "firebase/firestore";

import { onAuthStateChanged } from "firebase/auth";

export default function SheetPage() {
  const params = useParams();
  const sheetId = params.id as string;

  const [user, setUser] = useState<any>(null);
  const [cells, setCells] = useState<Record<string, string>>({});
  const [users, setUsers] = useState<any[]>([]);
  const [title, setTitle] = useState("Untitled Spreadsheet");

  const [editingCell, setEditingCell] = useState<string | null>(null);
  const [activeCell, setActiveCell] = useState<string | null>(null);

  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved">(
    "idle",
  );

  const rows = 20;
  const cols = 10;

  const columns = Array.from({ length: cols }, (_, i) =>
    String.fromCharCode(65 + i),
  );

  // ---------------- AUTH ----------------

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => setUser(u));
    return () => unsub();
  }, []);

  // ---------------- LOAD TITLE ----------------

  useEffect(() => {
    const loadTitle = async () => {
      const docRef = doc(db, "documents", sheetId);
      const snap = await getDoc(docRef);

      if (snap.exists()) {
        setTitle(snap.data().title ?? "Untitled Spreadsheet");
      }
    };

    loadTitle();
  }, [sheetId]);

  // ---------------- SAVE TITLE ----------------

  const updateTitle = async (value: string) => {
    setTitle(value);

    await setDoc(
      doc(db, "documents", sheetId),
      {
        title: value,
        updatedAt: Date.now(),
      },
      { merge: true },
    );
  };

  // ---------------- FORMULA ENGINE ----------------

  const getCellValue = (ref: string) => {
    const match = ref.match(/^([A-Z])(\d+)$/);
    if (!match) return 0;

    const col = match[1];
    const row = match[2];

    const id = `${row}_${col}`;
    const value = cells[id];

    if (!value) return 0;

    const num = Number(value);
    return isNaN(num) ? 0 : num;
  };

  const evaluateFormula = (value: string) => {
    if (!value.startsWith("=")) return value;

    try {
      const formula = value.slice(1);

      if (formula.startsWith("SUM(")) {
        const range = formula.match(/SUM\((.*):(.*)\)/);

        if (!range) return value;

        const start = range[1];
        const end = range[2];

        const startRow = Number(start.match(/\d+/)?.[0]);
        const endRow = Number(end.match(/\d+/)?.[0]);
        const col = start.match(/[A-Z]/)?.[0];

        let sum = 0;

        for (let r = startRow; r <= endRow; r++) {
          sum += getCellValue(`${col}${r}`);
        }

        return sum.toString();
      }

      const expr = formula.replace(/[A-Z]\d+/g, (ref) =>
        getCellValue(ref).toString(),
      );

      const result = eval(expr);

      return result.toString();
    } catch {
      return value;
    }
  };

  // ---------------- REALTIME CELLS ----------------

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

  // ---------------- PRESENCE ----------------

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

  // ---------------- UPDATE CELL ----------------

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

  // ---------------- UI ----------------

  return (
    <main className="p-10 bg-black text-white min-h-screen">
      <Link href="/" className="text-blue-400">
        ← Back to Dashboard
      </Link>

      {/* Title */}
      <div className="flex items-center gap-4 mt-4 mb-4">
        <input
          className="text-2xl font-bold bg-transparent border-b border-gray-600 outline-none"
          value={title}
          onChange={(e) => updateTitle(e.target.value)}
        />

        {saveState === "saving" && (
          <span className="text-yellow-400 text-sm">Saving...</span>
        )}

        {saveState === "saved" && (
          <span className="text-green-400 text-sm">Saved ✓</span>
        )}
      </div>

      {/* Presence */}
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

      {/* Spreadsheet */}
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
                  const rawValue = cells[id] || "";

                  const displayValue =
                    editingCell === id ? rawValue : evaluateFormula(rawValue);

                  return (
                    <td key={id} className="border border-gray-700">
                      <input
                        className={`w-full px-2 py-1 outline-none ${
                          activeCell === id
                            ? "bg-gray-800 border border-blue-500"
                            : "bg-black"
                        }`}
                        value={displayValue}
                        onFocus={() => {
                          setEditingCell(id);
                          setActiveCell(id);
                        }}
                        onBlur={() => {
                          setEditingCell(null);
                          setActiveCell(null);
                        }}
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
