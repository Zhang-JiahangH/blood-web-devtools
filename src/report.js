// Evaluate the full-window counters, including events evicted from history.
export function checkReport(data) {
  const problems = [];
  const fields = ['events','remounts','httpErrors','hydrated'];
  const valid = data?.version === 1 && Array.isArray(data.islands) && Array.isArray(data.events)
    && fields.every(k => Number.isSafeInteger(data.totals?.[k]) && data.totals[k] >= 0)
    && data.islands.every(i => typeof i?.ready === 'boolean' && typeof i.mode === 'string' && Array.isArray(i.issues));
  if (!valid) return {ok:false, problems:['Expected a version 1 Blood Web Devtools snapshot']};
  const t = data.totals;
  if (!t.hydrated) problems.push('No hydration captured. Start tracing before boot.');
  if (t.remounts) problems.push(t.remounts + ' remount(s). Compare the initial HTML, props and view.');
  if (t.httpErrors) problems.push(t.httpErrors + ' failed request(s)');
  for (const [index, item] of data.islands.entries()) {
    if (item.issues.length) problems.push('Check markup for island ' + (index + 1));
    if (!item.ready && item.mode === 'eager') problems.push('Eager island ' + (index + 1) + ' has not hydrated');
  }
  return {ok:!problems.length, events:t.events, problems};
}
