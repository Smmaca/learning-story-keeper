# Learning Story Keeper

Turns the learning story export from [Educa](https://www.geteduca.com) into a website you can open on
your computer or host yourself: a main page to browse the stories, and a page for each one.

Not made by or connected with Educa.

## Use it
1. [Download `learning-story-keeper.html`](https://github.com/Smmaca/learning-story-keeper/releases/latest/download/learning-story-keeper.html) and open it in an up-to-date Chrome, Edge, Firefox or Safari.
2. Choose the zip Educa gave you (or the folder, if your computer unzipped it).
3. Name the site, untick any stories you don't want, and press **Make the website**.
4. Save the zip, unzip it, and open `index.html`.

Everything runs in your browser. Nothing is uploaded.

## What you get
- Stories grouped by month, with filters for stories about your child, group stories and notices.
  These are guesses: a story is "about" your child if their first name is in the title, and a
  "notice" if it has at most one photo.
- Each post as the teacher styled it, with its photos, attachments and comments.
- Photos copied unchanged, in a full-screen viewer.

## Before you put it online
The photos probably show other people's children. Keep the site behind a password. The pages ask
search engines to stay away, but that doesn't stop anyone who has the link. If you use a service like
Cloudflare in front of your login, make sure it doesn't cache the photos (send `Cache-Control: private`).

If you leave "Show the teachers' own fonts" ticked, the finished pages load fonts from Google Fonts.

## Limits
- Tested with one real export (New Zealand, December 2026). US-style dates are worked out from the
  file; if every date could be read either way, day/month is assumed.
- Finished sites can be up to 4 GB.

## Changing it
`src/` holds the code; `node make.mjs` packs it into `learning-story-keeper.html`. No dependencies.
Tests: `node --test test/*.test.mjs` (Node 20 or newer).

## Licence
[MIT](LICENSE). The finished pages use Bricolage Grotesque and other fonts from Google Fonts, which have their own open licences.
