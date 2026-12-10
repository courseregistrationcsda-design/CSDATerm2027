import type { StaticImageData } from "next/image";
import art10 from "../art/optimized/10.webp";
import art11 from "../art/optimized/11.webp";
import art12 from "../art/optimized/12.webp";
import art15 from "../art/optimized/15.webp";
import coverArtFinal from "../art/optimized/1-cover-art-final.webp";
import viewport3d from "../art/optimized/3dviewport1.webp";
import background6 from "../art/optimized/6-background.webp";
import art8 from "../art/optimized/8.webp";
import alchemy from "../art/optimized/alchemy-main-005.webp";
import barCover from "../art/optimized/bar-coverart.webp";
import cassandraSheet from "../art/optimized/cassandra-kellion-sheet.webp";
import coverFinal from "../art/optimized/cover-final.webp";
import chelseaCover from "../art/optimized/cover-art-chelsea.webp";
import finalCoverTitle from "../art/optimized/final-cover-title.webp";
import foundationsPage from "../art/optimized/foundations-of-a-dream-page-5.webp";
import cynikoSheet from "../art/optimized/ilu26-olea-charactersheet-cyniko.webp";
import grantSheet from "../art/optimized/ilu26-olea-charactersheet-grant.webp";
import illustration86 from "../art/optimized/illustration86.webp";
import nicoCharacter from "../art/optimized/nicocka-v3.webp";
import rendPoster from "../art/optimized/rend-posterbordered.webp";
import sequential3 from "../art/optimized/sqntl-3.webp";
import sequential5 from "../art/optimized/sqntl-5.webp";
import storyPage4 from "../art/optimized/story-pages-04.webp";
import storyPage5 from "../art/optimized/story-pages-05.webp";
import storyPage10 from "../art/optimized/story-pages-10.webp";
import props from "../art/optimized/tba-props.webp";
import martinezKey from "../art/optimized/martinez-characterkey.webp";
import poster2 from "../art/optimized/poster2.webp";
import artCover from "../art/art-cover.jpg";
import artSplash from "../art/art-splash.jpg";
import art23 from "../art/art-23.jpg";
import art25 from "../art/art-25.jpg";
import artPage01 from "../art/art-pg01.jpg";
import showcase3d from "../art/3d-showcase-csda-jpg.webp";
import axeAsset from "../art/axetransparent-3d-asset-csda-png.webp";
import ibagaSheet2 from "../art/ibaga-character-sheet-2-csda-png.webp";
import ibagaSheet from "../art/ibaga-character-sheet-csda-png.webp";
import pinadingProcess from "../art/pinnading-character-process-csda-png.webp";
import seaSlugsSheet from "../art/sea-slugs-character-sheet-csda-png.webp";
import invLou09 from "../art/inv-lou09-csda-png.webp";
import invLou06 from "../art/inv-1-lou06-csda-png.webp";
import pose3 from "../art/pose3-csda-png.webp";
import decemberBanner from "../art/december-banner.jpg";

type ArtworkStage = "Concept Art" | "2D Animation" | "3D Builds";

type GalleryArtwork = {
  src: StaticImageData;
  cap: string;
  kind: string;
  term: string;
  stage: ArtworkStage;
  badge: string;
  student: string;
  featured: boolean;
};

const uploadedArtworks: GalleryArtwork[] = [
  { src: art10, cap: "Artwork 10", kind: "Artwork", term: "all", stage: "2D Animation", badge: "2D Animation", student: "Student Artwork", featured: false },
  { src: art11, cap: "Artwork 11", kind: "Artwork", term: "all", stage: "2D Animation", badge: "2D Animation", student: "Student Artwork", featured: false },
  { src: art12, cap: "Artwork 12", kind: "Artwork", term: "all", stage: "2D Animation", badge: "2D Animation", student: "Student Artwork", featured: false },
  { src: art15, cap: "Artwork 15", kind: "Artwork", term: "all", stage: "2D Animation", badge: "2D Animation", student: "Student Artwork", featured: false },
  { src: coverArtFinal, cap: "Cover Art — Final", kind: "Artwork", term: "all", stage: "Concept Art", badge: "Concept Art", student: "Student Artwork", featured: false },
  { src: viewport3d, cap: "3D Viewport", kind: "Artwork", term: "all", stage: "3D Builds", badge: "3D Build", student: "Student Artwork", featured: false },
  { src: background6, cap: "Background 6", kind: "Artwork", term: "all", stage: "Concept Art", badge: "Concept Art", student: "Student Artwork", featured: false },
  { src: art8, cap: "Artwork 8", kind: "Artwork", term: "all", stage: "Concept Art", badge: "Concept Art", student: "Student Artwork", featured: false },
  { src: alchemy, cap: "Alchemy", kind: "Artwork", term: "all", stage: "Concept Art", badge: "Concept Art", student: "Student Artwork", featured: false },
  { src: barCover, cap: "BaR — Cover Art", kind: "Artwork", term: "all", stage: "Concept Art", badge: "Concept Art", student: "Student Artwork", featured: false },
  { src: cassandraSheet, cap: "Cassandra Kellion — Character Sheet", kind: "Artwork", term: "all", stage: "Concept Art", badge: "Concept Art", student: "Student Artwork", featured: false },
  { src: coverFinal, cap: "Cover — Final", kind: "Artwork", term: "all", stage: "Concept Art", badge: "Concept Art", student: "Student Artwork", featured: false },
  { src: chelseaCover, cap: "Chelsea — Cover Art", kind: "Artwork", term: "all", stage: "Concept Art", badge: "Concept Art", student: "Student Artwork", featured: false },
  { src: finalCoverTitle, cap: "Final Cover Title", kind: "Artwork", term: "all", stage: "Concept Art", badge: "Concept Art", student: "Student Artwork", featured: false },
  { src: foundationsPage, cap: "Foundations of a Dream — Page 5", kind: "Artwork", term: "all", stage: "Concept Art", badge: "Concept Art", student: "Student Artwork", featured: false },
  { src: cynikoSheet, cap: "Cyniko — Character Sheet", kind: "Artwork", term: "all", stage: "Concept Art", badge: "Concept Art", student: "Student Artwork", featured: false },
  { src: grantSheet, cap: "Grant — Character Sheet", kind: "Artwork", term: "all", stage: "Concept Art", badge: "Concept Art", student: "Student Artwork", featured: false },
  { src: illustration86, cap: "Illustration 86", kind: "Artwork", term: "all", stage: "Concept Art", badge: "Concept Art", student: "Student Artwork", featured: false },
  { src: nicoCharacter, cap: "Nico — Character Artwork", kind: "Artwork", term: "all", stage: "Concept Art", badge: "Concept Art", student: "Student Artwork", featured: false },
  { src: rendPoster, cap: "REND — Poster", kind: "Artwork", term: "all", stage: "Concept Art", badge: "Concept Art", student: "Student Artwork", featured: false },
  { src: sequential3, cap: "Sequential Art 3", kind: "Artwork", term: "all", stage: "2D Animation", badge: "2D Animation", student: "Student Artwork", featured: false },
  { src: sequential5, cap: "Sequential Art 5", kind: "Artwork", term: "all", stage: "2D Animation", badge: "2D Animation", student: "Student Artwork", featured: false },
  { src: storyPage4, cap: "Story Pages — 04", kind: "Artwork", term: "all", stage: "2D Animation", badge: "2D Animation", student: "Student Artwork", featured: false },
  { src: storyPage5, cap: "Story Pages — 05", kind: "Artwork", term: "all", stage: "2D Animation", badge: "2D Animation", student: "Student Artwork", featured: false },
  { src: storyPage10, cap: "Story Pages — 10", kind: "Artwork", term: "all", stage: "2D Animation", badge: "2D Animation", student: "Student Artwork", featured: false },
  { src: props, cap: "Props", kind: "Artwork", term: "all", stage: "3D Builds", badge: "3D Build", student: "Student Artwork", featured: false },
  { src: martinezKey, cap: "Martinez — Character Key", kind: "Artwork", term: "all", stage: "Concept Art", badge: "Concept Art", student: "Student Artwork", featured: false },
  { src: poster2, cap: "Poster 2", kind: "Artwork", term: "all", stage: "Concept Art", badge: "Concept Art", student: "Student Artwork", featured: false },
];

export const termGalleryArtworks: GalleryArtwork[] = [
  { src: artCover, cap: "Studio showcase cover", kind: "Artwork", term: "all", stage: "Concept Art", badge: "Concept Art", student: "Module 1 Showcase", featured: true },
  { src: artSplash, cap: "Splash study — colour & form", kind: "Student work", term: "all", stage: "Concept Art", badge: "Concept Art", student: "Module 2 Showcase", featured: false },
  { src: art23, cap: "Composition No. 23", kind: "Artwork", term: "all", stage: "Concept Art", badge: "Concept Art", student: "Module 2 Showcase", featured: false },
  { src: art25, cap: "Composition No. 25", kind: "Student work", term: "all", stage: "2D Animation", badge: "2D Animation", student: "Module 3 Showcase", featured: false },
  { src: artPage01, cap: "Process page — sketch → finish", kind: "Student work", term: "all", stage: "Concept Art", badge: "Concept Art", student: "Module 1 Showcase", featured: false },
  { src: showcase3d, cap: "3D Showcase — rigged character turntable", kind: "Artwork", term: "term-1", stage: "3D Builds", badge: "3D Build", student: "Module 4 Showcase", featured: true },
  { src: axeAsset, cap: "Axe — 3D asset study", kind: "Artwork", term: "term-1", stage: "3D Builds", badge: "3D Build", student: "Module 4 Showcase", featured: false },
  { src: ibagaSheet2, cap: "Ibaga — character sheet 2", kind: "Artwork", term: "term-1", stage: "Concept Art", badge: "Concept Art", student: "Module 2 Showcase", featured: false },
  { src: ibagaSheet, cap: "Ibaga — character sheet", kind: "Artwork", term: "term-1", stage: "Concept Art", badge: "Concept Art", student: "Module 2 Showcase", featured: false },
  { src: pinadingProcess, cap: "Pinading — character process", kind: "Artwork", term: "term-1", stage: "Concept Art", badge: "Concept Art", student: "Module 1 Showcase", featured: false },
  { src: seaSlugsSheet, cap: "Sea Slugs — character sheet", kind: "Artwork", term: "term-1", stage: "2D Animation", badge: "2D Animation", student: "Module 3 Showcase", featured: false },
  { src: invLou09, cap: "Inv Lou09 — 3D archway scene", kind: "Artwork", term: "term-1", stage: "3D Builds", badge: "3D Build", student: "Module 4 Showcase", featured: false },
  { src: invLou06, cap: "Inv Lou06 — 3D archway study", kind: "Artwork", term: "term-1", stage: "3D Builds", badge: "3D Build", student: "Module 4 Showcase", featured: false },
  { src: pose3, cap: "Pose3 — 3D character pose study", kind: "Artwork", term: "term-1", stage: "3D Builds", badge: "3D Build", student: "Module 4 Showcase", featured: false },
  ...uploadedArtworks,
];

export const landingArtworkSlides: { src: StaticImageData; alt: string }[] = [
  { src: ibagaSheet, alt: "Ibaga character design sheet" },
  { src: ibagaSheet2, alt: "Ibaga character design sheet, alternate view" },
  { src: showcase3d, alt: "Rigged 3D character showcase" },
  { src: pinadingProcess, alt: "Pinading character concept process" },
  { src: axeAsset, alt: "Axe 3D prop asset study" },
  { src: seaSlugsSheet, alt: "Sea Slugs character sheet" },
  { src: decemberBanner, alt: "CSDA December artwork banner" },
  ...uploadedArtworks.map(({ src, cap }) => ({ src, alt: cap })),
];
