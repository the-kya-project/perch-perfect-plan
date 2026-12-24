/**
 * Prints the read-only SQL that counts photo and PDF files nothing uses
 * (src/lib/photoLeftovers.ts). It connects to nothing and erases nothing.
 *
 *   npm run storage:leftovers             the counts, per bucket
 *   npm run storage:leftovers -- --list   each file, for the clean-up's approval
 *   npm run storage:leftovers -- --write  refreshes docs/reports/photo-leftovers.sql
 */
import { writeFileSync } from "node:fs";
import { leftoversSql } from "@/lib/photoLeftovers";

if (process.argv.includes("--write")) writeFileSync("docs/reports/photo-leftovers.sql", leftoversSql());
else console.log(leftoversSql({ list: process.argv.includes("--list") }));
