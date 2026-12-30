"use client";

import { ArrowLeft, ArrowRight, CircleAlert } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { apiRequest } from "@/lib/api-client";

export default function SignupPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await apiRequest("/api/auth/register", {
        method: "POST",
        body: JSON.stringify({ name, email, password }),
      });
      router.replace("/customer");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not create your account.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-page">
      <Link className="auth-back" href="/"><ArrowLeft size={15} /> Back to Rentify</Link>
      <section className="auth-card">
        <Link className="brand auth-brand" href="/"><span className="brand-mark">r.</span><span>rentify</span></Link>
        <div className="section-kicker">A LITTLE MORE LOCAL</div>
        <h1>Make yourself at home.</h1>
        <p>One account lets you rent something useful today and share your own things tomorrow.</p>
        {error && <div className="auth-error" role="alert"><CircleAlert size={16} />{error}</div>}
        <form className="auth-form" onSubmit={(event) => void submit(event)}>
          <label>Your name<input autoComplete="name" required minLength={2} maxLength={80} value={name} onChange={(event) => setName(event.target.value)} /></label>
          <label>Email address<input type="email" autoComplete="email" required maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} /></label>
          <label>Password<input type="password" autoComplete="new-password" required minLength={12} maxLength={128} value={password} onChange={(event) => setPassword(event.target.value)} /><small>Use at least 12 characters.</small></label>
          <button className="button button-dark auth-submit" disabled={busy}>{busy ? "Creating your account…" : "Create account"} <ArrowRight size={16} /></button>
        </form>
        <div className="auth-switch">Already a member? <Link href="/login">Sign in <ArrowRight size={13} /></Link></div>
        <p className="auth-security">By joining, you agree to use Rentify respectfully. Booking payments are not enabled in this preview.</p>
      </section>
    </main>
  );
}
