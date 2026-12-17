"use client";

import Link from "next/link";
import Script from "next/script";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { FaArrowLeft } from "react-icons/fa";
import {
  changePasswordAction,
  getProfileAction,
  linkGoogleAccountAction,
  updateProfileAction,
} from "~/actions/profile";
import { env } from "~/env";
import {
  setPendingNotification,
  useNotifications,
} from "~/components/providers/NotificationProvider";

type Profile = {
  id: string;
  username: string;
  email: string;
  googleLinked: boolean;
};

export default function ProfilePage() {
  const router = useRouter();
  const { success: notifySuccess, error: notifyError } = useNotifications();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [username, setUsername] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [googleReady, setGoogleReady] = useState(false);
  const [syncingGoogle, setSyncingGoogle] = useState(false);
  const googleButton = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const token = sessionStorage.getItem("token");
    if (!token || !sessionStorage.getItem("userId")) {
      setPendingNotification("warning", "Please log in to continue.");
      router.replace("/");
      return;
    }
    let active = true;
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

  useEffect(() => {
    if (
      !googleReady ||
      loading ||
      !profile ||
      profile.googleLinked ||
      syncingGoogle ||
      !googleButton.current
    )
      return;
    const google = window.google?.accounts?.id;
    if (!google) {
      notifyError("Google sign-in is not available right now.");
      return;
    }
    google.initialize({
      client_id: env.NEXT_PUBLIC_GOOGLE_CLIENT_ID,
      callback: ({ credential }) => {
        const token = sessionStorage.getItem("token");
        if (!token) {
          notifyError("Your session has expired. Please log in again.");
          return;
        }
        setSyncingGoogle(true);
        void linkGoogleAccountAction(token, credential)
          .then((result) => {
            if (!result.success) {
              notifyError(result.error);
              return;
            }
            setProfile((current) =>
              current ? { ...current, googleLinked: true } : current,
            );
            notifySuccess("Google account synced.");
          })
          .catch((syncError: unknown) => {
            console.error("Failed to sync Google account", syncError);
            notifyError(
              "Could not sync your Google account. Please try again.",
            );
          })
          .finally(() => setSyncingGoogle(false));
      },
    });
    googleButton.current.replaceChildren();
    google.renderButton(googleButton.current, {
      theme: "outline",
      size: "large",
      text: "continue_with",
    });
  }, [googleReady, loading, profile, syncingGoogle, notifyError, notifySuccess]);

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
      setProfile((current) => ({
        ...result.data,
        googleLinked: result.data.googleLinked || !!current?.googleLinked,
      }));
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
      <Script
        src="https://accounts.google.com/gsi/client"
        onReady={() => setGoogleReady(true)}
        onError={() => notifyError("Google sign-in could not be loaded.")}
      />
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
          <h1 className="settings-title">Profile</h1>
          {loading ? (
            <p className="text-base">Loading your profile...</p>
          ) : error ? (
            <div role="alert" className="text-base">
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
            <div className="settings-content">
              <section>
                <h2 className="settings-section-title">Account details</h2>
                <form onSubmit={saveProfile} className="settings-form">
                  <label htmlFor="profile-username">Username</label>
                  <input
                    id="profile-username"
                    value={username}
                    onChange={(event) => setUsername(event.target.value)}
                    maxLength={50}
                    required
                    autoComplete="username"
                  />
                  <label htmlFor="profile-email">Email</label>
                  <input id="profile-email" value={profile.email} readOnly />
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
                <div className="google-sync">
                  <p>
                    {profile.googleLinked
                      ? "Google account synced"
                      : "Google account not synced"}
                  </p>
                  {!profile.googleLinked &&
                    (syncingGoogle ? (
                      <p>Syncing...</p>
                    ) : (
                      <>
                        <p>Sync Google account</p>
                        <div ref={googleButton} />
                      </>
                    ))}
                  {!profile.googleLinked && (
                    <p className="text-xs">
                      Use the Google account matching your email.
                    </p>
                  )}
                </div>
              </section>
              <section>
                <h2 className="settings-section-title">Password</h2>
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
                  <p className="text-xs">
                    A current Task.Me password is required.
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
