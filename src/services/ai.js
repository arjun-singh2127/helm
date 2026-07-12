// AI suggestion service.
//
// If OPENAI_API_KEY is set, we ask an OpenAI-compatible chat endpoint for
// suggestions. Otherwise (and on any failure) we fall back to deterministic
// heuristics computed from the project's data, so the feature always works.

function money(n) {
  return `$${Number(n || 0).toLocaleString('en-US')}`;
}

function daysBetween(a, b) {
  return Math.round((a.getTime() - b.getTime()) / (1000 * 60 * 60 * 24));
}

// Build the plain summary shared by both the heuristic and the LLM prompt.
export function summarizeProject(ctx) {
  const now = new Date();
  const tasks = ctx.tasks || [];
  const milestones = ctx.milestones || [];
  const budgetItems = ctx.budgetItems || [];
  const capital = ctx.capital || [];

  const openTasks = tasks.filter((t) => !t.completed);
  const overdue = openTasks.filter((t) => t.dueDate && new Date(t.dueDate) < now);
  const highPriorityOpen = openTasks.filter((t) => t.priority === 'high');
  const doing = tasks.filter((t) => t.status === 'doing');

  const upcomingMilestones = milestones
    .filter((m) => m.status !== 'done')
    .sort((a, b) => new Date(a.date) - new Date(b.date));
  const slipping = milestones.filter(
    (m) => m.status !== 'done' && new Date(m.date) < now
  );

  const plannedExpense = budgetItems
    .filter((b) => b.type === 'expense')
    .reduce((s, b) => s + (b.plannedAmount || 0), 0);
  const actualExpense = budgetItems
    .filter((b) => b.type === 'expense')
    .reduce((s, b) => s + (b.actualAmount || 0), 0);
  const totalCapital = capital.reduce((s, c) => s + (c.amount || 0), 0);

  return {
    now,
    tasks,
    openTasks,
    overdue,
    highPriorityOpen,
    doing,
    milestones,
    upcomingMilestones,
    slipping,
    plannedExpense,
    actualExpense,
    totalCapital,
  };
}

export function heuristicSuggestions(project, ctx) {
  const s = summarizeProject(ctx);
  const out = [];

  // Next steps
  const nextSteps = [];
  if (s.doing.length > 0) {
    nextSteps.push(
      `Push ${s.doing.length} in-progress task(s) to done before starting new work.`
    );
  }
  const nextHigh = s.highPriorityOpen[0] || s.openTasks[0];
  if (nextHigh) {
    nextSteps.push(`Prioritize "${nextHigh.title}" next.`);
  }
  if (s.upcomingMilestones[0]) {
    const m = s.upcomingMilestones[0];
    nextSteps.push(
      `Prepare for milestone "${m.title}" due ${new Date(m.date).toDateString()}.`
    );
  }
  if (nextSteps.length === 0) {
    nextSteps.push('No open work detected. Add tasks or a milestone to plan ahead.');
  }
  out.push({ kind: 'next_steps', content: nextSteps.join('\n'), source: 'heuristic' });

  // Risks
  const risks = [];
  if (s.overdue.length > 0) {
    risks.push(`${s.overdue.length} task(s) are overdue.`);
  }
  if (s.slipping.length > 0) {
    risks.push(`${s.slipping.length} milestone(s) are past due and not complete.`);
  }
  if (s.highPriorityOpen.length >= 3) {
    risks.push(
      `${s.highPriorityOpen.length} high-priority tasks are still open - consider re-scoping.`
    );
  }
  if (project.status === 'active' && s.tasks.length === 0) {
    risks.push('Project is active but has no tasks defined.');
  }
  if (risks.length === 0) risks.push('No major risks detected.');
  out.push({ kind: 'risks', content: risks.join('\n'), source: 'heuristic' });

  // Budget
  const budget = [];
  if (s.actualExpense > s.plannedExpense && s.plannedExpense > 0) {
    const over = s.actualExpense - s.plannedExpense;
    budget.push(
      `Spending is over plan by ${money(over)} (${money(s.actualExpense)} vs ${money(
        s.plannedExpense
      )}).`
    );
  } else if (s.plannedExpense > 0) {
    budget.push(
      `On budget: ${money(s.actualExpense)} spent of ${money(s.plannedExpense)} planned.`
    );
  } else {
    budget.push('No budget items yet. Add planned expenses to track spend.');
  }
  out.push({ kind: 'budget', content: budget.join('\n'), source: 'heuristic' });

  // Capital / runway
  const capital = [];
  const remaining = s.totalCapital - s.actualExpense;
  if (s.totalCapital > 0) {
    capital.push(
      `Capital ${money(s.totalCapital)}, spent ${money(s.actualExpense)}, remaining ${money(
        remaining
      )}.`
    );
    if (s.actualExpense > 0 && project.startDate) {
      const elapsed = Math.max(1, daysBetween(s.now, new Date(project.startDate)));
      const burnPerDay = s.actualExpense / elapsed;
      if (burnPerDay > 0) {
        const runwayDays = Math.round(remaining / burnPerDay);
        capital.push(`At current burn, runway is ~${runwayDays} day(s).`);
      }
    }
  } else {
    capital.push('No capital sources recorded for this workspace.');
  }
  out.push({ kind: 'capital', content: capital.join('\n'), source: 'heuristic' });

  return out;
}

async function llmSuggestions(project, ctx) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return null;

  const baseUrl = process.env.AI_BASE_URL || 'https://api.openai.com/v1';
  const model = process.env.AI_MODEL || 'gpt-4o-mini';
  const s = summarizeProject(ctx);

  const context = {
    project: { name: project.name, status: project.status, description: project.description },
    openTasks: s.openTasks.map((t) => ({ title: t.title, priority: t.priority, dueDate: t.dueDate })),
    overdueCount: s.overdue.length,
    upcomingMilestones: s.upcomingMilestones.map((m) => ({ title: m.title, date: m.date })),
    plannedExpense: s.plannedExpense,
    actualExpense: s.actualExpense,
    totalCapital: s.totalCapital,
  };

  const prompt = `You are a project management assistant. Given the JSON project context, respond ONLY with a JSON array of objects {"kind","content"} where kind is one of "next_steps","risks","budget","capital". Keep each content under 60 words.\n\nContext:\n${JSON.stringify(
    context
  )}`;

  const res = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.3,
    }),
  });

  if (!res.ok) throw new Error(`LLM request failed: ${res.status}`);
  const data = await res.json();
  const text = data?.choices?.[0]?.message?.content ?? '';
  const match = text.match(/\[[\s\S]*\]/);
  if (!match) throw new Error('LLM returned no JSON array');
  const parsed = JSON.parse(match[0]);
  return parsed
    .filter((p) => p && p.kind && p.content)
    .map((p) => ({ kind: p.kind, content: String(p.content), source: 'ai' }));
}

// Returns an array of { kind, content, source }.
export async function generateSuggestions(project, ctx) {
  try {
    const llm = await llmSuggestions(project, ctx);
    if (llm && llm.length > 0) return llm;
  } catch (err) {
    console.warn('AI provider failed, using heuristics:', err.message);
  }
  return heuristicSuggestions(project, ctx);
}
