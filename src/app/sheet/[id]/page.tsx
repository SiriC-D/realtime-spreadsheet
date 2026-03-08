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
  updateDoc,
  serverTimestamp,
} from "firebase/firestore";

import { onAuthStateChanged, User } from "firebase/auth";
import { ArrowLeft, Download } from "lucide-react";

type CellData = {
  value: string;
};

type PresenceUser = {
  name: string;
  color: string;
};

const ROWS = 25;
const COLS = 10;

const columns = Array.from({ length: COLS }, (_, i) =>
  String.fromCharCode(65 + i),
);

function cellId(row: number, col: string) {
  return `${row}_${col}`;
}

function evaluateFormula(
  value: string,
  cells: Record<string, CellData>,
): string {
  if (!value.startsWith("=")) return value;

  try {
    const expr = value.slice(1).toUpperCase();

    const sumMatch = expr.match(/^SUM\(([A-Z]\d+):([A-Z]\d+)\)$/);

    if (sumMatch) {
      const start = sumMatch[1];
      const end = sumMatch[2];

      const startCol = start[0];
      const endCol = end[0];

      const startRow = Number(start.slice(1));
      const endRow = Number(end.slice(1));

      let sum = 0;

      for (let r = startRow; r <= endRow; r++) {
        for (let c = startCol.charCodeAt(0); c <= endCol.charCodeAt(0); c++) {
          const id = `${r}_${String.fromCharCode(c)}`;
          const val = Number(evaluateFormula(cells[id]?.value ?? "0", cells));
          sum += val;
        }
      }

      return String(sum);
    }

    const replaced = expr.replace(/[A-Z]\d+/g, (ref) => {
      const col = ref[0];
      const row = ref.slice(1);
      const id = `${row}_${col}`;
      return evaluateFormula(cells[id]?.value ?? "0", cells);
    });

    return String(Function(`"use strict";return (${replaced})`)());
  } catch {
    return "#ERR";
  }
}

export default function SheetPage() {
  const params = useParams();
  const sheetId = params.id as string;

  const [user, setUser] = useState<User | null>(null);
  const [cells, setCells] = useState<Record<string, CellData>>({});
  const [users, setUsers] = useState<PresenceUser[]>([]);
  const [title, setTitle] = useState("Untitled Spreadsheet");
  const [editingTitle, setEditingTitle] = useState(false);
  const [activeCell, setActiveCell] = useState<string | null>(null);

  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved">(
    "idle",
  );

  // auth
  useEffect(() => {
    return onAuthStateChanged(auth, setUser);
  }, []);

  // load title
  useEffect(() => {
    getDoc(doc(db, "documents", sheetId)).then((snap) => {
      if (snap.exists()) {
        setTitle(snap.data().title ?? "Untitled Spreadsheet");
      }
    });
  }, [sheetId]);

  // realtime cells
  useEffect(() => {
    if (!sheetId) return;

    return onSnapshot(collection(db, "cells", sheetId, "data"), (snap) => {
      const updated: Record<string, CellData> = {};

      snap.docs.forEach((d) => {
        updated[d.id] = d.data() as CellData;
      });

      setCells(updated);
    });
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
      (snap) => {
        const active: PresenceUser[] = [];
        snap.docs.forEach((d) => active.push(d.data() as PresenceUser));
        setUsers(active);
      },
    );

    return () => {
      deleteDoc(presenceRef);
      unsub();
    };
  }, [user, sheetId]);

  const updateCell = async (id: string, value: string) => {
    setSaveState("saving");

    await setDoc(doc(db, "cells", sheetId, "data", id), {
      value,
    });

    await updateDoc(doc(db, "documents", sheetId), {
      updatedAt: serverTimestamp(),
    });

    setSaveState("saved");

    setTimeout(() => setSaveState("idle"), 1000);
  };

  const saveTitle = async () => {
    setEditingTitle(false);

    await setDoc(
      doc(db, "documents", sheetId),
      {
        title,
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );
  };

  // ⭐ CSV EXPORT
  const downloadCSV = () => {
    let csv = "," + columns.join(",") + "\n";

    for (let r = 1; r <= ROWS; r++) {
      const row: string[] = [String(r)];

      for (const c of columns) {
        const id = cellId(r, c);
        const raw = cells[id]?.value ?? "";
        const display = evaluateFormula(raw, cells);

        row.push(display);
      }

      csv += row.join(",") + "\n";
    }

    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);

    const a = document.createElement("a");
    a.href = url;
    a.download = `${title}.csv`;
    a.click();

    URL.revokeObjectURL(url);
  };

  return (
    <main className="p-6 bg-gray-50 min-h-screen">
      <Link href="/" className="flex items-center gap-2 text-sm mb-4">
        <ArrowLeft size={16} /> Back
      </Link>

      {/* header */}
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-4">
          {editingTitle ? (
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              onBlur={saveTitle}
              onKeyDown={(e) => {
                if (e.key === "Enter") saveTitle();
              }}
              className="border px-2 py-1 rounded"
              autoFocus
            />
          ) : (
            <h1
              onClick={() => setEditingTitle(true)}
              className="text-xl font-semibold cursor-text"
            >
              {title}
            </h1>
          )}

          {saveState === "saving" && (
            <span className="text-yellow-600 text-sm">Saving...</span>
          )}

          {saveState === "saved" && (
            <span className="text-green-600 text-sm">Saved</span>
          )}
        </div>

        {/* Download Button */}
        <button
          onClick={downloadCSV}
          className="flex items-center gap-2 border px-3 py-1 rounded hover:bg-gray-100 text-sm"
        >
          <Download size={14} />
          Download CSV
        </button>
      </div>

      {/* presence */}
      <div className="flex gap-2 mb-6">
        {users.map((u, i) => (
          <span
            key={i}
            className="px-2 py-1 rounded text-xs text-white"
            style={{ background: u.color }}
          >
            {u.name}
          </span>
        ))}
      </div>

      {/* grid */}
      <div className="overflow-auto bg-white border">
        <table className="border-collapse">
          <thead>
            <tr>
              <th className="w-10 border bg-gray-100"></th>
              {columns.map((c) => (
                <th key={c} className="border px-4 py-2 bg-gray-100 text-sm">
                  {c}
                </th>
              ))}
            </tr>
          </thead>

          <tbody>
            {Array.from({ length: ROWS }, (_, r) => {
              const row = r + 1;

              return (
                <tr key={row}>
                  <td className="border text-center bg-gray-100 text-sm">
                    {row}
                  </td>

                  {columns.map((col) => {
                    const id = cellId(row, col);
                    const raw = cells[id]?.value ?? "";
                    const display = evaluateFormula(raw, cells);

                    return (
                      <td
                        key={id}
                        className={`border ${
                          activeCell === id ? "ring-2 ring-blue-500" : ""
                        }`}
                      >
                        <input
                          value={activeCell === id ? raw : display}
                          onFocus={() => setActiveCell(id)}
                          onBlur={() => setActiveCell(null)}
                          onChange={(e) => updateCell(id, e.target.value)}
                          className="w-full px-2 py-1 outline-none"
                        />
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </main>
  );
}
