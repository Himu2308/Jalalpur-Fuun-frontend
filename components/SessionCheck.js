"use client";

import { useEffect } from "react";
import { apiFetch } from "@/lib/api";
import { getUserToken, setUserSession } from "@/lib/auth";

// On customer pages: if a login is saved, confirm it with the server once per page load.
// An expired/revoked session gets a 401, which apiFetch turns into a logout (see handleExpiredSession).
export default function SessionCheck() {
  useEffect(() => {
    const token = getUserToken();
    if (!token) return;
    apiFetch("/auth/me", { token })
      .then((data) => setUserSession(token, data.user)) // keep name/phone in sync with the server
      .catch(() => {}); // offline: keep the saved session, pages show their own errors
  }, []);
  return null;
}
