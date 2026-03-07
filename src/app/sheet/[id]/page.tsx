"use client";

import { useParams } from "next/navigation";
import { useEffect, useState } from "react";

import { collection, doc, setDoc, onSnapshot } from "firebase/firestore";

import { db } from "@/lib/firebase";

type CellMap = {
  [key: string]: string;
};

export default function SheetPage() {
  const params = useParams();
  const sheetId = params.id as string;

  const [cells, setCells] = useState<CellMap>({});

  // Listen for realtime cell updates
  useEffect(() => {
    const cellsRef = collection(db, "documents", sheetId, "cells");

    const unsubscribe = onSnapshot(cellsRef, (snapshot) => {
      const data: CellMap = {};

      snapshot.docs.forEach((doc) => {
        data[doc.id] = doc.data().value;
      });

      setCells(data);
    });

    return () => unsubscribe();
  }, [sheetId]);

  // Update a cell
  const updateCell = async (cellId: string, value: string) => {
    const cellRef = doc(db, "documents", sheetId, "cells", cellId);

    await setDoc(cellRef, { value }, { merge: true });
  };

  const rows = 20;
  const cols = 10;

  const getCellId = (row: number, col: number) => {
    const letter = String.fromCharCode(65 + col);
    return `${letter}${row + 1}`;
  };

  return (
    <main className="bg-black text-white min-h-screen p-10">
      <h1 className="text-2xl font-semibold mb-6">Spreadsheet {sheetId}</h1>

      <div className="border border-gray-700 rounded-lg overflow-auto">
        <table className="border-collapse w-full text-sm">
          <thead>
            <tr>
              <th className="border border-gray-700 p-2 bg-gray-900"></th>

              {Array.from({ length: cols }).map((_, i) => (
                <th key={i} className="border border-gray-700 p-2 bg-gray-900">
                  {String.fromCharCode(65 + i)}
                </th>
              ))}
            </tr>
          </thead>

          <tbody>
            {Array.from({ length: rows }).map((_, row) => (
              <tr key={row}>
                <td className="border border-gray-700 p-2 bg-gray-900">
                  {row + 1}
                </td>

                {Array.from({ length: cols }).map((_, col) => {
                  const cellId = getCellId(row, col);

                  return (
                    <td
                      key={col}
                      className="border border-gray-700 p-2 h-10"
                      contentEditable
                      suppressContentEditableWarning
                      onBlur={(e) =>
                        updateCell(cellId, e.currentTarget.innerText)
                      }
                    >
                      {cells[cellId] || ""}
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
