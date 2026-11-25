/**
 * Renders a date/time as a locale-independent ISO-ish string ("2026-11-22, 14:30"),
 * always wrapped in dir="ltr".
 *
 * Deliberately NOT next-intl's useFormatter().dateTime() with the active locale: ICU's
 * 'ar' numeric-date pattern embeds RLM (U+200F) marks between each digit group so the
 * string reads correctly when placed directly in RTL text. Wrapping that string in a
 * forced dir="ltr" span (needed to keep two such dates in a "{start} — {end}" range
 * from swapping places under the bidi algorithm) fights those embedded marks and
 * scrambles the digits instead -- confirmed live with an isolated repro. A single
 * fixed locale sidesteps the whole class of bug and reads unambiguously regardless of
 * UI language.
 */
export function LtrDate({
  value,
  options,
}: {
  value: Date;
  options: Intl.DateTimeFormatOptions;
}) {
  return <span dir="ltr">{new Intl.DateTimeFormat('en-CA', options).format(value)}</span>;
}

/**
 * For a "start — end" pair specifically: two SEPARATE dir="ltr" isolates (one per
 * date) each render correctly in isolation, but the bidi algorithm is still free to
 * reorder the two isolates relative to each other inside an RTL paragraph -- confirmed
 * live, it swapped them. Formatting both dates into one string and wrapping that in a
 * single isolate removes the ambiguity, since there's nothing left to reorder against.
 */
export function LtrDateRange({
  start,
  end,
  options,
}: {
  start: Date;
  end: Date;
  options: Intl.DateTimeFormatOptions;
}) {
  const formatter = new Intl.DateTimeFormat('en-CA', options);
  return (
    <span dir="ltr">
      {formatter.format(start)} — {formatter.format(end)}
    </span>
  );
}
