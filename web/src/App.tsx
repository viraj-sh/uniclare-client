import { FormEvent, useCallback, useEffect, useState } from "react";
import {
  Bell,
  Eye,
  EyeOff,
  GitFork,
  LogOut,
  Moon,
  RefreshCw,
  Settings,
  Sun,
  UserRound,
  BarChart3,
  ArrowLeft,
  LoaderCircle,
  Download,
} from "lucide-react";
import { api } from "@/lib/backend";
import type { Captcha, Notification, Profile, Result, ResultSummary, SubjectResult } from "@/lib/types";
import { createResultPdf, resultPdfFilename, saveResultPdf } from "@/lib/pdf";

type Page = "results" | "notifications" | "profile" | "settings";
type AuthView = "signin" | "forgot-mobile" | "forgot-reset";
type Banner = { tone: "error" | "success" | "info"; text: string } | null;
interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

const TOKEN_KEY = "session_token";
let resultsCache: ResultSummary[] | null = null;
const resultDetailCache = new Map<string, Result>();
let profileCache: Profile | null = null;

function Spinner() {
  return <LoaderCircle aria-hidden="true" className="size-3.5 animate-spin" />;
}

function Footer() {
  return (
    <footer className="flex h-7 shrink-0 select-none items-center justify-center border-t border-border bg-surface text-[11px] text-muted">
      <a
        className="flex items-center gap-1.5 transition-colors hover:text-accent-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        href="https://github.com/viraj-sh/uniclare-client"
        target="_blank"
        rel="noreferrer"
      >
        <GitFork className="size-3" />
        github.com/viraj-sh/uniclare-client
      </a>
    </footer>
  );
}

function BannerMessage({ banner }: { banner: Banner }) {
  if (!banner) return null;
  return (
    <div
      role={banner.tone === "error" ? "alert" : "status"}
      className={`rounded-md border px-2.5 py-2 text-xs leading-4 ${
        banner.tone === "error"
          ? "border-danger/40 bg-danger/8 text-danger"
          : banner.tone === "success"
            ? "border-accent/40 bg-accent/8 text-accent-text"
            : "border-border bg-surface-2 text-text"
      }`}
    >
      {banner.text}
    </div>
  );
}

const inputClass =
  "h-8 w-full rounded-md border border-border bg-bg px-2.5 text-text outline-none transition-colors placeholder:text-muted/70 focus:border-accent focus:ring-2 focus:ring-accent/20 disabled:cursor-not-allowed disabled:opacity-55";

function Login({ onAuthenticated }: { onAuthenticated: () => void }) {
  const [view, setView] = useState<AuthView>("signin");
  const [mobile, setMobile] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [captcha, setCaptcha] = useState<Captcha | null>(null);
  const [captchaInput, setCaptchaInput] = useState("");
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [loading, setLoading] = useState(false);
  const [captchaLoading, setCaptchaLoading] = useState(false);
  const [banner, setBanner] = useState<Banner>(null);

  const refreshCaptcha = useCallback(async () => {
    setCaptchaLoading(true);
    setCaptchaInput("");
    try {
      setCaptcha(await api.getCaptcha());
    } catch (error) {
      setCaptcha(null);
      setBanner({ tone: "error", text: error instanceof Error ? error.message : "Could not load captcha." });
    } finally {
      setCaptchaLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshCaptcha();
  }, [refreshCaptcha]);

  const cleanMobile = (value: string) => setMobile(value.replace(/\D/g, "").slice(0, 10));
  const validMobile = mobile.length === 10;

  async function signIn(event: FormEvent) {
    event.preventDefault();
    if (!captcha) return;
    setBanner(null);
    setLoading(true);
    try {
      const result = await api.login(mobile, password, Number(captchaInput), captcha.session_token);
      localStorage.setItem(TOKEN_KEY, result.session_token);
      onAuthenticated();
    } catch (error) {
      setBanner({ tone: "error", text: error instanceof Error ? error.message : "Sign in failed." });
      await refreshCaptcha();
    } finally {
      setLoading(false);
    }
  }

  async function sendOtp(event: FormEvent) {
    event.preventDefault();
    setBanner(null);
    setLoading(true);
    try {
      const hiddenCaptcha = await api.getCaptcha();
      setResetToken(hiddenCaptcha.session_token);
      const info = await api.sendOtp(mobile);
      setView("forgot-reset");
      setBanner({ tone: "info", text: info.message || `OTP sent to ${info.email}` });
    } catch (error) {
      setBanner({ tone: "error", text: error instanceof Error ? error.message : "Could not send OTP." });
    } finally {
      setLoading(false);
    }
  }

  async function resetPassword(event: FormEvent) {
    event.preventDefault();
    if (newPassword !== confirmPassword) {
      setBanner({ tone: "error", text: "Passwords do not match." });
      return;
    }
    setBanner(null);
    setLoading(true);
    try {
      await api.resetPassword(mobile, otp, newPassword, resetToken);
      setView("signin");
      setOtp("");
      setNewPassword("");
      setConfirmPassword("");
      setBanner({ tone: "success", text: "Password reset. You can now sign in." });
      void refreshCaptcha();
    } catch (error) {
      setBanner({ tone: "error", text: error instanceof Error ? error.message : "Could not reset password." });
    } finally {
      setLoading(false);
    }
  }

  function backToSignIn() {
    setView("signin");
    setBanner(null);
  }

  return (
    <main className="flex min-h-0 flex-1 items-center justify-center overflow-y-auto p-4">
      <section className="w-full max-w-sm rounded-md border border-border bg-surface p-5">
        <header className="mb-5 text-center">
          <h1 className="text-lg font-semibold tracking-[-0.02em]">Unidesk</h1>
          <p className="mt-1 text-xs text-muted">Your academic results, in one focused place.</p>
        </header>

        <div className="mb-4">
          <h2 className="font-semibold">
            {view === "signin" ? "Sign in" : view === "forgot-mobile" ? "Forgot password" : "Reset password"}
          </h2>
          <p className="mt-0.5 text-xs text-muted">
            {view === "signin"
              ? "Use your registered mobile number."
              : view === "forgot-mobile"
                ? "We’ll send a verification code to your account."
                : `Enter the code sent for ${mobile}.`}
          </p>
        </div>

        <div className="mb-3"><BannerMessage banner={banner} /></div>

        {view === "signin" && (
          <form className="space-y-3" onSubmit={signIn}>
            <Field label="Mobile number">
              <input className={inputClass} value={mobile} onChange={(e) => cleanMobile(e.target.value)} inputMode="numeric" autoComplete="username" placeholder="10-digit mobile number" disabled={loading} required pattern="\d{10}" />
            </Field>
            <Field label="Password">
              <div className="relative">
                <input className={`${inputClass} pr-8`} value={password} onChange={(e) => setPassword(e.target.value)} type={showPassword ? "text" : "password"} autoComplete="current-password" placeholder="Enter password" disabled={loading} required />
                <button type="button" className="icon-button absolute right-0 top-0 border-0 bg-transparent" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? "Hide password" : "Show password"}>
                  {showPassword ? <EyeOff /> : <Eye />}
                </button>
              </div>
            </Field>
            <Field label="Captcha">
              <div className="grid grid-cols-[1fr_1fr] gap-2">
                <div className="flex h-8 items-center rounded-md border border-border bg-surface-2">
                  <span className="min-w-0 flex-1 select-none text-center font-mono text-sm tracking-[0.2em]">{captchaLoading ? "·····" : captcha?.value ?? "—"}</span>
                  <button type="button" className="icon-button h-full border-y-0 border-r-0" onClick={() => void refreshCaptcha()} disabled={captchaLoading || loading} aria-label="Refresh captcha"><RefreshCw className={captchaLoading ? "animate-spin" : ""} /></button>
                </div>
                <input className={`${inputClass} font-mono`} value={captchaInput} onChange={(e) => setCaptchaInput(e.target.value.replace(/\D/g, ""))} inputMode="numeric" placeholder="Retype" disabled={loading} required />
              </div>
            </Field>
            <button className="primary-button" disabled={loading || !validMobile || !captcha}>{loading && <Spinner />}Sign in</button>
            <button type="button" className="link-button mx-auto" onClick={() => { setView("forgot-mobile"); setBanner(null); }}>Forgot password?</button>
          </form>
        )}

        {view === "forgot-mobile" && (
          <form className="space-y-3" onSubmit={sendOtp}>
            <Field label="Mobile number">
              <input className={inputClass} value={mobile} onChange={(e) => cleanMobile(e.target.value)} inputMode="numeric" placeholder="10-digit mobile number" disabled={loading} required pattern="\d{10}" />
            </Field>
            <button className="primary-button" disabled={loading || !validMobile}>{loading && <Spinner />}Send OTP</button>
            <BackButton onClick={backToSignIn} />
          </form>
        )}

        {view === "forgot-reset" && (
          <form className="space-y-3" onSubmit={resetPassword}>
            <Field label="OTP"><input className={`${inputClass} font-mono`} value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))} inputMode="numeric" autoComplete="one-time-code" disabled={loading} required /></Field>
            <Field label="New password"><input className={inputClass} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} type="password" autoComplete="new-password" disabled={loading} required /></Field>
            <Field label="Confirm password"><input className={inputClass} value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} type="password" autoComplete="new-password" disabled={loading} required /></Field>
            <button className="primary-button" disabled={loading}>{loading && <Spinner />}Reset password</button>
            <BackButton onClick={backToSignIn} />
          </form>
        )}
      </section>
    </main>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block"><span className="mb-1 block text-xs font-medium text-muted">{label}</span>{children}</label>;
}

function BackButton({ onClick }: { onClick: () => void }) {
  return <button type="button" className="link-button mx-auto" onClick={onClick}><ArrowLeft className="size-3" />Back to sign in</button>;
}

const tabs = [
  { page: "results" as const, label: "Results", icon: BarChart3 },
  { page: "notifications" as const, label: "Notifications", icon: Bell },
  { page: "profile" as const, label: "Profile", icon: UserRound },
  { page: "settings" as const, label: "Settings", icon: Settings },
];

function display(value: string | number | null | undefined) {
  return value === null || value === undefined || value === "" ? "—" : String(value);
}

function displayExamType(value: string | null) {
  if (value === "Th.") return "Theory";
  if (value === "Pr.") return "Practical";
  return display(value);
}

function gradeClass(value: string | null) {
  switch (value?.trim().toUpperCase()) {
    case "O": return "border-violet-500/40 bg-violet-500/10 text-violet-400";
    case "A": return "border-emerald-500/40 bg-emerald-500/10 text-emerald-500";
    case "B": return "border-sky-500/40 bg-sky-500/10 text-sky-500";
    case "C": return "border-amber-500/40 bg-amber-500/10 text-amber-500";
    case "D": return "border-orange-500/40 bg-orange-500/10 text-orange-500";
    case "P": return "border-accent/40 bg-accent/10 text-accent-text";
    case "F": return "border-danger/40 bg-danger/10 text-danger";
    default: return "border-border bg-surface-2 text-muted";
  }
}

function StatusBadge({ value }: { value: string | null }) {
  const status = display(value);
  const lower = status.toLowerCase();
  const tone = lower.includes("pass")
    ? "border-accent/35 bg-accent/10 text-accent-text"
    : lower.includes("fail")
      ? "border-danger/35 bg-danger/10 text-danger"
      : "border-border bg-surface-2 text-muted";
  return <span className={`inline-flex rounded-md border px-1.5 py-0.5 text-[11px] font-medium ${tone}`}>{status}</span>;
}

function ResultsSkeleton() {
  return (
    <div className="overflow-hidden rounded-md border border-border bg-surface">
      <div className="hidden h-8 border-b border-border bg-surface-2 sm:block" />
      {[0, 1, 2, 3].map((row) => (
        <div key={row} className="grid gap-3 border-b border-border p-3 last:border-b-0 sm:grid-cols-[2fr_1fr_1fr_1fr_48px] sm:items-center sm:py-2">
          {[48, 28, 32, 20, 12].map((width, index) => (
            <div key={index} className="h-3 animate-pulse rounded-sm bg-surface-2" style={{ width: `${width}%`, minWidth: index === 0 ? 90 : 32 }} />
          ))}
        </div>
      ))}
    </div>
  );
}

function ResultsPage() {
  const [results, setResults] = useState<ResultSummary[] | null>(resultsCache);
  const [selected, setSelected] = useState<{ examNo: string; regNo: string } | null>(null);
  const [loading, setLoading] = useState(resultsCache === null);
  const [error, setError] = useState("");

  const loadResults = useCallback(async (refresh = false) => {
    if (!refresh && resultsCache) {
      setResults(resultsCache);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const data = await api.getResults();
      resultsCache = data;
      setResults(data);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not load results.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadResults();
  }, [loadResults]);

  if (selected) {
    return <ResultDetail examNo={selected.examNo} regNo={selected.regNo} onBack={() => setSelected(null)} />;
  }

  const openResult = (summary: ResultSummary) => setSelected({ examNo: summary.year, regNo: summary.reg_no });

  return (
    <div className="select-text">
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <h1 className="text-base font-semibold">Results</h1>
          <p className="text-xs text-muted">Your published examination results</p>
        </div>
        <button className="icon-button shrink-0" onClick={() => void loadResults(true)} disabled={loading} aria-label="Refresh results">
          <RefreshCw className={loading ? "animate-spin" : ""} />
        </button>
      </div>

      {loading && !results ? (
        <ResultsSkeleton />
      ) : error ? (
        <ErrorState message={error} onRetry={() => void loadResults(true)} />
      ) : results?.length ? (
        <>
          <div className="hidden overflow-hidden rounded-md border border-border bg-surface sm:block">
            <table className="w-full table-fixed text-left text-xs">
              <thead className="bg-surface-2 text-[11px] uppercase tracking-wide text-muted">
                <tr>
                  <th className="w-[38%] px-3 py-2 font-medium">Exam</th>
                  <th className="w-[16%] px-3 py-2 font-medium">Exam Date</th>
                  <th className="w-[20%] px-3 py-2 font-medium">Result Date</th>
                  <th className="w-[16%] px-3 py-2 font-medium">Status</th>
                  <th className="w-[10%] px-3 py-2 text-right font-medium"><span className="sr-only">Action</span></th>
                </tr>
              </thead>
              <tbody>
                {results.map((summary, index) => (
                  <tr
                    key={`${summary.year}-${summary.reg_no}-${index}`}
                    className="cursor-pointer border-t border-border transition-colors hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent"
                    onClick={() => openResult(summary)}
                    onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") openResult(summary); }}
                    tabIndex={0}
                  >
                    <td className="px-3 py-2.5 font-medium">{display(summary.exam_name)}</td>
                    <td className="px-3 py-2.5 text-muted">{display(summary.exam_date)}</td>
                    <td className="px-3 py-2.5">
                      <span>{display(summary.result_date)}</span>
                      {summary.rv_result_date && summary.rv_result_date.trim() !== "-" && <span className="mt-0.5 block text-[11px] text-muted">RV: {summary.rv_result_date}</span>}
                    </td>
                    <td className="px-3 py-2.5"><StatusBadge value={summary.status} /></td>
                    <td className="px-3 py-2.5 text-right"><button className="secondary-button h-7 px-2" onClick={(event) => { event.stopPropagation(); openResult(summary); }}>View</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="space-y-2 sm:hidden">
            {results.map((summary, index) => (
              <button
                key={`${summary.year}-${summary.reg_no}-${index}`}
                className="block w-full rounded-md border border-border bg-surface p-3 text-left transition-colors hover:bg-surface-2"
                onClick={() => openResult(summary)}
              >
                <div className="mb-3 flex items-start justify-between gap-2">
                  <span className="font-medium leading-5">{display(summary.exam_name)}</span>
                  <StatusBadge value={summary.status} />
                </div>
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <DataPoint label="Exam Date" value={summary.exam_date} />
                  <div>
                    <DataPoint label="Result Date" value={summary.result_date} />
                    {summary.rv_result_date && summary.rv_result_date.trim() !== "-" && <span className="mt-1 block text-[11px] text-muted">RV: {summary.rv_result_date}</span>}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </>
      ) : (
        <div className="rounded-md border border-border bg-surface p-8 text-center text-sm text-muted">No results available.</div>
      )}
    </div>
  );
}

function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="rounded-md border border-danger/35 bg-surface p-6 text-center">
      <p className="text-sm text-danger">{message}</p>
      <button className="secondary-button mx-auto mt-3" onClick={onRetry}>Retry</button>
    </div>
  );
}

function DataPoint({ label, value, mono = false }: { label: string; value: string | null; mono?: boolean }) {
  return (
    <div>
      <span className="block text-[11px] text-muted">{label}</span>
      <span className={mono ? "font-mono" : ""}>{display(value)}</span>
    </div>
  );
}

function ResultDetail({ examNo, regNo, onBack }: { examNo: string; regNo: string; onBack: () => void }) {
  const [result, setResult] = useState<Result | null>(() => resultDetailCache.get(examNo) ?? null);
  const [loading, setLoading] = useState(!resultDetailCache.has(examNo));
  const [error, setError] = useState("");
  const [pdfState, setPdfState] = useState<"idle" | "saved">("idle");
  const [pdfError, setPdfError] = useState("");

  const loadDetail = useCallback(async () => {
    const cached = resultDetailCache.get(examNo);
    if (cached) {
      setResult(cached);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const data = await api.getResult(examNo, regNo);
      resultDetailCache.set(examNo, data);
      setResult(data);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not load result details.");
    } finally {
      setLoading(false);
    }
  }, [examNo, regNo]);

  useEffect(() => {
    void loadDetail();
  }, [loadDetail]);

  async function downloadPdf() {
    if (!result) return;
    setPdfError("");
    try {
      const bytes = createResultPdf(result, profileCache, regNo);
      const outcome = await saveResultPdf(bytes, resultPdfFilename(result.student_details.full_sem));
      if (outcome === "saved") {
        setPdfState("saved");
        window.setTimeout(() => setPdfState("idle"), 1600);
      }
    } catch (reason) {
      setPdfError(reason instanceof Error ? reason.message : "Could not create the PDF.");
    }
  }

  return (
    <div className="select-text">
      <div className="mb-3 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <button className="link-button mb-2" onClick={onBack}><ArrowLeft className="size-3" />Back to results</button>
          {result ? (
            <>
              <h1 className="truncate text-base font-semibold">{display(result.student_details.full_sem)}</h1>
              <p className="text-xs text-muted">{display(result.student_details.exam_date)}</p>
            </>
          ) : (
            <div className="h-8 w-52 animate-pulse rounded-sm bg-surface-2" />
          )}
        </div>
        <button className="secondary-button shrink-0" disabled={!result} onClick={() => void downloadPdf()}>
          <Download /><span className="hidden sm:inline">{pdfState === "saved" ? "Saved" : "Download PDF"}</span>
        </button>
      </div>
      {pdfError && <div role="alert" className="mb-3 rounded-md border border-danger/35 bg-danger/8 px-2.5 py-2 text-xs text-danger">{pdfError}</div>}

      {loading && !result ? (
        <ResultsSkeleton />
      ) : error ? (
        <ErrorState message={error} onRetry={() => void loadDetail()} />
      ) : result ? (
        <>
          <div className="mb-3 grid grid-cols-4 gap-1.5 sm:gap-2">
            {[
              ["Result", result.result.result],
              ["CGPA", result.result.cgpa],
              ["SGPA", result.result.sgpa],
              ["Percentage", result.result.percentage],
            ].map(([label, value]) => {
              const passing = label === "Result" && String(value ?? "").toLowerCase().includes("pass");
              return (
                <div key={label} className={`rounded-md border p-2 sm:p-3 ${passing ? "border-accent/35 bg-accent/10" : "border-border bg-surface"}`}>
                  <span className="block truncate text-[10px] uppercase tracking-wide text-muted sm:text-[11px]">{label}</span>
                  <span className={`mt-1 block truncate font-mono text-sm font-semibold sm:text-base ${passing ? "text-accent-text" : ""}`}>{display(value)}</span>
                </div>
              );
            })}
          </div>
          <Subjects subjects={result.subjects} />
        </>
      ) : null}
    </div>
  );
}

const subjectFields: Array<[keyof SubjectResult, string]> = [
  ["exam_type", "Type"],
  ["ese_marks", "ESE"],
  ["ia_marks", "IA"],
  ["viva_marks", "Viva"],
  ["total_marks", "Total"],
  ["credits", "Credits"],
  ["grade_points", "Grade Pts"],
  ["credit_points", "Credit Pts"],
];

function Subjects({ subjects }: { subjects: SubjectResult[] }) {
  return (
    <>
      <div className="hidden max-h-[calc(100dvh-245px)] overflow-auto rounded-md border border-border bg-surface sm:block">
        <table className="w-full min-w-[820px] table-fixed text-[11px] lg:min-w-0">
          <thead className="sticky top-0 z-10 bg-surface-2 text-left text-[10px] uppercase tracking-wide text-muted">
            <tr>
              <th className="w-[22%] px-2 py-2 font-medium">Subject</th>
              <th className="w-[8%] px-2 py-2 font-medium">Type</th>
              {["ESE", "IA", "Viva", "Total", "Grade", "Credits", "Grade Pts", "Credit Pts"].map((heading) => <th key={heading} className="px-1.5 py-2 text-right font-medium">{heading}</th>)}
            </tr>
          </thead>
          <tbody>
            {subjects.map((subject, index) => (
              <tr key={subject.id ?? index} className="border-t border-border">
                <td className="whitespace-normal px-2 py-2 font-medium leading-4">{display(subject.sub)}</td>
                <td className="px-2 py-2">{displayExamType(subject.exam_type)}</td>
                {[subject.ese_marks, subject.ia_marks, subject.viva_marks, subject.total_marks].map((value, cell) => <td key={cell} className="px-1.5 py-2 text-right font-mono">{display(value)}</td>)}
                <td className="px-1.5 py-2 text-right"><span className={`rounded-md border px-1.5 py-0.5 font-mono ${gradeClass(subject.grade)}`}>{display(subject.grade)}</span></td>
                <td className="px-1.5 py-2 text-right font-mono">{display(subject.credits)}</td>
                {[subject.grade_points, subject.credit_points].map((value, cell) => <td key={cell} className="px-1.5 py-2 text-right font-mono">{display(value)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="space-y-2 sm:hidden">
        {subjects.map((subject, index) => (
          <article key={subject.id ?? index} className="rounded-md border border-border bg-surface p-3">
            <div className="mb-3 flex items-start justify-between gap-3">
              <h2 className="font-medium leading-5">{display(subject.sub)}</h2>
              <span className={`shrink-0 rounded-md border px-1.5 py-0.5 font-mono text-xs ${gradeClass(subject.grade)}`}>{display(subject.grade)}</span>
            </div>
            <div className="grid grid-cols-3 gap-x-2 gap-y-3">
              {subjectFields.map(([key, label]) => <DataPoint key={key} label={label} value={key === "exam_type" ? displayExamType(subject.exam_type) : subject[key] as string | null} mono />)}
            </div>
          </article>
        ))}
      </div>
    </>
  );
}

function PageHeading({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div className="mb-3">
      <h1 className="text-base font-semibold">{title}</h1>
      <p className="text-xs text-muted">{subtitle}</p>
    </div>
  );
}

function NotificationsPage() {
  const [limit, setLimit] = useState(20);
  const [notifications, setNotifications] = useState<Notification[] | null>(null);
  const [expanded, setExpanded] = useState<Set<number>>(new Set());
  const [hasMore, setHasMore] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadNotifications = useCallback(async (requestedLimit: number) => {
    setLoading(true);
    setError("");
    try {
      const data = await api.getNotifications(requestedLimit);
      setNotifications(data);
      setLimit(requestedLimit);
      setHasMore(data.length >= requestedLimit);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not load notifications.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadNotifications(20);
  }, [loadNotifications]);

  function toggleRow(index: number) {
    setExpanded((current) => {
      const next = new Set(current);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  }

  return (
    <div className="select-text">
      <PageHeading title="Notifications" subtitle="Latest academic updates" />
      {loading && !notifications ? (
        <div className="overflow-hidden rounded-md border border-border bg-surface">
          {[0, 1, 2, 3, 4].map((item) => (
            <div key={item} className="border-b border-border p-3 last:border-0">
              <div className="mb-2 h-3 w-1/3 animate-pulse rounded-sm bg-surface-2" />
              <div className="h-3 w-3/4 animate-pulse rounded-sm bg-surface-2" />
            </div>
          ))}
        </div>
      ) : error ? (
        <ErrorState message={error} onRetry={() => void loadNotifications(limit)} />
      ) : notifications?.length ? (
        <>
          <div className="overflow-hidden rounded-md border border-border bg-surface">
            {notifications.map((notification, index) => {
              const isExpanded = expanded.has(index);
              return (
                <button
                  key={`${notification.title}-${notification.date ?? ""}-${index}`}
                  className="block w-full border-b border-border p-3 text-left transition-colors last:border-0 hover:bg-surface-2"
                  onClick={() => toggleRow(index)}
                  aria-expanded={isExpanded}
                >
                  <div className="flex items-start justify-between gap-4">
                    <span className="min-w-0 font-medium">{notification.title}</span>
                    <span className="shrink-0 text-[11px] text-muted">{display(notification.date)}</span>
                  </div>
                  {notification.body && (
                    <p className={`mt-1 text-xs leading-5 text-muted ${isExpanded ? "" : "line-clamp-2"}`}>
                      {notification.body}
                    </p>
                  )}
                </button>
              );
            })}
          </div>
          {hasMore && (
            <button className="secondary-button mx-auto mt-3" onClick={() => void loadNotifications(limit + 20)} disabled={loading}>
              {loading && <Spinner />}Show more
            </button>
          )}
        </>
      ) : (
        <div className="rounded-md border border-border bg-surface p-8 text-center text-sm text-muted">No notifications yet.</div>
      )}
    </div>
  );
}

function initials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("") || "U";
}

function ProfilePage() {
  const [profile, setProfile] = useState<Profile | null>(profileCache);
  const [loading, setLoading] = useState(profileCache === null);
  const [error, setError] = useState("");
  const [photoFailed, setPhotoFailed] = useState(false);

  const loadProfile = useCallback(async () => {
    if (profileCache) {
      setProfile(profileCache);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const data = await api.getProfile();
      profileCache = data;
      setProfile(data);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not load your profile.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

  if (loading && !profile) {
    return (
      <div>
        <PageHeading title="Profile" subtitle="Your student information" />
        <div className="rounded-md border border-border bg-surface p-4">
          <div className="mb-5 flex items-center gap-3">
            <div className="size-14 animate-pulse rounded-full bg-surface-2" />
            <div className="space-y-2"><div className="h-4 w-40 animate-pulse bg-surface-2" /><div className="h-3 w-28 animate-pulse bg-surface-2" /></div>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">{[0, 1, 2, 3, 4, 5].map((item) => <div key={item} className="h-10 animate-pulse rounded-md bg-surface-2" />)}</div>
        </div>
      </div>
    );
  }
  if (error) return <><PageHeading title="Profile" subtitle="Your student information" /><ErrorState message={error} onRetry={() => void loadProfile()} /></>;
  if (!profile) return null;

  const rows: Array<[string, string | null]> = [
    ["Reg No", profile.reg_no],
    ["Mobile", profile.mob_no],
    ["Email", profile.email],
    ["Parent Mobile", profile.parent_mob_no],
    ["Father", profile.fat_name],
    ["Mother", profile.mot_name],
    ["College", profile.college],
    ["College Code", profile.college_code],
    ["Degree Code", profile.degree_code],
    ["Category", profile.category],
    ["Fee Type", profile.fee_type],
  ];

  return (
    <div className="select-text">
      <PageHeading title="Profile" subtitle="Your student information" />
      <section className="rounded-md border border-border bg-surface p-4">
        <div className="mb-4 flex items-center gap-3 border-b border-border pb-4">
          {profile.photo && !photoFailed ? (
            <img src={profile.photo} alt="" className="size-14 shrink-0 rounded-full object-cover" referrerPolicy="no-referrer" onError={() => setPhotoFailed(true)} />
          ) : (
            <div className="flex size-14 shrink-0 items-center justify-center rounded-full border border-border bg-surface-2 text-sm font-semibold">{initials(profile.full_name)}</div>
          )}
          <div className="min-w-0">
            <h2 className="truncate text-base font-semibold">{profile.full_name}</h2>
            <p className="truncate text-xs text-muted">{profile.degree}</p>
            <p className="mt-0.5 font-mono text-xs text-muted">{profile.reg_no}</p>
          </div>
        </div>
        <div className="grid gap-x-6 sm:grid-cols-2">
          {rows.filter(([, value]) => value !== null).map(([label, value]) => (
            <div key={label} className="grid grid-cols-[105px_1fr] gap-3 border-b border-border py-2 last:border-b-0 sm:[&:nth-last-child(-n+2)]:border-b-0">
              <span className="text-xs text-muted">{label}</span>
              <span className="min-w-0 break-words text-xs">{value}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function SettingsPage({
  theme,
  onThemeChange,
  onLogout,
  loggingOut,
  installPrompt,
  onInstallComplete,
}: {
  theme: "dark" | "light";
  onThemeChange: (theme: "dark" | "light") => void;
  onLogout: () => void;
  loggingOut: boolean;
  installPrompt: InstallPromptEvent | null;
  onInstallComplete: () => void;
}) {
  const [health, setHealth] = useState<Record<string, boolean> | null>(null);
  const [healthLoading, setHealthLoading] = useState(false);
  const [healthError, setHealthError] = useState("");
  const mode = import.meta.env.VITE_TRANSPORT === "bridge" ? "Desktop" : "Web";

  async function checkHealth() {
    setHealthLoading(true);
    setHealthError("");
    try {
      setHealth(await api.healthCheck());
    } catch (reason) {
      setHealthError(reason instanceof Error ? reason.message : "Health check failed.");
    } finally {
      setHealthLoading(false);
    }
  }

  async function installApp() {
    if (!installPrompt) return;
    await installPrompt.prompt();
    await installPrompt.userChoice;
    onInstallComplete();
  }

  return (
    <div className="select-text">
      <PageHeading title="Settings" subtitle="Application preferences and information" />
      <div className="grid gap-3 md:grid-cols-2">
        <SettingsCard title="About">
          <p className="text-xs leading-5 text-muted">Unidesk is open source. Report bugs, request features, or contribute.</p>
          <div className="mt-2 flex flex-wrap items-center gap-3 text-xs">
            <a className="text-accent-text hover:underline" href="https://github.com/viraj-sh/uniclare-client" target="_blank" rel="noreferrer">Repository</a>
            <a className="text-accent-text hover:underline" href="https://github.com/viraj-sh/uniclare-client/issues" target="_blank" rel="noreferrer">Issues</a>
            {installPrompt && <button className="secondary-button h-7" onClick={() => void installApp()}>Install app</button>}
          </div>
        </SettingsCard>
        <SettingsCard title="Appearance">
          <div className="inline-flex rounded-md border border-border bg-bg p-0.5">
            {(["dark", "light"] as const).map((option) => (
              <button key={option} className={`h-7 rounded-[4px] px-4 text-xs capitalize ${theme === option ? "bg-surface-2 text-text" : "text-muted"}`} onClick={() => onThemeChange(option)}>{option}</button>
            ))}
          </div>
        </SettingsCard>
        <SettingsCard title="Connection">
          <div className="flex items-center justify-between gap-3">
            <div><span className="block text-[11px] text-muted">Mode</span><span className="text-xs font-medium">{mode}</span></div>
            <button className="secondary-button" onClick={() => void checkHealth()} disabled={healthLoading}>{healthLoading && <Spinner />}Check health</button>
          </div>
          {healthError && <p className="mt-2 text-xs text-danger">{healthError}</p>}
          {health && (
            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 border-t border-border pt-3">
              {Object.entries(health).map(([name, healthy]) => (
                <span key={name} className="flex items-center gap-1.5 text-xs"><span className={`size-2 rounded-full ${healthy ? "bg-accent" : "bg-danger"}`} />{name}</span>
              ))}
            </div>
          )}
        </SettingsCard>
        <SettingsCard title="Session">
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs text-muted">Sign out of this device.</p>
            <button className="secondary-button" onClick={onLogout} disabled={loggingOut}>{loggingOut ? <Spinner /> : <LogOut />}Logout</button>
          </div>
        </SettingsCard>
        <div className="md:col-span-2">
          <SettingsCard title="Keyboard">
            <table className="w-full text-xs">
              <tbody>
                {[
                  ["Ctrl/Cmd + 1", "Results"],
                  ["Ctrl/Cmd + 2", "Notifications"],
                  ["Ctrl/Cmd + 3", "Profile"],
                  ["Ctrl/Cmd + 4", "Settings"],
                  ["Ctrl/Cmd + Shift + L", "Toggle theme"],
                ].map(([shortcut, action]) => (
                  <tr key={shortcut} className="border-t border-border first:border-t-0">
                    <td className="py-1.5 font-mono text-[11px]">{shortcut}</td>
                    <td className="py-1.5 text-right text-muted">{action}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </SettingsCard>
        </div>
      </div>
    </div>
  );
}

function SettingsCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-md border border-border bg-surface p-3">
      <h2 className="mb-2 text-xs font-semibold">{title}</h2>
      {children}
    </section>
  );
}

function AppShell({ onLogout }: { onLogout: () => Promise<void> }) {
  const [page, setPage] = useState<Page>("results");
  const [loggingOut, setLoggingOut] = useState(false);
  const [theme, setTheme] = useState<"dark" | "light">(
    () => (document.documentElement.dataset.theme === "light" ? "light" : "dark"),
  );
  const [installPrompt, setInstallPrompt] = useState<InstallPromptEvent | null>(null);

  function applyTheme(next: "dark" | "light") {
    setTheme(next);
    localStorage.setItem("theme", next);
    document.documentElement.dataset.theme = next;
  }

  function toggleTheme() {
    applyTheme(theme === "dark" ? "light" : "dark");
  }

  async function logout() {
    setLoggingOut(true);
    await onLogout();
  }

  useEffect(() => {
    function handleShortcut(event: KeyboardEvent) {
      if (!(event.ctrlKey || event.metaKey)) return;
      if (event.shiftKey && event.key.toLowerCase() === "l") {
        event.preventDefault();
        toggleTheme();
        return;
      }
      const shortcutPages: Record<string, Page> = { "1": "results", "2": "notifications", "3": "profile", "4": "settings" };
      const nextPage = shortcutPages[event.key];
      if (nextPage) {
        event.preventDefault();
        setPage(nextPage);
      }
    }
    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, [theme]);

  useEffect(() => {
    function handleInstallPrompt(event: Event) {
      event.preventDefault();
      setInstallPrompt(event as InstallPromptEvent);
    }
    window.addEventListener("beforeinstallprompt", handleInstallPrompt);
    return () => window.removeEventListener("beforeinstallprompt", handleInstallPrompt);
  }, []);

  return (
    <>
      <header className="shrink-0 select-none border-b border-border bg-surface">
        <div className="flex h-11 items-center justify-between px-3 md:px-4">
          <div className="font-semibold">Unidesk</div>
          <div className="flex items-center gap-1.5">
            <button className="icon-button" onClick={toggleTheme} aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}>
              {theme === "dark" ? <Sun /> : <Moon />}
            </button>
            <button className="secondary-button" onClick={() => void logout()} disabled={loggingOut}>
              {loggingOut ? <Spinner /> : <LogOut />}
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </div>
        <nav className="h-9 overflow-x-auto" aria-label="Main navigation">
          <div className="flex h-full min-w-max px-2 md:px-3">
            {tabs.map(({ page: tabPage, label, icon: Icon }) => (
              <button key={tabPage} onClick={() => setPage(tabPage)} className={`tab-button ${page === tabPage ? "active" : ""}`} aria-current={page === tabPage ? "page" : undefined}>
                <Icon />{label}
              </button>
            ))}
          </div>
        </nav>
      </header>
      <main className="min-h-0 flex-1 overflow-y-auto p-3 md:p-4">
        <div className="mx-auto max-w-5xl">
          {page === "results" && <ResultsPage />}
          {page === "notifications" && <NotificationsPage />}
          {page === "profile" && <ProfilePage />}
          {page === "settings" && <SettingsPage theme={theme} onThemeChange={applyTheme} onLogout={() => void logout()} loggingOut={loggingOut} installPrompt={installPrompt} onInstallComplete={() => setInstallPrompt(null)} />}
        </div>
      </main>
    </>
  );
}

export default function App() {
  const [auth, setAuth] = useState<"checking" | "guest" | "authenticated">("checking");

  useEffect(() => {
    const token = localStorage.getItem(TOKEN_KEY);
    if (!token) { setAuth("guest"); return; }
    api.status()
      .then((valid) => {
        if (valid) setAuth("authenticated");
        else { localStorage.removeItem(TOKEN_KEY); setAuth("guest"); }
      })
      .catch(() => { localStorage.removeItem(TOKEN_KEY); setAuth("guest"); });
  }, []);

  async function logout() {
    try { await api.logout(); }
    finally { localStorage.removeItem(TOKEN_KEY); setAuth("guest"); }
  }

  return (
    <div className="flex h-dvh flex-col bg-bg text-text">
      {auth === "checking" ? (
        <main className="flex min-h-0 flex-1 items-center justify-center text-sm font-semibold">Unidesk</main>
      ) : auth === "guest" ? (
        <Login onAuthenticated={() => setAuth("authenticated")} />
      ) : (
        <AppShell onLogout={logout} />
      )}
      <Footer />
    </div>
  );
}
