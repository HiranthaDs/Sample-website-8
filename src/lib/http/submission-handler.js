/** Keep unexpected submission failures in the API's JSON response contract. */
export function submissionHandler(handler) {
  return async function POST(request) {
    try {
      return await handler(request);
    } catch {
      return Response.json(
        {
          error:
            "We couldn't confirm your request. Your details are still in the form. Please try again.",
        },
        { status: 503, headers: { "Cache-Control": "no-store" } },
      );
    }
  };
}
