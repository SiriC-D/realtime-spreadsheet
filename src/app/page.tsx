"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Github,
  Trash2,
  Plus,
  Search,
  LogOut,
  Pencil,
  Star,
  Copy,
  MoreVertical,
  LayoutGrid,
  List as ListIcon,
  Moon,
  Sun,
  ArrowUpDown,
  Check,
} from "lucide-react";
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
  ownerId?: string;
  starred?: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
};

type SortKey = "updated" | "created" | "name";
type ViewMode = "grid" | "list";
type TabKey = "all" | "starred" | "mine";
type ToastKind = "success" | "error" | "info";
type Toast = { id: number; message: string; kind: ToastKind };

const ACCENTS = ["#3457d5", "#16a34a", "#f59e0b", "#db2777", "#7c3aed", "#0ea5e9"];

function accentFor(id: string) {
  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    hash = (hash << 5) - hash + id.charCodeAt(i);
    hash |= 0;
  }
  return ACCENTS[Math.abs(hash) % ACCENTS.length];
}

function formatRelative(t?: Timestamp) {
  if (!t) return "Just now";
  const date = t.toDate();
  const diffMs = Date.now() - date.getTime();
  const diffSec = Math.round(diffMs / 1000);
  const diffMin = Math.round(diffSec / 60);
  const diffHr = Math.round(diffMin / 60);
  const diffDay = Math.round(diffHr / 24);
  if (diffSec < 10) return "Just now";
  if (diffSec < 60) return `${diffSec}s ago`;
  if (diffMin < 60) return `${diffMin}m ago`;
  if (diffHr < 24) return `${diffHr}h ago`;
  if (diffDay < 7) return `${diffDay}d ago`;
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function GridMark({
  color = "var(--accent)",
  size = 20,
}: {
  color?: string;
  size?: number;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
    >
      <rect x="1" y="1" width="8" height="8" rx="1.5" fill={color} />
      <rect
        x="11"
        y="1"
        width="8"
        height="8"
        rx="1.5"
        fill={color}
        opacity="0.35"
      />
      <rect
        x="1"
        y="11"
        width="8"
        height="8"
        rx="1.5"
        fill={color}
        opacity="0.35"
      />
      <rect
        x="11"
        y="11"
        width="8"
        height="8"
        rx="1.5"
        fill={color}
        opacity="0.35"
      />
    </svg>
  );
}

export default function Home() {
  const [user, setUser] = useState<User | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [documents, setDocuments] = useState<DocumentType[]>([]);
  const [docsLoaded, setDocsLoaded] = useState(false);
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState<TabKey>("all");
  const [sortKey, setSortKey] = useState<SortKey>("updated");
  const [sortMenuOpen, setSortMenuOpen] = useState(false);
  const [view, setView] = useState<ViewMode>("grid");
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState("");
  const [menuOpenId, setMenuOpenId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const toastIdRef = useRef(0);
  const provider = new GoogleAuthProvider();

  // --- theme -------------------------------------------------------------
  useEffect(() => {
    const current = document.documentElement.getAttribute("data-theme");
    setTheme(current === "dark" ? "dark" : "light");
  }, []);

  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    document.documentElement.setAttribute("data-theme", next);
    try {
      localStorage.setItem("theme", next);
    } catch {}
  };

  // --- toasts --------------------------------------------------------------
  const pushToast = useCallback(
    (message: string, kind: ToastKind = "success") => {
      const id = ++toastIdRef.current;
      setToasts((t) => [...t, { id, message, kind }]);
      setTimeout(
        () => setToasts((t) => t.filter((toast) => toast.id !== id)),
        3200,
      );
    },
    [],
  );

  // --- auth ----------------------------------------------------------------
  useEffect(() => {
    return onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthChecked(true);
    });
  }, []);

  // --- documents -------------------------------------------------------------
  useEffect(() => {
    const q = query(collection(db, "documents"), orderBy("createdAt", "desc"));
    return onSnapshot(q, (snap) => {
      const docs: DocumentType[] = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<DocumentType, "id">),
      }));
      setDocuments(docs);
      setDocsLoaded(true);
    });
  }, []);

  // --- keyboard shortcuts ----------------------------------------------------
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      const isTyping = tag === "INPUT" || tag === "TEXTAREA";
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchInputRef.current?.focus();
        return;
      }
      if (!isTyping && e.key === "/") {
        e.preventDefault();
        searchInputRef.current?.focus();
        return;
      }
      if (!isTyping && e.key.toLowerCase() === "n" && user) {
        e.preventDefault();
        handleCreate();
        return;
      }
      if (e.key === "Escape") {
        setMenuOpenId(null);
        setSortMenuOpen(false);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const handleLogin = async () => {
    try {
      await signInWithPopup(auth, provider);
    } catch {
      pushToast("Sign in failed. Please try again.", "error");
    }
  };

  const handleCreate = async () => {
    if (!user || creating) return;
    setCreating(true);
    try {
      const newDoc = await addDoc(collection(db, "documents"), {
        title: "Untitled Spreadsheet",
        ownerName: user.displayName ?? "Anonymous",
        ownerId: user.uid,
        starred: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      window.location.href = `/sheet/${newDoc.id}`;
    } catch {
      pushToast("Couldn't create the spreadsheet.", "error");
      setCreating(false);
    }
  };

  const handleDuplicate = async (docItem: DocumentType) => {
    if (!user) return;
    try {
      await addDoc(collection(db, "documents"), {
        title: `${docItem.title} (copy)`,
        ownerName: user.displayName ?? "Anonymous",
        ownerId: user.uid,
        starred: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      pushToast(`Duplicated "${docItem.title}"`);
    } catch {
      pushToast("Couldn't duplicate the spreadsheet.", "error");
    }
    setMenuOpenId(null);
  };

  const handleDelete = async (docItem: DocumentType) => {
    const confirmDelete = confirm(
      `Delete "${docItem.title}"? This can't be undone.`,
    );
    if (!confirmDelete) return;
    try {
      await deleteDoc(doc(db, "documents", docItem.id));
      pushToast("Spreadsheet deleted");
    } catch {
      pushToast("Couldn't delete the spreadsheet.", "error");
    }
    setMenuOpenId(null);
  };

  const handleToggleStar = async (docItem: DocumentType) => {
    try {
      await updateDoc(doc(db, "documents", docItem.id), {
        starred: !docItem.starred,
      });
    } catch {
      pushToast("Couldn't update favorite.", "error");
    }
  };

  const startRename = (docItem: DocumentType) => {
    setEditingId(docItem.id);
    setEditingTitle(docItem.title);
    setMenuOpenId(null);
  };

  const saveRename = async (id: string) => {
    const title = editingTitle.trim();
    setEditingId(null);
    if (!title) return;
    try {
      await updateDoc(doc(db, "documents", id), {
        title,
        updatedAt: serverTimestamp(),
      });
    } catch {
      pushToast("Couldn't rename the spreadsheet.", "error");
    }
  };

  // --- derived list -----------------------------------------------------
  const filtered = useMemo(() => {
    let list = documents.filter((d) =>
      d.title.toLowerCase().includes(search.toLowerCase()),
    );
    if (tab === "starred") list = list.filter((d) => d.starred);
    if (tab === "mine") list = list.filter((d) => d.ownerId === user?.uid);

    const byName = (a: DocumentType, b: DocumentType) =>
      a.title.localeCompare(b.title);
    const byUpdated = (a: DocumentType, b: DocumentType) =>
      (b.updatedAt?.toMillis() ?? 0) - (a.updatedAt?.toMillis() ?? 0);
    const byCreated = (a: DocumentType, b: DocumentType) =>
      (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0);

    const sorted = [...list].sort(
      sortKey === "name"
        ? byName
        : sortKey === "created"
          ? byCreated
          : byUpdated,
    );

    // Starred items float to the top within "All"
    if (tab === "all") {
      sorted.sort((a, b) => Number(!!b.starred) - Number(!!a.starred));
    }
    return sorted;
  }, [documents, search, tab, sortKey, user]);

  const starredCount = useMemo(
    () => documents.filter((d) => d.starred).length,
    [documents],
  );
  const mineCount = useMemo(
    () => documents.filter((d) => d.ownerId === user?.uid).length,
    [documents, user],
  );

  const sortLabel: Record<SortKey, string> = {
    updated: "Last edited",
    created: "Date created",
    name: "Name (A–Z)",
  };

  // ---------------------------------------------------------------------
  // Auth gate
  // ---------------------------------------------------------------------
  if (!authChecked) {
    return (
      <main
        className="h-screen flex items-center justify-center"
        style={{ background: "var(--bg)" }}
      >
        <GridMark size={28} />
      </main>
    );
  }

  if (!user) {
    return (
      <main
        className="h-screen flex flex-col items-center justify-center grid-paper relative overflow-hidden"
        style={{ background: "var(--bg)", color: "var(--ink)" }}
      >
        <button
          onClick={toggleTheme}
          aria-label="Toggle theme"
          className="absolute top-6 right-6 p-2 rounded-full border transition-colors"
          style={{
            borderColor: "var(--border)",
            background: "var(--surface)",
          }}
        >
          {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
        </button>

        <div className="flex flex-col items-center max-w-sm w-full px-6 text-center anim-fade-slide-up">
          <div
            className="mb-6 p-3 rounded-2xl border"
            style={{
              borderColor: "var(--border)",
              background: "var(--surface)",
              boxShadow: "var(--shadow-sm)",
            }}
          >
            <GridMark size={26} />
          </div>

          <h1 className="text-5xl font-black tracking-tight mb-6 leading-[1.1]">
            Realtime <br />
            <span style={{ color: "var(--accent)" }}>Spreadsheet</span>
          </h1>

          <p
            className="text-lg leading-relaxed mb-10 max-w-[300px]"
            style={{ color: "var(--muted)" }}
          >
            Every cell, live. A lightweight collaborative spreadsheet built with
            <span
              className="font-semibold italic"
              style={{ color: "var(--ink)" }}
            >
              {" "}
              Next.js
            </span>{" "}
            and
            <span
              className="font-semibold italic"
              style={{ color: "var(--ink)" }}
            >
              {" "}
              Firebase
            </span>
            .
          </p>

          <button
            onClick={handleLogin}
            className="group relative w-full flex items-center justify-center gap-3 px-6 py-4 rounded-2xl font-bold transition-all hover:ring-4 active:scale-[0.96]"
            style={{
              background: "var(--ink)",
              color: "var(--bg)",
            }}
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

          <div className="mt-8 grid grid-cols-3 gap-3 w-full text-left">
            {[
              ["Live sync", "See edits the instant they happen"],
              ["Formulas", "=SUM, =A1+B1, and more"],
              ["Free", "No install, just a browser"],
            ].map(([title, sub]) => (
              <div
                key={title}
                className="rounded-xl border p-3"
                style={{
                  borderColor: "var(--border)",
                  background: "var(--surface)",
                }}
              >
                <p className="text-xs font-bold">{title}</p>
                <p
                  className="text-[11px] mt-1"
                  style={{ color: "var(--muted)" }}
                >
                  {sub}
                </p>
              </div>
            ))}
          </div>

          <footer className="mt-16 w-full flex flex-col items-center gap-4">
            <div
              className="h-px w-8"
              style={{ background: "var(--border)" }}
            />
            <div
              className="flex items-center gap-6 text-[10px] uppercase tracking-[0.2em] font-bold"
              style={{ color: "var(--muted)" }}
            >
              <span className="cursor-default">Built by Siri Chandana</span>
              <a
                href="https://github.com/SiriC-D/realtime-spreadsheet"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1.5 hover:opacity-70 transition-opacity"
              >
                <Github size={12} />
                GitHub
              </a>
            </div>
          </footer>
        </div>
      </main>
    );
  }

  return (
    <main
      className="min-h-screen flex flex-col"
      style={{ background: "var(--bg)", color: "var(--ink)" }}
    >
      {/* top bar */}
      <div
        className="flex items-center justify-between border-b px-6 sm:px-8 py-4 sticky top-0 z-20 backdrop-blur"
        style={{
          borderColor: "var(--border)",
          background: "color-mix(in srgb, var(--surface) 88%, transparent)",
        }}
      >
        <div className="flex items-center gap-2.5">
          <GridMark size={20} />
          <h1 className="font-bold text-lg tracking-tight">Realtime Sheets</h1>
        </div>
        <div className="flex items-center gap-2 sm:gap-3">
          <button
            onClick={toggleTheme}
            aria-label="Toggle theme"
            className="p-2 rounded-full border transition-colors"
            style={{ borderColor: "var(--border)" }}
          >
            {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
          </button>
          {user.photoURL ? (
            <img
              src={user.photoURL}
              alt="profile"
              className="w-8 h-8 rounded-full"
              referrerPolicy="no-referrer"
            />
          ) : (
            <div
              className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-semibold"
              style={{
                background: "var(--accent-soft)",
                color: "var(--accent)",
              }}
            >
              {user.displayName?.[0] ?? "?"}
            </div>
          )}
          <span
            className="text-sm hidden sm:inline"
            style={{ color: "var(--ink)" }}
          >
            {user.displayName}
          </span>
          <button
            onClick={() => signOut(auth)}
            className="flex items-center gap-1 text-sm transition-colors hover:opacity-70"
            style={{ color: "var(--muted)" }}
          >
            <LogOut size={16} />
            <span className="hidden sm:inline">Logout</span>
          </button>
        </div>
      </div>

      {/* dashboard */}
      <div className="max-w-4xl w-full mx-auto px-6 py-8 flex-1">
        {/* actions row */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 mb-5">
          <button
            onClick={handleCreate}
            disabled={creating}
            className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg font-medium transition-all active:scale-[0.97] disabled:opacity-60"
            style={{
              background: "var(--accent)",
              color: "var(--accent-ink)",
            }}
          >
            <Plus size={16} />
            {creating ? "Creating…" : "New Spreadsheet"}
          </button>

          <div
            className="flex items-center gap-2 border px-3 py-2 rounded-lg flex-1"
            style={{
              borderColor: "var(--border)",
              background: "var(--surface)",
            }}
          >
            <Search size={16} style={{ color: "var(--muted)" }} />
            <input
              ref={searchInputRef}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search spreadsheets…"
              className="outline-none text-sm bg-transparent flex-1"
            />
            <kbd
              className="hidden sm:inline text-[10px] font-mono-ui px-1.5 py-0.5 rounded border"
              style={{
                borderColor: "var(--border)",
                color: "var(--muted)",
              }}
            >
              /
            </kbd>
          </div>

          <div className="flex items-center gap-2">
            {/* sort */}
            <div className="relative">
              <button
                onClick={() => setSortMenuOpen((v) => !v)}
                className="flex items-center gap-1.5 text-sm border px-3 py-2 rounded-lg"
                style={{
                  borderColor: "var(--border)",
                  background: "var(--surface)",
                }}
              >
                <ArrowUpDown size={14} />
                <span className="hidden sm:inline">{sortLabel[sortKey]}</span>
              </button>
              {sortMenuOpen && (
                <div
                  className="absolute right-0 mt-1.5 w-44 rounded-lg border shadow-lg overflow-hidden z-30 anim-pop-in"
                  style={{
                    borderColor: "var(--border)",
                    background: "var(--surface)",
                    boxShadow: "var(--shadow-md)",
                  }}
                >
                  {(Object.keys(sortLabel) as SortKey[]).map((key) => (
                    <button
                      key={key}
                      onClick={() => {
                        setSortKey(key);
                        setSortMenuOpen(false);
                      }}
                      className="w-full flex items-center justify-between px-3 py-2 text-sm text-left"
                      style={{
                        background:
                          sortKey === key
                            ? "var(--surface-hover)"
                            : "transparent",
                      }}
                    >
                      {sortLabel[key]}
                      {sortKey === key && (
                        <Check size={14} style={{ color: "var(--accent)" }} />
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* view toggle */}
            <div
              className="flex items-center border rounded-lg overflow-hidden"
              style={{ borderColor: "var(--border)" }}
            >
              <button
                onClick={() => setView("grid")}
                aria-label="Grid view"
                className="p-2"
                style={{
                  background:
                    view === "grid"
                      ? "var(--surface-hover)"
                      : "var(--surface)",
                }}
              >
                <LayoutGrid size={16} />
              </button>
              <button
                onClick={() => setView("list")}
                aria-label="List view"
                className="p-2"
                style={{
                  background:
                    view === "list"
                      ? "var(--surface-hover)"
                      : "var(--surface)",
                }}
              >
                <ListIcon size={16} />
              </button>
            </div>
          </div>
        </div>

        {/* tabs */}
        <div
          className="flex items-center gap-1 mb-6 border-b"
          style={{ borderColor: "var(--border)" }}
        >
          {(
            [
              ["all", "All", documents.length],
              ["starred", "Starred", starredCount],
              ["mine", "Mine", mineCount],
            ] as [TabKey, string, number][]
          ).map(([key, label, count]) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              className="px-3 py-2 text-sm font-medium border-b-2 -mb-px transition-colors"
              style={{
                borderColor: tab === key ? "var(--accent)" : "transparent",
                color: tab === key ? "var(--ink)" : "var(--muted)",
              }}
            >
              {label}{" "}
              <span className="text-xs" style={{ color: "var(--muted)" }}>
                {count}
              </span>
            </button>
          ))}
        </div>

        {/* content */}
        {!docsLoaded ? (
          <SkeletonList view={view} />
        ) : filtered.length === 0 ? (
          <EmptyState
            hasQuery={!!search || tab !== "all"}
            onCreate={handleCreate}
            onClear={() => {
              setSearch("");
              setTab("all");
            }}
          />
        ) : view === "grid" ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {filtered.map((d, i) => (
              <DocCard
                key={d.id}
                docItem={d}
                index={i}
                isEditing={editingId === d.id}
                editingTitle={editingTitle}
                setEditingTitle={setEditingTitle}
                onSaveRename={saveRename}
                onStartRename={startRename}
                onCancelRename={() => setEditingId(null)}
                menuOpen={menuOpenId === d.id}
                onToggleMenu={() =>
                  setMenuOpenId(menuOpenId === d.id ? null : d.id)
                }
                onCloseMenu={() => setMenuOpenId(null)}
                onDelete={() => handleDelete(d)}
                onDuplicate={() => handleDuplicate(d)}
                onToggleStar={() => handleToggleStar(d)}
              />
            ))}
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {filtered.map((d, i) => (
              <DocRow
                key={d.id}
                docItem={d}
                index={i}
                isEditing={editingId === d.id}
                editingTitle={editingTitle}
                setEditingTitle={setEditingTitle}
                onSaveRename={saveRename}
                onStartRename={startRename}
                onCancelRename={() => setEditingId(null)}
                menuOpen={menuOpenId === d.id}
                onToggleMenu={() =>
                  setMenuOpenId(menuOpenId === d.id ? null : d.id)
                }
                onCloseMenu={() => setMenuOpenId(null)}
                onDelete={() => handleDelete(d)}
                onDuplicate={() => handleDuplicate(d)}
                onToggleStar={() => handleToggleStar(d)}
              />
            ))}
          </div>
        )}
      </div>

      {/* footer */}
      <footer
        className="flex justify-center items-center gap-2 text-xs pb-6"
        style={{ color: "var(--muted)" }}
      >
        <span>Built by Siri Chandana</span>
        <a
          href="https://github.com/SiriC-D/realtime-spreadsheet"
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-1 hover:opacity-70 transition-opacity"
        >
          <Github size={14} />
          GitHub
        </a>
      </footer>

      {/* toasts */}
      <div className="fixed bottom-5 right-5 flex flex-col gap-2 z-50">
        {toasts.map((t) => (
          <div
            key={t.id}
            className="anim-toast-in flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm shadow-lg border"
            style={{
              background: "var(--surface)",
              borderColor: "var(--border)",
              color: t.kind === "error" ? "var(--danger)" : "var(--ink)",
              boxShadow: "var(--shadow-md)",
            }}
          >
            {t.message}
          </div>
        ))}
      </div>
    </main>
  );
}

// ---------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------

function SkeletonList({ view }: { view: ViewMode }) {
  const items = Array.from({ length: 4 });
  if (view === "list") {
    return (
      <div className="flex flex-col gap-2">
        {items.map((_, i) => (
          <div
            key={i}
            className="h-16 rounded-lg skeleton border"
            style={{ borderColor: "var(--border)" }}
          />
        ))}
      </div>
    );
  }
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      {items.map((_, i) => (
        <div
          key={i}
          className="h-32 rounded-xl skeleton border"
          style={{ borderColor: "var(--border)" }}
        />
      ))}
    </div>
  );
}

function EmptyState({
  hasQuery,
  onCreate,
  onClear,
}: {
  hasQuery: boolean;
  onCreate: () => void;
  onClear: () => void;
}) {
  return (
    <div
      className="flex flex-col items-center justify-center text-center rounded-2xl border py-16 px-6 anim-fade-in"
      style={{
        borderColor: "var(--border)",
        background: "var(--surface)",
      }}
    >
      <div
        className="mb-4 p-3 rounded-xl"
        style={{ background: "var(--accent-soft)" }}
      >
        <GridMark size={22} />
      </div>
      {hasQuery ? (
        <>
          <p className="font-semibold mb-1">No spreadsheets match</p>
          <p className="text-sm mb-5" style={{ color: "var(--muted)" }}>
            Try a different search, or clear your filters.
          </p>
          <button
            onClick={onClear}
            className="text-sm px-4 py-2 rounded-lg border"
            style={{ borderColor: "var(--border)" }}
          >
            Clear filters
          </button>
        </>
      ) : (
        <>
          <p className="font-semibold mb-1">No spreadsheets yet</p>
          <p className="text-sm mb-5" style={{ color: "var(--muted)" }}>
            Create your first one to start working — live, with anyone.
          </p>
          <button
            onClick={onCreate}
            className="flex items-center gap-2 text-sm px-4 py-2.5 rounded-lg font-medium"
            style={{
              background: "var(--accent)",
              color: "var(--accent-ink)",
            }}
          >
            <Plus size={16} />
            New Spreadsheet
          </button>
        </>
      )}
    </div>
  );
}

type CardProps = {
  docItem: DocumentType;
  index: number;
  isEditing: boolean;
  editingTitle: string;
  setEditingTitle: (v: string) => void;
  onSaveRename: (id: string) => void;
  onStartRename: (d: DocumentType) => void;
  onCancelRename: () => void;
  menuOpen: boolean;
  onToggleMenu: () => void;
  onCloseMenu: () => void;
  onDelete: () => void;
  onDuplicate: () => void;
  onToggleStar: () => void;
};

function ActionMenu({
  menuOpen,
  onToggleMenu,
  onCloseMenu,
  onRename,
  onDuplicate,
  onDelete,
}: {
  menuOpen: boolean;
  onToggleMenu: () => void;
  onCloseMenu: () => void;
  onRename: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
}) {
  return (
    <div className="relative">
      <button
        onClick={(e) => {
          e.preventDefault();
          onToggleMenu();
        }}
        className="p-1.5 rounded-md transition-colors"
        style={{ color: "var(--muted)" }}
        aria-label="More actions"
      >
        <MoreVertical size={16} />
      </button>
      {menuOpen && (
        <>
          <div className="fixed inset-0 z-30" onClick={onCloseMenu} />
          <div
            className="absolute right-0 mt-1 w-40 rounded-lg border shadow-lg overflow-hidden z-40 anim-pop-in text-sm"
            style={{
              borderColor: "var(--border)",
              background: "var(--surface)",
              boxShadow: "var(--shadow-md)",
            }}
          >
            <button
              onClick={(e) => {
                e.preventDefault();
                onRename();
              }}
              className="w-full flex items-center gap-2 px-3 py-2 text-left hover:opacity-80"
            >
              <Pencil size={14} /> Rename
            </button>
            <button
              onClick={(e) => {
                e.preventDefault();
                onDuplicate();
              }}
              className="w-full flex items-center gap-2 px-3 py-2 text-left hover:opacity-80"
            >
              <Copy size={14} /> Duplicate
            </button>
            <button
              onClick={(e) => {
                e.preventDefault();
                onDelete();
              }}
              className="w-full flex items-center gap-2 px-3 py-2 text-left"
              style={{ color: "var(--danger)" }}
            >
              <Trash2 size={14} /> Delete
            </button>
          </div>
        </>
      )}
    </div>
  );
}

function DocCard({
  docItem,
  index,
  isEditing,
  editingTitle,
  setEditingTitle,
  onSaveRename,
  onStartRename,
  onCancelRename,
  menuOpen,
  onToggleMenu,
  onCloseMenu,
  onDelete,
  onDuplicate,
  onToggleStar,
}: CardProps) {
  const accent = accentFor(docItem.id);
  return (
    <div
      className="group relative rounded-xl border overflow-hidden transition-all hover:-translate-y-0.5 anim-fade-slide-up"
      style={{
        borderColor: "var(--border)",
        background: "var(--surface)",
        boxShadow: "var(--shadow-sm)",
        animationDelay: `${Math.min(index, 8) * 40}ms`,
      }}
    >
      <div className="h-1.5 w-full" style={{ background: accent }} />
      <Link href={`/sheet/${docItem.id}`} className="block p-4 pb-3">
        <div className="flex items-start justify-between gap-2 mb-3">
          <div
            className="w-8 h-8 rounded-md flex items-center justify-center shrink-0"
            style={{ background: `${accent}1A` }}
          >
            <GridMark size={14} color={accent} />
          </div>
          <span
            className="text-[10px] font-mono-ui px-1.5 py-0.5 rounded"
            style={{
              color: "var(--muted)",
              border: "1px solid var(--border)",
            }}
          >
            {docItem.id.slice(0, 4).toUpperCase()}
          </span>
        </div>
        {isEditing ? (
          <input
            value={editingTitle}
            onChange={(e) => setEditingTitle(e.target.value)}
            onClick={(e) => e.preventDefault()}
            onBlur={() => onSaveRename(docItem.id)}
            onKeyDown={(e) => {
              if (e.key === "Enter") onSaveRename(docItem.id);
              if (e.key === "Escape") onCancelRename();
            }}
            className="w-full border px-2 py-1 rounded text-sm font-medium bg-transparent"
            style={{ borderColor: "var(--accent)" }}
            autoFocus
          />
        ) : (
          <p className="font-semibold text-sm leading-snug line-clamp-2">
            {docItem.title}
          </p>
        )}
        <p className="text-xs mt-2" style={{ color: "var(--muted)" }}>
          {docItem.ownerName} · {formatRelative(docItem.updatedAt)}
        </p>
      </Link>
      <div
        className="flex items-center justify-between px-4 py-2 border-t"
        style={{ borderColor: "var(--border)" }}
      >
        <button
          onClick={onToggleStar}
          aria-label={docItem.starred ? "Unstar" : "Star"}
          className="p-1 rounded-md"
        >
          <Star
            size={16}
            fill={docItem.starred ? "#f59e0b" : "none"}
            color={docItem.starred ? "#f59e0b" : "var(--muted)"}
          />
        </button>
        <ActionMenu
          menuOpen={menuOpen}
          onToggleMenu={onToggleMenu}
          onCloseMenu={onCloseMenu}
          onRename={() => onStartRename(docItem)}
          onDuplicate={onDuplicate}
          onDelete={onDelete}
        />
      </div>
    </div>
  );
}

function DocRow({
  docItem,
  index,
  isEditing,
  editingTitle,
  setEditingTitle,
  onSaveRename,
  onStartRename,
  onCancelRename,
  menuOpen,
  onToggleMenu,
  onCloseMenu,
  onDelete,
  onDuplicate,
  onToggleStar,
}: CardProps) {
  const accent = accentFor(docItem.id);
  return (
    <div
      className="group flex items-center gap-3 p-3 rounded-lg border transition-colors anim-fade-slide-up"
      style={{
        borderColor: "var(--border)",
        background: "var(--surface)",
        animationDelay: `${Math.min(index, 10) * 30}ms`,
      }}
    >
      <div
        className="w-8 h-8 rounded-md flex items-center justify-center shrink-0"
        style={{ background: `${accent}1A` }}
      >
        <GridMark size={14} color={accent} />
      </div>
      <div className="flex-1 min-w-0">
        {isEditing ? (
          <input
            value={editingTitle}
            onChange={(e) => setEditingTitle(e.target.value)}
            onBlur={() => onSaveRename(docItem.id)}
            onKeyDown={(e) => {
              if (e.key === "Enter") onSaveRename(docItem.id);
              if (e.key === "Escape") onCancelRename();
            }}
            className="border px-2 py-1 rounded text-sm w-full max-w-xs bg-transparent"
            style={{ borderColor: "var(--accent)" }}
            autoFocus
          />
        ) : (
          <Link
            href={`/sheet/${docItem.id}`}
            className="font-medium text-sm hover:underline truncate block"
          >
            {docItem.title}
          </Link>
        )}
        <p
          className="text-xs mt-0.5 truncate"
          style={{ color: "var(--muted)" }}
        >
          {docItem.ownerName} · Updated {formatRelative(docItem.updatedAt)}
        </p>
      </div>
      <button
        onClick={onToggleStar}
        aria-label={docItem.starred ? "Unstar" : "Star"}
        className="p-1 rounded-md shrink-0"
      >
        <Star
          size={16}
          fill={docItem.starred ? "#f59e0b" : "none"}
          color={docItem.starred ? "#f59e0b" : "var(--muted)"}
        />
      </button>
      <div className="shrink-0">
        <ActionMenu
          menuOpen={menuOpen}
          onToggleMenu={onToggleMenu}
          onCloseMenu={onCloseMenu}
          onRename={() => onStartRename(docItem)}
          onDuplicate={onDuplicate}
          onDelete={onDelete}
        />
      </div>
    </div>
  );
}
