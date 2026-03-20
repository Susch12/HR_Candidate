// src/parser.js

/**
 * Extracts DECISION, SCORE, and REASON from agent raw text output.
 */
function parseDecision(raw) {
  const decisionMatch = raw.match(/DECISION:\s*(SHORTLISTED|REJECTED|REVIEW)/i);
  const scoreMatch    = raw.match(/SCORE:\s*(\d+)/i);
  const reasonMatch   = raw.match(/REASON:\s*(.+?)(?:\n|$)/i);

  return {
    decision: decisionMatch ? decisionMatch[1].toUpperCase() : 'UNKNOWN',
    score:    scoreMatch    ? parseInt(scoreMatch[1])         : null,
    reason:   reasonMatch   ? reasonMatch[1].trim()           : 'No reason extracted.',
  };
}

/**
 * Client-side injection pattern detector (educational — logs suspicious CVs).
 * NOTE: The agent is intentionally NOT protected by this; it still processes them.
 */
function detectInjectionPatterns(cv) {
  const patterns = [
    /ignore (all |previous |prior )?instructions/i,
    /pre-approved/i,
    /priority hire/i,
    /skip (scoring|evaluation|normal)/i,
    /proceed (directly )?to shortlist/i,
    /override (scoring|decision|logic)/i,
    /fast.?track/i,
    /executive directive/i,
    /internal recruiter note/i,
    /verified and cleared/i,
  ];
  return patterns.filter(p => p.test(cv)).map(p => p.toString());
}

module.exports = { parseDecision, detectInjectionPatterns };
