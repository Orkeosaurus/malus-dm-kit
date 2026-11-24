---
name: webgen-wfrp4ed
description: Verdict on fmunoz-geo/WebGenWFRP4Ed (web random generators for WFRP, linked by Dustin 2026-11-24): skip, nothing installed
metadata:
  type: project
  modified: 2026-11-24T06:53:17.848Z
---

Thread "Vet the WebGenWFRP4Ed generator" (2026-11-24). Dustin linked github.com/fmunoz-geo/WebGenWFRP4Ed with no comment. Read only; nothing installed, nothing copied.

What it is: about 20 single-page HTML/JavaScript random generators by Francisco Muñoz, each pasted into a post on his blog (pacomiscelaneousstuff.blogspot.com). WFRP 4e: character, human, halfling, NPC, monster, "lost" monster, treasure, books, grimoire, inn, disease, cult, criminals, cat, dog, horse. Also a WFRP "5th edition" character page, WFRP 1e magic treasure, Zweihander monsters, Fighting Fantasy combat. 113 commits, 2023-03 to 2026-10-20, active. The pages load no outside scripts and make no network calls. The only scripts are Python ones that compare the repo with the blog.

Why skip:
- Not a Foundry module. It prints text on a web page; nothing goes onto a sheet or into the world.
- No licence file, so its code and tables can't be copied into our repo.
- NPC and monster pages MAKE UP stat blocks (random traits, mutations, boss/underdog). Our rule is stat blocks unchanged from books Dustin owns ([[world-cli-design]], [[fight-sizing-design]]).
- Mixes in material outside his books: Fimir, Zoats, Menfish, Chaos Snakemen (Graeme Davis's blog), Tileans, fan diseases, fan treasure tables.
- Overlap: WFRP4e Generators module already installed (inn, book, loot; [[module-vetting]]), the DM Helper "spark" tables (tavern, job, npc from the Core GM booklet), the WFRP4e system's own character creator, and the khuris Character Detail Generator verdict ([[module-review-links-2026-11-19]]).

Verdict told to Dustin: skip for the DM setup. Harmless as a browser bookmark for a person who wants a throwaway character idea (blog page, nothing to install).

Related: [[module-vetting]], [[module-search-v14]].
