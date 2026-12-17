"use server";

import { Prisma } from "@prisma/client";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { env } from "~/env";
import { db } from "~/server/db";
import { verifyGoogleCredential } from "~/server/google";

type Profile = {
  id: string;
  username: string;
  email: string;
  googleLinked: boolean;
};
type Result<T> = { success: true; data: T } | { success: false; error: string };

function authenticatedUserId(token: string): string | null {
  try {
    const payload = jwt.verify(token, env.JWT_SECRET);
    return typeof payload !== "string" && typeof payload.userId === "string"
      ? payload.userId
      : null;
  } catch {
    return null;
  }
}

export async function getProfileAction(
  token: string,
): Promise<Result<Profile>> {
  const userId = authenticatedUserId(token);
  if (!userId)
    return {
      success: false,
      error: "Your session has expired. Please log in again.",
    };

  try {
    const user = await db.user.findUnique({
      where: { id: userId },
      select: { id: true, username: true, email: true, googleSubject: true },
    });
    return user
      ? {
          success: true,
          data: {
            id: user.id,
            username: user.username,
            email: user.email,
            googleLinked: !!user.googleSubject,
          },
        }
      : { success: false, error: "Account not found. Please log in again." };
  } catch (error) {
    console.error("Failed to load profile", error);
    return {
      success: false,
      error: "Could not load your profile. Please try again.",
    };
  }
}

export async function updateProfileAction(
  token: string,
  input: { username: string },
): Promise<Result<Profile>> {
  const userId = authenticatedUserId(token);
  if (!userId)
    return {
      success: false,
      error: "Your session has expired. Please log in again.",
    };

  const username = z.string().trim().min(1).max(50).safeParse(input?.username);
  if (!username.success) {
    return {
      success: false,
      error: "Username must be between 1 and 50 characters.",
    };
  }

  try {
    const user = await db.user.update({
      where: { id: userId },
      data: { username: username.data },
      select: { id: true, username: true, email: true, googleSubject: true },
    });
    return {
      success: true,
      data: {
        id: user.id,
        username: user.username,
        email: user.email,
        googleLinked: !!user.googleSubject,
      },
    };
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return { success: false, error: "That username is already taken." };
    }
    console.error("Failed to update profile", error);
    return {
      success: false,
      error: "Could not save your profile. Please try again.",
    };
  }
}

export async function linkGoogleAccountAction(
  token: string,
  credential: string,
): Promise<Result<null>> {
  const userId = authenticatedUserId(token);
  if (!userId)
    return {
      success: false,
      error: "Your session has expired. Please log in again.",
    };

  try {
    const identity = await verifyGoogleCredential(credential);
    if (!identity)
      return { success: false, error: "Google sign-in could not be verified." };
    const user = await db.user.findUnique({
      where: { id: userId },
      select: { email: true, googleSubject: true },
    });
    if (!user)
      return {
        success: false,
        error: "Account not found. Please log in again.",
      };
    if (user.email.toLowerCase() !== identity.email) {
      return {
        success: false,
        error: "Choose the Google account that matches your account email.",
      };
    }
    if (user.googleSubject && user.googleSubject !== identity.sub) {
      return {
        success: false,
        error: "Your account is already linked to a different Google account.",
      };
    }
    const updated = await db.user.updateMany({
      where: {
        id: userId,
        OR: [{ googleSubject: null }, { googleSubject: identity.sub }],
      },
      data: { googleSubject: identity.sub },
    });
    if (!updated.count)
      return {
        success: false,
        error: "Your Google link changed. Please reload your profile.",
      };
    return { success: true, data: null };
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return {
        success: false,
        error: "This Google account is already linked to another account.",
      };
    }
    console.error("Failed to link Google account", error);
    return {
      success: false,
      error: "Could not link your Google account. Please try again.",
    };
  }
}

export async function changePasswordAction(
  token: string,
  input: { currentPassword: string; newPassword: string },
): Promise<Result<null>> {
  const userId = authenticatedUserId(token);
  if (!userId)
    return {
      success: false,
      error: "Your session has expired. Please log in again.",
    };

  const passwords = z
    .object({
      currentPassword: z.string().min(1),
      newPassword: z
        .string()
        .min(8)
        .refine((value) => Buffer.byteLength(value, "utf8") <= 72),
    })
    .safeParse(input);
  if (!passwords.success) {
    return {
      success: false,
      error:
        "Enter your current password and a new password of at least 8 characters and at most 72 bytes.",
    };
  }
  if (passwords.data.currentPassword === passwords.data.newPassword) {
    return {
      success: false,
      error: "Choose a password different from your current password.",
    };
  }

  try {
    const user = await db.user.findUnique({
      where: { id: userId },
      select: { password: true },
    });
    if (
      !user ||
      !(await bcrypt.compare(passwords.data.currentPassword, user.password))
    ) {
      return { success: false, error: "Current password is incorrect." };
    }
    const password = await bcrypt.hash(passwords.data.newPassword, 10);
    const updated = await db.user.updateMany({
      where: { id: userId, password: user.password },
      data: { password },
    });
    if (updated.count !== 1) {
      return {
        success: false,
        error:
          "Your password changed. Please try again with your current password.",
      };
    }
    return { success: true, data: null };
  } catch (error) {
    console.error("Failed to change password", error);
    return {
      success: false,
      error: "Could not change your password. Please try again.",
    };
  }
}
