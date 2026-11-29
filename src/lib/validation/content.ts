import { z } from "zod";
import { SPONSOR_TIERS } from "@/models/Content";

const url = z.string().trim().min(1).max(500).refine((u) => u.startsWith("/") || /^https:\/\//.test(u), "Use an https:// link or a site path");

export const sponsorSchema = z.object({
  name: z.string().trim().min(1).max(80),
  logo: url,
  url: z.string().trim().url().max(300).optional().or(z.literal("")),
  tier: z.enum(SPONSOR_TIERS).default("partner"),
  order: z.coerce.number().int().default(0),
  active: z.boolean().default(true),
});

export const newsSchema = z.object({
  title: z.string().trim().min(3).max(140),
  excerpt: z.string().trim().max(300).default(""),
  body: z.string().max(20000).default(""),
  cover: url.optional().or(z.literal("")),
  published: z.boolean().default(false),
});

export const albumSchema = z.object({
  title: z.string().trim().min(2).max(100),
  seasonName: z.string().trim().max(40).default("Season 3"),
  photos: z.array(z.object({ url, caption: z.string().max(140).optional(), width: z.number().optional(), height: z.number().optional() })).max(300).default([]),
  published: z.boolean().default(true),
});
