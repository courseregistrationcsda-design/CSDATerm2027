import type { StaticImageData } from "next/image";
import art10 from "../art/10.jpg";
import art11 from "../art/11.jpg";
import art12 from "../art/12.jpg";
import art15 from "../art/15.jpg";
import coverArtFinal from "../art/1_Cover Art_Final.png";
import viewport3d from "../art/3DViewPort1.png";
import background6 from "../art/6_Background.png";
import art8 from "../art/8.jpg";
import alchemy from "../art/Alchemy main_005.png";
import barCover from "../art/BaR_CoverArt.png";
import cassandraSheet from "../art/CASSANDRA KELLION SHEET.jpg";
import coverFinal from "../art/COVER FINAL.jpg";
import chelseaCover from "../art/Cover Art_chelsea.png";
import finalCoverTitle from "../art/FINAL COVER TITLE.png";
import foundationsPage from "../art/Foundations of a dream Page 5.png";
import cynikoSheet from "../art/ILU26_OLEA_CHARACTERSHEET_CYNIKO.png";
import grantSheet from "../art/ILU26_OLEA_CHARACTERSHEET_GRANT.png";
import illustration86 from "../art/Illustration86.png";
import nicoCharacter from "../art/NicoCKA_V3.png";
import rendPoster from "../art/REND-PosterBordered.png";
import sequential3 from "../art/SQNTL 3.png";
import sequential5 from "../art/SQNTL 5.png";
import storyPage4 from "../art/Story Pages-04.png";
import storyPage5 from "../art/Story Pages-05.png";
import storyPage10 from "../art/Story Pages-10.png";
import props from "../art/TBA_Props.png";
import martinezKey from "../art/martinez_characterkey.jpg";
import poster2 from "../art/poster2.png";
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
