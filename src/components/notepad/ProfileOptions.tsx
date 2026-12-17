"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { FaCog, FaSignOutAlt } from "react-icons/fa";
import { setPendingNotification } from "../providers/NotificationProvider";

interface ProfileOptionsProps {
  anchor: React.RefObject<HTMLButtonElement | null>;
  username: string;
  onClose: () => void;
}

const ProfileOptions: React.FC<ProfileOptionsProps> = ({
  anchor,
  username,
  onClose,
}) => {
  const router = useRouter();
  const menuRef = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState<{
    top: number;
    right: number;
  } | null>(null);

  useEffect(() => {
    const positionMenu = () => {
      const rect = anchor.current?.getBoundingClientRect();
      if (rect) {
        setPosition({
          top: rect.bottom + 10,
          right: Math.max(12, window.innerWidth - rect.right),
        });
      }
    };
    const handlePointerDown = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        !menuRef.current?.contains(event.target) &&
        !anchor.current?.contains(event.target)
      ) {
        onClose();
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
        anchor.current?.focus();
      }
    };

    positionMenu();
    window.addEventListener("resize", positionMenu);
    window.addEventListener("scroll", positionMenu, true);
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("resize", positionMenu);
      window.removeEventListener("scroll", positionMenu, true);
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [anchor, onClose]);

  const handleLogOut = () => {
    sessionStorage.removeItem("userId");
    sessionStorage.removeItem("token");
    sessionStorage.removeItem("username");
    sessionStorage.removeItem("profilePicture");
    sessionStorage.removeItem("email");
    setPendingNotification("warning", "You have been logged out.");
    router.replace("/");
  };

  if (!position) return null;

  return createPortal(
    <div
      id="profile-options"
      ref={menuRef}
      className="profile-popover"
      style={{ top: position.top, right: position.right }}
    >
      <div className="profile-popover-heading">
        <span>Signed in as</span>
        <strong>{username}</strong>
      </div>
      <Link
        href="/settings"
        className="profile-popover-item"
        onClick={onClose}
        autoFocus
      >
        <FaCog aria-hidden="true" /> Profile settings
      </Link>
      <button
        type="button"
        className="profile-popover-item"
        onClick={handleLogOut}
      >
        <FaSignOutAlt aria-hidden="true" /> Log out
      </button>
    </div>,
    document.body,
  );
};

export default ProfileOptions;
