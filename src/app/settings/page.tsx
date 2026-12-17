"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { FaArrowLeft } from "react-icons/fa";
import {
  setPendingNotification,
  useNotifications,
} from "~/components/providers/NotificationProvider";

type View = "tasks" | "accountability" | "inbox";

export default function SettingsPage() {
  const router = useRouter();
  const { success: notifySuccess, error: notifyError } = useNotifications();
  const [userId, setUserId] = useState("");
  const [view, setView] = useState<View>("tasks");

  useEffect(() => {
    const currentUserId = sessionStorage.getItem("userId");
    if (!currentUserId || !sessionStorage.getItem("token")) {
      setPendingNotification("warning", "Please log in to continue.");
      router.replace("/");
      return;
    }
    setUserId(currentUserId);
    try {
      const saved = localStorage.getItem(`taskme:defaultView:${currentUserId}`);
      if (saved === "tasks" || saved === "accountability" || saved === "inbox")
        setView(saved);
    } catch (error) {
      console.error("Failed to load workspace settings", error);
      notifyError("Could not load settings from this browser.");
    }
  }, [router, notifyError]);

  const save = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!userId) return;
    try {
      localStorage.setItem(`taskme:defaultView:${userId}`, view);
      notifySuccess("Settings saved.");
    } catch (error) {
      console.error("Failed to save workspace settings", error);
      notifyError("Could not save settings in this browser.");
    }
  };

  return (
    <main className="flex min-h-screen flex-col items-center justify-center">
      <div className="notepad notepad-workspace settings-notepad">
        <header className="top settings-header">
          <Link href="/tasks" className="settings-back">
            <FaArrowLeft aria-hidden="true" /> Back to tasks
          </Link>
          <span className="text-xl text-gray-300">
            Task.Me<span className="text-xs">beta</span>
          </span>
        </header>
        <div className="paper settings-paper">
          <h1 className="settings-title">Settings</h1>
          {userId && (
            <div className="settings-content">
              <section>
                <h2 className="settings-section-title">Workspace</h2>
                <form onSubmit={save} className="settings-form">
                  <label htmlFor="default-view">Open workspace on</label>
                  <select
                    id="default-view"
                    value={view}
                    onChange={(event) => {
                      const selected = event.target.value;
                      if (
                        selected === "tasks" ||
                        selected === "accountability" ||
                        selected === "inbox"
                      )
                        setView(selected);
                    }}
                  >
                    <option value="tasks">Tasks</option>
                    <option value="accountability">Accountability</option>
                    <option value="inbox">Inbox</option>
                  </select>
                  <p className="text-xs">Saved in this browser.</p>
                  <button type="submit" className="box settings-button">
                    Save settings
                  </button>
                </form>
              </section>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
