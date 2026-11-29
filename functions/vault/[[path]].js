// /vault/<release>... : the app page with this release's own share tags (functions/_lib/preview.js).
import { previewResponse } from '../_lib/preview.js';
import cfg from '../../site.config.json';
export const onRequest = ctx => previewResponse(ctx, cfg);
