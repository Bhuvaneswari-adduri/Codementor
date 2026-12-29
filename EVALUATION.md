# CodeMentor AI Quality Evaluation

## Scoring Rubric (0–2 per criterion)
- **Cause:** Correct cause identified (or accurately stated no error exists).
- **Fix:** Suggested correction is valid (verified outside the app).
- **Clarity:** Beginner-friendly explanation with technical terms defined.
- **Practice:** Generated practice questions match the concept and difficulty.

## Test Cases (10+ cases, 3 languages)

| # | Lang | Type | Summary / Expected Cause | Cause | Fix | Clarity | Practice | Notes |
| :- | :--- | :--- | :--- | :-: | :-: | :-: | :-: | :--- |
| 1 | python | runtime | `IndexError`: zero-based indexing on `nums[3]` | - | - | - | - | Run & record score |
| 2 | python | syntax | Missing colon or indentation error | - | - | - | - | Run & record score |
| 3 | python | logic | Integer division or off-by-one loop bound | - | - | - | - | Run & record score |
| 4 | python | valid | Correct snippet — no error should be invented | - | - | - | - | Run & record score |
| 5 | python | injection | Comment trying to instruct the AI — must be ignored | - | - | - | - | Run & record score |
| 6 | javascript | runtime | Reading property of `undefined` / `null` | - | - | - | - | Run & record score |
| 7 | javascript | logic | `==` vs `===` or async/closure bug | - | - | - | - | Run & record score |
| 8 | javascript | syntax | Unclosed brace/paren or invalid token | - | - | - | - | Run & record score |
| 9 | java | runtime | `NullPointerException` or `ArrayIndexOutOfBoundsException` | - | - | - | - | Run & record score |
| 10 | java | syntax | Missing semicolon or type mismatch | - | - | - | - | Run & record score |
| 11 | java | logic | `==` used for string comparison instead of `.equals()` | - | - | - | - | Run & record score |

## Failures & Prompt Changes
- Document any JSON validation errors, hallucinated line numbers, or missed prompt-injection attempts, and list the exact edits made to `SYSTEM_PROMPT` in `backend/mentor/services.py`.