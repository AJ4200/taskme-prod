"use client";

import React, { useEffect } from "react";
import { motion } from "framer-motion";
import { IoLogoGoogle, IoMdLogIn } from "react-icons/io";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { type SubmitHandler, useForm } from "react-hook-form";
import { googleSignInAction, loginAction } from "~/actions/auth";
import { env } from "~/env";
import { setPendingNotification, useNotifications } from "~/components/providers/NotificationProvider";

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: {
          initialize: (options: {
            client_id: string;
            callback: (response: { credential: string }) => void;
          }) => void;
          prompt: () => void;
          renderButton: (
            element: HTMLElement,
            options: { theme: string; size: string; text?: string },
          ) => void;
        };
      };
    };
  }
}

interface LoginForm {
  username: string;
  password: string;
}

export default function LoginPage() {
  const { register, handleSubmit } = useForm<LoginForm>();
  const router = useRouter();
  const { error: notifyError, warning: notifyWarning } = useNotifications();
  const [loading, setLoading] = React.useState(false);
  const [googleLoading, setGoogleLoading] = React.useState(false);
  const [isReady, setIsReady] = React.useState(false);

  useEffect(() => {
    const token = sessionStorage.getItem("token");
    const userId = sessionStorage.getItem("userId");

    if (token && userId) {
      router.replace("/tasks");
      return;
    }

    setIsReady(true);
  }, [router]);

  const handleGoogleCredential = async (credential: string) => {
    setGoogleLoading(true);
    try {
      const result = await googleSignInAction({ credential });
      if (!result.success || !result.user || !result.token) {
        notifyError(result.error ?? "Google sign-in failed.");
        return;
      }

      sessionStorage.setItem("userId", result.user.id);
      sessionStorage.setItem("token", result.token);
      sessionStorage.setItem("username", result.user.username);
      if (result.user.picture) {
        sessionStorage.setItem("profilePicture", result.user.picture);
      } else {
        sessionStorage.removeItem("profilePicture");
      }
      setPendingNotification("success", "Logged in with Google successfully.");
      router.push("/tasks");
    } catch (error) {
      notifyError("Google sign-in failed. Please try again.");
      console.error(error);
    } finally {
      setGoogleLoading(false);
    }
  };

  const onSubmit: SubmitHandler<LoginForm> = async (data) => {
    try {
      setLoading(true);
      const result = await loginAction(data);

      if (result.success && result.user && result.token) {
        sessionStorage.setItem("userId", result.user.id);
        sessionStorage.setItem("token", result.token);
        sessionStorage.setItem("username", result.user.username);
        sessionStorage.removeItem("profilePicture");
        setPendingNotification("success", "Logged in successfully.");
        router.push("/tasks");
      } else {
        const message = result.error ?? "Login failed. Please try again.";
        notifyError(message);
      }
    } catch (error) {
      const message = "Login failed. Please try again.";
      notifyError(message);
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const onGoogleSignIn = async () => {
    if (!window.google?.accounts?.id) {
      notifyError("Google Sign-In is not available right now.");
      return;
    }

    window.google.accounts.id.initialize({
      client_id: env.NEXT_PUBLIC_GOOGLE_CLIENT_ID,
      callback: ({ credential }) => void handleGoogleCredential(credential),
    });
    window.google.accounts.id.prompt();
  };

  if (!isReady) {
    return null;
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center">
      <script src="https://accounts.google.com/gsi/client" async defer />
      <form
        className="notepad relative"
        onSubmit={handleSubmit(onSubmit, (formErrors) => {
          const firstError =
            formErrors.username?.message ?? formErrors.password?.message ?? "Please check the form.";
          notifyWarning(firstError);
        })}
      >
        <div className="top">
          <h1 className="text-center text-4xl text-gray-300">Task.Me---Login</h1>
        </div>
        <div className="paper">
          <p className="mb-4 text-center text-lg font-semibold">
            Welcome back. Pick up right where you left off.
          </p>
          <div className="mb-4 flex flex-col gap-2">
            <div className="flex gap-2">
              <label htmlFor="username" className="text-sm font-semibold">
                Username
              </label>
              <input
                id="username"
                type="text"
                {...register("username", { required: "Username is required" })}
                placeholder="_______"
                autoComplete="username"
              />
            </div>

            <div className="flex gap-2">
              <label htmlFor="password" className="mt-2 text-sm font-semibold">
                Password
              </label>
              <input
                id="password"
                type="password"
                {...register("password", { required: "Password is required" })}
                placeholder="________"
                autoComplete="current-password"
              />
            </div>
            <motion.button
              type="submit"
              className="box relative mx-auto mt-3 flex w-1/2 items-center justify-center bg-gray-700/50 text-2xl"
              whileHover={{ scale: 1.1 }}
              whileTap={{ scale: 0.9 }}
              transition={{ duration: 0.3 }}
            >
              {loading && <div className="loader absolute" />}
              <motion.div
                initial={{ x: -20, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                exit={{ x: -20, opacity: 0 }}
                transition={{ duration: 0.5 }}
              >
                <IoMdLogIn className="mr-2" />
              </motion.div>
              Login
            </motion.button>
            <motion.button
              type="button"
              onClick={() => void onGoogleSignIn()}
              className="box relative mx-auto mt-2 flex w-1/2 items-center justify-center bg-white/70 text-xl text-gray-900"
              whileHover={{ scale: 1.06 }}
              whileTap={{ scale: 0.96 }}
              transition={{ duration: 0.2 }}
            >
              {googleLoading && <div className="loader absolute" />}
              <IoLogoGoogle className="mr-2" />
              Continue with Google
            </motion.button>
            <p className="mt-3 flex items-center justify-center text-base">
              New here?{" "}
              <Link className="underline underline-offset-4" href="/register">
                Create an account
              </Link>
            </p>
          </div>
        </div>
      </form>
    </div>
  );
}
