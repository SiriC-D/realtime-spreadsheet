"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";

import {
  collection,
  doc,
  getDoc,
  setDoc,
  onSnapshot,
} from "firebase/firestore";

import { db } from "@/lib/firebase";

const ROWS = 20;
const COLS = 10;

const getColumnLetter = (index: number) => String.fromCharCode(65 + index);

export default function SpreadsheetPage() {
  const params = useParams();
  const id = params.id as string;

  const [cells, setCells] = useState<Record<string, string>>({});
  const [title, setTitle] = useState("Untitled Spreadsheet");

  // Fetch spreadsheet metadata
  useEffect(() => {
    const fetchDoc = async () => {
      const snap = await getDoc(doc(db, "documents", id));

      if (snap.exists()) {
        setTitle(snap.data().title);
      }
    };

    fetchDoc();
  }, [id]);

  // Realtime cells listener
  useEffect(() => {
    const cellsRef = collection(db, "documents", id, "cells");

    const unsubscribe = onSnapshot(cellsRef, (snapshot) => {
      const data: Record<string, string> = {};

      snapshot.forEach((doc) => {
        data[doc.id] = doc.data().value;
      });

      setCells(data);
    });

    return () => unsubscribe();
  }, [id]);

  // Update cell
  const updateCell = async (cellId: string, value: string) => {
    await setDoc(
      doc(db, "documents", id, "cells", cellId),
      { value },
      { merge: true },
    );
  };

  return (
    <main className="p-10 bg-black text-white min-h-screen">
      {/* Navigation */}
      <Link href="/" className="text-blue-400 underline mb-4 block">
        ← Back to Dashboard
      </Link>

      {/* Title */}
      <h1 className="text-2xl font-bold mb-6">{title}</h1>

      {/* Spreadsheet Grid */}
      <div className="overflow-auto border border-gray-700">
        <table className="border-collapse">
          <thead>
            <tr>
              <th className="w-12 h-10 border border-gray-700"></th>

              {Array.from({ length: COLS }).map((_, col) => (
                <th
                  key={col}
                  className="w-32 h-10 border border-gray-700 bg-gray-900"
                >
                  {getColumnLetter(col)}
                </th>
              ))}
            </tr>
          </thead>

          <tbody>
            {Array.from({ length: ROWS }).map((_, row) => (
              <tr key={row}>
                <td className="border border-gray-700 bg-gray-900 text-center">
                  {row + 1}
                </td>

                {Array.from({ length: COLS }).map((_, col) => {
                  const cellId = `${row}_${col}`;

                  return (
                    <td key={cellId} className="border border-gray-700">
                      <input
                        className="w-full h-10 bg-black outline-none px-2"
                        value={cells[cellId] || ""}
                        onChange={(e) => updateCell(cellId, e.target.value)}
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
