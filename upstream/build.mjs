// Rebuild with Node 24. asbplayer v1.24.0, AGPL-3.0-or-later.
import fs from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
const read = name => fs.readFileSync(new URL(name,import.meta.url),'utf8');
const collection=stripTypeScriptTypes(read('subtitle-collection.ts').replace(/^import .*$/gm,'')).replace('export class','class');
const body=read('adapter.js').replace('/* COLLECTION */',()=>collection);
fs.writeFileSync(new URL('../timing.js',import.meta.url),body);
