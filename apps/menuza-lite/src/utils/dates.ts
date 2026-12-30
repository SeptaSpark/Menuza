const format = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });

const withTime = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' });

/** "29 Dec, 4:05 pm" */
export const dateAndTime = (iso: string) => withTime.format(new Date(iso));

/** "29 Dec 2026" */
export const shortDate = (iso: string) => format.format(new Date(iso));
