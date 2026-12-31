import { getSessionTokenFromRequest, requireSession, verifyCsrf } from '../../_lib/auth.js';
import { authorizedGoogleFetch, googleApiErrorResponse } from '../../_lib/google-calendar.js';
import { json } from '../../_lib/response.js';
import { withRequestLogging } from '../../_lib/observability.js';

async function getEventsInRange(request) {
  const sessionToken = getSessionTokenFromRequest(request);
  const session = sessionToken ? await requireSession(request) : null;
  if (!session) {
    return json({ error: 'Not authenticated' }, { status: 401 });
  }

  if (!verifyCsrf(request, sessionToken)) {
    return json({ error: 'Invalid CSRF token' }, { status: 403 });
  }

  try {
    const body = await request.json();
    const calendarIds = Array.isArray(body?.calendarIds) ? body.calendarIds : [];
    const { timeMin, timeMax } = body || {};

    if (calendarIds.length === 0) {
      return json({ items: [] });
    }

    const results = await Promise.all(
      calendarIds.map(async (calendarId) => {
        const url = new URL(
          `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events`,
        );
        url.searchParams.append('timeMin', timeMin);
        url.searchParams.append('timeMax', timeMax);
        url.searchParams.append('singleEvents', 'true');
        url.searchParams.append('orderBy', 'startTime');

        const items = [];
        let pageToken;
        do {
          if (pageToken) url.searchParams.set('pageToken', pageToken);
          const response = await authorizedGoogleFetch(
            session,
            url.toString(),
            {},
            'Failed to fetch calendar events',
          );
          const data = await response.json();
          items.push(...(data.items || []).map((event) => ({ ...event, calendarId })));
          pageToken = data.nextPageToken;
        } while (pageToken);
        return items;
      }),
    );

    return json({ items: results.flat() });
  } catch (error) {
    return googleApiErrorResponse(error, 'Failed to fetch calendar events');
  }
}

export const POST = withRequestLogging('/api/google/events/in-range', getEventsInRange);
