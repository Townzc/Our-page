export function photoUrl(
  id: string,
  thumbnail: boolean,
  trip?: { id: string },
) {
  const query = new URLSearchParams();
  if (thumbnail) query.set("size", "thumb");
  if (trip) query.set("trip", trip.id);
  return (
    "/api/media/" + encodeURIComponent(id) + (query.size ? "?" + query : "")
  );
}
