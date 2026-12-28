// "Inside the Tribe" newsletter, moved from the old soulMATES Google script (Apps Script) to the edge.
// Same rules as the old script (tests/newsletter.test.mjs runs the real old functions next to these and compares):
//   - sends on the 1st and 3rd Friday of the month, from 9 AM Central, once per day
//   - content = your newest YouTube video + your next Bandsintown show (either can be missing); or a hand-written subject + body
//   - the same unsubscribe link and the same three "what did you think?" survey links, signed so they can't be changed
// Differences on purpose: since Dec 28, 2026 the e-mails have their own magazine look (issue number, cover, "in this issue", stories); it sends through Resend (not Gmail), every fan is its own message, a day is only marked "sent" when at least one
// message really went out, the show count comes from the public Road to 100 sheet, and links point at /news on this site.

export const SITE = 'https://soulnicolas.com';
export const TIMEZONE = 'America/Chicago';
export const SEND_HOUR = 9;
export const SEND_WEEKS_OF_MONTH = [1, 3];
export const YOUTUBE_CHANNEL_ID = 'UCbmmYh6O9kaXltKu5pazb6g';
export const BANDSINTOWN_ARTIST_ID = '15507350';
export const ROAD_TO_100_PLAYLIST_URL = 'https://www.youtube.com/playlist?list=PLdjhXdodmUqM';
export const TRACKER_CSV_URL = 'https://docs.google.com/spreadsheets/d/1d_H_nsgxQml0_CUNh7Q0XLO8-jplXMpIbirIBjhHK2E/export?format=csv';
export const SHOW_GOAL = 100;
export const NOTIFY_EMAIL = 'support@nrnszn.com';
export const DAILY_CAP = 90;   // Resend's free tier is 100 a day, shared with the other apps
export const MAILING_ADDRESS = 'NuRenaissance Media, 14919 Lebanon Rd, Old Hickory, TN 37138';

import { ensureFans } from './fans.js';

// ---------------------------------------------------------------- tables
const DDL = ['CREATE TABLE IF NOT EXISTS news_sends (day TEXT PRIMARY KEY, subject TEXT, sent INTEGER, total INTEGER, mode TEXT, at INTEGER)',
  'CREATE TABLE IF NOT EXISTS news_survey (id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER, email TEXT, video TEXT, response TEXT)'];
export const ensureNews = db => db.batch(DDL.map(s => db.prepare(s)));

// ---------------------------------------------------------------- signed links
const enc = s => new TextEncoder().encode(String(s));
async function hmac16(secret, raw) {
  const key = await crypto.subtle.importKey('raw', enc(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, enc(raw)));
  return Array.from(sig).map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 16);
}
export const unsubToken = (secret, email) => hmac16(secret, String(email).toLowerCase());
export const surveyToken = (secret, email, video, response) => hmac16(secret, String(email).toLowerCase() + '|' + String(video) + '|' + String(response));
export function sameText(a, b) {   // no early exit, so the time taken says nothing about how much matched
  a = String(a || ''); b = String(b || ''); let d = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) d |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return d === 0;
}
export const unsubUrl = async (secret, email, base) => (base || SITE) + '/news?unsub=' + encodeURIComponent(email) + '&token=' + await unsubToken(secret, email);
export const surveyUrl = async (secret, email, video, response, base) =>
  (base || SITE) + '/news?survey=' + encodeURIComponent(response) + '&video=' + encodeURIComponent(video) + '&email=' + encodeURIComponent(email) + '&token=' + await surveyToken(secret, email, video, response);
/** every link one fan's e-mail needs */
export async function linksFor(secret, email, video, base) {
  const survey = {};
  if (video) for (const k of ['loved', 'liked', 'meh']) survey[k] = await surveyUrl(secret, email, video.url, k, base);
  return { unsub: await unsubUrl(secret, email, base), survey };
}

// ---------------------------------------------------------------- the calendar (Central time)
export function localParts(date, tz) {
  const p = {}; for (const x of new Intl.DateTimeFormat('en-US', { timeZone: tz || TIMEZONE, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23', weekday: 'short' }).formatToParts(date)) p[x.type] = x.value;
  return { ymd: p.year + '-' + p.month + '-' + p.day, day: Number(p.day), hour: Number(p.hour), friday: p.weekday === 'Fri' };
}
/** 1st and 3rd Friday of the month (Central time) */
export function isScheduledSendDay(date) {
  const l = localParts(date);
  return l.friday && SEND_WEEKS_OF_MONTH.indexOf(Math.ceil(l.day / 7)) !== -1;
}

// ---------------------------------------------------------------- the e-mails (the trim marks are still used by your notes; the newsletter has the magazine look below)
export function escapeHtml(value) {
  return String(value || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
function marks() {
  let m = '';
  for (let i = 0; i < 16; i++) { const color = i % 2 === 0 ? '#e8392e' : '#00a82a'; const glyph = i % 2 === 0 ? '▲' : '▽'; m += '<span style="color:' + color + ';">' + glyph + '</span> '; }
  return m;
}
export function buildTrimLine(marginStyle) { return '<p style="text-align:center; font-size:10px; line-height:1; margin:' + marginStyle + ';">' + marks() + '</p>'; }
export function buildTrimRow() { return '<tr><td align="center" style="padding:14px 0; font-size:10px; line-height:1;">' + marks() + '</td></tr>'; }

// ---- The magazine look (Dec 28, 2026, Nick: "Update my soul tribe newsletter to have this aesthetic and make it magazine layout").
// Warm African poster palette (terracotta, rust, ochre, cream, deep navy) and pattern bands (sun disc, zigzag, chevrons, wavy lines).
// The patterns are plain shapes drawn by code (tools/make-news-art.py, files in public/news-art/), no AI art. Every block also has
// its own background colour, so the issue still reads in the right colours when a mail app blocks pictures.
// Columns sit side by side on a computer and stack on a phone with no media query needed (inline-block "hybrid" columns).
export const NEWS_COLORS = { outer: '#efe0c0', paper: '#fbf3e2', navy: '#1d2a44', rust: '#a63a1f', terra: '#c4572d', orange: '#d9772b', ochre: '#e0a83a', cream: '#f5e6c8', ink: '#1a1410', muted: '#5e4b3a', line: '#e3cfa8', soft: '#d9c9a6' };
export const ART = { sun: '/news-art/sun-v1.png', sunSmall: '/news-art/sun-small-v1.png', zigzag: '/news-art/zigzag-v1.png', chevron: '/news-art/chevron-v1.png', wave: '/news-art/wave-v1.png' };
const K = NEWS_COLORS;
const SERIF = "Georgia, 'Times New Roman', Times, serif";
const SANS = "'Helvetica Neue', Helvetica, Arial, sans-serif";

/** "Friday, January 1, 2027" in Central time. Takes a Date or a "YYYY-MM-DD" day. */
export function issueDateText(date) {
  if (typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date)) { const [y, m, d] = date.split('-').map(Number); return DAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()] + ', ' + MONTHS[m - 1] + ' ' + d + ', ' + y; }
  const dt = date instanceof Date ? date : new Date(date || Date.now());
  if (isNaN(dt.getTime())) return '';
  const p = {}; for (const x of new Intl.DateTimeFormat('en-US', { timeZone: TIMEZONE, weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }).formatToParts(dt)) p[x.type] = x.value;
  return p.weekday + ', ' + p.month + ' ' + p.day + ', ' + p.year;
}
/** "Issue No. 4 · Friday, January 1, 2027" (either part can be missing). */
export function issueLine(issue) {
  const i = issue || {}, parts = [];
  if (i.no) parts.push('Issue No. ' + Number(i.no));
  const d = i.date ? issueDateText(i.date) : '';
  if (d) parts.push(d);
  return parts.join(' &middot; ');
}
const art = (key, w, h) => '<img src="' + SITE + ART[key] + '" width="' + w + '" height="' + h + '" alt="" style="display:block; width:100%; max-width:' + w + 'px; height:auto; border:0; outline:none;">';
const band = (key, h, bg) => '<tr><td bgcolor="' + bg + '" style="background-color:' + bg + '; line-height:0; font-size:0;">' + art(key, 600, h) + '</td></tr>';
const label = (num, text, color) =>
  '<p style="font-family:' + SANS + '; font-size:11px; letter-spacing:0.22em; text-transform:uppercase; color:' + color + '; margin:0 0 12px; font-weight:bold;">' +
  (num ? '<span style="display:inline-block; background-color:' + color + '; color:' + K.paper + '; padding:3px 7px; margin-right:8px; letter-spacing:0.08em;">' + num + '</span>' : '') + text + '</p>';
const pad2 = n => (n < 10 ? '0' : '') + n;
const button = (href, text, bg, fg) => '<a href="' + href + '" style="display:inline-block; background-color:' + bg + '; color:' + fg + '; font-family:' + SANS + '; font-size:13px; font-weight:bold; letter-spacing:0.12em; text-transform:uppercase; text-decoration:none; padding:13px 22px; border-radius:2px;">' + text + '</a>';
const textOf = html => String(html || '').replace(/<[^>]*>/g, ' ').replace(/&[a-z#0-9]+;/gi, ' ').replace(/\s+/g, ' ').trim();

/** The whole issue around its stories: cover (masthead), "in this issue" strip, the stories, the last word, footer. */
function magazine({ preheader, kicker, issue, contents, stories, lastWord, unsub }) {
  const line = issueLine(issue);
  const strip = contents && contents.length
    ? '<tr><td class="pad" bgcolor="' + K.ochre + '" style="background-color:' + K.ochre + '; padding:12px 32px; font-family:' + SANS + '; font-size:11px; letter-spacing:0.16em; text-transform:uppercase; color:' + K.navy + '; line-height:1.8;">' +
      '<strong>In this issue</strong>&nbsp;&nbsp;' + contents.map((c, i) => '<span style="white-space:nowrap;">' + pad2(i + 1) + '&nbsp;' + c + '</span>').join(' &nbsp;&#9670;&nbsp; ') + '</td></tr>'
    : '';
  return '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">' +
    '<meta name="color-scheme" content="light only"><meta name="supported-color-schemes" content="light only"><title>Inside the Tribe</title>' +
    '<style>:root{color-scheme:light only;supported-color-schemes:light only}' +
    '@media (max-width:620px){.mh-title{font-size:42px!important;line-height:46px!important}.pad{padding-left:20px!important;padding-right:20px!important}.headline{font-size:26px!important;line-height:31px!important}.col{max-width:100%!important;display:block!important}.col2{padding-left:0!important;padding-top:16px!important}}</style>' +
    '</head><body style="margin:0; padding:0; background-color:' + K.outer + ';">' +
    '<div style="display:none; max-height:0; overflow:hidden; mso-hide:all; font-size:1px; line-height:1px; color:' + K.outer + ';">' + escapeHtml(preheader) + '&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;</div>' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="' + K.outer + '" style="background-color:' + K.outer + ';"><tr><td align="center" style="padding:24px 10px;">' +
    '<!--[if mso]><table role="presentation" width="600" cellpadding="0" cellspacing="0"><tr><td><![endif]-->' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="' + K.paper + '" style="max-width:600px; background-color:' + K.paper + ';">' +
    band('zigzag', 22, K.rust) +
    '<tr><td class="pad" align="center" bgcolor="' + K.navy + '" style="background-color:' + K.navy + '; padding:26px 32px 22px; text-align:center;">' +
    '<p style="font-family:' + SANS + '; font-size:11px; letter-spacing:0.3em; text-transform:uppercase; color:' + K.ochre + '; margin:0 0 16px;">' + escapeHtml(kicker || 'The Soul Tribe Magazine') + '</p>' +
    '<table role="presentation" align="center" cellpadding="0" cellspacing="0" style="margin:0 auto;"><tr><td style="line-height:0; font-size:0;">' +
    '<img src="' + SITE + ART.sun + '" width="120" height="120" alt="" style="display:block; width:120px; height:120px; border:0;"></td></tr></table>' +
    '<h1 class="mh-title" style="font-family:' + SERIF + '; font-weight:normal; font-size:56px; line-height:60px; letter-spacing:-0.01em; color:' + K.cream + '; margin:14px 0 6px;">Inside the Tribe</h1>' +
    '<p style="font-family:' + SERIF + '; font-style:italic; font-size:15px; color:' + K.soft + '; margin:0 0 12px;">Letters, songs and road stories from Nicólas Soul</p>' +
    (line ? '<p style="font-family:' + SANS + '; font-size:11px; letter-spacing:0.18em; text-transform:uppercase; color:' + K.ochre + '; margin:0; border-top:1px solid #3a4866; padding-top:12px;">' + line + '</p>' : '') +
    '</td></tr>' +
    band('chevron', 14, K.navy) +
    strip +
    stories +
    band('wave', 24, K.paper) +
    lastWord +
    '<tr><td class="pad" bgcolor="' + K.navy + '" style="background-color:' + K.navy + '; padding:22px 32px 20px; font-family:' + SERIF + ';">' +
    '<p style="font-size:13px; color:' + K.soft + '; margin:0 0 6px;">Sent with love from Nicólas Soul to the Soul Tribe. <a href="' + unsub + '" style="color:' + K.ochre + '; text-decoration:underline;">Unsubscribe</a></p>' +
    '<p style="font-family:' + SANS + '; font-size:11px; color:#9aa3b5; margin:0;">' + MAILING_ADDRESS + '</p>' +
    '</td></tr>' +
    band('zigzag', 22, K.rust) +
    '</table>' +
    '<!--[if mso]></td></tr></table><![endif]-->' +
    '</td></tr></table></body></html>';
}

/** "Last word": the little sun, Nick's line in Dholuo as a pull quote, and the sign-off. */
function lastWordRow(num, signoff) {
  return '<tr><td class="pad" style="padding:22px 32px 30px;">' +
    label(num, 'Last word', K.rust) +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>' +
    '<td width="56" valign="top" style="width:56px; padding:4px 14px 0 0; line-height:0; font-size:0;"><img src="' + SITE + ART.sunSmall + '" width="48" height="48" alt="" style="display:block; width:48px; height:48px; border:0;"></td>' +
    '<td valign="top" style="border-left:4px solid ' + K.ochre + '; padding:0 0 0 16px;">' +
    '<p style="font-family:' + SERIF + '; font-style:italic; font-size:26px; line-height:32px; color:' + K.rust + '; margin:0 0 10px;">&ldquo;An Ja Karachuonyo Kokoth&rdquo;</p>' +
    (signoff ? '<p style="font-family:' + SERIF + '; font-size:16px; line-height:1.6; color:' + K.ink + '; margin:0;">' + signoff + '</p>' : '') +
    '</td></tr></table></td></tr>';
}

const greetingRow = (name, deck) =>
  '<tr><td class="pad" style="padding:28px 32px 6px;">' +
  '<p style="font-family:' + SERIF + '; font-style:italic; font-size:22px; color:' + K.rust + '; margin:0 0 8px;">Hey ' + escapeHtml(name) + ',</p>' +
  (deck ? '<p style="font-family:' + SERIF + '; font-size:17px; line-height:1.55; color:' + K.ink + '; margin:0;">' + deck + '</p>' : '') +
  '</td></tr>';

/** A hand-written draft (and the early-listen e-mail): your words as a letter, with a drop cap. Your own words go in as typed
 *  (links and bold work); only you can write a draft. The links we make are already encoded.
 *  opts: { kicker, label, issue: { no, date } } */
export function buildPlainEmailHtml(bodyText, firstName, links, opts) {
  const o = opts || {};
  const paras = String(bodyText || '').split(/\n\s*\n/).filter(p => p.trim());
  const body = paras.map((p, i) => {
    let html = p.trim().replace(/\n/g, '<br>');
    if (i === 0) {
      const m = html.match(/^(\p{L})/u);
      if (m) html = '<span style="float:left; font-family:' + SERIF + '; font-size:60px; line-height:50px; padding:6px 10px 0 0; color:' + K.terra + '; font-weight:bold;">' + m[1] + '</span>' + html.slice(m[1].length);
    }
    return '<p style="font-family:' + SERIF + '; font-size:17px; line-height:1.65; color:' + K.ink + '; margin:0 0 18px;">' + html + '</p>';
  }).join('');
  const stories = greetingRow(firstName || 'there', '') +
    '<tr><td class="pad" style="padding:18px 32px 8px;">' + label('', o.label || 'A letter from Nicólas', K.terra) + body + '</td></tr>';
  return magazine({ preheader: textOf(paras[0] || '').slice(0, 120), kicker: o.kicker, issue: o.issue, contents: null, stories, lastWord: lastWordRow('', ''), unsub: links.unsub });
}

/** The normal send: newest video (with its thumbnail) and next show, as a magazine issue. issue = { no, date } (either optional). */
export function buildAutoEmailHtml(video, show, firstName, links, isNear, showCount, issue) {
  const contents = [], n = () => pad2(contents.length);
  let stories = '';
  const what = [];
  if (video) what.push('a new video');
  if (show) what.push(isNear ? 'a show near you' : 'a show on the books');
  stories += greetingRow(firstName || 'there', 'This issue: ' + what.join(' and ') + '. Here&rsquo;s the rundown.');

  if (video) {
    contents.push('The feature');
    const surveyOptions = [{ key: 'loved', label: '🔥 Loved it' }, { key: 'liked', label: '🙂 Pretty good' }, { key: 'meh', label: '😐 Not my favorite' }];
    const pills = surveyOptions.map(opt =>
      '<a href="' + links.survey[opt.key] + '" style="display:inline-block; margin:0 6px 8px 0; padding:8px 14px; border:1px solid ' + K.line + '; border-radius:999px; background-color:#ffffff; color:' + K.ink + '; font-family:' + SERIF + '; font-size:13px; text-decoration:none;">' + opt.label + '</a>').join('');
    const thumb = video.thumbnailUrl
      ? '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:18px 0 0;"><tr><td bgcolor="' + K.navy + '" style="background-color:' + K.navy + '; padding:8px; border-bottom:6px solid ' + K.ochre + ';">' +
        '<a href="' + escapeHtml(video.url) + '" style="text-decoration:none;"><img src="' + video.thumbnailUrl + '" alt="' + escapeHtml(video.title) + '" width="520" style="display:block; width:100%; max-width:520px; height:auto; border:0;"></a>' +
        '</td></tr></table>'
      : '';
    stories += '<tr><td class="pad" style="padding:26px 32px 26px;">' +
      label(n(), 'The feature', K.rust) +
      '<h2 class="headline" style="font-family:' + SERIF + '; font-weight:bold; font-size:32px; line-height:37px; color:' + K.ink + '; margin:0 0 8px;">' + escapeHtml(video.title) + '</h2>' +
      '<p style="font-family:' + SERIF + '; font-style:italic; font-size:16px; color:' + K.muted + '; margin:0;">My newest video is up.</p>' +
      thumb +
      '<p style="margin:20px 0 0;">' + button(escapeHtml(video.url), 'Watch on YouTube', K.rust, '#ffffff') + '</p>' +
      '<p style="font-family:' + SERIF + '; font-size:15px; color:' + K.ink + '; margin:24px 0 10px;">What did you think of it?</p>' +
      '<p style="margin:0;">' + pills + '</p>' +
      '</td></tr>';
  }

  if (show) {
    contents.push('On the road');
    const location = escapeHtml(show.city + (show.region ? ', ' + show.region : ''));
    const card = '<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td bgcolor="' + K.terra + '" style="background-color:' + K.terra + '; padding:22px 22px 24px; border-top:6px solid ' + K.ochre + ';">' +
      '<p style="font-family:' + SANS + '; font-size:11px; letter-spacing:0.2em; text-transform:uppercase; color:' + K.cream + '; margin:0 0 10px; font-weight:bold;">' + (isNear ? 'A show near you' : 'Upcoming show') + '</p>' +
      '<p style="font-family:' + SERIF + '; font-size:24px; line-height:29px; font-weight:bold; color:#ffffff; margin:0 0 6px;">' + escapeHtml(show.venueName) + '</p>' +
      '<p style="font-family:' + SERIF + '; font-size:15px; color:' + K.cream + '; margin:0 0 18px;">' + location + ' &middot; ' + escapeHtml(show.dateFormatted) + '</p>' +
      (show.ticketUrl ? button(escapeHtml(show.ticketUrl), 'Get tickets', K.cream, K.navy) : '') +
      '</td></tr></table>';
    let row;
    if (showCount) {
      const stat = '<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" bgcolor="' + K.navy + '" style="background-color:' + K.navy + '; padding:20px 16px 22px; text-align:center; border-top:6px solid ' + K.terra + ';">' +
        '<p style="font-family:' + SANS + '; font-size:10px; letter-spacing:0.2em; text-transform:uppercase; color:' + K.ochre + '; margin:0 0 4px;">#ROADTO100SHOWS</p>' +
        '<p style="font-family:' + SERIF + '; font-size:60px; line-height:64px; font-weight:bold; color:' + K.ochre + '; margin:0;">' + Number(showCount.completed) + '</p>' +
        '<p style="font-family:' + SERIF + '; font-size:14px; color:' + K.cream + '; margin:0 0 12px;">shows down' + (showCount.remaining !== null ? ', ' + Number(showCount.remaining) + ' to go' : '') + '</p>' +
        '<a href="' + ROAD_TO_100_PLAYLIST_URL + '" style="font-family:' + SERIF + '; font-size:13px; color:' + K.soft + '; text-decoration:underline;">Watch the journey so far</a>' +
        '</td></tr></table>';
      row = '<!--[if mso]><table role="presentation" width="536" cellpadding="0" cellspacing="0"><tr><td width="326" valign="top"><![endif]-->' +
        '<div class="col" style="display:inline-block; width:100%; max-width:326px; vertical-align:top;">' + card + '</div>' +
        '<!--[if mso]></td><td width="210" valign="top"><![endif]-->' +
        '<div class="col" style="display:inline-block; width:100%; max-width:210px; vertical-align:top;"><div class="col2" style="padding-left:14px;">' + stat + '</div></div>' +
        '<!--[if mso]></td></tr></table><![endif]-->';
    } else row = card;
    stories += '<tr><td class="pad" style="padding:6px 32px 28px; font-size:0;">' +
      '<div style="font-size:14px;">' + label(n(), 'On the road', K.navy) + '</div>' + row + '</td></tr>';
  }

  contents.push('Last word');
  const preheader = video ? 'New video: ' + video.title : 'On the road: ' + show.venueName + ', ' + show.dateFormatted;
  return magazine({ preheader, issue, contents, stories, lastWord: lastWordRow(n(), 'Thanks for riding with me. I&rsquo;ll see some of you out there.<br><span style="font-style:italic; color:' + K.muted + ';">&mdash; Nicólas</span>'), unsub: links.unsub });
}

/** Small page shown after an unsubscribe or survey click. */
export function confirmationPage(title, message) {
  return '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>' + escapeHtml(title) + '</title>' +
    '<meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex">' +
    '<style>body{font-family:Georgia,serif;background:#f7f1e3;color:#241c12;' +
    'display:flex;align-items:center;justify-content:center;min-height:100vh;' +
    'margin:0;padding:24px;text-align:center;}p{max-width:420px;line-height:1.6;}</style>' +
    '</head><body><p>' + escapeHtml(message) + '</p></body></html>';
}

// ---------------------------------------------------------------- where the content comes from
const timed = (url, ms) => fetch(url, { signal: AbortSignal.timeout ? AbortSignal.timeout(ms || 8000) : undefined });
const decode = s => String(s || '').replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d))
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');

/** Newest upload from the channel's public RSS feed (no key). null when it can't be read. */
export async function getLatestYouTubeVideo() {
  try {
    const res = await timed('https://www.youtube.com/feeds/videos.xml?channel_id=' + YOUTUBE_CHANNEL_ID);
    if (!res.ok) return null;
    const xml = await res.text();
    const entry = (xml.match(/<entry>([\s\S]*?)<\/entry>/) || [])[1];
    if (!entry) return null;
    const title = decode((entry.match(/<title>([\s\S]*?)<\/title>/) || [])[1]);
    const url = decode((entry.match(/<link[^>]*\shref="([^"]*)"/) || [])[1]);
    if (!title) return null;
    const id = (url.match(/[?&]v=([^&]+)/) || [])[1] || '';
    return { title, url, thumbnailUrl: id ? 'https://img.youtube.com/vi/' + id + '/hqdefault.jpg' : '' };
  } catch (e) { return null; }
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
/** "Friday, November 20" for a Bandsintown date. A time with no zone ("2026-11-20T19:00:00") is the venue's own clock, so its date is used as written. */
export function formatShowDate(datetime) {
  const m = String(datetime || '').match(/^(\d{4})-(\d{2})-(\d{2})T(?!.*(?:Z|[+-]\d{2}:?\d{2})$)/);
  if (m) { const y = +m[1], mo = +m[2], d = +m[3]; return DAYS[new Date(Date.UTC(y, mo - 1, d)).getUTCDay()] + ', ' + MONTHS[mo - 1] + ' ' + d; }
  const dt = new Date(datetime); if (isNaN(dt.getTime())) return '';
  const p = {}; for (const x of new Intl.DateTimeFormat('en-US', { timeZone: TIMEZONE, weekday: 'long', month: 'long', day: 'numeric' }).formatToParts(dt)) p[x.type] = x.value;
  return p.weekday + ', ' + p.month + ' ' + p.day;
}

/** Soonest upcoming show. null when there is no app id (secret BANDSINTOWN_APP_ID), nothing upcoming, or it can't be read. */
export async function getNextBandsintownShow(env) {
  if (!env.BANDSINTOWN_APP_ID) return null;
  try {
    const res = await timed('https://rest.bandsintown.com/artists/id_' + BANDSINTOWN_ARTIST_ID + '/events/?app_id=' + encodeURIComponent(env.BANDSINTOWN_APP_ID) + '&date=upcoming');
    if (!res.ok) return null;
    const events = await res.json();
    if (!events || !events.length) return null;
    const next = events[0], venue = next.venue || {};
    return { date: String(next.datetime || '').slice(0, 10), venueName: venue.name || 'a venue TBA', city: venue.city || '', region: venue.region || venue.country || '', dateFormatted: formatShowDate(next.datetime),
      ticketUrl: (next.offers && next.offers[0] && next.offers[0].url) || next.url || '' };
  } catch (e) { return null; }
}

export function csvRows(text) {   // small CSV reader: quotes, doubled quotes, commas and newlines inside quotes
  const rows = []; let row = [], cur = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(cur); cur = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cur); rows.push(row); row = []; cur = ''; }
    else cur += c;
  }
  if (cur || row.length) { row.push(cur); rows.push(row); }
  return rows;
}
/** Shows played so far, from the public Road to 100 sheet (rows marked Completed = TRUE). null when it can't be read. */
export async function getShowCount() {
  try {
    const res = await timed(TRACKER_CSV_URL);
    if (!res.ok) return null;
    const rows = csvRows(await res.text());
    const h = rows.findIndex(r => r.some(c => c.trim().toLowerCase() === 'venue'));
    if (h < 0) return null;
    const ic = rows[h].map(c => c.trim().toLowerCase()).indexOf('completed');
    if (ic < 0) return null;
    const completed = rows.slice(h + 1).filter(r => (r[ic] || '').trim().toUpperCase() === 'TRUE').length;
    return completed > 0 ? { completed, remaining: Math.max(0, SHOW_GOAL - completed) } : null;
  } catch (e) { return null; }
}

/** Loose "is this fan in the show's city" check (same as the old script). */
export function isNearShow(fanCity, show) {
  if (!fanCity || !show || !show.city) return false;
  const fan = String(fanCity).toLowerCase(), showCity = String(show.city).toLowerCase(), first = fan.split(',')[0].trim();
  return fan.indexOf(showCity) !== -1 || showCity.indexOf(first) !== -1;
}

/** Subject + body text + the pieces, or null when there is neither a video nor a show. */
export async function buildAutoContent(env, parts) {
  const video = parts && 'video' in parts ? parts.video : await getLatestYouTubeVideo();
  const show = parts && 'show' in parts ? parts.show : await getNextBandsintownShow(env);
  if (!video && !show) return null;
  let showCount = null, body = "Hey,\n\nI've got some updates for you.\n\n";
  if (video) body += 'My newest video, "' + video.title + '", is up on YouTube now. Watch it here: ' + video.url + '\n\n';
  if (show) {
    const location = show.city + (show.region ? ', ' + show.region : '');
    showCount = parts && 'showCount' in parts ? parts.showCount : await getShowCount();
    body += "I'm playing a show soon. I'll be at " + show.venueName + ' in ' + location + ' on ' + show.dateFormatted + '.';
    if (showCount) body += " That'll make " + showCount.completed + ' shows down on the #ROADTO100SHOWS run' + (showCount.remaining !== null ? ', ' + showCount.remaining + ' to go.' : '.') + ' Watch the journey so far: ' + ROAD_TO_100_PLAYLIST_URL;
    if (show.ticketUrl) body += " Grab your tickets here before they're gone: " + show.ticketUrl;
    body += '\n\n';
  }
  body += "Thanks for riding with me. I'll see some of you out there.\n\nNicólas";
  return { subject: video ? 'Inside the Tribe: ' + video.title : "Inside the Tribe: Here's what's next", body, video, show, showCount };
}

// ---------------------------------------------------------------- your notes in the Tribe look (Dec 19, 2026)
/** A text-only note to you (empty draft, too many fans, a failed send, an empty preview) in the cream "Inside the Tribe" look,
 *  same words: blank lines split paragraphs, https links are clickable, everything escaped. No unsubscribe line: it only goes to you. */
export function buildOwnerNoteHtml(subject, text) {
  const link = t => t.replace(/https:\/\/[^\s<>"]+?(?=[.,)]?(?:\s|$))/g, u => '<a href="' + u + '" style="color:#a8241c;">' + u + '</a>');
  const paragraphs = String(text || '').replace(/\r/g, '').split(/\n\s*\n/).filter(p => p.trim())
    .map(p => '<p style="margin:0 0 16px;">' + link(escapeHtml(p.trim())).replace(/\n/g, '<br>') + '</p>').join('');
  return '' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#f7f1e3" style="background-color:#f7f1e3; padding:32px 0;">' +
    '<tr><td align="center">' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px; background-color:#f7f1e3;">' +
    '<tr><td style="padding:0 20px; font-family:Georgia, serif; color:#241c12; line-height:1.6;">' +
    buildTrimLine('0 0 20px') +
    '<p style="font-size:11px; letter-spacing:0.12em; text-transform:uppercase; color:#a8241c; margin:0 0 16px;">Inside the Tribe · for you</p>' +
    '<p style="margin:0 0 20px; font-size:20px; font-weight:bold; line-height:1.3;">' + escapeHtml(subject) + '</p>' +
    paragraphs +
    '<p style="margin:16px 0 0; font-size:13px; color:#6f6349; border-top:1px solid #ddd0b0; padding-top:16px;">Sent to you by Soul Vault (soulnicolas.com).</p>' +
    buildTrimLine('20px 0 0') +
    '</td></tr>' +
    '</table></td></tr></table>';
}

// ---------------------------------------------------------------- sending
// Fan e-mails (the newsletter, early listens) are newsletters, so they stay on Resend: Cloudflare Email Sending allows one-to-one mail only.
// Mail to you alone (`direct: true`: previews and notes) goes through Cloudflare first (Dec 19, 2026, Nick: "make all the emails that can be are
// on Cloudflare") when CF_EMAIL_TOKEN + CF_ACCOUNT_ID are set, from CF_MAIL_FROM or vault@nrnszn.com (the domain onboarded there); Resend
// takes it when those aren't set or Cloudflare refuses it. A text-only message always gets the branded note (buildOwnerNoteHtml).
export const CF_DEFAULT_FROM = 'Soul Vault <vault@nrnszn.com>';
const cfReady = env => !!(String(env.CF_EMAIL_TOKEN || '').trim() && String(env.CF_ACCOUNT_ID || '').trim());
function cfAddress(s) {
  const m = /^(.*?)\s*<([^<>\s]+@[^<>\s]+)>$/.exec(String(s).trim());
  if (!m) return String(s).trim();
  const name = m[1].replace(/^"|"$/g, '').trim();
  return name ? { address: m[2], name } : m[2];
}
async function viaCloudflare(env, msg) {
  const body = { from: cfAddress(env.CF_MAIL_FROM || CF_DEFAULT_FROM), to: msg.to, subject: msg.subject, html: msg.html, text: msg.text, reply_to: msg.reply_to };
  const res = await fetch('https://api.cloudflare.com/client/v4/accounts/' + encodeURIComponent(String(env.CF_ACCOUNT_ID).trim()) + '/email/sending/send', {
    method: 'POST', headers: { authorization: 'Bearer ' + String(env.CF_EMAIL_TOKEN).trim(), 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const raw = await res.text().catch(() => '');
  let ok = res.ok; try { if (JSON.parse(raw).success === false) ok = false; } catch (e) { /* not JSON: go by the status */ }
  if (!ok) throw new Error('Cloudflare ' + res.status + ': ' + raw.slice(0, 200));
}
export async function sendMail(env, { to, subject, html, text, unsub, direct, reply_to }) {
  if (!html && text) html = buildOwnerNoteHtml(subject, text);
  const msg = { from: env.NEWSLETTER_FROM || 'Nicólas Soul <news@mail.nrnszn.com>', to: [to], subject, reply_to: reply_to || env.NEWSLETTER_REPLY_TO || NOTIFY_EMAIL };
  if (html) msg.html = html;
  if (text) msg.text = text;
  if (direct && cfReady(env)) {
    try { await viaCloudflare(env, msg); return; }
    catch (e) { if (!env.RESEND_API_KEY) throw e; console.log('Soul Vault mail: Cloudflare failed, using Resend: ' + e.message); }
  }
  if (!env.RESEND_API_KEY) throw new Error('RESEND_API_KEY is not set.');
  if (unsub) msg.headers = { 'List-Unsubscribe': '<' + unsub + '>' };
  const res = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { authorization: 'Bearer ' + env.RESEND_API_KEY, 'content-type': 'application/json' }, body: JSON.stringify(msg) });
  if (!res.ok) throw new Error('Resend ' + res.status + ': ' + String(await res.text().catch(() => '')).slice(0, 200));
}
const notifyOwner = (env, subject, text) => sendMail(env, { to: env.NEWSLETTER_NOTIFY_TO || NOTIFY_EMAIL, subject, text, direct: true }).catch(() => {});

// ---------------------------------------------------------------- the draft (replaces the Subject/Body cells of the old sheet)
export async function getDraft(db) { const r = await db.prepare("SELECT v FROM kv WHERE k = 'news_draft'").first(); try { return r ? JSON.parse(r.v) : { subject: '', body: '' }; } catch (e) { return { subject: '', body: '' }; } }
export async function setDraft(db, subject, body) {
  const v = JSON.stringify({ subject: String(subject || '').trim().slice(0, 200), body: String(body || '').trim().slice(0, 20000) });
  await db.prepare("INSERT OR REPLACE INTO kv (k, v) VALUES ('news_draft', ?)").bind(v).run();
}

export async function subscribers(db) {
  await ensureFans(db);   // the table may not exist yet if nobody has ever signed up
  return (await db.prepare("SELECT first_name AS firstName, email, city FROM fans WHERE news = 1 AND consent = 1 AND COALESCE(email, '') != '' ORDER BY id").all()).results;
}

function secretOf(env) { if (!env.NEWSLETTER_SECRET) throw new Error('NEWSLETTER_SECRET is not set (it signs the unsubscribe links).'); return env.NEWSLETTER_SECRET; }

/** The number the next issue gets: one more than the days that really went out (a preview never uses one up). */
export async function nextIssueNo(db) {
  try { await ensureNews(db); const r = await db.prepare('SELECT COUNT(*) AS n FROM news_sends WHERE sent > 0').first(); return Number((r && r.n) || 0) + 1; }
  catch (e) { return 0; }   // no number shown rather than a wrong one
}

/** A preview to the owner only. Touches nothing else (no ledger, the draft stays). */
export async function preview(env, { base } = {}) {
  const secret = secretOf(env), to = env.NEWSLETTER_NOTIFY_TO || NOTIFY_EMAIL, d = await getDraft(env.DB);
  let subject = d.subject, html;
  const issue = { no: await nextIssueNo(env.DB), date: new Date() };
  if (d.subject && d.body) { html = buildPlainEmailHtml(d.body, 'Nick', await linksFor(secret, to, null, base), { issue }); }
  else {
    const a = await buildAutoContent(env);
    if (!a) { await sendMail(env, { to, direct: true, subject: 'Newsletter preview: nothing to send yet', text: 'No hand-written draft is saved, and there is no video or upcoming show to build one from. Check that your YouTube channel or Bandsintown has something current, then try again.' }); return { ok: true, nothing: true }; }
    subject = a.subject; html = buildAutoEmailHtml(a.video, a.show, 'Nick', await linksFor(secret, to, a.video, base), false, a.showCount, issue);
  }
  const links = await linksFor(secret, to, null, base);
  await sendMail(env, { to, subject: '[PREVIEW] ' + subject, html, unsub: links.unsub, direct: true });
  return { ok: true, to };
}

/** The scheduled send. Safe to call as often as you like: it only sends on a send day, from 9 AM Central, once per day. */
export async function sendScheduled(env, { now = new Date(), force = false, base } = {}) {
  await ensureNews(env.DB);
  const secret = secretOf(env), l = localParts(now);
  if (!force) {
    if (!isScheduledSendDay(now)) return { skipped: 'Not a send day (1st and 3rd Friday).' };
    if (l.hour < SEND_HOUR) return { skipped: 'Before 9 AM Central.' };
  }
  const day = l.ymd;
  const issue = { no: await nextIssueNo(env.DB), date: day };
  const claim = await env.DB.prepare('INSERT OR IGNORE INTO news_sends (day, subject, sent, total, mode, at) VALUES (?,?,?,?,?,?)').bind(day, '', 0, 0, 'sending', Date.now()).run();
  if (!claim.meta.changes) return { skipped: 'Already sent today.' };
  const release = () => env.DB.prepare('DELETE FROM news_sends WHERE day = ?').bind(day).run();
  try {
    const d = await getDraft(env.DB), manual = !!(d.subject && d.body);
    let subject = d.subject, body = d.body, video = null, show = null, showCount = null;
    if (!manual) {
      const a = await buildAutoContent(env);
      if (!a) { await release(); await notifyOwner(env, 'Newsletter draft is empty, nothing sent today', 'Today (' + day + ') was a scheduled newsletter send day, but there was no video or show to build one from and no hand-written draft, so nothing went out.'); return { skipped: 'Nothing to send.' }; }
      subject = a.subject; body = a.body; video = a.video; show = a.show; showCount = a.showCount;
    }
    const subs = await subscribers(env.DB);
    if (!subs.length) { await release(); return { skipped: 'Nobody is subscribed.' }; }
    if (subs.length > DAILY_CAP) { await release(); await notifyOwner(env, 'Newsletter NOT sent: too many fans for the daily e-mail limit', subs.length + ' fans would get it, but the free e-mail plan allows about 100 a day (shared with your other apps). Nothing was sent. Upgrade the Resend plan or ask for the send to be split over days.'); return { error: 'Too many fans for one day.' }; }
    let sent = 0; const failed = [];
    for (const sub of subs) {
      try {
        const links = await linksFor(secret, sub.email, video, base);
        const html = manual ? buildPlainEmailHtml(body, sub.firstName, links, { issue }) : buildAutoEmailHtml(video, show, sub.firstName, links, isNearShow(sub.city, show), showCount, issue);
        await sendMail(env, { to: sub.email, subject, html, unsub: links.unsub }); sent++;
      } catch (e) { failed.push(sub.email + ' (' + String((e && e.message) || e).slice(0, 80) + ')'); }
    }
    if (!sent) { await release(); await notifyOwner(env, 'Newsletter failed: nothing was sent', 'No message could be sent today (' + day + '). It will try again on the next check today.\n\n' + failed.join('\n')); return { error: 'Nothing could be sent.', failed: failed.length }; }
    await env.DB.prepare('UPDATE news_sends SET subject = ?, sent = ?, total = ?, mode = ?, at = ? WHERE day = ?').bind(subject, sent, subs.length, manual ? 'manual' : 'auto', Date.now(), day).run();
    if (failed.length) await notifyOwner(env, 'Newsletter sent, but ' + failed.length + ' address(es) failed', 'The ' + day + ' newsletter went out to everyone else, but these did not get it:\n\n' + failed.join('\n') + '\n\nWorth checking those addresses.');
    if (manual) await setDraft(env.DB, '', '');   // the next send goes back to automatic unless you write another
    return { sent, total: subs.length, subject, mode: manual ? 'manual' : 'auto' };
  } catch (e) { await release().catch(() => {}); throw e; }
}

// ---------------------------------------------------------------- link clicks
export async function handleClick(env, params) {
  await ensureNews(env.DB);
  const secret = secretOf(env);
  if (params.unsub) {
    if (sameText(params.token, await unsubToken(secret, params.unsub))) {
      await env.DB.prepare('UPDATE fans SET news = 0 WHERE lower(email) = ?').bind(String(params.unsub).toLowerCase()).run();
      return confirmationPage('Unsubscribe', "You're unsubscribed. Sorry to see you go, come back anytime.");
    }
    return confirmationPage('Unsubscribe', "That unsubscribe link looks invalid or expired. Reply to any of my emails and I'll take care of it.");
  }
  if (params.survey) {
    const ok = params.email && params.video && sameText(params.token, await surveyToken(secret, params.email, params.video, params.survey));
    if (ok) {
      await env.DB.prepare('INSERT INTO news_survey (at, email, video, response) VALUES (?,?,?,?)').bind(Date.now(), String(params.email).slice(0, 200), String(params.video).slice(0, 300), String(params.survey).slice(0, 40)).run();
      return confirmationPage('Thanks for the feedback', 'Thanks for letting me know what you think!');
    }
    return confirmationPage('Thanks for the feedback', "That link looks invalid or expired, but I appreciate you trying to let me know.");
  }
  return null;
}
