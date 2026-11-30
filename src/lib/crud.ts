import "server-only";
import { NextRequest, NextResponse } from "next/server";
import type { Model } from "mongoose";
import type { ZodTypeAny, z } from "zod";
import { connectDB } from "@/lib/mongodb";
import { HttpError, requireRole, withAuth } from "@/lib/auth";
import { audit } from "@/models/League";
import { refreshGalleryPages, refreshLeaguePages } from "@/lib/revalidate";

/** Small admin CRUD factory for simple content collections (sponsors, news, albums). */
export function adminCollection<S extends ZodTypeAny>(opts: {
  model: Model<any>; // eslint-disable-line @typescript-eslint/no-explicit-any
  schema: S;
  name: string;
  sort?: Record<string, 1 | -1>;
  beforeSave?: (data: z.infer<S>, existing?: Record<string, unknown>) => Promise<Record<string, unknown>> | Record<string, unknown>;
}) {
  const ser = (d: Record<string, unknown>) => JSON.parse(JSON.stringify(d));
  const list = withAuth(async () => {
    await requireRole("admin");
    await connectDB();
    const docs = await opts.model.find().sort(opts.sort ?? { createdAt: -1 }).lean();
    return NextResponse.json({ items: docs.map(ser) });
  });
  const create = withAuth(async (req: NextRequest) => {
    const actor = await requireRole("admin");
    const p = opts.schema.safeParse(await req.json().catch(() => ({})));
    if (!p.success) throw new HttpError(400, p.error.issues[0]?.message ?? "Check the details");
    await connectDB();
    const data = (opts.beforeSave ? await opts.beforeSave(p.data) : p.data) as Record<string, unknown>;
    const doc = await opts.model.create(data);
    await audit(actor, `${opts.name}_created`, String(doc._id));
    refreshGalleryPages();
    refreshLeaguePages();
    return NextResponse.json({ item: ser(doc.toObject()) }, { status: 201 });
  });
  const update = withAuth(async (req: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
    const actor = await requireRole("admin");
    const { id } = await params;
    const p = opts.schema.safeParse(await req.json().catch(() => ({})));
    if (!p.success) throw new HttpError(400, p.error.issues[0]?.message ?? "Check the details");
    await connectDB();
    const existing = await opts.model.findById(id).lean();
    if (!existing) throw new HttpError(404, "Not found");
    const data = (opts.beforeSave ? await opts.beforeSave(p.data, existing as Record<string, unknown>) : p.data) as Record<string, unknown>;
    const doc = await opts.model.findByIdAndUpdate(id, data, { returnDocument: "after" }).lean();
    await audit(actor, `${opts.name}_updated`, id);
    refreshGalleryPages();
    refreshLeaguePages();
    return NextResponse.json({ item: ser(doc as Record<string, unknown>) });
  });
  const remove = withAuth(async (_req: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
    const actor = await requireRole("admin");
    const { id } = await params;
    await connectDB();
    const doc = await opts.model.findByIdAndDelete(id);
    if (!doc) throw new HttpError(404, "Not found");
    await audit(actor, `${opts.name}_deleted`, id);
    refreshGalleryPages();
    refreshLeaguePages();
    return NextResponse.json({ ok: true });
  });
  return { list, create, update, remove };
}
