// Puts everything in src/ into one file people can open: learning-story-keeper.html
import { readFileSync as read, writeFileSync } from 'node:fs';
const src = f => read(new URL(`src/${f}`, import.meta.url), 'utf8');
const assets = Object.fromEntries(['style.css', 'site.js', 'icon.svg'].map(f => [f, src(`site/${f}`)]));
const inline = s => s.replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--');
const page = src('page.html').replace('/*BUILDER*/', () => inline(src('builder.js'))).replace('/*ASSETS*/', () => inline(JSON.stringify(assets))).replace('/*APP*/', () => inline(src('app.js')));
writeFileSync(new URL('learning-story-keeper.html', import.meta.url), page);
