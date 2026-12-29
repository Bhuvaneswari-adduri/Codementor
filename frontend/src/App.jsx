import { useEffect, useMemo, useState } from "react";
import {
    createSession,
    deleteSession,
    generatePractice,
    getSession,
    listSessions,
    patchSession,
} from "./api";

const MAX_CODE = 5000;
const MAX_ERROR = 2000;
const MAX_QUESTION = 500;

function detectLanguageFromCode(code, errorMsg = "") {
    const text = `${code || ""}\n${errorMsg || ""}`;
    if (!text.trim()) return null;

    if (
        /\b(public\s+class|private\s+static\s+void\s+main|System\.out\.println|import\s+java\.|NullPointerException|ArrayIndexOutOfBoundsException)\b/.test(
            text
        )
    ) {
        return "java";
    }

    if (
        /\b(def\s+\w+\s*\(|elif\b|self\.|None\b|True\b|False\b|KeyError:|IndexError:|IndentationError:|Traceback \(most recent call last\))\b/.test(
            text
        ) ||
        /^\s*from\s+\w+\s+import\s+/m.test(text)
    ) {
        return "python";
    }

    if (
        /\b(console\.(log|error|warn)|const\s+\w+|let\s+\w+|=>|useEffect\s*\(|useState\s*\(|document\.|Cannot read properties of (null|undefined)|TypeError:)\b/.test(
            text
        )
    ) {
        return "javascript";
    }

    return null;
}

function extractCorrectedCode(session) {
    const analysis = session?.analysis || {};
    const candidates = [
        analysis.corrected_code,
        analysis.fixed_code,
        analysis.suggested_fix,
        analysis.correction,
        session?.corrected_code,
        session?.fixed_code,
    ];
    for (const val of candidates) {
        if (typeof val === "string" && val.trim()) return val;
    }
    return "";
}

function extractExplanationList(session) {
    const analysis = session?.analysis || {};
    const errors = Array.isArray(analysis.errors) ? analysis.errors : [];
    if (errors.length > 0) return errors;

    const fallbackText =
        analysis.explanation ||
        analysis.summary ||
        session?.explanation ||
        session?.error_message ||
        session?.question ||
        "";

    if (typeof fallbackText === "string" && fallbackText.trim()) {
        return [
            {
                problem: "Error Explanation",
                cause: fallbackText.trim(),
            },
        ];
    }
    return [];
}

function normalizeCodeForCompare(code) {
    return (code || "")
        .replace(/\/\/.*$/gm, "")
        .replace(/#.*$/gm, "")
        .replace(/\s+/g, " ")
        .trim()
        .toLowerCase();
}

function evaluatePracticeAttempt(attempt, item, fallbackFix) {
    const trimmed = (attempt || "").trim();
    const solution =
        item.solution_code ||
        item.sample_answer ||
        item.fixed_code ||
        fallbackFix ||
        "";

    if (!trimmed) {
        return {
            status: "incorrect",
            feedback: "No answer submitted yet. Here is the fix and explanation.",
            output: "",
            solution,
        };
    }

    const normAttempt = normalizeCodeForCompare(trimmed);
    const normSolution = normalizeCodeForCompare(solution);

    const exactOrCloseMatch =
        Boolean(normSolution) &&
        (normAttempt === normSolution ||
            (normAttempt.length > 20 && normSolution.includes(normAttempt)));

    if (exactOrCloseMatch || (item.is_correct === true && trimmed.length > 0)) {
        return {
            status: "correct",
            feedback: "Nice work — your solution matches the expected logic.",
            output:
                item.expected_output ||
                item.output ||
                "Program ran with no errors (verify in your runtime).",
            solution,
        };
    }

    return {
        status: "incorrect",
        feedback: "Not quite a match yet — compare your attempt with the fix below.",
        output: "",
        solution,
    };
}

function PracticeQuestionCard({ item, index, language, fallbackFix }) {
    const [isOpen, setIsOpen] = useState(false);
    const [showHint, setShowHint] = useState(false);
    const [userAnswer, setUserAnswer] = useState("");
    const [result, setResult] = useState(null);

    function handleCheckAnswer(e) {
        e.preventDefault();
        setResult(evaluatePracticeAttempt(userAnswer, item, fallbackFix));
    }

    return (
        <div className="border rounded-3 p-3 mb-3 bg-white shadow-sm">
            <div className="d-flex flex-wrap justify-content-between align-items-start gap-2">
                <div className="pe-2">
                    <div className="d-flex flex-wrap align-items-center gap-2 mb-1">
                        <span className="badge text-bg-light border text-uppercase">
                            {language}
                        </span>
                        <span className="badge text-bg-light border text-capitalize">
                            Q{index + 1} · {item.difficulty || "beginner"}
                        </span>
                        {result?.status === "correct" && (
                            <span className="badge text-bg-success">Correct</span>
                        )}
                        {result?.status === "incorrect" && (
                            <span className="badge text-bg-warning text-dark">Needs Fix</span>
                        )}
                    </div>
                    <div className="fw-semibold text-dark">{item.question}</div>
                </div>

                <button
                    type="button"
                    className={`btn btn-sm ${isOpen ? "cm-btn-secondary" : "cm-btn-primary"}`}
                    onClick={() => setIsOpen((prev) => !prev)}
                >
                    {isOpen ? "Close" : "Answer Question"}
                </button>
            </div>

            {isOpen && (
                <form onSubmit={handleCheckAnswer} className="mt-3 pt-3 border-top">
                    <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
                        <label className="small fw-semibold text-muted mb-0">
                            Your Answer / Fix
                        </label>
                        {item.hint && (
                            <button
                                type="button"
                                className="btn btn-sm cm-btn-secondary"
                                onClick={() => setShowHint((h) => !h)}
                            >
                                {showHint ? "Hide Hint" : "Show Hint"}
                            </button>
                        )}
                    </div>

                    {showHint && (
                        <div className="alert alert-warning py-2 px-3 mb-2 small">
                            <strong>Hint:</strong> {item.hint}
                        </div>
                    )}

                    <textarea
                        rows={5}
                        className="form-control cm-code-box mb-3"
                        value={userAnswer}
                        onChange={(e) => setUserAnswer(e.target.value)}
                        placeholder={`Write your ${language} answer or corrected snippet...`}
                    />

                    <div className="d-flex flex-wrap gap-2">
                        <button type="submit" className="btn btn-sm cm-btn-primary">
                            Submit Answer
                        </button>
                        {result && (
                            <button
                                type="button"
                                className="btn btn-sm cm-btn-secondary"
                                onClick={() => setResult(null)}
                            >
                                Try Again
                            </button>
                        )}
                    </div>

                    {result?.status === "correct" && (
                        <div className="mt-3 rounded-3 border border-success bg-success-subtle bg-opacity-25 p-3">
                            <div className="fw-semibold text-success small mb-1">
                                {result.feedback}
                            </div>
                            <div className="small fw-semibold text-dark mb-1">Output:</div>
                            <pre className="cm-code-box mb-0">{result.output}</pre>
                        </div>
                    )}

                    {result?.status === "incorrect" && (
                        <div className="mt-3 rounded-3 border border-danger-subtle bg-light p-3">
                            <div className="fw-semibold text-danger small mb-2">
                                {result.feedback}
                            </div>
                            <div className="small fw-semibold text-success mb-1">
                                Correct Answer / Fix:
                            </div>
                            <pre className="cm-code-box mb-2">
                                {result.solution || "// Solution not provided by backend."}
                            </pre>
                            {item.explanation && (
                                <div className="small text-secondary">{item.explanation}</div>
                            )}
                        </div>
                    )}
                </form>
            )}
        </div>
    );
}

export default function App() {
    const [activeTab, setActiveTab] = useState("dashboard");

    // Submission form state (auto-detects unless manually overridden)
    const [sessionTitle, setSessionTitle] = useState("");
    const [language, setLanguage] = useState("python");
    const [languageManualOverride, setLanguageManualOverride] = useState(false);
    const [difficulty, setDifficulty] = useState("beginner");
    const [codeSnippet, setCodeSnippet] = useState("");
    const [errorMessage, setErrorMessage] = useState("");
    const [question, setQuestion] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const [submitError, setSubmitError] = useState("");

    // Active session state
    const [activeSession, setActiveSession] = useState(null);
    const [loadingSession, setLoadingSession] = useState(false);
    const [modalType, setModalType] = useState(null);
    const [showCorrectedCode, setShowCorrectedCode] = useState(false);
    const [feedbackBusy, setFeedbackBusy] = useState(false);
    const [practiceBusy, setPracticeBusy] = useState(false);
    const [practiceError, setPracticeError] = useState("");

    // History state
    const [history, setHistory] = useState([]);
    const [filterLanguage, setFilterLanguage] = useState("all");
    const [filterDifficulty, setFilterDifficulty] = useState("all");
    const [loadingHistory, setLoadingHistory] = useState(false);
    const [historyError, setHistoryError] = useState("");

    const hasAnyInput = useMemo(
        () => Boolean(codeSnippet.trim() || errorMessage.trim() || question.trim()),
        [codeSnippet, errorMessage, question]
    );

    function resetNewSessionForm() {
        setSessionTitle("");
        setCodeSnippet("");
        setErrorMessage("");
        setQuestion("");
        setSubmitError("");
        setLanguage("python");
        setLanguageManualOverride(false);
        setDifficulty("beginner");
    }

    function handleCodeChange(nextCode) {
        setCodeSnippet(nextCode);
        if (!languageManualOverride) {
            const detected = detectLanguageFromCode(nextCode, errorMessage);
            if (detected) setLanguage(detected);
        }
    }

    function handleErrorChange(nextError) {
        setErrorMessage(nextError);
        if (!languageManualOverride) {
            const detected = detectLanguageFromCode(codeSnippet, nextError);
            if (detected) setLanguage(detected);
        }
    }

    async function loadHistory(lang = filterLanguage, diff = filterDifficulty) {
        setLoadingHistory(true);
        setHistoryError("");
        try {
            const items = await listSessions({ language: lang, difficulty: diff });
            setHistory(items);
            return items;
        } catch (err) {
            setHistoryError(err.message || "Could not load history.");
            return [];
        } finally {
            setLoadingHistory(false);
        }
    }

    useEffect(() => {
        let cancelled = false;
        (async () => {
            const items = await loadHistory(filterLanguage, filterDifficulty);
            if (cancelled || !items.length) return;
            setActiveSession((prev) => {
                if (prev) return prev;
                handleSelectHistory(items[0].id);
                return prev;
            });
        })();
        return () => {
            cancelled = true;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [filterLanguage, filterDifficulty]);

    useEffect(() => {
        if (!modalType) return;
        const onKey = (e) => e.key === "Escape" && setModalType(null);
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [modalType]);

    async function handleAnalyze(e) {
        e.preventDefault();
        setSubmitError("");
        if (!hasAnyInput) {
            setSubmitError(
                "Please enter at least a code snippet, an error message, or a question."
            );
            return;
        }

        const finalLanguage =
            (!languageManualOverride &&
                detectLanguageFromCode(codeSnippet, errorMessage)) ||
            language;

        setSubmitting(true);
        try {
            const payload = {
                language: finalLanguage,
                difficulty,
                code_snippet: codeSnippet || null,
                error_message: errorMessage || null,
                question: question || null,
            };
            if (sessionTitle.trim()) payload.title = sessionTitle.trim();

            const created = await createSession(payload);
            setActiveSession({
                ...created,
                language: created?.language || finalLanguage,
            });
            setModalType(null);
            setShowCorrectedCode(false);
            setPracticeError("");
            setActiveTab("dashboard");
            await loadHistory(filterLanguage, filterDifficulty);
            resetNewSessionForm();
        } catch (err) {
            setSubmitError(err.message || "Analysis failed.");
        } finally {
            setSubmitting(false);
        }
    }

    async function handleSelectHistory(id) {
        setLoadingSession(true);
        setSubmitError("");
        setPracticeError("");
        try {
            const detail = await getSession(id);
            setActiveSession(detail);
            setModalType(null);
            setShowCorrectedCode(false);
        } catch (err) {
            setSubmitError(err.message || "Failed to reopen session.");
        } finally {
            setLoadingSession(false);
        }
    }

    async function handleHelpful(value) {
        if (!activeSession || feedbackBusy) return;
        setFeedbackBusy(true);
        try {
            const updated = await patchSession(activeSession.id, { helpful: value });
            setActiveSession((prev) => ({ ...prev, ...updated }));
            setHistory((prev) =>
                prev.map((row) =>
                    row.id === updated.id ? { ...row, helpful: updated.helpful } : row
                )
            );
        } finally {
            setFeedbackBusy(false);
        }
    }

    async function handleDifficultyChange(newDifficulty) {
        if (!activeSession || feedbackBusy) return;
        setFeedbackBusy(true);
        try {
            const updated = await patchSession(activeSession.id, {
                difficulty: newDifficulty,
            });
            setActiveSession((prev) => ({ ...prev, ...updated }));
        } finally {
            setFeedbackBusy(false);
        }
    }

    async function handleDeleteSession(id, e) {
        e.stopPropagation();
        try {
            await deleteSession(id);
            if (activeSession?.id === id) setActiveSession(null);
            setHistory((prev) => prev.filter((row) => row.id !== id));
        } catch (err) {
            setHistoryError(err.message || "Failed to delete session.");
        }
    }

    async function handleGeneratePractice() {
        if (!activeSession || practiceBusy) return;
        setPracticeBusy(true);
        setPracticeError("");
        try {
            const generated = await generatePractice(activeSession.id);
            const list = Array.isArray(generated) ? generated : [];
            setActiveSession((prev) =>
                prev
                    ? {
                        ...prev,
                        practice_questions: [
                            ...(prev.practice_questions || []),
                            ...list,
                        ],
                    }
                    : prev
            );
        } catch (err) {
            setPracticeError(err.message || "Could not generate practice questions.");
        } finally {
            setPracticeBusy(false);
        }
    }

    const analysis = activeSession?.analysis || {};
    const explanations = extractExplanationList(activeSession);
    const hints = Array.isArray(analysis.hints) ? analysis.hints : [];
    const correctedCode = extractCorrectedCode(activeSession);
    const practiceQuestions = Array.isArray(activeSession?.practice_questions)
        ? activeSession.practice_questions
        : [];
    const helpfulCount = history.filter((h) => h.helpful === true).length;

    return (
        <div className="min-vh-100 d-flex flex-column">
            <header className="cm-topbar mb-4">
                <div className="container d-flex flex-wrap align-items-center justify-content-between gap-3">
                    <div className="d-flex align-items-center gap-2">
                        <span className="cm-nav-mark">CM</span>
                        <div>
                            <div className="fw-bold cm-heading lh-1">CodeMentor</div>
                            <div className="small text-muted">Guided Debugging Dashboard</div>
                        </div>
                    </div>

                    <div className="d-flex flex-wrap align-items-center gap-2">
                        <button
                            type="button"
                            className={`cm-tab-btn ${activeTab === "dashboard" ? "active" : ""}`}
                            onClick={() => setActiveTab("dashboard")}
                        >
                            Dashboard
                        </button>
                        <button
                            type="button"
                            className="btn cm-btn-primary btn-sm px-3 py-2"
                            onClick={() => {
                                resetNewSessionForm();
                                setActiveTab("submission");
                            }}
                        >
                            + New Debug Session
                        </button>
                    </div>
                </div>
            </header>

            <main className="container flex-grow-1 pb-5" style={{ maxWidth: "1180px" }}>
                <div className="row g-3 mb-4">
                    <div className="col-6 col-md-4">
                        <div className="cm-card py-3">
                            <div className="small text-muted">History</div>
                            <div className="fs-4 fw-bold cm-heading">{history.length}</div>
                        </div>
                    </div>
                    <div className="col-6 col-md-4">
                        <div className="cm-card py-3">
                            <div className="small text-muted">Marked Helpful</div>
                            <div className="fs-4 fw-bold cm-heading">{helpfulCount}</div>
                        </div>
                    </div>
                    <div className="col-12 col-md-4">
                        <div className="cm-card py-3">
                            <div className="small text-muted">Practice Questions</div>
                            <div className="fs-4 fw-bold cm-heading">
                                {practiceQuestions.length}
                            </div>
                        </div>
                    </div>
                </div>

                {activeTab === "submission" ? (
                    <section className="cm-card">
                        <div className="d-flex justify-content-between align-items-center mb-3">
                            <div>
                                <h1 className="h5 mb-1">New Debug Session</h1>
                                <p className="text-muted small mb-0">
                                    Static guidance only — code is never executed.
                                </p>
                            </div>
                            <button
                                type="button"
                                className="btn btn-sm cm-btn-secondary"
                                onClick={() => setActiveTab("dashboard")}
                            >
                                Back to Dashboard
                            </button>
                        </div>

                        <form onSubmit={handleAnalyze}>
                            <div className="row g-3 mb-3">
                                <div className="col-md-6">
                                    <label className="form-label small fw-semibold">Title</label>
                                    <input
                                        type="text"
                                        className="form-control"
                                        placeholder="e.g., KeyError in get_user_role"
                                        value={sessionTitle}
                                        onChange={(e) => setSessionTitle(e.target.value)}
                                    />
                                </div>
                                <div className="col-md-3">
                                    <div className="d-flex justify-content-between align-items-center">
                                        <label className="form-label small fw-semibold mb-1">
                                            Language
                                        </label>
                                        {!languageManualOverride && (
                                            <span className="badge text-bg-light border small">
                                                Auto
                                            </span>
                                        )}
                                    </div>
                                    <select
                                        className="form-select"
                                        value={language}
                                        onChange={(e) => {
                                            setLanguageManualOverride(true);
                                            setLanguage(e.target.value);
                                        }}
                                    >
                                        <option value="python">Python</option>
                                        <option value="javascript">JavaScript</option>
                                        <option value="java">Java</option>
                                    </select>
                                </div>
                                <div className="col-md-3">
                                    <label className="form-label small fw-semibold">Difficulty</label>
                                    <select
                                        className="form-select"
                                        value={difficulty}
                                        onChange={(e) => setDifficulty(e.target.value)}
                                    >
                                        <option value="beginner">Beginner</option>
                                        <option value="intermediate">Intermediate</option>
                                        <option value="advanced">Advanced</option>
                                    </select>
                                </div>
                            </div>

                            <div className="mb-3">
                                <div className="d-flex justify-content-between small mb-1">
                                    <span className="fw-semibold">Type here</span>
                                    <span className="text-muted">
                                        {codeSnippet.length}/{MAX_CODE}
                                    </span>
                                </div>
                                <textarea
                                    rows={8}
                                    maxLength={MAX_CODE}
                                    className="form-control cm-code-box"
                                    value={codeSnippet}
                                    onChange={(e) => handleCodeChange(e.target.value)}
                                />
                            </div>

                            <div className="row g-3 mb-3">
                                <div className="col-md-6">
                                    <div className="d-flex justify-content-between small mb-1">
                                        <span className="fw-semibold">Error Message</span>
                                        <span className="text-muted">
                                            {errorMessage.length}/{MAX_ERROR}
                                        </span>
                                    </div>
                                    <textarea
                                        rows={3}
                                        maxLength={MAX_ERROR}
                                        className="form-control cm-code-box"
                                        value={errorMessage}
                                        onChange={(e) => handleErrorChange(e.target.value)}
                                    />
                                </div>
                                <div className="col-md-6">
                                    <div className="d-flex justify-content-between small mb-1">
                                        <span className="fw-semibold">Question</span>
                                        <span className="text-muted">
                                            {question.length}/{MAX_QUESTION}
                                        </span>
                                    </div>
                                    <textarea
                                        rows={3}
                                        maxLength={MAX_QUESTION}
                                        className="form-control"
                                        value={question}
                                        onChange={(e) => setQuestion(e.target.value)}
                                    />
                                </div>
                            </div>

                            {submitError && (
                                <div className="alert alert-danger py-2">{submitError}</div>
                            )}

                            <button
                                type="submit"
                                className="btn cm-btn-primary"
                                disabled={submitting}
                            >
                                {submitting ? "Analyzing..." : "Analyze & Save Session"}
                            </button>
                        </form>
                    </section>
                ) : (
                    <div className="row g-4 align-items-start">
                        <aside className="col-lg-4">
                            <div className="cm-card">
                                <div className="d-flex justify-content-between align-items-center mb-3">
                                    <h2 className="h6 mb-0 fw-bold">History</h2>
                                    <div className="d-flex gap-1">
                                        <select
                                            className="form-select form-select-sm"
                                            value={filterLanguage}
                                            onChange={(e) => setFilterLanguage(e.target.value)}
                                        >
                                            <option value="all">All langs</option>
                                            <option value="python">Python</option>
                                            <option value="javascript">JS</option>
                                            <option value="java">Java</option>
                                        </select>
                                        <select
                                            className="form-select form-select-sm"
                                            value={filterDifficulty}
                                            onChange={(e) => setFilterDifficulty(e.target.value)}
                                        >
                                            <option value="all">All levels</option>
                                            <option value="beginner">Beginner</option>
                                            <option value="intermediate">Intermediate</option>
                                            <option value="advanced">Advanced</option>
                                        </select>
                                    </div>
                                </div>

                                {historyError && (
                                    <div className="alert alert-danger py-2 small">
                                        {historyError}
                                    </div>
                                )}

                                {loadingHistory ? (
                                    <div className="text-muted small py-3">Loading...</div>
                                ) : (
                                    <div className="d-flex flex-column gap-2">
                                        {history.map((item) => (
                                            <div
                                                key={item.id}
                                                role="button"
                                                tabIndex={0}
                                                className={`cm-history-item ${activeSession?.id === item.id ? "active" : ""
                                                    }`}
                                                onClick={() => handleSelectHistory(item.id)}
                                            >
                                                <div className="d-flex justify-content-between align-items-start gap-2">
                                                    <div className="fw-semibold small">{item.title}</div>
                                                    <button
                                                        type="button"
                                                        className="btn btn-sm btn-link text-danger p-0 text-decoration-none"
                                                        onClick={(e) => handleDeleteSession(item.id, e)}
                                                    >
                                                        ×
                                                    </button>
                                                </div>
                                                <div className="d-flex gap-2 mt-2">
                                                    <span className="badge text-bg-light border text-uppercase">
                                                        {item.language}
                                                    </span>
                                                    <span className="badge text-bg-light border text-capitalize">
                                                        {item.difficulty}
                                                    </span>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </aside>

                        <section className="col-lg-8">
                            <div className="cm-card">
                                {loadingSession ? (
                                    <div className="text-muted py-4">Loading session...</div>
                                ) : !activeSession ? (
                                    <div className="text-muted py-4">
                                        Create a <strong>New Debug Session</strong> to analyze your
                                        error, view hints, and practice.
                                    </div>
                                ) : (
                                    <>
                                        <div className="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-3">
                                            <div>
                                                <h1 className="h5 mb-1">{activeSession.title}</h1>
                                                <div className="small text-muted text-uppercase">
                                                    {activeSession.language} · {activeSession.difficulty}
                                                </div>
                                            </div>
                                            <span className="badge cm-badge-concept px-3 py-2">
                                                {analysis.concept || "Guided Debug"}
                                            </span>
                                        </div>

                                        <div className="cm-disclaimer mb-3">
                                            Static guidance only — code is never executed.
                                        </div>

                                        {explanations.map((err, idx) => (
                                            <div
                                                key={idx}
                                                className="border rounded-3 p-3 mb-3 bg-danger-subtle bg-opacity-25"
                                            >
                                                <div className="fw-semibold text-danger">
                                                    {err.line ? `Line ${err.line}: ` : ""}
                                                    {err.problem || "Error Explanation"}
                                                </div>
                                                <div className="small text-secondary mt-1">
                                                    {err.cause}
                                                </div>
                                            </div>
                                        ))}

                                        {showCorrectedCode && (
                                            <div className="mb-3 rounded-3 border border-success-subtle bg-light p-3">
                                                <div className="d-flex justify-content-between align-items-center mb-2">
                                                    <span className="small fw-semibold text-success">
                                                        Corrected Code
                                                    </span>
                                                    <div className="d-flex gap-2">
                                                        {correctedCode && (
                                                            <button
                                                                type="button"
                                                                className="btn btn-sm btn-outline-secondary py-0 px-2"
                                                                onClick={() =>
                                                                    navigator.clipboard?.writeText(correctedCode)
                                                                }
                                                            >
                                                                Copy Fix
                                                            </button>
                                                        )}
                                                        <button
                                                            type="button"
                                                            className="btn btn-sm btn-outline-secondary py-0 px-2"
                                                            onClick={() => setShowCorrectedCode(false)}
                                                        >
                                                            Hide
                                                        </button>
                                                    </div>
                                                </div>
                                                <pre className="cm-code-box mb-0">
                                                    {correctedCode ||
                                                        "// Backend did not return corrected_code for this session yet."}
                                                </pre>
                                            </div>
                                        )}

                                        <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 border-top pt-3 mb-4">
                                            <div className="d-flex flex-wrap gap-2">
                                                <button
                                                    type="button"
                                                    className="btn cm-btn-secondary btn-sm"
                                                    onClick={() => setModalType("hints")}
                                                >
                                                    Hints ({hints.length})
                                                </button>
                                                <button
                                                    type="button"
                                                    className="btn cm-btn-secondary btn-sm"
                                                    onClick={() => {
                                                        setShowCorrectedCode(true);
                                                        setModalType("fix");
                                                    }}
                                                >
                                                    Suggested Fix
                                                </button>
                                                <button
                                                    type="button"
                                                    className="btn cm-btn-primary btn-sm"
                                                    disabled={practiceBusy}
                                                    onClick={handleGeneratePractice}
                                                >
                                                    {practiceBusy
                                                        ? "Generating..."
                                                        : `Practice (${practiceQuestions.length})`}
                                                </button>
                                            </div>

                                            <div className="d-flex align-items-center gap-2 small">
                                                <span>Helpful?</span>
                                                <button
                                                    type="button"
                                                    className={`btn btn-sm ${activeSession.helpful === true
                                                        ? "btn-success"
                                                        : "btn-outline-secondary"
                                                        }`}
                                                    disabled={feedbackBusy}
                                                    onClick={() => handleHelpful(true)}
                                                >
                                                    Yes
                                                </button>
                                                <button
                                                    type="button"
                                                    className={`btn btn-sm ${activeSession.helpful === false
                                                        ? "btn-danger"
                                                        : "btn-outline-secondary"
                                                        }`}
                                                    disabled={feedbackBusy}
                                                    onClick={() => handleHelpful(false)}
                                                >
                                                    No
                                                </button>
                                                <select
                                                    className="form-select form-select-sm w-auto"
                                                    value={activeSession.difficulty}
                                                    disabled={feedbackBusy}
                                                    onChange={(e) => handleDifficultyChange(e.target.value)}
                                                >
                                                    <option value="beginner">beginner</option>
                                                    <option value="intermediate">intermediate</option>
                                                    <option value="advanced">advanced</option>
                                                </select>
                                            </div>
                                        </div>

                                        {practiceError && (
                                            <div className="alert alert-danger py-2 small">
                                                {practiceError}
                                            </div>
                                        )}

                                        <div className="border-top pt-3">
                                            <h2 className="h6 fw-bold mb-3">
                                                Practice Questions (Question first → Submit → Output or Fix)
                                            </h2>
                                            {practiceQuestions.length === 0 ? (
                                                <div className="text-muted small">
                                                    Click <strong>Practice</strong> to generate questions.
                                                </div>
                                            ) : (
                                                practiceQuestions.map((item, idx) => (
                                                    <PracticeQuestionCard
                                                        key={item.id ?? idx}
                                                        index={idx}
                                                        item={item}
                                                        language={activeSession.language || language}
                                                        fallbackFix={correctedCode}
                                                    />
                                                ))
                                            )}
                                        </div>
                                    </>
                                )}
                            </div>
                        </section>
                    </div>
                )}
            </main>

            {modalType && (
                <div
                    className="cm-modal-backdrop"
                    role="dialog"
                    aria-modal="true"
                    onClick={() => setModalType(null)}
                >
                    <div className="cm-modal-card" onClick={(e) => e.stopPropagation()}>
                        <div className="cm-modal-header">
                            <h2 className="h6 mb-0 cm-heading">
                                {modalType === "hints" ? "Debugging Hints" : "Suggested Fix"}
                            </h2>
                            <button
                                type="button"
                                className="cm-modal-close"
                                onClick={() => setModalType(null)}
                            >
                                ×
                            </button>
                        </div>
                        <div className="cm-modal-body">
                            {modalType === "hints" ? (
                                <ol className="mb-0 ps-3">
                                    {hints.map((h, i) => (
                                        <li key={i} className="mb-2 small">
                                            {h}
                                        </li>
                                    ))}
                                </ol>
                            ) : (
                                <pre className="cm-code-box mb-0">
                                    {correctedCode || "// No corrected code returned yet."}
                                </pre>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}