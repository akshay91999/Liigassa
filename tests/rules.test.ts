import { describe, expect, it } from "vitest";
import {
  extendDeadline, maxAffordable, minNextBid, reserveNeeded, shuffle, stepFor, validateBid,
  type LotState, type TeamState,
} from "@/lib/auction/rules";
import { placeByFace, placeBySubject, alphaBounds, anchorToBottom, keepInside, keepHeadIn, pickFace, TARGET, CANVAS_H, CANVAS_W } from "@/lib/photo/layout";
import { ageFromDob, playerRegistrationSchema } from "@/lib/validation/player";

const INC = [
  { upTo: 20000, step: 1000 },
  { upTo: 50000, step: 2000 },
  { upTo: 1e12, step: 5000 },
];

const team = (over: Partial<TeamState> = {}): TeamState => ({
  id: "t1",
  purseRemaining: 100000,
  squadMin: 11,
  squadMax: 15,
  squadCount: 0,
  positionCounts: { Goalkeeper: 0, Defender: 0, Midfielder: 0, Forward: 0 },
  positionLimits: {
    Goalkeeper: { min: 1, max: 2 },
    Defender: { min: 3, max: 6 },
    Midfielder: { min: 3, max: 6 },
    Forward: { min: 2, max: 5 },
  },
  ...over,
});

const lot = (over: Partial<LotState> = {}): LotState => ({
  status: "live",
  playerId: "p1",
  playerPosition: "Midfielder",
  basePrice: 10000,
  currentBid: null,
  currentBidTeamId: null,
  endsAtMs: 10_000,
  ...over,
});

const bid = (l: Partial<LotState>, t: Partial<TeamState>, amount: number, nowMs = 5000) =>
  validateBid({ lot: lot(l), team: team(t), amount, increments: INC, minBase: 5000, nowMs });

describe("increments", () => {
  it("picks the band for the current amount", () => {
    expect(stepFor(0, INC)).toBe(1000);
    expect(stepFor(19999, INC)).toBe(1000);
    expect(stepFor(20000, INC)).toBe(2000);
    expect(stepFor(75000, INC)).toBe(5000);
  });
  it("first bid may equal the base price; later bids add a step", () => {
    expect(minNextBid({ basePrice: 10000, currentBid: null }, INC)).toBe(10000);
    expect(minNextBid({ basePrice: 10000, currentBid: 10000 }, INC)).toBe(11000);
    expect(minNextBid({ basePrice: 10000, currentBid: 48000 }, INC)).toBe(50000);
  });
});

describe("validateBid", () => {
  it("accepts a valid opening bid", () => expect(bid({}, {}, 10000)).toBeNull());
  it("rejects when paused or no player", () => {
    expect(bid({ status: "paused" }, {}, 10000)).toBe("not_live");
    expect(bid({ playerId: null, playerPosition: null }, {}, 10000)).toBe("no_player");
  });
  it("rejects after the deadline", () => expect(bid({}, {}, 10000, 10_000)).toBe("time_up"));
  it("rejects bids below the next minimum", () => {
    expect(bid({}, {}, 9000)).toBe("too_low");
    expect(bid({ currentBid: 10000, currentBidTeamId: "t2" }, {}, 10500)).toBe("too_low");
    expect(bid({ currentBid: 10000, currentBidTeamId: "t2" }, {}, 11000)).toBeNull();
  });
  it("stops a team outbidding itself", () => expect(bid({ currentBid: 10000, currentBidTeamId: "t1" }, {}, 20000)).toBe("already_leading"));
  it("enforces squad max", () => expect(bid({}, { squadCount: 15 }, 10000)).toBe("squad_full"));
  it("enforces position max", () =>
    expect(bid({}, { squadCount: 6, positionCounts: { Goalkeeper: 0, Defender: 0, Midfielder: 6, Forward: 0 } }, 10000)).toBe("position_full"));
  it("keeps slots free for position minimums", () => {
    // 13 players, 2 slots left; still needs 1 GK + 2 FWD = 3 → buying a MID leaves 1 slot for 3 needs.
    const t = { squadCount: 13, positionCounts: { Goalkeeper: 0, Defender: 6, Midfielder: 5, Forward: 0 } };
    expect(bid({}, t, 10000)).toBe("position_minimums");
    expect(bid({ playerPosition: "Forward" }, { ...t, squadCount: 12, positionCounts: { Goalkeeper: 1, Defender: 6, Midfielder: 5, Forward: 0 } }, 10000)).toBeNull();
  });
  it("keeps enough purse to fill the minimum squad", () => {
    // 0 players, min 11 → after buying, 10 slots × 5000 reserve = 50000; purse 100000 → max 50000
    expect(reserveNeeded(team(), 5000)).toBe(50000);
    expect(maxAffordable(team(), 5000)).toBe(50000);
    expect(bid({}, {}, 50000)).toBeNull();
    expect(bid({}, {}, 51000)).toBe("over_purse");
  });
});

describe("anti-snipe", () => {
  it("extends only inside the window", () => {
    expect(extendDeadline(30_000, 10_000, 10)).toBe(30_000);
    expect(extendDeadline(30_000, 25_000, 10)).toBe(35_000);
  });
});

describe("shuffle", () => {
  it("is a permutation", () => {
    const xs = [1, 2, 3, 4, 5, 6];
    expect(shuffle(xs).sort()).toEqual(xs);
  });
});

describe("photo layout", () => {
  it("lands every face at the same size and position", () => {
    for (const face of [{ x: 100, y: 80, w: 120, h: 150 }, { x: 900, y: 400, w: 300, h: 380 }]) {
      const p = placeByFace(face);
      expect(face.h * p.scale).toBeCloseTo(TARGET.faceHeight);
      expect((face.x + face.w / 2) * p.scale + p.dx).toBeCloseTo(TARGET.faceCenterX);
      expect((face.y + face.h / 2) * p.scale + p.dy).toBeCloseTo(TARGET.faceCenterY);
    }
  });
  it("pulls a chest-up crop down to the bottom edge, keeping the face in place when it can", () => {
    // selfie: face 200px tall, body ends just 300px below the face box
    const face = { x: 400, y: 200, w: 160, h: 200 };
    const subject = { x: 250, y: 150, w: 460, h: 550 };
    const p = anchorToBottom(placeByFace(face), subject);
    expect((subject.y + subject.h) * p.scale + p.dy).toBeCloseTo(CANVAS_H);
    expect((face.x + face.w / 2) * p.scale + p.dx).toBeCloseTo(TARGET.faceCenterX);
  });
  it("keeps a hands-on-hips Gemini pose fully inside the canvas (no sliced elbow)", () => {
    // measurements from a real 1611×2000 Gemini result: body turned, left elbow far out
    const face = { x: 735, y: 300, w: 260, h: 290 };
    const subject = { x: 160, y: 85, w: 1030, h: 1915 };
    const before = anchorToBottom(placeByFace(face), subject);
    expect(subject.x * before.scale + before.dx).toBeLessThan(0); // the old placement cut the left elbow off
    const p = keepInside(before, subject);
    const left = subject.x * p.scale + p.dx;
    const right = (subject.x + subject.w) * p.scale + p.dx;
    expect(left).toBeGreaterThanOrEqual(0);
    expect(right).toBeLessThanOrEqual(CANVAS_W);
    expect(face.h * p.scale).toBeGreaterThan(TARGET.faceHeight * 0.85); // face stays close to the standard size
    expect(subject.y * p.scale + p.dy).toBeCloseTo(subject.y * before.scale + before.dy); // top of head doesn't move
  });
  it("only slides a narrow, off-centre body sideways (no shrinking)", () => {
    const face = { x: 700, y: 200, w: 200, h: 250 };
    const subject = { x: 300, y: 120, w: 700, h: 1500 };
    const before = placeByFace(face);
    const p = keepInside(before, subject);
    expect(p.scale).toBe(before.scale);
    expect((subject.x + subject.w) * p.scale + p.dx).toBeLessThanOrEqual(CANVAS_W);
  });
  it("leaves photos that already reach the bottom untouched", () => {
    const face = { x: 400, y: 100, w: 100, h: 120 };
    const subject = { x: 200, y: 60, w: 500, h: 1400 };
    const p = placeByFace(face);
    expect(anchorToBottom(p, subject)).toEqual(p);
  });
  it("ignores gloves/hands detected as a bigger 'face' and keeps the head on the card", () => {
    // Waist-up goalkeeper, arms crossed: real face near the top, gloves mid-chest (bigger box).
    const subject = { x: 100, y: 40, w: 800, h: 1160 };
    const head = { x: 420, y: 90, w: 160, h: 190 };
    const gloves = { x: 300, y: 560, w: 420, h: 260 };
    const picked = pickFace([{ box: gloves, score: 0.71 }, { box: head, score: 0.95 }], subject);
    expect(picked).toEqual(head);
    const p = keepHeadIn(keepInside(anchorToBottom(placeByFace(picked!), subject), subject), subject);
    expect(subject.y * p.scale + p.dy).toBeGreaterThanOrEqual(0); // top of the hair is inside the canvas
  });
  it("never lets the top of the player run off the canvas, even with a wrong face box", () => {
    const subject = { x: 100, y: 40, w: 800, h: 1160 };
    const wrong = placeByFace({ x: 300, y: 560, w: 420, h: 260 }); // gloves taken as the face
    expect(subject.y * wrong.scale + wrong.dy).toBeLessThan(0); // the old result: head cut off
    const p = keepHeadIn(wrong, subject);
    expect(subject.y * p.scale + p.dy).toBeCloseTo(0.025 * CANVAS_H);
    expect(p.scale).toBe(wrong.scale);
  });
  it("skips low-confidence and low-down detections", () => {
    const subject = { x: 0, y: 0, w: 1000, h: 1000 };
    expect(pickFace([{ box: { x: 400, y: 700, w: 200, h: 200 }, score: 0.9 }], subject)).toBeNull();
    expect(pickFace([{ box: { x: 400, y: 100, w: 200, h: 200 }, score: 0.3 }], subject)).toBeNull();
  });
  it("falls back to anchoring the subject to the bottom", () => {
    const p = placeBySubject({ x: 0, y: 100, w: 400, h: 600 });
    expect((100 + 600) * p.scale + p.dy).toBeCloseTo(CANVAS_H);
  });
  it("computes alpha bounds", () => {
    const a = new Float32Array(16);
    a[5] = 1; a[10] = 1; // (1,1) and (2,2) in a 4×4
    expect(alphaBounds(a, 4, 4)).toEqual({ x: 1, y: 1, w: 2, h: 2 });
  });
});

describe("registration validation", () => {
  const ok = { fullname: "Akshay K", dob: "2000-05-01", email: "A@Example.com", phone: "98765 43210", position: "Goalkeeper", place: "Anthoor" };
  it("normalises email and phone", () => {
    const r = playerRegistrationSchema.parse(ok);
    expect(r.email).toBe("a@example.com");
    expect(r.phone).toBe("9876543210");
  });
  it("rejects bad input with field errors", () => {
    const r = playerRegistrationSchema.safeParse({ ...ok, phone: "123", position: "Keeper", dob: "2020-01-01" });
    expect(r.success).toBe(false);
    const fe = r.success ? {} : r.error.flatten().fieldErrors;
    expect(Object.keys(fe).sort()).toEqual(["dob", "phone", "position"]);
  });
  it("computes age on birthdays correctly", () => {
    expect(ageFromDob("2000-06-15", new Date("2025-06-14"))).toBe(24);
    expect(ageFromDob("2000-06-15", new Date("2025-06-15"))).toBe(25);
  });
});
