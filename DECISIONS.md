# Architectural & Design Decisions

## Prompt Design & Safety
We isolate learner submissions inside explicit delimiters and instruct the model to treat code, comments, error messages, and tracebacks strictly as data rather than instructions. Responses are constrained to JSON and validated by field before persisting, so malformed LLM output returns HTTP 502 instead of crashing or fabricating explanations. Findings are framed as likely causes because code is never executed.

## Difficulty Assignment
The LLM assigns an initial `beginner`, `intermediate`, or `advanced` difficulty during analysis, and learners can override it via `PATCH /api/sessions/{id}/`. This keeps onboarding friction low while letting students correct misclassifications.

## Failure Handling
Input validation enforces character limits and non-empty submissions (HTTP 400). Network timeouts, provider errors, or invalid JSON return clean error messages (HTTP 502), and the React UI preserves loading, empty, and error states while rendering all code as plain text.

## Skipped Scope & Future Improvements
Per the guardrails, we skipped code execution/sandboxing, auth, streaming, and cloud deployment. Next improvements would add automated API/serializer tests, retry/backoff logic for LLM calls, and a concept-frequency dashboard.