"use client";

import { ArrowLeft, ArrowRight, CircleAlert } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { apiRequest, type SessionUser } from "@/lib/api-client";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const { user } = await apiRequest<{ user: SessionUser }>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      if (user.role === "admin") {
        router.replace("/admin");
      } else {
        const requested = new URLSearchParams(window.location.search).get("next");
        router.replace(requested === "/owner" ? "/owner" : "/customer");
      }
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not sign in.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-page">
      <Link className="auth-back" href="/"><ArrowLeft size={15} /> Back to Rentify</Link>
      <section className="auth-card">
        <Link className="brand auth-brand" href="/"><span className="brand-mark">r.</span><span>rentify</span></Link>
        <div className="section-kicker">GOOD TO HAVE YOU BACK</div>
        <h1>Come on in.</h1>
        <p>Sign in to pick up where you left off, or see how your things are doing.</p>
        {error && <div className="auth-error" role="alert"><CircleAlert size={16} />{error}</div>}
        <form className="auth-form" onSubmit={(event) => void submit(event)}>
          <label>Email address<input type="email" autoComplete="email" required maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} /></label>
          <label>Password<input type="password" autoComplete="current-password" required minLength={12} maxLength={128} value={password} onChange={(event) => setPassword(event.target.value)} /></label>
          <button className="button button-dark auth-submit" disabled={busy}>{busy ? "Signing you in…" : "Sign in"} <ArrowRight size={16} /></button>
        </form>
        <div className="auth-switch">New to Rentify? <Link href="/signup">Create an account <ArrowRight size={13} /></Link></div>
        <p className="auth-security">Your account is protected with a secure, httpOnly session.</p>
      </section>
    </main>
  );
}
