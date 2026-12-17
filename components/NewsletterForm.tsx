"use client";

/**
 * FILE PATH: components/NewsletterForm.tsx
 *
 * Footer "Subscribe to our newsletter" box. The email is saved on the server (POST /api/newsletter)
 * and shows up in Admin -> Newsletter. The server gives the same "Thanks" answer whether the email was
 * new or already on the list, so nobody can use this box to find out who is subscribed.
 */
import { useState } from "react";
import { callApi } from "@/lib/api";

export default function NewsletterForm() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return; // a second click while the first is still running

    const value = email.trim();
    if (!/^\S+@\S+\.\S+$/.test(value)) {
      setMsg({ ok: false, text: "Enter a valid email address" });
      return;
    }

    setLoading(true);
    setMsg(null);
    const res = await callApi<{ message: string }>("/api/newsletter", { method: "POST", body: { email: value } });
    setLoading(false);

    if (res.ok) {
      setMsg({ ok: true, text: res.data.message || "Thanks for subscribing!" });
      setEmail("");
    } else {
      // Server text: a wrong email, "too many attempts, try later", or "could not reach the server"
      setMsg({ ok: false, text: res.data?.fields?.email ?? res.error });
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate>
      <div className="flex">
        <input
          type="email"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            setMsg(null);
          }}
          placeholder="Your email"
          aria-label="Email for newsletter"
          autoComplete="email"
          disabled={loading}
          className="w-full rounded-l-full px-4 py-2 text-sm text-black outline-none disabled:opacity-70"
        />
        <button
          type="submit"
          disabled={loading}
          className="flex min-w-16 items-center justify-center rounded-r-full bg-amber-500 px-4 text-sm font-bold text-black disabled:cursor-not-allowed disabled:opacity-70"
        >
          {loading ? <span aria-label="Sending" className="h-4 w-4 animate-spin rounded-full border-2 border-black/30 border-t-black" /> : "Join"}
        </button>
      </div>
      {msg && (
        <p role="status" className={`mt-2 text-xs font-medium ${msg.ok ? "text-green-300" : "text-red-300"}`}>
          {msg.text}
        </p>
      )}
    </form>
  );
}