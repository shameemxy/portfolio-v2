import { Doto, JetBrains_Mono, Plus_Jakarta_Sans, Syne } from "next/font/google";

const display = Syne({ subsets: ["latin"], variable: "--font-display", display: "swap" });
const body = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-body", display: "swap" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono", display: "swap", preload: false });
const dot = Doto({ subsets: ["latin"], variable: "--font-dot", display: "swap", weight: ["600", "800"] });

export const fontVariables = [display, body, mono, dot].map((f) => f.variable).join(" ");
