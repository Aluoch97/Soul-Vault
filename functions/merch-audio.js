// GET /merch-audio?t=<ticket>: one song of the vaulted album for a signed-in merch owner (see functions/_lib/merch.js).
import { merchAudio } from './_lib/merch.js';
export const onRequestGet = ctx => merchAudio(ctx.env, ctx.request);
