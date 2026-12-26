import { beforeEach, describe, expect, it, vi } from "vitest";

// Replace sign-in, Supabase and the save helper with test stand-ins so the
// route can be tested without a real database.
vi.mock("@/lib/auth/get-current-profile", () => ({
  getCurrentProfile: vi.fn(),
}));
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(async () => ({})),
}));
vi.mock("@/lib/weekly-updates/create-weekly-update", () => ({
  createWeeklyUpdate: vi.fn(),
}));

import { POST } from "../../src/app/api/weekly-updates/route";
import { forbidden } from "../../src/lib/api/http";
import { getCurrentProfile } from "../../src/lib/auth/get-current-profile";
import { createWeeklyUpdate } from "../../src/lib/weekly-updates/create-weekly-update";

const profile = { id: "11111111-1111-1111-1111-111111111111" };

const validBody = {
  // A properly formed UUID (like the ones the database generates).
  placementId: "6f1c2b7e-4d3a-4c5b-9e8f-1a2b3c4d5e6f",
  questionnaireVersion: 1,
  answers: { travelDates: "No", weekSummary: "Great week!" },
};

function post(body: unknown) {
  return POST(
    new Request("http://localhost/api/weekly-updates", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );
}

beforeEach(() => {
  vi.mocked(getCurrentProfile).mockReset();
  vi.mocked(createWeeklyUpdate).mockReset();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("POST /api/weekly-updates", () => {
  it("returns 401 when nobody is signed in", async () => {
    vi.mocked(getCurrentProfile).mockResolvedValue(null);

    const response = await post(validBody);

    expect(response.status).toBe(401);
    expect(createWeeklyUpdate).not.toHaveBeenCalled();
  });

  it("returns 400 with field details when an answer is missing", async () => {
    vi.mocked(getCurrentProfile).mockResolvedValue(profile as never);

    const response = await post({
      ...validBody,
      answers: { travelDates: "No" },
    });
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body.error.details).toHaveProperty("answers.weekSummary");
    expect(createWeeklyUpdate).not.toHaveBeenCalled();
  });

  it("returns 400 when the body is not JSON", async () => {
    vi.mocked(getCurrentProfile).mockResolvedValue(profile as never);

    const response = await post("not json");

    expect(response.status).toBe(400);
  });

  it("returns 403 when the placement isn't the foster's", async () => {
    vi.mocked(getCurrentProfile).mockResolvedValue(profile as never);
    vi.mocked(createWeeklyUpdate).mockRejectedValue(
      forbidden("You can only submit updates for your own foster pets."),
    );

    const response = await post(validBody);

    expect(response.status).toBe(403);
  });

  it("returns 201 with the saved update", async () => {
    vi.mocked(getCurrentProfile).mockResolvedValue(profile as never);
    vi.mocked(createWeeklyUpdate).mockResolvedValue({
      id: "44444444-4444-4444-4444-444444444444",
    } as never);

    const response = await post(validBody);
    const body = await response.json();

    expect(response.status).toBe(201);
    expect(body.data.id).toBe("44444444-4444-4444-4444-444444444444");
    // The foster comes from the session, and answers are validated first
    // (the missing optional "problems" answer becomes null).
    expect(createWeeklyUpdate).toHaveBeenCalledWith(expect.anything(), profile.id, {
      ...validBody,
      answers: { ...validBody.answers, problems: null },
    });
  });

  it("returns 500 for an unexpected error", async () => {
    vi.mocked(getCurrentProfile).mockResolvedValue(profile as never);
    vi.mocked(createWeeklyUpdate).mockRejectedValue(new Error("database down"));

    const response = await post(validBody);

    expect(response.status).toBe(500);
  });
});
