"use client";

import multiavatar from "@multiavatar/multiavatar/esm";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { FaArrowLeft, FaLock, FaUserEdit } from "react-icons/fa";
import {
  changePasswordAction,
  getProfileAction,
  updateProfileAction,
} from "~/actions/profile";
import {
  setPendingNotification,
  useNotifications,
} from "~/components/providers/NotificationProvider";

type Profile = { id: string; username: string; email: string };

export default function SettingsPage() {
  const router = useRouter();
  const { success: notifySuccess, error: notifyError } = useNotifications();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [username, setUsername] = useState("");
  const [picture, setPicture] = useState<string | null>(null);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  useEffect(() => {
    const token = sessionStorage.getItem("token");
    if (!token || !sessionStorage.getItem("userId")) {
      setPendingNotification("warning", "Please log in to continue.");
      router.replace("/");
      return;
    }

    let active = true;
    setPicture(sessionStorage.getItem("profilePicture"));
    getProfileAction(token)
      .then((result) => {
        if (!active) return;
        if (result.success) {
          setProfile(result.data);
          setUsername(result.data.username);
          sessionStorage.setItem("username", result.data.username);
        } else {
          setError(result.error);
        }
      })
      .catch((loadError: unknown) => {
        console.error("Failed to load profile", loadError);
        if (active) setError("Could not load your profile. Please try again.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [router]);

  const saveProfile = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const token = sessionStorage.getItem("token");
    if (!token) {
      notifyError("Your session has expired. Please log in again.");
      return;
    }
    setSavingProfile(true);
    try {
      const result = await updateProfileAction(token, { username });
      if (!result.success) {
        notifyError(result.error);
        return;
      }
      setProfile(result.data);
      setUsername(result.data.username);
      sessionStorage.setItem("username", result.data.username);
      notifySuccess("Profile updated.");
    } catch (saveError) {
      console.error("Failed to save profile", saveError);
      notifyError("Could not save your profile. Please try again.");
    } finally {
      setSavingProfile(false);
    }
  };

  const savePassword = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (newPassword !== confirmPassword) {
      notifyError("New passwords do not match.");
      return;
    }
    const token = sessionStorage.getItem("token");
    if (!token) {
      notifyError("Your session has expired. Please log in again.");
      return;
    }
    setSavingPassword(true);
    try {
      const result = await changePasswordAction(token, {
        currentPassword,
        newPassword,
      });
      if (!result.success) {
        notifyError(result.error);
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      notifySuccess("Password changed successfully.");
    } catch (saveError) {
      console.error("Failed to change password", saveError);
      notifyError("Could not change your password. Please try again.");
    } finally {
      setSavingPassword(false);
    }
  };

  const logOut = () => {
    ["token", "userId", "username", "profilePicture", "email"].forEach((key) =>
      sessionStorage.removeItem(key),
    );
    setPendingNotification("warning", "Please log in to continue.");
    router.replace("/");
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
          <div className="settings-intro">
            <div>
              <p className="settings-eyebrow">YOUR WORKSPACE</p>
              <h1>Profile settings</h1>
              <p>Make your account feel like yours.</p>
            </div>
            {profile &&
              (picture ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={picture}
                  alt=""
                  className="settings-avatar"
                  referrerPolicy="no-referrer"
                  onError={() => setPicture(null)}
                />
              ) : (
                <svg
                  className="settings-avatar"
                  aria-hidden="true"
                  dangerouslySetInnerHTML={{
                    __html: multiavatar(profile.username),
                  }}
                />
              ))}
          </div>
          {loading ? (
            <p className="text-base">Loading your profile...</p>
          ) : error ? (
            <div role="alert" className="settings-error">
              <p>{error}</p>
              <button
                type="button"
                className="box bg-amber-100 px-4"
                onClick={logOut}
              >
                Log out and sign in
              </button>
            </div>
          ) : profile ? (
            <div className="settings-sections">
              <section className="box note-card settings-card">
                <h2>
                  <FaUserEdit aria-hidden="true" /> Account details
                </h2>
                <p className="settings-description">
                  Your username appears across your tasks and connections.
                </p>
                <form onSubmit={saveProfile} className="settings-form">
                  <label htmlFor="settings-username">Username</label>
                  <input
                    id="settings-username"
                    value={username}
                    onChange={(event) => setUsername(event.target.value)}
                    maxLength={50}
                    required
                    autoComplete="username"
                  />
                  <label htmlFor="settings-email">Email address</label>
                  <input
                    id="settings-email"
                    value={profile.email}
                    readOnly
                    aria-describedby="email-help"
                  />
                  <p id="email-help" className="settings-help">
                    Your email is used to link your sign-in and cannot be
                    changed here.
                  </p>
                  <button
                    type="submit"
                    className="box settings-button"
                    disabled={
                      savingProfile || username.trim() === profile.username
                    }
                  >
                    {savingProfile ? "Saving..." : "Save profile"}
                  </button>
                </form>
              </section>
              <section className="box note-card settings-card">
                <h2>
                  <FaLock aria-hidden="true" /> Password
                </h2>
                <p className="settings-description">
                  Update the password you use to sign in to Task.Me.
                </p>
                <form onSubmit={savePassword} className="settings-form">
                  <label htmlFor="current-password">Current password</label>
                  <input
                    id="current-password"
                    type="password"
                    value={currentPassword}
                    onChange={(event) => setCurrentPassword(event.target.value)}
                    required
                    autoComplete="current-password"
                  />
                  <label htmlFor="new-password">New password</label>
                  <input
                    id="new-password"
                    type="password"
                    value={newPassword}
                    onChange={(event) => setNewPassword(event.target.value)}
                    required
                    minLength={8}
                    autoComplete="new-password"
                  />
                  <label htmlFor="confirm-password">Confirm new password</label>
                  <input
                    id="confirm-password"
                    type="password"
                    value={confirmPassword}
                    onChange={(event) => setConfirmPassword(event.target.value)}
                    required
                    minLength={8}
                    autoComplete="new-password"
                  />
                  <p className="settings-help">
                    Use at least 8 characters. Accounts created with Google
                    continue to sign in with Google.
                  </p>
                  <button
                    type="submit"
                    className="box settings-button"
                    disabled={savingPassword}
                  >
                    {savingPassword ? "Updating..." : "Update password"}
                  </button>
                </form>
              </section>
            </div>
          ) : null}
        </div>
      </div>
    </main>
  );
}
