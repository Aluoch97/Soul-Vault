# What's new on soulnicolas.com

Short version numbers: 5.0, 5.1, 5.2 ... A small change goes up by one step (5.3 to 5.4); a big redesign starts a new first number (6.0). The numbering was set to 5.0 on Nov 18, 2026 to match the work already done.
The newest version is on top, and it is the number shown to the owner at the bottom of Home and in Settings (visitors do not see it). Write each entry in plain words.
To release: add a new `## x.y · date` block at the top of this file in the same pull request. The build picks it up by itself.

## 5.76 · Dec 29, 2026
Pasting timed lyrics from another tool (Musixmatch-style `[mm:ss.xx]` text) reads correctly: a time like `[00:15.5]` is 15.5 seconds (it was read as 15.05), and word-by-word tags like `<00:25.10>` no longer show up in the lyrics.

## 5.75 · Dec 29, 2026
Picture and audio buttons on a release page work again now that the catalog lives on Cloudflare: Change cover, page background (and removing it), clean cover (and removing it), song covers (and removing them), photos, extra covers (add, make main, remove) and audio notes all save to our own storage the way Studio does, instead of the old Google Drive upload the site now refuses. The owner's "sealed" notice on a release page is a tidier card: a lock, the opening date and a four-box countdown (days, hours, minutes, seconds).

## 5.74 · Dec 29, 2026
A new owner tool, `tools/upload-mixes.mjs`, replaces a release's songs with new streaming files. It matches each file to the song with the same name, looks first without changing anything, and only with `--go` uploads the files and swaps them in. It works like Studio's replace audio, so songs keep their name, order, share links and plays. It can also add new songs (`--add`), rename a song (`--rename`) and sign in with the owner password (`--password`). The site itself is unchanged.

## 5.73 · Dec 28, 2026
The Inside the Tribe newsletter has a new magazine look in warm African poster colours (terracotta, rust, ochre, cream and deep navy) with sun, zigzag, chevron and wave patterns. Each issue opens on a cover with the issue number and date, then an "In this issue" strip, the new video as the feature story (big headline, framed picture, Watch button and the three "what did you think?" buttons), the next show next to a Road to 100 Shows counter (side by side on a computer, one above the other on a phone), and a "Last word" with An Ja Karachuonyo Kokoth as a pull quote. A letter you write yourself, and the early listen e-mail, get the same cover with your words set as a letter with a big first letter. The patterns are simple shapes drawn by code, no AI art, and every part keeps its colour even when a mail app hides pictures. The words, the send days, who gets it and the unsubscribe and survey links did not change.

## 5.72 · Dec 25, 2026
Settings > Soul Tribe fan list now has Download PDF next to Download CSV: a printable table of your fans (name, email, location, newsletter on or off, sign-up date) with page numbers. Both downloads follow the search box (everyone when it is empty), and a line above the list says how many fans the file will have. They are made on your phone or computer from the list already on screen; nothing new is sent anywhere.

## 5.71 · Dec 23, 2026
On a computer, the Discography row now stays inside the same left and right edges as Extras and Coming attractions while you scroll it (covers are cut off at those edges instead of sticking out past them).

## 5.70 · Dec 23, 2026
On a computer, the Discography shelf now lines up with Extras and Coming attractions: its covers start and stop at the same edges instead of sticking out to the left when you scroll. The Listen and follow icons at the bottom of each page are now one row of ten (they shrink a little on a narrow phone) instead of two rows of five.

## 5.69 · Dec 23, 2026
The Join the Soul Tribe pop-up now opens on an "all-access pass" that lists everything members get: the Unreleased vault, early listens, Coming attractions, Soul's Picks, the Lore and the Inside the Tribe newsletter. On the site it shows the real numbers (for example how many unreleased songs). It has a gold foil shine, little sparkles and a big "Unlock everything" button, and goes still for people who turn off motion on their phone. The form, the consent box and the privacy wording are the same. Joining from Home or from the plain sign-up address now also emails the sign-in link that opens those parts on that phone, so new members can use what the pass promised right away. The merch page still goes straight to the form.

## 5.68 · Dec 23, 2026
The privacy policy now covers the merch page: tapping a tag asks for a Soul Tribe email, the first email to use a tag claims it, the page keeps its own sign-in code on the phone for up to 180 days, and a scrambled IP address is kept for a day to stop guessing. The terms now say that a merch tag opens its page for one person, that the album plays on the page only, and that the Soul Tribe parts of the site are for members who sign in (don't pass the sign-in link on). Phone notifications: the scrambled code made from a phone's connection, used only to stop floods of sign-ups, is now wiped once it is an hour old, and the privacy policy says so.

## 5.67 · Dec 22, 2026
Insights in the Studio now compares the Soul Tribe with everyone else: listeners, streams, streams per listener and finish rate for each, plus the songs the Soul Tribe plays most. A play counts as Soul Tribe when the fan was signed in on that device. It is a yes or no only: the listening history never says which member, and holds no email. Counting starts with this version, so older plays are left out of the comparison. The privacy page says so.

## 5.66 · Dec 22, 2026
The "Listen and follow" footer under every page now has the same icons as Home: Spotify, Apple Music, YouTube, Bandcamp, SoundCloud, Instagram, TikTok, Threads and Facebook, in Home's order, plus Bandsintown for shows. On a phone they sit in two even rows of five. If an icon is ever added to Home, the site won't build until the footer has it too.

## 5.65 · Dec 22, 2026
Unreleased, Soul's Picks, Coming attractions and the Lore are now for the Soul Tribe only. Anyone else sees a locked card in their place that says what is inside (for example "12 songs that never came out") with two buttons: Join the Soul Tribe (the sign-up form opens right in the card) and I'm already in (type your email, get a sign-in link). The link works once, for 30 minutes, and keeps that phone or computer signed in for six months. The locked parts are not just hidden on the page: the site never sends them to someone who is not signed in. Unsubscribing, or being removed from the fan list, closes them again. A signed-in fan sees "You're in the Soul Tribe" on Home, with Sign out on this device. The privacy page explains the sign-in.

## 5.64 · Dec 22, 2026
The thank-you video is on the merch page now. It is a YouTube Short, so it plays in a tall phone-shaped frame after the fan taps Play.

## 5.63 · Dec 22, 2026
The merch page's words now read right before and after A LOVE LETTER TO KENYA comes out: it no longer says the album is sealed until release or that fans are hearing it early.

## 5.62 · Dec 22, 2026
Two new ways into the Soul Tribe, and you can see which one works. A QR code link (soulnicolas.com/join?src=qr) opens the usual sign-up form and marks the sign-up as "QR code". The NFC tags on merch open a merch-only page (soulnicolas.com/soulkey): each tag has its own code, the first Soul Tribe email that uses it owns it, and after that it opens only for that email. Once signed in, the page shows a thank-you video and plays the vaulted A LOVE LETTER TO KENYA right there, with no download button and no link to pass around. Those sign-ups are marked "Merch tap (NFC)". The Soul Tribe fan list now shows a count of where people signed up, and which merch tag belongs to whom (with Turn off and Free up). The merch page is not linked anywhere and is kept out of search engines.

## 5.61 · Dec 21, 2026
Flipping a cover on the scrolling shelf no longer makes the shelf slide sideways while the card turns (this also cut off the start of the facts), and on every view the facts now start below the round flip button instead of running under it.

## 5.60 · Dec 21, 2026
On Large covers, a flipped cover is now exactly the size of the front, and the title and year under it are hidden (the back already shows the year). Covers in that view also fill their column evenly; before, a short title could make a cover narrower than its neighbours.

## 5.59 · Dec 21, 2026
The flip button with the stats is now on every Music tab view, not just the scrolling shelf. On Large covers and Small covers a small round button sits on each cover; tap it and the cover turns over to show the year, songs, features, videos, photos and reviews, and tap again to turn it back. On the List view the button is at the right end of each row and swaps the row to the same numbers in one line.

## 5.58 · Dec 21, 2026
The privacy page now says that Story pictures are drawn on your phone and nothing is uploaded (same as lyric cards), and its date is updated.

## 5.57 · Dec 21, 2026
"Save picture" on a phone now opens the share sheet with the picture, where an iPhone offers Save Image (this puts it in the Photos app). A website cannot write to Photos by itself; before this, the picture only went to the Files app. On a computer it still downloads the file.

## 5.56 · Dec 21, 2026
The Story picture has three looks to choose from in the Share to a Story window (your pick is remembered): Poster (paper), Kenya (black, red, green and white like the flag) and Vinyl (sunset). All three show the cover as a record label. None is a blurred-cover card like Spotify's. Poster has warm paper, a big stencil title with a red underline, and a black strip with the QR code and address. It uses the same Anton lettering as the Road to 100 posters.

## 5.55 · Dec 21, 2026
On the Music tab's scrolling shelf, every cover has a small flip button in its top right corner. Tap it and the cover turns over to show the year, how many songs, features (songs with a guest), videos, photos and reviews, plus an Open button. Tap the button again to turn it back. Pop-ups (series chooser, song menu, Share, and the rest) are now black instead of grey, with calmer buttons; in the series chooser the Play and Open buttons now sit side by side under each project instead of overlapping.

## 5.54 · Dec 21, 2026
Story pictures now carry a QR code of the song's or project's link, plus the address in words, so someone can scan it from another phone. (A picture itself can't be tapped; see the note in the Story sheet.) On a computer the words in the Support and Book buttons are centred.

## 5.53 · Dec 21, 2026
The email link moved out of the App info window into the Home footer, next to App info, and now says **Email me** instead of Email support. It writes to booking@soulnicolas.com.

## 5.52 · Dec 21, 2026
Booking now uses booking@soulnicolas.com: the Book Nicólas Soul form e-mails it, and the App info window and the Press kit show it. The terms and privacy pages say so.

## 5.51 · Dec 21, 2026
On Home, New music now shows each release's full date (like 12/21/2026) instead of just the year, and each Watch video shows the date it was uploaded to YouTube. (A release with no full date still shows its year.)

Every released project and song can be shared as a Story picture for Instagram, Facebook, Snapchat or TikTok. On a project's Share sheet tap **Story picture**; for a song, open Now Playing > More > **Share to a Story**. It makes a tall picture (cover, title, artist, soulnicolas.com) on your phone and opens the share sheet; pick the app. The link is copied so you can paste it as a link sticker. Unlike Spotify's own app, a website can't add a playable music sticker. Unreleased and sealed music isn't offered.

## 5.50 · Dec 21, 2026
The terms page now has a short "Booking requests" section: the Book Nicólas Soul form sends a request, not a contract, and nothing is booked until the details are agreed in writing. The date at the top is updated.

## 5.49 · Dec 21, 2026
The Support and Book panels side by side no longer run off the edge of the screen: they now share the page column evenly and stay fully inside it.

## 5.48 · Dec 21, 2026
On a computer the Support and Book buttons are a little wider, so "Support Nicólas Soul" stays on one line. When both the Support and Book panels are open they now sit side by side (on a phone they still stack).
On Lore, tapping a name under "The people behind it" now opens that person's releases inside the same bubble (it grows to a full row) instead of in a box at the bottom. Tap it again to close.

## 5.47 · Dec 21, 2026
Studio > Songs > Select songs now has **Edit selected…**. Tick several songs, tap it, tick the boxes you want to change (Artist, Features, Producer, Engineer, music video link, guest spot, Unreleased) and type the new value once. Apply saves it on every selected song. Boxes you don't tick are left alone.

## 5.46 · Dec 21, 2026
The Videos and Photos tabs on the Media page now stay on the left on every Media page, the way they already did on Photos. Opening the booking form no longer pops the dropdown open by itself.

## 5.45 · Dec 21, 2026
Book Nicólas Soul on Home now opens a small form: what they are booking you for (dropdown), the date, where, how much they are paying, other details, and their name, email and phone. It is e-mailed to support@nrnszn.com (replying answers them) and shows "Thank you for your submission!". A copy is also kept in the site's database, and the privacy page explains it.

## 5.44 · Dec 21, 2026
Home: your winged shield logo now sits above your name. The Save changes bar in the release editor now fits its box. The Support and Book labels fit their buttons on one line. The mini player now shows only on the Music tab (and its release pages). Swipe it down to put it away; that also pauses the song, and it comes back when you start a song. If your iPhone is in Low Power Mode and a song can't start, the player now says so instead of skipping the song.

## 5.43 · Dec 21, 2026
Release editor on a phone: the date boxes (release date, made from and until, birthday) now fit inside their card instead of sticking out on the right, with Made from and Made until side by side. Videos: Autoplay next now also works for YouTube Shorts, which loop and never said they had finished (the app now watches the clip's time). Each video now shows its likes and comments next to the views. Support Nicólas Soul and Book Nicólas Soul now sit side by side on Home, in the same type. When a song can't be played, the Problems reported log now also records the player's state, to help find why some songs fail on one phone.

## 5.42 · Dec 21, 2026
On Media > Photos the View button now sits on the same row as Videos and Photos. In a video section, Back and the Sort menu share one centred row above the title and search. The × on the video pop-up is centred in its circle.

## 5.41 · Dec 21, 2026
The close button on the video pop-up now sits in its own bar above the video, so it no longer covers the YouTube title. The row of gold dots above the Videos and Photos tabs is gone. On Soul Tour the Tour and Road to 100 tabs are now small and sit in the top right corner. Booking is now ONE button on Home (under Support); the booking lines on Press and Tour are gone.

## 5.40 · Dec 21, 2026
The pencil on each song in Studio is gone, because it did the same job as the open arrow (opening a song shows its Title box). The release name and tagline are still typed over in place.

## 5.39 · Dec 21, 2026
Studio now edits in place too. On a release's card you tap its name or tagline and type over it, and on the Songs tab each song has a pencil to rename it. It saves when you tap away or press Enter (Escape puts the old text back), and the boxes in the forms below follow.

## 5.38 · Dec 21, 2026
Every page now starts the way the Music tab does: a small dim line, then the big name in two colours (Soul Press, Soul Media, Soul Tour, Soul Lore). The old centred titles are gone, and Lore now has a title for everyone.

## 5.37 · Dec 20, 2026
Media > Videos now looks like NuCinema. It opens on a wide Feature with a Watch now button and a tile for Freestyles, Music Videos and Press. A tile shows rows of tall posters (Freestyles has an Originals row and a Remixes row), with search and sort. Tap a poster and the video plays in a pop-up player with its title, buttons, an Autoplay switch and the list of the other videos. Songs with no cover now show their title on the scrolling shelf too, and the title text on drawn covers is smaller.

## 5.36 · Dec 20, 2026
The What's new page now ends with "Every change, by day": the full list of every update ever made to Soul Vault (276 changes since the start), newest first. A song that only lives in our own storage (made in Studio) now tries its file again if the first try fails, and the problem log says why it failed.

## 5.35 · Dec 20, 2026
A song or project with no cover now shows a drawn cover with its title instead of a blank square. The Media tab (Videos) takes on the NuCinema look: marquee lights, a gold title, a wide Feature with the title on the picture, gold section pills.

## 5.34 · Dec 20, 2026
On a release page you can now tap the title or tagline and type, and tap the pencil on a song to rename it, with no Edit mode. The Press kit no longer has a "Find Soul" links block (the links are on Home).

## 5.33 · Dec 20, 2026
The Edit screen on a release page is cleaner: the song list comes first, the details come after it, and there is one Save bar that stays on the screen while you scroll (Lyrics, Cancel, Save changes).

## 5.32 · Dec 20, 2026
Only you can see a small yellow "Hidden" or "Sealed" tag on project cards in the Music tab (the shelf and Unreleased). It tells you which projects fans cannot see yet. Fans never see the tag.

## 5.31 · Dec 20, 2026
The small player bar now has shuffle, previous, play, next and repeat.

Owner only: each release on the Music tab's scrolling shelf has a trash icon. It asks you to type the name before it deletes the project and its songs.

## 5.30 · Dec 20, 2026
The privacy policy now says the old Google copy of the library is no longer read by the site. Nothing else changed.

## 5.29 · Dec 20, 2026
Soul Vault no longer reads the old Google Sheet. Every area (songs and releases, playlists, extras, settings, activity) already lives on Cloudflare, so your own library now loads straight from there too, and the copy of the Sheet that was refreshed every 5 minutes is no longer refreshed. The Sheet is left untouched as a backup. Nothing changes for fans.

## 5.28 · Dec 19, 2026
Took out the read-only fan-list call that was added in 5.27 for nrnszn.com's admin: the Soul Tribe list is read in Soul Vault's own admin only (Settings > Soul Tribe fan list). The privacy policy wording is adjusted to match; nothing changes for fans.

## 5.27 · Dec 19, 2026
The privacy policy now says you can join the Soul Tribe from the NuCommunity sign-up on nrnszn.com, and that the list can be read on a private admin page on nrnszn.com. Behind the scenes, nrnszn.com's admin can now read the Soul Tribe list with its own read-only key (nothing is shown to fans).

## 5.26 · Dec 19, 2026
Playlists can have their own cover (Soul's Picks too): in the playlist editor, upload a picture, make one in the new cover maker (pick a look, type the words, optionally blur the song covers behind it) or remove it to go back to the four song covers. New "Start here" shelf at the top of the Music tab: you pick up to 12 projects in order, each with a short note (Settings > Start here); it only shows once you have picked some.

## 5.25 · Dec 18, 2026
The short description of the site that Google and link previews use now reads "Nick Aluoch (Nicólas Soul) is a Kenyan heal hop artist…".

## 5.24 · Dec 17, 2026
Graphics maker: type over any text to change it, Remove (and Bring back) works on every piece, and the show number now has its own size slider and colour.

## 5.23 · Dec 17, 2026
Graphics maker: tidier page. The preview and Download button are at the top (first on a phone), the form is in three cards (What to make, Words, Photo), and the YouTube title/description and brand colours fold away. Tidier controls: the tools for a piece sit in one card with its name, Move and Size and Turn as small grouped buttons, Order as one row, Undo and Done on a slim bar, and the layout options and photo sliders tucked away until you open them.

## 5.22 · Dec 17, 2026
Graphics maker: every piece can be stretched wider or narrower, matched to the width of another piece, and text pieces have letter spacing and a colour picker.

## 5.21 · Dec 17, 2026
Settings has a new Graphics maker for the Road to 100 Shows flyers (thumbnails, title cards, name cards, lower thirds). Every piece can be moved, resized and turned, and your layout can be saved as the default on that device. Six new photos were added and the dead "See all photos" link in the Press kit was removed.

## 5.20 · Dec 15, 2026
The Privacy Policy now says a daily backup copy of the database is kept in private Cloudflare storage (newest 30 kept). The Terms say early-listen links are for the member they were sent to, and their date is refreshed.

## 5.19 · Dec 15, 2026
Help text now points to the right place: Notifications, Offline music and Add to Home Screen live in App info at the bottom of Home (they moved there on Dec 7), so the privacy policy and two messages say that instead of "Home footer". The privacy policy also no longer says "I don't run analytics" right above the row that describes the site's own visit count; it now says no outside analytics or advertising trackers are used. No other change.

## 5.18 · Dec 7, 2026
The dates in What's new now match the day each change really went out (some said a day or more ahead, even dates that have not happened yet). No other change.

## 5.17 · Dec 7, 2026
One spelling everywhere: "email" (the pages, privacy policy, terms and messages mixed "e-mail" and "email"). No other change.

## 5.16 · Dec 7, 2026
Contact address: Email support, the privacy and terms pages and the contact links now use support@nrnszn.com (no change to how anything works).

## 5.15 · Nov 30, 2026
Easier to find in search: each page (Music, Tour, Press, Media, Lore) and each release now has its own title and description, releases list their songs for search engines, and the site says Nicólas Soul is from Nashville, TN.

## 5.14 · Nov 28, 2026
The privacy and terms pages now have their own address and link-preview text (the terms page was reusing the privacy description).

## 5.13 · Nov 28, 2026
Settings looks like the nrnszn admin on a computer.
- On a computer, the groups (Create & edit, Fans & activity, Health & data, Account) are a list on the left and the one you pick opens on the right. On a phone nothing changes: the groups run down the page as before.

## 5.12 · Nov 28, 2026
Privacy and terms dates brought up to date; the terms heading "Soul Tribe and accounts" is now just "Soul Tribe" because Soul Vault has no accounts.

## 5.11 · Nov 28, 2026
Soul Vault no longer has accounts.
- Removed the "NuRenaissance account" link at the bottom of Home, the Save heart in Now Playing and the "Saved songs" row. Songs you had saved to an account are no longer shown here.
- The Notifications link now shows to everyone (when notifications are on), with no sign-in needed.
- The privacy page and the terms no longer mention an account.

## 5.10 · Nov 23, 2026
Other websites can no longer show Soul Vault inside their own pages.
- Only soulnicolas.com and the NuRenaissance site (nrnszn.com, which shows Soul Vault full screen) can put the site in a frame. This stops a trick where another site hides Soul Vault under its own page to get taps. Nothing looks different.

## 5.9 · Nov 21, 2026
Terms of Use for the site.
- The bottom of Home has a **Terms** link: what you may do with the music and photos, offline songs, the Shop and Support, and what we can't promise.

## 5.8 · Nov 21, 2026
The privacy policy is brought up to date.
- It now says the newsletter is sent through Resend (not Google), that new sign-ups are kept on Cloudflare only, and that your reaction clicks in the newsletter are saved on Cloudflare.

## 5.7 · Nov 21, 2026
A proper Android icon.
- When Soul Vault is added to an Android Home Screen, the icon now fits the phone's round or square icon shape instead of being cropped. Nothing else changed.

## 5.6 · Nov 21, 2026
Your NuRenaissance account does more here.
- **Save songs**: when you are signed in, Now Playing has a ♡ Save button. Saved songs show on the Music tab as **Saved songs** and follow you to any phone or computer where you sign in.
- **Join the Soul Tribe in one tap**: right after you sign in, you are asked once if you want to join, with your account e-mail and name filled in (you still tick the box to agree to e-mails).

## 5.5 · Nov 21, 2026
Notifications live with your account; no Refresh link.
- The **Notifications** link at the bottom of Home now only shows once you are signed in with your NuRenaissance account, right next to it (the same in every NuRenaissance app). Phones that already turned them on keep getting them.
- The **Refresh** link at the bottom of Home is gone: the "A new version is ready. Tap to update" bar does that job. (The owner still has Refresh the app in Settings.)

## 5.4 · Nov 21, 2026
NuRenaissance account.
- The bottom of Home has a **NuRenaissance account** link: sign in once at nrnszn.com (Google or an e-mail link) and come straight back here signed in. The same account works on Certified, NuDirectory and luoh. Once signed in, the link shows your name. Nothing on Soul Vault needs an account; it only appears once accounts are switched on.

## 5.3 · Nov 18, 2026
An Admin link at the bottom of Home.
- The row of small links at the bottom of Home (Privacy, Add to Home Screen, Offline music, Refresh) now ends with **Admin**. It opens the owner sign-in; if you are already signed in on this device it takes you straight in. Visitors only ever see the sign-in.

## 5.2 · Nov 18, 2026
The version and What's new are for the owner only.
- The bottom of Home no longer shows "Version 5.2 · What's new" to visitors. You still see it when you are signed in as the owner.
- Settings has a **What's new** row (next to Refresh the app) that opens the history.
- The What's new page is still at /whats-new, but nothing public links to it and it is kept out of search results.

## 5.1 · Nov 18, 2026
Phone notifications and simpler version numbers.
- **Phone notifications:** turn them on from the Home footer ("Notifications") to hear about new music and new shows.
- **Automatic notifications** (Nick): Settings > Fans & activity > Notify fans has two switches, New music and New shows. Off until you turn them on.
- **Update pop-up:** when the site updates while you have it open, a bar says "A new version is ready. Tap to update".
- **Support** on Home opens the payment page inside the app.
- **What's new** page (this one) and a short version number instead of a long code.

## 5.0 · Nov 16, 2026
Everything before the version list started.
- Soul Vault is soulnicolas.com: Home, Music (the Vault), Tour, Press, Media and Lore.
- Studio for releases, songs, covers, lyrics, voice notes and YouTube/SoundCloud songs; Settings, Shop, Milestones and the Soul Tribe fan list.
- Everything runs on Cloudflare: songs, pictures, shares, plays, sign-ups and the "Inside the Tribe" newsletter (first send Fri Nov 20).
- Installable, works offline, offline music, smart links, synced lyrics and Suggest timings.
