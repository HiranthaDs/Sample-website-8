/** Only a saved reference may advance checkout or clear a basket. */
export async function readSubmissionResponse(response) {
  const retryMessage =
    "We couldn't confirm your request. Please try again. Your items and details have been kept.";
  let result;
  try {
    result = await response.json();
  } catch {
    throw new Error(retryMessage);
  }
  if (!response.ok) {
    throw new Error(typeof result?.error === "string" ? result.error : retryMessage);
  }
  if (typeof result?.reference !== "string" || !result.reference.trim()) {
    throw new Error(retryMessage);
  }
  return result;
}
