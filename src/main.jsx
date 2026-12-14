import React, { useEffect, useState, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  House,
  Mail,
  ArrowLeftRight,
  UserRound,
  Sparkles,
  CircleHelp,
  Plus,
  X,
  ArrowLeft,
  LogOut,
  BookOpen,
  Eye,
  EyeOff,
  Sun,
  Moon,
} from "lucide-react";
import "@fontsource-variable/inter/index.css";
import logo from "../assets/logo.png";
import { Dashboard, BookEditor, Transactions, DialogBody } from "./books";
import { Assistant } from "./assistant";
import "./app.css";
import { InstallApp } from "./InstallApp";

const path = location.pathname.replace(/\/+$/, "").toLowerCase();
const sections = [
  ["/dashboard", "Home", House],
  ["/inbox", "Inbox", Mail],
  ["/kua-kip", "Kua Kip", Sparkles],
  ["/transactions", "Transactions", ArrowLeftRight],
  ["/profile", "Profile", UserRound],
];
const auth = path === "/login" || path === "/register" || path === "/signup";
const active = path.startsWith("/books") ? "/dashboard" : path;
const page =
  sections.find((s) => s[0] === active)?.[1] ||
  (path === "/login" ? "Log in" : "Sign up");
document.title = "TalaKip | " + page;
document.documentElement.dataset.theme =
  localStorage.getItem("tk-theme") || "auto";
async function request(url, method = "GET", body, user) {
  const response = await fetch("/api" + url, {
    method,
    headers: {
      "Content-Type": "application/json",
      "X-TalaKip": "1",
      "X-Workspace": String(user),
    },
    body: JSON.stringify(body),
  });
  if (response.status === 401 && !auth) {
    location.replace("/login");
    throw new Error("Please log in again.");
  }
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Could not save changes.");
  return data;
}
function PasswordField({ login, confirm = false }) {
  const [visible, setVisible] = useState(false);
  const name = confirm ? "confirmation" : "password";
  const label = confirm ? "Confirm password" : "Password";
  return (
    <div className="password-field">
      <label htmlFor={name}>{label}</label>
      <div>
        <input
          id={name}
          name={name}
          type={visible ? "text" : "password"}
          required
          minLength={10}
          maxLength={128}
          autoComplete={login ? "current-password" : "new-password"}
          placeholder={
            confirm
              ? "Repeat your password"
              : login
                ? "Enter your password"
                : "At least 10 characters"
          }
        />
        <button
          type="button"
          onClick={() => setVisible(!visible)}
          aria-label={(visible ? "Hide " : "Show ") + label.toLowerCase()}
        >
          {visible ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
        </button>
      </div>
    </div>
  );
}
function Auth() {
  const login = path === "/login";
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault();
    const { name, email, password, confirmation } = Object.fromEntries(
      new FormData(e.currentTarget),
    );
    if (!login && password !== confirmation) {
      setError("The passwords don’t match. Try again.");
      e.currentTarget.elements.confirmation.focus();
      return;
    }
    setBusy(true);
    setError("");
    try {
      await request(login ? "/login" : "/register", "POST", {
        name,
        email,
        password,
      });
      location.replace("/dashboard");
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }
  return (
    <div className="auth access">
      <form
        className="paper stack"
        aria-label={login ? "Log in" : "Sign up"}
        onSubmit={submit}
      >
        <a className="access-logo" href="/" aria-label="TalaKip home">
          <img width="142" src={logo} alt="TalaKip" />
        </a>
        <div className="welcome">
          <h1>{login ? "Welcome back" : "Create your account"}</h1>
          <p>
            {login
              ? "Log in to open your books."
              : "Start keeping records for your business."}
          </p>
        </div>
        {!login && (
          <label>
            Business name
            <input
              name="name"
              placeholder="Your business name"
              autoComplete="organization"
              required
              maxLength={64}
            />
          </label>
        )}
        <label>
          Email address
          <input
            type="email"
            name="email"
            autoComplete="email"
            placeholder="you@example.com"
            required
            maxLength={254}
          />
        </label>
        <PasswordField login={login} />
        {!login && <PasswordField confirm />}
        {error && <p role="alert">{error}</p>}
        <button disabled={busy} className="primary">
          {busy
            ? login
              ? "Logging in…"
              : "Creating account…"
            : login
              ? "Log in"
              : "Create account"}
        </button>
        <p className="switch">
          {login ? "New to TalaKip?" : "Already have an account?"}{" "}
          <a href={login ? "/signup" : "/login"}>
            {login ? "Sign up" : "Log in"}
          </a>
        </p>
      </form>
    </div>
  );
}
function Modal({ ctx }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        if (!ctx.busy) ctx.show(null);
      }}
      aria-labelledby="dialogTitle"
    >
      <div className="stack">
        <div className="split">
          <h2 id="dialogTitle">{ctx.modal.title}</h2>
          <button
            className="icon"
            disabled={ctx.busy}
            aria-label="Close"
            onClick={() => ctx.show(null)}
          >
            <X />
          </button>
        </div>
        <DialogBody ctx={ctx} />
        {ctx.error && <p role="alert">{ctx.error}</p>}
      </div>
    </dialog>
  );
}
function Profile({ ctx, theme, changeTheme }) {
  const { user, save, busy } = ctx;
  return (
    <section className="paper stack narrow">
      <h2>Business profile</h2>
      <p>{user.email}</p>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          save(
            "/profile",
            "PATCH",
            { name: e.target.elements.business.value },
            "Profile saved",
          );
        }}
      >
        <label>
          Business name
          <input
            name="business"
            required
            maxLength={64}
            defaultValue={user.name}
          />
        </label>
        <label>
          Appearance on this device
          <select value={theme} onChange={(e) => changeTheme(e.target.value)}>
            <option value="auto">System</option>
            <option value="white">White</option>
            <option value="light">Light</option>
            <option value="dark">Dark</option>
          </select>
        </label>
        <button disabled={busy} className="primary">
          Save profile
        </button>
      </form>

      <InstallApp className="line" />
      <button
        className="line"
        onClick={() =>
          save("/logout", "POST", {}, "", () => location.replace("/"))
        }
      >
        <LogOut /> Sign out
      </button>
    </section>
  );
}
function App() {
  const [theme, setTheme] = useState(document.documentElement.dataset.theme);
  function changeTheme(value) {
    document.documentElement.dataset.theme = value;
    setTheme(value);
    localStorage.setItem("tk-theme", value);
  }
  const nextTheme = theme === "white" ? "dark" : "white";
  const themeLabel = `Switch to ${nextTheme} mode`;
  const [data, setData] = useState(null);
  const [modal, setModal] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [online, setOnline] = useState(navigator.onLine);
  const lock = useRef(false);
  useEffect(() => {
    async function load() {
      setData(await request("/workspace"));
    }
    load().catch((e) => setError(e.message));
    const network = () => setOnline(navigator.onLine);
    window.addEventListener("online", network);
    window.addEventListener("offline", network);
    return () => {
      window.removeEventListener("online", network);
      window.removeEventListener("offline", network);
    };
  }, []);
  useEffect(() => {
    if (notice) {
      const timer = setTimeout(() => setNotice(""), 3000);
      return () => clearTimeout(timer);
    }
  }, [notice]);
  if (!data)
    return (
      <div className="auth">
        {error ? (
          <div className="paper stack">
            <p role="alert">{error}</p>
            <button className="primary" onClick={() => location.reload()}>
              Retry
            </button>
          </div>
        ) : (
          <p>Opening your books…</p>
        )}
      </div>
    );
  const { user, entries, books } = data;
  const count = entries.filter((e) => !e.reference).length;
  const selected = books.find((b) => path === "/books/" + b.id);
  const show = (m) => {
    setError("");
    setModal(m);
  };
  async function save(url, method, body, message, after) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      const next = await request(url, method, body, user.id);
      if (next) setData(next);
      setModal(null);
      if (message) setNotice(message);
      after?.(next);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
      lock.current = false;
    }
  }

  const ctx = { ...data, busy, save, show, modal, error, selected };

  return (
    <div className="shell">
      <aside className="side">
        <a className="brand" href="/">
          <img src={logo} alt="TalaKip" />
        </a>
        <nav aria-label="Workspace">
          {sections.map(([href, label, Icon]) => (
            <a
              key={href}
              href={href}
              className={href === "/kua-kip" ? "kip" : ""}
              aria-current={href === active ? "page" : undefined}
            >
              <span>
                <Icon />
              </span>
              {label}
              {label === "Inbox" && count > 0 && <b>{count}</b>}
            </a>
          ))}
        </nav>
        <div className="account">
          <a className="owner" href="/profile">
            <span className="avatar">
              {user.name.slice(0, 1).toUpperCase()}
            </span>
            <div>
              {user.name}
              <small>{user.email}</small>
            </div>
          </a>
        </div>
      </aside>
      <main>
        <header className="split">
          <div className="identity">
            <a className="mobileLogo" href="/">
              <BookOpen />
            </a>
            <div>
              {path === "/dashboard" ? (
                <>
                  <p>Magandang araw!</p>
                  <h1>Hello, {user.name}</h1>
                </>
              ) : path.startsWith("/books") ? (
                <a
                  className="back"
                  href={"/dashboard?kind=" + (selected?.kind || "ledger")}
                >
                  <ArrowLeft /> All books
                </a>
              ) : (
                <h1>{page}</h1>
              )}
            </div>
          </div>
          <div className="actions">
            <button
              className="icon theme-switch"
              aria-label={themeLabel}
              title={themeLabel}
              onClick={() => changeTheme(nextTheme)}
            >
              {nextTheme === "white" ? <Sun /> : <Moon />}
            </button>
            <button
              className="icon help"
              aria-label="Help"
              onClick={() =>
                show({ type: "help", title: "How to use TalaKip" })
              }
            >
              <CircleHelp />
            </button>
            {path === "/dashboard" && (
              <button
                className="primary new"
                onClick={() => show({ type: "create", title: "New file" })}
                aria-label="New file"
              >
                <Plus />
                <span>New file</span>
              </button>
            )}
          </div>
        </header>
        {!online && (
          <p role="alert">Offline. Reconnect before saving changes.</p>
        )}
        {error && !modal && <p role="alert">{error}</p>}
        {path === "/dashboard" && <Dashboard ctx={ctx} />}
        {path.startsWith("/books/") && <BookEditor ctx={ctx} />}
        {(path === "/inbox" || path === "/transactions") && (
          <Transactions ctx={ctx} inbox={path === "/inbox"} />
        )}
        {path === "/profile" && (
          <Profile ctx={ctx} theme={theme} changeTheme={changeTheme} />
        )}
        {path === "/kua-kip" && <Assistant ctx={ctx} />}
      </main>
      {modal && <Modal key={modal.type} ctx={ctx} />}
      {notice && (
        <div className="notice" role="status">
          {notice}
        </div>
      )}
    </div>
  );
}
window.addEventListener("pageshow", (event) => {
  if (event.persisted) location.reload();
});
createRoot(document.getElementById("root")).render(auth ? <Auth /> : <App />);
