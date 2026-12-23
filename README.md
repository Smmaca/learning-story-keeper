# Learning Story Keeper

Turns the learning story export from [Educa](https://www.geteduca.com) into a website you can open on
your computer or host yourself: a main page to browse the stories, and a page for each one.

Not made by or connected with Educa.

## Get your export from Educa
You need to be set up in Educa as the child's Mother, Father or Parent. **Do this before your child
leaves, or within 3 months of their profile being archived.** After that the download is gone.

1. Sign in to Educa, open your child's profile and choose **Profile** (on a phone, tap their picture).
2. Choose **Download Profile**: in the left sidebar on a computer, or at the bottom of the page on a
   phone. Then choose **Okay**. Some screens may call it **Download Portfolio**.
3. Wait for the email "Your Child Profile Download is Ready". It can take several hours, or until the
   next day, if there are lots of photos. Check your spam folder too.
4. Open the link in the email soon, as it expires within a day or less, and save the zip file. If it
   has expired, choose **Download Profile** again to get a new one.

You don't need to unzip it.

- **No download option?** Ask your daycare or kindergarten to check that you're set up as Mother, Father or Parent.
- **No email?** Contact [Educa Support](https://help.geteduca.com/en/articles/446575-how-to-contact-educa-support).
- **Plans and forms aren't included.** Save those from Educa separately.
- **The paid archive won't work here.** Educa may later offer to sell you a "Portfolio Archive". That one
  is made of PDFs, which this tool can't read.

These steps come from [Educa's own guide](https://help.geteduca.com/en/articles/1072696-download-save-a-child-s-profile-and-stories),
checked in December 2026. If Educa has changed since, follow theirs.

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
